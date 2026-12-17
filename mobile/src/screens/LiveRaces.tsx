import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { MAX_W } from "../layout";
import { C, F, fmtInt } from "../theme";
import { Avatar, sideways } from "../ui";
import { InTag, type Race, type RaceExtra, type Skin } from "./RaceCards";
import { raceSeconds, raceWords } from "../erg/raceWorkout";

/* LIVE RACES, AND THE LIST (12-16; one look of each since 2026-12-17: "stay with the current races page").
 *
 *   LiveCardBody  a race card on the water, under its head (RaceCards.tsx RaceCard): the leader's meters big
 *                 and their name, the course as a line with the leader's dot on it, who is rowing.
 *   RaceList      the races page's list and the events tab's: the live races across the top, a swipe
 *                 (Fig. 231, kept); the rest under it, by when. */

const mono = (size: number, color: string) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
const LIVE_RED = "#E5332A";

/* ---------------------------------------------------------------- glyphs */

/* Rowers: two heads and shoulders, the one in front over the one behind. */
export function RowersGlyph({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <Svg width={size * 1.3} height={size} viewBox="0 0 26 20">
      <Circle cx={17} cy={6} r={4} fill={color} opacity={0.5} />
      <Path d="M10 20c0-4.4 3.1-7.5 7-7.5s7 3.1 7 7.5z" fill={color} opacity={0.5} />
      <Circle cx={9} cy={6.5} r={4.5} fill={color} />
      <Path d="M1 20c0-4.8 3.6-8 8-8s8 3.2 8 8z" fill={color} />
    </Svg>
  );
}
/* A glyph and its number, side by side. */
export function Count({ glyph, n, color, size = 12 }: { glyph: ReactNode; n: number | string; color: string; size?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      {glyph}
      <Text style={{ fontFamily: F.monoBold, fontSize: size, color, fontVariant: ["tabular-nums"] }}>{typeof n === "number" ? fmtInt(n) : n}</Text>
    </View>
  );
}
export function LiveDot({ size = 8 }: { size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: LIVE_RED }} />;
}

/* ---------------------------------------------------------------- the live card */

function Faces({ x, k, size = 24 }: { x: RaceExtra | undefined; k: Skin; size?: number }) {
  if (!x?.faces.length) return null;
  return (
    <View style={{ flexDirection: "row" }}>
      {x.faces.slice(0, 3).map((f, i) => (
        <View key={`${f.name}-${i}`} style={{ marginLeft: i ? -size * 0.3 : 0, borderRadius: size, borderWidth: 2, borderColor: k.bg }}>
          <Avatar uri={f.avatar} name={f.name} num={f.num || null} size={size} />
        </View>
      ))}
    </View>
  );
}

/* THE COURSE: 0 to the finish post, filled to the leader's dot. */
function CourseLine({ frac, k }: { frac: number | null; k: Skin }) {
  const [w, setW] = useState(0);
  const x = Math.max(0, Math.min(1, frac ?? 0)) * Math.max(0, w - 2);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 18, justifyContent: "center" }}>
      <View style={{ position: "absolute", left: 0, right: 0, height: 6, borderRadius: 3, backgroundColor: k.track }} />
      {frac !== null ? <View style={{ position: "absolute", left: 0, width: x, height: 6, borderRadius: 3, backgroundColor: k.ink }} /> : null}
      <View style={{ position: "absolute", right: 0, width: 3, height: 18, backgroundColor: k.ink }} />
      {frac !== null && w ? <View style={{ position: "absolute", left: Math.max(0, x - 8), width: 16, height: 16, borderRadius: 8, backgroundColor: k.bg, borderWidth: 4, borderColor: k.ink }} /> : null}
    </View>
  );
}

/* The card's body once its gun has gone; `at` the leader's meters now (RaceCards.tsx leaderNow). */
export function LiveCardBody({ r, x, k, at, youIn }: { r: Race; x?: RaceExtra; k: Skin; at: number | null; youIn: boolean }) {
  const lead = x?.leader ?? null;
  const home = !!lead?.ended;
  /* A race by the clock (12-16c, erg/raceWorkout.ts): its course is the race clock, not the meters. */
  const clockS = raceSeconds(r);
  const frac = clockS ? Math.min(1, Math.max(0, (Date.now() - r.startsAt) / 1000 / clockS)) : lead && at !== null && r.meters > 0 ? at / r.meters : null;
  return (
    <>
      <Text style={mono(9.5, k.gray)}>{lead ? (home ? "Won" : "Leading") : "On the water"}</Text>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 27, lineHeight: 32, color: k.ink, fontVariant: ["tabular-nums"] }}>{lead && at !== null ? (home && lead.time && !clockS ? lead.time : `${fmtInt(at)} m`) : raceWords(r)}</Text>
        {lead ? <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.bold, fontSize: 15, color: k.ink }}>{lead.name.split(" ")[0]}</Text> : null}
      </View>
      <View style={{ marginTop: 5 }}>
        <CourseLine frac={frac} k={k} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, minHeight: 26 }}>
        <Faces x={x} k={k} size={22} />
        <Count glyph={<RowersGlyph color={k.gray} size={13} />} n={r.joined.length} color={k.gray} />
        <View style={{ flex: 1 }} />
        {youIn ? <InTag k={k} /> : null}
      </View>
    </>
  );
}

