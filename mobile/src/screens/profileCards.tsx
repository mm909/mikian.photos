import { useMemo, useRef, useState, type ReactNode } from "react";
import { PanResponder, Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";
import { api, type Best, type ErgRow, type Profile, type TelemetryPiece } from "../api";
import { Eye, mono } from "../site";
import { C, F, MONTHS, fmtClock, fmtInt } from "../theme";
import { Waiting, useLoad } from "../ui";
import { latestToday, pacificOffsetH } from "../pacific";

/* THREE PIECES OF THE PROFILE (owner, 2026-11-29), drawn here so
 * Profile.tsx only places them:
 *
 *   BestsBlock     the bests, graph first ("the best section on our profile
 *                  deserves some love")
 *   TelemetryLog   the recorded rows, the newest three, a line each
 *                  since 2026-11-30 ("skinnier")
 *   Milestones     the milestones tab, one medal a stat since 2026-12-09
 *                  (badges.tsx; "we need a badge system ... another tab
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
/* THE HEAD IS THE SWITCH FOR THE CHART UNDER IT (owner, 2026-12-02: "Can we turn this beginning
 * section on the stats page into a selector for the graph below it ... default selected on your
 * all-time meters and it just shows you counting up throughout the calendar year ... There was
 * that beautiful GitHub-like graph ... and the hours graph for the week. I like both of those at
 * the individual level as well"). Each of the four is a press: METERS draws the meters climbing
 * through the time frame, SESSIONS every day as a square, TIME ROWED the hours of the week the
 * rower rows in, AVG SPLIT the pace. The one picked wears the ink rule. */
export type HeadPick = "meters" | "sessions" | "time" | "split";
export function StatsHead({ menu, reading, meters, sessions, seconds, pick, onPick, can }: { menu: ReactNode; reading?: boolean; meters: number; sessions: number; seconds: number; pick?: HeadPick; onPick?: (k: HeadPick) => void; /* Which have a chart to show. */ can?: Partial<Record<HeadPick, boolean>> }) {
  const split = meters > 0 && seconds > 0 ? fmtClock((seconds / meters) * 500, true) : "-:--.-";
  const tiles: [HeadPick, string, string, string][] = [
    ["sessions", "Sessions", fmtInt(sessions), ""],
    ["time", "Time rowed", (seconds / 3600).toFixed(1), "h"],
    ["split", "Avg split", split, "/500"],
  ];
  const on = (k: HeadPick) => !!onPick && can?.[k] !== false;
  const ring = (k: HeadPick) => (pick === k && onPick ? C.ink : "transparent");
  return (
    <View style={{ gap: 10, marginTop: 16 }}>
      <Pressable
        accessibilityRole={onPick ? "tab" : undefined}
        accessibilityState={onPick ? { selected: pick === "meters" } : undefined}
        disabled={!on("meters") || pick === "meters"}
        onPress={() => onPick?.("meters")}
        style={{ borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, borderWidth: 1.5, borderColor: ring("meters"), paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          {menu}
          {reading ? <Text style={mono(10, false, C.gray)}>Reading</Text> : <Text style={mono(10, true, C.gray, 0.14)}>Meters</Text>}
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`${fmtInt(meters)} meters`} style={{ fontFamily: F.black, fontSize: 44, lineHeight: 50, color: C.accent, fontVariant: ["tabular-nums"], marginTop: 10, opacity: reading ? 0.3 : 1 }}>
          {fmtInt(meters)}
          <Text style={{ fontFamily: F.bold, fontSize: 15 }}> m</Text>
        </Text>
      </Pressable>
      <View style={{ flexDirection: "row", gap: 10, opacity: reading ? 0.3 : 1 }}>
        {tiles.map(([key, k, v, u]) => (
          <Pressable
            key={k}
            accessibilityRole={onPick ? "tab" : undefined}
            accessibilityState={onPick ? { selected: pick === key } : undefined}
            accessibilityLabel={`${k}: ${v} ${u}`}
            disabled={!on(key) || pick === key}
            onPress={() => onPick?.(key)}
            style={{ flex: 1, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, borderWidth: 1.5, borderColor: ring(key), paddingHorizontal: 12, paddingVertical: 12 }}
          >
            <Text numberOfLines={1} style={mono(9.5, true, C.gray, 0.12)}>{k}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 20, lineHeight: 26, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 6 }}>
              {v}
              {u ? <Text style={{ fontFamily: F.bold, fontSize: 10.5 }}> {u}</Text> : null}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* THE METERS, CLIMBING: the time frame's meters added up day by day, from its first day (a
 * month's 1st; all time, the first day rowed) to today or the month's last day. The line is the
 * running total, the area under it pale, the total at its end. */
export function MetersClimb({ byDay, month, w }: { byDay: Record<string, number>; month: { key: string; days: number } | null; w: number }) {
  /* A FINGER ON THE LINE READS IT (owner, 2026-12-11: "make the all-time meters graph scrubbable,
     to see the meters and date at any point"). Touch or drag across it: a rule at that day, the
     meters to that day and its date over it; let go and it goes back to the total. A drag that
     starts sideways keeps the graph; one that goes up or down is the page's scroll. */
  const [hold, setHold] = useState<number | null>(null);
  const geo = useRef({ l: 4, pw: 1, n: 1 });
  const sideways = useRef(false);
  const pick = (x: number) => {
    const { l, pw, n } = geo.current;
    setHold(Math.max(1, Math.min(n, Math.round(((x - l) / pw) * n))));
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: (e) => {
          sideways.current = false;
          pick(e.nativeEvent.locationX);
        },
        onPanResponderMove: (e, g) => {
          if (Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy)) sideways.current = true;
          pick(e.nativeEvent.locationX);
        },
        onPanResponderTerminationRequest: () => !sideways.current,
        onPanResponderRelease: () => setHold(null),
        onPanResponderTerminate: () => setHold(null),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const DAY = 86_400_000;
  const at = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  const rowed = Object.keys(byDay).filter((d) => (byDay[d] ?? 0) > 0).sort();
  if (!rowed.length || w <= 0) return null;
  const today = at(latestToday());
  const first = month ? at(`${month.key}-01`) : at(rowed[0]);
  const end = month ? Math.min(today, first + (month.days - 1) * DAY) : today;
  const span = Math.max(1, Math.round((end - first) / DAY));
  const h = 170;
  const pad = { l: 4, r: 4, t: 26, b: 20 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;
  let run = 0;
  const pts: [number, number][] = [[0, 0]];
  for (let i = 0; i <= span; i++) {
    const iso = new Date(first + i * DAY).toISOString().slice(0, 10);
    run += byDay[iso] ?? 0;
    pts.push([i + 1, run]);
  }
  const total = run;
  const X = (i: number) => pad.l + (i / (span + 1)) * pw;
  const Y = (v: number) => pad.t + ph - (v / Math.max(1, total)) * ph;
  const line = pts.map(([i, v], k) => `${k ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join("");
  const area = `${line}L${X(span + 1).toFixed(1)},${Y(0).toFixed(1)}L${X(0).toFixed(1)},${Y(0).toFixed(1)}Z`;
  const word = (t: number) => {
    const d = new Date(t);
    return `${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`.toUpperCase();
  };
  const [lx, ly] = [X(span + 1), Y(total)];
  geo.current = { l: pad.l, pw, n: span + 1 };
  const k = hold != null ? Math.min(hold, span + 1) : null;
  const held = k != null ? { x: X(k), y: Y(pts[k][1]), m: pts[k][1], day: first + (k - 1) * DAY } : null;
  const dated = (t: number) => (month ? word(t) : `${word(t)}, ${new Date(t).getUTCFullYear()}`);
  /* ALL TIME IS MARKED BY THE MONTH (owner, 2026-12-09: "the all-time meters rowed graph ... should
     probably have some more x-axis marks, probably just at the months ... give me some vertical
     lines or ... some indicator for this is September, this is October"). A faint line at each
     month's 1st, the month's name at its foot; a month too narrow for its name keeps the line. */
  const ticks: { x: number; label: string; room: number }[] = [];
  if (!month) {
    const d0 = new Date(first);
    let [y, m] = [d0.getUTCFullYear(), d0.getUTCMonth()];
    const starts: number[] = [first];
    for (let k = 0; k < 240; k++) {
      m++;
      if (m > 11) {
        m = 0;
        y++;
      }
      const t = Date.UTC(y, m, 1);
      if (t > end) break;
      starts.push(t);
    }
    starts.forEach((t, k) => {
      const x = X(Math.round((t - first) / DAY));
      const next = k + 1 < starts.length ? X(Math.round((starts[k + 1] - first) / DAY)) : X(span + 1);
      ticks.push({ x, label: MONTHS[new Date(t).getUTCMonth()].slice(0, 3).toUpperCase(), room: next - x });
    });
  }
  return (
    <View accessible accessibilityLabel={`${fmtInt(total)} meters, ${word(first)} to ${word(end)}`} {...pan.panHandlers}>
      <Svg width={w} height={h} pointerEvents="none">
        {ticks.slice(1).map((t) => (
          <Line key={t.x} x1={t.x} y1={pad.t - 6} x2={t.x} y2={h - pad.b} stroke={C.line} strokeWidth={1} />
        ))}
        <Path d={area} fill={C.accent} opacity={0.12} />
        <Path d={line} stroke={C.accent} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        {held ? (
          <>
            <Line x1={held.x} y1={pad.t} x2={held.x} y2={h - pad.b} stroke={C.ink} strokeWidth={1} />
            <Circle cx={held.x} cy={held.y} r={5} fill={C.accent} stroke={C.paper} strokeWidth={2} />
          </>
        ) : (
          <Circle cx={lx} cy={ly} r={5} fill={C.accent} />
        )}
      </Svg>
      {held ? (
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: Math.max(0, Math.min(w - 150, held.x - 75)), width: 150, alignItems: "center" }}>
          <Text numberOfLines={1} style={mono(11, true, C.accent, 0.04)}>{`${fmtInt(held.m)} m`}</Text>
          <Text numberOfLines={1} style={[mono(9, false, C.gray, 0.08), { marginTop: 1 }]}>{dated(held.day)}</Text>
        </View>
      ) : (
        <Text style={[mono(11, true, C.accent, 0.04), { position: "absolute", right: 4, top: Math.max(0, ly - 24) }]}>{`${fmtInt(total)} m`}</Text>
      )}
      {month ? (
        <>
          <Text style={[mono(9, false, C.gray, 0.08), { position: "absolute", left: 4, bottom: 0 }]}>{word(first)}</Text>
          <Text style={[mono(9, false, C.gray, 0.08), { position: "absolute", right: 4, bottom: 0 }]}>{end < today ? word(end) : "TODAY"}</Text>
        </>
      ) : (
        ticks.map((t) =>
          t.room >= 26 ? (
            <Text key={t.x} numberOfLines={1} style={[mono(9, false, C.gray, 0.08), { position: "absolute", left: t.x + 4, bottom: 0 }]}>
              {t.label}
            </Text>
          ) : null,
        )
      )}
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
  /* THE 5K AND THE 10K ARE ALWAYS THERE (owner, 2026-12-09, of a rower with a 10K and no 5K: "if
     we don't have any 5Ks or 10Ks, we still show those boxes there, and we can show like dash
     numbers ... we should still be able to click on them"). One with no row of its distance
     (within 50 m, as ever; nothing worked out from a longer row) is a dash, and opens the bests
     page as the others do, everybody's board a press away there. */
  const rest = bests.filter((b) => b.key !== "raceday");
  for (const [key, label] of [
    ["fastest5000", "Fastest 5K"],
    ["fastest10000", "Fastest 10K"],
  ] as const) {
    if (!rest.some((b) => b.key === key)) rest.splice(key === "fastest5000" ? 0 : Math.min(1, rest.length), 0, { key, label, value: "-", sub: "No row this long yet", place: null });
  }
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
    } else figure = "-:--";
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
/* THE DRAG LINE IS A DOOR (owner, 2026-12-02: "I don't like how the drag factor like opens up a
 * larger box. I think it should instead take you to a page, kind of like an FAQ or a term ...
 * this is a telemetry analysis page ... when you click on the drag factor, it'll pull you to the
 * telemetry page for drag factor"). The line on the stats says the drag and the range; a press
 * opens DragFactorScreen. */
export function DragLine({ num, onOpen }: { num: number; onOpen?: () => void }) {
  const path = `/api/row100k/app/telemetry-log?num=${num}`;
  const { data } = useLoad(() => readLog(path), [path], path);
  const d = dragOf(data?.pieces ?? []);
  if (!d) return null;
  const say = d.usual > DRAG_HI ? "Lower it: a higher drag is a heavier stroke, not more work." : d.usual < DRAG_LO ? "A little higher gives the legs more to push on." : "You are in it. Higher is only a heavier stroke.";
  return (
    <Pressable
      accessibilityRole={onOpen ? "link" : undefined}
      accessibilityLabel={`Drag factor: usually ${d.usual}. Recommended ${DRAG_LO} to ${DRAG_HI}. ${say}${onOpen ? " Open the drag factor page" : ""}`}
      disabled={!onOpen}
      onPress={onOpen}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 10, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, paddingHorizontal: 14, paddingVertical: 11, opacity: pressed ? 0.6 : 1 })}
    >
      <View>
        <Text numberOfLines={1} style={mono(9.5, true, C.gray, 0.12)}>Drag factor</Text>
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
      {onOpen ? <Text style={{ fontFamily: F.bold, fontSize: 22, color: C.gray }}>›</Text> : null}
    </Pressable>
  );
}

/* Their most rowed distance, its rows in bands of drag: how many, the average split, the best. */
const BANDS: { label: string; lo: number; hi: number }[] = [
  { label: "Under 110", lo: 0, hi: 110 },
  { label: "110–119", lo: 110, hi: 120 },
  { label: "120–130", lo: 120, hi: 131 },
  { label: "131–140", lo: 131, hi: 141 },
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

/* THE SCALE: drag from 80 to 180, the three zones under it (too light, the range, too heavy)
 * and two marks over it, where they usually row and where their quickest rows were. */
function DragScale({ usual, fastest, w }: { usual: number; fastest: number | null; w: number }) {
  const lo = 80;
  const hi = 180;
  const x = (v: number) => ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * w;
  const zones: [number, number, string, string][] = [
    [lo, DRAG_LO, "TOO LIGHT", C.pale],
    [DRAG_LO, DRAG_HI, "THE RANGE", C.accent],
    [DRAG_HI, hi, "TOO HEAVY", C.pale],
  ];
  const mark = (v: number, label: string, top: boolean, color: string) => (
    <View key={label} style={{ position: "absolute", left: Math.max(0, Math.min(w - 60, x(v) - 30)), top: top ? 0 : 74, width: 60, alignItems: "center" }}>
      {top ? <Text style={mono(9, true, color, 0.08)}>{label}</Text> : null}
      {top ? <Text style={{ fontFamily: F.black, fontSize: 18, color, fontVariant: ["tabular-nums"] }}>{v}</Text> : null}
      {!top ? <Text style={{ fontFamily: F.bold, fontSize: 13, color, fontVariant: ["tabular-nums"] }}>{v}</Text> : null}
      {!top ? <Text style={mono(9, true, color, 0.08)}>{label}</Text> : null}
    </View>
  );
  if (w <= 0) return null;
  return (
    <View accessible accessibilityLabel={`You usually row at ${usual}. The range is ${DRAG_LO} to ${DRAG_HI}.${fastest ? ` Your quickest rows were at ${fastest}.` : ""}`} style={{ height: 112, marginTop: 6 }}>
      {mark(usual, "YOU", true, C.ink)}
      <View style={{ position: "absolute", top: 44, left: 0, width: w, height: 22, flexDirection: "row", borderRadius: 6, overflow: "hidden" }}>
        {zones.map(([a, b, label, color]) => (
          <View key={label} style={{ width: x(b) - x(a), height: 22, backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
            <Text numberOfLines={1} style={mono(8.5, true, color === C.accent ? "#FFFFFF" : C.gray, 0.08)}>{label}</Text>
          </View>
        ))}
      </View>
      <View style={{ position: "absolute", top: 38, left: x(usual) - 1.5, width: 3, height: 34, backgroundColor: C.ink, borderRadius: 2 }} />
      {fastest ? <View style={{ position: "absolute", top: 66, left: x(fastest) - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent }} /> : null}
      {fastest ? mark(fastest, "QUICKEST", false, C.accent) : null}
      <Text style={[mono(9, false, C.gray, 0.06), { position: "absolute", left: 0, top: 74 }]}>{lo}</Text>
      <Text style={[mono(9, false, C.gray, 0.06), { position: "absolute", right: 0, top: 74 }]}>{hi}</Text>
    </View>
  );
}

/* TELEMETRY · DRAG FACTOR, a page of its own (owner, 2026-12-02: "an opening paragraph section
 * for like what happens when your damper is too high, or what happens when your damper is too
 * small, and why you want to pick a drag factor that's right for you ... when possible, show with
 * graphs and highlighted numbers over text"). The scale with their drag on it first; too light
 * and too heavy side by side; what it means for them; their most rowed distance by drag as bars;
 * then what the drag is and how to set it. Read from the rower's own recordings. */
export function DragFactorScreen({ num }: { num: number }) {
  const path = `/api/row100k/app/telemetry-log?num=${num}`;
  const { data, error, reload } = useLoad(() => readLog(path), [path], path);
  const [w, setW] = useState(0);
  if (!data) return <Waiting error={error} onRetry={reload} />;
  const d = dragOf(data.pieces ?? []);
  const own = dragRows(data.pieces ?? []);
  const para = { fontFamily: F.sans, fontSize: 15, lineHeight: 22, color: C.soft, marginTop: 6 };
  const yours = !d
    ? "Row a piece with the monitor connected and your drag shows here."
    : d.usual > DRAG_HI
      ? `You usually row at ${d.usual}, above the range. Each stroke is heavier than it needs to be: the same split costs your back and legs more, and your rate drops. Close the damper a notch or two and hold the same split at a slightly quicker rate.`
      : d.usual < DRAG_LO
        ? `You usually row at ${d.usual}, below the range. The wheel is light, so the drive is over before your legs have pushed. Open the damper a notch and feel the legs catch the wheel.`
        : `You usually row at ${d.usual}, inside the range. Keep it there, and change your split by how hard you push, not by the damper.`;
  const side = (title: string, lines: string[]) => (
    <View style={{ flex: 1, minWidth: 0, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, padding: 13 }}>
      <Text style={mono(9.5, true, C.gray, 0.12)}>{title}</Text>
      {lines.map((l) => (
        <Text key={l} style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 19, color: C.ink, marginTop: 7 }}>{l}</Text>
      ))}
    </View>
  );
  const slowest = own ? Math.max(...own.lines.map((l) => l.avg)) : 0;
  const quickest = own ? Math.min(...own.lines.map((l) => l.best)) : 0;
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 140 }}>
      <Eye left="Drag factor" right={d ? `${fmtInt(d.rows)} recorded ${d.rows === 1 ? "row" : "rows"}` : "Telemetry"} />
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
        {d ? (
          <>
            <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 46, color: C.accent, fontVariant: ["tabular-nums"] }}>
              {`${DRAG_LO}–${DRAG_HI}`}
              <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}> your range</Text>
            </Text>
            <DragScale usual={d.usual} fastest={d.fastest?.drag ?? null} w={w} />
          </>
        ) : null}
      </View>

      <Eye left="Why not damper 1, or 10?" style={{ marginTop: 18 }} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        {side("TOO LIGHT · UNDER 110", ["Quick hands, nothing to push on.", "The drive is over before your legs have done their part.", "You row a high rate to hold a split."])}
        {side("TOO HEAVY · OVER 140", ["Every stroke is a deadlift.", "Your back takes it, your rate falls, you tire sooner.", "No more meters for the same work."])}
      </View>
      <Text style={para}>The monitor already counts the extra effort of a heavier wheel, so the damper changes how a stroke feels, not how far it goes. The right drag lets your legs load the wheel at a rate you can hold. For most rowers that is 110 to 130, Concept2's own advice.</Text>

      <Eye left="For you" style={{ marginTop: 18 }} />
      <Text style={[para, { marginTop: 0, color: C.ink }]}>{yours}</Text>
      {d?.fastest ? <Text style={para}>{`Your quickest ${d.fastest.name} were rowed at about ${d.fastest.drag}.${d.fastest.drag > DRAG_HI ? " Strong rowers can go a little higher for a short sprint, but for anything long, try the same pace inside the range." : ""}`}</Text> : null}

      {own ? (
        <>
          <Eye left={`Your ${own.name} rows by drag`} right="Average split" style={{ marginTop: 18 }} />
          {own.lines.map((l) => {
            const span = Math.max(1, slowest - quickest + 4);
            const frac = 0.25 + 0.75 * ((slowest - l.avg + 2) / span);
            return (
              <View key={l.label} accessible accessibilityLabel={`${l.label}: ${l.n} ${l.n === 1 ? "row" : "rows"}, average ${fmtClock(l.avg, false)}, best ${fmtClock(l.best, false)}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 }}>
                <Text numberOfLines={1} style={{ width: 70, fontFamily: l.inRange ? F.bold : F.sans, fontSize: 13, color: l.inRange ? C.accent : C.ink }}>{l.label}</Text>
                <View style={{ flex: 1, height: 22, justifyContent: "center" }}>
                  <View style={{ width: `${Math.round(Math.min(1, frac) * 100)}%`, height: 22, borderRadius: 5, backgroundColor: l.inRange ? C.accent : C.ink, opacity: l.inRange ? 1 : 0.75, justifyContent: "center", paddingLeft: 8 }}>
                    <Text style={{ fontFamily: F.monoBold, fontSize: 12, color: "#FFFFFF" }}>{fmtClock(l.avg, false)}</Text>
                  </View>
                </View>
                <Text style={{ width: 54, textAlign: "right", fontFamily: F.mono, fontSize: 11, color: C.gray }}>{`${l.n} ${l.n === 1 ? "row" : "rows"}`}</Text>
              </View>
            );
          })}
          <Text style={[mono(9.5, false, C.gray, 0.06), { marginTop: 4 }]}>Longer bar is faster. Blue is the range.</Text>
        </>
      ) : null}

      <Eye left="What it is" style={{ marginTop: 18 }} />
      <Text style={[para, { marginTop: 0 }]}>How quickly the flywheel slows between strokes: how heavy the wheel feels. The damper sets it, and so does how dusty the fan is, so damper 5 on one machine is not damper 5 on the next. The drag factor is the true number.</Text>

      <Eye left="Setting it" style={{ marginTop: 18 }} />
      <View style={{ gap: 8 }}>
        {["On the PM5: More Options, then Display Drag Factor.", "Take a few easy strokes.", "Move the damper until the number sits in your range.", "Check it each time you change machines."].map((t, i) => (
          <View key={t} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
            <Text style={{ fontFamily: F.black, fontSize: 18, color: C.accent, width: 18 }}>{i + 1}</Text>
            <Text style={{ flex: 1, fontFamily: F.sans, fontSize: 15, lineHeight: 22, color: C.ink }}>{t}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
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
