import type { ReactNode } from "react";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";
import { C, isDark } from "../theme";
import { ZONES } from "./Board";
import { propsNear, type RouteSource } from "./route";

/* THE COURSE'S MAP, ROWED THROUGH (owner, 2026-11-28: "have it roam around
 * fake generated geography"; "plotting its path, kind of like a Tesla car
 * ... we can show where we're planning on going a little bit ahead"). The
 * river of a route (route.ts) through land in the setting's colours, with
 * trees, rocks, reeds and a hut or two on its banks, drawn round a camera
 * that follows the boat; the stretch the boat will row next as a line that
 * fades out ahead of it; and, in a rest, the gate of the next room across
 * the water where the rest ends. What moves on it (the boat, the monster,
 * the throws) is drawn over it by the course (`children`), in the same
 * points. North stays up: the map slides under the boat, never turns.
 *
 * Map meters to points: `X(x) = cx + (x - cam.x) * ppm`, the same for y. */

export type Cam = { x: number; y: number; cx: number; cy: number; ppm: number };
export const toScreen = (c: Cam, p: { x: number; y: number }) => ({ x: c.cx + (p.x - c.x) * c.ppm, y: c.cy + (p.y - c.y) * c.ppm });

/* How far ahead the plan is drawn, in meters (about nine seconds at 2:00). */
export const AHEAD_M = 34;

