import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { buzz } from "../buzz";
import { DRIVE, ghostMeters, ghostSeconds, leadSeconds, oarAngle, phaseOf, rowerKey, type Ghost } from "../erg/ghosts";
import type { Erg } from "../erg/useErg";
import { useSession } from "../session";
import { F, fmtClock } from "../theme";
import { MID, type Race } from "./GhostRace";

/* THE RIVER RACE (owner, 2026-11-29: "I did see a screenshot of the race. Let's make sure that's
 * in. Make sure that's in the UI. That's in the app, so I can test that"). The prototype
 * (.claude/arcade-art/race-prototype.html) as a page of the live row, the owner's only, beside
 * the race it is drawn from: the same field (/api/row100k/app/ghosts), the same live rowers and
 * the same four in the same lanes (GhostRace.tsx useRace, which picks and trades them; this page
 * only reads `race.rivals`). Nothing here is the race's rules: it is a second drawing of it.
 *
 * YOU NEVER STEER. The meters are the boat's place on one winding river, 1 m rowed is 1 m down
 * the course, the camera stays on the rower and every boat keeps its own line across the water
 * (its lane on the race page is its line here). Strokes only move the oars: the rower's are the
 * monitor's drive and recovery, as on the race page.
 *
 * ONLY THE CLOSE BOATS TALK: a boat within 10 s carries its gap in whole seconds ("+3 s" ahead of
 * the rower, "-1 s" behind); further off a name and nothing else; a close boat off the screen is a
 * chip on the edge it is past. FOUR NUMBERS: place, time, meters to go, the pace of the stroke just
 * pulled in whole seconds. PASSING IS A MOMENT: stars off the rower's boat, the place jumps and the
 * boat passed is named; being passed is a quieter line.
 *
 * ONE WORLD: the river runs through the crawler's ten zones, 500 m each, with its floors, torches
 * and three looks (Stone & torch, Moss & water, Ink & candle; the chip at the foot steps through
 * them). The rower is the crawler's hero in a scull. Drawn with react-native-svg only (no store
 * build): the river is nine stroked lines of its middle, the sprites are pixel grids turned into
 * one path a colour, built once and kept. About 30 frames a second while the page is in view. */

type Look = "stone" | "moss" | "ink";
const LOOK_IDS: Look[] = ["stone", "moss", "ink"];
const LOOK_NAME: Record<Look, string> = { stone: "Stone", moss: "Moss", ink: "Ink" };
/* The look picked, kept while the app is open. */
let lookKept: Look = "stone";

