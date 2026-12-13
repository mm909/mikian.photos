import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { api } from "../api";
import { useSession } from "../session";
import { useUnder } from "../bleed";
import { F } from "../theme";
import { useLoad } from "../ui";

/* RACE DAY 1'S RESULTS, IN THE APP (owner, 2026-12-12: "I don't like that the race day 1 results
 * takes us out of the app. Like just keep us in the app. Let's build ... that page ... to preview
 * the results inside the app"). The site's public results board (api/row100k/raceday/results), the
 * finished sheet: the fastest three of each, then everyone by time with their pace, the rower's own
 * line marked. White on black, the race day look. Opened from the events tab and race day 2's page. */

export const RD1_SLUG = "raceday-2026-09-27";
export const RD1_PATH = `/api/row100k/raceday/results?race=${RD1_SLUG}`;
export type Rd1Racer = { id: string; name: string; rowerNumber: number; bracket: "M" | "F"; wave: number; lane: number; status: "to_come" | "rowing" | "finished" | "dnf"; seconds: number | null };
export type Rd1Board = { dateLine: string; placeLine: string; meters: number; racers: Rd1Racer[] };

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", line: "#262626", card: "#0d0d0d", me: "#1b1b1b" };
const kmono = (size: number, color = K.gray, track = 0.14) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
const time = (s: number) => {
  const v = Math.round(s * 10) / 10;
  const m = Math.floor(v / 60);
  return `${m}:${(v - m * 60).toFixed(1).padStart(4, "0")}`;
};
const pace = (s: number, meters: number) => {
  const p = (s / meters) * 500;
  const m = Math.floor(p / 60);
  return `${m}:${(p - m * 60).toFixed(1).padStart(4, "0")}`;
};

export function RaceDay1Results() {
  const { me } = useSession();
  const { style: underStyle, ...under } = useUnder();
  const mine = me.me?.rowerNumber ?? null;
  const { data } = useLoad(() => api<{ ok: boolean; board: Rd1Board }>(RD1_PATH), [], RD1_PATH);
  const [show, setShow] = useState<"all" | "F" | "M">("all");
  const b = data?.board;
  const done = (b?.racers ?? []).filter((r) => r.status === "finished" && r.seconds !== null).sort((x, y) => (x.seconds ?? 0) - (y.seconds ?? 0));
  const list = show === "all" ? done : done.filter((r) => r.bracket === show);
  const podium = (g: "F" | "M") => done.filter((r) => r.bracket === g).slice(0, 3);
  return (
    <ScrollView {...under} style={[{ flex: 1, backgroundColor: K.bg }, underStyle]} contentContainerStyle={{ padding: 22, paddingBottom: 140 }}>
      <Text style={kmono(11)}>{b ? b.dateLine : "Race day"}</Text>
      <Text style={{ fontFamily: F.black, fontSize: 64, lineHeight: 60, color: K.ink, textTransform: "uppercase", marginTop: 12, letterSpacing: -2 }}>{"Race\nday 1"}</Text>
      <Text style={[kmono(11, K.ink, 0.1), { marginTop: 12 }]}>{b ? `${b.placeLine} · ${done.length} rowed` : ""}</Text>
      {!b ? <ActivityIndicator color={K.ink} style={{ marginTop: 40 }} /> : null}

      {b ? (
        <View style={{ flexDirection: "row", gap: 10, marginTop: 22 }}>
          {(["F", "M"] as const).map((g) => (
            <View key={g} style={{ flex: 1, padding: 14, borderRadius: 14, backgroundColor: K.card, borderWidth: 1, borderColor: K.line }}>
              <Text style={kmono(10)}>{g === "F" ? "Women" : "Men"}</Text>
              {podium(g).map((r, i) => (
                <View key={r.id} style={{ flexDirection: "row", alignItems: "baseline", marginTop: 8 }}>
                  <Text style={[kmono(11, K.gray, 0.04), { width: 18 }]}>{i + 1}</Text>
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: K.ink }}>{r.rowerNumber === mine ? "You" : r.name}</Text>
                  <Text style={{ fontFamily: F.black, fontSize: 15, color: K.ink, fontVariant: ["tabular-nums"] }}>{time(r.seconds ?? 0)}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      ) : null}

      {b ? (
        <View style={{ flexDirection: "row", gap: 8, marginTop: 26, marginBottom: 6 }}>
          {(["all", "F", "M"] as const).map((g) => (
            <Pressable key={g} accessibilityRole="button" onPress={() => setShow(g)} style={{ height: 32, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: K.ink, backgroundColor: show === g ? K.ink : "transparent", justifyContent: "center" }}>
              <Text style={kmono(10, show === g ? K.bg : K.ink, 0.1)}>{g === "all" ? "Everyone" : g === "F" ? "Women" : "Men"}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {list.map((r, i) => {
        const you = r.rowerNumber === mine;
        return (
          <View key={r.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 11, paddingHorizontal: you ? 8 : 0, borderBottomWidth: 1, borderColor: K.line, backgroundColor: you ? K.me : "transparent" }}>
            <Text style={[kmono(12, K.gray, 0.04), { width: 30 }]}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: K.ink }}>{you ? `${r.name} · you` : r.name}</Text>
              <Text style={[kmono(9), { marginTop: 2 }]}>{`Wave ${r.wave} · erg ${r.lane}`}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontFamily: F.black, fontSize: 17, color: K.ink, fontVariant: ["tabular-nums"] }}>{time(r.seconds ?? 0)}</Text>
              <Text style={[kmono(9), { marginTop: 2 }]}>{`${pace(r.seconds ?? 0, b?.meters ?? 5000)} /500`}</Text>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
