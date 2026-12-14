/* THE RACE SO FAR, for the full live charts (owner, 2026-12-13: "Full live chart should come now").
 * The phone rowing (or the director's phone, for an erg on it) keeps one point every 100 m of the
 * piece and sends the lot with each line, so a rower tapped halfway shows the whole race, not only
 * what came in since the tap. At most 80 points: past that, every other one goes, so a 10K reads
 * every 200 m and the line stays a couple of kilobytes. A piece starting again starts it again.
 *
 *   one point   [meters, seconds, pace /500, rate, watts, heart rate or 0, peak force]          */

export type TrailPoint = [number, number, number, number, number, number, number];
export type TrailIn = { meters: number; elapsedS: number; pace: number; spm: number; watts: number; hr: number | null; curve: number[] };

const STEP = 100;
const MOST = 80;

export class Trail {
  private pts: TrailPoint[] = [];
  private step = STEP;
  private last = -1;

  add(v: TrailIn): TrailPoint[] {
    if (v.meters < this.last - 50) this.reset();
    this.last = v.meters;
    const at = this.pts.length ? this.pts[this.pts.length - 1][0] : -Infinity;
    if (v.meters > 0 && v.pace > 0 && v.meters - at >= this.step) {
      const peak = v.curve.length ? Math.max(...v.curve) : 0;
      this.pts.push([Math.round(v.meters), Math.round(v.elapsedS * 10) / 10, Math.round(v.pace * 10) / 10, Math.round(v.spm), Math.round(v.watts), v.hr ? Math.round(v.hr) : 0, Math.round(peak)]);
      if (this.pts.length > MOST) {
        this.pts = this.pts.filter((_, i) => i % 2 === 1);
        this.step *= 2;
      }
    }
    return this.pts;
  }

  reset(): void {
    this.pts = [];
    this.step = STEP;
    this.last = -1;
  }
}
