import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { blockedIds } from "@/lib/rowSocial";
import { notifyLobbyInvite } from "@/lib/rowNotify";
import { LOBBY_SEL, wavesHidden, wavesOfLobbies, OPEN_AFTER_MS, OPT_CLOSE_MS, SERIES_MAX, SIM_HOST, byCode, clashFor, codeOf, dropAtLockout, ergsOf, followOf, seriesNow, creditIn, ergSetOf, heatOf, heatsOut, putErgSet, inWithout, invitesOff, offErg, onErg, ownIn, passOf, putOut, healLeftIn, rowersByNum, lobbiesClosedTo, lobbiesOut, mayView, mineIn, metersOfWorkout, openForMs, raceWorkoutIn, resultsOf, settle, newCode, setInvitesOff, LOCKOUT_MS, type LobbyRow } from "@/app/row100k/lobbies";
import { raceScreenPath } from "@/app/row100k/raceScreen";
import { asRower, no, yes } from "../social";

/* Races a director may start in a day (see the open action). */
const RACES_A_DAY = 10;
/* How far ahead a race may be started or moved: a year (12-16c; it was two weeks). */
const AHEAD_MS = 366 * 86_400_000;

/* LOBBIES (row100k/lobbies.ts). Live for every rower (12-16).
 *
 * GET              { open, invites, mine, history, invitesOff }
 *                  open: public lobbies not yet done; invites: lobbies this rower was asked to;
 *                  mine: lobbies they host or joined, not done; history: done ones they rowed
 * GET ?id=         { lobby, heats, follow, screen? } one lobby, with results once it is done, its
 *                  heats and who is on which erg, the link to follow it, and (its director) the
 *                  TV board's and the stream overlay's
 * POST { action }
 *   open    { title, startsAt (ms), meters, private,     a new race (+ workout: a time or intervals race,
 *             workout? }                                 12-16c, row100k/lobbies.ts raceWorkoutIn); startsAt any minute (12-16), any day
 *                                                        up to a year ahead (12-16c);
 *                                                        nothing of race day (12-16b: its waves are
 *                                                        made ahead, scripts/raceday-waves.mjs);
 *                                                        its director in it, its code
 *                                                        four random digits; any distance 100 m
 *                                                        to 50 km (owner, 2026-12-14: "an autofill
 *                                                        ... but then letting us input something")
 *           + repeat { times, everyMin, titles? }        a repeating race (lobbies.ts seriesNow): that
 *                                                        many races, everyMin apart, one code
 *   cancel  { id, all? }                                 all: the series' races still to come too
 *   edit    { id, startsAt?, title?, private? }          the host: move it, rename it
 *   cancel  { id }                                       the host: gone, and its invites with it
 *   join    { id, password? }   leave { id }   decline { id }   (leave: the director too, 12-16b)
 *   invite  { id, rowerNumbers: number[] }               anyone in the lobby; not across a block,
 *                                                        not one who turned invites off
 *   add     { id, rowerNumbers: number[] }               the director: puts them IN the race (owner,
 *                                                        2026-12-13: "similar to tagging someone on
 *                                                        Instagram"); lobbies.ts creditIn
 *   remove  { id, rowerNumber }                          the director, or an admin: a rower out of the race
 *                                                        before the gun, off their erg, as if never asked
 *                                                        (they may opt in again); 12-17
 *   notme   { id }                                       out of a race someone put them in, result,
 *                                                        erg and all
 *   code    { code, peek? }                              join by the race's code: having it is being
 *                                                        invited; peek: asked to it, not yet in
 *   set     { id, meters }                               the director: every monitor in the race to this
 *                                                        piece, through each racer's phone (ergSetOf)
 *   seats   { id, heat, seats: [{ erg, rowerNumber }] }  the director: who is on which erg in a heat,
 *                                                        each one credited (creditIn); answers who
 *                                                        could not be put in
 *   heat    { id, n, inS? }                              the director: heat n on the water, its gun
 *                                                        inS seconds off (three minutes)
 *   gun     { id, inS }                                  the director: the heat on the water starts
 *                                                        inS seconds from now
 *   invitesOff { on }
 *   onerg   { id, rowerNumber, erg }                     on erg `erg` of this phone (12-16c, any rower in
 *                                                        the race or its director: "Any user may add
 *                                                        ergs to their phone"); the director may put
 *                                                        anyone on, credited (creditIn); a rower who had
 *                                                        opted in to row from their own phone moves to
 *                                                        in person, kept (lobbies.ts ergsOf log)
 *   offerg  { id, rowerNumber }                          off this phone's erg (the director: any phone's); in
 *                                                        the race only by that erg, out of it (putOut, 12-17)
 *
 * THE LOCKOUT (lobbies.ts dropAtLockout, 12-16c): fifteen seconds before the gun, a racer the race has
 * not heard from is out; every read of a race near its gun does it once. ONE RACE AT A TIME (clashFor):
 * a join that overlaps another race this rower is in is refused, 409. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEL = LOBBY_SEL;
const ERGS = 10;

export async function GET(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (lobbiesClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const l = await db.rowLobby.findUnique({ where: { id }, select: SEL });
    if (!l || l.cancelledAt || (l.hostId === SIM_HOST && !viewer.isAdmin) || !(await mayView(l, me.id))) return no("That lobby is gone.", 404);
    await dropAtLockout(l).catch(() => null);
    await healLeftIn([l]).catch(() => null);
    const [out] = await lobbiesOut([l], me.id, true);
    /* THE SHARE, for anyone who may see the race (owner, 2026-12-15: "once I've opted in, or even before
       I've opted in, I need to be able to share this race ... the links for spectating on different
       devices"): the follow link, the TV board's and the stream overlay's. */
    return yes({ lobby: out, set: await ergSetOf(l.id), heats: await heatsOut(l, me.id), follow: followOf(l), screen: { tv: raceScreenPath(l.id, false), overlay: raceScreenPath(l.id, true) } });
  }
  const since = new Date(Date.now() - OPEN_AFTER_MS);
  /* THE LIST IN FOUR TRIPS (12-17, the owner: races "take a visible moment"; it was some fifteen, one
     after another): who and what is mine; the races; what is in them; their names. */
  const [blocked, myRows, hosted, noInvites] = await Promise.all([
    blockedIds(me.id).catch(() => [] as string[]),
    db.rowLobbyMember.findMany({ where: { participantId: me.id }, select: { lobbyId: true, joinedAt: true, invitedAt: true, declinedAt: true } }),
    db.rowLobby.findMany({ where: { hostId: me.id, cancelledAt: null }, select: SEL, orderBy: { startsAt: "desc" }, take: 60 }),
    invitesOff(me.id),
  ]);
  /* The simulator's races, an admin's alone. */
  const hidden = viewer.isAdmin ? blocked : [...blocked, SIM_HOST];
  /* RACES FAR AHEAD ARE LISTED TOO (owner, 2026-12-16 night: race day's waves, public, January 30, "should
     show on the races page"; he did not see them). The open list was the soonest fifty and no more, so a
     race weeks off fell off it once fifty sooner ones were listed (the simulator's among them, for an
     admin). Now the soonest fifty, and beside them the next thirty starting a day or more from now (never
     the simulator's): a race announced ahead is always on the list. */
  const dayOut = new Date(Date.now() + 86_400_000);
  const [open, far, memberOf] = await Promise.all([
    db.rowLobby.findMany({ where: { cancelledAt: null, OR: [{ private: false }, { passHash: { not: null } }], startsAt: { gt: since }, hostId: { notIn: hidden } }, select: SEL, orderBy: { startsAt: "asc" }, take: 50 }),
    db.rowLobby.findMany({ where: { cancelledAt: null, OR: [{ private: false }, { passHash: { not: null } }], startsAt: { gt: dayOut }, hostId: { notIn: [...hidden, SIM_HOST] } }, select: SEL, orderBy: { startsAt: "asc" }, take: 30 }),
    /* The simulator's are an admin's alone, the ones he opted into too (owner, 2026-12-17: a made-up race was in his past races in the store app). */
    db.rowLobby.findMany({ where: { id: { in: myRows.map((m) => m.lobbyId) }, ...(viewer.isAdmin ? {} : { hostId: { not: SIM_HOST } }), cancelledAt: null }, select: SEL, orderBy: { startsAt: "desc" }, take: 60 }),
  ]);
  const all = new Map<string, LobbyRow>([...hosted, ...memberOf, ...open, ...far].map((l) => [l.id, l]));
  /* Race day's waves stay hidden till closer to the night (lobbies.ts wavesHidden), but to whoever is in one. */
  if (wavesHidden(!!viewer.isAdmin)) {
    const inIt = new Set(myRows.filter((m) => m.joinedAt).map((m) => m.lobbyId));
    for (const id of (await wavesOfLobbies([...all.keys()]).catch(() => new Map<string, number>())).keys()) if (!inIt.has(id)) all.delete(id);
  }
  await healLeftIn([...all.values()]).catch(() => null);
  /* THE LOCKOUT, as the lists read (12-16c: "Remote opt-in who never connects → dropped at the lockout"). */
  await Promise.all([...all.values()].filter((l) => Date.now() >= l.startsAt.getTime() - LOCKOUT_MS && Date.now() < l.startsAt.getTime() + 2 * 60_000).slice(0, 10).map((l) => dropAtLockout(l).catch(() => null)));
  /* JUDGED AS LISTED, while the list is put together. A race past its time limit that nobody has read
     since, so its results are there; and EVERYONE LEFT (owner, 2026-12-16: "A race whose rowers all left
     should go away"): every race on the water (12-16c, the bug: "2 races he opted out of still listed
     live"), so one emptied, never connected or gone quiet leaves the live lists instead of sitting there
     until its time limit. */
  const endsOf = resultsOf([...all.keys()]).catch(() => new Map() as Awaited<ReturnType<typeof resultsOf>>);
  const judge = async () => {
    const ends = await endsOf;
    const now = Date.now();
    const due = [...all.values()].filter((l) => l.hostId !== SIM_HOST && !ends.has(l.id) && now >= l.startsAt.getTime() && now < l.startsAt.getTime() + 2 * openForMs(l.meters)).sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
    return new Map((await Promise.all(due.slice(0, 15).map(async (l) => [l.id, await settle(l).catch(() => null)] as const))).filter(([, r]) => !!r));
  };
  const [ends, called, outs0, homeRows] = await Promise.all([endsOf, judge(), lobbiesOut([...all.values()], me.id, false, endsOf), db.rowLobbyMember.findMany({ where: { lobbyId: { in: [...all.keys()] }, seconds: { not: null } }, select: { lobbyId: true } })]);
  for (const o of outs0) {
    const r = called.get(o.id);
    if (r) (o.state = "done"), (o.end = { at: r.at, why: r.why, cap: r.cap }), (o.result = mineIn(r, me.id));
  }
  /* Done once its results are written (lobbies.ts closeIfOver), or its time on the water is up. */
  const done = (o: { state: string }) => o.state === "done";
  /* A REPEATING RACE IS ONE ITEM (lobbies.ts seriesNow): the hour on now or next; an hour the rower
     is in stays too, and the done ones are history. */
  const nowOf = new Map<string, string>();
  for (const o of outs0) {
    if (!o.series) continue;
    const key = `${o.host.name}|${o.code}`;
    if (nowOf.has(key)) continue;
    nowOf.set(key, seriesNow(outs0.filter((x) => x.series && `${x.host.name}|${x.code}` === key))?.id ?? o.id);
  }
  const outs = outs0.filter((o) => !o.series || done(o) || o.mine === "joined" || nowOf.get(`${o.host.name}|${o.code}`) === o.id);
  const byStart = (a: { startsAt: number }, b: { startsAt: number }) => a.startsAt - b.startsAt;
  /* NO PAST RACE NOBODY FINISHED (owner, 2026-12-16 night: "if no one completed it, then we can probably
     drop it"), as the races route's history: someone home on its results, or on a membership. */
  const homeAt = new Set(homeRows.map((m) => m.lobbyId));
  for (const [id, r] of [...ends, ...called]) if (r?.board?.some((b) => b.status === "finished")) homeAt.add(id);
  return yes({
    open: outs.filter((o) => !done(o) && (!o.private || o.locked) && o.mine === null).sort(byStart),
    invites: outs.filter((o) => !done(o) && o.mine === "invited" && o.startsAt > Date.now()).sort(byStart),
    mine: outs.filter((o) => !done(o) && (o.mine === "host" || o.mine === "joined")).sort(byStart),
    history: outs.filter((o) => done(o) && (o.mine === "host" || o.mine === "joined") && (homeAt.has(o.id) || (o.sim && !!o.end))).sort((a, b) => b.startsAt - a.startsAt),
    invitesOff: noInvites,
  });
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const distOf = (v: unknown): number | null => {
  const m = Math.round(Number(v));
  return Number.isFinite(m) && m >= 100 && m <= 50_000 ? m : null;
};

