import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Modal, Pressable, ScrollView, StatusBar, Text, TextInput, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "../safe";
import { shareLink } from "../files";
import { ShareIcon } from "../icons";
import * as Haptics from "expo-haptics";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import { SITE, api } from "../api";
import { F } from "../theme";
import { useLoad } from "../ui";
import { Wordmark } from "../wordmark";
import { useSession } from "../session";
import { setAllPiece } from "../erg/roomErgs";
import { strokeOf } from "../erg/trail";
import { C } from "../theme";
import { WorkoutPicker } from "./WorkoutPicker";
import { RaceBar, type RaceExtra } from "./RaceDirector"; /* 12-14 director: share, ergs, settings, heats */
import { OneRower, paperInk, pieceOf, useBeats, type Beat, type Ink } from "../live/OneRower";
import { LiveView } from "../live/Monitor"; /* 12-15 spectate v1: the one view; live 12-16 */
import { SwipeBack } from "../live/SwipeBack";
import { RaceModule, type RaceRacer } from "../live/RaceModule";
import { devFor } from "../arcade/gate";
import { HeldScroll, TelemetryMark } from "../ui";
import { carried, setLobby, setRacing, setRoomMonitor, setSim, setWatching, setWave, useErgNow, useRaceLive, type LiveBoat } from "../erg/raceDayLive";
import { isRowErg, useRoom } from "../erg/roomErgs";
import { RaceMonitor } from "./RowScreen";
import { RoomErgs } from "./RoomErgs";
import { LeaderHead, Meta, RaceSpectate } from "./RaceSpectate";
import { Beat as GunBeat, RaceRoom } from "./RaceRoom";

/* RACE DAY 2, THE RACE SCREEN AND THE REMOTE SIGN-UP (owner, 2026-12-11: "a much better race
 * screen ... like those really big time trials ... the boats that just show the fastest person
 * at the very top ... a boat going across the screen ... white on black ... we'll denote like
 * who's in the room still"). IN DEVELOPMENT: the owner's alone until he says it is live.
 *
 *   THE WATER  a lane a boat, the leader on top, each boat across the lane as far as its meters,
 *              the finish at the right. Room boats are blue and say ROOM; the rest are white. On
 *              the right of each, how far behind the leader in seconds, or the time once home. A
 *              boat across the line stops on it. The rower's own boat is always on the screen:
 *              under the leaders when it is not among them.
 *   THE CLOCK  the gun counted down, then the race's own clock.
 *   RACING     the rower in the race with their PM5 on: the phone tells the race where they are, a
 *              stroke at a time (erg/raceDayLive.ts), with no button to press (owner, 2026-12-14:
 *              "We don't need the I'm ready button").
 *   THE HEAD   before the gun, the wait; while racing, the clock, the leader and the meters to go,
 *              and where the rower stands; after, the winner and the rower's place (owner,
 *              2026-12-14: "we probably would want to show something different when the race
 *              actually starts ... what's the most important while the race is going").
 *   NO SIM HERE (owner, 2026-12-15: "I don't want to have the simulate button down here ... in the
 *              simulations, we should say simulate a race that has 300 racers in it in the middle of
 *              it ... keep the UI that I'm looking at really similar to the UI that's going to be
 *              seen in production"): the made-up races are real races the site makes up (Settings ›
 *              Developer › Simulations), opened here like any other. */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", room: "#2b9ad6", warn: "#ff8a80" };
const RACE_INK: Ink = { bg: K.bg, ink: K.ink, gray: K.gray, line: K.line, pale: K.line, accent: K.room };
const kmono = (size: number, color = K.gray, track = 0.14) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
const LEAD = 10;

/* `test`: the dev app's test wave (Settings › Developer › Simulations), listed to an admin alone. */
type RemoteWave = { n: number; format: "single" | "double"; at: number; time: string; full: boolean; /* Its gun has gone (12-17). */ past?: boolean; test?: boolean; /* The wave as a race (lobbies.ts waveLobbiesOf): its id. */ lobby?: string };
type RemoteState = { ok: boolean; open: boolean; meters: number; waves: RemoteWave[]; testIn?: boolean; mine: { kind: string; name: string; email: string; gender: string; partnerName: string; partnerEmail: string; partnerGender?: string; team?: string; waves: number[] } | null; me?: { name: string; email: string } | null };
const RD_PATH = "/api/row100k/raceday2";
const REMOTE = "/api/row100k/raceday2/remote";
const SIMS = "/api/row100k/app/dev/sims";

const clockOf = (s: number) => {
  const v = Math.max(0, s);
  const m = Math.floor(v / 60);
  const r = v - m * 60;
  return `${m}:${r < 10 ? "0" : ""}${r.toFixed(1)}`;
};
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};
/* THE WAIT TO THE GUN (owner, 2026-12-13: "the number of minutes here is like really large, so maybe
   we can break this up into days and hours, minutes, seconds"): 2d 4h, 3h 12m, then 12:05. */
