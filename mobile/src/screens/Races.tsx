import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, PanResponder, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { api } from "../api";
import { BackIcon } from "../icons";
import { MAX_W } from "../layout";
import { C, F } from "../theme";
import { LOBBIES_PATH, OpenSheet, type LobbyList } from "./Lobbies";
import { RaceCardTicking, raceLive, rankJoinable, useRaceExtras, type CardAction, type Race } from "./RaceCards";

/* THE RACES PAGE (owner, 2026-12-16: "I need a place where I can browse races that are going to happen,
 * and find and start and have an option to start a race. We're already making sure this is going to be a
 * PAGE, not a little module that flies up"; "You are sitting at your rower ... you are either going to
 * start your own workout or join a race, or you're looking for a race to join"; "Ultimately I would like
 * to be able to browse the races without having to connect my rower"). Opened from the connect page and
 * from the connected screen's race callout (RowScreen.tsx holds it, and the race room over it).
 *
 *   THE HEAD     ← back (a swipe right too), RACES, START at the right ("start a race (button top right
 *                or at the bottom)").
 *   A CODE       "Codes stay (private lobbies don't list; you're shared a code)": the code opens the race;
 *                the rower is asked to it, not put in (lobbies code { peek }), and opts in in the room.
 *   THE LIST     the races you can still opt into, best first (RaceCards.tsx rankJoinable: rowers in
 *                against minutes to the gun), then the ones on the water. One card, the events tab's.
 *                Its button: CONNECT YOUR ROWER, telemetry-branded, before a PM5 is on (it opens the
 *                race room, where the PM5 is connected); OPT IN once one is (the room opens and opts in,
 *                the race's distance written to the PM5). No past races ("I probably don't care about my
 *                past races ... on this section").
 *   EMPTY        "when there's no races ... a prompt to create a race".
 *
 * 12-16b (the owner's review of the PDF, 2026-12-16 evening):
 *   ONE ←        "two back arrows (app top + races) → one; back on Races goes to the log screen". With no
 *                PM5 on, the app's own head (← LOG) is over the page: its ← closes this page (racesBack,
 *                App.tsx back), and the page draws none. With one on, the app's head is down (the monitor's
 *                screen) and the page's own ← is the one.
 *   NO CONNECT   "NEVER more than one 'connect your rower' call; the race browser has none." A card's button
 *                is OPT IN once a PM5 is on; before, none (the card opens the room, where the PM5 is).
 *   FILTERS      "length; starts within 5 / 30 min": chips over the list, one length and one window at a
 *                time; a length is offered only when a race of it is listed. */

/* THE APP'S ← WHILE THIS PAGE IS UP: App.tsx's back() asks here first (true: the page closed). */
let closeRaces: (() => void) | null = null;
export const racesBack = (): boolean => {
  if (!closeRaces) return false;
  closeRaces();
  return true;
};

export type RoomOpen = { id: string; title: string; meters?: number; startsAt?: number; /* Opt in as the room opens (OPT IN on a card, a PM5 on). */ optIn?: boolean };
const mono = (size: number, color: string) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });

/* The list, read now and every half minute; a live race keeps up through its card (useRaceExtras). */
function useRaceList(): { list: LobbyList | null; reload: () => void } {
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
  return { list, reload: () => setN((x) => x + 1) };
}

