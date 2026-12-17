import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { DUMMY, DUMMY_MID, type Erg } from "../erg/useErg";
import { choose, keepLast, monitorMatches, pieceKey, pieceOfMonitor, pieceWords, sendWorkout, type Workout } from "../erg/workout";
import { ERG_STEPS, ErgStepArt } from "../ergSteps";
import { BackIcon } from "../icons";
import { useLiveNow } from "../live/watch";
import { Logo } from "../logo";
import { useLogSwipe } from "../logSwipe";
import { MAX_W } from "../layout";
import { WorkoutState } from "../pm5/pm5";
import { C, F, fmtInt, isDark } from "../theme";
import { Btn } from "../ui";
import { useRaces } from "./Connected";
import { ErgLight, ErgSheet, SlideSheet, TelemetryBadge } from "./TelemetryBadge";
import { WorkoutPicker, saidTime } from "./WorkoutPicker";

/* THE LOG SCREEN, ONE SCREEN (owner, 2026-12-16b, of Fig 1–11: "combine Fig 1–3 with Fig 4"; "one
 * screen: connect, then workout, then race"). The plus, before and after a PM5 is connected: the page
 * does not change under the rower, the connect section does.
 *
 *   THE TELEMETRY CARD (owner, 2026-12-16: "like an ad for telemetry ... how many people are currently
 *   rowing"): white on black, the ROW curve and TELEMETRY at its head, ROWING NOW big (live/watch.ts
 *   useLiveNow). Its ? is how to connect a PM5, sliding up. The month's meters and rows are gone from
 *   it (12-16b: "why is it there? Stats page already has it"). Once a PM5 is connected the curve goes
 *   from its head: the mark top right has it, and one ROW mark is enough ("Don't put the ROW logo+name
 *   right next to the telemetry ROW logo+name — one is enough; this screen indexes on telemetry").
 *
 *   CONNECT, RIGHT HERE (12-16b: "tapping Connect searches RIGHT THERE — not a 'Got it' diagram. The
 *   found-PM5 list module ('tap your PM5') sits inline on this screen. If nothing is found: 'No PM5
 *   found — follow the steps' and the instructions show"): the blue button turns into the list of
 *   monitors found (ROW Dev's dummies first); after a while with none, the three steps open under it.
 *
 *   THEN THE PM5 AND THE WORKOUT (12-16b: "Once connected, the connect section TURNS INTO the workout
 *   picker"; "Show the erg's state as soon as connected: workout already set? meters being rowed?
 *   status"; "'Row' → explicit 'Send to rower' ... then READ BACK that it's set; then 'Row'"):
 *   ErgSetup, below.
 *
 *   THEN THE RACES (12-16b: "That section becomes THE way to the race browser: 'N races open' / the
 *   next one"; "Fix 'in 3 minutes 9 in'"): RaceDoor, below, opening the races page.
 *
 *   ONE CONNECT CALL ("NEVER more than one 'connect your rower' call"): the blue button is the only
 *   one; nothing else on the page asks for a PM5.
 *
 *   THE MARK TOP RIGHT, once connected (12-16b: "too big. Drop the word TELEMETRY; white-on-black logo +
 *   PM5 serial + a flashing light ... Must still be where you disconnect"): TelemetryBadge.tsx. */
