import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";
import { api } from "../api";
import { buzz } from "../buzz";
import { gamePaceNow, loadGamePace } from "../crawler/pace";
import { paceFor, type Act } from "../crawler/tune";
import { loadTuning } from "../crawler/tuning";
import { turnFree } from "../orient";
import { ghostMeters, oarAngle, paceBoat, phaseOf, pickRivals, type Ghost, type Ghosts } from "../erg/ghosts";
import type { Erg } from "../erg/useErg";
import { useLiveNow, type LiveNow } from "../live/watch";
import { paceDigits } from "../screens/Intro";
import { useRace, type Race } from "../screens/GhostRace";
import { HERO, HULL_H, ZONES, flameSpr, hash2, heroFrame, heroSpr, hullSpr, mixHex, palOf, sprite } from "../screens/RiverRace";
import { F, fmtClock } from "../theme";
import { ITEM_NAME, createKart, gasOf, kartDist, kartOver, kartPull, kartStep, meOf, metersOf, ordinal, placeOf, pullOf, type Item, type Kart, type Tone } from "./kart";

/* THE KART RACE, DRAWN (owner, 2026-11-30: make the race screen play like Mario Kart; LIGHT
 * accelerates, NEUTRAL slows you down, HEAVY uses the item you hold, one item an autopilot). The
 * rules are kart.ts, untouched.
 *
 * ON THE RIVER (owner, 2026-12-01, of the first cut: "it's just dots ... not like Mario Kart at
 * all ... our boat race game is significantly better ... that's what we should use"): the river
 * race's world and boats (screens/RiverRace.tsx, its sprites shared): the crawler's hero in a
 * scull, the other rowers in theirs, oars on their stroke, torches on the banks; but bright ("I
 * really liked that high contrast and colorful"): four reaches of the crawler's river a lap, each
 * a loud colour, red-and-white kerbs, mown stripes on the banks, rainbow item boxes.
 *
 * A LAP IS 1,000 M ("a course that's like 1K long ... it takes like 1K to go through a lap"): one
 * closed river, laid down once; a 2K is two laps, a 1.5K a lap and a half to its own line. The
 * camera rides behind the rower and turns with the river, so the course always runs up the page
 * (across it, on its side).
 *
 * IT FLIES ("I should be looking at the screen being like, wow, I'm really flying ... it doesn't
 * mean our pace actually has to change"): a rowed meter is drawn ~40 px (the river race draws it
 * 6), so the water, the kerbs and the torches stream past at seven times the river race's speed;
 * streaks on the water and wakes stretch with the speed, and on a boost or the autopilot speed
 * lines come in from the edges. The meters to go and the pace are the monitor's, true.
 *
 * EVERYONE ROWING NOW IS ON THE LAP ("show everyone who is rowing at that time on this course"):
 * every rower on a monitor this minute (api/row100k/app/live/now, live/watch.ts useLiveNow) rows
 * the lap at their meters round 1,000, carried on at their split between words: a white boat with
 * LIVE and their name on the water, a red dot on the map in the corner, and the count under it.
 *
 * READ FROM 3 TO 6 FEET (owner, 2026-11-28): the place, the slot, the meters to go and the pace,
 * big, on dark plates over the world; one event at a time across the middle.
 *
 * IN DEVELOPMENT, THE OWNER'S ALONE: the race screen is a kart race for an admin only, over a
 * piece of 1K to 2K (GhostRace.tsx); and "Kart race" beside "Play without rowing" (an admin's
 * only, crawler/ArcadeOptions.tsx) plays it with no rower, a press a pull (KartPlaytest). */

const INK = "#120F1C";
const PLATE = "rgba(18,15,28,0.84)";
const NEON = "#39FF88";
const ORANGE = "#FF8A1F";
const LANES = 5;
const MID = 2;
/* the ghosts' lanes, the nearest finish first: beside the rower, then out */
const RIVAL_LANES = [1, 3, 0, 4];
export const ITEM_COLOR: Record<Item, string> = { autopilot: "#2EE6FF", wake: ORANGE, shield: "#B388FF", boost: "#FFD23F" };
const TONE: Record<Tone, string> = { go: NEON, bad: "#FF2D55", item: "#FFFFFF", done: "#FFD23F" };
const PULL_COLOR: Record<"light" | "neutral" | "heavy", string> = { light: NEON, neutral: "#FFFFFF", heavy: ORANGE };
const RAINBOW = ["#FF2D55", "#FF8A1F", "#FFD23F", "#39FF88", "#2EE6FF", "#B388FF"];
const EVENT_S = 2.2;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const n1 = (v: number) => (Math.round(v * 10) / 10).toString();
const strHash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return h;
};
const wrapA = (a: number) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

/* ---- the lap: one closed river of 1,000 m ------------------------------- */

const LAP = 1000;
const lapOf = (m: number) => ((m % LAP) + LAP) % LAP;
/* Its heading turns once round, with bends on it, an S every 35 m or so; the half meter that does
 * not close is spread along the lap. Checked by hand: no bend tighter than a 17 m radius, and no
 * reach of it comes nearer another than the 28 m it rows between them. */
const BENDS: [number, number, number][] = [
  [3, 0.4, 0.3],
  [6, 0.3, 1.0],
  [14, 0.35, 2.0],
  [23, 0.12, 0.4],
];
type Loop = { xs: Float32Array; ys: Float32Array; th: Float32Array; mini: { x0: number; y0: number; span: number } };
let LOOP: Loop | null = null;
function loop(): Loop {
  if (LOOP) return LOOP;
  const ds = 0.25;
  const n = LAP / ds;
  const X = new Float64Array(n + 1);
  const Y = new Float64Array(n + 1);
  let x = 0;
  let y = 0;
  for (let i = 0; i < n; i++) {
    const s = i * ds;
    let a = (2 * Math.PI * s) / LAP;
    for (const [k, amp, ph] of BENDS) a += amp * Math.sin((2 * Math.PI * k * s) / LAP + ph);
    x += Math.sin(a) * ds;
    y -= Math.cos(a) * ds;
    X[i + 1] = x;
    Y[i + 1] = y;
  }
  const xs = new Float32Array(LAP);
  const ys = new Float32Array(LAP);
  for (let m = 0; m < LAP; m++) {
    const i = m / ds;
    xs[m] = X[i] - (x * i) / n;
    ys[m] = Y[i] - (y * i) / n;
  }
  const th = new Float32Array(LAP);
  for (let m = 0; m < LAP; m++) {
    const j = (m + 1) % LAP;
    th[m] = Math.atan2(xs[j] - xs[m], -(ys[j] - ys[m]));
  }
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (let m = 0; m < LAP; m++) {
    x0 = Math.min(x0, xs[m]);
    y0 = Math.min(y0, ys[m]);
    x1 = Math.max(x1, xs[m]);
    y1 = Math.max(y1, ys[m]);
  }
  const span = Math.max(x1 - x0, y1 - y0);
  LOOP = { xs, ys, th, mini: { x0: x0 - (span - (x1 - x0)) / 2, y0: y0 - (span - (y1 - y0)) / 2, span } };
  return LOOP;
}
type Pose = { x: number; y: number; th: number; tx: number; ty: number; nx: number; ny: number };
/* Where `m` race meters and `lat` px across the water is, in world px (`U` px a meter). */
function poseAt(m: number, lat: number, U: number): Pose {
  const L = loop();
  const p = lapOf(m);
  const i = Math.floor(p) % LAP;
  const j = (i + 1) % LAP;
  const u = p - Math.floor(p);
  const t = L.th[i] + wrapA(L.th[j] - L.th[i]) * u;
  const x = (L.xs[i] + (L.xs[j] - L.xs[i]) * u) * U;
  const y = (L.ys[i] + (L.ys[j] - L.ys[i]) * u) * U;
  const c = Math.cos(t);
  const s = Math.sin(t);
  return { x: x + c * lat, y: y + s * lat, th: t, tx: s, ty: -c, nx: c, ny: s };
}

