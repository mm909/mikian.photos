import { RaceField, RacePace, type Near } from "../live/RacerPages";
import { GapBook } from "../live/raceGap";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Modal, Pressable, SafeAreaView, ScrollView, StatusBar, Text, View, useWindowDimensions } from "react-native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Haptics from "expo-haptics";
import { SITE, api } from "../api";
import { copyLink } from "../files";
import { C, F } from "../theme";
import { useSession } from "../session";
import { turnFree } from "../orient";
import { carried, setEarly, setLobby, setRacing, setRoomMonitor, setWatching, useErgNow, useRaceLive, type LiveBoat, type LiveSnap } from "../erg/raceDayLive";
import { holdTouches, useLoad, useModalHold } from "../ui";
import type { TelemetryDoc } from "../pm5/session";
import { RaceMonitor } from "./RowScreen";
import { RacerSheet } from "./RaceLive";
import { RaceSpectate } from "./RaceSpectate";
import { RaceSettings, type RaceExtra } from "./RaceDirector";
import { ProfileScreen } from "./Profile";
import { toLog } from "../toLog";
import { LOBBIES_PATH, youIn, type LobbyList } from "./Lobbies";
import { SwipeBack } from "../live/SwipeBack";
import { raceBarKick } from "../live/RaceBar";
import { armRace, syncRace, useRoom } from "../erg/roomErgs";
import { hereOf } from "./RoomErgs";
import { EndSheet } from "./EndRow";
import { raceWords, raceUnder, raceWorkout, wonOnMeters, type RaceWorkout } from "../erg/raceWorkout";
import { monitorMatches, pieceKey } from "../erg/workout";

/* THE RACE ROOM: ONE SCREEN FOR A RACE (owner, 2026-12-15: "I feel like there are several screens that
 * look almost the same, that have almost the same functionality, that we should try to reduce for just
 * the purpose of being able to debug / test them ... I just kind of want to opt in and have this screen
 * be the only screen that we care about"). A race tapped anywhere (the events tab, + › Races, a code)
 * opens this, full screen; nothing else opens a race. White on black, as races are (2026-12-13).
 *
 *   BEFORE THE GUN  the race, the start time plain, the time to it, and who is in with their best at
 *                   the distance (a name tapped is their profile). At the foot, never over the list:
 *                   CONNECT YOUR ROWER first when no PM5 is on, connected right here; then OPT IN,
 *                   which puts them in and writes the distance to the PM5 (erg/workout.ts, the
 *                   write-back). Opting in closes 30 s before the gun (lobbies.ts OPT_CLOSE_MS).
 *   THE ROOM        opted in, the phone is in the race: the screen stays on, it may turn on its side
 *                   (it sits on the rower). × LOWERS THE ROOM (owner, 2026-12-16: "X just lowers the
 *                   room; keep browsing; the bar brings it back"): the rower stays in, the race bar
 *                   (live/RaceBar.tsx) brings it back, and thirty seconds out it comes back by itself.
 *                   OPT OUT is its own button. The share is in its own header: COPY THE FOLLOW LINK.
 *   THE START       fifteen seconds out the room goes quiet, the seconds alone; then 3, 2, 1, GO in red.
 *   RACING          the monitor the rower rows with (RowScreen.tsx RaceMonitor, "I like what we
 *                   currently have"): PACE, the boats either side in seconds over their figures; RACE,
 *                   the field (live/RacerPages.tsx, 12-16). ← BACK asks OPT OUT (Log or Discard);
 *                   home, it is the field (RaceSpectate) and the results.
 *   WATCHING        not in it: the same room before the gun, then the field (RaceSpectate.tsx).
 *   THE END         the site calls it (lobbies.ts judge: all home, everyone connected home, or the time
 *                   limit) and keeps the board; RESULTS, places, DNF under them.
 *
 * 12-16c (owner, 2026-12-16, of Fig 101-115):
 *   A PUSHED SCREEN  "slide in from the RIGHT, swipe to go back (not from the bottom)": live/SwipeBack.tsx,
 *                   × slides it out the same way. A race opened from the room (the overlap's banner) is
 *                   pushed over it; × or a swipe is back to the first.
 *   NO SEARCH        "Entering a room not connected: don't start searching for the PM5": a look for PM5s
 *                   the room did not start (the + screen's, under it) is not shown; CONNECT starts one.
 *   OPT IN FIRST     "OPT IN WITHOUT A ROWER CONNECTED must work (race day: opt in now, show up and
 *                   connect later; a row at night). Connected by the start or you don't race." OPT IN
 *                   with no PM5; connected later, the race's piece goes to the PM5 by itself.
 *   THE LOCKOUT      fifteen seconds before the gun (lobbies.ts LOCKOUT_MS: the room goes quiet then, and
 *                   the piece has ten seconds to go and be read back before the last five). A minute
 *                   out, not connected: the box, the seconds to the lockout in red, CONNECT and OPT OUT.
 *                   At the lockout, still not connected: out, watching (the site drops them too, so a
 *                   remote rower who never opened the app is out as well).
 *   ONE AT A TIME    another race this rower is in on the water then: no OPT IN; "You're in LUNCH 5K at
 *                   3:50 · 5,000 m", a banner that opens it, where they can opt out. The site refuses
 *                   the join too (lobbies.ts clashFor). */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", red: "#ff3b30", green: "#7CE38B", warn: "#ff8a80", room: "#2b9ad6" };
const kmono = (size: number, color = K.gray, track = 0.14) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
const PATH = "/api/row100k/app/lobbies";
const ORIENT = ["portrait", "landscape-left", "landscape-right"] as ("portrait" | "landscape-left" | "landscape-right")[];

const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}` : `${m}:${String(v % 60).padStart(2, "0")}`;
};
const toGo = (s: number) => {
  const v = Math.max(0, Math.ceil(s));
  const d = Math.floor(v / 86400);
  const h = Math.floor((v % 86400) / 3600);
  const m = Math.floor((v % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}:${String(v % 60).padStart(2, "0")}`;
};
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
/* THE DISTANCE IN METERS (owner, 2026-12-15, after the gym: "say 1,000 M not 1K, larger"). */
const dist = (m: number) => `${m.toLocaleString("en-US")} m`;
const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

type Joined = { name: string; numStr: string; me: boolean; num?: number; best?: string | null; /* On an erg on a phone (lobbies.ts ergsOf, 12-16c). */ erg?: { n: number; by: string; here: boolean; from: "remote" | "added" } | null };
/* `early`: seconds this rower's PM5 was running before the gun (lobbies.ts boardOf). */
type ResultRow = { k: string; name: string; place: number | null; t: number | null; m: number; status: "finished" | "dnf"; early?: number };
type End = { at: number; why: "all" | "connected" | "time" | "empty" | "left"; cap: number; board?: ResultRow[] };
type Info = { lobby: { id: string; title: string; startsAt: number; meters: number; mine: "host" | "joined" | "invited" | null; joined: Joined[]; state: string; private: boolean; code?: string; end?: End | null; board?: ResultRow[]; dropped?: boolean; /* The race's piece (12-16c): a distance, a time or intervals. */ workout?: RaceWorkout | null }; follow: string; screen?: { tv: string; overlay: string } };
type RoomSnap = LiveSnap & RaceExtra & { end?: End | null; optCloseAt?: number; lockoutAt?: number; capAt?: number };
type Boat = LiveBoat & { at: number };

