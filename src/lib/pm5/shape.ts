/* THE SHAPE OF A STROKE: the force curve as a shape, its stroke-to-stroke
 * spread, and the ideal it is read against (owner, 2026-11-30: "Can we
 * show our force curve and its deviation? then maybe examples of rows that
 * are more consistent??"; "it is comparing my row against a old one, tell
 * me if its better or worse? ... can we show a ideal force curve
 * somewhere?"; "a section on the user stat page for the force curve.
 * Compare it to the optimal show our variations?").
 *
 * Every curve here is a SHAPE: stretched onto SHAPE_POINTS even places
 * along its own drive and divided by its own peak, so a light stroke and a
 * hard one with the same timing are the same line. That is the rule
 * craft.ts reads Same stroke by, and strokeShapes is its rule, line for
 * line, so the band drawn and the score shown are the same measurement.
 *
 * PURE, as craft.ts is: no React, no database. The phone and the server
 * both run it; the app's copy is made by `npm run sync:pm5` in mobile/. */

export const SHAPE_POINTS = 32;

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/* A list stretched onto `n` places, straight between its own points. */
function stretch(points: number[], n: number): number[] {
  const out: number[] = [];
  const last = points.length - 1;
  if (last < 1) return out;
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * last;
    const j = Math.min(last - 1, Math.floor(t));
    out.push(points[j] + (points[j + 1] - points[j]) * (t - j));
  }
  return out;
}

/* A curve as a shape: SHAPE_POINTS places, its peak 1. Null when it is no
 * curve (under three points, or nothing pushed). */
export function shapeOf(points: number[]): number[] | null {
  if (points.length < 3) return null;
  const r = stretch(points, SHAPE_POINTS);
  const peak = Math.max(...r);
  return peak > 0 ? r.map((v) => v / peak) : null;
}

/* EVERY STROKE OF A PIECE AS A SHAPE, by craft.ts's rule for Same stroke:
 * the first three strokes and the last two left out (the flywheel and the
 * finish), a curve of under six points left out. */
export function strokeShapes(curves: { points: number[] }[]): number[][] {
  return curves
    .slice(3, -2)
    .filter((c) => c.points.length >= 6 && Math.max(...c.points) > 0)
    .map((c) => shapeOf(c.points))
    .filter((s): s is number[] => !!s);
}

/* THE SPREAD OF A PIECE'S STROKES. `mean` is the average shape, `sd` how far
 * the strokes stray from it at each place along the drive (one standard
 * deviation, a share of the peak), `rms` what Same stroke is read from: each
 * stroke's root-mean-square distance from the average shape, averaged over
 * the strokes. Same stroke = 100 - 300 x rms (craft.ts), so ± 3.3% of the
 * peak is a 90 and ± 10% a 70. Eight strokes at least, as the score. */
export type ShapeSpread = { mean: number[]; sd: number[]; rms: number; strokes: number };
export function spreadOf(shapes: number[][]): ShapeSpread | null {
  if (shapes.length < 8) return null;
  const m = shapes[0].map((_, i) => mean(shapes.map((s) => s[i])));
  const sd = m.map((mu, i) => Math.sqrt(mean(shapes.map((s) => (s[i] - mu) ** 2))));
  const rms = mean(shapes.map((s) => Math.sqrt(mean(s.map((v, i) => (v - m[i]) ** 2)))));
  return { mean: m, sd, rms, strokes: shapes.length };
}

/* The stroke-to-stroke distance a score of `score` stands for, a share of
 * the peak: the score's own formula turned round. */
export const rmsAtScore = (score: number) => Math.max(0, (100 - score) / 300);

/* THE BAND AT ANOTHER SCORE: the same strokes, each pulled toward the
 * average shape (or pushed from it) until the score would read `score`.
 * Scaling every stroke's distance from the average by k scales rms by k and
 * the band by k, exactly; so this is the band a row with this average
 * stroke would draw at that score. */
export function bandAt(s: ShapeSpread, score: number): number[] {
  const k = s.rms > 0 ? rmsAtScore(score) / s.rms : 0;
  return s.sd.map((v) => v * k);
}

/* ---- the ideal ------------------------------------------------------------ */

/* THE IDEAL FORCE CURVE. Not a measurement: a reference shape drawn to
 * what rowing coaching agrees a good Concept2 force curve looks like.
 * Concept2's own guide to the PM5 force curve asks for one smooth hump with
 * no humps, dips or flat spots, the legs bringing the pressure on early and
 * the back and arms carrying it through a smooth fall-off to the finish;
 * coaching write-ups on the erg (British Rowing's indoor technique notes,
 * and the common coaching reading of the PM5 curve) put the peak in the
 * first half of the drive, around a third to a little under a half of it.
 * Drawn here as x^1.4 (1 - x)^2.1 over the drive, which peaks at 40%
 * (1.4 / 3.5), rises quickly off the catch, is rounded at the top and
 * falls off smoothly; its peak is 1. */
