/* HOW HARD A DIVE IS (owner, 2026-11-28): difficulty is a split. Medium is the rower's median 5K
 * split, Easy 2 s slower, Hard 2 s faster (tune.ts DIFF); the target stroke rate sets the mobs'
 * rhythm. Read off the rower's own rows: the profile's logged 5Ks for the median, the 5Ks the
 * phone recorded (the ghosts route, `kind: "me"`) for the mean rate. With none, 2:00 and 24. */
import type { CrawlerCfg } from "./game";
import type { Diff } from "./tune";

export const DEFAULT_MEDIAN = 120;
export const DEFAULT_SPM = 24;
/* TODO (owner's idea): a rower with no 5Ks gets a split off an age and sex table (the Concept2
 * rankings' medians) instead of 2:00 for everybody. Not built: the profile does not carry age. */

type RowLike = { meters?: number; seconds?: number; masked?: boolean };

/* The median 5K pace, whole seconds, of a rower's logged rows; null with none. */
export function median5k(rows: RowLike[]): number | null {
  const p = rows
    .filter((r) => !r.masked && (r.meters ?? 0) >= 4990 && (r.meters ?? 0) <= 5010 && (r.seconds ?? 0) > 600)
    .map((r) => ((r.seconds as number) / (r.meters as number)) * 500)
    .sort((a, b) => a - b);
  return p.length ? Math.round(p[p.length >> 1]) : null;
}

/* The mean stroke rate of the rower's recorded rows, whole strokes; null with none. */
export function meanSpm(rows: { spm?: number }[]): number | null {
  const s = rows.map((r) => r.spm ?? 0).filter((v) => v >= 14 && v <= 44);
  return s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : null;
}

export function diveCfg(o: { median?: number | null; spm?: number | null; distance?: number; diff?: Diff }): CrawlerCfg {
  const median = o.median && o.median > 80 && o.median < 240 ? o.median : DEFAULT_MEDIAN;
  const spmT = o.spm && o.spm >= 16 && o.spm <= 40 ? o.spm : DEFAULT_SPM;
  const distance = o.distance && o.distance >= 500 ? o.distance : 5000;
  return { median, spmT, distance, diff: o.diff ?? "medium" };
}
