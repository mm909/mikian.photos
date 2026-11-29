import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";
import { api, type Badge, type Best, type ErgRow, type Profile, type TelemetryPiece } from "../api";
import { Eye, mono } from "../site";
import { C, F, MONTHS, fmtClock, fmtInt } from "../theme";
import { TelemetryMark, Waiting, useLoad } from "../ui";
import { pacificOffsetH } from "../pacific";

/* THREE PIECES OF THE PROFILE (owner, 2026-11-29), drawn here so
 * Profile.tsx only places them:
 *
 *   BestsBlock     the bests, graph first ("the best section on our profile
 *                  deserves some love")
 *   TelemetryLog   the recorded rows as cards, the newest three ("make
 *                  good cards for telemetry that look premium")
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
 * average split. It was two ledgers under the menu. */
export function StatsHead({ menu, reading, meters, sessions, seconds }: { menu: ReactNode; reading?: boolean; meters: number; sessions: number; seconds: number }) {
  const split = meters > 0 && seconds > 0 ? fmtClock((seconds / meters) * 500, false) : "-:--";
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
        <Text numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`${fmtInt(meters)} meters`} style={{ fontFamily: F.black, fontSize: 44, lineHeight: 50, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 10, opacity: reading ? 0.3 : 1 }}>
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
 * tall as its meters: the last 28 alone, scaled to their own tallest, left
 * a best older than them out, and some other bar in the blue at full
 * height. Many rows are thin bars side by side, with no gap. The foot is
 * half a spread under the shortest, not zero, so a 5,000 and an 8,000 do
 * not look alike. The blue is the best, of a tie the most recent ("let's do
 * my most recent 10K would be my best"), never thinner than 2.5 points. */
function Bars({ values, w, h }: { values: number[]; w: number; h: number }) {
  if (!values.length || w <= 0) return null;
  const hi = Math.max(...values, 1);
  const lo = Math.min(...values);
  const base = Math.max(0, lo - (hi - lo) * 0.5);
  const span = Math.max(hi - base, 1);
  const n = values.length;
  const gap = n > 40 ? 0 : n > 16 ? 2 : 3;
  const bw = Math.max(0.5, (w - gap * (n - 1)) / n);
  const top = values.lastIndexOf(hi);
  const tall = (v: number) => Math.max(2, ((v - base) / span) * h);
  const topW = Math.max(bw, 2.5);
  return (
    <Svg width={w} height={h}>
      {values.map((v, i) => (i === top ? null : <Rect key={i} x={i * (bw + gap)} y={h - tall(v)} width={bw} height={tall(v)} rx={gap ? Math.min(2, bw / 2) : 0} fill={C.ink} opacity={0.22} />))}
      <Rect x={Math.min(w - topW, top * (bw + gap))} y={h - tall(hi)} width={topW} height={tall(hi)} rx={Math.min(2, topW / 2)} fill={C.accent} />
    </Svg>
  );
}

/* -------------------------------------------------------- telemetry log */

/* "Sat, Nov 29 · 6:42 AM", on the real Pacific clock (pacific.ts). */
function whenOf(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const d = new Date(t - pacificOffsetH(t) * 3600_000);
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
 * Read from GET /api/row100k/app/telemetry-log. Until the site has that
 * route (an app ahead of its site), the profile's own list of pieces as it
 * was. */
const FIRST = 3;
const newest = (a: TelemetryPiece, b: TelemetryPiece) => (a.startedAt < b.startedAt ? 1 : -1);
const pressOf = (r: TelemetryPiece, onRow?: (id: string) => void, onErg?: (id: string) => void) => (r.entryId ? (onRow ? () => onRow(r.entryId as string) : undefined) : onErg ? () => onErg(r.id) : undefined);
export function TelemetryLog({ p, onRow, onErg, onAll }: { p: Profile; onRow?: (id: string) => void; onErg?: (id: string) => void; /* VIEW LOG: the whole log, its own page. */ onAll?: () => void }) {
  const path = `/api/row100k/app/telemetry-log?num=${p.rower.rowerNumber}`;
  const { data, error } = useLoad(() => api<{ pieces?: TelemetryPiece[] }>(path), [path, p.ergRows.length], path);
  const [w, setW] = useState(0);
  const pieces = data?.pieces;
  if (!pieces) return error && p.ergRows.length ? <OldErgList rows={p.ergRows.slice(0, FIRST)} onRow={onRow} onErg={onErg} /> : null;
  if (!pieces.length) return null;
  const shown = [...pieces].sort(newest).slice(0, FIRST);
  return (
    <>
      <Eye left="Telemetry log" right={`${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}`} />
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ gap: 10 }}>
        {shown.map((r) => (
          <PieceCard key={r.id} r={r} w={w} onPress={pressOf(r, onRow, onErg)} />
        ))}
      </View>
      {pieces.length > FIRST && onAll ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`View the whole log, ${pieces.length} pieces`} onPress={onAll} style={({ pressed }) => ({ marginTop: 10, height: 40, borderRadius: 10, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: C.pale, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.ink }}>View log</Text>
        </Pressable>
      ) : null}
    </>
  );
}

