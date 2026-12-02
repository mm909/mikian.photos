import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";
import { api, type Best, type ErgRow, type Profile, type TelemetryPiece } from "../api";
import { Eye, mono } from "../site";
import { C, F, MONTHS, fmtClock, fmtInt } from "../theme";
import { Waiting, useLoad } from "../ui";
import { pacificOffsetH } from "../pacific";

/* THREE PIECES OF THE PROFILE (owner, 2026-11-29), drawn here so
 * Profile.tsx only places them:
 *
 *   BestsBlock     the bests, graph first ("the best section on our profile
 *                  deserves some love")
 *   TelemetryLog   the recorded rows, the newest three, a line each
 *                  since 2026-11-30 ("skinnier")
 *   Milestones     the badges tab ("we need a badge system ... another tab
 *                  on their profile ... but we don't call it an XP system")
 *
 * Colours are read off C while drawing (theme.ts: the dark look changes C
 * in place). */

/* ----------------------------------------------------------- the head */

/* THE HEAD OF THE STATS TAB, IN THE BESTS' LOOK (owner, 2026-11-29: "what's
 * the most important? Definitely like total meters rowed. Here's your
 * sessions. Here's your meters number ... your average split ... a time
 * control is probably important in there ... I like how the best looks ...
 * it looks a little dashboardy, but it's okay ... take inspiration from how
 * we did the bests"). One wide tile: the time frame (the menu) at its head
 * and the meters large; under it three tiles: sessions, time rowed and the
 * average split. It was two ledgers under the menu.
 *
 * THE SPLIT KEEPS ITS TENTH HERE, AND THE METERS ARE THE BLUE (owner,
 * 2026-11-30: "my average splits on this stats page ... in this first
 * section should have the decimal here. This is one place where I want the
 * decimal"; "Should our meters here in all time be colored blue? ... We can
 * color that blue"). */
export function StatsHead({ menu, reading, meters, sessions, seconds }: { menu: ReactNode; reading?: boolean; meters: number; sessions: number; seconds: number }) {
  const split = meters > 0 && seconds > 0 ? fmtClock((seconds / meters) * 500, true) : "-:--.-";
  const tiles: [string, string, string][] = [
    ["Sessions", fmtInt(sessions), ""],
    ["Time rowed", (seconds / 3600).toFixed(1), "h"],
    ["Avg split", split, "/500"],
  ];
  return (
    <View style={{ gap: 10, marginTop: 16 }}>
      <View style={{ borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          {menu}
          {reading ? <Text style={mono(10, false, C.gray)}>Reading</Text> : <Text style={mono(10, true, C.gray, 0.14)}>Meters</Text>}
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`${fmtInt(meters)} meters`} style={{ fontFamily: F.black, fontSize: 44, lineHeight: 50, color: C.accent, fontVariant: ["tabular-nums"], marginTop: 10, opacity: reading ? 0.3 : 1 }}>
          {fmtInt(meters)}
          <Text style={{ fontFamily: F.bold, fontSize: 15 }}> m</Text>
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 10, opacity: reading ? 0.3 : 1 }}>
        {tiles.map(([k, v, u]) => (
          <View key={k} accessible accessibilityLabel={`${k}: ${v} ${u}`} style={{ flex: 1, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, paddingHorizontal: 12, paddingVertical: 12 }}>
            <Text numberOfLines={1} style={mono(9.5, true, C.gray, 0.12)}>{k}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 20, lineHeight: 26, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 6 }}>
              {v}
              {u ? <Text style={{ fontFamily: F.bold, fontSize: 10.5 }}> {u}</Text> : null}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/* ---------------------------------------------------------------- bests */

/* "19:42.3" or "1:02:15.4" -> seconds; null for anything else. */
function clockSeconds(v: string): number | null {
  const m = /^(?:(\d+):)?(\d+):(\d{2})(?:\.(\d))?$/.exec(v.trim());
  if (!m) return null;
  return (Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])) + (m[4] ? Number(m[4]) / 10 : 0);
}
const hasTenth = (s: number) => Math.round(s * 10) % 10 !== 0;
/* The day a best was rowed: the first piece of its line ("Sep 12 · ..."). */
const dayOfSub = (sub: string) => sub.split(" · ")[0] ?? "";
const mmdd = (day: string) => `${day.slice(5, 7)}/${day.slice(8, 10)}`;
/* A sub of the site's that says the time was worked out from a longer row:
 * not an exact result. */
