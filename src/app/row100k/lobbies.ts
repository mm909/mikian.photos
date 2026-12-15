import { createHash, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { blockedIds } from "@/lib/rowSocial";
import { followKey, raceCode, raceFollowPath } from "./raceScreen";
import { simSnapshot } from "./raceday2Live";
import { simFieldOf } from "./devSims";

/* LOBBIES (owner, 2026-12-12: "if I was to create a lobby and say, I'm going to row at 6 o'clock on
 * Tuesday ... a public lobby that says 6 o'clock Tuesday row club ... people can join it ... I can
 * give it a name ... I want to be able to invite a specific rower to it ... these invites
 * definitely expire as soon as ... the row actually happens, or if the row is deleted ... I should
 * be able to change the time ... I don't need a ready check ... make the lobby private ... with the
 * sending of invites also comes ... not allowing invites ... blocking"). The word is LOBBY: "Row
 * Club" is an organisation, a lobby is one race. SERVER ONLY.
 *
 *   A lobby: a host, a title, a start time (the wall clock: start late and you are behind), a
 *   distance, public or private, and who is in it. The race itself is kept in the live store that
 *   race day uses (raceday2Live.ts) under LOBBY_BASE + num, read the same way.
 *   Public: anyone may join. Private: those invited, and (owner, 2026-12-12: "if we do private, we
 *   should have maybe a spot for a password") anyone who has its password; a private lobby with a
 *   password is listed with a lock, one without stays invite only and unlisted. An invite lasts until the gun, or until
 *   the lobby is cancelled. A rower can turn invites off; nobody across a block is invited.
 *   Each rower's result is kept on their membership (meters, seconds) for their history.
 *
 * IN DEVELOPMENT: the owner's alone in production until he says it is live (CLAUDE.md). */
export const LOBBIES_LIVE = false;
export const lobbiesClosedTo = (isAdmin: boolean): boolean => !LOBBIES_LIVE && process.env.NODE_ENV === "production" && !isAdmin;

export const LOBBY_BASE = 1_000_000;
export const LOBBY_METERS = [1000, 2000, 5000, 6000, 10000];
/* A lobby is on the water from its gun until an hour after (the slowest home); then it is history. */
export const OPEN_AFTER_MS = 60 * 60_000;

const OFF_SPACE = "lobby";
const offKey = (pid: string) => `invites-off.${pid}`;

export async function invitesOff(pid: string): Promise<boolean> {
  const r = await db.rowSetting.findUnique({ where: { challenge_key: { challenge: OFF_SPACE, key: offKey(pid) } }, select: { value: true } });
  return r?.value === "1";
}
export async function setInvitesOff(pid: string, on: boolean): Promise<void> {
  await db.rowSetting.upsert({ where: { challenge_key: { challenge: OFF_SPACE, key: offKey(pid) } }, create: { challenge: OFF_SPACE, key: offKey(pid), value: on ? "1" : "0" }, update: { value: on ? "1" : "0" } });
}

/* SET EVERY ERG (owner, 2026-12-13: "We probably can't set them remotely, huh? Well, actually we
   can ... their phone will be connected to their rower"): the director's last word to every monitor
   in the race, a distance and when it was said. Each racer's phone, on the race screen, hands it to
   its own PM5 once (RaceLive.tsx). Kept as a setting, not a column. */
export type ErgSet = { meters: number; at: number };
const setKey = (lobbyId: string) => `erg-set.${lobbyId}`;
export async function ergSetOf(lobbyId: string): Promise<ErgSet | null> {
  const r = await db.rowSetting.findUnique({ where: { challenge_key: { challenge: OFF_SPACE, key: setKey(lobbyId) } }, select: { value: true } });
  try {
    const v = r ? (JSON.parse(r.value) as ErgSet) : null;
    return v && Number.isFinite(v.meters) && Number.isFinite(v.at) ? v : null;
  } catch {
    return null;
  }
}
export async function putErgSet(lobbyId: string, meters: number): Promise<ErgSet> {
  const v: ErgSet = { meters, at: Date.now() };
  const value = JSON.stringify(v);
  await db.rowSetting.upsert({ where: { challenge_key: { challenge: OFF_SPACE, key: setKey(lobbyId) } }, create: { challenge: OFF_SPACE, key: setKey(lobbyId), value }, update: { value } });
  return v;
}
/* A RACE'S CODE (owner, 2026-12-13: "I like how we have the code there"; 2026-12-14: "it was only
   numbers ... that's totally fine ... I saw one of the codes that was numbers and letters"): digits
   only, everywhere, as the code keypad takes them (raceScreen.ts raceCode). Having the code is being
   invited: a private race is joined with it. */
export const codeOf = (l: { num: number; code?: string | null }): string => raceCode(l);
/* The link a race is followed by: with its key while races are in development (raceScreen.ts followKey). */
export const followOf = (l: { num: number; code?: string | null }): string => raceFollowPath(codeOf(l), LOBBIES_LIVE ? undefined : followKey(codeOf(l)));

/* A new race's code: four random digits no race still on the water holds, so the next race's code
   is not the last one's plus one. Five once four are crowded. */
export async function newCode(): Promise<string> {
  const since = new Date(Date.now() - OPEN_AFTER_MS);
  for (let i = 0; i < 40; i++) {
    const c = String(randomInt(i < 30 ? 1000 : 10000, i < 30 ? 10000 : 100000));
    const held = await db.rowLobby.findFirst({ where: { code: c, cancelledAt: null, startsAt: { gt: since } }, select: { id: true } });
    if (!held) return c;
  }
  return String(randomInt(100000, 1000000));
}

/* The race a code opens: one still on the water by its code, else an older race by its number. */
export async function byCode(raw: string): Promise<string | null> {
  const c = raw.replace(/\D/g, "").slice(0, 8);
  if (c.length < 4) return null;
  const since = new Date(Date.now() - OPEN_AFTER_MS);
  const ls = await db.rowLobby.findMany({ where: { code: c, cancelledAt: null, startsAt: { gt: since } }, select: { id: true, startsAt: true }, orderBy: { startsAt: "asc" }, take: 30 });
  const l = seriesNow(ls);
  if (l) return l.id;
  const n = Number(c);
  const old = Number.isSafeInteger(n) && n > 0 && n < 2_000_000 ? await db.rowLobby.findFirst({ where: { num: n, code: null }, select: { id: true } }) : null;
  return old?.id ?? null;
}

/* A REPEATING RACE (owner, 2026-12-15: "I'm going to be rowing a 10K every hour on the hour for 5
   hours. And I want people to be able to join me every hour on the hour ... do we set up 5 races
   beforehand? I feel like that's a little confusing ... We need to make it simple"). Started once
   ("10K, every hour, 5 times"), it is that many races made at once, one an hour, all under ONE code
   and one director: each its own race (its own rowers, its own results, its own live store), so a
   rower opts in to the hour they row and nothing carries over. Shown as one: the lists, the code,
   the follow link and the TV board are the race on now, or the next (seriesNow). No new column:
   the same director and the same code are the series. */
export const SERIES_MAX = 12;
/* The next race takes over this long before its gun (a 10K an hour is home by then). */
export const SERIES_LEAD_MS = 15 * 60_000;

/* Of a series' races not yet done: the latest whose gun is at most SERIES_LEAD_MS off, else the
   soonest. One race alone is itself. */
export function seriesNow<T extends { startsAt: Date | number }>(ls: T[], now = Date.now()): T | null {
  const ms = (x: T) => (typeof x.startsAt === "number" ? x.startsAt : x.startsAt.getTime());
  const live = ls.filter((x) => ms(x) > now - OPEN_AFTER_MS).sort((a, b) => ms(a) - ms(b));
  if (!live.length) return ls.length ? [...ls].sort((a, b) => ms(b) - ms(a))[0] : null;
  const on = live.filter((x) => ms(x) <= now + SERIES_LEAD_MS);
  return on.length ? on[on.length - 1] : live[0];
}

/* Each race's place in its series, for the races that are one. */
export async function seriesOf(rows: { id: string; hostId: string; code?: string | null }[]): Promise<Map<string, { n: number; of: number; everyMin: number }>> {
  const codes = [...new Set(rows.map((r) => r.code).filter((c): c is string => !!c))];
  const out = new Map<string, { n: number; of: number; everyMin: number }>();
  if (!codes.length) return out;
  const all = await db.rowLobby.findMany({ where: { code: { in: codes }, cancelledAt: null }, select: { id: true, hostId: true, code: true, startsAt: true }, orderBy: { startsAt: "asc" } });
  const groups = new Map<string, typeof all>();
  for (const l of all) groups.set(`${l.hostId}|${l.code}`, [...(groups.get(`${l.hostId}|${l.code}`) ?? []), l]);
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const every = Math.round((g[1].startsAt.getTime() - g[0].startsAt.getTime()) / 60_000);
    g.forEach((l, i) => out.set(l.id, { n: i + 1, of: g.length, everyMin: every }));
  }
  return out;
}

