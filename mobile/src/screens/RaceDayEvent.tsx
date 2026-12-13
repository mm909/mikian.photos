import { useEffect, useState } from "react";
import { Linking, Modal, Pressable, SafeAreaView, ScrollView, Text, View } from "react-native";
import { api } from "../api";
import { F } from "../theme";
import { useLoad } from "../ui";
import { useSession } from "../session";
import { useUnder } from "../bleed";
import { devFor } from "../arcade/gate";
import { RaceDaySignup, useRaceDay } from "./RaceDay";
import { RaceLive, RemoteSignup } from "./RaceLive";
import { RaceDay1Results } from "./RaceDay1";

/* RACE DAY 2 AS AN EVENT, on the middle tab (owner, 2026-12-12: "on the events page, we'll have
 * ... a card for race day 2 ... make sure that people are able to opt in / sign up ... see the
 * results afterwards ... see a live view of people racing and see who's next ... who's up, who is
 * racing and when ... eventually ... a link to watch it on YouTube"). White on black, the race
 * day look. IN DEVELOPMENT: reached from the tab's menu by the owner alone (Board.tsx MonthSheet).
 *
 *   THE NIGHT   the four waves with their times, each marked done, live now or next, and how
 *               long until it; LIVE NOW opens the race screen on that wave.
 *   IN OR NOT   places left in each kind and OPT IN, or YOUR ENTRY; RACE FROM ANYWHERE opens the
 *               remote sign-up.
 *   THE STREAM  a WATCH THE STREAM button once STREAM_URL is set (YouTube, picked over Twitch).
 *   RACE DAY 1  its results, in the app (owner, 2026-12-12: "just keep us in the app"; RaceDay1.tsx). */

/* The stream's address on the night; empty until there is one. */
export const STREAM_URL = "";

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", room: "#2b9ad6" };
const kmono = (size: number, color = K.gray, track = 0.14) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
type RemoteWave = { n: number; format: "single" | "double"; at: number; time: string; full: boolean };