const prorated = (b: Best) => b.sub.includes("pace from");

const PACE_AT: Record<string, number> = { fastest5000: 5000, fastest10000: 10000 };
const SHORT: Record<string, string> = { fastest5000: "5K", fastest10000: "10K", longest: "Longest row", bigday: "Biggest day" };

/* THE BESTS, GRAPH FIRST (owner, 2026-11-29: "the best section on our
 * profile deserves some love"). The race day result first, across the page:
 * "Race day · 09/26", the exact time ("keep exact times for exact results"),
 * and its /500, with no wave, lane or place in words. Then the others two
 * to a row, each a tile with its figure over a small picture of the rows it
 * was the best of: the 5K's and the 10K's paces over time, the lengths of
 * the rows, the meters of each day; the best one in the blue.
 *
 * WHOLE SECONDS (the same day): a pace is floored to the second; a 5K or
 * 10K time keeps its tenth only when it is an exact result (the row was the
 * distance, not a pace taken from a longer row) and the tenth is there. */
export function BestsBlock({ p, bests, onBest }: { p: Profile; bests: Best[]; onBest?: (key: string) => void }) {
  const [w, setW] = useState(0);
  if (!bests.length) return null;
  const race = bests.find((b) => b.key === "raceday");
  const rest = bests.filter((b) => b.key !== "raceday");
  /* The period's rows, oldest first, for the pictures. */
  const rows = p.logRows.filter((r) => !r.masked && (r.meters ?? 0) > 0).slice().reverse();
  const tileW = w > 0 ? (w - 10) / 2 : 0;
  return (
    <>
      <Eye left="The bests" right={p.period.label} />
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ gap: 10 }}>
        {race ? <RaceTile b={race} onPress={onBest ? () => onBest(race.key) : undefined} /> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {rest.map((b) => (
            <BestTile key={b.key} b={b} rows={rows} w={tileW} onPress={onBest ? () => onBest(b.key) : undefined} />
          ))}
        </View>
      </View>
    </>
  );
}

function Place({ n }: { n: number | null }) {
  if (!n) return null;
  return <Text style={{ fontFamily: F.monoBold, fontSize: 10, color: C.ink, borderWidth: 1, borderColor: C.ink, borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1, overflow: "hidden" }}>#{n}</Text>;
}

