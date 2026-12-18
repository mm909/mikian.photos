import { devFor } from "../arcade/gate";
import { useSession } from "../session";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { raceWords } from "../erg/raceWorkout";
import { DUMMY, DUMMY_MID, type Erg } from "../erg/useErg";
import { choose, keepLast, monitorMatches, pieceKey, pieceOfMonitor, pieceWords, sendWorkout, type Workout } from "../erg/workout";
import { HeartIcon } from "../icons";
import { Logo } from "../logo";
import { useLogSwipe } from "../logSwipe";
import { MAX_W } from "../layout";
import { WorkoutState } from "../pm5/pm5";
import { onPm5Badge } from "../settingUp";
import { C, F, fmtInt, isDark } from "../theme";
import { Btn } from "../ui";
import { ConnectSteps, GrowIn } from "./connectSteps";
import { dayWord, useRaces } from "./Connected";
import { useRaceDoor, type RoomOpen } from "./Races";
import { ErgSheet } from "./TelemetryBadge";
import { WorkoutPicker, saidTime } from "./WorkoutPicker";

/* THE LOG SCREEN, ONE SCREEN, before and after a PM5 is connected (owner, 2026-12-17: "I like the race
 * first version of the connected screen, and if we can get rid of the first log screen, like if we can
 * combine those two screens, then great"; later that day, sending that look's screenshot: "I like this
 * version of the connect screen better ... I don't like showing number of rowers or number of races, and
 * I also don't like the help icon being off to the right ... have only a single screen and then have it be
 * close to the screenshot"). TWO THINGS TO DO, top to bottom:
 *
 *   RACE              the black card: the next race, big, its room a press away; All races, the races
 *                     page; Start a race.
 *   YOUR OWN ROW      Connect your rower, and Log by hand; once a PM5 is on, what it says it is set to
 *                     and the workout (the picker, SEND TO ROWER / ROW). Its number and light are at the
 *                     head's right (App.tsx), where Disconnect is a press away.
 *
 * How to connect (the PM5 drawn) comes by itself when none is found; there is no ? any more. */
export function ConnectPage({ erg, tally, waiting, onRow, onDisconnect, onByHand, onLeave, onRaces, onRoom, arcade, below }: { erg: Erg; /* What was rowed on a found monitor (RowScreen useErgTallies). */ tally: (name: string) => string; /* Connected, the monitor's first word not in yet (RowScreen): Connecting, as the press. */ waiting: boolean; /* Connected and heard: ROW opens the monitor on the workout picked (RowScreen goRow). */ onRow?: (w: Workout) => void; onDisconnect: () => void; onByHand: () => void; /* The swipe: out of the log. */ onLeave: () => void; /* The races, to browse (RowScreen's page). */ onRaces?: () => void; /* The next race's room. */ onRoom?: (r: RoomOpen) => void; /* Play the arcade, once connected, where there is one. */ arcade?: () => void; /* What follows the two choices (rows not logged, the arcade's door). */ below?: ReactNode }) {
  /* The PM5's sheet (Disconnect), opened from the badge in the app's head. */
  const [pm5, setPm5] = useState(false);
  useEffect(() => onPm5Badge(() => setPm5(true)), []);
  const swipe = useLogSwipe(onLeave);
  const linked = erg.phase === "live";
  const on = linked && !!onRow;
  const s = useErgSetup(erg, onRow ?? (() => null), on);
  const busy = erg.phase === "connecting" || waiting;
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }} {...swipe}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 130, width: "100%", maxWidth: MAX_W, alignSelf: "center" }}>
        <NextRace onRaces={onRaces} onRoom={onRoom} />
        {on ? (
          <>
            <Reading r={s.reading} hr={erg.live.hr} />
            <View style={{ marginTop: 16 }}>{s.picker}</View>
          </>
        ) : (
          <Pm5 erg={erg} tally={tally} waiting={waiting} />
        )}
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
      {pm5 && linked ? <ErgSheet erg={erg} tally={tally(erg.name)} onClose={() => setPm5(false)} onDisconnect={onDisconnect} /> : null}
    </View>
  );
}

/* ---------------------------------------------------------------- the next race */

const K = { ink: "#F5F5F5", gray: "#8C8C8C", line: "#2a2a2a" };
const lab = { fontFamily: F.mono, fontSize: 11, letterSpacing: 1.5, color: K.gray, textTransform: "uppercase" as const };

/* "In 6 min", "2:30 PM", "Sat 2:30 PM", "Jan 30 6:15 PM". */
function whenWords(at: number, now = Date.now()): string {
  const m = Math.ceil((at - now) / 60_000);
  if (m <= 0) return "Now";
  if (m <= 60) return `In ${m} min`;
  const t = new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return new Date(at).toDateString() === new Date(now).toDateString() ? t : `${dayWord(at, now)} ${t}`;
}

