import { prng } from "./rng";

/* THE WATERWAY THE BOAT ROWS (owner, 2026-11-28: "can we make the boats and
 * the enemy go around the screen? ... the enemy chasing after our boat and
 * our boat rowing away from it as it's shooting ... Just automatically ... I
 * like the idea of it going around a map that changes ... have it roam
 * around fake generated geography. But eventually I want it to be like
 * we're rowing down the dam to dam coastline").
 *
 * A ROUTE is a line on a flat map in meters, x to the right and y down,
 * walked by the meters rowed: `at(s)` is where the boat is after s meters,
 * and which way it is heading. `half(s)` is half the water's width there.
 * The boat steers itself along it; the course (screens/Show.tsx, Battle)
 * draws the map round it, the monster a few meters behind on the same
 * line, and the line a little ahead of the boat as the plan.
 *
 * THE SEAM FOR REAL GEOGRAPHY: anything that answers RouteSource will do.
 * `wanderRoute` is the made-up river every row uses today; `polylineRoute`
 * takes a list of points in meters (a coastline projected off latitude and
 * longitude, say Hoover Dam to Davis Dam) and walks it, so the day the
 * course rows a real place is one line in show.ts / Show.tsx swapping the
 * source. Pure: no React, no clock. */

export type RoutePt = { x: number; y: number; dx: number; dy: number };
export type RouteSource = {
  id: string;
  at(s: number): RoutePt;
  half(s: number): number;
};

const STEP = 2;

/* THE MADE-UP RIVER: the heading wanders as a few slow waves of the meters
 * (never so sharp a bend that the banks fold over: the tightest turn is
 * over twice the half width round, scripts/route-check.ts), and
 * the width breathes, with now and then a wide lake. Built a stretch at a
 * time as the boat gets there, and kept. */
export function wanderRoute(seed: number): RouteSource {
  const r = prng(seed || 1);
  const ph = Array.from({ length: 8 }, () => r() * Math.PI * 2);
  const turn0 = (r() - 0.5) * 1.2;
  const heading = (s: number) =>
    turn0 + 0.9 * Math.sin(s / 410 + ph[0]) + 0.95 * Math.sin(s / 95 + ph[1]) + 0.4 * Math.sin(s / 46 + ph[2]) + 0.15 * Math.sin(s / 27 + ph[3]);
  const xs = [0];
  const ys = [0];
  const grow = (to: number) => {
    while ((xs.length - 1) * STEP < to) {
      const i = xs.length - 1;
      const a = heading((i + 0.5) * STEP);
      xs.push(xs[i] + Math.sin(a) * STEP);
      ys.push(ys[i] - Math.cos(a) * STEP);
    }
  };
  const at = (s: number): RoutePt => {
    if (s <= 0) {
      const a = heading(0);
      return { x: Math.sin(a) * s, y: -Math.cos(a) * s, dx: Math.sin(a), dy: -Math.cos(a) };
    }
    grow(s + STEP);
    const i = Math.floor(s / STEP);
    const k = s / STEP - i;
    const a = heading(s);
    return { x: xs[i] + (xs[i + 1] - xs[i]) * k, y: ys[i] + (ys[i + 1] - ys[i]) * k, dx: Math.sin(a), dy: -Math.cos(a) };
  };
  const half = (s: number) => {
    const lake = Math.max(0, Math.sin(s / 230 + ph[4])) ** 6;
    return 10.5 + 2.2 * Math.sin(s / 41 + ph[5]) + 1.4 * Math.sin(s / 17 + ph[6]) + 9 * lake;
  };
  return { id: `wander:${seed}`, at, half };
}

/* A REAL LINE: points in meters, in order, walked from the first. Past the
 * last point the line goes straight on; before the first, straight back. */
export function polylineRoute(id: string, pts: { x: number; y: number }[], halfM = 12): RouteSource {
  const P = pts.length >= 2 ? pts : [{ x: 0, y: 0 }, { x: 0, y: -1000 }];
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y));
  const L = cum[cum.length - 1];
  const at = (s: number): RoutePt => {
    let i = 0;
    if (s >= L) i = P.length - 2;
    else if (s > 0) {
      let lo = 0;
      let hi = P.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] <= s) lo = mid;
        else hi = mid;
      }
      i = lo;
    }
    const seg = Math.max(1e-6, cum[i + 1] - cum[i]);
    const dx = (P[i + 1].x - P[i].x) / seg;
    const dy = (P[i + 1].y - P[i].y) / seg;
    const k = s - cum[i];
    return { x: P[i].x + dx * k, y: P[i].y + dy * k, dx, dy };
  };
  return { id, at, half: () => halfM };
}

/* The route for a row: the made-up river, seeded by the row. */
export const routeFor = (seed: number): RouteSource => wanderRoute(seed);

/* WHAT GROWS ON THE BANKS: trees, rocks and reeds set by the meters, so the
 * same stretch always looks the same and a new one comes in as the boat
 * goes. Each is kept off the water (checked against the route near it). */
export type Prop = { kind: "tree" | "rock" | "reed" | "hut"; x: number; y: number; r: number; seed: number };
const CELL = 8;
const cells = new Map<string, Prop[]>();
export function propsNear(route: RouteSource, s0: number, s1: number, seed: number): Prop[] {
  const out: Prop[] = [];
  const c0 = Math.floor(s0 / CELL);
  const c1 = Math.ceil(s1 / CELL);
  for (let c = c0; c <= c1; c++) {
    const key = `${route.id}/${seed}/${c}`;
    const had = cells.get(key);
    if (had) {
      for (const p of had) out.push(p);
      continue;
    }
    const mine: Prop[] = [];
    for (const side of [-1, 1]) {
      const rnd = prng((seed * 7919 + c * 104729 + (side > 0 ? 17 : 3)) | 0);
      const n = 1 + Math.floor(rnd() * 2.4);
      for (let j = 0; j < n; j++) {
        const s = c * CELL + rnd() * CELL;
        const p = route.at(s);
        const off = route.half(s) + 3.5 + rnd() ** 1.6 * 40;
        const x = p.x - p.dy * side * off;
        const y = p.y + p.dx * side * off;
        const roll = rnd();
        const kind: Prop["kind"] = off < route.half(s) + 6 ? "reed" : roll < 0.62 ? "tree" : roll < 0.9 ? "rock" : roll < 0.97 ? "tree" : "hut";
        const r = kind === "tree" ? 2.6 + rnd() * 2.4 : kind === "rock" ? 1.2 + rnd() * 1.6 : kind === "hut" ? 3.2 : 1.6;
        /* Off the water wherever the river bends back near it. */
        let wet = false;
        for (let q = s - 60; q <= s + 60 && !wet; q += 4) {
          const a = route.at(q);
          if (Math.hypot(a.x - x, a.y - y) < route.half(q) + r + 1) wet = true;
        }
        if (!wet) mine.push({ kind, x, y, r, seed: Math.floor(rnd() * 1e6) });
      }
    }
    if (cells.size > 4000) cells.clear();
    cells.set(key, mine);
    for (const p of mine) out.push(p);
  }
  return out;
}
