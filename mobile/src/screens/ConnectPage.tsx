import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import * as ble from "../erg/ble";
import { raceShort } from "../erg/raceWorkout";
import { DUMMY, DUMMY_MID, type Erg } from "../erg/useErg";
import { choose, keepLast, monitorMatches, pieceKey, pieceOfMonitor, pieceWords, sendWorkout, type Workout } from "../erg/workout";
import { useLiveNow } from "../live/watch";
import { Logo } from "../logo";
import { useLogSwipe } from "../logSwipe";
import { MAX_W } from "../layout";
import { WorkoutState } from "../pm5/pm5";
import { C, F, fmtInt, isDark } from "../theme";
import { Btn } from "../ui";
import { ConnectSteps, GrowIn } from "./connectSteps";
import { dayWord, useRaces } from "./Connected";
import type { RoomOpen } from "./Races";
import { ErgLight, SlideSheet, ergId } from "./TelemetryBadge";
import { WorkoutPicker, saidTime } from "./WorkoutPicker";

/* THE LOG SCREEN, ONE SCREEN, before and after a PM5 is connected (owner, 2026-12-16b: "one screen:
 * connect, then workout, then race"; 2026-12-17: "I like the race first version of the connected
 * screen, and if we can get rid of the first log screen, like if we can combine those two screens,
 * then great"). The app's head and bar stay where they are as the PM5 comes on (App.tsx, setup.ts);
 * top to bottom:
 *
 *   TELEMETRY   the black card: two numbers, ROWERS rowing and RACES open, and BROWSE RACES, the one
 *               door to the races page (12-17: "there's two numbers up top ... this button down there
 *               could just be a browse races button"). Once a PM5 is on, the next race is on it, big
 *               (the race first look's).
 *   YOUR PM5    its own part again (12-17: "connecting my PM5, that can be still on its separate
 *               module. Back to how it was before"): Connect your rower; then, in its place, the PM5s
 *               found to tap, No PM5 found growing in with how to connect; then, connected, its
 *               number, its light, what it says it is set to, and Disconnect.
 *   THE WORKOUT once connected: the picker and SEND TO ROWER / ROW. Before, Log by hand.
 *
 * 12-17: the looks picked in ROW Dev are gone (connected looks 2 to 4, how to connect 2 to 5, No PM5
 * found 2 and 3, workout or race 2 and 3); everything is about a step smaller ("our UI just looks a
 * little large"). */
export function ConnectPage({ erg, tally, waiting, onRow, onDisconnect, onByHand, onLeave, onRaces, onRoom, arcade, below }: { erg: Erg; /* What was rowed on a found monitor (RowScreen useErgTallies). */ tally: (name: string) => string; /* Connected, the monitor's first word not in yet (RowScreen): Connecting, as the press. */ waiting: boolean; /* Connected and heard: ROW opens the monitor on the workout picked (RowScreen goRow). */ onRow?: (w: Workout) => void; onDisconnect: () => void; onByHand: () => void; /* The swipe: out of the log. */ onLeave: () => void; /* The races, to browse (RowScreen's page). */ onRaces?: () => void; /* The next race's room. */ onRoom?: (r: RoomOpen) => void; /* Play the arcade, once connected, where there is one. */ arcade?: () => void; /* What follows the two choices (rows not logged, the arcade's door). */ below?: ReactNode }) {
  const [help, setHelp] = useState(false);
  const swipe = useLogSwipe(onLeave);
  const linked = erg.phase === "live";
  const on = linked && !!onRow;
  const s = useErgSetup(erg, onRow ?? (() => null), on);
  const busy = erg.phase === "connecting" || waiting;
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }} {...swipe}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 130, width: "100%", maxWidth: MAX_W, alignSelf: "center" }}>
        <Telemetry onRaces={onRaces} onRoom={on ? onRoom : undefined} />
        <View style={{ marginTop: 12 }}>{on ? <Reading erg={erg} r={s.reading} onDisconnect={onDisconnect} /> : <Pm5 erg={erg} tally={tally} waiting={waiting} onHelp={() => setHelp(true)} />}</View>
        {on ? <View style={{ marginTop: 18 }}>{s.picker}</View> : null}
        {linked ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={onByHand}
            disabled={busy}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12, minHeight: 58, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: C.line, opacity: busy ? 0.4 : pressed ? 0.6 : 1 })}
          >
            <Text style={{ flex: 1, fontFamily: F.black, fontSize: 17, color: C.ink }}>Log by hand</Text>
            <Text style={{ fontFamily: F.black, fontSize: 19, color: C.ink }}>›</Text>
          </Pressable>
        )}
        {on && arcade ? <Btn label="Play the arcade" quiet onPress={arcade} style={{ marginTop: 12, borderRadius: 12 }} /> : null}
        {linked ? null : below}
      </ScrollView>
      {help ? <HowTo erg={erg} tally={tally} onClose={() => setHelp(false)} /> : null}
    </View>
  );
}

