import type { ReactNode } from "react";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Rect, Stop } from "react-native-svg";
import { isDark } from "../theme";
import { peakOf } from "./badges";

/* THE EVENTS' ART, ROW DEV'S (owner, 2026-12-16 night, reading the past months as mountains, Fig. 139):
 *
 *   THE MONTHS. "For 0926, 1026, and 1126, they're all blue. They're all blue in like the same mountain.
 *     Like the mountain that I'm looking at for 1226, I need that specific to December. And then I need
 *     like a different color scheme, a different vibe ... this one is a blue mountain with a white top
 *     and a moon. Maybe the October one is ... more of like a fall color with some trees, with some
 *     leaves falling or something like that. Maybe this one gets changed, instead of a moon, maybe it's a
 *     sleigh comes through, or a Christmas tree, or, whatever, right? We want it themed to that month."
 *     So a month is its own peak (badges.tsx peakOf, twelve peaks for the twelve months, for good), in
 *     its own light, with its own season on the shore: September the last of summer in the Rowtember
 *     blue (a gold sun, green pines); October fall (burnt orange, turning trees, leaves coming down);
 *     November dusk (plum to rose, bare trees, geese going south); December a winter night (navy, the
 *     moon, stars, snow falling, a lit tree among the pines). January to August have their light and
 *     wait for their season's drawing.
 *   M2D. "There should be some art for Concept2's for the M2D, something Christmassy ... something with
 *     presents or something like that. There should be some sort of graphic there." Presents.
 *   RACE DAY. "The theme is like checkered flag plus ... that white on black." A checkered flag, white
 *     on the black card.
 *
 * The dark look has no colour (theme.ts): every scene is the black one, its season drawn in grays. */

export type MonthPal = { sky: [string, string]; rock: string; water: string; snow: string; orb: string; ink: string; soft: string; rule: string };
type Light = Pick<MonthPal, "sky" | "rock" | "water" | "orb">;
/* By the month of the year. The sky's top is dark enough for the app's white head over it (App.tsx
   topBg), its foot for the rower's meters in white. */
const LIGHT: Record<number, Light> = {
  1: { sky: ["#234F7A", "#6A9DC6"], rock: "#16375A", water: "#1B4268", orb: "#FFFFFF" },
  2: { sky: ["#6E2A47", "#BE5F7B"], rock: "#4A1B30", water: "#57223A", orb: "#FFE9D6" },
  3: { sky: ["#0E5651", "#3C9D92"], rock: "#093B38", water: "#0C4744", orb: "#FFFFFF" },
  4: { sky: ["#1C6680", "#4FA9BD"], rock: "#11475A", water: "#165267", orb: "#FFF6C9" },
  5: { sky: ["#2A6330", "#63A352"], rock: "#1A4320", water: "#1F4E38", orb: "#FFF8C2" },
  6: { sky: ["#A23341", "#D97354"], rock: "#6B1F2A", water: "#7A2631", orb: "#FFF0D0" },
  7: { sky: ["#244B73", "#5A8FC4"], rock: "#173250", water: "#1C3D60", orb: "#FFE8A3" },
  8: { sky: ["#1B1F4A", "#664889"], rock: "#12142F", water: "#181B3D", orb: "#FFD9A0" },
  9: { sky: ["#00669E", "#49A9DE"], rock: "#00456C", water: "#00527F", orb: "#FFD166" },
  10: { sky: ["#9A3B12", "#CF7422"], rock: "#4A2110", water: "#5C2A12", orb: "#FFE9B0" },
  11: { sky: ["#33264A", "#A65A6E"], rock: "#1F1730", water: "#2A1F3D", orb: "#FFD9A0" },
  12: { sky: ["#06182E", "#1C4A78"], rock: "#0A2440", water: "#0B2B4C", orb: "#F4F7FB" },
};
const DARK: MonthPal = { sky: ["#000000", "#2E2E2E"], rock: "#0B0B0B", water: "#000000", snow: "#FFFFFF", orb: "#F5F5F5", ink: "#F5F5F5", soft: "rgba(245,245,245,0.72)", rule: "rgba(245,245,245,0.25)" };
const monthNo = (key: string): number => {
  const n = Number(key.slice(5, 7));
  return n >= 1 && n <= 12 ? n : 12;
};
/* A month's colours ("2026-10"). */
export const monthPal = (key: string): MonthPal => (isDark() ? DARK : { ...LIGHT[monthNo(key)], snow: "#FFFFFF", ink: "#FFFFFF", soft: "rgba(255,255,255,0.82)", rule: "rgba(255,255,255,0.3)" });

/* The same scatter every time a month is drawn. */
const seeded = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const f1 = (n: number) => n.toFixed(1);

