import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hasTelemetry } from "@/lib/rowedAt";
import { achievementsOf } from "@/lib/rowAchievements";
import type { BadgeRow } from "@/lib/rowBadges";
import { buildProfile } from "@/app/row100k/r/[num]/profileData";

/* A ROW'S ACHIEVEMENTS for the phone app's row page (owner, 2026-11-29:
 * "start building achievements on every row"). GET ?num=7&entry=<id>.
 * Read only: reckoned from the rower's rows as they stand
 * (lib/rowAchievements.ts), nothing is written.
 *
 * WHO SEES WHAT is the profile's own rule, as the milestones route: a
 * masked rower, a private page the viewer has not been let into, and a
 * block either way answer `achievements: []`. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams;
    const num = Number(q.get("num"));
    const entry = q.get("entry") ?? "";
    if (!Number.isInteger(num) || num < 0 || num > 999999 || !entry) return no("No such row.", 404);
    const built = await buildProfile(num, "all");
    if (!built) return no("No such rower.", 404);
    const { view: v, rel } = built;
    if (v.masked || rel.access !== "open") return NextResponse.json({ ok: true, achievements: [] }, { headers: NO_STORE });

    /* logRows is newest first; oldest first here, the same day in the
     * order logged. */
    const rows: BadgeRow[] = v.logRows
      .filter((r) => !r.masked && typeof r.meters === "number")
      .map((r) => ({ id: r.id, day: r.day, meters: r.meters ?? 0, seconds: r.seconds ?? 0 }))
      .reverse()
      .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    if (!rows.some((r) => r.id === entry)) return NextResponse.json({ ok: true, achievements: [] }, { headers: NO_STORE });

    const telemetryEntryIds = new Set<string>();
    const tied = await db.rowTelemetry
      .findMany({ where: { entryId: { in: rows.map((r) => r.id) } }, select: { entryId: true, simulated: true, strokes: true } })
      .catch(() => []);
    for (const t of tied) if (t.entryId && hasTelemetry(t)) telemetryEntryIds.add(t.entryId);
    const raceDay = v.bests.find((b) => b.key === "raceday")?.day ?? null;

    return NextResponse.json({ ok: true, achievements: achievementsOf(rows, entry, { telemetryEntryIds, raceDay }) }, { headers: NO_STORE });
  } catch (err) {
    console.error("row app: failed to reckon a row's achievements", err);
    return no("The achievements could not be read just now.", 500);
  }
}
