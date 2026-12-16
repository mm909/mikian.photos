import { RaceModule, type RaceRacer } from "../live/RaceModule";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Linking, Modal, Pressable, SafeAreaView, ScrollView, StatusBar, Text, View, useWindowDimensions } from "react-native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Haptics from "expo-haptics";
import { SITE, api } from "../api";
import { copyLink } from "../files";
import { C, F } from "../theme";
import { useSession } from "../session";
import { turnFree } from "../orient";
import { carried, setEarly, setLobby, setRacing, setRoomMonitor, setWatching, useErgNow, useRaceLive, type LiveBoat, type LiveSnap } from "../erg/raceDayLive";
import { holdTouches, useModalHold } from "../ui";
import type { TelemetryDoc } from "../pm5/session";
import { RaceMonitor } from "./RowScreen";
import { RacerSheet } from "./RaceLive";
import { LeaderHead, Meta, RaceSpectate } from "./RaceSpectate";
import { RaceSettings, shareRace, type RaceExtra } from "./RaceDirector";
import { ProfileScreen } from "./Profile";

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
 *                   (it sits on the rower), and × asks twice. The share is in its own header (owner:
 *                   "maybe we get rid of this notification bell and ... have this be like a general
 *                   info"): the follow link, the TV wall, the stream overlay.
 *   THE START       fifteen seconds out the room goes quiet, the seconds alone; then 3, 2, 1, GO in red.
 *   RACING          the monitor the rower rows with (RowScreen.tsx RaceMonitor, "I like what we
 *                   currently have"), the race the page after the pace, the place on every page's bar.
 *                   ← RACE is the field (RaceSpectate), and back.
 *   WATCHING        not in it: the same room before the gun, then the field (RaceSpectate.tsx).
 *   THE END         the site calls it (lobbies.ts judge: all home, everyone connected home, or the time
 *                   limit) and keeps the board; RESULTS, places, DNF under them. */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", red: "#ff3b30", green: "#7CE38B", warn: "#ff8a80" };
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
const split = (s: number) => (s > 0 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}` : "--");
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
/* THE DISTANCE IN METERS (owner, 2026-12-15, after the gym: "say 1,000 M not 1K, larger"). */
const dist = (m: number) => `${m.toLocaleString("en-US")} m`;
const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

type Joined = { name: string; numStr: string; me: boolean; num?: number; best?: string | null };
/* `early`: seconds this rower's PM5 was running before the gun (lobbies.ts boardOf). */
type ResultRow = { k: string; name: string; place: number | null; t: number | null; m: number; status: "finished" | "dnf"; early?: number };
type End = { at: number; why: "all" | "connected" | "time" | "empty"; cap: number; board?: ResultRow[] };
type Info = { lobby: { id: string; title: string; startsAt: number; meters: number; mine: "host" | "joined" | "invited" | null; joined: Joined[]; state: string; private: boolean; code?: string; end?: End | null; board?: ResultRow[] }; follow: string; screen?: { tv: string; overlay: string } };
type RoomSnap = LiveSnap & RaceExtra & { end?: End | null; optCloseAt?: number; capAt?: number };
type Boat = LiveBoat & { at: number };

/* `meters` and `startsAt` from the card that opened it (owner, 2026-12-16: "the values kind of defaulted
   at a 5K and then got filled in at 1K"): the race's own distance from the first frame, never a 5K
   stand-in; nothing at all until it is known. `optIn`: OPT IN pressed on a card with a PM5 on (the
   races page), done as the room opens. */
export function RaceRoom({ lobby, onClose }: { lobby: { id: string; title: string; meters?: number; startsAt?: number; optIn?: boolean }; onClose: () => void }) {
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
  const [pick, setPick] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  /* ← RACE from the monitor: the field, until YOUR MONITOR. */
  const [board, setBoard] = useState(false);
  const [sureLeave, setSureLeave] = useState(false);
  const [sureOut, setSureOut] = useState(false);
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

  const read = () =>
    api<Info>(`${PATH}?id=${encodeURIComponent(lobby.id)}`)
      .then((r) => (setInfo(r), setBad("")))
      .catch((e) => setBad(e instanceof Error ? e.message : "No connection."));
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
  const toGun = gun ? (gun - siteNow) / 1000 : Infinity;
  const optCloseAt = snap?.optCloseAt ?? gun - 30_000;
  const closed = siteNow >= optCloseAt;
  const inRace = !out && (L?.mine === "joined" || L?.mine === "host");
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
  const racing = inRace && ergOn && !demo && !end;
  useEffect(() => {
    if (s.racing !== racing) setRacing(racing);
  }, [racing, s.racing]);

  /* THE BOATS, each carried on at its pace between reads; the rower's own off their PM5, which is
     fresher than the race's word about them. */
  const since = (Date.now() - s.got) / 1000;
  const boats: Boat[] = (snap?.boats ?? []).map((b) => ({ ...b, at: carried(b, since, meters) }));
  /* From the gun, at nothing rowed too: the place and OPT OUT are on the monitor before the first stroke. */
  if (inRace && ergOn && erg && toGun <= 0 && snap?.me) {
    const v = erg.live;
    const mine: Boat = { k: snap.me, name: me.me?.displayName ?? "You", room: false, m: v.meters, t: v.elapsedS, spm: v.spm, pace: v.pace, ended: v.ended || v.meters >= meters, age: 0, at: Math.min(meters, v.meters) };
    const i = boats.findIndex((b) => b.k === snap.me);
    if (i >= 0) boats[i] = mine;
    else boats.push(mine);
  }
  boats.sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.at - a.at));
  const meIdx = snap?.me ? boats.findIndex((b) => b.k === snap.me) : -1;

  /* AN EARLY START IS NOT A DQ (owner, 2026-12-15: "note it on results ('started 2 s early')"): the
     PM5's clock at the gun is how early it went; it goes with this rower's lines (erg/raceDayLive.ts)
     and the race keeps it on the results (lobbies.ts boardOf). The meters stand. */
  const earlyAt = useRef<string | null>(null);
  if (earlyAt.current !== lobby.id && inRace && ergOn && erg && !demo && gun && toGun <= 0 && toGun > -5) {
    earlyAt.current = lobby.id;
    const e = erg.live.meters > 0 ? erg.live.elapsedS + toGun : 0;
    setEarly(e >= 1 ? Math.round(e * 10) / 10 : 0);
  }

  /* THE MONITOR, for the racer once the gun has gone, until they ask for the field or the race is
     over and their piece with it. */
  const myDone = !!erg && (erg.live.ended || erg.live.meters >= meters);
  const showMonitor = inRace && ergOn && !!erg && phase !== "pre" && !board && !(phase === "done" && (myDone || erg.live.meters < 1));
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
    if (erg && ergOn && !demo && erg.live.targetM !== meters && s.setPiece) await s.setPiece(meters).catch(() => setSaid("Your PM5 didn't take it. Set it on the monitor."));
  };
  /* OPT IN FROM THE CARD (the races page): once the race is read, the PM5 on, opting in still open. */
  const autoIn = useRef(!!lobby.optIn);
  useEffect(() => {
    if (!autoIn.current || !L || busy) return;
    if (inRace || closed || !ergOn) {
      autoIn.current = false;
      return;
    }
    autoIn.current = false;
    void optIn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L, ergOn, inRace, closed]);
  const setIt = () => {
    if (!s.setPiece) return;
    setBusy(true);
    s.setPiece(meters)
      .catch(() => setSaid("Your PM5 didn't take it. Set it on the monitor."))
      .finally(() => setBusy(false));
  };
  const close = () => {
    if (room && !sureLeave) {
      setSureLeave(true);
      setTimeout(() => setSureLeave(false), 4000);
      return;
    }
    onClose();
  };

  /* A NAME TAPPED IS THEIR PROFILE (owner, 2026-12-15: "tap people in the lobby → their profile"); a
     made-up rower of a simulation has none, and opens their racer view instead. */
  const pickRower = (j: Joined) => {
    if (j.num) return setProfile(j.num);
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
      erg.discard();
      setLeaving(false);
      setOut(true);
      setRacing(false);
      if (L?.mine === "joined") void api(PATH, { body: { id: lobby.id, action: "leave" } }).then(read, () => null);
    } catch (e) {
      setOutSaid(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  };
  const director = !!snap?.director || L?.mine === "host";
  const title = L?.title ?? lobby.title;

  /* ---- the racer's monitor ---- */
  /* THE RACE ON THE MONITOR (owner, 2026-12-15, in the gym: "no race context except a tiny '13th of 13'
     ... needs place big + field (ahead/behind) visible on the monitor"): the race module, compact, over
     the pace upright and beside it on its side, OPT OUT in its corner. The page after the pace is
     the whole field. */
  if (showMonitor && erg) {
    const mine = meIdx >= 0 ? boats[meIdx] : null;
    const racers: RaceRacer[] = boats.map((b, j) => ({ id: b.k, name: b.name, meters: Math.round(b.at), place: j + 1, done: !!b.ended, time: b.ended ? b.t : undefined }));
    const optBtn = myDone ? null : (
      <Pressable accessibilityRole="button" accessibilityLabel="Opt out of the race" onPress={() => setLeaving(true)} hitSlop={8} style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 14, borderRadius: 10, borderWidth: 2, borderColor: C.ink, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.6, color: C.ink }}>OPT OUT</Text>
      </Pressable>
    );
    const strip = mine && snap?.me ? (
      <RaceModule compact span={1} racers={racers} focus={snap.me} you={snap.me} onOpen={setPick} k={wide ? 0.78 : 0.92} action={optBtn} note={mine.ended ? `Home ${whole(mine.t)}` : `${Math.max(0, Math.round(meters - mine.at)).toLocaleString("en-US")} m to go`} />
    ) : null;
    return (
      <Modal visible animationType="none" presentationStyle="fullScreen" supportedOrientations={ORIENT} onRequestClose={() => setBoard(true)}>
        <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: C.paper }}>
          <RaceMonitor
            erg={erg}
            badge=""
            strip={strip}
            onBack={() => setBoard(true)}
            onDone={() => setBoard(true)}
            /* Mid-race the pause page's LOG and DISCARD are the opt out; home, the row logs as any row. */
            onLog={myDone ? undefined : () => setLeaving(true)}
            onDrop={myDone ? undefined : () => setLeaving(true)}
            page={<FieldPage boats={boats} me={snap?.me} meters={meters} k={wide ? 0.85 : 1} onPick={setPick} avg={erg.live.avgPace} pace={erg.live.pace} />}
          />
          {beat === 0 ? <Beat beat={0} /> : null}
          {pick && snap ? <RacerSheet wave={snap.wave} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} /> : null}
          {leaving ? <OptOutSheet meters={Math.floor(erg.live.meters)} busy={busy} said={outSaid} wide={wide} onLog={() => void optOut(true)} onDiscard={() => void optOut(false)} onStay={() => (setLeaving(false), setOutSaid(""))} /> : null}
        </SafeAreaView>
      </Modal>
    );
  }

  /* ---- who is in, before the gun ---- */
  const onWater = new Set(boats.map((b) => b.name));
  const joined: Joined[] = [...(L?.joined ?? [])];
  for (const b of boats) if (!joined.some((j) => j.name === b.name || (j.me && b.k === snap?.me))) joined.push({ name: b.name, numStr: "", me: b.k === snap?.me, best: b.best ?? null });
  const secs = (v?: string | null) => (v ? v.split(":").map(Number).reduce((a, x) => a * 60 + x, 0) : Infinity);
  joined.sort((a, b) => (a.me !== b.me ? (a.me ? -1 : 1) : secs(a.best) - secs(b.best)));
  const connectedMe = inRace && ergOn;

  const head = (
    <View style={{ height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={room ? "Leave the race room" : "Close"} onPress={close} hitSlop={10} style={{ minWidth: 44, height: 44, justifyContent: "center", paddingHorizontal: 6 }}>
        {sureLeave ? <Text style={kmono(10, K.warn, 0.1)}>Tap again to leave</Text> : <Text style={{ fontSize: 24, color: K.ink }}>×</Text>}
      </Pressable>
      <Text style={kmono(10, phase === "live" ? K.red : K.gray, 0.2)}>{phase === "live" ? "● Live" : phase === "done" ? "Finished" : inRace ? "You're in" : ""}</Text>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        {/* SETTINGS, the director's (and an admin's on a made-up race): the race's own page. */}
        {director || (admin && L?.mine === null && !!info?.screen) ? (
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
        <Text style={{ fontFamily: F.black, fontSize: 26, lineHeight: 30, color: K.ink, textTransform: "uppercase", fontVariant: ["tabular-nums"] }}>{meters ? dist(meters) : " "}</Text>
        {L?.private ? <Text style={kmono(11)}>{`Private${L.code && L.mine ? ` · code ${L.code}` : ""}`}</Text> : null}
      </View>
      <Text numberOfLines={2} style={{ fontFamily: F.black, fontSize: 34, lineHeight: 38, color: K.ink, textTransform: "uppercase", marginTop: 4 }}>{title}</Text>
      {/* The erg the director put this rower on; the rest of the director's bar is in SETTINGS (12-16). */}
      {snap?.seated ? <Text style={[kmono(10, "#2b9ad6", 0.12), { marginTop: 8 }]}>{`You're on erg ${snap.seated.erg}`}</Text> : null}
    </View>
  );

  /* THE RACE'S SETTINGS (RaceDirector.tsx RaceSettings): over the room, the room's own. */
  const settingsEl = settings && L ? (
    <RaceSettings
      race={{ id: lobby.id, title, startsAt: gun, meters, private: L.private, code: L.code, state: L.state }}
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
      <Modal visible animationType="slide" presentationStyle="fullScreen" supportedOrientations={ORIENT} onRequestClose={close}>
        <StatusBar barStyle="light-content" />
        <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: K.bg }}>
          {head}
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, width: "100%", maxWidth: 760, alignSelf: "center" }}>
            {phase === "done" ? titleBlock : <Meta title={title} meters={meters} gun={gun} extra={L?.private ? "Private" : ""} />}
            {phase !== "done" && snap?.seated ? <Text style={[kmono(10, "#2b9ad6", 0.12), { marginTop: 6 }]}>{`You're on erg ${snap.seated.erg}`}</Text> : null}
            {phase === "done" ? (
              <Results res={res} end={end} me={snap?.me} meters={meters} onPick={(k) => (boats.some((b) => b.k === k) ? setPick(k) : null)} />
            ) : (
              <>
                {/* WHAT A WATCHER READS FIRST (owner, 2026-12-16: "Test singles is not the most important
                    thing. Same with test wave and what time we started. The most important thing is who is
                    leading and how far ahead are they, and what's their expected finish time"). */}
                <LeaderHead boats={boats} me={snap?.me} meters={meters} />
                <Text style={[kmono(10, K.gray, 0.12), { marginTop: 12 }]}>{`Race clock ${whole(-toGun)} · ${boats.length - home} racing · ${home} home${snap?.capAt ? ` · limit ${whole((snap.capAt - gun) / 1000)}` : ""}`}</Text>
                {boats.length ? (
                  <RaceSpectate boats={boats} meters={meters} me={snap?.me} width={Math.min(width, 760)} lead={10} all={all} onAll={() => setAll(!all)} onPick={setPick} />
                ) : (
                  <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, marginTop: 24 }}>{s.error || "Nobody on the water yet."}</Text>
                )}
              </>
            )}
          </ScrollView>
          {inRace && ergOn && board && phase === "live" ? (
            <View style={{ padding: 16, borderTopWidth: 1, borderColor: K.line, backgroundColor: K.bg }}>
              <Big label="Monitor" onPress={() => setBoard(false)} />
            </View>
          ) : null}
          {beat !== null ? <Beat beat={beat} /> : null}
        </SafeAreaView>
        {pick && snap ? <RacerSheet wave={snap.wave} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} /> : null}
        {share ? <ShareSheet title={title} code={L?.private ? (snap?.code ?? L?.code) : undefined} follow={snap?.follow ?? info?.follow} screen={snap?.screen ?? info?.screen} onClose={() => setShare(false)} /> : null}
        {settingsEl}
      </Modal>
    );
  }

  /* ---- before the gun: the lobby ---- */
  const clockBlock = (
    <View style={{ marginTop: 18, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
      <View>
        <Text style={kmono(10)}>{`Starts ${gun ? clock(gun) : ""}`}</Text>
        <Text style={{ fontFamily: F.black, fontSize: 56, lineHeight: 60, color: K.ink, fontVariant: ["tabular-nums"] }}>{gun ? toGo(toGun) : "—"}</Text>
      </View>
      <Text style={[kmono(11, K.ink, 0.12), { marginBottom: 10 }]}>{`${joined.length} in`}</Text>
    </View>
  );

  const list = (
    <View style={{ borderTopWidth: 1, borderColor: K.line }}>
      {!info && !bad ? <ActivityIndicator color={K.ink} style={{ marginTop: 24 }} /> : null}
      {joined.map((j, i) => {
        const on = onWater.has(j.name) || (j.me && connectedMe);
        const can = !j.me && (!!j.num || boats.some((b) => b.name === j.name));
        return (
          <Pressable key={`${j.name}-${i}`} accessibilityRole={can ? "button" : undefined} accessibilityLabel={can ? `${j.name}. Their profile.` : undefined} disabled={!can} onPress={() => pickRower(j)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 50, borderBottomWidth: 1, borderColor: K.line, backgroundColor: pressed ? "#161616" : j.me ? "#111a22" : "transparent" })}>
            {/* A dot: their PM5 is on and talking to the race. */}
            <View style={{ width: 8, height: 8, borderRadius: 4, marginRight: 12, backgroundColor: on ? K.green : K.line }} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: j.me ? F.black : F.bold, fontSize: 16, color: K.ink, textTransform: j.me ? "uppercase" : "none" }}>{j.me ? "You" : j.name}</Text>
            <Text style={[kmono(12, j.best ? K.ink : K.dim, 0.04), { fontVariant: ["tabular-nums"] }]}>{j.best ?? "—"}</Text>
            {can ? <Text style={[kmono(14, K.dim, 0), { marginLeft: 10 }]}>›</Text> : null}
          </Pressable>
        );
      })}
      {info && !joined.length ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, paddingVertical: 18 }}>Nobody yet.</Text> : null}
    </View>
  );

  /* THE FOOT: never over the list (owner, 2026-12-15: "this opt-in button that's above my navigation
     here, and then I've got a bunch of text behind it"). Connect first, then opt in. */
  const pm5Line = ergOn && erg ? (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: demo || erg.live.targetM === meters ? K.green : K.warn }} />
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: K.ink }}>{demo ? "Demo rower" : erg.name || "PM5"}</Text>
      <Text style={kmono(10, demo || erg.live.targetM === meters ? K.ink : K.warn, 0.1)}>{demo || erg.live.targetM === meters ? `${meters.toLocaleString("en-US")} m` : erg.live.targetM ? `${erg.live.targetM.toLocaleString("en-US")} m` : "Not set"}</Text>
    </View>
  ) : null;
  const connect = (
    <View style={{ gap: 10 }}>
      {s.phase === "scanning" ? (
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
        <Big label="Connect your rower" onPress={() => s.connect?.()} />
      )}
      {s.error2 ? <Text style={kmono(10, K.warn, 0.06)}>{s.error2}</Text> : null}
      {/* THE DEMO ROWER (ROW Dev): the app's demo row, held at the line until the gun. */}
      {admin && erg && s.phase !== "live" ? (
        <Pressable accessibilityRole="button" onPress={() => (s.phase !== "idle" ? erg.discard() : null, erg.startDemo(meters, 1))} hitSlop={8} style={{ alignSelf: "center", paddingVertical: 4 }}>
          <Text style={[kmono(10, K.gray, 0.12), { textDecorationLine: "underline" }]}>Demo rower</Text>
        </Pressable>
      ) : null}
    </View>
  );
  const foot = (
    <View style={{ gap: 12 }}>
      {inRace ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={[kmono(12, K.ink, 0.16), { flex: 1 }]}>{L?.mine === "host" ? "You're in · director" : "You're in"}</Text>
            {L?.mine === "joined" && toGun > 0 ? (
              <Pressable accessibilityRole="button" onPress={() => (sureOut ? (setSureOut(false), void act({ action: "leave" })) : (setSureOut(true), setTimeout(() => setSureOut(false), 4000)))} hitSlop={8}>
                <Text style={[kmono(10, sureOut ? K.warn : K.gray, 0.1), { textDecorationLine: "underline" }]}>{sureOut ? "Sure? Tap again" : "Opt out"}</Text>
              </Pressable>
            ) : null}
          </View>
          {ergOn ? pm5Line : connect}
          {ergOn && !demo && erg && erg.live.targetM !== meters ? <Big label={busy ? "Setting" : `Set it to ${meters.toLocaleString("en-US")} m`} onPress={setIt} /> : null}
          {!ergOn && closed ? <Text style={kmono(10, K.warn, 0.08)}>Connect before the start to race.</Text> : null}
        </>
      ) : closed ? (
        /* Said as the owner put it (2026-12-16): "the race is about to start, opting in has closed". */
        <Text style={[kmono(11, K.gray, 0.12), { textAlign: "center", paddingVertical: 6, lineHeight: 18 }]}>{"The race is about to start.\nOpting in has closed."}</Text>
      ) : ergOn ? (
        <>
          {pm5Line}
          <Big label={busy ? "Opting in" : "Opt in"} onPress={() => void optIn()} />
        </>
      ) : (
        connect
      )}
      {said ? <Text style={kmono(10, K.warn, 0.06)}>{said}</Text> : null}
      {bad && !info ? <Text style={kmono(10, K.warn, 0.06)}>{bad}</Text> : null}
    </View>
  );

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" supportedOrientations={ORIENT} onRequestClose={close}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: K.bg }}>
        <Animated.View style={{ opacity: fade }}>{head}</Animated.View>
        {wide ? (
          <Animated.View style={{ flex: 1, flexDirection: "row", gap: 24, paddingHorizontal: 24, opacity: fade }}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }}>
              {titleBlock}
              {clockBlock}
              <View style={{ marginTop: 16 }}>{foot}</View>
            </ScrollView>
            <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ paddingBottom: 16 }}>
              {list}
            </ScrollView>
          </Animated.View>
        ) : (
          <>
            <Animated.View style={{ flex: 1, opacity: fade }}>
              <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}>
                {titleBlock}
                {clockBlock}
                <Text style={[kmono(10), { marginTop: 18, marginBottom: 6 }]}>Racers · best</Text>
                {list}
              </ScrollView>
            </Animated.View>
            <Animated.View style={{ opacity: fade, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 20, borderTopWidth: 1, borderColor: K.line, backgroundColor: K.bg }}>{foot}</Animated.View>
          </>
        )}
        {/* THE LAST FIFTEEN SECONDS: the seconds alone, then the red 3, 2, 1. */}
        {quiet && beat === null ? (
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
            <Text style={kmono(12, K.gray, 0.3)}>{`${title} · ${dist(meters)}`}</Text>
            <Text style={{ fontFamily: F.black, fontSize: wide ? 150 : 180, lineHeight: wide ? 160 : 190, color: K.ink, fontVariant: ["tabular-nums"] }}>{Math.ceil(toGun)}</Text>
            <Text style={kmono(12, K.gray, 0.3)}>{ergOn ? (demo ? "Demo rower" : erg?.name || "PM5") : "Connect your rower"}</Text>
          </View>
        ) : null}
        {beat !== null ? <Beat beat={beat} /> : null}
      </SafeAreaView>
      {pick && snap ? <RacerSheet wave={snap.wave} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} /> : null}
      {share ? <ShareSheet title={title} code={L?.private ? (snap?.code ?? L?.code) : undefined} follow={snap?.follow ?? info?.follow} screen={snap?.screen ?? info?.screen} onClose={() => setShare(false)} /> : null}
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