/* The race of a series on now (seriesNow), for the TV board and the follow page, which hold one
   race's id: the same director's races under the same code. */
export async function seriesNowOf(l: { id: string; hostId: string; code?: string | null }): Promise<string> {
  if (!l.code) return l.id;
  const since = new Date(Date.now() - 3 * OPEN_AFTER_MS);
  const ls = await db.rowLobby.findMany({ where: { code: l.code, hostId: l.hostId, cancelledAt: null, startsAt: { gt: since } }, select: { id: true, startsAt: true }, take: 30 });
  return ls.length > 1 ? (seriesNow(ls)?.id ?? l.id) : l.id;
}

/* HEATS (owner, 2026-12-14: "race day is multiple races ... back to back to back ... this race
   lobby ... could reset ... and will reset ... the viewers of the race are always just viewing
   whatever the current live status is"). One code, one link, one TV board; each heat is its own
   race in the live store: heat 1 where a race always was (LOBBY_BASE + num), heat 2 on its own key. */
export const heatOf = (l: { heat?: number | null }): number => Math.max(1, l.heat ?? 1);
export const heatKey = (num: number, heat: number): number => (heat <= 1 ? LOBBY_BASE + num : 100_000_000 + num * 100 + Math.min(99, heat));

/* THE DEV APP'S MADE-UP RACES (owner, 2026-12-14: "I need sample races to be live"): a race whose
   director is SIM_HOST is the simulator's (dev/sims): its field is made up off its gun, and only an
   admin is shown it. */
