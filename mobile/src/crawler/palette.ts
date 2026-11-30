/* THE LOOKS ARE ART STYLES, NOT TINTS (owner, 2026-11-29: "I like how different this paper looks
 * from the other ones. Like that amount of difference ... Some of them just look like ... a
 * different tint ... we should look for more like it's a whole different art style"). The ten of
 * round 70 were three families and seven recolours of them. The recolours are gone, and Moss &
 * water with them, being Stone & torch in green (ember, frost, sand, crypt, verdigris, ash, moss: a
 * look kept on a phone from them falls back to a look a floor). Five, each its own way of drawing:
 *   INK & CANDLE   paper: pale floors, an inked line, one accent colour;
 *   STONE & TORCH  dark, torch-lit stone, rugs and hangings;
 *   POCKET         four greens, every pixel one of them, the shading dithered (a handheld's);
 *   1-BIT          black and white only: a stippled floor, brick walls, checker inlays;
 *   BLUEPRINT      the plan in white line on blueprint blue, the walls hatched.
 * The last three are made at build time (scripts/crawler-art.mts, `style`): POCKET painted as
 * stone and redrawn, 1-BIT and BLUEPRINT drawn from the floor plan itself; their sprites are
 * redrawn too. What the phone draws over them (doors, stairs, torches, sparks) goes through `tone`
 * so it keeps to the style's colours. The "moss" family's painting stays in the art script, unused.
 * By default each floor of a dive wears the next look in this order, ink first (LOOK_AUTO); the
 * rower can hold one look. */
import { ZONES } from "./tune";
import type { Foe, MobType } from "./tune";

export type Look = "ink" | "stone" | "pocket" | "onebit" | "blueprint";
export const LOOK_IDS: Look[] = ["ink", "stone", "pocket", "onebit", "blueprint"];
export type LookPick = Look | "auto";
export const LOOK_AUTO = "auto" as const;
export const LOOK_NAME: Record<LookPick, string> = {
  auto: "A look a floor",
  ink: "Ink & candle",
  stone: "Stone & torch",
  pocket: "Pocket",
  onebit: "1-bit",
  blueprint: "Blueprint",
};
/* How a look is redrawn after it is painted (scripts/crawler-art.mts), and at run time `tone`. */
export type Style = "pocket" | "onebit" | "blueprint";
export const POCKET = ["#0f380f", "#306230", "#8bac0f", "#9bbc0f"];
export const BLUE = { ground: "#1d4f91", deep: "#163f78", line: "#ffffff", grid: "#2c62a8" };
/* The look a floor wears. */
export const lookFor = (pick: LookPick, floor: number): Look => (pick === "auto" ? LOOK_IDS[floor % LOOK_IDS.length] : pick);

export function hsl(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + h / 30) % 12,
    a = s * Math.min(l, 1 - l),
    f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
}
const RGBC = new Map<string, [number, number, number]>();
export function rgb(hex: string): [number, number, number] {
  let r = RGBC.get(hex);
  if (r) return r;
  const h = hex.replace("#", "");
  r = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  RGBC.set(hex, r);
  return r;
}
export const rgba = (a: [number, number, number], al: number): string => `rgba(${a[0]},${a[1]},${a[2]},${al})`;

export type Fam = "stone" | "moss" | "ink";
export type Hud = { hud: string; hudk: string; huddim: string; track: string; line: string; hp: string; hptrail: string; ok: string; good: string; fire: string; bad: string; room: string; title: string; cine: string; glow: string };
export type Pal = Record<string, string>;
export type ZonePal = { wt: string; wh: string; wf: string; wd: string; wl: string; fl: string; fd: string; fh: string; fa: string; dc1: string; dc2: string; water: string; waterHi: string; k: string };
type Def = {
  fam: Fam;
  fog: [number, number, number];
  light: [number, number, number];
  route: string;
  k: string;
  pop: string;
  hud: Hud;
  hero: Pal;
  /* stone/moss: the walls' hue a zone (null = the zone's own), saturation and lightness shift */
  hue?: (z: number) => number | null;
  sat?: number;
  lit?: number;
  /* ink family: the accent, the ink, the paper, the paper's hue and how coloured it is */
  acc?: string;
  ink?: string;
  paper?: string;
  ph?: number;
  ps?: number;
  pl?: number;
  /* mobs: natural colours, pulled toward a hue, or inked */
  mob: { mode: "natural" | "mix" | "mono"; hue?: number };
  flame: string;
  style?: Style;
};

