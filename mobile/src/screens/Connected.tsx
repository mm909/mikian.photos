import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Modal, PanResponder, Pressable, SafeAreaView, ScrollView, Text, View } from "react-native";
import { api } from "../api";
import type { Erg } from "../erg/useErg";
import { BackIcon } from "../icons";
import { MAX_W } from "../layout";
import { C, F, fmtInt, isDark } from "../theme";
import { Btn } from "../ui";
import { LOBBIES_PATH, OpenSheet, type LobbyList } from "./Lobbies";
import { useLobbyLook } from "./lobbyLook";
import { rankJoinable, rowersOf, useRaceExtras, type RaceExtra } from "./RaceCards";
import { Avatar } from "../ui";

/* THE CONNECTED SCREEN, ROW DEV'S (owner, 2026-12-15, at the gym: "+ → connect → What are you rowing ...
 * the UI of this screen should change ... a pre-rowing lobby"; "Top right: a connection status icon ...
 * Disconnect moves up there. Top left: back button; swipe right to go back where you were"; "This screen
 * is where you find races to join or set your workout ... ordered by start time, with distances and how
 * many are in now"). Two looks, picked in Settings › Developer › Connected screen (lobbyLook.ts):
 *
 *   1 QUESTION  What are you rowing, the picker, Row; RACE opens the races you can join.
 *   2 LOBBY     Two blocks on one page: ROW (the picker) and RACE (the races, Start a race).
 *
 * A race pressed opens its race room (RaceRoom.tsx, held by RowScreen so it outlives this screen). */

type Race = LobbyList["open"][number];
const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", line: "#262626" };
const mono = (size: number, color: string) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
const hhmm = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const soon = (r: Race) => {
  const m = Math.ceil((r.startsAt - Date.now()) / 60_000);
  return m <= 60 ? `In ${Math.max(1, m)} min` : new Date(r.startsAt).toDateString() === new Date().toDateString() ? hhmm(r.startsAt) : new Date(r.startsAt).toLocaleDateString([], { weekday: "short" }) + " " + hhmm(r.startsAt);
};

/* THE RACES YOU CAN STILL OPT INTO (owner, 2026-12-15: "ONLY races you can still join (not started, opt-in
   not closed). No live ones there"): yours, your invites and the open ones, best first (RaceCards.tsx
   rankJoinable: how many are in against how long to the gun). */
function useRaces(): { races: Race[] | null; reload: () => void } {
  const [list, setList] = useState<LobbyList | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let on = true;
    api<LobbyList>(LOBBIES_PATH)
      .then((l) => on && setList(l))
      .catch(() => on && setList((x) => x ?? { ok: false, open: [], invites: [], mine: [], history: [], invitesOff: false }));
    const t = setTimeout(() => setN((x) => x + 1), 30_000);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [n]);
  const seen = new Set<string>();
  const races = list ? rankJoinable([...list.invites, ...list.mine, ...list.open].filter((l) => !(l.locked && l.mine === null) && !seen.has(l.id) && (seen.add(l.id), true))) : null;
  return { races, reload: () => setN((x) => x + 1) };
}

