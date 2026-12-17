import { useEffect, useRef, useState, type ReactNode } from "react";
import { PanResponder, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { api } from "../api";
import { pulled } from "../buzz";
import { BackIcon } from "../icons";
import { MAX_W } from "../layout";
import { C, F } from "../theme";
import { devFor } from "../arcade/gate";
import { useSession } from "../session";
import { BACKYARD_PATH, openBackyard, useBackyard } from "../live/backyard";
import { BackyardCard } from "./Backyard";
import { LOBBIES_PATH, OpenSheet } from "./Lobbies";
import { RaceList } from "./LiveRaces";
import { RaceCardSkels, RaceCardTicking, Settle, Unread, raceLive, useLobbyList, useRaceExtras, useWhole, type Race } from "./RaceCards";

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
 *                No past races ("I probably don't care about my past races ... on this section").
 *   EMPTY        "when there's no races ... a prompt to create a race".
 *
 * 12-16b (the owner's review of the PDF, 2026-12-16 evening):
 *   ONE ←        "two back arrows (app top + races) → one; back on Races goes to the log screen". With no
 *                PM5 on, the app's own head (← LOG) is over the page: its ← closes this page (racesBack,
 *                App.tsx back), and the page draws none. With one on, the app's head is down (the monitor's
 *                screen) and the page's own ← is the one.
 *
 * 12-17 (the owner's review): NO OPT IN HERE ("never more than one of the same call to action on a page"): a
 * card opens its race, and opting in is in there. A PULL reads it again. IT OPENS ON THE LAST LIST, at once
 * (RaceCards.tsx useLobbyList); the first time ever, cards in the cards' own shape, no circle. Filters went
 * on 12-16c; start and a code are one sheet. */

/* THE APP'S ← WHILE THIS PAGE IS UP: App.tsx's back() asks here first (true: the page closed). */
let closeRaces: (() => void) | null = null;
export const racesBack = (): boolean => {
  if (!closeRaces) return false;
  closeRaces();
  return true;
};

export type RoomOpen = { id: string; title: string; meters?: number; startsAt?: number; /* Opt in as the room opens (OPT IN on a card, a PM5 on). */ optIn?: boolean };
const mono = (size: number, color: string) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });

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