const DARK_HUD = (o: Partial<Hud>): Hud => ({ hud: "rgba(18,16,22,0.88)", hudk: "#efe6d2", huddim: "#9c95a6", track: "#2a2632", line: "#050407", hp: "#e0402a", hptrail: "#ffd2a6", ok: "#e8b33a", good: "#74d65a", fire: "#ff8a2a", bad: "#ff5a3c", room: "#d8cfe6", title: "#ffe2b0", cine: "#000000", glow: "rgba(0,0,0,0.75)", ...o });
const PAPER_HUD = (o: Partial<Hud>): Hud => ({ hud: "rgba(244,239,228,0.94)", hudk: "#1c1a17", huddim: "#7a7266", track: "#e3dac6", line: "#1c1a17", hp: "#c0392b", hptrail: "#f0bba9", ok: "#0077B6", good: "#2f7d32", fire: "#d9822b", bad: "#c0392b", room: "#1c1a17", title: "#1c1a17", cine: "#1c1a17", glow: "rgba(0,0,0,0)", ...o });

const DEFS: Record<Look, Def> = {
  ink: { fam: "ink", fog: [238, 231, 216], light: [255, 214, 150], route: "#0077B6", k: "#16140f", pop: "#f4efe4", hud: PAPER_HUD({}), hero: { c: "#0077B6", C: "#004f7a", s: "#efd9be", h: "#1c1a17", t: "#f4efe4", T: "#bdb49f", b: "#1c1a17", o: "#2b2823", m: "#ffffff", e: "#1c1a17" }, acc: "#0077B6", ink: "#1c1a17", paper: "#fffaf0", ph: 30, ps: 1, pl: 0, mob: { mode: "mono" }, flame: "#ffd9a0" },
  stone: { fam: "stone", fog: [8, 8, 12], light: [255, 166, 80], route: "#ffc86b", k: "#100d14", pop: "#100d14", hud: DARK_HUD({}), hero: { c: "#a8432c", C: "#6e2618", s: "#e8b48a", h: "#4a2e1e", t: "#3f6e8c", T: "#26475e", b: "#6a4426", o: "#3a2a20", m: "#d7dde3", e: "#1b1724" }, hue: () => null, sat: 0, lit: 0, mob: { mode: "natural" }, flame: "#ffd36b" },
  /* POCKET: painted as stone, then every pixel one of four greens, the shading dithered */
  pocket: { fam: "stone", style: "pocket", fog: [15, 56, 15], light: [155, 188, 15], route: "#9bbc0f", k: "#0f380f", pop: "#0f380f", hud: DARK_HUD({ hud: "rgba(15,56,15,0.92)", hudk: "#e0f8d0", huddim: "#8bac0f", track: "#0f380f", line: "#0f380f", hp: "#e0f8d0", hptrail: "#8bac0f", ok: "#9bbc0f", title: "#e0f8d0", room: "#e0f8d0", cine: "#0f380f", glow: "rgba(15,56,15,0.85)" }), hero: { c: "#a8432c", C: "#6e2618", s: "#e8b48a", h: "#4a2e1e", t: "#d8e0f0", T: "#7090b0", b: "#6a4426", o: "#3a2a20", m: "#ffffff", e: "#1b1724" }, hue: () => null, sat: 0, lit: 6, mob: { mode: "natural" }, flame: "#9bbc0f" },
  /* 1-BIT: painted as stone, then black and white only, dithered */
  onebit: { fam: "stone", style: "onebit", fog: [0, 0, 0], light: [255, 255, 255], route: "#ffffff", k: "#000000", pop: "#000000", hud: DARK_HUD({ hud: "rgba(0,0,0,0.92)", hudk: "#ffffff", huddim: "#a0a0a0", track: "#000000", line: "#000000", hp: "#ffffff", hptrail: "#808080", ok: "#ffffff", title: "#ffffff", room: "#ffffff", cine: "#000000", glow: "rgba(0,0,0,0.9)" }), hero: { c: "#f0f0f0", C: "#909090", s: "#d8d8d8", h: "#202020", t: "#606060", T: "#303030", b: "#202020", o: "#101010", m: "#ffffff", e: "#000000" }, hue: () => null, sat: 0, lit: 4, mob: { mode: "natural" }, flame: "#ffffff" },
  /* BLUEPRINT: painted as ink, then only its edges, white on the blue */
  blueprint: { fam: "ink", style: "blueprint", fog: [12, 38, 78], light: [200, 230, 255], route: "#ffffff", k: "#0b2a55", pop: "#0b2a55", hud: DARK_HUD({ hud: "rgba(11,42,85,0.92)", hudk: "#ffffff", huddim: "#9fbbe0", track: "#123a70", line: "#0b2a55", hp: "#ff7a5c", hptrail: "#ffd0c0", ok: "#ffffff", title: "#ffffff", room: "#ffffff", cine: "#0b2a55", glow: "rgba(11,42,85,0.85)" }), hero: { c: "#e04a2a", C: "#9a2a14", s: "#f0d0b0", h: "#0a2040", t: "#f4f8ff", T: "#a8bcd8", b: "#0a2040", o: "#0a1a30", m: "#ffffff", e: "#0a2040" }, acc: "#0077B6", ink: "#1c1a17", paper: "#fffaf0", ph: 30, ps: 1, pl: 0, mob: { mode: "natural" }, flame: "#ffffff" },
};
export const famOf = (look: Look): Fam => DEFS[look].fam;
/* A pale page under a dark line: the ink look (the blueprint is ink redrawn dark). */
export const isPaper = (look: Look): boolean => DEFS[look].fam === "ink" && !DEFS[look].style;
export const styleOf = (look: Look): Style | undefined => DEFS[look].style;
/* How light a colour is, 0 to 1 (Rec. 601). */
export const lumOf = (c: [number, number, number]): number => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
/* A colour drawn by the phone over a styled look, kept to the style's colours (the build-time
 * redraw does the same to the painted floors and sprites). Other looks: as given. */