export const IDEAL_PEAK = 40;
export const IDEAL: number[] = (() => {
  const raw = Array.from({ length: SHAPE_POINTS }, (_, i) => {
    const x = i / (SHAPE_POINTS - 1);
    return x ** 1.4 * (1 - x) ** 2.1;
  });
  const top = Math.max(...raw);
  return raw.map((v) => v / top);
})();

/* WHAT A SHAPE SAYS, against the ideal:
 *   off    how far it is from the ideal, root-mean-square, a share of the peak
 *   peak   where it peaks, percent of the drive
 *   dip    where a dip between two highs sits, percent of the drive, or null
 *          (a low with a high on each side at least a twelfth of the peak
 *          above it, in the middle 70% of the drive: Review.tsx's rule)
 *   fill   how full it is: its area over the ideal's. Over ~1.15 is a flat
 *          top, under ~0.85 a thin spike. */
export type ShapeRead = { off: number; peak: number; dip: number | null; fill: number };
export function readShape(points: number[]): ShapeRead | null {
  const s = shapeOf(points);
  if (!s) return null;
  let at = 0;
  for (let i = 1; i < s.length; i++) if (s[i] > s[at]) at = i;
  let dipAt = -1;
  for (let i = Math.round(s.length * 0.15); i < Math.round(s.length * 0.85); i++) {
    const before = Math.max(...s.slice(0, i));
    const after = Math.max(...s.slice(i + 1));
    if (before - s[i] > 1 / 12 && after - s[i] > 1 / 12 && (dipAt < 0 || s[i] < s[dipAt])) dipAt = i;
  }
  return {
    off: Math.sqrt(mean(s.map((v, i) => (v - IDEAL[i]) ** 2))),
    peak: Math.round((at / (s.length - 1)) * 100),
    dip: dipAt >= 0 ? Math.round((dipAt / (s.length - 1)) * 100) : null,
    fill: mean(s) / mean(IDEAL),
  };
}

/* THE ONE THING TO CHANGE, toward the ideal: the dip first (it is the
 * biggest leak), then where the peak sits, then the fullness. */
export function adviceOf(r: ShapeRead): string {
  if (r.dip !== null) return "Join legs and back: one push, no pause between them.";
  /* Outside 35 to 45% of the drive, the coaching window the ideal sits in. */
  if (r.peak > IDEAL_PEAK + 5) return "Peak earlier: push with the legs first.";
  if (r.peak < IDEAL_PEAK - 5) return "Hold the push longer: swing the back as the legs finish.";
  if (r.fill > 1.15) return "Build to one clear peak off the legs, not a flat top.";
  if (r.fill < 0.85) return "Keep the pressure on longer: a fuller hump.";
  return "Close to the ideal. Keep it.";
}

/* BETTER, WORSE OR THE SAME, against an older stroke: whichever is nearer
 * the ideal, with the reason in a few words. Inside 1.5% of the peak the
 * two are the same. */
export type Verdict = { word: "better" | "worse" | "same"; why: string };
export function verdictOf(now: ShapeRead, before: ShapeRead): Verdict {
  const d = now.off - before.off;
  const word: Verdict["word"] = d < -0.015 ? "better" : d > 0.015 ? "worse" : "same";
  if (word === "same") return { word, why: "much the same shape" };
  /* The reasons, each with the way it points (+1 toward the ideal); the
   * first that points the way the verdict does is the one said. */
  const dp = Math.abs(now.peak - IDEAL_PEAK) - Math.abs(before.peak - IDEAL_PEAK);
  const reasons: [string, number][] = [];
  if (now.dip === null && before.dip !== null) reasons.push(["the dip is gone", 1]);
  if (now.dip !== null && before.dip === null) reasons.push(["a dip came in", -1]);
  if (Math.abs(dp) >= 4) reasons.push([`peak ${Math.abs(Math.round(dp))} points ${dp < 0 ? "closer to" : "further from"} ${IDEAL_PEAK}%`, dp < 0 ? 1 : -1]);
  const sign = word === "better" ? 1 : -1;
  const why = reasons.find(([, s]) => s === sign)?.[0] ?? (word === "better" ? "closer to the ideal shape" : "further from the ideal shape");
  return { word, why };
}
