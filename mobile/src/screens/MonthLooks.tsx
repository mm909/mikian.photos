import { useState } from "react";
import { Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Polygon, Rect, Stop } from "react-native-svg";
import { api, type RecordRow, type Stats } from "../api";
import { HourGrid, MonthGrid } from "../charts";
import { Eye } from "../site";
import { C, F, fmtClock, fmtInt, isDark } from "../theme";
import { useLoad } from "../ui";
import { peakOf } from "./badges";
import { MONTH_LOOKS, setMonthLook, type MonthLook } from "./eventsLook";

/* THE MONTH, ROW DEV'S (owner, 2026-12-16). Ten looks were drawn and three built that day (Blue, Peak,
 * Card; git has them at abb6b98a); reading the three he picked one: "I think I like the peak. I think we
 * gotta go with the peak ... not having it be flat is good." The card "can land eventually, but it's not
 * landing now, and that's okay. We don't need to force it." So there is one look, the peak:
 *
 *   the card on the events tab says four things: "that 1226 is kind of like ... the event name ... we
 *     could even drop the December there"; "I definitely care about how many meters I have. That 35 out
 *     of 100k"; "having everyone's meters there I think is also good"; "days left would be on there".
 *     No bar ("I don't like the bar"), no mark for the day ("I don't want a marker for where I should
 *     be"), no meters to go ("I don't want to show like 65,000 left"), no pace to the finish ("No, they
 *     shouldn't see where they land at this rate").
 *   the page: "Definitely you first." Its head is the drawing he liked best (round 1's blue, inside),
 *     on the peak: "the blue extended the whole way up the top, and then the stats for everyone, rowers
 *     and sessions, were not in the blue. And we still had the December 2026. We could remove the
 *     December 2026 and make that 12/26, but we had the dots up above." So: the app's own head in the
 *     peak's sky (App.tsx topBg), 12/26 and the days left over a square a day, the rower's meters big,
 *     the mountain; then, on the page's white, everyone's meters, the rowers and the rows.
 *   then the board, and under it "a bunch of stats for the month ... the same sort of stats that we have
 *     ... on that stat page."
 *
 * The store app draws none of this (Events.tsx, Board.tsx, App.tsx: devFor). */

