/* THE ROW CRAWLER: rules and state (ported from .claude/arcade-art/crawler-prototype-v3.html,
 * owner 2026-11-28). Pure: no screen. The row drives it two ways:
 *   step(dt, { dm, rest, ended })  every frame: dt seconds of the row's clock, dm meters rowed in it
 *                                   (her steps in a hallway), whether the monitor is in a rest
 *                                   interval (she makes camp), whether the piece is over;
 *   stroke(pace)                    each PM5 stroke, with that stroke's split in seconds per 500 m
 *                                   (the three-stroke throw rule below).
 * Drawing (Crawler.tsx) only reads `G`; the check script (scripts/crawler-check.ts) rows whole
 * dives through it with no phone. */
import { TS, astar, genFloor, walkable, type Door, type Floor, type Room, type RoomSpec } from "./floor";
import { clamp, lerp, mulberry, type Rnd } from "./rng";
import { CAST, knownAt, pullOf, pushPull, taughtAt, SPELL_DOES, SPELL_NAME, pullsOf, type Pull, type Spell } from "./cast";
import { DIFF, ENTER, FLOOR_SEED, HEAVY_ROTATION, HEAVY_SHARE, INTENT, MOBDEF, SKILLS, T, ZONES, actOf, actsOn, heavyName, type Act, type Diff, type Foe, type Intent, type MobType, type Skill } from "./tune";

export type CrawlerCfg = {
  /* The rower's median 5K split, seconds per 500 m (difficulty.ts). */
  median: number;
  diff: Diff;
  /* The target stroke rate: the mobs' rhythm. */
  spmT: number;
  /* The piece's meters; the dive is tuned for T.diveM and scales to another distance. */
  distance: number;
};
export type Input = { dm: number; rest: boolean; ended: boolean; rowT?: number };

export type Mode = "travel" | "enter" | "fight" | "ko" | "lap" | "over" | "win";
/* THE VICTORY LAP (owner, 2026-11-29: "a summary celebratory thing" for the meters between the last
 * boss and the end of the row; "builds everything that you have proposed here. The ending lap"):
 * the dive cleared with meters still to row, she runs laps of the last boss's room while the
 * meters left count down and the summary comes in a line at a time, paced to the time left (all at
 * once when only a few seconds are left). The meters left when the boss fell are her early-clear
 * bonus. The row's end turns it into the win. */
export type Lap = { t: number; at: number; bonus: number; ang: number; shown: number; nextT: number; v: number; confT: number };
export const LAP_LINES = 6;
export type Attack = { dur: number; dodge: boolean; dmg: number; rolled: boolean; done: boolean; ux?: number; uy?: number; side?: boolean; intent?: Intent };
export type MobState = "enter" | "idle" | "move" | "tele" | "lunge" | "back" | "dead";
export type Mob = {
  type: Foe;
  stars: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kx: number;
  ky: number;
  hp: number;
  max: number;
  pend: number;
  state: MobState;
  t: number;
  face: number;
  anim: number;
  hurtT: number;
  deadT: number;
  phase: number;
  landed: boolean;
  atk: Attack | null;
  str: number;
  n: number;
  /* THE ONE ENEMY THAT ACTS (tune.ts INTENT): its intent, charging a dot a pull, and where it is
   * in its order of intents. */
  acts: boolean;
  intent: { kind: Intent; ch: number; need: number; t: number } | null;
  plan: number;
};
export type Shot =
  | { kind: "star" | "bomb"; skill: Skill; jumps?: [Mob, number][]; delay: number; t: number; asg: [Mob, number][]; x: number; y: number; sx: number; sy: number; tx?: number; ty?: number; dur: number; spd: number; done?: boolean }
  | { kind: "foe"; type: Foe; x: number; y: number; vx: number; vy: number; t: number; life: number; atk: Attack; m: Mob; done?: boolean; delay?: undefined };
/* A particle's colour is a word the drawing looks up in the skin (palette.ts partCol). */
export type Part = { x: number; y: number; vx: number; vy: number; g: number; life: number; t: number; c: string; s: number };
export type Pop = { x: number; y: number; txt: string; col: "hurt" | "heal" | "dmg" | "big"; size: number; t: number; dur: number };
export type Orb = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; heal: number; got?: boolean; mt?: number };
/* sk: the skills a NEW SKILLS title shows, each with its mark and its three strokes. */
export type Title = { k: string; n: string; s: string; dur: number; cls: "" | "boss" | "ko" | "skill"; t: number; id: number; sk?: Skill[]; sp?: Spell; /* what a new spell does */ d?: string };
export type Leg = { pts: [number, number][]; cum: number[]; L: number; meters: number; m: number; door: Door | null; room: Room | null; toStairs: boolean; arrive: boolean; doorS: number; ci: number; qs: Float64Array; N: number; s: number; wait?: number };
export type Dir = "d" | "u" | "r" | "l";
export type Hero = { x: number; y: number; vx: number; vy: number; dir: Dir; dist: number; speed: number; throwT: number; throwAt: Mob | null; rollT: number; hurtT: number; sink: number; th: number; omK: number; sgn: number; lx: number; ly: number; rx: number; ry: number; lb: number; rho0: number };
export type LastStroke = { p: number; ok: boolean; bomb: boolean; t: number; m: number; n: number };

export type G = {
  seed: number;
  t: number;
  mode: Mode;
  stateT: number;
  meters: number;
  rowT: number;
  rest: boolean;
  strokes: number;
  lastStrokeT: number | null;
  ls: LastStroke | null;
  /* THE ONE ACTION SLOT: what the last pull in a fight did (none, a shuriken, the shield), for the
   * HUD's slot; `n` counts them so the slot can pulse on each; `skill`, what a heavy one cast (the
   * room's, tune.ts HEAVY_ROTATION). */
  act: { kind: Act; t: number; n: number; skill?: Skill } | null;
  /* the enemy choosing actions this fight, if any */
  foe: Mob | null;
  blocks: number;
  /* casts waiting to be thrown; `sc`, two pulls' share of the skill's numbers (else the default) */
  queue: { s: Skill; sc?: number }[];
  fireSeq: number;
  failSeq: number;
  failT: number;
  fails: number;
  throwCd: number;
  hp: number;
  hpTrail: number;
  hitSeq: number;
  koN: number;
  hits: number;
  dodges: number;
  stars: number;
  bombs: number;
  minHp: number;
  floorEnd: number[];
  floorMin: number[];
  hero: Hero;
  rooms: RoomSpec[];
  idx: number;
  fi: number;
  floor: Floor;
  room: Room;
  leg: Leg | null;
  mobs: Mob[];
  roomMax: number;
  shots: Shot[];
  parts: Part[];
  pops: Pop[];
  orbs: Orb[];
  chest: { x: number; y: number; t: number; open: boolean } | null;
  camp: { x: number; y: number; t: number; out: number } | null;
  boom: { x: number; y: number; t: number } | null;
  shake: number;
  flash: number;
  hurtV: number;
  fade: number;
  fadeOut: number;
  wakeT: number;
  beat: number;
  beatAcc: number;
  result: { win: boolean; early?: number } | null;
  lap: Lap | null;
  ttl: Title | null;
  inRoom: Room | null;
  bag: boolean[];
  /* The skills' after-effects: the room's attacks slowed (frost), the pulls the shield stays up
   * (ward), the chain spark's arcs for the drawing, and every cast by skill. */
  slowT: number;
  ward: number;
  zaps: { x1: number; y1: number; x2: number; y2: number; t: number }[];
  casts: Record<Skill, number>;
  /* The cast just thrown, for the screen-wide effect and the HUD's slot (it shows what went, not
   * the shuriken it falls back to); titles waiting their turn; the walk down the stairs. */
  castFx: { skill: Skill; t: number; n: number } | null;
  ttlQ: Title[];
  descT: number;
  /* TWO-SLOT CASTING (cast.ts; T.casting 2): the slots' pulls, left first; the last cast (its
   * spell and the pair, for the name and the HUD's moment before the slots clear; `n` counts
   * them); a dash ready (the next blow on her misses); a mark (the next hit ×CAST.mark); and every
   * spell cast. Untouched in one pull. */
  two: { slots: Pull[]; cast: { spell: Spell; pair: [Pull, Pull]; t: number; n: number } | null; dash: number; mark: boolean; spells: Record<Spell, number> };
};

export type Pose = "idle" | "walk" | "run" | "wind" | "throw" | "hurt" | "roll" | "sit" | "fall";

