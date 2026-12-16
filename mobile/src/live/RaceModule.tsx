import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { C, F, fmtClock, fmtInt } from "../theme";

/* THE RACE MODULE (owner, 2026-12-15): "I don't like the boxes that we had ... one box for the
 * person who's in front of you and one box for the person who's behind you ... that requires me to
 * read how far ahead each one of these people are ... maybe we show the people who are 2 people ahead
 * of me and 2 people behind me, and we show them similar to how we would show them on the TV, where
 * it's like 1 row per rower ... their name, their current meters, and obviously like the overall
 * place ... this race module should show my place and the people that are above me or below me and
 * how close or far they are from me. And if I click on one of those rowers, then I should just go to
 * that rower's version of this"; "I need to see boats being like drawn across the screen ... the
 * x-axis doesn't need to be from 0 to 5,000 meters ... It can be like a 500 before and the 500 meters
 * after."
 *
 * In a box: the place, big, of the field; then five lines, the two ahead, this rower, the two behind
 * (more below or above at the ends of the field), each the place, the name, the meters and the gap to
 * this rower in meters; under each the boat on a strip of water a kilometer long, 500 m behind this
 * rower to 500 m ahead, this rower in the middle. A boat further off sits at the strip's end, faint.
 * A line pressed is that racer's own view (`onOpen`).
 *
 * THE WINDOW FITS THE FIELD (owner, 2026-12-15, after the gym: "not ±500 m; fit so the 2 ahead and 2
 * behind are on screen"): the strip is as long as the furthest of the four from this rower, and a
 * little more, never under 50 m end to end; it eases to a new length rather than jumping.
 *
 * COMPACT is the strip on the racer's own monitor (RaceRoom.tsx, owner 2026-12-15: "place big +
 * field (ahead/behind) visible on the monitor"): the place on one line, the five lines tighter.
 *
 * Data in, nothing read: the screen around it says who is racing. Shared with the race flow (the
 * racer's own in-race screen and the race lobby). */

export type RaceRacer = {
  /* Whatever the screen keys a racer by (a boat's key, a rower number as a string). */
  id: string;
  name: string;
  /* Meters rowed now (the race's distance once home). */
  meters: number;
  /* 1 is the leader. */
  place: number;
  /* Seconds a 500 m now; unused for now, kept for a later gap in seconds. */
  pace?: number;
  /* Home, and in what time (seconds). */
  done?: boolean;
  time?: number;
};

export type RaceModuleProps = {
  racers: RaceRacer[];
  /* Whose view this is: the racer the module is centred on. */
  focus: string;
  /* A press on another racer's line: open their view. Absent, the lines are not pressable. */
  onOpen?: (id: string) => void;
  /* The phone's own rower, said as "You". */
  you?: string;
  /* How many are racing, when `racers` is not all of them (default: racers.length). */
  of?: number;
  /* One short line under the place (the finish against a best: "−0:04 vs best 17:21"). */
  note?: string;
  /* The colours (default the app's own, light or dark) and the scale (1 on a phone). */
  ink?: { bg: string; ink: string; gray: string; accent: string };
  k?: number;
  /* The racer's monitor: tighter lines, the place on one line. */
  compact?: boolean;
  /* At the right of the place (the monitor's OPT OUT). */
  action?: ReactNode;
  /* How many either side of this rower (default two; the monitor upright, one: owner 2026-12-15, "the
     one ahead and one behind ... if it fits"). */
  span?: number;
};

