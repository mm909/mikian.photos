import { useEffect, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Polyline, Rect } from "react-native-svg";
import { gamePaceNow, loadGamePace } from "../crawler/pace";
import { loadTuning } from "../crawler/tuning";
import { useInsets } from "../bleed";
import { turnFree } from "../orient";
import { mono } from "../site";
import { C, F, fmtClock } from "../theme";
import { EVENT_S, FIELD, GATE, KEEP_R, ON, REACH, TIER, createBugJuice, nextShip, paceOfPull, type BugJuice, type Pull, type Tier } from "./bugjuice";
import { bank, loadHangar, resetHangar, upgradeShip, useHangar } from "./hangar";

/* BUG JUICE ON THE SCREEN (mobile/BUG-JUICE.md section 6, "The look"): "Isometric, from far off ...
 * a near-black field ... The ground is one flat tone with a thin line grid. The character and the
 * ship are colourful. Your own is always the brightest thing on screen ... each juice tier has one
 * neon colour ... Big numbers, few of them ... read from 3 to 6 feet."
 *
 * READ FROM THE SEAT (owner, 2026-12-01, of the Telemetry prototype, mobile/TELEMETRY.md: "remember
 * we're on the rower ... our UI options have to be a little careful and limited ... we might not
 * be able to keep track of all those currencies at the same time"). So:
 *  - three numbers only, big: the juice you carry, your last pull's pace against the target, the
 *    time left in the row. The banked juice and the ship's price wait for the end of the row.
 *  - no words over the field: tier and threat are colour and size. The castle, the bugs, the
 *    hunters (red, spiked) and the juice on the ground (pale drops) carry no labels.
 *  - one event at a time (bugjuice.ts `shown`): a mined bug, a hit, a hunter struck, a tier opening,
 *    the queen. It washes the field in its colour and its number shows by the juice; the rest waits.
 *  - both ways up: upright, the field on top and the numbers under it; on its side, the field fills
 *    the screen and the numbers run in one line along the top, as the crawler's HUD does.
 *
 * In development: reached only from the owner's Arcade screen, as a playtest (BugJuicePlaytest
 * below). Not wired into a live row yet. */

const GROUND = "#06080a";
const FLOOR = "#0b0f13";
const GRID = "#18202a";
const SHIP = "#ffffff";
const SHIP_GLOW = "#5ff6ff";
const HUNTER = "#ff3348";
const DROP = "#fff3a0";
const DIM = "#8a96a3";

/* World to screen: the square field turned 45° and squashed by half. */
type Cam = { k: number; ox: number; oy: number };
const isoU = (x: number, y: number) => x - y;
const isoV = (x: number, y: number) => (x + y) / 2;
const sx = (c: Cam, x: number, y: number) => c.ox + isoU(x, y) * c.k;
const sy = (c: Cam, x: number, y: number) => c.oy + isoV(x, y) * c.k;
const pt = (c: Cam, x: number, y: number, up = 0) => `${sx(c, x, y).toFixed(1)},${(sy(c, x, y) - up * c.k).toFixed(1)}`;

/* SEEN FROM FAR OFF: on its side, the whole field, under the line of numbers (`top`); upright,
 * where a diamond the screen's width would be a thin strip, closer in and panned with the ship. */
function camFor(w: number, h: number, ship: { x: number; y: number }, prev: Cam | null, side: boolean, top: number): Cam {
  const fitK = Math.min(w / (2 * FIELD), (h - top) / FIELD) * 0.94;
  const k = side ? fitK : Math.max(fitK, Math.min((h / FIELD) * 0.94, (w / (2 * FIELD)) * 1.7));
  const spanW = FIELD * k;
  const spanH = FIELD * k;
  const clampTo = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
  /* the castle's towers stand above the field's far corner */
  const tower = 3 * k;
  const wantX = clampTo(w / 2 - isoU(ship.x, ship.y) * k, w - spanW - 6, spanW + 6);
  const wantY = clampTo((h + top) / 2 - isoV(ship.x, ship.y) * k, h - spanH - 6, top + tower);
  if (!prev || Math.abs(prev.k - k) > 0.01) return { k, ox: wantX, oy: wantY };
  return { k, ox: prev.ox + (wantX - prev.ox) * 0.08, oy: prev.oy + (wantY - prev.oy) * 0.08 };
}

