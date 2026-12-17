import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";
import { rateLimit } from "@/lib/rateLimit";
import { LOBBY_SEL, LOCKOUT_MS, OPT_CLOSE_MS, SIM_FIELD, SIM_HOST, closeIfOver, codeOf, courseMetersOf, dropAtLockout, ergsOf, followOf, ergSetOf, heatKey, heatOf, lobbiesClosedTo, mayView, openForMs, raceCapMs, resultOf, type RaceResult } from "@/app/row100k/lobbies";
import { allBoatsOf, simLine, trailOf, boatFull, bestAt, pidOf, putLine, putStrokes, simSnapshot, snapOf, strokesOf, type LiveSnap } from "@/app/row100k/raceday2Live";
import { raceScreenPath } from "@/app/row100k/raceScreen";
import { fmtRaceSeconds } from "@/app/row100k/raceday2";
import { asDev, asRace, lineAsDev, simFieldOf, simK } from "@/app/row100k/devSims";
import { asRower, no } from "../../social";

/* A LOBBY'S RACE, LIVE: race day's live store (raceday2Live.ts) under LOBBY_BASE + the lobby's
 * number, read and written as a wave's is. GET ?id= (and &k= for one boat, &sim= for the owner's
 * made-up field); POST { id, m, t, spm, pace, ended, watts, hr, curve } from a member's PM5 every
 * two seconds. A member's result is kept on their membership when they finish.
 *
 * THE DIRECTOR'S ERGS (owner, 2026-12-13): the director may send for a rower on a monitor on their
 * own phone, `asNum` the rower's number, when that rower is in the race (erg/roomErgs.ts). ANY PHONE'S
 * ERGS (12-16c, "Any user may add ergs to their phone for a race"): so may the phone a rower was put on
 * an erg of (lobbies.ts ergsOf); while they are on it, their own phone does not race for them.
 * THE LOCKOUT (lobbies.ts dropAtLockout): every read near the gun puts out who is not connected;
 * `lockoutAt` is when.
 * Every answer carries the race's code, whether the reader directs it, and the director's last
 * SET EVERY ERG (lobbies.ts ergSetOf).
 *
 * HEATS (owner, 2026-12-14: "the viewers of the race are always just viewing whatever the current
 * live status is"): the read is the heat on the water now, with `heat` and `heats`; &heat=N reads an
 * earlier heat's board for its results. `seated`: the reader is on an erg in this heat, so their own
 * PM5 is not asked for. `follow`: the link to share; `screen` (the director's): the TV board's and
 * the stream overlay's. The simulator's race (SIM_HOST) is made up off its gun. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const num = (v: unknown, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
};
const SEL = LOBBY_SEL;

/* Who is in a race, held five seconds (every watcher reads every two). */
const racersMemo = new Map<string, { at: number; keys: string[] }>();
async function racersOf(lobbyId: string): Promise<string[]> {
  const m = racersMemo.get(lobbyId);
  if (m && Date.now() - m.at < 5000) return m.keys;
  const keys = (await db.rowLobbyMember.findMany({ where: { lobbyId, joinedAt: { not: null } }, select: { participantId: true } })).map((x) => `l:${x.participantId}`);
  racersMemo.set(lobbyId, { at: Date.now(), keys });
  return keys;
}
/* The end as the race's read carries it (lobbies.ts closeIfOver): when, why, the limit, the board. */
const endOut = (r: RaceResult | null) => (r ? { at: r.at, why: r.why, cap: r.cap, board: r.board } : null);

/* THE SIMULATOR'S RACE, as everyone reads it: its made-up field off its gun. THE RACE ABOUT TO START
   TAKES REAL ROWERS (owner, 2026-12-15: "let's simulate a race about to start"): the made-up twelve and
   whoever opted in, their PM5s' lines beside them. The 300 stays made up. */
type LobbyLite = { id: string; title: string; startsAt: Date; meters: number; heat?: number | null };
async function simBoard(l: LobbyLite, n: number, gun: number, meters: number, judgeIt: boolean): Promise<{ snap: LiveSnap | null; end: RaceResult | null }> {
  const field = await simFieldOf(l.id);
  const made = simSnapshot(n, field, gun, 1, undefined, { title: l.title, meters });
  let snap: LiveSnap | null = made ? asRace(asDev(made)) : null;
  let racers = (snap?.boats ?? []).map((b) => b.k);
  let heard = (snap?.boats ?? []).map((b) => ({ ...b, age: 0 }));
  if (snap && field === SIM_FIELD) {
    const meta = { format: "single" as const, title: l.title, startsAt: gun, meters };
    const real = await snapOf(n, meta);
    const boats = [...real.boats, ...snap.boats].sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.m - a.m));
    snap = { ...snap, boats, remote: boats.length };
    racers = [...racers, ...(await racersOf(l.id))];
    heard = [...heard, ...(await allBoatsOf(n, meta))];
  }
  return { snap, end: judgeIt ? await closeIfOver(l, heard, racers) : null };
}

