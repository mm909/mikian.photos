import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { api } from "../api";
import { C, F, fmtInt, isDark } from "../theme";
import { Avatar, useLoad, useScrollDir } from "../ui";
import type { LobbyList } from "./Lobbies";
import type { CardLook } from "./eventsLook";

/* THE RACES SIDE OF THE EVENTS TAB, ROW DEV'S (owner, 2026-12-15). The race card four ways, the race
 * history, the skins that keep a card's edge in dark mode, and the glyph that takes the bell's place.
 *
 *   THE CARD  "our goal here is to get users to say, look, there's a race happening at this time. Let me
 *             click on it." Every look shows the name, the start and how soon ("In 2 min", "Live"), the
 *             distance and how many rowers ("I see 10 in, but I need to maybe 10 rowers"). Never who
 *             started it ("Organized by, we don't need to care who exactly is organized by").
 *   HISTORY   "a screen where we can see the races that I've participated in, and also just all the races
 *             that have happened or are happening ... I want to see my places in races". */

export type Race = LobbyList["open"][number];
export type RaceExtra = { faces: { name: string; num: string; avatar: string | null }[]; fastest: { name: string; time: string } | null; leader: { name: string; meters: number; time: string | null } | null };
export const RACES_PATH = "/api/row100k/app/lobbies/races";

/* RACES: when, in the fewest words. */
export const hhmm = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
export const dayOf = (ms: number) => (sameDay(ms, Date.now()) ? "Today" : sameDay(ms, Date.now() + 86_400_000) ? "Tomorrow" : new Date(ms).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }));
export const distOf = (m: number) => (m % 1000 === 0 ? `${m / 1000}K` : `${m} m`);
const SOON_MS = 30 * 60_000;
/* A race is live from its gun until the site says it is done (lobbies.ts OPEN_AFTER_MS). */
export const raceLive = (r: Race, now = Date.now()) => r.state !== "done" && now >= r.startsAt;
export const raceSoon = (r: Race, now = Date.now()) => !raceLive(r, now) && r.startsAt - now <= SOON_MS;
const minsTo = (ms: number) => Math.max(1, Math.ceil((ms - Date.now()) / 60_000));
export const raceWhen = (r: Race) => (raceLive(r) ? "Live" : raceSoon(r) ? `In ${minsTo(r.startsAt)} min · ${hhmm(r.startsAt)}` : `${dayOf(r.startsAt)} · ${hhmm(r.startsAt)}`);
/* JOINABLE: not started, and opting in not closed (30 s before the gun, lobbies.ts OPT_CLOSE_MS). */
export const OPT_CLOSE_MS = 30_000;
export const raceJoinable = (r: Race, now = Date.now()) => r.state === "waiting" && r.startsAt - now > OPT_CLOSE_MS;
/* THE RACES TO JOIN, BEST FIRST (owner, 2026-12-15: "a 5K starting in 6 min with 300 rowers beats one
 * starting in 1 min with 2 rowers"). Not the soonest alone. The score:
 *
 *     score = log2(rowers + 2) / (minutes to the gun + 5)
 *
 * The rowers count by their log (300 in is a big race, but not 150 times a race of 2), the wait divides
 * (a race in 3 hours sinks under one in 10 min), and the + 5 keeps a race a minute out from beating
 * everything for being near. 300 in 6 min: 8.2/11 = 0.75; 2 in 1 min: 2/6 = 0.33; 300 in 3 h: 0.04.
 * Distance does not count: a rower comes for a distance, and every distance is listed. Ties: the sooner. */
export const joinScore = (r: Race, now = Date.now()) => Math.log2(r.joined.length + 2) / (Math.max(0, r.startsAt - now) / 60_000 + 5);
export const rankJoinable = (list: Race[], now = Date.now()): Race[] =>
  list.filter((r) => raceJoinable(r, now)).sort((a, b) => joinScore(b, now) - joinScore(a, now) || a.startsAt - b.startsAt);