/* ---------------------------------------------------------------- the list */

/* UPCOMING, BY WHEN (owner, 2026-12-16 night: "No 1K/2K/5K pills, no In 5 / In 30 chips. Time as horizontal
   dividers (starting in 5 min / 30 min / later), maybe collapsible"): a rule with its words and how many,
   the races under it; a press on the rule folds it. Within five and thirty minutes the best first
   (rankJoinable's order, as handed in); later today, then each day after, by the clock. */
type Group = { key: string; label: string; races: Race[] };
const dayKey = (ms: number) => new Date(ms).toDateString();
export function groupsOf(upcoming: Race[], now = Date.now()): Group[] {
  const g5: Race[] = [];
  const g30: Race[] = [];
  const today: Race[] = [];
  const days = new Map<string, Race[]>();
  for (const r of upcoming) {
    const left = r.startsAt - now;
    if (left <= 5 * 60_000) g5.push(r);
    else if (left <= 30 * 60_000) g30.push(r);
    else if (dayKey(r.startsAt) === dayKey(now)) today.push(r);
    else days.set(dayKey(r.startsAt), [...(days.get(dayKey(r.startsAt)) ?? []), r]);
  }
  const byClock = (a: Race, b: Race) => a.startsAt - b.startsAt;
  const tomorrow = dayKey(now + 86_400_000);
  const out: Group[] = [];
  if (g5.length) out.push({ key: "5", label: "Starting in 5 min", races: g5 });
  if (g30.length) out.push({ key: "30", label: "In 30 min", races: g30 });
  if (today.length) out.push({ key: "today", label: "Later today", races: today.sort(byClock) });
  for (const [k, rs] of [...days.entries()].sort((a, b) => a[1][0].startsAt - b[1][0].startsAt)) {
    const d = new Date(rs[0].startsAt);
    const far = rs[0].startsAt - now >= 6 * 86_400_000;
    out.push({ key: k, label: k === tomorrow ? "Tomorrow" : d.toLocaleDateString([], far ? { weekday: "short", month: "short", day: "numeric" } : { weekday: "long" }), races: rs.sort(byClock) });
  }
  return out;
}
function Divider({ label, n, open, onPress, first }: { label: string; n: number; open: boolean; onPress: () => void; first?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${label}, ${n} race${n === 1 ? "" : "s"}`} onPress={onPress} hitSlop={6} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, marginTop: first ? 4 : 16, marginBottom: 10, opacity: pressed ? 0.6 : 1 })}>
      <Text style={[mono(10, C.ink), { fontFamily: F.monoBold }]}>{label}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
      <Text style={mono(10, C.gray)}>{`${n}  ${open ? "−" : "+"}`}</Text>
    </Pressable>
  );
}
function Grouped({ upcoming, card }: { upcoming: Race[]; card: (r: Race) => ReactNode }) {
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const groups = groupsOf(upcoming);
  if (!groups.length) return null;
  return (
    <>
      {groups.map((g, i) => (
        <View key={g.key}>
          <Divider label={g.label} n={g.races.length} open={!shut[g.key]} first={i === 0} onPress={() => setShut((x) => ({ ...x, [g.key]: !x[g.key] }))} />
          {shut[g.key] ? null : g.races.map((r) => card(r))}
        </View>
      ))}
    </>
  );
}

/* `card(r, width)`: the race card, `width` for the strip's. The events tab's Races side draws this same list
   (owner: "the same cards, nearly identical screens"). */
/* `yards`: the backyard rows, ROW Dev's (owner, 2026-12-17: "The backyard row can be just considered another one
   of the races ... It can be listed there as well"): one on now is in the live strip with the races, counted
   in LIVE · N; one to come stands first under it. */
export function RaceList({ upcoming, live, card, yards = [] }: { upcoming: Race[]; live: Race[]; card: (r: Race, width?: number) => ReactNode; yards?: { on: boolean; card: (width?: number) => ReactNode }[] }) {
  const yardsOn = yards.filter((y) => y.on);
  const n = live.length + yardsOn.length;
  const page = Math.min(useWindowDimensions().width, MAX_W) - 40;
  /* Two or more: the next one's edge shows, so it is seen to slide. */
  const w = n > 1 ? Math.min(292, page - 44) : page;
  return (
    <View style={{ marginTop: 4 }}>
      {n ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, marginBottom: 10 }}>
            <LiveDot />
            <Text style={[mono(10, C.ink), { fontFamily: F.monoBold }]}>{`Live · ${n}`}</Text>
          </View>
          <ScrollView horizontal {...sideways} showsHorizontalScrollIndicator={false} snapToInterval={n > 1 ? w + 10 : undefined} decelerationRate="fast" style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingLeft: 20, paddingRight: 10, paddingBottom: 4 }}>
            {yardsOn.map((y) => y.card(w))}
            {live.map((r) => card(r, w))}
          </ScrollView>
        </>
      ) : null}
      {yards.filter((y) => !y.on).map((y) => y.card())}
      <Grouped upcoming={upcoming} card={card} />
    </View>
  );
}