/* ---- four reaches a lap, each a loud colour ------------------------------- */

type Pz = { grass: string; mow: string; kA: string; kB: string; water: string; deep: string; shal: string; t1: string; t2: string };
const REACH_M = LAP / 4;
const REACHES: { zone: number; P: Pz }[] = [
  { zone: 0, P: { grass: "#2FD35B", mow: "#1FAE48", kA: "#FF2D55", kB: "#FFFFFF", water: "#22B5FF", deep: "#0A7BE0", shal: "#8BE3FF", t1: "#FFD23F", t2: "#FF4FA0" } },
  { zone: 2, P: { grass: "#FF9F1C", mow: "#E07C00", kA: "#7A2BFF", kB: "#FFFFFF", water: "#00D1C1", deep: "#00968C", shal: "#9BF6EE", t1: "#FF2D55", t2: "#39FF88" } },
  { zone: 4, P: { grass: "#9B5CFF", mow: "#7A3BE6", kA: "#FFD23F", kB: "#1A1030", water: "#3DE0FF", deep: "#1677E8", shal: "#B5F3FF", t1: "#39FF88", t2: "#FF8A1F" } },
  { zone: 7, P: { grass: "#FF4FA0", mow: "#E02D80", kA: "#39FF88", kB: "#FFFFFF", water: "#4C7DFF", deep: "#2440D8", shal: "#A8BEFF", t1: "#FFD23F", t2: "#2EE6FF" } },
];
const BLEND = 14;
const PZC = new Map<string, Pz>();
const reachAt = (m: number) => Math.floor(lapOf(m) / REACH_M) % REACHES.length;
/* The colours at a meter: its reach's, or two reaches' mixed across a seam in eighths. */
function palAt(m: number): { key: string; P: Pz } {
  const p = lapOf(m);
  const seam = Math.round(p / REACH_M) * REACH_M;
  const d = p - seam;
  const z = reachAt(m);
  if (Math.abs(d) >= BLEND) return { key: `z${z}`, P: REACHES[z].P };
  const za = (Math.round(seam / REACH_M) + REACHES.length - 1) % REACHES.length;
  const zb = Math.round(seam / REACH_M) % REACHES.length;
  const q = Math.round(((d + BLEND) / (2 * BLEND)) * 8) / 8;
  if (q <= 0) return { key: `z${za}`, P: REACHES[za].P };
  if (q >= 1) return { key: `z${zb}`, P: REACHES[zb].P };
  const key = `${za}>${zb}@${q}`;
  let P = PZC.get(key);
  if (!P) {
    const A = REACHES[za].P;
    const B = REACHES[zb].P;
    const out = {} as Pz;
    for (const k of Object.keys(A) as (keyof Pz)[]) out[k] = mixHex(A[k], B[k], q);
    P = out;
    PZC.set(key, P);
  }
  return { key, P };
}

/* ---- the boats' colours -------------------------------------------------- */

const ME_LOOK = { pal: palOf("stone", { ...HERO.stone, c: "#FF2D55", C: "#B0002A", t: "#FFD23F", T: "#C79A00" }, false), hull: "#FFD23F" };
const RIVAL_LOOK = [
  { c: "#2BD84A", C: "#168A2C", hull: "#2BD84A" },
  { c: "#9B5CFF", C: "#5A23C8", hull: "#9B5CFF" },
  { c: "#FF8A1F", C: "#B85500", hull: "#FF8A1F" },
  { c: "#2EE6FF", C: "#0090A8", hull: "#2EE6FF" },
].map((r) => ({ pal: palOf("stone", { ...HERO.stone, c: r.c, C: r.C }, false), hull: r.hull }));
const LIVE_LOOK = { pal: palOf("stone", { ...HERO.stone, c: "#FF2D55", C: "#B0002A", t: "#FFFFFF", T: "#C8C8D0" }, false), hull: "#FFFFFF" };

/* Thirty frames a second while `on`. */
function useFrames(on: boolean) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    let raf = 0,
      last = 0;
    const loopF = (ts: number) => {
      raf = requestAnimationFrame(loopF);
      if (ts - last >= 32) {
        last = ts;
        setN((v) => (v + 1) % 1e9);
      }
    };
    raf = requestAnimationFrame(loopF);
    return () => cancelAnimationFrame(raf);
  }, [on]);
}

/* The four the rower races: the rows that finish nearest `near` (erg/ghosts.ts pickRivals), and
 * pace boats round it where the field is short. */
function rivalsFor(ghosts: Ghost[], near: number): Ghost[] {
  const out = pickRivals(ghosts, 0, near, 4);
  for (const d of [-4, 4, -8, 8]) {
    if (out.length >= 4) break;
    const s = Math.round(near + d);
    if (!out.some((g) => g.id === `pace:${s}`)) out.push(paceBoat(s));
  }
  return out.sort((a, b) => Math.abs(a.seconds - near) - Math.abs(b.seconds - near));
}

/* ---- everyone rowing now, on the lap ------------------------------------- */

/* A rower on a monitor this minute, where they are on the lap. */
export type OnLap = { id: string; name: string; p: number; pace: number; spm: number };
/* Everyone the site says is rowing now but this rower, at their meters round the lap, carried on
 * at their split since the word came (at most 20 s of it). */
function useOnLap(on: boolean): OnLap[] {
  const list = useLiveNow(on);
  const heard = useRef({ list: null as LiveNow[] | null, at: 0 });
  if (heard.current.list !== list) heard.current = { list, at: Date.now() };
  const since = Math.min(20, (Date.now() - heard.current.at) / 1000);
  return list
    .filter((r) => !r.me && r.m > 0)
    .map((r) => ({ id: `now:${r.rowerNumber}`, name: (r.name || `#${r.numStr}`).split(" ")[0].toUpperCase().slice(0, 10), p: lapOf(r.m + (r.pace > 60 && r.pace < 400 ? (since * 500) / r.pace : 0)), pace: r.pace, spm: r.spm }));
}

/* ---- the picture -------------------------------------------------------- */

type Drawn = { id: string; m: number; lat: number; hull: string; pal: Record<string, string>; palId: string; spm: number; v: number; kind: "me" | "rival" | "live"; label?: string; /* the item rings: what, its colour, its dash */ rings?: [string, string, string | undefined][]; boosted?: boolean };

