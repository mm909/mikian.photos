import { rateLimit } from "@/lib/rateLimit";
import { YARDS_MAX, backyardClosedTo, backyardPath, beat, joinSession, leaveSession, openSession, putSession, sessionByCode, sessionOf, sessions, viewOf, type Session } from "@/app/row100k/backyard";
import { asRower, no, yes } from "../social";

/* THE BACKYARD ROW, for the app (row100k/backyard.ts has what it is). In development: an admin's alone in
 * production, and the store app is never one.
 *
 * GET             { list }  the sessions on, to come, and over in the last day
 * GET ?id=        { view, me, host, screen: { tv, overlay } }
 * GET ?code=      { id }
 * POST { action }
 *   open   { title, startsAt, everyMin, meters, yards, strict, sim? }   host one; its host is in it
 *   edit   { id, title?, startsAt?, yards? }   the host: move it before it starts; more or fewer yards any time
 *   cancel { id }                              the host
 *   join   { id }   leave { id }
 *   beat   { id, n, m, pace, spm }             where this rower is in yard n */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const int = (v: unknown, lo: number, hi: number, or: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : or;
};
const num = (v: unknown, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(hi, n)) : 0;
};
const YEAR_MS = 366 * 86_400_000;
const out = async (s: Session, meId: string) => ({ view: await viewOf(s), me: `l:${meId}`, host: s.hostId === meId, screen: { tv: backyardPath(s.id), overlay: backyardPath(s.id, true) } });

export async function GET(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (backyardClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const q = new URL(req.url).searchParams;
  const code = q.get("code");
  if (code) {
    const s = await sessionByCode(code);
    return s ? yes({ id: s.id }) : no("No race has that code.", 404);
  }
  const id = q.get("id");
  if (id) {
    const s = await sessionOf(id);
    return s ? yes(await out(s, me.id)) : no("That one is gone.", 404);
  }
  const views = await Promise.all((await sessions()).slice(0, 10).map(viewOf));
  return yes({
    list: views.map((v) => {
      const mine = v.rowers.find((r) => r.k === `l:${me.id}`);
      return { id: v.id, title: v.title, sim: v.sim, host: v.hostId === me.id, startsAt: v.startsAt, everyMin: v.everyMin, meters: v.meters, yards: v.yards, strict: v.strict, state: v.state, n: v.n, next: v.next, together: v.together, rowers: v.rowers.filter((r) => !r.left).length, onWater: v.onWater, mine: !!mine && !mine.left, good: mine?.good ?? 0 };
    }),
  });
}

export async function POST(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (backyardClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.", 400);
  const rl = await rateLimit({ key: `backyard:${me.id}`, limit: 60, windowSec: 60 });
  if (!rl.ok) return no("Slow down.", 429);
  if (body.action === "open") {
    const startsAt = Number(body.startsAt);
    const sim = body.sim === true && viewer.isAdmin;
    /* A REHEARSAL MAY START IN THE PAST (owner, 2026-12-17: "test the 23rd from the couch"): a made-up one
       opened part way through, so yard 3 or the last two minutes is one tap away. The made-up rowers are
       worked out from the clock, so they are where they would be. */
    if (!Number.isFinite(startsAt) || startsAt < Date.now() - (sim ? 86_400_000 : 60_000) || startsAt > Date.now() + YEAR_MS) return no("Pick a start in the next year.", 400);
    const s = await openSession(me, { title: str(body.title, 40) || "Backyard row", startsAt, everyMin: int(body.everyMin, sim ? 2 : 15, 240, 60), meters: int(body.meters, sim ? 100 : 500, 50_000, 10_000), yards: int(body.yards, 1, YARDS_MAX, 5), strict: body.strict === true, sim });
    return yes({ id: s.id, code: s.code });
  }
  const s = await sessionOf(str(body.id, 20));
  if (!s) return no("That one is gone.", 404);
  const host = s.hostId === me.id;
  switch (body.action) {
    case "beat": {
      const r = await beat(s, me.id, { n: int(body.n, 1, YARDS_MAX, 0), m: num(body.m, s.meters), pace: num(body.pace, 600), spm: Math.round(num(body.spm, 80)) });
      return typeof r === "string" ? no(r, 409) : yes(await out(s, me.id));
    }
    case "join": {
      if (Date.now() >= s.startsAt + s.yards * s.everyMin * 60_000) return no("That one is over.", 409);
      if (s.strict && Date.now() >= s.startsAt) return no("It has started. Last one standing takes nobody in after the first yard.", 409);
      await joinSession(s, me.id);
      return yes(await out(s, me.id));
    }
    case "leave":
      await leaveSession(s, me.id);
      return yes(await out(s, me.id));
    case "edit": {
      if (!host) return no("Only the host can change it.", 403);
      const next = { ...s };
      if (typeof body.title === "string") next.title = str(body.title, 40) || s.title;
      if (body.startsAt !== undefined && Number(body.startsAt) !== s.startsAt) {
        const at = Number(body.startsAt);
        if (Date.now() >= s.startsAt) return no("It has started.", 409);
        if (!Number.isFinite(at) || at < Date.now() || at > Date.now() + YEAR_MS) return no("Pick a time still to come.", 400);
        next.startsAt = at;
      }
      /* One more, or fewer, while it runs: never fewer than the yard on now. */
      if (body.yards !== undefined) next.yards = Math.max(int(body.yards, 1, YARDS_MAX, s.yards), Math.min(YARDS_MAX, Math.floor((Date.now() - s.startsAt) / (s.everyMin * 60_000)) + 1));
      await putSession(next, me.id);
      return yes(await out(next, me.id));
    }
    case "cancel":
      if (!host) return no("Only the host can cancel it.", 403);
      await putSession({ ...s, cancelledAt: Date.now() }, me.id);
      return yes();
    default:
      return no("Unknown action.", 400);
  }
}
