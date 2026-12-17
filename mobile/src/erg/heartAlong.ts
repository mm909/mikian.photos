import type { TelemetrySample } from "../pm5/session";
import type { DragPt } from "./dragAlong";

/* THE HEART RATE ALONG A ROW (2026-12-17, the first row with a strap on the monitor). The monitor sends
 * the beats on every status tick (0x0032 byte 6) and the recording keeps them: x is meters, y beats a
 * minute. A tick with no strap (null, or the 0 an earlier recording could hold) is left out, and a row
 * with next to none of them has no chart. `avg` is the mean of the ticks, `hi` the highest of them. */
export type HeartLine = { pts: DragPt[]; avg: number; hi: number };

export function heartAlong(samples: readonly Pick<TelemetrySample, "distanceTenths" | "hr">[] | null | undefined): HeartLine | null {
  const raw = (samples ?? []).filter((s) => s.hr !== null && s.hr >= 30 && s.hr <= 240 && s.distanceTenths > 0).map((s) => ({ x: s.distanceTenths / 10, y: s.hr as number }));
  if (raw.length < 20) return null;
  const pts = raw.map((p, i) => {
    const part = raw.slice(Math.max(0, i - 2), i + 3);
    return { x: p.x, y: part.reduce((a, b) => a + b.y, 0) / part.length };
  });
  return { pts, avg: Math.round(raw.reduce((a, b) => a + b.y, 0) / raw.length), hi: Math.max(...raw.map((p) => p.y)) };
}
