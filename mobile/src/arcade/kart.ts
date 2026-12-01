/* THE KART RACE (owner, 2026-11-30: make the race screen play like Mario Kart; "lights
 * accelerate, neutrals ... brake ... Heavies can throw whatever item you ran over"; one of the
 * items an autopilot). The rules, with no React and no network, so a script checks them:
 * `npx tsx scripts/kart-check.ts` in mobile/. Drawn by KartRace.tsx; the design is
 * mobile/BUG-JUICE.md sections 1 and 2.
 *
 * EACH PULL IS READ the way the crawler reads it (crawler/tune.ts actOf, against the rower's
 * target and the owner's bands, T.band, as Game tuning has them):
 *   NEUTRAL  slower than the light band: off the gas, the boat drifts and loses speed;
 *   LIGHT    the light band: the gas, speed added;
 *   HEAVY    the heavy band: the item in the slot goes off (with none it is gas, as a light pull);
 *   HEAVY+   past the heavy band's fast end: as HEAVY here (an attack in the battle royale, later).
 *
 * THE SPEED IS THE REAL METERS'. Every boat moves by the meters it really rows (the monitor's for
 * the rower, the past row's for a ghost), times how much gas it has: a full tank is a few percent
 * more than its meters, an empty one a few less. What the game adds or takes is capped (CAP of the
 * course), and a boat whose real row reaches the line short of it in the game finishes as many
 * seconds later as that shortfall is at its own pace. So the order at the line is the real one,
 * moved by the game a few seconds at most.
 *
 * ITEM BOXES sit across the water in rows; the rower rows through every row, and a row fills the
 * slot when it is empty. What comes out leans on the place: the back of the field draws the
 * autopilot and the boost, the front the wake and the shield. THE GHOSTS DON'T KNOW THE GAME:
 * each sets off an item on a schedule of its own meters, a wake when a boat sits just behind it,
 * else a boost or a shield. */

import { T, actOf } from "../crawler/tune";
import { mulberry, type Rnd } from "../crawler/rng";

export type Pull = "neutral" | "light" | "heavy" | "heavy+";

/* A pull of `pace` (s/500 m) against `target`: the crawler's own read (actOf, with the heavy band
 * taught), and HEAVY+ for a pull faster than the heavy band's fast end. */
export function pullOf(pace: number, target: number): Pull {
  const a = actOf(pace, target, 1);
  if (a === "ward") return "heavy";
  if (a === "star") return "light";
  const off = Math.floor(pace + 1e-9) - target;
  return off < T.band.heavy.fast ? "heavy+" : "neutral";
}

export type Item = "autopilot" | "wake" | "shield" | "boost";
export const ITEMS: Item[] = ["autopilot", "wake", "shield", "boost"];
export const ITEM_NAME: Record<Item, string> = { autopilot: "Autopilot", wake: "Wake", shield: "Shield", boost: "Boost" };

/* The numbers to turn. Gas runs 0 (empty) to 1 (full); a ghost holds GHOST_V. */
export const K = {
  vStart: 0.6,
  ghostV: 0.6,
  light: 0.15, // gas a light pull adds
  neutral: 0.2, // gas a neutral pull loses
  boost: 0.45, // three light pulls in one
  vOver: 1.3, // a boost can overfill the tank; it drains back to full a light pull at a time
  gain: 0.25, // meters × (1 + gain × (gas − ghostV)): +10% on a full tank, −15% on an empty one
  cap: 0.04, // the most the game moves a boat, as a share of the course (40 m on a 1K)
  autoPulls: 5,
  wakePulls: 2,
  wakeHit: 0.3, // gas lost on each of those pulls
  wakeS: 25, // seconds a wake stays on the water
  boxFirst: 200,
  boxEvery: 250,
  boxClear: 100, // no box row nearer the line than this
  ghostFirst: 180,
  ghostEvery: 300,
  ghostReach: 60, // a ghost drops a wake when a boat is this close behind it
  spm: 24,
  minDist: 1000,
  maxDist: 2000,
};

