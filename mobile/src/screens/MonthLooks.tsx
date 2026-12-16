import { useState } from "react";
import { Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Polygon, Rect, Stop } from "react-native-svg";
import { api, type RecordRow, type Stats } from "../api";
import { HourGrid, MonthGrid } from "../charts";
import { Logo } from "../logo";
import { Eye } from "../site";
import { C, F, fmtClock, fmtInt, isDark } from "../theme";
import { useLoad } from "../ui";
import { peakOf } from "./badges";
import { cardBox, skin } from "./RaceCards";
import { MONTH_LOOKS, setMonthLook, type MonthLook } from "./eventsLook";

/* THE MONTH'S LOOKS, ROW DEV'S (owner, 2026-12-16, reading the ten drawn looks,
 * .claude/100k-month-looks-2026-12-16.pdf):
 *
 *   the three kept: "I like the blue"; "I like the peak as well ... I like the idea of having these be
 *     connected to something outside of rowing"; and the trophies, "playing cards at the end ... maybe
 *     we could present it in a way that looks like a playing card ... you're going 1 through 12. So
 *     that's a playing card each." So: 1 Blue, 2 Peak (in the blue, nobody climbing it), 3 Card.
 *   what a card says: "that 1226 is kind of like ... the event name ... we could even drop the December
 *     there"; "I definitely care about how many meters I have. That 35 out of 100k"; "having everyone's
 *     meters there I think is also good"; "days left would be on there". And nothing else: no bar ("I
 *     don't like the bar"), no mark for the day ("I don't want a marker for where I should be"), no
 *     meters to go ("I don't want to show like 65,000 left"), no pace to the finish ("No, they
 *     shouldn't see where they land at this rate").
 *   the page: "the first is ... the header and then the leaderboard"; "Definitely you first"; "your
 *     meters ... and like everyone's a number of rowers and number of rows"; under the board, "a bunch
 *     of stats for the month ... We can reuse a significant amount of these modules".
 *
 * The store app draws none of this (Events.tsx, Board.tsx: devFor). */

export type MonthFigs = {
  /* "2026-12". */
  key: string;
  /* "1226". */
  title: string;
  /* The rower's meters, null when nobody is signed in or theirs are hidden. */
  mine: number | null;
  /* Everyone's, null while the blackout hides anyone's. */
  all: number | null;
  rowers: number;
  /* Rows logged that month; read with the month's stats, so later than the rest. */
  rows?: number | null;
  /* "16 days left", "Last day", "Final". */
  left: string;
};

/* TIME LEFT IN WORDS (owner, 2026-12-16, of the eight ways: "The words are probably good"). Today counts. */
export const leftWords = (days: number, day: number, live: boolean): string => {
  if (!live) return "Final";
  const n = Math.max(1, days - day + 1);
  return n === 1 ? "Last day" : `${n} days left`;
};

const mono = (size: number, color: string, bold = false) => ({ fontFamily: bold ? F.monoBold : F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });

/* THE BLUE: white on the accent. The dark look has no blue (CLAUDE.md), so there it is black on white. */
const blue = () => (isDark() ? { bg: "#F5F5F5", ink: "#000000", soft: "rgba(0,0,0,0.62)", rule: "rgba(0,0,0,0.2)" } : { bg: "#0077B6", ink: "#FFFFFF", soft: "rgba(255,255,255,0.8)", rule: "rgba(255,255,255,0.32)" });
/* The peak's colours: the month's own ridge (badges.tsx peakOf), every month in the one blue. */
const peak = () => (isDark() ? { sky: ["#000000", "#2E2E2E"], rock: "#0B0B0B", water: "#000000", moon: "#F5F5F5", ink: "#F5F5F5", soft: "rgba(245,245,245,0.72)", rule: "rgba(245,245,245,0.25)" } : { sky: ["#00669E", "#49A9DE"], rock: "#00456C", water: "#00527F", moon: "#FFFFFF", ink: "#FFFFFF", soft: "rgba(255,255,255,0.82)", rule: "rgba(255,255,255,0.3)" });

function useBox(): [{ w: number; h: number }, (e: LayoutChangeEvent) => void] {
  const [box, setBox] = useState({ w: 0, h: 0 });
  return [box, (e) => {
    const { width, height } = e.nativeEvent.layout;
    const w = Math.round(width), h = Math.round(height);
    if (w !== box.w || h !== box.h) setBox({ w, h });
  }];
}

