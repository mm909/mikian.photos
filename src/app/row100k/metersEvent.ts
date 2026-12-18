import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { CHALLENGE, fmtRowerNumber } from "@/lib/row100k";
import type { SimMeters } from "./devSims";

/* A METERS EVENT: a window of time in which every meter anybody rows counts toward one total (owner,
 * 2026-12-17: "I don't think I want to have people join me in doing the backyard row. Instead, I want them
 * to be able to join just a place where they can dump their meters ... an event where people can just
 * join. They can row live. They can log just like they normally do. They can connect their rower ... when
 * they row, their meters count towards a total for the room, but their individual effort is logged, and
 * there's a live leaderboard. It would be the same kind of event that we would need if we said, give me a
 * room where you can row as many meters as you can in an hour"). SERVER ONLY.
 *
 *   NO JOINING    "anyone who submits meters during that time, as a catch-all ... if someone submits it
 *                 but they don't submit it to this event, I still want it to count. That way there's no
 *                 confusion ... This is the Rowtember global event. Any meters that you submit counts,
 *                 regardless if you're going to the event and clicking on it."
 *   BY HAND TOO   "we need a way for them to be able to log their meters manually as well. So if they're
 *                 not rowing on a [connected] rower, they can still participate ... if they're using
 *                 telemetry, then we can get their meters real time."
 *
 * WHAT COUNTS, then, is read and never written: nothing is kept per event but when an admin ended it.
 *
 *   A LOGGED ROW  a RowEntry saved (createdAt) from the start to the end, by hand or from a rowing
 *                 machine, whenever it was rowed. One begun before the start and saved after it counts
 *                 whole. One saved in the half hour after the end counts if it was begun before the end.
 *   A LIVE ROW    a rower's line in RowLive (the phone's beat, every two seconds): its meters so far,
 *                 from the first beat, and for ten minutes after the last one, so a finished row holds
 *                 its place while its rower saves it. NEVER TWICE: the moment that rower has a row saved
 *                 since the piece began, the saved row stands and the line counts nothing (still rowing
 *                 on, it counts only what it has past the saved meters). A row thrown away leaves the
 *                 total when its ten minutes are up, so the total can step down.
 *   NOT ROWER 000 the Developer's copy of the owner's rows (lib/devHide.ts).
 *
 * IT OPENS at its start and stays open until an admin ends it; it stops by itself `maxHours` after the
 * start. The end is one line in RowSetting (`end.<key>`, the time; an empty value: reopened). No table.
 *
 * IN DEVELOPMENT, with the backyard row (backyard.ts BACKYARD_LIVE: "let's not release anything in
 * production that relates to the backyard row"): the route that reads this is an admin's alone in
 * production, and the stream overlay's keyed address is the one way in without a sign-in.
 *
 * ANOTHER EVENT is a line in EVENTS. The yards format (backyard.ts) is another thing and reads none of this. */

export type EventDef = { key: string; name: string; startsAt: number; maxHours: number };

export const EVENTS: EventDef[] = [
  /* Wednesday 2026-12-23, 2:00 pm Pacific: the owner's backyard row on the stream, a 10K on the hour. */
  { key: "backyard-row", name: "Backyard Row", startsAt: Date.UTC(2026, 11, 23, 22, 0, 0), maxHours: 24 },
];
export const eventOf = (key: unknown): EventDef | null => (typeof key === "string" && key ? (EVENTS.find((e) => e.key === key) ?? null) : (EVENTS[0] ?? null));

/* A line is rowing now this long after its last beat (api/row100k/app/live/watching.ts LIVE_S; kept the
   same by hand so this file reads nothing under api/). */
const LIVE_S = 12;
/* A line counts this long after its last beat: a finished row waiting to be saved. */
export const HOLD_S = 600;
/* A row begun before the end may be saved this long after it. */
export const GRACE_MS = 30 * 60_000;
const BOARD = 10;

/* ---- when ------------------------------------------------------------------ */

export type Window = { start: number; end: number; hard: number; state: "before" | "open" | "over"; /* An admin ended it (not the hard stop). */ ended: boolean };

export function windowOf(start: number, maxHours: number, endedAt: number | null, now: number): Window {
  const hard = start + maxHours * 3_600_000;
  const cut = endedAt !== null && endedAt >= start && endedAt < hard;
  const end = cut ? endedAt! : hard;
  return { start, end, hard, state: now < start ? "before" : now < end ? "open" : "over", ended: cut };
}

const SPACE = "meters-event";
const at = (key: string) => ({ challenge_key: { challenge: SPACE, key } });
let endMemo: { key: string; at: number; v: number | null } | null = null;

