import { T, actOf, paceFor } from "../crawler/tune";
import { prng } from "./rng";

/* TELEMETRY, IN THE APP (owner, 2026-12-01, by voice, of the prototype page the phone opened in
 * its browser: "In the app, never out to a website"; "too much stuff on the screen ... too many
 * things to keep track of"; Bug Juice and Telemetry are "the same thing, different skin"). The
 * mining game of .claude/arcade-art/telemetry-prototype.html, cut down to what reads from the seat:
 *
 *  - TWO CRYSTALS: Static (tier I, cyan, near home) and Prism (tier II, violet, far out). The tiers
 *    stay: a Prism needs the Prism drill. The fields are big and far apart.
 *  - NO PVP. Other ships mine beside you and nobody attacks anybody. They stay near you, so you see
 *    your ship against theirs.
 *  - THE SHIP is what you care about: faster, more drills (two crystals at once, then three), the
 *    Prism drill. Upgrades are bought with what you bring home and carry over (teleHangar.ts).
 *  - FOUR PULLS, read by pace against the rower's target in the crawler's bands (crawler/tune.ts):
 *      NEUTRAL  slower than the light band: off the gas; the ship coasts and slows.
 *      LIGHT    the light band: the gas. The ship picks its own crystal and sails to it; on a
 *               crystal, each drill takes one bite.
 *      HEAVY    the heavy band: as LIGHT, harder: two bites a drill, a bigger push.
 *      SUPER    past the heavy band (was HEAVY+): three bites a drill, the biggest push.
 *    Rowing harder is never worse than rowing at target.
 *
 * The rules only: plain TypeScript, no React, no clock of its own, one seed for the same world
 * every time. Stepped by the screen per pull (`stroke`, `pull`) and per tick (`step`). Drawn by
 * TelemetryScreen.tsx. */

export type Pull = "neutral" | "light" | "heavy" | "super";
export const PULLS: Pull[] = ["neutral", "light", "heavy", "super"];
export const PULL_NAME: Record<Pull, string> = { neutral: "NEUTRAL", light: "LIGHT", heavy: "HEAVY", super: "SUPER" };

/* SUPER AGAINST THE CRAWLER'S HEAVY BAND (as Bug Juice's HEAVY+): the heavy band is open-ended out
 * of the box (−3 to −60), so SUPER starts SUPER_GAP seconds past its slow end; when Game tuning
 * gives it a near fast end, SUPER is anything faster than that end. */
const SUPER_GAP = 3;
const OPEN_BAND = 8;
export function superEdge(): number {
  const h = T.band.heavy;
  return h.slow - h.fast > OPEN_BAND ? h.slow - SUPER_GAP : h.fast - 1;
}

/* What a pull of `pace` (s/500 m) is against `target`. */
export function pullOf(pace: number, target: number): Pull {
  const off = Math.floor(pace + 1e-9) - target;
  if (off <= superEdge()) return "super";
  const a = actOf(pace, target, 1);
  return a === "ward" ? "heavy" : a === "star" ? "light" : "neutral";
}

/* A pace that reads as `p` (the playtest's presses). */
export function paceOfPull(p: Pull, target: number): number {
  if (p === "super") return target + superEdge() - 1;
  const pace = paceFor(p === "heavy" ? "ward" : p === "light" ? "star" : "none", target);
  if (p === "heavy" && Math.floor(pace) - target <= superEdge()) return target + superEdge() + 1;
  return pace;
}

/* What a pull is worth: bites a drill takes on a crystal, and the push it gives under way. */
const BITES: Record<Pull, number> = { neutral: 0, light: 1, heavy: 2, super: 3 };
const PUSH: Record<Pull, number> = { neutral: 0, light: 1, heavy: 1.4, super: 2 };

/* THE TWO CRYSTALS. `amt` pieces in a full crystal, `work` bites a piece, `regrow` seconds from
 * empty to full again. */
export type Kind = "static" | "prism";
export const KINDS: Kind[] = ["static", "prism"];
export const KIND: Record<Kind, { name: string; tier: 1 | 2; color: string; amt: number; work: number; regrow: number }> = {
  static: { name: "Static", tier: 1, color: "#2EF2FF", amt: 6, work: 1, regrow: 45 },
  prism: { name: "Prism", tier: 2, color: "#C77DFF", amt: 4, work: 3, regrow: 90 },
};