export async function GET(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (lobbiesClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const q = new URL(req.url).searchParams;
  const l = await db.rowLobby.findUnique({ where: { id: q.get("id") ?? "" }, select: SEL });
  if (!l || l.cancelledAt || (l.hostId === SIM_HOST && !viewer.isAdmin) || !(await mayView(l, me.id))) return no("That lobby is gone.", 404);
  const cur = heatOf(l);
  const want = Math.round(Number(q.get("heat")));
  const heat = Number.isInteger(want) && want >= 1 && want < cur ? want : cur;
  const past = heat !== cur ? await db.rowLobbyHeat.findUnique({ where: { lobbyId_n: { lobbyId: l.id, n: heat } } }) : null;
  const gun = past?.startsAt?.getTime() ?? l.startsAt.getTime();
  const meters = past?.meters ?? l.meters;
  const n = heatKey(l.num, heat);
  const heats = Math.max(cur, (await db.rowLobbyHeat.aggregate({ where: { lobbyId: l.id }, _max: { n: true } }))._max.n ?? 1);
  if (heat === cur && l.hostId !== SIM_HOST) await dropAtLockout(l).catch(() => null);
  const seat0 = await db.rowLobbySeat.findFirst({ where: { lobbyId: l.id, heat: cur, participantId: me.id }, select: { erg: true } });
  /* On an erg on someone's phone (12-16c): that is the reader's seat, with whose phone. */
  const onPhone = seat0 ? null : (await ergsOf(l.id).catch(() => ({ on: {} as Record<string, { by: string; byName: string; erg: number }> }))).on[me.id];
  const seat = seat0 ?? (onPhone && onPhone.by !== me.id ? { erg: onPhone.erg, by: onPhone.byName } : null);
  /* THE CLOCK'S TWO OTHER MARKS (owner, 2026-12-15): opting in closes at `optCloseAt`; the race is
     called at `capAt` whoever is still rowing (lobbies.ts raceCapMs). */
  const times = { optCloseAt: gun - OPT_CLOSE_MS, lockoutAt: gun - LOCKOUT_MS, capAt: gun + raceCapMs(meters) };
  const extra = { ...times, code: codeOf(l), heat, heats, seated: seat ? { erg: seat.erg, ...("by" in seat ? { by: seat.by } : {}) } : null, follow: followOf(l), director: l.hostId === me.id, set: await ergSetOf(l.id), screen: { tv: raceScreenPath(l.id, false), overlay: raceScreenPath(l.id, true) } };
  /* THE SIMULATOR'S RACE: its field made up off its own gun, for everyone who may see it. */
  if (l.hostId === SIM_HOST && !q.get("sim")) {
    const k = q.get("k");
    if (k) {
      const sl = lineAsDev(simLine(n, simK(k), gun, 1, meters));
      const line = sl ? { ...sl, room: false } : null;
      return line ? NextResponse.json({ ok: true, line, now: Date.now() }, { headers: NO_STORE }) : no("Not on the water.", 404);
    }
    const { snap, end } = await simBoard(l, n, gun, meters, heat === cur);
    return NextResponse.json({ ok: true, ...(snap ?? {}), sim: false, me: `l:${me.id}`, end: endOut(end), ...extra }, { headers: NO_STORE });
  }
  if (q.get("sim") && viewer.isAdmin && q.get("k")) {
    const line = simLine(n, q.get("k") ?? "", Number(q.get("start")) || Date.now(), num(q.get("speed") ?? 1, 1, 60), meters, num(q.get("from") ?? 0, 0, 20_000));
    return line ? NextResponse.json({ ok: true, line, now: Date.now() }, { headers: NO_STORE }) : no("Not on the water.", 404);
  }
  if (q.get("sim") && viewer.isAdmin) {
    const snap = simSnapshot(n, Math.round(num(q.get("sim"), 1, 2000)), Number(q.get("start")) || Date.now() + 10_000, num(q.get("speed") ?? 1, 1, 60), undefined, { title: l.title, meters });
    return NextResponse.json({ ok: true, ...snap, ...extra }, { headers: NO_STORE });
  }
  const k = q.get("k");
  if (k) {
    const line = await boatFull(n, k, num(q.get("from") ?? 0, 0, 20_000), undefined, q.get("strokes") !== "0");
    return line ? NextResponse.json({ ok: true, line, now: Date.now() }, { headers: NO_STORE }) : no("Not on the water.", 404);
  }
  /* A race by the clock: its boats are not stopped at the meters it is kept as (courseMetersOf); the
     read still says the race's own meters. */
  const meta = { format: "single" as const, title: l.title, startsAt: gun, meters: heat === cur ? courseMetersOf(l) : meters };
  const snap = { ...(await snapOf(n, meta)), meters };
  /* THE END, judged on every read of the heat on the water (lobbies.ts closeIfOver); an earlier heat
     reads its own result. */
  const end = heat === cur ? (Date.now() >= gun + 20_000 ? await closeIfOver(l, await allBoatsOf(n, meta), await racersOf(l.id)) : null) : await resultOf(l.id, heat);
  return NextResponse.json({ ok: true, ...snap, me: `l:${me.id}`, end: endOut(end), ...extra }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (lobbiesClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.", 400);
  const l = await db.rowLobby.findUnique({ where: { id: String(body.id ?? "") }, select: SEL });
  if (!l || l.cancelledAt) return no("That lobby is gone.", 404);
  /* The race about to start (the twelve) takes real rowers; the 300 does not. */
  if (l.hostId === SIM_HOST && (await simFieldOf(l.id)) !== SIM_FIELD) return no("That race is the simulator's.", 409);
  const at = l.startsAt.getTime();
  const heat = heatOf(l);
  if (Date.now() < at - 20 * 60_000 || Date.now() > at + openForMs(l.meters)) return no("That lobby is not on the water.", 409);
  /* The director, for a rower on a monitor on the director's phone; any phone, for a rower it was put
     on an erg of (12-16c). */
  const asNum = Number.isInteger(Number(body.asNum)) && body.asNum !== undefined && body.asNum !== null ? Number(body.asNum) : null;
  const other = asNum !== null ? await db.rowParticipant.findFirst({ where: { rowerNumber: asNum, challenge: CHALLENGE }, select: { id: true, displayName: true } }) : null;
  if (asNum !== null && !other) return no("No such rower.", 404);
  const book = await ergsOf(l.id).catch(() => ({ on: {} as Record<string, { by: string; byName: string; erg: number }> }));
  if (other && other.id !== me.id && l.hostId !== me.id && book.on[other.id]?.by !== me.id) return no("They're not on an erg on this phone.", 403);
  /* On an erg on another phone: that phone speaks for this rower, not their own. */
  if (!other && book.on[me.id] && book.on[me.id].by !== me.id) return no(`You're on erg ${book.on[me.id].erg} on ${book.on[me.id].byName}'s phone.`, 409);
  const as = other ? other.id : me.id;
  const who = other ?? me;
  if (!who) return no("No such rower.", 404);
  const m = await db.rowLobbyMember.findFirst({ where: { lobbyId: l.id, participantId: who.id, joinedAt: { not: null } } });
  if (!m) return no(as === me.id ? "Join it first." : "Add them to the race first.", 403);
  const rl = await rateLimit({ key: `lobby-live:${me.id}`, limit: as === me.id ? 90 : 900, windowSec: 60 });
  if (!rl.ok) return no("Slow down.", 429);
  const n = heatKey(l.num, heat);
  const course = courseMetersOf(l);
  const meters = num(body.m, 0, course);
  const t = num(body.t, 0, 4 * 3600);
  const ended = body.ended === true || meters >= course;
  /* Every stroke and the rower's best at the distance (12-14, raceday2Live.ts putStrokes, bestAt). */
  const best = await bestAt(who.id, l.meters);
  await putLine(n, {
    k: `l:${who.id}`,
    best: best ? fmtRaceSeconds(best) : null,
    pid: pidOf(body.pid),
    name: who.displayName,
    room: as !== me.id,
    m: meters,
    t,
    spm: Math.round(num(body.spm, 0, 80)),
    pace: num(body.pace, 0, 600),
    ended,
    at: Date.now(),
    watts: Math.round(num(body.watts, 0, 2000)),
    hr: body.hr == null ? null : Math.round(num(body.hr, 0, 250)),
    curve: Array.isArray(body.curve) ? (body.curve as unknown[]).slice(0, 64).map((x) => Math.round(num(x, 0, 2000))) : [],
    trail: trailOf(body.trail),
    /* An early start, as the phone saw it at the gun (RaceRoom.tsx): kept, said on the results. */
    ...(typeof body.early === "number" && body.early >= 1 ? { earlyS: Math.round(num(body.early, 0, 600) * 10) / 10 } : {}),
  });
  await putStrokes(n, `l:${who.id}`, pidOf(body.pid), strokesOf(body.strokes));
  /* The result, kept for the rower's history once they are home. */
  if (ended && m.seconds === null) await db.rowLobbyMember.update({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: who.id } }, data: { meters: Math.round(meters), seconds: t, finishedAt: new Date() } });
  /* And on their erg in this heat, for the heat's results. */
  if (ended) await db.rowLobbySeat.updateMany({ where: { lobbyId: l.id, heat, participantId: who.id, seconds: null }, data: { meters: Math.round(meters), seconds: t } });
  const snap = l.hostId === SIM_HOST ? ((await simBoard(l, n, at, l.meters, false)).snap ?? {}) : await snapOf(n, { format: "single", title: l.title, startsAt: at, meters: course });
  return NextResponse.json({ ok: true, me: `l:${me.id}`, kept: true, ...snap, meters: l.meters, code: codeOf(l), heat, director: l.hostId === me.id, set: await ergSetOf(l.id) }, { headers: NO_STORE });
}
