import { createHash, randomBytes, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";

/* THE BACKYARD ROW (owner, 2026-12-17: "I need a new format developed for backyard row ... rowing 10,000
 * meters on the hour every hour for as long as you can ... the time that you have to rest is the remaining
 * time of the hour ... the way you can fail is by not completing 10,000 meters within the given hour, or by
 * not starting on time ... our yard is a 10K"). A host, a start, a yard (10,000 m) every hour, and how many.
 * SERVER ONLY.
 *
 *   A GOOD YARD   the yard's meters home before the next one's gun.
 *   COME AND GO   anyone joins at any time and rows the yards they like; every good one counts ("if someone
 *                 starts at like 3 p.m. ... 3 p.m., 4 p.m., 5 p.m., then that's 3 good yards").
 *   STRICT        last one standing: in by the first gun, on the water within a minute of every gun, home
 *                 inside the hour; a yard missed and you are out (and may watch).
 *   TOGETHER      every meter rowed in the yards, everyone's, added up ("how many meters we've
 *                 collectively rowed ... show that on a Twitch stream").
 *
 * ITS OWN THING, NOT A RACE: nothing of it is in the races' tables, lists, codes or routes, so nothing of it
 * can show in the store app. IN DEVELOPMENT, AND IT SHIPS WHOLE (owner, 2026-12-17: "backyard row is going to
 * be released as its own feature, not like piecewise into production ... let's not release anything in
 * production that relates to the backyard row" until he is satisfied): an admin's alone in production until
 * BACKYARD_LIVE, and the store app is never an admin (row100kViewer.ts, x-row-view).
 *
 * KEPT in RowSetting (no new table): `s.<id>` the session, `m.<id>.<participant>` one rower's yards, written
 * only by that rower's phone, so two phones never write over each other. */
export const BACKYARD_LIVE = false;
export const backyardClosedTo = (isAdmin: boolean): boolean => !BACKYARD_LIVE && process.env.NODE_ENV === "production" && !isAdmin;

const SPACE = "backyard";
export const YARDS_MAX = 24;
/* Strict: on the water this long after the gun, or the yard is not started on time. */
export const LATE_S = 60;

export type Session = { id: string; title: string; hostId: string; host: string; startsAt: number; everyMin: number; meters: number; yards: number; strict: boolean; code: string; /* A short one with made-up rowers, to try it (ROW Dev). */ sim?: boolean; cancelledAt?: number };
/* One yard of one rower: meters, seconds after the gun they stopped (home: the time they came home in),
   whether it is home, when last heard, the pace and rate then, seconds after the gun of the first word. */
export type Yard = { m: number; s: number; done: boolean; at: number; pace: number; spm: number; from: number };
type Member = { pid: string; joinedAt: number; leftAt?: number; y: Record<string, Yard> };

const parse = <T>(v: string | undefined | null): T | null => {
  try {
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
};
const at = (key: string) => ({ challenge_key: { challenge: SPACE, key } });
const save = (key: string, v: unknown, by: string) => db.rowSetting.upsert({ where: at(key), create: { challenge: SPACE, key, value: JSON.stringify(v), updatedBy: by }, update: { value: JSON.stringify(v), updatedBy: by } });
const isId = (id: string) => /^[a-f0-9]{12}$/.test(id);

export async function sessionOf(id: string): Promise<Session | null> {
  if (!isId(id)) return null;
  const s = parse<Session>((await db.rowSetting.findUnique({ where: at(`s.${id}`), select: { value: true } }))?.value);
  return s && !s.cancelledAt ? s : null;
}
export const endOf = (s: Pick<Session, "startsAt" | "everyMin" | "yards">): number => s.startsAt + s.yards * s.everyMin * 60_000;
export const gunOf = (s: Pick<Session, "startsAt" | "everyMin">, n: number): number => s.startsAt + (n - 1) * s.everyMin * 60_000;

/* Every session not yet over, soonest first; the ones over in the last day after them. */
export async function sessions(): Promise<Session[]> {
  const rows = await db.rowSetting.findMany({ where: { challenge: SPACE, key: { startsWith: "s." } }, select: { value: true }, orderBy: { createdAt: "desc" }, take: 100 });
  const now = Date.now();
  return rows
    .map((r) => parse<Session>(r.value))
    .filter((s): s is Session => !!s && !s.cancelledAt && endOf(s) > now - 86_400_000)
    .sort((a, b) => Number(endOf(a) <= now) - Number(endOf(b) <= now) || a.startsAt - b.startsAt);
}
export async function sessionByCode(raw: string): Promise<Session | null> {
  const c = raw.replace(/\D/g, "");
  return c.length >= 4 ? ((await sessions()).find((s) => s.code === c && endOf(s) > Date.now()) ?? null) : null;
}

export async function openSession(host: { id: string; displayName: string }, b: { title: string; startsAt: number; everyMin: number; meters: number; yards: number; strict: boolean; sim: boolean }): Promise<Session> {
  /* A code no race on now has either: one box takes both. */
  let code = "";
  for (let i = 0; i < 20 && !code; i++) {
    const c = String(randomInt(1000, 10000));
    if (!(await db.rowLobby.findFirst({ where: { code: c, cancelledAt: null, startsAt: { gt: new Date(Date.now() - 3_600_000) } }, select: { id: true } })) && !(await sessionByCode(c))) code = c;
  }
  const s: Session = { id: randomBytes(6).toString("hex"), hostId: host.id, host: host.displayName, code: code || String(randomInt(100000, 1000000)), ...b, sim: b.sim || undefined };
  await save(`s.${s.id}`, s, host.id);
  await joinSession(s, host.id);
  return s;
}
export const putSession = (s: Session, by: string) => save(`s.${s.id}`, s, by);

const mKey = (id: string, pid: string) => `m.${id}.${pid}`;
export async function memberOf(id: string, pid: string): Promise<Member | null> {
  return parse<Member>((await db.rowSetting.findUnique({ where: at(mKey(id, pid)), select: { value: true } }))?.value);
}
export async function joinSession(s: Session, pid: string): Promise<void> {
  const had = await memberOf(s.id, pid);
  await save(mKey(s.id, pid), { pid, joinedAt: had?.joinedAt ?? Date.now(), y: had?.y ?? {} } satisfies Member, pid);
  memo.delete(s.id);
}
/* Out: no more yards; the ones rowed stay counted, and they may come back. */
export async function leaveSession(s: Session, pid: string): Promise<void> {
  const had = await memberOf(s.id, pid);
  if (had) await save(mKey(s.id, pid), { ...had, leftAt: Date.now() }, pid);
  memo.delete(s.id);
}

/* WHERE A ROWER IS IN THE YARD ON NOW, from their phone every few seconds. Only the yard on now is written;
   meters never go back, stop at the yard's, and a yard home stays home. */
export async function beat(s: Session, pid: string, b: { n: number; m: number; pace: number; spm: number }): Promise<Yard | string> {
  const now = Date.now();
  const n = Math.floor((now - s.startsAt) / (s.everyMin * 60_000)) + 1;
  if (now < s.startsAt || n > s.yards) return "No yard is on.";
  if (b.n !== n) return "That yard is over.";
  const mem = await memberOf(s.id, pid);
  if (!mem || mem.leftAt) return "Join it first.";
  if (s.strict && outAfter(s, mem.y, now) !== null) return "You're out.";
  const had = mem.y[n];
  if (had?.done) return had;
  const sec = Math.round((now - gunOf(s, n)) / 1000);
  /* Nobody is past 8 m a second (a 1:02 split): a piece left on a monitor from before is not this yard's. */
  if (!s.sim && b.m > (sec + LATE_S) * 8) return "Those meters are from another row.";
  const m = Math.max(had?.m ?? 0, Math.min(s.meters, Math.max(0, Math.round(b.m))));
  const yard: Yard = { m, s: sec, done: m >= s.meters, at: now, pace: b.pace, spm: b.spm, from: had?.from ?? sec };
  await save(mKey(s.id, pid), { ...mem, y: { ...mem.y, [n]: yard } } satisfies Member, pid);
  return yard;
}

/* STRICT: the yard a rower went out on, or null while they stand: the first yard not started on time, or
   not home by the next gun. */
function outAfter(s: Session, y: Record<string, Yard>, now: number): number | null {
  for (let n = 1; n <= s.yards; n++) {
    const gun = gunOf(s, n);
    if (now < gun + LATE_S * 1000) return null;
    const v = y[n];
    if (!v || v.from > LATE_S) return n;
    if (!v.done && now >= gunOf(s, n + 1)) return n;
  }
  return null;
}

/* ---------------------------------------------------------------- what everyone reads */

export type YardMark = "good" | "missed" | "now" | "next" | "none";
export type RowerOut = { k: string; name: string; num: string; /* This yard's meters, and the seconds they came home in. */ m: number; home: number | null; pace: number; spm: number; /* On the water: heard in the last 20 s and not home. */ on: boolean; age: number; good: number; total: number; marks: YardMark[]; out: boolean; left: boolean };
export type View = {
  id: string; title: string; host: string; hostId: string; code: string; startsAt: number; everyMin: number; meters: number; yards: number; strict: boolean; sim: boolean;
  now: number; state: "waiting" | "on" | "over"; /* The yard on now (the first, before the start). */ n: number; gun: number; next: number;
  /* Everyone's meters, every yard; good yards; on the water now. */
  together: number; goodYards: number; onWater: number;
  rowers: RowerOut[];
};

/* MADE-UP ROWERS for the short one (ROW Dev): ten, each with a pace, the yard they come in on and the one
   they stop after, the same for everybody looking. */
const SIM_NAMES = ["Nora Quist", "Dev Okafor", "Lena Marsh", "Theo Brandt", "Priya Nair", "Cole Whitaker", "Ana Duarte", "Sam Ueda", "Ruth Calder", "Gil Navarro"];
function simMember(i: number, s: Session, now: number): { y: Record<string, Yard> } {
  const pace = 118 + ((i * 37) % 44);
  const first = i % 4 === 3 ? 2 : i % 7 === 6 ? 3 : 1;
  const last = i % 5 === 4 ? 2 : i % 3 === 2 ? 3 : s.yards;
  const y: Record<string, Yard> = {};
  for (let n = first; n <= Math.min(last, s.yards); n++) {
    const gun = gunOf(s, n);
    const from = 2 + ((i * 3) % 9);
    const el = (now - gun) / 1000 - from;
    if (el <= 0) break;
    const p = pace + n * 1.5;
    const m = Math.min(s.meters, (el / p) * 500);
    const done = m >= s.meters;
    y[n] = { m: Math.round(m), s: Math.round(done ? from + (s.meters / 500) * p : el + from), done, at: now, pace: Math.round(p * 10) / 10, spm: 22 + (i % 6), from };
  }
  return { y };
}

const memo = new Map<string, { at: number; v: Promise<Omit<View, "now" | "state" | "n" | "gun" | "next">> }>();
const HOLD_MS = 1500;
/* A session as everyone sees it. The rowers are read at most once every second and a half however many
   are looking. */
export async function viewOf(s: Session): Promise<View> {
  const now = Date.now();
  const every = s.everyMin * 60_000;
  const raw = Math.floor((now - s.startsAt) / every) + 1;
  const over = raw > s.yards;
  const n = Math.max(1, Math.min(s.yards, raw));
  const gun = gunOf(s, n);
  const had = memo.get(s.id);
  const v = had && now - had.at < HOLD_MS ? had.v : fieldOf(s, n, over, now);
  if (v !== had?.v) {
    memo.set(s.id, { at: now, v });
    v.catch(() => memo.delete(s.id));
    if (memo.size > 200) memo.delete([...memo.keys()][0]);
  }
  return { ...(await v), now, state: now < s.startsAt ? "waiting" : over ? "over" : "on", n, gun, next: now < s.startsAt ? s.startsAt : gun + every };
}
async function fieldOf(s: Session, n: number, over: boolean, now: number): Promise<Omit<View, "now" | "state" | "n" | "gun" | "next">> {
  const rows = await db.rowSetting.findMany({ where: { challenge: SPACE, key: { startsWith: `m.${s.id}.` } }, select: { value: true } });
  const members = rows.map((r) => parse<Member>(r.value)).filter((m): m is Member => !!m);
  const people = new Map((await db.rowParticipant.findMany({ where: { id: { in: members.map((m) => m.pid) }, challenge: CHALLENGE }, select: { id: true, displayName: true, rowerNumber: true } })).map((p) => [p.id, p]));
  const started = now >= s.startsAt;
  const lineOf = (k: string, name: string, num: string, y: Record<string, Yard>, joinedAt: number, left: boolean): RowerOut => {
    const cur = started && !over ? y[n] : undefined;
    const out = s.strict && started ? outAfter(s, y, now) : null;
    const marks: YardMark[] = Array.from({ length: s.yards }, (_, i) => {
      const j = i + 1;
      if (y[j]?.done) return "good";
      if (started && !over && j === n) return left || out !== null ? "none" : "now";
      if (!started || j > n) return left || out !== null ? "none" : "next";
      /* A yard gone by: missed if they had started it, or had been in by then; before they came, nothing. */
      return y[j] || (joinedAt < gunOf(s, j) && Object.keys(y).some((q) => Number(q) < j)) ? "missed" : "none";
    });
    const age = cur ? Math.max(0, (now - cur.at) / 1000) : 0;
    return { k, name, num, m: cur?.m ?? 0, home: cur?.done ? cur.s : null, pace: cur?.pace ?? 0, spm: cur?.spm ?? 0, on: !!cur && !cur.done && age < 20 && cur.m > 0, age, good: marks.filter((x) => x === "good").length, total: Object.values(y).reduce((a, x) => a + x.m, 0), marks, out: out !== null, left };
  };
  const rowers = members.flatMap((m) => {
    const p = people.get(m.pid);
    /* Left without rowing: not here at all. */
    if (!p || (m.leftAt && !Object.keys(m.y).length)) return [];
    return [lineOf(`l:${m.pid}`, p.displayName, String(p.rowerNumber).padStart(3, "0"), m.y, m.joinedAt, !!m.leftAt)];
  });
  if (s.sim) SIM_NAMES.forEach((name, i) => rowers.push(lineOf(`sim:${i}`, name, "", simMember(i, s, now).y, s.startsAt - 1, false)));
  /* Home first by their time, then by meters; then the good yards. */
  const word = (r: RowerOut) => (r.left || r.out ? 1 : 0);
  rowers.sort((a, b) => word(a) - word(b) || (a.home !== null && b.home !== null ? a.home - b.home : a.home !== null ? -1 : b.home !== null ? 1 : b.m - a.m) || b.good - a.good || b.total - a.total || a.name.localeCompare(b.name));
  return { id: s.id, title: s.title, host: s.host, hostId: s.hostId, code: s.code, startsAt: s.startsAt, everyMin: s.everyMin, meters: s.meters, yards: s.yards, strict: s.strict, sim: !!s.sim, together: rowers.reduce((a, r) => a + r.total, 0), goodYards: rowers.reduce((a, r) => a + r.good, 0), onWater: rowers.filter((r) => r.on).length, rowers };
}

/* THE STREAM'S ADDRESS (raceScreen.ts's way): the streaming software is not signed in, so it carries a key
   made from the site's secret; whoever has the address sees the board. Only an admin is given it. */
export const backyardKey = (id: string): string => createHash("sha256").update(`${process.env.NEXTAUTH_SECRET ?? "dev"}|backyard|${id}`).digest("hex").slice(0, 20);
export const backyardPath = (id: string, overlay = false): string => `/backyard/${id}?key=${backyardKey(id)}${overlay ? "&overlay=1" : ""}`;