/* A pine in two tiers, standing on `base`. */
const pine = (key: string, x: number, base: number, h: number, fill: string): ReactNode => (
  <Polygon key={key} points={`${f1(x)},${f1(base - h)} ${f1(x - h * 0.3)},${f1(base - h * 0.42)} ${f1(x - h * 0.13)},${f1(base - h * 0.42)} ${f1(x - h * 0.4)},${f1(base)} ${f1(x + h * 0.4)},${f1(base)} ${f1(x + h * 0.13)},${f1(base - h * 0.42)} ${f1(x + h * 0.3)},${f1(base - h * 0.42)}`} fill={fill} />
);
/* A tree in leaf: a trunk and a crown of three rounds. */
const leafy = (key: string, x: number, base: number, h: number, trunk: string, crown: string): ReactNode[] => [
  <Rect key={`${key}t`} x={x - h * 0.05} y={base - h * 0.5} width={h * 0.1} height={h * 0.5} fill={trunk} />,
  <Circle key={`${key}a`} cx={x - h * 0.17} cy={base - h * 0.56} r={h * 0.24} fill={crown} />,
  <Circle key={`${key}b`} cx={x + h * 0.17} cy={base - h * 0.56} r={h * 0.24} fill={crown} />,
  <Circle key={`${key}c`} cx={x} cy={base - h * 0.74} r={h * 0.27} fill={crown} />,
];
/* A tree with its leaves gone. */
const bare = (key: string, x: number, base: number, h: number, ink: string): ReactNode => (
  <Path
    key={key}
    d={`M${f1(x)} ${f1(base)} V${f1(base - h)} M${f1(x)} ${f1(base - h * 0.42)} L${f1(x - h * 0.3)} ${f1(base - h * 0.78)} M${f1(x)} ${f1(base - h * 0.55)} L${f1(x + h * 0.32)} ${f1(base - h * 0.9)} M${f1(x)} ${f1(base - h * 0.74)} L${f1(x - h * 0.18)} ${f1(base - h * 1.02)} M${f1(x + h * 0.17)} ${f1(base - h * 0.74)} L${f1(x + h * 0.2)} ${f1(base - h * 1.0)}`}
    stroke={ink}
    strokeWidth={Math.max(1, h * 0.07)}
    strokeLinecap="round"
    fill="none"
  />
);

/* THE MONTH'S MOUNTAIN over still water, in the month's light, its season on the shore. `shore` is where
   the water starts, from the top; `rise` how tall the peak stands; `orb` where its sun or moon hangs,
   clear of the words; `keep` is the boxes the words sit in, which the falling leaves and the snow stay
   out of. Nobody is on the mountain (owner, 2026-12-16: "I don't know if I like the graphic of like someone summiting this
   peak"). */