export type KBoat = {
  id: string;
  me: boolean;
  /* The real meters rowed, and what the game has added (or taken, under 0). */
  real: number;
  off: number;
  v: number;
  item: Item | null;
  auto: number;
  slow: number;
  shield: boolean;
  /* The second it finished, and its speed then (m/s), for the glide in. */
  finish: number | null;
  fv: number;
  /* The next box row it reaches. */
  box: number;
  /* A ghost's next stroke (seconds) and its next item (meters). */
  beat: number;
  fire: number;
  spm: number;
  pull: Pull | null;
  /* A boost or a hit, for the picture: the second it happened. */
  flash: number;
};
export type Wake = { m: number; by: string; until: number; hit: string[] };
export type Tone = "go" | "bad" | "item" | "done";
export type KEvent = { text: string; tone: Tone; at: number; n: number };
export type Kart = { dist: number; cap: number; boats: KBoat[]; boxes: number[]; wakes: Wake[]; ev: KEvent | null; rnd: Rnd; t: number };

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export const kartDist = (m: number): number => clamp(Math.round(m) || K.minDist, K.minDist, K.maxDist);

export function createKart(o: { dist: number; seed?: number; me: string; rivals: { id: string; spm?: number }[] }): Kart {
  const dist = kartDist(o.dist);
  const boxes: number[] = [];
  for (let m = K.boxFirst; m <= dist - K.boxClear; m += K.boxEvery) boxes.push(m);
  const boat = (id: string, me: boolean, i: number, spm?: number): KBoat => ({
    id,
    me,
    real: 0,
    off: 0,
    v: me ? K.vStart : K.ghostV,
    item: null,
    auto: 0,
    slow: 0,
    shield: false,
    finish: null,
    fv: 0,
    box: 0,
    beat: 0.4 + i * 0.37,
    fire: K.ghostFirst + i * 67,
    spm: spm && spm >= 14 && spm <= 44 ? spm : K.spm,
    pull: null,
    flash: -9,
  });
  return {
    dist,
    cap: dist * K.cap,
    boats: [boat(o.me, true, 0), ...o.rivals.map((r, i) => boat(r.id, false, i, r.spm))],
    boxes,
    wakes: [],
    ev: null,
    rnd: mulberry(o.seed ?? 0x6b617274),
    t: 0,
  };
}

export const meOf = (k: Kart): KBoat => k.boats[0];

/* Where a boat is on the course in the game; a boat that has finished on the clock but not yet in
 * the picture glides in at its own speed. */
export function metersOf(k: Kart, b: KBoat, t = k.t): number {
  const m = clamp(b.real + b.off, 0, k.dist);
  if (b.finish === null) return m;
  return Math.max(m, k.dist - b.fv * Math.max(0, b.finish - t));
}

/* 1 for the lead: the finished by their second, then the rest by where they are. */
export function placeOf(k: Kart, id: string): number {
  const order = [...k.boats].sort((a, b) => {
    if (a.finish !== null || b.finish !== null) return (a.finish ?? Infinity) - (b.finish ?? Infinity);
    return metersOf(k, b) - metersOf(k, a);
  });
  return order.findIndex((b) => b.id === id) + 1;
}

/* The gas as it moves the boat: full on autopilot. */
export const gasOf = (b: KBoat): number => (b.auto > 0 ? Math.max(1, b.v) : b.v);

function say(k: Kart, text: string, tone: Tone) {
  k.ev = { text, tone, at: k.t, n: (k.ev?.n ?? 0) + 1 };
}

/* What a box gives the rower, by place: the back draws the autopilot and the boost. */
function roll(k: Kart, b: KBoat): Item {
  const n = k.boats.length;
  const back = n > 1 ? (placeOf(k, b.id) - 1) / (n - 1) : 0.5;
  const w: Record<Item, number> = { autopilot: 0.3 + 1.7 * back, boost: 1, wake: 1.6 - 1.2 * back, shield: 1.2 - 0.6 * back };
  let r = k.rnd() * ITEMS.reduce((s, i) => s + w[i], 0);
  for (const i of ITEMS) if ((r -= w[i]) < 0) return i;
  return "boost";
}

function use(k: Kart, b: KBoat, item: Item) {
  b.item = null;
  if (item === "autopilot") {
    b.auto = K.autoPulls;
    b.v = Math.max(b.v, 1);
    if (b.me) say(k, "Autopilot", "item");
  } else if (item === "boost") {
    b.v = Math.min(K.vOver, b.v + K.boost);
    b.flash = k.t;
    if (b.me) say(k, "Boost", "item");
  } else if (item === "shield") {
    b.shield = true;
    if (b.me) say(k, "Shield up", "item");
  } else {
    k.wakes.push({ m: metersOf(k, b) - 3, by: b.id, until: k.t + K.wakeS, hit: [] });
    if (b.me) say(k, "Wake dropped", "item");
  }
}