export function RacesPage({ connected, onRoom, onClose, roomOpen }: { /* A PM5 is on and the app's head is down: the page draws its own. */ connected: boolean; /* A race room is over the page: read the list again as it closes (in, out, started). */ roomOpen?: boolean; /* Kept for the caller; the page asks for no PM5 any more (12-16b). */ onConnect?: () => void; onRoom: (r: RoomOpen) => void; onClose: () => void }) {
  const { list, read, off, reload } = useLobbyList();
  const waited = useRef(!list).current;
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
    if (wasOpen.current && !roomOpen) void reload();
    wasOpen.current = !!roomOpen;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomOpen]);
  /* START AND A CODE AS ONE (useRaceDoor): START opens it. */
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
  /* By time, the soonest first, the groups' order too (12-17: "next in time order"). */
  const byGun = [...every].sort((a, b) => a.startsAt - b.startsAt);
  const onWater = byGun.filter((r) => raceLive(r));
  const upcoming = byGun.filter((r) => !raceLive(r));
  const shown = [...onWater, ...upcoming];
  const ids = shown.map((r) => r.id);
  const [again, setAgain] = useState(0);
  const extras = useRaceExtras(ids, onWater.length > 0, again);
  const whole = useWhole(list ? ids : null);
  /* No race on the list is said once the site has said so, not off a kept list gone stale. */
  /* The backyard rows among the races, ROW Dev's (the list is empty for everybody else, live/backyard.ts). */
  const yards = useBackyard().list.filter((y) => y.state !== "over");
  const yardCards = yards.map((y) => ({ on: y.state === "on", card: (width?: number) => <BackyardCard key={y.id} y={y} width={width} /> }));
  const none = !every.length && !yards.length && read;
  const ready = none || (every.length > 0 && whole);
  const [pulling, setPulling] = useState(false);
  const refresh = pulled(() => {
    setPulling(true);
    setAgain((n) => n + 1);
    void reload().finally(() => setPulling(false));
  });
  const open = (r: Race) => onRoom({ id: r.id, title: r.title, meters: r.meters, startsAt: r.startsAt });

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }} {...swipe.panHandlers}>
      {/* WITH A PM5 ON the app's head is down (the monitor's screen): the page draws the same head itself,
          ← RACES and START. Without, the app's head is RACES and START (App.tsx, useRacesHead). */}
      {connected ? (
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingTop: 4, height: 58, width: "100%", maxWidth: MAX_W + 40, alignSelf: "center" }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onClose} hitSlop={8} style={({ pressed }) => ({ width: 64, height: 52, justifyContent: "center", paddingLeft: 6, opacity: pressed ? 0.5 : 1 })}>
            <BackIcon size={26} />
          </Pressable>
          <Text style={{ flex: 1, textAlign: "center", fontFamily: F.black, fontSize: 26, lineHeight: 30, color: C.ink, textTransform: "uppercase" }}>Races</Text>
          {/* No width of its own: a 64-point box broke START onto two lines (12-17). */}
          <View style={{ minWidth: 64, alignItems: "flex-end" }}>
            <StartButton onPress={door.open} />
          </View>
        </View>
      ) : null}
      <ScrollView style={{ flex: 1 }} refreshControl={<RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={C.ink} />} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 120, width: "100%", maxWidth: MAX_W, alignSelf: "center" }}>
        {off && !list ? (
          <Unread />
        ) : !ready ? (
          <View style={{ marginTop: 38 }}>
            <RaceCardSkels />
          </View>
        ) : (
          <Settle waited={waited}>{none ? <Empty onStart={door.open} /> : <RaceList yards={yardCards} upcoming={upcoming} live={onWater} card={(r, width) => <RaceCardTicking key={r.id} r={r} x={extras[r.id]} width={width} onPress={() => open(r)} />} />}</Settle>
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

/* START AND A CODE AS ONE (owner, 2026-12-16 night: "Start / join / code: combine into one UI ('what if I
 * never have a code? It's UI I don't need')"; 2026-12-17: the code stays in there). The races page's START and
 * the events tab's + open the one sheet (Lobbies.tsx OpenSheet), a code one tap in. A code opens the race. */
export function useRaceDoor({ onRoom, reload }: { onRoom: (r: RoomOpen) => void; reload: () => void }): { open: () => void; /* Straight on its code side. */ code: () => void; el: ReactNode } {
  const [up, setUp] = useState<"start" | "code" | null>(null);
  /* The sheet gone first: one Modal going while another comes is a race iOS can lose. */
  const later = (r: RoomOpen) => setTimeout(() => onRoom(r), 500);
  const el = up ? (
    <OpenSheet
      first={up}
      onClose={() => {
        setUp(null);
        reload();
      }}
      onOpen={(b) => api<Record<string, unknown>>(LOBBIES_PATH, { body: { action: "open", ...b } })}
      onMade={later}
      code={
        <CodeJoin
          onOpen={(r) => {
            setUp(null);
            later(r);
          }}
          onBackyard={(id) => {
            setUp(null);
            setTimeout(() => openBackyard(id), 500);
          }}
        />
      }
    />
  ) : null;
  return { open: () => setUp("start"), code: () => setUp("code"), el };
}

/* A CODE: digits, as every race's code is; the race opens, the rower asked to it. */
function CodeJoin({ onOpen, onBackyard }: { onOpen: (r: RoomOpen) => void; /* ROW Dev: the code of a backyard row (live/backyard.ts). */ onBackyard: (id: string) => void }) {
  const dev = devFor(useSession().me);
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
      const b = dev ? await api<{ id: string }>(`${BACKYARD_PATH}?code=${code}`).catch(() => null) : null;
      if (b) return onBackyard(b.id);
      setBad(e instanceof Error ? e.message : "No race has that code.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <View>
      <TextInput accessibilityLabel="Code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))} onSubmitEditing={() => void go()} autoFocus placeholder="0000" placeholderTextColor={C.line} keyboardType="number-pad" inputMode="numeric" maxLength={6} style={{ height: 72, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 18, fontFamily: F.black, fontSize: 38, color: C.ink, letterSpacing: 12, textAlign: "center" }} />
      <Pressable accessibilityRole="button" disabled={code.length < 4 || busy} onPress={() => void go()} style={({ pressed }) => ({ marginTop: 12, height: 50, borderRadius: 12, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", opacity: code.length < 4 || busy ? 0.4 : pressed ? 0.7 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 16, color: C.onAccent, textTransform: "uppercase" }}>{busy ? "…" : "Open the race"}</Text>
      </Pressable>
      {bad ? <Text style={[mono(10, C.accent), { marginTop: 8 }]}>{bad}</Text> : null}
    </View>
  );
}

/* NO RACES: the one thing to do is start one. */
export function Empty({ onStart }: { onStart: () => void }) {
  return (
    <View style={{ marginTop: 30, alignItems: "stretch" }}>
      <Text style={{ fontFamily: F.black, fontSize: 24, lineHeight: 28, color: C.ink }}>No races right now.</Text>
      <Pressable accessibilityRole="button" onPress={onStart} style={({ pressed }) => ({ marginTop: 16, height: 50, borderRadius: 12, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 16, color: C.onAccent, textTransform: "uppercase" }}>Start a race</Text>
      </Pressable>
    </View>
  );
}
