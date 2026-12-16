import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Modal, Pressable, SafeAreaView, ScrollView, Text, View } from "react-native";
import { api } from "../api";
import { devFor } from "../arcade/gate";
import type { Erg } from "../erg/useErg";
import { BackIcon } from "../icons";
import { MAX_W } from "../layout";
import { Logo } from "../logo";
import { useLogSwipe } from "../logSwipe";
import { useSession } from "../session";
import { C, F, fmtClock, fmtInt, isDark } from "../theme";
import { Avatar, Btn } from "../ui";
import { Wordmark } from "../wordmark";
import { LOBBIES_PATH, OpenSheet, type LobbyList } from "./Lobbies";
import { useLobbyLook, type LobbyLook } from "./lobbyLook";
import { rankJoinable, rowersOf, useRaceExtras, type RaceExtra } from "./RaceCards";
import { ErgLight, ErgSheet, TelemetryBadge, ergId } from "./TelemetryBadge";

/* THE CONNECTED SCREEN: a PM5 is connected, the piece not picked yet.
 *
 * 12-15 (owner, at the gym): "+ → connect → What are you rowing ... the UI of this screen should change
 * ... a pre-rowing lobby"; "Top right: a connection status icon ... Disconnect moves up there. Top
 * left: back button; swipe right to go back where you were"; "This screen is where you find races to
 * join or set your workout". Two looks were built, Question and Lobby, in ROW Dev.
 *
 * 12-16, LIVE FOR EVERY ROWER (owner: "I like the not question version better. However ... I like the
 * way that we call out the race better on the 'what are you rowing' one"; "we make those changes, and
 * then we can probably just push the connected screen live"): the Lobby look, with the Question look's
 * black RACE bar, is look 1 and the store app's; the old store screen ("What are you rowing", Race,
 * Disconnect, ← APP) is gone. Its head is the logo with the blue, not ROW in big black letters ("It
 * should be like our logo plus the blue"); the round PM5 pill is the TELEMETRY badge (TelemetryBadge
 * .tsx), and what it opens slides up.
 *
 * FIVE MORE LOOKS (owner: "give me 5 different ones"), ROW Dev's alone, picked in Settings ›
 * Developer › Connected screen (lobbyLook.ts). Every look has the same things: back, the badge, the
 * workout picker with Row, the race callout, the arcade where there is one.
 *
 *   1 LOBBY       the logo, the picker, the RACE bar.
 *   2 PANEL       the PM5's own screen drawn up top (its number, clock, meters, drag), then the rest.
 *   3 TWO DOORS   ROW and RACE side by side; the door picked opens under them.
 *   4 RACE FIRST  the next race big at the top (or Start a race), your own row under it.
 *   5 NIGHT       white on black; the picker on a card.
 *   6 BADGE       the telemetry badge big in the middle of the page, the rest on a panel under it.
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
   rankJoinable: how many are in against how long to the gun). `off`: the site would not say (races not
   open to this rower yet): no race callout is drawn at all. */
export function useRaces(): { races: Race[] | null; off: boolean; reload: () => void } {
  const [list, setList] = useState<LobbyList | null>(null);
  const [off, setOff] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    let on = true;
    api<LobbyList>(LOBBIES_PATH)
      .then((l) => {
        if (!on) return;
        setOff(false);
        setList(l);
      })
      .catch(() => {
        if (!on) return;
        setList((x) => {
          if (!x) setOff(true);
          return x;
        });
      });
    const t = setTimeout(() => setN((x) => x + 1), 30_000);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [n]);
  const seen = new Set<string>();
  const races = list ? rankJoinable([...list.invites, ...list.mine, ...list.open].filter((l) => !(l.locked && l.mine === null) && !seen.has(l.id) && (seen.add(l.id), true))) : null;
  return { races, off, reload: () => setN((x) => x + 1) };
}

