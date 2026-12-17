import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { devFor } from "../arcade/gate";
import { useSession } from "../session";
import { Eye } from "../site";
import { C, F, fmtInt, isDark } from "../theme";
import { Avatar, TelemetryMark } from "../ui";
import { CARD_LOOKS, DOOR_LOOKS, LIST_LOOKS, UP_LOOKS, setCardLook, setDoorLook, setListLook, setUpLook, useCardLook, useDoorLook, useListLook, useUpLook, type LiveLook } from "./liveLook";
import type { Race, RaceExtra, Skin } from "./RaceCards";
import { raceSeconds, raceWords } from "../erg/raceWorkout";

/* LIVE RACES (owner, 2026-12-16 evening, of the races page: "Fig 34 (on the water / live list): needs
 * iterations"; "Fig 41 needs a better live interface; maybe tabs Live / Upcoming"; and of watching a
 * race: what must stay "becomes a graphic, not text"). Three looks of each, picked in ROW Dev under
 * Settings › Developer › Live races (liveLook.ts); look 1 of each is everybody's.
 *
 *   LiveCardBody  a race card on the water (RaceCards.tsx RaceCard draws it, so the races page, the
 *                 events tab and the connected screen all show the same):
 *                   1 COURSE  the race as a line, 0 to the finish post: the leader's dot where they are,
 *                             their name and meters over it; the distance at the post; how many are
 *                             rowing as a glyph and a number. No "LEADER ·" line.
 *                   2 METERS  the leader's meters big, a bar under them, the name small at its end.
 *                   3 TICKER  one short line: the live dot, the name, a bar, the leader's meters.
 *   RaceList      the races page's list (Races.tsx):
 *                   1 TABS      LIVE · n | UPCOMING · n, one or the other (his "tabs Live / Upcoming").
 *                   2 STRIP     the live races across the top, a swipe; the upcoming under.
 *                   3 ONE LIST  as it was: the upcoming, then ON THE WATER. */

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
/* Home: the finish flag, chequered. */
export function FlagGlyph({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Rect x={2} y={1} width={2} height={19} fill={color} />
      <Rect x={4} y={2} width={14} height={10} fill="none" stroke={color} strokeWidth={1.5} />
      <Rect x={4} y={2} width={3.5} height={5} fill={color} />
      <Rect x={11} y={2} width={3.5} height={5} fill={color} />
      <Rect x={7.5} y={7} width={3.5} height={5} fill={color} />
      <Rect x={14.5} y={7} width={3.5} height={5} fill={color} />
    </Svg>
  );
}
/* The race clock: a stopwatch. */
export function ClockGlyph({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Rect x={8} y={0} width={4} height={2.4} rx={1} fill={color} />
      <Circle cx={10} cy={11.5} r={7.2} fill="none" stroke={color} strokeWidth={2} />
      <Path d="M10 11.5V7.2" stroke={color} strokeWidth={2} strokeLinecap="round" />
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
function LiveDot({ size = 8 }: { size?: number }) {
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

/* THE COURSE: 0 to the finish post, the leader's dot where they are, their name and meters over it. */
function CourseLine({ frac, label, end, under, k, h = 36 }: { frac: number | null; label: string; end: string; /* At the left under the line (the field's count), the distance at the right. */ under?: ReactNode; k: Skin; h?: number }) {
  const [w, setW] = useState(0);
  const f = Math.max(0, Math.min(1, frac ?? 0));
  const x = f * Math.max(0, w - 2);
  const lw = 150;
  const left = Math.min(Math.max(0, x - lw / 2), Math.max(0, w - lw));
  const align = x < lw / 2 ? "left" : x > w - lw / 2 ? "right" : "center";
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ height: h - 18, justifyContent: "flex-end" }}>
        {frac !== null && label && w ? (
          <Text numberOfLines={1} style={[mono(10, k.ink), { position: "absolute", bottom: 2, left, width: lw, textAlign: align, fontFamily: F.monoBold }]}>
            {label}
          </Text>
        ) : null}
      </View>
      <View style={{ height: 18, justifyContent: "center" }}>
        <View style={{ position: "absolute", left: 0, right: 0, height: 3, borderRadius: 2, backgroundColor: k.track }} />
        {frac !== null ? <View style={{ position: "absolute", left: 0, width: x, height: 3, borderRadius: 2, backgroundColor: k.ink }} /> : null}
        <View style={{ position: "absolute", right: 0, width: 3, height: 18, backgroundColor: k.ink }} />
        {frac !== null && w ? <View style={{ position: "absolute", left: x - 7, width: 14, height: 14, borderRadius: 7, backgroundColor: k.bg, borderWidth: 3, borderColor: k.ink }} /> : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6, minHeight: 26 }}>
        {under ?? <View />}
        <Text style={mono(10, k.gray)}>{end}</Text>
      </View>
    </View>
  );
}