/* ---------- helpers (the prototype's) ---------- */
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function hash2(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + (s | 0) * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function hsl(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
}
const RGBC = new Map<string, number[]>();
function rgb(hex: string): number[] {
  let r = RGBC.get(hex);
  if (r) return r;
  const h = hex.replace("#", "");
  r = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  RGBC.set(hex, r);
  return r;
}
const rgba = (a: number[], al: number) => `rgba(${a[0]},${a[1]},${a[2]},${al})`;
function mixHex(a: string, b: string, t: number): string {
  const A = rgb(a);
  const B = rgb(b);
  return "#" + [0, 1, 2].map((i) => Math.round(lerp(A[i], B[i], t)).toString(16).padStart(2, "0")).join("");
}
const fmtPaceW = (s: number) => {
  s = Math.floor(s + 1e-9);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const fmtM = (m: number) => Math.max(0, Math.ceil(m - 1e-6)).toLocaleString("en-US");
const ord = (n: number) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th");
/* A plain hyphen: Archivo Black has no minus sign (DESIGN.md round 71). */
const gapWord = (s: number) => {
  const a = Math.round(Math.abs(s));
  return a === 0 ? "0 s" : `${s > 0 ? "+" : "-"}${a} s`;
};

/* ---------- the crawler's ten zones: ten 500 m reaches of one river ---------- */
type Deco = "crate" | "bones" | "crystal" | "candle" | "barrel" | "rubble" | "skulls";
const ZONES: { n: string; hue: number; deco: Deco[] }[] = [
  { n: "Boathouse Cellar", hue: 30, deco: ["crate", "barrel"] },
  { n: "Sump Tunnels", hue: 110, deco: ["rubble", "bones"] },
  { n: "Barnacle Grotto", hue: 12, deco: ["rubble", "crystal"] },
  { n: "Fog Locks", hue: 225, deco: ["barrel", "bones"] },
  { n: "Drowned Chapel", hue: 175, deco: ["skulls", "candle"] },
  { n: "Ice Cistern", hue: 200, deco: ["crystal", "rubble"] },
  { n: "Root Cellars", hue: 40, deco: ["crate", "bones"] },
  { n: "Lamp Market", hue: 20, deco: ["crate", "candle"] },
  { n: "Salt Mines", hue: 45, deco: ["crystal", "barrel"] },
  { n: "The Weir", hue: 210, deco: ["rubble", "bones"] },
];
const ZONE_M = 500;

const LOOKS: Record<Look, { fog: number[]; light: number[]; route: string; k: string; dark: number }> = {
  stone: { fog: [8, 8, 12], light: [255, 166, 80], route: "#ffc86b", k: "#100d14", dark: 0.5 },
  moss: { fog: [3, 12, 11], light: [200, 255, 170], route: "#c8f07a", k: "#07110d", dark: 0.48 },
  ink: { fog: [238, 231, 216], light: [255, 214, 150], route: "#0077B6", k: "#16140f", dark: 0.14 },
};
/* The HUD's colours, a look each (the prototype's stage). */
const HUDC: Record<Look, { bg: number[]; bgA: number; k: string; dim: string; good: string; bad: string; title: string; glow: string }> = {
  stone: { bg: [18, 16, 22], bgA: 0.86, k: "#efe6d2", dim: "#a59eae", good: "#8be05a", bad: "#ff8a5c", title: "#ffe2b0", glow: "rgba(0,0,0,0.8)" },
  moss: { bg: [8, 18, 15], bgA: 0.86, k: "#e6f2dc", dim: "#8aa797", good: "#b9f06e", bad: "#ffb070", title: "#eaffd2", glow: "rgba(0,0,0,0.8)" },
  ink: { bg: [244, 239, 228], bgA: 0.93, k: "#1c1a17", dim: "#7a7266", good: "#2f7d32", bad: "#c0392b", title: "#1c1a17", glow: "rgba(244,239,228,0.95)" },
};
type ZP = Record<"wt" | "wh" | "wf" | "wd" | "wl" | "fl" | "fd" | "fh" | "fa" | "dc1" | "dc2" | "water" | "waterHi" | "deep" | "shal" | "k", string>;
const ZPC = new Map<string, ZP>();
function zonePal(look: Look, z: number): ZP {
  z = ((z % 10) + 10) % 10;
  const key = `${look}|${z}`;
  const got = ZPC.get(key);
  if (got) return got;
  const Z = ZONES[z];
  let p: Omit<ZP, "deep" | "shal">;
  if (look === "stone") {
    const h = Z.hue;
    const s = [16, 14, 18, 12, 12, 20, 18, 20, 10, 18][z];
    p = { wt: hsl(h, s, 13), wh: hsl(h, s, 46), wf: hsl(h, s, 31), wd: hsl(h, s, 19), wl: hsl(h, s, 39), fl: hsl(h, s, 26), fd: hsl(h, s, 17), fh: hsl(h, s, 34), fa: hsl(h, s, 23), dc1: hsl(h + 30, 30, 36), dc2: hsl(h + 180, 22, 42), water: mixHex(hsl(200, 40, 30), hsl(h, 30, 30), 0.25), waterHi: hsl(195, 50, 55), k: LOOKS.stone.k };
  } else if (look === "moss") {
    const h = [95, 160, 130, 185, 168, 195, 80, 118, 150, 200][z];
    const s = [30, 28, 26, 22, 26, 30, 32, 26, 18, 28][z];
    p = { wt: hsl(h, s, 11), wh: hsl(h - 25, s + 15, 46), wf: hsl(h, s, 28), wd: hsl(h, s, 17), wl: hsl(h - 20, s + 10, 36), fl: hsl(h, s - 6, 24), fd: hsl(h, s, 15), fh: hsl(h - 30, s + 20, 34), fa: hsl(h, s - 4, 21), dc1: hsl(95, 45, 38), dc2: hsl(170, 35, 40), water: mixHex(hsl(180, 45, 26), hsl(h, 30, 24), 0.25), waterHi: hsl(170, 55, 52), k: LOOKS.moss.k };
  } else {
    const v = z % 3;
    p = { wt: hsl(30, 10, 13), wh: hsl(42, 38, 90), wf: hsl(38, 22, 71 - v * 3), wd: hsl(30, 12, 24), wl: hsl(38, 26, 80), fl: hsl(40 + v * 4, 32, 86 - v * 3), fd: hsl(30, 12, 34), fh: hsl(42, 45, 93), fa: hsl(40 + v * 4, 28, 81 - v * 3), dc1: "#0077B6", dc2: hsl(30, 10, 45), water: hsl(201, 52, 70), waterHi: "#ffffff", k: LOOKS.ink.k };
  }
  const out: ZP = { ...p, deep: mixHex(p.water, "#000000", look === "ink" ? 0.12 : 0.28), shal: mixHex(p.water, p.waterHi, 0.3) };
  ZPC.set(key, out);
  return out;
}
function objPal(look: Look): Record<string, string> {
  const k = LOOKS[look].k;
  if (look === "ink") return { g: "#d9b45a", G: "#8a6a24", m: "#ffffff", M: "#7a7266", w: "#8a7a62", W: "#3d342a", f: "#ffd9a0", F: "#e8963a", y: "#fffaf0", d: "#1c1a17", r: "#c0392b", b: "#fffaf0", c1: "#0077B6", c2: "#7fc0e6", k };
  return { g: "#e8b33a", G: "#9a6418", m: "#d7dde3", M: "#6b737c", w: "#7a4a2a", W: "#4a2a16", f: look === "moss" ? "#ffe58a" : "#ffd36b", F: "#ff8a2a", y: "#fff4c2", d: "#2a2018", r: "#e0402a", b: "#d8d0bc", c1: hsl(190, 60, 70), c2: hsl(190, 70, 88), k };
}

/* ---------- the heroes: the crawler's, and the other rowers' own ---------- */
type Pal = Record<string, string>;
const HERO: Record<Look, Pal> = {
  stone: { c: "#a8432c", C: "#6e2618", s: "#e8b48a", h: "#4a2e1e", t: "#3f6e8c", T: "#26475e", b: "#6a4426", o: "#3a2a20", m: "#d7dde3", e: "#1b1724" },
  moss: { c: "#c9822e", C: "#83501a", s: "#e8b48a", h: "#3a2618", t: "#e9e2c8", T: "#a89f84", b: "#5a3a22", o: "#3a2a20", m: "#e8f4ff", e: "#141a16" },
  ink: { c: "#0077B6", C: "#004f7a", s: "#efd9be", h: "#1c1a17", t: "#f4efe4", T: "#bdb49f", b: "#1c1a17", o: "#2b2823", m: "#ffffff", e: "#1c1a17" },
};
const OTHERS: { pal: Pal; hull: string }[] = [
  { pal: { c: "#3f8f5a", C: "#245a37", s: "#c98e64", h: "#1e1410", t: "#d9c9a0", T: "#9e8c66", b: "#4a3020", o: "#2a201a", m: "#e8e0c0", e: "#141010" }, hull: "#2f7d6a" },
  { pal: { c: "#6a4ab0", C: "#3f2a72", s: "#e8c19a", h: "#c8963a", t: "#4a4a5c", T: "#2c2c38", b: "#6a4426", o: "#2a2030", m: "#d7dde3", e: "#18141e" }, hull: "#6a4ab0" },
  { pal: { c: "#c79a2a", C: "#7d5e14", s: "#a8714a", h: "#141014", t: "#8a3442", T: "#561e28", b: "#3a2418", o: "#2a1a14", m: "#f0e0c0", e: "#120c0c" }, hull: "#b8861f" },
  { pal: { c: "#b0443a", C: "#6e2420", s: "#d9a57c", h: "#2a1a12", t: "#3c5a4a", T: "#22382c", b: "#4a3020", o: "#2a1a14", m: "#e0e0d0", e: "#141010" }, hull: "#b0443a" },
  { pal: { c: "#2f6f9a", C: "#1c4462", s: "#f0c8a0", h: "#e0d0a0", t: "#7a5a3a", T: "#4a3622", b: "#3a2418", o: "#2a201a", m: "#e8eef2", e: "#10141a" }, hull: "#2f6f9a" },
];
const GHOST_TO = (look: Look) => (look === "ink" ? "#9cc8e6" : "#cfe8ff");
function palOf(look: Look, base: Pal, ghost: boolean): Pal {
  const p: Pal = { ...base };
  if (ghost) for (const key in p) p[key] = mixHex(p[key], GHOST_TO(look), 0.55);
  p.k = ghost ? mixHex(LOOKS[look].k, "#7fa8d0", 0.4) : LOOKS[look].k;
  return p;
}

/* ---------- the sprite builder: palette keys and a 1-px outline (the crawler's), as one path a colour ---------- */
type Spr = { w: number; h: number; paths: { c: string; d: string }[] };
type Painter = {
  p: (c: string | 0, x: number, y: number) => void;
  r: (c: string | 0, x: number, y: number, w: number, h: number) => void;
  ps: (c: string, a: number[]) => void;
  el: (c: string, cx: number, cy: number, rx: number, ry: number) => void;
};
const SPR = new Map<string, Spr>();
function build(key: string, w: number, h: number, pal: Pal, fn: (P: Painter) => void, outline = true): Spr {
  const got = SPR.get(key);
  if (got) return got;
  const W2 = w + 2;
  const H2 = h + 2;
  const px: (string | 0)[] = new Array(W2 * H2).fill(0);
  const P: Painter = {
    p(c, x, y) {
      x = Math.round(x) + 1;
      y = Math.round(y) + 1;
      if (x >= 0 && y >= 0 && x < W2 && y < H2) px[y * W2 + x] = c;
    },
    r(c, x, y, ww, hh) {
      for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) P.p(c, x + i, y + j);
    },
    ps(c, a) {
      for (let i = 0; i < a.length; i += 2) P.p(c, a[i], a[i + 1]);
    },
    el(c, cx, cy, rx, ry) {
      for (let y = Math.floor(cy - ry) - 1; y <= Math.ceil(cy + ry); y++)
        for (let x = Math.floor(cx - rx) - 1; x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx;
          const dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) P.p(c, x, y);
        }
    },
  };
  fn(P);
  const col: (string | null)[] = new Array(W2 * H2).fill(null);
  for (let i = 0; i < px.length; i++) {
    const v = px[i];
    if (v) col[i] = v[0] === "#" ? v : (pal[v] ?? "#ff00ff");
    else if (outline) {
      const x = i % W2;
      const y = (i / W2) | 0;
      if ((x > 0 && px[i - 1]) || (x < W2 - 1 && px[i + 1]) || (y > 0 && px[i - W2]) || (y < H2 - 1 && px[i + W2])) col[i] = pal.k;
    }
  }
  /* Runs along each row, a path a colour. */
  const by = new Map<string, string>();
  for (let y = 0; y < H2; y++) {
    let x = 0;
    while (x < W2) {
      const c = col[y * W2 + x];
      if (!c) {
        x++;
        continue;
      }
      let n = 1;
      while (x + n < W2 && col[y * W2 + x + n] === c) n++;
      by.set(c, (by.get(c) ?? "") + `M${x} ${y}h${n}v1h${-n}z`);
      x += n;
    }
  }
  const s: Spr = { w: W2, h: H2, paths: [...by].map(([c, d]) => ({ c, d })) };
  SPR.set(key, s);
  return s;
}

