import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";
import { rateLimit } from "@/lib/rateLimit";
import { LOBBY_BASE, LOBBY_SEL, OPEN_AFTER_MS, SIM_HOST, codeOf, followOf, ergSetOf, heatKey, heatOf, lobbiesClosedTo, mayView } from "@/app/row100k/lobbies";
import { simLine, trailOf, boatFull, boatLine, bestAt, pidOf, putLine, putStrokes, simSnapshot, snapOf, strokesOf } from "@/app/row100k/raceday2Live";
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
 * own phone, `asNum` the rower's number, when that rower is in the race (erg/roomErgs.ts).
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
  const seat = await db.rowLobbySeat.findFirst({ where: { lobbyId: l.id, heat: cur, participantId: me.id }, select: { erg: true } });
  const extra = { code: codeOf(l), heat, heats, seated: seat ? { erg: seat.erg } : null, follow: followOf(l), director: l.hostId === me.id, set: await ergSetOf(l.id), ...(l.hostId === me.id || viewer.isAdmin ? { screen: { tv: raceScreenPath(l.id, false), overlay: raceScreenPath(l.id, true) } } : {}) };
  /* THE SIMULATOR'S RACE: its field made up off its own gun, for everyone who may see it. */
  if (l.hostId === SIM_HOST && !q.get("sim")) {
    const k = q.get("k");
    if (k) {
      const sl = lineAsDev(simLine(n, simK(k), gun, 1, meters));
      const line = sl ? { ...sl, room: false } : null;
      return line ? NextResponse.json({ ok: true, line, now: Date.now() }, { headers: NO_STORE }) : no("Not on the water.", 404);
    }
    const snap = simSnapshot(n, await simFieldOf(l.id), gun, 1, undefined, { title: l.title, meters });
    return NextResponse.json({ ok: true, ...(snap ? asRace(asDev(snap)) : {}), sim: false, me: `l:${me.id}`, ...extra }, { headers: NO_STORE });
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
  const snap = await snapOf(n, { format: "single", title: l.title, startsAt: gun, meters });
  return NextResponse.json({ ok: true, ...snap, me: `l:${me.id}`, ...extra }, { headers: NO_STORE });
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
  if (l.hostId === SIM_HOST) return no("That race is the simulator's.", 409);
  const at = l.startsAt.getTime();
  const heat = heatOf(l);
  if (Date.now() < at - 20 * 60_000 || Date.now() > at + OPEN_AFTER_MS) return no("That lobby is not on the water.", 409);
  /* The director, for a rower on a monitor on the director's phone. */
  const asNum = l.hostId === me.id && Number.isInteger(Number(body.asNum)) && body.asNum !== undefined ? Number(body.asNum) : null;
  const other = asNum !== null ? await db.rowParticipant.findFirst({ where: { rowerNumber: asNum, challenge: CHALLENGE }, select: { id: true, displayName: true } }) : null;
  if (asNum !== null && !other) return no("No such rower.", 404);
  const as = other ? other.id : me.id;
  const who = other ?? me;
  if (!who) return no("No such rower.", 404);
  const m = await db.rowLobbyMember.findFirst({ where: { lobbyId: l.id, participantId: who.id, joinedAt: { not: null } } });
  if (!m) return no(as === me.id ? "Join it first." : "Add them to the race first.", 403);
  const rl = await rateLimit({ key: `lobby-live:${me.id}`, limit: as === me.id ? 90 : 900, windowSec: 60 });
  if (!rl.ok) return no("Slow down.", 429);
  const n = heatKey(l.num, heat);
  const meters = num(body.m, 0, l.meters);
  const t = num(body.t, 0, 4 * 3600);
  const ended = body.ended === true || meters >= l.meters;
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
  });
  await putStrokes(n, `l:${who.id}`, pidOf(body.pid), strokesOf(body.strokes));
  /* The result, kept for the rower's history once they are home. */
  if (ended && m.seconds === null) await db.rowLobbyMember.update({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: who.id } }, data: { meters: Math.round(meters), seconds: t, finishedAt: new Date() } });
  /* And on their erg in this heat, for the heat's results. */
  if (ended) await db.rowLobbySeat.updateMany({ where: { lobbyId: l.id, heat, participantId: who.id, seconds: null }, data: { meters: Math.round(meters), seconds: t } });
  const snap = await snapOf(n, { format: "single", title: l.title, startsAt: at, meters: l.meters });
  return NextResponse.json({ ok: true, me: `l:${me.id}`, kept: true, ...snap, code: codeOf(l), heat, director: l.hostId === me.id, set: await ergSetOf(l.id) }, { headers: NO_STORE });
}
