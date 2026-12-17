import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Platform, Pressable, ScrollView, Text, View, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { api, peek } from "../api";
import { C, F, fmtInt, isDark } from "../theme";
import { Avatar, Skel, useLoad, useScrollDir } from "../ui";
import { LOBBIES_PATH, type LobbyList } from "./Lobbies";
import { LiveCardBody, LiveDot } from "./LiveRaces";
import { raceShort, raceUnder, raceWords, wonOnMeters, type RaceWorkout } from "../erg/raceWorkout";

/* THE RACE CARD, the one everywhere (the races page and the events tab's Races side), what it reads, and the
 * race history. One look since 2026-12-17 (the looks tried on 12-15 and 12-16 are in git).
 *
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
/* A plain space before PM: the phone's own (U+202F) is not in our faces (Lobbies.tsx clock). */
export const hhmm = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/[\u202f\u00a0]/g, " ");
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
/* A second's tick, for a card on the water. */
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
/* THE CARD BEFORE THE GUN, ONE (owner, 2026-12-17, of Figs. 217 to 219: "too flat, the information is harder
 * to parse because it's so flat ... some sort of detail or depth"; and of Fig. 227, the fastest man and the
 * fastest woman: his pick). A card is a head and a body, lifted off the page:
 *
 *   THE HEAD  a solid band: the race's piece big at the left (5,000 m, 20 min, 8 × 500 m), when at the
 *             right. Its colour is the state, read before a word is: gray, later; the blue, the gun goes
 *             within half an hour; black with the red dot, on the water. A race over has none.
 *   THE BODY  the name; who is in (faces, how many); the fastest man and the fastest woman in it at the
 *             distance, on a panel of their own.
 *   NO BUTTON "never more than one of the same call to action on a page": the card opens the race, and
 *             opting in is in there. One the rower is in says so, quietly. */
type State = "later" | "soon" | "live" | "over";
const stateOf = (r: Race): State => (raceDone(r) ? "over" : raceLive(r) ? "live" : raceSoon(r) ? "soon" : "later");
type Band = { bg: string; ink: string; soft: string };
function bandOf(s: State, k: Skin): Band {
  const black = k.bg === "#000000";
  if (s === "soon") return isDark() ? { bg: "#FFFFFF", ink: "#000000", soft: "#555555" } : { bg: C.accent, ink: "#FFFFFF", soft: "rgba(255,255,255,0.8)" };
  if (s === "live" && !isDark() && !black) return { bg: C.ink, ink: "#FFFFFF", soft: "#B8B8B8" };
  return black || isDark() ? { bg: "#2a2a2a", ink: "#F5F5F5", soft: "#A8A8A8" } : { bg: "#E9EAEC", ink: C.ink, soft: "#5c5f63" };
}
/* The panel inside a card. */
const panelOf = (k: Skin): string => (k.bg === "#000000" ? "#161616" : isDark() ? "#1f1f1f" : C.tint);
const R = 16;
/* Off the page: a soft shadow in the light look; the dark look has the lifted grey and its edge. */
const lift: ViewStyle = { shadowColor: "#000000", shadowOpacity: 0.12, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 3 };
const cardOf = (k: Skin, s: State, pressed: boolean): ViewStyle => ({ borderRadius: R, borderWidth: s === "over" && !isDark() ? 0 : k.edgeW, borderColor: s === "live" && isDark() ? "#8a8a8a" : k.edge, backgroundColor: k.bg, marginBottom: 14, opacity: pressed ? 0.85 : 1, ...(s === "over" || isDark() ? null : lift) });

