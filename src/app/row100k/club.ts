import { db } from "@/lib/db";
import { fmtRowerNumber } from "@/lib/row100k";

/* ROW CLUB (owner, 2026-11-28: "I should have an option to make a row club
 * lobby and then be able to start row club ... whenever I click start row
 * club, it'll give a 10-second timer or something, and then the row
 * starts ... a bunch of other people have it open on their phone,
 * connected, and have started rowing"). The first cut. SERVER ONLY.
 *
 * NO NEW TABLE. One lobby at a time, kept as a RowSetting row under its own
 * challenge word (CLUB_SPACE), so the site's settings, which read every row
 * of the month's challenge, never see it. Each rower who joins is a row of
 * their own beside it (`m.<lobby>.<participant>`), so two joining at once
 * never write over each other. Where each one is on the water is their line
 * in RowLive, the table the live race already keeps (api/row100k/app/live).
 * Nothing is ever deleted: a new lobby is a new id, and the old rows stand.
 *
 * WHO: only an admin opens a lobby, starts it, or ends it. Any signed-in
 * rower reads it and joins it. With no lobby open nobody but an admin sees
 * any of it, so the whole of Row Club stays out of sight until he opens one.
 *
 * PRETEND ROWERS (admin, for seeing it work alone): a lobby can carry three
 * made-up rowers who row even splits from the start. They are worked out
 * from the clock at each read, kept nowhere, and named as pretend. */

export const CLUB_SPACE = "row-club";
const LOBBY_KEY = "lobby";
export const COUNTDOWN_S = 10;
/* A started row with nobody's word in this long is over. */
const STALE_S = 3 * 3600;

export type Lobby = {
  id: string;
  title: string;
  /* The one distance everybody rows; 0 for EVERYONE THEIR OWN PIECE (owner,
   * 2026-11-28: "either they're going to be on the just row setting or
   * they're going to set their own distance ... Everyone's going to be doing
   * their own thing, and that's okay. They'll just, their boat will stop
   * rowing whenever they're done"). Lobbies the app opens now are all 0; a
   * distance is still kept for a lobby an older app opened. */
  meters: number;
  openedAt: number;
  /* When the row starts, ms; null while the lobby waits. */
  startsAt: number | null;
  endedAt: number | null;
  pretend: boolean;
};

export type Member = { id: string; name: string; numStr: string; joinedAt: number };

export async function readLobby(): Promise<Lobby | null> {
  const row = await db.rowSetting.findUnique({ where: { challenge_key: { challenge: CLUB_SPACE, key: LOBBY_KEY } }, select: { value: true } });
  if (!row?.value) return null;
  try {
    const l = JSON.parse(row.value) as Lobby;
    if (!l || typeof l.id !== "string") return null;
    if (l.endedAt) return null;
    if (l.startsAt && Date.now() - l.startsAt > STALE_S * 1000) return null;
    return l;
  } catch {
    return null;
  }
}

export async function writeLobby(l: Lobby, by: string): Promise<void> {
  const value = JSON.stringify(l);
  await db.rowSetting.upsert({
    where: { challenge_key: { challenge: CLUB_SPACE, key: LOBBY_KEY } },
    create: { challenge: CLUB_SPACE, key: LOBBY_KEY, value, updatedBy: by },
    update: { value, updatedBy: by },
  });
}

const memberKey = (lobby: string, pid: string) => `m.${lobby}.${pid}`;

export async function join(lobby: string, pid: string): Promise<void> {
  const key = memberKey(lobby, pid);
  await db.rowSetting.upsert({
    where: { challenge_key: { challenge: CLUB_SPACE, key } },
    create: { challenge: CLUB_SPACE, key, value: String(Date.now()), updatedBy: pid },
    update: {},
  });
}

export async function members(lobby: string): Promise<Member[]> {
  const rows = await db.rowSetting.findMany({ where: { challenge: CLUB_SPACE, key: { startsWith: `m.${lobby}.` } }, select: { key: true, value: true }, take: 200 });
  const at = new Map(rows.map((r) => [r.key.slice(`m.${lobby}.`.length), Number(r.value) || 0]));
  if (!at.size) return [];
  const ps = await db.rowParticipant.findMany({ where: { id: { in: [...at.keys()] } }, select: { id: true, displayName: true, rowerNumber: true } });
  return ps.map((p) => ({ id: p.id, name: p.displayName, numStr: fmtRowerNumber(p.rowerNumber), joinedAt: at.get(p.id) ?? 0 })).sort((a, b) => a.joinedAt - b.joinedAt);
}

/* WARMING UP IN THE LOBBY (owner, 2026-11-28: "if someone's rowing, they
 * could be like, rowing around, and if you're not rowing, you could be just
 * sitting there"). While the lobby waits, each member's phone says now and
 * then whether their PM5 is sending strokes and at what pace; it is kept as
 * one more row beside their member row (`w.<lobby>.<participant>`), written
 * over each time, and the lobby's boats paddle by it. Never RowLive: a
 * warm-up is not a row, and the live race never sees it. */
export type Warm = { pace: number; spm: number; rowing: boolean; age: number };
const warmKey = (lobby: string, pid: string) => `w.${lobby}.${pid}`;

export async function warmUp(lobby: string, pid: string, w: { pace: number; spm: number; rowing: boolean }): Promise<void> {
  const key = warmKey(lobby, pid);
  const value = JSON.stringify({ ...w, at: Date.now() });
  await db.rowSetting.upsert({
    where: { challenge_key: { challenge: CLUB_SPACE, key } },
    create: { challenge: CLUB_SPACE, key, value, updatedBy: pid },
    update: { value, updatedBy: pid },
  });
}

