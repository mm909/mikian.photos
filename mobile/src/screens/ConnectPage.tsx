import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { devFor } from "../arcade/gate";
import * as ble from "../erg/ble";
import { DUMMY, DUMMY_MID, type Erg } from "../erg/useErg";
import { choose, keepLast, monitorMatches, pieceKey, pieceOfMonitor, pieceWords, sendWorkout, type Workout } from "../erg/workout";
import { BackIcon } from "../icons";
import { useLiveNow } from "../live/watch";
import { Logo } from "../logo";
import { useLogSwipe } from "../logSwipe";
import { MAX_W } from "../layout";
import { WorkoutState } from "../pm5/pm5";
import { useSession } from "../session";
import { C, F, fmtInt, isDark } from "../theme";
import { Btn } from "../ui";
import { ConnectSteps, GrowIn } from "./connectSteps";
import { dayWord, useRaces } from "./Connected";
import { useNoneLook, useStartLook, useStepsLook } from "./logLooks";
import { RaceCardTicking, useRaceExtras } from "./RaceCards";
import type { RoomOpen } from "./Races";
import { ErgLight, SlideSheet, ergId } from "./TelemetryBadge";
import { WorkoutPicker, saidTime } from "./WorkoutPicker";

/* THE LOG SCREEN, ONE SCREEN (owner, 2026-12-16b, of Fig 1–11: "combine Fig 1–3 with Fig 4"; "one
 * screen: connect, then workout, then race"). The plus, before and after a PM5 is connected: the page
 * does not change under the rower; the card's last part does.
 *
 * ONE CARD THAT IS TELEMETRY (owner, 2026-12-16c: "Order: TELEMETRY, RACES, CONNECT YOUR ROWER, LOG BY
 * HAND"; "the connection to your rower can probably get combined into the telemetry module; the
 * reading from my rower included in there"; Fig 117, the next race on the telemetry card, "is the
 * direction"). The black card, top to bottom:
 *
 *   TELEMETRY   the ROW curve, the word, the ? (how to connect, and the PM5s in reach, below);
 *               ROWING NOW big (live/watch.ts useLiveNow).
 *   RACES       the one door to the races page: how many are open, the next of them.
 *   YOUR PM5    Connect your rower (the one call to connect on the screen); then, in its place, the
 *               PM5s found to tap, No PM5 found growing in with how to connect; then, connected, the
 *               PM5's number, its light and what it says it is set to (only what it says), and
 *               Disconnect, right there.
 *
 * Under the card: once connected, the workout and SEND TO ROWER / ROW; before, Log by hand.
 *
 * DISCONNECT (12-16c: "needs a place; current sheet UI not liked; feel free to redo"): a button on
 * the PM5's own line in the card, no sheet. The mark top right is gone from this screen: the card
 * says the PM5's number and has its light (the mark stays on the monitor and ROW Dev's looks 2–4). */
