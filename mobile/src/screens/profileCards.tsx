import { useId, useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { api, type Badge, type BadgeFamily, type Best, type ErgRow, type Profile, type TelemetryPiece } from "../api";
import { Eye, mono } from "../site";
import { C, F, MONTHS, fmtClock, fmtInt } from "../theme";
import { TelemetryMark, sideways, useLoad } from "../ui";
import { pacificOffsetH } from "../pacific";

/* THREE PIECES OF THE PROFILE (owner, 2026-11-29), drawn here so
 * Profile.tsx only places them:
 *
 *   BestsBlock     the bests, graph first ("the best section on our profile
 *                  deserves some love")
 *   TelemetryLog   the recorded rows as cards, sorted three ways ("make
 *                  good cards for telemetry that look premium")
 *   Milestones     the badges tab ("we need a badge system ... another tab
 *                  on their profile ... but we don't call it an XP system")
 *
 * Colours are read off C while drawing (theme.ts: the dark look changes C
 * in place). */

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
    pic = <Bars values={rows.slice(-28).map((r) => r.meters ?? 0)} w={chartW} h={38} />;
  } else if (b.key === "bigday") {
    figure = b.value.replace(/\s*m$/, "");
    unit = "m";
    const days = new Map<string, number>();
    for (const r of rows) days.set(r.day, (days.get(r.day) ?? 0) + (r.meters ?? 0));
    pic = <Bars values={[...days.values()].slice(-28)} w={chartW} h={38} />;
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
  const best = values.indexOf(lo);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <Svg width={w} height={h}>
      {typeof line === "number" ? <Line x1={0} x2={w} y1={y(line)} y2={y(line)} stroke={C.gray} strokeWidth={1} strokeDasharray="3 3" opacity={0.6} /> : null}
      {values.length > 1 ? <Path d={d} stroke={C.ink} strokeWidth={1.6} fill="none" strokeLinejoin="round" strokeLinecap="round" opacity={0.55} /> : null}
      <Circle cx={x(best)} cy={y(lo)} r={3.6} fill={C.accent} />
    </Svg>
  );
}

/* Bars, oldest at the left; the tallest in the blue. */
function Bars({ values, w, h }: { values: number[]; w: number; h: number }) {
  if (!values.length || w <= 0) return null;
  const hi = Math.max(...values, 1);
  const gap = values.length > 16 ? 2 : 3;
  const bw = Math.max(2, (w - gap * (values.length - 1)) / values.length);
  const top = values.indexOf(Math.max(...values));
  return (
    <Svg width={w} height={h}>
      {values.map((v, i) => {
        const bh = Math.max(2, (v / hi) * h);
        return <Rect key={i} x={i * (bw + gap)} y={h - bh} width={bw} height={bh} rx={Math.min(2, bw / 2)} fill={i === top ? C.accent : C.ink} opacity={i === top ? 1 : 0.22} />;
      })}
    </Svg>
  );
}

/* -------------------------------------------------------- telemetry log */

type Sort = "recent" | "longest" | "fastest";
const SORTS: { id: Sort; label: string }[] = [
  { id: "recent", label: "Recent" },
  { id: "longest", label: "Longest" },
  { id: "fastest", label: "Fastest" },
];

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
 * when the monitor gave them. RECENT, LONGEST, FASTEST over it.
 *
 * Read from GET /api/row100k/app/telemetry-log. Until the site has that
 * route (an app ahead of its site), the profile's own list of pieces as it
 * was. */
