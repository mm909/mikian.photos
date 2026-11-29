/* The crawler's random numbers (ported from .claude/arcade-art/crawler-prototype-v3.html).
 * mulberry32 for anything that plays (seeded, so a check sees the same dive every run), and a
 * position hash for the floor painting (scripts/crawler-art.ts), which must come out the same on
 * the build machine as the layout the phone generates from the same seed. */
export type Rnd = () => number;

export function mulberry(seed: number): Rnd {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + (s | 0) * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