/* THE CASTLE in the far corner: an iso block of wall with two towers, in dim stone, and its gate
 * lit faintly in the moth's violet (the moths live there). */
function Castle({ c }: { c: Cam }) {
  const box = (x0: number, y0: number, x1: number, y1: number, h: number, key: string) => (
    <G key={key}>
      <Polygon points={`${pt(c, x0, y1)} ${pt(c, x1, y1)} ${pt(c, x1, y1, h)} ${pt(c, x0, y1, h)}`} fill="#141a20" stroke="#2c3640" strokeWidth={1} />
      <Polygon points={`${pt(c, x1, y0)} ${pt(c, x1, y1)} ${pt(c, x1, y1, h)} ${pt(c, x1, y0, h)}`} fill="#10151a" stroke="#2c3640" strokeWidth={1} />
      <Polygon points={`${pt(c, x0, y0, h)} ${pt(c, x1, y0, h)} ${pt(c, x1, y1, h)} ${pt(c, x0, y1, h)}`} fill="#1b222a" stroke="#34404b" strokeWidth={1} />
    </G>
  );
  const R = KEEP_R;
  return (
    <G>
      {box(0, 0, R, R, 1.4, "keep")}
      {box(R - 0.8, -0.2, R + 0.2, 0.8, 2.4, "t1")}
      {box(-0.2, R - 0.8, 0.8, R + 0.2, 2.4, "t2")}
      {box(R - 0.8, R - 0.8, R + 0.2, R + 0.2, 2.8, "t3")}
      <Ellipse cx={sx(c, GATE.x - 0.5, GATE.y - 0.5)} cy={sy(c, GATE.x - 0.5, GATE.y - 0.5)} rx={c.k * 1.2} ry={c.k * 0.6} fill={TIER[4].color} opacity={0.12} />
    </G>
  );
}

function Bug({ c, g, b, t }: { c: Cam; g: BugJuice; b: BugJuice["S"]["bugs"][number]; t: number }) {
  const d = TIER[b.tier];
  const x = sx(c, b.x, b.y);
  const y = sy(c, b.x, b.y);
  /* read from 3 to 6 feet: never smaller than a few points, even far off */
  const r = Math.max(4 + b.tier, d.size * c.k * 1.4);
  const hover = r * 0.7 + Math.sin(t * 6 + b.id) * r * 0.15;
  const mine = g.canMine(b);
  const wing = Math.abs(Math.sin(t * (18 + b.tier * 2) + b.id)) * r * 0.9 + r * 0.3;
  const col = b.hurtT > 0 ? "#ffffff" : d.color;
  const queen = b.tier === 5;
  return (
    <G opacity={mine ? 1 : 0.4}>
      <Ellipse cx={x} cy={y} rx={r * 0.9} ry={r * 0.4} fill="#000" opacity={0.6} />
      {queen ? <Circle cx={x} cy={y - hover} r={r * (2.2 + 0.4 * Math.sin(t * 3))} stroke={d.color} strokeWidth={2} fill="none" opacity={0.5} /> : null}
      <Circle cx={x} cy={y - hover} r={r * 1.9} fill={d.color} opacity={mine ? 0.16 : 0.06} />
      <Ellipse cx={x - r * 0.7} cy={y - hover - r * 0.5} rx={wing * 0.6} ry={r * 0.35} fill={d.color} opacity={0.45} />
      <Ellipse cx={x + r * 0.7} cy={y - hover - r * 0.5} rx={wing * 0.6} ry={r * 0.35} fill={d.color} opacity={0.45} />
      <Circle cx={x} cy={y - hover} r={r} fill={col} />
      {b.hp < b.max ? <Circle cx={x} cy={y - hover} r={r * 1.45} stroke={d.color} strokeWidth={2.5} fill="none" strokeDasharray={`${(2 * Math.PI * r * 1.45 * b.hp) / b.max} 999`} /> : null}
    </G>
  );
}