export function TelemetryLog({ p, onRow, onErg }: { p: Profile; onRow?: (id: string) => void; onErg?: (id: string) => void }) {
  const path = `/api/row100k/app/telemetry-log?num=${p.rower.rowerNumber}`;
  const { data, error } = useLoad(() => api<{ pieces?: TelemetryPiece[] }>(path), [path, p.ergRows.length], path);
  const [sort, setSort] = useState<Sort>("recent");
  const [w, setW] = useState(0);
  const pieces = data?.pieces;
  if (!pieces) return error && p.ergRows.length ? <OldErgList rows={p.ergRows} onRow={onRow} onErg={onErg} /> : null;
  if (!pieces.length) return null;
  const sorted = [...pieces].sort((a, b) =>
    sort === "longest" ? b.meters - a.meters || (a.startedAt < b.startedAt ? 1 : -1) : sort === "fastest" ? (a.paceTenths ?? 1e9) - (b.paceTenths ?? 1e9) : a.startedAt < b.startedAt ? 1 : -1,
  );
  return (
    <>
      <Eye left="Telemetry log" right={`${pieces.length} ${pieces.length === 1 ? "piece" : "pieces"}`} />
      <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 6, marginBottom: 12 }}>
        {SORTS.map((s) => {
          const on = s.id === sort;
          return (
            <Pressable key={s.id} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`Sort by ${s.label.toLowerCase()}`} onPress={() => setSort(s.id)} hitSlop={4} style={{ height: 30, paddingHorizontal: 14, borderRadius: 15, justifyContent: "center", backgroundColor: on ? C.ink : C.pale }}>
              <Text style={{ fontFamily: F.semi, fontSize: 13, color: on ? C.paper : C.ink }}>{s.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ gap: 10 }}>
        {sorted.map((r) => (
          <PieceCard key={r.id} r={r} w={w} onPress={r.entryId ? (onRow ? () => onRow(r.entryId as string) : undefined) : onErg ? () => onErg(r.id) : undefined} />
        ))}
      </View>
    </>
  );
}

