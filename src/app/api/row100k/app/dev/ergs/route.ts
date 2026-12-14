import { db } from "@/lib/db";
import { asRower, no, yes } from "../../social";

/* EVERY PM5 WE HAVE DATA FROM (owner, 2026-12-14: "one of my dev utilities should be like a list of
 * rowers that we have data from, like how many rowers have we connected to from concept 2 or just in
 * general"). GET, an admin's alone: each monitor by its name as the phone saw it ("PM5 430123456"),
 * counted from the recordings kept (RowTelemetry: how many rows, the meters, the last one, who rowed
 * on it), with the connections the app has said since 2026-12-14 (RowErgSeen) for one that has no
 * recording yet. Never the simulator's. Newest first. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = { device: string; rows: number; meters: bigint | number | null; last: Date; who: string[] | null };

export async function GET() {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  if (!got.viewer.isAdmin) return no("Not found.", 404);
  const [rows, seen] = await Promise.all([
    db.$queryRaw<Row[]>`SELECT t."device", COUNT(*)::int AS "rows", SUM(t."meters") AS "meters", MAX(t."startedAt") AS "last",
        ARRAY_AGG(DISTINCT COALESCE(p."displayName", NULLIF(u."name", ''))) FILTER (WHERE COALESCE(p."displayName", NULLIF(u."name", '')) IS NOT NULL) AS "who"
      FROM "RowTelemetry" t
      LEFT JOIN "RowParticipant" p ON p."id" = t."participantId"
      LEFT JOIN "Photographer" u ON u."id" = t."userId"
      WHERE NOT t."simulated" AND t."device" <> '' AND t."device" !~* 'simulat|demo|practice'
      GROUP BY t."device"`,
    db.rowErgSeen.findMany({ orderBy: { lastAt: "desc" }, take: 500 }),
  ]);
  const by = new Map<string, { device: string; rows: number; meters: number; last: number; who: string[]; connects: number }>();
  for (const r of rows) by.set(r.device, { device: r.device, rows: r.rows, meters: Number(r.meters ?? 0), last: new Date(r.last).getTime(), who: (r.who ?? []).slice(0, 8), connects: 0 });
  const lastBy = await db.rowParticipant.findMany({ where: { id: { in: seen.map((s) => s.lastBy ?? "").filter(Boolean) } }, select: { id: true, displayName: true } });
  const name = new Map(lastBy.map((p) => [p.id, p.displayName]));
  for (const s of seen) {
    const had = by.get(s.device);
    const who = s.lastBy ? name.get(s.lastBy) : undefined;
    if (had) {
      had.connects = s.connects;
      had.last = Math.max(had.last, s.lastAt.getTime());
      if (who && !had.who.includes(who)) had.who.push(who);
    } else by.set(s.device, { device: s.device, rows: 0, meters: 0, last: s.lastAt.getTime(), who: who ? [who] : [], connects: s.connects });
  }
  const ergs = [...by.values()].sort((a, b) => b.last - a.last);
  return yes({ count: ergs.length, withRows: ergs.filter((e) => e.rows > 0).length, ergs });
}
