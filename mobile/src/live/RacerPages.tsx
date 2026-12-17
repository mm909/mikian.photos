import { useState } from "react";
import { Pressable, Text, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { milestone, projectedMeters } from "../erg/milestone";
import type { Live } from "../erg/model";
import { monitorScale } from "../layout";
import { C, F, fmtClock, fmtInt, fmtPace } from "../theme";
import { gapWords } from "./raceGap";

/* THE RACER'S OWN PAGES, IN A RACE (owner, 2026-12-16), read from the seat, three to six feet off:
 *
 *   PACE  "We don't want an opt-out button on this pace screen" (it is the way back now, RaceRoom).
 *         The boats either side, each one number: "The only number I care about is how many seconds
 *         ahead of me are they" (raceGap.ts says how it is worked out). No meters, no meters to go,
 *         no count of the field: "we don't even need the total number of people in the lobby. We just
 *         want to know what place I'm at." So the place is said once, big, on this rower's own line,
 *         between the boats ahead and behind. As many either side as fit at that size, four at most
 *         ("If 5 can't fit on the screen, then just the first person above me, first person below
 *         me"). Under it the rower's own figures. On its side the two sit side by side ("the
 *         horizontal view of the pace ... it's cut off ... cramped and crowded").
 *   RACE  The field, one place down the left, the gap in seconds ("We show 13 of 13, but we also have
 *         the places on the left"): the place heading is gone. This rower's own paces stay on top;
 *         the race's title and distance are a small line ("metadata ... not the primary
 *         information"). On its side the paces left and the table right, and nothing more ("we
 *         probably don't need the race information on the right-hand side in this monitor looking
 *         thing"). */

export type Near = { id: string; name: string; place: number; /* Seconds ahead (+) or behind (−) of this rower. */ gap: number | null; done?: boolean };

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const lab = (size: number, color = C.gray) => ({ fontFamily: F.monoBold, fontSize: size, letterSpacing: size * 0.14, color, textTransform: "uppercase" as const });
const big = (size: number, color = C.ink) => ({ fontFamily: F.black, fontSize: size, lineHeight: Math.round(size * 1.12), color, fontVariant: ["tabular-nums" as const] });

/* The lines either side of `me`: `n` of them, half ahead, more on the other side at an end of the field. */
function around(field: Near[], me: string, n: number): { lines: Near[]; i: number } {
  const i = field.findIndex((r) => r.id === me);
  if (i < 0) return { lines: [], i };
  const up = Math.min(i, Math.ceil(n / 2) + Math.max(0, Math.floor(n / 2) - (field.length - 1 - i)));
  const down = Math.min(field.length - 1 - i, n - up);
  return { lines: field.slice(i - up, i + down + 1), i };
}

/* The page's own size: the pager gives it the whole page. */
function useBox(): [{ w: number; h: number }, (e: LayoutChangeEvent) => void] {
  const [box, setBox] = useState({ w: 0, h: 0 });
  return [box, (e) => setBox({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })];
}

/* ---- THE BOATS EITHER SIDE ---- */

const LINE = 52;
const MINE = 66;
function NearBlock({ field, me, n, k, onOpen }: { field: Near[]; me: string; n: number; k: number; onOpen?: (id: string) => void }) {
  const { lines } = around(field, me, n);
  if (!lines.length) return null;
  return (
    <View style={{ borderWidth: 2, borderColor: C.ink, borderRadius: 14 * k, overflow: "hidden" }}>
      {lines.map((r, j) => {
        if (r.id === me)
          return (
            <View key={r.id} accessibilityLabel={`You, ${ord(r.place)}`} style={{ height: MINE * k, flexDirection: "row", alignItems: "center", paddingHorizontal: 14 * k, backgroundColor: C.ink, borderTopWidth: j ? 2 : 0, borderColor: C.ink }}>
              <Text numberOfLines={1} style={[big(48 * k, C.paper), { flex: 1, textTransform: "uppercase", letterSpacing: -1 }]}>{ord(r.place)}</Text>
              <Text style={lab(13 * k, C.paper)}>You</Text>
            </View>
          );
        const words = r.done && r.gap === null ? "Home" : gapWords(r.gap);
        const body = (
          <>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 21 * k, color: C.ink, paddingRight: 10 * k }}>{r.name}</Text>
            <Text numberOfLines={1} style={[big(32 * k), { letterSpacing: -0.5 }]}>{words}</Text>
          </>
        );
        const style = { height: LINE * k, flexDirection: "row" as const, alignItems: "center" as const, paddingHorizontal: 14 * k, borderTopWidth: j ? 1 : 0, borderColor: C.line };
        return onOpen ? (
          <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`${r.name}, ${ord(r.place)}, ${words}. Watch them.`} onPress={() => onOpen(r.id)} style={({ pressed }) => [style, { opacity: pressed ? 0.6 : 1 }]}>
            {body}
          </Pressable>
        ) : (
          <View key={r.id} style={style}>
            {body}
          </View>
        );
      })}
    </View>
  );
}

