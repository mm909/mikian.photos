/* The made-up river (src/arcade/route.ts), checked with no phone:
 * `npx tsx scripts/route-check.ts` in mobile/. Over 10 km of a few seeds:
 * the tightest bend against the water's half width there (a bend tighter
 * than the half width folds the inside bank over), how far the river
 * wanders, and how many trees and rocks a screen holds. */
import { propsNear, wanderRoute } from "../src/arcade/route";

let ok = true;
for (const seed of [1, 7, 4242, 99991]) {
  const r = wanderRoute(seed);
  let worst = Infinity;
  let minHalf = Infinity;
  let maxHalf = 0;
  let box = { x0: 0, x1: 0, y0: 0, y1: 0 };
  for (let s = 0; s < 10000; s += 1) {
    const a = r.at(s - 1);
    const b = r.at(s + 1);
    const turn = Math.abs(Math.atan2(a.dx * b.dy - a.dy * b.dx, a.dx * b.dx + a.dy * b.dy));
    const radius = turn > 1e-9 ? 2 / turn : Infinity;
    const h = r.half(s);
    worst = Math.min(worst, radius / h);
    minHalf = Math.min(minHalf, h);
    maxHalf = Math.max(maxHalf, h);
    const p = r.at(s);
    box = { x0: Math.min(box.x0, p.x), x1: Math.max(box.x1, p.x), y0: Math.min(box.y0, p.y), y1: Math.max(box.y1, p.y) };
  }
  const props = propsNear(r, 2000, 2150, seed).length;
  console.log(`seed ${seed}: tightest bend ${worst.toFixed(2)}x the half width · half ${minHalf.toFixed(1)}-${maxHalf.toFixed(1)} m · spread ${Math.round(box.x1 - box.x0)} x ${Math.round(box.y1 - box.y0)} m · ${props} props in 150 m`);
  if (worst < 1.5) ok = false;
}
console.log(ok ? "all ok" : "NOT OK: a bend folds its bank");
