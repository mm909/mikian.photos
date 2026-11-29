import { useRef } from "react";
import { Text, View } from "react-native";
import Svg, { Ellipse, Line, Path } from "react-native-svg";
import { BOAT_H, BOAT_W, BoatArt, useWallClock, type Paint } from "../arcade/BoatArt";
import { C, F, isDark } from "../theme";

/* ROW CLUB'S WATER (owner, 2026-11-28: "on my screen, there's like a bunch
 * of boats that are swimming around in the water. And then as people join
 * the lobby, it adds a boat in there. And if someone's rowing, they could
 * be like, rowing around, and if you're not rowing, you could be just
 * sitting there. And then when it starts, everyone's boats start doing the
 * 5K"; "we need a couple of transition animations").
 *
 * One boat a rower in the lobby, side on, named under its hull. THREE MOVES:
 *   the lobby   a rower whose PM5 is sending strokes paddles across the
 *               water at their pace (off the right edge, back in from the
 *               left); one who is not sits and bobs where they stopped. A
 *               boat that joins drops in with a splash ring.
 *   the line-up the last seconds before the start: every boat slides from
 *               where it is into a lane, bows on the start line, the lane
 *               ropes fade in, and the count is on the water.
 *   the go      at ROW the boats surge off to the right together; the
 *               lobby screen then opens the race page (RowClub.tsx).
 *
 * Everything is worked out from the wall's clock thirty times a second
 * (BoatArt useWallClock, as the arcade's boats are): no native module, so
 * it goes over the air. */

export type SceneBoat = {
  key: string;
  name: string;
  numStr: string;
  me: boolean;
  pretend?: boolean;
  rowing: boolean;
  /* Seconds a 500 m, while rowing. */
  pace: number;
  spm: number;
  paint: Paint;
};

export type SceneMode = "lobby" | "lineup" | "go";

/* The water across the screen, in meters: a 2:00 rower crosses it in about
 * ten seconds. */
const ACROSS_M = 42;
const JOIN_MS = 750;
const RIPPLE_MS = 1300;
export const LINEUP_MS = 1800;
export const GO_MS = 1400;
const REST = 0.5;

const smooth = (x: number): number => {
  const v = Math.max(0, Math.min(1, x));
  return v * v * (3 - 2 * v);
};
/* Out and a little past, then back: the drop of a boat that joins. */
const back = (x: number): number => {
  const v = Math.max(0, Math.min(1, x));
  const s = 1.7;
  return 1 + (s + 1) * Math.pow(v - 1, 3) + s * Math.pow(v - 1, 2);
};
const frac = (v: number) => v - Math.floor(v);
const seedOf = (key: string): number => {
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 100_003;
  return h / 100_003;
};
const fmtPace = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

type Kept = {
  seed: number;
  /* Where on the water, px: x unwrapped along the water, y the boat's line. */
  x: number;
  y: number;
  /* Px a second, eased toward what the pace says. */
  v: number;
  phase: number;
  seen: number;
  /* Where it was drawn when the line-up began. */
  from: { x: number; y: number } | null;
};