/* ---- PACE ---- */

export function RacePace({ live, field, me, onOpen }: { live: Live; field: Near[]; me?: string; onOpen?: (id: string) => void }) {
  const win = useWindowDimensions();
  const wide = win.width > win.height;
  const k = monitorScale(win.width, win.height);
  const [box, onLayout] = useBox();
  const ms = milestone(live);
  const pm = projectedMeters(live);
  const finish = ms ? fmtClock(ms.projected, false) : pm ? `${fmtInt(pm)} m` : null;
  const col = wide ? (box.w - 24 * k) / 2 : box.w;
  const avgSize = Math.max(40, Math.min(110 * k, Math.floor(col / 4.05)));
  /* Two to a line; a heart rate makes it three on its side, and a third line upright (12-17). */
  const per = live.hr && wide ? 3 : 2;
  const cellSize = Math.min(44 * k, Math.floor((col / per - 12 * k) / 3.3));
  const cells: [string, string][] = [
    ["On pace for", finish ?? "-:--"],
    ["Current pace", live.pace > 0 && live.pace < 600 ? fmtClock(live.pace, false) : "-:--"],
    ...(live.hr && wide ? [["Heart", String(live.hr)] as [string, string]] : []),
    ["Meters", fmtInt(Math.floor(live.meters))],
    ["Time", fmtClock(live.elapsedS, false)],
    ...(live.hr && !wide ? [["Heart", String(live.hr)] as [string, string]] : []),
  ];
  const lines = Math.ceil(cells.length / per);
  /* The figures' height, worked out, so the boats get the rest. */
  const avgH = 18 * k + Math.round(avgSize * 1.08);
  const cellH = 20 * k + Math.round(cellSize * 1.12) + 10 * k;
  const figsH = avgH + 12 * k + cellH * lines;
  const room = wide ? box.h - 8 * k : box.h - figsH - 18 * k;
  const n = Math.max(2, Math.min(4, Math.floor((room - MINE * k - 4) / (LINE * k))));
  const figs = (
    <View style={wide ? { flex: 1, justifyContent: "center" } : undefined}>
      <Text style={lab(12 * k, C.ink)}>Average pace</Text>
      <Text numberOfLines={1} style={[big(avgSize, C.accent), { lineHeight: Math.round(avgSize * 1.08), letterSpacing: -2 }]}>{fmtPace(live.avgPace)}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 12 * k, borderTopWidth: 2, borderColor: C.ink }}>
        {cells.map(([name, v], i) => (
          <View key={name} style={{ width: `${100 / per}%`, height: cellH, paddingTop: 8 * k, paddingLeft: i % per ? 12 * k : 0, borderLeftWidth: i % per ? 1 : 0, borderBottomWidth: i < per * (lines - 1) ? 1 : 0, borderColor: C.line }}>
            <Text numberOfLines={1} style={lab(11 * k)}>{name}</Text>
            <Text numberOfLines={1} style={[big(cellSize), { letterSpacing: -1 }]}>{v}</Text>
          </View>
        ))}
      </View>
    </View>
  );
  const near = me && field.some((r) => r.id === me) ? <NearBlock field={field} me={me} n={n} k={k} onOpen={onOpen} /> : null;
  return (
    <View onLayout={onLayout} style={{ flex: 1, justifyContent: "center" }}>
      {box.w ? (
        wide ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 24 * k }}>
            <View style={{ flex: 1 }}>{near}</View>
            {figs}
          </View>
        ) : (
          <>
            {near}
            <View style={{ height: 18 * k }} />
            {figs}
          </>
        )
      ) : null}
    </View>
  );
}

/* ---- RACE ---- */