/* THE SHIP'S LEVELS. engine 1–5 (speed), drills 1–3 (crystals at once), deep 0–1 (the Prism drill). */
export type Levels = { engine: number; drills: number; deep: number };
export const LEVEL_MAX: Levels = { engine: 5, drills: 3, deep: 1 };

/* THE WORLD, in world units, home at (0, 0). Static fields ring home; Prism fields lie far out. */
export const FIELD_R = { static: 4, prism: 4.5 };
const STATIC_FIELDS = 7;
const PRISM_FIELDS = 4;
const STATIC_RING: [number, number] = [11, 24];
const PRISM_RING: [number, number] = [32, 42];
/* how far a drill reaches from the ship, and how near counts as arrived */
export const DRILL_R = 3.4;
const ARRIVE = 1.3;
/* THE MOVE: a pull adds KICK × its push to the speed, up to TOP; the speed halves every HALF
 * seconds without one. The engine raises both. */
const KICK0 = 1.0;
const KICK_UP = 0.25;
const TOP0 = 2.4;
const TOP_UP = 0.6;
const HALF = 1.6;
/* the other ships keep within this of you, so you see them */
const NEAR_YOU = 13;

export type Field = { id: number; kind: Kind; x: number; y: number };
export type Crystal = { id: number; kind: Kind; field: number; x: number; y: number; amt: number; work: number; regrowT: number; hurtT: number; ph: number };
export type Ship = {
  id: number;
  me: boolean;
  name: string;
  hull: string;
  lv: Levels;
  x: number;
  y: number;
  v: number;
  /* the way it faces, in world radians */
  head: number;
  aim: { x: number; y: number } | null;
  /* the crystal it is sailing to */
  goal: number | null;
  /* the crystals its drills are in */
  drills: number[];
  haul: Record<Kind, number>;
  biteT: number;
  /* the other ships' own rowing */
  nextPull: number;
};
export type Pop = { id: number; kind: Kind; x: number; y: number; t: number };

export type TelemetryCfg = { seed: number; lv: Levels; target: number };
export type TelemetryState = {
  t: number;
  fields: Field[];
  crystals: Crystal[];
  ships: Ship[];
  me: Ship;
  pops: Pop[];
  /* the last pull, for the one big word */
  last: { pull: Pull; t: number } | null;
  pulls: Record<Pull, number>;
};

export type Telemetry = {
  cfg: TelemetryCfg;
  S: TelemetryState;
  stroke: (pace: number) => Pull;
  pull: (p: Pull) => void;
  step: (dt: number) => void;
  canMine: (s: Ship, c: Crystal) => boolean;
};

/* THE OTHERS: no fights, only ships to measure yours against. Each its own fit. */
const OTHERS: { name: string; hull: string; lv: Levels; spm: number; mix: number }[] = [
  { name: "JUNO", hull: "#5CA8FF", lv: { engine: 3, drills: 2, deep: 1 }, spm: 26, mix: 0.3 },
  { name: "KAI", hull: "#FF9F1C", lv: { engine: 1, drills: 1, deep: 0 }, spm: 22, mix: 0.1 },
  { name: "ODA", hull: "#FF5C8A", lv: { engine: 2, drills: 3, deep: 0 }, spm: 24, mix: 0.2 },
];

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const clampLv = (lv: Levels): Levels => ({
  engine: Math.max(1, Math.min(LEVEL_MAX.engine, Math.round(lv.engine) || 1)),
  drills: Math.max(1, Math.min(LEVEL_MAX.drills, Math.round(lv.drills) || 1)),
  deep: Math.max(0, Math.min(LEVEL_MAX.deep, Math.round(lv.deep) || 0)),
});