const toGo = (s: number) => {
  const v = Math.max(0, Math.round(s));
  const d = Math.floor(v / 86400);
  const h = Math.floor((v % 86400) / 3600);
  const m = Math.floor((v % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return whole(v);
};

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
/* Where a boat finishes at the pace it is rowing now. */
const projOf = (b: LiveBoat & { at: number }, meters: number): number => (b.ended ? b.t : b.pace > 0 && b.m > 0 ? b.t + ((meters - b.m) / 500) * b.pace : 0);
/* "18:44" or "1:02:03" (a best as the site writes it) in seconds. */
const secondsOf = (v: string | null | undefined): number => {
  if (!v) return 0;
  const p = v.split(":").map(Number);
  return p.some((x) => !Number.isFinite(x)) ? 0 : p.reduce((a, x) => a * 60 + x, 0);
};

/* `lobby`: a race rowers start (Lobbies.tsx): THE RACE ROOM (RaceRoom.tsx, 12-15), the one screen a
   race has. Without it, race day's waves, as before. */
/* THE WAVE ON THE WATER NOW (owner, 2026-12-15, the gym test: '"Watch the race" on race day 2 should
   follow the current wave (wave 1, 2, 3...)'): a wave started less than 25 minutes ago (a 5K is in);
   else the next, from ten minutes before its gun; else the last one started, up to 40 minutes on.
   Waves go 40 minutes apart (row100k/raceday2.ts). */
export function currentWave<W extends { n: number; at: number }>(waves: W[], now: number): W | null {
  const win = waves.filter((w) => now >= w.at - 10 * 60_000 && now <= w.at + 40 * 60_000);
  const started = win.filter((w) => w.at <= now).sort((a, b) => b.at - a.at)[0] ?? null;
  const next = win.filter((w) => w.at > now).sort((a, b) => a.at - b.at)[0] ?? null;
  if (started && now - started.at < 25 * 60_000) return started;
  return next ?? started;
}

/* `follow`: race day's WATCH THE RACE: the wave on the water now, moving on to the next as it comes. */
export function RaceLive(props: { onClose: () => void; wave?: number; follow?: boolean; lobby?: { id: string; title: string; sim?: boolean; meters?: number; startsAt?: number } }) {
  return props.lobby ? <RaceRoom lobby={props.lobby} onClose={props.onClose} /> : <RaceWave {...props} />;
}

function RaceWave({ onClose, wave: first, follow, lobby }: { onClose: () => void; wave?: number; follow?: boolean; lobby?: { id: string; title: string; /* The simulator's: no PM5 to race it with. */ sim?: boolean } }) {
  const s = useRaceLive();
  const admin = !!useSession().me.isAdmin;
  const remote = useLoad(() => api<RemoteState>(REMOTE), [], REMOTE);
  /* The rower's room entries (race day 2's sign-up), for whether this wave is theirs. */
  const rd = useLoad(() => api<{ mine?: { wave: number; format: string }[] }>(RD_PATH), [], RD_PATH);
  const room = useRoom();
  /* A RACE DAY WAVE IS ITS OWN LOBBY (owner, 2026-12-15: "We should treat race day 2, wave 1 singles as
     its own race lobby ... if I click on this, then it should bring me to whatever the race lobby would
     be"): opened on one wave, no wave picker, and the wave's own OPT IN, PM5 and ergs. */
  const one = !lobby && !!first;
  const [ergsOpen, setErgsOpen] = useState(false);
  const [signup, setSignup] = useState(false);
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinBad, setJoinBad] = useState("");
  const [all, setAll] = useState(false);
  /* The boat tapped, for its numbers and strokes (RacerSheet). */
  const [pick, setPick] = useState<string | null>(null);
  const [, tick] = useState(0);
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (lobby) setLobby(lobby.id);
    else if (first) setWave(first);
    else setLobby(null);
    setWatching(true);
    return () => {
      setWatching(false);
      setRacing(false);
      setRoomMonitor(false);
      setSim(null);
      setLobby(null);
    };
  }, [first, lobby?.id]);
  /* Ten frames a second, so the boats glide between the race's words. */
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(t);
  }, []);

  const snap = s.snap && (lobby ? s.lobby === lobby.id : s.snap.wave === s.wave) ? s.snap : null;
  const speed = s.sim?.speed ?? 1;
  const since = ((Date.now() - s.got) / 1000) * speed;
  const siteNow = Date.now() + s.skew;
  const toGun = snap ? (snap.startsAt - siteNow) / 1000 : 0;
  const raceS = snap ? ((siteNow - snap.startsAt) / 1000) * speed : 0;
  const boats: (LiveBoat & { at: number })[] = (snap?.boats ?? []).map((b) => ({ ...b, at: carried(b, since, snap?.meters ?? 5000) }));
  boats.sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.at - a.at));
  const leader = boats[0];
  const meIdx = snap?.me ? boats.findIndex((b) => b.k === snap.me) : -1;
  const mine = remote.data?.mine ?? null;
  /* FOLLOWING (WATCH THE RACE): onto the next wave as it comes on the water. */
  const cur = follow ? currentWave(remote.data?.waves ?? [], Date.now()) : null;
  useEffect(() => {
    if (cur && cur.n !== s.wave) setWave(cur.n);
  }, [cur?.n, s.wave]);
  const wv = remote.data?.waves.find((w) => w.n === s.wave) ?? null;
  const want = snap?.meters ?? 5000;
  const inRoom = (rd.data?.mine ?? []).some((m) => m.wave === s.wave);
  const inRemote = !!mine?.waves.includes(s.wave);
  const inTest = !!wv?.test && !!remote.data?.testIn;
  /* In the room for this kind with no wave given yet: they are in, the wave comes from the owner
     (no OPT IN to the remote sign-up for them). */
  const roomNoWave = !!wv && !wv.test && (rd.data?.mine ?? []).some((m) => m.format === wv.format && !m.wave);
  /* One wave: in it only once opted in (or in the room for it); the wave picker (the console's) as
     before, where the owner may race any wave. */
  const inWave = !!lobby || (one ? inRoom || inRemote || inTest : admin || inRemote);
  /* OPT IN, from the wave itself (owner, 2026-12-15: "it's going to give you an option to opt in. And
     so you can opt in and connect your rower"): the test wave keeps it in the dev switch; a remote
     entry of the same kind takes one more wave; anyone else fills in the remote sign-up on it. */
  const optIn = async (on: boolean) => {
    if (!wv) return;
    setJoinBusy(true);
    setJoinBad("");
    try {
      if (wv.test) await api(SIMS, { body: { kind: "testwave-in", on } });
      else if (!on) {
        const left = (mine?.waves ?? []).filter((n) => n !== wv.n);
        await api(REMOTE, { body: left.length ? { action: "enter", kind: mine?.kind, gender: mine?.gender, team: mine?.team, waves: left } : { action: "withdraw" } });
      } else if (mine && mine.kind === wv.format) await api(REMOTE, { body: { action: "enter", kind: mine.kind, gender: mine.gender, team: mine.team, waves: [...mine.waves, wv.n] } });
      else {
        setSignup(true);
        return;
      }
      await remote.reload();
      /* IN, THEN THE WAVE'S PIECE ON THE PM5, as the race room's OPT IN does (the write-back, 12-14). */
      if (on && s.phase === "live" && !s.demo && s.targetM !== want && s.setPiece) await s.setPiece(want).catch(() => setJoinBad("Your PM5 didn't take it. Set it on the monitor."));
    } catch (e) {
      setJoinBad(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setJoinBusy(false);
    }
  };
  /* The ergs on this phone, for this wave (owner, 2026-12-15: "I think we can just add ergs"). */
  const ours = !room.race && room.wave === s.wave;
  const pm5s = ours ? room.slots.filter((x) => x.state === "on").length : 0;
  /* RACING WITH NOTHING TO PRESS: in the race and the PM5 on is racing. */
  const autoRace = inWave && !s.sim && s.phase === "live";
  useEffect(() => {
    if (s.racing !== autoRace) setRacing(autoRace);
  }, [autoRace, s.racing]);
  const phase: "none" | "pre" | "live" | "done" = !snap ? "none" : toGun > 0 ? "pre" : boats.length > 0 && boats.every((b) => b.ended) ? "done" : "live";
  const meB = meIdx >= 0 ? boats[meIdx] : null;
  /* THE START, THE RACE ROOM'S (owner, 2026-12-15, the gym test: "Wave countdown differs from the race
     room's → use the race room's (quiet 15 s, red 3-2-1 GO)"): fifteen seconds out the screen fades to
     the seconds for whoever is in the wave; 3, 2, 1, GO in red for everyone (RaceRoom.tsx Beat). Only
     off this wave's own clock: a wave just picked has no word yet, and that is not a gun (12-13). */
  const quiet = inWave && !!snap && toGun > 0 && toGun <= 15;
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: quiet ? 0 : 1, duration: quiet ? 900 : 200, useNativeDriver: false }).start();
  }, [quiet, fade]);
  const beat = !snap ? null : toGun > 0 && toGun <= 3 ? Math.ceil(toGun) : toGun <= 0 && toGun > -1.5 ? 0 : null;
  const lastBeat = useRef<number | null>(null);
  useEffect(() => {
    if (beat === lastBeat.current) return;
    lastBeat.current = beat;
    if (beat !== null) void Haptics.impactAsync(beat === 0 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => null);
  }, [beat]);
  /* THE RACER'S MONITOR, as in the race room (owner, 2026-12-15: "Same loop as the race room"): in the
     wave with the PM5 on, once the gun has gone, the monitor they row with and the race module as its
     page; ← RACE is the field, YOUR MONITOR back. */
  const erg = useErgNow();
  const [board, setBoard] = useState(false);
  const myDone = !!erg && (erg.live.ended || erg.live.meters >= want);
  const showMonitor = one && inWave && !s.sim && erg?.phase === "live" && (phase === "live" || phase === "done") && !board && !(phase === "done" && (myDone || erg.live.meters < 1));
  useEffect(() => {
    setRoomMonitor(showMonitor);
  }, [showMonitor]);
  /* PASSING (owner, 2026-12-14: "the way that you root for them is seeing them go fast and seeing them
     pass other people"): a boat that moved up the order wears a mark for four seconds. */
  const places = useRef(new Map<string, number>());
  const passedAt = useRef(new Map<string, number>());
  if (phase === "live") {
    boats.forEach((b, i) => {
      const was = places.current.get(b.k);
      if (was !== undefined && i < was && !b.ended && b.at > 50) passedAt.current.set(b.k, Date.now());
      places.current.set(b.k, i);
    });
  }
  const justPassed = (k: string) => Date.now() - (passedAt.current.get(k) ?? 0) < 4000;
  /* THE DIRECTOR'S SET ALL, from the workout picker (12-14). */
  const [setAllOpen, setSetAllOpen] = useState(false);

  if (showMonitor && erg) {
    const racers: RaceRacer[] = boats.map((b, j) => ({ id: b.k, name: b.name, meters: Math.round(b.at), place: j + 1, done: !!b.ended, time: b.ended ? b.t : undefined }));
    return (
      <Modal visible animationType="none" presentationStyle="fullScreen" onRequestClose={() => setBoard(true)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
          <RaceMonitor
            erg={erg}
            badge={meIdx >= 0 ? `${ordinal(meIdx + 1)} / ${boats.length}` : ""}
            onBack={() => setBoard(true)}
            onDone={() => setBoard(true)}
            page={
              meB && snap?.me ? (
                <View style={{ flex: 1, justifyContent: "center" }}>
                  <RaceModule racers={racers} focus={snap.me} you={snap.me} onOpen={setPick} note={meB.ended ? `HOME ${whole(meB.t)}` : `${Math.max(0, Math.round(want - meB.at)).toLocaleString("en-US")} M TO GO`} />
                </View>
              ) : (
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                  <ActivityIndicator color={C.ink} />
                </View>
              )
            }
          />
          {beat === 0 ? <GunBeat beat={0} /> : null}
          {pick && snap ? <RacerSheet wave={snap.wave} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={want} onClose={() => setPick(null)} onPick={setPick} /> : null}
        </SafeAreaView>
      </Modal>
    );
  }

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent={false}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <Animated.View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, opacity: fade }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22, color: K.ink }}>×</Text>
          </Pressable>
          <Wordmark cap={18} markColor="#2b9ad6" color={K.ink} />
          {/* THE ERGS, OFF THE WATCHING SCREEN (owner, 2026-12-16: "The managing of who's on what rower and
              connecting the 10 rowers ... should be on a separate screen from what I'm looking at ... I want
              to see exactly what the users are seeing"): the wave's settings, an admin's. */}
          {one && admin && phase !== "done" ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Wave settings" onPress={() => setErgsOpen(true)} hitSlop={8} style={({ pressed }) => ({ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: K.line, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
              <Text style={kmono(10, K.ink, 0.12)}>{pm5s ? `Settings · ${pm5s}` : "Settings"}</Text>
            </Pressable>
          ) : (
            <View style={{ width: 44 }} />
          )}
        </Animated.View>
        <Animated.View style={{ flex: 1, opacity: fade }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 40 }}>
          {/* ON THE WATER, WHO LEADS FIRST (owner, 2026-12-16: "Test singles is not the most important thing.
              Same with test wave and what time we started"): the wave's name, distance and start are one small
              line; the leader, how far ahead, the finish over the field (RaceSpectate.tsx LeaderHead). */}
          {/* 12-16b: on the water, none of it; the course graphic over the field has the clock (RaceSpectate). */}
          {one && wv && phase === "done" ? (
            <>
              <Meta title={`Race day 2 · ${wv.test ? "Test " : ""}${wv.format === "double" ? "doubles" : "singles"}${wv.test ? "" : ` · wave ${wv.n}`}`} meters={snap?.meters ?? 0} gun={snap?.startsAt ?? 0} />
              <LeaderHead boats={boats} me={snap?.me} meters={want} />
            </>
          ) : null}
          {one && wv && (phase === "live" || phase === "done") ? null : <Text style={kmono(11)}>{`${lobby ? "Race" : one ? `Race day 2 · ${(snap?.meters ?? 5000).toLocaleString("en-US")} m` : "Race day 2"}${phase === "live" ? " · live" : phase === "done" ? " · finished" : ""}`}</Text>}
          {one && wv && !(phase === "live" || phase === "done") ? (
            <>
              <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 42, color: K.ink, textTransform: "uppercase", marginTop: 8 }}>{`${wv.test ? "Test · " : ""}${wv.format === "double" ? "Doubles" : "Singles"}`}</Text>
              <Text style={[kmono(11, K.ink, 0.16), { marginTop: 4 }]}>{`${wv.test ? "Test wave" : `Wave ${wv.n}`} · ${wv.time}`}</Text>
            </>
          ) : null}
          {lobby ? <Text style={{ fontFamily: F.black, fontSize: 30, color: K.ink, textTransform: "uppercase", marginTop: 8 }}>{lobby.title}</Text> : null}
          {lobby && snap?.code ? <Text style={[kmono(11, K.ink, 0.2), { marginTop: 4 }]}>{`Code ${snap.code} · ${(snap.meters ?? 5000).toLocaleString("en-US")} m`}</Text> : null}
          {lobby ? <RaceBar lobby={lobby} snap={snap as RaceExtra | null} /> : null /* 12-14 director */}
          {/* The four waves; the one on the water, or the rower's next, is picked. */}
          {lobby || one ? null : <View style={{ flexDirection: "row", gap: 6, marginTop: 12 }}>
            {(remote.data?.waves ?? [1, 2, 3, 4].map((n) => ({ n, time: "", format: "single" as const, at: 0, full: false }))).map((w) => {
              const on = w.n === s.wave;
              return (
                <Pressable key={w.n} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setWave(w.n)} style={{ flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: on ? K.ink : K.line, backgroundColor: on ? K.ink : "transparent", alignItems: "center" }}>
                  <Text style={kmono(10, on ? K.bg : K.ink, 0.1)}>{`Wave ${w.n}`}</Text>
                  {w.time ? <Text style={kmono(9, on ? "#3a3a3a" : K.gray, 0.06)}>{w.time}</Text> : null}
                </Pressable>
              );
            })}
          </View>}

          {/* THE HEAD: before the gun, the wait; while racing, what matters live; after, the result. */}
          {/* 12-16c: on the water, the block over the field is the head (RaceSpectate.tsx Highlight). */}
          {phase === "live" && leader ? null : one && phase === "done" ? null : phase === "done" && leader ? (
            <View style={{ marginTop: 18 }}>
              <Text style={kmono(10)}>Winner</Text>
              <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 30, color: K.ink, textTransform: "uppercase" }}>{leader.k === snap?.me ? "You" : leader.name}</Text>
              <Text style={{ fontFamily: F.black, fontSize: 44, lineHeight: 48, color: K.ink, fontVariant: ["tabular-nums"] }}>{whole(leader.t)}</Text>
              {meB && meIdx > 0 ? <Text style={[kmono(11, K.ink, 0.08), { marginTop: 6 }]}>{`You · ${ordinal(meIdx + 1)} of ${boats.length} · ${whole(meB.t)}`}</Text> : null}
            </View>
          ) : (
            <View style={{ marginTop: 18, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
              <View>
                <Text style={kmono(10)}>{!snap ? "" : toGun > 0 ? "Gun in" : "Race clock"}</Text>
                <Text style={{ fontFamily: F.black, fontSize: 44, lineHeight: 48, color: K.ink, fontVariant: ["tabular-nums"] }}>{!snap ? "—" : toGun > 0 ? toGo(toGun) : clockOf(raceS).replace(/\.\d$/, "")}</Text>
              </View>
              {/* A race started on the app has no room: how many are on the water (12-15). */}
              {lobby ? (
                <Text style={kmono(10, K.ink, 0.12)}>{`${boats.length} on the water`}</Text>
              ) : (
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={kmono(10, K.room, 0.12)}>{`${snap?.room ?? 0} in the room`}</Text>
                  <Text style={kmono(10, K.ink, 0.12)}>{`${snap?.remote ?? 0} remote`}</Text>
                </View>
              )}
            </View>
          )}

          {/* RACING: the PM5 while the race is on (the board, away from the monitor); before the gun it
              sits at the foot with OPT IN, as in the race room. */}
          {inWave && !s.sim && !lobby?.sim && !(lobby && (snap as RaceExtra | null)?.seated) /* 12-14 director: on an erg already */ && !(one && (phase === "pre" || phase === "none")) ? (
            <Pm5Box want={want} lobby={!!lobby} />
          ) : null}
          {/* ADD ERG (owner, 2026-12-15: "we're going to have one phone connecting all of the [ergs] ...
              if you don't add an erg or change anything by default, you're going to be rowing on this
              erg. But if I add an erg and I want to remove whoever's on there or change whoever's on
              there, then I should be able to do that"): the room's ergs on this phone, for this wave
              (erg/roomErgs.ts, the Connect test's ten), each with who is on it; the race director's
              (an admin's: the race takes another rower's word from an admin's phone alone). */}
          {/* + ADD ERG and the wave's ergs moved to SETTINGS in the head (12-16). */}
          {s.racing && snap && snap.kept === false ? <Text style={[kmono(10, K.warn, 0.1), { marginTop: 8 }]}>The race is full. Your row still counts on your monitor.</Text> : null}

          {/* THE DIRECTOR'S BUTTONS (owner, 2026-12-13: "if we can make it the same screen, that
              would be optimal ... the race director just has certain permissions ... they get extra
              buttons"): every erg in the race to a piece, on this phone's ergs and through each
              racer's own phone; the TV and the stream's overlay, to open on a computer. */}
          {lobby && snap?.director ? (
            <View style={{ marginTop: 16, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: K.line, backgroundColor: K.card, gap: 10 }}>
              <Text style={kmono(10)}>{snap.set ? `Director · ergs set to ${snap.set.meters.toLocaleString("en-US")} m` : "Director" /* 12-14 director: less text */}</Text>
              {/* 12-14 WIRING (race agent): Set all opens the workout picker, distance only (a race is a
                  distance), on the race's meters; the pick goes the same way the chips went: the race's
                  set (each racer's phone passes it on) and this phone's own ergs. */}
              <Chip label={snap.set ? `Set all · ${snap.set.meters.toLocaleString("en-US")} m` : "Set all"} on={false} onPress={() => setSetAllOpen(true)} />
              {setAllOpen ? (
                <Modal visible transparent animationType="slide" onRequestClose={() => setSetAllOpen(false)}>
                  <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} onPress={() => setSetAllOpen(false)} />
                  <View style={{ backgroundColor: C.paper, padding: 20, paddingBottom: 36, borderTopLeftRadius: 18, borderTopRightRadius: 18 }}>
                    <Text style={{ fontFamily: F.black, fontSize: 24, color: C.ink, marginBottom: 14 }}>Set every erg</Text>
                    <WorkoutPicker
                      only={["distance"]}
                      start={{ distance: snap.set?.meters ?? snap.meters }}
                      cta="Set all"
                      onGo={(w) => {
                        if (w.kind !== "distance") return;
                        setSetAllOpen(false);
                        void api("/api/row100k/app/lobbies", { body: { action: "set", id: lobby.id, meters: w.meters } })
                          .then(() => setAllPiece(w.meters, w))
                          .catch(() => null);
                      }}
                    />
                  </View>
                </Modal>
              ) : null}
              {/* 12-14 director: the TV and overlay links moved to the director's Settings (RaceDirector.tsx). */}
            </View>
          ) : null}

          {/* THE RESULTS, once every boat is home: the podium, then everyone in order below. */}
          {snap && boats.length > 0 && boats.every((b) => b.ended) ? (
            <View style={{ marginTop: 22 }}>
              <Text style={kmono(10)}>{`Results · ${boats.length} finished`}</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 10, alignItems: "flex-end" }}>
                {[1, 0, 2].map((i) => {
                  const b = boats[i];
                  if (!b) return <View key={i} style={{ flex: 1 }} />;
                  return (
                    <Pressable key={b.k} onPress={() => setPick(b.k)} style={{ flex: 1, padding: 12, paddingTop: i === 0 ? 22 : 12, borderRadius: 14, borderWidth: 1, borderColor: i === 0 ? K.ink : K.line, backgroundColor: i === 0 ? K.ink : K.card, alignItems: "center" }}>
                      <Text style={{ fontFamily: F.black, fontSize: i === 0 ? 30 : 22, color: i === 0 ? K.bg : K.ink }}>{i + 1}</Text>
                      <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 13, color: i === 0 ? K.bg : K.ink, marginTop: 4 }}>{b.name}</Text>
                      <Text style={[kmono(11, i === 0 ? "#3a3a3a" : K.gray, 0.04), { marginTop: 4, fontVariant: ["tabular-nums"] }]}>{whole(b.t)}</Text>
                      {b.room ? <Text style={kmono(8.5, K.room, 0.14)}>Room</Text> : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* THE WATER. Before the gun, the race room's list (owner, 2026-12-15, the gym test: "Spectator
              leaderboard there needs work (same race module/field as the race room)"): who is in, a green
              dot when their PM5 is talking to the race, their best 5K. After it, the field (RaceSpectate). */}
          {snap && phase === "pre" ? <Text style={[kmono(10), { marginTop: 18, marginBottom: 6 }]}>{`Racers · best ${(want / 1000).toLocaleString("en-US")}K`}</Text> : null}
          <View style={{ marginTop: snap && phase === "pre" ? 0 : 18, borderTopWidth: 1, borderColor: K.line }}>
            {!snap ? (
              <View style={{ paddingVertical: 40, alignItems: "center", gap: 10 }}>{s.error ? <Text style={kmono(11, K.warn, 0.08)}>{s.error}</Text> : <ActivityIndicator color={K.ink} />}</View>
            ) : (phase === "live" || phase === "done") && boats.length ? (
              /* THE SPECTATE SCREEN (RaceSpectate.tsx): the course and the field once the gun has gone. */
              <View style={{ marginTop: -18 }}>
                <RaceSpectate boats={boats} meters={want} me={snap.me} width={Math.min(width, 740)} lead={LEAD} all={all} onAll={() => setAll(!all)} onPick={setPick} passed={justPassed} clock={phase === "live" ? raceS : undefined} head={phase === "live"} />
              </View>
            ) : boats.length === 0 ? (
              <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, paddingVertical: 18 }}>{toGun > 0 ? "Nobody yet." : "No one on the water in this wave."}</Text>
            ) : (
              boats.map((b) => {
                const me = b.k === snap.me;
                return (
                  <Pressable key={b.k} accessibilityRole="button" onPress={() => setPick(b.k)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 50, borderBottomWidth: 1, borderColor: K.line, backgroundColor: pressed ? "#161616" : me ? "#111a22" : "transparent" })}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, marginRight: 12, backgroundColor: b.age < 15 ? "#7CE38B" : K.line }} />
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: me ? F.black : F.bold, fontSize: 16, color: K.ink, textTransform: me ? "uppercase" : "none" }}>{me ? "You" : b.name}</Text>
                    <Text style={[kmono(12, b.best ? K.ink : K.dim, 0.04), { fontVariant: ["tabular-nums"] }]}>{b.best ? `5K ${b.best}` : "—"}</Text>
                  </Pressable>
                );
              })
            )}
          </View>
        </ScrollView>
        </Animated.View>
        {/* THE FOOT, never over the list (the race room's): connect first, then OPT IN, which puts them in
            and writes the wave's piece to the PM5 (owner, 2026-12-15: "Same loop as the race room"). */}
        {one && wv && (phase === "pre" || phase === "none") ? (
          <Animated.View style={{ opacity: fade, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 20, borderTopWidth: 1, borderColor: K.line, backgroundColor: K.bg, gap: 12 }}>
            {inWave ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text style={[kmono(12, K.ink, 0.16), { flex: 1 }]}>{`You're in${inRoom ? " · in the room" : ""}`}</Text>
                  {!inRoom && phase === "pre" ? (
                    <Pressable accessibilityRole="button" onPress={() => void optIn(false)} hitSlop={10}>
                      <Text style={[kmono(10, K.gray, 0.1), { textDecorationLine: "underline" }]}>{joinBusy ? "Opting out" : "Opt out"}</Text>
                    </Pressable>
                  ) : null}
                </View>
                {s.sim ? null : <Pm5Box want={want} lobby={false} bare />}
              </>
            ) : roomNoWave ? (
              <Text style={kmono(12, K.ink, 0.12)}>{`You're in ${wv.format === "double" ? "doubles" : "singles"}`}</Text>
            ) : s.phase === "live" ? (
              <>
                <Pm5Box want={want} lobby={false} bare noSet />
                <Btn label={joinBusy ? "Opting in" : "Opt in"} onPress={() => void optIn(true)} />
              </>
            ) : (
              <Pm5Box want={want} lobby={false} bare />
            )}
            {joinBad ? <Text style={kmono(10, K.warn, 0.08)}>{joinBad}</Text> : null}
          </Animated.View>
        ) : null}
        {one && inWave && board && phase === "live" && erg?.phase === "live" ? (
          <View style={{ padding: 16, borderTopWidth: 1, borderColor: K.line, backgroundColor: K.bg }}>
            <Btn label="Your monitor" onPress={() => setBoard(false)} />
          </View>
        ) : null}
        {/* THE LAST FIFTEEN SECONDS: the seconds alone, then the red 3, 2, 1, GO (RaceRoom.tsx). */}
        {quiet && beat === null ? (
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
            <Text style={kmono(12, K.gray, 0.3)}>{wv ? `${wv.test ? "Test" : `Wave ${wv.n}`} · ${(want / 1000).toLocaleString("en-US")}K` : ""}</Text>
            <Text style={{ fontFamily: F.black, fontSize: 180, lineHeight: 190, color: K.ink, fontVariant: ["tabular-nums"] }}>{Math.ceil(toGun)}</Text>
            <Text style={kmono(12, K.gray, 0.3)}>{s.phase === "live" ? (s.demo ? "Demo rower" : s.ergName || "PM5") : "Connect your rower"}</Text>
          </View>
        ) : null}
        {beat !== null ? <GunBeat beat={beat} /> : null}
      </SafeAreaView>
      {ergsOpen && wv ? <RoomErgs wave={wv.n} title={`${wv.test ? "Test" : `Wave ${wv.n}`} · ${wv.format === "double" ? "Doubles" : "Singles"}`} onClose={() => setErgsOpen(false)} /> : null}
      {signup && wv ? (
        <RemoteSignup
          wave={wv.n}
          onClose={() => {
            setSignup(false);
            void remote.reload();
          }}
        />
      ) : null}
      {pick && snap ? <RacerSheet wave={snap.wave} follow={lobby ? (snap as { follow?: string }).follow : undefined} lobbyId={lobby?.id} sim={s.sim ? { start: s.sim.start, speed: s.sim.speed } : null} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={snap.meters} onClose={() => setPick(null)} onPick={setPick} /> : null}
    </Modal>
  );
}

