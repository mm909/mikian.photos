import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { resolveViewer } from "@/lib/row100kViewer";
import { buildProfile } from "@/app/row100k/r/[num]/profileData";
import { spreadOf, strokeShapes } from "@/lib/pm5/shape";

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
 * Only the force curves leave the database (the samples never do). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });
const RECENT = 10;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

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

    type C = { id: string; c: unknown };
    const got = await db.$queryRaw<C[]>`
      SELECT t."id", t."data"->'forceCurves' AS "c"
      FROM "RowTelemetry" t
      WHERE t."id" IN (${Prisma.join(picked)})`;
    const byId = new Map(got.map((g) => [g.id, g.c]));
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
    if (!s) return none;
    return NextResponse.json({ ok: true, force: { mean: s.mean.map(r3), sd: s.sd.map(r3), rms: r3(s.rms), strokes: s.strokes, rows } }, { headers: NO_STORE });
  } catch (err) {
    console.error("row app: failed to read the rower's force curve", err);
    return no("The force curve could not be read just now.", 500);
  }
}