/* THE WHOLE TELEMETRY LOG, a page of its own (VIEW LOG): every recorded
 * piece of the rower's, newest first, the same cards. */
export function TelemetryLogScreen({ num, onRow, onErg }: { num: number; onRow?: (id: string) => void; onErg?: (id: string) => void }) {
  const path = `/api/row100k/app/telemetry-log?num=${num}`;
  const { data, error, reload } = useLoad(() => api<{ pieces?: TelemetryPiece[] }>(path), [path], path);
  const [w, setW] = useState(0);
  const pieces = data?.pieces;
  if (!pieces) return <Waiting error={error} onRetry={reload} />;
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 140 }}>
      <Eye left="Telemetry log" right={`${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}`} />
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ gap: 10 }}>
        {[...pieces].sort(newest).map((r) => (
          <PieceCard key={r.id} r={r} w={w} onPress={pressOf(r, onRow, onErg)} />
        ))}
      </View>
    </ScrollView>
  );
}

/* How steady a piece was: one standard deviation of its slices' paces
 * around their mean, in seconds a 500 m. */
function spreadOf(v: number[]): number | null {
  if (v.length < 3) return null;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1));
}

/* THE PACE, NOT THE WATTS (owner, 2026-11-29: "I don't really identify with
 * the wattage number ... the pace number I can relate to a lot more ... on
 * the preview here, I probably don't need this strokes per minute and the
 * wattage"): the card's picture is the split across the piece, and the one
 * figure under it how steady that split was (±s a 500 m); the heart rate
 * stays when the monitor gave one. */