async function endedAt(def: EventDef): Promise<number | null> {
  if (endMemo && endMemo.key === def.key && Date.now() - endMemo.at < 2000) return endMemo.v;
  const r = await db.rowSetting.findUnique({ where: at(`end.${def.key}`), select: { value: true } }).catch(() => null);
  const n = r?.value ? Number(r.value) : NaN;
  const v = Number.isFinite(n) && n > 0 ? n : null;
  endMemo = { key: def.key, at: Date.now(), v };
  return v;
}
export async function windowFor(def: EventDef, now = Date.now()): Promise<Window> {
  return windowOf(def.startsAt, def.maxHours, await endedAt(def), now);
}

/* END IT, or open it again (an admin's, asked twice on the phone). Ending writes the time; reopening
   writes an empty value over it: nothing is deleted, and no row is touched either way. */
export async function setEnded(def: EventDef, on: boolean, by: string, now = Date.now()): Promise<Window | { error: string }> {
  endMemo = null;
  const w = await windowFor(def, now);
  if (on && w.state !== "open") return { error: w.state === "before" ? "It has not started." : "It is over already." };
  if (!on && !(w.state === "over" && w.ended && now < w.hard)) return { error: "It cannot be opened again." };
  const value = on ? String(now) : "";
  await db.rowSetting.upsert({ where: at(`end.${def.key}`), create: { challenge: SPACE, key: `end.${def.key}`, value, updatedBy: by }, update: { value, updatedBy: by } });
  endMemo = null;
  fieldMemo.clear();
  return windowFor(def, now);
}

/* ---- who has rowed what ---------------------------------------------------- */

/* One rower in the event: what they have saved, what their live line adds, and whether they are on the
   water now (`m`: the meters of the row under way). */
export type Rower = { id: string; num: number; name: string; meters: number; rowing: boolean; m: number; sim?: true };

type LiveLine = { participantId: string; distance: number; ended: boolean; age: number; began: number; logged: number; rowerNumber: number; displayName: string };

const fieldMemo = new Map<string, { at: number; rowers: Rower[] }>();

/* Everybody with meters in the window, most first. The same answer for every viewer (who may be shown
   whom is decided after, in viewOf), so it is kept two seconds however many screens ask. */
export async function fieldOf(w: Window, now = Date.now()): Promise<Rower[]> {
  if (w.state === "before") return [];
  const memoKey = `${w.start}:${w.end}`;
  const had = fieldMemo.get(memoKey);
  if (had && Date.now() - had.at < 2000) return had.rowers;

  const over = w.state === "over";
  const [sums, late, lines] = await Promise.all([
    db.rowEntry.groupBy({ by: ["participantId"], where: { challenge: CHALLENGE, createdAt: { gte: new Date(w.start), lte: new Date(w.end) } }, _sum: { meters: true } }),
    over ? db.rowEntry.findMany({ where: { challenge: CHALLENGE, createdAt: { gt: new Date(w.end), lte: new Date(w.end + GRACE_MS) } }, select: { participantId: true, meters: true, seconds: true, createdAt: true } }) : Promise.resolve([]),
    /* THREE CLOCKS IN TWO COLUMNS' CLOTHES. A row's `createdAt` is written by Prisma, always as UTC.
       RowLive's two times are written through raw SQL (live/beat: NOW() and a timestamptz), so they are
       kept in the database session's own zone: UTC in production, not on a laptop. So each is turned
       into its true instant here (`::timestamptz` reads the session's zone back out) and only instants
       are compared, which is right wherever this runs. */
    over && now > w.end + GRACE_MS
      ? Promise.resolve([] as LiveLine[])
      : db.$queryRaw<LiveLine[]>`SELECT l."participantId", l."distance", l."ended", p."rowerNumber", p."displayName",
          EXTRACT(EPOCH FROM (NOW() - l."updatedAt"))::float8 AS "age",
          (EXTRACT(EPOCH FROM l."startedAt"::timestamptz) * 1000)::float8 AS "began",
          COALESCE((SELECT SUM(e."meters") FROM "RowEntry" e WHERE e."participantId" = l."participantId" AND e."challenge" = l."challenge" AND EXTRACT(EPOCH FROM e."createdAt") >= EXTRACT(EPOCH FROM l."startedAt"::timestamptz)), 0)::int AS "logged"
        FROM "RowLive" l JOIN "RowParticipant" p ON p."id" = l."participantId"
        WHERE l."challenge" = ${CHALLENGE} AND l."distance" >= 1 AND p."rowerNumber" <> 0
          AND l."updatedAt" > NOW() - make_interval(secs => ${HOLD_S})`,
  ]);

  const by = new Map<string, Rower>();
  const rower = (id: string): Rower => {
    let r = by.get(id);
    if (!r) by.set(id, (r = { id, num: -1, name: "", meters: 0, rowing: false, m: 0 }));
    return r;
  };
  for (const s of sums) rower(s.participantId).meters += s._sum.meters ?? 0;
  for (const e of late) if (e.createdAt.getTime() - e.seconds * 1000 <= w.end) rower(e.participantId).meters += e.meters;
  for (const l of lines) {
    const heard = now - l.age * 1000;
    if (heard < w.start) continue;
    if (over && l.began > w.end) continue;
    const far = Math.floor(l.distance);
    const fresh = !l.ended && l.age <= LIVE_S;
    const adds = fresh ? Math.max(0, far - l.logged) : l.logged > 0 ? 0 : far;
    if (adds <= 0 && !fresh) continue;
    const r = rower(l.participantId);
    r.meters += adds;
    r.num = l.rowerNumber;
    r.name = l.displayName;
    if (fresh && !over) {
      r.rowing = true;
      r.m = far;
    }
  }
  const unnamed = [...by.values()].filter((r) => r.num < 0).map((r) => r.id);
  if (unnamed.length) {
    const people = await db.rowParticipant.findMany({ where: { id: { in: unnamed } }, select: { id: true, rowerNumber: true, displayName: true } });
    for (const p of people) {
      const r = by.get(p.id)!;
      r.num = p.rowerNumber;
      r.name = p.displayName;
    }
  }
  /* A row whose rower the reads above hide (rower 000) is left out, meters and all. */
  const rowers = [...by.values()].filter((r) => r.num > 0 && (r.meters > 0 || r.rowing)).sort(order);
  if (fieldMemo.size > 20) fieldMemo.clear();
  fieldMemo.set(memoKey, { at: Date.now(), rowers });
  return rowers;
}
const order = (a: Rower, b: Rower) => b.meters - a.meters || a.name.localeCompare(b.name);

