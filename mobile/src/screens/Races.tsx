import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Modal, PanResponder, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from "react-native";
import { devFor } from "../arcade/gate";
import { useSession } from "../session";
import { useDoorLook } from "./liveLook";
import { api } from "../api";
import { BackIcon } from "../icons";
import { MAX_W } from "../layout";
import { C, F } from "../theme";
import { LOBBIES_PATH, OpenSheet, youIn, type LobbyList } from "./Lobbies";
import { RaceList } from "./LiveRaces";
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

/* THE HEAD WHILE THIS PAGE IS UP (owner, 2026-12-16 night: "Races page head: RACES at the top (not ← LOG),
   START top right"): App.tsx reads it, names the head RACES and puts START at its right, which opens this
   page's door (RaceDoor). */
type Head = { on: boolean; start: (() => void) | null };
let head: Head = { on: false, start: null };
const heads = new Set<(h: Head) => void>();
const setHead = (h: Head) => {
  head = h;
  heads.forEach((f) => f(h));
};
export function useRacesHead(): Head {
  const [h, setH] = useState(head);
  useEffect(() => {
    heads.add(setH);
    setH(head);
    return () => {
      heads.delete(setH);
    };
  }, []);
  return h;
}

export function RacesPage({ connected, onRoom, onClose, roomOpen }: { /* A PM5 is on: OPT IN on a card, and the page's own head (the app's is down). */ connected: boolean; /* A race room is over the page: read the list again as it closes (in, out, started). */ roomOpen?: boolean; /* Kept for the caller; the page asks for no PM5 any more (12-16b). */ onConnect?: () => void; onRoom: (r: RoomOpen) => void; onClose: () => void }) {
  const { list, reload } = useRaceList();
  /* The app's ← closes this page while it is up (and not under a race room). */
  useEffect(() => {
    if (roomOpen) return;
    closeRaces = onClose;
    return () => {
      if (closeRaces === onClose) closeRaces = null;
    };
  }, [onClose, roomOpen]);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !roomOpen) reload();
    wasOpen.current = !!roomOpen;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomOpen]);
  /* START, JOIN, A CODE AS ONE (RaceDoor): START opens it; look 3 puts Have a code? under the list. */
  const door = useRaceDoor({ onRoom, reload });
  const doorOpen = useRef(door.open);
  doorOpen.current = door.open;
  useEffect(() => {
    setHead({ on: true, start: () => doorOpen.current() });
    return () => setHead({ on: false, start: null });
  }, []);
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
  /* No filters (12-16c: "No 1K/2K/5K pills, no In 5 / In 30 chips"): the list is grouped by when instead. */
  const joinable = rankJoinable(every);
  /* Opting in closed, the gun not gone yet (the last thirty seconds): listed, nothing to press. */
  const closing = every.filter((r) => !joinable.includes(r) && !raceLive(r)).sort((a, b) => a.startsAt - b.startsAt);
  const onWater = every.filter((r) => !joinable.includes(r) && raceLive(r)).sort((a, b) => a.startsAt - b.startsAt);
  const shown = [...closing, ...joinable, ...onWater];
  const extras = useRaceExtras(shown.map((r) => r.id), onWater.length > 0);
  const open = (r: Race, optIn = false) => onRoom({ id: r.id, title: r.title, meters: r.meters, startsAt: r.startsAt, optIn });
  const actionOf = (r: Race): CardAction | undefined => {
    if (!joinable.includes(r) || youIn(r)) return undefined;
    return connected ? { label: "Opt in", kind: "optin", onPress: () => open(r, true) } : undefined;
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }} {...swipe.panHandlers}>
      {/* WITH A PM5 ON the app's head is down (the monitor's screen): the page draws the same head itself,
          ← RACES and START. Without, the app's head is RACES and START (App.tsx, useRacesHead). */}
      {connected ? (
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingTop: 4, height: 58, width: "100%", maxWidth: MAX_W + 40, alignSelf: "center" }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onClose} hitSlop={8} style={({ pressed }) => ({ width: 64, height: 52, justifyContent: "center", paddingLeft: 6, opacity: pressed ? 0.5 : 1 })}>
            <BackIcon size={26} />
          </Pressable>
          <Text style={{ flex: 1, textAlign: "center", fontFamily: F.black, fontSize: 30, lineHeight: 34, color: C.ink, textTransform: "uppercase" }}>Races</Text>
          <View style={{ minWidth: 64, alignItems: "flex-end" }}>
            <StartButton onPress={door.open} />
          </View>
        </View>
      ) : null}
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 120, width: "100%", maxWidth: MAX_W, alignSelf: "center" }}>
        {!list ? <ActivityIndicator color={C.ink} style={{ marginTop: 30 }} /> : null}
        {list && !every.length ? (
          <>
            <Empty onStart={door.start} />
            {door.foot}
          </>
        ) : (
          <RaceList upcoming={[...closing, ...joinable]} live={onWater} foot={door.foot} card={(r, width, inStrip) => <RaceCardTicking key={r.id} r={r} x={extras[r.id]} look={1} width={width} inStrip={inStrip} onPress={() => open(r)} action={actionOf(r)} />} />
        )}
      </ScrollView>
      {door.el}
    </View>
  );
}