export function ConnectPage({ erg, tally, waiting, onRow, onDisconnect, onByHand, onLeave, onRaces, onRoom, arcade, below }: { erg: Erg; /* What was rowed on a found monitor (RowScreen useErgTallies). */ tally: (name: string) => string; /* Connected, the monitor's first word not in yet (RowScreen): Connecting, as the press. */ waiting: boolean; /* Connected and heard: ROW opens the monitor on the workout picked (RowScreen goRow). */ onRow?: (w: Workout) => void; onDisconnect: () => void; onByHand: () => void; /* The swipe and back: out of the log. */ onLeave: () => void; /* The races, to browse (RowScreen's page). */ onRaces?: () => void; /* A race's room (ROW Dev's Workout-or-Race looks). */ onRoom?: (r: RoomOpen) => void; /* Play the arcade, once connected, where there is one. */ arcade?: () => void; /* What follows the two choices (rows not logged, the arcade's door). */ below?: ReactNode }) {
  const { me } = useSession();
  const dev = devFor(me);
  /* The looks are ROW Dev's (logLooks.ts): everybody else has look 1, whatever the phone kept. */
  const stepsPicked = useStepsLook();
  const nonePicked = useNoneLook();
  const startPicked = useStartLook();
  const steps = dev ? stepsPicked : 1;
  const none = dev ? nonePicked : 1;
  const start = dev ? startPicked : 1;
  const [help, setHelp] = useState(false);
  const swipe = useLogSwipe(onLeave);
  const linked = erg.phase === "live";
  const on = linked && !!onRow;
  const s = useErgSetup(erg, onRow ?? (() => null), on);
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }} {...swipe}>
      {/* A PM5 on it: the app's own bar is put away (App.tsx, `monitor`), so the page has its back. */}
      {linked ? (
        <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 8, paddingTop: 6, minHeight: 58 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onLeave} hitSlop={8} style={({ pressed }) => ({ width: 52, height: 52, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
            <BackIcon size={28} />
          </Pressable>
        </View>
      ) : null}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: linked ? 4 : 12, paddingBottom: linked ? 48 : 130, width: "100%", maxWidth: MAX_W, alignSelf: "center" }}>
        <View style={{ borderRadius: 14, backgroundColor: "#000000", padding: 16, borderWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a" }}>
          <Telemetry onHelp={() => setHelp(true)} />
          <Races onPress={onRaces} />
          <Rule />
          {on ? <Reading erg={erg} r={s.reading} onDisconnect={onDisconnect} /> : <Pm5 erg={erg} tally={tally} waiting={waiting} steps={steps} none={none} />}
        </View>
        {on ? <View style={{ marginTop: 20 }}>{start === 1 ? s.picker : <WorkoutOrRace look={start} picker={s.picker} onRaces={onRaces} onRoom={onRoom} />}</View> : null}
        {linked ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={onByHand}
            disabled={erg.phase === "connecting" || waiting}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 14, minHeight: 72, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1, borderColor: C.line, opacity: erg.phase === "connecting" || waiting ? 0.4 : pressed ? 0.6 : 1 })}
          >
            <Text style={{ flex: 1, fontFamily: F.black, fontSize: 20, color: C.ink }}>Log by hand</Text>
            <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink }}>›</Text>
          </Pressable>
        )}
        {on && arcade ? <Btn label="Play the arcade" quiet onPress={arcade} style={{ marginTop: 12, borderRadius: 12 }} /> : null}
        {linked ? null : below}
      </ScrollView>
      {help ? <HowTo erg={erg} tally={tally} steps={steps} onClose={() => setHelp(false)} /> : null}
    </View>
  );
}

/* ---------------------------------------------------------------- the card's parts */

const K = { ink: "#F5F5F5", gray: "#8C8C8C", line: "#2a2a2a", bad: "#FF6B6B", good: "#2FD27A" };
const lab = { fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.4, color: K.gray, textTransform: "uppercase" as const };
const Rule = () => <View style={{ height: 1, backgroundColor: K.line, marginVertical: 14 }} />;

/* TELEMETRY (owner, 2026-12-16: "like an ad for telemetry ... how many people are currently rowing"). */
function Telemetry({ onHelp }: { onHelp: () => void }) {
  const now = useLiveNow(true).length;
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Logo size={24} color="#FFFFFF" />
        <Text style={{ flex: 1, fontFamily: F.monoBold, fontSize: 10.5, letterSpacing: 1.8, color: "#FFFFFF" }}>TELEMETRY</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="How to connect your PM5" onPress={onHelp} hitSlop={10} style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontFamily: F.black, fontSize: 16, lineHeight: 20, color: "#FFFFFF" }}>?</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12, marginTop: 6 }}>
        <Text style={{ fontFamily: F.black, fontSize: 64, lineHeight: 68, color: K.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(now)}</Text>
        <View style={{ paddingBottom: 12, flexDirection: "row", alignItems: "center", gap: 4 }}>
          {now > 0 ? <ErgLight lost={false} size={7} /> : null}
          <Text style={[lab, { color: K.ink }]}>Rowing now</Text>
        </View>
      </View>
    </View>
  );
}

