/* EVERY STROKE OF THE RACE (owner, 2026-12-14: "can we do it more than every 100 meters? ... what
 * granularity can we have here? Can we not just have every packet? ... at least every pole we can
 * update"; "it says we don't have stroke length versus drive and recovery, but we're sending force
 * curve. Come on ... How much bigger? Can we just send it all?").
 *
 * The phone rowing (or the director's phone, for an erg on it) keeps one entry a stroke and sends
 * the strokes the race has not had yet with each line (erg/raceDayLive.ts), at most 30 at a time,
 * so a line after a dropped signal catches up. The site keeps them in order under the boat and its
 * piece (src/app/row100k/raceday2Live.ts putStrokes), and a watcher reads only the ones after the
 * last they have (RaceLive.tsx RacerSheet). Every packet would add nothing a chart can draw: the
 * stroke is the unit the monitor counts in, and its force curve the finest thing in it.
 *
 *   one stroke   [n, meters, seconds, pace /500, rate, watts, heart rate or 0, drive length cm,
 *                 drive time cs, recovery time cs, peak force lbf, ...the force curve, lbf]
 *
 * 146 bytes a stroke with its 32-point curve, 49 without (measured 12-14 off the simulator through
 * this file): a 5K is some 584 strokes, 83 KB a rower.
 *
 * A stroke is held until the next begins, so its watts and curve, which the monitor sends just
 * after its count, are on it. A piece started again starts again, under a new `pid`. */

import type { Live } from "./model";

export type Stroke = number[];
export const STROKE_HEAD = 11;
const MOST_CURVE = 64;
const BATCH = 30;
/* A phone keeps the strokes of about three hours. */
const KEEP = 6000;

const r1 = (v: number) => Math.round(v * 10) / 10;
const newPid = () => Math.random().toString(36).slice(2, 10);

export class StrokeLog {
  private done: Stroke[] = [];
  private open: Stroke | null = null;
  private openCurve: number[] | null = null;
  private lastN = 0;
  private lastM = -1;
  /* How many of `done` the race has. */
  private sent = 0;
  pid = newPid();

  feed(v: Live): void {
    if (v.meters < this.lastM - 50 || v.strokes < this.lastN - 2) this.reset();
    this.lastM = v.meters;
    if (!(v.strokes > 0) || !(v.meters > 0)) return;
    if (v.strokes > this.lastN) {
      if (this.open) this.close();
      this.lastN = v.strokes;
      this.open = [v.strokes, r1(v.meters), r1(v.elapsedS), r1(v.pace), Math.round(v.spm), Math.round(v.watts), v.hr ? Math.round(v.hr) : 0, Math.round(v.driveM * 100), Math.round(v.driveS * 100), Math.round(v.recoveryS * 100), Math.round(v.peakLbf)];
      this.openCurve = null;
    }
    /* The stroke's watts and curve, as they arrive after its count. */
    const s = this.open;
    if (!s) return;
    if (v.watts > 0) s[5] = Math.round(v.watts);
    if (v.recoveryS > 0) s[9] = Math.round(v.recoveryS * 100);
    if (v.curve.length > 2 && v.curve !== this.openCurve) {
      this.openCurve = v.curve;
      s[10] = Math.round(v.peakLbf || Math.max(...v.curve));
    }
  }

  private close(): void {
    const s = this.open!;
    const c = this.openCurve ?? [];
    const step = c.length > MOST_CURVE ? c.length / MOST_CURVE : 1;
    const curve: number[] = [];
    for (let i = 0; i < c.length && curve.length < MOST_CURVE; i += step) curve.push(Math.round(c[Math.floor(i)]));
    this.done.push([...s, ...curve]);
    if (this.done.length > KEEP) {
      const drop = this.done.length - KEEP;
      this.done = this.done.slice(drop);
      this.sent = Math.max(0, this.sent - drop);
    }
    this.open = null;
  }

  /* The strokes to send with the next line. */
  pending(): Stroke[] {
    return this.done.slice(this.sent, this.sent + BATCH);
  }
  /* The race has them. */
  ack(count: number): void {
    this.sent = Math.min(this.done.length, this.sent + count);
  }
  /* A finished piece: its last stroke goes too. */
  finish(): void {
    if (this.open) this.close();
  }

  reset(): void {
    this.done = [];
    this.open = null;
    this.openCurve = null;
    this.lastN = 0;
    this.lastM = -1;
    this.sent = 0;
    this.pid = newPid();
  }
}

/* A stroke's parts, for the charts. */
export const strokeOf = (s: Stroke) => ({ n: s[0], m: s[1], t: s[2], pace: s[3], spm: s[4], watts: s[5], hr: s[6], lenCm: s[7], driveCs: s[8], recCs: s[9], peak: s[10], curve: s.slice(STROKE_HEAD) });