function PieceCard({ r, w, onPress }: { r: TelemetryPiece; w: number; onPress?: () => void }) {
  const pace = r.paceTenths ? r.paceTenths / 10 : r.meters > 0 && r.tenths > 0 ? r.tenths / 10 / (r.meters / 500) : null;
  const facts: [string, string][] = [];
  if (r.spm) facts.push([String(r.spm), "s/m"]);
  if (r.watts) facts.push([String(r.watts), "W"]);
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
          <PaceArea values={r.spark} w={w - 34} h={46} avg={pace} />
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

/* The pace across a piece: a line in the blue over a pale wash, faster up,
 * the average dashed. */
function PaceArea({ values, w, h, avg }: { values: number[]; w: number; h: number; avg: number | null }) {
  const lo = Math.min(...values, avg ?? Infinity);
  const hi = Math.max(...values, avg ?? -Infinity);
  const span = Math.max(hi - lo, 1);
  const x = (i: number) => (i * w) / (values.length - 1);
  const y = (v: number) => 3 + ((v - lo) / span) * (h - 6);
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <Svg width={w} height={h}>
      <Path d={`${line} L${w} ${h} L0 ${h} Z`} fill={C.accent} opacity={0.12} />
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

/* --------------------------------------------------------------- badges */

/* THE FAMILIES, in the poster's order: each its own plate shape and its
 * own enamel, so a badge says which family it is before it is read (owner,
 * 2026-11-29: "like a poster of Pokemon ... grouping them with similar
 * color or similar look that can denote which ones are which"). The
 * enamels are the badge's art and stay in the dark look. */
const FAMILIES: { family: BadgeFamily; label: string; enamel: string }[] = [
  { family: "firsts", label: "Firsts", enamel: "#C8102E" },
  { family: "rows", label: "Rows", enamel: "#243B6B" },
  { family: "meters", label: "Meters", enamel: "#0077B6" },
  { family: "months", label: "100K months", enamel: "#7A4E2D" },
  { family: "streaks", label: "Streaks", enamel: "#E8590C" },
  { family: "performance", label: "Performance", enamel: "#6741D9" },
];
/* A month's own enamel, January first: every month its own badge ("every
 * month should have its own like icon ... for the 100K"). */
const MONTH_ENAMEL = ["#1864AB", "#C2255C", "#2B8A3E", "#E67700", "#5F3DC4", "#0B7285", "#D6336C", "#F08C00", "#C8102E", "#D9480F", "#7A4E2D", "#364FC7"];
const SHORT_MONTH = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/* THE METALS, a rung each, climbing (owner, 2026-11-29: "one doesn't look
 * cooler than the other"): bronze, silver, gold, platinum, a deep gold,
 * and black and gold at the top. Each is a light, a middle and a dark. */
const METALS: [string, string, string][] = [
  ["#E8B48A", "#B87333", "#6E3F1C"],
  ["#F4F6F8", "#B9BFC6", "#6B737C"],
  ["#FFF1B8", "#E0B43C", "#8A6412"],
  ["#FFFFFF", "#CFE0EE", "#7A8FA6"],
  ["#FFE08A", "#C9952B", "#5E3F08"],
  ["#FFE9A6", "#D4A537", "#1A1A1A"],
];
/* Which metal a rung wears: the bottom of every ladder bronze, the top of
 * every ladder black and gold, however tall the ladder. */
function levelOf(tier: number, tiers: number): number {
  if (tiers <= 1) return 2;
  const map: Record<number, number[]> = { 2: [0, 5], 3: [0, 2, 5], 4: [0, 1, 2, 5], 5: [0, 1, 2, 3, 5], 6: [0, 1, 2, 3, 4, 5] };
  return (map[tiers] ?? map[6])[Math.min(tier, 6) - 1] ?? 5;
}

/* The figure on the enamel: the distance, the count, the meters, the days. */
function figureOf(b: Badge): string {
  const k = b.key;
  if (k === "first-5k") return "5K";
  if (k === "first-10k") return "10K";
  if (k === "first-half") return "21K";
  if (k === "first-marathon") return "42K";
  if (k.startsWith("rows-")) return k.slice(5);
  if (k.startsWith("life-")) return k === "life-1000k" ? "1M" : `${k.slice(5, -1)}K`;
  if (k.startsWith("streak-")) return k.slice(7);
  if (k === "day-10k") return "10K";
  if (k === "hour") return "60";
  if (k === "sub2-5k") return "5K";
  if (k === "sub2-10k") return "10K";
  return "";
}

const C0 = 32;
const poly = (n: number, r: number, rot: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    return `${(C0 + r * Math.cos(a)).toFixed(2)},${(C0 + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + 36 * i) * Math.PI) / 180;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

/* The plate's outline, family by family, about the middle of a 64 box. */
function Plate({ family, fill, stroke, strokeWidth }: { family: BadgeFamily; fill: string; stroke?: string; strokeWidth?: number }) {
  const p = { fill, stroke, strokeWidth };
  switch (family) {
    case "rows":
      return <Polygon points={poly(6, 22, -90)} strokeLinejoin="round" {...p} />;
    case "meters":
      return <Path d="M32 9 L51 15.5 V30 C51 42 43 50 32 55 C21 50 13 42 13 30 V15.5 Z" strokeLinejoin="round" {...p} />;
    case "months":
      return <Rect x={12} y={12} width={40} height={40} rx={9} {...p} />;
    case "streaks":
      return <Polygon points={poly(8, 22.5, 22.5)} strokeLinejoin="round" {...p} />;
    case "performance":
      return <Path d="M32 8 L55 32 L32 56 L9 32 Z" strokeLinejoin="round" {...p} />;
    default:
      return <Circle cx={C0} cy={C0} r={21} {...p} />;
  }
}

/* A BADGE, DRAWN (owner, 2026-11-29: "these buttons look the same ... it
 * doesn't feel very incentivizing"). A metal plate in the family's shape
 * with the family's enamel inside it and the badge's figure on that; every
 * rung up the ladder adds to it: bronze bare; silver a ring of beads; gold
 * rays behind; platinum laurels; the deep gold a star; the top, black and
 * gold, three stars. Locked, the same badge faint ("I could see it ... not
 * highlighted"). */
export function BadgeArt({ b, size, lit }: { b: Badge; size: number; lit?: boolean }) {
  const uid = useId().replace(/[^A-Za-z0-9]/g, "");
  const on = lit ?? !!b.earned;
  const lv = levelOf(b.tier ?? 1, b.tiers ?? 1);
  const [light, mid, dark] = METALS[lv];
  const fam = FAMILIES.find((f) => f.family === b.family) ?? FAMILIES[0];
  const mo = b.month ? Number(b.month.slice(5, 7)) - 1 : -1;
  const enamel = mo >= 0 ? MONTH_ENAMEL[mo] : fam.enamel;
  const fig = figureOf(b);
  const inner = "translate(32 32) scale(0.8) translate(-32 -32)";
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" opacity={on ? 1 : 0.3}>
      <Defs>
        <LinearGradient id={`m${uid}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.55" stopColor={mid} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <RadialGradient id={`e${uid}`} cx="0.38" cy="0.3" r="0.8">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.32} />
          <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {/* gold and up: rays behind the plate */}
      {lv >= 2 ? (
        <G opacity={0.9}>
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i * 22.5 * Math.PI) / 180;
            const w = (5 * Math.PI) / 180;
            const r0 = 22;
            const r1 = lv >= 5 ? 31.5 : 30;
            return <Polygon key={i} points={`${C0 + r0 * Math.cos(a - w)},${C0 + r0 * Math.sin(a - w)} ${C0 + r1 * Math.cos(a)},${C0 + r1 * Math.sin(a)} ${C0 + r0 * Math.cos(a + w)},${C0 + r0 * Math.sin(a + w)}`} fill={lv >= 5 ? light : mid} />;
          })}
        </G>
      ) : null}
      {/* platinum and up: laurels on both sides */}
      {lv >= 3
        ? [-1, 1].map((s) => (
            <G key={s}>
              {[0, 1, 2, 3].map((i) => {
                const deg = s < 0 ? 100 + i * 20 : 80 - i * 20;
                const a = (deg * Math.PI) / 180;
                const x = C0 + 24.5 * Math.cos(a);
                const y = C0 + 24.5 * Math.sin(a);
                return <Ellipse key={i} cx={x} cy={y} rx={1.8} ry={4.2} rotation={deg + (s < 0 ? -20 : 20)} origin={`${x}, ${y}`} fill={mid} stroke={dark} strokeWidth={0.4} />;
              })}
            </G>
          ))
        : null}
      <Plate family={b.family} fill={`url(#m${uid})`} stroke={dark} strokeWidth={1} />
      <G transform={inner}>
        <Plate family={b.family} fill={lv >= 5 ? "#151515" : enamel} stroke={dark} strokeWidth={1.2} />
        {lv >= 5 ? (
          <G transform="translate(32 32) scale(0.84) translate(-32 -32)">
            <Plate family={b.family} fill={enamel} />
          </G>
        ) : null}
        <Plate family={b.family} fill={`url(#e${uid})`} />
      </G>
      {/* silver and up: a ring of beads inside the rim */}
      {lv >= 1
        ? Array.from({ length: 12 }, (_, i) => {
            const a = ((i * 30 - 90) * Math.PI) / 180;
            const r = b.family === "performance" ? 13 : 15.5;
            return <Circle key={i} cx={C0 + r * Math.cos(a)} cy={C0 + r * Math.sin(a)} r={0.85} fill={light} opacity={0.85} />;
          })
        : null}
      {b.family === "months" && mo >= 0 ? (
        <>
          <SvgText x={C0} y={29} textAnchor="middle" fontFamily={F.monoBold} fontSize={7.5} fill="#FFFFFF" letterSpacing={0.6}>
            {SHORT_MONTH[mo]}
          </SvgText>
          <SvgText x={C0} y={40} textAnchor="middle" fontFamily={F.black} fontSize={10} fill="#FFFFFF">
            100K
          </SvgText>
        </>
      ) : (
        <>
          <BadgeGlyph family={b.family} k={b.key} />
          <SvgText x={C0} y={b.family === "performance" ? 38.5 : 39.5} textAnchor="middle" fontFamily={F.black} fontSize={fig.length >= 3 ? 9.5 : 11.5} fill="#FFFFFF">
            {fig}
          </SvgText>
        </>
      )}
      {/* the deep gold a star on top; the top three */}
      {lv >= 4 ? <Polygon points={star(C0, 5.5, 4.6)} fill={light} stroke={dark} strokeWidth={0.6} /> : null}
      {lv >= 5 ? (
        <>
          <Polygon points={star(C0 - 9, 7.5, 3.2)} fill={light} stroke={dark} strokeWidth={0.5} />
          <Polygon points={star(C0 + 9, 7.5, 3.2)} fill={light} stroke={dark} strokeWidth={0.5} />
        </>
      ) : null}
    </Svg>
  );
}

