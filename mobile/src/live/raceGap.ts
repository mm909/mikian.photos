/* THE GAP IN SECONDS (owner, 2026-12-16: "Instead of meters ahead or behind, show SECONDS ahead or
 * behind ... The only number I care about is how many seconds ahead of me are they").
 *
 * How it is worked out, so the number can be trusted: THE METERS BETWEEN US AT MY SPEED. A boat 12 m
 * ahead of a rower going 4 m a second is 3.0 s ahead: the time it would take this rower to row up to
 * where they are now. "My speed" is this rower's own over the last ten seconds (the meters the screen
 * has seen them row, kept on the phone), else their average pace for the piece, so one slow stroke
 * does not swing every number. One speed for every boat keeps the seconds in the order of the places:
 * the leader is always the most seconds ahead. (The other way, how long ago each boat passed this
 * rower's meters, put boats out of their order whenever a faster one had come through, and read as a
 * mistake.)
 *   HOME    a boat home ahead: this rower's finish at that speed against their time. Both home: the
 *           difference in their times. This rower home and a boat still out: their finish at their own
 *           speed against this rower's time.
 * Plus is ahead of this rower, minus behind; null when there is nothing honest to say (nobody moving). */

export type GapBoat = { k: string; at: number; t: number; pace: number; ended: boolean };

const KEEP_MS = 30_000;
const RECENT_MS = 10_000;

export class GapBook {
  private trails = new Map<string, { ms: number; m: number }[]>();
  private eased = new Map<string, { ms: number; v: number }>();

  /* STEADY TO READ: a boat's meters come a read at a time and are carried on between reads, so the
     raw gap can jump a second or two at a read. What is shown follows it over about two seconds. */
  steady(k: string, raw: number | null, nowMs: number): number | null {
    if (raw === null) {
      this.eased.delete(k);
      return null;
    }
    const was = this.eased.get(k);
    const dt = was ? Math.max(0, nowMs - was.ms) : Infinity;
    const v = was && Math.abs(raw - was.v) < 30 ? was.v + (raw - was.v) * (1 - Math.exp(-dt / 2000)) : raw;
    this.eased.set(k, { ms: nowMs, v });
    return v;
  }

  /* Each boat's meters, as the screen draws them (a second apart at most is plenty). */
  note(boats: GapBoat[], nowMs: number): void {
    for (const b of boats) {
      let tr = this.trails.get(b.k);
      if (!tr) this.trails.set(b.k, (tr = []));
      const last = tr[tr.length - 1];
      /* A piece started again starts the trail again. */
      if (last && b.at < last.m - 20) tr.length = 0;
      if (!last || nowMs - last.ms >= 250) tr.push({ ms: nowMs, m: b.at });
      while (tr.length > 2 && nowMs - tr[0].ms > KEEP_MS) tr.shift();
    }
  }

  /* Meters a second over the trail's last stretch, else off the pace. */
  private speed(b: GapBoat, span = RECENT_MS, avgPace = 0): number {
    const tr = this.trails.get(b.k) ?? [];
    const end = tr[tr.length - 1];
    let from = end;
    for (let i = tr.length - 1; i >= 0 && end && end.ms - tr[i].ms <= span; i--) from = tr[i];
    if (end && from && end.ms - from.ms >= 3000 && end.m > from.m) return ((end.m - from.m) * 1000) / (end.ms - from.ms);
    const p = avgPace > 0 ? avgPace : b.pace;
    return p > 0 && p < 600 ? 500 / p : 0;
  }

  /* Seconds `o` is ahead of `me` (+) or behind (−); `meters` the race's distance, `avgPace` this
     rower's average for the piece (the speed when the trail has none). */
  gap(me: GapBoat, o: GapBoat, meters: number, avgPace: number): number | null {
    if (o.ended && me.ended) return me.t - o.t;
    const mine = this.speed(me, RECENT_MS, avgPace);
    if (o.ended) return mine > 0.3 ? me.t + Math.max(0, meters - me.at) / mine - o.t : null;
    if (me.ended) {
      const theirs = this.speed(o);
      return theirs > 0.3 ? -(o.t + Math.max(0, meters - o.at) / theirs - me.t) : null;
    }
    const d = o.at - me.at;
    if (Math.abs(d) < 0.5) return 0;
    return mine > 0.3 ? d / mine : null;
  }
}

/* "+4.2 s", "−12.0 s", "+1:05": tenths under a minute, the clock past it. */
export function gapWords(s: number | null): string {
  if (s === null || !Number.isFinite(s)) return "—";
  const a = Math.abs(s);
  if (a < 0.05) return "level";
  const sign = s > 0 ? "+" : "−";
  if (a < 60) return `${sign}${a.toFixed(1)} s`;
  const r = Math.round(a);
  return `${sign}${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
}