function Big({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 54, borderRadius: 14, backgroundColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 18, color: K.bg, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
}

/* THE WHOLE FIELD, the monitor's page after the pace: the race module on the monitor has the two
   ahead and two behind; this is everyone, the place, the name, the meters, the gap to this rower. A
   line tapped is that rower (RacerSheet). */
function FieldPage({ boats, me, meters, k, onPick, avg, pace }: { boats: Boat[]; me?: string; meters: number; k: number; onPick: (k: string) => void; /* This rower's own pace (owner, 2026-12-15: "carry some of my own numbers too ... so I don't have to flip"). */ avg: number; pace: number }) {
  const mine = me ? boats.find((b) => b.k === me) : null;
  if (!mine) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.ink} /></View>;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 8 * k }} showsVerticalScrollIndicator={false}>
      <View style={{ flexDirection: "row", marginBottom: 10 * k }}>
        {([["Avg /500m", avg], ["Pace /500m", pace]] as const).map(([name, v], i) => (
          <View key={name} style={{ flex: 1, alignItems: i ? "flex-end" : "flex-start" }}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 11 * k, letterSpacing: 1.6, color: C.gray, textTransform: "uppercase" }}>{name}</Text>
            <Text style={{ fontFamily: F.black, fontSize: 44 * k, lineHeight: 50 * k, color: i ? C.ink : C.accent, fontVariant: ["tabular-nums"] }}>{split(v)}</Text>
          </View>
        ))}
      </View>
      <Text style={{ fontFamily: F.monoBold, fontSize: 11 * k, letterSpacing: 1.6, color: C.gray, marginBottom: 6 * k }}>{`FIELD · ${boats.length} · ${meters.toLocaleString("en-US")} M`}</Text>
      {boats.map((b, i) => {
        const self = b.k === me;
        const d = Math.round(b.at - mine.at);
        const gap = self ? "" : b.ended ? whole(b.t) : d === 0 ? "level" : `${d > 0 ? "+" : "−"}${Math.abs(d).toLocaleString("en-US")} m`;
        return (
          <Pressable key={b.k} accessibilityRole="button" disabled={self} onPress={() => onPick(b.k)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 46 * k, borderTopWidth: 1, borderColor: C.line, backgroundColor: self ? C.ink : pressed ? C.line : "transparent", paddingHorizontal: 8 * k })}>
            <Text style={{ width: 40 * k, fontFamily: F.black, fontSize: 18 * k, color: self ? C.paper : C.ink, fontVariant: ["tabular-nums"] }}>{i + 1}</Text>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: self ? F.black : F.bold, fontSize: 16 * k, color: self ? C.paper : C.ink, textTransform: self ? "uppercase" : "none" }}>{self ? "You" : b.name}</Text>
            <Text style={{ width: 70 * k, textAlign: "right", fontFamily: F.bold, fontSize: 15 * k, color: self ? C.paper : C.ink, fontVariant: ["tabular-nums"] }}>{Math.floor(b.at).toLocaleString("en-US")}</Text>
            <Text numberOfLines={1} style={{ width: 76 * k, textAlign: "right", fontFamily: F.monoBold, fontSize: 12 * k, color: self ? C.paper : C.gray, fontVariant: ["tabular-nums"] }}>{gap}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* OPT OUT (owner, 2026-12-15: "an explicit Opt out → then log or discard?"): over the monitor, three
   big buttons and no more words than that. */
