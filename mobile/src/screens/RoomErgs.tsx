import { useEffect, useState } from "react";
import { Modal, Pressable, SafeAreaView, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { api, type Person } from "../api";
import { F } from "../theme";
import { useLoad } from "../ui";
import { LOBBIES_PATH, type LobbyList } from "./Lobbies";
import { assign, endScan, pair, practice, setAllPiece, setRoomRace, setRoomWave, setSending, startScan, unpair, useRoom, type Slot } from "../erg/roomErgs";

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
export function RoomErgs({ onClose, wave: lock, title }: { onClose: () => void; wave?: number; title?: string }) {
  const room = useRoom();
  useEffect(() => {
    if (lock === undefined) return;
    if (room.race || room.wave !== lock) setRoomWave(lock);
    if (!room.sending) setSending(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lock]);
  const board = useLoad(() => api<Board>("/api/row100k/raceday2/admin"), [], "/api/row100k/raceday2/admin");
  const [pairing, setPairing] = useState<number | null>(null);
  const [assigning, setAssigning] = useState<number | null>(null);
  const [piece, setPiece] = useState(5000);
  const [setting, setSetting] = useState("");
  useEffect(() => () => endScan(), []);
  /* THE RACES THIS PHONE DIRECTS (owner, 2026-12-13): their rowers go on the ergs, as race day 2's
     entries do. A rower not in the race yet is added from the race's card first (ADD ROWERS). */
  const races = useLoad(() => api<LobbyList>(LOBBIES_PATH), [], LOBBIES_PATH);
  const directing = (races.data?.mine ?? []).filter((l) => l.mine === "host" && l.state !== "done");
  const raceId = room.race?.id ?? "";
  const one = useLoad(() => (raceId ? api<{ lobby: { joined: { name: string; numStr: string }[] } }>(`${LOBBIES_PATH}?id=${encodeURIComponent(raceId)}`) : Promise.resolve(null)), [raceId], `${LOBBIES_PATH}?id=${raceId}`);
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

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22, color: K.ink }}>×</Text>
          </Pressable>
          <Text style={kmono(11, K.ink)}>{lock !== undefined ? `Ergs · ${title ?? ""}` : "Ergs on this phone · dev"}</Text>
          <View style={{ width: 44 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 40 }}>
          {lock !== undefined ? null : <View style={{ flexDirection: "row", gap: 6 }}>
            {[1, 2, 3, 4].map((n) => (
              <Pressable key={n} onPress={() => setRoomWave(n)} style={{ flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: !room.race && room.wave === n ? K.ink : K.line, backgroundColor: !room.race && room.wave === n ? K.ink : "transparent", alignItems: "center" }}>
                <Text style={kmono(10, !room.race && room.wave === n ? K.bg : K.ink)}>{`Wave ${n}`}</Text>
              </Pressable>
            ))}
          </View>}
          {lock === undefined && directing.length ? (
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
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: room.sending ? K.room : K.line, backgroundColor: K.card }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.black, fontSize: 16, color: K.ink, textTransform: "uppercase" }}>Send to the race</Text>
              <Text style={kmono(9, room.error ? K.warn : K.gray)}>{room.error || `${room.slots.filter((s) => s.racer && s.state === "on").length} ergs with racers${room.sending ? ` · ${room.sent} sent` : ""}`}</Text>
            </View>
            <Switch value={room.sending} onValueChange={setSending} />
          </View>
          {/* SET EVERY ERG (pm5/csafe.ts): the piece goes to each paired monitor, which waits on its
              ready screen; a piece already running on one is stopped. */}
          <View style={{ marginTop: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: K.line, backgroundColor: K.card }}>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {[2000, 5000, 10000].map((m) => (
                <Pressable key={m} onPress={() => setPiece(m)} style={{ flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: piece === m ? K.ink : K.line, backgroundColor: piece === m ? K.ink : "transparent", alignItems: "center" }}>
                  <Text style={kmono(10, piece === m ? K.bg : K.ink)}>{`${m / 1000}K`}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSetting("Sending…");
                void setAllPiece(piece).then((r) => setSetting(r.tried === 0 ? "No monitors paired yet." : `${r.done} of ${r.tried} set to ${piece.toLocaleString("en-US")} m${r.error ? ` · ${r.error}` : ""}`));
              }}
              style={({ pressed }) => ({ marginTop: 10, height: 44, borderRadius: 12, backgroundColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
            >
              <Text style={{ fontFamily: F.black, fontSize: 15, color: K.bg, textTransform: "uppercase" }}>{`Set every erg to ${piece.toLocaleString("en-US")} m`}</Text>
            </Pressable>
            <Text style={[kmono(9, setting.includes(":") ? K.warn : K.gray), { marginTop: 6 }]}>{setting || "Stops any piece running · each monitor waits on its ready screen"}</Text>
          </View>
          <Pressable onPress={practice} hitSlop={8} style={{ alignSelf: "flex-start", marginTop: 12 }}>
            <Text style={[kmono(10, K.ink), { textDecorationLine: "underline" }]}>Practice monitors on the empty ergs</Text>
          </Pressable>
          <View style={{ marginTop: 10, borderTopWidth: 1, borderColor: K.line }}>{room.slots.map(line)}</View>
        </ScrollView>
      </SafeAreaView>

      {/* PAIR: the monitors in reach, those already on an erg left out. */}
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
        <Sheet
          title={`Erg ${assigning}: who's on it`}
          sub={room.race ? room.race.title : wave ? `Wave ${wave.n}` : "Loading the wave"}
          items={[{ key: "", label: "Nobody" }, ...entries.filter((e) => !taken.has(e.id)).map((e) => ({ key: e.id, label: e.name }))]}
          onPick={(k) => {
            const e = entries.find((x) => x.id === k);
            assign(assigning, e ?? null);
            setAssigning(null);
          }}
          onClose={() => setAssigning(null)}
        />
      ) : null}
    </Modal>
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
function PickRacer({ title, entries, taken, has, onPick, onClose }: { title: string; entries: { id: string; name: string }[]; taken: Set<string | undefined>; has: boolean; onPick: (r: { id: string; name: string } | null) => void; onClose: () => void }) {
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
    ? [...entries.filter((e) => e.name.toLowerCase().includes(typed.toLowerCase())), ...found.map((p) => ({ id: `n:${p.rowerNumber}`, name: p.name, sub: `#${p.numStr}` })).filter((p) => !taken.has(p.id))]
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
          {typed.length > 1 ? row("typed", `“${typed}”`, "as typed", () => onPick({ id: `t:${typed.slice(0, 40)}`, name: typed.slice(0, 40) })) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}
