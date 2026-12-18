import { activeBlackout } from "@/lib/blackout";
import { hiddenRowers } from "@/lib/rowSocial";
import { backyardClosedTo } from "@/app/row100k/backyard";
import { putSimState, simState } from "@/app/row100k/devSims";
import { eventOf, metersKey, metersPath, rehearsalOf, setEnded, viewOf, windowFor, type Window } from "@/app/row100k/metersEvent";
import { asRower, no, yes } from "../social";
import { hiddenFrom } from "../live/watching";

/* THE METERS EVENT, everything of it in one answer (row100k/metersEvent.ts has what it is and what
 * counts; owner, 2026-12-17: "on the event screen we want to keep track of 3 things: our total number of
 * meters rowed, who's rowing right now, and who's on the leaderboard, who's rowed the most").
 *
 * GET ?event=backyard-row
 *   { event, name, state: "before" | "open" | "over", startsAt, endedAt, now, total, rowers,
 *     rowing: [{ name, num, n, m, me }], board: [{ place, name, num, n, meters, rowing, me }] (ten),
 *     me (the viewer's own line when outside the ten), rehearsal }
 *   and, to an admin, admin: { overlay, end, reopen }: the stream overlay's keyed address, and which of
 *   the two it can do now.
 * GET ?event=&key=   for the stream overlay (row100k/meters/[event]), which has no sign-in: the key in
 *   the address stands in for one, and the answer is only what the overlay draws:
 *   { name, state, startsAt, total, rowing: [{ name, m }], board: [{ place, name, meters, rowing }] }.
 * POST { event, action: "end" | "reopen", rehearsal }   an admin's. `rehearsal` says which one the phone
 *   was looking at, so ending a rehearsal can never end the day itself.
 *
 * IN DEVELOPMENT with the backyard row (backyard.ts BACKYARD_LIVE): an admin's alone in production, and
 * the store app is never an admin. THE REHEARSAL (devSims.ts `meters`) is an admin's alone always. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Nobody's view (the overlay's): every private rower hidden, and whether the lights are out. A minute. */
let nobody: { at: number; hidden: Set<string>; dark: boolean } | null = null;
async function hiddenFromNobody() {
  if (nobody && Date.now() - nobody.at < 60_000) return nobody;
  const [ids, blackout] = await Promise.all([hiddenRowers(null), activeBlackout()]);
  return (nobody = { at: Date.now(), hidden: new Set(ids), dark: blackout.active });
}

export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams;
    const def = eventOf(q.get("event"));
    if (!def) return no("Not found.", 404);
    const now = Date.now();
    const key = q.get("key");
    if (key) {
      const rehearsal = key === metersKey(def.key, true);
      if (!rehearsal && key !== metersKey(def.key)) return no("Not found.", 404);
      const real = await windowFor(def, now);
      const w = rehearsal ? rehearsalOf((await simState()).meters, real, now) : real;
      if (!w) return no("Not found.", 404);
      const { hidden, dark } = await hiddenFromNobody();
      const v = await viewOf(def, w, { id: null, hidden, dark }, rehearsal, now);
      /* ONLY WHAT THE OVERLAY DRAWS. The key sits in an address a streaming program holds, so its answer
         is the total, the names and their meters: no rower's number, no viewer, nothing of an admin's. */
      return yes({
        name: v.name,
        state: v.state,
        startsAt: v.startsAt,
        total: v.total,
        rowing: v.rowing.map((r) => ({ name: r.name, m: r.m })),
        board: v.board.map((l) => ({ place: l.place, name: l.name, meters: l.meters, rowing: l.rowing })),
      });
    }
    const got = await asRower();
    if ("denied" in got) return got.denied;
    const { viewer, me } = got;
    if (backyardClosedTo(viewer.isAdmin)) return no("Not found.", 404);
    const real = await windowFor(def, now);
    const sim = viewer.isAdmin ? rehearsalOf((await simState()).meters, real, now) : null;
    const w: Window = sim ?? real;
    const { ids, dark } = await hiddenFrom(me.id);
    const view = await viewOf(def, w, { id: me.id, hidden: ids, dark }, !!sim, now);
    return yes({ ...view, ...(viewer.isAdmin ? { admin: { overlay: metersPath(def.key, !!sim), end: w.state === "open", reopen: w.state === "over" && w.ended && now < w.hard } } : {}) });
  } catch (err) {
    console.error("row app meters event: failed", err);
    return no("Could not read the event just now.", 500);
  }
}

export async function POST(req: Request) {
  try {
    const got = await asRower();
    if ("denied" in got) return got.denied;
    const { viewer, me } = got;
    if (!viewer.isAdmin) return no("Not found.", 404);
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const def = eventOf(body?.event);
    const end = body?.action === "end";
    if (!def || (!end && body?.action !== "reopen")) return no("Say end or reopen.", 400);
    const now = Date.now();
    const s = await simState();
    const sim = rehearsalOf(s.meters, await windowFor(def, now), now);
    if (!!sim !== (body?.rehearsal === true)) return no("Look again: that changed.", 409);
    if (sim && s.meters) {
      if (end ? sim.state !== "open" : !(sim.state === "over" && sim.ended)) return no(end ? "It is not open." : "It cannot be opened again.", 409);
      s.meters = end ? { ...s.meters, end: now } : { at: s.meters.at, start: s.meters.start };
      await putSimState(s);
      return yes({});
    }
    const did = await setEnded(def, end, me.id, now);
    if ("error" in did) return no(did.error, 409);
    return yes({});
  } catch (err) {
    console.error("row app meters event: could not end or reopen", err);
    return no("That did not save.", 500);
  }
}