export function Waterway({ W, H, route, cam, zone, t, s, gate, plan = true, seed = 1, children }: { W: number; H: number; route: RouteSource; cam: Cam; zone: number; t: number; /* The boat's meters along the route. */ s: number; /* The next room's gate, its meters along the route. */ gate?: number | null; plan?: boolean; seed?: number; children?: ReactNode }) {
  const Z = ZONES[zone % ZONES.length] ?? ZONES[0];
  const dark = isDark();
  const water = zone % ZONES.length ? Z.water : C.accent;
  const SAND = Z.sand[dark ? 1 : 0];
  const GRASS = Z.grass[dark ? 1 : 0];
  const SURF = dark ? "#9FD3F2" : "#FFFFFF";
  const ink = C.ink;
  const ppm = cam.ppm;
  /* Enough of the river either way to reach every corner of the screen. */
  const reach = Math.hypot(W, H) / ppm / 1.6 + 30;
  const camS = s;
  const s0 = camS - reach;
  const s1 = camS + reach;
  const step = Math.max(2, Math.min(5, 12 / ppm));
  const L: string[] = [];
  const R: string[] = [];
  const mid: { x: number; y: number }[] = [];
  for (let q = s0; q <= s1 + 1e-6; q += step) {
    const p = route.at(q);
    const h = route.half(q);
    const a = toScreen(cam, { x: p.x - p.dy * h, y: p.y + p.dx * h });
    const b = toScreen(cam, { x: p.x + p.dy * h, y: p.y - p.dx * h });
    L.push(`${a.x.toFixed(1)} ${a.y.toFixed(1)}`);
    R.push(`${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
    mid.push(toScreen(cam, p));
  }
  const river = `M${L.join(" L")} L${R.reverse().join(" L")} Z`;
  const bank = Math.max(5, 2.6 * ppm);
  /* Ripples on the water, set along the river so they slide by with it. */
  const ripples: ReactNode[] = [];
  for (let c = Math.floor(s0 / 9); c <= Math.ceil(s1 / 9); c++) {
    const q = c * 9 + ((c * 37) % 9);
    const p = route.at(q);
    const off = (((c * 53) % 13) / 13 - 0.5) * route.half(q) * 1.3;
    const o = toScreen(cam, { x: p.x - p.dy * off, y: p.y + p.dx * off });
    if (o.x < -20 || o.x > W + 20 || o.y < -20 || o.y > H + 20) continue;
    const wob = Math.sin(t * 0.9 + c) * 2;
    ripples.push(<Path key={`r${c}`} d={`M${(o.x + wob).toFixed(1)} ${o.y.toFixed(1)} q4 -3.5 8 0 t8 0`} stroke={water} strokeOpacity={0.35} strokeWidth={1.8} fill="none" strokeLinecap="round" />);
  }
  /* The plan: the line the boat will row next, fading as it goes on. */
  const planSegs: ReactNode[] = [];
  if (plan) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = toScreen(cam, route.at(s + (i / n) * AHEAD_M));
      const b = toScreen(cam, route.at(s + ((i + 1) / n) * AHEAD_M));
      const o = (1 - i / n) ** 1.3;
      const d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      planSegs.push(<Path key={`po${i}`} d={d} stroke={ink} strokeOpacity={0.3 * o} strokeWidth={7} strokeLinecap="round" />);
      planSegs.push(<Path key={`p${i}`} d={d} stroke={SURF} strokeOpacity={0.95 * o} strokeWidth={3.5} strokeLinecap="round" />);
    }
  }
  /* The gate of the next room, across the river. */
  let gateG: ReactNode = null;
  if (gate !== null && gate !== undefined && gate > s - 10 && gate < s1) {
    const p = route.at(gate);
    const h = route.half(gate) + 1.5;
    const a = toScreen(cam, { x: p.x - p.dy * h, y: p.y + p.dx * h });
    const b = toScreen(cam, { x: p.x + p.dy * h, y: p.y - p.dx * h });
    const lift = Math.max(10, 3.2 * ppm);
    const pr = Math.max(4, 1.3 * ppm);
    const glow = 0.5 + 0.5 * Math.sin(t * 3);
    const arch = `M${a.x.toFixed(1)} ${(a.y - lift).toFixed(1)} Q${((a.x + b.x) / 2).toFixed(1)} ${(((a.y + b.y) / 2) - lift * 2.2).toFixed(1)} ${b.x.toFixed(1)} ${(b.y - lift).toFixed(1)}`;
    gateG = (
      <G>
        <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#F5C935" strokeOpacity={0.35 + 0.4 * glow} strokeWidth={5} strokeLinecap="round" strokeDasharray="6 6" />
        <Path d={arch} fill="none" stroke={ink} strokeWidth={7} strokeLinecap="round" />
        <Path d={arch} fill="none" stroke="#B5793F" strokeWidth={4} strokeLinecap="round" />
        {[a, b].map((q, i) => (
          <G key={i}>
            <Rect x={q.x - pr} y={q.y - lift - pr} width={pr * 2} height={lift + pr * 1.6} rx={2} fill="#9A8F84" stroke={ink} strokeWidth={2} />
            <Circle cx={q.x} cy={q.y - lift - pr * 1.4} r={pr * 0.8} fill="#F5C935" fillOpacity={0.6 + 0.4 * glow} stroke={ink} strokeWidth={1.6} />
          </G>
        ))}
      </G>
    );
  }
  /* What grows on the banks. */
  const props = propsNear(route, s0, s1, seed)
    .map((pr) => ({ pr, q: toScreen(cam, pr) }))
    .filter(({ pr, q }) => q.x > -pr.r * ppm - 10 && q.x < W + pr.r * ppm + 10 && q.y > -pr.r * ppm - 20 && q.y < H + pr.r * ppm + 10)
    .sort((a, b) => a.q.y - b.q.y);
  return (
    <Svg width={W} height={H}>
      <Rect x={0} y={0} width={W} height={H} fill={GRASS} />
      <Rect x={0} y={0} width={W} height={H} fill={SAND} fillOpacity={0.35} />
      <Path d={river} fill="none" stroke={ink} strokeOpacity={0.25} strokeWidth={bank * 2 + 4} strokeLinejoin="round" />
      <Path d={river} fill={SAND} stroke={SAND} strokeWidth={bank * 2} strokeLinejoin="round" />
      <Path d={river} fill={C.paper} />
      <Path d={river} fill={water} fillOpacity={dark ? 0.35 : 0.28} stroke={SURF} strokeOpacity={dark ? 0.35 : 0.9} strokeWidth={3} strokeLinejoin="round" />
      {ripples}
      {props.map(({ pr, q }, i) => {
        const r = pr.r * ppm;
        if (pr.kind === "tree")
          return (
            <G key={`t${i}`}>
              <Ellipse cx={q.x + r * 0.2} cy={q.y + r * 0.75} rx={r * 0.95} ry={r * 0.35} fill={ink} fillOpacity={0.15} />
              <Circle cx={q.x} cy={q.y} r={r} fill={GRASS} stroke={ink} strokeWidth={1.8} />
              <Circle cx={q.x} cy={q.y} r={r} fill={ink} fillOpacity={0.16} />
              <Circle cx={q.x - r * 0.3} cy={q.y - r * 0.3} r={r * 0.42} fill={C.paper} fillOpacity={0.28} />
            </G>
          );
        if (pr.kind === "rock") return <Ellipse key={`k${i}`} cx={q.x} cy={q.y} rx={r} ry={r * 0.72} fill={C.gray} fillOpacity={0.8} stroke={ink} strokeWidth={1.4} />;
        if (pr.kind === "hut")
          return (
            <G key={`h${i}`}>
              <Rect x={q.x - r} y={q.y - r * 0.6} width={r * 2} height={r * 1.3} fill={C.paper} stroke={ink} strokeWidth={1.8} />
              <Path d={`M${(q.x - r * 1.25).toFixed(1)} ${(q.y - r * 0.55).toFixed(1)} L${q.x.toFixed(1)} ${(q.y - r * 1.5).toFixed(1)} L${(q.x + r * 1.25).toFixed(1)} ${(q.y - r * 0.55).toFixed(1)} Z`} fill="#D8362A" stroke={ink} strokeWidth={1.8} strokeLinejoin="round" />
            </G>
          );
        return <Path key={`e${i}`} d={`M${(q.x - 4).toFixed(1)} ${(q.y + 3).toFixed(1)} l2 -7 m2 7 l1 -9 m2 9 l2 -6`} stroke={ink} strokeOpacity={0.55} strokeWidth={1.6} fill="none" strokeLinecap="round" />;
      })}
      {planSegs}
      {gateG}
      {children}
    </Svg>
  );
}