/* THE ROWER'S PULL. */
export function kartPull(k: Kart, pull: Pull): void {
  const b = meOf(k);
  if (b.finish !== null) return;
  b.pull = pull;
  /* a boost's overfill drains first, so the pull that fires one keeps all of it */
  if (b.v > 1 && b.auto === 0) b.v = Math.max(1, b.v - K.light);
  const item = pull === "heavy" || pull === "heavy+" ? b.item : null;
  if (item) {
    use(k, b, item);
    /* the autopilot's five are the pulls after this one */
    if (item === "autopilot") return;
  }
  if (b.auto > 0) {
    b.auto--;
    if (b.slow > 0) b.slow--;
    b.v = Math.max(b.v, 1);
    return;
  }
  if (b.slow > 0) {
    b.slow--;
    b.v = Math.max(0, b.v - K.wakeHit);
    return;
  }
  /* a throw is the pull's work; a heavy pull with nothing to throw is gas */
  if (item) return;
  if (pull === "neutral") b.v = Math.max(0, b.v - K.neutral);
  else if (b.v < 1) b.v = Math.min(1, b.v + K.light);
}

/* A GHOST'S PULL: it holds its own gas, and a wake slows it for its pulls. */
function ghostPull(b: KBoat) {
  if (b.auto > 0) {
    b.auto--;
    b.v = Math.max(b.v, 1);
  } else if (b.slow > 0) {
    b.slow--;
    b.v = Math.max(0, b.v - K.wakeHit);
  } else if (b.v > K.ghostV) b.v = Math.max(K.ghostV, b.v - K.light);
  else b.v = Math.min(K.ghostV, b.v + K.light);
}

/* A ghost's item, on its schedule: a wake when somebody sits just behind, else a boost or a shield. */
function ghostFire(k: Kart, b: KBoat) {
  const m = metersOf(k, b);
  const behind = k.boats.some((o) => o !== b && o.finish === null && m - metersOf(k, o) > 0 && m - metersOf(k, o) < K.ghostReach);
  const item: Item = behind ? "wake" : k.rnd() < 0.6 ? "boost" : "shield";
  use(k, b, item);
  const me = meOf(k);
  if (item === "wake" && me.finish === null && m > metersOf(k, me)) say(k, "Wake ahead", "bad");
}

function hit(k: Kart, b: KBoat, w: Wake) {
  w.hit.push(b.id);
  if (b.shield) {
    b.shield = false;
    if (b.me) say(k, "Blocked", "go");
    return;
  }
  b.slow = K.wakePulls;
  b.flash = k.t;
  if (b.me) say(k, "Hit · slowed", "bad");
  else if (w.by === meOf(k).id) say(k, "Got one", "go");
}

export const ordinal = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;

/* THE CLOCK MOVES: `t` the race's seconds, `real` every boat's real meters now (by id). The
 * ghosts pull on their own beat and fire on their own schedule here. */
export function kartStep(k: Kart, t: number, real: Record<string, number>): void {
  k.t = t;
  for (const b of k.boats) {
    if (b.finish !== null) continue;
    if (!b.me) {
      while (t >= b.beat) {
        ghostPull(b);
        b.beat += 60 / b.spm;
      }
    }
    const was = metersOf(k, b);
    const now = Math.max(b.real, real[b.id] ?? b.real);
    const dm = now - b.real;
    b.off = clamp(b.off + dm * K.gain * (gasOf(b) - K.ghostV), -k.cap, k.cap);
    b.real = now;
    const m = metersOf(k, b);
    while (b.box < k.boxes.length && m >= k.boxes[b.box]) {
      if (b.me && !b.item) {
        b.item = roll(k, b);
        say(k, ITEM_NAME[b.item], "item");
      }
      b.box++;
    }
    for (const w of k.wakes) if (w.by !== b.id && t < w.until && !w.hit.includes(b.id) && was < w.m && m >= w.m) hit(k, b, w);
    if (!b.me && m >= b.fire) {
      ghostFire(k, b);
      b.fire += K.ghostEvery;
    }
    /* the line: in the game first, or the real row's line with the game's shortfall still to row */
    const fv = t > 0 ? b.real / t : 4;
    if (b.real + b.off >= k.dist) b.finish = t;
    else if (b.real >= k.dist - 0.01) b.finish = t + (k.dist - (b.real + b.off)) / Math.max(1, fv);
    if (b.finish !== null) {
      b.fv = Math.max(1, fv);
      if (b.me) say(k, `Finish · ${ordinal(placeOf(k, b.id))}`, "done");
    }
  }
  k.wakes = k.wakes.filter((w) => t < w.until);
}

/* Every boat over the line, the rower's glide included. */
export const kartOver = (k: Kart): boolean => k.boats.every((b) => b.finish !== null && b.finish <= k.t);
