import { T, actOf, paceFor } from "../crawler/tune";
import { prng } from "./rng";

/* BUG JUICE, SINGLE PLAYER (owner, 2026-11-30, his voice note; mobile/BUG-JUICE.md sections 1, 3, 5
 * and 6): "a real-time battle royale ... farm a limited resource, bug juice, from mobs roaming
 * outside a castle ... isometric, a high-contrast background, a colourful character, neon skills".
 * This is step 4 of that file's order: the field, the five tiers and the ship's upgrades, with
 * mobs that hunt you as the only danger ("When there are few players ... the field fills with mobs
 * that hunt you"). No other players, no network.
 *
 * The rules only: plain TypeScript, no React, no clock of its own, one seed for the same run every
 * time (as the crawler's game.ts). Stepped by the screen per pull (`stroke`, `pull`) and per tick
 * (`step`). Drawn by BugJuiceScreen.tsx; checked with no phone by `npx tsx scripts/bugjuice-check.ts`.
 *
 * THE FOUR CONTROLS (BUG-JUICE.md section 1), each pull read by its pace against the rower's own
 * target, in the crawler's bands (crawler/tune.ts T.band, turned on Game tuning):
 *   NEUTRAL  slower than the light band: no push; the ship drifts and slows.
 *   LIGHT    the light band: the gas; the ship paths by itself to the nearest bug it can mine
 *            ("Steering by pace alone isn't possible, so the ship picks its own path").
 *   HEAVY    the heavy band: a swing at the bug you're on. With no bug under you it is a light
 *            pull, so rowing harder is never worse than rowing at target (the crawler's rule).
 *   HEAVY+   a hard pull past the heavy band: in single player it hits the nearest hunter in
 *            reach. With none in reach it is a heavy pull.
 *
 * "A hit costs juice, never the run. You can't be knocked out of a row, because the rower keeps
 * rowing whatever happens on the screen. The worst case is going home light." */

export type Pull = "neutral" | "light" | "heavy" | "plus";
export const PULLS: Pull[] = ["neutral", "light", "heavy", "plus"];

/* HEAVY+ AGAINST THE CRAWLER'S HEAVY BAND. The crawler's heavy band runs from its slow end to a far
 * fast end (−3 to −60 out of the box, so it is open-ended): there, HEAVY+ starts PLUS_GAP seconds
 * past the heavy band's slow end (−6 and faster, so heavy is −3 to −5). When Game tuning gives the
 * heavy band a near fast end (within OPEN_BAND seconds of its slow end), HEAVY+ is anything faster
 * than that end: "a hard pull past the heavy band" (BUG-JUICE.md section 1). */
export const PLUS_GAP = 3;
const OPEN_BAND = 8;
/* The offset from the target (whole seconds, negative = faster) at which HEAVY+ starts. */
export function plusEdge(): number {
  const h = T.band.heavy;
  return h.slow - h.fast > OPEN_BAND ? h.slow - PLUS_GAP : h.fast - 1;
}

/* What a pull of `pace` (s/500 m) is against `target`: the crawler's classifier (tune.ts actOf, as
 * on a floor where heavy is taught), with HEAVY+ split off the fast side. */
export function pullOf(pace: number, target: number): Pull {
  const off = Math.floor(pace + 1e-9) - target;
  if (off <= plusEdge()) return "plus";
  const a = actOf(pace, target, 1);
  return a === "ward" ? "heavy" : a === "star" ? "light" : "neutral";
}

/* A pace that reads as `p` (the playtest's presses, the check's policies). */
export function paceOfPull(p: Pull, target: number): number {
  if (p === "plus") return target + plusEdge() - 1;
  const pace = paceFor(p === "heavy" ? "ward" : p === "light" ? "star" : "none", target);
  /* a narrow heavy band whose middle sits past the edge: a second inside it */
  if (p === "heavy" && Math.floor(pace) - target <= plusEdge()) return target + plusEdge() + 1;
  return pace;
}

/* THE FIVE TIERS (BUG-JUICE.md section 3: "Tiers, like New World's ores ... colours from dull to
 * neon"). Juice is small numbers you can count: "a gnat is 1, a queen is 50, and a good 30-minute
 * row brings home 100 to 300. Never hundreds from one bug." `hp` is heavy swings at an equal-tier
 * ship; `cap` the most alive at once and `every` the seconds between respawns, so the field only
 * ever holds so much juice; `zone` where it lives, by its distance from the castle gate. */