function OptOutSheet({ meters, busy, said, wide, onLog, onDiscard, onStay }: { meters: number; busy: boolean; said: string; wide: boolean; onLog: () => void; onDiscard: () => void; onStay: () => void }) {
  const btn = (label: string, onPress: () => void, fill: boolean) => (
    <Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={({ pressed }) => ({ minHeight: 60, borderRadius: 12, borderWidth: 2, borderColor: fill ? C.accent : C.ink, backgroundColor: fill ? C.accent : "transparent", alignItems: "center", justifyContent: "center", marginTop: 10, opacity: busy ? 0.5 : pressed ? 0.7 : 1 })}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 21, color: fill ? C.onAccent : C.ink, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: wide ? "center" : "flex-end", alignItems: "center" }}>
      <Pressable accessibilityLabel="Keep racing" onPress={onStay} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} />
      <View style={{ width: "100%", maxWidth: 520, backgroundColor: C.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: wide ? 20 : 0, borderBottomRightRadius: wide ? 20 : 0, padding: 22, paddingBottom: wide ? 22 : 36 }}>
        <Text style={{ fontFamily: F.black, fontSize: 30, color: C.ink, textTransform: "uppercase" }}>Opt out</Text>
        {btn(busy ? "Logging" : `Log ${meters.toLocaleString("en-US")} m`, onLog, true)}
        {btn("Discard", onDiscard, false)}
        {btn("Keep racing", onStay, false)}
        {said ? <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.accent, marginTop: 10 }}>{said}</Text> : null}
      </View>
    </View>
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
function Results({ res, end, me, meters, onPick }: { res: ResultRow[]; end: End | null; me?: string; meters: number; onPick: (k: string) => void }) {
  const why = !end ? "" : end.why === "all" ? "Everyone home" : end.why === "connected" ? "Everyone connected home" : end.why === "time" ? `Time limit ${whole(end.cap / 1000)}` : "Nobody rowed";
  const dnf = res.filter((r) => r.status === "dnf").length;
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={{ fontFamily: F.black, fontSize: 30, color: K.ink, textTransform: "uppercase" }}>Results</Text>
      <Text style={[kmono(10), { marginTop: 4 }]}>{[why, `${res.length - dnf} home`, dnf ? `${dnf} DNF` : "", dist(meters)].filter(Boolean).join(" · ")}</Text>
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
              <Text style={[kmono(13, r.status === "dnf" ? K.gray : K.ink, 0.02), { fontVariant: ["tabular-nums"] }]}>{r.status === "dnf" ? `DNF · ${r.m.toLocaleString("en-US")} m` : whole(r.t ?? 0)}</Text>
            </Pressable>
          );
        })}
        {!res.length ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, paddingVertical: 18 }}>Nobody finished.</Text> : null}
      </View>
    </View>
  );
}

