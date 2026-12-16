import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, PanResponder, Platform, Pressable, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { useTouch } from "../charts";
import { setSideDrag } from "../ui";
import { F, fmtClock, fmtInt } from "../theme";
import { finishOf, fmtSplit, type Beat, type Finish, type Ink, type Now, type Piece } from "./OneRower";

/* WATCHING ONE ROWER LIVE, VERSION 1: THE MONITOR (owner, 2026-12-15, ROW Dev only, after the five
 * looks): "for version 1, we will go with the monitor ... Let's try and unify as much as possible the
 * look between the race and a single rower ... the way we have it on the single row is good ... we
 * should use that as the main item."
 *
 * One screen for every door (the feed's ROWING NOW, a profile, a racer tapped in a race): the race
 * only adds the race module (RaceModule.tsx) under the monitor. Upright only ("I don't want this
 * horizontal view ... This is going to be for spectators on the phone").
 *
 *   LIVE AND THE CLOCK  on the page, beside the rower's name: the dot pulsing, the time big ("time's
 *              going to be universal across all of these rowers ... not on the monitor").
 *   THE MONITOR  two headliners, METERS ROWED and EXPECTED FINISH ("the 2 major headliners for me are
 *              how far am I and what's my expected finish time"); the piece's bar ("meters currently
 *              rowed is the right stat to have, and then indicating how big of a piece this is");
 *              then the boxes. A box with a graph is pressed and the monitor grows to show its
 *              graph; pressed again, it folds ("if we click on one of these boxes, the monitor can
 *              expand and show us that graph ... if we deselect it, then it hides it"). Pace and the
 *              average open the same graph; PEAK FORCE opens the force curve, scrubbed stroke by stroke.
 *   MORE STATS  the monitor's second page ("watts and strokes per minute are more understandable than
 *              stroke length and drive/recovery"): watts and rate, then stroke length and drive ·
 *              recovery, then work and meters a stroke, each pressed for its graph the same way.
 *              Turned by a swipe across the boxes or by the strip along the monitor's foot (no small
 *              buttons: "I didn't like these small buttons").
 *
 * Nothing here asks the server for anything: what the screen around it already holds. */

/* A force curve kept with its moment: `t` and `m` NaN when the screen has only the curves. */
export type CurveRec = { c: number[]; t: number; m: number; n?: number };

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

/* ---------------------------------------------------------------- what a graph draws */

type StatKey = "split" | "watts" | "rate" | "heart" | "len" | "drive" | "rec" | "work" | "mps";
type ChartKey = Exclude<StatKey, "rec"> | "curve";
const spm = (b: Beat) => (b.spm > 0 ? b.spm : 0);
const STATS: Record<StatKey, { name: string; of: (b: Beat) => number; fmt: (v: number) => string; invert?: boolean }> = {
  split: { name: "Pace /500m", of: (b) => b.pace, fmt: (v) => fmtSplit(v), invert: true },
  watts: { name: "Watts", of: (b) => b.watts, fmt: (v) => fmtInt(v) },
  rate: { name: "Strokes /min", of: (b) => b.spm, fmt: (v) => String(Math.round(v)) },
  heart: { name: "Heart", of: (b) => b.hr, fmt: (v) => String(Math.round(v)) },
  len: { name: "Stroke length", of: (b) => b.len ?? 0, fmt: (v) => v.toFixed(2) },
  drive: { name: "Drive · recovery", of: (b) => b.drive ?? 0, fmt: (v) => v.toFixed(2) },
  rec: { name: "Recovery", of: (b) => b.rec ?? 0, fmt: (v) => v.toFixed(2) },
  /* The work of one stroke: the power over the time a stroke takes. */
  work: { name: "Work /stroke", of: (b) => (b.watts > 0 && spm(b) > 0 ? (b.watts * 60) / spm(b) : 0), fmt: (v) => fmtInt(v) },
  /* How far the boat runs a stroke: the speed over the rate. */
  mps: { name: "Meters /stroke", of: (b) => (b.pace > 0 && spm(b) > 0 ? (500 / b.pace) * (60 / spm(b)) : 0), fmt: (v) => v.toFixed(1) },
};
const show = (s: StatKey, v: number) => (v > 0 ? STATS[s].fmt(v) : "--");
const has = (beats: Beat[], s: StatKey) => beats.some((b) => STATS[s].of(b) > 0);

