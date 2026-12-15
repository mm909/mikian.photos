import { Pressable, Text, View } from "react-native";
import { F } from "../theme";
import type { LiveBoat } from "../erg/raceDayLive";

/* WATCHING A RACE ON A PHONE (owner, 2026-12-15: "the other spectator screen that we need to build
 * is this sort of race spectate screen ... I'm focusing just on the phone ... we can like deprecate
 * the Twitch and TV screens for now ... let's just focus on what is if we just had the phone, what
 * would it look like?"). Drawn by the race screen (RaceLive.tsx) once the gun has gone, for a race
 * day wave and a race a rower started alike; before the gun the race screen keeps its waiting list.
 *
 *   THE COURSE  the piece as one line, start to finish, every boat a tick on it, the leader a dot
 *               with its name over it, the rower's own boat in blue.
 *   THE FIELD   in order: place, name, meters, the split now, and the gap to the leader in seconds
 *               (the time, once home). A boat that just moved up wears ▲. A line tapped opens that
 *               rower (OneRower, in the race's sheet). The rower's own line stays on the screen.
 * The TV board and the stream overlay are left as they are (not extended). */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", room: "#2b9ad6" };
const kmono = (size: number, color = K.gray, track = 0.12) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

type Boat = LiveBoat & { at: number };

export function RaceSpectate({ boats, meters, me, width, lead, all, onAll, onPick, passed }: { boats: Boat[]; meters: number; me?: string; width: number; /* Lines shown before ALL. */ lead: number; all: boolean; onAll: () => void; onPick: (k: string) => void; passed: (k: string) => boolean }) {
  const leader = boats[0];
  const meIdx = me ? boats.findIndex((b) => b.k === me) : -1;
  const shown = all ? boats : boats.slice(0, lead);
  const pinned = !all && meIdx >= lead ? boats[meIdx] : null;
  /* The gap at the leader's speed, so it only grows down the list. */
  const v = leader && leader.pace > 0 ? 500 / leader.pace : 4;
  const gap = (b: Boat): string => {
    if (b.ended) return whole(b.t);
    if (!leader || b === leader) return b.at > 0 ? "Leads" : "";
    if (leader.ended) return `+${Math.round(meters - b.at)} m`;
    const sec = Math.max(0, (leader.at - b.at) / v);
    return sec < 60 ? `+${sec.toFixed(1)}` : `+${whole(sec)}`;
  };

  /* THE COURSE: one line, a tick a boat. */
  const cw = width - 44;
  const xOf = (m: number) => Math.max(0, Math.min(1, m / meters)) * (cw - 2);
  const lx = leader ? xOf(leader.at) : 0;

  const line = (b: Boat, i: number) => {
    const mine = b.k === me;
    return (
      <Pressable key={b.k} accessibilityRole="button" accessibilityLabel={`${b.name}, see their numbers`} onPress={() => onPick(b.k)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 44, borderBottomWidth: 1, borderColor: K.line, backgroundColor: pressed ? "#161616" : mine ? "#111a22" : "transparent" })}>
        <Text style={[kmono(12, mine ? K.ink : K.gray, 0.02), { width: 30, fontVariant: ["tabular-nums"] }]}>{i + 1}</Text>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 6 }}>
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: mine ? F.black : F.bold, fontSize: 15, color: K.ink, textTransform: mine ? "uppercase" : "none" }}>{mine ? "You" : b.name}</Text>
          {passed(b.k) ? <Text style={kmono(9, K.ink, 0.06)}>▲</Text> : null}
        </View>
        <Text style={[num, { width: 62 }]}>{b.at > 0 ? Math.round(b.at).toLocaleString("en-US") : "—"}</Text>
        <Text style={[num, { width: 50, color: K.gray }]}>{b.ended ? "" : b.pace > 0 ? whole(b.pace) : "—"}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[num, { width: 58, color: b.ended ? K.ink : K.gray }]}>{gap(b)}</Text>
      </Pressable>
    );
  };

  return (
    <View style={{ marginTop: 18 }}>
      {/* THE COURSE */}
      <View style={{ height: 40, justifyContent: "flex-end" }}>
        {leader ? (
          <Text numberOfLines={1} style={[kmono(9, K.ink, 0.08), { position: "absolute", top: 0, left: Math.min(Math.max(0, lx - 40), cw - 120), width: 120, textAlign: lx < 40 ? "left" : lx > cw - 80 ? "right" : "center" }]}>{leader.k === me ? "You" : leader.name}</Text>
        ) : null}
        <View style={{ height: 18, justifyContent: "center" }}>
          <View style={{ position: "absolute", left: 0, right: 0, height: 2, backgroundColor: K.line }} />
          <View style={{ position: "absolute", left: 0, width: lx, height: 2, backgroundColor: K.ink }} />
          <View style={{ position: "absolute", right: 0, width: 2, height: 18, backgroundColor: K.gray }} />
          {boats.slice(1, 400).map((b) => (b.k === me ? null : <View key={b.k} style={{ position: "absolute", left: xOf(b.at), width: 2, height: 8, backgroundColor: K.dim }} />))}
          {meIdx > 0 ? <View style={{ position: "absolute", left: xOf(boats[meIdx].at) - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: K.room }} /> : null}
          {leader ? <View style={{ position: "absolute", left: lx - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: meIdx === 0 ? K.room : K.ink }} /> : null}
        </View>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
        <Text style={kmono(9, K.dim)}>0</Text>
        <Text style={kmono(9, K.dim)}>{`${meters.toLocaleString("en-US")} m`}</Text>
      </View>

      {/* THE FIELD */}
      <View style={{ flexDirection: "row", alignItems: "center", marginTop: 16, paddingBottom: 6, borderBottomWidth: 1, borderColor: K.line }}>
        <Text style={[kmono(9), { width: 30 }]}>#</Text>
        <Text style={[kmono(9), { flex: 1 }]}>{`${boats.length} ${boats.every((b) => b.ended) ? "home" : "racing"}`}</Text>
        <Text style={[kmono(9), { width: 62, textAlign: "right" }]}>Meters</Text>
        <Text style={[kmono(9), { width: 50, textAlign: "right" }]}>Split</Text>
        <Text style={[kmono(9), { width: 58, textAlign: "right" }]}>Gap</Text>
      </View>
      {shown.map((b, i) => line(b, i))}
      {pinned ? (
        <>
          <Text style={[kmono(10, K.dim), { paddingVertical: 6, textAlign: "center" }]}>···</Text>
          {line(pinned, meIdx)}
        </>
      ) : null}
      {boats.length > lead ? (
        <Pressable onPress={onAll} hitSlop={8} style={{ alignItems: "center", paddingVertical: 14 }}>
          <Text style={[kmono(11, K.ink, 0.12), { textDecorationLine: "underline" }]}>{all ? "Leaders only" : `All ${boats.length}`}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const num = { fontFamily: F.mono, fontSize: 13, color: K.ink, textAlign: "right" as const, fontVariant: ["tabular-nums" as const] };