/* The month's mountain over still water: the peak with its snow, and the moon. `shore` is where the
   water starts, from the top; `rise` how tall the peak stands; `moon` where the moon hangs, clear of
   the words. Nobody is on it (owner, 2026-12-16: "I don't know if I like the graphic of like someone
   summiting this peak"). */
function PeakScene({ month, w, h, shore, rise, moon, uid }: { month: string; w: number; h: number; shore: number; rise: number; moon: [number, number]; uid: string }) {
  if (!w || !h) return null;
  const p = peakOf(month);
  const k = peak();
  const y = (v: number, dv = 0) => shore - (Math.max(0, 0.78 - Math.min(0.78, v + dv)) / 0.64) * rise;
  const ridge = (dv: number) => [`0,${shore}`, ...p.ridge.map(([u, v]) => `${(u * w).toFixed(1)},${y(v, dv).toFixed(1)}`), `${w},${shore}`].join(" ");
  return (
    <Svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id={`sky${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={k.sky[0]} />
          <Stop offset="1" stopColor={k.sky[1]} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={shore} fill={`url(#sky${uid})`} />
      <Circle cx={moon[0]} cy={moon[1]} r={7} fill={k.moon} opacity={0.95} />
      {p.snow ? <Polygon points={ridge(0)} fill="#FFFFFF" /> : null}
      <Polygon points={ridge(p.snow ? 0.07 : 0)} fill={k.rock} />
      <Rect x={0} y={shore} width={w} height={Math.max(0, h - shore)} fill={k.water} />
    </Svg>
  );
}

/* THE MONTH AS A PLAYING CARD (owner, 2026-12-16: "for race day, we gave away medals with silver
   writing and a black playing card. For race day 2, we're going to have singles with black ink on a
   red playing card ... you're going 1 through 12. So that's a playing card each"): the months run ace
   to queen, January to December, white ink on the blue; the pip is the ROW mark. The king is left for
   the year. */
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q"];
export const rankOf = (key: string): string => RANKS[Number(key.slice(5, 7)) - 1] ?? "";
export function PlayingCard({ month, w }: { month: string; w: number }) {
  const h = Math.round(w * 1.4);
  const k = blue();
  const rank = rankOf(month);
  const rs = w * (rank.length > 1 ? 0.17 : 0.21);
  const corner = (flip: boolean) => (
    <View style={{ position: "absolute", ...(flip ? { right: w * 0.1, bottom: w * 0.09, transform: [{ rotate: "180deg" }] } : { left: w * 0.1, top: w * 0.09 }), alignItems: "center" }}>
      <Text style={{ fontFamily: F.black, fontSize: rs, lineHeight: rs * 1.05, color: k.ink }}>{rank}</Text>
      <Logo size={w * 0.15} color={k.ink} strokeWidth={15.5} />
    </View>
  );
  return (
    <View accessible accessibilityLabel={`The ${rank === "A" ? "ace" : rank === "J" ? "jack" : rank === "Q" ? "queen" : rank}, this month's card`} style={{ width: w, height: h, borderRadius: w * 0.1, backgroundColor: k.bg, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <View style={{ position: "absolute", left: w * 0.06, right: w * 0.06, top: w * 0.06, bottom: w * 0.06, borderRadius: w * 0.07, borderWidth: 1, borderColor: k.rule }} />
      {corner(false)}
      {corner(true)}
      <Logo size={w * 0.44} color={k.ink} />
    </View>
  );
}

/* "35,000 / 100K": the rower's, the goal smaller beside it. */
function Mine({ v, size, ink, soft }: { v: number; size: number; ink: string; soft: string }) {
  return (
    <Text accessibilityLabel={`${fmtInt(v)} of 100,000 meters`} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: size, lineHeight: size * 1.08, color: ink, fontVariant: ["tabular-nums"] }}>
      {fmtInt(v)}
      <Text style={{ fontFamily: F.bold, fontSize: size * 0.42, color: soft }}> / 100K</Text>
    </Text>
  );
}
const everyone = (f: MonthFigs) => (f.all !== null ? `Everyone · ${fmtInt(f.all)} m` : `${f.rowers} rowers`);

/* THE MONTH'S CARD ON THE EVENTS TAB, three looks. */
export function MonthCard({ look, f, onPress }: { look: MonthLook; f: MonthFigs; onPress: () => void }) {
  const [box, onLayout] = useBox();
  const label = `${f.title}. ${f.mine !== null ? `${fmtInt(f.mine)} of 100,000 meters. ` : ""}${f.all !== null ? `Everyone, ${fmtInt(f.all)} meters. ` : ""}${f.left}.`;
  if (look === 3) {
    /* 3 · CARD: the plain card, the month's playing card at its right. */
    const k = skin(false);
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [cardBox(k, pressed), { marginBottom: 10, flexDirection: "row", alignItems: "center", gap: 14 }]}>
        <View style={{ flex: 1 }}>
          <Text style={mono(10, k.gray)}>{f.left}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 32, color: k.ink, marginTop: 6 }}>{f.title}</Text>
          {f.mine !== null ? <Text style={{ fontFamily: F.bold, fontSize: 17, color: k.ink, marginTop: 8, fontVariant: ["tabular-nums"] }}>{`${fmtInt(f.mine)} / 100K`}</Text> : null}
          <Text numberOfLines={1} adjustsFontSizeToFit style={[mono(10, k.gray), { marginTop: 8 }]}>{everyone(f)}</Text>
        </View>
        <PlayingCard month={f.key} w={66} />
      </Pressable>
    );
  }
  const k = look === 2 ? peak() : blue();
  const dark = isDark();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onLayout={onLayout} style={({ pressed }) => ({ marginBottom: 10, borderRadius: 16, overflow: "hidden", opacity: pressed ? 0.85 : 1, backgroundColor: look === 2 ? peak().water : blue().bg, borderWidth: look === 2 && dark ? 1.5 : 0, borderColor: "#F5F5F5" })}>
      {/* 2 · PEAK: the month's mountain behind the numbers; 1 · BLUE: the flat blue. */}
      {look === 2 ? <PeakScene month={f.key} w={box.w} h={box.h} shore={Math.max(0, box.h - 70)} rise={58} moon={[box.w - 30, 52]} uid="c" /> : null}
      <View style={{ padding: 16 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 32, color: k.ink }}>{f.title}</Text>
          <Text style={[mono(10, k.ink, true), { marginTop: 4 }]}>{f.left}</Text>
        </View>
        <View style={{ height: look === 2 ? 50 : 14 }} />
        {f.mine !== null ? <Text style={{ fontFamily: F.bold, fontSize: 17, color: k.ink, fontVariant: ["tabular-nums"] }}>{`${fmtInt(f.mine)} / 100K`}</Text> : null}
        <Text numberOfLines={1} adjustsFontSizeToFit style={[mono(10, k.soft), { marginTop: 8 }]}>{everyone(f)}</Text>
      </View>
    </Pressable>
  );
}