/* Half the strip, in meters, at its shortest (50 m end to end). */
const MIN_HALF = 25;
/* The window for these lines: the furthest of them from this rower, and a tenth more. */
export const fitHalf = (lines: { meters: number }[], at: number): number => Math.max(MIN_HALF, ...lines.map((r) => Math.abs(r.meters - at) * 1.12 + 4));
/* EASED: the window moves to a new length over about half a second, not at once. */
function useEased(target: number): number {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  const goal = useRef(target);
  goal.current = target;
  useEffect(() => {
    if (Math.abs(cur.current - target) < 0.5) return;
    const t = setInterval(() => {
      const g = goal.current;
      const next = cur.current + (g - cur.current) * 0.25;
      cur.current = Math.abs(next - g) < 0.5 ? g : next;
      setV(cur.current);
      if (cur.current === g) clearInterval(t);
    }, 40);
    return () => clearInterval(t);
  }, [target]);
  return v;
}
/* The ends said in round meters. */
const roundM = (m: number) => (m < 100 ? Math.round(m / 5) * 5 : m < 1000 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50);
const ord = (n: number) => `${n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;
const lab = (k: number, color: string, size = 11) => ({ fontFamily: F.monoBold, fontSize: size * k, letterSpacing: 1.5, color, textTransform: "uppercase" as const });

export function RaceModule({ racers, focus, onOpen, you, of, note, ink: given, k = 1, compact, action, span = 2 }: RaceModuleProps) {
  const ink = given ?? { bg: C.paper, ink: C.ink, gray: C.gray, accent: C.accent };
  const field = [...racers].sort((a, b) => a.place - b.place);
  const i = field.findIndex((r) => r.id === focus);
  const me = i >= 0 ? field[i] : null;
  /* Two either side (or `span`); at an end of the field, more on the other side. */
  const n = span * 2 + 1;
  const from = Math.max(0, Math.min(i - span, field.length - n));
  const lines = me ? field.slice(from, from + n) : [];
  const half = useEased(me ? fitHalf(lines, me.meters) : MIN_HALF);
  if (!me) return null;
  const nameOf = (r: RaceRacer) => (r.id === you ? "You" : r.name);
  const gapOf = (r: RaceRacer) => {
    if (r.id === me.id) return "";
    if (r.done && r.time) return fmtClock(r.time, false);
    const d = Math.round(r.meters - me.meters);
    return d === 0 ? "level" : `${d > 0 ? "+" : "−"}${fmtInt(Math.abs(d))} m`;
  };
  const total = of ?? field.length;

  return (
    <View style={{ borderWidth: 2, borderColor: ink.ink, borderRadius: 14 * k, overflow: "hidden" }}>
      {compact ? (
        /* THE PLACE, BIG, on one line: "6TH / 13", what is left beside it. */
        <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 14 * k, paddingRight: action ? 6 * k : 14 * k, paddingVertical: 6 * k, borderBottomWidth: 2, borderColor: ink.ink, gap: 10 * k }}>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 40 * k, lineHeight: 46 * k, color: ink.ink, fontVariant: ["tabular-nums"], textTransform: "uppercase" }}>
              {ordWord(me.place)}
              <Text style={{ fontFamily: F.mono, fontSize: 20 * k, color: ink.gray }}>{` / ${fmtInt(total)}`}</Text>
            </Text>
            {note ? <Text numberOfLines={1} style={[lab(k, ink.gray, 10.5), { letterSpacing: 1 }]}>{note}</Text> : null}
          </View>
          {action}
        </View>
      ) : (
      <View style={{ flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 14 * k, paddingTop: 10 * k, paddingBottom: 10 * k, borderBottomWidth: 2, borderColor: ink.ink }}>
        <View style={{ flex: 1 }}>
          <Text style={lab(k, ink.gray, 10.5)}>Place</Text>
          <Text style={{ fontFamily: F.black, fontSize: 52 * k, lineHeight: 58 * k, color: ink.ink, fontVariant: ["tabular-nums"] }}>
            {me.place}
            <Text style={{ fontSize: 24 * k }}>{ord(me.place)}</Text>
            <Text style={{ fontFamily: F.mono, fontSize: 18 * k, color: ink.gray }}>{` / ${fmtInt(total)}`}</Text>
          </Text>
          {note ? <Text style={[lab(k, ink.gray, 10), { letterSpacing: 1 }]}>{note}</Text> : null}
        </View>
        {action}
      </View>
      )}
      {lines.map((r, j) => {
        const mine = r.id === me.id;
        const can = !!onOpen && !mine && !r.id.startsWith("ghost:");
        const body = (
          <View style={{ paddingHorizontal: 14 * k, paddingTop: (compact ? 4 : 8) * k, paddingBottom: (compact ? 4 : 8) * k }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 * k }}>
              <Text style={[lab(k, mine ? ink.ink : ink.gray, 12), { width: 34 * k, letterSpacing: 0, fontVariant: ["tabular-nums"] }]}>{r.place}</Text>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: mine ? F.black : F.bold, fontSize: 16 * k, color: ink.ink, textTransform: mine ? "uppercase" : "none" }}>{nameOf(r)}</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 15 * k, color: ink.ink, fontVariant: ["tabular-nums"], width: 64 * k, textAlign: "right" }}>{fmtInt(Math.floor(r.meters))}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[lab(k, mine ? ink.ink : ink.gray, 11), { letterSpacing: 0, width: 66 * k, textAlign: "right", fontVariant: ["tabular-nums"] }]}>{mine ? "" : gapOf(r)}</Text>
            </View>
            <Water r={r} me={me} mine={mine} ink={ink} k={k} half={half} thin={compact} />
          </View>
        );
        const style = { borderTopWidth: j ? 1 : 0, borderColor: ink.gray, backgroundColor: mine ? withAlpha(ink.ink, 0.07) : "transparent" };
        return can ? (
          <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`${nameOf(r)}, ${ordWord(r.place)}, ${fmtInt(r.meters)} meters. Watch them.`} onPress={() => onOpen!(r.id)} style={({ pressed }) => [style, { opacity: pressed ? 0.6 : 1 }]}>
            {body}
          </Pressable>
        ) : (
          <View key={r.id} style={style}>
            {body}
          </View>
        );
      })}
      {/* The strip's ends, once, under the lines. */}
      <View style={{ flexDirection: "row", marginLeft: 56 * k, marginRight: 14 * k, paddingTop: 2 * k, paddingBottom: (compact ? 5 : 8) * k }}>
        <Text style={[lab(k, ink.gray, 9.5), { flex: 1, letterSpacing: 0.5 }]}>{`${fmtInt(roundM(half))} m behind`}</Text>
        <Text style={[lab(k, ink.gray, 9.5), { letterSpacing: 0.5 }]}>{`${fmtInt(roundM(half))} m ahead`}</Text>
      </View>
    </View>
  );
}

const ordWord = (n: number) => `${n}${ord(n)}`;

/* A strip of water `half` either side of this rower, this rower in the middle: the boat where its meters put it. */
function Water({ r, me, mine, ink, k, half, thin }: { r: RaceRacer; me: RaceRacer; mine: boolean; ink: { ink: string; gray: string; accent: string }; k: number; half: number; thin?: boolean }) {
  const d = r.meters - me.meters;
  const off = Math.abs(d) > half + 0.5;
  const u = (Math.max(-half, Math.min(half, d)) + half) / (half * 2);
  const hull = 24 * k;
  return (
    <View style={{ height: 14 * k, marginTop: (thin ? 2 : 5) * k, marginLeft: 42 * k, justifyContent: "center" }}>
      <View style={{ position: "absolute", left: 0, right: 0, height: 1, backgroundColor: ink.gray, opacity: 0.6 }} />
      {/* This rower's meters, through every strip. */}
      <View style={{ position: "absolute", left: "50%", width: 1.5, height: 14 * k, backgroundColor: ink.gray }} />
      {/* The hull, its bow to the right, kept inside the strip at either end; oars while it is rowing. */}
      <View style={{ position: "absolute", left: `${u * 100}%`, marginLeft: -hull * u, width: hull, height: 7 * k, borderTopRightRadius: 7 * k, borderBottomRightRadius: 7 * k, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, backgroundColor: mine ? ink.accent : ink.ink, opacity: off ? 0.35 : r.done ? 0.6 : 1 }} />
      {!r.done && r.meters > 0 ? <View style={{ position: "absolute", left: `${u * 100}%`, marginLeft: -hull * u + hull * 0.45, width: 2, height: 14 * k, backgroundColor: mine ? ink.accent : ink.ink, opacity: off ? 0.3 : 0.7 }} /> : null}
      {off ? <Text style={{ position: "absolute", [d > 0 ? "right" : "left"]: -2, top: -2 * k, fontFamily: F.monoBold, fontSize: 11 * k, color: ink.gray }}>{d > 0 ? "»" : "«"}</Text> : null}
    </View>
  );
}

/* A hex colour at an opacity (the app's inks are hex). */
function withAlpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "transparent";
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