/* `meters` and `startsAt` from the card that opened it (owner, 2026-12-16: "the values kind of defaulted
   at a 5K and then got filled in at 1K"): the race's own distance from the first frame, never a 5K
   stand-in; nothing at all until it is known. `optIn`: OPT IN pressed on a card with a PM5 on (the
   races page), done as the room opens. */
type RoomOpen = { id: string; title: string; meters?: number; startsAt?: number; optIn?: boolean; workout?: RaceWorkout | null };
/* THE ROOM, AND A RACE OPENED FROM IT (the overlap's banner, 12-16c): pushed over it, × back to it. */
export function RaceRoom({ lobby, onClose }: { lobby: RoomOpen; onClose: () => void }) {
  const [stack, setStack] = useState<RoomOpen[]>([lobby]);
  useEffect(() => setStack([lobby]), [lobby.id]);
  const top = stack[stack.length - 1] ?? lobby;
  return <Room key={top.id} lobby={top} pushed={stack.length > 1} onClose={() => (stack.length > 1 ? setStack(stack.slice(0, -1)) : onClose())} onGo={(r) => setStack([...stack.filter((x) => x.id !== r.id), r])} />;
}
/* THE LOCKOUT AND THE WARNING (12-16c): out at fifteen seconds if not connected (lobbies.ts LOCKOUT_MS),
   told a minute before the gun. */
const LOCKOUT_MS = 15_000;
const WARN_S = 60;