export function MonthScene({ month, w, h, shore, rise, orb, keep = [], uid }: { month: string; w: number; h: number; shore: number; rise: number; orb: [number, number]; keep?: [number, number, number, number][]; uid: string }) {
  if (!w || !h) return null;
  const p = peakOf(month);
  const k = monthPal(month);
  const dark = isDark();
  const m = monthNo(month);
  /* The card's scene is the measure (rise 58); the page's head draws everything bigger. */
  const s = rise / 58;
  const y = (v: number, dv = 0) => shore - (Math.max(0, 0.78 - Math.min(0.78, v + dv)) / 0.64) * rise;
  const ridge = (dv: number) => [`0,${shore}`, ...p.ridge.map(([u, v]) => `${(u * w).toFixed(1)},${y(v, dv).toFixed(1)}`), `${w},${shore}`].join(" ");
  const rnd = seeded(m * 7919 + 13);
  const back: ReactNode[] = [];
  const front: ReactNode[] = [];
  /* Clear of the words and of the sun or moon. */
  const clear = (x: number, yy: number) => Math.hypot(x - orb[0], yy - orb[1]) > 15 * s && !keep.some(([x0, y0, x1, y1]) => x > x0 - 4 && x < x1 + 4 && yy > y0 - 4 && yy < y1 + 4);
  /* Small things stay small on the page's bigger scene. */
  const fine = Math.min(s, 1.2);

  if (m === 9) {
    /* The last of summer: the sun's glow, green pines. */
    back.push(<Circle key="glow" cx={orb[0]} cy={orb[1]} r={15 * s} fill={k.orb} opacity={0.22} />);
    const green = dark ? "#3A3A3A" : "#0B5D45";
    ([[0.05, 13], [0.1, 18], [0.16, 12], [0.85, 14], [0.91, 19], [0.96, 12]] as const).forEach(([u, t], i) => front.push(pine(`p${i}`, u * w, shore, t * s, green)));
  } else if (m === 10) {
    /* Fall: the trees turned, the leaves coming down. */
    const crowns = dark ? ["#5A5A5A", "#7A7A7A", "#4A4A4A", "#8A8A8A"] : ["#F2B134", "#E4572E", "#C8361B", "#F7D154"];
    const trunk = dark ? "#2A2A2A" : "#3A1A0C";
    ([[0.04, 15], [0.1, 20], [0.17, 14], [0.25, 17], [0.77, 16], [0.84, 21], [0.91, 15], [0.97, 18]] as const).forEach(([u, t], i) => front.push(...leafy(`t${i}`, u * w, shore, t * s, trunk, crowns[i % crowns.length])));
    for (let i = 0, made = 0; i < 160 && made < 16; i++) {
      const x = w * (0.04 + 0.94 * rnd());
      const yy = 10 + (shore - 22) * rnd();
      const a = rnd() * Math.PI;
      const r = (2.2 + 1.8 * rnd()) * fine;
      const c = crowns[Math.floor(rnd() * crowns.length)];
      if (!clear(x, yy)) continue;
      made++;
      const cx = Math.cos(a), sx = Math.sin(a);
      front.push(<Polygon key={`l${i}`} points={`${f1(x + cx * r * 1.6)},${f1(yy + sx * r * 1.6)} ${f1(x - sx * r * 0.75)},${f1(yy + cx * r * 0.75)} ${f1(x - cx * r * 1.6)},${f1(yy - sx * r * 1.6)} ${f1(x + sx * r * 0.75)},${f1(yy - cx * r * 0.75)}`} fill={dark ? "#F5F5F5" : c} opacity={dark ? 0.75 : 0.95} />);
    }
  } else if (m === 11) {
    /* Dusk: bare trees, and geese going south. */
    const ink = dark ? "#8A8A8A" : "#120C1E";
    ([[0.06, 20], [0.14, 15], [0.86, 16], [0.94, 22]] as const).forEach(([u, t], i) => front.push(bare(`b${i}`, u * w, shore, t * s, ink)));
    const gx = w * 0.7, gy = shore - rise * 1.08;
    ([[0, 0], [-1, 1], [1, 1], [-2, 2], [2, 2], [-3, 3]] as const).forEach(([dx, dy], i) => {
      const x = gx + dx * 9 * s, yy = gy + dy * 5 * s;
      back.push(<Path key={`q${i}`} d={`M${f1(x - 3.4 * s)} ${f1(yy - 1.6 * s)} L${f1(x)} ${f1(yy)} L${f1(x + 3.4 * s)} ${f1(yy - 1.6 * s)}`} stroke={k.ink} strokeWidth={1.3 * s} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.85} />);
    });
  } else if (m === 12) {
    /* A winter night: stars, snow coming down, pines, and one tree lit. */
    for (let i = 0; i < 22; i++) back.push(<Circle key={`s${i}`} cx={w * rnd()} cy={(shore - rise * 0.9) * rnd()} r={(0.6 + 0.5 * rnd()) * fine} fill="#FFFFFF" opacity={0.55 + 0.4 * rnd()} />);
    const green = dark ? "#3A3A3A" : "#0B3B3A";
    ([[0.05, 14], [0.11, 19], [0.17, 12], [0.93, 15]] as const).forEach(([u, t], i) => front.push(pine(`p${i}`, u * w, shore, t * s, green)));
    const tx = w * 0.84, th = 27 * s;
    front.push(pine("xmas", tx, shore, th, dark ? "#4A4A4A" : "#0F5A3E"));
    const lights = dark ? ["#FFFFFF"] : ["#FF5A5F", "#FFD166", "#FFFFFF", "#6EC6FF"];
    ([[-0.12, 0.5], [0.1, 0.58], [-0.03, 0.72], [-0.22, 0.14], [0, 0.22], [0.22, 0.12], [0.12, 0.32], [-0.12, 0.3]] as const).forEach(([dx, up], i) => front.push(<Circle key={`o${i}`} cx={tx + dx * th} cy={shore - up * th} r={1.35 * s} fill={lights[i % lights.length]} />));
    const sy = shore - th - 1.5 * s, sr = 3 * s;
    front.push(<Polygon key="star" points={`${f1(tx)},${f1(sy - sr)} ${f1(tx + sr * 0.3)},${f1(sy - sr * 0.3)} ${f1(tx + sr)},${f1(sy)} ${f1(tx + sr * 0.3)},${f1(sy + sr * 0.3)} ${f1(tx)},${f1(sy + sr)} ${f1(tx - sr * 0.3)},${f1(sy + sr * 0.3)} ${f1(tx - sr)},${f1(sy)} ${f1(tx - sr * 0.3)},${f1(sy - sr * 0.3)}`} fill={dark ? "#FFFFFF" : "#FFD166"} />);
    for (let i = 0, made = 0; i < 200 && made < 34; i++) {
      const x = w * rnd(), yy = (shore + 4) * rnd(), r = (0.9 + 0.8 * rnd()) * fine, o = 0.5 + 0.4 * rnd();
      if (!clear(x, yy)) continue;
      made++;
      front.push(<Circle key={`f${i}`} cx={x} cy={yy} r={r} fill="#FFFFFF" opacity={o} />);
    }
  }

  return (
    <Svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id={`sky${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={k.sky[0]} />
          <Stop offset="1" stopColor={k.sky[1]} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={shore} fill={`url(#sky${uid})`} />
      <Circle cx={orb[0]} cy={orb[1]} r={7 * (m === 9 ? Math.min(s, 1.25) * 1.15 : 1)} fill={k.orb} opacity={0.95} />
      {back}
      {p.snow ? <Polygon points={ridge(0)} fill={k.snow} /> : null}
      <Polygon points={ridge(p.snow ? 0.07 : 0)} fill={k.rock} />
      <Rect x={0} y={shore} width={w} height={Math.max(0, h - shore)} fill={k.water} />
      {front}
    </Svg>
  );
}

/* M2D'S ART: presents, for the Holiday Challenge it rides on. 96 by 60. */
export function Presents() {
  return (
    <Svg width={96} height={60} viewBox="0 0 96 60">
      {/* The small one, green with a white ribbon. */}
      <Rect x={6} y={35} width={26} height={21} fill="#1B7F4B" />
      <Rect x={4} y={29} width={30} height={7} fill="#146239" />
      <Rect x={17} y={29} width={4} height={27} fill="#FFFFFF" />
      <Path d="M19 29 C13 21 8 25 19 29 Z M19 29 C25 21 30 25 19 29 Z" fill="#FFFFFF" stroke="#146239" strokeWidth={0.8} />
      {/* The big one, red with a gold ribbon and bow. */}
      <Rect x={34} y={23} width={40} height={33} fill="#D7263D" />
      <Rect x={31} y={15} width={46} height={9} fill="#B01C30" />
      <Rect x={51} y={15} width={6} height={41} fill="#F2B134" />
      <Path d="M54 15 C44 2 36 9 54 15 Z M54 15 C64 2 72 9 54 15 Z" fill="#F2B134" stroke="#B8821A" strokeWidth={0.8} />
      {/* The tall one, in the blue of M2D's 2. */}
      <Rect x={77} y={31} width={15} height={25} fill="#0077B6" />
      <Rect x={75} y={25} width={19} height={7} fill="#005F92" />
      <Rect x={83} y={25} width={3} height={31} fill="#FFFFFF" />
      <Path d="M84.5 25 C80 19 76 22 84.5 25 Z M84.5 25 C89 19 93 22 84.5 25 Z" fill="#FFFFFF" stroke="#005F92" strokeWidth={0.8} />
    </Svg>
  );
}

/* RACE DAY'S ART: a checkered flag on its pole, in the card's ink (white on the black card). 78 by 60. SQUARE
   CHECKS (owner, 2026-12-17: it "is a little squished"): they were 11 by 9; now 10 by 10, three by two the
   flag, drawn at its own size whatever the card's width. */
export function CheckeredFlag({ ink, ground }: { ink: string; ground: string }) {
  const cols = 6, rows = 4, cw = 10, ch = 10, x0 = 12, y0 = 6;
  const dy = (c: number) => 3 * Math.sin(c * 0.95);
  const cells: ReactNode[] = [];
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) {
      const xa = x0 + c * cw, xb = xa + cw, ya = y0 + r * ch, yb = ya + ch;
      cells.push(<Polygon key={`${c}-${r}`} points={`${f1(xa)},${f1(ya + dy(c))} ${f1(xb)},${f1(ya + dy(c + 1))} ${f1(xb)},${f1(yb + dy(c + 1))} ${f1(xa)},${f1(yb + dy(c))}`} fill={(c + r) % 2 ? ground : ink} />);
    }
  const top = Array.from({ length: cols + 1 }, (_, c) => `${f1(x0 + c * cw)},${f1(y0 + dy(c))}`);
  const foot = Array.from({ length: cols + 1 }, (_, c) => `${f1(x0 + c * cw)},${f1(y0 + rows * ch + dy(c))}`).reverse();
  return (
    <Svg width={78} height={60} viewBox="0 0 78 60">
      {cells}
      <Polygon points={[...top, ...foot].join(" ")} fill="none" stroke={ink} strokeWidth={1.4} strokeLinejoin="round" />
      <Line x1={10.5} y1={3} x2={10.5} y2={58} stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
    </Svg>
  );
}
