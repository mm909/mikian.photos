import { useEffect, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { useTouch } from "../charts";
import { setSideDrag } from "../ui";
import { C, F, fmtClock, fmtInt } from "../theme";
import { Figures, MetersBlock, finishOf, fmtSplit, type Beat, type Finish, type Ink, type Now, type Piece } from "./OneRower";
import { LOOKS, setSpectateLook, useSpectateLook, type SpectateLook } from "./look";

/* SPECTATING ONE ROWER, FIVE LOOKS (owner, 2026-12-15, ROW Dev only): "Give me like 5 different looks
 * for how this page should look ... this single rower spectate page ... the idea is that we can reuse
 * this page for whenever you click on a rower that's racing or doing a specific event. Like anytime
 * we're spectating a single rower live, we would go to one of these pages."
 *
 *   1 STACKED     today's: the figures, then split, watts, rate, heart and the force curve down the page.
 *   2 TAP A STAT  "is there a view where we select these and then we get the graph?": the figures as
 *                 tiles, each with its line small; the one tapped opens its chart big under them.
 *   3 ONE CHART   one big chart first, a switch over it (split, watts, rate, heart, curve), the
 *                 figures a thin strip.
 *   4 RACE        place, the boats either side and the finish big, the graphs small; one tapped opens.
 *   5 MONITOR     the PM5's own face (time, meters, the split big, s/m), the force curve large beside
 *                 it once the phone is turned.
 *
 * In every look:
 *   LAST 500 M · ALL  ("I would say all versus 500 meters ... I feel like it should be the last 500 on
 *                 this page, but we should be able to click on it and have us view it for the whole
 *                 [piece]"): the graphs run on meters, the last 500 by default, the meters at either
 *                 end written under them ("I don't know what the x-axis, the range here is").
 *   THE AVERAGE   ("I want to see like their running average on these charts"): dashed, the average
 *                 so far at each point: for the split the piece's own (its time over its meters, the
 *                 monitor's AVG /500m), for watts, rate and heart the mean of every point held.
 *   THE CURVE, SCRUBBED  ("I can't scrub the force curve, and I want to be able to"): a finger across
 *                 the curve or the bar of peaks under it picks a stroke: that stroke's curve over the
 *                 faint others, its stroke number (in a race), clock, meters and peak. Scrubbing any
 *                 graph also picks the stroke of that moment; the finger up, all of it is live again.
 *
 * Nothing here asks the server for anything: what the screen around it already holds. */

/* A force curve kept with its moment: `t` and `m` NaN when the screen has only the curves. */
export type CurveRec = { c: number[]; t: number; m: number; n?: number };
/* Where a racer is: place, the boats either side (a name when known) and the finish against a best. */
export type Near = { name?: string; gap: string };
export type RaceBits = { place: number; of: number; ahead: Near | null; behind: Near | null; best?: { label: string; value: string } | null };

type LookProps = { now: Now; piece: Piece | null; finish?: Finish; beats: Beat[]; recs: CurveRec[]; ink: Ink; k: number; width: number; cols: number; race?: RaceBits | null; extra?: ReactNode; children?: ReactNode };

export function Spectate(p: LookProps & { look: SpectateLook }) {
  if (p.look === 2) return <TapLook {...p} />;
  if (p.look === 3) return <ChartLook {...p} />;
  if (p.look === 4) return <RaceLook {...p} />;
  if (p.look === 5) return <MonitorLook {...p} />;
  return <StackLook {...p} />;
}

/* The curves as they come, each with the clock and meters it came at; the same curve twice is kept
   once. Kept by `key` for the app's life, as the graphs' points are (OneRower.tsx useBeats), so a
   viewer who looks away and back can still scrub the strokes they saw. */
const MOST_CURVES = 240;
const keptCurves = new Map<string, CurveRec[]>();
export function useCurveLog(key: string, curve: number[] | null | undefined, t: number | undefined, m: number | undefined): CurveRec[] {
  const [list, setList] = useState<CurveRec[]>(() => keptCurves.get(key) ?? []);
  const sig = curve && curve.length > 2 ? curve.join(",") : "";
  useEffect(() => setList(keptCurves.get(key) ?? []), [key]);
  useEffect(() => {
    if (!sig || !curve || !key) return;
    const was = keptCurves.get(key) ?? [];
    const last = was[was.length - 1];
    if (last && last.c.join(",") === sig) return;
    /* A new piece starts the list again. */
    const base = last && m !== undefined && m < last.m - 50 ? [] : was.slice(-(MOST_CURVES - 1));
    const next = [...base, { c: curve, t: t ?? NaN, m: m ?? NaN }];
    keptCurves.set(key, next);
    if (keptCurves.size > 20) keptCurves.delete(keptCurves.keys().next().value as string);
    setList(next);
  }, [key, sig]);
  return list;
}

/* ---------------------------------------------------------------- the shared parts */

type StatKey = "split" | "watts" | "rate" | "heart";
const STATS: Record<StatKey, { name: string; short: string; of: (b: Beat) => number; fmt: (v: number) => string; invert?: boolean }> = {
  split: { name: "Split /500m", short: "Split", of: (b) => b.pace, fmt: (v) => fmtSplit(v) /* a call, not the value: OneRower imports this file */, invert: true },
  watts: { name: "Watts", short: "Watts", of: (b) => b.watts, fmt: (v) => fmtInt(v) },
  rate: { name: "Rate s/m", short: "Rate", of: (b) => b.spm, fmt: (v) => String(Math.round(v)) },
  heart: { name: "Heart", short: "Heart", of: (b) => b.hr, fmt: (v) => String(Math.round(v)) },
};
const nowOf = (now: Now, s: StatKey): number => (s === "split" ? (now.ended ? now.avgPace : now.pace) : s === "watts" ? (now.watts ?? 0) : s === "rate" ? (now.ended ? 0 : now.spm) : (now.hr ?? 0));
const show = (s: StatKey, v: number) => (v > 0 ? STATS[s].fmt(v) : "--");
const statsOf = (beats: Beat[]): StatKey[] => (beats.some((b) => b.hr > 0) ? ["split", "watts", "rate", "heart"] : ["split", "watts", "rate"]);

const lab = (k: number, color: string, size = 12) => ({ fontFamily: F.monoBold, fontSize: size * k, letterSpacing: 2, color, textTransform: "uppercase" as const });
const num = (size: number, color: string) => ({ fontFamily: F.black, fontSize: size, lineHeight: size * 1.12, color, fontVariant: ["tabular-nums" as const] });
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;
const webScrub = Platform.OS === "web" ? ({ touchAction: "pan-y", cursor: "crosshair" } as object) : null;

/* What every graph in a look shares: the window (the last 500 m or all of it), its meters at either
   end, and the moment under a finger (in meters), snapped to a point held. */
type Win = "500" | "all";
type Vw = { win: Win; setWin: (w: Win) => void; at: number | null; setAt: (m: number | null) => void; x0: number; x1: number; shown: Beat[]; atBeat: Beat | null; snap: (m: number) => number };
function useVw(beats: Beat[]): Vw {
  const [win, setWin] = useState<Win>("500");
  const [at, setAt] = useState<number | null>(null);
  const first = beats[0];
  const last = beats[beats.length - 1];
  let x0 = 0;
  let x1 = 500;
  if (first && last) {
    if (win === "all") {
      x0 = first.m;
      x1 = Math.max(first.m + 100, last.m);
    } else {
      /* Filling from the left until there are 500 m, then running across. */
      x0 = Math.max(first.m, last.m - 500);
      x1 = x0 + 500;
    }
  }
  const shown = beats.filter((b) => b.m >= x0);
  let atBeat: Beat | null = null;
  if (at !== null && shown.length) {
    atBeat = shown[0];
    for (const b of shown) if (Math.abs(b.m - at) < Math.abs(atBeat.m - at)) atBeat = b;
  }
  const snap = (m: number) => {
    let best = m;
    let d = Infinity;
    for (const b of shown) if (Math.abs(b.m - m) < d) ((d = Math.abs(b.m - m)), (best = b.m));
    return best;
  };
  return { win, setWin, at, setAt, x0, x1, shown, atBeat, snap };
}

/* A finger on a graph, as the live graphs read one (OneRower.tsx Lane): a mouse at once, a finger
   after a breath so a page scrolled past does not flash a hairline; once up, the page holds still. */
function useScrub(onX: (px: number) => void, onUp: () => void) {
  const fx = useRef(onX);
  fx.current = onX;
  const fu = useRef(onUp);
  fu.current = onUp;
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef({ on: false, x: 0 });
  const stop = () => {
    if (wait.current) clearTimeout(wait.current);
    wait.current = null;
    if (held.current.on) setSideDrag(false);
    held.current.on = false;
  };
  const go = (px: number) => {
    if (!held.current.on) setSideDrag(true);
    held.current.on = true;
    fx.current(px);
  };
  useEffect(() => () => stop(), []);
  return useTouch({
    live: () => true,
    down: (t) => {
      stop();
      held.current.x = t.x;
      if (t.mouse) return go(t.x);
      wait.current = setTimeout(() => go(held.current.x), 90);
    },
    move: (t) => {
      held.current.x = t.x;
      if (t.taken || held.current.on) go(t.x);
    },
    hold: () => held.current.on,
    up: () => {
      stop();
      fu.current();
    },
    cancel: () => {
      stop();
      fu.current();
    },
  });
}

/* The points a graph draws in the window, and the average so far at each. */
function series(beats: Beat[], s: StatKey, x0: number): { pts: number[][]; avg: number[][] } {
  const of = STATS[s].of;
  const pts: number[][] = [];
  const avg: number[][] = [];
  let sum = 0;
  let n = 0;
  for (const b of beats) {
    const v = of(b);
    if (!(v > 0)) continue;
    let a: number;
    if (s === "split") a = b.m > 0 && b.t > 0 ? (b.t / b.m) * 500 : v;
    else {
      sum += v;
      n++;
      a = sum / n;
    }
    if (b.m >= x0) {
      pts.push([b.m, v]);
      avg.push([b.m, a]);
    }
  }
  return { pts, avg };
}

function smooth(xy: number[][]): string {
  if (xy.length < 2) return "";
  let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
  for (let i = 1; i < xy.length - 1; i++) {
    const mx = (xy[i][0] + xy[i + 1][0]) / 2;
    const my = (xy[i][1] + xy[i + 1][1]) / 2;
    d += ` Q${xy[i][0].toFixed(1)},${xy[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
  }
  const e = xy[xy.length - 1];
  return `${d} L${e[0].toFixed(1)},${e[1].toFixed(1)}`;
}

/* LAST 500 M · ALL. */
function WinSwitch({ v, ink, k }: { v: Vw; ink: Ink; k: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 6 * k }}>
      {(["500", "all"] as const).map((x) => {
        const on = v.win === x;
        return (
          <Pressable key={x} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => v.setWin(x)} hitSlop={8} style={{ paddingHorizontal: 8 * k, paddingVertical: 3 * k, borderRadius: 4 * k, borderWidth: 1, borderColor: on ? ink.ink : ink.line, backgroundColor: on ? ink.ink : "transparent" }}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 10 * k, letterSpacing: 1.2, color: on ? ink.bg : ink.gray }}>{x === "500" ? "LAST 500 M" : "ALL"}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* The rule over a set of graphs: the moment under the finger at the left, the window at the right. */
function GraphHead({ v, ink, k, title }: { v: Vw; ink: Ink; k: number; title?: string }) {
  const b = v.atBeat;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", borderTopWidth: 2, borderColor: ink.ink, paddingTop: 10 * k, minHeight: 34 * k }}>
      <View style={{ flex: 1 }}>
        {b ? (
          <Text style={num(20 * k, ink.ink)}>
            {fmtClock(b.t, false)}
            <Text style={lab(k, ink.gray, 11)}>{`  ${fmtInt(b.m)} m`}</Text>
          </Text>
        ) : title ? (
          <Text style={lab(k, ink.gray)}>{title}</Text>
        ) : null}
      </View>
      <WinSwitch v={v} ink={ink} k={k} />
    </View>
  );
}

/* One graph over the meters: the line, smoothed, a faint fill; the average so far dashed; the
   newest point in the accent; a hairline and a dot at the moment under the finger. `spark` is the
   small one: no labels, nothing to touch. */
function Chart({ beats, s, now, v, w, h, k, ink, spark, big, axis, head = true }: { beats: Beat[]; s: StatKey; now: Now; v: Vw; w: number; h: number; k: number; ink: Ink; spark?: boolean; big?: boolean; axis?: boolean; head?: boolean }) {
  const S = STATS[s];
  const { pts, avg } = series(beats, s, v.x0);
  const L = spark ? 2 : 34 * k;
  const pw = Math.max(10, w - L - (spark ? 4 : 8 * k));
  const touch = useScrub(
    (px) => v.setAt(v.snap(v.x0 + ((Math.max(L, Math.min(L + pw, px)) - L) / pw) * (v.x1 - v.x0))),
    () => v.setAt(null),
  );
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of [...pts, ...avg]) {
    lo = Math.min(lo, p[1]);
    hi = Math.max(hi, p[1]);
  }
  if (pts.length) {
    const least = Math.max(Math.abs(hi) * 0.1, 1);
    if (hi - lo < least) {
      const mid = (hi + lo) / 2;
      hi = mid + least / 2;
      lo = mid - least / 2;
    }
    const pad = (hi - lo) * 0.12;
    lo -= pad;
    hi += pad;
  }
  const x = (m: number) => L + ((Math.min(v.x1, Math.max(v.x0, m)) - v.x0) / Math.max(1, v.x1 - v.x0)) * pw;
  const y = (val: number) => {
    const u = (val - lo) / (hi - lo);
    return 3 + (S.invert ? u : 1 - u) * (h - 6);
  };
  const xy = pts.map((p) => [x(p[0]), y(p[1])]);
  const d = smooth(xy);
  const ad = avg.length > 1 ? avg.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ") : "";
  const tip = xy[xy.length - 1];
  const ai = v.atBeat ? pts.findIndex((p) => p[0] === v.atBeat!.m) : -1;
  const value = v.atBeat ? show(s, S.of(v.atBeat)) : show(s, nowOf(now, s));
  const avgNow = ai >= 0 ? avg[ai][1] : avg.length ? avg[avg.length - 1][1] : 0;
  const size = big ? 40 * k : 20 * k;
  return (
    <View style={{ marginTop: spark || !head ? 0 : 12 * k }}>
      {spark || !head ? null : (
        <View style={{ flexDirection: "row", alignItems: "baseline" }}>
          <Text style={[lab(k, ink.gray), { flex: 1 }]}>{S.name}</Text>
          {avgNow > 0 ? <Text style={[lab(k, ink.gray, 10), { marginRight: 10 * k, letterSpacing: 1 }]}>{`avg ${show(s, avgNow)}`}</Text> : null}
          <Text style={num(size, ink.ink)}>{value}</Text>
        </View>
      )}
      <View {...(spark ? {} : touch.pan)} collapsable={false} style={{ width: w, height: h, marginTop: spark || !head ? 0 : 4 * k }}>
        <Svg width={w} height={h}>
          <Line x1={L} y1={h - 0.5} x2={w} y2={h - 0.5} stroke={ink.line} strokeWidth={1} />
          {pts.length && !spark ? <SvgText x={0} y={10 * k} fill={ink.gray} fontSize={9 * k} fontFamily={F.mono}>{S.fmt(S.invert ? lo : hi)}</SvgText> : null}
          {pts.length && !spark ? <SvgText x={0} y={h - 2} fill={ink.gray} fontSize={9 * k} fontFamily={F.mono}>{S.fmt(S.invert ? hi : lo)}</SvgText> : null}
          {d ? <Path d={`${d} L${tip[0].toFixed(1)},${h} L${xy[0][0].toFixed(1)},${h} Z`} fill={ink.ink} fillOpacity={0.06} stroke="none" /> : null}
          {ad ? <Path d={ad} fill="none" stroke={ink.gray} strokeWidth={(spark ? 1 : 1.5) * k} strokeDasharray={spark ? "3 3" : "5 4"} /> : null}
          {d ? <Path d={d} fill="none" stroke={ink.ink} strokeWidth={(spark ? 1.5 : 2) * k} strokeLinejoin="round" strokeLinecap="round" /> : null}
          {v.atBeat ? <Line x1={x(v.atBeat.m)} y1={0} x2={x(v.atBeat.m)} y2={h} stroke={ink.ink} strokeWidth={1} strokeDasharray="2 3" /> : null}
          {ai >= 0 ? <Circle cx={xy[ai][0]} cy={xy[ai][1]} r={(spark ? 2.5 : 4) * k} fill={ink.ink} /> : null}
          {tip ? <Circle cx={tip[0]} cy={tip[1]} r={(spark ? 2.5 : 4) * k} fill={ink.accent} /> : null}
        </Svg>
        {spark ? null : <View {...touch.surface} collapsable={false} accessibilityLabel={`${S.name}. Drag across to read a moment.`} style={[{ position: "absolute", left: 0, top: 0, width: w, height: h }, webScrub]} />}
      </View>
      {axis && !spark ? <Axis v={v} ink={ink} k={k} left={L} /> : null}
    </View>
  );
}

/* The meters at either end of the window. */
function Axis({ v, ink, k, left = 0 }: { v: Vw; ink: Ink; k: number; left?: number }) {
  return (
    <View style={{ flexDirection: "row", paddingLeft: left, marginTop: 3 * k }}>
      <Text style={{ fontFamily: F.mono, fontSize: 10 * k, color: ink.gray, flex: 1 }}>{`${fmtInt(v.x0)} m`}</Text>
      <Text style={{ fontFamily: F.mono, fontSize: 10 * k, color: ink.gray }}>{`${fmtInt(v.x1)} m`}</Text>
    </View>
  );
}

/* THE FORCE CURVE, SCRUBBED: the stroke picked bold in the accent over the faint others in the
   window; under it a bar for each stroke, as tall as its peak, the one picked in the accent. A finger
   across either picks a stroke; a finger on a graph picks the stroke of that moment. */
function CurvePanel({ recs, v, w, h, k, ink, head = true, rail = true, big }: { recs: CurveRec[]; v: Vw; w: number; h: number; k: number; ink: Ink; head?: boolean; rail?: boolean; big?: boolean }) {
  const [li, setLi] = useState<number | null>(null);
  const inWin = recs.filter((r) => !(r.m >= 0) || r.m >= v.x0);
  const list = inWin.length ? inWin : recs.slice(-6);
  const timed = list.some((r) => r.m >= 0);
  const touch = useScrub(
    (px) => {
      if (!list.length) return;
      const i = Math.round(Math.max(0, Math.min(1, px / Math.max(1, w))) * (list.length - 1));
      if (timed && list[i].m >= 0) {
        setLi(i);
        v.setAt(list[i].m);
      } else setLi(i);
    },
    () => {
      setLi(null);
      v.setAt(null);
    },
  );
  if (!list.length) return null;
  let sel = list.length - 1;
  if (li !== null) sel = Math.min(list.length - 1, li);
  else if (v.at !== null && timed) {
    let d = Infinity;
    list.forEach((r, i) => {
      if (r.m >= 0 && Math.abs(r.m - v.at!) < d) ((d = Math.abs(r.m - v.at!)), (sel = i));
    });
  }
  const cur = list[sel];
  let top = 1;
  for (const r of list) for (const x of r.c) top = Math.max(top, x);
  const peak = Math.max(...cur.c);
  const line = (c: number[]) => c.map((val, i) => `${((i / Math.max(1, c.length - 1)) * w).toFixed(1)},${(h - (val / top) * (h - 6)).toFixed(1)}`).join(" ");
  const faint = list.slice(-30).filter((r) => r !== cur);
  const railH = 26 * k;
  const bw = w / list.length;
  const what = [cur.n ? `Stroke ${cur.n}` : "", cur.t >= 0 ? fmtClock(cur.t, false) : "", cur.m >= 0 ? `${fmtInt(cur.m)} m` : ""].filter(Boolean).join(" · ");
  return (
    <View style={{ marginTop: head ? 16 * k : 0 }}>
      {head ? (
        <View style={{ flexDirection: "row", alignItems: "baseline", marginBottom: 2 * k }}>
          <Text style={[lab(k, ink.gray), { flex: 1 }]}>Force curve</Text>
          <Text style={num((big ? 40 : 20) * k, ink.ink)}>{String(peak)}</Text>
          <Text style={[lab(k * 0.8, ink.gray), { marginLeft: 4 * k }]}>lbf peak</Text>
        </View>
      ) : null}
      <Text style={[lab(k, li !== null || v.at !== null ? ink.ink : ink.gray, 10), { letterSpacing: 1, marginBottom: 4 * k }]}>{what || `${list.length} strokes`}</Text>
      <View {...touch.pan} collapsable={false} style={{ width: w }}>
        <Svg width={w} height={h}>
          <Line x1={0} y1={h - 0.5} x2={w} y2={h - 0.5} stroke={ink.line} strokeWidth={1} />
          {faint.map((r, i) => (
            <Polyline key={i} points={line(r.c)} fill="none" stroke={ink.ink} strokeOpacity={0.1} strokeWidth={1.5} strokeLinejoin="round" />
          ))}
          <Path d={`M0,${h} L${line(cur.c).replace(/ /g, " L")} L${w},${h} Z`} fill={ink.accent} fillOpacity={0.1} stroke="none" />
          <Polyline points={line(cur.c)} fill="none" stroke={ink.accent} strokeWidth={3 * k} strokeLinejoin="round" strokeLinecap="round" />
        </Svg>
        {rail && list.length > 1 ? (
          <Svg width={w} height={railH} style={{ marginTop: 6 * k }}>
            {list.map((r, i) => {
              const p = Math.max(...r.c);
              const bh = Math.max(2, (p / top) * railH);
              return <Rect key={i} x={i * bw + bw * 0.15} y={railH - bh} width={Math.max(1, bw * 0.7)} height={bh} fill={i === sel ? ink.accent : ink.ink} fillOpacity={i === sel ? 1 : 0.22} />;
            })}
          </Svg>
        ) : null}
        <View {...touch.surface} collapsable={false} accessibilityLabel="Force curve. Drag across to pick a stroke." style={[{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }, webScrub]} />
      </View>
    </View>
  );
}

/* The latest curve, small. */
function MiniCurve({ c, w, h, color }: { c: number[]; w: number; h: number; color: string }) {
  const top = Math.max(1, ...c);
  return (
    <Svg width={w} height={h}>
      <Polyline points={c.map((val, i) => `${((i / Math.max(1, c.length - 1)) * w).toFixed(1)},${(h - (val / top) * (h - 3)).toFixed(1)}`).join(" ")} fill="none" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

/* A figure: its name small over it big. `flex` 0: as wide as it is. */
function Fig({ name, value, size, ink, k, flex = 1, align }: { name: string; value: string; size: number; ink: Ink; k: number; flex?: number; align?: "flex-end" }) {
  return (
    <View style={[flex ? { flex } : { flexShrink: 0 }, { alignItems: align }]}>
      <Text numberOfLines={1} style={lab(k, ink.gray, 11)}>{name}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={num(size, ink.ink)}>{value}</Text>
    </View>
  );
}

const splitNow = (now: Now) => fmtSplit(now.ended ? now.avgPace : now.pace);
const rateNow = (now: Now) => (now.spm > 0 && !now.ended ? String(now.spm) : "--");
const wattsNow = (now: Now) => (now.watts !== null && now.watts > 0 ? fmtInt(now.watts) : "--");
const hasHr = (now: Now) => now.hr !== null && now.hr > 0;

/* The piece's bar, thicker or thinner. */
function Bar({ now, piece, ink, k, h = 8 }: { now: Now; piece: Piece | null; ink: Ink; k: number; h?: number }) {
  const through = piece && piece.meters > 0 ? now.m / piece.meters : piece && piece.seconds > 0 ? now.t / piece.seconds : null;
  if (through === null) return null;
  return (
    <View style={{ height: h * k, borderRadius: (h / 2) * k, backgroundColor: ink.pale, overflow: "hidden", marginTop: 6 * k }}>
      <View style={{ width: `${Math.round(Math.min(1, through) * 1000) / 10}%`, height: "100%", backgroundColor: ink.accent }} />
    </View>
  );
}

const estOf = (p: LookProps): Finish => (p.finish === undefined ? finishOf(p.piece, p.now) : p.finish);

/* ---------------------------------------------------------------- 1 STACKED (today's) */

function StackLook(p: LookProps) {
  const { now, beats, recs, ink, k, width } = p;
  const v = useVw(beats);
  const lw = width - 36 * k;
  const stats = statsOf(beats);
  const hs: Record<StatKey, number> = { split: 110, watts: 90, rate: 76, heart: 76 };
  return (
    <View>
      <Figures now={now} piece={p.piece} finish={p.finish} ink={ink} k={k} room={width} cols={p.cols} />
      {p.extra}
      {beats.length || recs.length ? (
        <View style={{ paddingHorizontal: 18 * k, paddingTop: 14 * k }}>
          {beats.length ? <GraphHead v={v} ink={ink} k={k} /> : null}
          {beats.length ? stats.map((s, i) => <Chart key={s} beats={beats} s={s} now={now} v={v} w={lw} h={hs[s] * k} k={k} ink={ink} axis={i === stats.length - 1} />) : null}
          <CurvePanel recs={recs} v={v} w={lw} h={150 * k} k={k} ink={ink} />
        </View>
      ) : null}
      {p.children}
    </View>
  );
}

/* ---------------------------------------------------------------- 2 TAP A STAT */

type Pick = StatKey | "curve";
function TapLook(p: LookProps) {
  const { now, beats, recs, ink, k, width } = p;
  const v = useVw(beats);
  const [pick, setPick] = useState<Pick>("split");
  const lw = width - 36 * k;
  /* Three across on a phone, five on an iPad: the tiles are short so the chart is on the first screen. */
  const cols = width >= 700 ? 5 : 3;
  const gap = 8 * k;
  const tileW = (lw - gap * (cols - 1)) / cols;
  const b = v.atBeat;
  const latest = recs[recs.length - 1];
  const tiles: { key: string; name: string; value: string; pick?: Pick }[] = [
    ...statsOf(beats).map((s) => ({ key: s, name: STATS[s].name, value: b ? show(s, STATS[s].of(b)) : show(s, nowOf(now, s)), pick: s as Pick })),
    ...(statsOf(beats).includes("heart") || !hasHr(now) ? [] : [{ key: "heart", name: "Heart", value: String(now.hr) }]),
    ...(latest ? [{ key: "curve", name: "Peak", value: String(Math.max(...latest.c)), pick: "curve" as Pick }] : []),
  ];
  const size = Math.min(36 * k, tileW / 3.3);
  const sw = tileW - 18 * k;
  return (
    <View>
      <MetersBlock now={now} piece={p.piece} est={estOf(p)} ink={ink} k={k} room={width} size={64 * k} />
      <View style={{ flexDirection: "row", paddingHorizontal: 18 * k, paddingTop: 8 * k }}>
        <Fig name="Time" value={fmtClock(b ? b.t : now.t, false)} size={24 * k} ink={ink} k={k} />
        <Fig name="Avg /500m" value={fmtSplit(b && b.m > 0 ? (b.t / b.m) * 500 : now.avgPace)} size={24 * k} ink={ink} k={k} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap, paddingHorizontal: 18 * k, paddingTop: 14 * k }}>
        {tiles.map((t) => {
          const on = t.pick !== undefined && t.pick === pick;
          const tink: Ink = on ? { ...ink, bg: ink.ink, ink: ink.bg, gray: ink.bg, line: ink.bg } : ink;
          const body = (
            <>
              <Text numberOfLines={1} style={lab(k, tink.gray, 10)}>{t.name}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={num(size, tink.ink)}>{t.value}</Text>
              {t.pick === "curve" && latest ? (
                <MiniCurve c={latest.c} w={sw} h={24 * k} color={on ? tink.ink : ink.accent} />
              ) : t.pick && t.pick !== "curve" && beats.length > 1 ? (
                <Chart beats={beats} s={t.pick} now={now} v={v} w={sw} h={24 * k} k={k} ink={tink} spark />
              ) : (
                <View style={{ height: 24 * k }} />
              )}
            </>
          );
          const box = { width: tileW, borderRadius: 10 * k, borderWidth: 1.5, borderColor: on ? ink.ink : ink.line, backgroundColor: on ? ink.ink : "transparent", padding: 8 * k };
          return t.pick ? (
            <Pressable key={t.key} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${t.name} chart`} onPress={() => setPick(t.pick!)} style={({ pressed }) => [box, { opacity: pressed ? 0.7 : 1 }]}>
              {body}
            </Pressable>
          ) : (
            <View key={t.key} style={box}>
              {body}
            </View>
          );
        })}
      </View>
      <View style={{ paddingHorizontal: 18 * k, paddingTop: 18 * k }}>
        <GraphHead v={v} ink={ink} k={k} />
        {pick === "curve" ? (
          <CurvePanel recs={recs} v={v} w={lw} h={240 * k} k={k} ink={ink} big />
        ) : beats.length ? (
          <Chart beats={beats} s={pick} now={now} v={v} w={lw} h={240 * k} k={k} ink={ink} big axis />
        ) : null}
      </View>
      {/* What the screen around it adds (a race's best and the boats either side) under the chart. */}
      {p.extra}
      {p.children}
    </View>
  );
}