export function Connected({ erg, tally, picker, onBack, onDisconnect, onRoom, arcade }: { erg: Erg; /* What was rowed on this erg before (RowScreen useErgTallies). */ tally: string; /* The workout picker, with Row (WorkoutPicker.tsx). */ picker: ReactNode; /* Back where the plus was pressed; the monitor stays connected. */ onBack: () => void; onDisconnect: () => void; onRoom: (r: { id: string; title: string }) => void; /* Play the arcade, where there is one (arcade/gate.ts). */ arcade?: () => void }) {
  const { me } = useSession();
  const picked = useLobbyLook();
  /* The looks are ROW Dev's: everybody else has look 1, whatever the phone kept. */
  const look: LobbyLook = devFor(me) ? picked : 1;
  const { races, off, reload } = useRaces();
  const [list, setList] = useState(false);
  const [status, setStatus] = useState(false);
  const [making, setMaking] = useState(false);
  /* SWIPE RIGHT GOES BACK, under the finger (src/logSwipe.tsx, 12-16). */
  const swipe = useLogSwipe(onBack);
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
  const raceRows = (dark: boolean) => <RaceRows races={races} dark={dark} onOpen={open} onStart={() => setMaking(true)} />;
  const raceBar = off ? null : <RaceBar races={races} onPress={() => setList(true)} />;
  const arcadeBtn = arcade ? <Btn label="Play the arcade" quiet onPress={arcade} style={{ marginTop: 12 }} /> : null;
  const badge = <TelemetryBadge erg={erg} onPress={() => setStatus(true)} />;
  const p = { erg, tally, picker, races, off, raceBar, raceRows, arcadeBtn, badge, onBack, onBadge: () => setStatus(true), onList: () => setList(true), onOpen: open, onStart: () => setMaking(true) };

  return (
    <View style={{ flex: 1, backgroundColor: look === 5 ? K.bg : C.paper }} {...swipe}>
      {look === 1 ? <Lobby {...p} /> : look === 2 ? <Panel {...p} /> : look === 3 ? <Doors {...p} /> : look === 4 ? <RaceFirst {...p} /> : look === 5 ? <Night {...p} /> : <BadgeLook {...p} />}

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
              {raceRows(true)}
            </ScrollView>
          </SafeAreaView>
          {start}
        </Modal>
      ) : (
        start
      )}

      {status ? <ErgSheet erg={erg} tally={tally} onClose={() => setStatus(false)} onDisconnect={onDisconnect} /> : null}
    </View>
  );
}

type LookProps = {
  erg: Erg;
  tally: string;
  picker: ReactNode;
  races: Race[] | null;
  off: boolean;
  raceBar: ReactNode;
  raceRows: (dark: boolean) => ReactNode;
  arcadeBtn: ReactNode;
  badge: ReactNode;
  onBack: () => void;
  onBadge: () => void;
  onList: () => void;
  onOpen: (r: Race) => void;
  onStart: () => void;
};

/* The page's column: a phone's width on an iPad. */
const col = { paddingHorizontal: 20, paddingBottom: 40, width: "100%" as const, maxWidth: MAX_W, alignSelf: "center" as const };