export function tone(look: Look, c: string): string {
  const st = DEFS[look].style;
  if (!st || c[0] !== "#") return c;
  const l = lumOf(rgb(c));
  if (st === "pocket") return POCKET[l < 0.18 ? 0 : l < 0.4 ? 1 : l < 0.65 ? 2 : 3];
  if (st === "onebit") return l < 0.45 ? "#000000" : "#ffffff";
  return l < 0.5 ? BLUE.deep : BLUE.line;
}
/* The ink family's own three: accent, ink, paper. */
export const inkOf = (look: Look) => ({ acc: DEFS[look].acc ?? "#0077B6", ink: DEFS[look].ink ?? "#1c1a17", paper: DEFS[look].paper ?? "#fffaf0" });

export const LOOKS: Record<Look, { fog: [number, number, number]; light: [number, number, number]; route: string; k: string; pop: string }> = Object.fromEntries(
  LOOK_IDS.map((l) => [l, { fog: DEFS[l].fog, light: DEFS[l].light, route: DEFS[l].route, k: DEFS[l].k, pop: DEFS[l].pop }]),
) as Record<Look, { fog: [number, number, number]; light: [number, number, number]; route: string; k: string; pop: string }>;
export const HUD: Record<Look, Hud> = Object.fromEntries(LOOK_IDS.map((l) => [l, DEFS[l].hud])) as Record<Look, Hud>;

