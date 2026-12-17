import { db } from "@/lib/db";
import { CHALLENGE, CHALLENGE_LIVE } from "@/lib/row100k";
import { notifyOwner } from "@/lib/rowNotify";
import { sendOwnerNotification } from "@/lib/email";
import { RACE2, clock, waveOf, FORMAT_WORD, type Race2, type RaceFormat } from "./raceday2";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { bestFives, keyFor, publicName } from "./raceday2Data";
import { fmtRaceSeconds } from "./raceday2";

/* RACE DAY 2, REMOTE AND LIVE (owner, 2026-12-11: "allow people the option to participate in the
 * race remotely ... row at home on their rower, and they will race live against everyone in the
 * same room ... everyone connects to it with telemetry ... we'll denote like who's in the room
 * still ... they can pick which one they want to go to, or both ... let's have it be 5Ks ... a
 * global leaderboard"). SERVER ONLY.
 *
 *   REMOTE   who rows from home, and which waves (RowRaceRemote). No erg, no slot, no waiver.
 *   LIVE     where every racer of a wave is this second: the phone on their PM5 says it every
 *            two seconds (api/row100k/raceday2/live), kept in Upstash Redis when the host has it,
 *            else in Postgres (RowRaceLive). Everyone reads ONE snapshot of the wave, made at
 *            most once a second, not each their own pass over the field.
 *   SIM      a made-up field for a wave, the owner's, to walk the race screen with no one rowing
 *            (owner, 2026-12-12: "I don't know how to simulate one of those ... let's push it to
 *            dev first and simulate it and walk through what that UI looks like").
 *
 * THE SOFT CAP (owner, 2026-12-12: "put a soft cap on the number of remote racers. I don't think
 * we need to show it anywhere, but internally we can put a soft cap on anything that would
 * outgrow the Redis"): REMOTE_CAP remote racers a wave with Redis, fewer on Postgres alone. Past
 * it a wave takes no more remote sign-ups ("That wave is full") and the live feed takes no new
 * boats; nothing anywhere says there is a number. */

/* LIVE since 12-17 (owner, of race from anywhere in the review of 12-17: "go live"; "Most of the stuff can
 * go live with those changes"): any signed-in rower races remote. False shuts it to everybody but the
 * owner again. */
export const REMOTE_LIVE = true;
export function remoteClosedTo(isAdmin: boolean): boolean {
  return !REMOTE_LIVE && process.env.NODE_ENV === "production" && !isAdmin;
}
/* THE ROOM'S SCREEN on the web (raceday2/live) is still in development: the owner's, or the overlay's key. */
export const wallClosedTo = (isAdmin: boolean): boolean => process.env.NODE_ENV === "production" && !isAdmin;

function redisEnv(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url && token ? { url, token } : null;
}
export const liveBackend = (): "redis" | "postgres" => (redisEnv() ? "redis" : "postgres");
/* About a thousand boats on Redis before a wave wants a push service (Ably, Pusher); Postgres
 * takes a few hundred writes a second at most, so it stops well short. */
export const remoteCap = (): number => (redisEnv() ? 1000 : 300);

/* The wave is on the water from a quarter hour before its gun (warming up, the boats on the
 * line) to an hour and a quarter after (the slowest 5K home). */
const BEFORE_MS = 15 * 60_000;
const AFTER_MS = 75 * 60_000;
export function waveWindow(n: number, r: Race2 = RACE2): { open: boolean; at: number } | null {
  const w = waveOf(n, r);
  if (!w) return null;
  const now = Date.now();
  return { open: now >= w.at - BEFORE_MS && now <= w.at + AFTER_MS, at: w.at };
}

/* ---------------------------------------------------------------- remote */

export type Remote2 = { id: string; userId: string; name: string; email: string; gender: string; kind: string; partnerName: string; partnerEmail: string; partnerGender: string; team: string; waves: number[]; withdrewAt: Date | null; createdAt: Date };

export async function listRemote(r: Race2 = RACE2): Promise<Remote2[]> {
  return db.rowRaceRemote.findMany({ where: { race: r.slug }, select: { id: true, userId: true, name: true, email: true, gender: true, kind: true, partnerName: true, partnerEmail: true, partnerGender: true, team: true, waves: true, withdrewAt: true, createdAt: true }, orderBy: { createdAt: "asc" } });
}

/* `past` (12-17): its gun has gone, or goes within the half minute opting in closes at (lobbies.ts
 * OPT_CLOSE_MS): nobody new. `full` says so too, so an app from before `past` does not offer it either. */