export function ClubWater({ boats, width, height, mode, modeAt, meters, big }: { boats: SceneBoat[]; width: number; height: number; mode: SceneMode; /* ms on this phone's clock when `mode` began. */ modeAt: number; meters: number; /* The count on the water, or ROW. */ big?: string | null }) {
  const t = useWallClock(true);
  const now = t * 1000;
  const kept = useRef(new Map<string, Kept>());
  const last = useRef(t);
  const dt = Math.max(0, Math.min(0.1, t - last.current));
  last.current = t;

  const pxm = width / ACROSS_M;
  const bw = Math.min(150, width * 0.36);
  const bh = (bw * BOAT_H) / BOAT_W;
  const top = 18;
  const range = Math.max(10, height - bh - 34 - top);
  const span = width + bw;

  /* The lanes of the line-up: one a boat, the boats' own order. */
  const n = Math.max(1, boats.length);
  const laneTop = 10;
  const laneH = (height - laneTop - 26) / n;
  const lw = Math.min(bw, ((laneH * BOAT_W) / BOAT_H) * 1.25);
  const lh = (lw * BOAT_H) / BOAT_W;
  const k = mode === "lobby" ? 0 : mode === "lineup" ? smooth((now - modeAt) / LINEUP_MS) : 1;
  const go = mode === "go" ? (now - modeAt) / 1000 : 0;

  const drawn = boats.map((b, i) => {
    let s = kept.current.get(b.key);
    if (!s) {
      const seed = seedOf(b.key);
      /* Boats on the water as the screen opens drop in one after another. */
      const stagger = kept.current.size === 0 && boats.length > 1 ? i * 140 : 0;
      s = { seed, x: frac(seed * 3.7 + i * 0.382) * width, y: top + frac(seed * 1.9 + i * 0.618) * range, v: 0, phase: REST, seen: now + stagger, from: null };
      kept.current.set(b.key, s);
    }
    const moving = mode === "lobby" && b.rowing && b.pace > 0;
    const want = moving ? (500 / b.pace) * pxm : 0;
    s.v += (want - s.v) * Math.min(1, dt * 1.6);
    if (mode === "lobby") s.x += s.v * dt;
    /* The stroke: on while rowing; a boat that stops finishes its stroke
     * and sits at rest. At the go every boat takes it up. */
    const rate = mode === "go" ? 34 : moving ? Math.max(16, b.spm || 22) : 0;
    if (rate > 0) s.phase += (dt * rate) / 60;
    else if (Math.abs(frac(s.phase) - REST) > 0.03) s.phase += dt * 0.9;

    /* Where it is drawn in the lobby. */
    const wx = (((s.x % span) + span) % span) - bw;
    const idle = 1 - Math.min(1, s.v / (pxm * 2));
    const bob = (1.2 + 2.2 * idle) * Math.sin(t * 1.7 + s.seed * 20);
    const tilt = idle * 2.2 * Math.sin(t * 1.25 + s.seed * 11);
    const wy = s.y + bob;
    if (mode === "lobby") s.from = null;
    else if (!s.from) s.from = { x: wx, y: wy };
    const from = s.from ?? { x: wx, y: wy };

    /* Its lane. */
    const lx = 4 - lw * 0.12;
    const ly = laneTop + i * laneH + (laneH - lh) / 2 + lh * 0.04;
    const surge = 0.5 * (width * 1.3) * go * go;
    const x = mode === "lobby" ? wx : from.x + (lx - from.x) * k + surge;
    const y = mode === "lobby" ? wy : from.y + (ly - from.y) * k + Math.sin(t * 2 + s.seed * 9) * (1 - k) * 2;
    const w = mode === "lobby" ? bw : bw + (lw - bw) * k;

    const j = (now - s.seen) / JOIN_MS;
    const drop = back(j);
    return { b, s, x, y, w, h: (w * BOAT_H) / BOAT_W, tilt: tilt * (1 - k), drop, j, moving };
  });
  /* Gone from the lobby: forgotten, so a return drops in again. */
  if (kept.current.size > boats.length) {
    const keys = new Set(boats.map((b) => b.key));
    for (const key of kept.current.keys()) if (!keys.has(key)) kept.current.delete(key);
  }

  const dark = isDark();
  const water = dark ? "#0A1C27" : "#DDEBF2";
  const crest = dark ? "#4FB3EA" : "#0077B6";

  /* The water's own lines, drifting. */
  const waves: string[] = [];
  for (let r = 0; r < 7; r++) {
    const y0 = 14 + (r + 0.5) * ((height - 20) / 7);
    const amp = 2.2 + (r % 3);
    const len = 70 + r * 9;
    const off = t * (10 + r * 3) * (r % 2 ? 1 : -1);
    let d = "";
    for (let x = -10; x <= width + 10; x += 14) d += `${d ? "L" : "M"}${x.toFixed(1)} ${(y0 + amp * Math.sin(((x + off) / len) * Math.PI * 2)).toFixed(1)}`;
    waves.push(d);
  }

  const rope = k * (mode === "go" ? Math.max(0, 1 - go / 1.2) : 1);
  const order = [...drawn].sort((a, b) => a.y - b.y);

  return (
    <View style={{ width, height, backgroundColor: water, overflow: "hidden" }}>
      <Svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
        {waves.map((d, i) => (
          <Path key={`w${i}`} d={d} stroke={crest} strokeOpacity={(dark ? 0.16 : 0.13) * (1 - 0.6 * rope)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        ))}
        {/* The splash of a boat that joins. */}
        {drawn.map((d) => {
          const age = (now - d.s.seen) / RIPPLE_MS;
          if (age < 0 || age > 1) return null;
          const cx = d.x + d.w * 0.55;
          const cy = d.y + d.h * 0.7;
          return (
            <Ellipse key={`r${d.b.key}`} cx={cx} cy={cy} rx={d.w * (0.25 + 0.6 * age)} ry={d.h * (0.08 + 0.18 * age)} stroke={crest} strokeWidth={2} strokeOpacity={0.7 * (1 - age)} fill="none" />
          );
        })}
        {/* The lanes of the line-up, and the start line. */}
        {rope > 0
          ? Array.from({ length: n + 1 }, (_, i) => <Line key={`l${i}`} x1={0} x2={width} y1={laneTop + i * laneH} y2={laneTop + i * laneH} stroke={C.ink} strokeOpacity={0.22 * rope} strokeWidth={1} strokeDasharray="6 5" />)
          : null}
        {rope > 0 ? <Line x1={lw * 0.8} x2={lw * 0.8} y1={laneTop} y2={laneTop + n * laneH} stroke={C.accent} strokeOpacity={0.8 * rope} strokeWidth={2.5} /> : null}
      </Svg>

      {order.map((d) => {
        if (d.j < 0) return null;
        const lane = k;
        const fade = mode === "go" ? Math.max(0, 1 - go / 0.6) : 1;
        return (
          <View key={d.b.key} pointerEvents="none" style={{ position: "absolute", left: 0, top: 0 }}>
            <View style={{ position: "absolute", left: d.x, top: d.y - (1 - d.drop) * 36, opacity: Math.min(1, d.j * 2), transform: [{ scale: 0.35 + 0.65 * d.drop }, { rotate: `${d.tilt.toFixed(2)}deg` }] }}>
              <BoatArt paint={d.b.paint} width={d.w} phase={d.s.phase} t={t} uid={`club${d.b.key.replace(/[^a-zA-Z0-9]/g, "")}`} />
            </View>
            {/* Its name under it on the water, or beside it in its lane. */}
            {lane < 1 ? (
              <View style={{ position: "absolute", left: d.x + d.w * 0.1, top: d.y + d.h * 0.78, width: d.w * 0.95, alignItems: "center", opacity: (1 - lane) * Math.min(1, d.j) }}>
                <Text numberOfLines={1} style={{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 0.8, color: d.b.me ? C.accent : C.ink }}>
                  {d.b.numStr ? `#${d.b.numStr} ` : ""}
                  {d.b.name.toUpperCase()}
                  {d.b.me ? " · YOU" : ""}
                </Text>
                <Text numberOfLines={1} style={{ fontFamily: F.mono, fontSize: 10, color: C.gray }}>
                  {d.b.pretend ? "PRETEND · " : ""}
                  {d.moving ? `${fmtPace(d.b.pace)} /500` : "SITTING"}
                </Text>
              </View>
            ) : null}
            {lane > 0 ? (
              <View style={{ position: "absolute", left: d.x + d.w * 0.95, top: d.y + d.h * 0.42, width: Math.max(80, width - d.x - d.w - 10), opacity: lane * fade }}>
                <Text numberOfLines={1} style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 0.8, color: d.b.me ? C.accent : C.ink }}>
                  {d.b.numStr ? `#${d.b.numStr} ` : ""}
                  {d.b.name.toUpperCase()}
                  {d.b.me ? " · YOU" : ""}
                </Text>
              </View>
            ) : null}
          </View>
        );
      })}

      {rope > 0 ? (
        <Text style={{ position: "absolute", right: 10, bottom: 6, fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.4, color: C.gray, opacity: rope }}>
          {meters >= 1000 ? `${meters / 1000}K · START` : meters > 0 ? `${meters} M · START` : "START · YOUR OWN PIECE"}
        </Text>
      ) : null}
      {big ? (
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: F.black, fontSize: big === "ROW" ? 96 : 120, lineHeight: big === "ROW" ? 110 : 132, color: big === "ROW" ? C.good : C.ink, opacity: 0.85 }}>{big}</Text>
        </View>
      ) : null}
    </View>
  );
}
