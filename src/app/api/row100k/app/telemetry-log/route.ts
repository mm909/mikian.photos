import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { resolveViewer } from "@/lib/row100kViewer";
import { buildProfile } from "@/app/row100k/r/[num]/profileData";

/* THE TELEMETRY LOG's cards for the phone app's profile (owner, 2026-11-29:
 * "this is supposed to be ... eventually ... the premium feature ... needs
 * some better cards ... you can probably sort by length and pace ... make
 * good cards for telemetry that look premium"). GET ?num=7; with no num,
 * the viewer's own. Read only.
 *
 * The same pieces the profile lists (profileData.ts ergRows, so a masked or
 * private page answers none), as numbers: the meters, the time in tenths,
 * the average pace, rate, watts and heart rate off the columns, and a
 * sparkline of the pace: the piece's ticks cut into SPARK even slices, each
 * slice's mean pace in seconds a 500 m. The slices are worked out in the
 * database, so a long recording's ticks never leave it. A spark that cannot
 * be read is an empty one; the card stands without it. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });
const SPARK = 32;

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
    if (!ids.length) return NextResponse.json({ ok: true, pieces: [] }, { headers: NO_STORE });

    const rows = await db.rowTelemetry.findMany({
      where: { id: { in: ids } },
      select: { id: true, entryId: true, device: true, simulated: true, startedAt: true, meters: true, tenths: true, strokes: true, avgPaceTenths: true, avgSpm: true, avgWatts: true, avgHr: true, title: true },
      orderBy: { startedAt: "desc" },
    });
    const spark = new Map<string, number[]>();
    try {
      type S = { id: string; b: number; p: number };
      const got = await db.$queryRaw<S[]>`
        SELECT x."id", x."b", AVG(x."p")::float8 AS "p" FROM (
          SELECT t."id",
                 ((s.i - 1) * ${SPARK} / GREATEST(jsonb_array_length(t."data"->'samples'), 1))::int AS "b",
                 ((s.v->>'paceHundredths')::float8 / 100) AS "p"
          FROM "RowTelemetry" t
          CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(t."data"->'samples') = 'array' THEN t."data"->'samples' ELSE '[]'::jsonb END) WITH ORDINALITY AS s(v, i)
          WHERE t."id" IN (${Prisma.join(ids)})
        ) x
        WHERE x."p" > 60 AND x."p" < 600
        GROUP BY x."id", x."b"
        ORDER BY x."id", x."b"`;
      for (const r of got) {
        const a = spark.get(r.id) ?? [];
        a.push(Math.round(r.p * 10) / 10);
        spark.set(r.id, a);
      }
    } catch (err) {
      console.error("row app: telemetry sparklines not read", err);
    }
    const pieces = rows.map((r) => ({
      id: r.id,
      entryId: r.entryId,
      device: r.device,
      simulated: r.simulated,
      startedAt: r.startedAt.toISOString(),
      meters: r.meters,
      tenths: r.tenths,
      strokes: r.strokes,
      paceTenths: r.avgPaceTenths,
      spm: r.avgSpm,
      watts: r.avgWatts,
      hr: r.avgHr,
      title: r.title,
      spark: spark.get(r.id) ?? [],
    }));
    return NextResponse.json({ ok: true, pieces }, { headers: NO_STORE });
  } catch (err) {
    console.error("row app: failed to read the telemetry log", err);
    return no("The telemetry log could not be read just now.", 500);
  }
}