/* The crawler hero, facing you, seated in a scull: 0 catch, 1 drive, 2 finish, 3 recovery. */
function heroRowArt(P: Painter, f: number) {
  const oy = [4, 3, 2, 3][f];
  const R = (c: string, x: number, y: number, w: number, h: number) => P.r(c, x, y + oy, w, h);
  const Q = (c: string | 0, x: number, y: number) => P.p(c, x, y + oy);
  P.r("T", 4, 16, 8, 2);
  P.r("o", 3, 17, 2, 1);
  P.r("o", 11, 17, 2, 1);
  R("C", 4, 9, 1, 6);
  R("C", 11, 9, 1, 6);
  R("t", 5, 9, 6, 5);
  R("b", 5, 12, 6, 1);
  Q("m", 7, 12);
  Q("m", 8, 12);
  R("T", 5, 13, 6, 1);
  R("c", 4, 2, 8, 7);
  Q(0, 4, 2);
  Q(0, 11, 2);
  Q("c", 7, 1);
  Q("c", 8, 1);
  Q("c", 7, 0);
  R("s", 5, 4, 6, 4);
  Q("c", 5, 4);
  Q("c", 10, 4);
  R("h", 6, 4, 4, 1);
  Q("e", 6, 6);
  Q("e", 9, 6);
  R("C", 5, 8, 6, 1);
  if (f === 0) {
    Q("t", 4, 10); Q("t", 4, 11); Q("s", 4, 12); Q("s", 5, 13); Q("t", 11, 10); Q("t", 11, 11); Q("s", 11, 12); Q("s", 10, 13);
  } else if (f === 2) {
    Q("t", 4, 9); Q("s", 5, 10); Q("s", 6, 10); Q("t", 11, 9); Q("s", 10, 10); Q("s", 9, 10);
  } else {
    Q("t", 4, 10); Q("s", 4, 11); Q("s", 5, 12); Q("t", 11, 10); Q("s", 11, 11); Q("s", 10, 12);
  }
}
const heroSpr = (look: Look, id: string, pal: Pal, f: number) => build(`h|${look}|${id}|${f}`, 16, 20, pal, (P) => heroRowArt(P, f));
const heroFrame = (p: number) => (p < 0.07 || p > 0.92 ? 0 : p < 0.27 ? 1 : p < 0.5 ? 2 : 3);

/* A scull from above, bow up (the prototype's 5 x 32), turned on the screen to the river's heading. */
const HULL_W = 5;
const HULL_H = 32;
function hullSpr(look: Look, col: string, ghost: boolean): Spr {
  const pal: Pal = { a: col, l: mixHex(col, "#ffffff", 0.45), d: mixHex(col, "#000000", 0.55) };
  if (ghost) for (const key in pal) pal[key] = mixHex(pal[key], GHOST_TO(look), 0.5);
  pal.k = ghost ? mixHex(LOOKS[look].k, "#7fa8d0", 0.4) : LOOKS[look].k;
  return build(`hull|${look}|${col}|${ghost ? 1 : 0}`, HULL_W, HULL_H, pal, (P) => {
    const hw = (y: number) => (y < 2 ? 0 : y < 6 ? 1 : y < 27 ? 2 : y < 30 ? 1 : 0);
    for (let y = 0; y < HULL_H; y++)
      for (let x = 0; x < HULL_W; x++) {
        if (Math.abs(x - 2) > hw(y)) continue;
        let v = "a";
        if (x === 2 && ((y >= 3 && y <= 11) || (y >= 23 && y <= 28))) v = "l";
        if (y >= 13 && y <= 21 && x >= 1 && x <= 3) v = "d";
        if (y === 13 || y === 21) v = x === 2 ? "d" : "a";
        P.p(v, x, y);
      }
  });
}
function flameSpr(look: Look, f: number): Spr {
  return build(`flame|${look}|${f}`, 5, 8, objPal(look), (P) => {
    const t = f % 3;
    P.el("F", 2.5, 4.5, 2.2, 3.2);
    P.ps("F", t === 0 ? [2, 0] : t === 1 ? [3, 0, 1, 1] : [1, 0, 3, 1]);
    P.el("f", 2.5, 5, 1.2, 1.8);
    P.p("y", 2, 5);
  });
}
function pillarSpr(look: Look, z: number, fin: boolean): Spr {
  const Pz = zonePal(look, z);
  return build(`pil|${look}|${z}|${fin ? 1 : 0}`, 8, 18, Pz, (P) => {
    P.r("wf", 0, 4, 8, 14);
    P.r("wl", 0, 4, 1, 14);
    P.r("wd", 7, 4, 1, 14);
    for (let y = 7; y < 18; y += 4) P.r("wd", 1, y, 6, 1);
    P.r("wh", 0, 1, 8, 3);
    P.r("wl", 1, 0, 6, 1);
    if (fin) P.r("dc1", 2, 8, 4, 6);
  });
}
/* The crawler's room furniture on the towpath, small. */
function decoSpr(look: Look, kind: Deco, z: number): Spr {
  const O = objPal(look);
  const Pz = zonePal(look, z);
  const pal: Pal = { ...O, wl: Pz.wl, wd: Pz.wd, k: LOOKS[look].k };
  return build(`deco|${look}|${kind}|${z}`, 12, 12, pal, (P) => {
    if (kind === "crate") {
      P.r("w", 1, 2, 10, 9); P.r("W", 1, 6, 10, 1); P.r("W", 5, 2, 1, 9); P.r(hsl(30, 40, 55), 1, 2, 10, 1);
    } else if (kind === "barrel") {
      P.r("w", 2, 1, 8, 10); P.r("W", 2, 3, 8, 1); P.r("W", 2, 8, 8, 1); P.r("b", 3, 1, 2, 10);
    } else if (kind === "bones") {
      P.r("b", 2, 8, 7, 1); P.r("b", 1, 7, 1, 3); P.r("b", 9, 7, 1, 3); P.r("b", 8, 3, 3, 3); P.p("k", 9, 4);
    } else if (kind === "crystal") {
      P.r("c1", 4, 2, 3, 9); P.r("c2", 4, 2, 1, 6); P.r("c1", 8, 6, 2, 5); P.r("c2", 8, 6, 1, 2);
    } else if (kind === "candle") {
      P.r("b", 3, 6, 2, 5); P.r("b", 7, 4, 2, 7); P.r("F", 3, 5, 2, 1); P.r("F", 7, 3, 2, 1); P.p("y", 3, 4); P.p("y", 7, 2);
    } else if (kind === "skulls") {
      for (const [ox, oy] of [[1, 7], [6, 8], [3, 3]]) { P.r("b", ox, oy, 4, 3); P.p("k", ox, oy + 1); P.p("k", ox + 2, oy + 1); }
    } else {
      P.r("wd", 1, 7, 5, 4); P.r("wl", 2, 7, 3, 2); P.r("wd", 7, 8, 4, 3); P.r("wl", 7, 8, 2, 1); P.r("wd", 5, 4, 3, 3); P.r("wl", 5, 4, 2, 1);
    }
  });
}

/* ================================================================
   THE COURSE: one winding river, laid down meter by meter (the prototype's).
   ================================================================ */
const PXM = 3; // world px a meter
const RW = 68; // half the river's width
const BANK = 28; // the towpath each side
const LW = 25; // between two boats' lines across the water
const PRE = 150;
const POST = 260;
const NEAR_S = 10;
type Course = { dist: number; N: number; xs: Float32Array; ys: Float32Array; th: Float32Array; torches: { m: number; side: number; ph: number }[]; gates: { m: number; fin: boolean }[] };
function buildCourse(dist: number): Course {
  const N = PRE + dist + POST + 1;
  const xs = new Float32Array(N);
  const ys = new Float32Array(N);
  const th = new Float32Array(N);
  let x = 0;
  let y = 0;
  for (let i = 0; i < N; i++) {
    const m = i - PRE;
    const env = clamp((m - 30) / 170, 0, 1) * clamp((dist - 30 - m) / 150, 0, 1);
    const a = env * (0.55 * Math.sin((2 * Math.PI * m) / 1150 + 0.7) + 0.33 * Math.sin((2 * Math.PI * m) / 440 + 2.1) + 0.12 * Math.sin((2 * Math.PI * m) / 170 + 0.4));
    xs[i] = x;
    ys[i] = y;
    th[i] = a;
    x += Math.sin(a) * PXM;
    y -= Math.cos(a) * PXM;
  }
  const torches: Course["torches"] = [];
  for (let m = 24, k = 0; m < dist + POST - 40; m += 36, k++) torches.push({ m, side: k % 2 ? 1 : -1, ph: hash2(m, k, 3) * 10 });
  const gates: Course["gates"] = [];
  for (let m = ZONE_M; m < dist; m += ZONE_M) gates.push({ m, fin: false });
  gates.push({ m: dist, fin: true });
  return { dist, N, xs, ys, th, torches, gates };
}
type Pose = { x: number; y: number; th: number; tx: number; ty: number; nx: number; ny: number };
function pose(C: Course, m: number, lat: number): Pose {
  const f = clamp(m + PRE, 0, C.N - 1.001);
  const i = Math.floor(f);
  const u = f - i;
  const t = lerp(C.th[i], C.th[i + 1], u);
  const x = lerp(C.xs[i], C.xs[i + 1], u);
  const y = lerp(C.ys[i], C.ys[i + 1], u);
  const c = Math.cos(t);
  const s = Math.sin(t);
  return { x: x + c * lat, y: y + s * lat, th: t, tx: s, ty: -c, nx: c, ny: s };
}
const zoneAt = (C: Course, m: number) => clamp(Math.floor(Math.max(0, Math.min(m, C.dist - 0.01)) / ZONE_M), 0, 99);