/* ---------------------------------------------------------------- telemetry and the races */

const K = { ink: "#F5F5F5", gray: "#8C8C8C", line: "#2a2a2a" };
const lab = { fontFamily: F.mono, fontSize: 10, letterSpacing: 1.3, color: K.gray, textTransform: "uppercase" as const };

/* A number and its word. Not in yet: a dash where it will stand, so nothing moves when it comes
   (12-17: "there's like a loading circle that pops up ... it doesn't look good"). */
function Count({ n, word, live, rule }: { n: number | null; word: string; live?: boolean; rule?: boolean }) {
  return (
    <View accessible accessibilityLabel={n === null ? word : `${fmtInt(n)} ${word}`} style={{ flex: 1, paddingLeft: rule ? 16 : 0, borderLeftWidth: rule ? 1 : 0, borderColor: K.line }}>
      <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 44, lineHeight: 48, color: n === null ? K.line : K.ink, fontVariant: ["tabular-nums"] }}>{n === null ? "–" : fmtInt(n)}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 16 }}>
        <Text style={[lab, { color: K.ink }]}>{word}</Text>
        {live ? <ErgLight lost={false} size={6} /> : null}
      </View>
    </View>
  );
}

/* "In 6 min", "2:30 PM", "Sat 2:30 PM", "Jan 30 6:15 PM". */
function whenWords(at: number, now = Date.now()): string {
  const m = Math.ceil((at - now) / 60_000);
  if (m <= 0) return "Now";
  if (m <= 60) return `In ${m} min`;
  const t = new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return new Date(at).toDateString() === new Date(now).toDateString() ? t : `${dayWord(at, now)} ${t}`;
}

/* The races are not drawn when the site will not say (races not open to this rower). `onRoom`: a PM5
   is on, and the next race is on the card. */
