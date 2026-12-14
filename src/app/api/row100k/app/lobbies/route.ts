import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { blockedIds } from "@/lib/rowSocial";
import { notifyLobbyInvite } from "@/lib/rowNotify";
import { LOBBY_METERS, OPEN_AFTER_MS, codeOf, ergSetOf, putErgSet, inWithout, invitesOff, passOf, lobbiesClosedTo, lobbiesOut, mayView, setInvitesOff, type LobbyRow } from "@/app/row100k/lobbies";
import { asRower, no, yes } from "../social";

/* LOBBIES (row100k/lobbies.ts). In development: the owner's alone in production.
 *
 * GET              { open, invites, mine, history, invitesOff }
 *                  open: public lobbies not yet done; invites: lobbies this rower was asked to;
 *                  mine: lobbies they host or joined, not done; history: done ones they rowed
 * GET ?id=         { lobby } one lobby, with results once it is done
 * POST { action }
 *   open    { title, startsAt (ms), meters, private, password? }   a new lobby, its host in it;
 *                                                        a private one with a password is listed locked
 *   edit    { id, startsAt?, title?, private? }          the host: move it, rename it
 *   cancel  { id }                                       the host: gone, and its invites with it
 *   join    { id, password? }   leave { id }   decline { id }
 *   invite  { id, rowerNumbers: number[] }               anyone in the lobby; not across a block,
 *                                                        not one who turned invites off
 *   add     { id, rowerNumbers: number[] }               the director: puts them IN the race (owner,
 *                                                        2026-12-13: "we're just going to allow them to
 *                                                        assign anyone ... similar to tagging someone on
 *                                                        Instagram ... the safeguard is going to be you
 *                                                        saying this was not me"); not across a block,
 *                                                        not one who turned "others can add me" off
 *   notme   { id }                                       out of a race someone put them in, result and all
 *   code    { code }                                     join by the race's four-figure code: having it
 *                                                        is being invited (owner: "those are basically
 *                                                        the same thing")
 *   set     { id, meters }                               the director: every monitor in the race to this
 *                                                        piece, through each racer's phone (ergSetOf)
 *   invitesOff { on } */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEL = { id: true, num: true, hostId: true, title: true, startsAt: true, meters: true, private: true, passHash: true, cancelledAt: true } as const;