const until = (ms: number) => {
  const m = Math.round(ms / 60_000);
  if (m < 60) return `in ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `in ${h} h ${m % 60} min`;
  return `in ${Math.round(h / 24)} days`;
};

export function RaceDayEvent() {
  const { s, reload } = useRaceDay();
  const waves = useLoad(() => api<{ waves: RemoteWave[] }>("/api/row100k/raceday2/remote"), [], "/api/row100k/raceday2/remote");
  const dev = devFor(useSession().me);
  const [open, setOpen] = useState<null | "signup" | "remote" | "rd1" | { wave: number }>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  const now = Date.now();
  const list = waves.data?.waves ?? [];
  /* A wave is live from its gun to forty minutes after; the next is the first still to come. */
  const live = list.find((w) => now >= w.at - 10 * 60_000 && now <= w.at + 40 * 60_000) ?? null;
  const next = list.find((w) => w.at > now && w !== live) ?? null;
  const inn = !!s && s.mine.length > 0;
  const { style: underStyle, ...under } = useUnder();
  return (
    <ScrollView {...under} style={[{ flex: 1, backgroundColor: K.bg }, underStyle]} contentContainerStyle={{ padding: 22, paddingBottom: 120 }}>
      {open === "signup" ? (
        <RaceDaySignup
          onClose={() => {
            setOpen(null);
            void reload();
          }}
        />
      ) : null}
      {open === "remote" ? <RemoteSignup onClose={() => setOpen(null)} /> : null}
      {open === "rd1" ? (
        <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(null)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setOpen(null)} hitSlop={10} style={{ alignSelf: "flex-end", padding: 16 }}>
              <Text style={kmono(11, K.ink)}>Done</Text>
            </Pressable>
            <RaceDay1Results />
          </SafeAreaView>
        </Modal>
      ) : null}
      {open && typeof open === "object" ? <RaceLive wave={open.wave} onClose={() => setOpen(null)} /> : null}

      <Text style={kmono(11)}>{s ? `${s.race.when} · ${s.race.hours}` : "Race day 2"}</Text>
      <Text style={{ fontFamily: F.black, fontSize: 64, lineHeight: 60, color: K.ink, textTransform: "uppercase", marginTop: 12, letterSpacing: -2 }}>{"Race\nday 2"}</Text>
      <Text style={[kmono(11, K.ink, 0.1), { marginTop: 12 }]}>{s ? `${s.race.venue} · ${s.race.meters.toLocaleString("en-US")} m` : ""}</Text>

      {/* LIVE NOW, at the top while a wave is on the water. */}
      {live ? (
        <Pressable accessibilityRole="button" onPress={() => setOpen({ wave: live.n })} style={({ pressed }) => ({ marginTop: 20, padding: 16, borderRadius: 14, backgroundColor: K.ink, opacity: pressed ? 0.85 : 1 })}>
          <Text style={kmono(10, "#3a3a3a")}>{now < live.at ? `Wave ${live.n} · gun ${until(live.at - now)}` : `Wave ${live.n} · live now`}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 22, color: K.bg, textTransform: "uppercase", marginTop: 4 }}>Watch the race ›</Text>
        </Pressable>
      ) : null}
      {STREAM_URL ? (
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(STREAM_URL)} style={{ marginTop: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: K.ink }}>
          <Text style={{ fontFamily: F.black, fontSize: 17, color: K.ink, textTransform: "uppercase" }}>Watch the stream ›</Text>
        </Pressable>
      ) : null}

      {/* IN OR NOT. */}
      {s ? (
        <View style={{ flexDirection: "row", gap: 10, marginTop: 22 }}>
          {(["single", "double"] as const).map((f) => {
            const k = s.kinds[f];
            const left = Math.max(0, k.places - k.taken);
            const mine = s.mine.some((m) => m.format === f);
            return (
              <View key={f} style={{ flex: 1, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: mine ? K.ink : K.line, backgroundColor: K.card }}>
                <Text style={{ fontFamily: F.black, fontSize: 16, color: K.ink, textTransform: "uppercase" }}>{k.word}</Text>
                <Text style={[kmono(10, mine ? K.ink : K.gray, 0.1), { marginTop: 6 }]}>{mine ? "You're in" : left <= 0 ? "Full" : `${left} of ${k.places} left`}</Text>
              </View>
            );
          })}
        </View>
      ) : null}
      {s?.open ? (
        <Pressable accessibilityRole="button" onPress={() => setOpen("signup")} style={({ pressed }) => ({ marginTop: 10, height: 52, borderRadius: 12, backgroundColor: inn ? "transparent" : K.ink, borderWidth: 1, borderColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ fontFamily: F.black, fontSize: 17, color: inn ? K.ink : K.bg, textTransform: "uppercase" }}>{inn ? "Your entry" : "Opt in"}</Text>
        </Pressable>
      ) : null}
      {/* Remote is the dev app's only (owner, 2026-12-12: "Only for dev/testing"). */}
      {dev ? (
      <Pressable accessibilityRole="button" onPress={() => setOpen("remote")} style={({ pressed }) => ({ marginTop: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: K.line, backgroundColor: K.card, opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 16, color: K.ink, textTransform: "uppercase" }}>Race from anywhere ›</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 14, color: K.gray, marginTop: 4 }}>Row a 5K at home during a wave and race the room live.</Text>
      </Pressable>
      ) : null}

      {/* THE NIGHT: who is up, and when. */}
      <Text style={[kmono(11), { marginTop: 28, marginBottom: 6 }]}>The night</Text>
      {list.map((w) => {
        const done = now > w.at + 40 * 60_000;
        const isLive = live?.n === w.n;
        const isNext = next?.n === w.n;
        return (
          <Pressable key={w.n} accessibilityRole="button" onPress={() => setOpen({ wave: w.n })} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : done ? 0.5 : 1 })}>
            <Text style={[kmono(12, K.gray, 0.06), { width: 78 }]}>{w.time}</Text>
            <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: K.ink }}>{`Wave ${w.n} · ${w.format === "double" ? "Doubles" : "Singles"}`}</Text>
            <Text style={kmono(10, isLive ? K.room : K.gray, 0.1)}>{done ? "Done" : isLive ? "Live" : isNext ? until(w.at - now) : ""}</Text>
          </Pressable>
        );
      })}

      {/* RACE DAY 1. */}
      <Pressable accessibilityRole="button" onPress={() => setOpen("rd1")} style={{ marginTop: 28, paddingVertical: 10 }}>
        <Text style={[kmono(11, K.ink, 0.12), { textDecorationLine: "underline" }]}>Race day 1 results ›</Text>
      </Pressable>
    </ScrollView>
  );
}