/* ---- the rehearsal's made-up rowers ---------------------------------------- */

/* THE REHEARSAL (ROW Dev, Settings › Developer › Simulations; devSims.ts `meters`): the event opened now,
 * on a window of its own, with ten made-up rowers beside whoever is really rowing, so the total, ROWING
 * NOW and the board all move. Like the other simulations they are worked out from the clock on every
 * read, shown to an admin alone (and on the rehearsal's own overlay key), and nothing of them is written:
 * no RowEntry, no RowLive, so no real total, board or screen can have them.
 *
 * Each rows pieces of `piece` meters at `v` meters a second with `rest` seconds between (or one piece
 * `every` seconds: the 10K on the hour), from `lead` seconds in, for `span` seconds if they came for an
 * hour and left. `live`: on a connected rowing machine, so the meters come as they row; without it the
 * piece lands whole when it is done, as a row logged by hand does. */
type Made = { name: string; num: number; v: number; piece: number; rest: number; every?: number; lead: number; span?: number; live: boolean };
const MADE: Made[] = [
  { name: "Mara Lindqvist", num: 901, v: 4.31, piece: 10_000, rest: 0, every: 3600, lead: 0, live: true },
  { name: "Tobias Reyes", num: 902, v: 4.02, piece: 5000, rest: 300, lead: 45, live: true },
  { name: "Ines Carvalho", num: 903, v: 3.74, piece: 2000, rest: 120, lead: 150, live: true },
  { name: "Owen Achebe", num: 904, v: 3.55, piece: 6000, rest: 900, lead: 20, live: false },
  { name: "Sana Iyer", num: 905, v: 4.48, piece: 1000, rest: 75, lead: 400, live: true },
  { name: "Hal Brennan", num: 906, v: 3.36, piece: 8000, rest: 600, lead: 600, span: 3900, live: true },
  { name: "Yuki Tanabe", num: 907, v: 3.92, piece: 3000, rest: 1500, lead: 90, live: false },
  { name: "Greta Voss", num: 908, v: 3.63, piece: 10_000, rest: 0, every: 3600, lead: 0, live: true },
  { name: "Luis Ferrer", num: 909, v: 4.15, piece: 500, rest: 60, lead: 1200, live: true },
  { name: "Bea Coleman", num: 910, v: 3.2, piece: 4000, rest: 420, lead: 1900, span: 3000, live: false },
];

export function madeUp(w: Window, now = Date.now()): Rower[] {
  if (w.state === "before") return [];
  const open = w.state === "open";
  const t = (Math.min(now, w.end) - w.start) / 1000;
  const out: Rower[] = [];
  MADE.forEach((p, i) => {
    const gone = p.span !== undefined && t - p.lead >= p.span;
    const e = Math.min(t - p.lead, p.span ?? Infinity);
    if (e <= 0) return;
    const row = p.piece / p.v;
    const lap = p.every ?? row + p.rest;
    const n = Math.floor(e / lap);
    const into = e - n * lap;
    const onIt = into < row;
    const part = Math.floor(into * p.v);
    /* A piece under way: a connected rower's meters so far count now (and stand where they were when
       the event ended or the rower left); a row for the log counts when it is done, and not before. */
    const meters = n * p.piece + (onIt ? (p.live ? part : 0) : p.piece);
    const rowing = onIt && p.live && open && !gone;
    if (meters > 0 || rowing) out.push({ id: `sim:${i}`, num: p.num, name: p.name, meters, rowing, m: rowing ? part : 0, sim: true });
  });
  return out;
}