/* "starts in 3 min", "starts at 2:30 PM", "Tue 2:30 PM", "Jan 30 6:15 PM": one way of saying it
   (12-16b: "Fix 'in 3 minutes 9 in'"; 12-16c: the date when it isn't this week). */
export function startsWords(at: number, now = Date.now()): string {
  const ms = at - now;
  if (ms <= 0) return "starting now";
  const m = Math.ceil(ms / 60_000);
  if (m <= 60) return `starts in ${m} min`;
  const t = new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (new Date(at).toDateString() === new Date(now).toDateString()) return `starts at ${t}`;
  return `${dayWord(at, now)} ${t}`;
}

/* RACES, THE ONE DOOR (12-16b: "THE way to the race browser: 'N races open' / the next one"; 12-16c,
   Fig 117: attached to the telemetry card). Opens the races page (Races.tsx). Not drawn when the site
   will not say (races not open to this rower). */
function Races({ onPress }: { onPress?: () => void }) {
  const { races, off } = useRaces();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  if (off || !onPress) return null;
  const next = races?.[0];
  const n = races?.length ?? 0;
  const head = !races ? "" : n ? `${n} open` : "None open";
  const who = next ? next.joined.length : 0;
  const line = next ? [`${fmtInt(next.meters)} m`, startsWords(next.startsAt), who ? `${who} ${who === 1 ? "rower" : "rowers"}` : ""].filter(Boolean).join(" · ") : "";
  return (
    <>
      <Rule />
      <Pressable accessibilityRole="button" accessibilityLabel={`Races. ${head}${line ? `. Next: ${line}` : ""}`} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ flex: 1, fontFamily: F.black, fontSize: 20, color: K.ink, textTransform: "uppercase" }}>Races</Text>
          {head ? <Text style={{ fontFamily: F.bold, fontSize: 16, color: K.ink, fontVariant: ["tabular-nums"] }}>{head}</Text> : <ActivityIndicator color={K.ink} />}
          <Text style={{ fontFamily: F.black, fontSize: 22, color: K.ink }}>›</Text>
        </View>
        {line ? (
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 6 }}>
            <Text style={lab}>Next</Text>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: K.ink, fontVariant: ["tabular-nums"] }}>{line}</Text>
          </View>
        ) : null}
      </Pressable>
    </>
  );
}

/* How long the phone looks with no PM5 before No PM5 found grows in. */
const NONE_FOUND_MS = 8000;

/* YOUR PM5, NOT YET CONNECTED: the one call to connect (12-16b: "NEVER more than one 'connect your
   rower' call"), turning into the PM5s found as it looks (12-16b: "Tapping Connect searches RIGHT
   THERE"), Connecting, or what went wrong. */
