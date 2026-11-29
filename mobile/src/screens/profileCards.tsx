import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";
import { api, type Best, type ErgRow, type Profile, type TelemetryPiece } from "../api";
import { Eye, mono } from "../site";
import { C, F, MONTHS, fmtClock, fmtInt } from "../theme";
import { TelemetryMark, useLoad } from "../ui";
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
