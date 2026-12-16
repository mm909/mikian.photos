import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Linking, Modal, Pressable, SafeAreaView, ScrollView, StatusBar, Text, View, useWindowDimensions } from "react-native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Haptics from "expo-haptics";
import { SITE, api } from "../api";
import { copyLink } from "../files";
import { C, F } from "../theme";
import { useSession } from "../session";
import { turnFree } from "../orient";
import { carried, setLobby, setRacing, setRoomMonitor, setWatching, useErgNow, useRaceLive, type LiveBoat, type LiveSnap } from "../erg/raceDayLive";
import { RaceMonitor } from "./RowScreen";
import { RacerSheet } from "./RaceLive";
import { RaceSpectate } from "./RaceSpectate";
import { RaceBar, shareRace, type RaceExtra } from "./RaceDirector";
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
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const dist = (m: number) => (m % 1000 === 0 ? `${m / 1000}K` : `${m.toLocaleString("en-US")} m`);
const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

type Joined = { name: string; numStr: string; me: boolean; num?: number; best?: string | null };
type ResultRow = { k: string; name: string; place: number | null; t: number | null; m: number; status: "finished" | "dnf" };
type End = { at: number; why: "all" | "connected" | "time" | "empty"; cap: number; board?: ResultRow[] };
type Info = { lobby: { id: string; title: string; startsAt: number; meters: number; mine: "host" | "joined" | "invited" | null; joined: Joined[]; state: string; private: boolean; code?: string; end?: End | null; board?: ResultRow[] }; follow: string; screen?: { tv: string; overlay: string } };
type RoomSnap = LiveSnap & RaceExtra & { end?: End | null; optCloseAt?: number; capAt?: number };
type Boat = LiveBoat & { at: number };

