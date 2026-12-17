import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { F } from "../theme";
import { CloseIcon, SearchIcon } from "../icons";
import type { LiveBoat } from "../erg/raceDayLive";

/* WATCHING A RACE ON A PHONE (owner, 2026-12-15: "the other spectator screen that we need to build
 * is this sort of race spectate screen ... I'm focusing just on the phone"). Drawn once the gun has
 * gone, by the race room (RaceRoom.tsx) and race day's waves (RaceLive.tsx).
 *
 * READ AT A GLANCE (owner, 2026-12-15: "who's changing position and how close they are to finishing,
 * what's the expected finish time, and who the leader is, how many people are there. I want to see
 * people who are speeding up and slowing down ... PB is probably something that we would click on"):
 *   THE BLOCK   the monitor's boxes (live/Monitor.tsx): the leader across the top, their meters and
 *               their expected finish, the race clock (12-16c; the owner's pick of three, 12-17). No
 *               racing or home counts and no course line (owner's review, 12-17).
 *   THE FIELD   a line a boat, in order: the place, and beside it ▲2 or ▼1 for six seconds after the
 *               boat moves; the name, and under it a bar as far as the boat is down the course, its
 *               meters and its AVERAGE pace (12-16c); where it finishes at that average, with ↑ when
 *               it is rowing faster than its average now and ↓ slower (two seconds a 500 m either
 *               way); the gap to the leader (the time, once home). Fifty lines at a time past the
 *               first ten. A line tapped is that rower (RacerSheet), where their best is. */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", room: "#2b9ad6", up: "#7CE38B", down: "#ff8a80" };
