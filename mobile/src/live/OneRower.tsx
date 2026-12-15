import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Platform, Pressable, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline, Text as SvgText } from "react-native-svg";
import { useTouch } from "../charts";
import { setSideDrag } from "../ui";
import { C, F, fmtClock, fmtInt, fmtPace } from "../theme";
import { Spectate, type CurveRec, type RaceBits } from "./Looks";
import { useSpectate } from "./look";

/* ONE ROWER, WATCHED: THE ONE SCREEN (owner, 2026-12-15: "this view can be reused for just anyone
 * that is viewing someone who's rowing. Like we don't have to design like a new UI every time ...
 * if I'm looking at a single person rowing, we need to design that screen ... I think this first one
 * is great ... except I need like an expected finish time as well ... maybe it should say like 5K,
 * 10K intervals, free row ... I need some graphs. I need a little bit more of this heartbeats type of
 * deal").
 *
 * Every place a viewer watches one person row draws this: the rower watched off the feed's ROWING
 * NOW (screens/Watch.tsx, and the dev app's "A rower live" sim) and the racer tapped in a race
 * (screens/RaceLive.tsx RacerSheet). What differs is only what sits around it: the game's place on
 * the one, the best and the boats either side on the other.
 *
 *   THE FIGURES  the meters, big, the piece small beside them ("5K", "30 min", "8 × 500 m", "Free
 *                row"), the bar through the piece, what is left, and FINISH ≈ the clock they finish
 *                on (a distance) or METERS ≈ where they end (a time), from their average pace so
 *                far; none for a free row or intervals. Then split, rate, watts, time, heart (only
 *                with a strap), average.
 *   THE GRAPHS   split, watts and rate (and heart with a strap) drawn as the numbers arrive: the
 *                last three minutes running across like a heart monitor, the newest at the right
 *                with a blip each time one lands; ALL shows the whole piece. Then the latest force
 *                curve over the few before it, when the strokes carry curves.
 *
 * BIGGER AND SCRUBBABLE (owner, 2026-12-15: "these graphs deserve to be a little bit bigger. I think
 * they should be scrubbable. I think bigger and scrubbable in general are better"): each graph about
 * half as tall again, and a finger held on any of them and drawn across puts a hairline through all
 * of them at the same moment, the clock of that moment over them and each graph's figure then in
 * place of its figure now. The finger up, they are live again.
 *
 * Nothing here asks the server for anything: the graphs are what the screen around it already
 * reads, kept on the phone as it comes (useBeats). */

/* ---------------------------------------------------------------- the piece */

export type Piece = { key: string; words: string; meters: number; seconds: number; free: boolean };

const minWords = (s: number) => (s % 60 === 0 && s <= 90 * 60 ? `${s / 60} min` : clockOf(s));
const clockOf = (s: number) => {
  const v = Math.max(0, Math.round(s));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  const r = v % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
};
const meterWords = (m: number) => (m >= 1000 && m % 1000 === 0 ? `${m / 1000}K` : `${fmtInt(m)} m`);

/* What was rowed, in words, off the recording's id (erg/workout.ts pieceKey: "free", "dist:5000",
   "time:1200", "int:t30r30x8", "cal:100", "var"). A line from a phone before 12-15 has no id, only
   the monitor's distance or time: those stand in, and neither is a free row. */
export function pieceOf(key: string | null | undefined, pieceM = 0, pieceS = 0): Piece {
  const k = key ?? (pieceM > 0 ? `dist:${Math.round(pieceM)}` : pieceS > 0 ? `time:${Math.round(pieceS)}` : "free");
  const n = (re: RegExp) => {
    const m = re.exec(k);
    return m ? Number(m[1]) : 0;
  };
  if (k === "free") return { key: k, words: "Free row", meters: 0, seconds: 0, free: true };
  if (k.startsWith("dist:")) {
    const m = n(/^dist:(\d+)$/);
    return { key: k, words: meterWords(m), meters: m, seconds: 0, free: false };
  }
  if (k.startsWith("time:")) {
    const s = n(/^time:(\d+)$/);
    return { key: k, words: minWords(s), meters: 0, seconds: s, free: false };
  }
  if (k.startsWith("cal:")) return { key: k, words: `${n(/^cal:(\d+)$/)} cal`, meters: 0, seconds: 0, free: false };
  const iv = /^int:([td])(\d+)(?:r(\d+))?(?:x(\d+))?$/.exec(k);
  if (iv) {
    const work = Number(iv[2]);
    const one = iv[1] === "d" ? meterWords(work) : work < 60 ? `${work} s` : clockOf(work);
    return { key: k, words: iv[4] ? `${iv[4]} × ${one}` : `${one} intervals`, meters: 0, seconds: 0, free: false };
  }
  return { key: k, words: "Intervals", meters: 0, seconds: 0, free: false };
}