export const fmtPace = (s: number): string => {
  s = Math.round(s);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
/* Whole seconds, the way the throw rule counts: 2:00.9 reads 2:00. */
export const fmtPaceW = (s: number): string => {
  s = Math.floor(s + 1e-9);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
export const fmtClock = (sec: number): string => {
  sec = Math.max(0, Math.round(sec));
  return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
};
export const fmtM = (m: number): string => Math.max(0, Math.floor(m)).toLocaleString("en-US");

const fr = Math.random; // effects only; gameplay uses the seeded rng

function chaikin(p: [number, number][], n: number): [number, number][] {
  for (let k = 0; k < n; k++) {
    const q: [number, number][] = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i],
        b = p[i + 1];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
function cumOf(p: [number, number][]): number[] {
  const c = [0];
  for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return c;
}
function sOfM(Lg: Leg, m: number): number {
  const qs = Lg.qs,
    N = Lg.N,
    q = clamp(m / Lg.meters, 0, 1) * qs[N];
  let lo = 0,
    hi = N;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (qs[mid] < q) lo = mid;
    else hi = mid;
  }
  const f = (q - qs[lo]) / (qs[hi] - qs[lo] || 1);
  return (Lg.L * (lo + clamp(f, 0, 1))) / N;
}
function mOfS(Lg: Leg, s: number): number {
  const N = Lg.N,
    x = clamp(s / Lg.L, 0, 1) * N,
    i = Math.min(N - 1, Math.floor(x)),
    q = lerp(Lg.qs[i], Lg.qs[i + 1], x - i);
  return (q / Lg.qs[N]) * Lg.meters;
}
function legPos(L: Leg, s: number): [number, number, number, number] {
  s = clamp(s, 0, L.L);
  let i = L.ci;
  while (i > 1 && L.cum[i - 1] > s) i--;
  while (i < L.cum.length - 1 && L.cum[i] < s) i++;
  L.ci = i;
  const a = L.pts[i - 1],
    b = L.pts[i],
    seg = L.cum[i] - L.cum[i - 1] || 1,
    f = clamp((s - L.cum[i - 1]) / seg, 0, 1);
  return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), (b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
}

export type Crawler = {
  readonly G: G;
  cfg: CrawlerCfg;
  target: () => number;
  step: (dt: number, inp: Input) => void;
  stroke: (pace: number) => void;
  newGame: (seed?: number) => void;
  fighting: () => boolean;
  heroPose: () => { pose: Pose; f: number; dir: Dir };
  /* The next stretch of her walk, for the dotted line ahead of her in a hallway. */
  route: (ahead: number, step: number) => { x: number; y: number; k: number }[];
  floorRooms: () => { n: number; k: number };
  legLeft: () => { m: number; stairs: boolean } | null;
  /* The skill a heavy pull casts in the room she is in or walking to (tune.ts HEAVY_ROTATION). */
  heavy: () => Skill;
  /* Two pulls on (T.casting 2), and the spells known in the room she is in or walking to. */
  twoPull: () => boolean;
  known: () => Spell[];
  snapshot: () => { seed: number; mode: Mode; meters: number; floor: number; room: number; rooms: number; hp: number; ko: number; casts: Record<Skill, number>; x: number; y: number; dir: Dir };
};

export function createCrawler(cfg: CrawlerCfg, seed?: number): Crawler {
  let rng: Rnd = mulberry(1);
  let G = null as unknown as G;
  const target = () => cfg.median + DIFF[cfg.diff];
  /* A shorter piece dives fewer floors (a 2K: two), a longer one the five with more HP: a floor is
   * T.diveM / T.floors meters of it either way. */
  const floorM = T.diveM / T.floors;
  const floors = () => clamp(Math.round(cfg.distance / floorM), 1, T.floors);
  const distK = () => cfg.distance / (floors() * floorM);
  const legM = () => T.legM * distK();
  const stairM = () => T.stairM * distK();
  /* A throw lands every 3 strokes, so a throw is worth 3 strokes of meters. Mob HP scales with the
   * target split and the target rate so a dive costs the same meters at any level: a 1:45 rower
   * and a 2:30 rower clear near the same distance. */
  const hpScale = () => (target() / 120) * (cfg.spmT / 24) * distK();
  const dmgScale = () => 120 / target(); // the fight lasts longer in time on a slower target, so each hit is softer
  const everyBeats = (type: Foe) => Math.max(1, Math.round((T.every[type] * cfg.spmT) / 24)); // same pressure a second at any target rate

  /* A room's HP in whole throws: `total` throws shared over the first mobs of `shape` in its
   * proportions (largest remainder), one throw a mob at least, so a room with a small share brings
   * fewer mobs. What rounding leaves is carried to the next room, so the dive's total is exact. */
  let carry = 0;
  function intRoom(shape: number[], total: number): number[] {
    const want = total + carry;
    const tot = Math.max(2, Math.round(want));
    carry = want - tot;
    const part = shape.slice(0, Math.min(shape.length, tot));
    const sum = part.reduce((a, b) => a + b, 0);
    const raw = part.map((v) => (v * tot) / sum);
    const out = raw.map((v) => Math.max(1, Math.floor(v)));
    let left = tot - out.reduce((a, b) => a + b, 0);
    const ord = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
    for (let q = 0; left > 0; q = (q + 1) % ord.length) {
      out[ord[q][1]]++;
      left--;
    }
    return out;
  }
  function buildRun(): RoomSpec[] {
    const rooms: RoomSpec[] = [];
    carry = 0;
    for (let f = 0; f < floors(); f++) {
      const Z = ZONES[f];
      const n = T.roomsBy[f] ?? 3;
      const shape = T.rooms[f];
      /* the floor's fight budget (as when it had two rooms), shared over its rooms */
      const budget = ((shape.reduce((a, b) => a + b, 0) * 2) / n) * T.roomFit * hpScale();
      for (let k = 0; k < n; k++) {
        const hp = intRoom(shape, budget);
        rooms.push({ floor: f, kind: "mob", k, mobs: hp.map((s, i) => ({ type: Z.mobs[(i + k) % Z.mobs.length], stars: s })) });
      }
      const boss = [T.boss, ...T.adds];
      const hp = intRoom(boss, boss.reduce((a, b) => a + b, 0) * hpScale());
      rooms.push({ floor: f, kind: "boss", k: n, mobs: hp.map((s, i) => ({ type: i === 0 ? "boss" : Z.mobs[(i - 1) % Z.mobs.length], stars: s })) });
    }
    return rooms;
  }
  function newGame(s?: number) {
    if (s == null) s = (Math.random() * 1e9) | 0;
    rng = mulberry(s);
    G = {
      seed: s,
      t: 0,
      mode: "travel",
      stateT: 0,
      meters: 0,
      rowT: 0,
      rest: false,
      strokes: 0,
      lastStrokeT: null,
      ls: null,
      act: null,
      foe: null,
      blocks: 0,
      queue: [],
      fireSeq: 0,
      failSeq: 0,
      failT: -9,
      fails: 0,
      throwCd: 0,
      hp: T.hpMax,
      hpTrail: T.hpMax,
      hitSeq: 0,
      koN: 0,
      hits: 0,
      dodges: 0,
      stars: 0,
      bombs: 0,
      minHp: T.hpMax,
      floorEnd: [],
      floorMin: [],
      hero: { x: 0, y: 0, vx: 0, vy: 0, dir: "d", dist: 0, speed: 0, throwT: 0, throwAt: null, rollT: 0, hurtT: 0, sink: 0, th: 0, omK: 0, sgn: 1, lx: 0, ly: 0, rx: 40, ry: 30, lb: 1, rho0: 1 },
      rooms: buildRun(),
      idx: 0,
      fi: 0,
      floor: null as unknown as Floor,
      room: null as unknown as Room,
      leg: null,
      mobs: [],
      roomMax: 1,
      shots: [],
      parts: [],
      pops: [],
      orbs: [],
      chest: null,
      camp: null,
      boom: null,
      shake: 0,
      flash: 0,
      hurtV: 0,
      fade: 0,
      fadeOut: 0,
      wakeT: 0,
      beat: 0,
      beatAcc: 0,
      result: null,
      lap: null,
      ttl: null,
      inRoom: null,
      bag: [],
      slowT: 0,
      ward: 0,
      zaps: [],
      casts: Object.fromEntries(SKILLS.map((k) => [k, 0])) as Record<Skill, number>,
      castFx: null,
      ttlQ: [],
      descT: 0,
      two: { slots: [], cast: null, dash: 0, mark: false, spells: { strike: 0, heavy: 0, shield: 0, dash: 0, heal: 0, frost: 0, mark: 0, bomb: 0, rest: 0 } },
    };
    startFloor(0);
  }
  let ttlId = 0;
  function title(k: string, n: string, s: string, dur: number, cls: Title["cls"] = "", sk?: Skill[]) {
    G.ttl = { k, n, s, dur, cls, t: 0, id: ++ttlId, sk };
  }
  /* A title after the one up now. */
  function titleNext(k: string, n: string, s: string, dur: number, cls: Title["cls"] = "", sk?: Skill[], sp?: Spell, d?: string) {
    G.ttlQ.push({ k, n, s, dur, cls, t: 0, id: ++ttlId, sk, sp, d });
  }
  function startFloor(f: number) {
    G.fi = f;
    const specs = G.rooms.filter((r) => r.floor === f);
    G.floor = genFloor(f, specs, FLOOR_SEED(f));
    const fl = G.floor,
      a = fl.chain[0],
      h = G.hero;
    h.x = (fl.arr.x + 0.5) * TS;
    h.y = (fl.arr.y + 0.75) * TS;
    h.vx = h.vy = 0;
    h.dir = "d";
    h.sink = 1;
    h.throwT = h.rollT = h.hurtT = 0;
    reveal(a);
    G.room = a;
    G.mobs = [];
    G.shots = [];
    G.orbs = [];
    G.chest = null;
    G.camp = null;
    G.boom = null;
    /* IN TWO PULLS HEALTH COMES BACK ONLY AT A CAMP (owner, 2026-11-30: "I need to be in danger a
     * little more"; BUG-JUICE.md: "Health only refills at a camp (a rest on the monitor), not
     * between rooms"): a new floor keeps what she has; the dive's start and a knockout (floor 1,
     * the owner's reset, 2026-11-29) are full. */
    if (!twoPull() || f === 0) {
      G.hp = T.hpMax;
      G.hpTrail = T.hpMax;
    }
    G.floorMin[f] = G.hp;
    G.descT = 0;
    G.ttlQ = [];
    G.ward = 0;
    G.slowT = 0;
    G.queue = [];
    G.act = null;
    G.foe = null;
    G.two.slots = [];
    G.two.cast = null;
    G.two.dash = 0;
    G.two.mark = false;
    beginLeg(legM(), false, true);
    /* What the floor teaches is not said in words (owner, 2026-11-29: "We're not explaining this in
     * text, we're just showing"): the walk's legend shows it (Crawler.tsx). */
    title("FLOOR " + (f + 1), ZONES[f].n, "", 3.6);
    announceHeavy();
  }
  /* THE ROOM'S HEAVY PULL (tune.ts HEAVY_ROTATION, owner, 2026-11-30): the room she is in or
   * walking to. Before the shield is taught it is the shield (a heavy pull is a light one then);
   * the last boss keeps the shield; else the rotation, counted from the first room that knows
   * heavy, so the same room always gives the same skill. */
  function heavy(): Skill {
    const i = Math.min(G.idx, G.rooms.length - 1),
      r = G.rooms[i];
    if (!r || !actsOn(r.floor).includes("ward")) return "ward";
    if (r.kind === "boss" && r.floor >= T.floors - 1) return "ward";
    const first = G.rooms.findIndex((q) => actsOn(q.floor).includes("ward"));
    return HEAVY_ROTATION[(i - first) % HEAVY_ROTATION.length];
  }
  /* Said in the hallway to every room once heavy is taught, after the title up now: the
   * NEW SKILLS title (cls "skill"), its mark and its name in its own colour (Crawler.tsx). */
  function announceHeavy() {
    if (twoPull()) return announceSpell();
    const r = G.rooms[G.idx];
    if (!r || !actsOn(r.floor).includes("ward")) return;
    const s = heavy();
    titleNext("HEAVY", heavyName(s), "", 2.6, "skill", [s]);
  }
  /* TWO PULLS: what is known in the room she is in or walking to (cast.ts knownAt), and the new
   * spell its room teaches, said in the hallway: NEW SPELL, its name, its two pulls. */
  const twoPull = () => T.casting >= 2;
  const known = (): Spell[] => knownAt(Math.min(G.idx, G.rooms.length - 1));
  function announceSpell() {
    const s = taughtAt(G.idx);
    if (!s) return;
    /* up longer, with what it does (owner, 2026-12-01: "It needs to be shown to me for a little longer") */
    titleNext("NEW SPELL", SPELL_NAME[s], pullsOf(s), 5.0, "skill", undefined, s, SPELL_DOES[s]);
  }
  function reveal(r: Room) {
    r.seen = true;
    const fl = G.floor;
    for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) fl.seen[y * fl.mw + x] = 1;
  }
  function entryTile(d: Door, r: Room): [number, number] {
    if (d.side === "l") return [r.x + 1, d.y];
    if (d.side === "r") return [r.x + r.w - 2, d.y];
    if (d.side === "u") return [d.x, r.y + 1];
    return [d.x, r.y + r.h - 2];
  }
  /* A leg is a smooth path from wherever she stands now; rowing advances it. It never starts ahead
   * of her. Into a room she slows through the doorway: the last stretch eases down to a third of
   * corridor speed, paid for by a slightly quicker corridor, so the leg still costs exactly its
   * meters. */
  function beginLeg(meters: number, toStairs: boolean, arrive = false) {
    const fl = G.floor,
      h = G.hero;
    let gx: number,
      gy: number,
      door: Door | null = null,
      room: Room | null = null;
    if (toStairs) {
      gx = fl.stairs.x;
      gy = fl.stairs.y;
    } else {
      const spec = G.rooms[G.idx];
      room = fl.chain.find((r) => r.spec === spec) as Room;
      const l = fl.links.find((l) => l.to === room)!;
      door = l.door;
      [gx, gy] = entryTile(door, room);
    }
    let sx = Math.floor(h.x / TS),
      sy = Math.floor(h.y / TS);
    if (!walkable(fl, sx, sy)) {
      let bd = 1e9,
        bx = sx,
        by = sy;
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++)
          if (walkable(fl, sx + i, sy + j)) {
            const d = i * i + j * j;
            if (d < bd) {
              bd = d;
              bx = sx + i;
              by = sy + j;
            }
          }
      if (bd < 1e9) {
        sx = bx;
        sy = by;
      }
    }
    const tiles = astar(fl, sx, sy, gx, gy);
    const raw: [number, number][] = [[h.x, h.y]];
    for (let i = 1; i < tiles.length; i++) raw.push([(tiles[i][0] + 0.5) * TS, (tiles[i][1] + 0.5) * TS]);
    if (raw.length < 2) raw.push([(gx + 0.5) * TS, (gy + 0.5) * TS]);
    const rc = cumOf(raw);
    let doorS = Infinity;
    if (door) {
      for (let i = 0; i < tiles.length; i++)
        if (tiles[i][0] === door.x && tiles[i][1] === door.y) {
          doorS = rc[i];
          break;
        }
    }
    const pts = chaikin(raw, 2),
      cum = cumOf(pts),
      L = Math.max(0.01, cum[cum.length - 1]);
    if (doorS < Infinity) doorS *= L / Math.max(0.01, rc[rc.length - 1]);
    // the slow-down table: q(s) = integral of ds / f(s), f easing from 1 to 0.32 from just before the door to the stop
    const N = 64,
      qs = new Float64Array(N + 1),
      sK = doorS < Infinity ? clamp(doorS - 22, L * 0.55, L) : L;
    const fOf = (s: number) => {
      if (s <= sK) return 1;
      const u = clamp((s - sK) / Math.max(1, L - sK), 0, 1);
      return lerp(1, 0.32, u * u * (3 - 2 * u));
    };
    for (let i = 1; i <= N; i++) {
      const a = (L * (i - 1)) / N,
        b = (L * i) / N;
      qs[i] = qs[i - 1] + (b - a) * 0.5 * (1 / fOf(a) + 1 / fOf(b));
    }
    G.leg = { pts, cum, L, meters, m: 0, door, room, toStairs: !!toStairs, arrive: !!arrive, doorS, ci: 1, qs, N, s: 0 };
    G.mode = "travel";
    G.stateT = 0;
  }

  /* ---------- movement: everything she does is a chase of a moving goal, so nothing snaps ---------- */
  function steer(o: { x: number; y: number; vx: number; vy: number }, gx: number, gy: number, gvx: number, gvy: number, dt: number, maxV: number, acc: number, K: number) {
    let dx = gvx + (gx - o.x) * K,
      dy = gvy + (gy - o.y) * K;
    const dl = Math.hypot(dx, dy);
    if (dl > maxV) {
      dx *= maxV / dl;
      dy *= maxV / dl;
    }
    let ax = dx - o.vx,
      ay = dy - o.vy;
    const al = Math.hypot(ax, ay),
      am = acc * dt;
    if (al > am) {
      ax *= am / al;
      ay *= am / al;
    }
    o.vx += ax;
    o.vy += ay;
  }
  const walkPx = (x: number, y: number) => walkable(G.floor, Math.floor(x / TS), Math.floor(y / TS));
  function moveHero(dt: number) {
    const h = G.hero;
    let nx = h.x + h.vx * dt,
      ny = h.y + h.vy * dt;
    if (!walkPx(nx, h.y)) {
      nx = h.x;
      h.vx *= 0.3;
    }
    if (!walkPx(nx, ny)) {
      ny = h.y;
      h.vy *= 0.3;
    }
    h.x = nx;
    h.y = ny;
  }

  /* ---------- mobs ---------- */
  function spawnRoom(r: Room) {
    const spec = r.spec as RoomSpec,
      h = G.hero;
    G.mobs = [];
    const pts: [number, number][] = [];
    const inX = (x: number) => clamp(x, (r.x + 1.2) * TS, (r.x + r.w - 1.2) * TS),
      inY = (y: number) => clamp(y, (r.y + 1.6) * TS, (r.y + r.h - 0.6) * TS);
    spec.mobs.forEach((md, i) => {
      let p: [number, number] | null = null;
      if (md.type === "boss") p = [inX(r.cx + (r.cx - h.x) * 0.35), inY(r.cy + (r.cy - h.y) * 0.35)];
      else
        for (let k = 0; k < 80 && !p; k++) {
          const x = (r.x + 1.5 + rng() * (r.w - 3)) * TS,
            y = (r.y + 1.8 + rng() * (r.h - 3)) * TS,
            d = Math.hypot(x - h.x, y - h.y);
          if (d < 72 || d > (k < 50 ? 170 : 260)) continue;
          if (pts.some((q) => Math.hypot(q[0] - x, q[1] - y) < 38)) continue;
          p = [x, y];
        }
      if (!p) p = [inX(r.cx + (i - 1.5) * 26), inY(r.cy)];
      pts.push(p);
      G.mobs.push(mkMob(md.type, md.stars, p[0], p[1], 0.45 + i * 0.25, i)); // a beat for the room to light, then they come in one by one
    });
    G.roomMax = G.mobs.reduce((s, m) => s + m.max, 0);
    /* THE ONE THAT ACTS: the boss; from floor 2, in a mob room, the biggest melee mob of two throws
     * or more (a rat on floor 1 is only a chip). */
    let foe: Mob | null = G.mobs.find((m) => m.type === "boss") ?? null;
    if (!foe && G.fi >= 1) for (const m of G.mobs) if (MOBDEF[m.type].melee && m.max >= 2 && (!foe || m.max > foe.max)) foe = m;
    /* TWO PULLS: an enemy acts in every room, floor 1 too ("The acting enemy always shows what it's
     * about to do"; BUG-JUICE.md): the biggest melee mob, whatever its size. */
    if (!foe && twoPull()) for (const m of G.mobs) if (MOBDEF[m.type].melee && (!foe || m.max > foe.max)) foe = m;
    G.foe = foe;
    if (foe) {
      foe.acts = true;
      nextIntent(foe);
    }
    if (spec.kind === "boss") title("BOSS", ZONES[spec.floor].boss, "", 2.8, "boss");
  }
  function mkMob(type: Foe, stars: number, x: number, y: number, delay: number, i: number): Mob {
    return { type, stars, x, y, vx: 0, vy: 0, kx: 0, ky: 0, hp: stars, max: stars, pend: 0, state: "enter", t: -delay, face: 1, anim: rng() * 3, hurtT: 0, deadT: 0, phase: i, landed: false, atk: null, str: rng() < 0.5 ? 1 : -1, n: 0, acts: false, intent: null, plan: 0 };
  }
  /* The acting enemy's next intent: floor 1 only jabs; from floor 2 the boss's or the big mob's
   * order (tune.ts INTENT). */
  function nextIntent(m: Mob) {
    /* in two pulls the slams start in the room that teaches the shield ("Every room has one attack
     * that hurts if you don't answer it"), not on floor 2 */
    const slams = twoPull() ? known().includes("shield") : G.fi >= 1;
    const order = !slams ? (["jab"] as Intent[]) : m.type === "boss" ? (G.fi >= T.floors - 1 ? INTENT.last : INTENT.boss) : INTENT.big;
    const kind = order[m.plan % order.length];
    m.plan++;
    m.intent = { kind, ch: 0, need: INTENT[kind].charge, t: G.t };
  }
  const targets = () => G.mobs.filter((m) => m.state !== "dead" && m.state !== "enter" && m.hp - m.pend > 0.01);

  /* ---------- strokes: a pull is a turn ----------
     ONE PULL, ONE ACTION (owner, 2026-11-29; tune.ts actOf): in a fight every pull is read by its
     pace in whole seconds and does one thing: nothing, a light pull (a shuriken, in the light band)
     or, once the first boss is down, a heavy one (the shield, in the heavy band; tune.ts T.band). Then the acting
     enemy's intent charges a dot, and lands if that filled it. Walking between rooms a pull does
     nothing but walk. */
  const working = () => !G.rest && G.mode !== "over" && G.mode !== "win";
  const fighting = () => G.mode === "fight" || G.mode === "enter";
  function stroke(p: number) {
    if (!working() || !(p > 0)) return;
    if (twoPull()) return stroke2(p);
    G.two.slots = [];
    const now = G.t,
      gap = G.lastStrokeT == null ? 60 / cfg.spmT : clamp(now - G.lastStrokeT, 1.0, 5);
    G.lastStrokeT = now;
    const m = (500 / p) * gap,
      tg = target(),
      kind = actOf(p, tg, G.fi);
    G.ls = { p, ok: kind !== "none", bomb: kind === "ward", t: now, m, n: ++G.strokes };
    if (!fighting()) return;
    /* the shield ages a pull, then this pull's own action */
    if (G.ward > 0) G.ward--;
    const hs = kind === "ward" ? heavy() : undefined;
    G.act = { kind, t: now, n: (G.act?.n ?? 0) + 1, skill: hs };
    if (kind === "star" || (hs && hs !== "ward")) {
      /* a light pull's shuriken, or this room's heavy skill thrown the same way */
      if (G.queue.length < 2) G.queue.push({ s: hs ?? "star" });
      G.fireSeq++;
    } else if (kind === "ward") {
      G.ward = T.shieldPulls;
      G.casts.ward++;
      G.castFx = { skill: "ward", t: 0, n: (G.castFx?.n ?? 0) + 1 };
      const h = G.hero;
      for (let k = 0; k < 16; k++) {
        const a2 = (k / 16) * 6.28;
        addPart({ x: h.x + Math.cos(a2) * 13, y: h.y - 8 + Math.sin(a2) * 13, vx: Math.cos(a2) * 30, vy: Math.sin(a2) * 30, g: 0, life: 0.4, t: 0, c: "skill:ward", s: 2 });
      }
    } else {
      G.fails++;
      G.failSeq++;
      G.failT = G.t;
      fizzle();
    }
    foeTurn();
  }
  /* The acting enemy's turn, after hers: its intent charges a dot, and lands if that filled it. */
  function foeTurn() {
    const f = G.foe;
    if (G.mode === "fight" && f && f.intent && f.state !== "dead" && f.state !== "enter") {
      f.intent.ch++;
      if (f.intent.ch >= f.intent.need) {
        const kind2 = f.intent.kind;
        const lastBoss = f.type === "boss" && G.fi >= T.floors - 1;
        const dmg = INTENT[kind2].hit * (f.type === "boss" ? 1 : INTENT.mob) * (lastBoss && kind2 === "slam" ? INTENT.lastSlam : 1) * dmgScale();
        f.state = "tele";
        f.t = 0;
        f.n++;
        f.atk = { dur: kind2 === "slam" ? 0.3 : 0.18, dodge: false, dmg, rolled: false, done: false, intent: kind2 };
        nextIntent(f);
      }
    }
  }
  /* ---------- TWO-SLOT CASTING (cast.ts; T.casting 2) ----------
     Each pull is read N, L or H and goes in the next slot; the second casts the pair's spell and
     both clear. A lone L is a jab at once (cast.ts pushPull). Then, as in one pull, the acting
     enemy's turn: it gets one between her two pulls, so reading it matters more. */
  function stroke2(p: number) {
    const now = G.t,
      gap = G.lastStrokeT == null ? 60 / cfg.spmT : clamp(now - G.lastStrokeT, 1.0, 5);
    G.lastStrokeT = now;
    const m = (500 / p) * gap,
      raw = pullOf(p, target());
    G.ls = { p, ok: raw !== "N", bomb: raw === "H", t: now, m, n: ++G.strokes };
    if (!fighting()) {
      /* walking, a pull does nothing but walk; the slots wait empty for the next room */
      G.two.slots = [];
      return;
    }
    if (G.ward > 0) G.ward--;
    const r = pushPull(G.two.slots, raw, known());
    G.two.slots = r.slots;
    /* what the pull was read as, for the pool at her feet */
    const read: Pull = r.pair ? r.pair[1] : r.slots[0];
    G.act = { kind: read === "H" ? "ward" : read === "L" ? "star" : "none", t: now, n: (G.act?.n ?? 0) + 1 };
    if (r.jab) queueHit("star", CAST.jab / T.skill.star.hit);
    let frozen = false;
    if (r.spell && r.pair) {
      const s = r.spell;
      G.two.spells[s]++;
      if (s !== "rest") G.two.cast = { spell: s, pair: r.pair, t: now, n: (G.two.cast?.n ?? 0) + 1 };
      const h = G.hero;
      if (s === "strike") queueHit("star", CAST.strike / T.skill.star.hit);
      else if (s === "heavy") queueHit("star", CAST.heavy / T.skill.star.hit);
      else if (s === "bomb") queueHit("bomb", CAST.bomb / T.skill.bomb.hit);
      else if (s === "shield") {
        G.ward = T.shieldPulls;
        G.casts.ward++;
        ring("skill:ward");
      } else if (s === "dash") {
        G.two.dash = 1;
        heroRoll(h.vx || 1, h.vy);
        ring("skill:chain");
      } else if (s === "heal") {
        heal(CAST.heal);
        pop(h.x, h.y - 26, "+" + Math.round(CAST.heal), "heal", 32);
        ring("skill:mend");
      } else if (s === "frost") {
        const f = G.foe;
        if (f && f.intent && f.state !== "dead") {
          f.intent.ch = Math.max(0, f.intent.ch - CAST.frost);
          frozen = true;
        }
        for (let k = 0; k < 14; k++) addPart({ x: h.x, y: h.y - 10, vx: (fr() - 0.5) * 120, vy: (fr() - 0.5) * 80, g: 0, life: 0.6, t: 0, c: "frost", s: 2 });
      } else if (s === "mark") {
        G.two.mark = true;
        ring("skill:spear");
      }
    } else if (!r.jab && r.pair && r.pair.join("") !== "NN") {
      /* a pair not taught yet, with no L in it: nothing */
      G.fails++;
      G.failSeq++;
      G.failT = G.t;
      fizzle();
    }
    /* frost: the frozen enemy loses this pull's turn */
    if (!frozen) foeTurn();
  }
  /* A hit for the throw queue, `sc` times its skill's base; a mark doubles it and is spent. */
  function queueHit(skill: Skill, sc: number) {
    if (G.two.mark) {
      sc *= CAST.mark;
      G.two.mark = false;
    }
    if (G.queue.length < 3) G.queue.push({ s: skill, sc });
    G.fireSeq++;
  }
  /* a ring of the spell's colour out from her */
  function ring(c: string) {
    const h = G.hero;
    for (let k = 0; k < 16; k++) {
      const a2 = (k / 16) * 6.28;
      addPart({ x: h.x + Math.cos(a2) * 13, y: h.y - 8 + Math.sin(a2) * 13, vx: Math.cos(a2) * 30, vy: Math.sin(a2) * 30, g: 0, life: 0.4, t: 0, c, s: 2 });
    }
  }
  function addPart(p: Part) {
    G.parts.push(p);
  }
  function fizzle() {
    const h = G.hero;
    for (let k = 0; k < 8; k++) addPart({ x: h.x + (h.dir === "l" ? -6 : 6), y: h.y - 9, vx: (fr() - 0.5) * 40, vy: -10 - fr() * 30, g: -20, life: 0.5, t: 0, c: k % 2 ? "metalDark" : "grey", s: k % 3 ? 1 : 2 });
  }
  function throwNow(skill: Skill, scIn?: number) {
    const h = G.hero,
      bomb = skill === "bomb",
      /* a heavy pull's skill: HEAVY_SHARE of the old three-pull spell (tune.ts); two pulls say their own */
      sc = scIn ?? (skill === "star" ? 1 : HEAVY_SHARE),
      K = T.skill;
    const tg = targets().sort((a, b) => a.hp - a.pend - (b.hp - b.pend) || Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y));
    /* What each mob is owed by this cast, booked now so the next cast picks another. */
    const owe = (m: Mob, a: number): [Mob, number] | null => {
      const v = Math.min(a, m.hp - m.pend);
      if (v <= 0.001) return null;
      m.pend += v;
      return [m, v];
    };
    const m0 = tg[0];
    const shot = (asg: [Mob, number][], delay: number, jumps?: [Mob, number][]) => {
      G.shots.push({ kind: bomb ? "bomb" : "star", skill, jumps, delay, t: 0, asg, x: h.x, y: h.y - 12, sx: 0, sy: 0, dur: 0.5, spd: 300 });
    };
    if (skill === "twin") {
      const a = owe(m0, K.twin.hit * sc);
      if (a) shot([a], 0.17);
      const m1 = tg.find((m) => m !== m0 && m.hp - m.pend > 0.01) ?? m0;
      const b = owe(m1, K.twin.hit * sc);
      if (b) shot([b], 0.29);
    } else if (skill === "chain") {
      const a = owe(m0, K.chain.hit * sc);
      const jumps: [Mob, number][] = [];
      for (const m of tg.slice(1, 1 + K.chain.n)) {
        const j = owe(m, K.chain.jump * sc);
        if (j) jumps.push(j);
      }
      const first = a ? [a] : jumps.splice(0, 1);
      if (first.length) shot(first, 0.17, jumps);
    } else if (skill === "spear") {
      /* pierces: what the first mob cannot take goes on to the next */
      const asg: [Mob, number][] = [];
      let left = K.spear.hit * sc;
      for (const m of tg) {
        if (left <= 0.001) break;
        const a = owe(m, left);
        if (a) {
          asg.push(a);
          left -= a[1];
        }
      }
      if (asg.length) shot(asg, 0.17);
    } else if (bomb) {
      const asg: [Mob, number][] = [];
      const a = owe(m0, K.bomb.hit * sc);
      if (a) asg.push(a);
      for (const m of tg.slice(1)) {
        const b = owe(m, K.bomb.splash * sc);
        if (b) asg.push(b);
      }
      if (asg.length) shot(asg, 0.17);
    } else {
      const a = owe(m0, (K[skill] as { hit: number }).hit * sc);
      shot([a ?? [m0, 0]], 0.17);
    }
    h.throwT = 0.4;
    h.throwAt = m0;
    G.castFx = { skill, t: 0, n: (G.castFx?.n ?? 0) + 1 };
    /* a burst in the skill's colour from her hand, big enough to read from the seat */
    for (let k = 0; k < 18; k++) {
      const a2 = (k / 18) * 6.28,
        sp = 60 + fr() * 50;
      addPart({ x: h.x, y: h.y - 12, vx: Math.cos(a2) * sp, vy: Math.sin(a2) * sp * 0.7, g: 0, life: 0.45, t: 0, c: "skill:" + skill, s: 2 });
    }
    G.casts[skill]++;
    if (bomb) G.bombs++;
    else G.stars++;
  }
  /* A skill's own effect as it lands. */
  function landed(s: { skill: Skill; jumps?: [Mob, number][]; x: number; y: number }) {
    const h = G.hero,
      K = T.skill;
    if (s.skill === "chain" && s.jumps) {
      let x = s.x,
        y = s.y;
      for (const [m, a] of s.jumps) {
        G.zaps.push({ x1: x, y1: y, x2: m.x, y2: m.y - 6, t: 0 });
        x = m.x;
        y = m.y - 6;
        if (m.state !== "dead") applyHit(m, a, false);
        else m.pend = Math.max(0, m.pend - a);
      }
    } else if (s.skill === "mend") {
      heal(K.mend.heal * HEAVY_SHARE);
      pop(h.x, h.y - 26, "+" + Math.round(K.mend.heal * HEAVY_SHARE), "heal", 32);
    } else if (s.skill === "frost") {
      G.slowT = K.frost.slow;
      for (let k = 0; k < 14; k++) addPart({ x: s.x, y: s.y, vx: (fr() - 0.5) * 120, vy: (fr() - 0.5) * 80, g: 0, life: 0.6, t: 0, c: "frost", s: 2 });
    } else if (s.skill === "ward") {
      G.ward = Math.min(2, G.ward + K.ward.block);
    }
  }
  function applyHit(m: Mob, a: number, big: boolean) {
    m.pend = Math.max(0, m.pend - a);
    m.hp -= a;
    m.hurtT = 0.18;
    /* DAMAGE NUMBERS ON THE MOBS (owner, 2026-11-29): a shuriken is 10 (a throw, three pulls of it, 30), whole numbers only */
    if (a > 0.001) pop(m.x + (fr() - 0.5) * 8, m.y - (m.type === "boss" ? 34 : 20), String(Math.max(1, Math.round(a * 30))), big ? "big" : "dmg", big ? 36 : 30, 0.9);
    const h = G.hero,
      d = Math.hypot(m.x - h.x, m.y - h.y) || 1;
    m.kx += ((m.x - h.x) / d) * (big ? 5 : 3);
    m.ky += ((m.y - h.y) / d) * (big ? 5 : 3);
    for (let k = 0; k < (big ? 14 : 7); k++) addPart({ x: m.x, y: m.y - 6, vx: (fr() - 0.5) * 90, vy: -fr() * 80, g: 160, life: 0.4 + fr() * 0.3, t: 0, c: k % 2 ? "white" : "gold", s: 1 });
    if (m.hp <= 0.01 && m.state !== "dead") {
      m.hp = 0;
      m.state = "dead";
      m.deadT = 0;
      m.atk = null;
      G.shake = Math.max(G.shake, m.type === "boss" ? 5 : 1.5);
      const col = "mob:" + (m.type === "boss" ? ZONES[G.floor.zi].mobs[0] : m.type);
      for (let k = 0; k < (m.type === "boss" ? 30 : 12); k++) {
        const a2 = fr() * 6.28,
          sp = 20 + fr() * 60;
        addPart({ x: m.x, y: m.y - 6, vx: Math.cos(a2) * sp, vy: Math.sin(a2) * sp - 20, g: 40, life: 0.5 + fr() * 0.4, t: 0, c: col, s: 2 });
      }
    }
  }
  function pop(x: number, y: number, txt: string, col: Pop["col"], size = 20, dur = 0.9) {
    G.pops.push({ x, y, txt, col, size, t: 0, dur });
  }
  function heroRoll(fx?: number, fy?: number) {
    // a tumble sideways, off the line of the attack; she can't be hit while she rolls
    const h = G.hero;
    h.rollT = 0.42;
    dust(h.x, h.y, 6, 18);
    if (fx != null && fy != null) {
      const d = Math.hypot(fx, fy) || 1,
        px = -fy / d,
        py = fx / d,
        sg = px * h.vx + py * h.vy >= 0 ? 1 : -1;
      h.vx += px * sg * 80;
      h.vy += py * sg * 80;
    }
  }
  function hurtHero(d: number, m: Mob | null, big = false) {
    const h = G.hero;
    /* THE SHIELD: every blow while it is up, for the pulls it lasts (tune.ts shieldPulls) */
    if (G.ward > 0) {
      G.blocks++;
      pop(h.x, h.y - 24, "BLOCK", "heal", big ? 40 : 28);
      G.shake = Math.max(G.shake, big ? 3 : 1);
      return;
    }
    /* A DASH (two pulls, H L): she rolls out of the next blow, whatever it is */
    if (G.two.dash > 0) {
      G.two.dash--;
      G.dodges++;
      heroRoll(m ? h.x - m.x : 1, m ? h.y - m.y : 0);
      pop(h.x, h.y - 24, "DODGE", "heal", big ? 40 : 28);
      /* and hits back (cast.ts CAST.dash) */
      queueHit("star", CAST.dash / T.skill.star.hit);
      return;
    }
    if (big) G.shake = Math.max(G.shake, 5);
    G.hp -= d;
    G.hits++;
    G.hitSeq++;
    h.hurtT = 0.3;
    G.hurtV = 0.32;
    G.shake = Math.max(G.shake, 2.2);
    if (m) {
      const dx = h.x - m.x,
        dy = h.y - m.y,
        dl = Math.hypot(dx, dy) || 1;
      h.vx += (dx / dl) * 45;
      h.vy += (dy / dl) * 45;
    }
    /* A plain hyphen and a whole number (owner, 2026-11-29: "a weird number's popping up ... A to
     * the 7th": the minus sign was saved garbled, and the font has no U+2212 anyway). */
    pop(h.x, h.y - 24, "-" + Math.max(1, Math.round(d)), "hurt", big ? 44 : 32);
    for (let k = 0; k < 6; k++) addPart({ x: h.x, y: h.y - 8, vx: (fr() - 0.5) * 70, vy: -fr() * 60, g: 140, life: 0.45, t: 0, c: "heart", s: 1 });
    G.minHp = Math.min(G.minHp, Math.max(0, G.hp));
    G.floorMin[G.fi] = Math.min(G.floorMin[G.fi], Math.max(0, G.hp));
    if (G.hp <= 0) ko();
  }
  function heal(n: number) {
    if (n <= 0) return;
    G.hp = Math.min(T.hpMax, G.hp + n);
    G.hpTrail = Math.max(G.hpTrail, G.hp);
  }
  function ko() {
    G.hp = 0;
    G.mode = "ko";
    G.stateT = 0;
    G.koN++;
    G.shots = [];
    G.queue = [];
    G.ward = 0;
    G.two.slots = [];
    G.two.dash = 0;
    G.two.mark = false;
    for (const m of G.mobs)
      if (m.state !== "enter" && m.state !== "dead") {
        m.state = "idle";
        m.atk = null;
      }
  }

  /* ================================================================
     SIMULATION STEP
     ================================================================ */
  function step(dt: number, inp: Input) {
    if (dt <= 0) return;
    G.t += dt;
    G.stateT += dt;
    // a rest interval on the monitor: she makes camp
    const over = G.mode === "over" || G.mode === "win";
    if (!over && inp.rest !== G.rest) {
      G.rest = inp.rest;
      if (G.rest) {
        G.shots = G.shots.filter((s) => s.kind !== "foe");
        title("REST", "Make camp", "", 2.6);
      } else {
        if (G.camp) G.camp.out = 0.01;
        title("ROW", "", "", 1.2);
      }
    }
    const work = working(),
      dm = work ? Math.max(0, inp.dm) : 0;
    if (!over) {
      G.meters += Math.max(0, inp.dm);
      if (inp.rowT != null) G.rowT = inp.rowT;
      else if (work) G.rowT += dt;
    }
    if (!over && (G.meters >= cfg.distance || inp.ended)) {
      G.meters = Math.min(G.meters, cfg.distance);
      const lapped = G.mode === "lap";
      G.mode = lapped ? "win" : "over";
      G.stateT = 0;
      G.result = lapped ? { win: true, early: G.lap?.bonus ?? 0 } : { win: false };
      if (lapped) {
        if (G.lap) G.lap.shown = LAP_LINES;
        confetti(70);
        G.shake = Math.max(G.shake, 1.2);
      }
    }
    const h = G.hero;
    h.throwT = Math.max(0, h.throwT - dt);
    h.hurtT = Math.max(0, h.hurtT - dt);
    h.rollT = Math.max(0, h.rollT - dt);
    G.wakeT = Math.max(0, G.wakeT - dt);
    G.throwCd = Math.max(0, G.throwCd - dt);
    G.slowT = Math.max(0, G.slowT - dt);
    for (const z of G.zaps) z.t += dt;
    G.zaps = G.zaps.filter((z) => z.t < 0.35);
    G.flash = Math.max(0, G.flash - dt);
    G.hurtV = Math.max(0, G.hurtV - dt);
    G.shake = Math.max(0, G.shake - dt * 8);
    G.fade = 0;
    G.fadeOut = Math.max(0, G.fadeOut - dt * 1.1);
    if (G.ttl) G.ttl.t += dt;
    if ((!G.ttl || G.ttl.t >= G.ttl.dur) && G.ttlQ.length) G.ttl = G.ttlQ.shift()!;
    if (G.castFx) {
      G.castFx.t += dt;
      if (G.castFx.t > 1.2) G.castFx = null;
    }
    G.hpTrail = G.hpTrail > G.hp ? Math.max(G.hp, G.hpTrail - dt * (G.hpTrail - G.hp > 12 ? 30 : 12)) : G.hp;
    const ox = h.x,
      oy = h.y;
    switch (G.mode) {
      case "travel":
        stepTravel(dt, dm);
        break;
      case "enter":
      case "fight":
        stepFight(dt);
        break;
      case "ko":
        stepKO(dt);
        break;
      case "lap":
        stepLap(dt, dm);
        break;
      default:
        h.vx *= 0.85;
        h.vy *= 0.85;
        moveHero(dt);
    }
    for (const m of G.mobs) if (m.state === "dead") m.deadT += dt;
    if (G.mode !== "enter" && G.mode !== "fight") G.mobs = G.mobs.filter((m) => m.state !== "dead" || m.deadT < 0.6);
    // camp in a rest when she is standing still
    if (G.rest && !G.camp && h.speed < 4 && (G.mode === "travel" || fighting()) && G.stateT > 0.3) G.camp = { x: h.x + 11, y: h.y + 2, t: 0, out: 0 };
    if (G.camp) {
      G.camp.t += dt;
      if (G.camp.out) {
        G.camp.out += dt;
        if (G.camp.out > 0.6) G.camp = null;
      } else if (!G.rest) G.camp.out = 0.01;
      else heal(T.restHeal * dt);
    }
    // facing & run cycle from real motion
    const md = Math.hypot(h.x - ox, h.y - oy);
    h.dist += md;
    h.speed = md / dt;
    if (h.throwT > 0 && h.throwAt) {
      const ax = h.throwAt.x - h.x,
        ay = h.throwAt.y - h.y;
      h.dir = Math.abs(ax) > Math.abs(ay) * 0.9 ? (ax < 0 ? "l" : "r") : ay < 0 ? "u" : "d";
    } else if (h.speed > 6) {
      const ax = Math.abs(h.vx),
        ay = Math.abs(h.vy),
        hz = h.dir === "l" || h.dir === "r" ? !(ay > ax * 1.5) : ax > ay * 1.5;
      if (hz) {
        if (ax > 3) h.dir = h.vx < 0 ? "l" : "r";
      } else h.dir = h.vy < 0 ? "u" : "d";
    }
    stepShots(dt);
    for (const p of G.parts) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.g || 0) * dt;
    }
    G.parts = G.parts.filter((p) => p.t < p.life);
    if (G.parts.length > 160) G.parts.splice(0, G.parts.length - 160);
    for (const p of G.pops) p.t += dt;
    G.pops = G.pops.filter((p) => p.t < p.dur);
    for (const o of G.orbs) {
      o.t += dt;
      if (o.t > 0.35) {
        const d = Math.hypot(h.x - o.x, h.y - 6 - o.y);
        if (d < 6) {
          o.got = true;
          heal(o.heal);
          pop(h.x, h.y - 26, "+" + Math.max(1, Math.round(o.heal)), "heal", 32);
        } else {
          o.mt = (o.mt || 0) + dt;
          const st = Math.min(d, (60 + o.mt * 280) * dt);
          o.x += ((h.x - o.x) / d) * st;
          o.y += ((h.y - 6 - o.y) / d) * st;
          o.z = Math.max(0, o.z - dt * 30);
        }
      } else {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.vz -= 260 * dt;
        o.z += o.vz * dt;
        if (o.z < 0) {
          o.z = 0;
          o.vz = -o.vz * 0.4;
        }
      }
    }
    G.orbs = G.orbs.filter((o) => !o.got);
    if (G.chest) {
      G.chest.t += dt;
      if (!G.chest.open && G.chest.t > 0.6) {
        G.chest.open = true;
        G.shake = Math.max(G.shake, 1.5);
        const need = T.hpMax - G.hp;
        for (let i = 0; i < 5; i++) G.orbs.push({ x: G.chest.x, y: G.chest.y - 4, z: 4, vx: (fr() - 0.5) * 70, vy: (fr() - 0.5) * 40, vz: 90 + fr() * 60, t: 0, heal: Math.max(1, need / 5) });
      }
    }
    if (G.boom) {
      G.boom.t += dt;
      if (G.boom.t > 0.55) G.boom = null;
    }
    for (const d of G.floor.doors.values()) d.closed += (d.want - d.closed) * Math.min(1, dt * 10);
    // a fight room stays dim until she is inside it; then it lights up, torch by torch
    for (const r of G.floor.rooms) {
      const on = r.seen && (r.kind === "ante" || r.kind === "side" || r.cleared || (r === G.room && G.mode !== "travel"));
      if (on) {
        r.lit = Math.min(1, r.lit + dt * 1.4);
        r.torches.forEach((t, i) => {
          if (r.lit > i * (0.8 / Math.max(1, r.torches.length)) + 0.05) t.lit = Math.min(1, t.lit + dt * 4);
        });
      }
    }
    const fl = G.floor,
      tx = Math.floor(h.x / TS),
      ty = Math.floor(h.y / TS);
    for (let y = ty - 3; y <= ty + 3; y++)
      for (let x = tx - 3; x <= tx + 3; x++) {
        if (x < 0 || y < 0 || x >= fl.mw || y >= fl.mh) continue;
        if ((x - tx) ** 2 + (y - ty) ** 2 <= 10) fl.seen[y * fl.mw + x] = 1;
      }
    const ri = tx >= 0 && ty >= 0 && tx < fl.mw && ty < fl.mh ? fl.room[ty * fl.mw + tx] : -1;
    G.inRoom = ri >= 0 ? fl.rooms[ri] : null;
  }
  function stepTravel(dt: number, dm: number) {
    const L = G.leg,
      h = G.hero;
    if (!L) return;
    if (G.rest) {
      // free stroll, stopping short of the next door
      const capM = L.toStairs ? L.meters * 0.8 : Math.min(L.meters, mOfS(L, L.doorS - 16));
      if (L.m < capM && !G.camp) L.m = Math.min(capM, L.m + (34 * dt * L.meters) / L.L);
    } else L.m = Math.min(L.meters, L.m + dm);
    const u = L.m / L.meters,
      s = sOfM(L, L.m),
      gs = (s - L.s) / dt;
    L.s = s;
    const [gx, gy, tx, ty] = legPos(L, s);
    if (G.wakeT > 0) {
      h.vx *= 0.8;
      h.vy *= 0.8;
    } else {
      steer(h, gx, gy, tx * gs, ty * gs, dt, 110, 320, 6);
      moveHero(dt);
    }
    if (L.arrive) {
      h.sink = Math.max(0, 1 - u / 0.06);
      G.fade = Math.max(G.fade, h.sink * 0.92);
    }
    if (L.toStairs) {
      /* STAIRS: SHE WALKS TO THEM, THEN GOES DOWN (owner, 2026-11-29: "I started going down the
       * steps before I was at the steps ... clipping through the floor"). The going down starts
       * only once she stands on the top step, whatever the meters say; she is drawn onto its
       * middle as she sinks. */
      const sx = (G.floor.stairs.x + 0.5) * TS,
        sy = (G.floor.stairs.y + 0.5) * TS,
        there = Math.hypot(h.x - sx, h.y - sy) < 7;
      if (G.descT > 0 || (there && u > 0.86)) G.descT += dt;
      const k = clamp(G.descT / T.descS, 0, 1);
      if (k > 0) {
        h.x = lerp(h.x, sx, Math.min(1, dt * 8));
        h.y = lerp(h.y, sy, Math.min(1, dt * 8));
        h.vx *= 0.7;
        h.vy *= 0.7;
      }
      h.sink = k;
      G.fade = Math.max(G.fade, k);
    }
    if (L.room && s >= L.doorS - 8 && !L.room.seen) reveal(L.room);
    if (L.m >= L.meters - 1e-6) {
      if (L.toStairs) {
        /* down once she has gone all the way down; a sped-up demo that outruns her is put on the
         * top step after two seconds */
        L.wait = (L.wait ?? 0) + dt;
        if (L.wait > 2 && G.descT === 0) {
          h.x = (G.floor.stairs.x + 0.5) * TS;
          h.y = (G.floor.stairs.y + 0.5) * TS;
          h.vx = h.vy = 0;
          G.descT = 0.001;
        }
        if (G.descT >= T.descS && G.fi + 1 < floors()) startFloor(G.fi + 1);
        return;
      }
      /* the meters are rowed, but she walks at most so fast (a sped-up demo outruns her): the room
       * starts when she is at its door, or after two seconds, put there */
      const end = L.pts[L.pts.length - 1];
      L.wait = (L.wait ?? 0) + dt;
      if (Math.hypot(h.x - end[0], h.y - end[1]) > 14 && L.wait < 2) return;
      if (Math.hypot(h.x - end[0], h.y - end[1]) > 14) {
        h.x = end[0];
        h.y = end[1];
        h.vx = h.vy = 0;
      }
      if (L.room) arrive(L.room);
    }
  }
  function arrive(r: Room) {
    // she has walked through the door: the doors shut, she drifts to a stop, the room lights, the mobs come in
    G.room = r;
    r.doors.forEach((d) => (d.want = 1));
    G.mode = "enter";
    G.stateT = 0;
    G.beat = 0;
    G.beatAcc = 0;
    spawnRoom(r);
  }
  function startLoop() {
    // the fighting loop begins exactly where she stands, at rest, and opens out over T.rampIn seconds
    const h = G.hero,
      r = G.room;
    h.lx = r.cx;
    h.ly = r.cy;
    h.rx = Math.max(2, r.w / 2 - 3.2) * TS;
    h.ry = Math.max(1.6, r.h / 2 - 3) * TS;
    const nx = (h.x - h.lx) / h.rx,
      ny = (h.y - h.ly) / h.ry;
    h.th = Math.atan2(ny, nx);
    h.rho0 = Math.max(0.2, Math.hypot(nx, ny));
    h.lb = 0;
    h.omK = 1;
    let mx = 0,
      my = 0,
      n = 0;
    for (const m of G.mobs)
      if (m.state !== "dead") {
        mx += m.x;
        my += m.y;
        n++;
      }
    const tx = -Math.sin(h.th) * h.rx,
      ty = Math.cos(h.th) * h.ry;
    h.sgn = n ? (tx * (h.x - mx / n) + ty * (h.y - my / n) >= 0 ? 1 : -1) : 1; // she sets off away from the crowd
  }
  function stepLoop(dt: number) {
    // she runs a wide, slowly breathing loop of the room; the mobs keep their distance around her
    const h = G.hero,
      want = G.rest ? 0 : 1;
    h.omK += (want - h.omK) * Math.min(1, dt * 1.3);
    h.lb = Math.min(1, h.lb + dt / T.rampIn);
    const e = h.lb * h.lb * (3 - 2 * h.lb);
    const rr = 0.8 + 0.2 * Math.sin(G.t * 0.31),
      rho = lerp(h.rho0, rr, e),
      R = Math.max(10, Math.sqrt((h.rx * h.rx + h.ry * h.ry) / 2) * rho);
    const sp = 40 * h.omK * e * (h.rollT > 0 ? 1.8 : 1),
      w = (h.sgn * sp) / R;
    h.th += w * dt;
    const c = Math.cos(h.th),
      s = Math.sin(h.th);
    steer(h, h.lx + h.rx * rho * c, h.ly + h.ry * rho * s, -h.rx * rho * s * w, h.ry * rho * c * w, dt, lerp(30, 100, e), lerp(90, 260, e), 4);
    moveHero(dt);
  }
  function stepFight(dt: number) {
    const r = G.room,
      h = G.hero;
    if (G.mode === "enter") {
      const k = Math.exp(-dt * 3.2);
      h.vx *= k;
      h.vy *= k;
      moveHero(dt);
    } else {
      stepLoop(dt);
      /* a knock or a roll never carries her out through the shut doors */
      h.x = clamp(h.x, (r.x + 0.5) * TS, (r.x + r.w - 0.5) * TS);
      h.y = clamp(h.y, (r.y + 0.9) * TS, (r.y + r.h - 0.1) * TS);
    }
    if (G.mode === "fight" && !G.rest) {
      G.beatAcc += dt;
      const bt = 60 / cfg.spmT;
      while (G.beatAcc >= bt) {
        G.beatAcc -= bt;
        G.beat++;
        onBeat();
      }
    }
    for (const m of G.mobs) stepMob(m, dt, r);
    if (G.mode === "enter" && G.stateT >= T.enterBeat && G.mobs.every((m) => m.state !== "enter")) {
      G.mode = "fight";
      G.stateT = 0;
      startLoop();
    }
    if (G.queue.length && G.throwCd <= 0 && !G.rest && targets().length) {
      const q = G.queue.shift()!;
      throwNow(q.s, q.sc);
      G.throwCd = 0.35;
    }
    if (G.mode === "fight" && G.mobs.every((m) => m.state === "dead") && !G.shots.some((s) => s.kind !== "foe")) roomCleared();
  }
  function onBeat() {
    if (G.slowT > 0 && G.beat % 2) return; // frost: the room attacks half as often
    for (const m of G.mobs) {
      if (m.state !== "idle" && m.state !== "move") continue;
      if (m.acts) continue; // the acting enemy strikes on its intent, on her pulls
      if ((G.beat + m.phase) % everyBeats(m.type) === 0) startAtk(m);
    }
  }
  function dodgeDraw(): boolean {
    // a shuffle bag: exactly one roll in every four attacks, in a random order
    if (!G.bag.length) {
      const n = Math.round(1 / T.dodge);
      G.bag = Array.from({ length: n }, (_, i) => i === 0);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [G.bag[i], G.bag[j]] = [G.bag[j], G.bag[i]];
      }
    }
    return G.bag.pop() as boolean;
  }
  function startAtk(m: Mob) {
    m.state = "tele";
    m.t = 0;
    m.n++;
    m.atk = { dur: T.tele[m.type], dodge: dodgeDraw(), dmg: T.hit[m.type] * dmgScale(), rolled: false, done: false };
  }
  function fireAt(m: Mob, spd: number, A: Attack, spread: number) {
    // aim where she will be when it arrives
    const h = G.hero;
    let ax = h.x,
      ay = h.y - 8;
    for (let k = 0; k < 2; k++) {
      const tf = Math.hypot(ax - m.x, ay - (m.y - 8)) / spd;
      ax = h.x + h.vx * tf * 0.9;
      ay = h.y - 8 + h.vy * tf * 0.9;
    }
    const a = Math.atan2(ay - (m.y - 8), ax - m.x) + (spread || 0);
    const range = Math.hypot(ax - m.x, ay - (m.y - 8)) * 1.7 + 30;
    G.shots.push({ kind: "foe", type: m.type, x: m.x, y: m.y - 8, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, t: 0, life: range / spd, atk: A, m });
  }
  function strike(m: Mob, A: Attack) {
    // a lunge reached her
    A.done = true;
    if (G.mode !== "fight") return;
    if (G.hero.rollT > 0) {
      G.dodges++;
      return;
    }
    hurtHero(A.dmg, m);
    if (m.type === "boss" || m.type === "crab") {
      G.shake = Math.max(G.shake, m.type === "boss" ? 3 : 1);
      dust(m.x, m.y, m.type === "boss" ? 14 : 6, m.type === "boss" ? 40 : 20);
    }
  }
  function stepMob(m: Mob, dt: number, r: Room) {
    if (m.state === "dead") return;
    m.hurtT = Math.max(0, m.hurtT - dt);
    m.anim += dt;
    if (m.state === "enter") {
      m.t += dt;
      if (m.type === "boss") {
        if (m.t > 0 && m.t < 1.7) G.shake = Math.max(G.shake, 1.2);
        if (!m.landed && m.t >= 2.0) {
          m.landed = true;
          G.shake = 6;
          G.flash = 0.15;
          dust(m.x, m.y, 26, 40);
        }
        if (m.t > 0 && m.t < 2.0 && fr() < dt * 14) addPart({ x: m.x + (fr() - 0.5) * 180, y: m.y - 140, vx: 0, vy: 40, g: 300, life: 0.6, t: 0, c: "wallLight", s: 1 });
      } else if (m.type === "crab" && !m.landed && m.t >= 1.2) {
        m.landed = true;
        G.shake = Math.max(G.shake, 1.5);
        dust(m.x, m.y, 10, 22);
      } else if (m.type === "eel" && !m.landed && m.t >= 0.6) {
        m.landed = true;
        splash(m.x, m.y);
      } else if (m.type === "rat" && !m.landed && m.t >= 0.5) {
        m.landed = true;
        dust(m.x, m.y, 6, 14);
      }
      if (m.t >= ENTER[m.type]) {
        m.state = "idle";
        m.t = 0;
      }
      return;
    }
    const h = G.hero,
      D = MOBDEF[m.type],
      dx = h.x - m.x,
      dy = h.y - m.y,
      dist = Math.hypot(dx, dy) || 1,
      ux = dx / dist,
      uy = dy / dist;
    let tvx = 0,
      tvy = 0,
      free = false;
    const calm = G.rest || G.mode === "ko" || G.mode === "enter";
    if (calm && m.state !== "idle" && m.state !== "move") {
      m.state = "idle";
      m.atk = null;
    }
    if (m.state === "lunge" && m.atk) {
      // a committed dash along the line it picked, bending a little toward her
      const A = m.atk;
      m.t += dt;
      const k = Math.min(1, dt * 5);
      A.ux = lerp(A.ux ?? ux, ux, k);
      A.uy = lerp(A.uy ?? uy, uy, k);
      const n = Math.hypot(A.ux, A.uy) || 1;
      A.ux /= n;
      A.uy /= n;
      m.vx = A.ux * (D.lunge ?? 200);
      m.vy = A.uy * (D.lunge ?? 200);
      free = true;
      if (dist < (D.reach ?? 11)) {
        if (!A.done) strike(m, A);
        m.state = "back";
        m.t = 0;
        m.vx *= -0.4;
        m.vy *= -0.4;
      } else if (m.t >= 0.45) {
        if (!A.done) {
          A.done = true;
          G.dodges++;
        }
        m.state = "back";
        m.t = 0;
      }
    } else if (m.state === "back") {
      // backs off to its ring
      m.t += dt;
      tvx = -ux * D.spd * 1.4;
      tvy = -uy * D.spd * 1.4;
      if (m.t > 0.55 || dist > D.pref) m.state = "idle";
    } else if (m.state === "tele" && m.atk) {
      // stops, winds up, then goes
      m.t += dt;
      const A = m.atk;
      if (m.t >= A.dur && A.intent) {
        /* THE INTENT LANDS: it was owed on the pull that filled it, so it lands whatever her
         * footwork; only the shield stops it. The lunge after is for the eye. */
        A.done = true;
        if (G.mode === "fight") {
          hurtHero(A.dmg, m, A.intent === "slam");
          if (A.intent === "slam") dust(h.x, h.y, 18, 44);
        }
        A.ux = ux;
        A.uy = uy;
        m.state = "lunge";
        m.t = 0;
      } else if (m.t >= A.dur) {
        if (D.melee && !(m.type === "boss" && m.n % 2 === 0)) {
          const lead = 0.12;
          const ax = h.x + h.vx * lead - m.x,
            ay = h.y + h.vy * lead - m.y,
            n = Math.hypot(ax, ay) || 1;
          A.ux = ax / n;
          A.uy = ay / n;
          if (A.dodge && !A.rolled) {
            A.rolled = true;
            heroRoll(A.ux, A.uy);
          }
          m.state = "lunge";
          m.t = 0;
        } else {
          const spd = D.shot ?? 110;
          if (m.type === "boss") {
            fireAt(m, spd, A, 0);
            fireAt(m, spd, { dur: 0, dodge: false, dmg: A.dmg * 0.5, rolled: false, done: false, side: true }, 0.42);
            fireAt(m, spd, { dur: 0, dodge: false, dmg: A.dmg * 0.5, rolled: false, done: false, side: true }, -0.42);
            G.shake = Math.max(G.shake, 2);
          } else fireAt(m, spd, A, 0);
          m.kx -= ux * 2;
          m.ky -= uy * 2;
          m.state = "back";
          m.t = 0.25;
        }
      }
    } else if (!calm) {
      // hold the ring: close in if far, ease out if near, drift around her, keep up with her
      const err = dist - D.pref,
        rad = clamp(err * 2.4, -D.spd, D.spd * 1.25);
      tvx = ux * rad;
      tvy = uy * rad;
      const tg = D.spd * 0.42 * m.str;
      tvx += -uy * tg;
      tvy += ux * tg;
      tvx += h.vx * 0.7;
      tvy += h.vy * 0.7;
    }
    if (!free) {
      if (dist < 32) {
        tvx -= ux * 120;
        tvy -= uy * 120;
      }
      for (const o of G.mobs) {
        if (o === m || o.state === "dead" || o.state === "enter") continue;
        const ox = m.x - o.x,
          oy = m.y - o.y,
          od = Math.hypot(ox, oy),
          rad = m.type === "boss" || o.type === "boss" ? 46 : 32; // room between mobs, so each one reads on its own
        if (od > 0.01 && od < rad) {
          tvx += (ox / od) * 120 * (1 - od / rad);
          tvy += (oy / od) * 120 * (1 - od / rad);
        }
      }
      if (m.state === "tele") {
        tvx *= 0.1;
        tvy *= 0.1;
      }
      let ax = tvx - m.vx,
        ay = tvy - m.vy;
      const al = Math.hypot(ax, ay),
        am = D.acc * dt;
      if (al > am) {
        ax *= am / al;
        ay *= am / al;
      }
      m.vx += ax;
      m.vy += ay;
    }
    m.x += m.vx * dt + m.kx;
    m.y += m.vy * dt + m.ky;
    m.kx *= 0.6;
    m.ky *= 0.6;
    m.face = dx < 0 ? -1 : 1;
    if (m.state === "idle" || m.state === "move") m.state = Math.hypot(m.vx, m.vy) > 6 ? "move" : "idle";
    m.x = clamp(m.x, (r.x + 0.5) * TS, (r.x + r.w - 0.5) * TS);
    m.y = clamp(m.y, (r.y + 0.9) * TS, (r.y + r.h - 0.15) * TS);
  }
  function stepShots(dt: number) {
    const h = G.hero;
    for (const s of G.shots) {
      if (s.kind !== "foe") {
        if (s.delay > 0) {
          s.delay -= dt;
          s.x = h.x + (h.dir === "l" ? -4 : 4);
          s.y = h.y - 18;
          if (s.delay <= 0) {
            s.sx = s.x;
            s.sy = s.y;
          }
          continue;
        }
        s.t += dt;
        if (s.kind === "star") {
          const [m, a] = s.asg[0];
          const tx = m.x,
            ty = m.y - (m.type === "boss" ? 14 : 6);
          const d = Math.hypot(tx - s.x, ty - s.y),
            st = s.spd * dt;
          if (d <= st + 2) {
            for (const [mm, aa] of s.asg) {
              if (mm.state !== "dead") applyHit(mm, aa, mm !== m || s.skill === "spear");
              else mm.pend = Math.max(0, mm.pend - aa);
            }
            void a;
            s.done = true;
            landed(s);
          } else {
            s.x += ((tx - s.x) / d) * st;
            s.y += ((ty - s.y) / d) * st;
          }
        } else {
          const [m] = s.asg[0];
          const f = clamp(s.t / s.dur, 0, 1);
          s.tx = m.x;
          s.ty = m.y;
          s.x = lerp(s.sx, s.tx, f);
          s.y = lerp(s.sy, s.ty, f) - Math.sin(f * Math.PI) * 36;
          if (f >= 1) {
            for (const [mm, a] of s.asg) if (mm.state !== "dead") applyHit(mm, a, true);
            s.done = true;
            G.shake = Math.max(G.shake, 5);
            G.flash = 0.08;
            G.boom = { x: s.tx, y: s.ty, t: 0 };
            for (let k = 0; k < 30; k++) {
              const a2 = fr() * 6.28,
                sp = 30 + fr() * 100;
              addPart({ x: s.tx, y: s.ty - 4, vx: Math.cos(a2) * sp, vy: Math.sin(a2) * sp * 0.6, g: 20, life: 0.5 + fr() * 0.3, t: 0, c: k % 3 ? "fire" : "yellow", s: 2 });
            }
          }
        }
      } else {
        // a real projectile: it flies straight, and it hurts only if it reaches her
        s.t += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const A = s.atk,
          d = Math.hypot(h.x - s.x, h.y - 8 - s.y);
        if (A.dodge && !A.rolled && d < 30 && G.mode === "fight") {
          A.rolled = true;
          heroRoll(s.vx, s.vy);
        }
        if (d < 7 && G.mode === "fight") {
          if (h.rollT > 0) {
            if (!A.done) {
              A.done = true;
              if (!A.side) G.dodges++;
            }
          } else {
            A.done = true;
            hurtHero(A.dmg, s.m);
            s.done = true;
            splat(s);
            continue;
          }
        }
        if (s.t >= s.life || !walkPx(s.x, s.y + 8)) {
          if (!A.done && !A.side) G.dodges++;
          A.done = true;
          s.done = true;
          splat(s);
        }
      }
    }
    G.shots = G.shots.filter((s) => !s.done);
  }
  function splat(s: { x: number; y: number; type: Foe }) {
    for (let k = 0; k < 6; k++) addPart({ x: s.x, y: s.y, vx: (fr() - 0.5) * 50, vy: (fr() - 0.5) * 50, g: 60, life: 0.35, t: 0, c: "shot:" + s.type, s: 1 });
  }
  function roomCleared() {
    const r = G.room,
      spec = r.spec as RoomSpec,
      h = G.hero;
    r.cleared = true;
    r.doors.forEach((d) => (d.want = 0));
    G.shots = G.shots.filter((s) => s.kind !== "foe");
    let lastM = G.mobs[0];
    for (const m of G.mobs) if (m.deadT <= lastM.deadT) lastM = m;
    const lx = lastM ? lastM.x : h.x,
      ly = lastM ? lastM.y : h.y;
    G.two.slots = [];
    /* two pulls: no heart from a cleared room and no chest of them after a boss; health comes back at
     * a camp only (owner, 2026-11-30: "I need to be in danger a little more") */
    if (spec.kind === "boss") {
      G.floorEnd[G.fi] = Math.round(G.hp);
      G.floor.stairs.open = 1;
      if (!twoPull()) G.chest = { x: lx, y: ly + 4, t: 0, open: false };
    } else if (!twoPull()) G.orbs.push({ x: lx, y: ly, z: 2, vx: 0, vy: 10, vz: 80, t: 0, heal: T.clearHeal });
    G.idx++;
    if (G.idx >= G.rooms.length) {
      const left = cfg.distance - G.meters;
      G.stateT = 0;
      if (left > 3) {
        G.mode = "lap";
        G.lap = { t: 0, at: G.meters, bonus: Math.round(left), ang: Math.atan2(h.y - r.cy, h.x - r.cx), shown: 0, nextT: 1.6, v: 500 / target(), confT: 0 };
        confetti(40);
      } else {
        G.mode = "win";
        G.result = { win: true, early: 0 };
        confetti(60);
      }
      return;
    }
    if (spec.kind === "boss") beginLeg(stairM(), true);
    else {
      beginLeg(legM(), false);
      const nx = G.rooms[G.idx];
      if (nx.kind === "boss") title("FLOOR " + (G.fi + 1), "Boss ahead", "", 3.0);
      announceHeavy();
    }
  }
  /* Confetti over her: the clear, and the row's end. */
  function confetti(n: number) {
    const h = G.hero,
      cs = ["gold", "heart", "skill:ward", "yellow", "white", "skill:star"];
    for (let k = 0; k < n; k++) addPart({ x: h.x + (fr() - 0.5) * 120, y: h.y - 40 - fr() * 60, vx: (fr() - 0.5) * 40, vy: -20 - fr() * 40, g: 60 + fr() * 40, life: 1.4 + fr() * 1.2, t: 0, c: cs[k % cs.length], s: k % 3 ? 1 : 2 });
  }
  /* THE LAP: round the boss room's middle, as fast as the meters come (the hallways' 10 px a
   * meter), the summary lines paced so the last lands about two seconds before the row's end. */
  function stepLap(dt: number, dm: number) {
    const L = G.lap,
      h = G.hero,
      r = G.room;
    if (!L) return;
    L.t += dt;
    if (dt > 0) L.v += (dm / dt - L.v) * Math.min(1, dt * 0.8);
    const rx = Math.max(TS * 1.5, (r.w / 2 - 2) * TS),
      ry = Math.max(TS * 1.2, (r.h / 2 - 2.2) * TS);
    L.ang += (dm * 10) / Math.max(20, (rx + ry) / 2);
    const tx = r.cx + Math.cos(L.ang) * rx,
      ty = r.cy + TS * 0.4 + Math.sin(L.ang) * ry;
    /* eased onto the ring from wherever the boss fell */
    const k = Math.min(1, dt * 4);
    const nx = h.x + (tx - h.x) * k,
      ny = h.y + (ty - h.y) * k;
    h.vx = (nx - h.x) / dt;
    h.vy = (ny - h.y) / dt;
    h.x = nx;
    h.y = ny;
    const secsLeft = (cfg.distance - G.meters) / Math.max(1, L.v);
    while (L.shown < LAP_LINES && L.t >= L.nextT) {
      L.shown++;
      const n = LAP_LINES - L.shown;
      L.nextT = secsLeft < 4 ? L.t : L.t + Math.min(2.2, Math.max(0, (secsLeft - 2) / (n + 1)));
    }
    if (secsLeft < 4 && L.t > 0.4) L.shown = LAP_LINES;
    L.confT += dt;
    if (L.confT > 0.5) {
      L.confT = 0;
      confetti(4);
    }
  }
  function stepKO(dt: number) {
    const h = G.hero;
    h.vx *= 0.85;
    h.vy *= 0.85;
    moveHero(dt);
    for (const m of G.mobs) stepMob(m, dt, G.room);
    G.fade = clamp((G.stateT - 1.1) / 0.9, 0, 1);
    if (G.stateT >= 2.3) {
      /* DEATH RESETS THE RUN (owner, 2026-11-29: "Knocked out, back to camp ... We want to reset
       * the whole run ... You're back to your single skill. You're back to no items. You can have
       * a full health HP bar, but you got to clear it again"): floor 1, room 1, the skills back to
       * floor 1's, the shield down, full health. The row's meters, clock and counts carry on. */
      G.idx = 0;
      G.chest = null;
      G.camp = null;
      startFloor(0);
      G.wakeT = 0.9;
      G.fadeOut = 1;
      G.ttlQ = [];
      title("KNOCKED OUT", "Back to floor 1", "", 3.4, "ko");
      titleNext("FLOOR 1", ZONES[0].n, "", 3.0);
    }
  }
  function dust(x: number, y: number, n: number, sp: number) {
    for (let k = 0; k < n; k++) {
      const a = fr() * 6.28;
      addPart({ x, y, vx: Math.cos(a) * sp * (0.5 + fr()), vy: Math.sin(a) * sp * 0.4 * (0.5 + fr()), g: -10, life: 0.5 + fr() * 0.3, t: 0, c: "floorHi", s: k % 3 ? 1 : 2 });
    }
  }
  function splash(x: number, y: number) {
    for (let k = 0; k < 10; k++) addPart({ x: x + (fr() - 0.5) * 8, y, vx: (fr() - 0.5) * 40, vy: -40 - fr() * 50, g: 220, life: 0.5, t: 0, c: "waterHi", s: 1 });
  }
  function heroPose(): { pose: Pose; f: number; dir: Dir } {
    const h = G.hero;
    let pose: Pose = "idle",
      f = 0;
    const sp = h.speed;
    if (G.mode === "ko") pose = G.stateT < 0.4 ? "hurt" : "fall";
    else if (G.wakeT > 0) pose = "sit";
    else if (h.rollT > 0) {
      pose = "roll";
      f = Math.min(3, Math.floor((1 - h.rollT / 0.42) * 4));
    } else if (h.hurtT > 0) pose = "hurt";
    else if (h.throwT > 0) pose = h.throwT > 0.23 ? "wind" : "throw";
    else if (G.camp && !G.camp.out && G.rest && sp < 6) pose = "sit";
    else if (sp > 26) {
      pose = "run";
      f = Math.floor(h.dist / 7) % 4;
    } else if (sp > 5) {
      pose = "walk";
      f = Math.floor(h.dist / 5) % 4;
    } else f = G.t % 3.7 < 0.13 ? 2 : G.t % 1.6 < 0.55 ? 1 : 0;
    let dir: Dir = pose === "sit" || pose === "fall" || h.sink > 0 ? "d" : h.dir;
    if (pose === "roll") dir = h.vx < 0 ? "l" : "r";
    return { pose, f, dir };
  }
  function route(ahead: number, stepPx: number) {
    const out: { x: number; y: number; k: number }[] = [];
    const Lg = G.leg;
    if (G.mode !== "travel" || !Lg || Lg.toStairs) return out;
    const s0 = sOfM(Lg, Lg.m),
      ph = (G.t * 30) % stepPx,
      ci = Lg.ci;
    for (let s = s0 + stepPx - ph; s < Math.min(Lg.L, s0 + ahead); s += stepPx) {
      const [x, y] = legPos(Lg, s);
      out.push({ x, y, k: 0.2 + (1 - (s - s0) / ahead) * 0.7 });
    }
    Lg.ci = ci;
    return out;
  }
  /* This floor's rooms before the boss, and which of the floor's rooms (boss last) she is on. */
  function floorRooms() {
    const first = G.rooms.findIndex((r) => r.floor === G.fi);
    const n = G.rooms.filter((r) => r.floor === G.fi).length - 1;
    return { n, k: G.idx - first };
  }
  /* What the next room costs to reach: meters left of the walk. */
  function legLeft() {
    const L = G.leg;
    return G.mode === "travel" && L ? { m: Math.max(0, L.meters - L.m), stairs: L.toStairs } : null;
  }
  /* MULTIPLAYER, LATER (owner, 2026-11-28: up to 4 rowers in a Row Club lobby, each "doing their own
   * thing" in the same dungeon). The floors come from fixed seeds and the run from `seed`, so four
   * crawlers made with one seed walk the same dungeon; this is what one of them would send the
   * others: small, plain JSON. */
  function snapshot() {
    return { seed: G.seed, mode: G.mode, meters: Math.round(G.meters), floor: G.fi, room: G.idx, rooms: G.rooms.length, hp: Math.round(G.hp), ko: G.koN, casts: { ...G.casts }, x: Math.round(G.hero.x), y: Math.round(G.hero.y), dir: G.hero.dir };
  }
  newGame(seed);
  return {
    get G() {
      return G;
    },
    cfg,
    target,
    step,
    stroke,
    newGame,
    fighting,
    heroPose,
    route,
    floorRooms,
    legLeft,
    heavy,
    twoPull,
    known,
    snapshot,
  };
}
export type Snapshot = ReturnType<Crawler["snapshot"]>;

/* The type a mob draws as: a boss wears its floor's first mob. */
export const bossBase = (zi: number): MobType => ZONES[zi].mobs[0];
