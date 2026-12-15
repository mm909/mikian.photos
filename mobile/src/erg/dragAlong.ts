import type { TelemetrySample } from "../pm5/session";

/* THE DRAG FACTOR ALONG A ROW (owner, 2026-12-15: "can we have a chart for my drag factor,
 * especially if it changes? If my drag factor stays the same, then that's okay ... if it changes,
 * then we should show a graph of that ... We don't want to see just a solid line").
 *
 * The monitor sends its drag factor on every status tick (0x0031), and every recording keeps it
 * on its samples, so a row carries the drag the whole way along: x is meters, y the drag.
 *
 * A tick of 0 (before the first stroke, nothing measured yet) or out of the monitor's range is left
 * out. The rest is a running MEDIAN (then a short mean over it), which takes out the one-tick wobble the monitor shows on a
 * damper nobody touched, and the first and last few percent are cut, where the reading settles
 * and where it spins down.
 *
 * IT MOVED when the smoothed line spans DRAG_MOVES or more. On a damper left alone the PM5 reads
 * within a point or two of itself (and the median holds it to that); one notch of the damper is
 * roughly ten. Three is past the wobble and well under a notch, so a real change always shows and
 * a steady row never draws a flat line. */
export const DRAG_MOVES = 3;

export type DragPt = { x: number; y: number };
export type DragLine = { pts: DragPt[]; lo: number; hi: number; moves: boolean };

function median(vals: number[]): number {
  const s = [...vals].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function dragAlong(samples: readonly Pick<TelemetrySample, "distanceTenths" | "drag">[] | null | undefined): DragLine | null {
  const raw = (samples ?? []).filter((s) => s.drag >= 40 && s.drag <= 300 && s.distanceTenths > 0).map((s) => ({ x: s.distanceTenths / 10, y: s.drag }));
  if (raw.length < 20) return null;
  const win = Math.max(15, Math.min(41, Math.round(raw.length / 60) | 1));
  const half = win >> 1;
  const med = raw.map((p, i) => median(raw.slice(Math.max(0, i - half), i + half + 1).map((q) => q.y)));
  /* Then a short running mean over the medians, so what wobble is left draws as a soft line. */
  const q = Math.max(2, half >> 1);
  const sm = raw.map((p, i) => {
    const part = med.slice(Math.max(0, i - q), i + q + 1);
    return { x: p.x, y: part.reduce((a, b) => a + b, 0) / part.length };
  });
  const cut = Math.max(2, Math.round(sm.length * 0.03));
  const pts = sm.slice(cut, sm.length - cut);
  if (pts.length < 10) return null;
  const ys = pts.map((p) => p.y);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  return { pts, lo, hi, moves: hi - lo >= DRAG_MOVES };
}