/* ---------------------------------------------------------------- the figures */

export type Now = { t: number; m: number; pace: number; avgPace: number; spm: number; watts: number | null; hr: number | null; ended: boolean };
export type Finish = { label: string; value: string } | null;

/* Where they finish, from their average pace so far and what is left: the clock for a distance, the
   meters for a time. Nothing for a free row, intervals (the rests are not in the pace), the first
   50 m or 10 s, or a piece already over. */
export function finishOf(p: Piece | null, now: Now): Finish {
  if (!p || p.free || now.ended) return null;
  const avg = now.avgPace > 0 ? now.avgPace : now.m > 0 ? (now.t / now.m) * 500 : 0;
  if (!(avg > 0)) return null;
  if (p.meters > 0 && now.m >= 50) return { label: "Finish ≈", value: fmtClock(now.t + (Math.max(0, p.meters - now.m) / 500) * avg, false) };
  if (p.seconds > 0 && now.t >= 10) return { label: "Meters ≈", value: fmtInt(now.m + (Math.max(0, p.seconds - now.t) * 500) / avg) };
  return null;
}

export type Ink = { bg: string; ink: string; gray: string; line: string; pale: string; accent: string };
/* The app's own colours as they are now (ink on white, or the dark look). */
export const paperInk = (): Ink => ({ bg: C.paper, ink: C.ink, gray: C.gray, line: C.line, pale: C.pale, accent: C.accent });

export const fmtSplit = (s: number) => (s > 0 && s < 600 ? fmtPace(s).replace(/\.\d$/, "") : "--");
const label = (k: number, color: string) => ({ fontFamily: F.monoBold, fontSize: 12 * k, letterSpacing: 2, color, textTransform: "uppercase" as const });