/* THE PM5, IN THE RACE: connect (the monitors found, tapped here), connecting, then on: its name, and
   whether it is set to the race's distance, with SET IT when it is not (owner, 2026-12-15: "the
   write back and the assignment of what I'm doing, like a 5K or a 10K"). The web build has no
   Bluetooth: it shows CONNECT and the error it gets. */
function Pm5Box({ want, lobby, bare, noSet }: { want: number; lobby: boolean; /* At the foot: no box round it. */ bare?: boolean; /* Before OPT IN, which sets it. */ noSet?: boolean }) {
  const s = useRaceLive();
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const wantS = `${want.toLocaleString("en-US")} m`;
  const box = bare ? ({ gap: 10 } as const) : ({ marginTop: 16, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: K.line, backgroundColor: K.card, gap: 10 } as const);
  /* Rowers only (erg/roomErgs.ts isRowErg): a SkiErg or BikeErg in reach is not offered. */
  const found = s.found.filter((d) => isRowErg(d.name));
  if (s.phase === "live") {
    const set = s.targetM === want;
    return (
      <View style={box}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: set ? "#7CE38B" : K.warn }} />
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: K.ink }}>{s.demo ? "Demo" : s.ergName || "PM5"}</Text>
          <Text style={kmono(10, set ? K.ink : K.warn, 0.1)}>{set ? wantS : s.targetM ? `${s.targetM.toLocaleString("en-US")} m` : "Not set"}</Text>
        </View>
        {set || noSet ? null : (
          <Btn
            label={busy ? "Setting" : `Set it to ${wantS}`}
            onPress={() => {
              if (busy || !s.setPiece) return;
              setBusy(true);
              setSaid("");
              s.setPiece(want)
                .then(() => setSaid(""))
                .catch((e) => setSaid(e instanceof Error ? e.message : "Your PM5 didn't take it. Set it on the monitor."))
                .finally(() => setBusy(false));
            }}
          />
        )}
        {said ? <Text style={kmono(10, K.warn, 0.08)}>{said}</Text> : null}
        {lobby && s.setSaid ? <Text style={kmono(10, K.ink, 0.1)}>{s.setSaid}</Text> : null}
      </View>
    );
  }
  if (s.phase === "connecting")
    return (
      <View style={[box, { flexDirection: "row", alignItems: "center" }]}>
        <ActivityIndicator color={K.ink} />
        <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.ink }}>Connecting</Text>
      </View>
    );
  if (s.phase === "scanning")
    return (
      <View style={box}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <ActivityIndicator color={K.ink} />
          <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.ink }}>{found.length ? "Tap your PM5" : "Press Connect on the PM5"}</Text>
        </View>
        {found.map((d) => (
          <Pressable key={d.id} accessibilityRole="button" onPress={() => s.pick?.(d)} style={({ pressed }) => ({ paddingVertical: 12, borderTopWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.bold, fontSize: 17, color: K.ink }}>{d.name}</Text>
          </Pressable>
        ))}
      </View>
    );
  return (
    <View style={box}>
      <Btn label="Connect your rower" onPress={() => s.connect?.()} />
      {s.error2 ? <Text style={kmono(10, K.warn, 0.08)}>{s.error2}</Text> : null}
    </View>
  );
}