export function Connected({ erg, tally, picker, onBack, onDisconnect, onRoom, arcade }: { erg: Erg; /* What was rowed on this erg before (RowScreen useErgTallies). */ tally: string; /* The workout picker, with Row (WorkoutPicker.tsx). */ picker: ReactNode; /* Back where the plus was pressed; the monitor stays connected. */ onBack: () => void; onDisconnect: () => void; onRoom: (r: { id: string; title: string }) => void; /* Play the arcade, where there is one (arcade/gate.ts). */ arcade?: () => void }) {
  const look = useLobbyLook();
  const { races, reload } = useRaces();
  const [list, setList] = useState(false);
  const [status, setStatus] = useState(false);
  const [making, setMaking] = useState(false);
  /* SWIPE RIGHT GOES BACK (owner, 2026-12-15), as a swipe from the edge does over the app's pages. */
  const backRef = useRef(onBack);
  backRef.current = onBack;
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => g.dx > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2.2,
      onPanResponderRelease: (_e, g) => {
        if (g.dx > 80 || g.vx > 0.6) backRef.current();
      },
    }),
  ).current;
  const open = (r: Race) => {
    setList(false);
    onRoom({ id: r.id, title: r.title });
  };
  const start = making ? (
    <OpenSheet
      onClose={() => {
        setMaking(false);
        reload();
      }}
      onOpen={async (b) => {
        try {
          return await api<Record<string, unknown>>(LOBBIES_PATH, { body: { action: "open", ...b } });
        } catch {
          return null;
        }
      }}
    />
  ) : null;
  const raceRows = <RaceRows races={races} onOpen={open} onStart={() => setMaking(true)} />;

  return (
    <View style={{ flex: 1 }} {...swipe.panHandlers}>
      <TopBar erg={erg} onBack={onBack} onStatus={() => setStatus(true)} />
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingBottom: 40, width: "100%", maxWidth: MAX_W, alignSelf: "center", justifyContent: look === 1 ? "center" : "flex-start" }}>
        {look === 1 ? (
          <>
            <Text style={{ fontFamily: F.black, fontSize: 34, lineHeight: 38, color: C.ink, marginBottom: 24 }}>
              What are you <Text style={{ color: C.accent }}>rowing</Text>?
            </Text>
            {picker}
            <RaceButton races={races} onPress={() => setList(true)} />
            {arcade ? <Btn label="Play the arcade" quiet onPress={arcade} style={{ marginTop: 12 }} /> : null}
          </>
        ) : (
          <>
            <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 44, color: C.ink, marginTop: 4, textTransform: "uppercase" }}>Row</Text>
            <View style={{ marginTop: 10 }}>{picker}</View>
            {arcade ? <Btn label="Play the arcade" quiet onPress={arcade} style={{ marginTop: 12 }} /> : null}
            <View style={{ marginTop: 34, marginHorizontal: -20, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 26, backgroundColor: K.bg, borderTopWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a" }}>
              <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 44, color: K.ink, textTransform: "uppercase" }}>Race</Text>
              {raceRows}
            </View>
          </>
        )}
      </ScrollView>

      {list ? (
        <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setList(false)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontFamily: F.black, fontSize: 40, color: K.ink, textTransform: "uppercase" }}>Races</Text>
                <Pressable accessibilityRole="button" onPress={() => setList(false)} style={({ pressed }) => ({ height: 52, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1, borderColor: K.line, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
                  <Text style={mono(13, K.ink)}>Done</Text>
                </Pressable>
              </View>
              {raceRows}
            </ScrollView>
          </SafeAreaView>
          {start}
        </Modal>
      ) : (
        start
      )}

      {status ? <StatusSheet erg={erg} tally={tally} onClose={() => setStatus(false)} onDisconnect={() => (setStatus(false), onDisconnect())} /> : null}
    </View>
  );
}

/* THE BAR: back at the left, the connection at the right (a dot: green connected, red lost). */
function TopBar({ erg, onBack, onStatus }: { erg: Erg; onBack: () => void; onStatus: () => void }) {
  const lost = !!erg.error;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingTop: 6, minHeight: 60 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={({ pressed }) => ({ width: 52, height: 52, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
        <BackIcon size={28} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={lost ? "Not connected" : `Connected to ${erg.name || "PM5"}`} onPress={onStatus} hitSlop={8} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, height: 52, paddingHorizontal: 14, borderRadius: 26, borderWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: lost ? C.accent : (erg.demo && !erg.dummy) ? C.gray : "#2fa35a" }} />
        <Text style={{ fontFamily: F.monoBold, fontSize: 13, letterSpacing: 1.6, color: C.ink }}>{(erg.demo && !erg.dummy) ? "DEMO" : "PM5"}</Text>
      </Pressable>
    </View>
  );
}