/* "10 rowers" (owner, 2026-12-15: "I see 10 in, but I need to maybe 10 rowers"). */
export const rowersOf = (n: number) => `${n} rower${n === 1 ? "" : "s"}`;
const youIn = (r: Race) => r.mine === "host" || r.mine === "joined";
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const shortDate = (ms: number) => new Date(ms).toLocaleDateString([], { month: "short", day: "numeric" });

/* ---------------------------------------------------------------- the skins */

/* A CARD KEEPS ITS EDGE IN DARK MODE (owner, 2026-12-15: "I have my phone in dark mode ... we were
   supposed to color these races like a special color ... on dark mode, they don't really stand out. In
   fact, they lose their borders"). The special cards (races, race day) were black with a black edge:
   on the black page, nothing. In the light look they stay black on white; in the dark look they keep
   their black and gain a white edge, and the plain cards (the month, M2D) sit on a lifted grey with a
   grey edge, so the two kinds still read apart. ROW Dev's: the store app is as published. */
export type Skin = { bg: string; ink: string; gray: string; edge: string; edgeW: number; track: string; pill: string; onPill: string };
export function skin(special: boolean, dev = true): Skin {
  const dark = dev && isDark();
  if (special) return dark ? { bg: "#000000", ink: "#F5F5F5", gray: "#9A9A9A", edge: "#F5F5F5", edgeW: 1.5, track: "#2a2a2a", pill: "#F5F5F5", onPill: "#000000" } : { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", edge: "#000000", edgeW: 1, track: "#262626", pill: C.accent, onPill: "#FFFFFF" };
  return dark ? { bg: "#141414", ink: C.ink, gray: C.gray, edge: "#3a3a3a", edgeW: 1, track: "#2a2a2a", pill: C.accent, onPill: C.onAccent } : { bg: C.paper, ink: C.ink, gray: C.gray, edge: C.line, edgeW: 1, track: C.pale, pill: C.accent, onPill: C.onAccent };
}
export const cardBox = (k: Skin, pressed: boolean): ViewStyle => ({ padding: 16, borderRadius: 16, borderWidth: k.edgeW, borderColor: k.edge, backgroundColor: k.bg, opacity: pressed ? 0.8 : 1 });
const mono = (size: number, color: string) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });

/* LIVE as a filled pill: on the black card blue in the light look, white in the dark one. */
function Pill({ k, text }: { k: Skin; text: string }) {
  return (
    <View style={{ backgroundColor: k.pill, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, alignSelf: "flex-start" }}>
      <Text style={[mono(11, k.onPill), { fontFamily: F.monoBold }]}>{text}</Text>
    </View>
  );
}
/* The soon line in the accent, the rest grey. */
function When({ r, k, size = 11 }: { r: Race; k: Skin; size?: number }) {
  if (raceLive(r)) return <Pill k={k} text="Live" />;
  const soon = raceSoon(r);
  return <Text style={[mono(size, soon ? (isDark() ? k.ink : C.accentLight) : k.gray), soon ? { fontFamily: F.monoBold } : null]}>{raceWhen(r)}</Text>;
}
function YouIn({ r, k }: { r: Race; k: Skin }) {
  return youIn(r) ? <Text style={mono(10, k.ink)}>You're in</Text> : null;
}
function Faces({ x, k, size = 26 }: { x: RaceExtra | undefined; k: Skin; size?: number }) {
  if (!x?.faces.length) return null;
  return (
    <View style={{ flexDirection: "row" }}>
      {x.faces.map((f, i) => (
        <View key={`${f.name}-${i}`} style={{ marginLeft: i ? -size * 0.3 : 0, borderRadius: size, borderWidth: 2, borderColor: k.bg }}>
          <Avatar uri={f.avatar} name={f.name} num={f.num || null} size={size} />
        </View>
      ))}
    </View>
  );
}
const leaderLine = (x: RaceExtra | undefined) => (x?.leader ? `Leader · ${x.leader.name.split(" ")[0]} · ${x.leader.time ?? `${fmtInt(x.leader.meters)} m`}` : "");
const fastestLine = (x: RaceExtra | undefined) => (x?.fastest ? `Fastest in · ${x.fastest.name ? `${x.fastest.name.split(" ")[0]} ` : ""}${x.fastest.time}` : "");