/* ONE ROWER IN FULL, LIVE (owner, 2026-12-12: "click on a racer and see special data from them";
   2026-12-13: "Full live chart should come now"; 2026-12-14: "on the spectator screen when you're
   viewing someone who's currently in a race, we should see who they're racing by ... the closest
   person that they're in front of and the closest person that they're behind ... the expected time
   they're going to finish ... relative to my personal best ... my current speed ... I want someone to
   look at the screen and be rooting for this person ... seeing them go fast and seeing them pass
   other people"; "if we don't get heart rate data, let's not show that heart rate thing").
   The whole screen, black, read every two seconds, drawn by the one screen for watching anyone row
   (live/OneRower.tsx, owner 2026-12-15: "we don't have to design like a new UI every time"):
     THE FIGURES   the meters, the piece (the race's distance), FINISH ≈ at the pace now, split, rate,
                   watts, time, heart only with a strap; then the finish against their best.
     WHO'S NEAR    the nearest boat ahead and behind, and the gap in meters and seconds; a pass is
                   said big for four seconds (PASSED AVA K.), with a tap on the phone.
     THE GRAPHS    split, watts, rate and heart drawn as the strokes arrive (the last three minutes,
                   or ALL), the force curve; then stroke length, drive and recovery and peak force over
                   the race. Every stroke the race has (erg/trail.ts); only the strokes after the last
                   one held are asked for. A phone that sends no strokes (before 12-14) has the 100 m
                   trail; none at all, the figures as they are read.
   A made-up rower in the sim gets made-up strokes, so the charts can be tried before anyone rows. */