export type MonthFigs = {
  /* "2026-12". */
  key: string;
  /* "1226": the card's name, the page's dateline and the named rungs' number. NO SLASH (owner,
     2026-12-16 night, of the built page: "When we do 12/26, we don't want that slash there. We just
     want the numbers, so no slash on this page"). */
  title: string;
  /* The rower's meters, null when nobody is signed in or theirs are hidden. */
  mine: number | null;
  /* Everyone's, null while the blackout hides anyone's. */
  all: number | null;
  rowers: number;
  /* Rows logged that month; read with the month's stats, so later than the rest. */
  rows?: number | null;
  /* The month's days and the day it has reached, for the squares. */
  days: number;
  day: number;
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

/* The peak's colours: the month's own ridge (badges.tsx peakOf), every month in the one blue. */
const peak = () => (isDark() ? { sky: ["#000000", "#2E2E2E"], rock: "#0B0B0B", water: "#000000", moon: "#F5F5F5", ink: "#F5F5F5", soft: "rgba(245,245,245,0.72)", rule: "rgba(245,245,245,0.25)" } : { sky: ["#00669E", "#49A9DE"], rock: "#00456C", water: "#00527F", moon: "#FFFFFF", ink: "#FFFFFF", soft: "rgba(255,255,255,0.82)", rule: "rgba(255,255,255,0.3)" });

/* The colour of the month's page at its very top, for the app's head over it (App.tsx topBg). */
export const monthTop = (): string => peak().sky[0];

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

const everyone = (f: MonthFigs) => (f.all !== null ? `Everyone · ${fmtInt(f.all)} m` : `${f.rowers} rowers`);

/* THE MONTH'S CARD ON THE EVENTS TAB: 1226 and the days left over the month's mountain, the rower's meters
   out of 100K and everyone's on the water.

   EVERY MONTH ITS OWN MOUNTAIN (owner, 2026-12-16 night, testing ROW Dev: "the events are now for the
   like 12/26, they're now mountains. Also, I want the other events, the other like 11/26, 10/26, and
   09/26 — I want those to also be redone as mountains, different ones, and we should have the intention
   that we select the mountain for this to be modeled after"). A month that is over wears the same card,
   "Final" where the days left were, over its own peak: the one its 100K badge is drawn from (badges.tsx
   PEAKS, chosen 2026-11-29 and fixed for good): 0926 Denali, 1026 Rainier, 1126 Whitney, 1226 Shasta,
   then Grand Teton, Half Dome, Hood, Longs Peak, Mount Washington, Pikes Peak, Mount Mitchell and Mauna
   Kea through 2027. One blue for all of them; the ridge is what tells them apart. Past 100K the rower's
   line is their meters alone, as the page's head has it. */
export function MonthCard({ f, onPress }: { f: MonthFigs; onPress: () => void }) {
  const [box, onLayout] = useBox();
  const k = peak();
  const label = `${f.title}. ${f.mine !== null ? (f.mine < 100_000 ? `${fmtInt(f.mine)} of 100,000 meters. ` : `${fmtInt(f.mine)} meters. `) : ""}${f.all !== null ? `Everyone, ${fmtInt(f.all)} meters. ` : ""}${f.left}.`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onLayout={onLayout} style={({ pressed }) => ({ marginBottom: 10, borderRadius: 16, overflow: "hidden", opacity: pressed ? 0.85 : 1, backgroundColor: k.water, borderWidth: isDark() ? 1.5 : 0, borderColor: "#F5F5F5" })}>
      <PeakScene month={f.key} w={box.w} h={box.h} shore={Math.max(0, box.h - 70)} rise={58} moon={[box.w - 30, 52]} uid={`c${f.key}`} />
      <View style={{ padding: 16 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 32, color: k.ink }}>{f.title}</Text>
          <Text style={[mono(10, k.ink, true), { marginTop: 4 }]}>{f.left}</Text>
        </View>
        <View style={{ height: 50 }} />
        {f.mine !== null ? <Text style={{ fontFamily: F.bold, fontSize: 17, color: k.ink, fontVariant: ["tabular-nums"] }}>{f.mine < 100_000 ? `${fmtInt(f.mine)} / 100K` : `${fmtInt(f.mine)} m`}</Text> : null}
        <Text numberOfLines={1} adjustsFontSizeToFit style={[mono(10, k.soft), { marginTop: 8 }]}>{everyone(f)}</Text>
      </View>
    </Pressable>
  );
}

/* THE HEAD OF THE MONTH'S PAGE. In the sky: 1226 and the days left on a rule, a square a day with the
   days gone filled, the rower's meters big, "of 100,000 meters"; the mountain; a strip of water. Then
   out of the blue, on the page: everyone's meters, the rowers, the rows, ruled apart. Nobody signed in,
   or theirs hidden: everyone's is the big one and the strip is the rowers and the rows. */
