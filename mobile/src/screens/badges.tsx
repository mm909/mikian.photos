import { useId, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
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
/* A month's own enamel and emblem, January first ("every month should have
 * its own like icon ... a theme for the season"): frost, heart, clover,
 * rain, bloom, sun, fireworks, wave, harvest, lantern, maple, snow. */
const MONTH_ENAMEL = ["#4A7FA7", "#C2255C", "#2B8A3E", "#1C7ED6", "#D6336C", "#F59F00", "#3B5BDB", "#0B7285", "#B08900", "#D9480F", "#A2401C", "#1864AB"];
const SHORT_MONTH = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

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
const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + 36 * i) * Math.PI) / 180;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`;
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
 * ladder is a richer metal and more on the plate: bronze bare; silver an
 * inner ring; gold a second, beaded ring; platinum and up a star under the
 * plate for each rung past gold; the top black and gold. Locked, the same
 * badge faint ("I could see it ... not highlighted"). */
export function BadgeArt({ b, size, lit }: { b: Badge; size: number; lit?: boolean }) {
  const uid = useId().replace(/[^A-Za-z0-9]/g, "");
  const on = lit ?? !!b.earned;
  const lv = levelOf(b.tier ?? 1, b.tiers ?? 1);
  const [light, mid, dark] = METALS[lv];
  const fam = FAMILIES.find((f) => f.family === b.family) ?? FAMILIES[0];
  const mo = b.month ? Number(b.month.slice(5, 7)) - 1 : -1;
  const enamel = mo >= 0 ? MONTH_ENAMEL[mo] : b.key.startsWith("weeks-") ? WEEKS_ENAMEL : fam.enamel;
  const fig = figureOf(b);
  const word = timeWord(b.key);
  const stars = Math.max(0, lv - 2);
  /* The drop's middle sits low; the rest at the middle. */
  const cy = b.family === "meters" ? 38 : 32;
  const figSize = fig.length >= 4 ? 9 : fig.length === 3 ? 10.5 : 12.5;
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
      {/* the plate sits a little high, to leave the stars room under it */}
      <G transform={stars ? "translate(0 -3) translate(32 32) scale(0.9) translate(-32 -32)" : undefined}>
        <Plate family={b.family} fill={`url(#m${uid})`} stroke={dark} strokeWidth={1} />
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
        {mo >= 0 ? (
          <>
            <MonthEmblem mo={mo} />
            <SvgText x={C0} y={44} textAnchor="middle" fontFamily={F.monoBold} fontSize={8} fill="#FFFFFF" letterSpacing={0.8}>
              {SHORT_MONTH[mo]}
            </SvgText>
          </>
        ) : word ? (
          <>
            <SvgText x={C0} y={27} textAnchor="middle" fontFamily={F.monoBold} fontSize={6.5} fill="#FFFFFF" letterSpacing={0.6}>
              {word}
            </SvgText>
            <SvgText x={C0} y={38.5} textAnchor="middle" fontFamily={F.black} fontSize={figSize} fill="#FFFFFF">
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
      {stars
        ? Array.from({ length: stars }, (_, i) => <Polygon key={i} points={star(C0 + (i - (stars - 1) / 2) * 9, 59, 3.8)} fill="#F2C230" stroke="#7A5508" strokeWidth={0.6} />)
        : null}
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

/* THE SEASON'S EMBLEM over a month's name, about (32, 27). */
function MonthEmblem({ mo }: { mo: number }) {
  const s = { stroke: "#FFFFFF", strokeWidth: 1.6, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const W = "#FFFFFF";
  switch (mo) {
    case 0: /* frost: icicles */
      return <Path d="M22 20 H42 M24 20 L26 30 L28 20 M30 20 L32 34 L34 20 M36 20 L38 28 L40 20" {...s} />;
    case 1: /* a heart */
      return <Path d="M32 35 C24 29 21 25.5 21 22 C21 19 23.5 17 26.2 17 C28.6 17 30.6 18.4 32 20.6 C33.4 18.4 35.4 17 37.8 17 C40.5 17 43 19 43 22 C43 25.5 40 29 32 35 Z" fill={W} />;
    case 2: /* clover */
      return (
        <>
          <Circle cx={32} cy={21} r={4.2} fill={W} />
          <Circle cx={27.4} cy={27} r={4.2} fill={W} />
          <Circle cx={36.6} cy={27} r={4.2} fill={W} />
          <Path d="M32 27 C32 31 33 33.5 35 35.5" {...s} />
        </>
      );
    case 3: /* rain: drops under a cloud */
      return (
        <>
          <Path d="M24 26 C21 26 21 21.5 24.5 21.3 C25 17.5 30.5 16.5 32.5 19.5 C35.5 17.5 40 19.5 39.5 23 C42.5 23.5 42 26 39.5 26 Z" fill={W} />
          <Path d="M26 30 L25 33 M32 30 L31 34 M38 30 L37 33" {...s} />
        </>
      );
    case 4: /* bloom: five petals */
      return (
        <>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = ((-90 + 72 * i) * Math.PI) / 180;
            return <Circle key={i} cx={32 + 5.2 * Math.cos(a)} cy={26 + 5.2 * Math.sin(a)} r={3.6} fill={W} />;
          })}
          <Circle cx={32} cy={26} r={2.4} fill={MONTH_ENAMEL[4]} />
        </>
      );
    case 5: /* sun */
      return (
        <>
          <Circle cx={32} cy={26} r={4.8} fill={W} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i * 45 * Math.PI) / 180;
            return <Line key={i} x1={32 + 7.5 * Math.cos(a)} y1={26 + 7.5 * Math.sin(a)} x2={32 + 10 * Math.cos(a)} y2={26 + 10 * Math.sin(a)} {...s} />;
          })}
        </>
      );
    case 6: /* fireworks */
      return (
        <>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = ((i * 45 + 22.5) * Math.PI) / 180;
            return <Line key={i} x1={32 + 3 * Math.cos(a)} y1={26 + 3 * Math.sin(a)} x2={32 + 8.5 * Math.cos(a)} y2={26 + 8.5 * Math.sin(a)} {...s} />;
          })}
          <Circle cx={32} cy={26} r={1.4} fill={W} />
        </>
      );
    case 7: /* a wave */
      return (
        <>
          <Path d="M21 25 C24 21 27 21 29 24 C31 27 34 27 36 24 C38 21 41 21 43 25" {...s} />
          <Path d="M21 31 C24 27 27 27 29 30 C31 33 34 33 36 30 C38 27 41 27 43 31" {...s} />
        </>
      );
    case 8: /* harvest: a stalk of wheat */
      return (
        <>
          <Line x1={32} y1={18} x2={32} y2={35} {...s} />
          {[0, 1, 2].map((i) => (
            <G key={i}>
              <Path d={`M32 ${21 + i * 4.5} C29 ${20 + i * 4.5} 27.5 ${18 + i * 4.5} 27.5 ${16.5 + i * 4.5} C30 ${17 + i * 4.5} 31.5 ${18.5 + i * 4.5} 32 ${21 + i * 4.5} Z`} fill={W} />
              <Path d={`M32 ${21 + i * 4.5} C35 ${20 + i * 4.5} 36.5 ${18 + i * 4.5} 36.5 ${16.5 + i * 4.5} C34 ${17 + i * 4.5} 32.5 ${18.5 + i * 4.5} 32 ${21 + i * 4.5} Z`} fill={W} />
            </G>
          ))}
        </>
      );
    case 9: /* a lantern pumpkin */
      return (
        <>
          <Path d="M32 21 C26 20 22.5 23 22.5 27.5 C22.5 32 26.5 34.5 32 34.5 C37.5 34.5 41.5 32 41.5 27.5 C41.5 23 38 20 32 21 Z" fill={W} />
          <Path d="M32 21 C30 24 30 31 32 34.5 C34 31 34 24 32 21" fill="none" stroke={MONTH_ENAMEL[9]} strokeWidth={1} />
          <Path d="M32 21 C32 19 33 17.5 35 17" {...s} />
        </>
      );
    case 10: {
      /* a maple leaf */
      const half = [
        [32, 15],
        [34.3, 19.4],
        [37.6, 17.6],
        [36.9, 22.4],
        [41.8, 21.6],
        [39.6, 25.4],
        [41.4, 27.2],
        [35.2, 28.2],
        [33.4, 31],
      ];
      const pts = [...half, [32, 31.2], ...[...half].reverse().map(([x, y]) => [64 - x, y])].map(([x, y]) => `${x},${y}`).join(" ");
      return (
        <>
          <Polygon points={pts} fill={W} />
          <Line x1={32} y1={30} x2={32} y2={35} {...s} />
        </>
      );
    }
    default: /* snow: a snowflake */
      return (
        <>
          {[0, 1, 2].map((i) => {
            const a = ((90 + i * 60) * Math.PI) / 180;
            const dx = 8.5 * Math.cos(a);
            const dy = 8.5 * Math.sin(a);
            return <Line key={i} x1={32 - dx} y1={26 - dy} x2={32 + dx} y2={26 + dy} {...s} />;
          })}
          <Circle cx={32} cy={26} r={1.6} fill={W} />
        </>
      );
  }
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
  return (
    <Pressable onPress={turn} accessibilityRole="button" accessibilityLabel={`${b.name}. ${e ? `Earned ${dateOf(e)}, ${e.slice(0, 4)}` : b.line}`} hitSlop={4}>
      <View style={{ width: size, height: size }}>
        <Animated.View style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, face("0deg", "180deg", [1, 1, 0, 0])]}>
          <BadgeArt b={b} size={size} />
        </Animated.View>
        <Animated.View
          style={[
            { position: "absolute", top: 0, left: 0, width: size, height: size, borderRadius: size, backgroundColor: C.tint, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", padding: size * 0.08 },
            face("180deg", "360deg", [0, 0, 1, 1]),
          ]}
        >
          {e ? (
            <>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: size * 0.17, color: C.ink }}>
                {dateOf(e)}
              </Text>
              <Text style={mono(Math.max(8, size * 0.12), false, C.gray)}>{e.slice(0, 4)}</Text>
            </>
          ) : (
            <Text numberOfLines={4} adjustsFontSizeToFit style={{ fontFamily: F.semi, fontSize: size * 0.13, lineHeight: size * 0.165, color: C.ink, textAlign: "center" }}>
              {b.line}
            </Text>
          )}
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