function RaceTile({ b, onPress }: { b: Best; onPress?: () => void }) {
  /* The exact time when the server sends it (2026-11-29); before that, the
   * floored one it printed. */
  const secs = typeof b.tenths === "number" ? b.tenths / 10 : clockSeconds(b.value);
  const time = typeof b.tenths === "number" ? fmtClock(b.tenths / 10, true) : b.value;
  /* The 500 m of a 5,000 m race: a tenth of the time, cut (never rounded)
   * to the tenth. */
  const split = secs ? fmtClock(secs / 10, typeof b.tenths === "number") : null;
  const day = b.day ? mmdd(b.day) : null;
  return (
    <Pressable accessibilityRole={onPress ? "link" : undefined} accessibilityLabel={`Race day 5K, ${time}${split ? `, ${split} a 500 meters` : ""}`} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ borderRadius: 14, borderCurve: "continuous", backgroundColor: C.ink, paddingHorizontal: 16, paddingVertical: 14, opacity: pressed ? 0.75 : 1 })}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={mono(10, true, C.paper, 0.16)}>{day ? `Race day · ${day}` : "Race day"}</Text>
        {b.place ? <Text style={{ fontFamily: F.monoBold, fontSize: 10, color: C.paper, borderWidth: 1, borderColor: C.paper, borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1 }}>#{b.place}</Text> : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 8 }}>
        <Text style={{ fontFamily: F.black, fontSize: 36, lineHeight: 40, color: C.paper, fontVariant: ["tabular-nums"] }}>{time}</Text>
        {split ? (
          <Text style={{ fontFamily: F.black, fontSize: 17, color: C.paper, fontVariant: ["tabular-nums"] }}>
            {split}
            <Text style={{ fontFamily: F.mono, fontSize: 11 }}> /500</Text>
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

type PicRow = Profile["logRows"][number];
function BestTile({ b, rows, w, onPress }: { b: Best; rows: PicRow[]; w: number; onPress?: () => void }) {
  const at = PACE_AT[b.key];
  let figure = b.value;
  let unit = "";
  let foot = dayOfSub(b.sub);
  let pic: ReactNode = null;
  const chartW = Math.max(0, w - 28);
  if (at) {
    const s = clockSeconds(b.value);
    if (s !== null) {
      figure = fmtClock(s, !prorated(b) && hasTenth(s));
      foot = `${fmtClock(s / (at / 500), false)} /500 · ${foot}`;
    }
    const paces = rows.filter((r) => Math.abs((r.meters ?? 0) - at) <= 50 && (r.seconds ?? 0) > 0).map((r) => (r.seconds ?? 0) / ((r.meters ?? 1) / 500));
    pic = <PaceSpark values={paces} w={chartW} h={38} />;
  } else if (b.key === "longest") {
    figure = b.value.replace(/\s*m$/, "");
    unit = "m";
    pic = <Bars values={rows.map((r) => r.meters ?? 0)} w={chartW} h={38} />;
  } else if (b.key === "bigday") {
    figure = b.value.replace(/\s*m$/, "");
    unit = "m";
    const days = new Map<string, number>();
    for (const r of rows) days.set(r.day, (days.get(r.day) ?? 0) + (r.meters ?? 0));
    pic = <Bars values={[...days.values()]} w={chartW} h={38} />;
  }
  return (
    <Pressable accessibilityRole={onPress ? "link" : undefined} accessibilityLabel={`${b.label}: ${b.value}. Every row, ranked`} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ width: w || "48%", borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, padding: 14, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 16 }}>
        <Text numberOfLines={1} style={mono(10, true, C.gray, 0.14)}>{SHORT[b.key] ?? b.label}</Text>
        <Place n={b.place} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 24, lineHeight: 30, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 6 }}>
        {figure}
        {unit ? <Text style={{ fontFamily: F.bold, fontSize: 12 }}> {unit}</Text> : null}
      </Text>
      <View style={{ height: 38, marginTop: 8 }}>{chartW > 0 ? pic : null}</View>
      <Text numberOfLines={1} style={[mono(10, false, C.gray, 0.06), { marginTop: 8 }]}>{foot}</Text>
    </Pressable>
  );
}

/* Paces over time, faster up; the fastest in the blue. */
function PaceSpark({ values, w, h, line }: { values: number[]; w: number; h: number; line?: number | null }) {
  if (!values.length || w <= 0) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = Math.max(hi - lo, 1);
  const pad = 4;
  const x = (i: number) => (values.length === 1 ? w / 2 : pad + (i * (w - pad * 2)) / (values.length - 1));
  const y = (v: number) => pad + ((v - lo) / span) * (h - pad * 2);
  /* A tie goes to the most recent (owner, 2026-11-29: "let's do my most
   * recent 10K would be my best"). */
  const best = values.lastIndexOf(lo);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <Svg width={w} height={h}>
      {typeof line === "number" ? <Line x1={0} x2={w} y1={y(line)} y2={y(line)} stroke={C.gray} strokeWidth={1} strokeDasharray="3 3" opacity={0.6} /> : null}
      {values.length > 1 ? <Path d={d} stroke={C.ink} strokeWidth={1.6} fill="none" strokeLinejoin="round" strokeLinecap="round" opacity={0.55} /> : null}
      <Circle cx={x(best)} cy={y(lo)} r={3.6} fill={C.accent} />
    </Svg>
  );
}

/* BARS THAT ARE THE ROWS (owner, 2026-11-29: "these bars are supposed to
 * show the length of my rows, and same thing with the biggest day ... I
 * don't think they're quite doing that. They're all like kind of the same
 * height"). Every row (or day) of the period, oldest at the left, each as
 * tall as its meters: the last 40 alone, scaled to their own tallest, left
 * a best older than them out, and some other bar in the blue at full
 * height. Many rows are thin bars side by side, with no gap. The foot is
 * half a spread under the shortest, not zero, so a 5,000 and an 8,000 do
 * not look alike. The blue is the best, of a tie the most recent ("let's do
 * my most recent 10K would be my best"), never thinner than 2.5 points.
 *
 * NO GAP (owner, 2026-11-30, of the biggest day: "maybe this graph just
 * shows every day that you've rowed ... there's a whole gap"): a bar is a
 * day with a row (a day off was never drawn), but a short day was 2 points
 * of faint grey and read as a hole. No bar is under a fifth of the height
 * now, and the grey is darker. With a year of rows it is the last 40 rowed
 * days (or rows), so the bars stay bars. */