/* The small picture over the figure: a flag, a stack, a wave, a flame, a
 * bolt. */
function BadgeGlyph({ family, k }: { family: BadgeFamily; k: string }) {
  const g = { stroke: "#FFFFFF", strokeWidth: 1.6, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (family) {
    case "firsts":
      return (
        <>
          <Line x1={28} y1={29} x2={28} y2={19} {...g} />
          <Path d="M28 19.5 H36 L34 22.5 L36 25.5 H28" {...g} fill="#FFFFFF" />
        </>
      );
    case "rows":
      return (
        <>
          <Line x1={26} y1={21} x2={38} y2={21} {...g} />
          <Line x1={26} y1={24.5} x2={38} y2={24.5} {...g} />
          <Line x1={26} y1={28} x2={38} y2={28} {...g} />
        </>
      );
    case "meters":
      return <Path d="M24 25 C26.7 22.3 29.3 27.7 32 25 C34.7 22.3 37.3 27.7 40 25" {...g} />;
    case "streaks":
      return <Path d="M32 29.5 C29 29.5 27.7 27.2 28.4 25 C29 23 30.7 22.3 30.7 20 C33 21.3 33.4 23 33 24.3 C34 24 34.7 23 34.7 22 C36 23.3 36.3 25 36 26.3 C35.5 28.3 34 29.5 32 29.5 Z" {...g} fill="#FFFFFF" />;
    default:
      return k === "hour" ? (
        <>
          <Circle cx={32} cy={24} r={4.6} {...g} />
          <Path d="M32 21.6 V24 L33.8 25.2" {...g} />
        </>
      ) : (
        <Path d="M33.2 19 L29 25 H32 L31 30 L35.2 24 H32.2 Z" {...g} fill="#FFFFFF" />
      );
  }
}

const dateOf = (day: string) => `${MONTHS[Number(day.slice(5, 7)) - 1].slice(0, 3)} ${Number(day.slice(8, 10))}, ${day.slice(0, 4)}`;
const unitWord = (v: number, unit: NonNullable<Badge["progress"]>["unit"]) => (unit === "m" ? "m" : unit === "rows" ? (v === 1 ? "row" : "rows") : unit === "days" ? (v === 1 ? "day" : "days") : v === 1 ? "month" : "months");
const toGo = (b: Badge) => {
  const p = b.progress;
  if (!p) return "";
  const gap = Math.max(0, p.need - p.have);
  return `${fmtInt(gap)} ${unitWord(gap, p.unit)} to go`;
};

/* BADGES, THE TAB (owner, 2026-11-29; until that day "Milestones"). From
 * the top:
 *   CLOSE    up to three locked badges genuinely within reach, closest
 *            first, each with how far there is to go ("when I'm 5 rows
 *            away from 250 rows"); none close, the one furthest along by
 *            name alone, no percent
 *   EARNED   the ones earned, the latest first, in one line that scrolls
 *            across
 *   X OF Y   the count, not first ("I don't think it's the first item
 *            there")
 *   POSTER   every badge, family by family, each family's ladder from the
 *            bottom rung up, earned bright and the rest faint ("We want to
 *            be able to complete it ... collect all")
 * Read from GET /api/row100k/app/badges (lib/rowBadges.ts), all time. */
export function Badges({ num }: { num: number }) {
  const path = `/api/row100k/app/badges?num=${num}`;
  const { data, error } = useLoad(() => api<{ badges: Badge[] | null; next: string | null; close?: string[] }>(path), [path], path);
  const [w, setW] = useState(0);
  /* A site from before the families: the same as no answer yet. */
  const stale = !!data?.badges && data.badges.some((b) => !b.family);
  if (!data || stale) return <Text style={[mono(11, false, C.gray), { paddingVertical: 24 }]}>{error || stale ? "The badges arrive with the next update of the site." : "Reading"}</Text>;
  const badges = data.badges;
  if (!badges) return <Text style={[mono(11, false, C.gray), { paddingVertical: 24 }]}>Nothing to show here.</Text>;
  const got = badges.filter((b) => b.earned);
  const close = (data.close ?? []).map((k) => badges.find((b) => b.key === k)).filter((b): b is Badge => !!b);
  const next = close.length ? null : (badges.find((b) => b.key === data.next) ?? null);
  const recent = [...got].sort((a, b) => (a.earned! < b.earned! ? 1 : a.earned! > b.earned! ? -1 : 0));
  const cell = w > 0 ? Math.floor(w / 4) : 0;
  return (
    <View style={{ paddingTop: 18 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {close.map((b, i) => (
        <View key={b.key} accessible accessibilityLabel={`${b.name}. ${toGo(b)}`} style={{ marginTop: i ? 10 : 0, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, padding: 12, flexDirection: "row", gap: 14, alignItems: "center" }}>
          <BadgeArt b={b} size={56} lit />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>
              {b.name}
            </Text>
            <Meter f={b.progress ? b.progress.have / b.progress.need : 0} thin />
            <Text style={[mono(10, false, C.gray, 0.06), { marginTop: 6 }]}>{toGo(b)}</Text>
          </View>
        </View>
      ))}
      {next ? (
        <View accessible accessibilityLabel={`Next: ${next.name}`} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <BadgeArt b={next} size={44} />
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: C.ink }}>
            {next.name}
          </Text>
          <Text style={mono(10, true, C.gray, 0.14)}>Next</Text>
        </View>
      ) : null}
      {recent.length ? (
        <>
          <Eye left="Earned" style={{ marginTop: close.length || next ? 30 : 0 }} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} {...sideways} contentContainerStyle={{ gap: 6 }}>
            {recent.map((b) => (
              <BadgeCell key={b.key} b={b} width={92} art={72} date />
            ))}
          </ScrollView>
        </>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 34 }}>
        <Text style={{ fontFamily: F.black, fontSize: 28, color: C.ink, fontVariant: ["tabular-nums"] }}>
          {got.length}
          <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}> of {badges.length}</Text>
        </Text>
        <Text style={mono(10, true, C.gray, 0.14)}>Badges</Text>
      </View>
      <Meter f={badges.length ? got.length / badges.length : 0} />
      {cell > 0
        ? FAMILIES.map((f) => {
            const on = badges.filter((b) => b.family === f.family).sort((a, b) => a.tier - b.tier || (a.month ?? "").localeCompare(b.month ?? ""));
            if (!on.length) return null;
            return (
              <View key={f.family}>
                <Eye left={f.label} right={`${on.filter((b) => b.earned).length} of ${on.length}`} style={{ marginTop: 30 }} />
                <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 16 }}>
                  {on.map((b) => (
                    <BadgeCell key={b.key} b={b} width={cell} art={Math.min(66, cell - 14)} />
                  ))}
                </View>
              </View>
            );
          })
        : null}
    </View>
  );
}
export { Badges as Milestones };

function BadgeCell({ b, width, art, date }: { b: Badge; width: number; art: number; date?: boolean }) {
  return (
    <View accessible accessibilityLabel={`${b.name}. ${b.line}. ${b.earned ? `Earned ${dateOf(b.earned)}` : "Not yet"}`} style={{ width, alignItems: "center", paddingHorizontal: 3 }}>
      <BadgeArt b={b} size={art} />
      <Text numberOfLines={2} style={{ fontFamily: F.semi, fontSize: 12, lineHeight: 15, color: b.earned ? C.ink : C.gray, textAlign: "center", marginTop: 6 }}>
        {b.name}
      </Text>
      {date && b.earned ? (
        <Text numberOfLines={1} style={[mono(9.5, false, C.gray, 0.04), { marginTop: 2, textAlign: "center" }]}>
          {dateOf(b.earned)}
        </Text>
      ) : null}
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