export async function GET(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (lobbiesClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const l = await db.rowLobby.findUnique({ where: { id }, select: SEL });
    if (!l || l.cancelledAt || !(await mayView(l, me.id))) return no("That lobby is gone.", 404);
    const [out] = await lobbiesOut([l], me.id, true);
    return yes({ lobby: out, set: await ergSetOf(l.id) });
  }
  const since = new Date(Date.now() - OPEN_AFTER_MS);
  const blocked = await blockedIds(me.id).catch(() => [] as string[]);
  const [open, myRows] = await Promise.all([
    db.rowLobby.findMany({ where: { cancelledAt: null, OR: [{ private: false }, { passHash: { not: null } }], startsAt: { gt: since }, hostId: { notIn: blocked } }, select: SEL, orderBy: { startsAt: "asc" }, take: 50 }),
    db.rowLobbyMember.findMany({ where: { participantId: me.id }, select: { lobbyId: true, joinedAt: true, invitedAt: true, declinedAt: true } }),
  ]);
  const hosted = await db.rowLobby.findMany({ where: { hostId: me.id, cancelledAt: null }, select: SEL, orderBy: { startsAt: "desc" }, take: 60 });
  const memberOf = await db.rowLobby.findMany({ where: { id: { in: myRows.map((m) => m.lobbyId) }, cancelledAt: null }, select: SEL, orderBy: { startsAt: "desc" }, take: 60 });
  const all = new Map<string, LobbyRow>([...hosted, ...memberOf, ...open].map((l) => [l.id, l]));
  const outs = await lobbiesOut([...all.values()], me.id, false);
  const done = (o: { startsAt: number }) => Date.now() >= o.startsAt + OPEN_AFTER_MS;
  const byStart = (a: { startsAt: number }, b: { startsAt: number }) => a.startsAt - b.startsAt;
  return yes({
    open: outs.filter((o) => !done(o) && (!o.private || o.locked) && o.mine === null).sort(byStart),
    invites: outs.filter((o) => !done(o) && o.mine === "invited" && o.startsAt > Date.now()).sort(byStart),
    mine: outs.filter((o) => !done(o) && (o.mine === "host" || o.mine === "joined")).sort(byStart),
    history: outs.filter((o) => done(o) && (o.mine === "host" || o.mine === "joined")).sort((a, b) => b.startsAt - a.startsAt),
    invitesOff: await invitesOff(me.id),
  });
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

export async function POST(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (lobbiesClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.", 400);
  const rl = await rateLimit({ key: `lobbies:${me.id}`, limit: 120, windowSec: 3600 });
  if (!rl.ok) return no("Too many at once. Try again in a bit.", 429);
  const action = body.action;
  if (action === "invitesOff") {
    await setInvitesOff(me.id, body.on === true);
    return yes({ ok: true });
  }
  if (action === "open") {
    const title = str(body.title, 40) || "Lobby";
    const startsAt = Number(body.startsAt);
    if (!Number.isFinite(startsAt) || startsAt < Date.now() - 60_000 || startsAt > Date.now() + 14 * 86_400_000) return no("Pick a start in the next two weeks.", 400);
    const meters = LOBBY_METERS.includes(Number(body.meters)) ? Number(body.meters) : 5000;
    const priv = body.private === true;
    const pw = priv ? str(body.password, 40) : "";
    const l = await db.rowLobby.create({ data: { hostId: me.id, title, startsAt: new Date(startsAt), meters, private: priv } });
    if (pw) await db.rowLobby.update({ where: { id: l.id }, data: { passHash: passOf(l.id, pw) } });
    await db.rowLobbyMember.create({ data: { lobbyId: l.id, participantId: me.id, joinedAt: new Date() } });
    return yes({ ok: true, id: l.id });
  }
  if (action === "code") {
    const n = Number(str(body.code, 8).replace(/\D/g, ""));
    const byCode = Number.isInteger(n) && n > 0 ? await db.rowLobby.findUnique({ where: { num: n }, select: SEL }) : null;
    if (!byCode || byCode.cancelledAt || Date.now() >= byCode.startsAt.getTime() + OPEN_AFTER_MS) return no("No race has that code.", 404);
    const blocked = await blockedIds(me.id).catch(() => [] as string[]);
    if (blocked.includes(byCode.hostId)) return no("No race has that code.", 404);
    await db.rowLobbyMember.upsert({ where: { lobbyId_participantId: { lobbyId: byCode.id, participantId: me.id } }, create: { lobbyId: byCode.id, participantId: me.id, joinedAt: new Date() }, update: { joinedAt: new Date(), declinedAt: null } });
    return yes({ ok: true, id: byCode.id, code: codeOf(byCode.num) });
  }
  const id = str(body.id, 40);
  const l = await db.rowLobby.findUnique({ where: { id }, select: SEL });
  if (!l || l.cancelledAt) return no("That lobby is gone.", 404);
  const host = l.hostId === me.id;
  const started = Date.now() >= l.startsAt.getTime();
  const key = { lobbyId_participantId: { lobbyId: l.id, participantId: me.id } };
  switch (action) {
    case "edit": {
      if (!host) return no("Only the host can change it.", 403);
      if (started) return no("It has started.", 409);
      const data: { startsAt?: Date; title?: string; private?: boolean } = {};
      if (body.startsAt !== undefined) {
        const at = Number(body.startsAt);
        if (!Number.isFinite(at) || at < Date.now()) return no("Pick a time still to come.", 400);
        data.startsAt = new Date(at);
      }
      if (typeof body.title === "string") data.title = str(body.title, 40) || l.title;
      if (typeof body.private === "boolean") data.private = body.private;
      await db.rowLobby.update({ where: { id: l.id }, data });
      return yes({ ok: true });
    }
    case "cancel": {
      if (!host) return no("Only the host can cancel it.", 403);
      await db.rowLobby.update({ where: { id: l.id }, data: { cancelledAt: new Date() } });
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
      await db.rowLobbyMember.upsert({ where: key, create: { lobbyId: l.id, participantId: me.id, joinedAt: new Date() }, update: { joinedAt: new Date(), declinedAt: null } });
      return yes({ ok: true });
    }
    case "leave":
    case "decline": {
      if (host) return no("The host cancels instead.", 409);
      await db.rowLobbyMember.updateMany({ where: { lobbyId: l.id, participantId: me.id }, data: action === "leave" ? { joinedAt: null } : { declinedAt: new Date() } });
      return yes({ ok: true });
    }
    case "notme": {
      if (host) return no("The director cancels instead.", 409);
      await db.rowLobbyMember.updateMany({ where: { lobbyId: l.id, participantId: me.id }, data: { joinedAt: null, declinedAt: new Date(), meters: null, seconds: null, finishedAt: null } });
      return yes({ ok: true });
    }
    case "set": {
      if (!host) return no("Only the director sets the ergs.", 403);
      const meters = Math.round(Number(body.meters));
      if (!Number.isFinite(meters) || meters < 100 || meters > 50_000) return no("Pick a distance.", 400);
      return yes({ ok: true, set: await putErgSet(l.id, meters) });
    }
    case "add": {
      if (!host) return no("Only the director adds rowers.", 403);
      if (Date.now() >= l.startsAt.getTime() + OPEN_AFTER_MS) return no("That one is over.", 409);
      const nums = (Array.isArray(body.rowerNumbers) ? body.rowerNumbers : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0).slice(0, 30);
      if (!nums.length) return no("Pick someone.", 400);
      const people = await db.rowParticipant.findMany({ where: { rowerNumber: { in: nums } }, select: { id: true } });
      const blocked = new Set(await blockedIds(me.id).catch(() => [] as string[]));
      const added: string[] = [];
      for (const p of people) {
        if (blocked.has(p.id) || (p.id !== me.id && (await invitesOff(p.id)))) continue;
        const k2 = { lobbyId_participantId: { lobbyId: l.id, participantId: p.id } };
        const had = await db.rowLobbyMember.findUnique({ where: k2 });
        /* Said "not me" to this race once: not put back. */
        if (had?.declinedAt && had.invitedBy) continue;
        await db.rowLobbyMember.upsert({ where: k2, create: { lobbyId: l.id, participantId: p.id, invitedBy: me.id, invitedAt: new Date(), joinedAt: new Date() }, update: { joinedAt: had?.joinedAt ?? new Date(), invitedBy: had?.joinedAt ? had.invitedBy : me.id, invitedAt: had?.invitedAt ?? new Date() } });
        if (p.id !== me.id && !had?.joinedAt) await notifyLobbyInvite(p.id, { id: me.id, displayName: me.displayName }, { id: l.id, title: l.title, startsAt: l.startsAt.getTime() });
        added.push(p.id);
      }
      return yes({ ok: true, added: added.length });
    }
    case "invite": {
      const inIt = host || !!(await db.rowLobbyMember.findFirst({ where: { lobbyId: l.id, participantId: me.id, joinedAt: { not: null } } }));
      if (!inIt) return no("Join it first.", 403);
      if (started) return no("It has started.", 409);
      const nums = (Array.isArray(body.rowerNumbers) ? body.rowerNumbers : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0).slice(0, 30);
      if (!nums.length) return no("Pick someone.", 400);
      const people = await db.rowParticipant.findMany({ where: { rowerNumber: { in: nums } }, select: { id: true } });
      const blocked = new Set(await blockedIds(me.id).catch(() => [] as string[]));
      let sent = 0;
      for (const p of people) {
        if (p.id === me.id || blocked.has(p.id) || (await invitesOff(p.id))) continue;
        const had = await db.rowLobbyMember.findUnique({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: p.id } } });
        if (had?.joinedAt) continue;
        await db.rowLobbyMember.upsert({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: p.id } }, create: { lobbyId: l.id, participantId: p.id, invitedBy: me.id, invitedAt: new Date() }, update: { invitedBy: me.id, invitedAt: new Date(), declinedAt: null } });
        await notifyLobbyInvite(p.id, { id: me.id, displayName: me.displayName }, { id: l.id, title: l.title, startsAt: l.startsAt.getTime() });
        sent++;
      }
      return yes({ ok: true, sent });
    }
    default:
      return no("Unknown action.", 400);
  }
}