const BARS = 40;
function Bars({ values: all, w, h }: { values: number[]; w: number; h: number }) {
  const values = all.slice(-BARS);
  if (!values.length || w <= 0) return null;
  const hi = Math.max(...values, 1);
  const lo = Math.min(...values);
  const base = Math.max(0, lo - (hi - lo) * 0.5);
  const span = Math.max(hi - base, 1);
  const n = values.length;
  const gap = n > 40 ? 0 : n > 16 ? 2 : 3;
  const bw = Math.max(0.5, (w - gap * (n - 1)) / n);
  const top = values.lastIndexOf(hi);
  const tall = (v: number) => Math.max(h * 0.2, ((v - base) / span) * h);
  const topW = Math.max(bw, 2.5);
  return (
    <Svg width={w} height={h}>
      {values.map((v, i) => (i === top ? null : <Rect key={i} x={i * (bw + gap)} y={h - tall(v)} width={bw} height={tall(v)} rx={gap ? Math.min(2, bw / 2) : 0} fill={C.ink} opacity={0.3} />))}
      <Rect x={Math.min(w - topW, top * (bw + gap))} y={h - tall(hi)} width={topW} height={tall(hi)} rx={Math.min(2, topW / 2)} fill={C.accent} />
    </Svg>
  );
}

/* -------------------------------------------------------- telemetry log */

/* "Sat, Nov 29 · 6:42 AM", on the real Pacific clock (pacific.ts), for a
 * screen reader; `short` is the line's own "Nov 29" (another year's row is
 * "11/29/25"). */
function whenOf(iso: string, short = false): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const d = new Date(t - pacificOffsetH(t) * 3600_000);
  if (short) {
    const now = new Date(Date.now() - pacificOffsetH(Date.now()) * 3600_000);
    return d.getUTCFullYear() === now.getUTCFullYear() ? `${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}` : `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${String(d.getUTCFullYear()).slice(2)}`;
  }
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
  const h = d.getUTCHours();
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${dow}, ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()} · ${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
}

/* THE TELEMETRY LOG (owner, 2026-11-29: "this is supposed to be ...
 * eventually ... the premium feature ... needs some better cards ... still
 * probably a vertical list, in chronological order, but you can probably
 * sort by length and pace ... drop the total time ... make good cards for
 * telemetry that look premium"). One card a recorded piece: the day and
 * the clock, the TELEMETRY mark, the meters large, the average split
 * floored to the second, the pace across the piece as a line (faster up,
 * the piece's average dashed), and the rate, the watts and the heart rate
 * when the monitor gave them.
 *
 * THREE, NEWEST FIRST, AND THE REST A PAGE AWAY (owner, the same day: "we
 * don't need a filter actually for recent, longest, fastest. We'll just
 * show them in ... most recent order ... show like maybe 3 of them and then
 * have a button that says like view log and take me to another page that
 * shows the whole log"): VIEW LOG opens TelemetryLogScreen, every piece.
 *
 * ONE LINE A PIECE (owner, 2026-11-30: "I'm still not in love with the
 * telemetry logs ... something fresh ... skinnier ... we drop the graph
 * and the plus or minus whatever, and we just have these ones"): the cards
 * are a table now, PieceLines: the day, the meters, the time, the split
 * and the drag, between hairlines. No picture, no spread, no mark.
 *
 * Read from GET /api/row100k/app/telemetry-log. Until the site has that
 * route (an app ahead of its site), the profile's own list of pieces as it
 * was. */
const FIRST = 3;
const newest = (a: TelemetryPiece, b: TelemetryPiece) => (a.startedAt < b.startedAt ? 1 : -1);
/* One read of the log at a time, shared: the drag line at the head of the
 * stats and the log at their foot ask for the same thing as the tab opens. */
const reading = new Map<string, Promise<{ pieces?: TelemetryPiece[] }>>();
function readLog(path: string): Promise<{ pieces?: TelemetryPiece[] }> {
  const now = reading.get(path);
  if (now) return now;
  const p = api<{ pieces?: TelemetryPiece[] }>(path).finally(() => reading.delete(path));
  reading.set(path, p);
  return p;
}