/* Everyone's meters, the rowers and the rows, side by side under the rower's own. */
function Three({ f, ink, soft, rule }: { f: MonthFigs; ink: string; soft: string; rule: string }) {
  const cells: [string, string][] = [];
  if (f.mine !== null && f.all !== null) cells.push(["Everyone", fmtInt(f.all)]);
  cells.push(["Rowers", fmtInt(f.rowers)]);
  cells.push(["Rows", typeof f.rows === "number" ? fmtInt(f.rows) : "–"]);
  return (
    <View style={{ flexDirection: "row", borderTopWidth: 1, borderColor: rule, paddingTop: 12 }}>
      {cells.map(([k, v], i) => (
        <View key={k} accessible accessibilityLabel={`${k}: ${v}`} style={{ flex: i === 0 && cells.length === 3 ? 1.5 : 1 }}>
          <Text style={mono(10, soft)}>{k}</Text>
          <Text style={{ fontFamily: F.bold, fontSize: 20, color: ink, marginTop: 3, fontVariant: ["tabular-nums"] }}>{v}</Text>
        </View>
      ))}
    </View>
  );
}

/* THE HEAD OF THE MONTH'S PAGE, three looks: the rower's meters first and big, then everyone's, the
   rowers and the rows. Nobody signed in, or theirs hidden: everyone's is the big one. */