export function KartView({ kart, width, height, paces, pace, spm, others, onPull }: { kart: Kart; width: number; height: number; /* each boat's average split, by id */ paces: Record<string, number>; /* the rower's split this stroke (s/500 m), 0 when stopped */ pace: number; /* the rower's rate, for the oars */ spm: number; /* everyone else rowing now, round the lap */ others: OnLap[]; /* the Playtest: the chips are its buttons */ onPull?: (p: "light" | "neutral" | "heavy") => void }) {
  const side = width > height;
  const chipH = side ? 62 : 80;
  const worldH = Math.max(140, height - chipH);
  const S0 = Math.min(width, worldH);
  /* THE SCALE: a rowed meter is U px; the boats keep the river race's size. */
  const U = clamp(S0 / 9, 34, 90);
  const RW = S0 * 0.34;
  const LW = (RW * 2) / 5.4;
  const KW = Math.max(9, S0 * 0.03);
  const SC = Math.max(2, Math.round(S0 / 190));
  const now = Date.now();

  const me = meOf(kart);
  const myM = metersOf(kart, me);
  const st = useRef({ at: 0, lastM: 0, spd: 0, rot: null as number | null, place: 0, passAt: 0, lap: 1, lapAt: 0 }).current;
  const dt = st.at ? Math.min(0.25, (now - st.at) / 1000) : 0;
  st.at = now;
  if (myM + 5 < st.lastM) {
    st.spd = 0;
    st.rot = null;
    st.lap = 1;
    st.lapAt = 0;
    st.place = 0;
  }
  if (dt > 0) {
    const v = clamp((myM - st.lastM) / dt, 0, 15);
    st.spd += (v - st.spd) * Math.min(1, dt * 3);
  }
  st.lastM = myM;
  const spdN = clamp(st.spd / 5, 0, 1.6);
  const boosting = me.auto > 0 || me.v > 1 || kart.t - me.flash < 1.2;

  /* THE CAMERA rides behind the rower and turns with the river, eased. */
  const pose = (m: number, lat: number) => poseAt(m, lat, U);
  const ahead = pose(myM + 2.5, 0).th;
  const want = (side ? Math.PI / 2 : 0) - ahead;
  st.rot = st.rot === null ? want : st.rot + wrapA(want - st.rot) * Math.min(1, dt * 3.5);
  const rot = st.rot;
  const cR = Math.cos(rot);
  const sR = Math.sin(rot);
  const cam = pose(myM, 0);
  const ax = side ? width * 0.3 : width * 0.5;
  const ay = side ? worldH * 0.55 : worldH * 0.7;
  const toS = (x: number, y: number): [number, number] => {
    const dx = x - cam.x;
    const dy = y - cam.y;
    return [ax + cR * dx - sR * dy, ay + sR * dx + cR * dy];
  };
  const P = (m: number, lat: number) => {
    const p = pose(m, lat);
    return toS(p.x, p.y);
  };
  const pt = (m: number, lat: number) => {
    const [x, y] = P(m, lat);
    return `${n1(x)} ${n1(y)}`;
  };
  const fwdPx = side ? width - ax : ay;
  const backPx = side ? ax : worldH - ay;
  const reach = Math.hypot(width, worldH) * 0.15 + RW * 1.4;
  const mLo = Math.floor(myM - (backPx + reach) / U);
  const mHi = Math.ceil(myM + (fwdPx + reach) / U);
  const inView = (sx: number, sy: number, pad = 60) => sx > -pad && sy > -pad && sx < width + pad && sy < worldH + pad;

  const out: ReactNode[] = [];
  const fills = new Map<string, string>();
  const quad = (c: string, m0: number, m1: number, a: number, b: number) => fills.set(c, (fills.get(c) ?? "") + `M${pt(m0, a)}L${pt(m1, a)}L${pt(m1, b)}L${pt(m0, b)}Z`);
  const flush = (key: string) => {
    for (const [c, d] of fills) out.push(<Path key={`${key}${c}`} d={d} fill={c} />);
    fills.clear();
  };

  /* 1. THE RIVER: its middle as a line, stroked from the banks in to the deep water, a reach at a time. */
  const segs: { key: string; P: Pz; d: string }[] = [];
  {
    let cur = "";
    let curP: Pz | null = null;
    let d = "";
    let last = "";
    for (let m = mLo; m <= mHi; m++) {
      const pa = palAt(m);
      const p = pt(m, 0);
      if (pa.key !== cur) {
        if (d && curP) segs.push({ key: cur, P: curP, d: d + `L${p}` });
        cur = pa.key;
        curP = pa.P;
        d = last ? `M${last}L${p}` : `M${p}`;
      } else d += `L${p}`;
      last = p;
    }
    if (d && curP) segs.push({ key: cur, P: curP, d });
  }
  const stroke = (li: string, hw: number, col: (P: Pz) => string) => {
    for (const s of segs) out.push(<Path key={`r${li}:${s.key}`} d={s.d} stroke={col(s.P)} strokeWidth={hw * 2} strokeLinejoin="round" strokeLinecap="round" fill="none" />);
  };
  stroke("g", RW * 4, (Pp) => Pp.grass);
  /* mown stripes across the banks, two meters a stripe: they stream past */
  for (let m = Math.floor(mLo / 2) * 2; m <= mHi; m += 2) {
    if ((m / 2) % 2 === 0) continue;
    const c = palAt(m).P.mow;
    for (const s of [-1, 1]) quad(c, m, m + 2, s * (RW + KW + 4), s * RW * 3.4);
  }
  flush("mow");
  stroke("o", RW + KW + 3, () => INK);
  /* red and white kerbs, a meter a block */
  for (let m = mLo; m <= mHi; m++) {
    const Pp = palAt(m).P;
    for (const s of [-1, 1]) quad(m % 2 ? Pp.kA : Pp.kB, m, m + 1, s * RW, s * (RW + KW));
  }
  flush("kerb");
  stroke("i", RW + 2, () => INK);
  stroke("s", RW, (Pp) => Pp.shal);
  stroke("w", RW * 0.74, (Pp) => Pp.water);
  stroke("d", RW * 0.36, (Pp) => Pp.deep);

  /* 2. Streaks on the water: fixed in it, stretched by the speed, so they pour past. */
  {
    let d = "";
    const len = 0.3 + spdN * 1.1;
    for (let m = mLo; m <= mHi; m++) {
      for (const k of [0, 1]) {
        const lat = (hash2(m, 7 + k, 3) * 2 - 1) * (RW - 14);
        const f = m + hash2(m, 9 + k, 3);
        const [x0, y0] = P(f, lat);
        if (!inView(x0, y0, 20)) continue;
        const [x1, y1] = P(f - len, lat);
        d += `M${n1(x0)} ${n1(y0)}L${n1(x1)} ${n1(y1)}`;
      }
    }
    if (d) out.push(<Path key="streaks" d={d} stroke="#FFFFFF" strokeWidth={Math.max(2.5, SC * 1.2)} strokeLinecap="round" opacity={0.55} />);
  }

  /* 3. The lap lines and the finish, chequered across the water. */
  const laps = Math.max(1, Math.ceil(kart.dist / LAP - 1e-9));
  const lines: number[] = [];
  for (let k = Math.max(0, Math.ceil(mLo / LAP)); k * LAP <= Math.min(mHi, kart.dist); k++) lines.push(k * LAP);
  if (kart.dist % LAP && kart.dist >= mLo && kart.dist <= mHi) lines.push(kart.dist);
  const things: { y: number; d: ReactNode }[] = [];
  for (const lm of lines) {
    const n = 10;
    const sq = (RW * 2) / n;
    for (let i = 0; i < n; i++)
      for (let r = 0; r < 2; r++) {
        const m0 = lm + (r * sq) / U;
        quad((i + r) % 2 ? INK : "#FFFFFF", m0, m0 + sq / U, -RW + i * sq, -RW + (i + 1) * sq);
      }
    for (const s of [-1, 1]) {
      const [sx, sy] = P(lm, s * (RW + KW + 16));
      if (!inView(sx, sy)) continue;
      const f = Math.floor((now / 1000) * 9 + s + 1) % 3;
      things.push({
        y: sy,
        d: (
          <G key={`ln${lm}:${s}`}>
            <Rect x={sx - 3 * SC} y={sy - 22 * SC} width={6 * SC} height={22 * SC} fill={INK} />
            <Rect x={sx - 2 * SC} y={sy - 21 * SC} width={4 * SC} height={20 * SC} fill={lm === kart.dist ? "#FFD23F" : "#FFFFFF"} />
            {sprite(`lf${lm}:${s}`, flameSpr("stone", f), sx, sy - 21 * SC, SC)}
          </G>
        ),
      });
    }
  }
  flush("line");

  /* 4. The item boxes, spinning in the rainbow; gone from a lane once its boat has rowed through. */
  const laneOf = new Map<string, number>([[me.id, MID]]);
  kart.boats.slice(1).forEach((b, i) => laneOf.set(b.id, RIVAL_LANES[i % RIVAL_LANES.length]));
  const bs = Math.min(LW * 0.5, 30 * (SC / 2));
  kart.boxes.forEach((bm, bi) => {
    if (bm < mLo || bm > mHi) return;
    for (let l = 0; l < LANES; l++) {
      const owner = kart.boats.find((b) => laneOf.get(b.id) === l);
      if (owner && (owner.me ? owner.box > bi : metersOf(kart, owner) >= bm)) continue;
      const [x, y] = P(bm, (l - MID) * LW);
      if (!inView(x, y)) continue;
      const spin = ((now / 6) + l * 25 + bi * 40) % 360;
      const col = RAINBOW[(Math.floor(now / 160) + l + bi) % RAINBOW.length];
      out.push(
        <G key={`bx${bi}-${l}`}>
          <Rect x={x - bs / 2} y={y - bs / 2} width={bs} height={bs} rx={bs * 0.18} fill={col} stroke={INK} strokeWidth={3} transform={`rotate(${n1(spin)} ${n1(x)} ${n1(y)})`} />
          <SvgText x={x} y={y + bs * 0.24} fontSize={bs * 0.66} fontFamily={F.black} fill="#FFFFFF" stroke={INK} strokeWidth={1.5} textAnchor="middle">
            ?
          </SvgText>
        </G>,
      );
    }
  });
  /* the wakes thrown: an orange wash across the water */
  kart.wakes.forEach((w, wi) => {
    if (w.m < mLo || w.m > mHi) return;
    let d = "";
    const n = 14;
    for (let i = 0; i <= n; i++) d += `${i ? "L" : "M"}${pt(w.m + (i % 2 ? 0.35 : -0.35), -RW + (i / n) * RW * 2)} `;
    out.push(<Path key={`wk${wi}a`} d={d} stroke={INK} strokeWidth={10} fill="none" strokeLinejoin="round" />);
    out.push(<Path key={`wk${wi}b`} d={d} stroke={ORANGE} strokeWidth={6} fill="none" strokeLinejoin="round" />);
  });

  /* 5. The banks: torches and round trees, back to front with the boats. */
  for (let m = Math.ceil(mLo / 5) * 5; m <= mHi; m += 5) {
    const s = (m / 5) % 2 ? 1 : -1;
    const [sx, sy] = P(m, s * (RW + KW + 14));
    if (!inView(sx, sy)) continue;
    const f = Math.floor((now / 1000) * 9 + hash2(m, 1, 4) * 10) % 3;
    things.push({
      y: sy,
      d: (
        <G key={`tc${m}`}>
          <Rect x={Math.round(sx) - 2 * SC} y={Math.round(sy) - 9 * SC} width={4 * SC} height={10 * SC} fill={INK} />
          <Rect x={Math.round(sx) - SC} y={Math.round(sy) - 8 * SC} width={2 * SC} height={9 * SC} fill="#FFFFFF" />
          {sprite(`tf${m}`, flameSpr("stone", f), sx, sy - 8 * SC, SC)}
        </G>
      ),
    });
  }
  for (let m = Math.ceil(mLo / 3) * 3; m <= mHi; m += 3) {
    for (const s of [-1, 1]) {
      const h = hash2(m, s + 5, 21);
      if (h > 0.5) continue;
      const [sx, sy] = P(m + 1.5, s * (RW + KW + 34 + h * RW * 1.4));
      if (!inView(sx, sy)) continue;
      const Pp = palAt(m).P;
      const r = (7 + h * 12) * SC * 0.6;
      const c = hash2(m, s, 22) < 0.5 ? Pp.t1 : Pp.t2;
      things.push({
        y: sy,
        d: (
          <G key={`tr${m}:${s}`}>
            <Rect x={sx - SC * 1.5} y={sy - r} width={SC * 3} height={r} fill={INK} />
            <Circle cx={sx} cy={sy - r * 1.6} r={r} fill={c} stroke={INK} strokeWidth={3} />
            <Circle cx={sx - r * 0.35} cy={sy - r * 1.95} r={r * 0.3} fill="#FFFFFF" opacity={0.55} />
          </G>
        ),
      });
    }
  }

  /* 6. The boats: the rower, the four in the race, and everyone else rowing now. */
  const boats: Drawn[] = [];
  kart.boats.forEach((b, i) => {
    const m = metersOf(kart, b);
    const look = b.me ? ME_LOOK : RIVAL_LOOK[i % RIVAL_LOOK.length];
    const p = paces[b.id] ?? 0;
    const rings: [string, string, string | undefined][] = [];
    const boosted = kart.t - b.flash < 1 && b.slow === 0;
    boats.push({ id: b.id, m, lat: ((laneOf.get(b.id) ?? MID) - MID) * LW, hull: look.hull, pal: look.pal, palId: b.me ? "kme" : `kr${i % RIVAL_LOOK.length}`, spm: b.me ? spm : b.finish !== null ? 0 : b.spm, v: b.me ? spdN : p > 0 ? 500 / p / 5 : 0.8, kind: b.me ? "me" : "rival", label: !b.me && p > 0 ? paceDigits(p) : undefined, rings, boosted: boosted || b.v > 1 || b.auto > 0 });
    if (b.auto > 0) rings.push(["auto", ITEM_COLOR.autopilot, undefined]);
    if (b.shield) rings.push(["shield", ITEM_COLOR.shield, "6 4"]);
    if (b.slow > 0) rings.push(["slow", ORANGE, "3 5"]);
  });
  for (const o of others) {
    const m = o.p + LAP * Math.round((myM - o.p) / LAP);
    const lane = Math.floor(hash2(strHash(o.id), 1, 31) * 4);
    boats.push({ id: o.id, m, lat: (lane - 1.5) * LW, hull: LIVE_LOOK.hull, pal: LIVE_LOOK.pal, palId: "klive", spm: o.spm > 0 ? o.spm : 24, v: o.pace > 0 ? 500 / o.pace / 5 : 0.6, kind: "live", label: o.name });
  }
  const wakes: string[] = [];
  const tags: ReactNode[] = [];
  for (const b of boats) {
    if (b.m < mLo - 2 || b.m > mHi + 2) continue;
    const p = pose(b.m, b.lat);
    const [sx, sy] = toS(p.x, p.y);
    if (!inView(sx, sy, 80)) continue;
    /* a V of wake off the stern, as long as the boat is fast */
    const stern = (HULL_H * SC * 0.45) / U;
    const wl = 0.4 + clamp(b.v, 0, 1.6) * 1.3;
    const spread = LW * 0.35;
    wakes.push(`M${pt(b.m - stern - wl, b.lat - spread)}L${pt(b.m - stern, b.lat)}L${pt(b.m - stern - wl, b.lat + spread)}`);
    things.push({ y: sy, d: drawBoat(b, p, sx, sy) });
    if (b.label) {
      const live = b.kind === "live";
      const fs = live ? 15 : 18;
      const w = live ? Math.max(64, b.label.length * fs * 0.72 + 16) : 46;
      const [tx, ty] = [sx, sy - 24 * SC];
      tags.push(
        <G key={`tag${b.id}`}>
          <Rect x={tx - w / 2} y={ty - fs - 6} width={w} height={fs + 12} rx={(fs + 12) / 2} fill={live ? "#FF2D55" : INK} stroke="#FFFFFF" strokeWidth={2} />
          <SvgText x={tx} y={ty + 1} fontSize={fs} fontFamily={F.black} fill="#FFFFFF" textAnchor="middle">
            {b.label}
          </SvgText>
          {live ? (
            <SvgText x={tx} y={ty - fs - 10} fontSize={12} fontFamily={F.black} fill="#FFFFFF" stroke={INK} strokeWidth={3} textAnchor="middle">
              LIVE
            </SvgText>
          ) : null}
        </G>,
      );
    }
  }
  if (wakes.length) out.push(<Path key="wakes" d={wakes.join("")} stroke="#FFFFFF" strokeWidth={Math.max(3, SC * 1.5)} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.85} />);
  things.sort((a, b) => a.y - b.y).forEach((o) => out.push(o.d));
  out.push(...tags);

  function drawBoat(b: Drawn, p: Pose, sx: number, sy: number): ReactNode {
    const hs = hullSpr("stone", b.hull, false);
    const deg = ((p.th + rot) * 180) / Math.PI;
    const rowing = b.spm > 0;
    const ph = rowing ? ((kart.t * b.spm) / 60 + phaseOf(b.id)) % 1 : 0.6;
    const { angle, wet } = oarAngle(ph);
    const oars: ReactNode[] = [];
    for (const s of [-1, 1]) {
      const pxw = p.x + p.nx * s * 5 * SC - p.tx * 2 * SC;
      const pyw = p.y + p.ny * s * 5 * SC - p.ty * 2 * SC;
      const dx = p.nx * s * Math.cos(angle) + p.tx * Math.sin(angle);
      const dy = p.ny * s * Math.cos(angle) + p.ty * Math.sin(angle);
      const [lhx, lhy] = toS(pxw - dx * 4 * SC, pyw - dy * 4 * SC);
      const [bx, by] = toS(pxw + dx * 9 * SC, pyw + dy * 9 * SC);
      const [tx, ty] = toS(pxw + dx * 13 * SC, pyw + dy * 13 * SC);
      oars.push(
        <G key={`o${s}`}>
          <Path d={`M${n1(lhx)} ${n1(lhy)}L${n1(bx)} ${n1(by)}`} stroke={INK} strokeWidth={SC * 1.2} />
          <Path d={`M${n1(bx)} ${n1(by)}L${n1(tx)} ${n1(ty)}`} stroke={wet ? mixHex(b.hull, "#000000", 0.3) : b.hull} strokeWidth={2.2 * SC} strokeLinecap="round" />
        </G>,
      );
    }
    const [hx, hy] = toS(p.x - p.tx * 3 * SC, p.y - p.ty * 3 * SC);
    const hero = heroSpr("stone", b.palId, b.pal, rowing ? heroFrame(ph) : 3);
    const rings = b.rings ?? [];
    /* a boost: a flame off the stern */
    let flame: ReactNode = null;
    if (b.boosted) {
      const back = (HULL_H * SC * 0.5) / U;
      const fl = 0.9 + 0.3 * Math.sin(now / 40);
      flame = (
        <G>
          <Path d={`M${pt(b.m - back, b.lat - 3 * SC)}L${pt(b.m - back - fl, b.lat)}L${pt(b.m - back, b.lat + 3 * SC)}Z`} fill={ORANGE} stroke={INK} strokeWidth={2} />
          <Path d={`M${pt(b.m - back, b.lat - 1.5 * SC)}L${pt(b.m - back - fl * 0.55, b.lat)}L${pt(b.m - back, b.lat + 1.5 * SC)}Z`} fill="#FFD23F" />
        </G>
      );
    }
    return (
      <G key={`b${b.id}`}>
        {flame}
        <G transform={`translate(${n1(sx)} ${n1(sy)}) rotate(${n1(deg)}) scale(${SC}) translate(${-hs.w / 2} ${-hs.h / 2})`}>
          {hs.paths.map((q, i) => (
            <Path key={i} d={q.d} fill={q.c} />
          ))}
        </G>
        {oars}
        {sprite("h", hero, hx, hy + 5 * SC, SC)}
        {rings.map(([k, c, dash]) => (
          <Circle key={k} cx={sx} cy={sy} r={19 * SC} stroke={c} strokeWidth={4} fill="none" strokeDasharray={dash} />
        ))}
      </G>
    );
  }

  /* 7. SPEED LINES from the edges, on a boost or the autopilot, and faintly at a fast clip. */
  const lineN = boosting ? 18 : spdN > 0.85 ? 8 : 0;
  if (lineN) {
    const bucket = Math.floor(now / 70);
    const R = Math.hypot(width, worldH) * 0.6;
    let d = "";
    for (let i = 0; i < lineN; i++) {
      const a = hash2(bucket, i, 5) * Math.PI * 2;
      const r0 = R * (0.75 + hash2(bucket, i, 6) * 0.2);
      const len = R * (0.14 + hash2(bucket, i, 7) * 0.14) * (boosting ? 1.4 : 1);
      d += `M${n1(ax + Math.cos(a) * r0)} ${n1(ay + Math.sin(a) * r0)}L${n1(ax + Math.cos(a) * (r0 - len))} ${n1(ay + Math.sin(a) * (r0 - len))}`;
    }
    out.push(<Path key="speed" d={d} stroke="#FFFFFF" strokeWidth={boosting ? 4 : 2.5} strokeLinecap="round" opacity={boosting ? 0.8 : 0.4} />);
  }

  /* ---- the words ---- */
  const place = placeOf(kart, me.id);
  if (st.place && place < st.place && kart.t > 2) st.passAt = now;
  st.place = place;
  const flash = st.passAt ? Math.max(0, 0.3 - (now - st.passAt) / 1200) : 0;
  const lap = clamp(Math.floor(Math.max(0, myM) / LAP) + 1, 1, laps);
  if (lap > st.lap) {
    st.lap = lap;
    st.lapAt = now;
  }
  const lapWord = st.lapAt && now - st.lapAt < 2000 ? (lap === laps ? "FINAL LAP" : `LAP ${lap}`) : null;
  const toGo = me.finish !== null ? 0 : Math.max(0, Math.ceil(kart.dist - me.real));
  const ev = kart.ev && (kart.ev.tone === "done" || kart.t - kart.ev.at < EVENT_S) ? kart.ev : null;
  const gas = Math.min(1, gasOf(me));
  const slot = me.item;
  const pull: "light" | "neutral" | "heavy" | null = me.pull === "heavy+" ? "heavy" : me.pull;
  const big = side ? 42 : 50;
  const paceWord = pace > 60 && pace < 600 ? `${Math.floor(pace / 60)}:${String(Math.floor(pace % 60)).padStart(2, "0")}` : "-:--";
  const reachName = ZONES[REACHES[reachAt(myM)].zone].n.toUpperCase();

  /* the lap from above: every boat a dot, everyone rowing now in red */
  const mm = side ? 92 : 112;
  const L = loop();
  const mini = useMemo(() => {
    const k = (mm - 14) / L.mini.span;
    let d = "";
    for (let m = 0; m <= LAP; m += 10) d += `${m ? "L" : "M"}${n1(7 + (L.xs[m % LAP] - L.mini.x0) * k)} ${n1(7 + (L.ys[m % LAP] - L.mini.y0) * k)}`;
    return { d: d + "Z", k };
  }, [mm, L]);
  const dot = (m: number) => {
    const i = Math.floor(lapOf(m)) % LAP;
    return [7 + (L.xs[i] - L.mini.x0) * mini.k, 7 + (L.ys[i] - L.mini.y0) * mini.k];
  };

  const chip = (p: "light" | "neutral" | "heavy", word: string, does: string) => {
    const on = pull === p;
    const col = PULL_COLOR[p];
    const body = (
      <>
        <Text style={{ fontFamily: F.black, fontSize: side ? 18 : 21, color: on ? INK : col }}>{word}</Text>
        <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? INK : "rgba(255,255,255,0.8)", marginTop: 1 }}>{does}</Text>
      </>
    );
    const style = { flex: 1, alignItems: "center" as const, justifyContent: "center" as const, borderRadius: 14, borderWidth: 3, borderColor: col, backgroundColor: on ? col : "rgba(255,255,255,0.06)" };
    return onPull ? (
      <Pressable key={p} accessibilityRole="button" accessibilityLabel={`${word}: ${does}`} onPressIn={() => onPull(p)} style={style}>
        {body}
      </Pressable>
    ) : (
      <View key={p} style={style}>
        {body}
      </View>
    );
  };
  const plate = { backgroundColor: PLATE, borderRadius: 14, borderWidth: 2, borderColor: "rgba(255,255,255,0.9)", paddingHorizontal: 12, paddingVertical: 6 };
  const label = { fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.4, color: "rgba(255,255,255,0.8)" };

  return (
    <View style={{ width, height, backgroundColor: INK }}>
      <View style={{ width, height: worldH, overflow: "hidden", backgroundColor: palAt(myM).P.grass }}>
        <Svg width={width} height={worldH}>
          {out}
          {flash > 0 ? <Rect x={0} y={0} width={width} height={worldH} fill="#FFFFFF" opacity={flash} /> : null}
        </Svg>

        {/* top: the place and the lap, the slot, the meters to go */}
        <View pointerEvents="none" style={{ position: "absolute", left: 10, right: 10, top: 10, flexDirection: "row", alignItems: "flex-start" }}>
          <View style={[plate, { minWidth: side ? 110 : 116 }]}>
            <View style={{ flexDirection: "row", alignItems: "baseline" }}>
              <Text style={{ fontFamily: F.black, fontSize: big, lineHeight: big * 1.12, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{place}</Text>
              <Text style={{ fontFamily: F.black, fontSize: big * 0.42, color: "#FFFFFF" }}>{ordinal(place).slice(String(place).length)}</Text>
              <Text style={{ fontFamily: F.bold, fontSize: big * 0.34, color: "rgba(255,255,255,0.6)", marginLeft: 6 }}>{`/${kart.boats.length}`}</Text>
            </View>
            <Text style={label}>{`LAP ${lap}/${laps}`}</Text>
          </View>
          <View style={{ flex: 1, alignItems: "center" }}>
            <View style={{ width: side ? 120 : 112, height: big * 1.12 + 28, borderRadius: 14, borderWidth: 4, borderColor: slot ? ITEM_COLOR[slot] : "rgba(255,255,255,0.5)", backgroundColor: PLATE, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: F.black, fontSize: slot === "autopilot" ? 16 : 20, color: slot ? ITEM_COLOR[slot] : "rgba(255,255,255,0.4)" }}>{slot ? ITEM_NAME[slot].toUpperCase() : "—"}</Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <View style={[plate, { alignItems: "flex-end", minWidth: side ? 110 : 116 }]}>
              <Text style={{ fontFamily: F.black, fontSize: big, lineHeight: big * 1.12, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{toGo}</Text>
              <Text style={label}>M TO GO</Text>
            </View>
            {/* the lap from above, and how many are rowing on it now */}
            <View style={[plate, { marginTop: 8, paddingHorizontal: 4, paddingVertical: 4, alignItems: "center" }]}>
              <Svg width={mm} height={mm}>
                <Path d={mini.d} stroke="#FFFFFF" strokeWidth={6} fill="none" strokeLinejoin="round" />
                <Path d={mini.d} stroke="#22B5FF" strokeWidth={3} fill="none" strokeLinejoin="round" />
                {(() => {
                  const [x, y] = dot(0);
                  return <Rect x={x - 4} y={y - 4} width={8} height={8} fill="#FFFFFF" stroke={INK} strokeWidth={1.5} />;
                })()}
                {others.map((o) => {
                  const [x, y] = dot(o.p);
                  return <Circle key={o.id} cx={x} cy={y} r={4} fill="#FF2D55" stroke="#FFFFFF" strokeWidth={1.5} />;
                })}
                {kart.boats.slice(1).map((b) => {
                  const [x, y] = dot(metersOf(kart, b));
                  return <Circle key={b.id} cx={x} cy={y} r={3.5} fill="#FFFFFF" stroke={INK} strokeWidth={1.5} />;
                })}
                {(() => {
                  const [x, y] = dot(myM);
                  return <Circle cx={x} cy={y} r={6} fill="#FFD23F" stroke={INK} strokeWidth={2} />;
                })()}
              </Svg>
              {others.length ? (
                <Text style={{ fontFamily: F.black, fontSize: 15, color: "#FF2D55", marginTop: 2 }}>{`${others.length} LIVE`}</Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* one event at a time across the middle; the lap as it turns */}
        {ev ? (
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: worldH * (side ? 0.3 : 0.3), alignItems: "center" }}>
            <View style={{ backgroundColor: PLATE, borderRadius: 16, borderWidth: 3, borderColor: TONE[ev.tone], paddingHorizontal: 18, paddingVertical: 6 }}>
              <Text style={{ fontFamily: F.black, fontSize: side ? 36 : 40, color: TONE[ev.tone], textAlign: "center" }}>{ev.text.toUpperCase()}</Text>
            </View>
          </View>
        ) : null}
        {lapWord || (!ev && kart.t < 3) ? (
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: worldH * (side ? 0.5 : 0.44), alignItems: "center" }}>
            <Text style={{ fontFamily: F.black, fontSize: side ? 40 : 46, color: "#FFFFFF", textShadowColor: INK, textShadowRadius: 8, textShadowOffset: { width: 0, height: 0 } }}>{lapWord ?? reachName}</Text>
          </View>
        ) : null}

        {/* bottom: this stroke's pace; the gas along the foot */}
        <View pointerEvents="none" style={[plate, { position: "absolute", left: 10, bottom: 18 }]}>
          <Text style={{ fontFamily: F.black, fontSize: big, lineHeight: big * 1.12, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{paceWord}</Text>
          <Text style={label}>PACE</Text>
        </View>
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 10, backgroundColor: INK }}>
          <View style={{ width: `${Math.round(gas * 100)}%`, height: 10, backgroundColor: me.auto > 0 ? ITEM_COLOR.autopilot : NEON }} />
        </View>
      </View>
      {/* the three pulls, the last one lit */}
      <View style={{ height: chipH, flexDirection: "row", columnGap: 8, paddingHorizontal: 10, paddingVertical: 8 }}>
        {chip("light", "LIGHT", "Go")}
        {chip("neutral", "NEUTRAL", "Coast")}
        {chip("heavy", "HEAVY", "Throw it")}
      </View>
    </View>
  );
}

