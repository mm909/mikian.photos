import { COUNTDOWN_S, join, lobbyOut, members, newId, readLobby, warmth, writeLobby, type Lobby } from "@/app/row100k/club";
import { asRower, no, yes } from "../social";

/* ROW CLUB'S LOBBY (row100k/club.ts). GET: the open lobby, or null, and
 * whether this viewer may run one. POST { action }:
 *   open   { title?, meters?, pretend? }  admin: a new lobby, waiting; with no
 *                                         `meters` (the app since 11-28),
 *                                         everyone rows their own piece
 *   start { inS? }                        admin: the row starts in ten seconds,
 *                                         or in `inS` seconds (a start time
 *                                         the host picked, as seconds from
 *                                         now on his phone's clock)
 *   unstart                               admin: a start not yet reached is
 *                                         taken back, and the lobby waits
 *   end                                   admin: the lobby closes
 *   pretend { on }                        admin: the made-up rowers on or off
 *   join                                  any rower: into the open lobby
 * Answers what GET answers. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const METERS = [500, 1000, 2000, 5000, 6000, 10000];

async function answer(meId: string, canHost: boolean) {
  const l = await readLobby();
  if (!l) return yes({ lobby: null, canHost });
  const [list, warm] = await Promise.all([members(l.id), warmth(l.id)]);
  return yes({ lobby: lobbyOut(l, list, meId, warm), canHost, countdown: COUNTDOWN_S });
}

export async function GET() {
  try {
    const got = await asRower();
    if ("denied" in got) return got.denied;
    return answer(got.me.id, got.viewer.isAdmin);
  } catch (err) {
    console.error("row club: read failed", err);
    return yes({ lobby: null, canHost: false });
  }
}

export async function POST(req: Request) {
  try {
    const got = await asRower();
    if ("denied" in got) return got.denied;
    const { viewer, me } = got;
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const action = body?.action;
    const by = me.id;
    const l = await readLobby();
    if (action === "join") {
      if (!l) return no("No Row Club is open.", 404);
      await join(l.id, me.id);
      return answer(me.id, viewer.isAdmin);
    }
    if (!viewer.isAdmin) return no("Only the host can do that.", 403);
    if (action === "open") {
      const meters = METERS.includes(Number(body?.meters)) ? Number(body?.meters) : 0;
      const title = typeof body?.title === "string" && body.title.trim() ? body.title.trim().slice(0, 40) : "ROW CLUB";
      const next: Lobby = { id: newId(), title, meters, openedAt: Date.now(), startsAt: null, endedAt: null, pretend: body?.pretend === true };
      await writeLobby(next, by);
      await join(next.id, me.id);
      return answer(me.id, true);
    }
    if (!l) return no("No Row Club is open.", 404);
    if (action === "start") {
      if (l.startsAt) return answer(me.id, true);
      /* A set start, up to twelve hours out; never under the ten second count. */
      const inS = typeof body?.inS === "number" && Number.isFinite(body.inS) ? Math.min(12 * 3600, Math.max(COUNTDOWN_S, body.inS)) : COUNTDOWN_S;
      await writeLobby({ ...l, startsAt: Date.now() + inS * 1000 }, by);
      return answer(me.id, true);
    }
    if (action === "unstart") {
      if (l.startsAt && l.startsAt > Date.now()) await writeLobby({ ...l, startsAt: null }, by);
      return answer(me.id, true);
    }
    if (action === "pretend") {
      await writeLobby({ ...l, pretend: body?.on === true }, by);
      return answer(me.id, true);
    }
    if (action === "end") {
      await writeLobby({ ...l, endedAt: Date.now() }, by);
      return answer(me.id, true);
    }
    return no("Not an action.", 400);
  } catch (err) {
    console.error("row club: write failed", err);
    return no("Row Club could not be saved. Try again.", 500);
  }
}
