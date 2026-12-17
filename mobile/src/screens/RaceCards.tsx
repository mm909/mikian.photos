import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { api } from "../api";
import { C, F, fmtInt, isDark } from "../theme";
import { Logo } from "../logo";
import { Avatar, TelemetryMark, useLoad, useScrollDir } from "../ui";
import type { LobbyList } from "./Lobbies";
import type { CardLook } from "./eventsLook";
import { LiveCardBody } from "./LiveRaces";
import { useSession } from "../session";
import { devFor } from "../arcade/gate";
import { useUpLook } from "./liveLook";
import { raceShort, raceUnder, raceWords, wonOnMeters, type RaceWorkout } from "../erg/raceWorkout";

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
/* `leader.pace` and `ended` (12-16) carry the leader on between reads; `got` is when the phone had it. */
/* `field`, `man`, `woman` (12-16c): of who is in, the three best at the race's distance on ROW, and the
   fastest man and woman (the site's lobbies/races). */
export type Fast = { name: string; num: string; avatar: string | null; time: string; div: string };
export type RaceExtra = { faces: { name: string; num: string; avatar: string | null }[]; fastest: { name: string; time: string } | null; leader: { name: string; meters: number; time: string | null; pace?: number; ended?: boolean; got?: number } | null; field?: Fast[]; man?: Fast | null; woman?: Fast | null };
export const RACES_PATH = "/api/row100k/app/lobbies/races";

/* RACES: when, in the fewest words. */
export const hhmm = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
export const dayOf = (ms: number) => (sameDay(ms, Date.now()) ? "Today" : sameDay(ms, Date.now() + 86_400_000) ? "Tomorrow" : new Date(ms).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }));
export const distOf = (m: number) => (m % 1000 === 0 ? `${m / 1000}K` : `${m} m`);
const SOON_MS = 30 * 60_000;
/* A race is live from its gun until the site says it is done (lobbies.ts OPEN_AFTER_MS). */
export const raceLive = (r: Race, now = Date.now()) => r.state !== "done" && now >= r.startsAt;
/* A race over: the past side of the tab (its card the same card, its result at the foot). */
export const raceDone = (r: Race) => r.state === "done";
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
/* In it: joined, or its director and among its rowers (race day's waves are the owner's to direct, not to
   row: scripts/raceday-waves.mjs does not put him in them). */
const youIn = (r: Race) => r.mine === "joined" || (r.mine === "host" && r.joined.some((j) => j.me));
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const shortDate = (ms: number) => new Date(ms).toLocaleDateString([], { month: "short", day: "numeric" });

/* ---------------------------------------------------------------- the skins */

/* A CARD KEEPS ITS EDGE IN DARK MODE (owner, 2026-12-15: "I have my phone in dark mode ... we were
   supposed to color these races like a special color ... on dark mode, they don't really stand out. In
   fact, they lose their borders"). The special cards (race day) were black with a black edge: on the
   black page, nothing. In the light look they stay black on white; in the dark look they keep their
   black and gain a white edge, and the plain cards sit on a lifted grey with a grey edge, so the two
   kinds still read apart.
   RACES ARE PLAIN NOW, RACE DAY ALONE IS BLACK (owner, 2026-12-16: "We probably can't have everything in
   this white on black font. We probably can just have like race day in that font ... We can still label
   or brand them with the telemetry branding or colour scheme, but use it sparingly, because if every race
   is white on black, then maybe the UI doesn't look very good"): a race card is the plain card; a race
   started as race day (raceSkin) and race day's own cards wear the black. */
