import { createContext, useContext, useId, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { api, type Badge, type BadgeFamily } from "../api";
import { LOGO_PATH } from "../logo";
import { Eye, mono } from "../site";
import { C, F, MONTHS, fmtClock, fmtInt } from "../theme";
import { sideways, useLoad } from "../ui";

/* BADGES (owner, 2026-11-29), the profile's badges tab and the drawing of
 * a badge. Until that day "Milestones", the tab of profileCards.tsx; the
 * reckoning is the site's (lib/rowBadges.ts, GET /api/row100k/app/badges).
 * Colours of the page are read off C while drawing (theme.ts); a badge's
 * own colours are its art and stay in the dark look.
 *
 * MILESTONES AGAIN, ONE PER STAT (owner, 2026-12-09: "I have 9 out of 18.
 * I feel like what we should do here is have a single medal per stat ...
 * I just have a single medal that's got my latest milestone ... maybe
 * instead of medals, we call these milestones ... They can still look like
 * they do"). The site still answers every rung as a badge; a ladder is
 * drawn here as one medal, its highest rung earned, the day it was reached
 * and the rung after it under it. The rower reads "Milestones"; the code
 * keeps the word badge. */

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
  if (k === "first-row") return "FIRST";
  if (k === "first-5k") return "5K";
  if (k === "first-10k") return "10K";
  if (k === "first-half") return "21K";
  if (k === "first-marathon") return "42K";
  if (k.startsWith("rows-")) return k.slice(5);
  if (k.startsWith("life-")) return k === "life-1000k" ? "1M" : `${k.slice(5, -1)}K`;
  if (k.startsWith("streak-")) return `${k.slice(7)}D`;
  if (k.startsWith("weeks-")) return `${k.slice(6)}W`;
  if (k.startsWith("attendance")) return "ALL";
  if (k === "day-10k") return "10K";
  if (k === "hour") return "60";
  /* A pace rung: its pace a 500 m, in seconds ("time-5k-130" -> "2:10"). */
  const t = /^time-\w+-(\d+)$/.exec(k);
  if (t) {
    const s = Number(t[1]);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  return "";
}
/* The distance under a time badge's figure. */
const timeWord = (k: string) => (k.startsWith("time-5k") ? "5K" : k.startsWith("time-10k") ? "10K" : k.startsWith("time-half") ? "HALF" : k.startsWith("time-marathon") ? "FULL" : "");
/* THE TIME IS THE BADGE (owner, 2026-11-30: "the 5K under 25, the 10K, like
 * all these time ones, these performance ones, the icon on this badge is so
 * small, like it's really hard to read. We need to be simpler than this").
 * A time badge said its pace a 500 m, small, inside two rings. It says the
 * time to beat now, as its name does: a small SUB, the minutes big, the
 * distance under them (SUB / 20 / 5K), and nothing else on the enamel. A
 * whole minute is the minutes alone ("25"); any other keeps its seconds
 * ("23:20"); an hour or more is hours and minutes ("1:45" for 1:45:29, the
 * name under the badge keeps the seconds). */
function subFigure(b: Badge): string {
  const t = b.name.includes(" under ") ? b.name.split(" under ")[1] : "";
  const parts = t.split(":");
  if (parts.length === 3) return `${parts[0]}:${parts[1]}`;
  if (parts.length === 2) return parts[1] === "00" ? parts[0] : t;
  return figureOf(b);
}
/* How wide a figure sets, in ems of the heavy face: a digit, a colon. */
const emsOf = (s: string) => [...s].reduce((w, ch) => w + (ch === ":" ? 0.32 : 0.66), 0);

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
  /* A time badge: no inner rings, the whole enamel for the three lines; its
   * rung is its metal. The diamond is narrow off its middle, so the figure
   * is sized to its width there and the two small lines kept short. */
  const sub = word ? subFigure(b) : "";
  const subSize = Math.min(15, 27 / emsOf(sub || "0"));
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
        {lv >= 1 && !word ? (
          <G transform={about(0.72)}>
            <Plate family={b.family} fill="none" stroke={light} strokeWidth={1.1} />
          </G>
        ) : null}
        {lv >= 2 && !word ? (
          <G transform={about(0.66)}>
            <Plate family={b.family} fill="none" stroke={light} strokeWidth={1.6} dash="0.1 3.2" />
          </G>
        ) : null}
        <G transform={about(word ? 1 : inner)}>
          {word ? (
            <>
              <SvgText x={C0} y={23.5} textAnchor="middle" fontFamily={F.monoBold} fontSize={4.6} fill="#FFFFFF" fillOpacity={0.85} letterSpacing={0.6}>
                SUB
              </SvgText>
              <SvgText x={C0} y={31.3 + subSize * 0.36} textAnchor="middle" fontFamily={F.black} fontSize={subSize} fill="#FFFFFF">
                {sub}
              </SvgText>
              <SvgText x={C0} y={43.2} textAnchor="middle" fontFamily={F.black} fontSize={word.length <= 2 ? 6.5 : word.length === 3 ? 6 : 5} fill="#FFFFFF">
                {word}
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
  /* A FIRST KEEPS ITS PICTURE ON ANY PLATE (2026-12-09): the first row is
   * the rows milestone's first tier, the first 5K the 5K's, so a first is
   * drawn in that family's shape and metal with the first's own picture. */
  const fam: BadgeFamily = k.startsWith("first-") ? "firsts" : family;
  switch (fam) {
    case "firsts":
      /* THE FIRST ROW wears the ROW force curve (logo.tsx), not the flag. */
      if (k === "first-row") return <Path d={LOGO_PATH} transform={`translate(${32 - 51 * 0.22} ${y + 1 - 49.3 * 0.22}) scale(0.22)`} stroke="#FFFFFF" strokeWidth={9.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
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
      /* PERFECT ATTENDANCE (owner, 2026-11-30): the month's page, ticked. */
      if (k.startsWith("attendance"))
        return (
          <>
            <Rect x={26.5} y={y - 4.5} width={11} height={9.5} rx={1.5} {...g} />
            <Line x1={26.5} y1={y - 1.8} x2={37.5} y2={y - 1.8} {...g} strokeWidth={1.2} />
            <Path d={`M29.6 ${y + 1.6} L31.4 ${y + 3.2} L34.6 ${y - 0.1}`} {...g} strokeWidth={1.3} />
          </>
        );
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
 * water, in its own light. The name is the month's number ("1126", fourth
 * pass) and the peak is not said; it was on the badge's back ("Inspired by
 * Whitney") until the tap came off.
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
/* "5K UNDER 20:00" READS "SUB-20 5K" (owner, 2026-11-30, of a row's
 * achievement: "I think I want this 5K under 20 minutes to be like sub
 * [20 5K] is probably the title"): a whole minute loses its ":00", any
 * other time is kept ("Sub-23:20 5K", "Sub-1:45:29 Half"). A name that is
 * not "X under T" is left as it is. */
export function subName(name: string): string {
  const m = /^(.+) under (\d[\d:]*)$/.exec(name);
  if (!m) return name;
  return `Sub-${m[2].split(":").length === 2 ? m[2].replace(/:00$/, "") : m[2]} ${m[1]}`;
}
/* A pace badge by the same short name; any other badge keeps its own. */
export const nameOf = (b: Badge): string => (b.key.startsWith("time-") ? subName(b.name) : b.name);

const toGo = (b: Badge) => {
  const p = b.progress;
  if (!p) return "";
  const gap = Math.max(0, p.need - p.have);
  return `${fmtInt(gap)} ${unitWord(gap, p.unit)} to go`;
};

/* The rung after this one, in a word or two, for the line under a ladder's
 * badge ("46:40", "100 rows", "500K"), one line that fits a cell.
 * A pace rung says its finish time, as its name does (owner, 2026-11-29:
 * "we can still say a 10K and under this time ... That's how ... they're
 * gonna think of the achievement"). */
function nextWord(b: Badge): string {
  const k = b.key;
  if (k.startsWith("time-")) return b.name.includes(" under ") ? b.name.split(" under ")[1] : figureOf(b);
  if (k.startsWith("rows-")) return `${k.slice(5)} rows`;
  if (k.startsWith("streak-")) return `${k.slice(7)} days`;
  if (k.startsWith("weeks-")) return `${k.slice(6)} weeks`;
  return figureOf(b);
}

/* A BADGE AND ITS NAME; `next` is the rung after it on its ladder, said small under the name.
 * The tap that was taken off on 2026-11-29 ("let's remove the tapping details until I think of
 * something better") is back with what he thought of: */
/* HOW MANY HAVE IT (owner, 2026-12-02: "I would like to know how many users have each one of
 * these achievements, and maybe that's when we tap them. We can flip over to when we got it and
 * how many people ... It's like Steam achievements"). The site counts the rowers holding each
 * badge (api/row100k/app/badges `holders`); a tap turns the medal over, in its own place, to
 * that count, its share of every rower, and the day it was earned. A tap turns it back. */
type HolderCounts = { counts: Record<string, number>; rowers: number } | null;
const HoldersCtx = createContext<HolderCounts>(null);
function BadgeCell({ b, width, art, next, dated }: { b: Badge; width: number; art: number; next?: Badge | null; dated?: boolean }) {
  const holders = useContext(HoldersCtx);
  const [back, setBack] = useState(false);
  const spin = useRef(new Animated.Value(0)).current;
  /* A MONTH NOT MADE SAYS ITS METERS (owner, 2026-11-30: the 100K months
   * are read here, not under the calendar: "we rely for that to show in
   * their achievements"). Off the site's `meters`; a month still open has
   * them in its progress too, for a site from before the field. */
  const had = b.family === "months" && !b.earned ? (b.meters ?? b.progress?.have ?? 0) : 0;
  const n = holders ? (holders.counts[b.key] ?? 0) : null;
  const pct = holders && holders.rowers > 0 && n !== null ? (n / holders.rowers) * 100 : null;
  const turn = () => {
    if (n === null) return;
    Animated.timing(spin, { toValue: 0.5, duration: 120, useNativeDriver: true }).start(() => {
      setBack((x) => !x);
      spin.setValue(0.5);
      Animated.timing(spin, { toValue: 1, duration: 120, useNativeDriver: true }).start(() => spin.setValue(0));
    });
  };
  const scaleX = spin.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] });
  return (
    <Pressable
      accessibilityRole={n !== null ? "button" : undefined}
      accessibilityLabel={`${nameOf(b)}. ${b.earned ? `Earned ${dateOf(b.earned)}, ${b.earned.slice(0, 4)}` : b.line}${had ? `. ${fmtInt(had)} meters` : ""}${n !== null ? `. ${fmtInt(n)} ${n === 1 ? "rower has" : "rowers have"} it` : ""}${next ? `. Next: ${nameOf(next)}` : ""}`}
      disabled={n === null}
      onPress={turn}
      style={{ width, alignItems: "center", paddingHorizontal: 3 }}
    >
      <Animated.View style={{ transform: [{ scaleX }] }}>
        {back && n !== null ? (
          <View style={{ width: art, height: art, borderRadius: art / 2, backgroundColor: b.earned ? C.ink : C.tint, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: art * 0.3, lineHeight: art * 0.36, color: b.earned ? "#FFFFFF" : C.ink, fontVariant: ["tabular-nums"] }}>
              {fmtInt(n)}
            </Text>
            <Text numberOfLines={1} style={mono(Math.max(7.5, art * 0.095), true, b.earned ? "#FFFFFF" : C.gray, 0.08)}>{n === 1 ? "ROWER" : "ROWERS"}</Text>
            {pct !== null ? <Text numberOfLines={1} style={[mono(Math.max(7.5, art * 0.095), false, b.earned ? "#FFFFFF" : C.gray, 0.04), { marginTop: 2, opacity: 0.8 }]}>{pct < 1 && n > 0 ? "<1%" : `${Math.round(pct)}%`}</Text> : null}
          </View>
        ) : (
          <BadgeArt b={b} size={art} />
        )}
      </Animated.View>
      <Text numberOfLines={2} style={{ fontFamily: F.semi, fontSize: 12, lineHeight: 15, color: b.earned ? C.ink : C.gray, textAlign: "center", marginTop: 6 }}>
        {nameOf(b)}
      </Text>
      {back && b.earned ? (
        <Text numberOfLines={1} style={[mono(9, false, C.gray, 0.04), { marginTop: 3, textAlign: "center" }]}>
          {`Yours ${dateOf(b.earned)}`}
        </Text>
      ) : dated && b.earned ? (
        /* WHEN IT WAS REACHED (2026-12-09): a milestone's rung says its day
         * under its name; a distance adds the rower's fastest at it ("it can
         * just be your fastest version"). */
        <>
          <Text numberOfLines={1} style={[mono(9, false, C.gray, 0.04), { marginTop: 3, textAlign: "center" }]}>
            {dateOf(b.earned)}
          </Text>
          {typeof b.best === "number" ? (
            <Text numberOfLines={1} style={[mono(9, true, C.ink, 0.04), { marginTop: 3, textAlign: "center", fontVariant: ["tabular-nums"] }]}>
              Best {fmtClock(b.best, b.best < 3600)}
            </Text>
          ) : null}
        </>
      ) : had ? (
        <Text numberOfLines={1} style={[mono(9, false, C.gray, 0.04), { marginTop: 3, textAlign: "center", fontVariant: ["tabular-nums"] }]}>
          {fmtInt(had)} m
        </Text>
      ) : null}
      {next && !back ? (
        <Text numberOfLines={1} style={[mono(9, false, C.gray, 0.04), { marginTop: 3, textAlign: "center" }]}>
          Next: {nextWord(next)}
        </Text>
      ) : null}
    </Pressable>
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
 *   POSTER   ONE MEDAL A STAT (2026-12-09): under MILESTONES, every ladder
 *            as one medal, its highest rung earned (the first rung faint
 *            while none is), the day it was reached and "Next: …" under it;
 *            then the 100K months and the perfect months, a medal a month,
 *            as before ("there's not really like a way to condense those
 *            month badges"). Until that day the poster was family by
 *            family, every rung earned and the next faint. */
type Stat = { show: Badge; next: Badge | null; reached: boolean };
/* A ladder's medal: its highest rung earned, or its first while none is,
 * and the rung after the one shown. */
function statOf(rungs: Badge[]): Stat {
  const sorted = [...rungs].sort((a, b) => a.tier - b.tier);
  const hi = sorted.reduce<number>((at, b, i) => (b.earned ? i : at), -1);
  return { show: sorted[Math.max(0, hi)], next: hi >= 0 ? (sorted[hi + 1] ?? null) : null, reached: hi >= 0 };
}
const isAttendance = (b: Badge) => b.key.startsWith("attendance");
export function Badges({ num }: { num: number }) {
  const path = `/api/row100k/app/badges?num=${num}`;
  const { data, error } = useLoad(() => api<{ badges: Badge[] | null; next: string | null; close?: string[]; holders?: HolderCounts }>(path), [path], path);
  const [w, setW] = useState(0);
  /* A site from before the ladders: the same as no answer yet. */
  const stale = !!data?.badges && data.badges.some((b) => !b.family || !b.ladder);
  if (!data || stale) return <Text style={[mono(11, false, C.gray), { paddingVertical: 24 }]}>{error || stale ? "The milestones arrive with the next update of the site." : "Reading"}</Text>;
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
  /* THE STATS, a medal each, in the families' order (rows, meters, the
   * streak, the distances, the 10K day, the hour); the months and the
   * perfect months each a shelf of their own. A site from before
   * 2026-12-09 answers the firsts and the week streaks as ladders of their
   * own, and they are drawn as medals of their own. */
  const ladders = new Map<string, Badge[]>();
  for (const f of FAMILIES) for (const b of badges) if (b.family === f.family) ladders.set(b.ladder, [...(ladders.get(b.ladder) ?? []), b]);
  const all = [...ladders.values()];
  const stats = all.filter((l) => l[0].family !== "months" && !isAttendance(l[0])).map(statOf);
  const shelves: { label: string; items: Stat[]; dated: boolean }[] = [
    { label: "Milestones", items: stats, dated: true },
    { label: "100K months", items: all.filter((l) => l[0].family === "months").map(statOf), dated: false },
    { label: "Perfect attendance", items: all.filter((l) => isAttendance(l[0])).map(statOf), dated: false },
  ];
  /* X OF Y, recounted on the milestones (2026-12-09): a stat counts once
   * its first rung is reached, a month once it is made. */
  const units = shelves.flatMap((s) => s.items);
  const reached = units.filter((s) => s.reached).length;
  /* BIGGER (owner, 2026-11-30: "the badges need to be bigger ... They can
   * be a little bigger"): still four across, the art about 80 on a phone
   * (it was 66 at most), the cell's own 3 a side left around it; the earned
   * strip and the close cards sized up with it. */
  const cell = w > 0 ? Math.floor(w / 4) : 0;
  const art = Math.min(84, cell - 6);
  return (
    <HoldersCtx.Provider value={data.holders ?? null}>
    <View style={{ paddingTop: 18 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {close.map((b, i) => (
        <View key={b.key} accessible accessibilityLabel={`${nameOf(b)}. ${toGo(b)}`} style={{ marginTop: i ? 10 : 0, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, padding: 12, flexDirection: "row", gap: 14, alignItems: "center" }}>
          <BadgeArt b={b} size={68} lit />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>
              {nameOf(b)}
            </Text>
            <Meter f={b.progress ? b.progress.have / b.progress.need : 0} thin />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[mono(10, false, C.gray, 0.06), { marginTop: 6 }]}>
              {toGo(b)}
            </Text>
          </View>
        </View>
      ))}
      {next ? (
        <View accessible accessibilityLabel={`Next: ${nameOf(next)}`} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <BadgeArt b={next} size={56} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>
            {nameOf(next)}
          </Text>
          <Text style={mono(10, true, C.gray, 0.14)}>Next</Text>
        </View>
      ) : null}
      {recent.length ? (
        <>
          <Eye left="Earned" style={{ marginTop: close.length || next ? 30 : 0 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} {...sideways} contentContainerStyle={{ gap: 6 }}>
            {recent.map((b) => (
              <BadgeCell key={b.key} b={b} width={104} art={88} />
            ))}
          </ScrollView>
        </>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 34 }}>
        <Text style={{ fontFamily: F.black, fontSize: 28, color: C.ink, fontVariant: ["tabular-nums"] }}>
          {reached}
          <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}> of {units.length}</Text>
        </Text>
        <Text style={mono(10, true, C.gray, 0.14)}>Milestones</Text>
      </View>
      <Meter f={units.length ? reached / units.length : 0} />
      {cell > 0
        ? shelves.map((s) =>
            s.items.length ? (
              <View key={s.label}>
                <Eye left={s.label} right={`${s.items.filter((x) => x.reached).length} of ${s.items.length}`} style={{ marginTop: 30 }} />
                <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 16 }}>
                  {s.items.map((x) => (
                    <BadgeCell key={x.show.key} b={x.show} next={x.next} dated={s.dated} width={cell} art={art} />
                  ))}
                </View>
              </View>
            ) : null,
          )
        : null}
    </View>
    </HoldersCtx.Provider>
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