/* ---- on the race screen, off the monitor -------------------------------- */

const paceOfWatts = (w: number) => 500 * Math.cbrt(2.8 / w);
const median = (v: number[]): number => (v.length ? [...v].sort((a, b) => a - b)[v.length >> 1] : 0);

export function KartRace({ erg, width, height, active, race }: { erg: Erg; width: number; height: number; active: boolean; race?: Race }) {
  const live = erg.live;
  const dist = kartDist(live.targetM);
  const own = useRace(race ? 0 : live.targetM);
  const field: Ghosts | null = (race ?? own).field;
  const failed = (race ?? own).failed;
  const kart = useRef<Kart | null>(null);
  const rivals = useRef<Ghost[]>([]);
  const target = useRef(120);
  const said = useRef({ at: 0, t: -1, m: -1 });
  const line = useRef<{ t: number; wall: number } | null>(null);
  const stroke = useRef<{ n: number; pending: { w0: number; at: number } | null }>({ n: live.strokes, pending: null });
  useFrames(active);
  const others = useOnLap(active);

  useEffect(() => {
    Promise.all([loadGamePace(), loadTuning()]).catch(() => null);
  }, []);

  /* a new kart for every piece, once the field has answered (or could not) */
  const ghosts = useMemo(() => field?.ghosts ?? [], [field]);
  const ready = !!field || failed;
  const fresh = () => {
    const mine = ghosts.filter((g) => g.kind === "me").map((g) => g.seconds);
    const usual = median(mine) || median(ghosts.map((g) => g.seconds));
    const picked = gamePaceNow();
    target.current = typeof picked === "number" ? picked : usual ? Math.round((usual / dist) * 500) : 120;
    const near = usual || (target.current * dist) / 500;
    rivals.current = rivalsFor(ghosts, near);
    kart.current = createKart({ dist, seed: Date.now() & 0xffff, me: "me", rivals: rivals.current.map((g) => ({ id: g.id, spm: g.spm })) });
    said.current = { at: 0, t: -1, m: -1 };
    line.current = null;
    stroke.current = { n: live.strokes, pending: null };
  };
  if (ready && (!kart.current || kart.current.dist !== dist || live.meters + 5 < said.current.m)) fresh();
  const k = kart.current;
  if (!k) {
    return (
      <View style={{ width, height, backgroundColor: REACHES[0].P.grass, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: F.black, fontSize: 32, color: "#FFFFFF", textShadowColor: INK, textShadowRadius: 8 }}>Lining up</Text>
      </View>
    );
  }

  /* the rower's clock and meters: the monitor's last word, carried on; past the line the clock
   * runs on, so the ghosts row in */
  const now = Date.now();
  const rate = erg.demoCtl ? Math.max(1, erg.demoCtl.speed) : 1;
  if (live.elapsedS !== said.current.t || live.meters !== said.current.m) said.current = { at: now, t: live.elapsedS, m: live.meters };
  const moving = live.awake && !live.ended && live.pace > 0 && live.pace < 600;
  const since = moving ? Math.min(1.5, (now - said.current.at) / 1000) * rate : 0;
  let t = Math.max(0, said.current.t) + since;
  const m = Math.min(dist, Math.max(0, said.current.m) + (moving ? (since * 500) / live.pace : 0));
  if (said.current.m > 0 && (live.ended || m >= dist - 0.01)) {
    if (!line.current) line.current = { t, wall: now };
    t = line.current.t + ((now - line.current.wall) / 1000) * rate;
  } else line.current = null;

  /* a stroke: its split, once its power has come (or a quarter second has gone) */
  const st = stroke.current;
  const fire = (w0: number) => {
    const pace = live.watts !== w0 && live.watts > 0 ? paceOfWatts(live.watts) : live.pace;
    if (pace > 60 && pace < 400) {
      const before = meOf(k).item;
      kartPull(k, pullOf(pace, target.current));
      if (before && !meOf(k).item) buzz.thud();
    }
  };
  if (live.strokes > st.n) {
    if (st.pending) fire(st.pending.w0);
    st.pending = { w0: live.watts, at: now };
    st.n = live.strokes;
  } else if (live.strokes < st.n) st.n = live.strokes;
  if (st.pending && (live.watts !== st.pending.w0 || now - st.pending.at > 250)) {
    const w0 = st.pending.w0;
    st.pending = null;
    fire(w0);
  }

  const real: Record<string, number> = { me: m };
  for (const g of rivals.current) real[g.id] = ghostMeters(g, dist, t);
  if (active || !kartOver(k)) kartStep(k, t, real);

  const paces: Record<string, number> = { me: live.avgPace > 0 ? live.avgPace : target.current };
  for (const g of rivals.current) paces[g.id] = (g.seconds / dist) * 500;
  return <KartView kart={k} width={width} height={height} paces={paces} pace={moving ? live.pace : 0} spm={moving ? live.spm || 24 : 0} others={others} />;
}