export type Skin = { bg: string; ink: string; gray: string; edge: string; edgeW: number; track: string; pill: string; onPill: string };
export function skin(special: boolean, dev = true): Skin {
  const dark = dev && isDark();
  if (special) return dark ? { bg: "#000000", ink: "#F5F5F5", gray: "#9A9A9A", edge: "#F5F5F5", edgeW: 1.5, track: "#2a2a2a", pill: "#F5F5F5", onPill: "#000000" } : { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", edge: "#000000", edgeW: 1, track: "#262626", pill: C.accent, onPill: "#FFFFFF" };
  return dark ? { bg: "#141414", ink: C.ink, gray: C.gray, edge: "#3a3a3a", edgeW: 1, track: "#2a2a2a", pill: C.accent, onPill: C.onAccent } : { bg: C.paper, ink: C.ink, gray: C.gray, edge: C.line, edgeW: 1, track: C.pale, pill: C.accent, onPill: C.onAccent };
}
/* A race's card: race day's black, else the plain card. */
export const raceSkin = (r: Pick<Race, "raceday">): Skin => skin(!!r.raceday);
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
  return <Text style={[mono(size, soon ? (isDark() || k.bg === "#000000" ? k.ink : C.accent) : k.gray), soon ? { fontFamily: F.monoBold } : null]}>{raceWhen(r)}</Text>;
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

/* ---------------------------------------------------------------- the card */

/* A race over, its result: the rower's place, else the winner (the races route's history). */
export type RaceResultLine = { place: number | null; of: number; time: string | null; winner: { name: string; time: string | null; meters: number | null } | null; /* The first three (12-16c). */ podium?: { name: string; num: string; time: string | null; meters: number | null }[]; /* The rower's meters, for a race won on meters. */ meters?: number | null };

/* WHEN, AS THE ROWER READS IT: "In 6 min" within the hour, the clock today, the day and the clock after. */
const whenBig = (ms: number) => {
  const m = Math.ceil((ms - Date.now()) / 60_000);
  /* A week off or more, the date: "Sat" read as this Saturday for race day's waves six weeks out (12-16b). */
  const far = ms - Date.now() >= 6 * 86_400_000;
  return m <= 60 ? `In ${Math.max(1, m)} min` : sameDay(ms, Date.now()) ? hhmm(ms) : `${far ? shortDate(ms) : new Date(ms).toLocaleDateString([], { weekday: "short" })} ${hhmm(ms)}`;
};
/* THE LEADER NOW: their last word carried on at their pace (owner, 2026-12-16: "it's not updating unless
   I have it open"), never past the finish. */
export function leaderNow(x: RaceExtra | undefined, meters: number): number | null {
  const l = x?.leader;
  if (!l) return null;
  if (l.ended || !l.pace || l.pace <= 0 || !l.got) return Math.min(meters, l.meters);
  return Math.min(meters, Math.round(l.meters + ((Date.now() - l.got) / 1000) * (500 / l.pace)));
}
/* The card's one action (the races page): CONNECT YOUR ROWER, telemetry-branded, before a PM5 is on;
   OPT IN once it is (owner, 2026-12-16: "connect your erg, and then you can opt into a race ... the
   button is connect your erg, not opt in"). */
export type CardAction = { label: string; kind: "connect" | "optin" | "plain"; onPress: () => void; busy?: boolean };
export function ActionBtn({ a, k }: { a: CardAction; k: Skin }) {
  const tele = a.kind === "connect";
  /* On black (race day's card, the dark look) the black button keeps a white edge. */
  const onBlack = k.bg === "#000000" || isDark();
  const fill = tele ? "#000000" : a.kind === "optin" ? (k.bg === "#000000" ? k.ink : C.accent) : "transparent";
  const ink = tele ? "#FFFFFF" : a.kind === "optin" ? (k.bg === "#000000" ? "#000000" : C.onAccent) : k.ink;
  return (
    <Pressable accessibilityRole="button" disabled={a.busy} onPress={a.onPress} style={({ pressed }) => ({ marginTop: 14, height: 52, borderRadius: 12, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", backgroundColor: fill, borderWidth: (tele && onBlack) || a.kind === "plain" ? 1.5 : 0, borderColor: tele ? "#FFFFFF" : k.ink, opacity: a.busy ? 0.5 : pressed ? 0.8 : 1 })}>
      {tele ? <Logo size={20} color="#FFFFFF" /> : null}
      <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 17, color: ink, textTransform: "uppercase" }}>{a.busy ? "One moment" : a.label}</Text>
    </Pressable>
  );
}

/* ONE RACE CARD, EVERYWHERE (owner, 2026-12-16: "a couple different places that we're displaying these
 * races, and we should probably have them unified so we don't have to design two different UIs"): the
 * events tab's Races, the races page and the connected screen draw this card.
 *
 *   BEFORE THE GUN  (12-15: "1) when it starts and how long it is (distance in meters, big), 2) title and
 *                   how many rowers. Profile photos of who's in"): the distance big at the left, when at
 *                   the right; the title, the rowers, their faces.
 *   LIVE            (12-16: "the leader is at this many meters ... what I'm seeing right now is the distance
 *                   [of the race] as the main item, and not the distance that the leader is at"): LIVE in
 *                   the telemetry mark, the leader's meters big ("Leader at 4,000 m"), the race's distance
 *                   second; carried on each second at the leader's pace between reads.
 *   ACTION          optional, at the foot: Connect your rower / Opt in (the races page).
 *
 * Looks 2 to 4 (12-15) stay in Settings › Developer › Events tab for ROW Dev. */
export function RaceCard({ r, x, look, onPress, width, action, result, inStrip }: { r: Race; x?: RaceExtra; look: CardLook; onPress: () => void; width?: number; action?: CardAction; /* A race over (the tab's past side): its result at the foot. */ result?: RaceResultLine; /* A live card under the list's LIVE (LiveRaces.tsx RaceList): no LIVE of its own. */ inStrip?: boolean }) {
  const { me } = useSession();
  const upLook = useUpLook(devFor(me));
  const done = raceDone(r);
  /* OVER LOOKS OVER (owner, 2026-12-16 night: "upcoming vs past must look different"): a race that is done
     sits on the tint, no edge; race day keeps its black. */
  const k0 = raceSkin(r);
  const k: Skin = done && !r.raceday ? { ...k0, bg: C.tint, edge: C.tint } : k0;
  const n = r.joined.length;
  const lv = raceLive(r);
  const body = (() => {
    /* OVER: the same card, the day where the countdown was, the result under (owner's review, 2026-12-16
       evening: past races "in the SAME card format as current"). */
    if (done) {
      /* PAST: RESULTS (owner, 2026-12-16 night: "past shows results"). The day and the piece small; the
         first three, the winner big; the rower's own place at the foot. */
      const byM = wonOnMeters(r);
      const said = (p: { time: string | null; meters: number | null }) => (byM || !p.time ? `${fmtInt(p.meters ?? 0)} m` : p.time);
      const pod = result?.podium?.length ? result.podium : result?.winner ? [{ name: result.winner.name, num: "", time: result.winner.time, meters: result.winner.meters }] : [];
      const mine = result?.place ? `${ord(result.place)} of ${result.of}` : "";
      return (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <Text numberOfLines={1} style={[mono(10, k.gray), { flexShrink: 1 }]}>{`${shortDate(r.startsAt)} · ${raceShort(r)} · ${rowersOf(n)}`}</Text>
            <Text style={[mono(10, k.gray), { fontFamily: F.monoBold }]}>Results</Text>
          </View>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 18, color: k.ink, marginTop: 6 }}>{r.title}</Text>
          {pod.length ? (
            <View style={{ marginTop: 10 }}>
              {pod.map((p, i) => (
                <View key={`${p.name}-${i}`} style={{ flexDirection: "row", alignItems: "baseline", gap: 10, paddingVertical: i ? 3 : 0 }}>
                  <Text style={{ width: 22, fontFamily: F.black, fontSize: i ? 15 : 22, color: i ? k.gray : k.ink }}>{i + 1}</Text>
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: i ? F.bold : F.black, fontSize: i ? 15 : 22, color: k.ink }}>{p.name}</Text>
                  <Text style={{ fontFamily: i ? F.bold : F.black, fontSize: i ? 15 : 22, color: i ? k.gray : k.ink, fontVariant: ["tabular-nums"] }}>{said(p)}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[mono(10, k.gray), { marginTop: 10 }]}>Nobody rowed it</Text>
          )}
          {mine ? (
            <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: isDark() ? "#2a2a2a" : C.line }}>
              <Text style={mono(10, k.ink)}>You</Text>
              <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 18, color: k.ink }}>
                {mine}
                {byM && result?.meters ? <Text style={{ fontFamily: F.bold, fontSize: 14, color: k.gray }}>{`  ${fmtInt(result.meters)} m`}</Text> : result?.time ? <Text style={{ fontFamily: F.bold, fontSize: 14, color: k.gray }}>{`  ${result.time}`}</Text> : null}
              </Text>
            </View>
          ) : null}
        </>
      );
    }
    /* ON THE WATER (12-16b): LiveRaces.tsx, its look picked in ROW Dev, look 1 (the course) for everyone. */
    if (lv) return <LiveCardBody r={r} x={x} k={k} at={leaderNow(x, r.meters)} youIn={youIn(r)} inStrip={inStrip} />;
    /* 2 · CLOCK: the gun's time big at the left, the name and the rest at the right. */
    if (look === 2) {
      const [t, ap] = hhmm(r.startsAt).split(" ");
      return (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ width: 96, paddingRight: 12, borderRightWidth: 1, borderColor: k.track }}>
            <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: k.ink }}>{t}</Text>
            <Text style={mono(10, k.gray)}>{ap ?? ""}</Text>
            <View style={{ marginTop: 6 }}><Text style={[mono(10, raceSoon(r) ? (isDark() ? k.ink : C.accent) : k.gray), { fontFamily: F.monoBold }]}>{raceSoon(r) ? `In ${minsTo(r.startsAt)} min` : dayOf(r.startsAt)}</Text></View>
          </View>
          <View style={{ flex: 1, paddingLeft: 14 }}>
            <Text numberOfLines={2} style={{ fontFamily: F.black, fontSize: 19, lineHeight: 22, color: k.ink, textTransform: "uppercase" }}>{r.title}</Text>
            <Text numberOfLines={1} style={[mono(11, k.gray), { marginTop: 8 }]}>{`${distOf(r.meters)} · ${rowersOf(n)}`}</Text>
            {youIn(r) ? <View style={{ marginTop: 6 }}><YouIn r={r} k={k} /></View> : null}
          </View>
        </View>
      );
    }
    /* 3 · FACES: who's in, the fastest of them. */
    if (look === 3) {
      const third = fastestLine(x);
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
    /* 4 · COUNTDOWN: a clock, big, down to the gun. */
    if (look === 4) {
      const left = r.startsAt - Date.now();
      const within = left <= 60 * 60_000;
      const s = Math.max(0, Math.ceil(Math.abs(left) / 1000));
      const mmss = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      const big = within ? mmss : hhmm(r.startsAt).replace(/\s?[AP]M$/i, "");
      const under = within ? `To the gun · ${hhmm(r.startsAt)}` : `${dayOf(r.startsAt)} · ${hhmm(r.startsAt).split(" ")[1] ?? ""}`;
      return (
        <>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={mono(10, k.gray)}>{within ? "Starts in" : "Starts"}</Text>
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
    /* 1 · THE CARD BEFORE THE GUN (12-16c): the race's piece big, the thing it is run on ("The race's
       main metric leads": 5,000 m, 20 min, 8 × 500 m), and when; the title, the rowers; then who is in it
       (owner, 2026-12-16 night: "upcoming could show the fastest in the field (top 3, or fastest man and
       woman)"), three ways in ROW Dev (liveLook.ts UP_LOOKS), Field for everyone. */
    const soon = raceSoon(r);
    const under = raceUnder(r);
    const field = x?.field ?? [];
    const pair = [x?.man, x?.woman].filter((f): f is Fast => !!f);
    const line = (
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: k.ink }}>
        {r.title}
        <Text style={{ color: k.gray }}>{`  ·  ${rowersOf(n)}${youIn(r) ? "  ·  You're in" : r.mine === "invited" ? "  ·  Invited" : ""}`}</Text>
      </Text>
    );
    const rule = { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: k.bg === "#000000" ? "#262626" : isDark() ? "#2a2a2a" : C.line };
    return (
      <>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1, fontFamily: F.black, fontSize: 30, lineHeight: 34, color: k.ink, fontVariant: ["tabular-nums"] }}>{raceWords(r)}</Text>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 20, color: soon && k.bg !== "#000000" && !isDark() ? C.accent : k.ink, fontVariant: ["tabular-nums"] }}>{whenBig(r.startsAt)}</Text>
        </View>
        {under ? <Text style={[mono(10, k.gray), { marginTop: 2 }]}>{under}</Text> : null}
        {upLook === 3 || !(field.length || pair.length) ? (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 }}>
              <Faces x={x} k={k} />
              {line}
            </View>
            {upLook === 3 && fastestLine(x) ? <Text numberOfLines={1} style={[mono(10, k.gray), { marginTop: 8 }]}>{fastestLine(x)}</Text> : null}
          </>
        ) : upLook === 2 && pair.length ? (
          <>
            <View style={{ flexDirection: "row", marginTop: 8 }}>{line}</View>
            <View style={[rule, { flexDirection: "row", gap: 10 }]}>
              {pair.map((f) => (
                <View key={`${f.div}-${f.name}`} style={{ flex: 1 }}>
                  <Text style={mono(9, k.gray)}>{f.div === "F" ? "Fastest woman" : "Fastest man"}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 }}>
                    <Avatar uri={f.avatar} name={f.name} num={f.num || null} size={30} />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 14, color: k.ink }}>{f.name.split(" ")[0]}</Text>
                      <Text style={{ fontFamily: F.black, fontSize: 18, color: k.ink, fontVariant: ["tabular-nums"] }}>{f.time}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : (
          <>
            <View style={{ flexDirection: "row", marginTop: 8 }}>{line}</View>
            <View style={rule}>
              <Text style={[mono(9, k.gray), { marginBottom: 4 }]}>{`Fastest in · best ${raceShort(r)}`}</Text>
              {(field.length ? field : pair).map((f, i) => (
                <View key={`${f.name}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
                  <Text style={{ width: 14, fontFamily: F.black, fontSize: 14, color: k.gray }}>{i + 1}</Text>
                  <Avatar uri={f.avatar} name={f.name} num={f.num || null} size={26} />
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: k.ink }}>{f.name}</Text>
                  <Text style={{ fontFamily: F.black, fontSize: 16, color: k.ink, fontVariant: ["tabular-nums"] }}>{f.time}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </>
    );
  })();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${r.title}, ${raceWhen(r)}, ${raceShort(r)}, ${rowersOf(n)}`} onPress={onPress} style={({ pressed }) => [cardBox(k, pressed), { marginBottom: 10 }, width ? { width, marginBottom: 0, marginRight: 10 } : null]}>
      {body}
      {action ? <ActionBtn a={action} k={k} /> : null}
    </Pressable>
  );
}
/* Live cards tick each second (the leader carried on), the countdown look too; the rest ride the list. */
export function RaceCardTicking(p: Parameters<typeof RaceCard>[0]) {
  useTick(p.look === 4 || raceLive(p.r));
  return <RaceCard {...p} />;
}

/* What the cards may show beyond the list, for the races shown. Read every 30 s; every 5 s while one of
   them is on the water (`fast`), so a live card keeps up on its own, list open or not (owner, 2026-12-16:
   "it's not updating unless I have it open. It's just kind of failing a little bit on that section"). The
   leader is stamped with when the phone had them, and carried on from there (leaderNow). */
export function useRaceExtras(ids: string[], fast = false, /* A pull to refresh: read again now. */ again = 0): Record<string, RaceExtra> {
  const key = ids.join(",");
  const path = key ? `${RACES_PATH}?ids=${encodeURIComponent(key)}` : null;
  const [cards, setCards] = useState<Record<string, RaceExtra>>({});
  useEffect(() => {
    if (!path) return;
    let on = true;
    const read = () =>
      api<{ cards: Record<string, RaceExtra> }>(path)
        .then((d) => {
          if (!on) return;
          const got = Date.now();
          setCards(Object.fromEntries(Object.entries(d.cards).map(([id, x]) => [id, x.leader ? { ...x, leader: { ...x.leader, got } } : x])));
        })
        .catch(() => null);
    void read();
    const t = setInterval(read, fast ? 5000 : 30_000);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, [path, fast, again]);
  return cards;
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

type HistoryRow = { id: string; title: string; meters: number; startsAt: number; state: "live" | "done"; rowers: number; place: number | null; of: number; mine: { meters: number | null; time: string | null } | null; winner: { name: string; time: string | null; meters: number | null } | null; sim: boolean; raceday?: boolean; podium?: RaceResultLine["podium"]; workout?: RaceWorkout };
type History = { mine: HistoryRow[]; all: HistoryRow[] };
const HISTORY_PATH = `${RACES_PATH}?view=history`;

/* THE PAST SIDE'S RACES (12-16b): every race over that the rower was in or could see, newest first, each a
   Race for the one card and its result line. Read when the tab turns to the past, and on a pull. */
export function usePastRaces(on: boolean): { races: { r: Race; result: RaceResultLine }[] | null; reload: () => Promise<void> } {
  const { data, reload } = useLoad(() => (on ? api<History>(HISTORY_PATH) : Promise.resolve(null)), [on], on ? HISTORY_PATH : null);
  if (!data) return { races: null, reload };
  const seen = new Set<string>();
  const rows = [...data.mine, ...data.all].filter((h) => h.state === "done" && !seen.has(h.id) && !!seen.add(h.id)).sort((a, b) => b.startsAt - a.startsAt);
  const races = rows.map((h) => ({
    r: { id: h.id, title: h.title, startsAt: h.startsAt, meters: h.meters, private: false, host: { name: "", numStr: "" }, mine: h.mine ? ("joined" as const) : null, joined: Array.from({ length: h.rowers }, () => ({ name: "", numStr: "", me: false })), invited: 0, state: "done" as const, heat: 1, heats: 1, seat: null, sim: h.sim, raceday: h.raceday, workout: h.workout },
    result: { place: h.place, of: h.of, time: h.mine?.time ?? null, winner: h.winner, podium: h.podium, meters: h.mine?.meters ?? null },
  }));
  return { races, reload };
}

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
