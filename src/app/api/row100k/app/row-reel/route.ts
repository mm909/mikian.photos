import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { activeBlackout } from "@/lib/blackout";
import { CHALLENGE } from "@/lib/row100k";
import { rateLimit } from "@/lib/rateLimit";
import { monthFromKey, monthName } from "@/lib/rowPeriod";
import { maskedIds, previewBlackout, resolveViewer, viewOpts } from "@/lib/row100kViewer";
import { boardView } from "@/app/row100k/boardData";
import type { BgId } from "@/app/erg/reel/paint";
import { NoEncoder, REEL_FORMATS, REEL_GROUNDS, REEL_LENGTH_SAY, paintedGif, paintedMp4, paintedStill, paintedStrip, reelLength, type ReelFormat } from "@/app/erg/reel/serverReel";
import { ROW_COUNT_CLIPS, TIMED_COUNT_CLIPS, rowCountPainter, type RowCountClip } from "@/app/row100k/rowCountReel";

/* A ROW'S OWN COUNT-UP REELS for the phone app (owner, 2026-11-28: "the
 * normal row reels should still get ... reels for like their numbers
 * counting up"). The painting is row100k/rowCountReel.ts, drawn as the M2D
 * count-ups are; the filming is the row reel's (erg/reel/serverReel.ts).
 * Off the logged row's meters and seconds only, so a typed row with no
 * recording has them too. GET
 *   ?row=<entry id>  &clip=up-m|up-mt|up-split
 *   &bg=green|blue|black|ink|cream  &len=1..30 (whole s)  &format=phone|story|...
 *   &still=1  the last frame as a PNG     &strip=1  the preview, over the length
 *   &gif=1    no ground at all, an animated GIF cropped to the drawing
 *
 * Who may: as for the row's stickers (share/serverCard.ts shareDataFor),
 * the row's own rower or an admin. A row the board masks (the hidden
 * elite, a blackout) films nothing: its numbers are not to be shared. The
 * timed clips want a row with a time. No address. */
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
    const strip = q.get("strip") === "1";
    const still = strip || q.get("still") === "1";
    const rl = await rateLimit({ key: `row-app-row-reel:${viewer.actor.photographerId}:${still ? "still" : "film"}`, limit: still ? 300 : 40, windowSec: 3600 });
    if (!rl.ok) return no("Too many reels at once. Try again in a bit.", 429);

    const id = q.get("row") ?? "";
    if (!/^[a-z0-9]{1,40}$/i.test(id)) return no("No such row.", 404);
    const e = await db.rowEntry.findFirst({
      where: { id, challenge: CHALLENGE },
      select: { id: true, day: true, meters: true, seconds: true, participantId: true, participant: { select: { rowerNumber: true } } },
    });
    if (!e) return no("No such row.", 404);
    const mine = viewer.myParticipantId === e.participantId;
    if (!mine && !viewer.isAdmin) return no("That row is not yours.", 404);

    /* The row page's own mask (api/row100k/app/row), so a reel never
     * carries what the page would not print. */
    let masked: boolean;
    try {
      masked = maskedIds((await boardView(viewOpts(viewer))).boards).has(e.participantId);
    } catch (err) {
      console.error("row app: board unreadable for a row reel's mask", err);
      const blackout = previewBlackout(viewer, await activeBlackout());
      masked = blackout.active && !mine && !(viewer.isAdmin && !viewer.preview);
    }
    if (masked) return no("That row's numbers are hidden.", 404);

    const clip = oneOf<RowCountClip>(q.get("clip"), ROW_COUNT_CLIPS, "up-m");
    if (TIMED_COUNT_CLIPS.includes(clip) && !(e.seconds > 0)) return no("That row has no time to count.", 404);
    const bg = oneOf<BgId>(q.get("bg"), REEL_GROUNDS, "green");
    const format = oneOf<ReelFormat>(q.get("format"), Object.keys(REEL_FORMATS) as ReelFormat[], "story");
    const lengthS = reelLength(q.get("len"));
    if (lengthS === null) return no(REEL_LENGTH_SAY, 400);
    const month = monthFromKey(e.day.slice(0, 7));
    const word = (month ? monthName(month) : "Row").toUpperCase();

    const paint = rowCountPainter({ clip, meters: e.meters, seconds: e.seconds, word });
    const name = `row-${e.participant.rowerNumber}-${e.day}-${clip}`;

    if (strip) return new NextResponse(new Uint8Array(paintedStrip(paint, bg, lengthS)), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=300" } });
    if (still) return new NextResponse(new Uint8Array(paintedStill(paint, bg, format, lengthS)), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=300" } });
    if (q.get("gif") === "1") {
      const gif = await paintedGif(paint, lengthS);
      return new NextResponse(new Uint8Array(gif), { headers: { "Content-Type": "image/gif", "Content-Disposition": `attachment; filename="${name}.gif"`, "Cache-Control": "private, max-age=300" } });
    }
    const mp4 = await paintedMp4(paint, bg, format, lengthS);
    return new NextResponse(new Uint8Array(mp4), { headers: { "Content-Type": "video/mp4", "Content-Disposition": `attachment; filename="${name}.mp4"`, "Cache-Control": "private, max-age=300" } });
  } catch (err) {
    if (err instanceof NoEncoder) return no(err.message, 503);
    console.error("row app: failed to film a row's count-up", err);
    return no("That reel could not be filmed just now.", 500);
  }
}