/* The card's body once its gun has gone; `at` the leader's meters now (RaceCards.tsx leaderNow). */
export function LiveCardBody({ r, x, k, at, youIn, inStrip }: { r: Race; x?: RaceExtra; k: Skin; at: number | null; youIn: boolean; /* Under the races list's LIVE (12-16c): no LIVE of its own, and taller. */ inStrip?: boolean }) {
  const { me } = useSession();
  const look: LiveLook = useCardLook(devFor(me));
  const n = r.joined.length;
  const lead = x?.leader ?? null;
  const first = lead ? lead.name.split(" ")[0] : "";
  const home = !!lead?.ended;
  /* A race by the clock (12-16c, erg/raceWorkout.ts): its course is the race clock, not the meters. */
  const clockS = raceSeconds(r);
  const frac = clockS ? Math.min(1, Math.max(0, (Date.now() - r.startsAt) / 1000 / clockS)) : lead && at !== null && r.meters > 0 ? at / r.meters : null;
  const leadText = lead && at !== null ? (home && lead.time ? `${first} · ${lead.time}` : `${first} · ${fmtInt(at)} m`) : "";
  const rowers = <Count glyph={<RowersGlyph color={k.gray} />} n={n} color={k.gray} />;
  const youTag = youIn ? <Text style={mono(10, k.ink)}>You're in</Text> : null;

  if (look === 3) {
    /* TICKER: one line. */
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 28 }}>
        <LiveDot />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 16, color: k.ink }}>{r.title}</Text>
          <Text numberOfLines={1} style={[mono(9, k.gray), { marginTop: 2 }]}>{`${fmtInt(r.meters)} m${first ? ` · ${first}` : ""}`}</Text>
        </View>
        <View style={{ width: 64, height: 4, borderRadius: 2, backgroundColor: k.track }}>
          <View style={{ width: `${Math.round((frac ?? 0) * 100)}%`, height: 4, borderRadius: 2, backgroundColor: k.ink }} />
        </View>
        <Text numberOfLines={1} style={{ width: 76, textAlign: "right", fontFamily: F.black, fontSize: 17, color: k.ink, fontVariant: ["tabular-nums"] }}>{lead && at !== null ? (home && lead.time ? lead.time : `${fmtInt(at)}`) : "—"}</Text>
      </View>
    );
  }

  if (look === 2) {
    /* METERS: the leader's meters big, a bar under them. */
    return (
      <>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <TelemetryMark word="LIVE" />
          {youTag ?? <Faces x={x} k={k} />}
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 36, lineHeight: 40, color: k.ink, marginTop: 12, fontVariant: ["tabular-nums"] }}>
          {lead && at !== null ? (home && lead.time ? lead.time : `${fmtInt(at)} m`) : `${fmtInt(r.meters)} m`}
          {lead && at !== null ? <Text style={{ fontFamily: F.bold, fontSize: 16, color: k.gray }}>{`  / ${fmtInt(r.meters)}`}</Text> : null}
        </Text>
        <View style={{ height: 5, borderRadius: 3, backgroundColor: k.track, marginTop: 8 }}>
          <View style={{ width: `${Math.round((frac ?? 0) * 100)}%`, height: 5, borderRadius: 3, backgroundColor: k.ink }} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 10, gap: 10 }}>
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: k.ink }}>
            {r.title}
            {first ? <Text style={{ color: k.gray }}>{`  ·  ${first}`}</Text> : null}
          </Text>
          {rowers}
        </View>
      </>
    );
  }

  /* COURSE, look 1: LIVE and the name; the course; who is in (faces, the count) under it at the left.
     In the strip (12-16c): no LIVE (the strip's head says it), and taller: the leader and their meters big
     over the course ("the course bar filling", Fig 119, kept). */
  return (
    <>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        {inStrip ? null : <TelemetryMark word="LIVE" />}
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.black, fontSize: 17, color: k.ink }}>{r.title}</Text>
        {youTag}
      </View>
      {inStrip ? (
        <View style={{ marginTop: 12, minHeight: 58 }}>
          <Text style={mono(10, k.gray)}>{lead ? (home ? "Won" : "Leading") : "On the water"}</Text>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 2 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: k.ink, fontVariant: ["tabular-nums"] }}>{lead && at !== null ? (home && lead.time && !clockS ? lead.time : `${fmtInt(at)} m`) : raceWords(r)}</Text>
            {lead ? <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.bold, fontSize: 16, color: k.ink }}>{lead.name.split(" ")[0]}</Text> : null}
          </View>
        </View>
      ) : null}
      <View style={{ marginTop: 8 }}>
        <CourseLine
          frac={frac}
          label={inStrip ? "" : leadText}
          h={inStrip ? 18 : undefined}
          end={clockS ? raceWords(r) : `${fmtInt(r.meters)} m`}
          k={k}
          under={
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Faces x={x} k={k} size={22} />
              {rowers}
            </View>
          }
        />
      </View>
    </>
  );
}