/* THE NEXT RACE, or the one on the water when none is to come. No counts on it (12-17). Not drawn when the site will not say (races not open to this rower). */
function NextRace({ onRaces, onRoom }: { onRaces?: () => void; onRoom?: (r: RoomOpen) => void }) {
  /* TWO THINGS TO PRESS, NOT THREE, ROW DEV'S (owner, 2026-12-17: "there's like 3 call to actions here";
     "maybe it's view races"): the race, and the races. Starting one is the + menu's (PlusMenu.tsx). */
  const two = devFor(useSession().me);
  const { races, live, off, reload } = useRaces();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  const go = onRoom ?? (() => null);
  const door = useRaceDoor({ onRoom: go, reload });
  const next = races?.[0] ?? live[0];
  const now = !!next && !races?.length;
  if (off || !onRaces) return null;
  return (
    <>
      <View style={{ borderRadius: 12, backgroundColor: "#000000", padding: 16, borderWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a" }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={lab}>{now ? "Live now" : next || !races ? "Next race" : "Races"}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={two ? "View races" : "All races"} onPress={onRaces} hitSlop={14} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
            <Text style={[lab, { color: K.ink }]}>{two ? "View races ›" : "All races ›"}</Text>
          </Pressable>
        </View>
        {/* Not in yet: the race's own room, empty, so nothing moves when it comes (no circle). */}
        {next ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${now ? "Live now" : "Next race"}: ${raceWords(next)}, ${whenWords(next.startsAt)}, ${next.title}`} onPress={() => go({ id: next.id, title: next.title, meters: next.meters, startsAt: next.startsAt })} style={({ pressed }) => ({ minHeight: 116, opacity: pressed ? 0.7 : 1 })}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 46, lineHeight: 52, color: K.ink, marginTop: 4, fontVariant: ["tabular-nums"] }}>{raceWords(next)}</Text>
            <Text style={{ fontFamily: F.black, fontSize: 19, lineHeight: 24, color: K.ink, fontVariant: ["tabular-nums"] }}>{now ? "On the water" : whenWords(next.startsAt)}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 }}>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 14, color: K.ink }}>{next.title}</Text>
              <Text style={{ fontFamily: F.black, fontSize: 21, lineHeight: 24, color: K.ink }}>›</Text>
            </View>
          </Pressable>
        ) : races ? (
          <Text style={{ fontFamily: F.black, fontSize: 25, lineHeight: 30, color: K.ink, marginTop: 8 }}>None open</Text>
        ) : (
          <View style={{ height: 116 }} />
        )}
        {two ? null : (
          <Pressable accessibilityRole="button" onPress={door.open} style={({ pressed }) => ({ marginTop: 14, height: 46, borderRadius: 12, borderWidth: 1, borderColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ fontFamily: F.black, fontSize: 14, color: K.ink, textTransform: "uppercase" }}>Start a race</Text>
          </Pressable>
        )}
      </View>
      {door.el}
      {/* No words over the rest of the page (owner, 2026-12-17: "We don't need the text row on your own"). */}
      <View style={{ height: 16 }} />
    </>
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

/* YOUR PM5, NOT YET CONNECTED: the one call to connect (12-16b: "NEVER more than one 'connect your
   rower' call"), turning into the PM5s found as it looks (12-16b: "Tapping Connect searches RIGHT
   THERE"), Connecting, or what went wrong. */
function Pm5({ erg, tally, waiting }: { erg: Erg; tally: (name: string) => string; waiting: boolean }) {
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
        <Pressable accessibilityRole="button" onPress={erg.connect} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingHorizontal: 16, borderRadius: 12, backgroundColor: C.accent, opacity: pressed ? 0.8 : 1 })}>
          <Logo size={32} color={C.onAccent} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.black, fontSize: 18, lineHeight: 22, color: C.onAccent }}>Connect your rower</Text>
            <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1.3, color: C.onAccent, opacity: 0.8, marginTop: 2 }}>CONCEPT2 PM5</Text>
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 20, color: C.onAccent }}>›</Text>
        </Pressable>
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

/* The PM5s found, to tap. */
function Found({ erg, tally }: { erg: Erg; tally: (name: string) => string }) {
  return (
    <>
      {erg.found.map((d, i) => (
        <Pressable
          key={d.id}
          accessibilityRole="button"
          onPress={() => erg.pick(d)}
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

/* ON YOUR PM5 (12-16c: "shows only what the PM5 says"): what it is set to, and where it is (Ready, ✓ Set,
   Sending …). Its number and Disconnect are the badge's, at the head's right. */
/* THE HEART, when the PM5 passes one on (owner, 2026-12-17: "there's probably a nice way for us to
   denote that heart rate is being read, like when you go to connect your PM5, it also shows like a
   little heart icon ... or it shows your BPM"). The beats as the PM5 says them this second; no line
   at all without a strap on the monitor. */
function Reading({ r, hr }: { r: Strip; hr: number | null }) {
  const tone = r.tone === "good" ? (isDark() ? "#FFFFFF" : C.good) : r.tone === "bad" ? BAD() : C.gray;
  return (
    <View accessible accessibilityLabel={`On your PM5: ${r.value}${r.sub ? `, ${r.sub}` : ""}, ${r.word}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.pale, paddingHorizontal: 16, paddingVertical: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={[lab, { fontSize: 10, color: C.gray }]}>On your PM5</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 20, lineHeight: 25, color: C.ink, marginTop: 1, fontVariant: ["tabular-nums"] }}>{r.value}</Text>
        {r.sub ? <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}>{r.sub}</Text> : null}
        {r.rowed ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, fontVariant: ["tabular-nums"] }}>{r.rowed}</Text> : null}
        {hr ? (
          <View accessible accessibilityLabel={`Heart rate ${hr}`} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
            <HeartIcon size={15} color={BAD()} full />
            <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink, fontVariant: ["tabular-nums"] }}>{hr} bpm</Text>
          </View>
        ) : null}
      </View>
      {r.spin ? <ActivityIndicator size="small" color={C.gray} /> : null}
      <Text style={{ fontFamily: F.bold, fontSize: 15, color: tone }}>{r.tone === "good" ? `✓ ${r.word}` : r.word}</Text>
    </View>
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