export const SIM_HOST = "devsim";
export const SIM_FIELD = 12; /* the race about to start; the 300 is devSims.ts simFieldOf */

export type LobbyRow = { id: string; num: number; hostId: string; title: string; startsAt: Date; meters: number; private: boolean; passHash: string | null; cancelledAt: Date | null; code?: string | null; heat?: number | null };
export const LOBBY_SEL = { id: true, num: true, hostId: true, title: true, startsAt: true, meters: true, private: true, passHash: true, cancelledAt: true, code: true, heat: true } as const;

/* A password, hashed with the lobby and the site's secret; case and spaces at the ends do not count. */
export const passOf = (lobbyId: string, pw: string): string => createHash("sha256").update(`${process.env.NEXTAUTH_SECRET ?? ""}|lobby|${lobbyId}|${pw.trim().toLowerCase()}`).digest("hex");
export type MemberRow = { lobbyId: string; participantId: string; invitedBy: string | null; invitedAt: Date | null; joinedAt: Date | null; declinedAt: Date | null; meters: number | null; seconds: number | null };

export type LobbyOut = {
  id: string;
  title: string;
  startsAt: number;
  meters: number;
  private: boolean;
  /* Private with a password: listed, joined with the password. */
  locked: boolean;
  host: { name: string; numStr: string };
  mine: "host" | "joined" | "invited" | null;
  code: string;
  /* The link to follow it (followOf). */
  follow: string;
  /* Put in this race by someone else (owner, 2026-12-13: "similar to tagging someone on
     Instagram"): who, so the rower can say it was not them. */
  addedBy: string | null;
  joined: { name: string; numStr: string; me: boolean }[];
  invited: number;
  state: "waiting" | "live" | "done";
  /* The heat on the water now, and how many the director has made. */
  heat: number;
  heats: number;
  /* The erg this rower is on in the heat now (owner, 2026-12-14: "If you've been assigned to a
     rower, then you shouldn't get the opportunity to connect to a rower"). */
  seat: { heat: number; erg: number } | null;
  sim: boolean;
  /* One of a repeating race (seriesOf): which of how many, every how many minutes. */
  series?: { n: number; of: number; everyMin: number } | null;
  results?: { name: string; numStr: string; meters: number | null; seconds: number | null; me: boolean }[];
};