/* ---------------------------------------------------------------- the races page's list */

function Tab({ on, label, n, live, onPress }: { on: boolean; label: string; n: number; live?: boolean; onPress: () => void }) {
  const dark = isDark();
  const fill = on ? C.ink : "transparent";
  const ink = on ? (dark ? "#000000" : "#FFFFFF") : C.ink;
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => ({ flex: 1, height: 44, borderRadius: 10, backgroundColor: fill, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: pressed ? 0.7 : 1 })}>
      {live && n > 0 ? <LiveDot /> : null}
      <Text style={{ fontFamily: F.black, fontSize: 15, color: ink, textTransform: "uppercase" }}>{label}</Text>
      <Text style={{ fontFamily: F.monoBold, fontSize: 13, color: on ? ink : C.gray, fontVariant: ["tabular-nums"] }}>{n}</Text>
    </Pressable>
  );
}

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
function Grouped({ upcoming, card, empty }: { upcoming: Race[]; card: (r: Race, width?: number) => ReactNode; empty?: string }) {
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const groups = groupsOf(upcoming);
  if (!groups.length) return empty ? <Text style={[mono(10, C.gray), { paddingVertical: 24, textAlign: "center" }]}>{empty}</Text> : null;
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

/* `card(r, width, inStrip)`: the page's race card; `width` for the strip's, `inStrip` for a live card under
   the strip's LIVE (no LIVE of its own: "Don't put LIVE on every live card ... the section says it"). The
   events tab's Races side draws this same list (owner: "the same cards, nearly identical screens"). */
export function RaceList({ upcoming, live, card, foot }: { upcoming: Race[]; live: Race[]; card: (r: Race, width?: number, inStrip?: boolean) => ReactNode; /* Under the list (look 3 of the start door: Have a code?). */ foot?: ReactNode }) {
  const { me } = useSession();
  const look = useListLook(devFor(me));
  const [tab, setTab] = useState<"live" | "up" | null>(null);
  const eyebrow = (t: string, dot?: boolean) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, marginBottom: 10 }}>
      {dot ? <LiveDot /> : null}
      <Text style={[mono(10, C.ink), { fontFamily: F.monoBold }]}>{t}</Text>
    </View>
  );
  const none = (t: string) => <Text style={[mono(10, C.gray), { paddingVertical: 24, textAlign: "center" }]}>{t}</Text>;

  if (look === 1) {
    /* STRIP, look 1 (his pick, Fig 122): the live races across the top, taller; upcoming by when under. */
    return (
      <View style={{ marginTop: 6 }}>
        {live.length ? (
          <>
            {eyebrow(`Live · ${live.length}`, true)}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={live.length > 1 ? 302 : undefined} decelerationRate="fast" style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 4 }}>
              {live.map((r) => card(r, live.length === 1 ? 350 : 292, true))}
            </ScrollView>
            <View style={{ height: 14 }} />
          </>
        ) : null}
        <Grouped upcoming={upcoming} card={card} />
        {foot}
      </View>
    );
  }
  if (look === 3) {
    return (
      <View style={{ marginTop: 6 }}>
        <Grouped upcoming={upcoming} card={card} />
        {live.length ? <View style={{ marginTop: 16 }}>{eyebrow("On the water", true)}</View> : null}
        {live.map((r) => card(r, undefined, true))}
        {foot}
      </View>
    );
  }
  /* TABS, look 2: Upcoming first when there is a race to opt into, else Live. */
  const on = tab ?? (upcoming.length || !live.length ? "up" : "live");
  return (
    <View style={{ marginTop: 6 }}>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 6, padding: 4, borderRadius: 13, borderWidth: 1, borderColor: C.line, marginBottom: 14 }}>
        <Tab on={on === "live"} label="Live" n={live.length} live onPress={() => setTab("live")} />
        <Tab on={on === "up"} label="Upcoming" n={upcoming.length} onPress={() => setTab("up")} />
      </View>
      {on === "live" ? (live.length ? live.map((r) => card(r, undefined, true)) : none("Nobody racing right now")) : <Grouped upcoming={upcoming} card={card} empty="No races coming up" />}
      {foot}
    </View>
  );
}