export type Tier = 1 | 2 | 3 | 4 | 5;
export const TIERS: Tier[] = [1, 2, 3, 4, 5];
export type TierDef = { name: string; color: string; juice: number; hp: number; cap: number; every: number; zone: [number, number]; size: number; speed: number };
export const TIER: Record<Tier, TierDef> = {
  1: { name: "Gnat", color: "#9aa3ad", juice: 1, hp: 1, cap: 12, every: 14, zone: [0, 99], size: 0.32, speed: 0.55 },
  2: { name: "Beetle", color: "#39ff88", juice: 3, hp: 2, cap: 4, every: 50, zone: [8, 17], size: 0.42, speed: 0.35 },
  3: { name: "Wasp", color: "#ffb020", juice: 6, hp: 3, cap: 2, every: 110, zone: [4, 10], size: 0.48, speed: 0.6 },
  4: { name: "Moth", color: "#b65cff", juice: 15, hp: 4, cap: 1, every: 240, zone: [1.5, 5], size: 0.56, speed: 0.3 },
  5: { name: "Queen", color: "#ff2bd6", juice: 50, hp: 8, cap: 1, every: 0, zone: [3, 7], size: 0.85, speed: 0.18 },
};

/* PACING WITH NO ROOMS (BUG-JUICE.md section 5): "a new tier opens every 5 minutes of the row";
 * "the queen's timer: every 10 minutes, everyone hears it". Gnats from the start, beetles at 5:00,
 * wasps at 10:00, moths at 15:00; the queen comes at 10:00, 20:00, 30:00, one at a time (a queen
 * still on the field when the timer comes round keeps her place). */
export const TIER_OPENS_S: Record<Tier, number> = { 1: 0, 2: 300, 3: 600, 4: 900, 5: 600 };
export const QUEEN_EVERY_S = 600;

/* THE SHIP (BUG-JUICE.md section 3: "Your ship tier decides what you can mine. A tier-1 ship can't
 * crack a wasp. Juice upgrades the ship ... gather, upgrade, gather better. One run is one row; the
 * upgrades carry over to your next row"). A ship mines its own tier and below; a swing at a lower
 * tier lands a point harder for each tier between. What a tier costs, in banked juice: */
export const SHIP_COST: Record<Tier, number> = { 1: 0, 2: 40, 3: 120, 4: 300, 5: 600 };
export const SHIP_MAX: Tier = 5;

/* The field, in world units: a square seen as an isometric diamond (BugJuiceScreen.tsx). The castle sits
 * in the far corner (0, 0), its gate at GATE; the ship starts in the near corner. */
export const FIELD = 30;
export const GATE = { x: 3.2, y: 3.2 };
export const HOME = { x: FIELD - 4, y: FIELD - 4 };
/* The castle's own ground, which no bug or hunter enters. */
export const KEEP_R = 2.6;

/* THE SHIP'S MOVE: a light pull adds KICK to its speed, up to TOP; the speed halves every HALF
 * seconds without one (NEUTRAL is off the gas: the drift). At 24 strokes a minute, steady light
 * pulls hold it near 2 units a second, about 5 a stroke. ON is how near counts as on a bug. */
const KICK = 1.1;
const TOP = 2.6;
const HALF = 1.6;
export const ON = 0.75;

/* THE HUNTERS (single player's danger). They come from the castle's corners after FIRST_HUNTER_S,
 * one more every HUNTER_EVERY_S up to HUNTER_MAX, and close on the ship a little slower than it
 * moves under steady light pulls, so rowing keeps you clear and drifting lets them in. A touch
 * knocks HIT_SHARE of the juice you carry (at least 1) onto the ground nearby, where it can be
 * picked up again, and gives a few seconds' grace. HEAVY+ within REACH hits one; HUNTER_HP hits
 * down it, and it comes back HUNTER_BACK_S later. */
