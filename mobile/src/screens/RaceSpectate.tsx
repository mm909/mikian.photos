import { useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { F } from "../theme";
import type { LiveBoat } from "../erg/raceDayLive";
import { ClockGlyph, Count, FlagGlyph, RowersGlyph } from "./LiveRaces";

/* WATCHING A RACE ON A PHONE (owner, 2026-12-15: "the other spectator screen that we need to build
 * is this sort of race spectate screen ... I'm focusing just on the phone"). Drawn once the gun has
 * gone, by the race room (RaceRoom.tsx) and race day's waves (RaceLive.tsx).
 *
 * READ AT A GLANCE (owner, 2026-12-15: "who's changing position and how close they are to finishing,
 * what's the expected finish time, and who the leader is, how many people are there. I want to see
 * people who are speeding up and slowing down ... PB is probably something that we would click on"):
 *   THE COURSE  the piece as one line, every boat a tick, the leader a dot with its name, yours blue.
 *   THE FIELD   a line a boat, in order: the place, and beside it ▲2 or ▼1 for six seconds after the
 *               boat moves; the name, and under it a bar as far as the boat is down the course; where
 *               it finishes at the pace now, with ↑ when it is rowing faster than its own average and ↓
 *               slower (two seconds a 500 m either way); the gap to the leader (the time, once home).
 *               A line tapped is that rower (RacerSheet), where their best is. */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", room: "#2b9ad6", up: "#7CE38B", down: "#ff8a80" };
const kmono = (size: number, color = K.gray, track = 0.12) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}` : `${m}:${String(v % 60).padStart(2, "0")}`;
};
const MOVE_MS = 6000;

type Boat = LiveBoat & { at: number };

export function RaceSpectate({ boats, meters, me, width, lead, all, onAll, onPick, clock }: { boats: Boat[]; meters: number; me?: string; width: number; /* Lines shown before ALL. */ lead: number; all: boolean; onAll: () => void; onPick: (k: string) => void; /* The race clock, seconds from the gun (12-16b: a glyph over the course, not a line of words). */ clock?: number; /* Before 12-15 the race screen said who had just passed; the field keeps its own now. */ passed?: (k: string) => boolean }) {
  const leader = boats[0];
  const home = boats.filter((b) => b.ended).length;
  const meIdx = me ? boats.findIndex((b) => b.k === me) : -1;
  const shown = all ? boats : boats.slice(0, lead);
  const pinned = !all && meIdx >= lead ? boats[meIdx] : null;

  /* WHO MOVED: each boat's last place, and the move with when it came. */
  const was = useRef(new Map<string, number>());
  const moved = useRef(new Map<string, { by: number; at: number }>());
  const now = Date.now();
  boats.forEach((b, i) => {
    const p = was.current.get(b.k);
    if (p !== undefined && p !== i && b.at > 30 && !(b.ended && p < i)) moved.current.set(b.k, { by: p - i, at: now });
    was.current.set(b.k, i);
  });
  const moveOf = (k: string) => {
    const m = moved.current.get(k);
    return m && now - m.at < MOVE_MS ? m.by : 0;
  };

  /* The gap at the leader's speed, so it only grows down the list. */
  const v = leader && leader.pace > 0 ? 500 / leader.pace : 4;
  const gap = (b: Boat): string => {
    if (b.ended) return whole(b.t);
    if (!leader || b === leader) return b.at > 0 ? "Leads" : "";
    if (leader.ended) return `+${Math.round(meters - b.at)} m`;
    const sec = Math.max(0, (leader.at - b.at) / v);
    return sec < 60 ? `+${sec.toFixed(1)}` : `+${whole(sec)}`;
  };
  /* Where it finishes at the pace now, and whether that pace is above or below its own average. */
  const finish = (b: Boat): { at: string; trend: 1 | -1 | 0 } => {
    if (b.ended || b.at <= 0 || b.t <= 0) return { at: "", trend: 0 };
    const avg = (b.t / b.at) * 500;
    const pace = b.pace > 0 ? b.pace : avg;
    return { at: whole(b.t + ((meters - b.at) / 500) * pace), trend: b.pace > 0 && b.at > 100 ? (b.pace < avg - 2 ? 1 : b.pace > avg + 2 ? -1 : 0) : 0 };
  };

  /* THE COURSE: one line, a tick a boat. */
  const cw = width - 44;
  const xOf = (m: number) => Math.max(0, Math.min(1, m / meters)) * (cw - 2);
  const lx = leader ? xOf(leader.at) : 0;

  const line = (b: Boat, i: number) => {
    const mine = b.k === me;
    const mv = moveOf(b.k);
    const f = finish(b);
    return (
      <Pressable key={b.k} accessibilityRole="button" accessibilityLabel={`${b.name}, see their numbers`} onPress={() => onPick(b.k)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 54, paddingVertical: 6, borderBottomWidth: 1, borderColor: K.line, backgroundColor: pressed ? "#161616" : mine ? "#111a22" : "transparent" })}>
        <View style={{ width: 40 }}>
          <Text style={[kmono(15, mine ? K.ink : K.ink, 0.02), { fontFamily: F.black, fontVariant: ["tabular-nums"] }]}>{i + 1}</Text>
          {mv ? <Text style={kmono(10, mv > 0 ? K.up : K.down, 0.02)}>{`${mv > 0 ? "▲" : "▼"}${Math.abs(mv)}`}</Text> : null}
        </View>
        <View style={{ flex: 1, paddingRight: 10 }}>
          {/* THEIR NAME, NOT "YOU" (owner, 2026-12-16 evening, of the room: "His name, not 'You'"); theirs in black type and blue. */}
          <Text numberOfLines={1} style={{ fontFamily: mine ? F.black : F.bold, fontSize: 16, color: mine ? K.room : K.ink }}>{b.name}</Text>
          {/* How close to the finish. */}
          <View style={{ height: 3, marginTop: 6, backgroundColor: K.line }}>
            <View style={{ width: `${Math.max(0, Math.min(100, (b.at / meters) * 100))}%`, height: 3, backgroundColor: mine ? K.room : K.ink, opacity: b.ended ? 0.5 : 1 }} />
          </View>
          <Text style={[kmono(9, K.gray, 0.04), { marginTop: 3, fontVariant: ["tabular-nums"] }]}>{b.ended ? "Home" : `${Math.round(b.at).toLocaleString("en-US")} m${b.pace > 0 ? ` · ${whole(b.pace)}` : ""}`}</Text>
        </View>
        <View style={{ width: 70, alignItems: "flex-end" }}>
          {f.at ? (
            <Text style={[num, { fontSize: 14 }]}>
              {f.trend ? <Text style={{ color: f.trend > 0 ? K.up : K.down }}>{f.trend > 0 ? "↑ " : "↓ "}</Text> : null}
              {f.at}
            </Text>
          ) : null}
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[num, { width: 62, color: b.ended ? K.ink : K.gray }]}>{gap(b)}</Text>
      </Pressable>
    );
  };

  return (
    <View style={{ marginTop: 14 }}>
      {/* THE HEAD, A GRAPHIC (owner, 2026-12-16 evening: "Top text block (race clock 28:02, 300 racing,
          home, limit an hour ...): cut; what stays becomes a graphic, not text. No big 'N s ahead of this
          person' — the list shows it"): the clock by a stopwatch, who is rowing and who is home by their
          glyphs, then the course, the leader's dot named on it, a tick a boat, the finish post. */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        {clock !== undefined ? <Count glyph={<ClockGlyph color={K.ink} size={16} />} n={whole(clock)} color={K.ink} size={17} /> : <View />}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Count glyph={<RowersGlyph color={K.gray} size={14} />} n={boats.length - home} color={K.ink} size={15} />
          {home ? <Count glyph={<FlagGlyph color={K.gray} size={15} />} n={home} color={K.ink} size={15} /> : null}
        </View>
      </View>
      <View style={{ height: 48, justifyContent: "flex-end", marginTop: 10 }}>
        {leader ? (
          <Text numberOfLines={1} style={[kmono(11, leader.k === me ? K.room : K.ink, 0.08), { fontFamily: F.monoBold, position: "absolute", top: 4, left: Math.min(Math.max(0, lx - 60), cw - 120), width: 120, textAlign: lx < 60 ? "left" : lx > cw - 60 ? "right" : "center" }]}>{leader.name}</Text>
        ) : null}
        <View style={{ height: 22, justifyContent: "center" }}>
          <View style={{ position: "absolute", left: 0, right: 0, height: 3, backgroundColor: K.line }} />
          <View style={{ position: "absolute", left: 0, width: lx, height: 3, backgroundColor: K.ink }} />
          <View style={{ position: "absolute", right: 0, width: 3, height: 22, backgroundColor: K.ink }} />
          {boats.slice(1, 400).map((b) => (b.k === me ? null : <View key={b.k} style={{ position: "absolute", left: xOf(b.at), width: 2, height: 10, backgroundColor: b.ended ? K.ink : K.dim }} />))}
          {meIdx > 0 ? <View style={{ position: "absolute", left: xOf(boats[meIdx].at) - 5, width: 10, height: 10, borderRadius: 5, backgroundColor: K.room }} /> : null}
          {leader ? <View style={{ position: "absolute", left: lx - 8, width: 16, height: 16, borderRadius: 8, backgroundColor: meIdx === 0 ? K.room : K.bg, borderWidth: 3, borderColor: meIdx === 0 ? K.room : K.ink }} /> : null}
        </View>
      </View>
      <Text style={[kmono(9, K.gray), { alignSelf: "flex-end", marginTop: 4 }]}>{`${meters.toLocaleString("en-US")} m`}</Text>

      {/* THE FIELD */}
      <View style={{ flexDirection: "row", alignItems: "center", marginTop: 16, paddingBottom: 6, borderBottomWidth: 1, borderColor: K.line }}>
        <Text style={[kmono(9), { width: 40 }]}>#</Text>
        <Text style={[kmono(9), { flex: 1 }]}>Racer</Text>
        <Text style={[kmono(9), { width: 70, textAlign: "right" }]}>Finish</Text>
        <Text style={[kmono(9), { width: 62, textAlign: "right" }]}>Gap</Text>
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

/* WHO LEADS, BY HOW MUCH, AND WHEN THEY FINISH: what a watcher reads first (owner, 2026-12-16: "Test
   singles is not the most important thing. Same with test wave and what time we started. The most
   important thing is who is leading and how far ahead are they, and what's their expected finish
   time"). The race room and race day's waves draw it over the field once the gun has gone.
     LEADER   their name, big.
     AHEAD    of second place, in seconds at the leader's speed (the field's GAP; the racers read
              seconds, 12-16), the meters under it.
     FINISH   when the leader finishes at the pace they row now (their time once home). */
export function LeaderHead({ boats, me, meters }: { boats: Boat[]; me?: string; meters: number }) {
  const lead = boats[0];
  if (!lead) return null;
  const second = boats[1];
  const finish = lead.ended ? lead.t : lead.pace > 0 && meters > 0 ? lead.t + ((meters - lead.at) / 500) * lead.pace : 0;
  const aheadM = second ? Math.max(0, Math.round(lead.at - second.at)) : 0;
  /* At the leader's speed, as the field's GAP column reckons it, so the two say the same. */
  const v = lead.pace > 0 ? 500 / lead.pace : 0;
  const aheadS = second ? (lead.ended && second.ended ? second.t - lead.t : v > 0 ? aheadM / v : 0) : 0;
  const aheadText = !second ? "Alone" : aheadS > 0 ? (aheadS < 60 ? `${aheadS.toFixed(1)} s` : whole(aheadS)) : aheadM > 0 ? `${aheadM.toLocaleString("en-US")} m` : "Level";
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={kmono(10)}>{lead.ended ? "Winner" : "Leader"}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 40, lineHeight: 44, color: K.ink, textTransform: "uppercase" }}>{lead.k === me ? "You" : lead.name}</Text>
      <View style={{ flexDirection: "row", marginTop: 10, borderTopWidth: 1, borderColor: K.line }}>
        <View style={{ flex: 1, paddingTop: 10 }}>
          <Text style={kmono(10)}>{second ? `Ahead of ${second.k === me ? "you" : second.name}` : "Ahead"}</Text>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 28, lineHeight: 32, color: K.ink, fontVariant: ["tabular-nums"] }}>{aheadText}</Text>
          {second && aheadS > 0 && aheadM > 0 ? <Text style={[kmono(10, K.gray, 0.06), { fontVariant: ["tabular-nums"] }]}>{`${aheadM.toLocaleString("en-US")} m`}</Text> : null}
        </View>
        <View style={{ flex: 1, paddingTop: 10, paddingLeft: 14, borderLeftWidth: 1, borderColor: K.line }}>
          <Text style={kmono(10)}>{lead.ended ? "Finished in" : "Finish"}</Text>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 28, lineHeight: 32, color: K.ink, fontVariant: ["tabular-nums"] }}>{finish > 0 ? whole(finish) : "—"}</Text>
          {!lead.ended && meters > 0 ? <Text style={[kmono(10, K.gray, 0.06), { fontVariant: ["tabular-nums"] }]}>{`${Math.max(0, Math.round(meters - lead.at)).toLocaleString("en-US")} m to go`}</Text> : null}
        </View>
      </View>
    </View>
  );
}

/* THE RACE'S METADATA, one small line (owner, 2026-12-16: "the title and the distance ... is metadata ...
   not the primary information"): the title, the distance, when it started, and what else is said. */
export function Meta({ title, meters, gun, extra }: { title: string; meters: number; gun: number; extra?: string }) {
  const at = gun ? new Date(gun).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
  return <Text numberOfLines={2} style={[kmono(10, K.gray, 0.12), { marginTop: 4 }]}>{[title, meters ? `${meters.toLocaleString("en-US")} m` : "", at ? `Started ${at}` : "", extra ?? ""].filter(Boolean).join(" · ")}</Text>;
}