const num3 = (n: number) => String(n).padStart(3, "0");

export async function lobbiesOut(rows: LobbyRow[], meId: string, withResults = false): Promise<LobbyOut[]> {
  if (!rows.length) return [];
  const members = await db.rowLobbyMember.findMany({ where: { lobbyId: { in: rows.map((r) => r.id) } } });
  const [heatRows, mySeats] = await Promise.all([
    db.rowLobbyHeat.findMany({ where: { lobbyId: { in: rows.map((r) => r.id) } }, select: { lobbyId: true, n: true } }),
    db.rowLobbySeat.findMany({ where: { lobbyId: { in: rows.map((r) => r.id) }, participantId: meId }, select: { lobbyId: true, heat: true, erg: true } }),
  ]);
  const ids = new Set<string>([...rows.map((r) => r.hostId), ...members.map((m) => m.participantId), ...members.map((m) => m.invitedBy ?? "").filter(Boolean)]);
  const people = await db.rowParticipant.findMany({ where: { id: { in: [...ids] } }, select: { id: true, displayName: true, rowerNumber: true } });
  const who = new Map(people.map((p) => [p.id, { name: p.displayName, numStr: num3(p.rowerNumber) }]));
  const now = Date.now();
  const fields = new Map(await Promise.all(rows.filter((r) => r.hostId === SIM_HOST).map(async (r) => [r.id, await simFieldOf(r.id)] as const)));
  const series = await seriesOf(rows);
  return rows.map((r) => {
    const ms = members.filter((m) => m.lobbyId === r.id);
    const mineM = ms.find((m) => m.participantId === meId);
    const joined = ms.filter((m) => m.joinedAt).map((m) => ({ ...(who.get(m.participantId) ?? { name: "A rower", numStr: "" }), me: m.participantId === meId }));
    const at = r.startsAt.getTime();
    const out: LobbyOut = {
      id: r.id,
      title: r.title,
      startsAt: at,
      meters: r.meters,
      private: r.private,
      locked: r.private && !!r.passHash,
      host: r.hostId === SIM_HOST ? { name: "Sim director", numStr: "" } : (who.get(r.hostId) ?? { name: "A rower", numStr: "" }),
      mine: r.hostId === meId ? "host" : mineM?.joinedAt ? "joined" : mineM?.invitedAt && !mineM.declinedAt ? "invited" : null,
      code: codeOf(r),
      follow: followOf(r),
      addedBy: mineM?.joinedAt && mineM.invitedBy && mineM.invitedBy !== meId && r.hostId !== meId ? (who.get(mineM.invitedBy)?.name ?? "A rower") : null,
      joined,
      invited: ms.filter((m) => m.invitedAt && !m.joinedAt && !m.declinedAt).length,
      state: now < at ? "waiting" : now < at + OPEN_AFTER_MS ? "live" : "done",
      heat: heatOf(r),
      heats: Math.max(heatOf(r), ...heatRows.filter((h) => h.lobbyId === r.id).map((h) => h.n)),
      seat: (() => {
        const s = mySeats.find((x) => x.lobbyId === r.id && x.heat === heatOf(r)) ?? mySeats.find((x) => x.lobbyId === r.id && x.heat > heatOf(r));
        return s ? { heat: s.heat, erg: s.erg } : null;
      })(),
      sim: r.hostId === SIM_HOST,
      series: series.get(r.id) ?? null,
    };
    /* The simulator's race: who has come onto the water so far, off its made-up field. */
    if (r.hostId === SIM_HOST) out.joined = (simSnapshot(heatKey(r.num, heatOf(r)), fields.get(r.id) ?? SIM_FIELD, at, 1, undefined, { title: r.title, meters: r.meters })?.boats ?? []).map((b) => ({ name: b.name, numStr: "", me: false }));
    if (withResults)
      out.results = ms
        .filter((m) => m.joinedAt)
        .map((m) => ({ ...(who.get(m.participantId) ?? { name: "A rower", numStr: "" }), meters: m.meters, seconds: m.seconds, me: m.participantId === meId }))
        .sort((a, b) => (a.seconds !== null && b.seconds !== null ? a.seconds - b.seconds : a.seconds !== null ? -1 : b.seconds !== null ? 1 : (b.meters ?? 0) - (a.meters ?? 0)));
    return out;
  });
}