function Head({ b, left, right, under }: { b: Band; left: ReactNode; right: ReactNode; under?: string }) {
  return (
    <View style={{ backgroundColor: b.bg, borderTopLeftRadius: R - 1.5, borderTopRightRadius: R - 1.5, paddingHorizontal: 14, paddingVertical: 9 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        {left}
        {right}
      </View>
      {under ? <Text style={[mono(9, b.soft), { marginTop: 1 }]}>{under}</Text> : null}
    </View>
  );
}
/* You're in, and nothing else: no colour, no button. */
export function InTag({ k, invited }: { k: Skin; invited?: boolean }) {
  return <Text style={[mono(9.5, invited ? k.gray : k.ink), { fontFamily: F.monoBold }]}>{invited ? "Invited" : "✓ You're in"}</Text>;
}
function Fastest({ f, k, wide }: { f: Fast; k: Skin; wide: boolean }) {
  const said = f.div === "F" ? "Fastest woman" : f.div === "M" ? "Fastest man" : "Fastest in";
  return (
    <View accessible accessibilityLabel={`${said}, ${f.name}, ${f.time}`} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Avatar uri={f.avatar} name={f.name} num={f.num || null} size={28} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[mono(8, k.gray), { letterSpacing: 0.2 }]}>{said}</Text>
        <View style={wide ? { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" } : null}>
          <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 13, color: k.ink, marginTop: 1 }}>{wide ? f.name : f.name.split(" ")[0]}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 17, lineHeight: 20, color: k.ink, fontVariant: ["tabular-nums"] }}>{f.time}</Text>
        </View>
      </View>
    </View>
  );
}

/* A RACE OVER (R10: live as it was, its order made plain): flat on the tint, no head, so it never reads as
   one to join. The piece and the day; the name; the winner on the panel, the next two under; the rower's own
   place last. */
function Over({ r, result, k }: { r: Race; result?: RaceResultLine; k: Skin }) {
  const byM = wonOnMeters(r);
  const said = (p: { time: string | null; meters: number | null }) => (byM || !p.time ? `${fmtInt(p.meters ?? 0)} m` : p.time);
  const pod = result?.podium?.length ? result.podium : result?.winner ? [{ name: result.winner.name, num: "", time: result.winner.time, meters: result.winner.meters }] : [];
  const row = (p: (typeof pod)[number], i: number) => (
    <View key={`${p.name}-${i}`} style={{ flexDirection: "row", alignItems: "baseline", gap: 8, paddingVertical: i ? 2.5 : 0, paddingHorizontal: i ? 12 : 0 }}>
      <Text style={{ width: 18, fontFamily: F.black, fontSize: i ? 13 : 19, color: i ? k.gray : k.ink }}>{i + 1}</Text>
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: i ? F.semi : F.black, fontSize: i ? 14 : 19, color: k.ink }}>{p.name}</Text>
      <Text style={{ fontFamily: i ? F.bold : F.black, fontSize: i ? 14 : 19, color: i ? k.gray : k.ink, fontVariant: ["tabular-nums"] }}>{said(p)}</Text>
    </View>
  );
  return (
    <View style={{ padding: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
        <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.black, fontSize: 20, lineHeight: 24, color: k.ink }}>{raceWords(r)}</Text>
        <Text style={{ fontFamily: F.bold, fontSize: 14, color: k.gray }}>{shortDate(r.startsAt)}</Text>
      </View>
      <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 14, color: k.gray, marginTop: 1 }}>{`${r.title} · ${rowersOf(r.joined.length)}`}</Text>
      {pod.length ? (
        <>
          <View style={{ marginTop: 10, marginBottom: pod.length > 1 ? 5 : 0, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: k.bg === "#000000" || isDark() ? "#262626" : C.paper }}>{row(pod[0], 0)}</View>
          {pod.slice(1).map((p, i) => row(p, i + 1))}
        </>
      ) : (
        <Text style={[mono(10, k.gray), { marginTop: 10 }]}>Nobody rowed it</Text>
      )}
      {result?.place ? (
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 9, paddingTop: 9, marginHorizontal: 12, borderTopWidth: 1, borderColor: k.bg === "#000000" || isDark() ? "#333333" : C.line }}>
          <Text style={{ fontFamily: F.black, fontSize: 15, color: k.ink }}>You</Text>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 15, color: k.ink }}>
            {`${ord(result.place)} of ${result.of}`}
            {byM && result.meters ? <Text style={{ fontFamily: F.bold, color: k.gray }}>{` · ${fmtInt(result.meters)} m`}</Text> : result.time ? <Text style={{ fontFamily: F.bold, color: k.gray }}>{` · ${result.time}`}</Text> : null}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/* ONE RACE CARD, EVERYWHERE (owner, 2026-12-16: "a couple different places that we're displaying these
 * races, and we should probably have them unified"): the events tab's Races, the races page, now and past.
 * On the water its body is LiveRaces.tsx LiveCardBody, the leader's meters and the course. */
