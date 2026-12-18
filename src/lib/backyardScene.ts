/* THE BACKYARD ROW'S GROUND: a clear blue sky, a few soft clouds, one rolling green hill (owner,
 * 2026-12-17: "I'm thinking like Microsoft Windows XP background screen type of color scheme and vibes.
 * I don't have a super good art direction for this one. So I'd probably be okay with anything that's
 * picked"). A flat drawing made here, in those colours and that mood: not that photograph, nor a trace
 * of it, and nobody's name or mark is on it.
 *
 * THIS FILE IS IN TWO PLACES, the same to the letter: src/lib/backyardScene.ts (the stream overlay) and
 * mobile/src/backyardScene.ts (the app's card and the head of its page). Shapes and colours only; each
 * side draws them with its own SVG. */

export type ScenePalette = { sky: [string, string, string]; hill: [string, string]; fold: string; cloud: string; cloudOpacity: number; string: string };

export const BACKYARD: ScenePalette = {
  /* Zenith, mid sky, the haze over the hill. */
  sky: ["#1764d8", "#3a8ae6", "#86c1f4"],
  /* The hill in the sun and in its own shade. */
  hill: ["#86cc3f", "#3f9a2b"],
  fold: "#58ad30",
  cloud: "#ffffff",
  cloudOpacity: 0.9,
  string: "#ffffff",
};

/* The app's dark look has no colour in it (CLAUDE.md, the app is black and white): the same drawing in grays. */
export const BACKYARD_DARK: ScenePalette = {
  sky: ["#050505", "#141414", "#2b2b2b"],
  hill: ["#3d3d3d", "#1f1f1f"],
  fold: "#2c2c2c",
  cloud: "#ffffff",
  cloudOpacity: 0.16,
  string: "#ffffff",
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/* The hill across the bottom of a w by h box, its crest `crest` of the way down (0 to 1) a little right
   of the middle, lower at both edges: one long roll. Closed along the bottom. */
export function hillPath(w: number, h: number, crest: number): string {
  const top = h * crest;
  const drop = Math.min(h * 0.16, w * 0.09);
  const l = top + drop;
  const r = top + drop * 0.55;
  return `M0 ${r1(l)}C${r1(w * 0.22)} ${r1(l - drop * 0.15)} ${r1(w * 0.4)} ${r1(top)} ${r1(w * 0.6)} ${r1(top)}C${r1(w * 0.78)} ${r1(top)} ${r1(w * 0.9)} ${r1(r - drop * 0.2)} ${w} ${r1(r)}L${w} ${h}L0 ${h}Z`;
}

/* A second, lower roll on the hill's near side: the fold that gives the one hill its shape. */
export function foldPath(w: number, h: number, crest: number): string {
  const top = h * crest;
  const drop = Math.min(h * 0.16, w * 0.09);
  const a = top + drop * 1.9;
  return `M0 ${r1(a + drop * 0.5)}C${r1(w * 0.2)} ${r1(a + drop * 0.1)} ${r1(w * 0.34)} ${r1(a - drop * 0.35)} ${r1(w * 0.5)} ${r1(a)}C${r1(w * 0.68)} ${r1(a + drop * 0.4)} ${r1(w * 0.84)} ${r1(a + drop * 1.1)} ${w} ${r1(a + drop * 1.2)}L${w} ${h}L0 ${h}Z`;
}

/* One soft cloud, `size` wide, its left top corner at x, y: four rounds on a flat base, all wound the
   same way so where they lap they fill as one. */
export function cloudPath(x: number, y: number, size: number): string {
  const k = size / 100;
  const round = (cx: number, cy: number, r: number) => `M${r1(x + (cx - r) * k)} ${r1(y + cy * k)}a${r1(r * k)} ${r1(r * k)} 0 1 1 ${r1(2 * r * k)} 0a${r1(r * k)} ${r1(r * k)} 0 1 1 ${r1(-2 * r * k)} 0Z`;
  const base = `M${r1(x + 16 * k)} ${r1(y + 26 * k)}L${r1(x + 86 * k)} ${r1(y + 26 * k)}a${r1(8 * k)} ${r1(8 * k)} 0 0 1 0 ${r1(16 * k)}L${r1(x + 16 * k)} ${r1(y + 42 * k)}a${r1(8 * k)} ${r1(8 * k)} 0 0 1 0 ${r1(-16 * k)}Z`;
  return [round(24, 30, 12), round(42, 21, 17), round(63, 23, 15), round(80, 31, 11), base].join("");
}