export function RacesPage({ connected, onRoom, onClose, roomOpen }: { /* A PM5 is on: OPT IN on a card, and the page's own ← (the app's head is down). */ connected: boolean; /* A race room is over the page: read the list again as it closes (in, out, started). */ roomOpen?: boolean; /* Kept for the caller; the page asks for no PM5 any more (12-16b). */ onConnect?: () => void; onRoom: (r: RoomOpen) => void; onClose: () => void }) {
  const { list, reload } = useRaceList();
  /* The app's ← closes this page while it is up (and not under a race room). */
  useEffect(() => {
    if (roomOpen) return;
    closeRaces = onClose;
    return () => {
      if (closeRaces === onClose) closeRaces = null;
    };
  }, [onClose, roomOpen]);
  const [len, setLen] = useState<number | null>(null);
  const [within, setWithin] = useState<5 | 30 | null>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !roomOpen) reload();
    wasOpen.current = !!roomOpen;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomOpen]);
  const [making, setMaking] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  /* SWIPE RIGHT GOES BACK, as on the connected screen. */
  const backRef = useRef(onClose);
  backRef.current = onClose;
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => g.dx > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2.2,
      onPanResponderRelease: (_e, g) => {
        if (g.dx > 80 || g.vx > 0.6) backRef.current();
      },
    }),
  ).current;

  const seen = new Set<string>();
  const every: Race[] = list ? [...list.invites, ...list.mine, ...list.open].filter((l) => l.state !== "done" && !(l.locked && l.mine === null) && !seen.has(l.id) && (seen.add(l.id), true)) : [];
  /* The lengths listed, for the chips; a picked one no longer listed lets go. */
  const lengths = [...new Set(every.map((r) => r.meters))].sort((a, b) => a - b);
  const lenOn = len !== null && lengths.includes(len) ? len : null;
  const all = every.filter((r) => (lenOn === null || r.meters === lenOn) && (within === null || (!raceLive(r) && r.startsAt - Date.now() <= within * 60_000)));
  const joinable = rankJoinable(all);
  /* Opting in closed, the gun not gone yet (the last thirty seconds): listed, nothing to press. */
  const closing = all.filter((r) => !joinable.includes(r) && !raceLive(r)).sort((a, b) => a.startsAt - b.startsAt);
  const onWater = all.filter((r) => !joinable.includes(r) && raceLive(r)).sort((a, b) => a.startsAt - b.startsAt);
  const shown = [...joinable, ...closing, ...onWater];
  const extras = useRaceExtras(shown.map((r) => r.id), onWater.length > 0);
  const open = (r: Race, optIn = false) => onRoom({ id: r.id, title: r.title, meters: r.meters, startsAt: r.startsAt, optIn });
  const actionOf = (r: Race): CardAction | undefined => {
    if (!joinable.includes(r) || r.mine === "joined" || r.mine === "host") return undefined;
    return connected ? { label: "Opt in", kind: "optin", onPress: () => open(r, true) } : undefined;
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }} {...swipe.panHandlers}>
      {/* ONE LINE: the page's name and START; the ← only where the app's own head is down (a PM5 on). */}
      <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: connected ? 6 : 20, paddingRight: 20, paddingTop: 4, minHeight: 60, width: "100%", maxWidth: MAX_W + 40, alignSelf: "center" }}>
        {connected ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onClose} hitSlop={8} style={({ pressed }) => ({ width: 46, height: 52, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
            <BackIcon size={26} />
          </Pressable>
        ) : null}
        <Text style={{ flex: 1, fontFamily: F.black, fontSize: 34, lineHeight: 38, color: C.ink, textTransform: "uppercase" }}>Races</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Start a race" onPress={() => setMaking(true)} hitSlop={8} style={({ pressed }) => ({ height: 44, paddingHorizontal: 16, borderRadius: 10, backgroundColor: C.accent, flexDirection: "row", alignItems: "center", gap: 6, opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ fontFamily: F.black, fontSize: 20, lineHeight: 22, color: C.onAccent }}>+</Text>
          <Text style={{ fontFamily: F.black, fontSize: 15, color: C.onAccent, textTransform: "uppercase" }}>Start</Text>
        </Pressable>
      </View>
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, width: "100%", maxWidth: MAX_W, alignSelf: "center" }}>
        <CodeJoin onOpen={(r) => onRoom(r)} />
        {every.length ? <Filters lengths={lengths} len={lenOn} onLen={setLen} within={within} onWithin={setWithin} /> : null}
        {!list ? <ActivityIndicator color={C.ink} style={{ marginTop: 30 }} /> : null}
        {list && !every.length ? (
          <Empty onStart={() => setMaking(true)} />
        ) : list && !shown.length ? (
          <Text style={[mono(10, C.gray), { marginTop: 24 }]}>None of those</Text>
        ) : (
          <View style={{ marginTop: 18 }}>
            {[...joinable, ...closing].map((r) => (
              <RaceCardTicking key={r.id} r={r} x={extras[r.id]} look={1} onPress={() => open(r)} action={actionOf(r)} />
            ))}
            {onWater.length ? <Text style={[mono(10, C.gray), { marginTop: 14, marginBottom: 8 }]}>On the water</Text> : null}
            {onWater.map((r) => (
              <RaceCardTicking key={r.id} r={r} x={extras[r.id]} look={1} onPress={() => open(r)} />
            ))}
          </View>
        )}
      </ScrollView>
      {making ? (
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
          /* The sheet gone first: one Modal going while another comes is a race iOS can lose. */
          onMade={(r) => setTimeout(() => onRoom(r), 500)}
        />
      ) : null}
    </View>
  );
}