/* ---------------------------------------------------------------- Settings › Developer › Live races */

function Picker({ title, looks, on, set }: { title: string; looks: { n: LiveLook; name: string; sub: string }[]; on: LiveLook; set: (n: LiveLook) => void }) {
  return (
    <View style={{ marginBottom: 26 }}>
      <Eye style={{ marginTop: 0, marginBottom: 0 }} left={title} />
      {looks.map((x) => {
        const is = on === x.n;
        return (
          <Pressable key={x.n} accessibilityRole="radio" accessibilityState={{ checked: is }} onPress={() => set(x.n)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 66, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.black, fontSize: 26, width: 28, color: is ? C.accent : C.ink }}>{x.n}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{x.name}</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 2 }}>{x.sub}</Text>
            </View>
            {is ? <Text style={{ fontFamily: F.monoBold, fontSize: 18, color: C.accent }}>✓</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function LiveLookPicker() {
  const cardLook = useCardLook(true);
  const listLook = useListLook(true);
  const upLook = useUpLook(true);
  const doorLook = useDoorLook(true);
  return (
    <View>
      <Picker title="The races page (and the events tab's races)" looks={LIST_LOOKS} on={listLook} set={setListLook} />
      <Picker title="A race before its gun (its card)" looks={UP_LOOKS} on={upLook} set={setUpLook} />
      <Picker title="Start a race, enter a code" looks={DOOR_LOOKS} on={doorLook} set={setDoorLook} />
      <Picker title="A race on the water (its card)" looks={CARD_LOOKS} on={cardLook} set={setCardLook} />
    </View>
  );
}