export function zonePal(z: number, look: Look): ZonePal {
  const D = DEFS[look];
  const Z = ZONES[z];
  if (D.fam === "stone") {
    const h = D.hue?.(z) ?? Z.hue,
      s = [16, 14, 18, 12, 12, 20, 18, 20, 10, 18][z] + (D.sat ?? 0),
      d = D.lit ?? 0;
    return { wt: hsl(h, s, 13 + d * 0.5), wh: hsl(h, s, 46 + d), wf: hsl(h, s, 31 + d), wd: hsl(h, s, 19 + d * 0.7), wl: hsl(h, s, 39 + d), fl: hsl(h, s, 26 + d), fd: hsl(h, s, 17 + d * 0.7), fh: hsl(h, s, 34 + d), fa: hsl(h, s, 23 + d), dc1: hsl(h + 30, 30, 36), dc2: hsl(h + 180, 22, 42), water: hsl(200, 40, 30), waterHi: hsl(195, 50, 55), k: D.k };
  }
  if (D.fam === "moss") {
    const h = D.hue?.(z) ?? 150,
      s = [30, 28, 26, 22, 26, 30, 32, 26, 18, 28][z];
    return { wt: hsl(h, s, 11), wh: hsl(h - 25, s + 15, 46), wf: hsl(h, s, 28), wd: hsl(h, s, 17), wl: hsl(h - 20, s + 10, 36), fl: hsl(h, s - 6, 24), fd: hsl(h, s, 15), fh: hsl(h - 30, s + 20, 34), fa: hsl(h, s - 4, 21), dc1: hsl(95, 45, 38), dc2: hsl(170, 35, 40), water: hsl(180, 45, 26), waterHi: hsl(170, 55, 52), k: D.k };
  }
  const v = z % 3,
    H = D.ph ?? 30,
    m = D.ps ?? 1,
    L = D.pl ?? 0;
  return { wt: hsl(H, 10 * m, 13), wh: hsl(H + 12, 38 * m, 90 + L * 0.3), wf: hsl(H + 8, 22 * m, 71 - v * 3 + L), wd: hsl(H, 12 * m, 24), wl: hsl(H + 8, 26 * m, 80 + L), fl: hsl(H + 10 + v * 4, 32 * m, 86 - v * 3 + L), fd: hsl(H, 12 * m, 34), fh: hsl(H + 12, 45 * m, 93 + L * 0.5), fa: hsl(H + 10 + v * 4, 28 * m, 81 - v * 3 + L), dc1: D.acc ?? "#0077B6", dc2: hsl(H, 10 * m, 45), water: hsl(201, 60, 62), waterHi: "#ffffff", k: D.k };
}
export function heroPal(look: Look): Pal {
  return { ...DEFS[look].hero, k: DEFS[look].k };
}
const MOBBASE: Record<MobType, Record<string, [number, number, number]>> = {
  rat: { m: [30, 12, 50], l: [35, 25, 72], d: [25, 15, 28], r: [0, 50, 70], e: [0, 85, 55], w: [45, 60, 92] },
  eel: { m: [110, 35, 40], l: [90, 40, 65], d: [130, 35, 22], r: [35, 80, 58], e: [50, 95, 62], w: [80, 60, 90] },
  crab: { m: [10, 60, 45], l: [15, 70, 66], d: [8, 60, 25], r: [35, 80, 55], e: [45, 90, 70], w: [40, 60, 92] },
  wisp: { m: [200, 65, 62], l: [195, 80, 85], d: [210, 55, 35], r: [190, 90, 95], e: [220, 60, 18], w: [180, 100, 97] },
};
export function mobPal(type: MobType, z: number, boss: boolean, look: Look): Pal {
  const D = DEFS[look];
  const b = MOBBASE[type],
    sh = ((z * 37) % 50) - 25,
    o: Pal = {};
  for (const k in b) {
    let [h, s, l] = b[k];
    if (k === "m" || k === "l" || k === "d") h += sh;
    if (boss && (k === "m" || k === "d")) {
      s = Math.min(90, s + 12);
      l -= 4;
    }
    if (D.mob.mode === "mix" && k !== "e" && k !== "w") {
      h = h * 0.45 + (D.mob.hue ?? 150) * 0.55;
      s *= 0.8;
    }
    if (D.mob.mode === "mono") {
      const I = inkOf(look);
      const H = D.ph ?? 35;
      if (k === "r") o[k] = I.acc === "#ffffff" ? "#e04a2a" : I.acc;
      else if (k === "e") o[k] = type === "wisp" ? I.ink : I.acc === "#ffffff" ? "#e04a2a" : I.acc;
      else if (k === "w") o[k] = "#ffffff";
      else o[k] = hsl(H, 8 * (D.ps ?? 1), l < 55 ? 14 + l * 0.35 : Math.min(92, l + 8));
      continue;
    }
    o[k] = hsl(h, s, l);
  }
  o.k = D.k;
  if (boss) o.g = D.fam === "ink" ? (inkOf(look).acc === "#ffffff" ? "#e04a2a" : inkOf(look).acc) : hsl(45, 95, 62);
  return o;
}
export function objPal(look: Look): Pal {
  const D = DEFS[look];
  const k = D.k;
  if (D.fam === "ink") return { g: "#d9b45a", G: "#8a6a24", h: "#c0392b", H: "#7d2014", m: "#ffffff", M: "#7a7266", w: "#8a7a62", W: "#3d342a", f: D.flame, F: "#e8963a", y: "#fffaf0", d: inkOf(look).ink, r: "#c0392b", k };
  return { g: "#e8b33a", G: "#9a6418", h: "#d2412f", H: "#7d2014", m: "#d7dde3", M: "#6b737c", w: "#7a4a2a", W: "#4a2a16", f: D.flame, F: "#ff8a2a", y: "#fff4c2", d: "#2a2018", r: "#e0402a", k };
}
export function shotCol(type: Foe, look: Look): string {
  const paper = isPaper(look);
  if (type === "wisp") return paper ? "#0077B6" : "#9fe8ff";
  if (type === "eel") return paper ? "#2f7d32" : "#a8f06a";
  return objPal(look).F;
}
/* Each skill's colour, for its throw and its mark. */
export function skillCol(skill: string, look: Look): string {
  const paper = isPaper(look);
  switch (skill) {
    case "twin":
      return paper ? "#7a4ab0" : "#e0b0ff";
    case "chain":
      return paper ? "#b08a00" : "#ffe94a";
    case "mend":
      return paper ? "#2f7d32" : "#8be05a";
    case "frost":
      return paper ? "#1a7ab0" : "#9fe8ff";
    case "ward":
      return paper ? "#1c1a17" : "#ffffff";
    case "spear":
      return paper ? "#c0392b" : "#ff6a4a";
    case "bomb":
      return objPal(look).F;
  }
  /* the shuriken: the paper looks' water-blue, a cold white on the dark ones */
  return paper ? "#0077B6" : "#eef4ff";
}
/* A particle's colour word (game.ts) in a skin. */
export function partCol(c: string, look: Look, zi: number): string {
  const raw = partColRaw(c, look, zi);
  return c.startsWith("skill:") || c.startsWith("shot:") ? raw : tone(look, raw);
}
function partColRaw(c: string, look: Look, zi: number): string {
  const O = objPal(look);
  switch (c) {
    case "white":
      return "#ffffff";
    case "gold":
      return O.g;
    case "grey":
      return "#808080";
    case "metalDark":
      return O.M;
    case "heart":
      return O.h;
    case "fire":
      return O.F;
    case "yellow":
      return O.y;
    case "frost":
      return skillCol("frost", look);
    case "floorHi":
      return zonePal(zi, look).fh;
    case "wallLight":
      return zonePal(zi, look).wl;
    case "waterHi":
      return zonePal(zi, look).waterHi;
  }
  if (c.startsWith("mob:")) return mobPal(c.slice(4) as MobType, zi, false, look).l;
  if (c.startsWith("shot:")) return shotCol(c.slice(5) as Foe, look);
  if (c.startsWith("skill:")) return skillCol(c.slice(6), look);
  return "#ffffff";
}
