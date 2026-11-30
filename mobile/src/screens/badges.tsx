import { useId, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { api, type Badge, type BadgeFamily } from "../api";
import { Eye, mono } from "../site";
import { C, F, MONTHS, fmtInt } from "../theme";
import { sideways, useLoad } from "../ui";

/* BADGES (owner, 2026-11-29), the profile's badges tab and the drawing of
 * a badge. Until that day "Milestones", the tab of profileCards.tsx; the
 * reckoning is the site's (lib/rowBadges.ts, GET /api/row100k/app/badges).
 * Colours of the page are read off C while drawing (theme.ts); a badge's
 * own colours are its art and stay in the dark look. */

/* THE FAMILIES, in the poster's order: each its own plate shape and its
 * own enamel, so a badge says which family it is before it is read ("like
 * a poster of Pokemon ... grouping them with similar color or similar look
 * that can denote which ones are which"). */
const FAMILIES: { family: BadgeFamily; label: string; enamel: string }[] = [
  { family: "firsts", label: "Firsts", enamel: "#C8102E" },
  { family: "rows", label: "Rows", enamel: "#243B6B" },
  { family: "meters", label: "Meters", enamel: "#0077B6" },
  { family: "months", label: "100K months", enamel: "#7A4E2D" },
  { family: "streaks", label: "Streaks", enamel: "#E8590C" },
  { family: "performance", label: "Performance", enamel: "#6741D9" },
];
/* The week streaks wear a deeper orange than the day streaks. */
const WEEKS_ENAMEL = "#A63C06";
/* THE METALS, climbing ("one doesn't look cooler than the other"):
 * bronze, silver, gold, platinum, a deep gold, black and gold. Each a
 * light, a middle and a dark. */
const METALS: [string, string, string][] = [
  ["#E8B48A", "#B87333", "#6E3F1C"],
  ["#F4F6F8", "#B9BFC6", "#6B737C"],
  ["#FFF1B8", "#E0B43C", "#8A6412"],
  ["#FFFFFF", "#A5D8FF", "#2F5F94"],
  ["#FFE08A", "#C9952B", "#5E3F08"],
  ["#FFE9A6", "#D4A537", "#1A1A1A"],
];
/* Which metal a rung wears: the bottom of every ladder bronze, the top
 * black and gold, however tall the ladder. A badge alone is gold. */
const levelOf = (tier: number, tiers: number) => (tiers <= 1 ? 2 : Math.round(((Math.min(tier, tiers) - 1) / (tiers - 1)) * 5));

/* The figure on the enamel: the distance, the count, the meters, the time. */
function figureOf(b: Badge): string {
  const k = b.key;
  if (k === "first-5k") return "5K";
  if (k === "first-10k") return "10K";
  if (k === "first-half") return "21K";
  if (k === "first-marathon") return "42K";
  if (k.startsWith("rows-")) return k.slice(5);
  if (k.startsWith("life-")) return k === "life-1000k" ? "1M" : `${k.slice(5, -1)}K`;
  if (k.startsWith("streak-")) return `${k.slice(7)}D`;
  if (k.startsWith("weeks-")) return `${k.slice(6)}W`;
  if (k === "day-10k") return "10K";
  if (k === "hour") return "60";
  if (k === "sub2-10k") return "2:00";
  const t = /^time-\w+-(\d+)$/.exec(k);
  if (t) {
    const m = Number(t[1]);
    return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}` : String(m);
  }
  return "";
}
/* The word over a time badge's figure. */
const timeWord = (k: string) => (k.startsWith("time-5k") ? "5K" : k.startsWith("time-half") ? "HALF" : k.startsWith("time-marathon") ? "FULL" : "");

const C0 = 32;
const poly = (n: number, r: number, rot: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    return `${(C0 + r * Math.cos(a)).toFixed(2)},${(C0 + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
/* A shape scaled about the middle. */
const about = (k: number) => `translate(32 32) scale(${k}) translate(-32 -32)`;

/* The plate's outline, family by family, in a 64 box. Clean edges, no
 * spikes ("I don't like these spikes ... sort of like feathers"), and no
 * shield ("I don't like the shield look"): the meters are a drop of water. */
function Plate({ family, fill, stroke, strokeWidth, dash }: { family: BadgeFamily; fill: string; stroke?: string; strokeWidth?: number; dash?: string }) {
  const p = { fill, stroke, strokeWidth, strokeDasharray: dash, strokeLinejoin: "round" as const };
  switch (family) {
    case "rows":
      return <Polygon points={poly(6, 24, -90)} {...p} />;
    case "meters":
      return <Path d="M32 7 C38 16 53 26 53 38 C53 49.6 43.6 57 32 57 C20.4 57 11 49.6 11 38 C11 26 26 16 32 7 Z" {...p} />;
    case "months":
      return <Rect x={10} y={10} width={44} height={44} rx={11} {...p} />;
    case "streaks":
      return <Polygon points={poly(8, 24, 22.5)} {...p} />;
    case "performance":
      return <Path d="M32 7 L57 32 L32 57 L7 32 Z" {...p} />;
    default:
      return <Circle cx={C0} cy={C0} r={23} {...p} />;
  }
}

/* A BADGE, DRAWN ("these buttons look the same ... it doesn't feel very
 * incentivizing"). A metal plate in the family's shape, the family's
 * enamel inside, the badge's picture and figure on that. A rung up the
 * ladder reads by its metal and its rings alone (third pass, "Let's drop
 * the stars"): bronze bare; silver an inner ring; gold a second, beaded
 * ring; platinum and up a fine line on the rim as well; the top black and
 * gold. A badge alone (a first, a month, a single) is gold. Locked, the
 * same badge faint ("I could see it ... not highlighted").
 *
 * NOTHING AT THE EDGE ("a lot of the items here are getting clipped"): the
 * whole badge is drawn at 0.9 of the box, so a rim's stroke has room, and
 * the picture and figure sit inside the beaded ring, the figure's size
 * fitted to the width the family's shape leaves at its line. */
export function BadgeArt({ b, size, lit }: { b: Badge; size: number; lit?: boolean }) {
  const uid = useId().replace(/[^A-Za-z0-9]/g, "");
  const on = lit ?? !!b.earned;
  if (b.family === "months" && b.month) return <MonthArt month={b.month} size={size} on={on} uid={uid} />;
  const lv = levelOf(b.tier ?? 1, b.tiers ?? 1);
  const [light, mid, dark] = METALS[lv];
  const fam = FAMILIES.find((f) => f.family === b.family) ?? FAMILIES[0];
  const enamel = b.key.startsWith("weeks-") ? WEEKS_ENAMEL : fam.enamel;
  const fig = figureOf(b);
  const word = timeWord(b.key);
  /* The drop's middle sits low; the rest at the middle. */
  const cy = b.family === "meters" ? 37 : 32;
  /* The width free inside the beaded ring at the figure's line, and the
   * scale the picture and figure are drawn at, family by family. */
  const room = b.family === "performance" ? 19 : b.family === "meters" ? 21 : b.family === "rows" ? 23 : 24;
  const inner = b.family === "performance" ? 0.86 : 0.94;
  const figSize = Math.min(fig.length <= 2 ? 12.5 : 11, room / (Math.max(1, fig.length) * 0.68));
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" opacity={on ? 1 : 0.3}>
      <Defs>
        <LinearGradient id={`m${uid}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.55" stopColor={mid} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <RadialGradient id={`e${uid}`} cx="0.36" cy="0.28" r="0.8">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.3} />
          <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <G transform={about(0.9)}>
        <Plate family={b.family} fill={`url(#m${uid})`} stroke={dark} strokeWidth={1} />
        {lv >= 3 ? (
          <G transform={about(0.92)}>
            <Plate family={b.family} fill="none" stroke={dark} strokeWidth={0.7} />
          </G>
        ) : null}
        <G transform={about(0.8)}>
          <Plate family={b.family} fill={lv >= 5 ? "#141414" : enamel} stroke={dark} strokeWidth={1.2} />
          {lv >= 5 ? (
            <G transform={about(0.86)}>
              <Plate family={b.family} fill={enamel} />
            </G>
          ) : null}
          <Plate family={b.family} fill={`url(#e${uid})`} />
        </G>
        {/* silver and up: a ring inside the rim; gold and up, a beaded one */}
        {lv >= 1 ? (
          <G transform={about(0.72)}>
            <Plate family={b.family} fill="none" stroke={light} strokeWidth={1.1} />
          </G>
        ) : null}
        {lv >= 2 ? (
          <G transform={about(0.66)}>
            <Plate family={b.family} fill="none" stroke={light} strokeWidth={1.6} dash="0.1 3.2" />
          </G>
        ) : null}
        <G transform={about(inner)}>
          {word ? (
            <>
              <SvgText x={C0} y={27.5} textAnchor="middle" fontFamily={F.monoBold} fontSize={6} fill="#FFFFFF" letterSpacing={0.5}>
                {word}
              </SvgText>
              <SvgText x={C0} y={37.5} textAnchor="middle" fontFamily={F.black} fontSize={figSize} fill="#FFFFFF">
                {fig}
              </SvgText>
            </>
          ) : (
            <>
              <BadgeGlyph family={b.family} k={b.key} cy={cy} />
              <SvgText x={C0} y={cy + 8} textAnchor="middle" fontFamily={F.black} fontSize={figSize} fill="#FFFFFF">
                {fig}
              </SvgText>
            </>
          )}
        </G>
      </G>
    </Svg>
  );
}

/* The small picture over the figure: a flag, a stack, a wave, a flame, a
 * calendar, a bolt, a clock. */
function BadgeGlyph({ family, k, cy }: { family: BadgeFamily; k: string; cy: number }) {
  const g = { stroke: "#FFFFFF", strokeWidth: 1.6, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const y = cy - 8;
  switch (family) {
    case "firsts":
      return (
        <>
          <Line x1={28} y1={y + 5} x2={28} y2={y - 5} {...g} />
          <Path d={`M28 ${y - 4.5} H36 L34 ${y - 1.5} L36 ${y + 1.5} H28`} {...g} fill="#FFFFFF" />
        </>
      );
    case "rows":
      return (
        <>
          <Line x1={26} y1={y - 3.5} x2={38} y2={y - 3.5} {...g} />
          <Line x1={26} y1={y} x2={38} y2={y} {...g} />
          <Line x1={26} y1={y + 3.5} x2={38} y2={y + 3.5} {...g} />
        </>
      );
    case "meters":
      return <Path d={`M24 ${y} C26.7 ${y - 2.7} 29.3 ${y + 2.7} 32 ${y} C34.7 ${y - 2.7} 37.3 ${y + 2.7} 40 ${y}`} {...g} />;
    case "streaks":
      return k.startsWith("weeks-") ? (
        <>
          <Rect x={26.5} y={y - 4.5} width={11} height={9} rx={1.5} {...g} />
          <Line x1={26.5} y1={y - 1.5} x2={37.5} y2={y - 1.5} {...g} />
        </>
      ) : (
        <Path d={`M32 ${y + 5.5} C29 ${y + 5.5} 27.7 ${y + 3.2} 28.4 ${y + 1} C29 ${y - 1} 30.7 ${y - 1.7} 30.7 ${y - 4} C33 ${y - 2.7} 33.4 ${y - 1} 33 ${y + 0.3} C34 ${y} 34.7 ${y - 1} 34.7 ${y - 2} C36 ${y - 0.7} 36.3 ${y + 1} 36 ${y + 2.3} C35.5 ${y + 4.3} 34 ${y + 5.5} 32 ${y + 5.5} Z`} {...g} fill="#FFFFFF" />
      );
    default:
      return k === "hour" ? (
        <>
          <Circle cx={32} cy={y} r={4.6} {...g} />
          <Path d={`M32 ${y - 2.4} V${y} L33.8 ${y + 1.2}`} {...g} />
        </>
      ) : (
        <Path d={`M33.2 ${y - 5} L29 ${y + 1} H32 L31 ${y + 6} L35.2 ${y} H32.2 Z`} {...g} fill="#FFFFFF" />
      );
  }
}

/* THE MONTHS' PEAKS (owner, 2026-11-29, third pass: "take inspiration from
 * things that are finite but still like unique. Like mountain ranges or
 * rivers or parks ... we don't need to label them after it, but ... this
 * badge is inspired by Mount McKinley type of deal"). Every month's 100K is
 * a landscape on a gold plate: one American peak's own skyline over still
 * water, in its own light. The name stays the month's ("November 100K");
 * the peak is said only on the badge's back ("Inspired by Whitney").
 *
 * September 2026 is Denali and each month after takes the next, in this
 * order, for good; a thirteenth month comes round to Denali again until
 * the list is longer. A skyline is the ridge's points left to right in a
 * unit box (x across, y down, the shore at 0.78); `snow` whitens the
 * ridge's top. Colours: sky top, sky foot, rock, water, sun or moon. */
type Peak = { name: string; ridge: [number, number][]; snow: boolean; sky: [string, string]; rock: string; water: string; sun: string; sunAt: [number, number] };
const PEAKS: Peak[] = [
  { name: "Denali", snow: true, sky: ["#2E3A87", "#E8A0A8"], rock: "#3B3355", water: "#26305E", sun: "#FFE3B3", sunAt: [0.8, 0.2], ridge: [[0, 0.62], [0.15, 0.5], [0.3, 0.38], [0.42, 0.24], [0.5, 0.2], [0.58, 0.26], [0.66, 0.22], [0.78, 0.36], [0.9, 0.5], [1, 0.58]] },
  { name: "Rainier", snow: true, sky: ["#F08A4B", "#FDE2B8"], rock: "#5B4B6B", water: "#3D5A80", sun: "#FFF3D6", sunAt: [0.2, 0.18], ridge: [[0, 0.66], [0.18, 0.52], [0.32, 0.36], [0.42, 0.27], [0.5, 0.24], [0.6, 0.26], [0.7, 0.34], [0.84, 0.5], [1, 0.64]] },
  { name: "Whitney", snow: true, sky: ["#B5562A", "#F5C98B"], rock: "#5A3A22", water: "#4A5A6A", sun: "#FFE8B0", sunAt: [0.78, 0.16], ridge: [[0, 0.6], [0.1, 0.46], [0.16, 0.52], [0.24, 0.38], [0.3, 0.44], [0.38, 0.3], [0.44, 0.36], [0.52, 0.26], [0.58, 0.34], [0.66, 0.3], [0.74, 0.42], [0.82, 0.38], [0.9, 0.5], [1, 0.56]] },
  { name: "Shasta", snow: true, sky: ["#0E2A47", "#3E6E9E"], rock: "#1C2B3A", water: "#0B1E33", sun: "#F2F5F8", sunAt: [0.22, 0.2], ridge: [[0, 0.74], [0.2, 0.58], [0.34, 0.42], [0.4, 0.38], [0.44, 0.4], [0.5, 0.22], [0.56, 0.24], [0.72, 0.48], [0.88, 0.64], [1, 0.72]] },
  { name: "Grand Teton", snow: true, sky: ["#7FB6D9", "#E6F2F8"], rock: "#3A4A5C", water: "#2D5C7A", sun: "#FFFFFF", sunAt: [0.82, 0.18], ridge: [[0, 0.62], [0.14, 0.46], [0.22, 0.52], [0.32, 0.34], [0.4, 0.42], [0.5, 0.14], [0.58, 0.38], [0.66, 0.3], [0.76, 0.48], [0.88, 0.5], [1, 0.6]] },
  { name: "Half Dome", snow: false, sky: ["#E98A84", "#FCE1D4"], rock: "#6B5E62", water: "#4E6A85", sun: "#FFF0E0", sunAt: [0.2, 0.2], ridge: [[0, 0.7], [0.2, 0.6], [0.34, 0.42], [0.46, 0.3], [0.58, 0.26], [0.66, 0.28], [0.68, 0.62], [0.8, 0.66], [1, 0.7]] },
  { name: "Hood", snow: true, sky: ["#6CC3AE", "#E8F7EF"], rock: "#2F5D50", water: "#2C6E7F", sun: "#FFFFFF", sunAt: [0.8, 0.2], ridge: [[0, 0.72], [0.2, 0.62], [0.36, 0.46], [0.48, 0.2], [0.52, 0.2], [0.62, 0.42], [0.8, 0.6], [1, 0.7]] },
  { name: "Longs Peak", snow: true, sky: ["#4F9BE0", "#CFE8FA"], rock: "#4B4F6B", water: "#2E6DA4", sun: "#FFF6C9", sunAt: [0.18, 0.18], ridge: [[0, 0.68], [0.18, 0.54], [0.32, 0.42], [0.38, 0.3], [0.56, 0.28], [0.62, 0.34], [0.72, 0.44], [0.86, 0.58], [1, 0.64]] },
  { name: "Mount Washington", snow: false, sky: ["#8CCB5E", "#EAF7D9"], rock: "#3F5B3A", water: "#33707A", sun: "#FFF8C2", sunAt: [0.8, 0.18], ridge: [[0, 0.66], [0.2, 0.5], [0.36, 0.4], [0.5, 0.36], [0.64, 0.4], [0.8, 0.5], [1, 0.62]] },
  { name: "Pikes Peak", snow: false, sky: ["#FF9F40", "#FFE7A8"], rock: "#8C3B2A", water: "#2F6F8F", sun: "#FFFFFF", sunAt: [0.2, 0.18], ridge: [[0, 0.64], [0.12, 0.56], [0.2, 0.6], [0.34, 0.4], [0.46, 0.3], [0.6, 0.32], [0.72, 0.44], [0.82, 0.5], [0.9, 0.48], [1, 0.58]] },
  { name: "Mount Mitchell", snow: false, sky: ["#5E95CC", "#D9E9F7"], rock: "#2E4A6B", water: "#24577A", sun: "#FFE8A3", sunAt: [0.8, 0.2], ridge: [[0, 0.56], [0.14, 0.48], [0.28, 0.54], [0.44, 0.4], [0.58, 0.46], [0.72, 0.38], [0.86, 0.48], [1, 0.46]] },
  { name: "Mauna Kea", snow: false, sky: ["#1B1F4A", "#7A4E8C"], rock: "#2A1E2E", water: "#18234A", sun: "#FFD9A0", sunAt: [0.76, 0.2], ridge: [[0, 0.7], [0.2, 0.56], [0.36, 0.46], [0.5, 0.44], [0.64, 0.46], [0.8, 0.56], [1, 0.68]] },
];
/* The peak a month ("2026-11") is inspired by: September 2026 the first. */
export function peakOf(month: string): Peak {
  const n = (Number(month.slice(0, 4)) - 2026) * 12 + (Number(month.slice(5, 7)) - 9);
  return PEAKS[((n % PEAKS.length) + PEAKS.length) % PEAKS.length];
}

/* A month's badge: the gold plate (a badge alone is gold), and in it the
 * peak's sky, its sun, the snow along its ridge, the rock under the snow,
 * the shore and the water with the peak's light on it. Drawn at 0.9 of the
 * box, the scene clipped to the plate's window. */
function MonthArt({ month, size, on, uid }: { month: string; size: number; on: boolean; uid: string }) {
  const p = peakOf(month);
  const [light, mid, dark] = METALS[2];
  /* The window: the plate's square at 0.8, in the 64 box. */
  const X = 14.4;
  const S = 35.2;
  const at = (u: number, v: number) => `${(X + u * S).toFixed(2)},${(X + v * S).toFixed(2)}`;
  const shore = 0.78;
  const ridge = (dv: number) => [at(0, shore), ...p.ridge.map(([u, v]) => at(u, Math.min(shore, v + dv))), at(1, shore)].join(" ");
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" opacity={on ? 1 : 0.3}>
      <Defs>
        <LinearGradient id={`m${uid}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.55" stopColor={mid} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id={`s${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={p.sky[0]} />
          <Stop offset="1" stopColor={p.sky[1]} />
        </LinearGradient>
        <ClipPath id={`w${uid}`}>
          <Rect x={X} y={X} width={S} height={S} rx={8.8} />
        </ClipPath>
      </Defs>
      <G transform={about(0.9)}>
        <Plate family="months" fill={`url(#m${uid})`} stroke={dark} strokeWidth={1} />
        <G clipPath={`url(#w${uid})`}>
          <Rect x={X} y={X} width={S} height={S} fill={`url(#s${uid})`} />
          <Circle cx={X + p.sunAt[0] * S} cy={X + p.sunAt[1] * S} r={3.4} fill={p.sun} />
          {p.snow ? <Polygon points={ridge(0)} fill="#FFFFFF" /> : null}
          <Polygon points={ridge(p.snow ? 0.09 : 0)} fill={p.rock} />
          <Rect x={X} y={X + shore * S} width={S} height={S * (1 - shore)} fill={p.water} />
          <Line x1={X + S * 0.3} y1={X + S * 0.86} x2={X + S * 0.7} y2={X + S * 0.86} stroke={p.sun} strokeOpacity={0.6} strokeWidth={1} strokeLinecap="round" />
          <Line x1={X + S * 0.4} y1={X + S * 0.93} x2={X + S * 0.6} y2={X + S * 0.93} stroke={p.sun} strokeOpacity={0.4} strokeWidth={1} strokeLinecap="round" />
        </G>
        <Rect x={X} y={X} width={S} height={S} rx={8.8} fill="none" stroke={dark} strokeWidth={1} />
      </G>
    </Svg>
  );
}

const dateOf = (day: string) => `${MONTHS[Number(day.slice(5, 7)) - 1].slice(0, 3)} ${Number(day.slice(8, 10))}`;
const unitWord = (v: number, unit: NonNullable<Badge["progress"]>["unit"]) =>
  unit === "m" ? "m" : unit === "rows" ? (v === 1 ? "row" : "rows") : unit === "days" ? (v === 1 ? "day" : "days") : unit === "weeks" ? (v === 1 ? "week" : "weeks") : v === 1 ? "month" : "months";
const toGo = (b: Badge) => {
  const p = b.progress;
  if (!p) return "";
  const gap = Math.max(0, p.need - p.have);
  return `${fmtInt(gap)} ${unitWord(gap, p.unit)} to go`;
};

/* A BADGE THAT TURNS OVER (owner, 2026-11-29: no dates under the badges;
 * Apple Fitness's way): a tap turns it round on its upright axis to its
 * back, the day it was earned, or what it takes while it is locked; a
 * second tap turns it back. JavaScript only: Animated, the face swapped at
 * the half turn so it holds on every platform. */
function FlipBadge({ b, size }: { b: Badge; size: number }) {
  const v = useRef(new Animated.Value(0)).current;
  const [back, setBack] = useState(false);
  const turn = () => {
    Animated.timing(v, { toValue: back ? 0 : 1, duration: 420, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start();
    setBack(!back);
  };
  const face = (from: string, to: string, show: number[]) => ({
    transform: [{ perspective: 600 }, { rotateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }],
    opacity: v.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: show }),
    backfaceVisibility: "hidden" as const,
  });
  const e = b.earned;
  /* A month's back says what its look is inspired by, and only there. */
  const peak = b.family === "months" && b.month ? peakOf(b.month).name : null;
  return (
    <Pressable onPress={turn} accessibilityRole="button" accessibilityLabel={`${b.name}. ${e ? `Earned ${dateOf(e)}, ${e.slice(0, 4)}` : b.line}`} hitSlop={4}>
      <View style={{ width: size, height: size }}>
        <Animated.View style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, face("0deg", "180deg", [1, 1, 0, 0])]}>
          <BadgeArt b={b} size={size} />
        </Animated.View>
        <Animated.View
          style={[
            { position: "absolute", top: size * 0.05, left: size * 0.05, width: size * 0.9, height: size * 0.9, borderRadius: peak ? size * 0.2 : size, backgroundColor: C.tint, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", padding: size * 0.08 },
            face("180deg", "360deg", [0, 0, 1, 1]),
          ]}
        >
          {e ? (
            <>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: size * 0.17, color: C.ink }}>
                {dateOf(e)}
              </Text>
              <Text style={mono(Math.max(8, size * 0.11), false, C.gray)}>{e.slice(0, 4)}</Text>
            </>
          ) : (
            <Text numberOfLines={peak ? 2 : 4} adjustsFontSizeToFit style={{ fontFamily: F.semi, fontSize: size * 0.12, lineHeight: size * 0.155, color: C.ink, textAlign: "center" }}>
              {b.line}
            </Text>
          )}
          {peak ? (
            <Text numberOfLines={2} adjustsFontSizeToFit style={{ fontFamily: F.sans, fontSize: size * 0.105, lineHeight: size * 0.14, color: C.gray, textAlign: "center", marginTop: size * 0.04 }}>
              Inspired by {peak}
            </Text>
          ) : null}
        </Animated.View>
      </View>
    </Pressable>
  );
}

function BadgeCell({ b, width, art }: { b: Badge; width: number; art: number }) {
  return (
    <View style={{ width, alignItems: "center", paddingHorizontal: 3 }}>
      <FlipBadge b={b} size={art} />
      <Text numberOfLines={2} style={{ fontFamily: F.semi, fontSize: 12, lineHeight: 15, color: b.earned ? C.ink : C.gray, textAlign: "center", marginTop: 6 }}>
        {b.name}
      </Text>
    </View>
  );
}

/* BADGES, THE TAB (owner, 2026-11-29; until that day "Milestones"). From
 * the top:
 *   CLOSE    up to three locked badges genuinely within reach, closest
 *            first, a line each and never two ("really careful that it's
 *            not on multiple lines"); none close, the one furthest along
 *            by name alone
 *   EARNED   the highest earned rung of every ladder, the latest first, in
 *            a line that scrolls across ("when I have 100 rows, we
 *            shouldn't show the 50 rows")
 *   X OF Y   the count, not first
 *   POSTER   every badge, family by family; a ladder is a line, bottom
 *            rung first, earned bright and the rest faint
 * Every badge turns over at a tap (FlipBadge). */
export function Badges({ num }: { num: number }) {
  const path = `/api/row100k/app/badges?num=${num}`;
  const { data, error } = useLoad(() => api<{ badges: Badge[] | null; next: string | null; close?: string[] }>(path), [path], path);
  const [w, setW] = useState(0);
  /* A site from before the ladders: the same as no answer yet. */
  const stale = !!data?.badges && data.badges.some((b) => !b.family || !b.ladder);
  if (!data || stale) return <Text style={[mono(11, false, C.gray), { paddingVertical: 24 }]}>{error || stale ? "The badges arrive with the next update of the site." : "Reading"}</Text>;
  const badges = data.badges;
  if (!badges) return <Text style={[mono(11, false, C.gray), { paddingVertical: 24 }]}>Nothing to show here.</Text>;
  const got = badges.filter((b) => b.earned);
  const close = (data.close ?? []).map((k) => badges.find((b) => b.key === k)).filter((b): b is Badge => !!b);
  const next = close.length ? null : (badges.find((b) => b.key === data.next) ?? null);
  const top = new Map<string, Badge>();
  for (const b of got) {
    const t = top.get(b.ladder);
    if (!t || b.tier > t.tier) top.set(b.ladder, b);
  }
  const recent = [...top.values()].sort((a, b) => (a.earned! < b.earned! ? 1 : a.earned! > b.earned! ? -1 : 0));
  const cell = w > 0 ? Math.floor(w / 4) : 0;
  const art = Math.min(66, cell - 14);
  return (
    <View style={{ paddingTop: 18 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {close.map((b, i) => (
        <View key={b.key} accessible accessibilityLabel={`${b.name}. ${toGo(b)}`} style={{ marginTop: i ? 10 : 0, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, padding: 12, flexDirection: "row", gap: 14, alignItems: "center" }}>
          <BadgeArt b={b} size={56} lit />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>
              {b.name}
            </Text>
            <Meter f={b.progress ? b.progress.have / b.progress.need : 0} thin />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[mono(10, false, C.gray, 0.06), { marginTop: 6 }]}>
              {toGo(b)}
            </Text>
          </View>
        </View>
      ))}
      {next ? (
        <View accessible accessibilityLabel={`Next: ${next.name}`} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <BadgeArt b={next} size={44} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>
            {next.name}
          </Text>
          <Text style={mono(10, true, C.gray, 0.14)}>Next</Text>
        </View>
      ) : null}
      {recent.length ? (
        <>
          <Eye left="Earned" style={{ marginTop: close.length || next ? 30 : 0 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} {...sideways} contentContainerStyle={{ gap: 6 }}>
            {recent.map((b) => (
              <BadgeCell key={b.key} b={b} width={92} art={72} />
            ))}
          </ScrollView>
        </>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 34 }}>
        <Text style={{ fontFamily: F.black, fontSize: 28, color: C.ink, fontVariant: ["tabular-nums"] }}>
          {got.length}
          <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}> of {badges.length}</Text>
        </Text>
        <Text style={mono(10, true, C.gray, 0.14)}>Badges</Text>
      </View>
      <Meter f={badges.length ? got.length / badges.length : 0} />
      {cell > 0
        ? FAMILIES.map((f) => {
            const on = badges.filter((b) => b.family === f.family);
            if (!on.length) return null;
            /* The ladders in the order they came; the badges that are a
             * ladder alone share one wrapped grid, after the ladders. */
            const ladders = new Map<string, Badge[]>();
            for (const b of on) ladders.set(b.ladder, [...(ladders.get(b.ladder) ?? []), b]);
            const lines = [...ladders.values()].filter((l) => l.length > 1).map((l) => [...l].sort((a, b) => a.tier - b.tier));
            const singles = [...ladders.values()].filter((l) => l.length === 1).map((l) => l[0]);
            return (
              <View key={f.family}>
                <Eye left={f.label} right={`${on.filter((b) => b.earned).length} of ${on.length}`} style={{ marginTop: 30 }} />
                <View style={{ gap: 16 }}>
                  {lines.map((l) => (
                    <ScrollView key={l[0].ladder} horizontal showsHorizontalScrollIndicator={false} {...sideways}>
                      {l.map((b) => (
                        <BadgeCell key={b.key} b={b} width={cell} art={art} />
                      ))}
                    </ScrollView>
                  ))}
                  {singles.length ? (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 16 }}>
                      {singles.map((b) => (
                        <BadgeCell key={b.key} b={b} width={cell} art={art} />
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })
        : null}
    </View>
  );
}

function Meter({ f, thin }: { f: number; thin?: boolean }) {
  const h = thin ? 5 : 8;
  return (
    <View style={{ height: h, borderRadius: h / 2, backgroundColor: C.pale, marginTop: thin ? 8 : 10, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(1, f)) * 100}%`, height: h, borderRadius: h / 2, backgroundColor: C.accent }} />
    </View>
  );
}