/* ---------- the race as this page keeps it ---------- */
type Boat = { id: string; name: string; g: Ghost | null; m: number; lat: number; phase: number; gap: number; ghost: boolean; pal: Pal; hull: string; palId: string; fin: number | null; spm: number };
type Part = { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; life: number; t: number; star: boolean; c: string };
type Pop = { txt: string; good: boolean; at: number };
type Title = { k: string; n: string; s: string; at: number; dur: number };

export function RiverRace({ erg, width, height, active, race, k = 1 }: { erg: Erg; width: number; height: number; active: boolean; race: Race; k?: number }) {
  const { live } = erg;
  const { me } = useSession();
  const myName = (me.me?.displayName || "You").toUpperCase();
  const target = live.targetM;
  const [look, setLookState] = useState<Look>(lookKept);
  const setLook = (l: Look) => {
    lookKept = l;
    setLookState(l);
  };
  const C = useMemo(() => (target > 0 ? buildCourse(Math.round(target)) : null), [target]);

  /* Thirty frames a second while this page is the one in view. */
  const [, setFrame] = useState(0);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = 0;
    const loop = (ts: number) => {
      if (ts - last >= 32) {
        last = ts;
        setFrame((v) => (v + 1) % 1_000_000);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  /* WHERE THE ROWER IS NOW: the monitor's last word, carried on at its split (as the race page). */
  const st = useRef({
    said: { at: 0, t: -1, m: -1 },
    shown: { at: 0, t: 0, m: 0 },
    rate: 1,
    pull: { on: false, at: 0 },
    myPhase: 0,
    phases: new Map<string, number>(),
    sides: new Map<string, number>(),
    puddles: [] as { x: number; y: number; at: number }[],
    trails: new Map<string, { m: number; at: number }[]>(),
    trailAt: 0,
    parts: [] as Part[],
    pops: [] as Pop[],
    passAt: 0,
    passGood: true,
    zone: -1,
    title: null as Title | null,
    lineAt: null as number | null,
    lineWall: 0,
    frameAt: 0,
  }).current;
  const now = Date.now();
  if (live.elapsedS !== st.said.t || live.meters !== st.said.m) {
    if (live.meters + 5 < st.said.m) {
      /* A new piece: the river from its start again. */
      st.shown = { at: now, t: live.elapsedS, m: live.meters };
      st.sides.clear();
      st.trails.clear();
      st.parts = [];
      st.pops = [];
      st.zone = -1;
      st.title = null;
      st.lineAt = null;
    }
    const wall = (now - st.said.at) / 1000;
    const step = live.elapsedS - st.said.t;
    if (st.said.t >= 0 && wall > 0.03 && wall < 3 && step > 0) {
      const r = step / wall;
      st.rate = r > 0.7 && r < 1.4 ? 1 : Math.min(40, st.rate + (r - st.rate) * 0.5);
    }
    st.said = { at: now, t: live.elapsedS, m: live.meters };
  }
  const dt = st.frameAt ? Math.min(0.25, (now - st.frameAt) / 1000) : 0;
  st.frameAt = now;
  const moving = live.awake && !live.ended && live.pace > 0 && live.pace < 600;
  let since = moving ? Math.min(1.5, (now - st.said.at) / 1000) * st.rate : 0;
  if (moving && target > 0) since = Math.min(since, Math.max(0, ((target - st.said.m) * live.pace) / 500));
  let wantT = st.said.t < 0 ? 0 : st.said.t + since;
  let wantM = st.said.m < 0 ? 0 : st.said.m + (moving ? (since * 500) / live.pace : 0);
  if (target > 0) wantM = Math.min(target, wantM);
  const done = target > 0 && st.said.m > 0 && (live.ended || wantM >= target - 0.01);
  if (done) {
    if (st.lineAt === null) {
      st.lineAt = wantT;
      st.lineWall = now;
    }
    wantT = Math.min(wantT, st.lineAt);
  } else {
    st.lineAt = null;
    st.lineWall = 0;
  }
  const ease = Math.min(1, dt * 9);
  st.shown = { at: now, t: st.shown.t + (wantT - st.shown.t) * ease, m: Math.max(0, st.shown.m + (wantM - st.shown.m) * ease) };
  const t = st.shown.t;
  const myM = st.shown.m;
  /* The others row on to the line after the rower has crossed it. */
  const tb = t + (st.lineAt !== null && st.lineWall ? Math.min(900, ((now - st.lineWall) / 1000) * st.rate) : 0);
  const H = HUDC[look];

  if (!(target > 0) || !C) {
    return (
      <View style={{ width, height, justifyContent: "center", paddingHorizontal: 20, backgroundColor: rgba(LOOKS[look].fog, 1) }}>
        <Text style={{ fontFamily: F.monoBold, fontSize: 12 * k, letterSpacing: 2, color: H.dim, marginBottom: 6 }}>THE RIVER RACE</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 16 * k, lineHeight: 23 * k, color: H.k }}>Set a distance on the monitor and the race goes down the river.</Text>
      </View>
    );
  }

  /* ---------- the boats: the rower, and the four the race page has in its lanes ---------- */
  /* The rower's own oars are the rower's own stroke: the drive and the way back as the monitor says. */
  if (live.driving !== st.pull.on) {
    if (st.pull.on && moving) st.puddles.push(...oarTips(C, myM, 0, DRIVE + 0.01).map((p) => ({ ...p, at: now })));
    st.pull = { on: live.driving, at: now };
  }
  const held = ((now - st.pull.at) / 1000) * st.rate;
  st.myPhase = live.driving ? Math.min(0.999, held / (live.driveS > 0 ? live.driveS : 0.8)) * DRIVE : DRIVE + Math.min(0.999, held / (live.recoveryS > 0 ? live.recoveryS : 1.6)) * (1 - DRIVE);
  if (!moving && !live.driving && st.said.m <= 0) st.myPhase = 0;
  const who = (g: Ghost) => (g.kind === "pace" ? fmtClock(g.seconds, false) : g.kind === "me" ? myName : g.name || "Rower").toUpperCase();
  const myFin = st.lineAt;
  const boats: Boat[] = [
    { id: "me", name: myName, g: null, m: myM, lat: 0, phase: st.myPhase, gap: 0, ghost: false, pal: palOf(look, HERO[look], false), palId: "me", hull: "#c9822e", fin: myFin, spm: 0 },
  ];
  for (const r of race.rivals.current) {
    const g = r.g;
    const m = clamp(ghostMeters(g, target, tb), 0, target);
    const fin = ghostSeconds(g, target, target);
    const isGhost = g.kind === "me" || g.kind === "pace";
    const o = OTHERS[Math.floor(phaseOf(rowerKey(g) + "pal") * OTHERS.length) % OTHERS.length];
    const base = g.kind === "me" ? HERO[look] : o.pal;
    const spm = g.spm > 0 ? g.spm : 24;
    /* Its stroke: its own rate, kept to a pace an eye can follow however fast a demo runs. */
    const before = st.phases.get(g.id) ?? phaseOf(g.id);
    const rowing = t > 0 && m < target;
    const ph = rowing ? (before + (dt * Math.min(st.rate, 2.5) * spm) / 60) % 1 : before;
    if (rowing && before < DRIVE && (ph >= DRIVE || ph < before)) st.puddles.push(...oarTips(C, m, (r.lane - MID) * LW, DRIVE + 0.01).map((p) => ({ ...p, at: now })));
    st.phases.set(g.id, ph);
    boats.push({ id: g.id, name: who(g), g, m, lat: (r.lane - MID) * LW, phase: rowing ? ph : 0.6, gap: leadSeconds(g, target, t, myM), ghost: isGhost, pal: palOf(look, base, isGhost), palId: `${g.kind === "me" ? "me" : o.hull}${isGhost ? "g" : ""}`, hull: g.kind === "me" ? "#d8362a" : o.hull, fin, spm });
  }
  const rivals = boats.slice(1);
  /* The rower's best over the distance: a red line across the rower's own line, as on the race page. */
  const ghosts = race.field?.ghosts ?? [];
  const best = ghosts.filter((g) => g.kind === "me").sort((a, b) => a.seconds - b.seconds)[0] ?? null;
  const bestM = best && t > 0 ? clamp(ghostMeters(best, target, tb), 0, target) : null;
  const bestGap = best && t > 0 ? leadSeconds(best, target, t, myM) : 0;

  /* PLACE: the boats ahead on the water, or over the line first. */
  const place =
    1 +
    rivals.filter((b) => {
      if (myFin !== null) return b.fin !== null && b.fin < myFin;
      return b.m > myM + 0.01 || (b.m >= target && b.fin !== null && b.fin <= t);
    }).length;

  /* PASSING: stars off the rower's boat and the place jumps; being passed is one quieter line. */
  const meP = pose(C, myM, 0);
  for (const b of rivals) {
    const rel = b.m - myM;
    const was = st.sides.get(b.id);
    if (was === undefined) {
      if (Math.abs(rel) > 0.4) st.sides.set(b.id, rel > 0 ? 1 : -1);
      continue;
    }
    if (done || !(t > 1)) continue;
    if (was > 0 && rel < -0.4) {
      st.sides.set(b.id, -1);
      st.pops.push({ txt: `Passed ${b.name}`, good: true, at: now });
      st.passAt = now;
      st.passGood = true;
      const O = objPal(look);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.283 + Math.random() * 0.3;
        const sp = 40 + Math.random() * 36;
        st.parts.push({ x: meP.x, y: meP.y, z: 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 30 + Math.random() * 30, g: 70, life: 0.8 + Math.random() * 0.3, t: 0, star: true, c: O.y });
      }
      if (active) buzz.tap();
    } else if (was < 0 && rel > 0.4) {
      st.sides.set(b.id, 1);
      st.pops.push({ txt: `${b.name} passes`, good: false, at: now });
      st.passAt = now;
      st.passGood = false;
    }
  }
  st.pops = st.pops.filter((p) => now - p.at < 1800).slice(-3);
  for (const p of st.parts) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vz -= p.g * dt;
    if (p.z < 0) {
      p.z = 0;
      p.vz *= -0.3;
    }
  }
  st.parts = st.parts.filter((p) => p.t < p.life);
  st.puddles = st.puddles.filter((p) => now - p.at < 2400).slice(-60);
  /* Wakes: where each boat was over the last two seconds. */
  if (now - st.trailAt >= 100) {
    st.trailAt = now;
    for (const b of boats) {
      const tr = st.trails.get(b.id) ?? [];
      if (b.m < target || (b.fin !== null && tb - b.fin < 1.5)) tr.push({ m: b.m, at: now });
      while (tr.length && (now - tr[0].at > 2200 || tr.length > 22)) tr.shift();
      st.trails.set(b.id, tr);
    }
  }

  /* A new reach of the river names itself. */
  const z = zoneAt(C, myM);
  if (st.zone < 0) {
    st.zone = 0;
    st.title = { k: `${fmtM(target)} m race`, n: ZONES[0].n, s: "Row", at: now, dur: 3.6 };
  } else if (z > st.zone && !done) {
    st.zone = z;
    st.title = { k: `${fmtM(z * ZONE_M)} m`, n: ZONES[z % 10].n, s: "", at: now, dur: 3.2 };
  }
  const tt = st.title;
  const titleOn = tt ? (myM < 1 && tt.s === "Row") || now - tt.at < (tt.dur - 0.6) * 1000 : false;

  /* ================================================================
     THE GAME VIEW: the camera sits on the rower's boat; upright the river runs up the screen,
     sideways it runs to the right.
     ================================================================ */
  const LAND = width > height;
  const SC = Math.max(1, Math.round(Math.min(width, height) / 200));
  const camX = meP.x;
  const camY = meP.y;
  const ax = LAND ? width * 0.38 : width * 0.5;
  const ay = LAND ? height * 0.52 : height * 0.6;
  const toS = (x: number, y: number): [number, number] => (LAND ? [-(y - camY) * SC + ax, (x - camX) * SC + ay] : [(x - camX) * SC + ax, (y - camY) * SC + ay]);
  const scrDeg = (th: number) => ((th + (LAND ? Math.PI / 2 : 0)) * 180) / Math.PI;
  const n1 = (v: number) => (Math.round(v * 10) / 10).toString();
  const along = LAND ? width : height;
  const behindPx = LAND ? ax : height - ay;
  const mLo = Math.max(-PRE, myM - behindPx / SC / PXM - 40);
  const mHi = Math.min(target + POST, myM + (along - behindPx) / SC / PXM + 40);
  const inView = (sx: number, sy: number, pad = 40) => sx > -pad && sy > -pad && sx < width + pad && sy < height + pad;
  const safeT = Math.round((LAND ? 62 : 74) * k);
  const safeB = Math.round((LAND ? 78 : 98) * k);

  const L = LOOKS[look];
  const O = objPal(look);
  const Pz = zonePal(look, z);
  const out: ReactNode[] = [];

  /* 1. THE RIVER: its middle as a line, stroked from the wall in to the deep water, a zone at a time. */
  const segs: { z: number; d: string }[] = [];
  {
    let cur = -1;
    let d = "";
    let lastPt = "";
    for (let m = Math.floor(mLo / 2) * 2; m <= mHi + 2; m += 2) {
      const zz = zoneAt(C, m);
      const p = pose(C, m, 0);
      const [sx, sy] = toS(p.x, p.y);
      const pt = `${n1(sx)} ${n1(sy)}`;
      if (zz !== cur) {
        if (d) segs.push({ z: cur, d: d + `L${pt}` });
        cur = zz;
        d = lastPt ? `M${lastPt}L${pt}` : `M${pt}`;
      } else d += `L${pt}`;
      lastPt = pt;
    }
    if (d) segs.push({ z: cur, d });
  }
  const LAYERS: [number, keyof ZP][] = [
    [RW + BANK + 9, "wf"],
    [RW + BANK + 3, "wl"],
    [RW + BANK + 1, "wd"],
    [RW + BANK, "fl"],
    [RW + 3, "fd"],
    [RW + 2, "fh"],
    [RW, "shal"],
    [RW * 0.77, "water"],
    [RW * 0.385, "deep"],
  ];
  LAYERS.forEach(([hw, key], li) => {
    for (const s of segs) out.push(<Path key={`r${li}:${s.z}`} d={s.d} stroke={zonePal(look, s.z)[key]} strokeWidth={hw * 2 * SC} strokeLinejoin="round" fill="none" />);
  });

  /* 2. The towpath's stones and the zone's things on it, the water's glints. */
  const dabs = new Map<string, string>();
  const dab = (c: string, sx: number, sy: number, w: number, h: number) => dabs.set(c, (dabs.get(c) ?? "") + `M${Math.round(sx)} ${Math.round(sy)}h${w}v${h}h${-w}z`);
  const things: { y: number; d: ReactNode }[] = [];
  for (let m = Math.ceil(mLo / 3) * 3; m <= mHi; m += 3) {
    const zz = zoneAt(C, m);
    const P = zonePal(look, zz);
    for (const side of [-1, 1]) {
      const h = hash2(m, side + 5, 7);
      const lat = side * (RW + 5 + h * (BANK - 8));
      const p = pose(C, m, lat);
      const [sx, sy] = toS(p.x, p.y);
      if (!inView(sx, sy, 10)) continue;
      dab(h < 0.5 ? P.fa : P.fd, sx, sy, (3 + Math.floor(h * 4)) * SC, SC);
      if (hash2(m, side, 9) < 0.35) dab(P.fh, sx + SC, sy - SC, 2 * SC, SC);
      /* Now and then a crate, the bones, a candle ... */
      if (m % 9 === 0 && hash2(m, side, 21) < 0.42) {
        const dl = side * (RW + 12 + hash2(m, side, 22) * (BANK - 20));
        const dp = pose(C, m + 1.5, dl);
        const [dx, dy] = toS(dp.x, dp.y);
        const kinds = ZONES[zz % 10].deco;
        const kind = kinds[Math.floor(hash2(m, side, 23) * kinds.length) % kinds.length];
        things.push({ y: dy, d: sprite(`dc${m}:${side}`, decoSpr(look, kind, zz), dx, dy, SC) });
      }
    }
    /* Glints twinkle on the water. */
    const gh = hash2(m, 3, 11);
    if (gh < 0.55) {
      const p = pose(C, m, (hash2(m, 4, 12) * 2 - 1) * (RW - 6));
      const [sx, sy] = toS(p.x, p.y);
      const s = Math.sin((now / 1000) * 1.7 + gh * 40);
      if (s > 0.55 && inView(sx, sy, 4)) dab(P.waterHi, sx, sy, (s > 0.85 ? 3 : 2) * SC, SC);
    }
  }
  /* The start line's buoys. */
  for (let lat = -RW + 4; lat <= RW - 4; lat += 9) {
    const p = pose(C, 0, lat);
    const [sx, sy] = toS(p.x, p.y);
    if (inView(sx, sy, 4)) dab(Math.round(lat / 9) % 2 ? O.r : O.m, sx - SC, sy - SC, 3 * SC, 3 * SC);
  }
  /* The 500 m ropes and the finish, across the water. */
  for (const gt of C.gates) {
    if (gt.m < mLo - 10 || gt.m > mHi + 10) continue;
    const P = zonePal(look, zoneAt(C, gt.m - 1));
    for (let lat = -RW - 2; lat <= RW + 2; lat += 1) {
      const sag = Math.round(5 * (1 - (lat / (RW + 2)) ** 2));
      const p = pose(C, gt.m + (sag / PXM) * 0.6, lat);
      const [sx, sy] = toS(p.x, p.y);
      const on = Math.floor((lat + 200) / 5) % 2;
      dab(gt.fin ? (on ? L.route : "#ffffff") : on ? P.dc1 : P.dc2, sx, sy, SC, (gt.fin ? 2 : 1) * SC);
    }
  }
  for (const [c, d] of dabs) out.push(<Path key={`dab${c}`} d={d} fill={c} />);

  /* 3. Puddles where the blades came out, and the wakes. */
  for (let i = 0; i < st.puddles.length; i++) {
    const p = st.puddles[i];
    const a = (now - p.at) / 2400;
    const [sx, sy] = toS(p.x, p.y);
    if (!inView(sx, sy)) continue;
    const r = (1.5 + a * 5) * SC;
    out.push(<Ellipse key={`pd${i}`} cx={sx} cy={sy} rx={r} ry={r * 0.6} stroke={Pz.waterHi} strokeWidth={SC * 0.8} strokeOpacity={(1 - a) * 0.55} fill="none" />);
  }
  for (const b of boats) {
    const tr = st.trails.get(b.id);
    if (!tr) continue;
    let d = "";
    for (const p of tr) {
      const age = (now - p.at) / 1000;
      const sp = 2 + age * 7;
      const q = pose(C, p.m - 4.2, b.lat);
      for (const s of [-1, 1]) {
        const [sx, sy] = toS(q.x + q.nx * s * sp, q.y + q.ny * s * sp);
        d += `M${Math.round(sx)} ${Math.round(sy)}h${SC}v${SC}h${-SC}z`;
      }
    }
    if (d) out.push(<Path key={`wk${b.id}`} d={d} fill={Pz.waterHi} opacity={b.ghost ? 0.3 : 0.5} />);
  }
  /* The best: a red line across the rower's own line, where its bow is. */
  if (bestM !== null && bestM > 0) {
    const a = pose(C, bestM + 4.1, -LW / 2 + 2);
    const b = pose(C, bestM + 4.1, LW / 2 - 2);
    const [x1, y1] = toS(a.x, a.y);
    const [x2, y2] = toS(b.x, b.y);
    if (inView(x1, y1)) out.push(<Path key="best" d={`M${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}`} stroke="#D8362A" strokeWidth={2 * SC} strokeLinecap="square" />);
  }

  /* 4. Torches, the gate pillars and the boats, back to front. */
  const lights: [number, number, number, number][] = [];
  for (const tc of C.torches) {
    if (tc.m < mLo || tc.m > mHi) continue;
    const p = pose(C, tc.m, tc.side * (RW + BANK - 4));
    const [sx, sy] = toS(p.x, p.y);
    if (!inView(sx, sy)) continue;
    const f = Math.floor((now / 1000) * 9 + tc.ph) % 3;
    lights.push([sx, sy - 9 * SC, (52 + 6 * Math.sin((now / 1000) * 11 + tc.ph)) * SC, 0.9]);
    things.push({
      y: sy,
      d: (
        <G key={`tc${tc.m}`}>
          <Rect x={Math.round(sx) - 2 * SC} y={Math.round(sy) - 8 * SC} width={4 * SC} height={9 * SC} fill={L.k} />
          <Rect x={Math.round(sx) - SC} y={Math.round(sy) - 7 * SC} width={2 * SC} height={8 * SC} fill={O.w} />
          {sprite(`tf${tc.m}`, flameSpr(look, f), sx, sy - 7 * SC, SC)}
        </G>
      ),
    });
  }
  for (const gt of C.gates) {
    if (gt.m < mLo || gt.m > mHi) continue;
    for (const s of [-1, 1]) {
      const p = pose(C, gt.m, s * (RW + 5));
      const [sx, sy] = toS(p.x, p.y);
      if (!inView(sx, sy)) continue;
      things.push({ y: sy, d: <G key={`gp${gt.m}:${s}`}>{sprite(`gs${gt.m}:${s}`, pillarSpr(look, zoneAt(C, gt.m - 1), gt.fin), sx, sy + 2 * SC, SC)}{gt.fin ? sprite(`gf${gt.m}:${s}`, flameSpr(look, Math.floor((now / 1000) * 9 + s + 1) % 3), sx, sy - 19 * SC, SC) : null}</G> });
      if (gt.fin) lights.push([sx, sy - 20 * SC, 70 * SC, 1]);
    }
  }
  const tags: { b: Boat; sx: number; sy: number }[] = [];
  const chips: { b: Boat; sx: number; sy: number }[] = [];
  for (const b of boats) {
    const p = pose(C, b.m, b.lat);
    const [sx, sy] = toS(p.x, p.y);
    const [hx, hy] = toS(p.x - p.tx * 3, p.y - p.ty * 3);
    const near = b.id !== "me" && !done && Math.abs(b.gap) <= NEAR_S;
    if (!inView(sx, sy)) {
      if (near) chips.push({ b, sx: hx, sy: hy });
      continue;
    }
    if (b.id !== "me") lights.push([sx, sy - 6 * SC, 44 * SC, 0.75]);
    tags.push({ b, sx: hx, sy: hy });
    things.push({ y: sy, d: drawBoat(b, p, sx, sy, hx, hy) });
  }
  things.sort((a, b) => a.y - b.y).forEach((o) => out.push(o.d));

  /* 5. Stars off the rower's boat. */
  st.parts.forEach((q, i) => {
    const [sx, sy] = toS(q.x, q.y);
    const a = clamp(1 - q.t / q.life, 0, 1);
    const r = 3.5 * SC;
    const y = sy - q.z * SC;
    out.push(<Path key={`st${i}`} d={`M${n1(sx)} ${n1(y - r)}L${n1(sx + r * 0.3)} ${n1(y - r * 0.3)}L${n1(sx + r)} ${n1(y)}L${n1(sx + r * 0.3)} ${n1(y + r * 0.3)}L${n1(sx)} ${n1(y + r)}L${n1(sx - r * 0.3)} ${n1(y + r * 0.3)}L${n1(sx - r)} ${n1(y)}L${n1(sx - r * 0.3)} ${n1(y - r * 0.3)}Z`} fill={O.g} stroke={O.y} strokeWidth={SC * 0.5} opacity={a} />);
  });

  /* 6. The dark, round the rower's light, and the torches' glow. */
  const [lx, ly] = toS(meP.x, meP.y);
  const fk = 0.92 + 0.08 * Math.sin((now / 1000) * 13) * Math.sin((now / 1000) * 7.3);
  const lightR = Math.max(92 * SC * 1.35, Math.min(width, height) * 0.66) * fk;
  const fogC = rgba(L.fog, 1);
  const flash = st.passGood && st.passAt ? Math.max(0, 0.5 - (now - st.passAt) / 2000) : 0;

  function drawBoat(b: Boat, p: Pose, sx: number, sy: number, hx: number, hy: number): ReactNode {
    const a = b.ghost ? 0.72 : 1;
    const hs = hullSpr(look, b.hull, b.ghost);
    const deg = scrDeg(p.th);
    const ph = b.fin !== null && b.m >= target ? 0.6 : b.phase;
    const { angle, wet } = oarAngle(ph);
    const oars: ReactNode[] = [];
    for (const s of [-1, 1]) {
      const pxw = p.x + p.nx * s * 5 - p.tx * 2;
      const pyw = p.y + p.ny * s * 5 - p.ty * 2;
      const dx = p.nx * s * Math.cos(angle) + p.tx * Math.sin(angle);
      const dy = p.ny * s * Math.cos(angle) + p.ty * Math.sin(angle);
      const [r0x, r0y] = toS(p.x + p.nx * s * 1.5 - p.tx * 2, p.y + p.ny * s * 1.5 - p.ty * 2);
      const [pnx, pny] = toS(pxw, pyw);
      const [lhx, lhy] = toS(pxw - dx * 4, pyw - dy * 4);
      const [bx, by] = toS(pxw + dx * 9, pyw + dy * 9);
      const [tx, ty] = toS(pxw + dx * 14, pyw + dy * 14);
      oars.push(
        <G key={`o${s}`}>
          <Path d={`M${n1(r0x)} ${n1(r0y)}L${n1(pnx)} ${n1(pny)}`} stroke={O.M} strokeWidth={SC} />
          <Path d={`M${n1(lhx)} ${n1(lhy)}L${n1(bx)} ${n1(by)}`} stroke={look === "ink" ? "#8a7a62" : "#d8c8a0"} strokeWidth={SC} />
          <Path d={`M${n1(bx)} ${n1(by)}L${n1(tx)} ${n1(ty)}`} stroke={wet ? mixHex(b.hull, "#000000", 0.35) : b.hull} strokeWidth={2 * SC} strokeLinecap="round" />
          {wet ? <Rect x={Math.round(tx) - SC} y={Math.round(ty) + SC} width={3 * SC} height={SC} fill={Pz.waterHi} opacity={0.7} /> : null}
        </G>,
      );
    }
    const hero = heroSpr(look, b.palId, b.pal, b.fin !== null && b.m >= target ? 3 : heroFrame(ph));
    return (
      <G key={`b${b.id}`} opacity={a}>
        <G transform={`translate(${n1(sx)} ${n1(sy)}) rotate(${n1(deg)}) scale(${SC}) translate(${-hs.w / 2} ${-hs.h / 2})`}>
          {hs.paths.map((q, i) => (
            <Path key={i} d={q.d} fill={q.c} />
          ))}
        </G>
        {oars}
        {sprite("h", hero, hx, hy + 5 * SC, SC)}
      </G>
    );
  }

  /* ---------- the words over the game: names, gaps, the passing line, the edge chips ---------- */
  const glow = { textShadowColor: H.glow, textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } };
  const nameCol = look === "ink" ? "#1c1a17" : "#f3ead6";
  const gapCol = (g: number) => (Math.round(g) === 0 ? nameCol : g > 0 ? H.bad : H.good);
  const words: ReactNode[] = [];
  for (const { b, sx, sy } of tags) {
    if (sy < safeT + (LAND ? 24 * k : -10) || sy > height - safeB + (LAND ? -10 : 40)) continue;
    const near = b.id !== "me" && !done && Math.abs(b.gap) <= NEAR_S;
    const op = b.id === "me" ? 0.8 : near ? 1 : 0.62;
    const nm = b.id === "me" ? "YOU" : b.name;
    if (LAND) {
      words.push(
        <View key={`t${b.id}`} pointerEvents="none" style={{ position: "absolute", left: sx + 13 * SC, top: sy - 5 * SC - 16 * k, height: 32 * k, flexDirection: "row", alignItems: "center", opacity: op }}>
          <Text numberOfLines={1} style={[{ fontFamily: F.black, fontSize: 13 * k, color: nameCol, letterSpacing: 0.5 }, glow]}>{nm}</Text>
          {near ? <Text style={[{ fontFamily: F.black, fontSize: 24 * k, color: gapCol(b.gap), marginLeft: 8 * k, fontVariant: ["tabular-nums"] }, glow]}>{gapWord(b.gap)}</Text> : null}
        </View>,
      );
    } else {
      const lift = Math.abs(Math.round(b.lat / LW)) % 2 ? 28 * k : 0;
      const yTag = sy - 22 * SC - lift;
      words.push(
        <View key={`t${b.id}`} pointerEvents="none" style={{ position: "absolute", left: sx - 90 * k, width: 180 * k, top: yTag - (near ? 50 : 22) * k, alignItems: "center", opacity: op }}>
          <Text numberOfLines={1} style={[{ fontFamily: F.black, fontSize: 13 * k, color: nameCol, letterSpacing: 0.5 }, glow]}>{nm}</Text>
          {near ? <Text style={[{ fontFamily: F.black, fontSize: 24 * k, lineHeight: 28 * k, color: gapCol(b.gap), fontVariant: ["tabular-nums"] }, glow]}>{gapWord(b.gap)}</Text> : null}
        </View>,
      );
    }
  }
  if (bestM !== null && bestM > 0 && Math.abs(bestGap) <= NEAR_S && !done) {
    const p = pose(C, bestM + 4.1, LW / 2);
    const [sx, sy] = toS(p.x, p.y);
    if (inView(sx, sy, 0) && sy > safeT && sy < height - safeB)
      words.push(
        <Text key="bestw" pointerEvents="none" style={[{ position: "absolute", left: sx + 6 * k, top: sy - 10 * k, fontFamily: F.black, fontSize: 14 * k, color: "#ff6a5a" }, glow]}>
          BEST {gapWord(bestGap)}
        </Text>,
      );
  }
  chips.forEach(({ b, sx, sy }, i) => {
    const ahead = b.gap > 0;
    const fg = look === "ink" ? (ahead ? "#c0392b" : "#2f7d32") : ahead ? H.bad : H.good;
    const bg = look === "ink" ? "rgba(244,239,228,0.95)" : "rgba(18,16,22,0.9)";
    const up = LAND ? sx > width / 2 : sy < height / 2;
    const tri = LAND ? (up ? "M0 0L8 5L0 10Z" : "M8 0L0 5L8 10Z") : up ? "M0 9L5 0L10 9Z" : "M0 0L10 0L5 9Z";
    const pos = LAND
      ? { top: clamp(sy - 17 * k, safeT + 4, height - safeB - 38 * k), ...(up ? { right: 8 } : { left: 8 }) }
      : { left: clamp(sx - 80 * k, 6, width - 166 * k), ...(up ? { top: safeT + 6 + i * 4 } : { bottom: safeB + 6 + i * 4 }) };
    words.push(
      <View key={`c${b.id}`} pointerEvents="none" style={{ position: "absolute", ...pos, flexDirection: "row", alignItems: "center", gap: 7 * k, backgroundColor: bg, borderColor: fg, borderWidth: 2, borderRadius: 8, paddingHorizontal: 9 * k, height: 34 * k }}>
        <Svg width={10 * k} height={10 * k} viewBox="0 0 10 10">
          <Path d={tri} fill={fg} />
        </Svg>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 16 * k, color: fg }}>
          {b.name} {gapWord(b.gap)}
        </Text>
      </View>,
    );
  });
  /* The passing line, just over the bottom bar. */
  st.pops.forEach((p, i) => {
    const kk = (now - p.at) / 1800;
    const a = clamp(1 - kk * kk * kk, 0, 1);
    const rise = Math.min(1, ((now - p.at) / 1000) * 6) * 8;
    words.push(
      <Text key={`p${p.at}`} pointerEvents="none" numberOfLines={1} style={[{ position: "absolute", left: 0, right: 0, textAlign: "center", bottom: safeB + 10 + (st.pops.length - 1 - i) * 32 * k + rise, fontFamily: F.black, fontSize: (p.good ? 26 : 20) * k, color: p.good ? H.good : H.bad, opacity: a }, glow]}>
        {p.txt.toUpperCase()}
      </Text>,
    );
  });

  /* ---------- the HUD: the same four numbers on any look ---------- */
  const pingK = st.passAt ? clamp((now - st.passAt) / 500, 0, 1) : 1;
  const placeScale = st.passGood ? 1 + 0.35 * (1 - pingK) : 1;
  const placeCol = pingK < 1 ? (st.passGood ? H.good : H.bad) : H.k;
  const big = Math.round((LAND ? 32 : 31) * k);
  const lab = { fontFamily: F.monoBold, fontSize: 12 * k, letterSpacing: 1.8, color: H.dim, marginTop: 4 * k };
  const num = { fontFamily: F.black, fontSize: big, lineHeight: big * 1.1, color: H.k, fontVariant: ["tabular-nums" as const] };
  const clockS = myFin !== null ? myFin : t;
  /* Six or seven characters in a third of an upright phone: the meters to go shrink to fit, never cut. */
  const toGo = `${fmtM(target - myM)} m`;
  const toGoSize = Math.min(big, Math.floor((width / 3 - 6 * k) / (toGo.length * 0.66)));
  const paceNow = live.pace > 0 && live.pace < 600 ? fmtPaceW(live.pace) : "-:--";
  const endOn = done && st.lineWall > 0 && now - st.lineWall > 1400;
  const results = endOn
    ? [{ name: myName, t: myFin ?? t, me: true }, ...rivals.map((b) => ({ name: b.name, t: b.fin ?? 0, me: false }))].sort((a, b) => a.t - b.t)
    : [];
  const hudBg = rgba(H.bg, H.bgA);
  const ck = k * clamp(height / 430, 0.5, 1);
  const hudSolid = rgba(H.bg, 1);

  return (
    <View style={{ width, height, overflow: "hidden", backgroundColor: Pz.wt }}>
      <Svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
        <Defs>
          <RadialGradient id="rrFog" cx={lx} cy={ly - 6 * SC} r={lightR} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={fogC} stopOpacity={0} />
            <Stop offset="0.45" stopColor={fogC} stopOpacity={L.dark * 0.45} />
            <Stop offset="1" stopColor={fogC} stopOpacity={Math.min(0.9, L.dark + 0.3)} />
          </RadialGradient>
          <RadialGradient id="rrGlow" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={rgba(L.light, 1)} stopOpacity={look === "ink" ? 0.16 : 0.3} />
            <Stop offset="1" stopColor={rgba(L.light, 1)} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="rrTop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={hudSolid} stopOpacity={H.bgA} />
            <Stop offset="0.66" stopColor={hudSolid} stopOpacity={H.bgA} />
            <Stop offset="1" stopColor={hudSolid} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="rrBot" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={hudSolid} stopOpacity={0} />
            <Stop offset="0.4" stopColor={hudSolid} stopOpacity={H.bgA} />
            <Stop offset="1" stopColor={hudSolid} stopOpacity={H.bgA} />
          </LinearGradient>
        </Defs>
        {out}
        <Rect x={0} y={0} width={width} height={height} fill="url(#rrFog)" />
        {lights.map(([x, y, r], i) => (
          <Circle key={`l${i}`} cx={x} cy={y} r={r} fill="url(#rrGlow)" />
        ))}
        {flash > 0 ? <Rect x={0} y={0} width={width} height={height} fill="#fff0c8" opacity={flash * 0.35} /> : null}
        <Rect x={0} y={0} width={width} height={safeT + 22 * k} fill="url(#rrTop)" />
        <Rect x={0} y={height - safeB - 26 * k} width={width} height={safeB + 26 * k} fill="url(#rrBot)" />
      </Svg>

      {words}

      {/* The zone's name as the river reaches it. */}
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: height * (LAND ? 0.21 : 0.17), alignItems: "center", paddingHorizontal: 16, opacity: titleOn ? 1 : 0, transform: [{ translateY: titleOn ? 0 : 12 }] }}>
        {tt ? (
          <>
            <Text style={[{ fontFamily: F.black, fontSize: 17 * k, letterSpacing: 4, color: H.title }, glow]}>{tt.k.toUpperCase()}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[{ fontFamily: F.black, fontSize: (LAND ? 32 : 34) * k, lineHeight: (LAND ? 38 : 40) * k, color: H.title, marginTop: 6 * k }, glow]}>
              {tt.n}
            </Text>
            {tt.s ? <Text style={[{ fontFamily: F.black, fontSize: 20 * k, color: H.title, marginTop: 4 * k }, glow]}>{tt.s.toUpperCase()}</Text> : null}
          </>
        ) : null}
      </View>

      {/* Top: place, time, meters to go. */}
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, flexDirection: "row", paddingHorizontal: 14 * k, paddingTop: (LAND ? 8 : 10) * k }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", transform: [{ scale: placeScale }], transformOrigin: "left center" }}>
            <Text style={[num, { color: placeCol }]}>{ord(place)}</Text>
            <Text style={{ fontFamily: F.black, fontSize: 16 * k, color: H.k, opacity: 0.7, marginLeft: 4 * k }}>of {boats.length}</Text>
          </View>
          <Text style={lab}>PLACE</Text>
        </View>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={num}>{fmtClock(clockS, false)}</Text>
          <Text style={lab}>TIME</Text>
        </View>
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Text numberOfLines={1} style={[num, { fontSize: toGoSize, lineHeight: big * 1.1 }]}>
            {toGo}
          </Text>
          <Text style={lab}>TO GO</Text>
        </View>
      </View>

      {/* Bottom: this stroke's pace, and the look. */}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingHorizontal: 14 * k, paddingBottom: (LAND ? 10 : 14) * k }}>
        <View pointerEvents="none">
          <Text style={{ fontFamily: F.black, fontSize: (LAND ? 44 : 50) * k, lineHeight: (LAND ? 48 : 54) * k, color: H.k, fontVariant: ["tabular-nums"] }}>{paceNow}</Text>
          <Text style={lab}>CURRENT PACE</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Look: ${LOOK_NAME[look]}. Tap for the next.`} onPress={() => setLook(LOOK_IDS[(LOOK_IDS.indexOf(look) + 1) % LOOK_IDS.length])} hitSlop={8} style={{ borderWidth: 2, borderColor: H.k, borderRadius: 999, paddingHorizontal: 14 * k, paddingVertical: 9 * k, marginBottom: 6 * k }}>
          <Text style={{ fontFamily: F.monoBold, fontSize: 13 * k, letterSpacing: 1.6, color: H.k }}>{LOOK_NAME[look].toUpperCase()}</Text>
        </Pressable>
      </View>

      {/* The finish: the place, the time and the field in the order it finished; smaller on a short page (on its side, with the buttons up under it). */}
      {endOn ? (
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: look === "ink" ? "rgba(244,239,228,0.6)" : "rgba(0,0,0,0.5)" }}>
          <View style={{ backgroundColor: hudBg, borderRadius: 12, borderWidth: 2, borderColor: look === "ink" ? "#1c1a17" : "#050407", paddingHorizontal: 24 * ck, paddingVertical: 18 * ck, maxWidth: "88%", minWidth: 260 * ck }}>
            <Text style={{ fontFamily: F.black, fontSize: 34 * ck, lineHeight: 40 * ck, color: H.k }}>
              {ord(place)} of {boats.length}
            </Text>
            <Text style={{ fontFamily: F.black, fontSize: 19 * ck, color: H.k, marginTop: 4 * ck, fontVariant: ["tabular-nums"] }}>
              {fmtClock(myFin ?? t)} · {fmtPaceW((myFin ?? t) / (target / 500))} average
            </Text>
            <View style={{ marginTop: 10 * ck }}>
              {results.map((r, i) => (
                <View key={`${r.name}${i}`} style={{ flexDirection: "row", justifyContent: "space-between", gap: 18 * ck }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 17 * ck, lineHeight: 26 * ck, color: r.me ? H.good : H.k, flexShrink: 1 }}>
                    {i + 1}. {r.me ? "YOU" : r.name}
                  </Text>
                  <Text style={{ fontFamily: F.black, fontSize: 17 * ck, lineHeight: 26 * ck, color: r.me ? H.good : H.k, fontVariant: ["tabular-nums"] }}>{fmtClock(r.t)}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/* A sprite with its feet centred at screen (x, y), at a whole-pixel scale. */
function sprite(key: string, s: Spr, x: number, y: number, S: number): ReactNode {
  const left = Math.round(x - (s.w * S) / 2);
  const top = Math.round(y - (s.h - 1) * S);
  return (
    <G key={key} transform={`translate(${left} ${top}) scale(${S})`}>
      {s.paths.map((q, i) => (
        <Path key={i} d={q.d} fill={q.c} />
      ))}
    </G>
  );
}

/* Where a boat's two blades are in the water, at a place in the stroke. */
function oarTips(C: Course, m: number, lat: number, phase: number): { x: number; y: number }[] {
  const b = pose(C, m, lat);
  const { angle } = oarAngle(phase);
  return [-1, 1].map((s) => {
    const px = b.x + b.nx * s * 5 - b.tx * 2;
    const py = b.y + b.ny * s * 5 - b.ty * 2;
    return { x: px + (b.nx * s * Math.cos(angle) + b.tx * Math.sin(angle)) * 14, y: py + (b.ny * s * Math.cos(angle) + b.ty * Math.sin(angle)) * 14 };
  });
}
