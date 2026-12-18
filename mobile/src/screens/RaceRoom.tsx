import { RaceField, RacePace, type Near } from "../live/RacerPages";
import { GapBook } from "../live/raceGap";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Keyboard, Modal, Pressable, ScrollView, StatusBar, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "../safe";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Haptics from "expo-haptics";
import { ApiError, api } from "../api";
import { C, F } from "../theme";
import { useSession } from "../session";
import { turnFree } from "../orient";
import { carried, setEarly, setLobby, setRacing, setRoomMonitor, setWatching, useErgNow, useRaceLive, type LiveBoat, type LiveSnap } from "../erg/raceDayLive";
import { holdTouches, useModalHold } from "../ui";
import type { TelemetryDoc } from "../pm5/session";
import { RaceMonitor } from "./RowScreen";
import { RacerSheet } from "./RaceLive";
import { RaceSpectate } from "./RaceSpectate";
import type { RaceExtra } from "./RaceDirector";
import { CantJoin, RaceMenu, RemoveRacer, WhereRacing } from "./RoomSheet";
import { openRaceDayPage } from "../live/raceDayDoor";
import { ErgSheet, TelemetryBadge } from "./TelemetryBadge";
import { ProfileScreen } from "./Profile";
import { toLog } from "../toLog";
import { LOBBIES_PATH, OpenSheet, youIn, type LobbyList } from "./Lobbies";
import { SwipeBack } from "../live/SwipeBack";
import { raceBarKick } from "../live/RaceBar";
import { armRace, syncRace, useRoom } from "../erg/roomErgs";
import { RoomErgs, hereOf } from "./RoomErgs";
import { EndSheet } from "./EndRow";
import { EditRow } from "./EditRow";
import { devFor } from "../arcade/gate";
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
 *                   OPT OUT is its own button. Top right, one menu (RoomSheet.tsx, 12-17): share, links, ergs, change, cancel.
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
 *   ONE AT A TIME    another race this rower is in on the water then: nothing said until OPT IN is pressed
 *                   (12-17); the site refuses it (lobbies.ts clashFor), and the room says which race:
 *                   LOOK AT THAT RACE, or OPT OUT OF IT, and then OPT IN here. */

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
type Info = { lobby: { id: string; title: string; startsAt: number; /* A wave of race day, its number (lobbies.ts wavesOfLobbies). */ wave?: number; meters: number; mine: "host" | "joined" | "invited" | null; joined: Joined[]; state: string; private: boolean; code?: string; end?: End | null; board?: ResultRow[]; dropped?: boolean; /* The race's piece (12-16c): a distance, a time or intervals. */ workout?: RaceWorkout | null }; follow: string; screen?: { tv: string; overlay: string } };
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
  /* What is over the room (RoomSheet.tsx): the menu; the race that stops an OPT IN; a racer the director
     takes out; the PM5's sheet, off the mark in the head. */
  const [menu, setMenu] = useState(false);
  const [stop, setStop] = useState<LobbyList["mine"][number] | null>(null);
  const [taking, setTaking] = useState<{ name: string; num: number } | null>(null);
  /* A wave of race day: "where are you racing?" up (WhereRacing). */
  const [where, setWhere] = useState(false);
  const [pm5, setPm5] = useState(false);
  const [profile, setProfile] = useState<number | null>(null);
  /* OFF THE MENU, each a page of its own (owner, 2026-12-16: "The managing of who's on what rower ...
     should be on a separate screen from what I'm looking at"): the ergs on this phone, the time and name. */
  const [page, setPage] = useState<null | "ergs" | "change">(null);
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
  /* THE DEMO ROWER STAYS IN (ROW Dev, 12-17): nobody else hears it, so the site's lockout puts its rower out;
     on this phone the race goes on, or the race's pages could not be tried without a PM5. */
  const demoIn = useRef(false);
  if (!erg?.demo || out) demoIn.current = false;
  else if (L && youIn(L)) demoIn.current = true;
  const inRace = !out && !!L && (youIn(L) || demoIn.current);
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
  /* THE ROW FIRST, THEN THE RACE (owner, 2026-12-17: "when the race ended ... I expected to have a post
     screen ... I probably go through my logging process first, and then go to the race like end screen
     stuff. So it's probably first just go through the normal, hey, you just finished a row. You want to
     go ahead and add your photos and log it and whatnot. And then it goes to the end screen, and like for
     you individually, and then you can go and see the rest of the race"). ROW Dev's, a user flow: the
     racer's monitor stays up on its end page until the row is logged (a short one asks LOG there), then
     the row's own page for its photos and words (EditRow, as any row off the monitor), then the results
     with this racer's line on top. The store app goes straight to the results, as it did. */
  const rowFirst = devFor(me) && needsPm5 && ergOn && !!erg && !demo;
  const savedRow = erg?.auto?.state === "saved" ? erg.auto : null;
  const [rowSeen, setRowSeen] = useState<string | null>(null);
  const holdEnd = rowFirst && myDone && !savedRow && (erg?.live.meters ?? 0) >= 1;
  const rowPage = rowFirst && myDone && !!savedRow && rowSeen !== savedRow.rowId;
  const showMonitor = needsPm5 && ergOn && !!erg && phase !== "pre" && !board && !rowPage && (holdEnd || !(phase === "done" && (myDone || erg.live.meters < 1)));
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

  const act = async (body: Record<string, unknown>, /* Answers true when it has said what went wrong itself. */ told?: (e: unknown) => Promise<boolean>) => {
    setBusy(true);
    setSaid("");
    try {
      await api(PATH, { body: { id: lobby.id, ...body } });
      await read();
      return true;
    } catch (e) {
      if (!(await told?.(e))) setSaid(e instanceof Error ? e.message : "That didn't work.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  /* AN OVERLAP, SAID ONLY ONCE OPT IN IS PRESSED (owner, 2026-12-17): the site has refused it (409); which
     race it is, off this rower's own (at 2:30 /500 m, the site's rule: lobbies.ts raceEstMs, clashFor). */
  const est = (m: number) => Math.max(5 * 60_000, (m / 500) * 150_000);
  const overlap = async (e: unknown): Promise<boolean> => {
    if (!(e instanceof ApiError) || e.status !== 409 || !gun || Date.now() + s.skew >= optCloseAt) return false;
    const mine = (await api<LobbyList>(LOBBIES_PATH).catch(() => null))?.mine ?? [];
    const hit = mine.filter((x) => x.id !== lobby.id && x.state !== "done" && youIn(x) && x.startsAt < gun + est(meters) && gun < x.startsAt + est(x.meters)).sort((a, b) => a.startsAt - b.startsAt)[0];
    if (hit) setStop(hit);
    return !!hit;
  };
  /* OPT IN: in the race, and the race's distance written to the PM5 (the write-back, 12-14). */
  const optIn = async (home = false) => {
    /* A wave of race day asks first: in the room, or from home (WhereRacing). */
    if (L?.wave && !home && !inRace) return void setWhere(true);
    if (!(await act({ action: "join" }, overlap))) return;
    raceBarKick();
    if (erg && ergOn && !demo && !pieceOn && s.setPiece) await s.setPiece(piece).catch(() => setSaid("Your PM5 didn't take it. Set it on the monitor."));
  };
  /* OPT IN FROM THE CARD (the races page): once the race is read, opting in still open; a PM5 on or
     not (12-16c: "OPT IN WITHOUT A ROWER CONNECTED must work"). */
  const autoIn = useRef(!!lobby.optIn);
  useEffect(() => {
    if (!autoIn.current || !L || busy) return;
    if (inRace || closed) {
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
  /* The row's own page, between the monitor and the results (rowFirst, above). */
  if (rowPage && savedRow) {
    const onward = () => {
      setRowSeen(savedRow.rowId);
      setBoard(true);
    };
    return (
      <Modal visible animationType="none" presentationStyle="fullScreen" supportedOrientations={ORIENT} onRequestClose={onward}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
          <EditRow row={{ id: savedRow.rowId, day: savedRow.day, meters: savedRow.meters, seconds: savedRow.seconds, title: savedRow.title, caption: "", photos: [], photoKeys: [], telemetry: savedRow.recorded }} onClose={onward} onSaved={onward} onGone={onward} />
        </SafeAreaView>
      </Modal>
    );
  }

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
            page={<RaceField field={field} me={snap?.me} title={title} meters={meters} avg={erg.live.avgPace} pace={erg.live.pace} hr={erg.live.hr} onOpen={setPick} />}
          />
          {beat === 0 ? <Beat beat={0} /> : null}
          {pick && snap ? <RacerSheet wave={snap.wave} follow={snap.follow ?? info?.follow} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} onPick={setPick} /> : null}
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
    <View style={{ height: 50, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={inRace ? "Lower the race room" : "Close"} onPress={close} hitSlop={10} style={{ minWidth: 44, height: 44, justifyContent: "center", paddingHorizontal: 6 }}>
        <Text style={{ fontSize: 24, color: K.ink }}>×</Text>
      </Pressable>
      {/* THE TELEMETRY MARK (owner, 2026-12-17), in the place of YOU'RE IN: the ROW curve and this phone's PM5
          with its light; a press is its sheet. Nothing with no PM5 on. */}
      {phase !== "pre" ? <Text style={kmono(10, phase === "live" ? K.red : K.gray, 0.2)}>{phase === "live" ? "● Live" : "Finished"}</Text> : erg && ergOn ? <TelemetryBadge erg={erg} onPress={() => setPm5(true)} /> : null}
      {/* ONE BUTTON (owner's review, 2026-12-17: settings and share combined into one menu button). */}
      <Pressable accessibilityRole="button" accessibilityLabel="The race's menu" onPress={() => (Keyboard.dismiss(), setMenu(true))} hitSlop={8} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "flex-end", justifyContent: "center", paddingRight: 6, gap: 5, opacity: pressed ? 0.6 : 1 })}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ width: 22, height: 2.5, borderRadius: 1.5, backgroundColor: K.ink }} />
        ))}
      </Pressable>
    </View>
  );

  const titleBlock = (
    <View>
      {/* The distance, big; a code only on a private race (owner, 2026-12-15: "show a code only on a
          private lobby"). */}
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <Text style={{ fontFamily: F.black, fontSize: 29, lineHeight: 33, color: K.ink, textTransform: "uppercase", fontVariant: ["tabular-nums"] }}>{pieceWords || " "}</Text>
        {pieceUnder ? <Text style={kmono(11, K.ink)}>{pieceUnder}</Text> : null}
        {L?.private ? <Text style={kmono(11)}>Private</Text> : null}
      </View>
      <Text numberOfLines={2} style={{ fontFamily: F.black, fontSize: 19, lineHeight: 23, color: K.ink, textTransform: "uppercase", marginTop: 2 }}>{title}</Text>
      {/* The erg the director put this rower on; the rest is in the menu. */}
      {seat ? <Text style={[kmono(10, "#2b9ad6", 0.12), { marginTop: 8 }]}>{`You're on erg ${seat.erg}${seat.by ? ` · ${seat.by}'s phone` : ""}`}</Text> : null}
    </View>
  );

  /* OVER THE ROOM: the menu and its pages, the race that stops an OPT IN, a racer taken out. Each line of the
     menu only for who may use it: the links of the screens and the ergs for who is in it or directs it, the
     change (before the gun) and the cancel the director's. */
  const runs = director || inRace || admin;
  const path = info?.screen ?? snap?.screen;
  const cancelIt = async (): Promise<string | null> => {
    try {
      await api(PATH, { body: { action: "cancel", id: lobby.id } });
      onClose();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Not cancelled.";
    }
  };
  const over = (
    <>
      {menu ? (
        <RaceMenu
          code={snap?.code ?? L?.code}
          follow={snap?.follow ?? info?.follow}
          tv={runs ? path?.tv : undefined}
          overlay={runs ? path?.overlay : undefined}
          onErgs={(director || inRace) && phase !== "done" ? () => setPage("ergs") : undefined}
          onChange={director && phase === "pre" && L ? () => setPage("change") : undefined}
          onCancel={director && phase !== "done" ? cancelIt : undefined}
          onClose={() => setMenu(false)}
        />
      ) : null}
      {stop ? (
        <CantJoin
          race={stop}
          when={`${clock(stop.startsAt)} · ${raceWords(stop)}`}
          onLook={() => onGo({ id: stop.id, title: stop.title, meters: stop.meters, startsAt: stop.startsAt, workout: stop.workout })}
          onOptedOut={() => (raceBarKick(), void read())}
          onClose={() => setStop(null)}
        />
      ) : null}
      {where && L?.wave ? (
        <WhereRacing
          wave={L.wave}
          when={new Date(gun).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
          onRoom={() => (onClose(), openRaceDayPage())}
          onHome={() => void optIn(true)}
          onClose={() => setWhere(false)}
        />
      ) : null}
      {taking ? <RemoveRacer lobbyId={lobby.id} name={taking.name} num={taking.num} onDone={() => void read()} onClose={() => setTaking(null)} /> : null}
    </>
  );
  const pages = (
    <>
      {page === "ergs" && L ? <RoomErgs race={{ id: lobby.id, title, meters, startsAt: gun, code: L.code, follow: snap?.follow ?? info?.follow, director, workout: piece }} title={title} onClose={() => (setPage(null), void read())} /> : null}
      {page === "change" && L ? (
        <OpenSheet
          move={{ id: lobby.id, title, startsAt: gun, meters, private: L.private } as LobbyList["open"][number]}
          onClose={() => setPage(null)}
          onOpen={async (b) => {
            try {
              const r = await api<Record<string, unknown>>(PATH, { body: { action: "edit", id: lobby.id, startsAt: b.startsAt, title: b.title } });
              void read();
              return r;
            } catch (e) {
              setSaid(e instanceof Error ? e.message : "Not saved.");
              return null;
            }
          }}
        />
      ) : null}
      {pm5 && erg && ergOn ? <ErgSheet erg={erg} tally="" onClose={() => setPm5(false)} onDisconnect={() => erg.discard()} /> : null}
    </>
  );
  /* Android's back: what is over the room first. */
  const back = () => (menu || stop || taking ? (setMenu(false), setStop(null), setTaking(null)) : close());

  /* ---- after the gun: the field, then the results ---- */
  if (phase !== "pre") {
    const res: ResultRow[] = end?.board ?? L?.board ?? [];
    return (
      <Modal visible transparent animationType="none" supportedOrientations={ORIENT} onRequestClose={back}>
        <StatusBar barStyle="light-content" />
        <SwipeBack enter={enter} goRef={slideOut} onGone={gone} bg={K.bg}>
        <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: K.bg }}>
          {head}
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, width: "100%", maxWidth: 760, alignSelf: "center" }}>
            {out && lockedOut && phase === "live" ? <Text style={[kmono(10, K.warn, 0.1), { marginTop: 6 }]}>Not connected in time · watching</Text> : null}
            {/* While it is on: no title, distance or start line (12-16b: "cut"); the course says the distance. */}
            {phase !== "done" && seat ? <Text style={[kmono(10, "#2b9ad6", 0.12), { marginTop: 6 }]}>{`You're on erg ${seat.erg}`}</Text> : null}
            {phase === "done" ? (
              <Results mine={rowFirst ? snap?.me : undefined} res={res} end={end} title={title} gun={gun} words={pieceWords} meters={meters} byClock={byClock} timed={piece.kind !== "intervals"} onPick={(k) => (boats.some((b) => b.k === k) ? setPick(k) : null)} />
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
        {over}
        </SwipeBack>
        {pick && snap ? <RacerSheet wave={snap.wave} follow={snap.follow ?? info?.follow} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} onPick={setPick} /> : null}
      {pages}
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
      <Text style={{ fontFamily: F.black, fontSize: wide ? 62 : 78, lineHeight: wide ? 68 : 84, color: K.ink, fontVariant: ["tabular-nums"] }}>{gun ? toGo(toGun) : " "}</Text>
    </View>
  );
  const listHead = (
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 18, marginBottom: 6 }}>
      {/* A wave of race day: whoever is in this race races from home (owner, 2026-12-17: "label these are remote racers"). */}
      <Text style={kmono(10)}>{L?.wave ? "Remote racers · best" : "Racers · best"}</Text>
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
        const takes = (director || admin) && !j.me && !!j.numStr;
        const can = (j.num !== undefined && j.num !== null) || boats.some((b) => b.name === j.name);
        return (
          <View key={`${j.name}-${i}`} style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: K.line, backgroundColor: j.me ? "#111a22" : "transparent" }}>
          <Pressable accessibilityRole={can ? "button" : undefined} accessibilityLabel={can ? `${j.name}. Their profile.` : undefined} disabled={!can} onPress={() => pickRower(j)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", flex: 1, minHeight: 46, paddingLeft: 12, paddingRight: 12, backgroundColor: pressed ? "#161616" : "transparent" })}>
            {/* A dot: their PM5 is on and talking to the race. */}
            <View style={{ width: 8, height: 8, borderRadius: 4, marginRight: 12, backgroundColor: on ? K.green : K.line }} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: j.me ? F.black : F.bold, fontSize: 15.5, color: K.ink }}>{j.name}</Text>
              {/* WHOSE PHONE (owner, 2026-12-16: "see which rowers are on my phone vs someone else's"): an erg
                  on this phone, an erg on someone's; nothing is their own phone. */}
              {j.erg ? <Text numberOfLines={1} style={[kmono(9.5, K.room, 0.1), { marginTop: 2 }]}>{`Erg ${j.erg.n} · ${j.erg.here ? "this phone" : `${j.erg.by}'s phone`}`}</Text> : null}
            </View>
            <Text style={[kmono(12, j.best ? K.ink : K.dim, 0.04), { fontVariant: ["tabular-nums"] }]}>{j.best ?? "—"}</Text>
            {can && !takes ? <Text style={[kmono(14, K.dim, 0), { marginLeft: 10 }]}>›</Text> : null}
          </Pressable>
          {/* THE DIRECTOR TAKES A RACER OUT (owner, 2026-12-17), asked once more (RoomSheet.tsx). */}
          {takes ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${j.name} from the race`} onPress={() => setTaking({ name: j.name, num: Number(j.numStr) })} style={({ pressed }) => ({ width: 44, height: 46, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
              <Text style={{ fontFamily: F.sans, fontSize: 20, lineHeight: 24, color: K.gray }}>×</Text>
            </Pressable>
          ) : null}
          </View>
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
        <Big label="Connect your rower" ghost={!inRace && !closed} onPress={startLook} />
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
    <View style={{ borderWidth: 2, borderColor: K.red, borderRadius: 14, padding: 14, gap: 10 }}>
      {/* ONE LINE, ITS SECONDS BESIDE IT (owner, 2026-12-17: never broken mid-word, no OUT IN): sized to the phone. */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: Math.min(22, ((wide ? width * 0.45 : width) - 140) / 9.6), color: K.red, textTransform: "uppercase" }}>Not connected</Text>
        <Text accessibilityLabel={`${Math.ceil(toLockout)} seconds`} style={{ fontFamily: F.black, fontSize: 42, lineHeight: 46, color: K.red, fontVariant: ["tabular-nums"] }}>{Math.ceil(toLockout)}</Text>
      </View>
      {looking || s.phase === "connecting" ? connect : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        {looking || s.phase === "connecting" ? null : <Big label="Connect" onPress={startLook} flex />}
        <Big label={busy ? "Opting out" : "Opt out"} ghost flex onPress={() => void optOutNow()} />
      </View>
    </View>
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
    <Modal visible transparent animationType="none" supportedOrientations={ORIENT} onRequestClose={back}>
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
            <Animated.View style={{ opacity: footFade, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderColor: K.line, backgroundColor: K.bg }}>{foot}</Animated.View>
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
      {quiet ? null : over}
      </SwipeBack>
      {pick && snap ? <RacerSheet wave={snap.wave} follow={snap.follow ?? info?.follow} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} onPick={setPick} /> : null}
      {pages}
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
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 46, borderRadius: 12, borderWidth: ghost ? 1.5 : 0, borderColor: K.ink, backgroundColor: ghost ? "transparent" : K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1, ...(flex ? { flex: 1 } : {}) })}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 16, color: ghost ? K.ink : K.bg, textTransform: "uppercase" }}>{label}</Text>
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

/* THE RESULTS, AS RACE DAY'S (owner, 2026-12-17: race day 1's results page as the starting point;
   RaceDay1.tsx, its structure and type): the day, the race's name big, the piece and how many rowed; the
   first three in a card, once there are more than three; then everyone by time with their pace, DNF under
   them with the meters they had. NOBODY MARKED (2026-12-13: "I don't want it to say you"). */
const tenths = (s: number) => {
  const v = Math.round(s * 10) / 10;
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  const sec = (v % 60).toFixed(1).padStart(4, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};
function Results({ mine, res, end, title, gun, words, meters, byClock, timed, onPick }: { /* This racer, whose line comes first on its own (ROW Dev, rowFirst). */ mine?: string; res: ResultRow[]; end: End | null; title: string; gun: number; /* The race's piece, said. */ words: string; meters: number; /* A race by the clock: placed on meters, each said in meters (12-16c). */ byClock?: boolean; /* Its time is all rowing, so it has a pace (intervals rest inside theirs). */ timed: boolean; onPick: (k: string) => void }) {
  const done = res.filter((r) => r.status === "finished");
  const dnf = res.length - done.length;
  const you = mine ? res.find((r) => r.k === mine) : undefined;
  const day = gun ? `${new Date(gun).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })} · ${clock(gun)}` : "Race";
  const said = (r: ResultRow) => (byClock ? `${r.m.toLocaleString("en-US")} m` : tenths(r.t ?? 0));
  const pace = (r: ResultRow) => {
    const m = byClock ? r.m : meters;
    return timed && r.t && m > 0 ? `${tenths((r.t / m) * 500)} /500` : "";
  };
  /* Race day's 64 where the name is as short as its; a longer one a step down, never broken in a word. */
  const word = Math.max(...title.split(/\s+/).map((w) => w.length), 1);
  const size = Math.min(title.length <= 12 ? 54 : title.length <= 24 ? 42 : 32, 440 / word);
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={kmono(11)}>{day}</Text>
      <Text style={{ fontFamily: F.black, fontSize: size, lineHeight: size * 0.98, color: K.ink, textTransform: "uppercase", marginTop: 10, letterSpacing: -size / 32 }}>{title}</Text>
      {you ? (
        <View style={{ padding: 14, borderRadius: 14, backgroundColor: K.card, borderWidth: 1, borderColor: K.line, marginTop: 20 }}>
          <Text style={kmono(10)}>You</Text>
          <View style={{ flexDirection: "row", alignItems: "baseline", marginTop: 6, gap: 12 }}>
            <Text style={{ flex: 1, fontFamily: F.black, fontSize: 30, color: K.ink }}>{you.status === "dnf" ? "DNF" : you.place ? `${ordinal(you.place)} of ${res.length}` : "—"}</Text>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontFamily: F.black, fontSize: 22, color: K.ink, fontVariant: ["tabular-nums"] }}>{you.status === "dnf" ? `${you.m.toLocaleString("en-US")} m` : said(you)}</Text>
              {you.status !== "dnf" && pace(you) ? <Text style={[kmono(9), { marginTop: 2 }]}>{pace(you)}</Text> : null}
            </View>
          </View>
        </View>
      ) : null}
      <Text style={[kmono(11, K.ink, 0.1), { marginTop: 10 }]}>{[words, `${done.length} rowed`, dnf ? `${dnf} DNF` : "", end?.why === "time" ? `Time limit ${whole(end.cap / 1000)}` : ""].filter(Boolean).join(" · ")}</Text>
      {done.length > 3 ? (
        <View style={{ padding: 14, borderRadius: 14, backgroundColor: K.card, borderWidth: 1, borderColor: K.line, marginTop: 20 }}>
          <Text style={kmono(10)}>Podium</Text>
          {done.slice(0, 3).map((r) => (
            <View key={r.k} style={{ flexDirection: "row", alignItems: "baseline", marginTop: 8, gap: 10 }}>
              <Text style={[kmono(11, K.gray, 0.04), { width: 18 }]}>{r.place}</Text>
              <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 17, color: K.ink }}>{r.name}</Text>
              <Text style={{ fontFamily: F.black, fontSize: 17, color: K.ink, fontVariant: ["tabular-nums"] }}>{said(r)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ marginTop: 18, borderTopWidth: 1, borderColor: K.line }}>
        {res.map((r) => (
          <Pressable key={r.k} accessibilityRole="button" onPress={() => onPick(r.k)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 11, borderBottomWidth: 1, borderColor: K.line, backgroundColor: pressed ? "#161616" : "transparent" })}>
            <Text style={[kmono(12, K.gray, 0.04), { width: 30 }]}>{r.place ?? "—"}</Text>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 16, color: K.ink }}>{r.name}</Text>
              {/* AN EARLY START, SAID, NOT A DQ (owner, 2026-12-15). */}
              {r.early ? <Text style={[kmono(9, K.warn), { marginTop: 2 }]}>{`Started ${Math.round(r.early)} s early`}</Text> : null}
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontFamily: F.black, fontSize: 17, color: r.status === "dnf" ? K.gray : K.ink, fontVariant: ["tabular-nums"] }}>{r.status === "dnf" ? "DNF" : said(r)}</Text>
              <Text style={[kmono(9), { marginTop: 2 }]}>{r.status === "dnf" ? `${r.m.toLocaleString("en-US")} m` : pace(r)}</Text>
            </View>
          </Pressable>
        ))}
        {!res.length ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, paddingVertical: 18 }}>Nobody finished.</Text> : null}
      </View>
    </View>
  );
}

/* A SMALL BUTTON, NOT A LINK (owner, 2026-12-16: "a button, not a text link. Prefer buttons over text
   links generally"). `wide`: the foot's full width. */
function Small({ label, onPress, wide, center }: { label: string; onPress: () => void; wide?: boolean; center?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => ({ height: 36, paddingHorizontal: 14, borderRadius: 9, borderWidth: 1, borderColor: "#5c5c5c", alignItems: "center", justifyContent: "center", alignSelf: wide ? "stretch" : center ? "center" : "auto", opacity: pressed ? 0.6 : 1 })}>
      <Text style={kmono(11, K.ink, 0.12)}>{label}</Text>
    </Pressable>
  );
}