const ROW = 50;
export function RaceField({ field, me, title, meters, avg, pace, hr, onOpen }: { field: Near[]; me?: string; title: string; meters: number; avg: number; pace: number; hr?: number | null; onOpen?: (id: string) => void }) {
  const win = useWindowDimensions();
  const wide = win.width > win.height;
  const k = monitorScale(win.width, win.height);
  const [box, onLayout] = useBox();
  const i = me ? field.findIndex((r) => r.id === me) : -1;
  const paceSize = Math.min((wide && hr ? 40 : 52) * k, Math.floor(wide ? (box.w * 0.38 - 8) / 4.2 : hr ? (box.w - 16) / 11 : (box.w / 2 - 8) / 4.2));
  const rows: [string, string, string][] = [["Avg /500m", fmtPace(avg), C.accent], ["Pace /500m", fmtPace(pace), C.ink]];
  if (hr) rows.push(["Heart", String(hr), C.ink]);
  const meta = <Text numberOfLines={1} style={[lab(11 * k), { marginTop: wide ? 14 * k : 6 * k }]}>{`${title} · ${fmtInt(meters)} m`}</Text>;
  const paces = (
    <View style={wide ? { width: "38%", justifyContent: "center", paddingRight: 24 * k } : { flexDirection: "row", justifyContent: "space-between" }}>
      {rows.map(([name, v, color], j) => (
        <View key={name} style={wide ? { marginTop: j ? 14 * k : 0 } : { alignItems: j === rows.length - 1 ? "flex-end" : "flex-start" }}>
          <Text style={lab(11 * k)}>{name}</Text>
          <Text numberOfLines={1} style={[big(paceSize, color), { letterSpacing: -1 }]}>{v}</Text>
        </View>
      ))}
      {wide ? meta : null}
    </View>
  );
  /* As many lines as fit: everyone, or the leader, a break, and the lines around this rower. */
  const topH = wide ? 0 : 20 * k + Math.round(paceSize * 1.12) + 30 * k;
  const fit = Math.max(3, Math.floor((box.h - topH - 8) / (ROW * k)));
  let shown: (Near | null)[] = field;
  if (field.length > fit && i >= 0) {
    const want = fit - 2;
    if (i < fit - 1) shown = field.slice(0, fit);
    else {
      const from = Math.max(1, Math.min(field.length - want, i - Math.floor(want / 2)));
      shown = [field[0], null, ...field.slice(from, from + want)];
    }
  } else if (field.length > fit) shown = field.slice(0, fit);
  const table = (
    <View style={{ flex: wide ? 1 : undefined, marginTop: wide ? 0 : 10 * k, justifyContent: "center" }}>
      {shown.map((r, j) => {
        if (!r) return <Text key={`gap${j}`} style={[lab(12 * k), { textAlign: "center", height: 18 * k, lineHeight: 18 * k }]}>· · ·</Text>;
        const self = r.id === me;
        const fg = self ? C.paper : C.ink;
        const style = { height: ROW * k, flexDirection: "row" as const, alignItems: "center" as const, paddingHorizontal: 10 * k, borderTopWidth: 1, borderColor: C.line, backgroundColor: self ? C.ink : "transparent" };
        const body = (
          <>
            <Text style={[big(24 * k, fg), { width: 52 * k }]}>{r.place}</Text>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: self ? F.black : F.bold, fontSize: 21 * k, color: fg, textTransform: self ? "uppercase" : "none" }}>{self ? "You" : r.name}</Text>
            <Text numberOfLines={1} style={[big(22 * k, fg), { letterSpacing: -0.5 }]}>{self ? "" : r.done && r.gap === null ? "Home" : gapWords(r.gap)}</Text>
          </>
        );
        return onOpen && !self ? (
          <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`${r.name}, ${ord(r.place)}. Watch them.`} onPress={() => onOpen(r.id)} style={({ pressed }) => [style, { backgroundColor: pressed ? C.line : "transparent" }]}>
            {body}
          </Pressable>
        ) : (
          <View key={r.id} style={style}>
            {body}
          </View>
        );
      })}
    </View>
  );
  return (
    <View onLayout={onLayout} style={{ flex: 1, justifyContent: wide ? "center" : "flex-start", paddingTop: wide ? 0 : 8 * k }}>
      {box.w ? (
        wide ? (
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
            {paces}
            {table}
          </View>
        ) : (
          <>
            {paces}
            {meta}
            {table}
          </>
        )
      ) : null}
    </View>
  );
}