export async function warmth(lobby: string): Promise<Map<string, Warm>> {
  const rows = await db.rowSetting.findMany({ where: { challenge: CLUB_SPACE, key: { startsWith: `w.${lobby}.` } }, select: { key: true, value: true }, take: 200 });
  const out = new Map<string, Warm>();
  const now = Date.now();
  for (const r of rows) {
    try {
      const v = JSON.parse(r.value) as { pace?: number; spm?: number; rowing?: boolean; at?: number };
      out.set(r.key.slice(`w.${lobby}.`.length), { pace: Number(v.pace) || 0, spm: Number(v.spm) || 0, rowing: v.rowing === true, age: Math.max(0, Math.round((now - (Number(v.at) || 0)) / 100) / 10) });
    } catch {
      /* A bad row is nobody warming up. */
    }
  }
  return out;
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* A rower on the water as the app's live race takes one (mobile
 * erg/liveRace.ts): seconds rowed, meters, the second each 100 m line was
 * crossed, and how old that word is. */
export type Line = {
  id: string;
  name: string;
  numStr: string;
  t: number;
  m: number;
  spm: number;
  marks: number[];
  ended: boolean;
  age: number;
  pretend?: boolean;
  /* The rower's own piece, as their monitor is set: a distance in meters,
   * or a time in seconds; neither is a just row. */
  pieceM?: number;
  pieceS?: number;
};

/* THE PIECE IN ROWLIVE'S meters, for an own-pace lobby: the distance the
 * monitor is set to, or a set time as minus its seconds, or 0 for a just
 * row. The live race (api/row100k/app/live) only ever asks for a positive
 * distance, so a time or a just row is never taken for one of its races. */
export const pieceCode = (m: number, s: number): number => (m > 0 ? Math.round(m) : s > 0 ? -Math.round(s) : 0);
export const pieceOf = (code: number): { pieceM: number; pieceS: number } => (code > 0 ? { pieceM: code, pieceS: 0 } : code < 0 ? { pieceM: 0, pieceS: -code } : { pieceM: 0, pieceS: 0 });

const PRETEND = [
  { id: "p1", name: "Pretend Rower A", pace: 112 },
  { id: "p2", name: "Pretend Rower B", pace: 118 },
  { id: "p3", name: "Pretend Rower C", pace: 125 },
];

/* AN OWN-PACE LOBBY'S PRETEND ROWERS each row a piece of their own, so the
 * mixed field can be seen alone: A a 2K at 1:52 (done in 7:28), B a just
 * row at 2:05 whose meters stop at twelve minutes without the monitor
 * saying it ended (the app calls that finished once the meters have sat
 * still a while), C a 5K at 1:58 (19:40). */
const PRETEND_OWN = [
  { id: "p1", name: "Pretend Rower A", pace: 112, pieceM: 2000, stopS: 0 },
  { id: "p2", name: "Pretend Rower B", pace: 125, pieceM: 0, stopS: 12 * 60 },
  { id: "p3", name: "Pretend Rower C", pace: 118, pieceM: 5000, stopS: 0 },
];

/* The pretend rowers this second: an even split per 500 m from the start. */
export function pretendLines(l: Lobby, now = Date.now()): Line[] {
  if (!l.pretend || !l.startsAt || now < l.startsAt) return [];
  const t = (now - l.startsAt) / 1000;
  if (!(l.meters > 0)) {
    return PRETEND_OWN.map((p) => {
      const per = p.pace / 500;
      const full = p.pieceM > 0 ? p.pieceM * per : p.stopS;
      const done = t >= full;
      /* A just row's clock runs on after its meters stop; a set piece's stops at the end. */
      const tt = done && p.pieceM > 0 ? full : t;
      return { id: `pretend-${p.id}`, name: p.name, numStr: "", t: Math.round(tt * 10) / 10, m: Math.round((Math.min(t, full) / per) * 10) / 10, spm: done ? 0 : 24, marks: [], ended: done && p.pieceM > 0, age: 0, pretend: true, pieceM: p.pieceM, pieceS: 0 };
    });
  }
  return PRETEND.map((p) => {
    const per = p.pace / 500;
    const full = l.meters * per;
    const ended = t >= full;
    const tt = ended ? full : t;
    const m = Math.min(l.meters, tt / per);
    const marks: number[] = [];
    for (let line = 100; line <= m; line += 100) marks.push(Math.round(line * per * 10) / 10);
    if (ended && l.meters % 100) marks.push(Math.round(full * 10) / 10);
    return { id: `pretend-${p.id}`, name: p.name, numStr: "", t: Math.round(tt * 10) / 10, m: Math.round(m * 10) / 10, spm: 24, marks, ended, age: 0, pretend: true, pieceM: l.meters, pieceS: 0 };
  });
}

/* The lobby as the app is told it. */
export function lobbyOut(l: Lobby, list: Member[], meId: string | null, warm: Map<string, Warm> = new Map()) {
  const now = Date.now();
  return {
    id: l.id,
    title: l.title,
    meters: l.meters,
    startsAt: l.startsAt,
    /* Seconds to the start on the server's clock: the phone counts from its
     * own clock plus this, so no two phones' clocks are compared. */
    startsIn: l.startsAt ? (l.startsAt - now) / 1000 : null,
    pretend: l.pretend,
    live: !!l.startsAt && now >= l.startsAt,
    /* `key` is steady for a member, so the lobby's boats keep their places;
     * `warm` is what their PM5 last said while the lobby waited. */
    members: list.map((m) => ({ key: m.id, name: m.name, numStr: m.numStr, me: m.id === meId, warm: warm.get(m.id) ?? null })),
    joined: !!meId && list.some((m) => m.id === meId),
  };
}