/* ---- with no rower ------------------------------------------------------ */

/* THE KART RACE WITHOUT A ROWER (owner, 2026-11-29, of the crawler: "let me play it with a
 * controller ... see is it fun to play"; 2026-11-30: "every time I press it, allow that to be a
 * turn"). As the crawler's Playtest (crawler/Playtest.tsx): each press of Neutral, Light or Heavy
 * (a chip, a key, the controller) is one pull, at once, at a pace inside that pull's band (tune.ts
 * paceFor), and the boat rows on at that pace until the next press; four seconds without one and
 * it stops. The ghosts are the field's rows over the distance, pace boats where it is short; and
 * everyone rowing now is on the lap, as in a real row.
 *
 *   controller  A light · B heavy · X neutral · Start pause · Back restart
 *   keyboard    2 or S light · 3 or D heavy · 1 or A neutral · Space pause · R restart */

const DISTS = [1000, 1500, 2000];
const ACT_OF: Record<"light" | "neutral" | "heavy", Act> = { light: "star", neutral: "none", heavy: "ward" };

export function KartPlaytest({ onClose }: { onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const ins = useSafeAreaInsets();
  const [dist, setDist] = useState(1000);
  const [stop, setStop] = useState(false);
  const [field, setField] = useState<Ghost[] | null>(null);
  const kart = useRef<Kart | null>(null);
  const rivals = useRef<Ghost[]>([]);
  const clock = useRef({ t: 0, m: 0, pace: 0, last: -99 });
  const target = useRef(120);
  const sp = useRef({ stop: false });
  sp.current = { stop };
  const [, setN] = useState(0);
  const others = useOnLap(true);

  /* upright or on its side, while it is up (orient.ts) */
  useEffect(() => turnFree(), []);

  useEffect(() => {
    let on = true;
    setField(null);
    Promise.all([loadGamePace(), loadTuning()])
      .catch(() => null)
      .then(() => api<Ghosts>(`/api/row100k/app/ghosts?meters=${dist}`))
      .then((r) => on && setField(r.ghosts))
      .catch(() => on && setField([]));
    return () => {
      on = false;
    };
  }, [dist]);

  const fresh = () => {
    const picked = gamePaceNow();
    target.current = typeof picked === "number" ? picked : 120;
    const near = (target.current * dist) / 500;
    rivals.current = rivalsFor((field ?? []).filter((g) => g.kind !== "live"), near);
    kart.current = createKart({ dist, seed: Date.now() & 0xffff, me: "me", rivals: rivals.current.map((g) => ({ id: g.id, spm: g.spm })) });
    clock.current = { t: 0, m: 0, pace: 0, last: -99 };
    setN((v) => v + 1);
  };
  useEffect(() => {
    if (field) fresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field]);

  /* A PRESS: one pull, now, at its band's pace. */
  const press = (p: "light" | "neutral" | "heavy") => {
    const k = kart.current;
    if (!k || sp.current.stop) return;
    const pace = paceFor(ACT_OF[p], target.current);
    clock.current.pace = pace;
    clock.current.last = clock.current.t;
    kartPull(k, pullOf(pace, target.current));
  };
  const pressRef = useRef(press);
  pressRef.current = press;
  const freshRef = useRef(fresh);
  freshRef.current = fresh;

  useEffect(() => {
    let raf = 0,
      last = Date.now();
    const btn: boolean[] = [];
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const wall = Date.now();
      const dt = Math.min(0.25, (wall - last) / 1000);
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
        if (edge(0) || edge(12)) pressRef.current("light");
        if (edge(1) || edge(15)) pressRef.current("heavy");
        if (edge(2) || edge(13)) pressRef.current("neutral");
        if (edge(9) || edge(3)) setStop((s) => !s);
        if (edge(8)) freshRef.current();
      }
      const k = kart.current;
      if (!k || sp.current.stop) return;
      const c = clock.current;
      const over = k.boats[0].finish !== null && c.t > (k.boats[0].finish ?? 0) + 3 && kartOver(k);
      if (over) return;
      c.t += dt;
      /* the boat rows at the last press's pace; four seconds without one and it stops */
      if (c.pace > 0 && c.t - c.last < 4) c.m = Math.min(k.dist, c.m + (dt * 500) / c.pace);
      const real: Record<string, number> = { me: c.m };
      for (const g of rivals.current) real[g.id] = ghostMeters(g, k.dist, c.t);
      kartStep(k, c.t, real);
      setN((v) => (v + 1) % 1e9);
    };
    raf = requestAnimationFrame(frame);
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "2" || k === "s") pressRef.current("light");
      else if (k === "3" || k === "d") pressRef.current("heavy");
      else if (k === "1" || k === "a") pressRef.current("neutral");
      else if (k === " ") {
        e.preventDefault();
        setStop((s) => !s);
      } else if (k === "r") freshRef.current();
    };
    if (Platform.OS === "web" && typeof window !== "undefined") window.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(raf);
      if (Platform.OS === "web" && typeof window !== "undefined") window.removeEventListener("keydown", key);
    };
  }, []);

  const chip = (label: string, on: boolean, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ minHeight: 40, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, borderWidth: 2, borderColor: "#FFFFFF", backgroundColor: on ? "#FFFFFF" : "transparent" }}>
      <Text style={{ fontFamily: F.bold, fontSize: 15, color: on ? INK : "#FFFFFF" }}>{label}</Text>
    </Pressable>
  );
  const barH = 56;
  const k = kart.current;
  const c = clock.current;
  const paces: Record<string, number> = { me: c.m > 20 ? (c.t / c.m) * 500 : target.current };
  for (const g of rivals.current) paces[g.id] = (g.seconds / dist) * 500;
  const viewH = height - ins.top - ins.bottom - barH;
  const rowing = c.pace > 0 && c.t - c.last < 4 && !(k && meOf(k).finish !== null);

  return (
    <View style={{ flex: 1, backgroundColor: INK, paddingTop: ins.top, paddingBottom: ins.bottom, paddingLeft: ins.left, paddingRight: ins.right }}>
      <View style={{ height: barH, flexDirection: "row", alignItems: "center", columnGap: 8, paddingHorizontal: 12 }}>
        {chip("Close", false, onClose)}
        <View style={{ flex: 1 }} />
        {DISTS.map((d) => chip(d === 1500 ? "1.5K" : `${d / 1000}K`, dist === d, () => setDist(d)))}
        {chip(stop ? "Go" : "Pause", stop, () => setStop((s) => !s))}
        {chip("Again", false, fresh)}
      </View>
      {k ? (
        <KartView kart={k} width={width - ins.left - ins.right} height={viewH} paces={paces} pace={rowing ? c.pace : 0} spm={rowing ? 26 : 0} others={others} onPull={press} />
      ) : (
        <View style={{ height: viewH, alignItems: "center", justifyContent: "center", backgroundColor: REACHES[0].P.grass }}>
          <Text style={{ fontFamily: F.black, fontSize: 32, color: "#FFFFFF", textShadowColor: INK, textShadowRadius: 8 }}>Lining up</Text>
        </View>
      )}
      {k && meOf(k).finish !== null && meOf(k).finish! <= c.t ? (
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: ins.bottom + 110, alignItems: "center" }}>
          <View style={{ backgroundColor: PLATE, borderRadius: 16, borderWidth: 3, borderColor: "#FFD23F", paddingHorizontal: 20, paddingVertical: 6 }}>
            <Text style={{ fontFamily: F.black, fontSize: 34, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{fmtClock(meOf(k).finish!)}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