/* START at the head's right: blue, the one thing on the page that makes something. ONE LINE, always (owner,
   2026-12-17: it wrapped, "STAR" over "T"): it keeps its own width and its word never breaks, whatever box or
   type size it is in. */
export function StartButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Start a race or enter a code" onPress={onPress} hitSlop={8} style={({ pressed }) => ({ flexShrink: 0, height: 34, minWidth: 84, paddingHorizontal: 12, borderRadius: 17, backgroundColor: C.accent, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, opacity: pressed ? 0.8 : 1 })}>
      <Text maxFontSizeMultiplier={1} style={{ flexShrink: 0, fontFamily: F.black, fontSize: 17, lineHeight: 19, color: C.onAccent }}>+</Text>
      <Text numberOfLines={1} ellipsizeMode="clip" maxFontSizeMultiplier={1} style={{ flexShrink: 0, fontFamily: F.black, fontSize: 13, lineHeight: 17, color: C.onAccent, textTransform: "uppercase" }}>Start</Text>
    </Pressable>
  );
}

/* START, JOIN, A CODE AS ONE (owner, 2026-12-16 night: "Start / join / code: combine into one UI ('what if
 * I never have a code? It's UI I don't need'). Search a code from the events tab's races side. Maybe a +
 * beside the tab title. Options in dev"). The races page's START and the events tab's + open it; three
 * ways in ROW Dev (liveLook.ts DOOR_LOOKS), look 1 for everyone:
 *   1 ONE SHEET   one sheet, START A RACE | ENTER A CODE at its top; the code is one tap in, never on the page
 *   2 MENU        two choices, Start a race and Enter a code, each its own sheet
 *   3 AT THE FOOT + starts a race at once; a quiet "Have a code?" under the list opens into the field
 * Joining is opting in, in the race's room, once a PM5 is on (12-16): a code opens the race. */