type BoatLine = { watts?: number; hr?: number | null; curve?: number[]; trail?: number[][]; pid?: string; strokes?: number[][] };
type Boat = LiveBoat & { at: number };
export function RacerSheet({ wave, follow, lobbyId, sim, boat, boats, meters, me, onClose, onPick }: { wave: number; /* The race's follow link (its path): this racer's own is shared off it. */ follow?: string; lobbyId?: string; sim?: { start: number; speed: number } | null; boat: Boat | null; boats: Boat[]; meters: number; me?: string; onClose: () => void; /* Another racer pressed in the race module: they are opened in this one's place. */ onPick?: (k: string) => void }) {
  /* SPECTATING VERSION 1 IS LIVE (owner, 2026-12-16: "All this stuff can go live so far. The telemetry
     stuff, the race stuff"): the monitor view below for everybody; it was ROW Dev's (devFor). */
  const dev = true;
  const [line, setLine] = useState<BoatLine | null>(null);
  /* Every stroke so far, and the piece they belong to. */
  const [strokes, setStrokes] = useState<number[][]>([]);
  const held = useRef<{ pid: string; list: number[][] }>({ pid: "", list: [] });
  const k = boat?.k ?? "";
  useEffect(() => {
    if (!k || (k.startsWith("sim:") && !sim)) return;
    held.current = { pid: "", list: [] };
    setStrokes([]);
    let alive = true;
    const simQ = sim ? `&sim=1&start=${sim.start}&speed=${sim.speed}` : "";
    /* The figures every 2.5 s, the strokes every other read (5 s): each stroke read is a command
       the live store bills (owner, 2026-12-14: "Make both of those cheap fixes"). */
    let reads = 0;
    const read = () => {
      const h = held.current;
      const from = h.list.length ? h.list[h.list.length - 1][0] + 1 : 0;
      const lineOnly = reads++ % 2 === 1 ? "&strokes=0" : "";
      return api<{ ok: boolean; line: BoatLine }>(`${lobbyId ? `/api/row100k/app/lobbies/live?id=${encodeURIComponent(lobbyId)}` : `/api/row100k/raceday2/live?wave=${wave}`}&k=${encodeURIComponent(k)}&from=${from}${lineOnly}${simQ}`)
        .then((r) => {
          if (!alive) return;
          const got = r.line.strokes ?? [];
          const pid = r.line.pid ?? "";
          /* A piece started again starts the charts again. */
          const list = pid !== h.pid ? got : [...h.list, ...got.filter((x) => x[0] >= from)];
          held.current = { pid, list };
          if (got.length || pid !== h.pid) setStrokes(list);
          setLine(r.line);
        })
        .catch(() => null);
    };
    void read();
    const t = setInterval(read, 2500);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [wave, k, lobbyId, sim?.start, sim?.speed]);

  /* Who is near, and the moment they go by someone. */
  const idx = boat ? boats.findIndex((b) => b.k === boat.k) : -1;
  const ahead = idx > 0 ? boats[idx - 1] : null;
  const behind = idx >= 0 && idx < boats.length - 1 ? boats[idx + 1] : null;
  const [passed, setPassed] = useState<{ name: string; at: number } | null>(null);
  const was = useRef<{ idx: number; behind: string } | null>(null);
  /* Another racer opened from the race module is no pass. */
  useEffect(() => {
    was.current = null;
    setPassed(null);
  }, [boat?.k]);
  useEffect(() => {
    if (!boat || idx < 0) return;
    const w = was.current;
    if (w && idx < w.idx && !boat.ended && boat.at > 50 && behind) {
      setPassed({ name: behind.k === me ? "You" : behind.name, at: Date.now() });
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => null);
    }
    was.current = { idx, behind: behind?.k ?? "" };
  }, [idx]);
  useEffect(() => {
    if (!passed) return;
    const t = setTimeout(() => setPassed(null), 4000);
    return () => clearTimeout(t);
  }, [passed]);

  const { width } = useWindowDimensions();
  const readBeats = useBeats(boat ? `race:${wave}:${lobbyId ?? ""}:${boat.k}` : "", boat && boat.at > 0 && !boat.ended ? { t: boat.t, m: boat.at, pace: boat.pace, spm: boat.spm, watts: line?.watts ?? 0, hr: line?.hr ?? 0 } : null);
  if (!boat) return null;
  const proj = projOf(boat, meters);
  const best = secondsOf(boat.best);
  const vsBest = proj && best ? proj - best : null;
  const st = strokes.map(strokeOf);
  const trail = line?.trail ?? [];
  const cw = Math.min(width, 700) - 40;
  const sheetW = Math.min(width, 740) - 4;
  const tint = boat.room ? K.room : K.ink;
  const curves = st.filter((x) => x.curve.length > 2).slice(-6).map((x) => x.curve);
  if (!curves.length && line?.curve && line.curve.length > 2) curves.push(line.curve);
  const fig = (v: string, l: string, color = K.ink, size = 24) => (
    <View style={{ flex: 1 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: size, color, fontVariant: ["tabular-nums"] }}>{v}</Text>
      <Text numberOfLines={1} style={kmono(9)}>{l}</Text>
    </View>
  );
  const avg = boat.m > 0 && boat.t > 0 ? (boat.t / boat.m) * 500 : 0;
  /* The clock run on as the meters are between beats, so the two are of one moment (12-17). */
  const clockT = boat.ended ? boat.t : boat.t + (Math.max(0, boat.at - boat.m) / 500) * boat.pace;
  const speed = boat.pace > 0 ? 500 / boat.pace : 0;
  const near = (b: Boat | null, side: "Ahead" | "Behind") => {
    if (!b) return <View style={{ flex: 1 }} />;
    const m = Math.abs(b.at - boat.at);
    const secs = speed > 0 ? m / speed : 0;
    return (
      <View style={{ flex: 1, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: K.line, backgroundColor: K.card }}>
        <Text style={kmono(9)}>{`${side} · ${ordinal(boats.indexOf(b) + 1)}`}</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: K.ink, marginTop: 4 }}>{b.k === me ? "You" : b.name}</Text>
        <Text style={[kmono(12, K.ink, 0.04), { marginTop: 4, fontVariant: ["tabular-nums"] }]}>{b.ended && boat.ended ? `${b.t > boat.t ? "+" : "−"}${whole(Math.abs(b.t - boat.t))}` : b.ended ? `home ${whole(b.t)}` : `${Math.round(m)} m${secs ? ` · ${secs.toFixed(1)} s` : ""}`}</Text>
      </View>
    );
  };
  /* The gap to a boat near, as the cards say it. */
  const gapOf = (b: Boat) => {
    const m = Math.abs(b.at - boat.at);
    const secs = speed > 0 ? m / speed : 0;
    return b.ended && boat.ended ? `${b.t > boat.t ? "+" : "−"}${whole(Math.abs(b.t - boat.t))}` : b.ended ? `home ${whole(b.t)}` : `${Math.round(m)} m${secs ? ` · ${secs.toFixed(1)} s` : ""}`;
  };
  const strokeCharts = st.length > 1;
  /* The graphs' points: every stroke the race has; else the 100 m trail (a phone before 12-14); else
     the figures as they are read (useBeats above). */
  const beats: Beat[] = st.length > 1 ? st.filter((x) => x.m >= 50).map((x) => ({ t: x.t, m: x.m, pace: x.pace, spm: x.spm, watts: x.watts, hr: x.hr })) : trail.length > 1 ? trail.map((p) => ({ t: p[1], m: p[0], pace: p[2], spm: p[3], watts: p[4], hr: p[5] })) : readBeats;
  /* The first strokes off the line are not the race's pace: the charts start at 50 m. */
  const pts = (f: (x: ReturnType<typeof strokeOf>) => number) => st.filter((x) => x.m >= 50 && f(x) > 0).map((x) => [x.m, f(x)]);
  if (dev) {
    /* SPECTATING, VERSION 1 (owner, 2026-12-15: "unify as much as possible the look between the race
       and a single rower ... the way we have it on the single row is good"): the watch screen's own
       view (live/Monitor.tsx LiveView), in the app's colours, and under it the race module; a racer
       pressed there is opened here in their place. */
    const ink = paperInk();
    const racers: RaceRacer[] = boats.map((b, i) => ({ id: b.k, name: b.name, meters: b.at, place: i + 1, pace: b.pace, done: b.ended, time: b.ended ? b.t : undefined }));
    const deep: Beat[] = st.length > 1 ? st.filter((x) => x.m >= 50).map((x) => ({ t: x.t, m: x.m, pace: x.pace, spm: x.spm, watts: x.watts, hr: x.hr, len: x.lenCm / 100, drive: x.driveCs / 100, rec: x.recCs / 100 })) : beats;
    const recs = st.filter((x) => x.curve.length > 2).map((x) => ({ c: x.curve, t: x.t, m: x.m, n: x.n }));
    if (!recs.length && line?.curve && line.curve.length > 2) recs.push({ c: line.curve, t: NaN, m: NaN, n: 0 });
    /* A SWIPE RIGHT IS BACK TO THE RACE (owner, 2026-12-16; live/SwipeBack.tsx): the sheet is laid over
       the race, so the race shows under it as it goes. */
    return (
      <Modal visible transparent animationType="slide" onRequestClose={onClose}>
        <SwipeBack onGone={onClose} bg={C.paper}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
          <View style={{ height: 54, width: "100%", flexDirection: "row", alignItems: "center", paddingHorizontal: 16 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back to the race" onPress={onClose} hitSlop={12} style={{ width: 72 }}>
              <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.6, color: C.ink }}>← RACE</Text>
            </Pressable>
            <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, alignItems: "center" }}>
              <TelemetryMark k={1.3} style={{ alignSelf: "center" }} />
            </View>
            {/* THIS RACER, SHARED (owner, 2026-12-17: "up on the top right, we should probably have a share
                button, and that shares this specific screen where we're looking at their telemetry"): the
                race's follow page opened on them (row100k/race/[code]?racer=). */}
            <View style={{ flex: 1 }} />
            {follow ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Share ${boat.name}'s telemetry`} onPress={() => void shareLink("", `${SITE}${follow}${follow.includes("?") ? "&" : "?"}racer=${encodeURIComponent(boat.k.replace(/^l:/, ""))}`).catch(() => null)} hitSlop={12} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
                <ShareIcon color={C.ink} size={22} />
              </Pressable>
            ) : null}
          </View>
          <HeldScroll contentContainerStyle={{ paddingBottom: 60 }}>
            <LiveView
              who={
                <View>
                  <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 20, color: C.ink }}>{boat.k === me ? "You" : boat.name}</Text>
                  {boat.room ? <Text style={{ fontFamily: F.mono, fontSize: 12, letterSpacing: 1.2, color: C.gray }}>ROOM</Text> : null}
                </View>
              }
              live={!boat.ended}
              now={{ t: clockT, m: boat.at, pace: boat.pace, avgPace: avg, spm: boat.spm, watts: line?.watts ?? (st.length ? st[st.length - 1].watts : null), hr: line?.hr ?? null, ended: boat.ended }}
              piece={pieceOf(`dist:${meters}`)}
              finish={!boat.ended && proj ? { label: "Finish ≈", value: whole(proj) } : null}
              beats={deep}
              recs={recs}
              ink={ink}
              k={1}
              width={width}
              race={<RaceModule racers={racers} focus={boat.k} you={me} onOpen={onPick} />}
            />
          </HeldScroll>
          {passed ? (
            <View pointerEvents="none" style={{ position: "absolute", left: 16, right: 16, top: "38%", alignItems: "center", paddingVertical: 18, borderRadius: 16, backgroundColor: C.ink }}>
              <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 2, color: C.paper }}>PASSED</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 40, color: C.paper, textTransform: "uppercase", paddingHorizontal: 12 }}>{passed.name}</Text>
            </View>
          ) : null}
        </SafeAreaView>
        </SwipeBack>
      </Modal>
    );
  }
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to the race" onPress={onClose} hitSlop={12}>
            <Text style={kmono(12, K.ink, 0.18)}>← Race</Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          {boat.ended ? <Text style={kmono(10, K.gray)}>Finished</Text> : <Text style={kmono(10, K.warn)}>● Live</Text>}
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60, width: "100%", maxWidth: 740, alignSelf: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 }}>
            <Text style={{ fontFamily: F.black, fontSize: 30, color: K.ink, textTransform: "uppercase", flexShrink: 1 }} numberOfLines={1}>{boat.k === me ? "You" : boat.name}</Text>
            {boat.room ? <Text style={kmono(10, K.room, 0.14)}>Room</Text> : null}
          </View>
          <Text style={[kmono(10), { marginTop: 4 }]}>{`${idx >= 0 ? `${ordinal(idx + 1)} of ${boats.length} · ` : ""}${Math.round(boat.at).toLocaleString("en-US")} of ${meters.toLocaleString("en-US")} m · ${whole(boat.t)}`}</Text>
          {/* The one screen for watching anyone row (live/OneRower.tsx, owner 2026-12-15): the figures, the
              piece and the finish, then their best and the boats either side, then the graphs. The finish
              is the board's own (projOf: the pace now), so it agrees with the order and with the best. */}
          <View style={{ marginHorizontal: -18 }}>
            <OneRower
              now={{ t: clockT, m: boat.at, pace: boat.pace, avgPace: avg, spm: boat.spm, watts: line?.watts ?? (st.length ? st[st.length - 1].watts : null), hr: line?.hr ?? null, ended: boat.ended }}
              piece={pieceOf(`dist:${meters}`)}
              finish={!boat.ended && proj ? { label: "Finish ≈", value: whole(proj) } : null}
              beats={beats}
              curves={curves}
              ink={RACE_INK}
              k={1}
              width={sheetW}
              cols={sheetW >= 700 ? 3 : 2}
              /* ROW Dev's five looks (live/Looks.tsx, 12-15): the race look's head, and every stroke's curve to scrub. */
              race={idx >= 0 ? { place: idx + 1, of: boats.length, ahead: ahead ? { name: ahead.k === me ? "You" : ahead.name, gap: gapOf(ahead) } : null, behind: behind ? { name: behind.k === me ? "You" : behind.name, gap: gapOf(behind) } : null, best: vsBest === null ? null : { label: `vs best ${boat.best}`, value: Math.round(Math.abs(vsBest)) === 0 ? "Even" : `${vsBest < 0 ? "−" : "+"}${whole(Math.abs(vsBest))}` } } : null}
              curveLog={st.filter((x) => x.curve.length > 2).map((x) => ({ c: x.curve, t: x.t, m: x.m, n: x.n }))}
              extra={
                <View style={{ paddingHorizontal: 18 }}>
                  <View style={{ flexDirection: "row", marginTop: 6, gap: 12 }}>
                    {/* The finish is in the figures above (FINISH ≈); here only the time once home. */}
                    {boat.ended ? fig(whole(boat.t), "Time", K.ink, 30) : null}
                    {fig(vsBest === null ? "—" : Math.round(Math.abs(vsBest)) === 0 ? "Even" : `${vsBest < 0 ? "−" : "+"}${whole(Math.abs(vsBest))}`, best ? `vs best ${boat.best}` : "No best yet", vsBest !== null && vsBest <= 0 ? "#7CE38B" : K.ink, 30)}
                  </View>
                  {ahead || behind ? (
                    <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
                      {near(ahead, "Ahead")}
                      {near(behind, "Behind")}
                    </View>
                  ) : null}
                </View>
              }
            >
              <View style={{ paddingHorizontal: 18 }}>
                {!beats.length && !curves.length ? <Text style={{ fontFamily: F.sans, fontSize: 14, color: K.gray, marginTop: 22 }}>{k.startsWith("sim:") && !sim ? "A made-up boat has no strokes." : boat.at > 0 ? "The charts fill in stroke by stroke." : "The charts start at the gun."}</Text> : null}
                {strokeCharts ? (
                  <>
                    <ChartHead title="Stroke length" value={st[st.length - 1].lenCm ? `${(st[st.length - 1].lenCm / 100).toFixed(2)} m` : ""} />
                    <Spark pts={pts((x) => x.lenCm / 100)} w={cw} h={90} tint={tint} meters={meters} fmt={(v) => v.toFixed(2)} />
                    <ChartHead title="Drive · recovery" value={st[st.length - 1].driveCs ? `${(st[st.length - 1].driveCs / 100).toFixed(2)} · ${(st[st.length - 1].recCs / 100).toFixed(2)} s` : ""} />
                    <Spark pts={pts((x) => x.recCs / 100)} pts2={pts((x) => x.driveCs / 100)} w={cw} h={90} tint={tint} meters={meters} fmt={(v) => v.toFixed(2)} />
                    <ChartHead title="Peak force" value="" />
                    <Spark pts={pts((x) => x.peak)} w={cw} h={90} tint={tint} meters={meters} fmt={(v) => String(Math.round(v))} />
                    <Text style={[kmono(9, K.dim), { marginTop: 18 }]}>{`${st.length} strokes`}</Text>
                  </>
                ) : null}
              </View>
            </OneRower>
          </View>
        </ScrollView>
        {passed ? (
          <View pointerEvents="none" style={{ position: "absolute", left: 16, right: 16, top: "38%", alignItems: "center", paddingVertical: 18, borderRadius: 16, backgroundColor: K.ink }}>
            <Text style={kmono(11, K.bg, 0.2)}>Passed</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 40, color: K.bg, textTransform: "uppercase", paddingHorizontal: 12 }}>{passed.name}</Text>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