export const FIRST_HUNTER_S = 90;
export const HUNTER_EVERY_S = 240;
export const HUNTER_MAX = 3;
const HUNTER_SPEED = 1.1;
const HUNTER_SEE = 11;
export const REACH = 3.2;
const HUNTER_HP = 2;
const HUNTER_BACK_S = 45;
const HIT_SHARE = 0.1;
const GRACE_S = 6;
const STUN_S = 3;
/* after a hit lands, the hunter slinks off for this long before it hunts again */
const SLINK_S = 14;

export type Bug = { id: number; tier: Tier; x: number; y: number; hp: number; max: number; hx: number; hy: number; hurtT: number; bornT: number };
export type Hunter = { id: number; x: number; y: number; hp: number; state: "hunt" | "stun" | "gone"; t: number; hurtT: number };
export type Drop = { id: number; x: number; y: number; n: number; t: number };
/* ONE EVENT AT A TIME (owner, 2026-12-01, of the Telemetry prototype: "a cast, a hit or a warp gets
 * the screen-wide flash and its name ... the rest waits"). What the screen shows next, in order. */
export type Event =
  | { kind: "mined"; tier: Tier; n: number }
  | { kind: "hit"; n: number }
  | { kind: "struck" }
  | { kind: "opens"; tier: Tier }
  | { kind: "queen" };
export type Shown = Event & { t: number };

export type BugJuiceCfg = { seed: number; /* The ship's tier, banked from earlier rows. */ ship: Tier; /* The target, s/500 m. */ target: number };

export type BugJuiceState = {
  t: number;
  ship: { x: number; y: number; v: number; aim: { x: number; y: number } | null; on: number | null; graceT: number; swingT: number; tier: Tier };
  bugs: Bug[];
  hunters: Hunter[];
  drops: Drop[];
  /* the juice carried this row: the one number while rowing */
  juice: number;
  /* the last pull and its pace, for the HUD */
  last: { pull: Pull; pace: number; t: number } | null;
  pulls: Record<Pull, number>;
  mined: Record<Tier, number>;
  lost: number;
  hits: number;
  downed: number;
  /* tiers whose opening has been said */
  open: Tier[];
  queenN: number;
  nextSpawn: Record<Tier, number>;
  hunterN: number;
  queue: Event[];
  shown: Shown | null;
};

export const EVENT_S = 1.3;
const QUEUE_MAX = 4;

export type BugJuice = {
  cfg: BugJuiceCfg;
  S: BugJuiceState;
  target: () => number;
  /* A pull at `pace` (s/500 m): read and done. Returns what it read as. */
  stroke: (pace: number) => Pull;
  /* A pull already read (the playtest, a check). */
  pull: (p: Pull, pace?: number) => void;
  step: (dt: number) => void;
  /* What the ship can mine now (the hint the screen draws). */
  canMine: (b: Bug) => boolean;
};

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const gateD = (p: { x: number; y: number }) => dist(p, GATE);
const clampF = (v: number) => Math.max(0.6, Math.min(FIELD - 0.6, v));