function Hunter({ c, h, t }: { c: Cam; h: BugJuice["S"]["hunters"][number]; t: number }) {
  const x = sx(c, h.x, h.y);
  const y = sy(c, h.x, h.y);
  const r = Math.max(4, 0.6 * c.k);
  const spin = t * (h.state === "hunt" ? 4 : 1);
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = spin + (i * Math.PI) / 4;
    const rr = i % 2 ? r * 0.5 : r * 1.15;
    pts.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y - r * 0.9 + Math.sin(a) * rr * 0.75).toFixed(1)}`);
  }
  return (
    <G opacity={h.state === "stun" ? 0.45 : 1}>
      <Ellipse cx={x} cy={y} rx={r} ry={r * 0.45} fill="#000" opacity={0.6} />
      <Circle cx={x} cy={y - r * 0.9} r={r * 1.8} fill={HUNTER} opacity={0.14} />
      <Polygon points={pts.join(" ")} fill={h.hurtT > 0 ? "#ffffff" : HUNTER} />
    </G>
  );
}

/* THE FIELD: the ground and its grid, the castle, the juice on the ground, the bugs, the hunters
 * and the ship, nearest last. */
export function BugJuiceField({ g, width, height, cam, trail, side = false, top = 0 }: { g: BugJuice; width: number; height: number; cam: { current: Cam | null }; trail: { current: { x: number; y: number; t: number }[] }; /* on its side: the whole field, below `top` points of numbers */ side?: boolean; top?: number }) {
  const S = g.S;
  const c = camFor(width, height, S.ship, cam.current, side, top);
  cam.current = c;
  const t = S.t;
  const grid: ReactNode[] = [];
  for (let i = 0; i <= FIELD; i += 2) {
    grid.push(<Line key={`a${i}`} x1={sx(c, i, 0)} y1={sy(c, i, 0)} x2={sx(c, i, FIELD)} y2={sy(c, i, FIELD)} stroke={GRID} strokeWidth={1} />);
    grid.push(<Line key={`b${i}`} x1={sx(c, 0, i)} y1={sy(c, 0, i)} x2={sx(c, FIELD, i)} y2={sy(c, FIELD, i)} stroke={GRID} strokeWidth={1} />);
  }
  type Thing = { d: number; node: ReactNode };
  const things: Thing[] = [];
  for (const d of S.drops) {
    const x = sx(c, d.x, d.y);
    const y = sy(c, d.x, d.y);
    const r = Math.max(2.5, 0.22 * c.k * (1 + Math.min(1, d.n / 6)));
    things.push({
      d: d.x + d.y,
      node: (
        <G key={`d${d.id}`}>
          <Circle cx={x} cy={y - r} r={r * 2.4} fill={DROP} opacity={0.15 + 0.1 * Math.sin(t * 5 + d.id)} />
          <Path d={`M${x},${y - r * 2.6} Q${x + r},${y - r * 0.9} ${x},${y} Q${x - r},${y - r * 0.9} ${x},${y - r * 2.6}Z`} fill={DROP} />
        </G>
      ),
    });
  }
  for (const b of S.bugs) things.push({ d: b.x + b.y, node: <Bug key={`b${b.id}`} c={c} g={g} b={b} t={t} /> });
  for (const h of S.hunters) if (h.state !== "gone") things.push({ d: h.x + h.y, node: <Hunter key={`h${h.id}`} c={c} h={h} t={t} /> });

  /* the ship: the brightest thing on screen, white with a cyan halo, ringed in its tier's colour */
  const sh = S.ship;
  const shX = sx(c, sh.x, sh.y);
  const shY = sy(c, sh.x, sh.y);
  const sr = Math.max(6, 0.62 * c.k);
  const lift = sr * 1.1 + Math.sin(t * 3) * sr * 0.1;
  /* the trail: the last second and a half of the ship's way */
  const tr = trail.current;
  const lastT = tr[tr.length - 1];
  if (!lastT || Math.hypot(lastT.x - sh.x, lastT.y - sh.y) > 0.2) tr.push({ x: sh.x, y: sh.y, t });
  while (tr.length && (t - tr[0].t > 1.5 || tr[0].t > t)) tr.shift();
  const blink = sh.graceT > 0 && Math.floor(t * 8) % 2 === 0;
  const on = S.bugs.find((b) => b.id === sh.on);
  const ang = sh.aim ? Math.atan2(sy(c, sh.aim.x, sh.aim.y) - shY, sx(c, sh.aim.x, sh.aim.y) - shX) : -Math.PI / 4;
  const hull = [0, 2.5, 3.8].map((a, i) => {
    const rr = i === 0 ? sr * 1.25 : sr * 0.85;
    return `${(shX + Math.cos(ang + a) * rr).toFixed(1)},${(shY - lift + Math.sin(ang + a) * rr * 0.75).toFixed(1)}`;
  });
  things.push({
    d: sh.x + sh.y + 0.01,
    node: (
      <G key="ship" opacity={blink ? 0.35 : 1}>
        <Ellipse cx={shX} cy={shY} rx={sr} ry={sr * 0.45} fill="#000" opacity={0.7} />
        <Circle cx={shX} cy={shY - lift} r={sr * 2.6} fill={SHIP_GLOW} opacity={0.18} />
        <Circle cx={shX} cy={shY - lift} r={sr * 1.6} stroke={TIER[sh.tier].color} strokeWidth={3} fill="none" />
        <Polygon points={hull.join(" ")} fill={SHIP} stroke={SHIP_GLOW} strokeWidth={2} />
        {sh.swingT > 0 && on ? <Line x1={shX} y1={shY - lift} x2={sx(c, on.x, on.y)} y2={sy(c, on.x, on.y) - TIER[on.tier].size * c.k * 0.7} stroke={SHIP} strokeWidth={4} opacity={sh.swingT / 0.35} /> : null}
      </G>
    ),
  });
  things.sort((a, b) => a.d - b.d);

  /* the event's wash over the field */
  const ev = S.shown;
  let wash: ReactNode = null;
  if (ev) {
    const f = Math.max(0, 1 - (t - ev.t) / EVENT_S);
    const col = ev.kind === "mined" || ev.kind === "opens" ? TIER[ev.tier].color : ev.kind === "queen" ? TIER[5].color : ev.kind === "hit" ? HUNTER : SHIP;
    const peak = ev.kind === "mined" ? (ev.tier <= 2 ? 0.08 : 0.18) : ev.kind === "hit" ? 0.32 : 0.26;
    wash = <Rect x={0} y={0} width={width} height={height} fill={col} opacity={peak * f} />;
  }
  /* a hunter in reach: a faint red ring at HEAVY+'s reach */
  const inReach = S.hunters.some((h) => h.state === "hunt" && Math.hypot(h.x - sh.x, h.y - sh.y) <= REACH);

  return (
    <Svg width={width} height={height}>
      <Rect x={0} y={0} width={width} height={height} fill={GROUND} />
      <Polygon points={`${pt(c, 0, 0)} ${pt(c, FIELD, 0)} ${pt(c, FIELD, FIELD)} ${pt(c, 0, FIELD)}`} fill={FLOOR} />
      {grid}
      <Castle c={c} />
      {tr.length > 1 ? <Polyline points={tr.map((p) => pt(c, p.x, p.y, 0.5)).join(" ")} stroke={SHIP_GLOW} strokeWidth={Math.max(2, c.k * 0.25)} fill="none" opacity={0.3} strokeLinecap="round" strokeLinejoin="round" /> : null}
      {sh.aim && !(on && Math.hypot(on.x - sh.x, on.y - sh.y) <= ON) ? <Line x1={shX} y1={shY} x2={sx(c, sh.aim.x, sh.aim.y)} y2={sy(c, sh.aim.x, sh.aim.y)} stroke={SHIP_GLOW} strokeWidth={1.5} strokeDasharray="4 6" opacity={0.35} /> : null}
      {inReach ? <Ellipse cx={shX} cy={shY} rx={REACH * c.k} ry={REACH * c.k * 0.5} stroke={HUNTER} strokeWidth={1.5} fill="none" opacity={0.35} /> : null}
      {things.map((x) => x.node)}
      {wash}
    </Svg>
  );
}

/* The last pull as a mark: an empty dot for NEUTRAL, a filled one for LIGHT, a ringed one for
 * HEAVY, a ringed one in the hunters' red for HEAVY+ (BUG-JUICE.md section 1: "On screen it reads as
 * an empty dot, the way NOTHING does now"). */
const PULL_COL: Record<Pull, string> = { neutral: DIM, light: SHIP_GLOW, heavy: SHIP, plus: HUNTER };
function PullDot({ p, size }: { p: Pull | null; size: number }) {
  const r = size / 2 - 3;
  return (
    <Svg width={size} height={size}>
      {p === null || p === "neutral" ? <Circle cx={size / 2} cy={size / 2} r={r} stroke={DIM} strokeWidth={3} fill="none" /> : null}
      {p === "light" ? <Circle cx={size / 2} cy={size / 2} r={r * 0.75} fill={PULL_COL.light} /> : null}
      {p === "heavy" || p === "plus" ? (
        <>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={PULL_COL[p]} strokeWidth={3} fill="none" />
          <Circle cx={size / 2} cy={size / 2} r={r * 0.55} fill={PULL_COL[p]} />
        </>
      ) : null}
    </Svg>
  );
}

const fmtPace = (p: number) => `${Math.floor(p / 60)}:${String(Math.floor(p % 60)).padStart(2, "0")}`;

/* THE THREE NUMBERS: juice, pace against the target, time left. */
function Hud({ g, side, rowS, z, width }: { g: BugJuice; side: boolean; rowS: number; z: number; /* the line's width: three numbers share it */ width: number }) {
  const S = g.S;
  const ev = S.shown;
  const tg = g.target();
  const last = S.last;
  const off = last ? Math.floor(last.pace + 1e-9) - tg : 0;
  /* as big as three numbers side by side allow: a clock like 29:55 is the widest */
  const big = Math.min((side ? 44 : 60) * z, width / (side ? 15 : 10));
  const small = 12 * z;
  const halo = { textShadowColor: "rgba(0,0,0,0.95)", textShadowRadius: 8, textShadowOffset: { width: 0, height: 0 } };
  const evCol = ev ? (ev.kind === "mined" || ev.kind === "opens" ? TIER[ev.tier].color : ev.kind === "queen" ? TIER[5].color : ev.kind === "hit" ? HUNTER : SHIP) : null;
  const evText = ev ? (ev.kind === "mined" ? `+${ev.n}` : ev.kind === "hit" ? (ev.n ? `−${ev.n}` : "") : "") : "";
  const label = (s: string) => <Text style={[mono(small, true, DIM, 0.14), halo]}>{s}</Text>;
  const juice = (
    <View style={{ alignItems: side ? "flex-start" : "center" }}>
      {label("Juice")}
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
        <Text style={[{ fontFamily: F.black, fontSize: big, color: evCol && ev?.kind !== "hit" ? evCol : SHIP, fontVariant: ["tabular-nums"] }, halo]}>{S.juice}</Text>
        {evText ? <Text style={[{ fontFamily: F.black, fontSize: big * 0.55, color: evCol ?? SHIP, fontVariant: ["tabular-nums"] }, halo]}>{evText}</Text> : null}
      </View>
    </View>
  );
  const pace = (
    <View style={{ alignItems: "center" }}>
      {label(`Pace · ${fmtPace(tg)}`)}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <PullDot p={last?.pull ?? null} size={Math.round(big * 0.62)} />
        <Text style={[{ fontFamily: F.black, fontSize: big, color: last ? PULL_COL[last.pull] : DIM, fontVariant: ["tabular-nums"] }, halo]}>{last ? (off === 0 ? "0" : off > 0 ? `+${off}` : `−${-off}`) : "–"}</Text>
      </View>
    </View>
  );
  const left = Math.max(0, rowS - S.t);
  const time = (
    <View style={{ alignItems: side ? "flex-end" : "center" }}>
      {label("Left")}
      <Text style={[{ fontFamily: F.black, fontSize: big, color: SHIP, fontVariant: ["tabular-nums"] }, halo]}>{fmtClock(left, false)}</Text>
    </View>
  );
  return (
    <View pointerEvents="none" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
      <View style={{ flex: 1 }}>{juice}</View>
      <View style={{ flex: 1 }}>{pace}</View>
      <View style={{ flex: 1 }}>{time}</View>
    </View>
  );
}

/* THE GAME'S SCREEN: the field and the three numbers, laid out by which way up it is. */
export function BugJuiceView({ g, width, height, rowS, end }: { g: BugJuice; width: number; height: number; rowS: number; /* drawn over the field when the row is over */ end?: ReactNode }) {
  const cam = useRef<Cam | null>(null);
  const trail = useRef<{ x: number; y: number; t: number }[]>([]);
  const side = width > height;
  const z = Math.max(1, Math.min(1.6, Math.min(width, height) / 440));
  if (side) {
    return (
      <View style={{ width, height, backgroundColor: GROUND }}>
        <BugJuiceField g={g} width={width} height={height} cam={cam} trail={trail} side top={Math.round(70 * z)} />
        <View style={{ position: "absolute", left: 16, right: 16, top: 8 }}>
          <Hud g={g} side rowS={rowS} z={z} width={width - 32} />
        </View>
        {end}
      </View>
    );
  }
  const hudH = Math.round(104 * z);
  return (
    <View style={{ width, height, backgroundColor: GROUND }}>
      <BugJuiceField g={g} width={width} height={height - hudH} cam={cam} trail={trail} />
      <View style={{ height: hudH, paddingHorizontal: 12, justifyContent: "center", borderTopWidth: 1, borderColor: GRID }}>
        <Hud g={g} side={false} rowS={rowS} z={z} width={width - 24} />
      </View>
      {end}
    </View>
  );
}

/* ———————————————————————————— THE PLAYTEST ———————————————————————————— */

/* BUG JUICE WITHOUT A ROWER, so the owner can try it today (as crawler/Playtest.tsx does for the
 * crawler: "The goal would be I can play test the game on my computer and see is it fun to play").
 * A PRESS IS A PULL: each press of NEUTRAL, LIGHT, HEAVY or HEAVY+ (a button, a key, the
 * controller) is one pull at once, at a pace inside that pull's band (bugjuice.ts paceOfPull),
 * read by the same classifier a row uses. AUTO ROW pulls by itself at 24 a minute and plays it as
 * a good rower would (heavy on a bug, heavy+ at a hunter in reach, light otherwise). The clock can
 * be sped up to see the tiers open and the queen come. The row is 30 minutes; its haul is banked
 * when it ends (or on End row), and the ship is upgraded here, between rows.
 *
 *   keyboard    1/A neutral · 2/S light · 3/D heavy · 4/F heavy+ · Space pause · R restart
 *   controller  X neutral · A light · B heavy · Y heavy+ · Start pause · Back restart */

const ROW_S = 30 * 60;
const SPEEDS = [1, 4, 16];
const AUTO_SPM = 24;
const NAME: Record<Pull, string> = { neutral: "Neutral", light: "Light", heavy: "Heavy", plus: "Heavy+" };
const KEY: Record<Pull, string> = { neutral: "X · 1", light: "A · 2", heavy: "B · 3", plus: "Y · 4" };

/* What a good rower would pull now (AUTO ROW, and bugjuice-check's "smart"). */
function smartPull(g: BugJuice): Pull {
  const S = g.S;
  const near = S.hunters.some((h) => h.state === "hunt" && Math.hypot(h.x - S.ship.x, h.y - S.ship.y) < REACH * 0.9);
  if (near) return "plus";
  const on = S.bugs.find((b) => b.id === S.ship.on && Math.hypot(b.x - S.ship.x, b.y - S.ship.y) <= ON);
  return on && g.canMine(on) ? "heavy" : "light";
}

export function BugJuicePlaytest({ onClose }: { onClose?: () => void }) {
  const { width, height } = useWindowDimensions();
  /* the window's safe area, measured by the app (../bleed.ts): no provider needed inside a Modal */
  const ins = useInsets();
  const hangar = useHangar();
  const game = useRef<BugJuice | null>(null);
  const banked = useRef(false);
  const [pick, setPick] = useState<Pull | null>(null);
  const [stop, setStop] = useState(false);
  const [auto, setAuto] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [over, setOver] = useState(false);
  const [, setN] = useState(0);
  const sp = useRef({ stop: false, auto: false, speed: 1, over: false, nextAuto: 0 });
  sp.current = { ...sp.current, stop, auto, speed, over };

  /* free to turn while it is open: "It works upright and sideways" */
  useEffect(() => turnFree(), []);

  const press = (p: Pull) => {
    setPick(p);
    const g = game.current;
    if (!g || sp.current.stop || sp.current.over) return;
    g.stroke(paceOfPull(p, g.target()));
  };

  const fresh = async () => {
    const h = await loadHangar();
    const picked = gamePaceNow();
    game.current = createBugJuice({ seed: (Date.now() & 0xffffff) + 1, ship: h.ship, target: typeof picked === "number" ? picked : 120 });
    banked.current = false;
    sp.current.nextAuto = 0;
    setOver(false);
    setPick(null);
  };

  const endRow = () => {
    const g = game.current;
    if (!g || banked.current) return;
    banked.current = true;
    setOver(true);
    void bank(g.S.juice);
  };

  useEffect(() => {
    let alive = true;
    Promise.all([loadGamePace(), loadTuning()])
      .catch(() => null)
      .then(() => {
        if (alive) void fresh();
      });
    let raf = 0,
      last = Date.now(),
      drawn = 0;
    const btn: boolean[] = [];
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const wall = Date.now();
      const rdt = Math.min(0.25, (wall - last) / 1000);
      last = wall;
      const pads = Platform.OS === "web" && typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = Array.from(pads ?? []).find((p) => p && p.connected);
      if (pad) {
        const edge = (i: number) => {
          const d = !!pad.buttons[i]?.pressed,
            was = btn[i];
          btn[i] = d;
          return d && !was;
        };
        if (edge(0)) press("light");
        if (edge(1)) press("heavy");
        if (edge(2)) press("neutral");
        if (edge(3)) press("plus");
        if (edge(9)) setStop((s) => !s);
        if (edge(8)) void fresh();
      }
      const g = game.current;
      if (!g || sp.current.stop || sp.current.over) return;
      let left = rdt * sp.current.speed;
      const n = Math.max(1, Math.ceil(left / (1 / 30)));
      const each = left / n;
      for (let i = 0; i < n; i++) {
        if (sp.current.auto && g.S.t >= sp.current.nextAuto) {
          sp.current.nextAuto = g.S.t + 60 / AUTO_SPM;
          const p = smartPull(g);
          g.stroke(paceOfPull(p, g.target()));
        }
        g.step(each);
        left -= each;
      }
      if (g.S.t >= ROW_S) endRow();
      if (wall - drawn >= 33) {
        drawn = wall;
        setN((k) => (k + 1) % 1e9);
      }
    };
    raf = requestAnimationFrame(frame);
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "1" || k === "a") press("neutral");
      else if (k === "2" || k === "s") press("light");
      else if (k === "3" || k === "d") press("heavy");
      else if (k === "4" || k === "f") press("plus");
      else if (k === " ") {
        e.preventDefault();
        setStop((s) => !s);
      } else if (k === "r") void fresh();
    };
    if (Platform.OS === "web" && typeof window !== "undefined") window.addEventListener("keydown", key);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      if (Platform.OS === "web" && typeof window !== "undefined") window.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const land = width > height;
  const panelW = land ? Math.min(340, Math.max(240, Math.round(width * 0.32))) : width;
  const gameW = land ? width - panelW - ins.left : width;
  const gameH = land ? height - ins.top - ins.bottom : Math.round(Math.min(height * 0.6, width * 1.5));
  const g = game.current;
  const nx = nextShip(hangar.ship);

  const chip = (label: string, on: boolean, onPress: () => void, k?: string) => (
    <Pressable key={k ?? label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 2, borderColor: C.ink, backgroundColor: on ? C.ink : "transparent" }}>
      <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? C.paper : C.ink }}>{label}</Text>
    </Pressable>
  );
  const pullBtn = (p: Pull) => {
    const on = pick === p;
    const col = p === "plus" ? HUNTER : p === "heavy" ? C.ink : p === "light" ? "#0a8fa0" : C.gray;
    return (
      <Pressable key={p} accessibilityRole="button" accessibilityLabel={NAME[p]} accessibilityState={{ selected: on }} onPressIn={() => press(p)} style={{ flexBasis: "47%", flexGrow: 1, alignItems: "center", paddingVertical: 14, borderRadius: 10, borderWidth: 3, borderColor: on ? col : C.line, backgroundColor: on ? col : "transparent" }}>
        <Text style={{ fontFamily: F.black, fontSize: 18, color: on ? (p === "heavy" ? C.paper : "#fff") : C.ink }}>{NAME[p]}</Text>
        {Platform.OS === "web" ? <Text style={mono(10, false, on ? "#fff" : C.gray, 0.1)}>{KEY[p]}</Text> : null}
      </Pressable>
    );
  };

  const endCard =
    over && g ? (
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.6)" }}>
        <Text style={mono(13, true, DIM, 0.14)}>Home with</Text>
        <Text style={{ fontFamily: F.black, fontSize: 72, color: SHIP, fontVariant: ["tabular-nums"] }}>{g.S.juice}</Text>
        <Text style={{ fontFamily: F.bold, fontSize: 18, color: DIM, marginTop: 4 }}>{`${hangar.juice} banked`}</Text>
        {nx ? (
          <Pressable accessibilityRole="button" disabled={hangar.juice < nx.cost} onPress={() => void upgradeShip()} style={{ marginTop: 18, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10, borderWidth: 3, borderColor: TIER[nx.tier].color, opacity: hangar.juice < nx.cost ? 0.4 : 1 }}>
            <Text style={{ fontFamily: F.black, fontSize: 20, color: TIER[nx.tier].color }}>{`Ship ${nx.tier} · ${nx.cost}`}</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" onPress={() => void fresh()} style={{ marginTop: 12, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10, borderWidth: 2, borderColor: SHIP }}>
          <Text style={{ fontFamily: F.black, fontSize: 20, color: SHIP }}>Row again</Text>
        </Pressable>
      </View>
    ) : null;

  const S = g?.S;
  const panel = (
    <ScrollView keyboardShouldPersistTaps="handled" style={{ width: panelW, backgroundColor: C.paper }} contentContainerStyle={{ padding: 16, paddingTop: land ? 16 + ins.top : 16, paddingBottom: 16 + ins.bottom, gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, flex: 1 }}>Bug Juice</Text>
        {onClose ? chip("Close", false, onClose) : null}
      </View>
      <Text style={mono(10, true, C.gray, 0.12)}>A press, a pull</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{(["neutral", "light", "heavy", "plus"] as Pull[]).map(pullBtn)}</View>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {chip(auto ? "Auto row: on" : "Auto row", auto, () => setAuto(!auto), "auto")}
        {chip(stop ? "Resume" : "Pause", stop, () => setStop(!stop), "pause")}
        {chip("Restart", false, () => void fresh(), "restart")}
        {chip("End row", false, endRow, "end")}
      </View>
      <Text style={mono(10, true, C.gray, 0.12)}>Clock</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>{SPEEDS.map((s) => chip(`${s}×`, speed === s, () => setSpeed(s), `s${s}`))}</View>
      <Text style={mono(10, true, C.gray, 0.12)}>Hangar</Text>
      <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{`Ship ${hangar.ship} · ${hangar.juice} juice banked · ${hangar.rows} rows · best ${hangar.best}`}</Text>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {nx ? chip(`Upgrade to ship ${nx.tier} · ${nx.cost}`, false, () => void upgradeShip(), "up") : null}
        {chip("Reset hangar", false, () => void resetHangar(), "reset")}
      </View>
      <Text style={mono(10, false, C.gray, 0.05)}>{"A new ship takes effect on the next row."}</Text>
      {S ? (
        <Text style={mono(10, false, C.ink, 0.05)}>
          {`${fmtClock(S.t, false)} · ${S.bugs.length} bugs · hunters ${S.hunters.filter((h) => h.state !== "gone").length} · hits ${S.hits} (−${S.lost}) · struck ${S.downed} · mined ${TIERS_SAID(S.mined)}`}
        </Text>
      ) : null}
      <Text style={mono(10, false, C.gray, 0.05)}>
        {"Gnat grey 1 · Beetle green 3 (5:00) · Wasp amber 6 (10:00) · Moth violet 15 (15:00) · Queen pink 50 (every 10:00). A ship mines its own tier and below. Red spikes hunt you: a touch knocks juice to the ground; Heavy+ in reach hits one."}
      </Text>
      {Platform.OS === "web" ? <Text style={mono(10, false, C.gray, 0.05)}>{"Keys: 1/A neutral · 2/S light · 3/D heavy · 4/F heavy+ · Space pause · R restart.\nController: X neutral · A light · B heavy · Y heavy+ · Start pause · Back restart."}</Text> : null}
    </ScrollView>
  );

  return (
    <View style={{ flex: 1, flexDirection: land ? "row" : "column", backgroundColor: GROUND, paddingTop: land ? 0 : ins.top, paddingLeft: land ? ins.left : 0 }}>
      <View style={{ width: gameW, height: gameH, marginTop: land ? ins.top : 0 }}>{g ? <BugJuiceView g={g} width={gameW} height={gameH} rowS={ROW_S} end={endCard} /> : null}</View>
      {panel}
    </View>
  );
}

const TIERS_SAID = (m: Record<Tier, number>) => ([1, 2, 3, 4, 5] as Tier[]).map((t) => m[t]).join("/");