export async function POST(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (lobbiesClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.", 400);
  const rl = await rateLimit({ key: `lobbies:${me.id}`, limit: 240, windowSec: 3600 });
  if (!rl.ok) return no("Too many at once. Try again in a bit.", 429);
  const action = body.action;
  if (action === "invitesOff") {
    await setInvitesOff(me.id, body.on === true);
    return yes({ ok: true });
  }
  if (action === "open") {
    /* A SAFEGUARD ON COST (owner, 2026-12-14: "can we just set a limit of like, you can make up to 10
     * races? We definitely don't tell the racers ... unless they hit that limit"). Ten races a day a
     * director; said only to the one who hits it. Admins are not held to it. */
    const rep = body.repeat && typeof body.repeat === "object" ? (body.repeat as Record<string, unknown>) : null;
    const times = rep ? Math.max(1, Math.min(SERIES_MAX, Math.round(Number(rep.times)) || 1)) : 1;
    const everyMin = rep ? Math.max(15, Math.min(24 * 60, Math.round(Number(rep.everyMin)) || 60)) : 60;
    const titles = rep && Array.isArray(rep.titles) ? rep.titles.map((t) => str(t, 40)) : [];
    if (!viewer.isAdmin) {
      const today = await db.rowLobby.count({ where: { hostId: me.id, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
      if (today + times > RACES_A_DAY) return no(`That's ${RACES_A_DAY} races today. You can start another tomorrow.`, 429);
    }
    const title = str(body.title, 40) || "Race";
    const startsAt = Number(body.startsAt);
    /* ANY DAY AHEAD (owner, 2026-12-16 night: "Start a race: why only 2 weeks ahead? Allow any date"): up to a
       year out, a guard on a slipped wheel, not on the rower (ten races a day is the guard on cost). */
    if (!Number.isFinite(startsAt) || startsAt < Date.now() - 60_000 || startsAt > Date.now() + AHEAD_MS) return no("Pick a start in the next year.", 400);
    /* A RACE'S PIECE (12-16c): a distance, a time or intervals, off the app's workout picker; `meters`
       alone is a distance race, as the app sent before. */
    const wk = body.workout !== undefined ? raceWorkoutIn(body.workout) : null;
    if (body.workout !== undefined && !wk) return no("Pick a distance, a time or intervals.", 400);
    const meters = wk ? metersOfWorkout(wk) : distOf(body.meters);
    if (!meters) return no("Pick a distance, 100 m to 50 km.", 400);
    const workout = wk && wk.kind !== "distance" ? wk : undefined;
    const priv = body.private === true;
    const pw = priv ? str(body.password, 40) : "";
    if (startsAt + (times - 1) * everyMin * 60_000 > Date.now() + AHEAD_MS + 86_400_000) return no("Pick a start in the next year.", 400);
    const code = await newCode();
    let first: { id: string; num: number; code: string | null } | null = null;
    for (let i = 0; i < times; i++) {
      const at = new Date(startsAt + i * everyMin * 60_000);
      const l = await db.rowLobby.create({ data: { hostId: me.id, title: titles[i] || title, startsAt: at, meters, private: priv, code, ...(workout ? { workout } : {}) } });
      if (pw) await db.rowLobby.update({ where: { id: l.id }, data: { passHash: passOf(l.id, pw) } });
      await db.rowLobbyMember.create({ data: { lobbyId: l.id, participantId: me.id, joinedAt: new Date() } });
      await db.rowLobbyHeat.create({ data: { lobbyId: l.id, n: 1, meters, startsAt: at } });
      first ??= l;
    }
    return yes({ ok: true, id: first!.id, code, follow: followOf(first!), times });
  }
  if (action === "code") {
    const found = await byCode(str(body.code, 12));
    const l = found ? await db.rowLobby.findUnique({ where: { id: found }, select: SEL }) : null;
    if (!l || l.cancelledAt || Date.now() >= l.startsAt.getTime() + OPEN_AFTER_MS || (l.hostId === SIM_HOST && !viewer.isAdmin)) return no("No race has that code.", 404);
    const blocked = await blockedIds(me.id).catch(() => [] as string[]);
    if (blocked.includes(l.hostId)) return no("No race has that code.", 404);
    /* Past the close (OPT_CLOSE_MS) the code opens the race to watch: they are not put in it. */
    if (Date.now() >= l.startsAt.getTime() - OPT_CLOSE_MS) return yes({ ok: true, id: l.id, code: codeOf(l), watching: true });
    /* `peek` (the races page, 12-16: "connect your erg, and then you can opt into a race"): the code
       opens the race, the rower asked to it (a private one may then be seen), not yet in it; OPT IN
       in the race room puts them in once their PM5 is on. Without it, in at once, as before. */
    if (body.peek === true) {
      const had = await db.rowLobbyMember.findUnique({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: me.id } } });
      if (!had) await db.rowLobbyMember.create({ data: { lobbyId: l.id, participantId: me.id, invitedAt: new Date() } });
      else if (had.declinedAt) await db.rowLobbyMember.update({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: me.id } }, data: { declinedAt: null, invitedAt: had.invitedAt ?? new Date() } });
      return yes({ ok: true, id: l.id, code: codeOf(l), title: l.title, meters: l.meters, startsAt: l.startsAt.getTime() });
    }
    /* In another race then: the code opens this one, not in it (the room says which, 12-16c). */
    if (await clashFor(me.id, l)) {
      const had = await db.rowLobbyMember.findUnique({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: me.id } } });
      if (!had) await db.rowLobbyMember.create({ data: { lobbyId: l.id, participantId: me.id, invitedAt: new Date() } });
      return yes({ ok: true, id: l.id, code: codeOf(l), clash: true });
    }
    await db.rowLobbyMember.upsert({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: me.id } }, create: { lobbyId: l.id, participantId: me.id, joinedAt: new Date() }, update: { joinedAt: new Date(), declinedAt: null } });
    await ownIn(l.id, me.id);
    return yes({ ok: true, id: l.id, code: codeOf(l) });
  }
  const id = str(body.id, 40);
  const l = await db.rowLobby.findUnique({ where: { id }, select: SEL });
  if (!l || l.cancelledAt) return no("That lobby is gone.", 404);
  const host = l.hostId === me.id;
  const started = Date.now() >= l.startsAt.getTime();
  const key = { lobbyId_participantId: { lobbyId: l.id, participantId: me.id } };
  const told = (pid: string) => notifyLobbyInvite(pid, { id: me.id, displayName: me.displayName }, { id: l.id, title: l.title, startsAt: l.startsAt.getTime() });
  switch (action) {
    case "edit": {
      if (!host) return no("Only the host can change it.", 403);
      if (started) return no("It has started.", 409);
      const data: { startsAt?: Date; title?: string; private?: boolean } = {};
      if (body.startsAt !== undefined) {
        const at = Number(body.startsAt);
        if (!Number.isFinite(at) || at < Date.now() || at > Date.now() + AHEAD_MS) return no("Pick a time still to come.", 400);
        data.startsAt = new Date(at);
      }
      if (typeof body.title === "string") data.title = str(body.title, 40) || l.title;
      if (typeof body.private === "boolean") data.private = body.private;
      await db.rowLobby.update({ where: { id: l.id }, data });
      if (data.startsAt) await db.rowLobbyHeat.upsert({ where: { lobbyId_n: { lobbyId: l.id, n: heatOf(l) } }, create: { lobbyId: l.id, n: heatOf(l), meters: l.meters, startsAt: data.startsAt }, update: { startsAt: data.startsAt } });
      return yes({ ok: true });
    }
    case "cancel": {
      if (!host) return no("Only the host can cancel it.", 403);
      await db.rowLobby.update({ where: { id: l.id }, data: { cancelledAt: new Date() } });
      /* A repeating race: the hours still to come go with it. */
      if (body.all === true && l.code) await db.rowLobby.updateMany({ where: { hostId: me.id, code: l.code, cancelledAt: null, startsAt: { gt: new Date() } }, data: { cancelledAt: new Date() } });
      return yes({ ok: true });
    }
    case "join": {
      if (!(await mayView(l, me.id))) return no("That lobby is private.", 403);
      if (!(await inWithout(l, me.id))) {
        const pw = str(body.password, 40);
        if (!pw) return no("It needs the password.", 401);
        if (!l.passHash || passOf(l.id, pw) !== l.passHash) return no("That's not the password.", 403);
      }
      if (Date.now() >= l.startsAt.getTime() + OPEN_AFTER_MS) return no("That one is over.", 409);
      /* NO JOINING AFTER THE START (owner, 2026-12-15): opting in closes thirty seconds before the gun. */
      /* Said as the owner put it (2026-12-16): "the race is about to start, opting in has closed". */
      if (!host && Date.now() >= l.startsAt.getTime() - OPT_CLOSE_MS) return no("The race is about to start. Opting in has closed.", 409);
      /* ONE RACE AT A TIME (owner, 2026-12-16): the room says which, and opens it (RaceRoom.tsx). */
      const clash = await clashFor(me.id, l);
      if (clash) return no(`You're in ${clash.title} then. Opt out of it first.`, 409);
      await db.rowLobbyMember.upsert({ where: key, create: { lobbyId: l.id, participantId: me.id, joinedAt: new Date() }, update: { joinedAt: new Date(), declinedAt: null } });
      /* In by their own word now, on an erg or off it (lobbies.ts putOut). */
      await ownIn(l.id, me.id);
      return yes({ ok: true });
    }
    case "leave":
    case "decline": {
      /* The director may leave their own race (owner, 2026-12-16: "Opt out = its own explicit button"):
         out of the racing, still its director, the race still on; JOIN puts them back. They decline
         nothing: they cancel instead. */
      if (host && action !== "leave") return no("The host cancels instead.", 409);
      await db.rowLobbyMember.updateMany({ where: { lobbyId: l.id, participantId: me.id }, data: action === "leave" ? { joinedAt: null } : { declinedAt: new Date() } });
      await offErg(l.id, me.id, action).catch(() => null);
      return yes({ ok: true });
    }
    case "notme": {
      /* THIS WASN'T ME (owner, 2026-12-14: "only if they ever click like this isn't me, then we can
         say cool, you've been removed"): out of the race, off every erg in it, the meters gone. */
      if (host) return no("The director cancels instead.", 409);
      await db.rowLobbyMember.updateMany({ where: { lobbyId: l.id, participantId: me.id }, data: { joinedAt: null, declinedAt: new Date(), meters: null, seconds: null, finishedAt: null } });
      await db.rowLobbySeat.deleteMany({ where: { lobbyId: l.id, participantId: me.id } });
      /* Off the erg on someone's phone too: it went on saying they were on it. */
      await offErg(l.id, me.id, "notme").catch(() => null);
      return yes({ ok: true, removed: true });
    }
    case "remove": {
      /* TAKEN OUT BY THE DIRECTOR (owner's review, 2026-12-17: the director must be able to remove people from the lobby). */
      if (!host && !viewer.isAdmin) return no("Only the director removes a rower.", 403);
      if (started) return no("The race has started.", 409);
      const num = Math.round(Number(body.rowerNumber));
      const p = Number.isInteger(num) ? ((await rowersByNum([num]))[0] ?? null) : null;
      if (!p) return no("No such rower.", 404);
      /* Off the erg first: a phone with them on it reads the race's list and lets them go. */
      await offErg(l.id, p.id, "removed");
      await db.rowLobbySeat.deleteMany({ where: { lobbyId: l.id, participantId: p.id, seconds: null } });
      await db.rowLobbyMember.updateMany({ where: { lobbyId: l.id, participantId: p.id, seconds: null }, data: { joinedAt: null, invitedAt: null, invitedBy: null } });
      return yes({ ok: true, removed: true });
    }
    case "set": {
      if (!host) return no("Only the director sets the ergs.", 403);
      const meters = distOf(body.meters);
      if (!meters) return no("Pick a distance.", 400);
      return yes({ ok: true, set: await putErgSet(l.id, meters) });
    }
    case "add": {
      if (!host) return no("Only the director adds rowers.", 403);
      if (Date.now() >= l.startsAt.getTime() + OPEN_AFTER_MS) return no("That one is over.", 409);
      const nums = (Array.isArray(body.rowerNumbers) ? body.rowerNumbers : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0).slice(0, 30);
      if (!nums.length) return no("Pick someone.", 400);
      const people = await rowersByNum(nums);
      let added = 0;
      for (const p of people) if (await creditIn(l, me, p.id, told)) (added++, await ownIn(l.id, p.id));
      return yes({ ok: true, added });
    }
    case "seats": {
      /* THE CONFIG SHEET (owner, 2026-12-14: "ideally we assign them to rowers before, and then we're
         able to just like load up that like config sheet ... we'll need the ability to change who's
         on which rower on race day"): a heat's whole sheet at once, so a swap is one save. */
      if (!host) return no("Only the director puts rowers on ergs.", 403);
      const heat = Math.round(Number(body.heat));
      if (!Number.isInteger(heat) || heat < 1 || heat > 30) return no("No such heat.", 400);
      const raw = (Array.isArray(body.seats) ? body.seats : []) as { erg?: unknown; rowerNumber?: unknown }[];
      const want = raw.map((s) => ({ erg: Math.round(Number(s.erg)), num: Math.round(Number(s.rowerNumber)) })).filter((s) => s.erg >= 1 && s.erg <= ERGS && Number.isInteger(s.num) && s.num >= 0);
      const nums = [...new Set(want.map((s) => s.num))];
      const people = await rowersByNum(nums);
      const byNum = new Map(people.map((p) => [p.rowerNumber, p]));
      const refused: string[] = [];
      const seats: { lobbyId: string; heat: number; erg: number; participantId: string }[] = [];
      const ergs = new Set<number>();
      const placed = new Set<string>();
      for (const s of want) {
        const p = byNum.get(s.num);
        if (!p || ergs.has(s.erg) || placed.has(p.id)) continue;
        if (!(await creditIn(l, me, p.id, told, true))) {
          refused.push(p.displayName);
          continue;
        }
        ergs.add(s.erg);
        placed.add(p.id);
        seats.push({ lobbyId: l.id, heat, erg: s.erg, participantId: p.id });
      }
      /* Results already in stay with whoever rowed them. */
      const before = await db.rowLobbySeat.findMany({ where: { lobbyId: l.id, heat } });
      await db.$transaction([
        db.rowLobbySeat.deleteMany({ where: { lobbyId: l.id, heat } }),
        db.rowLobbySeat.createMany({ data: seats.map((s) => ({ ...s, ...(() => { const b = before.find((x) => x.participantId === s.participantId); return b ? { meters: b.meters, seconds: b.seconds } : {}; })() })) }),
      ]);
      await db.rowLobbyHeat.upsert({ where: { lobbyId_n: { lobbyId: l.id, n: heat } }, create: { lobbyId: l.id, n: heat, meters: l.meters, startsAt: heat === heatOf(l) ? l.startsAt : null }, update: {} });
      /* Off the sheet: out of the race too, unless they are in it themselves (lobbies.ts putOut). */
      for (const b of before) if (!placed.has(b.participantId)) await putOut(l, b.participantId).catch(() => null);
      return yes({ ok: true, placed: seats.length, refused });
    }
    case "heat": {
      /* THE NEXT HEAT (owner, 2026-12-14: "when we reset it to 5K, we kind of go back to who's in the
         lobby"): the same race, code, link and TV board; the board now shows this heat. */
      if (!host) return no("Only the director runs the heats.", 403);
      const n = Math.round(Number(body.n));
      if (!Number.isInteger(n) || n < 1 || n > 30) return no("No such heat.", 400);
      const inS = Math.max(10, Math.min(24 * 3600, Math.round(Number(body.inS ?? 180)) || 180));
      const at = new Date(Date.now() + inS * 1000);
      const h = await db.rowLobbyHeat.findUnique({ where: { lobbyId_n: { lobbyId: l.id, n } } });
      const meters = distOf(body.meters) ?? h?.meters ?? l.meters;
      /* The heat leaving keeps its gun, for its results. */
      await db.rowLobbyHeat.upsert({ where: { lobbyId_n: { lobbyId: l.id, n: heatOf(l) } }, create: { lobbyId: l.id, n: heatOf(l), meters: l.meters, startsAt: l.startsAt }, update: { startsAt: l.startsAt } });
      await db.rowLobbyHeat.upsert({ where: { lobbyId_n: { lobbyId: l.id, n } }, create: { lobbyId: l.id, n, meters, startsAt: at }, update: { meters, startsAt: at } });
      await db.rowLobby.update({ where: { id: l.id }, data: { heat: n, startsAt: at, meters } });
      return yes({ ok: true, heat: n, startsAt: at.getTime() });
    }
    case "gun": {
      if (!host) return no("Only the director starts it.", 403);
      const inS = Math.max(5, Math.min(24 * 3600, Math.round(Number(body.inS)) || 0));
      if (!inS) return no("Say when.", 400);
      const at = new Date(Date.now() + inS * 1000);
      await db.rowLobby.update({ where: { id: l.id }, data: { startsAt: at } });
      await db.rowLobbyHeat.upsert({ where: { lobbyId_n: { lobbyId: l.id, n: heatOf(l) } }, create: { lobbyId: l.id, n: heatOf(l), meters: l.meters, startsAt: at }, update: { startsAt: at } });
      return yes({ ok: true, startsAt: at.getTime() });
    }
    case "onerg":
    case "offerg": {
      /* THE ERGS ON THIS PHONE (12-16c): any rower in the race, or its director. */
      const inIt = host || viewer.isAdmin || !!(await db.rowLobbyMember.findFirst({ where: { lobbyId: l.id, participantId: me.id, joinedAt: { not: null } } }));
      if (!inIt) return no("Opt in first.", 403);
      if (Date.now() >= l.startsAt.getTime() + openForMs(l.meters)) return no("That one is over.", 409);
      const num = Math.round(Number(body.rowerNumber));
      const p = Number.isInteger(num) ? ((await rowersByNum([num]))[0] ?? null) : null;
      if (!p) return no("No such rower.", 404);
      if (action === "offerg") {
        const b = await ergsOf(l.id);
        const s = b.on[p.id];
        if (s && s.by !== me.id && !host) return no(`On ${s.byName}'s phone.`, 403);
        await offErg(l.id, p.id);
        await putOut(l, p.id);
        return yes({ ok: true });
      }
      const erg = Math.round(Number(body.erg));
      if (!Number.isInteger(erg) || erg < 1 || erg > ERGS) return no("No such erg.", 400);
      if (Date.now() >= l.startsAt.getTime()) return no("The race has started.", 409);
      /* The director may put anyone on, and so in the race (assigned is credited); a rower, only one in it. */
      if (host && !(await creditIn(l, me, p.id, told, true))) return no(`${p.displayName} can't be added.`, 403);
      const seat = await onErg(l, p.id, { id: me.id, displayName: me.displayName }, erg, host);
      if (typeof seat === "string") await putOut(l, p.id).catch(() => null);
      if (typeof seat === "string") return no(seat === "Not in the race" ? `${p.displayName} isn't in the race. They opt in with the code.` : `${seat}.`, 409);
      return yes({ ok: true, seat });
    }
    case "invite": {
      const inIt = host || !!(await db.rowLobbyMember.findFirst({ where: { lobbyId: l.id, participantId: me.id, joinedAt: { not: null } } }));
      if (!inIt) return no("Join it first.", 403);
      if (started) return no("It has started.", 409);
      const nums = (Array.isArray(body.rowerNumbers) ? body.rowerNumbers : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0).slice(0, 30);
      if (!nums.length) return no("Pick someone.", 400);
      const people = await rowersByNum(nums);
      const blocked = new Set(await blockedIds(me.id).catch(() => [] as string[]));
      let sent = 0;
      for (const p of people) {
        if (p.id === me.id || blocked.has(p.id) || (await invitesOff(p.id))) continue;
        const had = await db.rowLobbyMember.findUnique({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: p.id } } });
        if (had?.joinedAt) continue;
        await db.rowLobbyMember.upsert({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: p.id } }, create: { lobbyId: l.id, participantId: p.id, invitedBy: me.id, invitedAt: new Date() }, update: { invitedBy: me.id, invitedAt: new Date(), declinedAt: null } });
        await told(p.id);
        sent++;
      }
      return yes({ ok: true, sent });
    }
    default:
      return no("Unknown action.", 400);
  }
}
