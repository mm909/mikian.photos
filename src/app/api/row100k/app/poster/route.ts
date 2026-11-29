import { NextResponse } from "next/server";
import { forcedBlackout } from "@/lib/blackoutRules";
import { nowMs, pacificDay } from "@/lib/row100k";
import { allTime, monthOf, monthsThrough, parsePeriod } from "@/lib/rowPeriod";
import { rateLimit } from "@/lib/rateLimit";
import { resolveViewer } from "@/lib/row100kViewer";
import { M2D_FIRST, M2D_LAST } from "@/app/row100k/m2d";
import { communityPosterData, resolveAsOf, rowerPosterData } from "@/app/row100k/poster/data";
import { isFormatKey, FORMATS } from "@/app/row100k/poster/formats";
import { m2dPosterData } from "@/app/row100k/poster/m2dData";
import { APP_FORMAT_KEYS, posterColors, renderPosterPng, sheetOf } from "@/app/row100k/poster/serverPoster";

/* A POSTER, AS A PNG, FOR THE PHONE APP (owner, 2026-11-26: "need to bring
 * over the poster utility into the app ... We want to bring the poster for
 * the individual rower. We want to bring the poster for Rowtember in
 * general. We want to be able to select time frames. We want to be able to
 * change the color. We want different aspect ratios. We don't need race
 * day or top 10 at the moment. The other poster I need is one for M2D.").
 * The site's own poster engine, drawn on the server (poster/serverPoster.ts).
 *
 *   ?options=1          what the app's Posters page offers: the subjects,
 *                       the time frames, the colours and the formats
 *   ?subject=           rower (default) | rowtember | m2d
 *   &m=                 YYYY-MM | all — the time frame; this month when
 *                       absent. The M2D sheet is its own window, Nov 26 -
 *                       Dec 24, and takes none.
 *   &color=             a key from options.colors; the site's cream first
 *   &format=            story (default) | post | square | 24x36 | 18x24 | 16x20
 *   &full=1             a wall size at its print resolution (150 ppi); a
 *                       phone frame is 1080 px wide either way
 *   &num=               an admin's pick of rower; anyone else gets their own
 *   &mine=0             the M2D sheet without the rower's own line
 *   &asOf=YYYY-MM-DD    AS OF A DAY (owner, 2026-11-28: "On the posters,
 *                       let me do a generate as of date. By default, we
 *                       have it as of today."): only the rows rowed on or
 *                       before it, the sheet dated that day. Today when
 *                       absent; a day before the time frame's first (the
 *                       M2D window's for M2D) or after today is a 400; a
 *                       finished month's last day or later is its FINAL
 *                       sheet. The blackout masks as it did that day, or
 *                       as it does now, whichever hides more.
 *
 * Signed in only, rate limited like the stickers. Every board on a sheet is
 * the PUBLIC one (poster/data.ts), so a rower the blackout hides gets
 * blocks on their own poster exactly as the site's studio draws it. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

function parseNum(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 999999 ? n : null;
}

export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams;
    const viewer = await resolveViewer();
    if (!viewer.actor) return no("Sign in first.", 401);
    const at = nowMs();
    const colors = await posterColors();
    const mineNum = viewer.me?.rowerNumber ?? null;

    if (q.get("options") === "1") {
      /* The ROWTEMBER sheet's chip wears the month's own name when it has
       * one (rowPeriod.ts EDITIONS: ROWVEMBER in November), ROWTEMBER
       * otherwise. */
      /* ALL TIME FIRST, MONTHS BY THEIR NAMES (owner, 2026-11-26: "I think
       * that the all time should be the first option, and let's stick with
       * the September, November notation for Rowvember, Rowtember"). */
      const now = monthOf(at);
      const plain = (key: string) => new Date(`${key}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
      /* `first`/`last` (2026-11-28, the as-of row): the days an asOf may
       * fall on for each time frame; `today` is the challenge's day. An app
       * build without the row ignores them. */
      const all = allTime(at);
      const periods = [
        { key: "all", label: "All time", first: all.firstDay, last: all.lastDay },
        ...monthsThrough(at).map((m) => ({ key: m.key, label: `${plain(m.key)} ${m.year}`, first: m.firstDay, last: m.lastDay })).reverse(),
      ];
      return NextResponse.json(
        {
          ok: true,
          me: mineNum,
          community: plain(now.key).toUpperCase(),
          subjects: [
            ...(mineNum ? [{ key: "rower", label: "You" }] : []),
            { key: "rowtember", label: plain(now.key).toUpperCase() },
            { key: "m2d", label: "M2D" },
          ],
          periods,
          current: "all",
          today: pacificDay(at),
          m2d: { first: M2D_FIRST, last: M2D_LAST },
          colors: colors.map((c) => ({ key: c.key, label: c.label, swatch: c.swatch, ground: c.ground })),
          formats: APP_FORMAT_KEYS.map((k) => ({ key: k, label: FORMATS[k].label, kind: FORMATS[k].kind, w: FORMATS[k].w, h: FORMATS[k].h })),
        },
        { headers: NO_STORE },
      );
    }

    const full = q.get("full") === "1";
    const rl = await rateLimit({ key: `row-app-poster${full ? "-full" : ""}:${viewer.actor.photographerId}`, limit: full ? 30 : 180, windowSec: 3600 });
    if (!rl.ok) return no("Too many posters at once. Try again in a bit.", 429);

    const subject = q.get("subject") ?? "rower";
    const formatRaw = q.get("format") ?? "story";
    if (!isFormatKey(formatRaw)) return no("No such size.", 400);
    const color = colors.find((c) => c.key === (q.get("color") ?? "cream")) ?? colors[0];
    const force = forcedBlackout(viewer.preview);
    const period = parsePeriod(q.get("m") ?? undefined, at);
    const asOfRes = subject === "m2d" ? resolveAsOf(q.get("asOf"), M2D_FIRST, M2D_LAST, at) : resolveAsOf(q.get("asOf"), period.firstDay, period.lastDay, at);
    if (!asOfRes.ok) return no(asOfRes.error, 400);
    const asOf = asOfRes.asOf;
    const asOfTail = asOf ? `-asof-${asOf}` : "";

    let sheet;
    let stem: string;
    if (subject === "rowtember") {
      sheet = sheetOf(await communityPosterData({ forceBlackout: force, period, asOf }));
      stem = `rowtember-${period.key}${asOfTail}`;
    } else if (subject === "m2d") {
      const num = q.get("mine") === "0" ? null : viewer.isAdmin ? (parseNum(q.get("num")) ?? mineNum) : mineNum;
      sheet = sheetOf(await m2dPosterData(num, force, { asOf }));
      stem = `${num ? `m2d-${String(num).padStart(3, "0")}` : "m2d"}${asOfTail}`;
    } else if (subject === "rower") {
      const asked = parseNum(q.get("num"));
      const num = viewer.isAdmin && asked ? asked : mineNum;
      if (!num) return no("Join first, and your poster is here.", 404);
      const data = await rowerPosterData(num, { forceBlackout: force, period, asOf });
      if (!data) return no("That poster could not be read just now.", 404);
      sheet = sheetOf(data);
      stem = `rower-${String(num).padStart(3, "0")}-${period.key}${asOfTail}`;
    } else return no("No such poster.", 400);

    const { png } = await renderPosterPng(sheet, formatRaw, color, full);
    const name = `${stem}-${FORMATS[formatRaw].stem}${color.key === "cream" ? "" : `-${color.key}`}.png`;
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="${name}"`,
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch (err) {
    console.error("row app: failed to draw a poster", err);
    return no("That poster could not be drawn just now.", 500);
  }
}