/* THE DRAG FACTOR, AND WHERE TO SET IT (owner, 2026-11-30: "We should
 * probably recommend a drag factor for users ... Probably in their stats
 * ... where we're showing them their all-time meters"). One line under the
 * head of the stats, on the rower's own page: the drag they usually row at
 * (the middle of their real recordings' drag factors, which the monitor
 * reports), and the range to row in. The range is Concept2's own advice,
 * a damper of 3 to 5, which is a drag of about 110 to 130 on a clean
 * machine: a higher drag is not more work done, only a slower, heavier
 * stroke. Their own fastest rows speak only when there is something to
 * read: five recordings or more at one distance, rowed at drags eight
 * apart or more; then the drag of the quickest three is said. Nothing
 * shows with no drag on record (a site before that day sends none). */
const DRAG_LO = 110;
const DRAG_HI = 130;
const mid = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
export function dragOf(pieces: TelemetryPiece[]): { usual: number; rows: number; fastest: { drag: number; name: string } | null } | null {
  const real = pieces.filter((r) => !r.simulated && typeof r.drag === "number" && r.drag >= 60 && r.drag <= 250 && r.meters > 0 && r.tenths > 0);
  if (!real.length) return null;
  /* Their most rowed distance (within a percent), and its quickest three. */
  let group: TelemetryPiece[] = [];
  for (const r of real) {
    const alike = real.filter((o) => Math.abs(o.meters - r.meters) <= Math.max(10, r.meters * 0.01));
    if (alike.length > group.length) group = alike;
  }
  let fastest: { drag: number; name: string } | null = null;
  const drags = group.map((r) => r.drag as number);
  if (group.length >= 5 && Math.max(...drags) - Math.min(...drags) >= 8) {
    const quick = [...group].sort((a, b) => a.tenths / a.meters - b.tenths / b.meters).slice(0, 3);
    const m = group[0].meters;
    fastest = { drag: Math.round(mid(quick.map((r) => r.drag as number))), name: m % 1000 === 0 ? `${m / 1000}Ks` : `${fmtInt(m)} m rows` };
  }
  return { usual: Math.round(mid(real.map((r) => r.drag as number))), rows: real.length, fastest };
}
/* TAP THE DRAG, SEE WHY (owner, 2026-12-02: "When you recommend me a drag factor of 110 to 130,
 * I want to be able to click on it and see more details, more explanation. Why for me it should
 * be this versus that"). The line opens in place: what the drag is, why the range, what to do
 * with the rower's own, their rows at their most rowed distance by the drag they were rowed at
 * (only when there are rows in more than one band), and how to set it on the monitor. */