export type RemoteWave = { n: number; format: RaceFormat; at: number; time: string; remote: number; full: boolean; past: boolean };
export function remoteWaves(rows: Remote2[], r: Race2 = RACE2): RemoteWave[] {
  const cap = remoteCap();
  return r.waves.map((w) => {
    const remote = rows.filter((x) => !x.withdrewAt && x.waves.includes(w.n)).length;
    const past = Date.now() > w.at - 30_000;
    return { n: w.n, format: w.format, at: w.at, time: clock(w.at), remote, full: past || remote >= cap, past };
  });
}

/* A note to the owner on every save (CLAUDE.md, every sign-up tells the owner): the push, and the
 * email only when the push could not go, as the room's entries do (raceday2Data tellOwner). */
export async function tellOwnerRemote(what: "new" | "changed" | "withdrew", e: { name: string; email: string; waves: number[]; partnerName?: string; team?: string }, r: Race2 = RACE2): Promise<void> {
  if (CHALLENGE !== CHALLENGE_LIVE) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const rows = await listRemote(r);
    const total = rows.filter((x) => !x.withdrewAt).length;
    const verb = what === "new" ? "signed up to race race day 2 remote" : what === "changed" ? "changed their remote entry" : "backed out of racing remote";
    const waves = e.waves.length ? ` Waves ${e.waves.join(" and ")}.` : "";
    const who = e.team ? `${e.name} (team ${e.team})` : e.partnerName ? `${e.name} and ${e.partnerName}` : e.name;
    const line = `${who} ${verb}.${what === "withdrew" ? "" : waves} ${total} remote in all.`;
    const capped = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), 4000);
    });
    const pushed = await Promise.race([notifyOwner(line, { kind: "raceday" }), capped]);
    if (pushed) return;
    const sent = await sendOwnerNotification(`Race day 2 remote: ${e.name}`, `${line}\nAddress: ${e.email || "none given"}`, e.email || undefined);
    if (!sent.ok) console.error(`raceday2 remote: owner note not sent — ${sent.error}`);
  } catch (err) {
    console.error("raceday2 remote: owner note blew up (the save stands)", err);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/* ---------------------------------------------------------------- live */

/* One racer's word: m meters rowed, t seconds on the monitor, spm, pace a 500 m in seconds,
 * ended when their 5K is done; `at` when the site heard it (ms). */
export type LiveLine = { k: string; name: string; room: boolean; m: number; t: number; spm: number; pace: number; ended: boolean; at: number; best?: string | null; watts?: number; hr?: number | null; curve?: number[]; /* The race so far, a point every 100 m (app builds before 12-14; mobile/src/erg/trail.ts): [m, s, pace, rate, watts, heart, peak force]. */ trail?: number[][]; /* The piece its strokes are kept under (putStrokes), new each time the monitor starts again. */ pid?: string; /* Seconds the rower's PM5 was going before the gun, as their phone saw it at the gun (a lobby race; 2026-12-15). */ earlyS?: number };
/* A sent trail, kept to its shape: at most 100 points of 7 figures, each in range. */
export function trailOf(x: unknown): number[][] {
  if (!Array.isArray(x)) return [];
  const caps = [100_000, 4 * 3600, 600, 80, 2000, 250, 2000];
  return x
    .slice(0, 100)
    .filter((p): p is unknown[] => Array.isArray(p) && p.length === 7)
    .map((p) => p.map((v, i) => (typeof v === "number" && Number.isFinite(v) ? Math.min(caps[i], Math.max(0, Math.round(v * 10) / 10)) : 0)));
}

/* ---------------------------------------------------------------- every stroke */

/* EVERY STROKE (owner, 2026-12-14: "can we do it more than every 100 meters? ... Can we just send it
 * all?"). Each line from a racing phone carries the strokes the race has not had (mobile/src/erg/
 * trail.ts): [n, m, t, pace, spm, watts, hr, drive length cm, drive cs, recovery cs, peak lbf,
 * ...curve]. Kept apart from the line, so the wave's snapshot (read every second by everyone) stays
 * the size of the field, and the strokes are read only by someone watching that one rower, and then
 * only the ones after the last they have. Redis: a list a boat and piece; Postgres: RowRaceStroke.
 *
 * SIZE (measured 12-14: the simulator's packets through the app's own reader and stroke log): 146
 * bytes a stroke with its 32-point curve (49 without), a 5K of ~584 strokes 83 KB a rower, 30 rowers
 * 2.5 MB a race, a full wave of 1,000 remote ~83 MB (gone three hours after). A line is ~300 bytes
 * with no trail in it, so the wave's snapshot stays small however long the race. */
export const STROKE_HEAD = 11;
const STROKE_CAPS = [20_000, 100_000, 4 * 3600, 600, 80, 2000, 250, 300, 500, 1000, 2000];
export function strokesOf(x: unknown): number[][] {
  if (!Array.isArray(x)) return [];
  return x
    .slice(0, 60)
    .filter((p): p is unknown[] => Array.isArray(p) && p.length >= STROKE_HEAD && p.length <= STROKE_HEAD + 64)
    .map((p) =>
      p.map((v, i) => {
        const n = typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(STROKE_CAPS[i] ?? 2000, v)) : 0;
        return i >= 1 && i <= 3 ? Math.round(n * 10) / 10 : Math.round(n);
      }),
    )
    .filter((p) => p[0] > 0);
}
export const pidOf = (x: unknown): string => (typeof x === "string" && /^[a-z0-9]{1,16}$/.test(x) ? x : "");
const skey = (n: number, r: Race2, k: string, pid: string) => `r2s:${r.slug}:${n}:${k}|${pid}`;