function Telemetry({ onRaces, onRoom }: { onRaces?: () => void; onRoom?: (r: RoomOpen) => void }) {
  const now = useLiveNow(true).length;
  const { races, off } = useRaces();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  const open = !off && !!onRaces;
  const next = open && onRoom ? races?.[0] : undefined;
  return (
    <View style={{ borderRadius: 14, backgroundColor: "#000000", padding: 16, borderWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 12 }}>
        <Logo size={20} color="#FFFFFF" />
        <Text style={{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 1.7, color: "#FFFFFF" }}>TELEMETRY</Text>
      </View>
      <View style={{ flexDirection: "row" }}>
        <Count n={now} word="Rowing now" live={now > 0} />
        {open ? <Count n={races ? races.length : null} word="Races open" rule /> : null}
      </View>
      {next && onRoom ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Next race: ${raceShort(next)}, ${whenWords(next.startsAt)}`} onPress={() => onRoom({ id: next.id, title: next.title, meters: next.meters, startsAt: next.startsAt })} style={({ pressed }) => ({ flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderColor: K.line, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ flex: 1 }}>
            <Text style={lab}>Next race</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 30, lineHeight: 35, color: K.ink, marginTop: 2, fontVariant: ["tabular-nums"] }}>{raceShort(next)}</Text>
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 17, lineHeight: 28, color: K.ink, fontVariant: ["tabular-nums"] }}>{whenWords(next.startsAt)}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 19, lineHeight: 28, color: K.ink }}>›</Text>
        </Pressable>
      ) : null}
      {open ? (
        <Pressable accessibilityRole="button" onPress={onRaces} style={({ pressed }) => ({ marginTop: 14, height: 44, borderRadius: 10, /* In the dark look the filled button is Connect your rower's alone. */ backgroundColor: isDark() ? "transparent" : "#FFFFFF", borderWidth: 1, borderColor: isDark() ? "#5a5a5a" : "#FFFFFF", alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ fontFamily: F.black, fontSize: 14, color: isDark() ? "#FFFFFF" : "#000000", textTransform: "uppercase" }}>Browse races</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------------------------------------------------------------- your PM5 */

/* How long the phone looks with no PM5 before No PM5 found grows in. */
const NONE_FOUND_MS = 6000;
const BAD = () => (isDark() ? "#FF6B6B" : "#C62828");

/* The PM5's part, on the page under the card. */
function Box({ children }: { children: ReactNode }) {
  return <View style={{ borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 13 }}>{children}</View>;
}

/* HOW TO CONNECT, one press away in both states. */
function Help({ onPress, size = 32 }: { onPress: () => void; size?: number }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="How to connect your PM5" onPress={onPress} hitSlop={8} style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: C.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 14, lineHeight: 18, color: C.ink }}>?</Text>
    </Pressable>
  );
}

/* YOUR PM5, NOT YET CONNECTED: the one call to connect (12-16b: "NEVER more than one 'connect your
   rower' call"), turning into the PM5s found as it looks (12-16b: "Tapping Connect searches RIGHT
   THERE"), Connecting, or what went wrong. */
function Pm5({ erg, tally, waiting, onHelp }: { erg: Erg; tally: (name: string) => string; waiting: boolean; onHelp: () => void }) {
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable accessibilityRole="button" onPress={erg.connect} style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingHorizontal: 16, borderRadius: 12, backgroundColor: C.accent, opacity: pressed ? 0.8 : 1 })}>
            <Logo size={32} color={C.onAccent} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.black, fontSize: 18, lineHeight: 22, color: C.onAccent }}>Connect your rower</Text>
              <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1.3, color: C.onAccent, opacity: 0.8, marginTop: 2 }}>CONCEPT2 PM5</Text>
            </View>
            <Text style={{ fontFamily: F.black, fontSize: 20, color: C.onAccent }}>›</Text>
          </Pressable>
          <Help onPress={onHelp} />
        </View>
        {erg.error ? (
          <>
            <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 19, color: BAD(), marginTop: 10 }}>{erg.error}</Text>
            <GrowIn>
              <View style={{ paddingTop: 12 }}>
                <ConnectSteps inline />
              </View>
            </GrowIn>
          </>
        ) : null}
      </View>
    );
  }
  const none = scanning && long && !real;
  return (
    <Box>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {none && !erg.found.length ? null : <ActivityIndicator size="small" color={C.ink} />}
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.black, fontSize: 17, color: C.ink }}>{connecting ? "Connecting" : erg.found.length ? "Tap your PM5" : none ? "No PM5 found" : "Looking for your PM5"}</Text>
        {scanning ? <Pill label="Stop" onPress={erg.discard} /> : null}
        {scanning ? <Help onPress={onHelp} size={30} /> : null}
      </View>
      {connecting && erg.name ? <Text style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: 1.2, color: C.gray, marginTop: 6 }}>{erg.name.toUpperCase()}</Text> : null}
      {scanning ? <Found erg={erg} tally={tally} /> : null}
      {none ? (
        <GrowIn>
          <View style={{ paddingTop: 12 }}>
            {/* ROW Dev's dummies are listed over it: the heading says no real one came. */}
            {erg.found.length ? <Text style={{ fontFamily: F.black, fontSize: 17, color: C.ink, marginBottom: 8 }}>No PM5 found</Text> : null}
            <ConnectSteps inline />
          </View>
        </GrowIn>
      ) : null}
    </Box>
  );
}

/* The PM5s found, to tap: on the page and in the ? sheet. */
function Found({ erg, tally, onPicked }: { erg: Erg; tally: (name: string) => string; onPicked?: () => void }) {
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
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderColor: C.line, marginTop: i ? 0 : 12, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontFamily: F.bold, color: C.ink }}>{d.name}</Text>
            {tally(d.name) ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 2 }}>{tally(d.name)}</Text> : null}
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 18, color: C.accent }}>›</Text>
        </Pressable>
      ))}
    </>
  );
}

/* YOUR PM5, CONNECTED (12-16c: "ON YOUR PM5 shows only what the PM5 says"): its number and light,
   Disconnect beside them, and what it says it is set to, with where it is (Ready, ✓ Set, Sending …). */
function Reading({ erg, r, onDisconnect }: { erg: Erg; r: Strip; onDisconnect: () => void }) {
  const lost = !!erg.error;
  const demo = erg.demo && !erg.dummy;
  const tone = r.tone === "good" ? (isDark() ? "#FFFFFF" : C.good) : r.tone === "bad" ? BAD() : C.gray;
  return (
    <Box>
      <View accessibilityLabel={`Your PM5, ${ergId(erg)}: ${r.value}${r.sub ? `, ${r.sub}` : ""}, ${r.word}`}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          <ErgLight lost={lost} size={7} />
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.monoBold, fontSize: 12, letterSpacing: 0.8, color: lost ? BAD() : C.ink, fontVariant: ["tabular-nums"] }}>{lost ? `${ergId(erg)} · LOST` : ergId(erg)}</Text>
          {lost ? <Pill label="Reconnect" onPress={erg.connect} /> : null}
          <Pill label={demo ? "Stop" : "Disconnect"} onPress={onDisconnect} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={[lab, { color: C.gray }]}>On your PM5</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 22, lineHeight: 27, color: C.ink, marginTop: 1, fontVariant: ["tabular-nums"] }}>{r.value}</Text>
            {r.sub ? <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}>{r.sub}</Text> : null}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingBottom: 3 }}>
            {r.spin ? <ActivityIndicator size="small" color={C.gray} /> : null}
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: tone }}>{r.tone === "good" ? `✓ ${r.word}` : r.word}</Text>
          </View>
        </View>
        {r.rowed ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, fontVariant: ["tabular-nums"] }}>{r.rowed}</Text> : null}
      </View>
    </Box>
  );
}

function Pill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={({ pressed }) => ({ height: 30, paddingHorizontal: 11, borderRadius: 8, borderWidth: 1, borderColor: C.line, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 1.3, color: C.ink, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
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

/* ---------------------------------------------------------------- the ? */

/* HOW TO CONNECT, AND THE PM5s IN REACH (owner, 2026-12-16c, of Fig 62: "after I press the ? on this
   modal, that's where I should see the PM5 searching ... I clicked, I was confused, I'm looking for
   it, so here's the instructions"). The monitor drawn, the key to press ringed (connectSteps.tsx), and
   under it the phone looking: a PM5 found is tapped right here and the sheet goes down. Opening it
   starts the look on a phone that is not looking. */
function HowTo({ erg, tally, onClose }: { erg: Erg; tally: (name: string) => string; onClose: () => void }) {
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
          <Text style={{ fontFamily: F.black, fontSize: 24, lineHeight: 28, color: C.ink, marginBottom: 6 }}>Connect your PM5</Text>
          <ConnectSteps />
          {scanning || erg.phase === "connecting" || live ? (
            <View style={{ marginTop: 18, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingTop: 13, paddingBottom: scanning && erg.found.length ? 2 : 13 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                {live ? <ErgLight lost={!!erg.error} size={7} /> : <ActivityIndicator size="small" color={C.accent} />}
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.black, fontSize: 16, color: C.ink }}>{live ? ergId(erg) : erg.phase === "connecting" ? "Connecting" : erg.found.length ? "Tap your PM5" : "Looking for your PM5"}</Text>
                {live ? <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}>Connected</Text> : null}
              </View>
              {scanning ? <Found erg={erg} tally={tally} onPicked={() => close()} /> : null}
            </View>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => close()} style={({ pressed }) => ({ marginTop: 16, height: 46, borderRadius: 12, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.7, color: C.ink }}>GOT IT</Text>
          </Pressable>
        </>
      )}
    </SlideSheet>
  );
}