/* The meters, the piece, the bar, the finish, and the six figures. `room` is the width they have. */
export function Figures({ now, piece, finish, ink, k, room, cols, plain }: { now: Now; piece: Piece | null; finish?: Finish; ink: Ink; k: number; room: number; cols: number; /* As before 12-15: no piece, no finish (the store app). */ plain?: boolean }) {
  const est = plain ? null : finish === undefined ? finishOf(piece, now) : finish;
  const tiles: { label: string; value: string }[] = [
    { label: "Split /500m", value: fmtSplit(now.ended ? now.avgPace : now.pace) },
    { label: "S/m", value: now.spm > 0 && !now.ended ? String(now.spm) : "--" },
    { label: "Watts", value: now.watts !== null && now.watts > 0 ? fmtInt(now.watts) : "--" },
    { label: "Time", value: fmtClock(now.t, false) },
    ...(now.hr !== null && now.hr > 0 ? [{ label: "Heart", value: String(now.hr) }] : []),
    { label: "Avg /500m", value: fmtSplit(now.avgPace) },
  ];
  const tileW = (room - 20 * k) / cols - 16 * k;
  const tileSize = Math.min(48 * k, tileW / 3.7);
  return (
    <View>
      <MetersBlock now={now} piece={piece} est={est} ink={ink} k={k} room={room} plain={plain} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 10 * k, paddingTop: 10 * k }}>
        {tiles.map((x) => (
          <View key={x.label} style={{ width: `${100 / cols}%`, paddingHorizontal: 8 * k, paddingVertical: 10 * k }}>
            <Text style={label(k, ink.gray)}>{x.label}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontFamily: F.black, fontSize: tileSize, lineHeight: tileSize * 1.14, color: ink.ink, fontVariant: ["tabular-nums"] }}>
              {x.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/* The meters, big, the piece small beside them, the bar through the piece, what is left and the
   finish. `size` sets the meters' type; else as big as `room` allows. */
export function MetersBlock({ now, piece, est, ink, k, room, plain, size }: { now: Now; piece: Piece | null; est: Finish; ink: Ink; k: number; room: number; plain?: boolean; size?: number }) {
  const metersStr = fmtInt(Math.floor(now.m));
  const metersSize = size ?? Math.min(92 * k, (room - 36 * k) / (Math.max(5, metersStr.length) * 0.74));
  const toGo = piece && piece.meters > 0 ? Math.max(0, piece.meters - now.m) : piece && piece.seconds > 0 ? Math.max(0, piece.seconds - now.t) : null;
  const through = piece && piece.meters > 0 ? now.m / piece.meters : piece && piece.seconds > 0 ? now.t / piece.seconds : null;
  return (
    <View style={{ paddingHorizontal: 18 * k, paddingTop: 6 * k }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={[label(k, ink.gray), { flex: 1 }]}>Meters</Text>
        {piece && !plain ? (
          <View style={{ borderWidth: 1, borderColor: ink.ink, borderRadius: 4 * k, paddingHorizontal: 7 * k, paddingVertical: 2 * k }}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12 * k, letterSpacing: 1, color: ink.ink }}>{piece.words.toUpperCase()}</Text>
          </View>
        ) : null}
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontFamily: F.black, fontSize: metersSize, lineHeight: metersSize * 1.1, color: ink.ink, fontVariant: ["tabular-nums"], letterSpacing: -2 }}>
        {metersStr}
      </Text>
      {through !== null && toGo !== null ? (
        <View style={{ height: 8 * k, borderRadius: 4 * k, backgroundColor: ink.pale, overflow: "hidden", marginTop: 6 * k }}>
          <View style={{ width: `${Math.round(Math.min(1, through) * 1000) / 10}%`, height: "100%", backgroundColor: ink.accent }} />
        </View>
      ) : null}
      {toGo !== null || est ? (
        <View style={{ flexDirection: "row", alignItems: "baseline", marginTop: 6 * k }}>
          <Text style={[label(k, ink.gray), { flex: 1 }]}>{toGo === null ? "" : piece && piece.meters > 0 ? `${fmtInt(toGo)} m to go` : `${fmtClock(toGo, false)} to go`}</Text>
          {est ? (
            <Text style={label(k, ink.gray)}>
              {`${est.label} `}
              <Text style={{ fontFamily: F.black, fontSize: 22 * k, letterSpacing: 0, color: ink.ink, fontVariant: ["tabular-nums"] }}>{est.value}</Text>
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/* ---------------------------------------------------------------- the graphs */

/* One point a graph draws: a stroke, or a line as it was read. */
export type Beat = { t: number; m: number; pace: number; spm: number; watts: number; hr: number };

/* The lines as they are read, kept on the phone as they come: a read later than the last is added,
   one that goes back (a new piece) starts the list again. Kept by `key` for the app's life, so a
   viewer who looks away and back finds the graphs as they were. */
const kept = new Map<string, Beat[]>();
const MOST = 4000;
export function useBeats(key: string, b: Beat | null): Beat[] {
  const [list, setList] = useState<Beat[]>(() => kept.get(key) ?? []);
  useEffect(() => {
    setList(kept.get(key) ?? []);
  }, [key]);
  useEffect(() => {
    if (!b || !key) return;
    const was = kept.get(key) ?? [];
    const last = was[was.length - 1];
    let next = was;
    if (last && (b.t < last.t - 10 || b.m < last.m - 50)) next = [b];
    else if (!last || b.t > last.t + 0.4) next = [...was.slice(-(MOST - 1)), b];
    if (next === was) return;
    kept.set(key, next);
    if (kept.size > 20) kept.delete(kept.keys().next().value as string);
    setList(next);
  }, [key, b?.t, b?.m]);
  return list;
}

/* The force curves as they come, the latest last; the same curve read twice is kept once. */
export function useCurves(key: string, curve: number[] | null | undefined): number[][] {
  const [list, setList] = useState<number[][]>([]);
  const sig = curve && curve.length > 2 ? curve.join(",") : "";
  useEffect(() => setList([]), [key]);
  useEffect(() => {
    if (!sig || !curve) return;
    setList((l) => (l.length && l[l.length - 1].join(",") === sig ? l : [...l.slice(-5), curve]));
  }, [key, sig]);
  return list;
}

const WINDOW_S = 180;

/* Split, watts and rate (and heart with a strap), the last three minutes or the whole piece, then
   the force curve. `w` is the width they have. */
export const Graphs = memo(function Graphs({ beats, curves, ink, k, w }: { beats: Beat[]; curves: number[][]; ink: Ink; k: number; w: number }) {
  const [all, setAll] = useState(false);
  const last = beats[beats.length - 1];
  const hrOn = beats.some((b) => b.hr > 0);
  const span = last ? last.t - beats[0].t : 0;
  /* What a graph shows: the last three minutes, filling from the left until there are three. */
  const from = all || !last ? (beats[0]?.t ?? 0) : Math.max(beats[0].t, last.t - WINDOW_S);
  const shown = beats.filter((b) => b.t >= from);
  const x0 = from;
  const x1 = all ? Math.max(x0 + 60, last?.t ?? 0) : x0 + WINDOW_S;
  const lw = w - 36 * k;
  /* The moment under the finger, snapped to the nearest point shown, so every graph reads the same one. */
  const [scrubT, setScrubT] = useState<number | null>(null);
  let at: Beat | null = null;
  if (scrubT !== null && shown.length) {
    at = shown[0];
    for (const b of shown) if (Math.abs(b.t - scrubT) < Math.abs(at.t - scrubT)) at = b;
  }
  if (!last && !curves.length) return null;
  const lane = { x0, x1, w: lw, k, ink, n: beats.length, at: at?.t ?? null, onAt: setScrubT };
  return (
    <View style={{ paddingHorizontal: 18 * k, paddingTop: 14 * k }}>
      {last ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", borderTopWidth: 2, borderColor: ink.ink, paddingTop: 10 * k, minHeight: 34 * k }}>
            <View style={{ flex: 1 }}>{at ? <Text style={{ fontFamily: F.black, fontSize: 20 * k, lineHeight: 24 * k, color: ink.ink, fontVariant: ["tabular-nums"] }}>{fmtClock(at.t, false)}</Text> : null}</View>
            {span > WINDOW_S + 5 || all ? (
              <View style={{ flexDirection: "row", gap: 6 * k }}>
                {(["3 min", "All"] as const).map((x) => {
                  const on = (x === "All") === all;
                  return (
                    <Pressable key={x} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setAll(x === "All")} hitSlop={8} style={{ paddingHorizontal: 8 * k, paddingVertical: 3 * k, borderRadius: 4 * k, borderWidth: 1, borderColor: on ? ink.ink : ink.line, backgroundColor: on ? ink.ink : "transparent" }}>
                      <Text style={{ fontFamily: F.monoBold, fontSize: 10 * k, letterSpacing: 1.2, color: on ? ink.bg : ink.gray }}>{x.toUpperCase()}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
          <Lane {...lane} name="Split /500m" value={fmtSplit((at ?? last).pace)} pts={shown.map((b) => [b.t, b.pace])} h={110 * k} invert fmt={fmtSplit} />
          <Lane {...lane} name="Watts" value={(at ?? last).watts > 0 ? fmtInt((at ?? last).watts) : "--"} pts={shown.map((b) => [b.t, b.watts])} h={90 * k} fmt={(v) => fmtInt(v)} />
          <Lane {...lane} name="Rate" value={(at ?? last).spm > 0 ? String((at ?? last).spm) : "--"} pts={shown.map((b) => [b.t, b.spm])} h={76 * k} fmt={(v) => String(Math.round(v))} />
          {hrOn ? <Lane {...lane} name="Heart" value={(at ?? last).hr > 0 ? String((at ?? last).hr) : "--"} pts={shown.map((b) => [b.t, b.hr])} h={76 * k} fmt={(v) => String(Math.round(v))} /> : null}
        </>
      ) : null}
      {curves.length ? (
        <View style={{ marginTop: 16 * k }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", marginBottom: 6 * k }}>
            <Text style={[label(k, ink.gray), { flex: 1 }]}>Force curve</Text>
            <Text style={{ fontFamily: F.black, fontSize: 18 * k, color: ink.ink, fontVariant: ["tabular-nums"] }}>{`${Math.max(...curves[curves.length - 1])}`}</Text>
            <Text style={[label(k * 0.8, ink.gray), { marginLeft: 4 * k }]}>lbf</Text>
          </View>
          <Curves list={curves} w={lw} h={150 * k} ink={ink} />
        </View>
      ) : null}
    </View>
  );
});

/* One graph: the name and the figure now over the line; the line smoothed, a faint fill under it,
   the newest point at its right end, which blips when a new one lands. Faster split reads up.
   A finger on it says the moment under it (`onAt`, seconds on the clock); `at` is the moment every
   graph shows, a hairline through it and a dot on the line. */
function Lane({ name, value, pts: raw, x0, x1, w, h, k, ink, invert, fmt, n, at, onAt }: { name: string; value: string; pts: number[][]; x0: number; x1: number; w: number; h: number; k: number; ink: Ink; invert?: boolean; fmt: (v: number) => string; n: number; at: number | null; onAt: (t: number | null) => void }) {
  const pts = raw.filter((p) => p[1] > 0);
  const blip = useRef(new Animated.Value(0)).current;
  const L = 34 * k;
  const pw = w - L - 8 * k;
  /* x on the graph to the clock: read when the finger moves, so it is always this frame's. */
  const tOf = useRef((px: number) => px);
  tOf.current = (px: number) => x0 + ((Math.max(L, Math.min(L + pw, px)) - L) / Math.max(1, pw)) * (x1 - x0);
  /* As the charts do (charts.tsx): a mouse reads at once; a finger after a breath, so a page
     scrolled past does not flash a hairline; up, the graphs are live again. Once the hairline is
     up the touch is the graph's (`hold`) and the page holds still under it (ui.tsx setSideDrag):
     a finger that rests and then drags reads the graph, one that moves at once scrolls. */
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef({ on: false, x: 0 });
  const stop = () => {
    if (wait.current) clearTimeout(wait.current);
    wait.current = null;
    if (held.current.on) setSideDrag(false);
    held.current.on = false;
  };
  const show = (px: number) => {
    if (!held.current.on) setSideDrag(true);
    held.current.on = true;
    onAt(tOf.current(px));
  };
  useEffect(() => () => stop(), []);
  const touch = useTouch({
    live: () => true,
    down: (t) => {
      stop();
      held.current.x = t.x;
      if (t.mouse) return show(t.x);
      wait.current = setTimeout(() => show(held.current.x), 90);
    },
    move: (t) => {
      held.current.x = t.x;
      if (t.taken || held.current.on) show(t.x);
    },
    hold: () => held.current.on,
    up: () => {
      stop();
      onAt(null);
    },
    cancel: () => {
      stop();
      onAt(null);
    },
  });
  useEffect(() => {
    blip.setValue(0);
    Animated.timing(blip, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== "web" }).start();
  }, [n]);
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of pts) {
    lo = Math.min(lo, p[1]);
    hi = Math.max(hi, p[1]);
  }
  if (pts.length) {
    /* A flat line sits in the middle: the least span is a tenth of the figure. */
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
  const x = (t: number) => L + ((t - x0) / Math.max(1, x1 - x0)) * pw;
  const y = (v: number) => {
    const u = (v - lo) / (hi - lo);
    return 3 + (invert ? u : 1 - u) * (h - 6);
  };
  const xy = pts.map((p) => [x(p[0]), y(p[1])]);
  /* Smoothed: through the midpoints, each point a control. */
  let d = "";
  if (xy.length > 1) {
    d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
    for (let i = 1; i < xy.length - 1; i++) {
      const mx = (xy[i][0] + xy[i + 1][0]) / 2;
      const my = (xy[i][1] + xy[i + 1][1]) / 2;
      d += ` Q${xy[i][0].toFixed(1)},${xy[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
    }
    const e = xy[xy.length - 1];
    d += ` L${e[0].toFixed(1)},${e[1].toFixed(1)}`;
  }
  const tip = xy[xy.length - 1];
  const R = 4 * k;
  const atP = at === null ? null : (pts.find((p) => p[0] === at) ?? null);
  return (
    <View style={{ marginTop: 10 * k }}>
      <View style={{ flexDirection: "row", alignItems: "baseline" }}>
        <Text style={[label(k, ink.gray), { flex: 1 }]}>{name}</Text>
        <Text style={{ fontFamily: F.black, fontSize: 20 * k, color: ink.ink, fontVariant: ["tabular-nums"] }}>{value}</Text>
      </View>
      <View {...touch.pan} collapsable={false} style={{ width: w, height: h, marginTop: 4 * k }}>
        <Svg width={w} height={h}>
          <Line x1={L} y1={h - 0.5} x2={w} y2={h - 0.5} stroke={ink.line} strokeWidth={1} />
          {pts.length ? <SvgText x={0} y={10 * k} fill={ink.gray} fontSize={9 * k} fontFamily={F.mono}>{fmt(invert ? lo : hi)}</SvgText> : null}
          {pts.length ? <SvgText x={0} y={h - 2} fill={ink.gray} fontSize={9 * k} fontFamily={F.mono}>{fmt(invert ? hi : lo)}</SvgText> : null}
          {d ? <Path d={`${d} L${tip[0].toFixed(1)},${h} L${xy[0][0].toFixed(1)},${h} Z`} fill={ink.ink} fillOpacity={0.06} stroke="none" /> : null}
          {d ? <Path d={d} fill="none" stroke={ink.ink} strokeWidth={2 * k} strokeLinejoin="round" strokeLinecap="round" /> : null}
          {at !== null ? <Line x1={x(at)} y1={0} x2={x(at)} y2={h} stroke={ink.ink} strokeWidth={1} strokeDasharray="2 3" /> : null}
          {atP ? <Circle cx={x(atP[0])} cy={y(atP[1])} r={4 * k} fill={ink.ink} /> : null}
        </Svg>
        {tip ? (
          <>
            <Animated.View pointerEvents="none" style={{ position: "absolute", left: tip[0] - R * 3, top: tip[1] - R * 3, width: R * 6, height: R * 6, borderRadius: R * 3, borderWidth: 2, borderColor: ink.accent, opacity: blip.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: blip.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }} />
            <View pointerEvents="none" style={{ position: "absolute", left: tip[0] - R, top: tip[1] - R, width: R * 2, height: R * 2, borderRadius: R, backgroundColor: ink.accent }} />
          </>
        ) : null}
        {/* Never folded away: a view with nothing drawn still has to be there to be touched. */}
        <View
          {...touch.surface}
          collapsable={false}
          accessibilityLabel={`${name}. Drag across the graph to read a moment.`}
          style={[{ position: "absolute", left: 0, top: 0, width: w, height: h }, Platform.OS === "web" ? ({ touchAction: "pan-y", cursor: "crosshair" } as object) : null]}
        />
      </View>
    </View>
  );
}

/* This stroke bold, the ones before it fainter the older they are. */
function Curves({ list, w, h, ink }: { list: number[][]; w: number; h: number; ink: Ink }) {
  const top = Math.max(1, ...list.flat());
  const line = (c: number[]) => c.map((v, i) => `${((i / Math.max(1, c.length - 1)) * w).toFixed(1)},${(h - (v / top) * (h - 6)).toFixed(1)}`).join(" ");
  return (
    <Svg width={w} height={h}>
      <Line x1={0} y1={h - 0.5} x2={w} y2={h - 0.5} stroke={ink.line} strokeWidth={1} />
      {list.map((c, i) => (
        <Polyline key={i} points={line(c)} fill="none" stroke={i === list.length - 1 ? ink.accent : ink.ink} strokeOpacity={i === list.length - 1 ? 1 : 0.1 + (0.25 * i) / list.length} strokeWidth={i === list.length - 1 ? 3 : 1.5} strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

/* ---------------------------------------------------------------- the whole of it */

/* The figures, what the screen around it adds (`extra`), the graphs, and anything further under them.
   In ROW Dev the look picked under Settings › Developer › Spectate look (live/Looks.tsx; owner,
   2026-12-15: "Give me like 5 different looks"); `race` and `curveLog` feed those looks and are
   optional, so every caller as it was still draws. The store app: as it was. */
export function OneRower({ now, piece, finish, beats, curves, ink, k, width, cols, graphs = true, extra, children, race, curveLog }: { now: Now; piece: Piece | null; finish?: Finish; beats: Beat[]; curves: number[][]; ink: Ink; k: number; width: number; cols: number; graphs?: boolean; extra?: ReactNode; children?: ReactNode; /* Place and the boats either side, for the race look. */ race?: RaceBits | null; /* Every curve kept with its moment, for scrubbing the strokes. */ curveLog?: CurveRec[] }) {
  const sp = useSpectate();
  if (sp.dev && graphs) {
    return (
      <Spectate look={sp.look} now={now} piece={piece} finish={finish} beats={beats} recs={curveLog ?? curves.map((c) => ({ c, t: NaN, m: NaN }))} ink={ink} k={k} width={width} cols={cols} race={race} extra={extra}>
        {children}
      </Spectate>
    );
  }
  return (
    <View>
      <Figures now={now} piece={piece} finish={finish} ink={ink} k={k} room={width} cols={cols} plain={!graphs} />
      {extra}
      {graphs ? <Graphs beats={beats} curves={curves} ink={ink} k={k} w={width} /> : null}
      {children}
    </View>
  );
}
