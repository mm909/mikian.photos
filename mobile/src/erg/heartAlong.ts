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

/* TIME IN EACH ZONE (owner, 2026-12-17: "Heart rate zones on every row, once the watch sends"). Five zones
 * by the share of a ceiling: under 60%, 60 to 70, 70 to 80, 80 to 90, 90 and over. The time between two
 * ticks goes to the zone of the first of them; a gap of more than five seconds (a rest with the strap
 * off, a monitor that went quiet) is nobody's. `range` narrows it to a split, in meters. */
export type HeartZone = { n: number; /* The first beat of the zone (zone 1: 0). */ from: number; seconds: number };
export type HeartZones = { zones: HeartZone[]; total: number; max: number };
const SHARES = [0, 0.6, 0.7, 0.8, 0.9];

export function heartZones(samples: readonly Pick<TelemetrySample, "elapsedHundredths" | "distanceTenths" | "hr">[] | null | undefined, max: number, range?: { from: number; to: number } | null): HeartZones | null {
  if (!(max >= 100 && max <= 240)) return null;
  const from = SHARES.map((s) => Math.ceil(s * max));
  const zones: HeartZone[] = from.map((f, i) => ({ n: i + 1, from: f, seconds: 0 }));
  const all = samples ?? [];
  for (let i = 0; i + 1 < all.length; i++) {
    const a = all[i];
    if (a.hr === null || a.hr < 30 || a.hr > 240 || a.distanceTenths <= 0) continue;
    const x = a.distanceTenths / 10;
    if (range && !(x > range.from && x <= range.to + 0.5)) continue;
    const dt = (all[i + 1].elapsedHundredths - a.elapsedHundredths) / 100;
    if (!(dt > 0 && dt <= 5)) continue;
    let z = 0;
    while (z + 1 < from.length && a.hr >= from[z + 1]) z++;
    zones[z].seconds += dt;
  }
  const total = zones.reduce((n, z) => n + z.seconds, 0);
  return total >= 20 ? { zones, total, max } : null;
}
