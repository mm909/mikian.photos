import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { resolveViewer } from "@/lib/row100kViewer";
import type { BgId } from "@/app/erg/reel/paint";
import { NoEncoder, REEL_FORMATS, REEL_GROUNDS, REEL_LENGTH_SAY, paintedGif, paintedMp4, paintedStill, paintedStrip, reelLength, type ReelFormat } from "@/app/erg/reel/serverReel";
import { MONTH_CLIPS, monthStatsKept, shareMonth, type MonthClip } from "@/app/row100k/monthStats";
import { calendarOf, monthPainter } from "@/app/row100k/monthShare";

/* THE MONTH'S COUNT-UP REELS for the phone app (owner, 2026-11-28: "can
 * the ones you give me be a GIF that's the meters rolling up"). The
 * painting is row100k/monthShare.ts, drawn as the M2D count-ups are; the
 * filming is the row reel's (erg/reel/serverReel.ts). GET
 *   ?m=2026-11  which month; nothing is this month
 *   &clip=m|m-rowers|calendar
 *   &bg=green|blue|black|ink|cream  &len=1..30 (whole s)  &format=phone|story|...
 *   &still=1  the last frame as a PNG     &strip=1  the preview, over the length
 *   &gif=1    no ground at all, an animated GIF cropped to the drawing
 *
 * Any signed-in rower. The meters are the board's, read as the public
 * reads it (row100k/monthStats.ts): while the blackout hides anyone's
 * meters there is no total, and nothing is filmed. No address. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: { "Cache-Control": "no-store" } });
const oneOf = <T extends string>(v: string | null, list: readonly T[], d: T): T => ((list as readonly string[]).includes(v ?? "") ? (v as T) : d);

export async function GET(req: Request) {
  const viewer = await resolveViewer();
  if (!viewer.actor) return no("Sign in first.", 401);
  try {
    const q = new URL(req.url).searchParams;
    const month = shareMonth(q.get("m"));
    if (!month) return no("There are no reels for that month.", 400);
    const strip = q.get("strip") === "1";
    const still = strip || q.get("still") === "1";
    const rl = await rateLimit({ key: `row-app-month-reel:${viewer.actor.photographerId}:${still ? "still" : "film"}`, limit: still ? 300 : 40, windowSec: 3600 });
    if (!rl.ok) return no("Too many reels at once. Try again in a bit.", 429);

    const stats = await monthStatsKept(month);
    if (stats.meters === null) return no("The month's meters are hidden during the blackout.", 404);
    const clip = oneOf<MonthClip>(q.get("clip"), MONTH_CLIPS, "m");
    const bg = oneOf<BgId>(q.get("bg"), REEL_GROUNDS, "green");
    const format = oneOf<ReelFormat>(q.get("format"), Object.keys(REEL_FORMATS) as ReelFormat[], "story");
    const lengthS = reelLength(q.get("len"));
    if (lengthS === null) return no(REEL_LENGTH_SAY, 400);

    const cal = calendarOf(stats);
    if (clip === "calendar" && !cal) return no("The month's days are hidden during the blackout.", 404);
    const paint = monthPainter({ clip, meters: stats.meters, rowers: stats.rowers, title: stats.title, cal });
    const name = `${month.key}-${clip}-${bg}-${lengthS}s`;
    const cache = { "Cache-Control": "private, max-age=60" };

    if (strip) return new NextResponse(new Uint8Array(paintedStrip(paint, bg, lengthS)), { headers: { "Content-Type": "image/jpeg", ...cache } });
    if (still) return new NextResponse(new Uint8Array(paintedStill(paint, bg, format, lengthS)), { headers: { "Content-Type": "image/png", ...cache } });
    if (q.get("gif") === "1") {
      const gif = await paintedGif(paint, lengthS);
      return new NextResponse(new Uint8Array(gif), { headers: { "Content-Type": "image/gif", "Content-Disposition": `attachment; filename="${name}.gif"`, ...cache } });
    }
    const mp4 = await paintedMp4(paint, bg, format, lengthS);
    return new NextResponse(new Uint8Array(mp4), { headers: { "Content-Type": "video/mp4", "Content-Disposition": `attachment; filename="${name}.mp4"`, ...cache } });
  } catch (err) {
    if (err instanceof NoEncoder) return no(err.message, 503);
    console.error("row app: failed to film the month's count-up", err);
    return no("That reel could not be filmed just now.", 500);
  }
}
