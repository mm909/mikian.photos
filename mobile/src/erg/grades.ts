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

/* THE LETTER IS THE SCORE'S, ON THE SCHOOL SCALE (owner, 2026-11-30: "if I
 * get an A, that means I'm a 92, or like a 90 or above. If I'm a C, that
 * means I'm in the 70s"): the letter a row shows comes from its score out
 * of a hundred (pm5/craft.ts), so the two can never disagree. gradeOf,
 * below, still says where the row stands among the rowers (its `pct`, the
 * "beats 74%"); its own letter, a fifth of the field each, is no longer
 * shown. */
export const SCORE_CUTS: [Letter, number][] = [
  ["A", 90],
  ["B", 80],
  ["C", 70],
  ["D", 60],
];
export const letterOf = (score: number): Letter => SCORE_CUTS.find(([, cut]) => score >= cut)?.[0] ?? "F";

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

/* WHAT EACH LETTER TAKES (owner, 2026-11-29: "that was what got me a C.
 * What would got me a B or an A"): for A, B, C and D, the loosest figure
 * that still earns it against this field, found by asking gradeOf itself at
 * every place the answer can change, so the ladder and the letter can never
 * disagree. "low": a figure at or under the cut earns it; "high": at or
 * over. F is anything past the D cut. */
export const LETTERS: Letter[] = ["A", "B", "C", "D", "F"];
export function gradeCuts(vals: number[], better: "low" | "high", tie = 0): Partial<Record<Letter, number>> | null {
  const list = vals.filter((v) => Number.isFinite(v));
  if (list.length < GRADE_MIN) return null;
  const e = Math.max(1e-6, tie * 0.01);
  const lo = Math.min(...list);
  const hi = Math.max(...list);
  const span = Math.max(1, hi - lo);
  const at = new Set<number>([lo - span, hi + span]);
  for (const v of list) for (const d of [-tie - e, -tie + e, 0, tie - e, tie + e]) at.add(v + d);
  const order = [...at].sort((a, b) => (better === "low" ? b - a : a - b));
  const out: Partial<Record<Letter, number>> = {};
  for (const L of LETTERS.slice(0, 4)) {
    const rank = LETTERS.indexOf(L);
    /* The loosest first: the first place that earns this letter or better. */
    const cut = order.find((x) => LETTERS.indexOf(gradeOf(list, x, better, tie)!.letter) <= rank);
    if (cut !== undefined) out[L] = cut;
  }
  return out;
}

/* WHERE THE ROWER SITS AND WHAT IT MEANS, NOT A NAME FOR EACH CORNER
 * (owner, 2026-11-29: "I don't think we need to necessarily label this
 * quadrant as long and low ... We just want to tell them, hey, like, this
 * is where you're at on the chart, and this is what it means"): `where` is
 * the rower against most rowers, `act` the one thing to do, and nothing
 * between them (owner, 2026-11-30, of "Each one carries you far": the
 * type and the tip are kept, the commentary is not). The name stays for the check script and the screen reader. */
export type CornerId = "longLow" | "longHigh" | "shortHigh" | "shortLow";
export const CORNERS: Record<CornerId, { name: string; where: string; act: string }> = {
  longLow: { name: "Long & low", where: "fewer, longer strokes than most rowers", act: "To go faster, add 2 strokes a minute and keep the length." },
  longHigh: { name: "Long & high", where: "longer strokes, and more of them, than most rowers", act: "To go faster, keep the length when you tire." },
  shortHigh: { name: "Short & high", where: "shorter strokes, and more of them, than most rowers", act: "To go faster for less, push longer with the legs and take fewer strokes." },
  shortLow: { name: "Short & low", where: "shorter strokes, and fewer of them, than most rowers", act: "To go faster, lengthen the stroke first, then add strokes." },
};
/* The line under the chart: "You take ..." or "Abe takes ...". */
export const cornerSay = (id: CornerId, who: string) => `${who === "You" ? "You take" : `${who} takes`} ${CORNERS[id].where}. ${CORNERS[id].act}`;
export type Corner = { id: CornerId; name: string; where: string; act: string; share: number; count: number; n: number; rare: "rare" | "common" | "usual"; mid: { rate: number; length: number } };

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