/* HAVE A CODE: digits, as every race's code is; the race opens, the rower asked to it. */
function CodeJoin({ onOpen }: { onOpen: (r: RoomOpen) => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const go = async () => {
    if (code.length < 4 || busy) return;
    setBusy(true);
    setBad("");
    try {
      const r = await api<{ id: string; title?: string; meters?: number; startsAt?: number }>(LOBBIES_PATH, { body: { action: "code", code, peek: true } });
      setCode("");
      onOpen({ id: r.id, title: r.title ?? "", meters: r.meters, startsAt: r.startsAt });
    } catch (e) {
      setBad(e instanceof Error ? e.message : "No race has that code.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ marginTop: 6 }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <TextInput value={code} onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))} onSubmitEditing={() => void go()} placeholder="Have a code?" placeholderTextColor={C.gray} keyboardType="number-pad" inputMode="numeric" maxLength={6} style={{ flex: 1, height: 52, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, fontFamily: F.bold, fontSize: 18, color: C.ink, letterSpacing: 2 }} />
        <Pressable accessibilityRole="button" disabled={code.length < 4 || busy} onPress={() => void go()} style={({ pressed }) => ({ height: 52, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1, borderColor: C.ink, justifyContent: "center", opacity: code.length < 4 || busy ? 0.4 : pressed ? 0.7 : 1 })}>
          <Text style={{ fontFamily: F.black, fontSize: 15, color: C.ink, textTransform: "uppercase" }}>{busy ? "…" : "Join"}</Text>
        </Pressable>
      </View>
      {bad ? <Text style={[mono(10, C.accent), { marginTop: 6 }]}>{bad}</Text> : null}
    </View>
  );
}

/* NO RACES: start one (12-16b: no connect call on this page). */
function Empty({ onStart }: { onStart: () => void }) {
  return (
    <View style={{ marginTop: 36, alignItems: "stretch" }}>
      <Text style={{ fontFamily: F.black, fontSize: 28, lineHeight: 32, color: C.ink }}>No races right now.</Text>
      <Pressable accessibilityRole="button" onPress={onStart} style={({ pressed }) => ({ marginTop: 18, height: 56, borderRadius: 12, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 18, color: C.onAccent, textTransform: "uppercase" }}>Start a race</Text>
      </Pressable>
    </View>
  );
}

/* THE FILTERS (owner's review, 2026-12-16 evening: "Browser filters later: length; starts within 5 / 30
   min"): one row of chips, sideways; a chip pressed again lets go. The window first, then the lengths. */
function Filters({ lengths, len, onLen, within, onWithin }: { lengths: number[]; len: number | null; onLen: (m: number | null) => void; within: 5 | 30 | null; onWithin: (w: 5 | 30 | null) => void }) {
  const chip = (key: string, label: string, on: boolean, onPress: () => void) => (
    <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => ({ height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: on ? C.ink : C.line, backgroundColor: on ? C.ink : "transparent", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? C.paper : C.ink }}>{label}</Text>
    </Pressable>
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, alignItems: "center" }}>
      {chip("w5", "In 5 min", within === 5, () => onWithin(within === 5 ? null : 5))}
      {chip("w30", "In 30 min", within === 30, () => onWithin(within === 30 ? null : 30))}
      {lengths.length > 1 ? <View style={{ width: 1, height: 22, backgroundColor: C.line, marginHorizontal: 4 }} /> : null}
      {lengths.length > 1 ? lengths.map((m) => chip(`m${m}`, m % 1000 === 0 ? `${m / 1000}K` : `${m} m`, len === m, () => onLen(len === m ? null : m))) : null}
    </ScrollView>
  );
}