export function ConnectPage({ erg, tally, waiting, setup, onDisconnect, onByHand, onLeave, onRaces, arcade, below }: { erg: Erg; /* What was rowed on a found monitor (RowScreen useErgTallies). */ tally: (name: string) => string; /* Connected, the monitor's first word not in yet (RowScreen): Connecting, as the press. */ waiting: boolean; /* Connected and heard: the PM5's state and the workout (ErgSetup, from RowScreen). */ setup?: ReactNode; onDisconnect: () => void; onByHand: () => void; /* The swipe and back: out of the log. */ onLeave: () => void; /* The races, to browse (RowScreen's page). */ onRaces?: () => void; /* Play the arcade, once connected, where there is one. */ arcade?: () => void; /* What follows the two choices (rows not logged, the arcade's door). */ below?: ReactNode }) {
  const [help, setHelp] = useState(false);
  const [sheet, setSheet] = useState(false);
  const swipe = useLogSwipe(onLeave);
  const linked = erg.phase === "live";
  const on = linked && !!setup;
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }} {...swipe}>
      {/* A PM5 on it: the app's own bar is put away (App.tsx, `monitor`), so the page has its back and the mark. */}
      {linked ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 8, paddingRight: 20, paddingTop: 6, minHeight: 58 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onLeave} hitSlop={8} style={({ pressed }) => ({ width: 52, height: 52, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
            <BackIcon size={28} />
          </Pressable>
          {on ? <TelemetryBadge erg={erg} onPress={() => setSheet(true)} /> : null}
        </View>
      ) : null}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: linked ? 4 : 12, paddingBottom: linked ? 48 : 130, width: "100%", maxWidth: MAX_W, alignSelf: "center" }}>
        <StatCard bare={on} onHelp={() => setHelp(true)} />
        {on ? <View style={{ marginTop: 22 }}>{setup}</View> : <ConnectChoice erg={erg} tally={tally} waiting={waiting} />}
        {erg.error && !linked ? <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 20, color: isDark() ? "#FF6B6B" : "#C62828", marginTop: 10 }}>{erg.error}</Text> : null}
        {erg.error && !linked && erg.phase === "idle" ? <Steps /> : null}
        <RaceDoor onPress={onRaces} />
        {linked ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={onByHand}
            disabled={erg.phase === "connecting" || waiting}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 12, minHeight: 72, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1, borderColor: C.line, opacity: erg.phase === "connecting" || waiting ? 0.4 : pressed ? 0.6 : 1 })}
          >
            <Text style={{ flex: 1, fontFamily: F.black, fontSize: 20, color: C.ink }}>Log by hand</Text>
            <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink }}>›</Text>
          </Pressable>
        )}
        {on && arcade ? <Btn label="Play the arcade" quiet onPress={arcade} style={{ marginTop: 12, borderRadius: 12 }} /> : null}
        {linked ? null : below}
      </ScrollView>
      {help ? <HowTo onClose={() => setHelp(false)} /> : null}
      {sheet ? <ErgSheet erg={erg} tally={tally(erg.name)} onClose={() => setSheet(false)} onDisconnect={onDisconnect} /> : null}
    </View>
  );
}

/* ---------------------------------------------------------------- the telemetry card */

const K = { ink: "#F5F5F5", gray: "#8C8C8C", line: "#2a2a2a" };
const lab = { fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.4, color: K.gray, textTransform: "uppercase" as const };

/* `bare`: the curve left off its head (the mark top right has it). */
function StatCard({ bare, onHelp }: { bare: boolean; onHelp: () => void }) {
  const now = useLiveNow(true).length;
  return (
    <View style={{ borderRadius: 14, backgroundColor: "#000000", padding: 16, borderWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {bare ? null : <Logo size={24} color="#FFFFFF" />}
        <Text style={{ flex: 1, fontFamily: F.monoBold, fontSize: 10.5, letterSpacing: 1.8, color: "#FFFFFF" }}>TELEMETRY</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="How to connect your PM5" onPress={onHelp} hitSlop={10} style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontFamily: F.black, fontSize: 16, lineHeight: 20, color: "#FFFFFF" }}>?</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12, marginTop: 10 }}>
        <Text style={{ fontFamily: F.black, fontSize: 64, lineHeight: 68, color: K.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(now)}</Text>
        <View style={{ paddingBottom: 12, flexDirection: "row", alignItems: "center", gap: 4 }}>
          {now > 0 ? <ErgLight lost={false} size={7} /> : null}
          <Text style={[lab, { color: K.ink }]}>Rowing now</Text>
        </View>
      </View>
    </View>
  );
}