export function MonthHead({ look, f }: { look: MonthLook; f: MonthFigs }) {
  const [box, onLayout] = useBox();
  const big = (ink: string, soft: string, size: number) =>
    f.mine !== null ? (
      <Mine v={f.mine} size={size} ink={ink} soft={soft} />
    ) : f.all !== null ? (
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: size, lineHeight: size * 1.08, color: ink, fontVariant: ["tabular-nums"] }}>
        {fmtInt(f.all)}
        <Text style={{ fontFamily: F.bold, fontSize: size * 0.42, color: soft }}> m</Text>
      </Text>
    ) : null;
  if (look === 3) {
    /* 3 · CARD: the month's card big at the left, the numbers on the page beside it. */
    return (
      <View style={{ paddingHorizontal: 20, paddingTop: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
          <PlayingCard month={f.key} w={104} />
          <View style={{ flex: 1 }}>
            <Text style={mono(11, C.gray, true)}>{f.left}</Text>
            <View style={{ marginTop: 8 }}>{big(f.mine !== null ? C.accent : C.ink, C.gray, 44)}</View>
          </View>
        </View>
        <View style={{ marginTop: 18 }}>
          <Three f={f} ink={C.ink} soft={C.gray} rule={C.ink} />
        </View>
      </View>
    );
  }
  const k = look === 2 ? peak() : blue();
  return (
    <View onLayout={onLayout} style={{ backgroundColor: look === 2 ? peak().water : blue().bg, overflow: "hidden", borderBottomWidth: look === 2 && isDark() ? 1.5 : 0, borderColor: "#F5F5F5" }}>
      {look === 2 ? <PeakScene month={f.key} w={box.w} h={box.h} shore={Math.max(0, box.h - 86)} rise={84} moon={[box.w - 34, 70]} uid="h" /> : null}
      <View style={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 18 }}>
        <Text style={[mono(11, k.ink, true), { textAlign: "right" }]}>{f.left}</Text>
        <View style={{ marginTop: 6 }}>{big(k.ink, k.soft, 58)}</View>
        <View style={{ height: look === 2 ? 92 : 20 }} />
        <Three f={f} ink={k.ink} soft={k.soft} rule={k.rule} />
      </View>
    </View>
  );
}

/* THE TIERS' COLOURS, BACK (owner, 2026-12-16: "remember in the old version ... they had a little bit
   different colors. They had like that tag was just a little bit different. So we should try to bring
   that back over"): the site's board wore them (row100k/theme.ts: 10K ink, 50K green, 100K the blue,
   .25M gold). A head's word and its rule take the tier's ink. */
export const tierInk = (key: string): string => {
  const dark = isDark();
  if (key === "athlete") return dark ? "#6FCB95" : "#256E45";
  if (key === "club") return C.accent;
  if (key === "t250" || key === "t1m") return dark ? "#E6C46B" : "#85661A";
  return C.ink;
};
/* THE CUTS OVER 100K, BACK (owner, 2026-12-16: "we don't separate out the 250K or 500, and we should
   bring those back ... We had one at 250K and one at 500K, and then the next one would be at 1
   million"). The site's names for the two it had (row100k.ts TIERS: ".25M", "Lights out"). */
export const TOP_TIERS: { key: string; title: string; floor: number }[] = [
  { key: "t1m", title: "1M", floor: 1_000_000 },
  { key: "t500", title: "Lights out", floor: 500_000 },
  { key: "t250", title: ".25M", floor: 250_000 },
];
/* FROM 250K A ROWER IS THEIR SPLIT (owner, 2026-12-16: "at 250K, I think you should get ID'd based off
   of the average split ... it's like a premium look ... the average split of all of your meters"): the
   tag before the name, in its tier's dress as the site's badges were (gold on black at .25M, white on
   ink at Lights out, black on gold at 1M). */
export function SplitTag({ pace, tier }: { pace: string; tier: string }) {
  const d = tier === "t1m" ? { bg: "#E6C46B", fg: "#15171A", edge: "#E6C46B" } : tier === "t500" ? { bg: isDark() ? "#F5F5F5" : "#15171A", fg: isDark() ? "#000000" : "#FFFFFF", edge: isDark() ? "#F5F5F5" : "#15171A" } : { bg: "#15171A", fg: "#E6C46B", edge: "#E6C46B" };
  return (
    <View accessible accessibilityLabel={`Average split ${pace}`} style={{ backgroundColor: d.bg, borderWidth: 1, borderColor: d.edge, borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1 }}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 11, color: d.fg, fontVariant: ["tabular-nums"] }}>{pace}</Text>
    </View>
  );
}