export function useRaceDoor({ onRoom, reload }: { onRoom: (r: RoomOpen) => void; reload: () => void }): { open: () => void; start: () => void; foot: ReactNode; el: ReactNode } {
  const { me } = useSession();
  const look = useDoorLook(devFor(me));
  const [at, setAt] = useState<null | "sheet" | "menu" | "start" | "code">(null);
  const close = () => {
    setAt(null);
    reload();
  };
  /* The sheet gone first: one Modal going while another comes is a race iOS can lose. */
  const toRoom = (r: RoomOpen) => {
    setAt(null);
    setTimeout(() => onRoom(r), 500);
  };
  const codeBox = <CodeJoin big onOpen={toRoom} />;
  const sheet = (withCode: boolean) => (
    <OpenSheet
      onClose={close}
      onOpen={(b) => api<Record<string, unknown>>(LOBBIES_PATH, { body: { action: "open", ...b } })}
      onMade={(r) => setTimeout(() => onRoom(r), 500)}
      code={withCode ? codeBox : undefined}
    />
  );
  const el =
    at === "sheet" ? (
      sheet(true)
    ) : at === "start" ? (
      sheet(false)
    ) : at === "code" ? (
      <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
          <View style={{ padding: 20 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <Text style={{ fontFamily: F.black, fontSize: 26, color: C.ink, textTransform: "uppercase" }}>Enter a code</Text>
              <Pressable onPress={close} hitSlop={10}>
                <Text style={mono(11, C.ink)}>Cancel</Text>
              </Pressable>
            </View>
            {codeBox}
          </View>
        </SafeAreaView>
      </Modal>
    ) : at === "menu" ? (
      <Modal visible transparent animationType="fade" onRequestClose={() => setAt(null)}>
        <Pressable accessibilityLabel="Close" onPress={() => setAt(null)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.25)" }}>
          <View style={{ position: "absolute", top: 96, right: 16, width: 250, borderRadius: 16, backgroundColor: C.paper, borderWidth: 1, borderColor: C.line, overflow: "hidden" }}>
            {[
              { k: "start" as const, label: "Start a race" },
              { k: "code" as const, label: "Enter a code" },
            ].map((x, i) => (
              <Pressable key={x.k} accessibilityRole="button" onPress={() => { setAt(null); setTimeout(() => setAt(x.k), 300); }} style={({ pressed }) => ({ height: 60, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: i ? 1 : 0, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ fontFamily: F.black, fontSize: 17, color: x.k === "start" ? C.accent : C.ink, textTransform: "uppercase" }}>{x.label}</Text>
                <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.gray }}>›</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    ) : null;
  return {
    open: () => setAt(look === 2 ? "menu" : look === 3 ? "start" : "sheet"),
    start: () => setAt("start"),
    foot: look === 3 ? <CodeLine onOpen={onRoom} /> : null,
    el,
  };
}

/* Look 3's foot: "Have a code?", quiet; pressed, the field in its place. */
function CodeLine({ onOpen }: { onOpen: (r: RoomOpen) => void }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <View style={{ marginTop: 18 }}>
      <CodeJoin onOpen={onOpen} />
    </View>
  ) : (
    <Pressable accessibilityRole="button" onPress={() => setOpen(true)} hitSlop={8} style={({ pressed }) => ({ marginTop: 18, paddingVertical: 14, alignItems: "center", opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.gray }}>Have a code?</Text>
    </Pressable>
  );
}

/* A CODE: digits, as every race's code is; the race opens, the rower asked to it. `big`: the sheet's, one
   wide field and JOIN under it. */
function CodeJoin({ onOpen, big }: { onOpen: (r: RoomOpen) => void; big?: boolean }) {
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
  const field = (
    <TextInput value={code} onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))} onSubmitEditing={() => void go()} autoFocus={big} placeholder={big ? "0000" : "Code"} placeholderTextColor={big ? C.line : C.gray} keyboardType="number-pad" inputMode="numeric" maxLength={6} style={big ? { height: 84, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 18, fontFamily: F.black, fontSize: 44, color: C.ink, letterSpacing: 14, textAlign: "center" } : { flex: 1, height: 52, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, fontFamily: F.bold, fontSize: 18, color: C.ink, letterSpacing: 2 }} />
  );
  const join = (
    <Pressable accessibilityRole="button" disabled={code.length < 4 || busy} onPress={() => void go()} style={({ pressed }) => ({ height: big ? 56 : 52, paddingHorizontal: 18, borderRadius: 12, backgroundColor: big ? C.accent : "transparent", borderWidth: big ? 0 : 1, borderColor: C.ink, alignItems: "center", justifyContent: "center", opacity: code.length < 4 || busy ? 0.4 : pressed ? 0.7 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: big ? 18 : 15, color: big ? C.onAccent : C.ink, textTransform: "uppercase" }}>{busy ? "…" : big ? "Open the race" : "Join"}</Text>
    </Pressable>
  );
  return (
    <View>
      {big ? (
        <>
          {field}
          <View style={{ height: 14 }} />
          {join}
        </>
      ) : (
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          {field}
          {join}
        </View>
      )}
      {bad ? <Text style={[mono(10, C.accent), { marginTop: 8 }]}>{bad}</Text> : null}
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