function Room({ lobby, onClose, onGo, pushed }: { lobby: RoomOpen; onClose: () => void; onGo: (r: RoomOpen) => void; pushed: boolean }) {
  const s = useRaceLive();
  const erg = useErgNow();
  const { me } = useSession();
  const admin = !!me.isAdmin;
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const [info, setInfo] = useState<Info | null>(null);
  const [bad, setBad] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  const [share, setShare] = useState(false);
  const [profile, setProfile] = useState<number | null>(null);
  /* THE RACE'S SETTINGS, its director's (owner, 2026-12-16: "The managing of who's on what rower and
     connecting the 10 rowers ... should be on a separate screen from what I'm looking at ... I want to
     see exactly what the users are seeing"): off the watching screen, a page of its own. */
  const [settings, setSettings] = useState(false);
  /* CONNECT pressed in this room (12-16c): only then is a look for PM5s shown here. */
  const [asked, setAsked] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  /* ← RACE from the monitor: the field, until YOUR MONITOR. */
  const [board, setBoard] = useState(false);
  /* OPT OUT mid-race (owner, 2026-12-15: "an explicit Opt out → then log or discard?"): the sheet,
     and once out, the room is a watcher's. */
  const [leaving, setLeaving] = useState(false);
  const [out, setOut] = useState(false);
  const [outSaid, setOutSaid] = useState("");
  const [, tick] = useState(0);
  /* THE ROOM HOLDS ITS TOUCHES (the dead buttons in the gym, 2026-12-15): every Modal in the app counts
     itself here and its first view stops the touch (ui.tsx holdTouches), so the app's own swipes
     behind it (the tabs, the edge a page is dragged back by, App.tsx) never take a finger that is on
     the race. The room did neither. */
  useModalHold();
  /* This rower's other races, for an overlap (owner, 2026-12-16: "Can opt into many races; can't race
     two at once (2:00 and 2:30 overlap must be clear)"). */
  const lists = useLoad(() => api<LobbyList>(LOBBIES_PATH), [lobby.id], LOBBIES_PATH);

  const read = () => {
    const at = Date.now();
    return api<Info>(`${PATH}?id=${encodeURIComponent(lobby.id)}`)
      .then((r) => (setInfo(r), setBad(""), syncRace(lobby.id, hereOf(r.lobby.joined), at)))
      .catch((e) => setBad(e instanceof Error ? e.message : "No connection."));
  };
  useEffect(() => {
    void read();
    setLobby(lobby.id);
    setWatching(true);
    return () => {
      setWatching(false);
      setRacing(false);
      setRoomMonitor(false);
      setLobby(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lobby.id]);
  /* The clock a fifth of a second before the gun (the countdown), a second after: the monitor keeps
     its own, and drawing the whole room five times a second under it was work for nothing. */
  const [tickMs, setTickMs] = useState(200);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), tickMs);
    return () => clearInterval(t);
  }, [tickMs]);

  const snap = s.snap && s.lobby === lobby.id ? (s.snap as RoomSnap) : null;
  const L = info?.lobby ?? null;
  const siteNow = Date.now() + s.skew;
  const gun = snap?.startsAt ?? L?.startsAt ?? lobby.startsAt ?? 0;
  /* 0 until the race says (no 5K stand-in, 12-16). */
  const meters = snap?.meters ?? L?.meters ?? lobby.meters ?? 0;
  /* THE RACE'S PIECE, NOT ONLY A DISTANCE (12-16c, erg/raceWorkout.ts): what goes to the PM5 and is read
     back, and what the room says ("20 min", "8 × 500 m"). A race by the clock is won on meters. */
  const piece: RaceWorkout = raceWorkout({ meters, workout: L?.workout ?? lobby.workout ?? null });
  const byClock = wonOnMeters({ meters, workout: piece });
  const pieceWords = meters ? raceWords({ meters, workout: piece }) : "";
  const pieceUnder = raceUnder({ meters, workout: piece });
  /* The PM5 on the race's piece, by its own word (its general status; erg/workout.ts monitorMatches),
     else, a distance, by the meters it is set to. */
  const pieceOn = (() => {
    if (!erg || erg.phase !== "live") return false;
    if (erg.demo) return true;
    const sd = erg.said();
    if (sd) return monitorMatches(piece, sd.type, sd.duration, sd.durationType);
    return piece.kind === "distance" && erg.live.targetM === piece.meters;
  })();
  const toGun = gun ? (gun - siteNow) / 1000 : Infinity;
  const optCloseAt = snap?.optCloseAt ?? gun - 30_000;
  /* Not until the race is read: no gun yet is not "closed" (12-16c: the room opens before the read). */
  const closed = !!gun && siteNow >= optCloseAt;
  const lockoutAt = snap?.lockoutAt ?? gun - LOCKOUT_MS;
  const toLockout = gun ? (lockoutAt - siteNow) / 1000 : Infinity;
  /* In it: joined, or its director still in (a director may opt out of racing and still direct, 12-16b;
     not in it unless they opt in, 12-16c). */
  const inRace = !out && !!L && youIn(L);
  /* ON AN ERG ON SOMEONE'S PHONE (12-16c): that phone races for them; theirs does not, and needs no PM5. */
  /* On an erg on THIS phone too (12-17): the site's live read says nothing of it, and the room warned a
     director who had put himself on erg 1 that he was not connected, then put him out at the lockout. */
  const myErg = L?.joined.find((j) => j.me)?.erg ?? null;
  const seat: { erg: number; by?: string } | null = snap?.seated ?? (inRace && myErg ? { erg: myErg.n, by: myErg.here ? undefined : myErg.by } : null);
  const seated = !!seat;
  const needsPm5 = inRace && !seated;
  const ergOn = erg?.phase === "live";
  const demo = !!erg?.demo;
  const end: End | null = snap?.end ?? L?.end ?? null;
  const phase: "pre" | "live" | "done" = !gun || toGun > 0 ? "pre" : end ? "done" : "live";
  /* AN OVERLAP (owner, 2026-12-16: "can't race two at once"): another race this rower is in that would
     still be on the water (at 2:30 /500 m) when this one starts, or the other way round (lobbies.ts
     raceEstMs, clashFor: the same rule). */
  const est = (m: number) => Math.max(5 * 60_000, (m / 500) * 150_000);
  const clash = gun ? (lists.data?.mine ?? []).find((r) => r.id !== lobby.id && r.state !== "done" && youIn(r) && r.startsAt < gun + est(meters) && gun < r.startsAt + est(r.meters)) : undefined;
  useEffect(() => {
    setTickMs(phase === "pre" ? 200 : 1000);
  }, [phase]);

  /* The list a second or so off the lists' read, five seconds before the gun, fifteen after. */
  useEffect(() => {
    const t = setInterval(() => void read(), phase === "pre" ? 5000 : 15_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, lobby.id]);

  /* RACING: in the race with a PM5 on (not the demo, which nobody else sees) is racing; the race's
     word goes out a stroke at a time (erg/raceDayLive.ts), before the gun too, so the room sees who is
     connected. */
  const racing = inRace && ergOn && !demo && !end && !seated;
  useEffect(() => {
    if (s.racing !== racing) setRacing(racing);
  }, [racing, s.racing]);

  /* THE BOATS, each carried on at its pace between reads; the rower's own off their PM5, which is
     fresher than the race's word about them. */
  const since = (Date.now() - s.got) / 1000;
  const boats: Boat[] = (snap?.boats ?? []).map((b) => ({ ...b, at: carried(b, since, meters) }));
  /* From the gun, at nothing rowed too: the place and OPT OUT are on the monitor before the first stroke. */
  if (needsPm5 && ergOn && erg && toGun <= 0 && snap?.me) {
    const v = erg.live;
    const mine: Boat = { k: snap.me, name: me.me?.displayName ?? "You", room: false, m: v.meters, t: v.elapsedS, spm: v.spm, pace: v.pace, ended: v.ended || (!byClock && v.meters >= meters), age: 0, at: byClock ? v.meters : Math.min(meters, v.meters) };
    const i = boats.findIndex((b) => b.k === snap.me);
    if (i >= 0) boats[i] = mine;
    else boats.push(mine);
  }
  boats.sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.at - a.at));
  const meIdx = snap?.me ? boats.findIndex((b) => b.k === snap.me) : -1;
  /* EVERY BOAT'S METERS AS THEY ARE DRAWN, for the gaps in seconds (live/raceGap.ts). */
  const gaps = useRef(new GapBook());
  if (toGun <= 0 && boats.length) gaps.current.note(boats, Date.now());

  /* AN EARLY START IS NOT A DQ (owner, 2026-12-15: "note it on results ('started 2 s early')"): the
     PM5's clock at the gun is how early it went; it goes with this rower's lines (erg/raceDayLive.ts)
     and the race keeps it on the results (lobbies.ts boardOf). The meters stand. */
  const earlyAt = useRef<string | null>(null);
  if (earlyAt.current !== lobby.id && needsPm5 && ergOn && erg && !demo && gun && toGun <= 0 && toGun > -5) {
    earlyAt.current = lobby.id;
    const e = erg.live.meters > 0 ? erg.live.elapsedS + toGun : 0;
    setEarly(e >= 1 ? Math.round(e * 10) / 10 : 0);
  }

  /* THE MONITOR, for the racer once the gun has gone, until they ask for the field or the race is
     over and their piece with it. */
  const myDone = !!erg && (erg.live.ended || (!byClock && erg.live.meters >= meters));
  const showMonitor = needsPm5 && ergOn && !!erg && phase !== "pre" && !board && !(phase === "done" && (myDone || erg.live.meters < 1));
  useEffect(() => {
    setRoomMonitor(showMonitor);
  }, [showMonitor]);

  /* THE ROOM: opted in, the screen stays on and the phone may turn (it sits on the rower). */
  const room = inRace && phase !== "done";
  useEffect(() => {
    if (!room) return;
    void activateKeepAwakeAsync("race-room").catch(() => null);
    const free = turnFree();
    return () => {
      void deactivateKeepAwake("race-room").catch(() => null);
      free();
    };
  }, [room]);

  /* A DEMO ROWER waits for the gun, then rows (the app's demo row: the web build and a phone with no PM5). */
  const goneDemo = useRef(false);
  useEffect(() => {
    const ctl = erg?.demoCtl;
    if (!ctl) return;
    if (toGun > 0 && ctl.speed !== 0) ctl.setSpeed(0);
    if (toGun <= 0 && !goneDemo.current && phase !== "done") {
      goneDemo.current = true;
      ctl.setSpeed(1);
    }
  });

  /* THE START (owner, 2026-12-15: "at 15 seconds, maybe the UI starts disappearing ... a clear like red
     1, 2, 3 go"): the room fades to the seconds for whoever is in it; 3, 2, 1, GO in red for everyone. */
  const quiet = inRace && toGun > 0 && toGun <= 15;
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: quiet ? 0 : 1, duration: quiet ? 900 : 200, useNativeDriver: false }).start();
  }, [quiet, fade]);
  const beat = gun && toGun > 0 && toGun <= 3 ? Math.ceil(toGun) : gun && toGun <= 0 && toGun > -1.5 ? 0 : null;
  const lastBeat = useRef<number | null>(null);
  useEffect(() => {
    if (beat === lastBeat.current) return;
    lastBeat.current = beat;
    if (beat !== null) void Haptics.impactAsync(beat === 0 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => null);
  }, [beat]);

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    setSaid("");
    try {
      await api(PATH, { body: { id: lobby.id, ...body } });
      await read();
      return true;
    } catch (e) {
      setSaid(e instanceof Error ? e.message : "That didn't work.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  /* OPT IN: in the race, and the race's distance written to the PM5 (the write-back, 12-14). */
  const optIn = async () => {
    if (!(await act({ action: "join" }))) return;
    raceBarKick();
    if (erg && ergOn && !demo && !pieceOn && s.setPiece) await s.setPiece(piece).catch(() => setSaid("Your PM5 didn't take it. Set it on the monitor."));
  };
  /* OPT IN FROM THE CARD (the races page): once the race is read, opting in still open; a PM5 on or
     not (12-16c: "OPT IN WITHOUT A ROWER CONNECTED must work"). */
  const autoIn = useRef(!!lobby.optIn);
  useEffect(() => {
    if (!autoIn.current || !L || busy) return;
    if (inRace || closed || clash) {
      autoIn.current = false;
      return;
    }
    autoIn.current = false;
    void optIn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L, ergOn, inRace, closed]);
  /* CONNECTED AFTER OPTING IN (12-16c): the race's piece goes to the PM5 by itself, once a connection,
     while there is time to read it back (not in the last five seconds). */
  const autoSet = useRef("");
  useEffect(() => {
    if (!needsPm5 || !ergOn || demo || !erg || !meters || !s.setPiece || toGun <= 5 || phase !== "pre") return;
    const k = `${lobby.id}|${erg.name}|${pieceKey(piece)}`;
    if (pieceOn || autoSet.current === k) return;
    autoSet.current = k;
    void s.setPiece(piece).catch(() => setSaid("Your PM5 didn't take it. Set it on the monitor."));
  });
  /* THE LOCKOUT (12-16c: "not connected by then → automatically opted out → spectator"): out, once,
     and the room is a watcher's. The site puts them out too (lobbies.ts dropAtLockout). */
  const [lockedOut, setLockedOut] = useState(false);
  useEffect(() => {
    if (lockedOut || !needsPm5 || ergOn || toLockout > 0 || toGun <= -5 || !gun) return;
    setLockedOut(true);
    setOut(true);
    void api(PATH, { body: { id: lobby.id, action: "leave" } }).then(() => (raceBarKick(), read()), () => null);
  });
  const setIt = () => {
    if (!s.setPiece) return;
    setBusy(true);
    s.setPiece(piece)
      .catch(() => setSaid("Your PM5 didn't take it. Set it on the monitor."))
      .finally(() => setBusy(false));
  };
  /* × LOWERS THE ROOM (owner, 2026-12-16: "'Tap again to leave' reads like opting out. X just lowers
     the room"): still in the race; the race bar brings it back. A racer on the water looking at the
     field goes back to their monitor instead: the room is where their PM5 races. */
  const close = () => {
    if (needsPm5 && ergOn && phase === "live" && board) return setBoard(false);
    raceBarKick();
    /* Out the way it came, to the right (12-16c). */
    if (slideOut.current) slideOut.current();
    else onClose();
  };
  const slideOut = useRef<(() => void) | null>(null);
  /* Slid in once; back from the monitor, it is just there. */
  const entered = useRef(false);
  const enter = !entered.current;
  entered.current = true;
  const gone = () => {
    raceBarKick();
    onClose();
  };
  /* OPT OUT, before the gun: its own button (12-16b). */
  const optOutNow = async () => {
    if (await act({ action: "leave" })) raceBarKick();
  };

  /* A NAME TAPPED IS THEIR PROFILE (owner, 2026-12-15: "tap people in the lobby → their profile"); a
     made-up rower of a simulation has none, and opens their racer view instead. */
  const pickRower = (j: Joined) => {
    if (j.num !== undefined && j.num !== null) return setProfile(j.num);
    const b = boats.find((x) => x.name === j.name);
    if (b) setPick(b.k);
  };
  /* OPT OUT, then LOG or DISCARD. LOG keeps the row as far as the last stroke, not to the press: the
     PM5's clock runs on after a rower stops, and a row logged at the press would carry that wait. */
  const optOut = async (keep: boolean) => {
    if (!erg) return;
    setBusy(true);
    setOutSaid("");
    try {
      if (keep) {
        if (erg.demo) await erg.logNow();
        else {
          const doc = erg.doc();
          if (!doc) throw new Error("Too short to log.");
          await api("/api/row100k/app/erg", { body: { doc: cutAtStop(doc), log: {} } });
        }
      }
      /* DISCARD LANDS ON THE LOG SCREEN (owner, 2026-12-16, the bug: "← Back → Discard ... landed on a
         live view ... nobody on the water yet · 0 racing"): the piece dropped and the PM5 kept, as a
         discarded row's are (RowScreen lobby), out of the race, the room shut, the log in front. */
      if (!keep) {
        if (erg.demo && !erg.dummy) erg.discard();
        else erg.drop();
        setRacing(false);
        if (L && youIn(L)) void api(PATH, { body: { id: lobby.id, action: "leave" } }).catch(() => null);
        onClose();
        toLog();
        return;
      }
      erg.discard();
      setLeaving(false);
      setOut(true);
      setRacing(false);
      /* Out of the race, its director too (owner, 2026-12-16: "A race whose rowers all left should go
         away"): the site ends a race nobody is in any more (lobbies.ts judge, "left"). */
      if (L?.mine === "joined" || L?.mine === "host") void api(PATH, { body: { id: lobby.id, action: "leave" } }).then(read, () => null);
    } catch (e) {
      setOutSaid(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  };
  const director = !!snap?.director || L?.mine === "host";
  const title = L?.title ?? lobby.title;
  /* THE ERGS ON THIS PHONE keep the race's piece with the race's gun as it is now (a start moved in
     CHANGE): erg/roomErgs.ts keepSet. */
  const ergRoom = useRoom();
  useEffect(() => {
    if (ergRoom.race?.id === lobby.id && meters && gun) armRace(piece, gun);
    // The piece by its key: a new object every draw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ergRoom.race?.id, lobby.id, meters, gun, pieceKey(piece)]);

  /* ---- the racer's monitor ---- */
  /* THE RACER'S PAGES (owner, 2026-12-16; live/RacerPages.tsx): PACE, the place said once on this
     rower's own line with the boats either side in seconds, over their own figures; RACE, the field
     with the gap in seconds. No OPT OUT on either: ← BACK asks it (Log or Discard), as the pause
     page's LOG and DISCARD do; home, ← BACK is the results. */
  if (showMonitor && erg) {
    const meB = meIdx >= 0 ? boats[meIdx] : null;
    const field: Near[] = meB ? boats.map((b, j) => ({ id: b.k, name: b.k === snap?.me ? "You" : b.name, place: j + 1, done: !!b.ended, gap: b.k === meB.k ? 0 : gaps.current.steady(b.k, gaps.current.gap(meB, b, meters, erg.live.avgPace), Date.now()) })) : [];
    const back = () => (myDone ? setBoard(true) : setLeaving(true));
    return (
      <Modal visible animationType="none" presentationStyle="fullScreen" supportedOrientations={ORIENT} onRequestClose={back}>
        <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: C.paper }}>
          <RaceMonitor
            erg={erg}
            badge=""
            pace={<RacePace live={erg.live} field={field} me={snap?.me} onOpen={setPick} />}
            onBack={back}
            onDone={() => setBoard(true)}
            /* Mid-race the pause page's LOG and DISCARD are the opt out; home, the row logs as any row. */
            onLog={myDone ? undefined : () => setLeaving(true)}
            onDrop={myDone ? undefined : () => setLeaving(true)}
            page={<RaceField field={field} me={snap?.me} title={title} meters={meters} avg={erg.live.avgPace} pace={erg.live.pace} onOpen={setPick} />}
          />
          {beat === 0 ? <Beat beat={0} /> : null}
          {pick && snap ? <RacerSheet wave={snap.wave} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} onPick={setPick} /> : null}
          {/* OPT OUT (12-16b): the END sheet, sliding up; a tap off it is back to racing (no Keep racing). */}
          {leaving ? <EndSheet eyebrow="Opt out" meters={Math.floor(erg.live.meters)} seconds={erg.live.elapsedS} busy={busy} said={outSaid} onLog={() => void optOut(true)} onDiscard={() => void optOut(false)} onKeep={() => (setLeaving(false), setOutSaid(""))} /> : null}
        </SafeAreaView>
      </Modal>
    );
  }

  /* ---- who is in, before the gun ---- */
  const onWater = new Set(boats.map((b) => b.name));
  /* THE SITE'S LIST AND NOTHING ELSE (12-17): the button reads it too (youIn). A boat heard from a minute ago
     was added to it, so a rower just taken off an erg, or just opted out, was still in over an OPT IN. */
  const joined: Joined[] = [...(L?.joined ?? [])];
  const secs = (v?: string | null) => (v ? v.split(":").map(Number).reduce((a, x) => a * 60 + x, 0) : Infinity);
  joined.sort((a, b) => (a.me !== b.me ? (a.me ? -1 : 1) : secs(a.best) - secs(b.best)));
  const connectedMe = inRace && ergOn;

  const head = (
    <View style={{ height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={inRace ? "Lower the race room" : "Close"} onPress={close} hitSlop={10} style={{ minWidth: 44, height: 44, justifyContent: "center", paddingHorizontal: 6 }}>
        <Text style={{ fontSize: 24, color: K.ink }}>×</Text>
      </Pressable>
      <Text style={kmono(10, phase === "live" ? K.red : K.gray, 0.2)}>{phase === "live" ? "● Live" : phase === "done" ? "Finished" : inRace ? "You're in" : ""}</Text>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        {/* SETTINGS: the race's own page; the director's, and (12-16c, "Any user may add ergs to their phone
            for a race") anyone in the race, for the ergs on their phone. */}
        {director || inRace ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Race settings" onPress={() => setSettings(true)} hitSlop={10} style={({ pressed }) => ({ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: K.line, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Text style={kmono(10, K.ink, 0.12)}>Settings</Text>
          </Pressable>
        ) : null}
        {/* THE SHARE, where the bell is on the app's other screens (owner, 2026-12-15). */}
        <Pressable accessibilityRole="button" accessibilityLabel="Share this race" onPress={() => setShare(true)} hitSlop={10} style={({ pressed }) => ({ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: K.ink, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Text style={kmono(10, K.ink, 0.12)}>Share</Text>
        </Pressable>
      </View>
    </View>
  );

  const titleBlock = (
    <View>
      {/* The distance, big; a code only on a private race (owner, 2026-12-15: "show a code only on a
          private lobby"). */}
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <Text style={{ fontFamily: F.black, fontSize: 34, lineHeight: 38, color: K.ink, textTransform: "uppercase", fontVariant: ["tabular-nums"] }}>{pieceWords || " "}</Text>
        {pieceUnder ? <Text style={kmono(11, K.ink)}>{pieceUnder}</Text> : null}
        {L?.private ? <Text style={kmono(11)}>Private</Text> : null}
      </View>
      <Text numberOfLines={2} style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: K.ink, textTransform: "uppercase", marginTop: 2 }}>{title}</Text>
      {/* The erg the director put this rower on; the rest of the director's bar is in SETTINGS (12-16). */}
      {seat ? <Text style={[kmono(10, "#2b9ad6", 0.12), { marginTop: 8 }]}>{`You're on erg ${seat.erg}${seat.by ? ` · ${seat.by}'s phone` : ""}`}</Text> : null}
    </View>
  );

  /* THE RACE'S SETTINGS (RaceDirector.tsx RaceSettings): over the room, the room's own. */
  const settingsEl = settings && L ? (
    <RaceSettings
      race={{ id: lobby.id, title, startsAt: gun, meters, private: L.private, code: L.code, state: L.state, workout: piece, director, follow: snap?.follow ?? info?.follow, screen: info?.screen }}
      onChanged={() => void read()}
      onCancelled={() => (setSettings(false), onClose())}
      onClose={() => setSettings(false)}
    />
  ) : null;

  /* ---- after the gun: the field, then the results ---- */
  if (phase !== "pre") {
    const home = boats.filter((b) => b.ended).length;
    const res: ResultRow[] = end?.board ?? L?.board ?? [];
    return (
      <Modal visible transparent animationType="none" supportedOrientations={ORIENT} onRequestClose={close}>
        <StatusBar barStyle="light-content" />
        <SwipeBack enter={enter} goRef={slideOut} onGone={gone} bg={K.bg}>
        <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: K.bg }}>
          {head}
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, width: "100%", maxWidth: 760, alignSelf: "center" }}>
            {out && lockedOut && phase === "live" ? <Text style={[kmono(10, K.warn, 0.1), { marginTop: 6 }]}>Not connected in time · watching</Text> : null}
            {/* While it is on: no title, distance or start line (12-16b: "cut"); the course says the distance. */}
            {phase === "done" ? titleBlock : null}
            {phase !== "done" && seat ? <Text style={[kmono(10, "#2b9ad6", 0.12), { marginTop: 6 }]}>{`You're on erg ${seat.erg}`}</Text> : null}
            {phase === "done" ? (
              <Results res={res} end={end} me={snap?.me} meters={meters} byClock={byClock} onPick={(k) => (boats.some((b) => b.k === k) ? setPick(k) : null)} />
            ) : (
              <>
                {/* WHAT A WATCHER READS FIRST (owner, 2026-12-16: "Test singles is not the most important
                    thing. Same with test wave and what time we started. The most important thing is who is
                    leading and how far ahead are they, and what's their expected finish time"). */}
                {/* 12-16b: the leader, the clock and the counts are the course graphic (RaceSpectate); the
                    seconds ahead are the field's GAP. No LeaderHead, no race-clock line. */}
                {boats.length ? (
                  <RaceSpectate boats={boats} meters={meters} me={snap?.me} width={Math.min(width, 760)} lead={10} all={all} onAll={() => setAll(!all)} onPick={setPick} clock={-toGun} />
                ) : (
                  <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, marginTop: 24 }}>{s.error || "Nobody on the water yet."}</Text>
                )}
              </>
            )}
          </ScrollView>
          {needsPm5 && ergOn && board && phase === "live" ? (
            <View style={{ padding: 16, borderTopWidth: 1, borderColor: K.line, backgroundColor: K.bg }}>
              <Big label="Monitor" onPress={() => setBoard(false)} />
            </View>
          ) : null}
          {beat !== null ? <Beat beat={beat} /> : null}
        </SafeAreaView>
        </SwipeBack>
        {pick && snap ? <RacerSheet wave={snap.wave} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} onPick={setPick} /> : null}
        {share ? <ShareSheet code={snap?.code ?? L?.code} follow={snap?.follow ?? info?.follow} onClose={() => setShare(false)} /> : null}
        {settingsEl}
      </Modal>
    );
  }

  /* ---- before the gun: the lobby ---- */
  /* THE ORDER (owner, 2026-12-16, Fig 28: "1 the clock (starts in), 2 distance, 3 title, 4 who's in";
     nothing twice): the time to the gun, biggest; the clock time only when the title does not say it. */
  const titled = !!gun && title.toLowerCase().includes(clock(gun).toLowerCase());
  const clockBlock = (
    <View style={{ marginBottom: 14 }}>
      <Text style={kmono(11)}>{gun && !titled ? `Starts in · ${clock(gun)}` : "Starts in"}</Text>
      <Text style={{ fontFamily: F.black, fontSize: wide ? 72 : 92, lineHeight: wide ? 78 : 98, color: K.ink, fontVariant: ["tabular-nums"] }}>{gun ? toGo(toGun) : " "}</Text>
    </View>
  );
  const listHead = (
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 22, marginBottom: 8 }}>
      <Text style={kmono(10)}>Racers · best</Text>
      <Text style={kmono(11, K.ink, 0.12)}>{`${joined.length} in`}</Text>
    </View>
  );

  const list = (
    <View style={{ borderTopWidth: 1, borderColor: K.line }}>
      {!info && !bad ? <ActivityIndicator color={K.ink} style={{ marginTop: 24 }} /> : null}
      {joined.map((j, i) => {
        const on = onWater.has(j.name) || (j.me && connectedMe);
        /* ANY ROW, THEIR OWN TOO, IS THEIR PROFILE (owner, 2026-12-16: "Tap any row (incl. himself) →
           profile"); their name, not "You". */
        const can = (j.num !== undefined && j.num !== null) || boats.some((b) => b.name === j.name);
        return (
          <Pressable key={`${j.name}-${i}`} accessibilityRole={can ? "button" : undefined} accessibilityLabel={can ? `${j.name}. Their profile.` : undefined} disabled={!can} onPress={() => pickRower(j)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 54, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: K.line, backgroundColor: pressed ? "#161616" : j.me ? "#111a22" : "transparent" })}>
            {/* A dot: their PM5 is on and talking to the race. */}
            <View style={{ width: 8, height: 8, borderRadius: 4, marginRight: 12, backgroundColor: on ? K.green : K.line }} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: j.me ? F.black : F.bold, fontSize: 17, color: K.ink }}>{j.name}</Text>
              {/* WHOSE PHONE (owner, 2026-12-16: "see which rowers are on my phone vs someone else's"): an erg
                  on this phone, an erg on someone's; nothing is their own phone. */}
              {j.erg ? <Text numberOfLines={1} style={[kmono(9.5, K.room, 0.1), { marginTop: 2 }]}>{`Erg ${j.erg.n} · ${j.erg.here ? "this phone" : `${j.erg.by}'s phone`}`}</Text> : null}
            </View>
            <Text style={[kmono(12, j.best ? K.ink : K.dim, 0.04), { fontVariant: ["tabular-nums"] }]}>{j.best ?? "—"}</Text>
            {can ? <Text style={[kmono(14, K.dim, 0), { marginLeft: 10 }]}>›</Text> : null}
          </Pressable>
        );
      })}
      {info && !joined.length ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, paddingVertical: 18, paddingHorizontal: 16 }}>Nobody yet.</Text> : null}
    </View>
  );

  /* THE FOOT: never over the list (owner, 2026-12-15: "this opt-in button that's above my navigation
     here, and then I've got a bunch of text behind it"). Connect first, then opt in.
     CONNECTED, SAID PLAINLY (owner, 2026-12-16: "Where does 'rower connected' show?"; "Disconnect the
     rower also reachable here"): the PM5's name, CONNECTED, whether it is set to the race, and
     DISCONNECT. The distance is said once, at the top: here only a wrong one. */
  const isSet = pieceOn;
  const pm5Line = ergOn && erg ? (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: K.green }} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: K.ink }}>{demo ? "Demo rower" : erg.name || "PM5"}</Text>
        <Text style={[kmono(10, isSet ? K.green : K.warn, 0.1), { marginTop: 2 }]}>{isSet ? "Connected · set" : piece.kind === "distance" && erg.live.targetM ? `Connected · set to ${erg.live.targetM.toLocaleString("en-US")} m` : "Connected · not set"}</Text>
      </View>
      <Small label="Disconnect" onPress={() => erg.discard()} />
    </View>
  ) : null;
  /* A LOOK THE ROOM STARTED (12-16c: "Entering a room not connected: don't start searching for the
     PM5"): the + screen under the room may be looking; the room shows CONNECT until it is pressed here. */
  const looking = asked && s.phase === "scanning";
  const startLook = () => {
    setAsked(true);
    if (s.phase !== "scanning" && s.phase !== "connecting") s.connect?.();
  };
  const connect = (
    <View style={{ gap: 10 }}>
      {looking ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <ActivityIndicator color={K.ink} />
            <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.ink }}>{s.found.length ? "Tap your PM5" : "Press Connect on the PM5"}</Text>
          </View>
          {s.found.map((d) => (
            <Pressable key={d.id} accessibilityRole="button" onPress={() => s.pick?.(d)} style={({ pressed }) => ({ paddingVertical: 12, borderTopWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ fontFamily: F.bold, fontSize: 17, color: K.ink }}>{d.name}</Text>
            </Pressable>
          ))}
        </>
      ) : s.phase === "connecting" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <ActivityIndicator color={K.ink} />
          <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.ink }}>Connecting</Text>
        </View>
      ) : (
        <Big label="Connect your rower" ghost={!inRace && !closed && !clash} onPress={startLook} />
      )}
      {s.error2 ? <Text style={kmono(10, K.warn, 0.06)}>{s.error2}</Text> : null}
      {/* THE DEMO ROWER (ROW Dev): the app's demo row, held at the line until the gun. */}
      {admin && erg && s.phase !== "live" ? <Small label="Demo rower" onPress={() => (s.phase !== "idle" ? erg.discard() : null, erg.startDemo(meters, 1))} center /> : null}
    </View>
  );
  /* NOT CONNECTED, A MINUTE OUT (owner, 2026-12-16, 12-16c: "Not-connected warning: when (1 min out?).
     Show the countdown timer in red in the not-connected box. Two actions: CONNECT or OPT OUT"): the
     seconds are to the lockout, when they are out (fifteen seconds before the gun). */
  const warning = needsPm5 && !ergOn && toGun <= WARN_S && toLockout > 0;
  const warn = warning ? (
    <View style={{ borderWidth: 2, borderColor: K.red, borderRadius: 16, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.black, fontSize: 24, lineHeight: 27, color: K.red, textTransform: "uppercase" }}>{"Not\nconnected"}</Text>
          <Text style={[kmono(10, K.ink, 0.1), { marginTop: 4 }]}>Out in</Text>
        </View>
        <Text accessibilityLabel={`${Math.ceil(toLockout)} seconds`} style={{ fontFamily: F.black, fontSize: 50, lineHeight: 54, color: K.red, fontVariant: ["tabular-nums"] }}>{whole(Math.ceil(toLockout))}</Text>
      </View>
      {looking || s.phase === "connecting" ? connect : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        {looking || s.phase === "connecting" ? null : <Big label="Connect" onPress={startLook} flex />}
        <Big label={busy ? "Opting out" : "Opt out"} ghost flex onPress={() => void optOutNow()} />
      </View>
    </View>
  ) : null;
  /* ONE RACE AT A TIME (owner, 2026-12-16, 12-16c: "Overlap: DON'T allow the opt-in. Say: you're already
     in <race> at 3:50 · 5K — a banner that opens that race, where you can opt out"): the banner, in
     place of OPT IN; pressed, that race's room over this one. */
  const clashLine = clash ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`You're in ${clash.title}. Open it.`} onPress={() => onGo({ id: clash.id, title: clash.title, meters: clash.meters, startsAt: clash.startsAt })} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: K.warn, backgroundColor: pressed ? "#1a0f0e" : "transparent" })}>
      <View style={{ flex: 1 }}>
        <Text style={kmono(10, K.warn, 0.12)}>You're in</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 17, color: K.ink, textTransform: "uppercase", marginTop: 2 }}>{clash.title}</Text>
        <Text style={[kmono(11, K.ink, 0.08), { marginTop: 2 }]}>{`${clock(clash.startsAt)} · ${raceWords(clash)}`}</Text>
      </View>
      <Text style={{ fontFamily: F.black, fontSize: 22, color: K.ink }}>›</Text>
    </Pressable>
  ) : null;
  const foot = (
    <View style={{ gap: 12 }}>
      {inRace && warn ? (
        warn
      ) : inRace ? (
        <>
          {/* On an erg on someone's phone: that phone has it; nothing to connect here. */}
          {seated ? null : ergOn ? pm5Line : connect}
          {needsPm5 && ergOn && !demo && erg && !pieceOn ? <Big label={busy ? "Setting" : `Set it to ${pieceWords}`} onPress={setIt} /> : null}
          {quiet ? null : clashLine}
          {/* OPT OUT, ITS OWN BUTTON (owner, 2026-12-16: "Opt out = its own explicit button"). Not in the
              last fifteen seconds. */}
          {toGun > 0 && !quiet ? <Small label={busy ? "Opting out" : "Opt out"} onPress={() => void optOutNow()} wide /> : null}
        </>
      ) : !L ? (
        /* Until the race is read: nothing to press yet (12-16c, the room opens before the read). */
        <ActivityIndicator color={K.ink} />
      ) : closed ? (
        /* Said as the owner put it (2026-12-16): "the race is about to start, opting in has closed". Put
           out at the lockout, not connected: said so (12-16c). */
        <Text style={[kmono(11, lockedOut || L?.dropped ? K.warn : K.gray, 0.12), { textAlign: "center", paddingVertical: 6, lineHeight: 18 }]}>{lockedOut || L?.dropped ? "Not connected in time.\nYou're watching." : "The race is about to start.\nOpting in has closed."}</Text>
      ) : clash ? (
        /* In another race then: no OPT IN, the banner to it (12-16c). */
        clashLine
      ) : (
        <>
          {ergOn ? pm5Line : null}
          {/* OPT IN, CONNECTED OR NOT (12-16c: "OPT IN WITHOUT A ROWER CONNECTED must work"). */}
          <Big label={busy ? "Opting in" : "Opt in"} onPress={() => void optIn()} />
          {ergOn ? null : connect}
        </>
      )}
      {said ? <Text style={kmono(10, K.warn, 0.06)}>{said}</Text> : null}
      {bad && !info ? <Text style={kmono(10, K.warn, 0.06)}>{bad}</Text> : null}
    </View>
  );
  /* The foot fades with the room in the last fifteen seconds: everyone still in is connected by then
     (the lockout, 12-16c). */
  const footFade = fade;

  return (
    <Modal visible transparent animationType="none" supportedOrientations={ORIENT} onRequestClose={close}>
      <StatusBar barStyle="light-content" />
      <SwipeBack enter={enter} goRef={slideOut} onGone={gone} bg={K.bg}>
      <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: K.bg }}>
        <Animated.View style={{ opacity: fade }}>{head}</Animated.View>
        {wide ? (
          <Animated.View style={{ flex: 1, flexDirection: "row", gap: 24, paddingHorizontal: 24, opacity: fade }}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }}>
              {clockBlock}
              {titleBlock}
              <View style={{ marginTop: 16 }}>{foot}</View>
            </ScrollView>
            <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ paddingBottom: 16 }}>
              {listHead}
              {list}
            </ScrollView>
          </Animated.View>
        ) : (
          <>
            <Animated.View style={{ flex: 1, opacity: fade }}>
              <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}>
                {clockBlock}
                {titleBlock}
                {listHead}
                {list}
              </ScrollView>
            </Animated.View>
            <Animated.View style={{ opacity: footFade, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 20, borderTopWidth: 1, borderColor: K.line, backgroundColor: K.bg }}>{foot}</Animated.View>
          </>
        )}
        {/* THE LAST FIFTEEN SECONDS: the seconds alone, then the red 3, 2, 1. */}
        {quiet && beat === null ? (
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
            <Text style={kmono(12, K.gray, 0.3)}>{`${title} · ${pieceWords}`}</Text>
            <Text style={{ fontFamily: F.black, fontSize: wide ? 150 : 180, lineHeight: wide ? 160 : 190, color: K.ink, fontVariant: ["tabular-nums"] }}>{Math.ceil(toGun)}</Text>
            {ergOn && !seated ? <Text style={kmono(12, K.gray, 0.3)}>{demo ? "Demo rower" : erg?.name || "PM5"}</Text> : seated ? <Text style={kmono(12, "#2b9ad6", 0.3)}>{`Erg ${seat?.erg ?? ""}`}</Text> : null}
          </View>
        ) : null}
        {beat !== null ? <Beat beat={beat} /> : null}
      </SafeAreaView>
      </SwipeBack>
      {pick && snap ? <RacerSheet wave={snap.wave} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} onPick={setPick} /> : null}
      {share ? <ShareSheet code={snap?.code ?? L?.code} follow={snap?.follow ?? info?.follow} onClose={() => setShare(false)} /> : null}
      {settingsEl}
      {profile !== null ? (
        <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setProfile(null)}>
          <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: C.paper }}>
            <Pressable accessibilityRole="button" onPress={() => setProfile(null)} hitSlop={10} style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2.2, color: C.ink }}>← RACE</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <ProfileScreen num={profile} />
            </View>
          </SafeAreaView>
        </Modal>
      ) : null}
    </Modal>
  );
}