export function createBugJuice(cfg: BugJuiceCfg): BugJuice {
  const rnd = prng(cfg.seed);
  let ids = 1;
  const ship0 = Math.min(SHIP_MAX, Math.max(1, Math.round(cfg.ship))) as Tier;
  const S: BugJuiceState = {
    t: 0,
    ship: { x: HOME.x, y: HOME.y, v: 0, aim: null, on: null, graceT: 0, swingT: 0, tier: ship0 },
    bugs: [],
    hunters: [],
    drops: [],
    juice: 0,
    last: null,
    pulls: { neutral: 0, light: 0, heavy: 0, plus: 0 },
    mined: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    lost: 0,
    hits: 0,
    downed: 0,
    open: [1],
    queenN: 0,
    nextSpawn: { 1: 0, 2: TIER_OPENS_S[2], 3: TIER_OPENS_S[3], 4: TIER_OPENS_S[4], 5: QUEEN_EVERY_S },
    hunterN: 0,
    queue: [],
    shown: null,
  };

  const say = (e: Event) => {
    /* a mined gnat waits behind nothing: the small ones are dropped first when the line is long */
    if (S.queue.length >= QUEUE_MAX) {
      const i = S.queue.findIndex((q) => q.kind === "mined" && q.tier <= 2);
      if (i >= 0) S.queue.splice(i, 1);
      else if (e.kind === "mined" && e.tier <= 2) return;
      else S.queue.shift();
    }
    S.queue.push(e);
  };

  /* A spot in a tier's zone: a ring round the gate, inside the field, off the castle's ground. */
  const spot = (tier: Tier): { x: number; y: number } => {
    const [lo, hi] = TIER[tier].zone;
    for (let k = 0; k < 30; k++) {
      const p = tier === 1 ? { x: 1 + rnd() * (FIELD - 2), y: 1 + rnd() * (FIELD - 2) } : (() => {
        const r = lo + rnd() * (Math.min(hi, FIELD * 1.2) - lo);
        const a = rnd() * (Math.PI / 2);
        return { x: GATE.x + Math.cos(a) * r, y: GATE.y + Math.sin(a) * r };
      })();
      if (p.x < 0.8 || p.y < 0.8 || p.x > FIELD - 0.8 || p.y > FIELD - 0.8) continue;
      if (Math.hypot(p.x, p.y) < KEEP_R + 1.5) continue;
      /* not on top of the ship */
      if (dist(p, S.ship) < 3) continue;
      return p;
    }
    return { x: GATE.x + 4, y: GATE.y + 4 };
  };

  const spawn = (tier: Tier) => {
    const p = spot(tier);
    const d = TIER[tier];
    S.bugs.push({ id: ids++, tier, x: p.x, y: p.y, hp: d.hp, max: d.hp, hx: rnd() * Math.PI * 2, hy: 0, hurtT: 0, bornT: S.t });
  };

  /* The field at the start: gnats, half of their cap. */
  for (let i = 0; i < Math.ceil(TIER[1].cap / 2); i++) spawn(1);
  S.nextSpawn[1] = TIER[1].every;

  const canMine = (b: Bug) => b.tier <= S.ship.tier;
  const bugById = (id: number | null) => (id == null ? undefined : S.bugs.find((b) => b.id === id));

  /* Where LIGHT takes the ship: the nearest juice on the ground or bug it can mine, the queen
   * counted a little nearer than she is (she is the prize). */
  const pickAim = () => {
    let best: { x: number; y: number; on: number | null } | null = null;
    let bd = Infinity;
    for (const d of S.drops) {
      const k = dist(d, S.ship) * 0.8;
      if (k < bd) (bd = k), (best = { x: d.x, y: d.y, on: null });
    }
    for (const b of S.bugs) {
      if (!canMine(b)) continue;
      const k = dist(b, S.ship) / (1 + (b.tier - 1) * 0.25) * (b.tier === 5 ? 0.6 : 1);
      if (k < bd) (bd = k), (best = { x: b.x, y: b.y, on: b.id });
    }
    S.ship.aim = best ? { x: best.x, y: best.y } : null;
    return best;
  };

  const onBug = (): Bug | undefined => {
    const b = bugById(S.ship.on);
    return b && dist(b, S.ship) <= ON ? b : undefined;
  };

  const nearestHunter = (): Hunter | undefined => {
    let h: Hunter | undefined;
    let hd = REACH;
    for (const x of S.hunters) {
      if (x.state === "gone") continue;
      const d = dist(x, S.ship);
      if (d <= hd) (hd = d), (h = x);
    }
    return h;
  };

  const go = () => {
    S.ship.v = Math.min(TOP, S.ship.v + KICK);
    const b = bugById(S.ship.on);
    if (!b || !canMine(b)) {
      const a = pickAim();
      S.ship.on = a?.on ?? null;
    }
  };

  const swing = (b: Bug) => {
    const dmg = 1 + Math.max(0, S.ship.tier - b.tier);
    b.hp -= dmg;
    b.hurtT = 0.35;
    S.ship.swingT = 0.35;
    if (b.hp <= 0) {
      const d = TIER[b.tier];
      S.juice += d.juice;
      S.mined[b.tier]++;
      S.bugs = S.bugs.filter((x) => x !== b);
      say({ kind: "mined", tier: b.tier, n: d.juice });
      /* on to the next at once, so the next light pull already has an aim */
      S.ship.on = pickAim()?.on ?? null;
    }
  };

  const pull = (p: Pull, pace?: number) => {
    S.pulls[p]++;
    S.last = { pull: p, pace: pace ?? paceOfPull(p, cfg.target), t: S.t };
    if (p === "neutral") return;
    if (p === "plus") {
      const h = nearestHunter();
      if (h) {
        h.hp -= 1;
        h.hurtT = 0.4;
        S.ship.swingT = 0.35;
        if (h.hp <= 0) {
          h.state = "gone";
          h.t = HUNTER_BACK_S;
          S.downed++;
          say({ kind: "struck" });
        } else {
          h.state = "stun";
          h.t = STUN_S;
        }
        return;
      }
    }
    if (p === "heavy" || p === "plus") {
      const b = onBug();
      if (b && canMine(b)) return swing(b);
    }
    go();
  };

  const stroke = (pace: number): Pull => {
    const p = pullOf(pace, cfg.target);
    pull(p, pace);
    return p;
  };

  const hurt = (h: Hunter) => {
    if (S.ship.graceT > 0) return;
    const n = S.juice > 0 ? Math.max(1, Math.round(S.juice * HIT_SHARE)) : 0;
    S.juice -= n;
    S.lost += n;
    S.hits++;
    S.ship.graceT = GRACE_S;
    h.state = "stun";
    h.t = SLINK_S;
    /* the juice on the ground, a few steps off, in up to three drops */
    const parts = Math.min(3, n);
    for (let i = 0; i < parts; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 1.2 + rnd() * 1.4;
      const share = Math.floor(n / parts) + (i < n % parts ? 1 : 0);
      S.drops.push({ id: ids++, x: clampF(S.ship.x + Math.cos(a) * r), y: clampF(S.ship.y + Math.sin(a) * r), n: share, t: S.t });
    }
    say({ kind: "hit", n });
  };

  const step = (dt: number) => {
    if (!(dt > 0)) return;
    S.t += dt;
    const sh = S.ship;
    sh.graceT = Math.max(0, sh.graceT - dt);
    sh.swingT = Math.max(0, sh.swingT - dt);

    /* the clock: tiers open, the queen's timer, the respawns */
    for (const tier of [2, 3, 4] as Tier[]) {
      if (!S.open.includes(tier) && S.t >= TIER_OPENS_S[tier]) {
        S.open.push(tier);
        say({ kind: "opens", tier });
      }
    }
    for (const tier of [1, 2, 3, 4] as Tier[]) {
      if (!S.open.includes(tier)) continue;
      const alive = S.bugs.filter((b) => b.tier === tier).length;
      if (alive >= TIER[tier].cap) {
        S.nextSpawn[tier] = Math.max(S.nextSpawn[tier], S.t + TIER[tier].every * 0.5);
        continue;
      }
      if (S.t >= S.nextSpawn[tier]) {
        spawn(tier);
        S.nextSpawn[tier] = S.t + TIER[tier].every;
      }
    }
    if (S.t >= S.nextSpawn[5]) {
      S.nextSpawn[5] += QUEEN_EVERY_S;
      if (!S.bugs.some((b) => b.tier === 5)) {
        spawn(5);
        S.queenN++;
        say({ kind: "queen" });
      }
    }

    /* the bugs roam, slowly, inside their zone; the one under a swing holds still */
    for (const b of S.bugs) {
      b.hurtT = Math.max(0, b.hurtT - dt);
      if (b.id === sh.on && dist(b, sh) <= ON * 1.5) continue;
      b.hx += (rnd() - 0.5) * 1.6 * dt;
      const sp = TIER[b.tier].speed;
      let nx = b.x + Math.cos(b.hx) * sp * dt;
      let ny = b.y + Math.sin(b.hx) * sp * dt;
      const [lo, hi] = TIER[b.tier].zone;
      const gd = gateD({ x: nx, y: ny });
      if (nx < 0.8 || ny < 0.8 || nx > FIELD - 0.8 || ny > FIELD - 0.8 || gd < lo || gd > hi || Math.hypot(nx, ny) < KEEP_R + 1) {
        /* turn back toward the middle of the zone */
        const mid = b.tier === 1 ? { x: FIELD / 2, y: FIELD / 2 } : { x: GATE.x + ((lo + Math.min(hi, FIELD)) / 2) * 0.7071, y: GATE.y + ((lo + Math.min(hi, FIELD)) / 2) * 0.7071 };
        b.hx = Math.atan2(mid.y - b.y, mid.x - b.x) + (rnd() - 0.5) * 0.8;
        nx = b.x;
        ny = b.y;
      }
      b.x = nx;
      b.y = ny;
    }

    /* the ship: toward its aim at its speed, which drains away without a pull */
    const tgt = bugById(sh.on);
    if (sh.on != null && !tgt) sh.on = null;
    if (tgt) sh.aim = { x: tgt.x, y: tgt.y };
    sh.v *= Math.pow(0.5, dt / HALF);
    if (sh.v < 0.02) sh.v = 0;
    if (sh.aim) {
      const d = dist(sh.aim, sh);
      const stop = tgt ? ON * 0.6 : 0.2;
      if (d > stop) {
        const m = Math.min(d - stop, sh.v * dt);
        sh.x += ((sh.aim.x - sh.x) / d) * m;
        sh.y += ((sh.aim.y - sh.y) / d) * m;
      } else if (tgt) {
        /* on the bug: held with it */
        sh.x = tgt.x + (sh.x - tgt.x) * 0.9;
        sh.y = tgt.y + (sh.y - tgt.y) * 0.9;
      }
    }
    /* juice on the ground is picked up by going over it */
    for (const d of S.drops) {
      if (dist(d, sh) < 0.7) {
        S.juice += d.n;
        d.n = 0;
      }
    }
    if (S.drops.some((d) => d.n === 0)) {
      S.drops = S.drops.filter((d) => d.n > 0);
      if (!sh.on) sh.aim = null;
    }

    /* the hunters */
    const want = S.t < FIRST_HUNTER_S ? 0 : Math.min(HUNTER_MAX, 1 + Math.floor((S.t - FIRST_HUNTER_S) / HUNTER_EVERY_S));
    while (S.hunters.length < want) {
      const corner = S.hunters.length % 2 ? { x: KEEP_R + 1, y: 1 } : { x: 1, y: KEEP_R + 1 };
      S.hunters.push({ id: ids++, x: corner.x, y: corner.y, hp: HUNTER_HP, state: "hunt", t: 0, hurtT: 0 });
      S.hunterN++;
    }
    for (const h of S.hunters) {
      h.hurtT = Math.max(0, h.hurtT - dt);
      if (h.state === "gone") {
        h.t -= dt;
        if (h.t <= 0) {
          h.state = "hunt";
          h.hp = HUNTER_HP;
          h.x = 1;
          h.y = 1;
        }
        continue;
      }
      if (h.state === "stun") {
        h.t -= dt;
        /* backs off from the ship while stunned */
        const d = Math.max(0.01, dist(h, sh));
        h.x = clampF(h.x + ((h.x - sh.x) / d) * 0.8 * dt);
        h.y = clampF(h.y + ((h.y - sh.y) / d) * 0.8 * dt);
        if (h.t <= 0) h.state = "hunt";
        continue;
      }
      const d = dist(h, sh);
      if (d < HUNTER_SEE && sh.graceT <= 0) {
        const m = Math.min(d, HUNTER_SPEED * dt);
        if (d > 0.01) {
          h.x += ((sh.x - h.x) / d) * m;
          h.y += ((sh.y - h.y) / d) * m;
        }
        if (dist(h, sh) < 0.6) hurt(h);
      } else {
        /* prowls the field, drifting toward its middle */
        h.x = clampF(h.x + (FIELD / 2 - h.x) * 0.02 * dt + (rnd() - 0.5) * 0.6 * dt);
        h.y = clampF(h.y + (FIELD / 2 - h.y) * 0.02 * dt + (rnd() - 0.5) * 0.6 * dt);
      }
    }

    /* the event line: one shown at a time */
    if (S.shown && S.t - S.shown.t >= EVENT_S) S.shown = null;
    if (!S.shown && S.queue.length) S.shown = { ...(S.queue.shift() as Event), t: S.t };
  };

  return { cfg, S, target: () => cfg.target, stroke, pull, step, canMine };
}

/* A ship's next tier and its price; null at the top. */
export function nextShip(tier: Tier): { tier: Tier; cost: number } | null {
  if (tier >= SHIP_MAX) return null;
  const n = (tier + 1) as Tier;
  return { tier: n, cost: SHIP_COST[n] };
}

/* The colour of what a ship of `tier` can reach: its own tier's. */
export const shipColor = (tier: Tier): string => TIER[tier].color;