/* Who may be shown a lobby: anyone if public or locked with a password, else its host, members and
   those invited; never across a block. */
export async function mayView(l: LobbyRow, meId: string): Promise<boolean> {
  if (l.hostId === meId) return true;
  const blocked = await blockedIds(meId).catch(() => [] as string[]);
  if (blocked.includes(l.hostId)) return false;
  if (!l.private || l.passHash) return true;
  const m = await db.rowLobbyMember.findUnique({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: meId } } });
  return !!m && !m.declinedAt;
}

/* Whether this rower may join without a password: public, its host, or invited / already in. */
export async function inWithout(l: LobbyRow, meId: string): Promise<boolean> {
  if (!l.private || l.hostId === meId) return true;
  const m = await db.rowLobbyMember.findUnique({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: meId } } });
  return !!m && !m.declinedAt;
}

/* ASSIGNED IS CREDITED (owner, 2026-12-14: "the easiest way is for me just to assign them, and then
   after the fact, users can say that this wasn't them. By default, we say that it was ... I still
   want them to get those meters"): the director's pick puts the rower in the race, told by a push
   the first time. Not across a block, not one who turned "Others can add me to races" off, and not
   one who already said "This wasn't me" to this race. Answers whether they are in. */
export async function creditIn(l: { id: string; title: string; startsAt: Date }, director: { id: string; displayName: string }, participantId: string, notify: (pid: string) => Promise<void>): Promise<boolean> {
  if (participantId !== director.id) {
    const blocked = await blockedIds(director.id).catch(() => [] as string[]);
    if (blocked.includes(participantId) || (await invitesOff(participantId))) return false;
  }
  const k = { lobbyId_participantId: { lobbyId: l.id, participantId } };
  const had = await db.rowLobbyMember.findUnique({ where: k });
  if (had?.declinedAt && had.invitedBy) return false;
  await db.rowLobbyMember.upsert({ where: k, create: { lobbyId: l.id, participantId, invitedBy: director.id, invitedAt: new Date(), joinedAt: new Date() }, update: { joinedAt: had?.joinedAt ?? new Date(), invitedBy: had?.joinedAt ? had.invitedBy : director.id, invitedAt: had?.invitedAt ?? new Date() } });
  if (participantId !== director.id && !had?.joinedAt) await notify(participantId);
  return true;
}

/* THE CONFIG SHEET, read: every heat, its gun and who is on which erg, with their results once home. */
export type HeatOut = { n: number; meters: number; startsAt: number | null; seats: { erg: number; rowerNumber: number; name: string; me: boolean; meters: number | null; seconds: number | null }[] };
export async function heatsOut(l: { id: string; meters: number; startsAt: Date; heat?: number | null }, meId: string): Promise<HeatOut[]> {
  const [heats, seats] = await Promise.all([db.rowLobbyHeat.findMany({ where: { lobbyId: l.id }, orderBy: { n: "asc" } }), db.rowLobbySeat.findMany({ where: { lobbyId: l.id }, orderBy: [{ heat: "asc" }, { erg: "asc" }] })]);
  const people = await db.rowParticipant.findMany({ where: { id: { in: [...new Set(seats.map((s) => s.participantId))] } }, select: { id: true, displayName: true, rowerNumber: true } });
  const who = new Map(people.map((p) => [p.id, p]));
  const top = Math.max(heatOf(l), ...heats.map((h) => h.n), ...seats.map((s) => s.heat));
  return Array.from({ length: top }, (_, i) => {
    const n = i + 1;
    const h = heats.find((x) => x.n === n);
    return {
      n,
      meters: h?.meters ?? l.meters,
      startsAt: n === heatOf(l) ? l.startsAt.getTime() : (h?.startsAt?.getTime() ?? null),
      seats: seats
        .filter((s) => s.heat === n)
        .map((s) => ({ erg: s.erg, rowerNumber: who.get(s.participantId)?.rowerNumber ?? 0, name: who.get(s.participantId)?.displayName ?? "A rower", me: s.participantId === meId, meters: s.meters, seconds: s.seconds })),
    };
  });
}