const kmono = (size: number, color = K.gray, track = 0.12) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}` : `${m}:${String(v % 60).padStart(2, "0")}`;
};
const MOVE_MS = 6000;
/* Past the first lines, the field comes fifty at a time (300 lines at once is a long wait on a phone). */
const PAGE = 50;

type Boat = LiveBoat & { at: number };

/* A boat's average /500 m so far (none before it has gone 20 m). */
/* Its time over its meters as last heard: `at` runs on between beats and the time does not, which
   made every average and finish read seconds fast (12-17). */
const avgOf = (b: Boat) => (b.m > 20 && b.t > 0 ? (b.t / b.m) * 500 : 0);
/* Where a boat finishes at its average so far, as the monitor's EXPECTED FINISH reckons it
   (OneRower.tsx finishOf); its time once home. */
const finishAt = (b: Boat, meters: number) => (b.ended ? b.t : avgOf(b) > 0 && meters > 0 ? (meters / 500) * avgOf(b) : 0);

export function RaceSpectate({ boats, meters, me, width, lead, all, onAll, onPick, clock, head = true }: { boats: Boat[]; meters: number; me?: string; width: number; /* Lines shown before ALL. */ lead: number; all: boolean; onAll: () => void; onPick: (k: string) => void; /* The race clock, seconds from the gun (12-16c: a box of the block). */ clock?: number; /* Before 12-15 the race screen said who had just passed; the field keeps its own now. */ passed?: (k: string) => boolean; /* The block over the field (12-16c); race day's finished wave has its own head (RaceLive.tsx). */ head?: boolean }) {
  const leader = boats[0];
  const meIdx = me ? boats.findIndex((b) => b.k === me) : -1;
  /* ALL opens fifty more at a time; LEADERS ONLY folds it back. */
  const [upTo, setUpTo] = useState(PAGE);
  useEffect(() => {
    if (!all) setUpTo(PAGE);
  }, [all]);
  /* FIND A RACER (owner, 2026-12-17: "we probably need a search for racers if it's more than 10"): by name,
     over the whole field, each with the place they are in. */
  const [find, setFind] = useState("");
  const searchable = boats.length > 10;
  const want = searchable ? find.trim().toLowerCase() : "";
  const hits = want ? boats.filter((b) => b.name.toLowerCase().includes(want)).slice(0, PAGE) : null;
  const shown = hits ?? (all ? boats.slice(0, Math.max(lead, upTo)) : boats.slice(0, lead));
  const pinned = !hits && meIdx >= shown.length ? boats[meIdx] : null;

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
  /* Where it finishes at its average, and whether the pace now is above or below that average. */
  const finish = (b: Boat): { at: string; trend: 1 | -1 | 0 } => {
    if (b.ended || b.at <= 0 || b.t <= 0) return { at: "", trend: 0 };
    const avg = avgOf(b);
    const f = finishAt(b, meters);
    return { at: f > 0 ? whole(f) : "", trend: b.pace > 0 && b.at > 100 && avg > 0 ? (b.pace < avg - 2 ? 1 : b.pace > avg + 2 ? -1 : 0) : 0 };
  };

  const line = (b: Boat, i: number) => {
    const mine = b.k === me;
    const mv = moveOf(b.k);
    const f = finish(b);
    const avg = avgOf(b);
    return (
      <Pressable key={b.k} accessibilityRole="button" accessibilityLabel={`${b.name}, see their numbers`} onPress={() => onPick(b.k)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 54, paddingVertical: 6, borderBottomWidth: 1, borderColor: K.line, backgroundColor: pressed ? "#161616" : mine ? "#111a22" : "transparent" })}>
        <View style={{ width: 40 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[kmono(15, K.ink, 0.02), { fontFamily: F.black, fontVariant: ["tabular-nums"] }]}>{i + 1}</Text>
          {mv ? <Text style={kmono(10, mv > 0 ? K.up : K.down, 0.02)}>{`${mv > 0 ? "▲" : "▼"}${Math.abs(mv)}`}</Text> : null}
        </View>
        <View style={{ flex: 1, paddingRight: 10 }}>
          {/* THEIR NAME, NOT "YOU" (owner, 2026-12-16 evening, of the room: "His name, not 'You'"); theirs in black type and blue. */}
          <Text numberOfLines={1} style={{ fontFamily: mine ? F.black : F.bold, fontSize: 16, color: mine ? K.room : K.ink }}>{b.name}</Text>
          {/* How close to the finish. */}
          <View style={{ height: 3, marginTop: 6, backgroundColor: K.line }}>
            <View style={{ width: `${Math.max(0, Math.min(100, (b.at / meters) * 100))}%`, height: 3, backgroundColor: mine ? K.room : K.ink, opacity: b.ended ? 0.5 : 1 }} />
          </View>
          {/* THE AVERAGE PACE (owner, 2026-12-16 night: "Each rower's pace in the list: average pace"). */}
          <Text numberOfLines={1} style={[kmono(9, K.gray, 0.04), { marginTop: 3, fontVariant: ["tabular-nums"] }]}>{b.ended ? `Home${avg > 0 ? ` · ${whole(avg)} avg` : ""}` : `${Math.round(b.at).toLocaleString("en-US")} m${avg > 0 ? ` · ${whole(avg)} avg` : ""}`}</Text>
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

  const more = all && boats.length > shown.length;
  return (
    <View style={{ marginTop: 14 }}>
      {/* THE BLOCK (owner, 2026-12-16 night: "a highlight block up top in the little compartment boxes
          used on other screens: the leader, their meters, their expected finish; the race clock; the
          number racing. No footnote metadata ... give each a place"). */}
      {head && leader ? <Highlight leader={leader} mine={leader.k === me} meters={meters} clock={clock} width={width} /> : null}

      {searchable ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, height: 46, marginTop: head ? 14 : 0, marginBottom: 4, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: K.line, backgroundColor: K.card }}>
          <SearchIcon color={K.gray} size={18} />
          <TextInput accessibilityLabel="Find a racer" value={find} onChangeText={setFind} autoCorrect={false} autoCapitalize="words" returnKeyType="search" style={{ flex: 1, height: 44, padding: 0, fontFamily: F.bold, fontSize: 16, letterSpacing: 0, color: K.ink }} />
          {/* ITS OWN PLACEHOLDER (owner, 2026-12-17, his iPhone: the native one came out letter-spaced, "F i n d  a  r a c e r"). */}
          {find ? null : <Text pointerEvents="none" style={{ position: "absolute", left: 42, fontFamily: F.bold, fontSize: 16, letterSpacing: 0, color: K.gray }}>Find a racer</Text>}
          {find ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear" onPress={() => setFind("")} hitSlop={12}>
              <CloseIcon color={K.gray} size={16} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* THE FIELD */}
      <View style={{ flexDirection: "row", alignItems: "center", marginTop: head ? 14 : 0, paddingBottom: 6, borderBottomWidth: 1, borderColor: K.line }}>
        <Text style={[kmono(9), { width: 40 }]}>#</Text>
        <Text style={[kmono(9), { flex: 1 }]}>Racer</Text>
        <Text style={[kmono(9), { width: 70, textAlign: "right" }]}>Finish</Text>
        <Text style={[kmono(9), { width: 62, textAlign: "right" }]}>Gap</Text>
      </View>
      {hits ? hits.map((b) => line(b, boats.indexOf(b))) : shown.map((b, i) => line(b, i))}
      {hits && !hits.length ? <Text style={[kmono(11), { paddingVertical: 18, textAlign: "center" }]}>No racer by that name</Text> : null}
      {pinned ? (
        <>
          <Text style={[kmono(10, K.dim), { paddingVertical: 6, textAlign: "center" }]}>···</Text>
          {line(pinned, meIdx)}
        </>
      ) : null}
      {boats.length > lead && !hits ? (
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 28 }}>
          {more ? (
            <Pressable accessibilityRole="button" onPress={() => setUpTo(shown.length + PAGE)} hitSlop={8} style={{ alignItems: "center", paddingVertical: 14 }}>
              <Text style={[kmono(11, K.ink, 0.12), { textDecorationLine: "underline" }]}>{`Next ${Math.min(PAGE, boats.length - shown.length)} · ${shown.length + 1}–${Math.min(boats.length, shown.length + PAGE)}`}</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" onPress={onAll} hitSlop={8} style={{ alignItems: "center", paddingVertical: 14 }}>
            <Text style={[kmono(11, all ? K.gray : K.ink, 0.12), { textDecorationLine: "underline" }]}>{all ? "Leaders only" : `All ${boats.length}`}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/* ---------------------------------------------------------------- the block */

/* The leader's ringed dot. */
function Ring({ size = 12, color = K.ink }: { size?: number; color?: string }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(2, size / 5), borderColor: color }} />;
}

type Box = { key: string; name: string; value: string; size: number; color?: string; ring?: boolean; caps?: boolean };

/* THE MONITOR'S BOXES (live/Monitor.tsx): a rounded edge, 2 pt rules, a small grey label over a big
   black figure, each box sized to its row. */
function Boxes({ rows }: { rows: Box[][] }) {
  return (
    <View style={{ borderWidth: 2, borderColor: K.ink, borderRadius: 14, overflow: "hidden" }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: "row", borderTopWidth: i ? 2 : 0, borderColor: K.ink }}>
          {r.map((c, j) => (
            <View key={c.key} accessibilityLabel={`${c.name} ${c.value}`} style={{ flex: 1, minWidth: 0, paddingHorizontal: 12, paddingTop: 9, paddingBottom: 8, borderLeftWidth: j ? 2 : 0, borderColor: K.ink }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                {c.ring ? <Ring size={10} color={c.color ?? K.ink} /> : null}
                <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.monoBold, fontSize: 10.5, letterSpacing: 1.6, color: K.gray, textTransform: "uppercase" }}>{c.name}</Text>
              </View>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.45} style={{ fontFamily: F.black, fontSize: c.size, lineHeight: c.size * 1.14, color: c.color ?? K.ink, fontVariant: ["tabular-nums"], textTransform: c.caps ? "uppercase" : "none", marginTop: 2 }}>
                {c.value}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/* What a watcher reads first, every figure in a box of its own. Their name, not "You", in blue when
   it is the phone's own rower leading. Once the leader is home: WINNER and FINISHED IN. */
function Highlight({ leader, mine, meters, clock, width }: { leader: Boat; mine: boolean; meters: number; clock?: number; width: number }) {
  const ended = leader.ended;
  const f = finishAt(leader, meters);
  const big = Math.min(38, (width - 40) / 2 / 4.2);
  const rows: Box[][] = [
    [{ key: "lead", name: ended ? "Winner" : "Leader", value: leader.name, size: big, color: mine ? K.room : K.ink, ring: true, caps: true }],
    [
      { key: "m", name: "Meters", value: Math.round(ended ? meters : leader.at).toLocaleString("en-US"), size: big },
      { key: "f", name: ended ? "Finished in" : "Expected finish", value: f > 0 ? whole(f) : "—", size: big },
    ],
    ...(clock !== undefined ? [[{ key: "c", name: "Race clock", value: whole(clock), size: big }]] : []),
  ];
  return <Boxes rows={rows} />;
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
  const finish = lead.ended ? lead.t : lead.pace > 0 && meters > 0 ? lead.t + ((meters - lead.m) / 500) * lead.pace : 0;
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