function PieceCard({ r, w, onPress }: { r: TelemetryPiece; w: number; onPress?: () => void }) {
  const pace = r.paceTenths ? r.paceTenths / 10 : r.meters > 0 && r.tenths > 0 ? r.tenths / 10 / (r.meters / 500) : null;
  const sd = spreadOf(r.spark);
  const facts: [string, string][] = [];
  if (sd !== null) facts.push([`±${sd.toFixed(1)}`, "s /500"]);
  if (r.hr) facts.push([String(r.hr), "bpm"]);
  return (
    <Pressable accessibilityRole={onPress ? "link" : undefined} accessibilityLabel={`${fmtInt(r.meters)} meters${pace ? ` at ${fmtClock(pace, false)} a 500` : ""}, ${whenOf(r.startedAt)}`} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ borderRadius: 16, borderCurve: "continuous", backgroundColor: C.tint, borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, opacity: pressed ? 0.65 : 1 })}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text numberOfLines={1} style={[mono(10, false, C.gray, 0.08), { flexShrink: 1 }]}>
          {whenOf(r.startedAt)}
          {r.simulated ? " · DEMO" : ""}
        </Text>
        <TelemetryMark />
      </View>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 10 }}>
        <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: C.ink, fontVariant: ["tabular-nums"] }}>
          {fmtInt(r.meters)}
          <Text style={{ fontFamily: F.bold, fontSize: 13 }}> m</Text>
        </Text>
        {pace ? (
          <Text style={{ fontFamily: F.black, fontSize: 20, color: C.ink, fontVariant: ["tabular-nums"] }}>
            {fmtClock(pace, false)}
            <Text style={{ fontFamily: F.mono, fontSize: 11, color: C.gray }}> /500</Text>
          </Text>
        ) : null}
      </View>
      {r.spark.length >= 2 && w > 32 ? (
        <View style={{ marginTop: 10 }}>
          <PaceArea values={r.spark} w={w - 34} h={46} avg={pace} sd={sd} />
        </View>
      ) : null}
      {facts.length ? (
        <View style={{ flexDirection: "row", gap: 18, marginTop: 10 }}>
          {facts.map(([v, u]) => (
            <Text key={u} style={{ fontFamily: F.monoBold, fontSize: 13, color: C.ink, fontVariant: ["tabular-nums"] }}>
              {v}
              <Text style={{ fontFamily: F.mono, fontSize: 10, color: C.gray }}> {u}</Text>
            </Text>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

/* The split across a piece, faster up: the line in the blue, the average
 * dashed, and one spread either side of it washed in the blue, so a steady
 * piece is a line inside a thin band and a ragged one leaves it. The box
 * is never under 6 s a 500 m tall, so a steady piece looks steady. */
function PaceArea({ values, w, h, avg, sd }: { values: number[]; w: number; h: number; avg: number | null; sd: number | null }) {
  const mid = avg ?? values.reduce((a, b) => a + b, 0) / values.length;
  let lo = Math.min(...values, mid - (sd ?? 0));
  let hi = Math.max(...values, mid + (sd ?? 0));
  if (hi - lo < 6) {
    const c = (hi + lo) / 2;
    lo = c - 3;
    hi = c + 3;
  }
  const span = hi - lo;
  const x = (i: number) => (i * w) / (values.length - 1);
  const y = (v: number) => 3 + ((v - lo) / span) * (h - 6);
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <Svg width={w} height={h}>
      {sd ? <Rect x={0} y={y(mid - sd)} width={w} height={Math.max(1, y(mid + sd) - y(mid - sd))} fill={C.accent} opacity={0.12} /> : null}
      {avg !== null ? <Line x1={0} x2={w} y1={y(avg)} y2={y(avg)} stroke={C.gray} strokeWidth={1} strokeDasharray="3 3" /> : null}
      <Path d={line} stroke={C.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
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

/* ----------------------------------------------------------- milestones */

const SHELVES: { group: Badge["group"]; label: string }[] = [
  { group: "firsts", label: "Firsts" },
  { group: "distance", label: "Distance" },
  { group: "count", label: "Rows" },
  { group: "meters", label: "Meters" },
  { group: "habit", label: "Habits" },
  { group: "speed", label: "Speed" },
];

const dateOf = (day: string) => `${MONTHS[Number(day.slice(5, 7)) - 1].slice(0, 3)} ${Number(day.slice(8, 10))}, ${day.slice(0, 4)}`;
const amount = (v: number, unit: NonNullable<Badge["progress"]>["unit"]) => (unit === "m" ? `${fmtInt(v)} m` : `${fmtInt(v)} ${unit === "rows" ? (v === 1 ? "row" : "rows") : unit === "days" ? (v === 1 ? "day" : "days") : v === 1 ? "month" : "months"}`);

/* MILESTONES, THE BADGES TAB (owner, 2026-11-29: "we definitely need
 * achievements and badges ... a badge for first 5K, 100th activity ...
 * Strava has a bunch ... another tab on their profile ... a way for us to
 * show [progress] ... but we don't call it an XP system"). How many are
 * earned, the next one and how far there is to go, then the shelves:
 * firsts, distance, rows, meters, habits, speed. An earned badge is a
 * filled medal with the day it was earned; a locked one is an outline, and
 * says how far along it is where there is something to count.
 *
 * Read from GET /api/row100k/app/badges (lib/rowBadges.ts), all time. */
export function Milestones({ num }: { num: number }) {
  const path = `/api/row100k/app/badges?num=${num}`;
  const { data, error } = useLoad(() => api<{ badges: Badge[] | null; next: string | null }>(path), [path], path);
  if (!data) return <Text style={[mono(11, false, C.gray), { paddingVertical: 24 }]}>{error ? "The milestones arrive with the next update of the site." : "Reading"}</Text>;
  const badges = data.badges;
  if (!badges) return <Text style={[mono(11, false, C.gray), { paddingVertical: 24 }]}>Nothing to show here.</Text>;
  const got = badges.filter((b) => b.earned).length;
  const next = badges.find((b) => b.key === data.next) ?? null;
  return (
    <View style={{ paddingTop: 18 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
        <Text style={{ fontFamily: F.black, fontSize: 28, color: C.ink, fontVariant: ["tabular-nums"] }}>
          {got}
          <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}> of {badges.length}</Text>
        </Text>
        <Text style={mono(10, true, C.gray, 0.14)}>Milestones</Text>
      </View>
      <Meter f={badges.length ? got / badges.length : 0} />
      {next && next.progress ? (
        <View style={{ marginTop: 18, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, padding: 14, flexDirection: "row", gap: 14, alignItems: "center" }}>
          <Medal b={next} size={52} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={mono(10, true, C.gray, 0.14)}>Next</Text>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: C.ink, marginTop: 2 }}>
              {next.name}
            </Text>
            <Meter f={next.progress.have / next.progress.need} thin />
            <Text style={[mono(10, false, C.gray, 0.06), { marginTop: 6 }]}>
              {amount(next.progress.have, next.progress.unit)} of {amount(next.progress.need, next.progress.unit)} · {amount(next.progress.need - next.progress.have, next.progress.unit)} to go
            </Text>
          </View>
        </View>
      ) : null}
      {SHELVES.map((s) => {
        const on = badges.filter((b) => b.group === s.group);
        if (!on.length) return null;
        return (
          <View key={s.group}>
            <Eye left={s.label} right={`${on.filter((b) => b.earned).length} of ${on.length}`} style={{ marginTop: 30 }} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 18 }}>
              {on.map((b) => (
                <View key={b.key} accessible accessibilityLabel={`${b.name}. ${b.line}. ${b.earned ? `Earned ${dateOf(b.earned)}` : "Not yet"}`} style={{ width: "33.33%", alignItems: "center", paddingHorizontal: 4 }}>
                  <Medal b={b} size={64} />
                  <Text numberOfLines={2} style={{ fontFamily: F.semi, fontSize: 12.5, lineHeight: 16, color: b.earned ? C.ink : C.gray, textAlign: "center", marginTop: 8 }}>
                    {b.name}
                  </Text>
                  <Text numberOfLines={1} style={[mono(9.5, false, C.gray, 0.04), { marginTop: 3, textAlign: "center" }]}>
                    {b.earned ? dateOf(b.earned) : b.progress && b.progress.have > 0 ? `${Math.floor((b.progress.have / b.progress.need) * 100)}%` : b.line}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Meter({ f, thin }: { f: number; thin?: boolean }) {
  const h = thin ? 5 : 8;
  return (
    <View style={{ height: h, borderRadius: h / 2, backgroundColor: C.pale, marginTop: thin ? 8 : 10, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(1, f)) * 100}%`, height: h, borderRadius: h / 2, backgroundColor: C.accent }} />
    </View>
  );
}

/* A MEDAL: a round plate with its shelf's picture. Earned, the plate is
 * ink and the picture is the paper; locked, a dashed ring and a grey
 * picture. */
export function Medal({ b, size }: { b: Badge; size: number }) {
  const on = !!b.earned;
  const fg = on ? C.paper : C.gray;
  const glyph = { stroke: fg, strokeWidth: 2, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {on ? (
        <>
          <Circle cx={24} cy={24} r={23} fill={C.ink} />
          <Circle cx={24} cy={24} r={19.5} stroke={C.accent} strokeWidth={1.6} fill="none" />
        </>
      ) : (
        <Circle cx={24} cy={24} r={22} stroke={C.line} strokeWidth={2} strokeDasharray="3 3" fill="none" />
      )}
      <G transform="translate(12 12)" opacity={on ? 1 : 0.7}>
        {b.group === "firsts" ? (
          /* a flag */
          <>
            <Line x1={6} y1={21} x2={6} y2={3} {...glyph} />
            <Path d="M6 4 H18 L15 8.5 L18 13 H6" {...glyph} />
          </>
        ) : b.group === "distance" ? (
          /* a road running away */
          <>
            <Path d="M8 21 L11 3 M16 21 L13 3" {...glyph} />
            <Line x1={12} y1={14} x2={12} y2={16} {...glyph} />
            <Line x1={12} y1={8} x2={12} y2={9.5} {...glyph} />
          </>
        ) : b.group === "count" ? (
          /* a stack of rows */
          <>
            <Rect x={4} y={4} width={16} height={4} rx={1.5} {...glyph} />
            <Rect x={4} y={10} width={16} height={4} rx={1.5} {...glyph} />
            <Rect x={4} y={16} width={16} height={4} rx={1.5} {...glyph} />
          </>
        ) : b.group === "meters" ? (
          /* water */
          <>
            <Path d="M3 9 C6 6 9 12 12 9 C15 6 18 12 21 9" {...glyph} />
            <Path d="M3 15 C6 12 9 18 12 15 C15 12 18 18 21 15" {...glyph} />
          </>
        ) : b.group === "habit" ? (
          /* a flame */
          <Path d="M12 21 C7.5 21 5.5 17.5 6.5 14 C7.5 11 10 10 10 6.5 C13.5 8.5 14 11 13.5 13 C15 12.5 16 11 16 9.5 C18 11.5 18.5 14 18 16 C17.3 19 15 21 12 21 Z" {...glyph} />
        ) : (
          /* a bolt */
          <Path d="M13.5 3 L6 13.5 H11.5 L10.5 21 L18 10.5 H12.5 Z" {...glyph} />
        )}
      </G>
    </Svg>
  );
}

/* THE MILESTONES TAB's picture: a medal on its ribbon, in one line. */
export function MedalIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M8 3 L10.5 9 M16 3 L13.5 9" stroke={color} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Circle cx={12} cy={15} r={6} stroke={color} strokeWidth={2} fill="none" />
      <Path d="M12 12.6 V17.4" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}
