import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveViewer } from "@/lib/row100kViewer";
import { buildProfile } from "@/app/row100k/r/[num]/profileData";
import { spreadOf, strokeShapes } from "@/lib/pm5/shape";
import { analyseSession } from "@/lib/pm5/analysis";
import { measureOf, meanOf } from "@/lib/pm5/craft";
import { validateTelemetryDoc } from "@/lib/pm5/session";

/* A ROWER'S FORCE CURVE, for the stats tab of the phone app's profile
 * (owner, 2026-11-30: "we should have a section on the user stat page for
 * the force curve. Compare it to the optimal show our variations?"). GET
 * ?num=7; with no num, the viewer's own. Read only.
 *
 * The same pieces the profile's telemetry log lists (profileData.ts
 * ergRows, so a masked or private page answers none), and of those only the
 * ones tied to a logged row, the newest RECENT. A demo recording counts only
 * when the rower has no rowed one. Every stroke of each is a shape
 * (lib/pm5/shape.ts, the rule Same stroke is read by); the answer is
 *
 *   mean    the average shape over every stroke of those pieces
 *   sd      how far the strokes stray from it, at each place of the drive
 *   rms     the same as one figure, a share of the peak
 *   rows    each piece's own average shape, newest first, for the row to
 *           row variation
 *
 *   steady  HOW STEADY over the same pieces (owner, 2026-12-01: "we don't
 *           have anything about overall steadiness ... we should probably
 *           include the steadiness and consistency"): each piece measured
 *           as its row page measures it (lib/pm5/craft.ts measureOf), and
 *           the average of each figure over the pieces that have it —
 *           the Steady and Same stroke scores out of 100, the split spread
 *           (seconds a 500) and the rate held (strokes a minute).
 *
 *   perRow  the same four figures for each measured piece, oldest first,
 *           with its day (Pacific, YYYY-MM-DD), for the chart each tile
 *           opens on the stats tab (owner, 2026-12-01: "I should be able
 *           to click on these 4 little boxes and probably have some sort of
 *           chart show up").
 *
 * Only these figures leave the database (the samples never do). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });
const RECENT = 10;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const r2 = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
const dayOf = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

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
    /* THE TIME FRAME PICKED ON THE STATS TAB (owner, 2026-12-01: "when we're filtering for
     * December here, I still get values on the how steady section ... I don't have any rows in
     * December yet"): ?p= all or a month, as the profile's own ?m=. */
    const pk = q.get("p") ?? "all";
    const built = await buildProfile(num, /^(all|\d{4}-\d{2})$/.test(pk) ? pk : "all");
    if (!built) return no("No such rower.", 404);
    const ids = built.view.ergRows.map((r) => r.id);
    const none = NextResponse.json({ ok: true, force: null }, { headers: NO_STORE });
    if (!ids.length) return none;

    const listed = await db.rowTelemetry.findMany({
      where: { id: { in: ids }, entryId: { not: null } },
      select: { id: true, simulated: true },
      orderBy: { startedAt: "desc" },
    });
    const real = listed.filter((r) => !r.simulated);
    const picked = (real.length ? real : listed).slice(0, RECENT).map((r) => r.id);
    if (!picked.length) return none;

    const got = await db.rowTelemetry.findMany({ where: { id: { in: picked } }, select: { id: true, data: true, startedAt: true } });
    const byId = new Map(got.map((g) => [g.id, (g.data as { forceCurves?: unknown } | null)?.forceCurves]));
    /* Each piece's steadiness, as its row page reads it. */
    const measured = got.flatMap((g) => {
      try {
        const doc = validateTelemetryDoc(g.data);
        return typeof doc === "string" ? [] : [{ at: g.startedAt, m: measureOf(analyseSession({ doc, id: g.id, history: [], compare: null }), doc) }];
      } catch {
        return [];
      }
    });
    const measures = measured.map((x) => x.m);
    const perRow = [...measured]
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .map(({ at, m }) => ({ day: dayOf(at), steady: r2(m.steady), same: r2(m.same), spread: r2(m.spread), rateSd: r2(m.rateSd) }));
    const avgOf = (k: "steady" | "same" | "spread" | "rateSd") => {
      const v = measures.map((m) => m[k]).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
      return v.length ? { v: Math.round(meanOf(v) * 100) / 100, n: v.length } : null;
    };
    const steady = { steady: avgOf("steady"), same: avgOf("same"), spread: avgOf("spread"), rateSd: avgOf("rateSd"), rows: measures.length, perRow };
    const all: number[][] = [];
    const rows: number[][] = [];
    for (const id of picked) {
      const c = byId.get(id);
      if (!Array.isArray(c)) continue;
      const curves = c
        .map((x) => (x && typeof x === "object" && Array.isArray((x as { points?: unknown }).points) ? { points: ((x as { points: unknown[] }).points).map(Number).filter(Number.isFinite) } : null))
        .filter((x): x is { points: number[] } => !!x);
      const shapes = strokeShapes(curves);
      const own = spreadOf(shapes);
      if (!own) continue;
      all.push(...shapes);
      rows.push(own.mean.map(r3));
    }
    const s = spreadOf(all);
    if (!s) return NextResponse.json({ ok: true, force: null, steady: measures.length ? steady : null }, { headers: NO_STORE });
    return NextResponse.json({ ok: true, force: { mean: s.mean.map(r3), sd: s.sd.map(r3), rms: r3(s.rms), strokes: s.strokes, rows }, steady: measures.length ? steady : null }, { headers: NO_STORE });
  } catch (err) {
    console.error("row app: failed to read the rower's force curve", err);
    return no("The force curve could not be read just now.", 500);
  }
}