/* ---------------------------------------------------------------- the races */

/* "starts in 3 min", "starts at 2:30 PM", "Tue 2:30 PM": one way of saying it (12-16b: "Fix 'in 3
   minutes 9 in' — the countdown text reads badly"; the 9 was how many were in, run into the clock). */
export function startsWords(at: number, now = Date.now()): string {
  const ms = at - now;
  if (ms <= 0) return "starting now";
  const m = Math.ceil(ms / 60_000);
  if (m <= 60) return `starts in ${m} min`;
  const t = new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return new Date(at).toDateString() === new Date(now).toDateString() ? `starts at ${t}` : `${new Date(at).toLocaleDateString([], { weekday: "short" })} ${t}`;
}

/* THE ONE DOOR TO THE RACES (12-16b: "That section becomes THE way to the race browser: 'N races open'
   / the next one. (Fig 4's race button takes this place.)"): the RACE bar's black, how many can still
   be joined, and the next of them on its own line. Opens the races page (Races.tsx). Not drawn when
   the site will not say (races not open to this rower). */
export function RaceDoor({ onPress }: { onPress?: () => void }) {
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
    <Pressable accessibilityRole="button" accessibilityLabel={`Races. ${head}${line ? `. Next: ${line}` : ""}`} onPress={onPress} style={({ pressed }) => ({ marginTop: 14, borderRadius: 14, backgroundColor: "#000000", paddingHorizontal: 18, paddingVertical: 16, borderWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a", opacity: pressed ? 0.85 : 1 })}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ flex: 1, fontFamily: F.black, fontSize: 22, color: K.ink, textTransform: "uppercase" }}>Races</Text>
        {head ? <Text style={{ fontFamily: F.bold, fontSize: 16, color: K.ink, fontVariant: ["tabular-nums"] }}>{head}</Text> : <ActivityIndicator color={K.ink} />}
        <Text style={{ fontFamily: F.black, fontSize: 22, color: K.ink }}>›</Text>
      </View>
      {line ? (
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: K.line }}>
          <Text style={lab}>Next</Text>
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: K.ink, fontVariant: ["tabular-nums"] }}>{line}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/* ---------------------------------------------------------------- connect your rower */

/* How long the phone looks with no PM5 before the steps open. */
const NONE_FOUND_MS = 8000;

function ConnectChoice({ erg, tally, waiting }: { erg: Erg; tally: (name: string) => string; waiting: boolean }) {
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
      <Pressable accessibilityRole="button" onPress={erg.connect} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 16, marginTop: 16, minHeight: 92, paddingHorizontal: 18, borderRadius: 14, backgroundColor: C.accent, opacity: pressed ? 0.8 : 1 })}>
        <Logo size={44} color={C.onAccent} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: C.onAccent }}>Connect your rower</Text>
          <Text style={{ fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.4, color: C.onAccent, opacity: 0.8, marginTop: 4 }}>CONCEPT2 PM5</Text>
        </View>
        <Text style={{ fontFamily: F.black, fontSize: 24, color: C.onAccent }}>›</Text>
      </Pressable>
    );
  }
  const none = scanning && long && !real;
  return (
    <View style={{ marginTop: 16, borderRadius: 14, borderWidth: 2, borderColor: C.accent, paddingHorizontal: 16, paddingTop: 14, paddingBottom: erg.found.length && !none ? 4 : 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <ActivityIndicator color={C.accent} />
        <Text style={{ flex: 1, fontFamily: F.black, fontSize: 19, color: C.ink }}>{connecting ? "Connecting" : erg.found.length ? "Tap your PM5" : none ? "No PM5 found" : "Looking for your PM5"}</Text>
        {scanning ? (
          <Pressable accessibilityRole="button" onPress={erg.discard} hitSlop={10}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.6, color: C.gray }}>STOP</Text>
          </Pressable>
        ) : null}
      </View>
      {connecting && erg.name ? <Text style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: 1.2, color: C.gray, marginTop: 6 }}>{erg.name.toUpperCase()}</Text> : null}
      {scanning
        ? erg.found.map((d, i) => (
            <Pressable key={d.id} accessibilityRole="button" onPress={() => erg.pick(d)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderColor: C.line, marginTop: i ? 0 : 12, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontFamily: F.bold, color: C.ink }}>{d.name}</Text>
                {tally(d.name) ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 3 }}>{tally(d.name)}</Text> : null}
              </View>
              <Text style={{ fontFamily: F.black, fontSize: 20, color: C.accent }}>›</Text>
            </Pressable>
          ))
        : null}
      {none ? (
        <View style={{ borderTopWidth: erg.found.length ? 1 : 0, borderColor: C.line, marginTop: erg.found.length ? 0 : 8, paddingTop: erg.found.length ? 14 : 0 }}>
          {/* ROW Dev's dummies are listed over it: the heading says no real one came. */}
          {erg.found.length ? <Text style={{ fontFamily: F.black, fontSize: 19, color: C.ink }}>No PM5 found</Text> : null}
          <Steps inline />
        </View>
      ) : null}
    </View>
  );
}