export async function putStrokes(n: number, k: string, pid: string, strokes: number[][], r: Race2 = RACE2): Promise<void> {
  if (!pid || !strokes.length) return;
  if (redisEnv()) {
    const key = skey(n, r, k, pid);
    /* Upstash counts commands: the list's clock is set with its first strokes only. */
    await redis([["RPUSH", key, ...strokes.map((x) => JSON.stringify(x))], ...(strokes[0][0] <= 60 ? [["EXPIRE", key, KEEP_S]] : [])]);
    return;
  }
  await db.rowRaceStroke.createMany({ data: strokes.map((x) => ({ wave: n, key: `${k}|${pid}`, n: x[0], data: x })), skipDuplicates: true });
  /* A day on, they go. */
  if (Math.random() < 0.002) await db.rowRaceStroke.deleteMany({ where: { at: { lt: new Date(Date.now() - 24 * 3600_000) } } }).catch(() => null);
}

/* A boat's strokes from stroke `from` on, in order, once each. */
export async function readStrokes(n: number, k: string, pid: string, from = 0, r: Race2 = RACE2): Promise<number[][]> {
  if (!pid) return [];
  const tidy = (list: number[][]) => {
    const seen = new Set<number>();
    return list
      .filter((x) => x[0] >= from && !seen.has(x[0]) && (seen.add(x[0]), true))
      .sort((a, b) => a[0] - b[0]);
  };
  if (redisEnv()) {
    const key = skey(n, r, k, pid);
    const parse = (raw: unknown) =>
      ((raw ?? []) as string[]).flatMap((v) => {
        try {
          return [JSON.parse(v) as number[]];
        } catch {
          return [];
        }
      });
    /* A watcher already holding the race asks for the newest few: the tail of the list. */
    if (from > 0) {
      const [tail] = await redis([["LRANGE", key, -120, -1]]);
      const got = parse(tail.result);
      if (!got.length || got[0][0] <= from) return tidy(got);
    }
    const [all] = await redis([["LRANGE", key, 0, -1]]);
    return tidy(parse(all.result));
  }
  const rows = await db.rowRaceStroke.findMany({ where: { wave: n, key: `${k}|${pid}`, n: { gte: from } }, orderBy: { n: "asc" }, select: { data: true } });
  return tidy(rows.map((x) => x.data as unknown as number[]));
}

/* A ROWER'S BEST AT THE RACE'S DISTANCE (owner, 2026-12-14: "what's that relative to my personal
 * best"): their fastest logged row within half a percent of it. */
const bestMemo = new Map<string, { at: number; s: number | null }>();
export async function bestAt(participantId: string, meters: number): Promise<number | null> {
  const mk = `${participantId}|${meters}`;
  const kept = bestMemo.get(mk);
  if (kept && Date.now() - kept.at < 10 * 60_000) return kept.s;
  let s: number | null = null;
  try {
    if (meters === 5000) s = (await bestFives([participantId])).get(participantId) ?? null;
    else {
      const slack = Math.max(5, Math.round(meters * 0.005));
      const g = await db.rowEntry.aggregate({ where: { participantId, meters: { gte: meters - slack, lte: meters + slack }, seconds: { gt: 0 } }, _min: { seconds: true } });
      s = g._min.seconds ?? null;
    }
  } catch {
    s = null;
  }
  bestMemo.set(mk, { at: Date.now(), s });
  return s;
}

/* THE SAME FOR MANY ROWERS AT ONCE, into the same memo (12-17): the races list read bestAt once a rower a
 * race, so a list of twenty races was a few hundred reads on a server just started. One read a distance. */