/* 3, 2, 1, GO, in red, over everything (owner, 2026-12-15: "a clear like red 1, 2, 3 go"). */
export function Beat({ beat }: { beat: number }) {
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: beat === 0 ? "rgba(0,0,0,0.35)" : "#000" }}>
      <Text style={{ fontFamily: F.black, fontSize: beat === 0 ? 150 : 220, lineHeight: beat === 0 ? 160 : 230, color: K.red, textShadowColor: "#000", textShadowRadius: 12 }}>{beat === 0 ? "GO" : beat}</Text>
    </View>
  );
}

function Big({ label, onPress, ghost, flex }: { label: string; onPress: () => void; /* Second to another big one: an outline. */ ghost?: boolean; flex?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 54, borderRadius: 14, borderWidth: ghost ? 1.5 : 0, borderColor: K.ink, backgroundColor: ghost ? "transparent" : K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1, ...(flex ? { flex: 1 } : {}) })}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 18, color: ghost ? K.ink : K.bg, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
}

/* THE ROW TO THE LAST STROKE: what was recorded after the meters stopped (the PM5's clock running on
   while the rower sat) is left off, and the time is the moment the meters stopped. */
export function cutAtStop(doc: TelemetryDoc): TelemetryDoc {
  const last = doc.strokes[doc.strokes.length - 1];
  let far = last?.distanceTenths ?? 0;
  for (const x of doc.samples) far = Math.max(far, x.distanceTenths);
  /* The first moment at the last meters (half a meter for the flywheel's coast), or the last stroke. */
  const still = doc.samples.find((x) => x.distanceTenths >= far - 5);
  const stopH = Math.max(last?.elapsedHundredths ?? 0, still?.elapsedHundredths ?? 0);
  if (!stopH) return doc;
  const upTo = <T extends { elapsedHundredths: number }>(xs: T[]) => xs.filter((x) => x.elapsedHundredths <= stopH);
  const strokes = upTo(doc.strokes);
  const meters = Math.floor(far / 10);
  const tenths = Math.round(stopH / 10);
  const lastN = strokes[strokes.length - 1]?.n ?? Infinity;
  return {
    ...doc,
    endedAt: new Date(Date.parse(doc.startedAt) + stopH * 10).toISOString(),
    totals: { ...doc.totals, meters, tenths, strokes: strokes.length, avgPaceTenths: meters > 0 ? Math.round(tenths / (meters / 500)) : null },
    strokes,
    samples: upTo(doc.samples),
    forceCurves: doc.forceCurves.filter((c) => c.n <= lastN),
    summary: { s39: null, s3a: null, s3c: null },
  };
}