export function RaceRoom({ lobby, onClose }: { lobby: { id: string; title: string }; onClose: () => void }) {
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
  const [pick, setPick] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  /* ← RACE from the monitor: the field, until YOUR MONITOR. */
  const [board, setBoard] = useState(false);
  const [sureLeave, setSureLeave] = useState(false);
  const [sureOut, setSureOut] = useState(false);
  const [, tick] = useState(0);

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
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(t);
  }, []);

  const snap = s.snap && s.lobby === lobby.id ? (s.snap as RoomSnap) : null;
  const L = info?.lobby ?? null;
  const siteNow = Date.now() + s.skew;
  const gun = snap?.startsAt ?? L?.startsAt ?? 0;
  const meters = snap?.meters ?? L?.meters ?? 5000;
  const toGun = gun ? (gun - siteNow) / 1000 : Infinity;
  const optCloseAt = snap?.optCloseAt ?? gun - 30_000;
  const closed = siteNow >= optCloseAt;
  const inRace = L?.mine === "joined" || L?.mine === "host";
  const ergOn = erg?.phase === "live";
  const demo = !!erg?.demo;
  const end: End | null = snap?.end ?? L?.end ?? null;
  const phase: "pre" | "live" | "done" = !gun || toGun > 0 ? "pre" : end ? "done" : "live";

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
  if (inRace && ergOn && erg && toGun <= 0 && snap?.me && erg.live.meters > 0) {
    const v = erg.live;
    const mine: Boat = { k: snap.me, name: me.me?.displayName ?? "You", room: false, m: v.meters, t: v.elapsedS, spm: v.spm, pace: v.pace, ended: v.ended || v.meters >= meters, age: 0, at: Math.min(meters, v.meters) };
    const i = boats.findIndex((b) => b.k === snap.me);
    if (i >= 0) boats[i] = mine;
    else boats.push(mine);
  }
  boats.sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.at - a.at));
  const meIdx = snap?.me ? boats.findIndex((b) => b.k === snap.me) : -1;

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

  const pickRower = (j: Joined) => (j.num ? setProfile(j.num) : null);
  const director = !!snap?.director;
  const title = L?.title ?? lobby.title;

  /* ---- the racer's monitor ---- */
  if (showMonitor && erg) {
    const place = meIdx >= 0 ? `${ordinal(meIdx + 1)} / ${boats.length}` : "";
    return (
      <Modal visible animationType="none" presentationStyle="fullScreen" supportedOrientations={ORIENT} onRequestClose={() => setBoard(true)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
          <RaceMonitor erg={erg} badge={place} onBack={() => setBoard(true)} onDone={() => setBoard(true)} page={<Placement boats={boats} me={snap?.me} meters={meters} wide={wide} onPick={setPick} />} />
          {beat === 0 ? <Beat beat={0} /> : null}
          {pick && snap ? <RacerSheet wave={snap.wave} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} /> : null}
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
      {/* THE SHARE, where the bell is on the app's other screens (owner, 2026-12-15). */}
      <Pressable accessibilityRole="button" accessibilityLabel="Share this race" onPress={() => setShare(true)} hitSlop={10} style={({ pressed }) => ({ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: K.ink, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
        <Text style={kmono(10, K.ink, 0.12)}>Share</Text>
      </Pressable>
    </View>
  );

  const titleBlock = (
    <View>
      <Text style={kmono(11)}>{`${dist(meters)}${L?.private ? " · private" : ""}${L?.code && L.mine ? ` · code ${L.code}` : ""}`}</Text>
      <Text numberOfLines={2} style={{ fontFamily: F.black, fontSize: 34, lineHeight: 38, color: K.ink, textTransform: "uppercase", marginTop: 6 }}>{title}</Text>
      {director ? <RaceBar lobby={{ id: lobby.id, title }} snap={snap} /> : null}
    </View>
  );

  /* ---- after the gun: the field, then the results ---- */
  if (phase !== "pre") {
    const leader = boats[0];
    const home = boats.filter((b) => b.ended).length;
    const res: ResultRow[] = end?.board ?? L?.board ?? [];
    return (
      <Modal visible animationType="slide" presentationStyle="fullScreen" supportedOrientations={ORIENT} onRequestClose={close}>
        <StatusBar barStyle="light-content" />
        <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
          {head}
          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, width: "100%", maxWidth: 760, alignSelf: "center" }}>
            {titleBlock}
            {phase === "done" ? (
              <Results res={res} end={end} me={snap?.me} meters={meters} onPick={(k) => (boats.some((b) => b.k === k) ? setPick(k) : null)} />
            ) : (
              <>
                {/* WHAT A WATCHER READS FIRST (owner, 2026-12-15: "who the leader is, how many people are
                    there"): the race's clock, the leader and what they have left, how many are home. */}
                <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: 16 }}>
                  <View>
                    <Text style={kmono(10)}>Race clock</Text>
                    <Text style={{ fontFamily: F.black, fontSize: 44, lineHeight: 48, color: K.ink, fontVariant: ["tabular-nums"] }}>{whole(-toGun)}</Text>
                  </View>
                  {leader ? (
                    <View style={{ alignItems: "flex-end", flexShrink: 1, marginLeft: 12 }}>
                      <Text style={kmono(10)}>Leader</Text>
                      <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 20, color: K.ink, textTransform: "uppercase" }}>{leader.k === snap?.me ? "You" : leader.name}</Text>
                      <Text style={[kmono(11, K.ink, 0.06), { fontVariant: ["tabular-nums"] }]}>{leader.ended ? `Home ${whole(leader.t)}` : `${Math.max(0, Math.round(meters - leader.at)).toLocaleString("en-US")} m to go`}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[kmono(10, K.gray, 0.12), { marginTop: 8 }]}>{`${boats.length - home} racing · ${home} home${snap?.capAt ? ` · limit ${whole((snap.capAt - gun) / 1000)}` : ""}`}</Text>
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
              <Big label="Your monitor" onPress={() => setBoard(false)} />
            </View>
          ) : null}
          {beat !== null ? <Beat beat={beat} /> : null}
        </SafeAreaView>
        {pick && snap ? <RacerSheet wave={snap.wave} lobbyId={lobby.id} boat={boats.find((b) => b.k === pick) ?? null} boats={boats} me={snap.me} meters={meters} onClose={() => setPick(null)} /> : null}
        {share ? <ShareSheet title={title} code={snap?.code ?? L?.code} follow={snap?.follow ?? info?.follow} screen={snap?.screen ?? info?.screen} onClose={() => setShare(false)} /> : null}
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
        return (
          <Pressable key={`${j.name}-${i}`} accessibilityRole={j.num ? "button" : undefined} disabled={!j.num} onPress={() => pickRower(j)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 50, borderBottomWidth: 1, borderColor: K.line, backgroundColor: pressed ? "#161616" : j.me ? "#111a22" : "transparent" })}>
            {/* A dot: their PM5 is on and talking to the race. */}
            <View style={{ width: 8, height: 8, borderRadius: 4, marginRight: 12, backgroundColor: on ? K.green : K.line }} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: j.me ? F.black : F.bold, fontSize: 16, color: K.ink, textTransform: j.me ? "uppercase" : "none" }}>{j.me ? "You" : j.name}</Text>
            <Text style={[kmono(12, j.best ? K.ink : K.dim, 0.04), { fontVariant: ["tabular-nums"] }]}>{j.best ? `${dist(meters)} ${j.best}` : "—"}</Text>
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
        <Text style={[kmono(11, K.gray, 0.12), { textAlign: "center", paddingVertical: 6 }]}>Opting in has closed</Text>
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
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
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
                <Text style={[kmono(10), { marginTop: 18, marginBottom: 6 }]}>{`Racers · best ${dist(meters)}`}</Text>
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
      {share ? <ShareSheet title={title} code={snap?.code ?? L?.code} follow={snap?.follow ?? info?.follow} screen={snap?.screen ?? info?.screen} onClose={() => setShare(false)} /> : null}
      {profile !== null ? (
        <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setProfile(null)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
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
function Beat({ beat }: { beat: number }) {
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

/* RACE MODULE — swap for live/RaceModule after merge.
   WHERE THE RACER SITS, the monitor's race page (owner, 2026-12-15: "where I'm sitting at in the race
   ... who's ahead of me and who's behind me"): the place big, then the two boats ahead and the two
   behind as the TV wall's rows (place, name, meters, the gap in meters and seconds), the leader above
   them when not among them. A line tapped is that rower (RacerSheet). In the monitor's own colours. */
function Placement({ boats, me, meters, wide, onPick }: { boats: Boat[]; me?: string; meters: number; wide: boolean; onPick: (k: string) => void }) {
  const i = me ? boats.findIndex((b) => b.k === me) : -1;
  const mine = i >= 0 ? boats[i] : null;
  if (!mine) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.ink} /></View>;
  const from = Math.max(0, i - 2);
  const near = boats.slice(from, Math.min(boats.length, i + 3));
  const speed = mine.pace > 0 ? 500 / mine.pace : 4;
  const gap = (b: Boat) => {
    if (b === mine) return mine.ended ? whole(mine.t) : `${Math.round(mine.at).toLocaleString("en-US")} m`;
    if (b.ended && mine.ended) return `${b.t < mine.t ? "−" : "+"}${whole(Math.abs(b.t - mine.t))}`;
    if (b.ended) return `Home ${whole(b.t)}`;
    const d = b.at - mine.at;
    return `${d >= 0 ? "+" : "−"}${Math.abs(Math.round(d))} m · ${(Math.abs(d) / speed).toFixed(1)} s`;
  };
  const row = (b: Boat, p: number) => {
    const self = b === mine;
    return (
      <Pressable key={b.k} accessibilityRole="button" onPress={() => onPick(b.k)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: wide ? 38 : 52, paddingHorizontal: 12, borderTopWidth: 1, borderColor: C.line, backgroundColor: self ? C.ink : pressed ? C.pale : "transparent" })}>
        <Text style={{ width: 40, fontFamily: F.black, fontSize: wide ? 16 : 18, color: self ? C.paper : C.ink, fontVariant: ["tabular-nums"] }}>{p}</Text>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: self ? F.black : F.bold, fontSize: wide ? 16 : 18, color: self ? C.paper : C.ink, textTransform: self ? "uppercase" : "none" }}>{self ? "You" : b.name}</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.monoBold, fontSize: 14, color: self ? C.paper : C.ink, fontVariant: ["tabular-nums"] }}>{gap(b)}</Text>
      </Pressable>
    );
  };
  const big = (
    <View style={wide ? { flex: 1, justifyContent: "center" } : { marginBottom: 14 }}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2.4, color: C.gray }}>{`PLACE · OF ${boats.length}`}</Text>
      <Text style={{ fontFamily: F.black, fontSize: wide ? 96 : 120, lineHeight: wide ? 100 : 126, color: C.ink, letterSpacing: -3 }}>{ordinal(i + 1)}</Text>
      <Text style={{ fontFamily: F.monoBold, fontSize: 13, letterSpacing: 2, color: C.ink }}>{mine.ended ? `HOME ${whole(mine.t)}` : `${Math.max(0, Math.round(meters - mine.at)).toLocaleString("en-US")} M TO GO`}</Text>
    </View>
  );
  return (
    <View style={{ flex: 1, flexDirection: wide ? "row" : "column", justifyContent: "center", gap: wide ? 28 : 0 }}>
      {big}
      <View style={wide ? { flex: 1.3, justifyContent: "center" } : undefined}>
        {from > 0 && !wide ? (
          <>
            {row(boats[0], 1)}
            <Text style={{ textAlign: "center", color: C.gray, fontFamily: F.mono, fontSize: 12, lineHeight: wide ? 12 : 18 }}>···</Text>
          </>
        ) : null}
        {near.map((b, j) => row(b, from + j + 1))}
        <View style={{ borderTopWidth: 1, borderColor: C.line }} />
      </View>
    </View>
  );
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
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: self ? F.black : F.bold, fontSize: 16, color: K.ink, textTransform: self ? "uppercase" : "none" }}>{self ? "You" : r.name}</Text>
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
   on different devices"): the follow link for a phone, the TV wall, the stream overlay. */