const BANDS: { label: string; lo: number; hi: number }[] = [
  { label: "Under 110", lo: 0, hi: 110 },
  { label: "110 to 119", lo: 110, hi: 120 },
  { label: "120 to 130", lo: 120, hi: 131 },
  { label: "131 to 140", lo: 131, hi: 141 },
  { label: "Over 140", lo: 141, hi: 999 },
];
function dragRows(pieces: TelemetryPiece[]) {
  const real = pieces.filter((r) => !r.simulated && typeof r.drag === "number" && r.drag >= 60 && r.drag <= 250 && r.meters > 0 && r.tenths > 0);
  let group: TelemetryPiece[] = [];
  for (const r of real) {
    const alike = real.filter((o) => Math.abs(o.meters - r.meters) <= Math.max(10, r.meters * 0.01));
    if (alike.length > group.length) group = alike;
  }
  if (group.length < 2) return null;
  const m = group[0].meters;
  const lines = BANDS.map((b) => {
    const rs = group.filter((r) => (r.drag as number) >= b.lo && (r.drag as number) < b.hi);
    if (!rs.length) return null;
    const best = Math.min(...rs.map((r) => r.tenths / 10 / (r.meters / 500)));
    const avg = rs.reduce((a, r) => a + r.tenths / 10, 0) / rs.reduce((a, r) => a + r.meters / 500, 0);
    return { label: b.label, n: rs.length, avg, best, inRange: b.lo >= DRAG_LO && b.hi <= DRAG_HI + 1 };
  }).filter((l): l is NonNullable<typeof l> => l !== null);
  if (lines.length < 2) return null;
  return { name: m % 1000 === 0 ? `${m / 1000}K` : `${fmtInt(m)} m`, lines };
}
export function DragLine({ num }: { num: number }) {
  const path = `/api/row100k/app/telemetry-log?num=${num}`;
  const { data } = useLoad(() => readLog(path), [path], path);
  const [open, setOpen] = useState(false);
  const d = dragOf(data?.pieces ?? []);
  if (!d) return null;
  const say = d.usual > DRAG_HI ? "Lower it: a higher drag is a heavier stroke, not more work." : d.usual < DRAG_LO ? "A little higher gives the legs more to push on." : "You are in it. Higher is only a heavier stroke.";
  const yours =
    d.usual > DRAG_HI
      ? `You usually row at ${d.usual}, above the range. Each stroke is heavier than it needs to be: the same pace costs your back and legs more, and your rate drops. Close the damper a notch or two and hold the same split at a slightly quicker rate.`
      : d.usual < DRAG_LO
        ? `You usually row at ${d.usual}, below the range. The wheel is light, so the drive is over before your legs have pushed. Open the damper a notch and feel the legs catch the wheel.`
        : `You usually row at ${d.usual}, inside the range. Keep it there, and change your split by how hard you push, not by the damper.`;
  const own = open ? dragRows(data?.pieces ?? []) : null;
  const para = { fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: C.soft, marginTop: 6 };
  const head = { fontFamily: F.bold, fontSize: 14, color: C.ink, marginTop: 14 };
  const th = mono(9, true, C.gray, 0.1);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`Drag factor: usually ${d.usual}. Recommended ${DRAG_LO} to ${DRAG_HI}. ${say} ${open ? "Hide" : "Show"} why`}
      onPress={() => setOpen(!open)}
      style={({ pressed }) => ({ marginTop: 10, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, borderWidth: 1.5, borderColor: open ? C.accent : "transparent", paddingHorizontal: 14, paddingVertical: 11, opacity: pressed ? 0.7 : 1 })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View>
          <Text numberOfLines={1} style={mono(9.5, true, open ? C.accent : C.gray, 0.12)}>Drag factor</Text>
          <Text style={{ fontFamily: F.black, fontSize: 20, lineHeight: 26, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 4 }}>{d.usual}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>
            {`Aim for ${DRAG_LO} to ${DRAG_HI}`}
            {d.fastest ? <Text style={{ fontFamily: F.sans, color: C.soft }}>{` · fastest ${d.fastest.name} at ${d.fastest.drag}`}</Text> : null}
          </Text>
          <Text numberOfLines={2} style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 17, color: C.soft, marginTop: 2 }}>
            {say}
          </Text>
        </View>
        <Text style={{ fontFamily: F.bold, fontSize: 18, color: open ? C.accent : C.gray }}>{open ? "−" : "+"}</Text>
      </View>
      {open ? (
        <View>
          <Text style={head}>For you</Text>
          <Text style={para}>{yours}</Text>
          {d.fastest ? <Text style={para}>{`Your quickest ${d.fastest.name} were rowed at about ${d.fastest.drag}.${d.fastest.drag > DRAG_HI ? " Strong rowers can go a little higher for a short sprint, but for anything long, try the same pace inside the range." : ""}`}</Text> : null}
          {own ? (
            <View style={{ marginTop: 12 }}>
              <Text style={th}>{`Your ${own.name} rows by drag`}</Text>
              <View style={{ flexDirection: "row", paddingVertical: 6, borderBottomWidth: 1, borderColor: C.line, marginTop: 4 }}>
                <Text style={[th, { flex: 1 }]}>Drag</Text>
                <Text style={[th, { width: 44, textAlign: "right" }]}>Rows</Text>
                <Text style={[th, { width: 60, textAlign: "right" }]}>Avg</Text>
                <Text style={[th, { width: 60, textAlign: "right" }]}>Best</Text>
              </View>
              {own.lines.map((l) => (
                <View key={l.label} style={{ flexDirection: "row", paddingVertical: 7, borderBottomWidth: 1, borderColor: C.line }}>
                  <Text style={{ flex: 1, fontFamily: l.inRange ? F.bold : F.sans, fontSize: 13, color: C.ink }}>{l.label}</Text>
                  <Text style={{ width: 44, textAlign: "right", fontFamily: F.mono, fontSize: 13, color: C.soft }}>{l.n}</Text>
                  <Text style={{ width: 60, textAlign: "right", fontFamily: F.mono, fontSize: 13, color: C.soft }}>{fmtClock(l.avg, false)}</Text>
                  <Text style={{ width: 60, textAlign: "right", fontFamily: F.monoBold, fontSize: 13, color: C.ink }}>{fmtClock(l.best, false)}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <Text style={head}>{`Why ${DRAG_LO} to ${DRAG_HI}`}</Text>
          <Text style={para}>It is Concept2's own advice, about damper 3 to 5 on a clean machine. The monitor already counts the extra effort of a heavier wheel, so a higher drag gives you no more meters for the same work. It only makes each stroke slower and heavier, like a bike in a high gear: more load on your back, a lower rate, and you tire sooner. Too light, and the drive is over before your legs have done their part.</Text>
          <Text style={head}>What it is</Text>
          <Text style={para}>How quickly the flywheel slows between strokes: how heavy the wheel feels. The damper sets it, and so does how dusty the fan is, so damper 5 on one machine is not damper 5 on the next. The drag factor is the true number.</Text>
          <Text style={head}>Setting it</Text>
          <Text style={para}>On the PM5: More Options, then Display Drag Factor. Take a few easy strokes and move the damper until the number sits where you want it. Check it each time you change machines.</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
const pressOf = (r: TelemetryPiece, onRow?: (id: string) => void, onErg?: (id: string) => void) => (r.entryId ? (onRow ? () => onRow(r.entryId as string) : undefined) : onErg ? () => onErg(r.id) : undefined);
export function TelemetryLog({ p, onRow, onErg, onAll }: { p: Profile; onRow?: (id: string) => void; onErg?: (id: string) => void; /* VIEW LOG: the whole log, its own page. */ onAll?: () => void }) {
  const path = `/api/row100k/app/telemetry-log?num=${p.rower.rowerNumber}`;
  const { data, error } = useLoad(() => readLog(path), [path, p.ergRows.length], path);
  /* ONLY PIECES WITH A ROW (owner, 2026-11-30: "if I'm looking at my profile
   * and I'm looking at a telemetry row, it better have a thing associated
   * with it"): a recording never tied to a logged row is left off the
   * profile, anyone's; Settings > Developer > All telemetry still lists it. */
  const pieces = data?.pieces?.filter((r) => r.entryId);
  if (!pieces) return error && p.ergRows.length ? <OldErgList rows={p.ergRows.slice(0, FIRST)} onRow={onRow} onErg={onErg} /> : null;
  if (!pieces.length) return null;
  const shown = [...pieces].sort(newest).slice(0, FIRST);
  return (
    <>
      <Eye left="Telemetry log" right={`${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}`} />
      <PieceLines pieces={shown} onRow={onRow} onErg={onErg} />
      {pieces.length > FIRST && onAll ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`View the whole log, ${pieces.length} pieces`} onPress={onAll} style={({ pressed }) => ({ marginTop: 10, height: 40, borderRadius: 10, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: C.pale, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>View log</Text>
        </Pressable>
      ) : null}
    </>
  );
}

/* THE WHOLE TELEMETRY LOG, a page of its own (VIEW LOG): every recorded
 * piece of the rower's, newest first, the same lines.
 *
 * ONE MONITOR'S PIECES (owner, 2026-12-01: "I also really want to click
 * these monitors ... a filtered version of the telemetry log"): with a
 * device, only the real pieces rowed on that monitor, as the profile's
 * Monitors rowed on counts them. The log already says each piece's device,
 * so the filter is here, no new route. */
export function TelemetryLogScreen({ num, device, onRow, onErg, all }: { num: number; device?: string; onRow?: (id: string) => void; onErg?: (id: string) => void; /* Every recording, a logged row or not (Developer > All telemetry). */ all?: boolean }) {
  const path = `/api/row100k/app/telemetry-log?num=${num}`;
  const { data, error, reload } = useLoad(() => api<{ pieces?: TelemetryPiece[] }>(path), [path], path);
  const listed = all ? data?.pieces : data?.pieces?.filter((r) => r.entryId);
  const pieces = device ? listed?.filter((r) => r.device === device && !r.simulated) : listed;
  if (!pieces) return <Waiting error={error} onRetry={reload} />;
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 140 }}>
      <Eye left={device ?? "Telemetry log"} right={`${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}`} />
      <PieceLines pieces={[...pieces].sort(newest)} onRow={onRow} onErg={onErg} />
    </ScrollView>
  );
}

/* THE LINES: a head of five small words, then a piece a line. The split is
 * whole seconds, as every preview's is; the drag column is there only when
 * some piece has one (a site before 2026-11-30 sends none). */
const COL = { day: 62, time: 58, split: 44, drag: 36 };
const cell = (w: number) => ({ width: w, textAlign: "right" as const });
function PieceLines({ pieces, onRow, onErg }: { pieces: TelemetryPiece[]; onRow?: (id: string) => void; onErg?: (id: string) => void }) {
  const drags = pieces.some((r) => typeof r.drag === "number" && r.drag > 0);
  const head = mono(9, true, C.gray, 0.1);
  const fig = { fontFamily: F.mono, fontSize: 13, color: C.soft, fontVariant: ["tabular-nums" as const] };
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 6, borderBottomWidth: 1, borderColor: C.line }}>
        <Text style={[head, { width: COL.day }]}>Day</Text>
        <Text style={[head, { flex: 1 }]}>Meters</Text>
        <Text style={[head, cell(COL.time)]}>Time</Text>
        <Text style={[head, cell(COL.split)]}>/500</Text>
        {drags ? <Text style={[head, cell(COL.drag)]}>Drag</Text> : null}
      </View>
      {pieces.map((r) => {
        const pace = r.paceTenths ? r.paceTenths / 10 : r.meters > 0 && r.tenths > 0 ? r.tenths / 10 / (r.meters / 500) : null;
        const onPress = pressOf(r, onRow, onErg);
        return (
          <Pressable key={r.id} accessibilityRole={onPress ? "link" : undefined} accessibilityLabel={`${fmtInt(r.meters)} meters${pace ? ` at ${fmtClock(pace, false)} a 500` : ""}, ${whenOf(r.startedAt)}`} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 40, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.5 : 1 })}>
            <Text numberOfLines={1} style={{ width: COL.day, fontFamily: F.mono, fontSize: 12, color: C.gray }}>
              {whenOf(r.startedAt, true)}
            </Text>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink, fontVariant: ["tabular-nums"] }}>
              {fmtInt(r.meters)}
              {r.simulated ? <Text style={{ fontFamily: F.mono, fontSize: 10, color: C.gray }}> demo</Text> : null}
            </Text>
            <Text numberOfLines={1} style={[fig, cell(COL.time)]}>
              {r.tenths > 0 ? fmtClock(r.tenths / 10, false) : ""}
            </Text>
            <Text numberOfLines={1} style={[fig, cell(COL.split), { fontFamily: F.monoBold, color: C.ink }]}>
              {pace ? fmtClock(pace, false) : ""}
            </Text>
            {drags ? (
              <Text numberOfLines={1} style={[fig, cell(COL.drag)]}>
                {typeof r.drag === "number" && r.drag > 0 ? Math.round(r.drag) : ""}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/* The list as it was, for a site without the new route. */
function OldErgList({ rows, onRow, onErg }: { rows: ErgRow[]; onRow?: (id: string) => void; onErg?: (id: string) => void }) {
  return (
    <>
      <Eye left="Telemetry" right={`${rows.length} ${rows.length === 1 ? "piece" : "pieces"}`} />
      {rows.map((r) => (
        <Pressable key={r.id} accessibilityRole="link" accessibilityLabel={`Open the row of ${r.when}`} disabled={r.entryId ? !onRow : !onErg} onPress={() => (r.entryId ? onRow?.(r.entryId) : onErg?.(r.id))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.gray }}>
            {r.when}
            {r.simulated ? " · demo" : ""}
          </Text>
          <Text style={{ fontFamily: F.mono, fontSize: 13, color: C.ink, fontVariant: ["tabular-nums"] }}>
            <Text style={{ fontFamily: F.monoBold }}>{r.meters}</Text> {r.split}
          </Text>
        </Pressable>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- badges */

/* The badges tab and the drawing of a badge live in badges.tsx. */
export { BadgeArt, Badges, Badges as Milestones } from "./badges";

/* THE BADGES TAB's picture: a medal on its ribbon, in one line. */
export function MedalIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M8 3 L10.5 9 M16 3 L13.5 9" stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Circle cx={12} cy={15} r={6} stroke={color} strokeWidth={2} fill="none" />
      <Path d="M12 12.6 V17.4" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}
