/* GRADES AND THE ROWER'S CORNER, worked out with no screen so the check
 * script can read them (scripts/coach-check.ts).
 *
 * A GRADE (owner, 2026-11-29: "Give me a ranking ... a grade for my pace
 * and stroke steadiness"): A to F off where the row stands among every
 * rower's figure (one a rower, api/row100k/app/field). The percentile is
 * the share of rowers this row beats, a tie counted half. A is the top
 * fifth, B the next, then C, D, and F the bottom fifth. Under five rowers
 * there is no grade: one or two rowers would make every row an A or an F.
 *
 * THE CORNER (owner, the same day: "I need to be shown this on like a
 * quadrant ... if I'm a long and low rower, who are short and high rowers?
 * ... how rare is that? Is that good? Is that bad?"): rate across, meters a
 * stroke up, split at the field's middle rate and middle length into four,
 * each with its name, the share of rowers in it, and one plain line. */
import { medianOf } from "../pm5/craft";

export type Letter = "A" | "B" | "C" | "D" | "F";
export type Grade = { letter: Letter; pct: number; n: number };
export const GRADE_MIN = 5;

/* `better` is the side of the figure that is better: "low" for a split
 * spread, "high" for a score. */
export function gradeOf(vals: number[], mine: number | null, better: "low" | "high", tie = 0): Grade | null {
  const list = vals.filter((v) => Number.isFinite(v));
  if (mine === null || !Number.isFinite(mine) || list.length < GRADE_MIN) return null;
  let beat = 0;
  let level = 0;
  for (const v of list) {
    if (Math.abs(v - mine) <= tie) level++;
    else if (better === "low" ? v > mine : v < mine) beat++;
  }
  const pct = Math.round(((beat + level / 2) / list.length) * 100);
  const letter: Letter = pct >= 80 ? "A" : pct >= 60 ? "B" : pct >= 40 ? "C" : pct >= 20 ? "D" : "F";
  return { letter, pct, n: list.length };
}

export type CornerId = "longLow" | "longHigh" | "shortHigh" | "shortLow";
export const CORNERS: Record<CornerId, { name: string; say: string }> = {
  longLow: { name: "Long & low", say: "Fewer, longer strokes: the cheap way to speed. You have rate in hand to go faster." },
  longHigh: { name: "Long & high", say: "Long strokes and plenty of them: the fast corner. Keeping the length late is the work." },
  shortHigh: { name: "Short & high", say: "Speed from the count: more effort for every meter. Length is your next gain." },
  shortLow: { name: "Short & low", say: "An easy stroke with room in it. Find length first, then add rate." },
};
export type Corner = { id: CornerId; name: string; say: string; share: number; count: number; n: number; rare: "rare" | "common" | "usual"; mid: { rate: number; length: number } };

const cornerAt = (rate: number, length: number, mid: { rate: number; length: number }): CornerId => (length >= mid.length ? (rate < mid.rate ? "longLow" : "longHigh") : rate < mid.rate ? "shortLow" : "shortHigh");

/* `me` is the rower's usual rate and length; `pairs` every rower's. */
export function cornerOf(me: { rate: number; length: number } | null | undefined, pairs: [number, number][]): Corner | null {
  if (!me || !Number.isFinite(me.rate) || !Number.isFinite(me.length) || pairs.length < 3) return null;
  const mid = { rate: medianOf(pairs.map((p) => p[0]).sort((a, b) => a - b)), length: medianOf(pairs.map((p) => p[1]).sort((a, b) => a - b)) };
  const id = cornerAt(me.rate, me.length, mid);
  const count = pairs.filter((p) => cornerAt(p[0], p[1], mid) === id).length;
  const share = Math.round((count / pairs.length) * 100);
  return { id, ...CORNERS[id], share, count, n: pairs.length, rare: share < 20 ? "rare" : share > 35 ? "common" : "usual", mid };
}
export const cornerIdAt = cornerAt;