/* THE RESULTS (owner, 2026-12-15: "when does a race end ... a screen where we can see"): places, the
   time, DNF under them with the meters they had; why it ended in one line. */
function Results({ res, end, me, meters, byClock, onPick }: { res: ResultRow[]; end: End | null; me?: string; meters: number; /* A race by the clock: placed on meters, each said in meters (12-16c). */ byClock?: boolean; onPick: (k: string) => void }) {
  const why = !end ? "" : end.why === "all" ? "Everyone home" : end.why === "connected" ? "Everyone connected home" : end.why === "time" ? `Time limit ${whole(end.cap / 1000)}` : end.why === "left" ? "Everyone left" : "Nobody rowed";
  const dnf = res.filter((r) => r.status === "dnf").length;
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={{ fontFamily: F.black, fontSize: 30, color: K.ink, textTransform: "uppercase" }}>Results</Text>
      <Text style={[kmono(10), { marginTop: 4 }]}>{[why, `${res.length - dnf} home`, dnf ? `${dnf} DNF` : ""].filter(Boolean).join(" · ")}</Text>
      <View style={{ marginTop: 12, borderTopWidth: 1, borderColor: K.line }}>
        {res.map((r) => {
          const self = r.k === me;
          return (
            <Pressable key={r.k} accessibilityRole="button" onPress={() => onPick(r.k)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 50, borderBottomWidth: 1, borderColor: K.line, backgroundColor: pressed ? "#161616" : self ? "#111a22" : "transparent" })}>
              <Text style={{ width: 40, fontFamily: F.black, fontSize: r.place && r.place <= 3 ? 20 : 16, color: r.place ? K.ink : K.dim, fontVariant: ["tabular-nums"] }}>{r.place ?? "—"}</Text>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontFamily: self ? F.black : F.bold, fontSize: 16, color: K.ink, textTransform: self ? "uppercase" : "none" }}>{self ? "You" : r.name}</Text>
                {/* AN EARLY START, SAID, NOT A DQ (owner, 2026-12-15). */}
                {r.early ? <Text style={[kmono(9.5, K.warn, 0.1), { marginTop: 2 }]}>{`Started ${Math.round(r.early)} s early`}</Text> : null}
              </View>
              <Text style={[kmono(13, r.status === "dnf" ? K.gray : K.ink, 0.02), { fontVariant: ["tabular-nums"] }]}>{r.status === "dnf" ? `DNF · ${r.m.toLocaleString("en-US")} m` : byClock ? `${r.m.toLocaleString("en-US")} m` : whole(r.t ?? 0)}</Text>
            </Pressable>
          );
        })}
        {!res.length ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, paddingVertical: 18 }}>Nobody finished.</Text> : null}
      </View>
    </View>
  );
}