/* ---------------------------------------------------------------- 3 ONE CHART */

function ChartLook(p: LookProps) {
  const { now, beats, recs, ink, k, width } = p;
  const v = useVw(beats);
  const [pick, setPick] = useState<Pick>("split");
  const lw = width - 36 * k;
  const est = estOf(p);
  const picks: Pick[] = [...statsOf(beats), ...(recs.length ? (["curve"] as Pick[]) : [])];
  const name = (x: Pick) => (x === "curve" ? "Curve" : STATS[x].short);
  const b = v.atBeat;
  return (
    <View>
      {/* The thin strip: meters, the piece, the finish. */}
      <View style={{ paddingHorizontal: 18 * k, paddingTop: 6 * k }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
          <Fig name={p.piece ? `Meters · ${p.piece.words}` : "Meters"} value={fmtInt(Math.floor(now.m))} size={28 * k} ink={ink} k={k} />
          <Fig name="Time" value={fmtClock(now.t, false)} size={28 * k} ink={ink} k={k} />
          {est ? <Fig name={est.label} value={est.value} size={28 * k} ink={ink} k={k} align="flex-end" /> : null}
        </View>
        <Bar now={now} piece={p.piece} ink={ink} k={k} h={6} />
      </View>
      <View style={{ paddingHorizontal: 18 * k, paddingTop: 16 * k }}>
        <View style={{ flexDirection: "row", gap: 6 * k, marginBottom: 6 * k }}>
          {picks.map((x) => {
            const on = x === pick;
            return (
              <Pressable key={x} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setPick(x)} style={{ flex: 1, alignItems: "center", paddingVertical: 8 * k, borderRadius: 6 * k, borderWidth: 1.5, borderColor: on ? ink.ink : ink.line, backgroundColor: on ? ink.ink : "transparent" }}>
                <Text style={{ fontFamily: F.monoBold, fontSize: 11 * k, letterSpacing: 1.2, color: on ? ink.bg : ink.gray }}>{name(x).toUpperCase()}</Text>
              </Pressable>
            );
          })}
        </View>
        <GraphHead v={v} ink={ink} k={k} />
        {pick === "curve" ? (
          <CurvePanel recs={recs} v={v} w={lw} h={300 * k} k={k} ink={ink} big />
        ) : beats.length ? (
          <Chart beats={beats} s={pick} now={now} v={v} w={lw} h={300 * k} k={k} ink={ink} big axis />
        ) : null}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 18 * k, paddingTop: 16 * k, rowGap: 10 * k }}>
        {[
          ["Split", b ? show("split", b.pace) : splitNow(now)],
          ["Rate", b ? show("rate", b.spm) : rateNow(now)],
          ["Watts", b ? show("watts", b.watts) : wattsNow(now)],
          ["Avg /500m", fmtSplit(now.avgPace)],
          ...(hasHr(now) ? [["Heart", b ? show("heart", b.hr) : String(now.hr)]] : []),
        ].map(([n, val]) => (
          <View key={n} style={{ width: "33.3%" }}>
            <Fig name={n} value={val} size={26 * k} ink={ink} k={k} />
          </View>
        ))}
      </View>
      {p.extra}
      {p.children}
    </View>
  );
}