export async function bestsAt(participantIds: string[], meters: number): Promise<Map<string, number | null>> {
  const ids = [...new Set(participantIds)];
  const fresh = (pid: string) => {
    const k = bestMemo.get(`${pid}|${meters}`);
    return !!k && Date.now() - k.at < 10 * 60_000;
  };
  const want = ids.filter((pid) => !fresh(pid));
  if (want.length) {
    try {
      const slack = Math.max(5, Math.round(meters * 0.005));
      const got = meters === 5000 ? await bestFives(want) : new Map((await db.rowEntry.groupBy({ by: ["participantId"], where: { participantId: { in: want }, meters: { gte: meters - slack, lte: meters + slack }, seconds: { gt: 0 } }, _min: { seconds: true } })).map((g) => [g.participantId, g._min.seconds] as const));
      for (const pid of want) bestMemo.set(`${pid}|${meters}`, { at: Date.now(), s: got.get(pid) ?? null });
    } catch (err) {
      console.error("races: bests unreadable", err);
    }
  }
  return new Map(ids.map((pid) => [pid, bestMemo.get(`${pid}|${meters}`)?.s ?? null]));
}

/* Who may say where they are in wave n: a room entry in it (either of a double; the boat is the
 * pair's), a remote entry that picked it, or the owner (testing on his own phone). */
type Who = { k: string; name: string; room: boolean; best: string | null };
/* Who a phone is, kept five minutes on this server, so a word every two seconds is not two
   database reads every two seconds. */
const whoMemo = new Map<string, { at: number; who: Who | null }>();
export async function racerFor(n: number, v: { userId: string | null; email: string | null; isAdmin: boolean; name: string; participantId?: string | null }, r: Race2 = RACE2): Promise<Who | null> {
  if (!v.userId) return null;
  const mk = `${n}|${v.userId}`;
  const kept = whoMemo.get(mk);
  if (kept && Date.now() - kept.at < 5 * 60_000) return kept.who;
  const base = await racerOf(n, v, r);
  let best: string | null = null;
  if (base && v.participantId) {
    const s = (await bestFives([v.participantId]).catch(() => new Map<string, number>())).get(v.participantId);
    best = s ? fmtRaceSeconds(s) : null;
  }
  const who = base ? { ...base, best } : null;
  whoMemo.set(mk, { at: Date.now(), who });
  return who;
}
/* A room entry in wave n by its id, as the boat the owner's phone speaks for. */
export async function roomEntry(n: number, entryId: string, r: Race2 = RACE2): Promise<Who | null> {
  const e = await db.rowRaceEntry.findFirst({ where: { id: entryId, race: { in: [r.slug, keyFor("double", r)] }, withdrewAt: null }, select: { id: true, name: true, partnerName: true, format: true, participantId: true } });
  if (!e) return null;
  let best: string | null = null;
  if (e.participantId) {
    const s = (await bestFives([e.participantId]).catch(() => new Map<string, number>())).get(e.participantId);
    best = s ? fmtRaceSeconds(s) : null;
  }
  void n;
  return { k: `e:${e.id}`, name: e.format === "double" && e.partnerName ? `${publicName(e.name)} & ${publicName(e.partnerName)}` : publicName(e.name), room: true, best };
}
async function racerOf(n: number, v: { userId: string | null; email: string | null; isAdmin: boolean; name: string }, r: Race2): Promise<{ k: string; name: string; room: boolean } | null> {
  if (!v.userId) return null;
  const email = (v.email ?? "").toLowerCase();
  const room = await db.rowRaceEntry.findFirst({
    where: {
      race: { in: [r.slug, keyFor("double", r)] },
      wave: n,
      withdrewAt: null,
      OR: [{ userId: v.userId }, ...(email ? [{ partnerEmail: email }] : [])],
    },
    select: { id: true, name: true, partnerName: true, format: true },
  });
  if (room) return { k: `e:${room.id}`, name: room.format === "double" && room.partnerName ? `${publicName(room.name)} & ${publicName(room.partnerName)}` : publicName(room.name), room: true };
  const rem = await db.rowRaceRemote.findFirst({
    where: { race: r.slug, withdrewAt: null, OR: [{ userId: v.userId }, ...(email ? [{ partnerEmail: email }] : [])] },
    select: { id: true, name: true, kind: true, partnerName: true, team: true, waves: true },
  });
  /* A remote double races under its team name (12-14). */
  if (rem && rem.waves.includes(n)) return { k: `r:${rem.id}`, name: rem.kind === "double" && rem.team ? rem.team : rem.kind === "double" && rem.partnerName ? `${publicName(rem.name)} & ${publicName(rem.partnerName)}` : publicName(rem.name), room: false };
  if (v.isAdmin) return { k: `a:${v.userId}`, name: publicName(v.name || "Owner"), room: false };
  return null;
}