function ChartHead({ title, value }: { title: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", marginTop: 26, marginBottom: 8, borderTopWidth: 1, borderColor: K.line, paddingTop: 12 }}>
      <Text style={[kmono(10, K.ink), { flex: 1 }]}>{title}</Text>
      {value ? <Text style={{ fontFamily: F.bold, fontSize: 15, color: K.ink, fontVariant: ["tabular-nums"] }}>{value}</Text> : null}
    </View>
  );
}

/* A figure over the meters rowed: the race's whole distance across, so the line grows to the right
   as they go; the high and low at the left; the average, dashed, where there is one. Pace reads
   faster up (invert). */
function Spark({ pts, pts2, w, h, tint, meters, invert, fmt, avg }: { pts: number[][]; /* A second line, fainter (drive under recovery). */ pts2?: number[][]; w: number; h: number; tint: string; meters: number; invert?: boolean; fmt: (v: number) => string; avg?: number }) {
  if (pts.length < 2) return <Text style={{ fontFamily: F.sans, fontSize: 13, color: K.gray }}>Not yet.</Text>;
  const ys = [...pts, ...(pts2 ?? [])].map((p) => p[1]);
  let lo = Math.min(...ys);
  let hi = Math.max(...ys);
  /* A flat line sits in the middle, not on a floor: the least span is a tenth of the figure. */
  const least = Math.max(Math.abs(hi) * 0.1, 0.01);
  if (hi - lo < least) {
    const mid = (hi + lo) / 2;
    hi = mid + least / 2;
    lo = mid - least / 2;
  }
  const pad = (hi - lo) * 0.1;
  lo -= pad;
  hi += pad;
  const L = 44;
  const pw = w - L;
  const x = (m: number) => L + (Math.min(meters, m) / Math.max(1, meters)) * pw;
  const y = (v: number) => {
    const u = (v - lo) / (hi - lo);
    return 4 + (invert ? u : 1 - u) * (h - 8);
  };
  const last = pts[pts.length - 1];
  return (
    <Svg width={w} height={h + 14}>
      <Line x1={L} y1={h} x2={w} y2={h} stroke={K.line} strokeWidth={1} />
      {avg ? <Line x1={L} y1={y(avg)} x2={w} y2={y(avg)} stroke={K.gray} strokeWidth={1} strokeDasharray="4 4" /> : null}
      <SvgText x={0} y={invert ? h - 2 : 12} fill={K.gray} fontSize={10} fontFamily={F.mono}>{fmt(hi)}</SvgText>
      <SvgText x={0} y={invert ? 12 : h - 2} fill={K.gray} fontSize={10} fontFamily={F.mono}>{fmt(lo)}</SvgText>
      {pts2 && pts2.length > 1 ? <Polyline points={pts2.map((p) => `${x(p[0])},${y(p[1])}`).join(" ")} fill="none" stroke={tint} strokeOpacity={0.45} strokeWidth={2} strokeLinejoin="round" /> : null}
      <Polyline points={pts.map((p) => `${x(p[0])},${y(p[1])}`).join(" ")} fill="none" stroke={tint} strokeWidth={pts.length > 200 ? 1.5 : 2.5} strokeLinejoin="round" />
      <Circle cx={x(last[0])} cy={y(last[1])} r={4} fill={tint} />
      <SvgText x={L} y={h + 12} fill={K.dim} fontSize={9} fontFamily={F.mono}>0</SvgText>
      <SvgText x={w} y={h + 12} fill={K.dim} fontSize={9} fontFamily={F.mono} textAnchor="end">{`${meters.toLocaleString("en-US")} m`}</SvgText>
    </Svg>
  );
}