/* ---------------------------------------------------------------- 4 RACE */

function RaceLook(p: LookProps) {
  const { now, beats, recs, ink, k, width, race } = p;
  const v = useVw(beats);
  const [open, setOpen] = useState<Pick | null>(null);
  const lw = width - 36 * k;
  const est = estOf(p);
  const picks: Pick[] = [...statsOf(beats), ...(recs.length ? (["curve"] as Pick[]) : [])];
  const gap = 8 * k;
  const cw = (lw - gap * (picks.length - 1)) / picks.length;
  const near = (n: Near | null, side: string) => (
    <View style={{ flex: 1, borderWidth: 1.5, borderColor: ink.line, borderRadius: 10 * k, padding: 10 * k }}>
      <Text style={lab(k, ink.gray, 10)}>{side}</Text>
      {n ? (
        <>
          {n.name ? <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15 * k, color: ink.ink, marginTop: 2 * k }}>{n.name}</Text> : null}
          <Text numberOfLines={1} style={num(18 * k, ink.ink)}>{n.gap}</Text>
        </>
      ) : (
        <Text style={num(22 * k, ink.gray)}>--</Text>
      )}
    </View>
  );
  const latest = recs[recs.length - 1];
  const pc = p.piece;
  const toGo = pc && pc.meters > 0 ? `${fmtInt(Math.max(0, pc.meters - now.m))} m` : pc && pc.seconds > 0 ? fmtClock(Math.max(0, pc.seconds - now.t), false) : "";
  return (
    <View>
      <View style={{ paddingHorizontal: 18 * k, paddingTop: 6 * k }}>
        {race ? (
          <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}>
              <Text style={lab(k, ink.gray)}>Place</Text>
              <Text style={num((race.place >= 100 ? 64 : 84) * k, ink.ink)}>
                {race.place}
                <Text style={{ fontFamily: F.black, fontSize: 32 * k, color: ink.ink }}>{ord(race.place).slice(-2)}</Text>
                <Text style={{ fontFamily: F.mono, fontSize: 18 * k, color: ink.gray }}>{` / ${race.of}`}</Text>
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              {est ? <Fig name={est.label} value={est.value} size={38 * k} ink={ink} k={k} flex={0} align="flex-end" /> : null}
              {race.best ? <Text style={[lab(k, ink.gray, 10), { letterSpacing: 1, marginTop: 2 * k }]}>{`${race.best.value} ${race.best.label}`}</Text> : null}
            </View>
          </View>
        ) : (
          /* Alone, the race is the clock: the finish big, what is left beside it. */
          <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
            {est ? <Fig name={est.label} value={est.value} size={72 * k} ink={ink} k={k} /> : <Fig name={p.piece ? p.piece.words : "Meters"} value={fmtInt(Math.floor(now.m))} size={72 * k} ink={ink} k={k} />}
            {toGo ? <Fig name="To go" value={toGo} size={30 * k} ink={ink} k={k} flex={0} align="flex-end" /> : null}
          </View>
        )}
        {race ? (
          <View style={{ flexDirection: "row", gap: 8 * k, marginTop: 10 * k }}>
            {near(race.ahead, "Ahead")}
            {near(race.behind, "Behind")}
          </View>
        ) : null}
        <View style={{ flexDirection: "row", marginTop: 12 * k }}>
          <Text style={[lab(k, ink.gray, 11), { flex: 1 }]}>{`${fmtInt(Math.floor(now.m))} m${p.piece && p.piece.meters > 0 ? ` of ${fmtInt(p.piece.meters)}` : ""}`}</Text>
          <Text style={lab(k, ink.gray, 11)}>{fmtClock(now.t, false)}</Text>
        </View>
        <Bar now={now} piece={p.piece} ink={ink} k={k} h={14} />
        <View style={{ flexDirection: "row", marginTop: 12 * k }}>
          <Fig name="Split" value={splitNow(now)} size={34 * k} ink={ink} k={k} />
          <Fig name="Rate" value={rateNow(now)} size={34 * k} ink={ink} k={k} />
          <Fig name="Watts" value={wattsNow(now)} size={34 * k} ink={ink} k={k} />
        </View>
      </View>
      {race ? null : p.extra}
      {/* The graphs small; one tapped opens big under them. */}
      <View style={{ flexDirection: "row", gap, paddingHorizontal: 18 * k, paddingTop: 16 * k }}>
        {picks.map((x) => {
          const on = open === x;
          return (
            <Pressable key={x} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${x} chart`} onPress={() => setOpen(on ? null : x)} style={{ width: cw, borderRadius: 8 * k, borderWidth: 1.5, borderColor: on ? ink.ink : ink.line, padding: 6 * k }}>
              <Text numberOfLines={1} style={lab(k, on ? ink.ink : ink.gray, 9)}>{x === "curve" ? "Curve" : STATS[x].short}</Text>
              {x === "curve" ? (
                latest ? <MiniCurve c={latest.c} w={cw - 14 * k} h={30 * k} color={ink.accent} /> : null
              ) : beats.length > 1 ? (
                <Chart beats={beats} s={x} now={now} v={v} w={cw - 14 * k} h={30 * k} k={k} ink={ink} spark />
              ) : (
                <View style={{ height: 30 * k }} />
              )}
            </Pressable>
          );
        })}
      </View>
      {open ? (
        <View style={{ paddingHorizontal: 18 * k, paddingTop: 14 * k }}>
          <GraphHead v={v} ink={ink} k={k} />
          {open === "curve" ? <CurvePanel recs={recs} v={v} w={lw} h={200 * k} k={k} ink={ink} big /> : <Chart beats={beats} s={open} now={now} v={v} w={lw} h={200 * k} k={k} ink={ink} big axis />}
        </View>
      ) : null}
      {p.children}
    </View>
  );
}

/* ---------------------------------------------------------------- 5 MONITOR */

function MonitorLook(p: LookProps) {
  const { now, beats, recs, ink, k, width } = p;
  const v = useVw(beats);
  const side = width >= 680;
  const lw = width - 36 * k;
  const panelW = side ? lw * 0.48 : lw;
  const curveW = side ? lw - panelW - 18 * k : lw;
  const est = estOf(p);
  const b = v.atBeat;
  const cell = (name: string, value: string, size: number, flex = 1, last = false) => (
    <View style={{ flex, paddingHorizontal: 10 * k, paddingVertical: 8 * k, borderRightWidth: last ? 0 : 2, borderColor: ink.ink }}>
      <Text numberOfLines={1} style={lab(k, ink.gray, 10)}>{name}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={num(size, ink.ink)}>{value}</Text>
    </View>
  );
  const big = Math.min(76 * k, (panelW * 0.62) / 3.3);
  const panel = (
    <View style={{ width: panelW, borderWidth: 2, borderColor: ink.ink, borderRadius: 12 * k, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", borderBottomWidth: 2, borderColor: ink.ink }}>
        {cell("Time", fmtClock(b ? b.t : now.t, false), 30 * k)}
        {cell(p.piece ? `Meters · ${p.piece.words}` : "Meters", fmtInt(Math.floor(b ? b.m : now.m)), 30 * k, 1, true)}
      </View>
      <View style={{ flexDirection: "row", borderBottomWidth: 2, borderColor: ink.ink }}>
        {cell("/500m", b ? show("split", b.pace) : splitNow(now), big, 1.9)}
        {cell("s/m", b ? show("rate", b.spm) : rateNow(now), big * 0.62, 1, true)}
      </View>
      <View style={{ flexDirection: "row" }}>
        {cell("Avg", fmtSplit(b && b.m > 0 ? (b.t / b.m) * 500 : now.avgPace), 22 * k)}
        {cell("Watts", b ? show("watts", b.watts) : wattsNow(now), 22 * k)}
        {hasHr(now) ? cell("Heart", b ? show("heart", b.hr) : String(now.hr), 22 * k, 1, !est) : null}
        {est ? cell(est.label, est.value, 22 * k, 1.2, true) : null}
      </View>
    </View>
  );
  const curve = <CurvePanel recs={recs} v={v} w={curveW} h={(side ? 190 : 230) * k} k={k} ink={ink} big head />;
  return (
    <View>
      <View style={{ paddingHorizontal: 18 * k, paddingTop: 8 * k }}>
        {side ? (
          <View style={{ flexDirection: "row", gap: 18 * k, alignItems: "flex-start" }}>
            {panel}
            <View style={{ width: curveW, marginTop: -16 * k }}>{recs.length ? curve : null}</View>
          </View>
        ) : (
          <>
            {panel}
            {recs.length ? curve : null}
          </>
        )}
      </View>
      {p.extra}
      {beats.length ? (
        <View style={{ paddingHorizontal: 18 * k, paddingTop: 16 * k }}>
          <GraphHead v={v} ink={ink} k={k} title="Pace" />
          <Chart beats={beats} s="split" now={now} v={v} w={lw} h={110 * k} k={k} ink={ink} axis />
        </View>
      ) : null}
      {p.children}
    </View>
  );
}

/* ---------------------------------------------------------------- the picker */

/* Settings › Developer › Spectate look: the five, the one in use ticked. ROW Dev's alone. */
export function SpectateLookPicker() {
  const l = useSpectateLook();
  return (
    <View>
      {LOOKS.map((x) => {
        const on = l === x.n;
        return (
          <Pressable key={x.n} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => void setSpectateLook(x.n)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 66, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.black, fontSize: 26, width: 28, color: on ? C.accent : C.ink }}>{x.n}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{x.name}</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 2 }}>{x.sub}</Text>
            </View>
            {on ? <Text style={{ fontFamily: F.monoBold, fontSize: 18, color: C.accent }}>✓</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
