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
 * watch screen (mobile/src/screens/Watch.tsx). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = { elapsed: number; distance: number; spm: number; watts: number | null; pace: number | null; hr: number | null; view: unknown; ended: boolean; age: number };

export async function GET(req: Request) {
  try {
    const got = await asRower();
    if ("denied" in got) return got.denied;
    const { me } = got;
    /* THE DEV APP'S MADE-UP ROWER (row100k/devSims.ts), for an admin alone. */
    if (Number(new URL(req.url).searchParams.get("num")) === SIM_NUM && got.viewer.isAdmin) {
      const sim = (await simState()).solo;
      if (!sim) return yes({ person: SIM_PERSON, status: "off", line: null });
      const { ended, curve, ...v } = soloLine(sim.start);
      return yes({ person: SIM_PERSON, status: ended ? "finished" : "live", line: { ...v, ended, view: viewOf({ page: "race", pieceM: 5000, piece: "dist:5000", curve }) } });
    }
    const who = await rowerByNum(new URL(req.url).searchParams.get("num"));
    if (!who) return no("No such rower.", 404);
    if (who.id !== me.id) {
      const { ids, dark } = await hiddenFrom(me.id);
      if (dark || ids.has(who.id)) return no("No such rower.", 404);
    }
    const [person] = await people(me.id, [who]);
    const rows = await db.$queryRaw<Row[]>`SELECT "elapsed", "distance", "spm", "watts", "pace", "hr", "view", "ended", EXTRACT(EPOCH FROM (NOW() - "updatedAt"))::float8 AS "age"
      FROM "RowLive" WHERE "participantId" = ${who.id} AND "distance" >= 1 AND "updatedAt" > NOW() - make_interval(secs => ${SHOWN_S}) LIMIT 1`;
    const r = rows[0];
    if (!r) return yes({ person, status: "off", line: null });
    const age = Math.max(0, Math.round(Number(r.age) * 10) / 10);
    const status = !r.ended && age <= LIVE_S ? "live" : "finished";
    const avgPace = r.distance > 0 ? Math.round((r.elapsed / r.distance) * 5000) / 10 : 0;
    return yes({
      person,
      status,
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
