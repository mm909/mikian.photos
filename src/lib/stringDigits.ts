/* THE STRING NUMERALS: the Backyard Row's counter, drawn (owner, 2026-12-17: "I kind of like that
 * aesthetic of string getting pulled ... the numbers are stringy ... you know a flip down clock ... like
 * that, but instead it's like a knot being pulled. So I'm pulling down the knot and the string forms the
 * number. And whenever meters are coming in and that total count is updating, we can animate to go to
 * that next number. We can pull the string down and count up").
 *
 * EACH FIGURE IS ONE STRING: tied to a line at the top, hanging down, forming the numeral in a single
 * stroke that never lifts, and ending under the baseline in a knot with a short frayed end. Drawn here
 * for this, not a font. A figure that changes is pulled down and away, its string running out through
 * the knot, and the next is pulled down off the line behind its knot; a figure that has not changed
 * hangs still.
 *
 * THIS FILE IS IN TWO PLACES, the same to the letter: src/lib/stringDigits.ts (the site's stream overlay)
 * and mobile/src/stringDigits.ts (the app), as the wordmark and the PM5 figures are. Numbers only: each
 * side draws it with its own SVG (react-native-svg and Animated; the DOM and a frame loop). */

/* The box a figure is drawn in: 60 wide, the line at y 0, the numeral from 20 to 100, the knot at 116. */
export const STRING = {
  cell: 60,
  comma: 22,
  pad: 10,
  /* The view box of a row of figures: `top` to `top + height`. */
  top: -8,
  height: 136,
  /* The string, in the box's units, and how far its end runs past the knot. */
  weight: 7,
  fray: 7,
} as const;

/* How a change moves, the same on both sides. The old string is away in OUT_MS; the new one starts
 * IN_AT after the old began to go and is home IN_MS later, with a small tug as it lands. Figures change
 * from the ones up, each STEP_MS after the one to its right. A counter takes a new number no sooner than
 * BEAT_MS after the last, so the low figures of a total that moves every few seconds change in one
 * unhurried pull a beat, never a flicker. */
export const OUT_MS = 460;
export const IN_AT = 320;
export const IN_MS = 860;
export const STEP_MS = 90;
export const BEAT_MS = 5000;

/* M, L and C only, absolute, so the same reader measures them on both sides. */
const PATHS: Record<string, string> = {
  "0": "M30 0L30 20C40.5 20 49 37.9 49 60C49 82.1 40.5 100 30 100C19.5 100 11 82.1 11 60C11 37.9 19.5 20 30 20C40.5 20 49 37.9 49 60C49 82.1 40.5 100 30 100L30 123",
  "1": "M34 0L34 20L16 40L34 20L34 100L34 123",
  "2": "M30 0L30 20C18.95 20 10 29.85 10 42C10 29.85 18.95 20 30 20C41.05 20 50 29.85 50 42C50 62 24 76 12 95C10.5 98.5 11.5 100 16 100L50 100L50 123",
  "3": "M30 0L30 20C20.06 20 12 28.95 12 40C12 28.95 20.06 20 30 20C39.94 20 48 28.95 48 40C48 51.05 39.94 60 28 60C41.05 60 50 68.95 50 80C50 91.05 41.05 100 30 100C19 100 10 91 10 80C10 91 19 100 30 100L30 123",
  "4": "M36 0L36 20L10.2 71.6C8.5 75 9 76 12.5 76L52 76L36 76L36 20L36 100L36 123",
  "5": "M48 0L48 20L18 20C15 20 14 21 14 24L14 52C18 48 23 46 29 46C40.6 46 50 58.1 50 73C50 87.9 40.6 100 29 100C21 100 13 95 9.5 86C13 95 21 100 29 100L29 123",
  "6": "M44 0L44 21C26 20 10 44 10 76C10 89.3 19 100 30 100C41 100 50 89.3 50 76C50 62.7 41 52 30 52C19 52 10 62.7 10 76C10 89.3 19 100 30 100L30 123",
  "7": "M48 0L48 20L10 20L48 20L22 100L22 123",
  "8": "M30 0L30 20C21.16 20 14 28.5 14 39C14 49.5 21.16 58 30 58C40.5 58 49 67.4 49 79C49 90.6 40.5 100 30 100C19.5 100 11 90.6 11 79C11 67.4 19.5 58 30 58C38.84 58 46 49.5 46 39C46 28.5 38.84 20 30 20C21.16 20 14 28.5 14 39C14 49.5 21.16 58 30 58C40.5 58 49 67.4 49 79C49 90.6 40.5 100 30 100L30 123",
  "9": "M30 0L30 20C41 20 50 30.7 50 44C50 57.3 41 68 30 68C19 68 10 57.3 10 44C10 30.7 19 20 30 20C41 20 50 30.7 50 44C50 76 34 100 16 99L16 123",
  ",": "M13 91C15 96 14 105 8 111",
};

