import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { api } from "../api";
import { C, F } from "../theme";
import { Waiting, useLoad } from "../ui";

/* INSTAGRAM TO FOLLOW, the owner's alone (owner, 2026-12-01; api/row100k/app/ig-follow): every
 * rower with a handle @rowtember hasn't been marked as following. A press on the handle opens it
 * on Instagram; FOLLOWED takes the rower off the list. */
type Row = { id: string; rowerNumber: number; name: string; instagram: string };
const PATH = "/api/row100k/app/ig-follow";

export function IgFollowPage() {
  const { data, error } = useLoad(() => api<{ toFollow: Row[]; followed: number }>(PATH), [], PATH);
  const [gone, setGone] = useState<Set<string>>(new Set());
  if (!data) return <Waiting error={error} />;
  const list = data.toFollow.filter((r) => !gone.has(r.id));
  const mark = async (r: Row) => {
    setGone((g) => new Set(g).add(r.id));
    await api(PATH, { body: { participantId: r.id, followed: true } }).catch(() =>
      setGone((g) => {
        const n = new Set(g);
        n.delete(r.id);
        return n;
      }),
    );
  };
  return (
    <View>
      <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.4, color: C.gray, marginBottom: 10 }}>{`${list.length} TO FOLLOW · ${data.followed + gone.size} FOLLOWED`}</Text>
      {list.length === 0 ? <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink, paddingVertical: 20 }}>Everyone with a handle is followed.</Text> : null}
      {list.map((r) => (
        <View key={r.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line, gap: 12 }}>
          <Pressable accessibilityRole="link" accessibilityLabel={`Open @${r.instagram} on Instagram`} onPress={() => Linking.openURL(`https://www.instagram.com/${encodeURIComponent(r.instagram)}/`)} style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.black, fontSize: 17, color: C.accent }}>{`@${r.instagram}`}</Text>
            <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.gray, marginTop: 2 }}>{`${r.name} · ${String(r.rowerNumber).padStart(3, "0")}`}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Mark @${r.instagram} followed`} onPress={() => void mark(r)} style={({ pressed }) => ({ paddingHorizontal: 14, minHeight: 40, justifyContent: "center", borderRadius: 12, backgroundColor: C.ink, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.2, color: C.paper }}>FOLLOWED</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}