/* UNDER THE BOARD, THE MONTH (owner, 2026-12-16: "this page should also have a bunch of stats for the
   month ... We can reuse a significant amount of these modules ... But at first, it should be that the
   leaderboard"): the month's bests, its days and its hours, the stats tab's own pieces and its own read
   (api/row100k/stats). */
type StatsData = { data: Stats & { thresholds?: number[] } };
export const monthStatsPath = (key: string) => `/api/row100k/stats?m=${key}`;
export function useMonthStats(key: string | null) {
  return useLoad(() => (key ? api<StatsData>(monthStatsPath(key)) : Promise.resolve(null)), [key], key ? monthStatsPath(key) : null);
}
const BESTS: { key: "5000" | "10000" | "longest" | "bigday"; label: string; time?: boolean }[] = [
  { key: "5000", label: "Fastest 5K", time: true },
  { key: "10000", label: "Fastest 10K", time: true },
  { key: "longest", label: "Longest row" },
  { key: "bigday", label: "Biggest day" },
];
const marksOf = (byDay: Record<string, number>): [number, number, number] => {
  const v = Object.values(byDay).filter((m) => m > 0).sort((a, b) => a - b);
  const at = (q: number) => v[Math.min(v.length - 1, Math.floor(q * v.length))] ?? 0;
  return [at(0.25), at(0.5), at(0.75)];
};
export function MonthFoot({ s, onRower }: { s: (Stats & { thresholds?: number[] }) | null; onRower: (n: number) => void }) {
  if (!s || s.period.kind !== "month") return null;
  const bests = BESTS.map((b) => ({ b, r: (s.records[b.key] ?? []).find((r: RecordRow) => !r.masked && !r.unranked) })).filter((x): x is { b: (typeof BESTS)[number]; r: RecordRow } => !!x.r);
  return (
    <View style={{ paddingHorizontal: 20 }}>
      {bests.length ? (
        <>
          <Eye left="The month's bests" />
          {bests.map(({ b, r }) => (
            <Pressable key={b.key} accessibilityRole="link" accessibilityLabel={`${b.label}: ${r.name}`} onPress={() => onRower(r.rowerNumber)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 44, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
              <Text style={[mono(10, C.gray), { width: 104 }]}>{b.label}</Text>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>{r.name}</Text>
              <Text style={{ fontFamily: F.mono, fontSize: 13, color: C.ink, fontVariant: ["tabular-nums"] }}>{b.time ? fmtClock(r.value) : `${fmtInt(r.value)} m`}</Text>
            </Pressable>
          ))}
        </>
      ) : null}
      <Eye left="The days" right={<Text style={mono(11, C.gray)}>Everyone's meters</Text>} />
      <MonthGrid month={s.month} byDay={s.communityByDay} today={s.liveMonth ? s.todayDay + 1 : undefined} marks={(s.thresholds?.length === 3 ? s.thresholds : marksOf(s.communityByDay)) as [number, number, number]} />
      {s.hourGrid.length ? (
        <>
          <Eye left="The hours" />
          <HourGrid grid={s.hourGrid} />
        </>
      ) : null}
    </View>
  );
}

/* ROW DEV'S SWITCH AT THE FOOT OF THE PAGE: the three looks a press apart, as Settings › Developer ›
   Events tab has them. Not part of any look. */
export function LookStrip({ look }: { look: MonthLook }) {
  return (
    <View style={{ marginTop: 44, marginHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderColor: C.line, flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text style={[mono(10, C.gray), { flex: 1 }]}>ROW Dev · look</Text>
      {MONTH_LOOKS.map((x) => {
        const on = x.n === look;
        return (
          <Pressable key={x.n} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`Look ${x.n}, ${x.name}`} onPress={() => setMonthLook(x.n)} hitSlop={6} style={{ minWidth: 40, height: 34, paddingHorizontal: 8, borderRadius: 8, borderWidth: 1, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.ink : "transparent", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12, color: on ? C.paper : C.ink }}>{x.n === 0 ? "AS IS" : x.n}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