const KEEP_S = 3 * 3600;
const rkey = (n: number, r: Race2) => `r2live:${r.slug}:${n}`;

async function redis(cmds: (string | number)[][]): Promise<{ result?: unknown; error?: string }[]> {
  const env = redisEnv()!;
  const res = await fetch(`${env.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmds.map((c) => c.map(String))),
    cache: "no-store",
    signal: AbortSignal.timeout(2000),
  });
  if (!res.ok) throw new Error(`upstash ${res.status}`);
  return res.json();
}

/* Keep one racer's word. Refused ("full") only for a remote boat new to the wave once the wave
 * holds the cap; a room boat, and a boat already on the water, always go on. */
export async function putLine(n: number, line: LiveLine, r: Race2 = RACE2): Promise<"ok" | "full"> {
  const cap = remoteCap();
  if (redisEnv()) {
    const key = rkey(n, r);
    if (!line.room) {
      const [has, len] = await redis([
        ["HEXISTS", key, line.k],
        ["HLEN", key],
      ]);
      if (!Number(has.result) && Number(len.result) >= cap + r.slots) return "full";
    }
    /* Upstash bills each command: the race's clock is set on a boat's first lines and now and
     * then after, not with every line (a third fewer commands a racer). */
    await redis([["HSET", key, line.k, JSON.stringify(line)], ...(line.t < 10 || Math.random() < 0.05 ? [["EXPIRE", key, KEEP_S]] : [])]);
    return "ok";
  }
  if (!line.room) {
    const had = await db.rowRaceLive.findUnique({ where: { wave_key: { wave: n, key: line.k } }, select: { key: true } });
    if (!had && (await db.rowRaceLive.count({ where: { wave: n } })) >= cap + r.slots) return "full";
  }
  const data = line as unknown as object;
  await db.rowRaceLive.upsert({ where: { wave_key: { wave: n, key: line.k } }, create: { wave: n, key: line.k, data, updatedAt: new Date() }, update: { data, updatedAt: new Date() } });
  return "ok";
}

/* ONE READ A SECOND FOR EVERYONE (owner, 2026-12-14, on what a long race costs: "Make both of
 * those cheap fixes"). Every board, TV, overlay and racer sheet asks for the race's lines; they are
 * kept in the host's shared cache for a second, so all of the site's servers together read the
 * live store about once a second a race, however many are watching. */
function readLines(n: number, r: Race2): Promise<LiveLine[]> {
  return unstable_cache(() => readLinesNow(n, r), ["race-lines", r.slug, String(n)], { revalidate: 1 })();
}

async function readLinesNow(n: number, r: Race2): Promise<LiveLine[]> {
  if (redisEnv()) {
    const [all] = await redis([["HGETALL", rkey(n, r)]]);
    const flat = (all.result ?? []) as string[];
    const out: LiveLine[] = [];
    for (let i = 1; i < flat.length; i += 2) {
      try {
        out.push(JSON.parse(flat[i]) as LiveLine);
      } catch {
        /* a bad line is skipped */
      }
    }
    return out;
  }
  const rows = await db.rowRaceLive.findMany({ where: { wave: n }, select: { data: true } });
  return rows.map((x) => x.data as unknown as LiveLine);
}

/* `early`: the monitor's clock is more than five seconds ahead of the race's, so the rower started
   before the gun (owner, 2026-12-12: "it's just real wall clock time ... on our marks"). `best` is
   their best 5K on ROW, for the lobby. */
export type LiveBoat = { k: string; name: string; room: boolean; m: number; t: number; spm: number; pace: number; ended: boolean; age: number; early: boolean; best: string | null; /* How early, in seconds, when the phone said (LiveLine.early). */ earlyS?: number };
export type LiveSnap = { wave: number; format: RaceFormat; title: string; startsAt: number; now: number; meters: number; boats: LiveBoat[]; room: number; remote: number; sim: boolean };

/* The order: finished boats first by their time, then the rest by meters. */
const order = (a: LiveBoat, b: LiveBoat) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.m - a.m);

const memo = new Map<number, { at: number; snap: LiveSnap }>();
/* The wave as everyone sees it, made at most once a second on this server. A word older than a
 * minute from a boat not finished is a boat that left: kept off. */
export async function snapshot(n: number, r: Race2 = RACE2): Promise<LiveSnap | null> {
  const w = waveOf(n, r);
  if (!w) return null;
  return snapOf(n, { format: w.format, title: `Wave ${n} · ${FORMAT_WORD[w.format]}`, startsAt: w.at, meters: r.meters }, r);
}

/* Any race kept in the live store, a wave or a lobby (lobbies.ts keeps theirs under
 * LOBBY_BASE + the lobby's number). */
export type SnapMeta = { format: RaceFormat; title: string; startsAt: number; meters: number };
export async function snapOf(n: number, meta: SnapMeta, r: Race2 = RACE2): Promise<LiveSnap> {
  const now = Date.now();
  const kept = memo.get(n);
  if (kept && now - kept.at < 1000) return { ...kept.snap, now };
  const lines = await readLines(n, r);
  const boats = lines
    .map((l) => ({ k: l.k, name: l.name, room: l.room, m: Math.min(meta.meters, Math.max(0, l.m)), t: l.t, spm: l.spm, pace: l.pace, ended: l.ended, age: Math.max(0, (now - l.at) / 1000), early: (l.earlyS ?? 0) >= 1 || (l.m > 10 && l.t - (l.at - meta.startsAt) / 1000 > 5), best: l.best ?? null, ...(l.earlyS ? { earlyS: l.earlyS } : {}) }))
    .filter((b) => b.ended || b.age < 60)
    .sort(order);
  const snap: LiveSnap = { wave: n, format: meta.format, title: meta.title, startsAt: meta.startsAt, now, meters: meta.meters, boats, room: boats.filter((b) => b.room).length, remote: boats.filter((b) => !b.room).length, sim: false };
  memo.set(n, { at: now, snap });
  return snap;
}

/* EVERY BOAT THE RACE HAS HEARD FROM, the ones gone quiet too (snapOf keeps those off the board): a
 * race's results name who dropped (lobbies.ts closeRace: DNF with the meters they had). */
export async function allBoatsOf(n: number, meta: SnapMeta, r: Race2 = RACE2): Promise<LiveBoat[]> {
  const now = Date.now();
  const lines = await readLines(n, r);
  return lines.map((l) => ({ k: l.k, name: l.name, room: l.room, m: Math.min(meta.meters, Math.max(0, l.m)), t: l.t, spm: l.spm, pace: l.pace, ended: l.ended, age: Math.max(0, (now - l.at) / 1000), early: (l.earlyS ?? 0) >= 1, best: l.best ?? null, ...(l.earlyS ? { earlyS: l.earlyS } : {}) })).sort(order);
}

/* ---------------------------------------------------------------- sim */

const FIRST = ["Ava", "Ben", "Cleo", "Dan", "Eli", "Faye", "Gus", "Hana", "Ivan", "Jade", "Kai", "Lena", "Milo", "Nia", "Owen", "Pia", "Quinn", "Rosa", "Sam", "Tess", "Uma", "Vic", "Wes", "Xena", "Yuri", "Zoe"];
const seeded = (s: number) => () => {
  s = (s + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* A field of `count` made-up racers, the first ten in the room, the gun `startMs` (the owner's
 * phone picks it, a few seconds ahead). Each has a 5K time between about 17:30 and 27:00, a fast
 * start, a middle that wanders and a sprint; `speed` runs the clock faster to see the finish. */
/* One made-up rower at `el` seconds into the race, and how its meters go (simSnapshot, simLine). */
function simOne(i: number, n: number, startMs: number, now: number, el: number, meters: number): { boat: LiveBoat; at: (s: number) => number; finish: number; spm: number } | null {
  const rnd = seeded(i * 7919 + n * 104729);
  /* THE LOBBY FILLS (owner, 2026-12-12: "a lobby that's about to start ... with people slowly
     joining it"): each made-up rower connects somewhere in the ten minutes before the gun. */
  const joins = startMs - (20 + rnd() * 580) * 1000;
  if (now < joins) return null;
  const finish = (1050 + rnd() * 570 + (i < 10 ? -60 : 0)) * (meters / 5000);
  const wobble = rnd() * 6.28;
  /* Meters at second s: a little quick off the line, a wander, a kick in the last 10%. */
  const at = (s: number) => {
    const u = Math.min(1, s / finish);
    const m = meters * (u + 0.02 * Math.sin(u * 3.14) + 0.006 * Math.sin(u * 19 + wobble) - 0.012 * Math.max(0, u - 0.9) * 10 * (1 - u));
    return Math.max(0, Math.min(meters, m));
  };
  const ended = el >= finish;
  const m = ended ? meters : at(el);
  const pace = ended ? (finish / meters) * 500 : Math.max(85, Math.min(200, 500 / Math.max(0.1, (at(el + 1) - at(Math.max(0, el - 1))) / 2)));
  const name = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${String.fromCharCode(65 + Math.floor(rnd() * 26))}.`;
  const spm = Math.round(26 + rnd() * 8);
  return { boat: { k: `sim:${i}`, name, room: i < 10, m: el <= 0 ? 0 : m, t: ended ? Math.round(finish * 10) / 10 : el, spm: el <= 0 ? 0 : spm, pace: el <= 0 ? 0 : ended ? pace : Math.round(pace * 10) / 10, ended, age: 0, early: i === 13, ...(i === 5 || i === 13 ? { earlyS: 2 } : {}), best: fmtRaceSeconds(Math.round(finish - 20 + rnd() * 40)) }, at, finish, spm };
}

/* A MADE-UP ROWER IN FULL (owner, 2026-12-13: "Full live chart should come now"): the line the
 * sheet reads, with a trail drawn from the same meters the board shows, so the director can try
 * the charts on the sim before anyone rows. */
export function simLine(n: number, k: string, startMs: number, speed: number, meters: number, from = 0): (LiveLine & { strokes: number[][] }) | null {
  const i = Number(k.replace(/^sim:/, ""));
  if (!k.startsWith("sim:") || !Number.isInteger(i) || i < 0 || i > 2000) return null;
  const now = Date.now();
  const el = Math.max(0, ((now - startMs) / 1000) * speed);
  const one = simOne(i, n, startMs, now, el, meters);
  if (!one) return null;
  const { boat, at, finish, spm } = one;
  /* A third of the made-up field rows with no heart rate strap (owner, 2026-12-14: "if we don't get
     heart rate data, let's not show that heart rate thing"). */
  const strap = i % 3 !== 2;
  const paceAt = (s: number) => Math.max(85, Math.min(200, 500 / Math.max(0.1, (at(s + 1) - at(Math.max(0, s - 1))) / 2)));
  const curveAt = (w: number, s: number) => Array.from({ length: 40 }, (_, j) => Math.round(Math.sin((j / 39) * Math.PI) ** 1.4 * (0.9 + 0.1 * Math.sin(j / 4 + s)) * (w * 0.62 + 60)));
  const wattsOf = (p: number) => Math.round(2.8 / (p / 500) ** 3);
  const hrAt = (s: number, m: number) => (strap ? Math.round(120 + 60 * Math.min(1, s / 240) + (m / meters) * 12) : 0);
  /* A stroke every 60/rate seconds, each with its curve, as a phone on a PM5 sends them. */
  const strokes: number[][] = [];
  const end = Math.min(el, finish);
  let sn = 0;
  for (let s = 60 / spm; s <= end; ) {
    const m = at(s);
    const rate = spm + Math.round(Math.sin(s / 40) * 1.5 + (m > meters * 0.9 ? 3 : 0));
    sn += 1;
    if (sn >= from) {
      const p = paceAt(s);
      const w = wattsOf(p);
      const c = curveAt(w, s);
      const cycle = 60 / rate;
      const drive = Math.round((0.78 + 0.04 * Math.sin(s / 30)) * 100);
      strokes.push([sn, Math.round(m * 10) / 10, Math.round(s * 10) / 10, Math.round(p * 10) / 10, rate, w, hrAt(s, m), Math.round(142 + 4 * Math.sin(s / 50)), drive, Math.round(cycle * 100) - drive, Math.max(...c), ...c]);
    }
    s += 60 / rate;
  }
  const p = boat.pace || 120;
  const w = wattsOf(p);
  return { ...boat, at: boat.m, watts: boat.ended ? 0 : w, hr: strap ? Math.round(180 + (boat.m / meters) * 12) : null, curve: boat.ended ? [] : curveAt(w, el), pid: "sim", strokes };
}

export function simSnapshot(n: number, count: number, startMs: number, speed = 1, r: Race2 = RACE2, meta?: { title: string; meters: number }): LiveSnap | null {
  const w = waveOf(n, r) ?? (meta ? { n, format: "single" as const, at: startMs } : null);
  if (!w) return null;
  if (meta) r = { ...r, meters: meta.meters };
  const now = Date.now();
  const el = Math.max(0, ((now - startMs) / 1000) * speed);
  const boats: LiveBoat[] = [];
  for (let i = 0; i < count; i++) {
    const one = simOne(i, n, startMs, now, el, r.meters);
    if (one) boats.push(one.boat);
  }
  boats.sort(order);
  return { wave: n, format: w.format, title: meta?.title ?? `Wave ${n} · ${FORMAT_WORD[w.format]}`, startsAt: startMs, now, meters: r.meters, boats, room: boats.filter((b) => b.room).length, remote: boats.filter((b) => !b.room).length, sim: true };
}

/* ONE BOAT IN FULL, for the watcher who taps it (owner, 2026-12-12: "click on a racer and see
 * special data from them, like their stroke data"): the last word with its watts, heart rate and
 * the last stroke's force curve. A made-up boat gets a made-up curve. */
export async function boatLine(n: number, k: string, r: Race2 = RACE2): Promise<LiveLine | null> {
  if (k.startsWith("sim:")) return null;
  const lines = await readLines(n, r);
  return lines.find((l) => l.k === k) ?? null;
}

/* The line and the strokes from `from` on (every stroke, 12-14): what the watcher's sheet reads
 * every two seconds, asking each time only for what it has not got. */
/* `withStrokes` false: the line alone (the sheet asks for strokes every other read, 12-14). */
export async function boatFull(n: number, k: string, from = 0, r: Race2 = RACE2, withStrokes = true): Promise<(LiveLine & { strokes: number[][] }) | null> {
  const line = await boatLine(n, k, r);
  if (!line) return null;
  const strokes = withStrokes ? await readStrokes(n, k, line.pid ?? "", from, r).catch(() => []) : [];
  return { ...line, strokes };
}

/* THE STREAM'S OVERLAY KEY (owner, 2026-12-12: "whatever we need for the ... overlay"): the
 * streaming software is not signed in, so the overlay's address carries a key made from the
 * site's secret; the owner gets the address from the race screen. */
export function overlayKey(): string {
  return createHash("sha256").update(`${process.env.NEXTAUTH_SECRET ?? "dev"}|race2-overlay`).digest("hex").slice(0, 20);
}

/* ---------------------------------------------------------------- the test wave */

/* THE TEST WAVE AS EVERYONE (an admin) SEES IT (devSims.ts TestWave): the real lines said to it since
 * it was switched on (the owner's phone, the ergs on it), with a few made-up rowers on the water too,
 * so a race can be tried with one phone. Made-up boats are "dev:N", read as the sim's are. */
export const TEST_SIMS = 6;
export function testMeta(t: { start: number; format: RaceFormat }): SnapMeta {
  return { format: t.format, title: `Test · ${FORMAT_WORD[t.format]}`, startsAt: t.start, meters: RACE2.meters };
}
export async function testSnapshot(n: number, t: { start: number; format: RaceFormat }): Promise<LiveSnap> {
  const meta = testMeta(t);
  const real = await snapOf(n, meta);
  /* Heard since the switch went on (a quarter hour before the gun at most): an earlier test's lines
     stay in the store and off this board. */
  const since = t.start - 15 * 60_000;
  const mine = real.boats.filter((b) => real.now - b.age * 1000 >= since);
  const sim = simSnapshot(n, TEST_SIMS, t.start, 1, RACE2, { title: meta.title, meters: meta.meters });
  const made = (sim?.boats ?? []).map((b) => ({ ...b, k: b.k.replace(/^sim:/, "dev:"), room: false }));
  const boats = [...mine, ...made].sort(order);
  return { ...real, boats, room: boats.filter((b) => b.room).length, remote: boats.filter((b) => !b.room).length, sim: false };
}

/* WHO AN ERG ON THE DIRECTOR'S PHONE IS (owner, 2026-12-15: "We need the ability to, on this lobby
 * page, add rowers and ergs ... if I add an erg and I want to remove whoever's on there or change
 * whoever's on there, then I should be able to do that"): `as` from an admin's phone, one of
 *   e:<entry id>      a room entry (12-12)
 *   n:<rower number>  anyone on ROW, by the search
 *   t:<name>          a name typed in, someone with no ROW account */
export async function asWho(n: number, as: string, r: Race2 = RACE2): Promise<Who | null> {
  if (as.startsWith("e:")) return roomEntry(n, as.slice(2), r);
  if (as.startsWith("n:")) {
    const num = Number(as.slice(2));
    if (!Number.isInteger(num) || num <= 0) return null;
    const p = await db.rowParticipant.findFirst({ where: { rowerNumber: num, challenge: CHALLENGE }, select: { id: true, fullName: true, displayName: true } });
    if (!p) return null;
    let best: string | null = null;
    const s = (await bestFives([p.id]).catch(() => new Map<string, number>())).get(p.id);
    best = s ? fmtRaceSeconds(s) : null;
    return { k: `n:${num}`, name: publicName(p.fullName || p.displayName || "Rower"), room: true, best };
  }
  if (as.startsWith("t:")) {
    const name = as.slice(2).trim().replace(/\s+/g, " ").slice(0, 40);
    if (name.length < 1) return null;
    return { k: `t:${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30)}`, name: publicName(name), room: true, best: null };
  }
  return null;
}
