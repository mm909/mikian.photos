import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";
import { followingIds } from "@/lib/rowSocial";
import { asRower, people, yes, type Person } from "../../social";
import { LIVE_S, hiddenFrom } from "../watching";
import { SIM_PERSON, simState, soloLine } from "@/app/row100k/devSims";

/* WHO IS ROWING NOW, for the feed's ROWING NOW strip and the LIVE marks on
 * a profile and a line of people (owner, 2026-11-29: "when someone is
 * rowing live, show them as LIVE"). GET: every rower whose line in RowLive
 * spoke in the last twenty seconds and has not ended, that the viewer may
 * see (../watching.ts hiddenFrom); the viewer too, first, so a phone on the
 * erg can be watched from the rower's own iPad. Whoever the viewer follows
 * comes next, then the most meters. While the lights are out, the viewer
 * alone.
 *
 * A line written by the live race or Row Club alone (an app from before the
 * beat) counts as rowing too; it has no split, so its average stands in. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MOST = 40;

type Line = { participantId: string; distance: number; elapsed: number; pace: number | null; spm: number; rowerNumber: number; displayName: string; instagram: string };

export type LiveNow = Person & { m: number; t: number; pace: number; spm: number };

export async function GET() {
  try {
    const got = await asRower();
    if ("denied" in got) return got.denied;
    const { me } = got;
    const [lines, { ids, dark }, follows] = await Promise.all([
      db.$queryRaw<Line[]>`SELECT l."participantId", l."distance", l."elapsed", l."pace", l."spm", p."rowerNumber", p."displayName", p."instagram"
        FROM "RowLive" l JOIN "RowParticipant" p ON p."id" = l."participantId"
        WHERE l."challenge" = ${CHALLENGE} AND NOT l."ended" AND l."distance" >= 1 AND l."updatedAt" > NOW() - make_interval(secs => ${LIVE_S})
          AND (p."rowerNumber" <> 0 OR l."participantId" = ${me.id})
        ORDER BY l."distance" DESC LIMIT ${MOST * 3}`,
      hiddenFrom(me.id),
      followingIds(me.id).catch(() => [] as string[]),
    ]);
    const fol = new Set(follows);
    const rank = (id: string) => (id === me.id ? 0 : fol.has(id) ? 1 : 2);
    const shown = lines
      .filter((l) => l.participantId === me.id || (!dark && !ids.has(l.participantId)))
      .sort((a, b) => rank(a.participantId) - rank(b.participantId) || b.distance - a.distance)
      .slice(0, MOST);
    const faces = await people(
      me.id,
      shown.map((l) => ({ id: l.participantId, rowerNumber: l.rowerNumber, displayName: l.displayName, instagram: l.instagram })),
    );
    const rowers: LiveNow[] = faces.map((f, i) => {
      const l = shown[i];
      const avg = l.distance > 0 ? (l.elapsed / l.distance) * 500 : 0;
      return { ...f, m: Math.floor(l.distance), t: Math.round(l.elapsed * 10) / 10, pace: l.pace && l.pace > 0 ? l.pace : Math.round(avg * 10) / 10, spm: l.spm };
    });
    /* THE DEV APP'S MADE-UP ROWER (row100k/devSims.ts), first, for an admin alone. */
    if (got.viewer.isAdmin) {
      const sim = (await simState()).solo;
      if (sim) {
        const v = soloLine(sim.start);
        if (!v.ended) rowers.unshift({ ...SIM_PERSON, m: v.m, t: v.t, pace: v.pace, spm: v.spm });
      }
    }
    return yes({ rowers });
  } catch (err) {
    console.error("row app live now: failed", err);
    return yes({ rowers: [] });
  }
}
