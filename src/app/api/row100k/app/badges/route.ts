import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveViewer } from "@/lib/row100kViewer";
import { hasTelemetry } from "@/lib/rowedAt";
import { badgesOf, nextBadge, type BadgeRow } from "@/lib/rowBadges";
import { buildProfile } from "@/app/row100k/r/[num]/profileData";

/* A ROWER'S MILESTONES for the phone app's profile (owner, 2026-11-29: "we
 * need a badge system ... another tab on their profile"). GET ?num=7; with
 * no num, the viewer's own. Read only: every badge is reckoned from the
 * rows already kept (lib/rowBadges.ts), nothing is written.
 *
 * WHO SEES WHAT is the profile's own rule (profileData.ts buildProfile,
 * over all months): a masked rower (one of the hidden elite in a window),
 * a private page the viewer has not been let into, and a block either way
 * answer `badges: null` and nothing that a row would give away. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams;
    let num = Number(q.get("num"));
    if (!q.get("num")) {
      const viewer = await resolveViewer();
      if (!viewer.me) return no(viewer.actor ? "Join first." : "Sign in first.", viewer.actor ? 404 : 401);
      num = viewer.me.rowerNumber;
    }
    if (!Number.isInteger(num) || num < 0 || num > 999999) return no("No such rower.", 404);
    const built = await buildProfile(num, "all");
    if (!built) return no("No such rower.", 404);
    const { view: v, rel } = built;
    if (v.masked || rel.access !== "open") return NextResponse.json({ ok: true, badges: null, next: null }, { headers: NO_STORE });

    const rows: BadgeRow[] = v.logRows
      .filter((r) => !r.masked && typeof r.meters === "number")
      .map((r) => ({ id: r.id, day: r.day, meters: r.meters ?? 0, seconds: r.seconds ?? 0 }));
    /* Which rows a real monitor recording is tied to: the one test of a
     * row with telemetry (lib/rowedAt.ts). Fails open to none. */
    const telemetryEntryIds = new Set<string>();
    if (rows.length) {
      const tied = await db.rowTelemetry
        .findMany({ where: { entryId: { in: rows.map((r) => r.id) } }, select: { entryId: true, simulated: true, strokes: true } })
        .catch(() => []);
      for (const t of tied) if (t.entryId && hasTelemetry(t)) telemetryEntryIds.add(t.entryId);
    }
    const raceDay = v.bests.find((b) => b.key === "raceday")?.day ?? null;
    const badges = badgesOf({ rows, telemetryEntryIds, raceDay });
    const next = nextBadge(badges);
    return NextResponse.json({ ok: true, badges, next: next?.key ?? null }, { headers: NO_STORE });
  } catch (err) {
    console.error("row app: failed to reckon the milestones", err);
    return no("The milestones could not be read just now.", 500);
  }
}