/* THE STEPS, open under the list when nothing is found (and as the ? sheet): what makes a PM5 show up
   (owner, 2026-11-29: a monitor talks to one app at a time). */
const INLINE_STEPS = ["On the PM5, press Connect. Close ErgData.", "Tap your PM5 when it shows here.", "Set a workout and row."];
function Steps({ inline }: { inline?: boolean }) {
  return (
    <View style={{ marginTop: inline ? 6 : 12 }}>
      {INLINE_STEPS.map((line, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
          <Text style={{ fontFamily: F.black, fontSize: 24, lineHeight: 28, color: C.accent, width: 18 }}>{i + 1}</Text>
          <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, lineHeight: 21, color: C.ink }}>{line}</Text>
          <ErgStepArt step={i as 0 | 1 | 2} height={52} />
        </View>
      ))}
    </View>
  );
}

/* ---------------------------------------------------------------- the PM5 and the workout */

const UNDER_WAY = new Set<number>([WorkoutState.WORKOUTROW, WorkoutState.COUNTDOWNPAUSE, WorkoutState.INTERVALREST, WorkoutState.INTERVALWORKTIME, WorkoutState.INTERVALWORKDISTANCE, WorkoutState.INTERVALRESTENDTOWORKTIME, WorkoutState.INTERVALRESTENDTOWORKDISTANCE, WorkoutState.INTERVALWORKTIMETOREST, WorkoutState.INTERVALWORKDISTANCETOREST]);
const OVER = new Set<number>([WorkoutState.WORKOUTEND, WorkoutState.TERMINATE, WorkoutState.WORKOUTLOGGED]);

/* A workout as the picker says it: "5,000 m", "20 min", "8 × 30 s · 30 s rest". */
function wordsOf(w: Workout): string {
  if (w.kind === "free") return "Just row";
  if (w.kind === "distance") return `${fmtInt(w.meters)} m`;
  if (w.kind === "time") return saidTime(w.seconds);
  return `${w.count ? `${w.count} × ` : ""}${w.unit === "distance" ? `${fmtInt(w.work)} m` : saidTime(w.work)} · ${saidTime(w.rest)} rest`;
}

/* What came back from the PM5 after a send: `ok` null when it said nothing at all. */
type Sent = { key: string; ok: boolean | null; words: string };

/* THE PM5, THEN THE WORKOUT, THEN ROW (12-16b). At the top, what the PM5 says this second: the workout
 * it is set to and where it is (Ready, Piece over, Rowing; Listening until its first word). Under it
 * the picker. The button says what it does: SEND TO ROWER writes the workout (erg/workout.ts
 * sendWorkout) and reads the PM5 back; once the PM5 says it is on it, the strip says Set and the
 * button is ROW, which opens the monitor. A PM5 already waiting on the very workout picked is Set
 * from the start. Where nothing can be read back, it says so: a PM5 that answers nothing is "No
 * answer" and ROW all the same (the rower sees his monitor); a demo row is not written to.
 *
 * A PM5 that starts a piece while this is up is joined where it is (RowScreen underWay): nothing
 * here writes to a PM5 that is rowing. */
