import { useEffect, useState } from "react";
import { Modal, Pressable, SafeAreaView, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { api, type Person } from "../api";
import { C, F } from "../theme";
import { useLoad } from "../ui";
import { useSession } from "../session";
import { devFor } from "../arcade/gate";
import { LOBBIES_PATH, type LobbyList } from "./Lobbies";
import { WorkoutPicker } from "./WorkoutPicker";
import { workoutWords, type Workout } from "../erg/workout";
import { armRace, assign, clearPractice, endScan, nextFree, pair, pairFake, practice, setAllPiece, setRoomRace, setRoomWave, setSending, startScan, unpair, useRoom, type Slot } from "../erg/roomErgs";

/* THE ROOM'S ERGS, THE SCREEN (erg/roomErgs.ts has the why). White on black, race day's look: the
 * wave, ten lines ERG 1 to ERG 10, and SEND TO THE RACE. A line: the erg's number, its monitor (PAIR
 * when there is none), the racer on it (ASSIGN), the live meters and pace. A tap on the monitor
 * opens the monitors in reach; a tap on the racer opens the wave's room entries. IN DEVELOPMENT. */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", room: "#2b9ad6", warn: "#ff8a80" };
const kmono = (size: number, color = K.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

type Line = { id: string; rower: { name: string }; partner: { name: string } | null };
type Board = { waves: { n: number; format: string; time?: string; lines: Line[] }[]; pools?: { format: string; lines: Line[] }[] };

/* `wave`: opened from a race day wave's lobby (RaceLive, 12-15, owner: "We need the ability to, on
   this lobby page, add rowers and ergs"): the ergs are that wave's, no wave or race to pick, and they
   go to the race from the start. */
/* `race`: opened from a race's own settings (RaceDirector.tsx RaceSettings, 12-16, owner: "When you make
   a race ... one of those things should be connecting multiple ergs through your phone, and you can assign
   the rowers to those ergs ... set a workout"): the same ten ergs, locked to that race and sending to it;
   who is on an erg is one of the race's rowers or anyone on ROW, put in the race as they are picked. */
export function RoomErgs(props: { onClose: () => void; wave?: number; title?: string; race?: { id: string; title: string; meters?: number; startsAt?: number } }) {
  /* A race's ergs are their own screen, erg by erg (RaceErgs, 12-16b); race day's waves keep this one. */
  return props.race ? <RaceErgs race={props.race} onClose={props.onClose} /> : <WaveErgs {...props} />;
}

function WaveErgs({ onClose, wave: lock, title, race: raceLock }: { onClose: () => void; wave?: number; title?: string; race?: { id: string; title: string } }) {
  const room = useRoom();
  useEffect(() => {
    if (raceLock) {
      if (room.race?.id !== raceLock.id) setRoomRace(raceLock);
      if (!room.sending) setSending(true);
      return;
    }
    if (lock === undefined) return;
    if (room.race || room.wave !== lock) setRoomWave(lock);
    if (!room.sending) setSending(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lock, raceLock?.id]);
  const [said, setSaid] = useState("");
  const board = useLoad(() => api<Board>("/api/row100k/raceday2/admin"), [], "/api/row100k/raceday2/admin");
  const [pairing, setPairing] = useState<number | null>(null);
  const [assigning, setAssigning] = useState<number | null>(null);
  /* ANY WORKOUT TO EVERY ERG (owner, 2026-12-15, the gym test: "Send ANY workout to the ergs (same
     picker as the connected screen: distance/time/intervals), not only the race distance"). */
  const [picking, setPicking] = useState(false);
  const [setting, setSetting] = useState("");
  /* ADMIN ONLY (owner, 2026-12-15: "The erg assignment list is admin-only; spectators never see who's
     on which erg"): the screen is the director's; anyone else gets nothing. */
  const admin = !!useSession().me.isAdmin;
  useEffect(() => () => endScan(), []);
  /* THE RACES THIS PHONE DIRECTS (owner, 2026-12-13): their rowers go on the ergs, as race day 2's
     entries do. A rower not in the race yet is added from the race's card first (ADD ROWERS). */
  const races = useLoad(() => api<LobbyList>(LOBBIES_PATH), [], LOBBIES_PATH);
  const directing = (races.data?.mine ?? []).filter((l) => l.mine === "host" && l.state !== "done");
  const raceId = room.race?.id ?? "";
  const one = useLoad(() => (raceId ? api<{ lobby: { joined: { name: string; numStr: string }[] } }>(`${LOBBIES_PATH}?id=${encodeURIComponent(raceId)}`) : Promise.resolve(null)), [raceId], `${LOBBIES_PATH}?id=${raceId}`);
  /* A rower picked for an erg of a race, not in it yet: put in it first (lobbies add), so the race takes
     their lines (lobbies/live asNum), then on the erg. */
  const putOn = async (n: number, r: { id: string; name: string } | null) => {
    setSaid("");
    if (r && room.race && r.id.startsWith("n:")) {
      const num = Number(r.id.slice(2));
      try {
        await api(LOBBIES_PATH, { body: { action: "add", id: room.race.id, rowerNumbers: [num] } });
        void one.reload();
      } catch (e) {
        setSaid(e instanceof Error ? e.message : "Couldn't add them.");
        return;
      }
      assign(n, { id: String(num), name: r.name });
      return;
    }
    assign(n, r);
  };
  const wave = board.data?.waves.find((w) => w.n === room.wave);
  /* The wave's entries, then anyone not yet in a wave, so a late arrival can still be put on an erg. */
  const entries: { id: string; name: string }[] = room.race ? (one.data?.lobby.joined ?? []).map((j) => ({ id: String(Number(j.numStr)), name: j.name })) : [...(wave?.lines ?? []), ...(board.data?.pools ?? []).flatMap((p) => p.lines)].map((l) => ({ id: l.id, name: l.partner ? `${l.rower.name} & ${l.partner.name}` : l.rower.name }));
  const used = new Set(room.slots.map((s) => s.found?.id).filter(Boolean));
  const taken = new Set(room.slots.map((s) => s.racer?.id).filter(Boolean));

  const line = (s: Slot) => {
    const v = s.live;
    return (
      <View key={s.n} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: K.line }}>
        <Text style={{ fontFamily: F.black, fontSize: 18, color: K.ink, width: 34 }}>{s.n}</Text>
        <View style={{ flex: 1, gap: 4 }}>
          <Pressable onPress={() => (s.state === "empty" || s.state === "dropped" ? (setPairing(s.n), void startScan()) : unpair(s.n))} hitSlop={6}>
            <Text numberOfLines={1} style={kmono(10, s.state === "dropped" ? K.warn : s.state === "on" ? K.ink : K.gray)}>
              {s.state === "empty" ? "Pair a monitor ›" : s.state === "connecting" ? `Connecting ${s.found?.name ?? ""}` : s.state === "dropped" ? `${s.found?.name ?? "Monitor"} dropped · tap to pair` : `${s.found?.name ?? "PM5"} · tap to unpair`}
            </Text>
          </Pressable>
          <Pressable onPress={() => setAssigning(s.n)} hitSlop={6}>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: s.racer ? K.ink : K.dim }}>{s.racer ? s.racer.name : "Assign a racer ›"}</Text>
          </Pressable>
        </View>
        <View style={{ alignItems: "flex-end", width: 86 }}>
          <Text style={{ fontFamily: F.black, fontSize: 17, color: K.ink, fontVariant: ["tabular-nums"] }}>{v && v.meters > 0 ? `${Math.round(v.meters).toLocaleString("en-US")}` : "—"}</Text>
          <Text style={kmono(9)}>{v && v.pace > 0 ? `${whole(v.pace)} /500` : "meters"}</Text>
        </View>
      </View>
    );
  };

  if (!admin) return null;
  const onErgs = room.slots.filter((s) => s.state === "on" && !s.practice).length;
  const live = room.slots.filter((s) => s.racer && s.state === "on").length;
  const fakes = room.slots.some((s) => s.practice);
  const send = (w: Workout) => {
    setPicking(false);
    setSetting("Sending…");
    void setAllPiece(0, w).then((r) => setSetting(r.tried === 0 ? "No ergs paired yet" : `${workoutWords(w)} · on ${r.done} of ${r.tried} ergs${r.error ? ` · ${r.error}` : ""}`));
  };

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22, color: K.ink }}>×</Text>
          </Pressable>
          <Text numberOfLines={1} style={[kmono(11, K.ink), { flexShrink: 1 }]}>{lock !== undefined || raceLock ? `Ergs · ${title ?? ""}` : "Ergs on this phone · dev"}</Text>
          <View style={{ width: 44 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 40 }}>
          {lock !== undefined || raceLock ? null : <View style={{ flexDirection: "row", gap: 6 }}>
            {[1, 2, 3, 4].map((n) => (
              <Pressable key={n} onPress={() => setRoomWave(n)} style={{ flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: !room.race && room.wave === n ? K.ink : K.line, backgroundColor: !room.race && room.wave === n ? K.ink : "transparent", alignItems: "center" }}>
                <Text style={kmono(10, !room.race && room.wave === n ? K.bg : K.ink)}>{`Wave ${n}`}</Text>
              </Pressable>
            ))}
          </View>}
          {lock === undefined && !raceLock && directing.length ? (
            <View style={{ flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
              {directing.map((l) => {
                const on = room.race?.id === l.id;
                return (
                  <Pressable key={l.id} onPress={() => setRoomRace({ id: l.id, title: l.title })} style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: on ? K.ink : K.line, backgroundColor: on ? K.ink : "transparent" }}>
                    <Text numberOfLines={1} style={kmono(10, on ? K.bg : K.ink)}>{l.title}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {/* SHOW ON THE RACE (owner, 2026-12-15, the gym test: '"2 ergs with racers, 38 s" copy is
              unclear → say what it means'; he read "38 sent" as 38 cents): on, each erg with a racer
              is on the race's board as that racer; the line says how many, nothing counted. */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16, padding: 14, minHeight: 64, borderRadius: 14, borderWidth: 1, borderColor: room.sending ? K.room : K.line, backgroundColor: K.card }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.black, fontSize: 16, color: K.ink, textTransform: "uppercase" }}>Show on the race</Text>
              <Text style={[kmono(10, room.error ? K.warn : room.sending ? K.ink : K.gray), { marginTop: 3 }]}>{room.error || (room.sending ? `${live} racer${live === 1 ? "" : "s"} live` : "Off")}</Text>
            </View>
            <Switch value={room.sending} onValueChange={setSending} />
          </View>
          {/* A WORKOUT TO EVERY ERG (pm5/csafe.ts): the picker the connected screen has; the piece goes to
              each paired monitor, which waits on its ready screen. */}
          <Pressable
            accessibilityRole="button"
            onPress={() => setPicking(true)}
            style={({ pressed }) => ({ marginTop: 12, height: 54, borderRadius: 14, backgroundColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.75 : 1 })}
          >
            <Text style={{ fontFamily: F.black, fontSize: 17, color: K.bg, textTransform: "uppercase" }}>{onErgs ? `Send a workout · ${onErgs} erg${onErgs === 1 ? "" : "s"}` : "Send a workout"}</Text>
          </Pressable>
          {setting ? <Text style={[kmono(10, setting.includes(":") ? K.warn : K.ink), { marginTop: 8 }]}>{setting}</Text> : null}
          {said ? <Text style={[kmono(10, K.warn), { marginTop: 8 }]}>{said}</Text> : null}
          {/* FAKE ROWERS (owner: '"Practice monitors on the empty ergs" ... say what it means'): a made-up
              rower on each empty erg, to see the screen move with no PM5 in reach. */}
          <Pressable onPress={fakes ? clearPractice : practice} hitSlop={10} style={{ alignSelf: "flex-start", marginTop: 14, paddingVertical: 6 }}>
            <Text style={[kmono(10, K.ink), { textDecorationLine: "underline" }]}>{fakes ? "Remove fake rowers" : "Fake rowers on empty ergs"}</Text>
          </Pressable>
          <View style={{ marginTop: 10, borderTopWidth: 1, borderColor: K.line }}>{room.slots.map(line)}</View>
        </ScrollView>
      </SafeAreaView>

      {picking ? (
        <Modal visible transparent animationType="slide" onRequestClose={() => setPicking(false)}>
          <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} onPress={() => setPicking(false)} />
          <View style={{ backgroundColor: C.paper, padding: 20, paddingBottom: 36, borderTopLeftRadius: 18, borderTopRightRadius: 18 }}>
            <Text style={{ fontFamily: F.black, fontSize: 24, color: C.ink, marginBottom: 14 }}>Every erg</Text>
            <WorkoutPicker cta={onErgs ? `Send to ${onErgs} erg${onErgs === 1 ? "" : "s"}` : "Send"} onGo={send} />
          </View>
        </Modal>
      ) : null}
      {/* PAIR: the monitors in reach (rowers only, erg/roomErgs.ts isRowErg), those already on an erg left out. */}
      {pairing !== null ? (
        <Sheet
          title={`Erg ${pairing}: pick its monitor`}
          sub={room.scanning ? "Looking for monitors. Wake a PM5 to make it show." : room.error}
          items={room.found.filter((d) => !used.has(d.id)).map((d) => ({ key: d.id, label: d.name }))}
          onPick={(k) => {
            const d = room.found.find((x) => x.id === k);
            const n = pairing;
            setPairing(null);
            if (d) void pair(n, d);
          }}
          onClose={() => {
            setPairing(null);
            endScan();
          }}
        />
      ) : null}
      {/* ASSIGN: the wave's room entries, anyone already on an erg left out. */}
      {assigning !== null && !room.race ? (
        <PickRacer
          title={`Erg ${assigning}`}
          entries={entries.filter((e) => !taken.has(e.id))}
          taken={taken}
          has={!!room.slots.find((x) => x.n === assigning)?.racer}
          onPick={(r) => {
            assign(assigning, r);
            setAssigning(null);
          }}
          onClose={() => setAssigning(null)}
        />
      ) : null}
      {assigning !== null && room.race ? (
        <PickRacer
          title={`Erg ${assigning}`}
          entries={entries.filter((e) => !taken.has(e.id))}
          taken={taken}
          has={!!room.slots.find((x) => x.n === assigning)?.racer}
          race
          onPick={(r) => {
            const n = assigning;
            setAssigning(null);
            void putOn(n, r);
          }}
          onClose={() => setAssigning(null)}
        />
      ) : null}
    </Modal>
  );
}

/* A RACE'S ERGS ON THIS PHONE, ONE FLOW, ERG BY ERG (owner, 2026-12-16: "Settings › Ergs on this phone +
 * add rowers → one flow, erg by erg: 'N ergs with nobody on them / add an erg' → add erg → assign a
 * rower → the race's workout is sent to that erg automatically → read back at ~30 s and ~15 s before the
 * start and re-set (reset) if needed. Drop 'show on the race' (a connected erg always shows). Drop
 * Heats ... No 'remove fake rowers' link. No multiple opt-in buttons").
 *
 *   ADD AN ERG     the next free erg: the PM5s in reach to tap (ROW Dev: a fake one at the foot of the
 *                  list), then straight on to who rows on it.
 *   EACH ERG       its number, its PM5 and whether it is connected, the rower on it (CHANGE), and the
 *                  race's piece on it as the monitor reads it back: SET, SENDING, NOT SET (sent again).
 *                  A rower picked who is not in the race yet is put in it (lobbies add).
 *   ALWAYS ON      every erg with a rower on it is on the race (setSending), nothing to switch. */
function RaceErgs({ race, onClose }: { race: { id: string; title: string; meters?: number; startsAt?: number }; onClose: () => void }) {
  const room = useRoom();
  const me = useSession().me;
  const admin = !!me.isAdmin;
  useEffect(() => {
    if (room.race?.id !== race.id) setRoomRace({ id: race.id, title: race.title });
    if (!room.sending) setSending(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [race.id]);
  useEffect(() => {
    armRace(race.meters ?? 0, race.startsAt ?? 0);
  }, [race.meters, race.startsAt]);
  useEffect(() => () => endScan(), []);
  const [pairing, setPairing] = useState<number | null>(null);
  const [assigning, setAssigning] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const one = useLoad(() => api<{ lobby: { joined: { name: string; numStr: string }[] } }>(`${LOBBIES_PATH}?id=${encodeURIComponent(race.id)}`), [race.id], `${LOBBIES_PATH}?id=${race.id}`);
  const entries = (one.data?.lobby.joined ?? []).map((j) => ({ id: String(Number(j.numStr)), name: j.name }));
  const used = new Set(room.slots.map((s) => s.found?.id).filter(Boolean));
  const taken = new Set(room.slots.map((s) => s.racer?.id).filter(Boolean));
  const ergs = room.slots.filter((s) => s.state !== "empty");
  const nobody = ergs.filter((s) => !s.racer).length;
  const m = race.meters ? `${race.meters.toLocaleString("en-US")} m` : "the race";
  const add = () => {
    const n = nextFree();
    if (n === null) return;
    setPairing(n);
    void startScan();
  };
  const putOn = async (n: number, r: { id: string; name: string } | null) => {
    setSaid("");
    if (r && r.id.startsWith("n:")) {
      const num = Number(r.id.slice(2));
      try {
        await api(LOBBIES_PATH, { body: { action: "add", id: race.id, rowerNumbers: [num] } });
        void one.reload();
      } catch (e) {
        setSaid(e instanceof Error ? e.message : "Couldn't add them.");
        return;
      }
      return assign(n, { id: String(num), name: r.name });
    }
    assign(n, r);
  };
  const card = (s: Slot) => {
    const v = s.live;
    const conn = s.state === "on" ? "Connected" : s.state === "connecting" ? "Connecting" : "Dropped";
    const setWord = !s.racer ? "" : s.set === "set" ? `Set · ${m}` : s.set === "sending" ? `Sending ${m}` : s.set === "not set" ? `Not set · sending again` : `Sends ${m}`;
    return (
      <View key={s.n} style={{ borderWidth: 1, borderColor: K.line, borderRadius: 16, padding: 16, marginTop: 12, backgroundColor: K.card }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: K.ink, minWidth: 40 }}>{s.n}</Text>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: K.ink }}>{s.found?.name ?? "PM5"}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: s.state === "on" ? GREEN : s.state === "dropped" ? K.warn : K.gray }} />
              <Text style={kmono(10, s.state === "dropped" ? K.warn : K.ink)}>{conn}</Text>
            </View>
          </View>
          {s.state === "dropped" ? <SmallBtn label="Reconnect" onPress={() => (setPairing(s.n), void startScan())} /> : null}
          <SmallBtn label="Remove" onPress={() => unpair(s.n)} />
        </View>
        <View style={{ height: 1, backgroundColor: K.line, marginVertical: 12 }} />
        {s.racer ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 20, color: K.ink }}>{s.racer.name}</Text>
              <Text style={[kmono(10, s.set === "set" ? GREEN : s.set === "not set" ? K.warn : K.gray), { marginTop: 3 }]}>{setWord}</Text>
            </View>
            {v && v.meters > 0 ? <Text style={{ fontFamily: F.black, fontSize: 18, color: K.ink, fontVariant: ["tabular-nums"] }}>{`${Math.round(v.meters).toLocaleString("en-US")} m`}</Text> : <SmallBtn label="Change" onPress={() => setAssigning(s.n)} />}
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setAssigning(s.n)} style={({ pressed }) => ({ height: 50, borderRadius: 12, backgroundColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.75 : 1 })}>
            <Text style={{ fontFamily: F.black, fontSize: 16, color: K.bg, textTransform: "uppercase" }}>Who rows on it</Text>
          </Pressable>
        )}
        {s.error ? <Text style={[kmono(10, K.warn), { marginTop: 8 }]}>{s.error}</Text> : null}
      </View>
    );
  };
  if (!admin) return null;
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to the race's settings" onPress={onClose} hitSlop={10} style={{ height: 44, justifyContent: "center", paddingHorizontal: 8 }}>
            <Text style={kmono(12, K.ink)}>← Settings</Text>
          </Pressable>
          <Text style={kmono(11, K.gray)}>Ergs</Text>
          <View style={{ width: 90 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 48 }}>
          <Text numberOfLines={2} style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: K.ink, textTransform: "uppercase" }}>Ergs on this phone</Text>
          <Text style={[kmono(10, nobody ? K.warn : K.gray), { marginTop: 6 }]}>
            {ergs.length ? `${ergs.length} erg${ergs.length === 1 ? "" : "s"}${nobody ? ` · ${nobody} with nobody on ${nobody === 1 ? "it" : "them"}` : ""}` : "None yet"}
          </Text>
          {ergs.map(card)}
          {nextFree() !== null ? (
            <Pressable accessibilityRole="button" onPress={add} style={({ pressed }) => ({ marginTop: 16, height: 58, borderRadius: 14, borderWidth: 2, borderColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
              <Text style={{ fontFamily: F.black, fontSize: 18, color: K.ink, textTransform: "uppercase" }}>+ Add an erg</Text>
            </Pressable>
          ) : null}
          {said || room.error ? <Text style={[kmono(10, K.warn), { marginTop: 10 }]}>{said || room.error}</Text> : null}
        </ScrollView>
      </SafeAreaView>
      {pairing !== null ? (
        <Sheet
          title={`Erg ${pairing}: tap its PM5`}
          sub={room.scanning ? "Looking. Wake a PM5 to make it show." : room.error}
          items={[...room.found.filter((d) => !used.has(d.id)).map((d) => ({ key: d.id, label: d.name })), ...(devFor(me) ? [{ key: "fake", label: "Fake PM5 (no erg in reach)" }] : [])]}
          onPick={(k) => {
            const n = pairing;
            setPairing(null);
            if (k === "fake") pairFake(n);
            else {
              const d = room.found.find((x) => x.id === k);
              if (!d) return;
              void pair(n, d);
            }
            /* Straight on to who rows on it. */
            if (!room.slots.find((x) => x.n === n)?.racer) setAssigning(n);
          }}
          onClose={() => {
            setPairing(null);
            endScan();
          }}
        />
      ) : null}
      {assigning !== null ? (
        <PickRacer
          title={`Who rows on erg ${assigning}`}
          entries={entries.filter((e) => !taken.has(e.id))}
          taken={taken}
          has={!!room.slots.find((x) => x.n === assigning)?.racer}
          race
          onPick={(r) => {
            const n = assigning;
            setAssigning(null);
            void putOn(n, r);
          }}
          onClose={() => setAssigning(null)}
        />
      ) : null}
    </Modal>
  );
}

const GREEN = "#7CE38B";
function SmallBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => ({ height: 36, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1, borderColor: "#5c5c5c", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text style={kmono(10, K.ink)}>{label}</Text>
    </Pressable>
  );
}

function Sheet({ title, sub, items, onPick, onClose }: { title: string; sub?: string; items: { key: string; label: string }[]; onPick: (k: string) => void; onClose: () => void }) {
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} />
      <View style={{ maxHeight: "70%", backgroundColor: "#0b0b0b", borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: K.line, padding: 22, paddingBottom: 40 }}>
        <Text style={{ fontFamily: F.black, fontSize: 20, color: K.ink, textTransform: "uppercase" }}>{title}</Text>
        {sub ? <Text style={[kmono(10), { marginTop: 4 }]}>{sub}</Text> : null}
        <ScrollView style={{ marginTop: 10 }}>
          {items.map((i) => (
            <Pressable key={i.key || "none"} onPress={() => onPick(i.key)} style={({ pressed }) => ({ paddingVertical: 14, borderBottomWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ fontFamily: F.bold, fontSize: 16, color: K.ink }}>{i.label}</Text>
            </Pressable>
          ))}
          {items.length === 0 ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, paddingVertical: 14 }}>Nothing yet.</Text> : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

/* WHO'S ON AN ERG, IN A WAVE (owner, 2026-12-15: "if I add an erg and I want to remove whoever's on
   there or change whoever's on there, then I should be able to do that"): the wave's entries first;
   typed, anyone on ROW by name or number (the director's sheet's search, RaceDirector.tsx), and the
   name as typed for someone with no ROW account. */
function PickRacer({ title, entries, taken, has, race, onPick, onClose }: { title: string; entries: { id: string; name: string }[]; taken: Set<string | undefined>; has: boolean; /* A race's erg: rowers on ROW only (the race takes a rower's number, not a typed name). */ race?: boolean; onPick: (r: { id: string; name: string } | null) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Person[]>([]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (!q.trim()) return setFound([]);
      api<{ people: Person[] }>(`/api/row100k/app/people?q=${encodeURIComponent(q.trim())}`)
        .then((r) => setFound(r.people.slice(0, 12)))
        .catch(() => null);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  const typed = q.trim();
  const list: { id: string; name: string; sub?: string }[] = typed
    ? [...entries.filter((e) => e.name.toLowerCase().includes(typed.toLowerCase())), ...found.map((p) => ({ id: `n:${p.rowerNumber}`, name: p.name, sub: `#${p.numStr}` })).filter((p) => !taken.has(p.id) && !(race && (taken.has(p.id.slice(2)) || entries.some((e) => e.id === p.id.slice(2)))))]
    : entries;
  const row = (key: string, label: string, sub: string | undefined, go: () => void, color = K.ink) => (
    <Pressable key={key} onPress={go} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : 1 })}>
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color }}>{label}</Text>
      {sub ? <Text style={kmono(10)}>{sub}</Text> : null}
    </Pressable>
  );
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} />
      <View style={{ maxHeight: "75%", backgroundColor: "#0b0b0b", borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: K.line, padding: 20, paddingBottom: 40 }}>
        <Text style={{ fontFamily: F.black, fontSize: 20, color: K.ink, textTransform: "uppercase" }}>{title}</Text>
        <TextInput value={q} onChangeText={setQ} placeholder="Name or rower number" placeholderTextColor={K.gray} autoCorrect={false} autoComplete="off" style={{ marginTop: 10, height: 44, borderRadius: 10, borderWidth: 1, borderColor: K.line, paddingHorizontal: 12, fontFamily: F.sans, fontSize: 16, color: K.ink }} />
        <ScrollView style={{ marginTop: 6 }} keyboardShouldPersistTaps="handled">
          {has ? row("none", "Nobody", undefined, () => onPick(null), K.gray) : null}
          {list.map((e) => row(e.id, e.name, e.sub, () => onPick({ id: e.id, name: e.name })))}
          {typed.length > 1 && !race ? row("typed", `“${typed}”`, "as typed", () => onPick({ id: `t:${typed.slice(0, 40)}`, name: typed.slice(0, 40) })) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}