/* THE SHARE (owner, 2026-12-16: "most people copy a link to send. Simplify to copying the follow link
   (watch online or get the app); the code can live in share. No TV/stream on the share menu (keep them
   in settings)"). One button: COPY THE FOLLOW LINK, which opens the race to watch on the web or to get
   the app; the race's code beside the word SHARE. Copied, never the phone's share sheet over this one
   (the freeze, 12-16: see the Fix before this). */
function ShareSheet({ code, follow, onClose }: { code?: string; follow?: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  useModalHold();
  const copy = () => {
    if (!follow) return;
    void copyLink(`${SITE}${follow}`).then(() => (setCopied(true), setTimeout(() => setCopied(false), 2000)));
  };
  return (
    <Modal visible transparent animationType="slide" supportedOrientations={ORIENT} onRequestClose={onClose}>
      <View {...holdTouches} style={{ flex: 1 }}>
        <Pressable accessibilityLabel="Close" style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} onPress={onClose} />
        <View style={{ backgroundColor: "#0b0b0b", borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: K.line, padding: 22, paddingBottom: 40 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
            <Text style={{ fontFamily: F.black, fontSize: 24, color: K.ink, textTransform: "uppercase" }}>Share</Text>
            {code ? <Text style={kmono(12, K.ink, 0.24)}>{`Code ${code}`}</Text> : null}
          </View>
          {follow ? (
            <>
              <Pressable accessibilityRole="button" onPress={copy} style={({ pressed }) => ({ marginTop: 18, height: 60, borderRadius: 14, backgroundColor: copied ? K.green : K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
                <Text style={{ fontFamily: F.black, fontSize: 19, color: K.bg, textTransform: "uppercase" }}>{copied ? "Copied" : "Copy the follow link"}</Text>
              </Pressable>
              <Text style={[kmono(10, K.gray, 0.1), { marginTop: 10, textAlign: "center" }]}>Watch on the web, or get the app</Text>
            </>
          ) : (
            <ActivityIndicator color={K.ink} style={{ marginTop: 20 }} />
          )}
        </View>
      </View>
    </Modal>
  );
}

/* A SMALL BUTTON, NOT A LINK (owner, 2026-12-16: "a button, not a text link. Prefer buttons over text
   links generally"). `wide`: the foot's full width. */
function Small({ label, onPress, wide, center }: { label: string; onPress: () => void; wide?: boolean; center?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => ({ height: 40, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1, borderColor: "#5c5c5c", alignItems: "center", justifyContent: "center", alignSelf: wide ? "stretch" : center ? "center" : "auto", opacity: pressed ? 0.6 : 1 })}>
      <Text style={kmono(11, K.ink, 0.12)}>{label}</Text>
    </Pressable>
  );
}