export function ErgSetup({ erg, onRow }: { erg: Erg; /* The monitor, the workout kept for the recording. */ onRow: (w: Workout) => void }) {
  const [w, setW] = useState<Workout>({ kind: "free" });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  /* The workout the PM5 last said it took from this phone. */
  const [took, setTook] = useState<Workout | null>(null);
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

  /* The strip: the PM5's workout, and where it is. */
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
  const value = took && said && monitorMatches(took, said.type, said.duration, said.durationType) ? wordsOf(took) : onIt || "—";
  const over = !!said && OVER.has(said.state) && !mine && erg.live.meters >= 1;
  const good = isDark() ? "#FFFFFF" : C.good;
  const tone = status.tone === "good" ? good : status.tone === "bad" ? (isDark() ? "#FF6B6B" : "#C62828") : C.gray;

  /* What came back, over the button, only when the PM5 did not take it (12-16c: "'Set on your PM5'
     appears twice ... One place": Set and No answer are the strip's word alone). */
  const note = mine?.ok === false ? (
    <Text style={{ fontFamily: F.bold, fontSize: 15, lineHeight: 20, color: tone, textAlign: "center" }}>
      {mine.words ? `Your PM5 says ${mine.words}. Set it on the monitor.` : "Your PM5 didn't take it. Set it on the monitor."}
    </Text>
  ) : null;

  return (
    <View>
      <View accessibilityLabel={`Your PM5: ${value}, ${status.word}`} style={{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, backgroundColor: C.tint, borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 18 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.mono, fontSize: 10.5, letterSpacing: 1.4, color: C.gray, textTransform: "uppercase" }}>On your PM5</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 20, lineHeight: 26, color: C.ink, marginTop: 2, fontVariant: ["tabular-nums"] }}>{value}</Text>
          {over ? <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.gray, fontVariant: ["tabular-nums"] }}>{`${fmtInt(erg.live.meters)} m rowed`}</Text> : null}
        </View>
        {status.spin ? <ActivityIndicator size="small" color={C.gray} /> : null}
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: tone }}>{status.tone === "good" ? `✓ ${status.word}` : status.word}</Text>
      </View>
      <WorkoutPicker
        cta={isSet ? "Row" : mine?.ok === false ? "Send again" : "Send to rower"}
        busy={busy}
        onChange={setW}
        note={note}
        second={mine?.ok === false ? { label: "Row anyway", onPress: () => onRow(w) } : undefined}
        onGo={(x) => (isSet ? onRow(x) : void send())}
      />
    </View>
  );
}

/* ---------------------------------------------------------------- the ? */

/* How to connect a PM5: the three steps and their pictures (ergSteps.tsx), sliding up. */
const STEPS = ERG_STEPS.map((s, i) => (i === 1 ? "Tap Connect your rower, then your PM5." : s));
function HowTo({ onClose }: { onClose: () => void }) {
  return (
    <SlideSheet onClose={onClose}>
      {(close) => (
        <>
          <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: C.ink, marginBottom: 6 }}>
            Connect your <Text style={{ color: C.accent }}>PM5</Text>
          </Text>
          {STEPS.map((line, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
              <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: C.accent, width: 22 }}>{i + 1}</Text>
              <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 17, lineHeight: 22, color: C.ink }}>{line}</Text>
              <ErgStepArt step={i as 0 | 1 | 2} height={66} />
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={() => close()} style={({ pressed }) => ({ marginTop: 18, height: 52, borderRadius: 12, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.8, color: C.ink }}>GOT IT</Text>
          </Pressable>
        </>
      )}
    </SlideSheet>
  );
}