const lab = (k: number, color: string, size = 12) => ({ fontFamily: F.monoBold, fontSize: size * k, letterSpacing: 1.6, color, textTransform: "uppercase" as const });
const num = (size: number, color: string) => ({ fontFamily: F.black, fontSize: size, lineHeight: size * 1.12, color, fontVariant: ["tabular-nums" as const] });
const webScrub = Platform.OS === "web" ? ({ touchAction: "pan-y", cursor: "crosshair" } as object) : null;

/* What every graph shares: the window (the last 500 m or all of it), its meters at either end, and
   the moment under a finger (in meters), snapped to a point held. */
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

/* A finger on a graph: a mouse at once, a finger after a breath so a page scrolled past does not
   flash a hairline; once up, the page holds still (ui.tsx setSideDrag). */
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

/* The points a graph draws in the window, and the average so far at each: for the pace the piece's
   own (its time over its meters, the monitor's AVG /500m), for the rest the mean of every point. */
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

/* LAST 500 M · ALL: two halves of one strip, each a full finger tall. */
function WinSwitch({ v, ink, k }: { v: Vw; ink: Ink; k: number }) {
  return (
    <View style={{ flexDirection: "row", borderWidth: 1.5, borderColor: ink.ink, borderRadius: 8 * k, overflow: "hidden" }}>
      {(["500", "all"] as const).map((x) => {
        const on = v.win === x;
        return (
          <Pressable key={x} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => v.setWin(x)} hitSlop={6} style={{ minHeight: 34 * k, justifyContent: "center", paddingHorizontal: 12 * k, backgroundColor: on ? ink.ink : "transparent" }}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 11 * k, letterSpacing: 1.2, color: on ? ink.bg : ink.ink }}>{x === "500" ? "LAST 500 M" : "ALL"}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* One graph over the meters: the line, smoothed, a faint fill; the average so far dashed (or a second
   line, for drive under recovery); the newest point in the accent; a hairline and a dot at the
   moment under the finger. */
function Chart({ beats, s, s2, v, w, h, k, ink }: { beats: Beat[]; s: StatKey; s2?: StatKey; v: Vw; w: number; h: number; k: number; ink: Ink }) {
  const S = STATS[s];
  const { pts, avg: avg0 } = series(beats, s, v.x0);
  const two = s2 ? series(beats, s2, v.x0).pts : null;
  const avg = two ? [] : avg0;
  const L = 34 * k;
  const pw = Math.max(10, w - L - 8 * k);
  const touch = useScrub(
    (px) => v.setAt(v.snap(v.x0 + ((Math.max(L, Math.min(L + pw, px)) - L) / pw) * (v.x1 - v.x0))),
    () => v.setAt(null),
  );
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of [...pts, ...avg, ...(two ?? [])]) {
    lo = Math.min(lo, p[1]);
    hi = Math.max(hi, p[1]);
  }
  if (pts.length) {
    const least = Math.max(Math.abs(hi) * 0.1, s === "len" || s === "drive" || s === "mps" ? 0.05 : 1);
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
  const d2 = two ? smooth(two.map((p) => [x(p[0]), y(p[1])])) : "";
  const ad = avg.length > 1 ? avg.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ") : "";
  const tip = xy[xy.length - 1];
  const ai = v.atBeat ? pts.findIndex((p) => p[0] === v.atBeat!.m) : -1;
  return (
    <View>
      {two ? (
        /* Which line is which, over the graph. */
        <View style={{ flexDirection: "row", gap: 16 * k, paddingLeft: L, marginBottom: 6 * k }}>
          <Text style={lab(k, ink.ink, 10)}>{"━ Drive"}</Text>
          <Text style={lab(k, ink.gray, 10)}>{"━ Recovery"}</Text>
        </View>
      ) : null}
      <View {...touch.pan} collapsable={false} style={{ width: w, height: h }}>
        <Svg width={w} height={h}>
          <Line x1={L} y1={h - 0.5} x2={w} y2={h - 0.5} stroke={ink.gray} strokeOpacity={0.5} strokeWidth={1} />
          {pts.length ? <SvgText x={0} y={10 * k} fill={ink.gray} fontSize={9 * k} fontFamily={F.mono}>{S.fmt(S.invert ? lo : hi)}</SvgText> : null}
          {pts.length ? <SvgText x={0} y={h - 2} fill={ink.gray} fontSize={9 * k} fontFamily={F.mono}>{S.fmt(S.invert ? hi : lo)}</SvgText> : null}
          {d ? <Path d={`${d} L${tip[0].toFixed(1)},${h} L${xy[0][0].toFixed(1)},${h} Z`} fill={ink.ink} fillOpacity={0.06} stroke="none" /> : null}
          {ad ? <Path d={ad} fill="none" stroke={ink.gray} strokeWidth={1.5 * k} strokeDasharray="5 4" /> : null}
          {d2 ? <Path d={d2} fill="none" stroke={ink.gray} strokeWidth={2 * k} strokeLinejoin="round" strokeLinecap="round" /> : null}
          {d ? <Path d={d} fill="none" stroke={ink.ink} strokeWidth={2 * k} strokeLinejoin="round" strokeLinecap="round" /> : null}
          {v.atBeat ? <Line x1={x(v.atBeat.m)} y1={0} x2={x(v.atBeat.m)} y2={h} stroke={ink.ink} strokeWidth={1} strokeDasharray="2 3" /> : null}
          {ai >= 0 ? <Circle cx={xy[ai][0]} cy={xy[ai][1]} r={4 * k} fill={ink.ink} /> : null}
          {tip ? <Circle cx={tip[0]} cy={tip[1]} r={4 * k} fill={ink.accent} /> : null}
        </Svg>
        <View {...touch.surface} collapsable={false} accessibilityLabel={`${S.name}. Drag across to read a moment.`} style={[{ position: "absolute", left: 0, top: 0, width: w, height: h }, webScrub]} />
      </View>
      <View style={{ flexDirection: "row", paddingLeft: L, marginTop: 3 * k }}>
        <Text style={{ fontFamily: F.mono, fontSize: 10 * k, color: ink.gray, flex: 1 }}>{`${fmtInt(v.x0)} m`}</Text>
        {avg.length > 1 ? <Text style={{ fontFamily: F.mono, fontSize: 10 * k, color: ink.gray, flex: 1, textAlign: "center" }}>{"- - average"}</Text> : null}
        <Text style={{ fontFamily: F.mono, fontSize: 10 * k, color: ink.gray }}>{`${fmtInt(v.x1)} m`}</Text>
      </View>
    </View>
  );
}

/* THE FORCE CURVE, SCRUBBED: the stroke picked bold in the accent over the faint others in the
   window; under it a bar for each stroke, as tall as its peak. A finger across either picks a stroke. */
function CurvePanel({ recs, v, w, h, k, ink, pick }: { recs: CurveRec[]; v: Vw; w: number; h: number; k: number; ink: Ink; pick: { li: number | null; setLi: (i: number | null) => void } }) {
  const inWin = recs.filter((r) => !(r.m >= 0) || r.m >= v.x0);
  const list = inWin.length ? inWin : recs.slice(-6);
  const timed = list.some((r) => r.m >= 0);
  const touch = useScrub(
    (px) => {
      if (!list.length) return;
      const i = Math.round(Math.max(0, Math.min(1, px / Math.max(1, w))) * (list.length - 1));
      pick.setLi(i);
      if (timed && list[i].m >= 0) v.setAt(list[i].m);
    },
    () => {
      pick.setLi(null);
      v.setAt(null);
    },
  );
  if (!list.length) return null;
  const sel = curveSel(list, pick.li, v.at);
  const cur = list[sel];
  let top = 1;
  for (const r of list) for (const x of r.c) top = Math.max(top, x);
  const line = (c: number[]) => c.map((val, i) => `${((i / Math.max(1, c.length - 1)) * w).toFixed(1)},${(h - (val / top) * (h - 6)).toFixed(1)}`).join(" ");
  const faint = list.slice(-30).filter((r) => r !== cur);
  const railH = 26 * k;
  const bw = w / list.length;
  /* The moment is over the graph (the monitor's head); here only the stroke's number, where the race has it. */
  const what = cur.n ? `Stroke ${cur.n}` : sel === list.length - 1 ? "Latest stroke" : "";
  return (
    <View>
      <Text style={[lab(k, pick.li !== null || v.at !== null ? ink.ink : ink.gray, 10), { marginBottom: 4 * k, minHeight: 14 * k }]}>{what}</Text>
      <View {...touch.pan} collapsable={false} style={{ width: w }}>
        <Svg width={w} height={h}>
          <Line x1={0} y1={h - 0.5} x2={w} y2={h - 0.5} stroke={ink.gray} strokeOpacity={0.5} strokeWidth={1} />
          {faint.map((r, i) => (
            <Polyline key={i} points={line(r.c)} fill="none" stroke={ink.ink} strokeOpacity={0.12} strokeWidth={1.5} strokeLinejoin="round" />
          ))}
          <Path d={`M0,${h} L${line(cur.c).replace(/ /g, " L")} L${w},${h} Z`} fill={ink.accent} fillOpacity={0.12} stroke="none" />
          <Polyline points={line(cur.c)} fill="none" stroke={ink.accent} strokeWidth={3 * k} strokeLinejoin="round" strokeLinecap="round" />
        </Svg>
        {list.length > 1 ? (
          <Svg width={w} height={railH} style={{ marginTop: 6 * k }}>
            {list.map((r, i) => {
              const p = Math.max(...r.c);
              const bh = Math.max(2, (p / top) * railH);
              return <Rect key={i} x={i * bw + bw * 0.15} y={railH - bh} width={Math.max(1, bw * 0.7)} height={bh} fill={i === sel ? ink.accent : ink.ink} fillOpacity={i === sel ? 1 : 0.25} />;
            })}
          </Svg>
        ) : null}
        <View {...touch.surface} collapsable={false} accessibilityLabel="Force curve. Drag across to pick a stroke." style={[{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }, webScrub]} />
      </View>
    </View>
  );
}

/* The stroke shown: the one under the finger, else the one nearest the moment scrubbed, else the last. */
function curveSel(list: CurveRec[], li: number | null, at: number | null): number {
  if (li !== null) return Math.min(list.length - 1, li);
  let sel = list.length - 1;
  if (at !== null) {
    let d = Infinity;
    list.forEach((r, i) => {
      if (r.m >= 0 && Math.abs(r.m - at) < d) ((d = Math.abs(r.m - at)), (sel = i));
    });
  }
  return sel;
}

/* ---------------------------------------------------------------- LIVE and the clock */

/* The dot pulsing and LIVE over the time, big; FINISHED, still. On the page, not the monitor: every
   rower in a race shares the clock. */
export function LiveClock({ live, t, ink, k }: { live: boolean; t: number; ink: Ink; k: number }) {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!live) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.2, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [live, pulse]);
  const d = 9 * k;
  return (
    <View accessibilityLabel={`${live ? "Live" : "Finished"}, ${fmtClock(t, false)}`} style={{ alignItems: "flex-end" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 * k }}>
        {live ? <Animated.View style={{ width: d, height: d, borderRadius: d, backgroundColor: ink.accent, opacity: pulse }} /> : null}
        <Text style={lab(k, live ? ink.ink : ink.gray, 11)}>{live ? "Live" : "Finished"}</Text>
      </View>
      <Text style={num(30 * k, ink.ink)}>{fmtClock(t, false)}</Text>
    </View>
  );
}

/* ---------------------------------------------------------------- the piece's bar */

/* THE PIECE'S BAR (owner: "we don't need both meters to go and meters already rowed ... meters
   currently rowed is the right stat to have, and then indicating how big of a piece this is"):
   a distance fills by the meters, a time by the clock, the piece's size at the end. A row with no
   end set (a free row, intervals) has no end to draw toward, so none is made up: a block a kilometer,
   the one being rowed filling, a new one each kilometer (five past 10K), so the bar grows with them. */
function PieceBar({ now, piece, ink, k, w }: { now: Now; piece: Piece | null; ink: Ink; k: number; w: number }) {
  const through = piece && piece.meters > 0 ? now.m / piece.meters : piece && piece.seconds > 0 ? now.t / piece.seconds : null;
  const tag = (piece?.words ?? "Free row").toUpperCase();
  const h = 12 * k;
  if (through !== null) {
    return (
      <View>
        <View style={{ height: h, borderRadius: h / 2, borderWidth: 1.5, borderColor: ink.ink, overflow: "hidden" }}>
          <View style={{ width: `${Math.round(Math.min(1, through) * 1000) / 10}%`, height: "100%", backgroundColor: ink.accent }} />
        </View>
        <View style={{ flexDirection: "row", marginTop: 4 * k }}>
          <Text style={[lab(k, ink.gray, 10), { flex: 1 }]}>{piece && piece.seconds > 0 ? "0:00" : "0"}</Text>
          <Text style={lab(k, ink.ink, 10)}>{tag}</Text>
        </View>
      </View>
    );
  }
  const unit = now.m >= 10_000 ? 5000 : 1000;
  const full = Math.floor(now.m / unit);
  const n = full + 1;
  const gap = 3 * k;
  const bw = (w - gap * (n - 1)) / n;
  return (
    <View>
      <View style={{ flexDirection: "row", gap }}>
        {Array.from({ length: n }, (_, i) => (
          <View key={i} style={{ width: bw, height: h, borderRadius: 3 * k, borderWidth: 1.5, borderColor: ink.ink, overflow: "hidden" }}>
            <View style={{ width: i < full ? "100%" : `${Math.round(((now.m % unit) / unit) * 1000) / 10}%`, height: "100%", backgroundColor: ink.accent }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", marginTop: 4 * k }}>
        <Text style={[lab(k, ink.gray, 10), { flex: 1 }]}>{n <= 12 ? `${unit / 1000}K a block` : ""}</Text>
        <Text style={lab(k, ink.ink, 10)}>{tag}</Text>
      </View>
    </View>
  );
}

/* ---------------------------------------------------------------- the monitor */

type Cell = { key: string; name: string; value: string; unit?: string; chart?: ChartKey };

export type MonitorProps = { now: Now; piece: Piece | null; finish?: Finish; beats: Beat[]; recs: CurveRec[]; ink: Ink; k: number; width: number };

export function Monitor({ now, piece, finish, beats, recs, ink, k, width }: MonitorProps) {
  const v = useVw(beats);
  const [open, setOpen] = useState<ChartKey | null>(null);
  const [page, setPage] = useState<0 | 1>(0);
  const [li, setLi] = useState<number | null>(null);
  const inner = width - 4;
  const pad = 14 * k;
  const b = v.atBeat;
  const at = (s: StatKey, live: number) => (b ? show(s, STATS[s].of(b)) : show(s, live));

  /* THE HEADLINERS. A piece with an end: where it finishes, from the average so far (the clock for a
     distance, the meters for a time). A free row or intervals has no finish to say: the average
     stands in, and opens the pace's graph. Once over, the time it took. */
  const est = finish === undefined ? finishOf(piece, now) : finish;
  const ends = !!piece && !piece.free && (piece.meters > 0 || piece.seconds > 0);
  const avgNow = b && b.m > 0 ? (b.t / b.m) * 500 : now.avgPace;
  const head2: Cell = now.ended
    ? piece && piece.meters > 0
      ? { key: "h2", name: "Finished in", value: fmtClock(now.t, false) }
      : { key: "h2", name: "Avg /500m", value: fmtSplit(now.avgPace), chart: "split" }
    : ends
      ? { key: "h2", name: "Expected finish", value: est ? (est.label.startsWith("Meters") ? `${est.value}` : est.value) : "--", unit: est?.label.startsWith("Meters") ? "m" : undefined }
      : { key: "h2", name: "Avg /500m", value: fmtSplit(avgNow), chart: "split" };
  const avgInHead = head2.name === "Avg /500m";

  /* The latest curve's peak, or the stroke picked. */
  const curveList = recs.filter((r) => !(r.m >= 0) || r.m >= v.x0);
  const cl = curveList.length ? curveList : recs.slice(-6);
  const peak = cl.length ? Math.max(...cl[curveSel(cl, li, v.at)].c) : 0;

  const main: Cell[] = [
    { key: "pace", name: "Pace /500m", value: b ? show("split", b.pace) : fmtSplit(now.ended ? now.avgPace : now.pace), chart: "split" },
    ...(avgInHead ? [] : [{ key: "avg", name: "Avg /500m", value: fmtSplit(avgNow), chart: "split" as ChartKey }]),
    ...(recs.length ? [{ key: "peak", name: "Peak force", value: peak > 0 ? String(Math.round(peak)) : "--", unit: "lbf", chart: "curve" as ChartKey }] : []),
    ...(now.hr !== null && now.hr > 0 ? [{ key: "heart", name: "Heart", value: at("heart", now.hr), unit: "bpm", chart: "heart" as ChartKey }] : []),
  ];
  const last = beats[beats.length - 1];
  const dr = b ?? last;
  const more: Cell[] = [
    { key: "watts", name: "Watts", value: at("watts", now.watts ?? 0), chart: "watts" },
    { key: "rate", name: "Strokes /min", value: at("rate", now.ended ? 0 : now.spm), chart: "rate" },
    ...(has(beats, "len") ? [{ key: "len", name: "Stroke length", value: dr ? show("len", STATS.len.of(dr)) : "--", unit: "m", chart: "len" as ChartKey }] : []),
    ...(has(beats, "drive") ? [{ key: "drive", name: "Drive · recovery", value: dr && (dr.drive ?? 0) > 0 ? (dr.drive ?? 0).toFixed(2) : "--", unit: dr && (dr.rec ?? 0) > 0 ? `/ ${(dr.rec ?? 0).toFixed(2)} s` : "s", chart: "drive" as ChartKey }] : []),
    { key: "work", name: "Work /stroke", value: dr ? show("work", STATS.work.of(dr)) : "--", unit: "J", chart: "work" },
    { key: "mps", name: "Meters /stroke", value: dr ? show("mps", STATS.mps.of(dr)) : "--", unit: "m", chart: "mps" },
  ];
  const cells = page === 0 ? main : more;
  /* The graph shown is one of this page's (or the headliner's): turning the page folds it. */
  const openHere = open && (cells.some((c) => c.chart === open) || (page === 0 && head2.chart === open)) ? open : null;
  const press = (c: Cell) => {
    if (!c.chart) return;
    v.setAt(null);
    setLi(null);
    setOpen(openHere === c.chart ? null : c.chart);
  };

  /* A swipe across the boxes turns the page. */
  const pageRef = useRef(page);
  pageRef.current = page;
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -40 && pageRef.current === 0) setPage(1);
        else if (g.dx > 40 && pageRef.current === 1) setPage(0);
      },
    }),
  ).current;

  const rule = ink.ink;
  const cellView = (c: Cell, wFrac: string, right: boolean, bottom: boolean, size: number) => {
    const on = !!c.chart && openHere === c.chart;
    const fg = on ? ink.bg : ink.ink;
    const sub = on ? ink.bg : ink.gray;
    const body = (
      <>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text numberOfLines={1} style={[lab(k, sub, 10.5), { flex: 1 }]}>{c.name}</Text>
          {c.chart ? <Text style={[lab(k, sub, 10.5), { letterSpacing: 0 }]}>{on ? "▾" : "▸"}</Text> : null}
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={num(size, fg)}>
          {c.value}
          {c.unit && c.value !== "--" && c.unit.length <= 3 ? <Text style={{ fontFamily: F.monoBold, fontSize: 12 * k, color: sub }}>{` ${c.unit}`}</Text> : null}
        </Text>
        {/* A longer unit (drive's "/ 1.20 s", the recovery) on a line of its own under the figure. */}
        {c.unit && c.value !== "--" && c.unit.length > 3 ? <Text numberOfLines={1} style={{ fontFamily: F.monoBold, fontSize: 13 * k, color: sub, marginTop: -2 * k }}>{c.unit}</Text> : null}
      </>
    );
    const box = { width: wFrac as `${number}%`, paddingHorizontal: 12 * k, paddingVertical: 9 * k, borderRightWidth: right ? 2 : 0, borderBottomWidth: bottom ? 2 : 0, borderColor: rule, backgroundColor: on ? ink.ink : "transparent" };
    return c.chart ? (
      <Pressable key={c.key} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${c.name} ${c.value}. ${on ? "Hide" : "Show"} the graph.`} onPress={() => press(c)} style={({ pressed }) => [box, { opacity: pressed ? 0.7 : 1 }]}>
        {body}
      </Pressable>
    ) : (
      <View key={c.key} style={box}>
        {body}
      </View>
    );
  };

  const big = Math.min(54 * k, (inner / 2 - 24 * k) / 3.6);
  const cellSize = Math.min(38 * k, (inner / 2 - 24 * k) / 3.4);
  const rows: Cell[][] = [];
  for (let i = 0; i < cells.length; i += 2) rows.push(cells.slice(i, i + 2));
  const gw = inner - pad * 2;
  const chartName = openHere === "curve" ? "Force curve" : openHere ? STATS[openHere].name : "";

  return (
    <View style={{ width, borderWidth: 2, borderColor: rule, borderRadius: 14 * k, overflow: "hidden" }}>
      {/* The headliners. */}
      <View style={{ flexDirection: "row", borderBottomWidth: 2, borderColor: rule }}>
        {cellView({ key: "h1", name: "Meters rowed", value: fmtInt(Math.floor(now.m)) }, "50%", true, false, big)}
        {cellView(head2, "50%", false, false, big)}
      </View>
      <View style={{ paddingHorizontal: pad, paddingTop: 10 * k, paddingBottom: 10 * k, borderBottomWidth: 2, borderColor: rule }}>
        <PieceBar now={now} piece={piece} ink={ink} k={k} w={gw} />
      </View>
      {/* The boxes; a swipe turns the page. */}
      <View {...swipe.panHandlers}>
        {rows.map((r, i) => (
          <View key={i} style={{ flexDirection: "row" }}>
            {r.length === 1 ? cellView(r[0], "100%", false, true, cellSize) : r.map((c, j) => cellView(c, "50%", j === 0, true, cellSize))}
          </View>
        ))}
      </View>
      {/* The graph of the box pressed. */}
      {openHere ? (
        <View style={{ paddingHorizontal: pad, paddingTop: 12 * k, paddingBottom: 14 * k, borderBottomWidth: 2, borderColor: rule }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 * k, minHeight: 36 * k }}>
            <View style={{ flex: 1 }}>
              {b ? (
                <Text style={num(20 * k, ink.ink)}>
                  {fmtClock(b.t, false)}
                  <Text style={lab(k, ink.gray, 11)}>{`  ${fmtInt(b.m)} m`}</Text>
                </Text>
              ) : (
                <Text style={lab(k, ink.ink, 11)}>{chartName}</Text>
              )}
            </View>
            {beats.length ? <WinSwitch v={v} ink={ink} k={k} /> : null}
          </View>
          {openHere === "curve" ? (
            <CurvePanel recs={recs} v={v} w={gw} h={210 * k} k={k} ink={ink} pick={{ li, setLi }} />
          ) : beats.length > 1 ? (
            <Chart beats={beats} s={openHere} s2={openHere === "drive" ? "rec" : undefined} v={v} w={gw} h={200 * k} k={k} ink={ink} />
          ) : (
            <Text style={{ fontFamily: F.sans, fontSize: 14 * k, color: ink.gray, paddingVertical: 20 * k }}>The graph fills in stroke by stroke.</Text>
          )}
        </View>
      ) : null}
      {/* The monitor's two pages: the strip along its foot, as wide as the monitor. */}
      <View style={{ flexDirection: "row" }}>
        {(["Monitor", "More stats"] as const).map((x, i) => {
          const on = page === i;
          return (
            <Pressable key={x} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setPage(i as 0 | 1)} style={({ pressed }) => ({ flex: 1, minHeight: 46 * k, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 * k, borderRightWidth: i === 0 ? 2 : 0, borderColor: rule, backgroundColor: on ? ink.ink : "transparent", opacity: pressed ? 0.7 : 1 })}>
              <View style={{ width: 7 * k, height: 7 * k, borderRadius: 7 * k, backgroundColor: on ? ink.bg : "transparent", borderWidth: 1.5, borderColor: on ? ink.bg : ink.gray }} />
              <Text style={lab(k, on ? ink.bg : ink.ink, 11.5)}>{x}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/* ---------------------------------------------------------------- the whole screen */

/* Who it is (the caller's: a face and a name) with LIVE and the clock beside them, the monitor, then
   the race module when they are racing, then whatever else the screen adds (a game's place). */
export function LiveView({ who, live, now, piece, finish, beats, recs, ink, k, width, race, extra }: MonitorProps & { who: ReactNode; live: boolean; race?: ReactNode; extra?: ReactNode }) {
  const w = Math.min(width, 620 * k) - 32 * k;
  return (
    <View style={{ width: w, alignSelf: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 * k, paddingTop: 10 * k, paddingBottom: 12 * k }}>
        <View style={{ flex: 1 }}>{who}</View>
        <LiveClock live={live} t={now.t} ink={ink} k={k} />
      </View>
      <Monitor now={now} piece={piece} finish={finish} beats={beats} recs={recs} ink={ink} k={k} width={w} />
      {race ? <View style={{ marginTop: 14 * k }}>{race}</View> : null}
      {extra ? <View style={{ marginTop: 14 * k }}>{extra}</View> : null}
    </View>
  );
}