export type Glyph = {
  ch: string;
  d: string;
  /* The string's length, a little over, so a dash that long hides it whole. */
  len: number;
  /* Where it is tied to the line. */
  hang: number;
  /* Where the knot is with this much of the string out: STEPS + 1 points, evenly spaced along it, the
     knot `fray` back from the end. A comma has none. */
  knot: [number, number][] | null;
};
export const STEPS = 40;

function measure(ch: string, d: string): Glyph {
  const t = d.match(/[MLC]|-?[\d.]+/g) ?? [];
  const pts: [number, number][] = [];
  let i = 0;
  let x = 0;
  let y = 0;
  while (i < t.length) {
    const c = t[i++];
    if (c === "M" || c === "L") {
      x = Number(t[i++]);
      y = Number(t[i++]);
      pts.push([x, y]);
    } else if (c === "C") {
      const b = [Number(t[i++]), Number(t[i++])];
      const e = [Number(t[i++]), Number(t[i++])];
      const f = [Number(t[i++]), Number(t[i++])];
      for (let k = 1; k <= 16; k++) {
        const u = k / 16;
        const v = 1 - u;
        pts.push([v * v * v * x + 3 * v * v * u * b[0] + 3 * v * u * u * e[0] + u * u * u * f[0], v * v * v * y + 3 * v * v * u * b[1] + 3 * v * u * u * e[1] + u * u * u * f[1]]);
      }
      x = f[0];
      y = f[1];
    }
  }
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const total = cum[cum.length - 1];
  const at = (s: number): [number, number] => {
    const want = Math.max(0, Math.min(total, s));
    let j = 0;
    while (j < cum.length - 2 && cum[j + 1] < want) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const u = Math.max(0, Math.min(1, (want - cum[j]) / seg));
    return [Math.round((pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u) * 100) / 100, Math.round((pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u) * 100) / 100];
  };
  const knot = ch === "," ? null : Array.from({ length: STEPS + 1 }, (_, k) => at((total * k) / STEPS - STRING.fray));
  return { ch, d, len: Math.ceil(total) + 2, hang: pts[0][0], knot };
}

const made = new Map<string, Glyph>();
export function glyph(ch: string): Glyph | null {
  const d = PATHS[ch];
  if (!d) return null;
  let g = made.get(ch);
  if (!g) made.set(ch, (g = measure(ch, d)));
  return g;
}

/* Where the knot is with `u` (0 to 1) of the string out. */
export function knotAt(g: Glyph, u: number): [number, number] {
  if (!g.knot) return [0, 0];
  const x = Math.max(0, Math.min(1, u)) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(x));
  const f = x - i;
  const a = g.knot[i];
  const b = g.knot[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/* A number as it is written: 1,234,567. */
export function written(n: number): string {
  return String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/* A row of figures: each one's place counted from the right (the ones are 0), so a figure keeps its
   string when the number grows a place, and where its box starts. */
export function layout(text: string): { w: number; cells: { ch: string; x: number; place: number }[] } {
  let x: number = STRING.pad;
  const cells: { ch: string; x: number; place: number }[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    cells.push({ ch, x, place: text.length - 1 - i });
    x += ch === "," ? STRING.comma : STRING.cell;
  }
  return { w: x + STRING.pad, cells };
}