function Pm5({ erg, tally, waiting, steps, none: noneLook }: { erg: Erg; tally: (name: string) => string; waiting: boolean; steps: number; none: number }) {
  const scanning = erg.phase === "scanning";
  const connecting = erg.phase === "connecting" || waiting;
  /* ROW Dev's dummies are always in the list: "found" is a real PM5. */
  const real = erg.found.filter((d) => d.id !== DUMMY.id && d.id !== DUMMY_MID.id).length;
  const [long, setLong] = useState(false);
  useEffect(() => {
    setLong(false);
    if (!scanning) return;
    const t = setTimeout(() => setLong(true), NONE_FOUND_MS);
    return () => clearTimeout(t);
  }, [scanning]);
  if (!scanning && !connecting) {
    return (
      <View>
        <Pressable accessibilityRole="button" onPress={erg.connect} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 80, paddingHorizontal: 16, borderRadius: 12, backgroundColor: C.accent, opacity: pressed ? 0.8 : 1 })}>
          <Logo size={40} color={C.onAccent} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.black, fontSize: 21, lineHeight: 25, color: C.onAccent }}>Connect your rower</Text>
            <Text style={{ fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.4, color: C.onAccent, opacity: 0.8, marginTop: 3 }}>CONCEPT2 PM5</Text>
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 24, color: C.onAccent }}>›</Text>
        </Pressable>
        {erg.error ? <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 20, color: K.bad, marginTop: 10 }}>{erg.error}</Text> : null}
        {erg.error ? (
          <View style={{ marginTop: 12 }}>
            <GrowIn look={noneLook}>
              <Inset>
                <ConnectSteps look={steps} inline />
              </Inset>
            </GrowIn>
          </View>
        ) : null}
      </View>
    );
  }
  const none = scanning && long && !real;
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <ActivityIndicator color={K.ink} />
        <Text style={{ flex: 1, fontFamily: F.black, fontSize: 19, color: K.ink }}>{connecting ? "Connecting" : erg.found.length ? "Tap your PM5" : none ? "No PM5 found" : "Looking for your PM5"}</Text>
        {scanning ? (
          <Pressable accessibilityRole="button" onPress={erg.discard} hitSlop={10} style={({ pressed }) => ({ height: 30, paddingHorizontal: 12, borderRadius: 15, borderWidth: 1, borderColor: "#5a5a5a", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 10.5, letterSpacing: 1.4, color: K.ink }}>STOP</Text>
          </Pressable>
        ) : null}
      </View>
      {connecting && erg.name ? <Text style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: 1.2, color: K.gray, marginTop: 6 }}>{erg.name.toUpperCase()}</Text> : null}
      {scanning ? <Found erg={erg} tally={tally} dark /> : null}
      {none ? (
        <View style={{ marginTop: 12 }}>
          <GrowIn look={noneLook}>
            {/* ROW Dev's dummies are listed over it: the heading says no real one came. */}
            {erg.found.length ? <Text style={{ fontFamily: F.black, fontSize: 19, color: K.ink, marginBottom: 10 }}>No PM5 found</Text> : null}
            <Inset>
              <ConnectSteps look={steps} inline />
            </Inset>
          </GrowIn>
        </View>
      ) : null}
    </View>
  );
}

/* How to connect, on the paper inside the black card: the pictures are drawn in ink. */
function Inset({ children }: { children: ReactNode }) {
  return <View style={{ borderRadius: 10, backgroundColor: C.paper, borderWidth: isDark() ? 1 : 0, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 12 }}>{children}</View>;
}

/* The PM5s found, to tap: in the card (white on black) and in the ? sheet. */
function Found({ erg, tally, dark, onPicked }: { erg: Erg; tally: (name: string) => string; dark?: boolean; onPicked?: () => void }) {
  const ink = dark ? K.ink : C.ink;
  const gray = dark ? K.gray : C.gray;
  const line = dark ? K.line : C.line;
  return (
    <>
      {erg.found.map((d, i) => (
        <Pressable
          key={d.id}
          accessibilityRole="button"
          onPress={() => {
            erg.pick(d);
            onPicked?.();
          }}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderColor: line, marginTop: i ? 0 : 12, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontFamily: F.bold, color: ink }}>{d.name}</Text>
            {tally(d.name) ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: gray, marginTop: 3 }}>{tally(d.name)}</Text> : null}
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 20, color: dark ? K.ink : C.accent }}>›</Text>
        </Pressable>
      ))}
    </>
  );
}

/* YOUR PM5, CONNECTED (12-16c: "the reading from my rower included in there"; "ON YOUR PM5 shows only
   what the PM5 says"): its number and light, Disconnect beside them, and what it says it is set to,
   with where it is (Ready, ✓ Set, Sending …). */