/* What the dot opens: which monitor, and the way to let it go. */
function StatusSheet({ erg, tally, onClose, onDisconnect }: { erg: Erg; tally: string; onClose: () => void; onDisconnect: () => void }) {
  const lost = !!erg.error;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
        <Pressable onPress={() => null} style={{ backgroundColor: C.paper, padding: 20, paddingBottom: 40 }}>
          <Text style={mono(12, lost ? C.accent : C.gray)}>{lost ? "Not connected" : (erg.demo && !erg.dummy) ? "Demo" : "Connected"}</Text>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 28, color: C.ink, marginTop: 4 }}>{(erg.demo && !erg.dummy) ? "Demo row" : erg.name || "PM5"}</Text>
          {tally && !(erg.demo && !erg.dummy) ? <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.gray, marginTop: 4 }}>{tally}</Text> : null}
          {lost ? <Btn label="Reconnect" onPress={() => (onClose(), erg.connect())} style={{ marginTop: 20 }} /> : null}
          <Btn label={(erg.demo && !erg.dummy) ? "Stop the demo" : "Disconnect"} quiet={lost} onPress={onDisconnect} style={{ marginTop: lost ? 10 : 20 }} />
          <Btn label="Close" quiet onPress={onClose} style={{ marginTop: 10 }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/* RACE on the question: how many are on now, the next one's start. */
function RaceButton({ races, onPress }: { races: Race[] | null; onPress: () => void }) {
  const line = !races ? "" : !races.length ? "None open" : `${races.length} to join`;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12, minHeight: 64, paddingHorizontal: 18, backgroundColor: K.bg, opacity: pressed ? 0.85 : 1 })}>
      <Text style={{ flex: 1, fontFamily: F.black, fontSize: 22, color: K.ink, textTransform: "uppercase" }}>Race</Text>
      {line ? <Text style={mono(11, K.gray)}>{line}</Text> : null}
      <Text style={{ fontFamily: F.black, fontSize: 22, color: K.ink }}>›</Text>
    </Pressable>
  );
}

/* THE RACES TO JOIN, white on black as races are. A press opens the race room; then START A RACE. */
function RaceRows({ races, onOpen, onStart }: { races: Race[] | null; onOpen: (r: Race) => void; onStart: () => void }) {
  const extras = useRaceExtras(races?.map((r) => r.id) ?? []);
  return (
    <View style={{ marginTop: 10 }}>
      {!races ? <ActivityIndicator color={K.ink} style={{ marginVertical: 24 }} /> : null}
      {races && !races.length ? <Text style={{ fontFamily: F.sans, fontSize: 16, color: K.gray, marginVertical: 14 }}>No races right now.</Text> : null}
      {races?.map((r) => (
        <RaceRow key={r.id} r={r} x={extras[r.id]} onPress={() => onOpen(r)} />
      ))}
      <Pressable accessibilityRole="button" onPress={onStart} style={({ pressed }) => ({ marginTop: 18, height: 56, borderRadius: 14, borderWidth: 1, borderColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 17, color: K.ink, textTransform: "uppercase" }}>Start a race</Text>
      </Pressable>
    </View>
  );
}

/* ONE RACE (owner, 2026-12-15: "1) when it starts and how long it is (distance in meters, big), 2) title and
   how many rowers. Profile photos of who's in"). */
function RaceRow({ r, x, onPress }: { r: Race; x?: RaceExtra; onPress: () => void }) {
  const n = r.joined.length;
  const yours = r.mine === "host" || r.mine === "joined";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${fmtInt(r.meters)} meters, ${soon(r)}, ${r.title}, ${rowersOf(n)}`} onPress={onPress} style={({ pressed }) => ({ paddingVertical: 16, borderBottomWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: K.ink, fontVariant: ["tabular-nums"] }}>{`${fmtInt(r.meters)} m`}</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 20, color: K.ink, fontVariant: ["tabular-nums"] }}>{soon(r)}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 }}>
        {x?.faces.length ? (
          <View style={{ flexDirection: "row" }}>
            {x.faces.slice(0, 5).map((f, i) => (
              <View key={`${f.name}-${i}`} style={{ marginLeft: i ? -8 : 0, borderRadius: 16, borderWidth: 2, borderColor: K.bg }}>
                <Avatar uri={f.avatar} name={f.name} num={f.num || null} size={26} />
              </View>
            ))}
          </View>
        ) : null}
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: K.ink }}>
          {r.title}
          <Text style={{ color: K.gray }}>{`  ·  ${rowersOf(n)}${yours ? "  ·  You're in" : r.mine === "invited" ? "  ·  Invited" : ""}`}</Text>
        </Text>
        <Text style={{ fontFamily: F.black, fontSize: 24, color: K.ink }}>›</Text>
      </View>
    </Pressable>
  );
}