export function MonthHead({ f }: { f: MonthFigs }) {
  const [box, onLayout] = useBox();
  const k = peak();
  const big = f.mine !== null ? f.mine : f.all;
  const cells: [string, string][] = [];
  if (f.mine !== null && f.all !== null) cells.push(["Everyone", fmtInt(f.all)]);
  cells.push(["Rowers", fmtInt(f.rowers)]);
  cells.push(["Rows", typeof f.rows === "number" ? fmtInt(f.rows) : "–"]);
  const gone = Math.min(f.days, Math.max(0, f.day));
  return (
    <View>
      {/* A pull down shows more sky, not the page's white. */}
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: -600, height: 601, backgroundColor: k.sky[0] }} />
      <View onLayout={onLayout} style={{ backgroundColor: k.water, overflow: "hidden", borderBottomWidth: isDark() ? 1.5 : 0, borderColor: "#F5F5F5" }}>
        <PeakScene month={f.key} w={box.w} h={box.h} shore={Math.max(0, box.h - 30)} rise={84} moon={[box.w - 38, 132]} uid="h" />
        <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", borderBottomWidth: 2, borderColor: k.ink, paddingBottom: 8 }}>
            <Text style={mono(11, k.ink, true)}>{f.title}</Text>
            <Text style={mono(11, k.ink, true)}>{f.left}</Text>
          </View>
          <View accessibilityLabel={`Day ${gone} of ${f.days}`} style={{ flexDirection: "row", gap: 3, marginTop: 8 }}>
            {Array.from({ length: f.days }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 8, borderWidth: 1, borderColor: i < gone ? k.ink : k.rule, backgroundColor: i < gone ? k.ink : "transparent" }} />
            ))}
          </View>
          {big !== null ? (
            <View accessible accessibilityLabel={f.mine !== null ? `${fmtInt(big)} of 100,000 meters` : `${fmtInt(big)} meters, everyone`} style={{ marginTop: 14 }}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 64, lineHeight: 68, color: k.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(big)}</Text>
              <Text style={mono(11, k.soft)}>{f.mine === null ? "meters, everyone" : f.mine < 100_000 ? "of 100,000 meters" : "meters"}</Text>
            </View>
          ) : null}
          <View style={{ height: 112 }} />
        </View>
      </View>
      <View style={{ marginHorizontal: 20, flexDirection: "row", borderBottomWidth: 1, borderColor: C.line }}>
        {cells.map(([name, v], i) => (
          <View key={name} accessible accessibilityLabel={`${name}: ${v}`} style={{ flex: i === 0 && cells.length === 3 ? 1.35 : 1, paddingVertical: 14, paddingLeft: i ? 14 : 0, borderLeftWidth: i ? 1 : 0, borderColor: C.line }}>
            <Text style={mono(10, C.gray)}>{name}</Text>
            <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, marginTop: 3, fontVariant: ["tabular-nums"] }}>{v}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/* THE TIERS' COLOURS, BACK (owner, 2026-12-16: "remember in the old version ... they had a little bit
   different colors. They had like that tag was just a little bit different. So we should try to bring
   that back over"): the site's board wore them (row100k/theme.ts: 10K ink, 50K green, 100K the blue,
   .25M gold). A head's word and its rule take the tier's ink. NO GREEN (the same day, of the built
   board: "I don't like the green December athlete. I feel like that doesn't fit very well"): the 50K
   head is ink, as the 10K's. */
export const tierInk = (key: string): string => {
  const dark = isDark();
  if (key === "club") return C.accent;
  if (key === "t250" || key === "t1m") return dark ? "#E6C46B" : "#85661A";
  return C.ink;
};
/* THE CUTS OVER 100K, BACK (owner, 2026-12-16: "we don't separate out the 250K or 500, and we should
   bring those back ... We had one at 250K and one at 500K, and then the next one would be at 1
   million"). Named by the number alone (the same day: "let's default to 0.25m, 0.5m, and then 1m ... I
   don't have any lore for what those should be"), written as the site wrote its own, ".25M". */
/* THE NAMED RUNGS WEAR THE MONTH'S NUMBER (owner, 2026-12-16: "let's not do December athlete ... It's that
   12/26. 12/26 participant, 12/26 athlete"), and without its slash since that night ("no slash on this
   page"): 1226 Athlete, 1226 Participant. */
export const rungTitle = (key: string, mark: string, title: string): string => (key === "athlete" ? `${mark} Athlete` : key === "participant" ? `${mark} Participant` : title);
export const TOP_TIERS: { key: string; title: string; floor: number }[] = [
  { key: "t1m", title: "1M", floor: 1_000_000 },
  { key: "t500", title: ".5M", floor: 500_000 },
  { key: "t250", title: ".25M", floor: 250_000 },
];
/* FROM 250K A ROWER IS THEIR SPLIT (owner, 2026-12-16: "at 250K, I think you should get ID'd based off
   of the average split ... it's like a premium look ... the average split of all of your meters"): the
   tag before the name, in its tier's dress as the site's badges were (gold on black at .25M, white on
   ink at .5M, black on gold at 1M). The board stays in the order of the meters ("No, I think we still
   order them all by total meters rowed"). */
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

/* ROW DEV'S SWITCH AT THE FOOT OF THE PAGE: the month as built, or the page as the store app has it, a
   press apart (as Settings › Developer › Events tab has them). Not part of the look. */
export function LookStrip({ look }: { look: MonthLook }) {
  return (
    <View style={{ marginTop: 44, marginHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderColor: C.line, flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text style={[mono(10, C.gray), { flex: 1 }]}>ROW Dev · the month</Text>
      {MONTH_LOOKS.map((x) => {
        const on = x.n === look;
        return (
          <Pressable key={x.n} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={x.name} onPress={() => setMonthLook(x.n)} hitSlop={6} style={{ minWidth: 40, height: 34, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.ink : "transparent", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12, color: on ? C.paper : C.ink }}>{x.n === 0 ? "AS IS" : "NEW"}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