function Reading({ erg, r, onDisconnect }: { erg: Erg; r: Strip; onDisconnect: () => void }) {
  const lost = !!erg.error;
  const demo = erg.demo && !erg.dummy;
  const tone = r.tone === "good" ? (isDark() ? "#FFFFFF" : K.good) : r.tone === "bad" ? K.bad : K.gray;
  return (
    <View accessibilityLabel={`Your PM5, ${ergId(erg)}: ${r.value}${r.sub ? `, ${r.sub}` : ""}, ${r.word}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <ErgLight lost={lost} size={7} />
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1, color: lost ? K.bad : K.ink, fontVariant: ["tabular-nums"] }}>{lost ? `${ergId(erg)} · LOST` : ergId(erg)}</Text>
        {lost ? <Pill label="Reconnect" onPress={erg.connect} /> : null}
        <Pill label={demo ? "Stop" : "Disconnect"} onPress={onDisconnect} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={lab}>On your PM5</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 28, lineHeight: 34, color: K.ink, marginTop: 2, fontVariant: ["tabular-nums"] }}>{r.value}</Text>
          {r.sub ? <Text style={{ fontFamily: F.bold, fontSize: 16, color: K.gray }}>{r.sub}</Text> : null}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingBottom: 5 }}>
          {r.spin ? <ActivityIndicator size="small" color={K.gray} /> : null}
          <Text style={{ fontFamily: F.bold, fontSize: 17, color: tone }}>{r.tone === "good" ? `✓ ${r.word}` : r.word}</Text>
        </View>
      </View>
      {r.rowed ? <Text style={{ fontFamily: F.sans, fontSize: 14, color: K.gray, fontVariant: ["tabular-nums"] }}>{r.rowed}</Text> : null}
    </View>
  );
}

function Pill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={({ pressed }) => ({ height: 32, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: "#5a5a5a", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 10.5, letterSpacing: 1.4, color: K.ink, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
}

/* ---------------------------------------------------------------- workout or race (ROW Dev) */

/* A WORKOUT OR A RACE, PICKED FIRST (owner, 2026-12-16c: "Maybe a 'workout or race' pre-select — give
   me a couple options to look at in dev"; "the current version is good enough to go live", so look 1
   is the picker as it is). 2: a switch over the picker, Race listing the races still open. 3: two
   tiles, nothing under them until one is picked. */
function WorkoutOrRace({ look, picker, onRaces, onRoom }: { look: number; picker: ReactNode; onRaces?: () => void; onRoom?: (r: RoomOpen) => void }) {
  const [side, setSide] = useState<"workout" | "race" | null>(look === 2 ? "workout" : null);
  const body = side === "workout" ? picker : side === "race" ? <RaceList onRaces={onRaces} onRoom={onRoom} /> : null;
  if (look === 2) {
    return (
      <View>
        <View accessibilityRole="tablist" style={{ flexDirection: "row", padding: 4, borderRadius: 14, backgroundColor: C.ink, marginBottom: 18 }}>
          {(["workout", "race"] as const).map((k) => {
            const on = side === k;
            return (
              <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setSide(k)} style={({ pressed }) => ({ flex: 1, height: 48, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.paper : "transparent", opacity: pressed && !on ? 0.7 : 1 })}>
                <Text style={{ fontFamily: F.black, fontSize: 17, color: on ? C.ink : C.paper, textTransform: "uppercase" }}>{k === "workout" ? "Workout" : "Race"}</Text>
              </Pressable>
            );
          })}
        </View>
        {body}
      </View>
    );
  }
  return (
    <View>
      <View style={{ flexDirection: "row", gap: 10, marginBottom: side ? 18 : 0 }}>
        {(["workout", "race"] as const).map((k) => {
          const on = side === k;
          return (
            <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setSide(on ? null : k)} style={({ pressed }) => ({ flex: 1, minHeight: 104, borderRadius: 14, borderWidth: 1.5, borderColor: C.ink, backgroundColor: on ? C.ink : C.paper, padding: 14, justifyContent: "space-between", opacity: pressed ? 0.7 : 1 })}>
              <Text style={{ fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.4, color: on ? C.paper : C.gray }}>{k === "workout" ? "SET THE PM5" : "WITH OTHERS"}</Text>
              <Text style={{ fontFamily: F.black, fontSize: 24, color: on ? C.paper : C.ink, textTransform: "uppercase" }}>{k === "workout" ? "Workout" : "Race"}</Text>
            </Pressable>
          );
        })}
      </View>
      {body}
    </View>
  );
}

/* The races still open, the next three, as the race cards draw them (RaceCards.tsx, the RACES round's). */
function RaceList({ onRaces, onRoom }: { onRaces?: () => void; onRoom?: (r: RoomOpen) => void }) {
  const { races } = useRaces();
  const few = races?.slice(0, 3) ?? null;
  const extras = useRaceExtras(few?.map((r) => r.id) ?? []);
  const open = (r: NonNullable<typeof few>[number], optIn = false) => onRoom?.({ id: r.id, title: r.title, meters: r.meters, startsAt: r.startsAt, optIn });
  return (
    <View>
      {!few ? <ActivityIndicator color={C.ink} style={{ marginVertical: 24 }} /> : null}
      {few && !few.length ? <Text style={{ fontFamily: F.sans, fontSize: 16, color: C.gray, marginVertical: 14 }}>No races right now.</Text> : null}
      {few?.map((r) => (
        <RaceCardTicking key={r.id} r={r} x={extras[r.id]} look={1} onPress={() => open(r)} action={r.mine === "joined" || r.mine === "host" ? undefined : { label: "Opt in", kind: "optin", onPress: () => open(r, true) }} />
      ))}
      {onRaces ? <Btn label={races && races.length > 3 ? `All ${races.length} races` : "All races"} quiet onPress={onRaces} style={{ marginTop: 12, borderRadius: 12 }} /> : null}
    </View>
  );
}

/* ---------------------------------------------------------------- the PM5 and the workout */

const UNDER_WAY = new Set<number>([WorkoutState.WORKOUTROW, WorkoutState.COUNTDOWNPAUSE, WorkoutState.INTERVALREST, WorkoutState.INTERVALWORKTIME, WorkoutState.INTERVALWORKDISTANCE, WorkoutState.INTERVALRESTENDTOWORKTIME, WorkoutState.INTERVALRESTENDTOWORKDISTANCE, WorkoutState.INTERVALWORKTIMETOREST, WorkoutState.INTERVALWORKDISTANCETOREST]);
const OVER = new Set<number>([WorkoutState.WORKOUTEND, WorkoutState.TERMINATE, WorkoutState.WORKOUTLOGGED]);

/* A workout as the picker says it: "5,000 m", "20 min", "8 × 30 s" and its rest, "30 s rest". */
function wordsOf(w: Workout): { main: string; sub: string } {
  if (w.kind === "free") return { main: "Just row", sub: "" };
  if (w.kind === "distance") return { main: `${fmtInt(w.meters)} m`, sub: "" };
  if (w.kind === "time") return { main: saidTime(w.seconds), sub: "" };
  return { main: `${w.count ? `${w.count} × ` : ""}${w.unit === "distance" ? `${fmtInt(w.work)} m` : saidTime(w.work)}`, sub: `${saidTime(w.rest)} rest` };
}

/* What came back from the PM5 after a send: `ok` null when it said nothing at all. */
type Sent = { key: string; ok: boolean | null; words: string };
/* What the PM5 says: the workout it is on, and where it is. */
type Strip = { value: string; /* "30 s rest", under it. */ sub: string; word: string; tone: "good" | "bad" | "plain"; spin?: boolean; /* "2,417 m rowed", a piece over. */ rowed: string };

/* THE PM5, THEN THE WORKOUT, THEN ROW (12-16b). What the PM5 says this second (the workout it is set
 * to and where it is: Ready, Piece over, Rowing; Listening until its first word), and the picker. The
 * button says what it does: SEND TO ROWER writes the workout (erg/workout.ts sendWorkout) and reads
 * the PM5 back; once the PM5 says it is on it, the strip says Set and the button is ROW, which opens
 * the monitor. A PM5 already waiting on the very workout picked is Set from the start (not intervals:
 * its status cannot say their rest or rounds). Any change after a send asks for it to be sent again
 * (12-16c). Where nothing can be read back, it says so: a PM5 that answers nothing is "No answer"
 * and ROW all the same; a demo row is not written to.
 *
 * A PM5 that starts a piece while this is up is joined where it is (RowScreen underWay): nothing
 * here writes to a PM5 that is rowing. `active`: connected and on this screen; off, it starts over. */
function useErgSetup(erg: Erg, onRow: (w: Workout) => void, active = true): { reading: Strip; picker: ReactNode } {
  const [w, setW] = useState<Workout>({ kind: "free" });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  /* The workout the PM5 last said it took from this phone. */
  const [took, setTook] = useState<Workout | null>(null);
  useEffect(() => {
    if (active) return;
    setSent(null);
    setTook(null);
    setBusy(false);
  }, [active]);
  const said = erg.said();
  const key = pieceKey(w);
  const demo = erg.demo && !erg.dummy;
  const mine = sent && sent.key === key ? sent : null;
  const ready = !!said && (said.state === WorkoutState.WAITTOBEGIN || said.state === WorkoutState.REARM);
  /* SET FROM THE START only where the PM5's own status says the whole workout (12-16c BUG: "change the
     workout after it was set (e.g. interval rest) → no new SEND TO ROWER"). An interval workout's status
     carries one interval's work, not its rest or how many, so a change to those matched it; intervals
     are always sent. */
  const already = !mine && w.kind !== "intervals" && ready && !!said && monitorMatches(w, said.type, said.duration, said.durationType);
  const isSet = demo || already || (!!mine && mine.ok !== false);
  const send = async () => {
    keepLast(w);
    choose(w);
    setBusy(true);
    const from = Date.now();
    try {
      await sendWorkout(erg.send, w, erg.said);
    } catch {
      setBusy(false);
      setSent({ key, ok: false, words: "" });
      return;
    }
    setBusy(false);
    const s = erg.said();
    const heard = !!s && s.at >= from;
    const ok = heard && s ? monitorMatches(w, s.type, s.duration, s.durationType) : null;
    setSent({ key, ok, words: heard && s ? pieceWords(pieceOfMonitor(s.type, s.duration, s.durationType)) : "" });
    setTook(ok === true ? w : null);
  };

  const onIt = said ? pieceWords(pieceOfMonitor(said.type, said.duration, said.durationType)) : "";
  const status: { word: string; tone: "good" | "bad" | "plain"; spin?: boolean } = busy
    ? { word: "Sending", tone: "plain", spin: true }
    : demo
      ? { word: "Demo", tone: "plain" }
      : mine?.ok === true || already
        ? { word: "Set", tone: "good" }
        : mine?.ok === false
          ? { word: "Not set", tone: "bad" }
          : mine && mine.ok === null
            ? { word: "No answer", tone: "plain" }
            : !said
              ? { word: "Listening", tone: "plain", spin: true }
              : UNDER_WAY.has(said.state)
                ? { word: "Rowing", tone: "plain" }
                : OVER.has(said.state)
                  ? { word: "Piece over", tone: "plain" }
                  : { word: "Ready", tone: "plain" };
  /* ON YOUR PM5 is what the PM5 has, never the pick (12-16c: "ON YOUR PM5 shows only what the PM5
     says"): its own words, or the workout last sent while the PM5 still says it is on it (its status
     cannot say an interval's rest). */
  const words = took && said && monitorMatches(took, said.type, said.duration, said.durationType) ? wordsOf(took) : { main: onIt || "—", sub: "" };
  const over = !!said && OVER.has(said.state) && !mine && erg.live.meters >= 1;
  const bad = isDark() ? "#FF6B6B" : "#C62828";

  /* What came back, over the button, only when the PM5 did not take it (12-16c: "'Set on your PM5'
     appears twice ... One place": Set and No answer are the reading's word alone). */
  const note =
    mine?.ok === false ? (
      <Text style={{ fontFamily: F.bold, fontSize: 15, lineHeight: 20, color: bad, textAlign: "center" }}>
        {mine.words ? `Your PM5 says ${mine.words}. Set it on the monitor.` : "Your PM5 didn't take it. Set it on the monitor."}
      </Text>
    ) : null;

  return {
    reading: { value: words.main, sub: words.sub, word: status.word, tone: status.tone, spin: status.spin, rowed: over ? `${fmtInt(erg.live.meters)} m rowed` : "" },
    picker: (
      <WorkoutPicker
        cta={isSet ? "Row" : mine?.ok === false ? "Send again" : "Send to rower"}
        busy={busy}
        onChange={setW}
        note={note}
        second={mine?.ok === false ? { label: "Row anyway", onPress: () => onRow(w) } : undefined}
        onGo={(x) => (isSet ? onRow(x) : void send())}
      />
    ),
  };
}

/* The PM5's reading as a strip over the picker: ROW Dev's connected looks 2–4 (Connected.tsx), which
   draw it as they did in 12-16b. */
export function ErgSetup({ erg, onRow }: { erg: Erg; /* The monitor, the workout kept for the recording. */ onRow: (w: Workout) => void }) {
  const { reading: r, picker } = useErgSetup(erg, onRow);
  const tone = r.tone === "good" ? (isDark() ? "#FFFFFF" : C.good) : r.tone === "bad" ? (isDark() ? "#FF6B6B" : "#C62828") : C.gray;
  return (
    <View>
      <View accessibilityLabel={`Your PM5: ${r.value}, ${r.word}`} style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, backgroundColor: C.tint, borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 18 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.4, color: C.gray, textTransform: "uppercase" }}>On your PM5</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 20, lineHeight: 26, color: C.ink, marginTop: 2, fontVariant: ["tabular-nums"] }}>{r.sub ? `${r.value} · ${r.sub}` : r.value}</Text>
          {r.rowed ? <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.gray, fontVariant: ["tabular-nums"] }}>{r.rowed}</Text> : null}
        </View>
        {r.spin ? <ActivityIndicator size="small" color={C.gray} /> : null}
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: tone }}>{r.tone === "good" ? `✓ ${r.word}` : r.word}</Text>
      </View>
      {picker}
    </View>
  );
}

/* ---------------------------------------------------------------- the ? */

/* HOW TO CONNECT, AND THE PM5s IN REACH (owner, 2026-12-16c, of Fig 62: "after I press the ? on this
   modal, that's where I should see the PM5 searching ... I clicked, I was confused, I'm looking for
   it, so here's the instructions"). The steps in the look picked (connectSteps.tsx), and under them
   the phone looking: a PM5 found is tapped right here and the sheet goes down. Opening it starts the
   look on a phone that is not looking (it lists, it does not ask: the card's blue button stays the
   one call to connect). */
function HowTo({ erg, tally, steps, onClose }: { erg: Erg; tally: (name: string) => string; steps: number; onClose: () => void }) {
  useEffect(() => {
    if (ble.hasScanList && erg.phase === "idle") void erg.connect();
    // Once, as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const scanning = erg.phase === "scanning";
  const live = erg.phase === "live";
  return (
    <SlideSheet onClose={onClose}>
      {(close) => (
        <>
          <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: C.ink, marginBottom: 6 }}>
            Connect your <Text style={{ color: C.accent }}>PM5</Text>
          </Text>
          <ConnectSteps look={steps} />
          {scanning || erg.phase === "connecting" || live ? (
            <View style={{ marginTop: 18, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingTop: 14, paddingBottom: scanning && erg.found.length ? 2 : 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                {live ? <ErgLight lost={!!erg.error} size={7} /> : <ActivityIndicator color={C.accent} />}
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.black, fontSize: 18, color: C.ink }}>{live ? ergId(erg) : erg.phase === "connecting" ? "Connecting" : erg.found.length ? "Tap your PM5" : "Looking for your PM5"}</Text>
                {live ? <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.gray }}>Connected</Text> : null}
              </View>
              {scanning ? <Found erg={erg} tally={tally} onPicked={() => close()} /> : null}
            </View>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => close()} style={({ pressed }) => ({ marginTop: 18, height: 52, borderRadius: 12, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.8, color: C.ink }}>GOT IT</Text>
          </Pressable>
        </>
      )}
    </SlideSheet>
  );
}