/* THE SHARE (owner, 2026-12-15: "I want those share links, these sort of like the links for spectating
   on different devices"). ONE THING TO PRESS (owner, 2026-12-16: "we should probably simplify the screen
   to make it clear that most people are going to be clicking share follow on a phone ... What it's
   linking to right now is fine"): SEND THE FOLLOW LINK, big, by the phone's share sheet; COPY beside it;
   the code on a private race; the TV wall and the stream overlay folded under MORE, copied. */
function ShareSheet({ title, code, follow, screen, onClose }: { title: string; code?: string; follow?: string; screen?: { tv: string; overlay: string }; onClose: () => void }) {
  const [copied, setCopied] = useState("");
  const [more, setMore] = useState(false);
  const copy = (label: string, path: string) => void copyLink(`${SITE}${path}`).then(() => (setCopied(label), setTimeout(() => setCopied(""), 2000)));
  useModalHold();
  return (
    <Modal visible transparent animationType="slide" supportedOrientations={ORIENT} onRequestClose={onClose}>
      <View {...holdTouches} style={{ flex: 1 }}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} onPress={onClose} />
      <View style={{ backgroundColor: "#0b0b0b", borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: K.line, padding: 22, paddingBottom: 40 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
          <Text style={{ fontFamily: F.black, fontSize: 24, color: K.ink, textTransform: "uppercase" }}>Share</Text>
          {code ? <Text style={kmono(12, K.ink, 0.24)}>{`Code ${code}`}</Text> : null}
        </View>
        {follow ? (
          <>
            <Pressable accessibilityRole="button" onPress={() => void shareRace(title, follow)} style={({ pressed }) => ({ marginTop: 18, height: 60, borderRadius: 14, backgroundColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
              <Text style={{ fontFamily: F.black, fontSize: 19, color: K.bg, textTransform: "uppercase" }}>Send the follow link</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => copy("follow", follow)} style={({ pressed }) => ({ marginTop: 10, height: 48, borderRadius: 12, borderWidth: 1, borderColor: K.line, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
              <Text style={kmono(12, K.ink, 0.12)}>{copied === "follow" ? "Copied" : "Copy the link"}</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator color={K.ink} style={{ marginTop: 20 }} />
        )}
        {screen ? (
          <Pressable accessibilityRole="button" onPress={() => setMore(!more)} hitSlop={8} style={{ marginTop: 18, alignSelf: "flex-start" }}>
            <Text style={[kmono(10, K.gray, 0.12), { textDecorationLine: "underline" }]}>{more ? "Less" : "TV wall · Stream overlay"}</Text>
          </Pressable>
        ) : null}
        {more && screen ? (
          <View style={{ marginTop: 8 }}>
            {([["tv", "TV wall", screen.tv], ["overlay", "Stream overlay", screen.overlay]] as const).map(([k, label, path]) => (
              <View key={k} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: 1, borderColor: K.line }}>
                <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: K.ink }}>{label}</Text>
                <Chip label={copied === k ? "Copied" : "Copy"} onPress={() => copy(k, path)} />
                <View style={{ width: 8 }} />
                <Chip label="Open" onPress={() => void Linking.openURL(`${SITE}${path}`).catch(() => null)} />
              </View>
            ))}
          </View>
        ) : null}
      </View>
      </View>
    </Modal>
  );
}

function Chip({ label, onPress, fill }: { label: string; onPress: () => void; fill?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 36, paddingHorizontal: 16, borderRadius: 9, borderWidth: 1, borderColor: K.ink, backgroundColor: fill ? K.ink : "transparent", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Text style={kmono(11, fill ? K.bg : K.ink, 0.12)}>{label}</Text>
    </Pressable>
  );
}