export function createTelemetry(cfg: TelemetryCfg): Telemetry {
  const rnd = prng(cfg.seed);
  let ids = 1;
  const fields: Field[] = [];
  const crystals: Crystal[] = [];

  const lay = (kind: Kind, n: number, ring: [number, number], per: [number, number]) => {
    const turn = rnd() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.5;
      const r = ring[0] + rnd() * (ring[1] - ring[0]);
      const f: Field = { id: ids++, kind, x: Math.cos(a) * r, y: Math.sin(a) * r };
      fields.push(f);
      const count = per[0] + Math.floor(rnd() * (per[1] - per[0] + 1));
      const placed: { x: number; y: number }[] = [];
      for (let k = 0; k < 60 && placed.length < count; k++) {
        const ca = rnd() * Math.PI * 2;
        const cr = Math.sqrt(rnd()) * FIELD_R[kind];
        const p = { x: f.x + Math.cos(ca) * cr, y: f.y + Math.sin(ca) * cr };
        if (placed.some((q) => dist(p, q) < 1.6)) continue;
        placed.push(p);
        crystals.push({ id: ids++, kind, field: f.id, x: p.x, y: p.y, amt: KIND[kind].amt, work: 0, regrowT: 0, hurtT: 0, ph: rnd() * 6 });
      }
    }
  };
  lay("static", STATIC_FIELDS, STATIC_RING, [6, 8]);
  lay("prism", PRISM_FIELDS, PRISM_RING, [4, 6]);

  const mkShip = (me: boolean, name: string, hull: string, lv: Levels, i: number, spm: number): Ship => {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    return { id: ids++, me, name, hull, lv: clampLv(lv), x: me ? 0 : Math.cos(a) * 1.8, y: me ? 0 : Math.sin(a) * 1.8, v: 0, head: a, aim: null, goal: null, drills: [], haul: { static: 0, prism: 0 }, biteT: 0, nextPull: me ? 0 : 0.5 + rnd() * (60 / spm) };
  };
  const me = mkShip(true, "YOU", "#FFE14D", cfg.lv, 0, 24);
  const ships: Ship[] = [me, ...OTHERS.map((o, i) => mkShip(false, o.name, o.hull, o.lv, i + 1, o.spm))];

  const S: TelemetryState = { t: 0, fields, crystals, ships, me, pops: [], last: null, pulls: { neutral: 0, light: 0, heavy: 0, super: 0 } };

  const canMine = (s: Ship, c: Crystal) => KIND[c.kind].tier <= 1 + s.lv.deep;
  const byId = (id: number | null) => (id == null ? undefined : crystals.find((c) => c.id === id));
  /* a crystal another ship is drilling or sailing to is theirs: nobody fights over it */
  const takenBy = (c: Crystal, s: Ship) => ships.some((o) => o !== s && (o.drills.includes(c.id) || o.goal === c.id));
  const free = (s: Ship, c: Crystal) => c.amt > 0 && canMine(s, c) && !takenBy(c, s);

  /* WHERE A SHIP SAILS: the best crystal by worth over distance. Prism is worth more. The others
   * look only near you, so they stay in sight. */
  const pickGoal = (s: Ship) => {
    let best: Crystal | null = null;
    let bv = -Infinity;
    for (const c of crystals) {
      if (!free(s, c)) continue;
      if (!s.me && dist(c, me) > NEAR_YOU) continue;
      const w = c.kind === "prism" ? 2.2 : 1;
      const v = w / (dist(c, s) + 3);
      if (v > bv) (bv = v), (best = c);
    }
    s.goal = best ? best.id : null;
    s.aim = best ? { x: best.x, y: best.y } : s.me ? null : { x: me.x + Math.cos(s.id) * 4, y: me.y + Math.sin(s.id) * 4 };
  };

  /* Drills go into free crystals in reach, nearest first, up to the ship's drills. */
  const attach = (s: Ship) => {
    s.drills = s.drills.filter((id) => {
      const c = byId(id);
      return !!c && c.amt > 0 && dist(c, s) <= DRILL_R;
    });
    if (s.drills.length >= s.lv.drills) return;
    const near = crystals
      .filter((c) => !s.drills.includes(c.id) && free(s, c) && dist(c, s) <= DRILL_R)
      .sort((a, b) => dist(a, s) - dist(b, s));
    for (const c of near) {
      if (s.drills.length >= s.lv.drills) break;
      s.drills.push(c.id);
    }
  };

  const shipPull = (s: Ship, p: Pull) => {
    if (p === "neutral") return;
    if (s.drills.length) {
      s.biteT = 0.35;
      for (const id of s.drills) {
        const c = byId(id);
        if (!c || c.amt <= 0) continue;
        c.work += BITES[p];
        c.hurtT = 0.3;
        const need = KIND[c.kind].work;
        while (c.work >= need && c.amt > 0) {
          c.work -= need;
          c.amt--;
          s.haul[c.kind]++;
          if (s.me) S.pops.push({ id: ids++, kind: c.kind, x: c.x, y: c.y, t: S.t });
        }
        if (c.amt <= 0) {
          c.work = 0;
          c.regrowT = KIND[c.kind].regrow;
        }
      }
      attach(s);
      if (!s.drills.length) pickGoal(s);
      return;
    }
    const kick = KICK0 + KICK_UP * (s.lv.engine - 1);
    const top = TOP0 + TOP_UP * (s.lv.engine - 1);
    s.v = Math.min(top * (p === "super" ? 1.25 : 1), s.v + kick * PUSH[p]);
    const g = byId(s.goal);
    if (!g || !free(s, g)) pickGoal(s);
  };

  const pull = (p: Pull) => {
    S.pulls[p]++;
    S.last = { pull: p, t: S.t };
    shipPull(me, p);
  };

  const stroke = (pace: number): Pull => {
    const p = pullOf(pace, cfg.target);
    pull(p);
    return p;
  };

  const step = (dt: number) => {
    if (!(dt > 0)) return;
    S.t += dt;
    for (const c of crystals) {
      c.hurtT = Math.max(0, c.hurtT - dt);
      if (c.amt <= 0) {
        c.regrowT -= dt;
        if (c.regrowT <= 0) c.amt = KIND[c.kind].amt;
      }
    }
    for (const s of ships) {
      s.biteT = Math.max(0, s.biteT - dt);
      /* the others row on their own: mostly light, some heavy */
      if (!s.me) {
        const o = OTHERS.find((x) => x.name === s.name)!;
        if (S.t >= s.nextPull) {
          s.nextPull = S.t + (60 / o.spm) * (0.9 + rnd() * 0.2);
          const r = rnd();
          shipPull(s, r < 0.05 ? "neutral" : r < 0.05 + o.mix ? "heavy" : r > 0.97 ? "super" : "light");
        }
        /* left behind (you sailed off): it lifts its drills and catches up at your top speed, so
         * the others stay on your screen */
        if (dist(s, me) > NEAR_YOU + 3) {
          s.drills = [];
          const g0 = byId(s.goal);
          if (!g0 || dist(g0, me) > NEAR_YOU) pickGoal(s);
          s.v = Math.max(s.v, TOP0 + TOP_UP * (me.lv.engine - 1) + 0.5);
        }
      }
      const g = byId(s.goal);
      if (s.goal != null && (!g || g.amt <= 0 || !canMine(s, g))) {
        s.goal = null;
        if (!s.drills.length) pickGoal(s);
      }
      const goal = byId(s.goal);
      if (goal) s.aim = { x: goal.x, y: goal.y };
      s.v *= Math.pow(0.5, dt / HALF);
      if (s.v < 0.02) s.v = 0;
      if (s.aim && !s.drills.length) {
        const d = dist(s.aim, s);
        const stop = goal ? ARRIVE * 0.7 : 0.3;
        if (d > stop) {
          const m = Math.min(d - stop, s.v * dt);
          s.x += ((s.aim.x - s.x) / d) * m;
          s.y += ((s.aim.y - s.y) / d) * m;
        }
        if (d > 0.05) {
          const want = Math.atan2(s.aim.y - s.y, s.aim.x - s.x);
          let dh = want - s.head;
          while (dh > Math.PI) dh -= Math.PI * 2;
          while (dh < -Math.PI) dh += Math.PI * 2;
          s.head += dh * Math.min(1, dt * 4);
        }
      }
      /* arrived: the drills go in */
      if (goal && dist(goal, s) <= ARRIVE) {
        attach(s);
        if (s.drills.length) {
          s.goal = null;
          s.v = 0;
        }
      } else if (s.drills.length) attach(s);
    }
    S.pops = S.pops.filter((p) => S.t - p.t < 1.4);
  };

  return { cfg, S, stroke, pull, step, canMine };
}
