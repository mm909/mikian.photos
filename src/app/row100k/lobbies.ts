import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { blockedIds } from "@/lib/rowSocial";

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
/* A RACE'S CODE: its number, four figures (owner, 2026-12-13: "I like how we have the code there").
   Having the code is being invited: an invite-only race is joined with it. */
export const codeOf = (num: number): string => String(num).padStart(4, "0");

export type LobbyRow = { id: string; num: number; hostId: string; title: string; startsAt: Date; meters: number; private: boolean; passHash: string | null; cancelledAt: Date | null };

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
  /* Put in this race by someone else (owner, 2026-12-13: "similar to tagging someone on
     Instagram"): who, so the rower can say it was not them. */
  addedBy: string | null;
  joined: { name: string; numStr: string; me: boolean }[];
  invited: number;
  state: "waiting" | "live" | "done";
  results?: { name: string; numStr: string; meters: number | null; seconds: number | null; me: boolean }[];
};

const num3 = (n: number) => String(n).padStart(3, "0");

export async function lobbiesOut(rows: LobbyRow[], meId: string, withResults = false): Promise<LobbyOut[]> {
  if (!rows.length) return [];
  const members = await db.rowLobbyMember.findMany({ where: { lobbyId: { in: rows.map((r) => r.id) } } });
  const ids = new Set<string>([...rows.map((r) => r.hostId), ...members.map((m) => m.participantId), ...members.map((m) => m.invitedBy ?? "").filter(Boolean)]);
  const people = await db.rowParticipant.findMany({ where: { id: { in: [...ids] } }, select: { id: true, displayName: true, rowerNumber: true } });
  const who = new Map(people.map((p) => [p.id, { name: p.displayName, numStr: num3(p.rowerNumber) }]));
  const now = Date.now();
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
      host: who.get(r.hostId) ?? { name: "A rower", numStr: "" },
      mine: r.hostId === meId ? "host" : mineM?.joinedAt ? "joined" : mineM?.invitedAt && !mineM.declinedAt ? "invited" : null,
      code: codeOf(r.num),
      addedBy: mineM?.joinedAt && mineM.invitedBy && mineM.invitedBy !== meId && r.hostId !== meId ? (who.get(mineM.invitedBy)?.name ?? "A rower") : null,
      joined,
      invited: ms.filter((m) => m.invitedAt && !m.joinedAt && !m.declinedAt).length,
      state: now < at ? "waiting" : now < at + OPEN_AFTER_MS ? "live" : "done",
    };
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