function Btn({ label, onPress, ghost }: { label: string; onPress: () => void; ghost?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 54, borderRadius: 14, backgroundColor: ghost ? "transparent" : K.ink, borderWidth: 1, borderColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 18, color: ghost ? K.ink : K.bg, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1, height: 34, borderRadius: 9, borderWidth: 1, borderColor: on ? K.ink : K.line, backgroundColor: on ? K.ink : "transparent", alignItems: "center", justifyContent: "center" }}>
      <Text style={kmono(10, on ? K.bg : K.ink, 0.08)}>{label}</Text>
    </Pressable>
  );
}

/* ---------------------------------------------------------------- remote sign-up */

/* RACE FROM ANYWHERE (owner, 2026-12-11: "a way for people to sign up for them to race online ...
 * I don't need to assign a wave time ... they can pick which one they want to go to, or both ...
 * let's have it be 5Ks"). Name, email, women or men, and the waves: one or more. */
/* `wave`: opened from that wave's OPT IN (12-15): its kind and that wave picked to start. */
export function RemoteSignup({ onClose, wave: from }: { onClose: () => void; wave?: number }) {
  const { data, reload } = useLoad(() => api<RemoteState>(REMOTE), [], REMOTE);
  /* The signed-in rower's own details to start from (owner, 2026-12-12: "We can bring the auto fill
     back if they are signed in"): the race day sign-up's prefill, empty when signed out. */
  /* The division to start from: the race day sign-up's prefill (their profile), when signed in. */
  const rd = useLoad(() => api<{ signedIn?: boolean; prefill?: { name: string; email: string; gender: string } }>(RD_PATH), [], RD_PATH);
  const pre = rd.data?.signedIn ? rd.data.prefill : undefined;
  const [gender, setGender] = useState<string | null>(null);
  const [waves, setWaves] = useState<number[] | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [team, setTeam] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const [race, setRace] = useState(false);
  const mine = data?.mine ?? null;
  /* WHO THEY RACE AS IS THEIR ACCOUNT (owner, 2026-12-14: "the name and email should actually be
     auto filled (they dont need to and cant change it b/c to opt in they need an account"): shown,
     not typed. A double names its team and picks men's, women's or mixed ("we dont need the
     partners first and last, just the team name and maybe a mens/womens/mixed selection"). */
  const me = data?.me ?? (mine ? { name: mine.name, email: mine.email } : null);
  const fromW = from ? data?.waves.find((x) => x.n === from && !x.test) : undefined;
  const k = kind ?? fromW?.format ?? mine?.kind ?? "single";
  const sameKind = (mine?.kind ?? "single") === k;
  const g = gender ?? (sameKind ? mine?.gender : undefined) ?? (k === "single" ? pre?.gender : "") ?? "";
  const tn = team ?? mine?.team ?? "";
  const w = (waves ?? (fromW ? [...new Set([...(mine?.kind === fromW.format ? mine.waves : []), fromW.n])] : mine?.waves) ?? []).filter((n) => data?.waves.find((x) => x.n === n && !x.test)?.format === k);
  const send = async (body: Record<string, unknown>) => {
    setBusy(true);
    setBad("");
    try {
      await api<RemoteState>(REMOTE, { body });
      await reload();
      setGender(null);
      setWaves(null);
      setKind(null);
      setTeam(null);
    } catch (err) {
      setBad(err instanceof Error ? err.message : "That didn't save.");
    }
    setBusy(false);
  };
  const input = { height: 50, borderRadius: 12, borderWidth: 1, borderColor: K.line, backgroundColor: K.card, color: K.ink, paddingHorizontal: 14, fontFamily: F.sans, fontSize: 16 } as const;
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent={false}>
      {/* Their next wave: its race room, as every race opens (12-17), else the wave's own screen. */}
      {race ? (
        (() => {
          const x = data?.waves.find((y) => mine?.waves.includes(y.n) && !y.past) ?? data?.waves.find((y) => mine?.waves.includes(y.n));
          return x?.lobby ? <RaceLive onClose={() => setRace(false)} lobby={{ id: x.lobby, title: `Race day 2 · Wave ${x.n} · ${x.format === "double" ? "Doubles" : "Singles"}`, meters: data?.meters ?? 5000, startsAt: x.at }} /> : <RaceLive onClose={() => setRace(false)} wave={mine?.waves[0]} />;
        })()
      ) : null}
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22, color: K.ink }}>×</Text>
          </Pressable>
          <Wordmark cap={18} markColor="#2b9ad6" color={K.ink} />
          <View style={{ width: 44 }} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 40 }}>
          <Text style={[kmono(12), { marginTop: 20 }]}>Race day 2 · remote</Text>
          <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 42, color: K.ink, textTransform: "uppercase", marginTop: 12 }}>{mine ? "You're racing remote." : "Race from anywhere."}</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: K.gray, marginTop: 12 }}>Row a 5K on your own erg at the same time as a wave, and race the room live.</Text>
          {!data ? (
            <ActivityIndicator color={K.ink} style={{ marginTop: 30 }} />
          ) : (
            <View style={{ gap: 12, marginTop: 22 }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Chip label="Singles" on={k === "single"} onPress={() => setKind("single")} />
                <Chip label="Doubles" on={k === "double"} onPress={() => setKind("double")} />
              </View>
              <Text style={{ fontFamily: F.sans, fontSize: 14, color: K.gray }}>{k === "double" ? "Two of you on one erg, taking turns." : "Just you."}</Text>
              {/* EITHER WAVE OR BOTH, TICKED (owner, 2026-12-16 night: "REMOTE can join either wave or both:
                  checkboxes, not a radio; then opt in"). Each wave of the kind a box of its own; OPT IN
                  saves the ones ticked. In person is as it was (a wave is given later). */}
              <Text style={kmono(11)}>Your waves</Text>
              {(() => {
                const mineW = mine?.waves ?? [];
                const ofKind = data.waves.filter((x) => x.format === k && !x.test);
                return ofKind.map((x) => {
                  const on = w.includes(x.n);
                  const off = x.full && !mineW.includes(x.n);
                  return (
                    <Pressable key={x.n} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: off }} disabled={off} onPress={() => setWaves(on ? w.filter((n) => n !== x.n) : [...w, x.n].sort())} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: on ? K.ink : K.line, backgroundColor: K.card, opacity: off ? 0.4 : 1 }}>
                      <View style={{ width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: K.ink, backgroundColor: on ? K.ink : "transparent", alignItems: "center", justifyContent: "center" }}>
                        {on ? <Text style={{ fontFamily: F.black, fontSize: 16, lineHeight: 18, color: K.bg }}>✓</Text> : null}
                      </View>
                      <Text style={{ flex: 1, fontFamily: F.black, fontSize: 15, color: K.ink, textTransform: "uppercase" }}>{`Wave ${x.n}`}</Text>
                      <Text style={kmono(10, K.gray, 0.1)}>{off ? (x.past ? "Gone" : "Full") : (() => { const here = new Date(x.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); return here === x.time ? x.time : `${x.time} · ${here} your time`; })()}</Text>
                    </Pressable>
                  );
                });
              })()}
              <Text style={[kmono(11), { marginTop: 8 }]}>{k === "double" ? "Your team" : "You"}</Text>
              {me ? (
                <View style={{ paddingVertical: 4 }}>
                  <Text style={{ fontFamily: F.black, fontSize: 18, color: K.ink }}>{me.name}</Text>
                  <Text style={{ fontFamily: F.sans, fontSize: 14, color: K.gray, marginTop: 2 }}>{me.email}</Text>
                </View>
              ) : null}
              {k === "double" ? (
                <TextInput accessibilityLabel="Team name" value={tn} onChangeText={(t) => setTeam(t.slice(0, 40))} placeholder="Team name" placeholderTextColor={K.dim} autoCorrect={false} autoComplete="off" textContentType="none" style={input} />
              ) : null}
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(k === "double"
                  ? [
                      ["M", "Men's"],
                      ["F", "Women's"],
                      ["X", "Mixed"],
                    ]
                  : [
                      ["F", "Women"],
                      ["M", "Men"],
                    ]
                ).map(([v, l]) => (
                  <Chip key={v} label={l} on={g === v} onPress={() => setGender(v)} />
                ))}
              </View>
              {bad ? <Text style={[kmono(11, K.warn, 0.08), { textAlign: "center" }]}>{bad}</Text> : null}
              <Btn label={busy ? "Saving" : mine ? "Save changes" : "Opt in"} onPress={() => void send({ action: "enter", kind: k, gender: g, team: tn, waves: w })} />
              {mine ? <Btn label="See the race" ghost onPress={() => setRace(true)} /> : null}
              {mine ? (
                <Pressable onPress={() => void send({ action: "withdraw" })} hitSlop={8} style={{ alignItems: "center", paddingVertical: 10 }}>
                  <Text style={[kmono(11, K.gray, 0.1), { textDecorationLine: "underline" }]}>Withdraw</Text>
                </Pressable>
              ) : null}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