function ShareSheet({ title, code, follow, screen, onClose }: { title: string; code?: string; follow?: string; screen?: { tv: string; overlay: string }; onClose: () => void }) {
  const [copied, setCopied] = useState("");
  const line = (label: string, path: string | undefined, sharePhone = false) =>
    path ? (
      <View key={label} style={{ paddingVertical: 14, borderBottomWidth: 1, borderColor: K.line }}>
        <Text style={{ fontFamily: F.bold, fontSize: 17, color: K.ink }}>{label}</Text>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
          {sharePhone ? <Chip label="Share" fill onPress={() => void shareRace(title, path)} /> : null}
          <Chip label={copied === label ? "Copied" : "Copy"} fill={!sharePhone} onPress={() => void copyLink(`${SITE}${path}`).then(() => (setCopied(label), setTimeout(() => setCopied(""), 2000)))} />
          {sharePhone ? null : <Chip label="Open" onPress={() => void Linking.openURL(`${SITE}${path}`).catch(() => null)} />}
        </View>
      </View>
    ) : null;
  return (
    <Modal visible transparent animationType="slide" supportedOrientations={ORIENT} onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} onPress={onClose} />
      <View style={{ backgroundColor: "#0b0b0b", borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: K.line, padding: 22, paddingBottom: 40 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
          <Text style={{ fontFamily: F.black, fontSize: 24, color: K.ink, textTransform: "uppercase" }}>Share</Text>
          {code ? <Text style={kmono(12, K.ink, 0.24)}>{`Code ${code}`}</Text> : null}
        </View>
        {line("Follow on a phone", follow, true)}
        {line("TV wall", screen?.tv)}
        {line("Stream overlay", screen?.overlay)}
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