/* THE BAR: back at the left, the badge (or what a look puts there) at the right. */
function TopBar({ onBack, right, mid, ink = C.ink }: { onBack: () => void; right?: ReactNode; mid?: ReactNode; ink?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 8, paddingRight: 16, paddingTop: 6, minHeight: 62, gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={({ pressed }) => ({ width: 52, height: 52, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
        <BackIcon size={28} color={ink} />
      </Pressable>
      {mid ? <View style={{ flex: 1, alignItems: "center" }}>{mid}</View> : null}
      {right ?? <View />}
    </View>
  );
}

/* ---------------------------------------------------------------- 1 LOBBY (the store app's) */

function Lobby({ picker, raceBar, arcadeBtn, badge, onBack }: LookProps) {
  return (
    <>
      <TopBar onBack={onBack} right={badge} />
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={col}>
        <View style={{ marginTop: 14, marginBottom: 24 }}>
          <Wordmark cap={34} />
        </View>
        {picker}
        {raceBar}
        {arcadeBtn}
      </ScrollView>
    </>
  );
}

/* ---------------------------------------------------------------- 2 PANEL */

/* THE PM5'S OWN SCREEN, up top: what the monitor says this second (its clock, its meters, the drag),
   on the grey of its display, under its number and the light. A press opens the sheet, as the badge. */
function Panel({ erg, tally, picker, raceBar, arcadeBtn, onBack, onBadge }: LookProps) {
  const l = erg.live;
  const lost = !!erg.error;
  const lcd = isDark() ? { bg: "#1b1d1a", ink: "#d7dccf", dim: "#7d8476", edge: "#3a3a3a" } : { bg: "#C9CFC0", ink: "#1d221b", dim: "#5d6656", edge: "#000000" };
  return (
    <>
      <TopBar onBack={onBack} mid={<Wordmark cap={16} />} right={<View style={{ width: 52 }} />} />
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={col}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Telemetry, ${ergId(erg)}`} onPress={onBadge} style={({ pressed }) => ({ marginTop: 6, borderRadius: 10, backgroundColor: "#000000", padding: 10, opacity: pressed ? 0.85 : 1, borderWidth: isDark() ? 1 : 0, borderColor: lcd.edge })}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4, paddingBottom: 10 }}>
            <Logo size={22} color="#FFFFFF" />
            <Text style={{ flex: 1, fontFamily: F.monoBold, fontSize: 10, letterSpacing: 1.8, color: "#FFFFFF" }}>TELEMETRY</Text>
            <Text style={{ fontFamily: F.mono, fontSize: 11, letterSpacing: 1, color: lost ? "#FF4D4D" : "#BDBDBD" }}>{ergId(erg)}</Text>
            <ErgLight lost={lost} size={8} />
          </View>
          <View style={{ borderRadius: 6, backgroundColor: lcd.bg, paddingHorizontal: 14, paddingVertical: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
              <View>
                <Text style={mono(10, lcd.dim)}>Time</Text>
                <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 46, color: lcd.ink, fontVariant: ["tabular-nums"] }}>{fmtClock(l.elapsedS, false)}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={mono(10, lcd.dim)}>Meters</Text>
                <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 46, color: lcd.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(Math.floor(l.meters))}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8, borderTopWidth: 1, borderColor: lcd.dim, paddingTop: 8 }}>
              <Text style={mono(11, lcd.ink)}>{l.drag ? `Drag ${l.drag}` : "Drag —"}</Text>
              <Text style={mono(11, lcd.ink)}>{lost ? "Lost" : "Waiting"}</Text>
            </View>
          </View>
          {tally ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: "#BDBDBD", marginTop: 10, marginHorizontal: 4 }}>{tally}</Text> : null}
        </Pressable>
        <View style={{ marginTop: 24 }}>{picker}</View>
        {raceBar}
        {arcadeBtn}
      </ScrollView>
    </>
  );
}

/* ---------------------------------------------------------------- 3 TWO DOORS */

function Doors({ picker, races, off, raceRows, arcadeBtn, badge, onBack }: LookProps) {
  const [door, setDoor] = useState<"row" | "race">("row");
  const n = races?.length ?? 0;
  const tile = (k: "row" | "race", word: string, sub: string) => {
    const on = door === k;
    const black = k === "race";
    return (
      <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setDoor(k)} style={({ pressed }) => ({ flex: 1, minHeight: 116, borderRadius: 12, padding: 14, justifyContent: "space-between", backgroundColor: black ? K.bg : C.paper, borderWidth: on ? 3 : 1, borderColor: on ? C.accent : black ? (isDark() ? "#3a3a3a" : K.bg) : C.line, opacity: pressed ? 0.8 : 1 })}>
        {k === "row" ? <Logo size={34} /> : <Text style={{ fontFamily: F.black, fontSize: 34, lineHeight: 36, color: K.ink, fontVariant: ["tabular-nums"] }}>{races ? fmtInt(n) : " "}</Text>}
        <View>
          <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: black ? K.ink : C.ink, textTransform: "uppercase" }}>{word}</Text>
          <Text numberOfLines={1} style={mono(10.5, black ? K.gray : C.gray)}>{sub}</Text>
        </View>
      </Pressable>
    );
  };
  return (
    <>
      <TopBar onBack={onBack} right={badge} />
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={col}>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
          {tile("row", "Row", "Your workout")}
          {off ? null : tile("race", "Race", races ? (n ? "To join" : "Start one") : "")}
        </View>
        {door === "row" || off ? (
          <View style={{ marginTop: 22 }}>{picker}</View>
        ) : (
          <View style={{ marginTop: 18, marginHorizontal: -20, paddingHorizontal: 20, paddingBottom: 22, backgroundColor: K.bg, borderTopWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a" }}>{raceRows(true)}</View>
        )}
        {arcadeBtn}
      </ScrollView>
    </>
  );
}

/* ---------------------------------------------------------------- 4 RACE FIRST */

function RaceFirst({ picker, races, off, arcadeBtn, badge, onBack, onOpen, onStart, onList }: LookProps) {
  const next = races?.[0];
  const extras = useRaceExtras(next ? [next.id] : []);
  const x = next ? extras[next.id] : undefined;
  return (
    <>
      <TopBar onBack={onBack} right={badge} />
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={col}>
        {off ? null : (
          <View style={{ marginTop: 6, borderRadius: 12, backgroundColor: K.bg, padding: 18, borderWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a" }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={mono(11, K.gray)}>{next ? "Next race" : "Races"}</Text>
              {races && races.length > 1 ? (
                <Pressable accessibilityRole="button" onPress={onList} hitSlop={10}>
                  <Text style={mono(11, K.ink)}>{`All ${races.length} ›`}</Text>
                </Pressable>
              ) : null}
            </View>
            {!races ? <ActivityIndicator color={K.ink} style={{ marginVertical: 26 }} /> : null}
            {next ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`${fmtInt(next.meters)} meters, ${soon(next)}, ${next.title}`} onPress={() => onOpen(next)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
                <Text style={{ fontFamily: F.black, fontSize: 54, lineHeight: 60, color: K.ink, marginTop: 6, fontVariant: ["tabular-nums"] }}>{`${fmtInt(next.meters)} m`}</Text>
                <Text style={{ fontFamily: F.black, fontSize: 22, color: K.ink, fontVariant: ["tabular-nums"] }}>{soon(next)}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 }}>
                  <Faces x={x} />
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: K.ink }}>
                    {next.title}
                    <Text style={{ color: K.gray }}>{`  ·  ${rowersOf(next.joined.length)}`}</Text>
                  </Text>
                  <Text style={{ fontFamily: F.black, fontSize: 26, color: K.ink }}>›</Text>
                </View>
              </Pressable>
            ) : races ? (
              <Text style={{ fontFamily: F.black, fontSize: 28, lineHeight: 32, color: K.ink, marginTop: 8 }}>None open</Text>
            ) : null}
            <Pressable accessibilityRole="button" onPress={onStart} style={({ pressed }) => ({ marginTop: 16, height: 50, borderRadius: 12, borderWidth: 1, borderColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
              <Text style={{ fontFamily: F.black, fontSize: 15, color: K.ink, textTransform: "uppercase" }}>Start a race</Text>
            </Pressable>
          </View>
        )}
        <Text style={[mono(11, C.gray), { marginTop: 26, marginBottom: 12 }]}>{off ? "Your row" : "Or your own row"}</Text>
        {picker}
        {arcadeBtn}
      </ScrollView>
    </>
  );
}

/* ---------------------------------------------------------------- 5 NIGHT */

function Night({ picker, races, off, arcadeBtn, badge, onBack, onList, tally }: LookProps) {
  return (
    <>
      <TopBar onBack={onBack} right={badge} ink={K.ink} />
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={col}>
        <View style={{ marginTop: 6 }}>
          <Wordmark cap={34} markColor="#4FB3EA" color={K.ink} />
        </View>
        {tally ? <Text style={[mono(10.5, K.gray), { marginTop: 10 }]}>{tally}</Text> : null}
        <View style={{ marginTop: 20, borderRadius: 14, backgroundColor: C.paper, padding: 16, borderWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a" }}>{picker}</View>
        {off ? null : <RaceBar races={races} outline onPress={onList} />}
        {arcadeBtn}
      </ScrollView>
    </>
  );
}

/* ---------------------------------------------------------------- 6 BADGE */

function BadgeLook({ erg, tally, picker, raceBar, arcadeBtn, onBack, onBadge }: LookProps) {
  return (
    <>
      <TopBar onBack={onBack} />
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={[col, { flexGrow: 1, paddingBottom: 0 }]}>
        <View style={{ alignItems: "center", marginTop: 18, marginBottom: 34 }}>
          <TelemetryBadge erg={erg} onPress={onBadge} k={1.7} />
          {tally ? <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.gray, marginTop: 12, textAlign: "center" }}>{tally}</Text> : null}
        </View>
        <View style={{ flexGrow: 1, marginHorizontal: -20, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 60, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: C.tint, borderTopWidth: 1, borderColor: C.line }}>
          {picker}
          {raceBar}
          {arcadeBtn}
        </View>
      </ScrollView>
    </>
  );
}

/* ---------------------------------------------------------------- the races */

/* THE RACE BAR (the Question look's, kept: owner, 2026-12-16, "I like the way that we call out the race
   better on the 'what are you rowing' one"): RACE, how many can be joined, ›. White on black. */
function RaceBar({ races, onPress, outline }: { races: Race[] | null; onPress: () => void; /* On a black page: an edge round it. */ outline?: boolean }) {
  const line = !races ? "" : !races.length ? "None open" : `${races.length} to join`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Race. ${line}`} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12, minHeight: 64, paddingHorizontal: 18, backgroundColor: K.bg, borderWidth: outline || isDark() ? 1 : 0, borderColor: "#3a3a3a", opacity: pressed ? 0.85 : 1 })}>
      <Text style={{ flex: 1, fontFamily: F.black, fontSize: 22, color: K.ink, textTransform: "uppercase" }}>Race</Text>
      {line ? <Text style={mono(11, K.gray)}>{line}</Text> : null}
      <Text style={{ fontFamily: F.black, fontSize: 22, color: K.ink }}>›</Text>
    </Pressable>
  );
}

function Faces({ x }: { x?: RaceExtra }) {
  if (!x?.faces.length) return null;
  return (
    <View style={{ flexDirection: "row" }}>
      {x.faces.slice(0, 5).map((f, i) => (
        <View key={`${f.name}-${i}`} style={{ marginLeft: i ? -8 : 0, borderRadius: 16, borderWidth: 2, borderColor: K.bg }}>
          <Avatar uri={f.avatar} name={f.name} num={f.num || null} size={26} />
        </View>
      ))}
    </View>
  );
}

/* THE RACES TO JOIN, white on black as races are. A press opens the race room; then START A RACE. */
function RaceRows({ races, onOpen, onStart }: { races: Race[] | null; dark: boolean; onOpen: (r: Race) => void; onStart: () => void }) {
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
        <Faces x={x} />
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: K.ink }}>
          {r.title}
          <Text style={{ color: K.gray }}>{`  ·  ${rowersOf(n)}${yours ? "  ·  You're in" : r.mine === "invited" ? "  ·  Invited" : ""}`}</Text>
        </Text>
        <Text style={{ fontFamily: F.black, fontSize: 24, color: K.ink }}>›</Text>
      </View>
    </Pressable>
  );
}
