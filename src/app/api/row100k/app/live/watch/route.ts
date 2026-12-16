import { db } from "@/lib/db";
import { asRower, no, people, rowerByNum, yes } from "../../social";
import { LIVE_S, SHOWN_S, hiddenFrom, viewOf } from "../watching";
import { SIM_NUM, SIM_PERSON, simState, soloLine } from "@/app/row100k/devSims";

/* ONE ROWER, WATCHED (owner, 2026-11-29: "see their current live stats and
 * where they are in the game", on an iPad passed around: "where he's at,
 * what he's doing, what the race looks like"). GET ?num=: the rower, and
 * their line in RowLive as it last spoke:
 *
 *   status "live"      spoke in the last twenty seconds and has not ended
 *   status "finished"  ended, or gone quiet, within the last half hour: the
 *                      last line still stands, so the screen does not empty
 *                      the moment the rower stops
 *   status "off"       nothing in the last half hour (line null)
 *
 * The same rules as the feed's: a private rower who has not accepted the
 * viewer, or anybody across a block, is not found (404), and while the
 * lights are out nobody but the viewer is. Read every two seconds by the
 * watch screen (mobile/src/screens/Watch.tsx).
 *
 * THE ROW IT BECAME (owner, 2026-12-15: "when my live view finishes, I should see the end screen
 * that they see as well, right? It should go to that end screen"): once the line is no longer live,
 * `row` is the id of the row the piece was logged as (the rower's phone logs it a second or two
 * after the end, autolog.ts), so the watcher is taken to that row's page; null until it lands, and
 * null for a piece stopped and never logged. Found by the recording's start beside the line's
 * (api/row100k/app/erg keeps the recording with its row), or else a row made since the piece began
 * with its meters. Additive: a phone before 12-15 never reads it. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = { elapsed: number; distance: number; spm: number; watts: number | null; pace: number | null; hr: number | null; view: unknown; ended: boolean; age: number; startedAt: Date };

/* The row a piece was logged as, kept once found; a miss is asked again ten seconds on at most, so a
   watcher left on a finished line does not ask every read. One instance's memory is enough. */
const found = new Map<string, { at: number; row: string | null }>();
async function rowOf(participantId: string, startedAt: Date, meters: number): Promise<string | null> {
  const key = `${participantId}:${Math.round(startedAt.getTime() / 10_000)}`;
  const had = found.get(key);
  if (had && (had.row || Date.now() - had.at < 10_000)) return had.row;
  const start = startedAt.getTime();
  const rec = await db.rowTelemetry.findFirst({
    where: { participantId, simulated: false, entryId: { not: null }, startedAt: { gte: new Date(start - 120_000), lte: new Date(start + 120_000) } },
    orderBy: { createdAt: "desc" },
    select: { entryId: true },
  });
  let row = rec?.entryId ?? null;
  if (!row) {
    const near = Math.max(25, meters * 0.03);
    const e = await db.rowEntry.findFirst({ where: { participantId, createdAt: { gte: new Date(start) }, meters: { gte: Math.floor(meters - near), lte: Math.ceil(meters + near) } }, orderBy: { createdAt: "desc" }, select: { id: true } });
    row = e?.id ?? null;
  }
  if (found.size > 2000) found.clear();
  found.set(key, { at: Date.now(), row });
  return row;
}

export async function GET(req: Request) {
  try {
    const got = await asRower();
    if ("denied" in got) return got.denied;
    const { me } = got;
    /* THE DEV APP'S MADE-UP ROWER (row100k/devSims.ts), for an admin alone. */
    if (Number(new URL(req.url).searchParams.get("num")) === SIM_NUM && got.viewer.isAdmin) {
      const sim = (await simState()).solo;
      if (!sim) return yes({ person: SIM_PERSON, status: "off", row: null, line: null });
      const { ended, curve, ...v } = soloLine(sim.start);
      /* Its 5K over, the made-up rower has no row: the admin's own newest stands in, so the hand-off
         to the end of a row can be seen (12-15). */
      const row = ended ? ((await db.rowEntry.findFirst({ where: { participantId: me.id }, orderBy: { createdAt: "desc" }, select: { id: true } }))?.id ?? null) : null;
      return yes({ person: SIM_PERSON, status: ended ? "finished" : "live", row, line: { ...v, ended, view: viewOf(sim.piece === "free" ? { page: "monitor", pieceM: 0, piece: "free", curve } : { page: "race", pieceM: 5000, piece: "dist:5000", curve }) } });
    }
    const who = await rowerByNum(new URL(req.url).searchParams.get("num"));
    if (!who) return no("No such rower.", 404);
    if (who.id !== me.id) {
      const { ids, dark } = await hiddenFrom(me.id);
      if (dark || ids.has(who.id)) return no("No such rower.", 404);
    }
    const [person] = await people(me.id, [who]);
    const rows = await db.$queryRaw<Row[]>`SELECT "elapsed", "distance", "spm", "watts", "pace", "hr", "view", "ended", "startedAt", EXTRACT(EPOCH FROM (NOW() - "updatedAt"))::float8 AS "age"
      FROM "RowLive" WHERE "participantId" = ${who.id} AND "distance" >= 1 AND "updatedAt" > NOW() - make_interval(secs => ${SHOWN_S}) LIMIT 1`;
    const r = rows[0];
    if (!r) return yes({ person, status: "off", row: null, line: null });
    const age = Math.max(0, Math.round(Number(r.age) * 10) / 10);
    const status = !r.ended && age <= LIVE_S ? "live" : "finished";
    const avgPace = r.distance > 0 ? Math.round((r.elapsed / r.distance) * 5000) / 10 : 0;
    const row = status === "live" ? null : await rowOf(who.id, new Date(r.startedAt), r.distance).catch(() => null);
    return yes({
      person,
      status,
      row,
      line: {
        m: Math.floor(r.distance),
        t: Math.round(r.elapsed * 10) / 10,
        spm: r.spm,
        /* The split this stroke; a line only the race or Row Club wrote has
         * none, and its average stands in. */
        pace: r.pace && r.pace > 0 ? r.pace : avgPace,
        avgPace,
        watts: r.watts,
        hr: r.hr,
        ended: r.ended,
        age,
        view: viewOf(r.view),
      },
    });
  } catch (err) {
    console.error("row app live watch: failed", err);
    return no("Could not read that row just now.", 500);
  }
}
