import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { endScan, pair, startScan, unpair, useRoom } from "../erg/roomErgs";

/* CONNECT TEST (owner, 2026-12-14: "a way for me to try to connect multiple ... ergs at the same time.
 * Just make this really bare bones. I just need to be able to make sure I can connect to the rowers").
 * Scan, tap a monitor to put it on the next free line, see each line's state and meters. Uses the
 * same ten slots as Ergs on this phone (erg/roomErgs.ts). Dev only. */

const btn = { borderWidth: 1, borderColor: "#111", paddingVertical: 10, paddingHorizontal: 14, marginVertical: 4 } as const;

export function ConnectTest() {
  const room = useRoom();
  useEffect(() => () => endScan(), []);
  const used = new Set(room.slots.map((s) => s.found?.id).filter(Boolean));
  const free = room.slots.find((s) => s.state === "empty" || (s.state === "dropped" && !s.found));
  const on = room.slots.filter((s) => s.state !== "empty");
  return (
    <View style={{ paddingVertical: 8 }}>
      <Pressable style={btn} onPress={() => (room.scanning ? endScan() : void startScan())}>
        <Text style={{ fontWeight: "600" }}>{room.scanning ? "Stop scan" : "Scan"}</Text>
      </Pressable>
      {room.error ? <Text style={{ color: "#c00", marginVertical: 4 }}>{room.error}</Text> : null}
      <Text style={{ marginTop: 12, fontWeight: "600" }}>In reach</Text>
      {room.found.filter((d) => !used.has(d.id)).map((d) => (
        <Pressable key={d.id} style={btn} disabled={!free} onPress={() => free && void pair(free.n, d)}>
          <Text>{d.name || d.id}  ›  connect</Text>
        </Pressable>
      ))}
      {!room.found.length ? <Text style={{ color: "#888" }}>{room.scanning ? "Looking…" : "None yet"}</Text> : null}
      <Text style={{ marginTop: 16, fontWeight: "600" }}>Connected ({on.filter((s) => s.state === "on").length})</Text>
      {on.map((s) => (
        <View key={s.n} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderColor: "#ddd" }}>
          <Text style={{ flex: 1 }}>
            {s.n}. {s.found?.name ?? "—"}  ·  {s.state}
            {s.live?.awake ? `  ·  ${Math.round(s.live.meters)} m` : ""}
            {s.error ? `  ·  ${s.error}` : ""}
          </Text>
          {s.state === "dropped" && s.found ? (
            <Pressable onPress={() => void pair(s.n, s.found!)} style={{ paddingHorizontal: 8 }}>
              <Text style={{ color: "#0077B6" }}>Retry</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => unpair(s.n)} style={{ paddingHorizontal: 8 }}>
            <Text style={{ color: "#0077B6" }}>Drop</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}