/* The rehearsal that is on, if one is: for two hours from its switch, and never while the event itself
   is open (so a switch left on cannot stand in front of the day). */
export const REHEARSAL_S = 2 * 3600;
export function rehearsalOf(sim: SimMeters | undefined, real: Window, now = Date.now()): Window | null {
  if (!sim || real.state === "open" || now > sim.at + REHEARSAL_S * 1000) return null;
  return windowOf(sim.start, 24, sim.end ?? null, now);
}

/* ---- what one viewer is shown ---------------------------------------------- */

export type BoardLine = { place: number; name: string; num: string; n: number; meters: number; rowing: boolean; me: boolean; sim?: true };
export type NowLine = { name: string; num: string; n: number; m: number; me: boolean; sim?: true };
export type EventView = {
  event: string;
  name: string;
  state: Window["state"];
  startsAt: number;
  /* When it ended, once it is over. */
  endedAt: number | null;
  now: number;
  total: number;
  rowers: number;
  rowing: NowLine[];
  board: BoardLine[];
  /* The viewer's own line, when they have meters and are outside the board. */
  me: BoardLine | null;
  rehearsal: boolean;
};

/* WHO IS SHOWN, by the rules the app already keeps. The total and the count are nobody's own number and
 * hide nothing (app/total). The BOARD is the board's (board/boardPageData.ts): every rower with meters,
 * private or not. ROWING NOW is the live strip's (live/now): not a private rower who has not accepted
 * the viewer, nobody across a block (`hidden`). While the lights are out (`dark`), the viewer alone on
 * both, as the strip does. The keyed overlay is nobody: it is given every private rower as hidden. */
export async function viewOf(def: EventDef, w: Window, who: { id: string | null; hidden: Set<string>; dark: boolean }, rehearsal = false, now = Date.now()): Promise<EventView> {
  const real = await fieldOf(w, now);
  const field = rehearsal ? [...real, ...madeUp(w, now)].sort(order) : real;
  const total = field.reduce((s, r) => s + r.meters, 0);
  const line = (r: Rower, i: number): BoardLine => ({ place: i + 1, name: r.name, num: fmtRowerNumber(r.num), n: r.num, meters: r.meters, rowing: r.rowing, me: r.id === who.id, ...(r.sim ? { sim: true as const } : {}) });
  const ranked = field.filter((r) => r.meters > 0).map(line);
  const mine = ranked.find((l) => l.me) ?? null;
  const seen = (r: Rower) => r.id === who.id || (!who.dark && !who.hidden.has(r.id));
  return {
    event: def.key,
    name: def.name,
    state: w.state,
    startsAt: w.start,
    endedAt: w.state === "over" ? w.end : null,
    now,
    total,
    rowers: ranked.length,
    rowing: field
      .filter((r) => r.rowing && seen(r))
      .sort((a, b) => Number(b.id === who.id) - Number(a.id === who.id) || b.m - a.m)
      .slice(0, 40)
      .map((r) => ({ name: r.name, num: fmtRowerNumber(r.num), n: r.num, m: r.m, me: r.id === who.id, ...(r.sim ? { sim: true as const } : {}) })),
    board: who.dark ? ranked.filter((l) => l.me) : ranked.slice(0, BOARD),
    me: !who.dark && mine && mine.place > BOARD ? mine : null,
    rehearsal,
  };
}

/* ---- the stream overlay's key ---------------------------------------------- */

/* THE OVERLAY'S ADDRESS OPENS WITH A KEY IN IT, as the yards' stream board does (backyard.ts
 * backyardKey): OBS loads a page with no sign-in. The key is made from the server's secret and the
 * event, so it is the same on every server and cannot be guessed; only an admin is ever given it. The
 * rehearsal has a key of its own, so the address in OBS on the day can never show made-up rowers. */
export const metersKey = (event: string, rehearsal = false): string =>
  createHash("sha256")
    .update(`${process.env.NEXTAUTH_SECRET ?? "dev"}|meters|${event}${rehearsal ? "|rehearsal" : ""}`)
    .digest("hex")
    .slice(0, 20);
export const metersPath = (event: string, rehearsal = false): string => `/meters/${event}?key=${metersKey(event, rehearsal)}`;