type CardProps = { r: Race; x?: RaceExtra; onPress: () => void; width?: number; /* A race over (the tab's past side): its result. */ result?: RaceResultLine };
export function RaceCard({ r, x, onPress, width, result }: CardProps) {
  const s = stateOf(r);
  const k0 = raceSkin(r);
  const k: Skin = s === "over" && !r.raceday ? { ...k0, bg: isDark() ? k0.bg : C.tint } : k0;
  const b = bandOf(s, k);
  const n = r.joined.length;
  const pair = [x?.man, x?.woman].filter((f): f is Fast => !!f);
  /* Nobody in it with a best and a division that says man or woman: the fastest there is. */
  const shown = pair.length ? pair : (x?.field ?? []).slice(0, 1);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${r.title}, ${raceWhen(r)}, ${raceShort(r)}, ${rowersOf(n)}${youIn(r) ? ", you're in" : ""}`} onPress={onPress} style={({ pressed }) => [cardOf(k, s, pressed), width ? { width, marginRight: 10 } : null]}>
      {s === "over" ? (
        <Over r={r} result={result} k={k} />
      ) : s === "live" ? (
        <>
          <Head
            b={b}
            left={
              <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
                <LiveDot />
                <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.black, fontSize: 16, lineHeight: 22, color: b.ink }}>{r.title}</Text>
              </View>
            }
            right={<Text style={{ fontFamily: F.black, fontSize: 16, color: b.ink, fontVariant: ["tabular-nums"] }}>{raceShort(r)}</Text>}
          />
          <View style={{ paddingHorizontal: 14, paddingTop: 11, paddingBottom: 13 }}>
            <LiveCardBody r={r} x={x} k={k} at={leaderNow(x, r.meters)} youIn={youIn(r)} />
          </View>
        </>
      ) : (
        <>
          <Head
            b={b}
            under={raceUnder(r)}
            left={<Text numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1, fontFamily: F.black, fontSize: 25, lineHeight: 30, color: b.ink, fontVariant: ["tabular-nums"] }}>{raceWords(r)}</Text>}
            right={<Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 17, color: b.ink, fontVariant: ["tabular-nums"] }}>{whenBig(r.startsAt)}</Text>}
          />
          <View style={{ padding: 14, paddingTop: 11 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 17, lineHeight: 21, color: k.ink }}>{r.title}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, minHeight: 26 }}>
              <Faces x={x} k={k} size={24} />
              <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 14, color: n ? k.ink : k.gray }}>{n ? rowersOf(n) : "Nobody in yet"}</Text>
              {youIn(r) ? <InTag k={k} /> : r.mine === "invited" ? <InTag k={k} invited /> : null}
            </View>
            {shown.length ? (
              <View style={{ flexDirection: "row", gap: 8, marginTop: 11, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 10, backgroundColor: panelOf(k) }}>
                {shown.map((f) => (
                  <Fastest key={`${f.div}-${f.name}`} f={f} k={k} wide={shown.length === 1} />
                ))}
              </View>
            ) : null}
          </View>
        </>
      )}
    </Pressable>
  );
}
/* Live cards tick each second (the leader carried on); the rest ride the list. `look` and `action` are the
   old callers' (Connected.tsx, ConnectPage.tsx before 12-17): read by nothing. */
export function RaceCardTicking(p: CardProps & { look?: number; action?: unknown }) {
  useTick(raceLive(p.r));
  return <RaceCard r={p.r} x={p.x} onPress={p.onPress} width={p.width} result={p.result} />;
}

/* CARDS THAT HAVE NOT COME YET (owner, 2026-12-17, of the circle: "just pops in, pops out, doesn't look
   good"): the card's own shape, breathing, no spinner; the real ones fade over them (Settle). */
export function RaceCardSkels({ n = 3 }: { n?: number }) {
  const k = skin(false);
  return (
    <View accessibilityLabel="Loading races">
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={cardOf(k, "later", false)}>
          <View style={{ height: 48, borderTopLeftRadius: R - 1.5, borderTopRightRadius: R - 1.5, backgroundColor: bandOf("later", k).bg, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, opacity: 0.6 }}>
            <Skel w={104} h={20} />
            <Skel w={74} h={14} />
          </View>
          <View style={{ padding: 14 }}>
            <Skel w={i % 2 ? "38%" : "52%"} h={15} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 11 }}>
              <Skel w={26} h={26} r={13} />
              <Skel w={76} h={12} />
            </View>
            <Skel h={50} r={10} style={{ marginTop: 11 }} />
          </View>
        </View>
      ))}
    </View>
  );
}
/* Nothing kept and the site not answering: said, and tried again (the list by itself each half minute, or a
   pull). Never "no races". */
export function Unread() {
  return <Text style={[mono(10, C.gray), { paddingVertical: 30, textAlign: "center" }]}>The races did not load</Text>;
}
/* What was waited for, faded in; what was there already is simply there. */
export function Settle({ waited, children }: { waited: boolean; children: ReactNode }) {
  const a = useRef(new Animated.Value(waited ? 0 : 1)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== "web" }).start();
  }, [a]);
  return <Animated.View style={{ opacity: a }}>{children}</Animated.View>;
}

/* THE RACES, AS LAST READ, AT ONCE (owner, 2026-12-17: races "take a visible moment"). Every screen with the
 * list reads it here: what the app last had, kept on the phone (api.ts peek), on the first frame, and the
 * site asked again behind it, then every half minute. The app asks at its root (live/RaceBar.tsx) and the
 * log screen asks for the cards' faces and bests (warm), so the page usually opens on finished cards.
 * `read`: the site has answered since the app opened this screen; an empty list before that is not "none".
 * `off`: the site would not say. A race a kept list still calls waiting, long after its gun, is left out
 * until the site says. */
const OLD_MS = 60 * 60_000;
export function useLobbyList(/* Signed in: the site answers a rower only. */ ask = true): { list: LobbyList | null; read: boolean; off: boolean; reload: () => Promise<void> } {
  const [list, setList] = useState<LobbyList | null>(() => {
    const l = peek<LobbyList>(LOBBIES_PATH);
    if (!l) return null;
    const on = (r: Race) => r.state !== "done" && Date.now() < r.startsAt + OLD_MS;
    return { ...l, open: l.open.filter(on), invites: l.invites.filter(on), mine: l.mine.filter(on) };
  });
  const [read, setRead] = useState(false);
  const [off, setOff] = useState(false);
  const alive = useRef(true);
  const turn = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const l = await api<LobbyList>(LOBBIES_PATH);
      if (!alive.current || mine !== turn.current) return;
      setList(l);
      setOff(false);
      setRead(true);
      void warmExtras([...l.invites, ...l.mine, ...l.open].filter((r) => r.state !== "done").map((r) => r.id));
    } catch {
      if (alive.current && mine === turn.current) setOff(true);
    }
  }, []);
  useEffect(() => {
    alive.current = true;
    if (!ask) return;
    void reload();
    const t = setInterval(() => void reload(), 30_000);
    return () => {
      alive.current = false;
      clearInterval(t);
    };
  }, [reload, ask]);
  return { list, read, off, reload };
}

/* What the cards may show beyond the list, for the races shown. Read every 30 s; every 5 s while one of
   them is on the water (`fast`), so a live card keeps up on its own, list open or not (owner, 2026-12-16:
   "it's not updating unless I have it open. It's just kind of failing a little bit on that section"). The
   leader is stamped with when the phone had them, and carried on from there (leaderNow). Kept by race for as
   long as the app is open, so a card drawn again is whole on its first frame. */
const known = new Map<string, RaceExtra>();
const MOST = 30; /* The site answers thirty at a time. */
let warmed = { key: "", at: 0 };
async function readExtras(ids: string[]): Promise<void> {
  const some = ids.slice(0, MOST);
  if (!some.length) return;
  const d = await api<{ cards: Record<string, RaceExtra> }>(`${RACES_PATH}?ids=${encodeURIComponent(some.join(","))}`);
  const got = Date.now();
  for (const id of some) known.set(id, d.cards[id] ? { ...d.cards[id], leader: d.cards[id].leader ? { ...d.cards[id].leader!, got } : null } : { faces: [], fastest: null, leader: null });
  if (known.size > 300) for (const id of [...known.keys()].slice(0, known.size - 300)) known.delete(id);
}
function warmExtras(ids: string[]): Promise<void> {
  const key = ids.slice(0, MOST).join(",");
  if (!key || (warmed.key === key && Date.now() - warmed.at < 20_000)) return Promise.resolve();
  warmed = { key, at: Date.now() };
  return readExtras(ids).catch(() => undefined);
}
const extrasKnown = (ids: string[]): boolean => ids.slice(0, MOST).every((id) => known.has(id));
export function useRaceExtras(ids: string[], fast = false, /* A pull to refresh: read again now. */ again = 0): Record<string, RaceExtra> {
  const key = ids.join(",");
  const [, drawn] = useState(0);
  useEffect(() => {
    if (!key) return;
    let on = true;
    const read = () =>
      readExtras(key.split(","))
        .then(() => on && drawn((n) => n + 1))
        .catch(() => null);
    void read();
    const t = setInterval(read, fast ? 5000 : 30_000);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, [key, fast, again]);
  return Object.fromEntries(ids.filter((id) => known.has(id)).map((id) => [id, known.get(id)!]));
}
/* Wait for the whole cards, the first time only, and never long: the list without its faces and bests would
   come, then jump as they did. */
export function useWhole(ids: string[] | null): boolean {
  const [late, setLate] = useState(false);
  const [done, setDone] = useState(false);
  const have = !!ids;
  useEffect(() => {
    if (!have) return;
    const t = setTimeout(() => setLate(true), 900);
    return () => clearTimeout(t);
  }, [have]);
  const ok = done || (!!ids && (late || extrasKnown(ids)));
  useEffect(() => {
    if (ok) setDone(true);
  }, [ok]);
  return ok;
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
export function usePastRaces(on: boolean): { races: { r: Race; result: RaceResultLine }[] | null; off: boolean; reload: () => Promise<void> } {
  const { data, error, reload } = useLoad(() => (on ? api<History>(HISTORY_PATH) : Promise.resolve(null)), [on], on ? HISTORY_PATH : null);
  if (!data) return { races: null, off: !!error, reload };
  const seen = new Set<string>();
  const rows = [...data.mine, ...data.all].filter((h) => h.state === "done" && !seen.has(h.id) && !!seen.add(h.id)).sort((a, b) => b.startsAt - a.startsAt);
  const races = rows.map((h) => ({
    r: { id: h.id, title: h.title, startsAt: h.startsAt, meters: h.meters, private: false, host: { name: "", numStr: "" }, mine: h.mine ? ("joined" as const) : null, joined: Array.from({ length: h.rowers }, () => ({ name: "", numStr: "", me: false })), invited: 0, state: "done" as const, heat: 1, heats: 1, seat: null, sim: h.sim, raceday: h.raceday, workout: h.workout },
    result: { place: h.place, of: h.of, time: h.mine?.time ?? null, winner: h.winner, podium: h.podium, meters: h.mine?.meters ?? null },
  }));
  return { races, off: false, reload };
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