/* A second's tick, for the countdown look alone. */
function useTick(on: boolean) {
  const [, t] = useState(0);
  useEffect(() => {
    if (!on) return;
    const i = setInterval(() => t((n) => n + 1), 1000);
    return () => clearInterval(i);
  }, [on]);
}

/* ---------------------------------------------------------------- the card, four ways */

export function RaceCard({ r, x, look, onPress, width }: { r: Race; x?: RaceExtra; look: CardLook; onPress: () => void; width?: number }) {
  const k = skin(true);
  const n = r.joined.length;
  const lv = raceLive(r);
  const body = (() => {
    /* LIVE, EVERY LOOK (owner, 2026-12-15: "say LIVE, the distance, the leader and where they are
       ('10,000 M · Leader Mikian at 4,000 M'), how many rowers, photos. Never the start time once live"). */
    if (lv) {
      const lead = x?.leader ? `Leader ${x.leader.name.split(" ")[0]} at ${fmtInt(x.leader.meters)} m` : "";
      return (
        <>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Pill k={k} text="Live" />
            <YouIn r={r} k={k} />
          </View>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: k.ink, marginTop: 8, fontVariant: ["tabular-nums"] }}>{`${fmtInt(r.meters)} m`}</Text>
          {lead ? <Text numberOfLines={1} style={[mono(11, k.ink), { marginTop: 4 }]}>{lead}</Text> : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 }}>
            <Faces x={x} k={k} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: k.ink }}>{rowersOf(n)}<Text style={{ color: k.gray }}>{`  ·  ${r.title}`}</Text></Text>
          </View>
        </>
      );
    }
    /* 2 · CLOCK: the gun's time big at the left, the name and the rest at the right. */
    if (look === 2) {
      const [t, ap] = hhmm(r.startsAt).split(" ");
      return (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ width: 96, paddingRight: 12, borderRightWidth: 1, borderColor: k.track }}>
            <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: k.ink }}>{t}</Text>
            <Text style={mono(10, k.gray)}>{ap ?? ""}</Text>
            <View style={{ marginTop: 6 }}>{lv ? <Pill k={k} text="Live" /> : <Text style={[mono(10, raceSoon(r) ? (isDark() ? k.ink : C.accentLight) : k.gray), { fontFamily: F.monoBold }]}>{raceSoon(r) ? `In ${minsTo(r.startsAt)} min` : dayOf(r.startsAt)}</Text>}</View>
          </View>
          <View style={{ flex: 1, paddingLeft: 14 }}>
            <Text numberOfLines={2} style={{ fontFamily: F.black, fontSize: 19, lineHeight: 22, color: k.ink, textTransform: "uppercase" }}>{r.title}</Text>
            <Text numberOfLines={1} style={[mono(11, k.gray), { marginTop: 8 }]}>{`${distOf(r.meters)} · ${rowersOf(n)}`}</Text>
            {youIn(r) ? <View style={{ marginTop: 6 }}><YouIn r={r} k={k} /></View> : null}
          </View>
        </View>
      );
    }
    /* 3 · FACES: who's in, the fastest of them; on the water, who leads. */
    if (look === 3) {
      const third = lv ? leaderLine(x) : fastestLine(x);
      return (
        <>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <When r={r} k={k} />
            <YouIn r={r} k={k} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 6, gap: 10 }}>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.black, fontSize: 22, lineHeight: 26, color: k.ink, textTransform: "uppercase" }}>{r.title}</Text>
            <Text style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: k.ink }}>{distOf(r.meters)}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 }}>
            <Faces x={x} k={k} />
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: k.ink }}>{rowersOf(n)}</Text>
          </View>
          {third ? <Text numberOfLines={1} style={[mono(10, k.gray), { marginTop: 10 }]}>{third}</Text> : null}
        </>
      );
    }
    /* 4 · COUNTDOWN: a clock, big: down to the gun, then up from it (the race's clock); live, the leader. */
    if (look === 4) {
      const left = r.startsAt - Date.now();
      const within = !lv && left <= 60 * 60_000;
      const s = Math.max(0, Math.ceil(Math.abs(left) / 1000));
      const mmss = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      const big = lv || within ? mmss : hhmm(r.startsAt).replace(/\s?[AP]M$/i, "");
      const under = lv ? (x?.leader ? `${x.leader.name.split(" ")[0]} leads · ${x.leader.time ?? `${fmtInt(x.leader.meters)} m`}` : "Since the gun") : within ? `To the gun · ${hhmm(r.startsAt)}` : `${dayOf(r.startsAt)} · ${hhmm(r.startsAt).split(" ")[1] ?? ""}`;
      return (
        <>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            {lv ? <Pill k={k} text="Live" /> : <Text style={mono(10, k.gray)}>{within ? "Starts in" : "Starts"}</Text>}
            <YouIn r={r} k={k} />
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 44, lineHeight: 50, color: k.ink, marginTop: 4, fontVariant: ["tabular-nums"] }}>{big}</Text>
          <Text style={mono(10, k.gray)}>{under}</Text>
          <View style={{ height: 1, backgroundColor: k.track, marginVertical: 12 }} />
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.black, fontSize: 17, color: k.ink, textTransform: "uppercase" }}>{r.title}</Text>
            <Text style={[mono(11, k.gray), { marginLeft: 10 }]}>{`${distOf(r.meters)} · ${rowersOf(n)}`}</Text>
          </View>
        </>
      );
    }
    /* 1 · TICKET: today's card with the words fixed: when on top, the name big, distance and rowers. */
    return (
      <>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <When r={r} k={k} size={10} />
          <YouIn r={r} k={k} />
        </View>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: k.ink, textTransform: "uppercase", marginTop: 6 }}>{r.title}</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: k.ink, marginTop: 8 }}>
          {distOf(r.meters)}
          <Text style={{ color: k.gray }}>{`  ·  ${rowersOf(n)}`}</Text>
        </Text>
        {lv && x?.leader ? <Text numberOfLines={1} style={[mono(10, k.gray), { marginTop: 6 }]}>{leaderLine(x)}</Text> : null}
      </>
    );
  })();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${r.title}, ${raceWhen(r)}, ${distOf(r.meters)}, ${rowersOf(n)}`} onPress={onPress} style={({ pressed }) => [cardBox(k, pressed), { marginBottom: 10 }, width ? { width, marginBottom: 0, marginRight: 10 } : null]}>
      {body}
    </Pressable>
  );
}
/* The countdown look ticks each second; the others ride the tab's minute. */
export function RaceCardTicking(p: Parameters<typeof RaceCard>[0]) {
  useTick(p.look === 4);
  return <RaceCard {...p} />;
}

/* What the cards may show beyond the list, for the races shown. */
export function useRaceExtras(ids: string[]): Record<string, RaceExtra> {
  const key = ids.join(",");
  const path = key ? `${RACES_PATH}?ids=${encodeURIComponent(key)}` : null;
  const got = useLoad(() => (path ? api<{ cards: Record<string, RaceExtra> }>(path) : Promise.resolve(null)), [path], path);
  useEffect(() => {
    if (!path) return;
    const t = setInterval(() => void got.reload(), 30_000);
    return () => clearInterval(t);
  }, [path, got.reload]);
  return got.data?.cards ?? {};
}

/* ---------------------------------------------------------------- the glyph for Past */

/* A clock with its hand turned back: what is over. In the bell's place on the tab's head. */
export function PastIcon({ color = C.ink, size = 26 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
      <Path d="M6.5 3.8v3.1h3.1" stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 8v4.2l2.8 1.8" stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/* ---------------------------------------------------------------- history */

type HistoryRow = { id: string; title: string; meters: number; startsAt: number; state: "live" | "done"; rowers: number; place: number | null; of: number; mine: { meters: number | null; time: string | null } | null; winner: { name: string; time: string | null; meters: number | null } | null; sim: boolean };
type History = { mine: HistoryRow[]; all: HistoryRow[] };
const HISTORY_PATH = `${RACES_PATH}?view=history`;

/* RACE HISTORY (owner, 2026-12-15): the races the rower was in, their place big ("3rd of 10"); then every
   race on now or rowed in the last two weeks, the winner on the right. A tap opens the race. Places are
   read off each racer's kept result (site: lobbies/races). */
export function RaceHistory({ onOpen, onScrollDir }: { onOpen: (id: string) => void; onScrollDir?: (down: boolean) => void }) {
  const { style: underStyle, ...dir } = useScrollDir(onScrollDir);
  const { data, error } = useLoad(() => api<History>(HISTORY_PATH), [], HISTORY_PATH);
  const eyebrow = (t: string, first?: boolean) => <Text style={[mono(10, C.gray), { marginTop: first ? 0 : 28, marginBottom: 4 }]}>{t}</Text>;
  const row = (h: HistoryRow, yours: boolean) => {
    const live = h.state === "live";
    const sub = `${live ? "Live" : shortDate(h.startsAt)} · ${distOf(h.meters)} · ${rowersOf(h.rowers)}`;
    return (
      <Pressable key={`${yours ? "y" : "a"}-${h.id}`} accessibilityRole="button" onPress={() => onOpen(h.id)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 17, color: C.ink, textTransform: "uppercase" }}>{h.title}</Text>
          <Text numberOfLines={1} style={[mono(10, live ? C.accent : C.gray), { marginTop: 3 }, live ? { fontFamily: F.monoBold } : null]}>{sub}</Text>
        </View>
        {yours ? (
          <View style={{ alignItems: "flex-end" }}>
            {h.place ? (
              <Text style={{ fontFamily: F.black, fontSize: 24, lineHeight: 28, color: C.ink }}>
                {ord(h.place)}
                <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}>{` of ${h.of}`}</Text>
              </Text>
            ) : (
              <Text style={{ fontFamily: F.black, fontSize: 24, color: C.gray }}>–</Text>
            )}
            {h.mine?.time || h.mine?.meters ? <Text style={[mono(10, C.gray), { marginTop: 2 }]}>{h.mine.time ?? `${fmtInt(h.mine.meters ?? 0)} m`}</Text> : null}
          </View>
        ) : (
          <View style={{ alignItems: "flex-end", maxWidth: "42%" }}>
            {h.winner ? <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{h.winner.name}</Text> : null}
            {h.winner ? <Text style={[mono(10, C.gray), { marginTop: 2 }]}>{`${live ? "Leads" : "1st"} · ${h.winner.time ?? `${fmtInt(h.winner.meters ?? 0)} m`}`}</Text> : null}
            {h.place ? <Text style={[mono(10, C.accent), { marginTop: 2, fontFamily: F.monoBold }]}>{`You ${ord(h.place)}`}</Text> : null}
          </View>
        )}
      </Pressable>
    );
  };
  return (
    <ScrollView {...dir} style={[{ flex: 1, backgroundColor: C.paper }, underStyle]} contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
      {eyebrow("Yours", true)}
      {data ? data.mine.length ? data.mine.map((h) => row(h, true)) : <Text style={[mono(10, C.gray), { paddingVertical: 14 }]}>No races yet</Text> : <Text style={[mono(10, C.gray), { paddingVertical: 14 }]}>{error || "…"}</Text>}
      {eyebrow("All races")}
      {data ? data.all.length ? data.all.map((h) => row(h, false)) : <Text style={[mono(10, C.gray), { paddingVertical: 14 }]}>None in two weeks</Text> : null}
    </ScrollView>
  );
}
