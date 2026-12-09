/* ACHIEVEMENTS ON EVERY ROW (owner, 2026-11-29: "Let's lean into the
 * achievements ... collecting X number of sub 25Ks, something, things like
 * that. Fastest, obviously ... I like how on Strava, like you get those
 * achievements whenever you go on a run, you do a best segment ... And we
 * can do something similar there"; "start building achievements on every
 * row").
 *
 * A row's achievements are what it earned THE DAY IT WAS ROWED, read
 * against the rower's own rows before it (never anyone else's):
 *
 *   best      the fastest, second or third fastest of theirs at a set
 *             distance (1K, 2K, 5K, 10K, half, marathon), as Strava's
 *             gold, silver and bronze on a segment
 *   longest   the longest row they had rowed
 *   under     a collection: a row at a set distance under a set time is
 *             one more of it ("your 7th 5K under 25:00"), the fastest band
 *             only, counted every time; 10th, 25th, 50th, 100th are marked
 *   milestone a profile milestone (lib/rowBadges.ts) this row made true
 *
 * Nothing is stored: like the milestones it is reckoned from the rows as
 * they stand, so an edited or deleted row can move it. Pure. */

import { badgesOf, type BadgeRow } from "./rowBadges";

export type Achievement = {
  key: string;
  kind: "best" | "longest" | "under" | "milestone";
  /* 1, 2 or 3 for a best (gold, silver, bronze); absent otherwise. */
  rank?: number;
  /* The count of a collection, this row included. */
  count?: number;
  /* A round count of a collection (10th, 25th ...). */
  round?: boolean;
  /* What it says: a short name, and one plain line. */
  name: string;
  line: string;
};

const SLACK = 50;
/* NO 6K (owner, 2026-11-30: "we don't want to measure 6Ks ... Just 5Ks are
 * fine. And 10Ks"): a 6,000 m row is a row, with no best and no "under". */
const DISTANCES: { m: number; label: string }[] = [
  { m: 1000, label: "1K" },
  { m: 2000, label: "2K" },
  { m: 5000, label: "5K" },
  { m: 10_000, label: "10K" },
  { m: 21_097, label: "half marathon" },
  { m: 42_195, label: "marathon" },
];
/* The time bands of a collection, fastest last, in seconds. EVERY ONE A
 * WHOLE MINUTE (owner, 2026-11-29: "When we say 5K under 22:30 ... these
 * should be minutes increments ... not 22:30, not 19:30. It's like it's sub
 * 20s"): the round numbers rowers chase, a minute apart where most rowers
 * row and wider at the slow end. */
const BANDS: Record<number, number[]> = {
  1000: [300, 240, 180],
  2000: [600, 540, 480, 420, 360],
  5000: [1800, 1500, 1440, 1380, 1320, 1260, 1200, 1140, 1080],
  10_000: [3600, 3000, 2700, 2580, 2520, 2460, 2400],
};
const ROUND = new Set([10, 25, 50, 100, 250, 500]);

export const clockOf = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};
const ordinal = (n: number) => {
  const t = n % 100;
  const s = t >= 11 && t <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${n}${s}`;
};

/* Which set distance a row is, within the slack; the time scaled to the
 * exact distance, so a 5,030 m row is read as a 5K. */
function distOf(r: BadgeRow): { m: number; label: string; t: number } | null {
  if (!(r.seconds > 0) || !(r.meters > 0)) return null;
  const d = DISTANCES.find((x) => Math.abs(r.meters - x.m) <= SLACK);
  return d ? { ...d, t: (r.seconds * d.m) / r.meters } : null;
}

/* `rows` oldest first (the same day in the order they were logged). */
export function achievementsOf(rows: BadgeRow[], id: string, ctx: { telemetryEntryIds: Set<string>; raceDay: string | null }): Achievement[] {
  const at = rows.findIndex((r) => r.id === id);
  if (at < 0) return [];
  const row = rows[at];
  const before = rows.slice(0, at).filter((r) => r.meters > 0);
  const out: Achievement[] = [];

  /* ---- a best at its distance ---- */
  const d = distOf(row);
  if (d) {
    const times = before.map(distOf).filter((x): x is NonNullable<typeof x> => !!x && x.m === d.m).map((x) => x.t);
    if (times.length) {
      const rank = 1 + times.filter((t) => t < d.t).length;
      if (rank <= 3) {
        out.push({
          key: `best-${d.m}`,
          kind: "best",
          rank,
          name: rank === 1 ? `Best ${d.label}` : `${ordinal(rank)} fastest ${d.label}`,
          line: rank === 1 ? `Your fastest ${d.label}: ${clockOf(d.t)}, ${clockOf(Math.min(...times) - d.t)} faster than before` : `${ordinal(rank)} fastest of your ${times.length + 1} ${d.label}s`,
        });
      }
    }

    /* ---- a collection: under a time at that distance ---- */
    const bands = BANDS[d.m];
    const band = bands ? [...bands].reverse().find((b) => d.t < b) : undefined;
    if (band != null) {
      const count = 1 + before.map(distOf).filter((x) => !!x && x.m === d.m && x.t < band).length;
      out.push({
        key: `under-${d.m}-${band}`,
        kind: "under",
        count,
        round: ROUND.has(count),
        name: `${d.label} under ${clockOf(band)}`,
        line: count === 1 ? `Your first ${d.label} under ${clockOf(band)}` : `Your ${ordinal(count)} ${d.label} under ${clockOf(band)}`,
      });
    }
  }

  /* ---- the longest row yet ---- */
  const longest = before.reduce((m, r) => Math.max(m, r.meters), 0);
  if (before.length && row.meters > longest + SLACK) {
    out.push({ key: "longest", kind: "longest", name: "Longest row", line: `Your longest row, ${(row.meters - longest).toLocaleString("en-US")} m past the last` });
  }

  /* ---- a milestone this row made true ---- */
  const then = new Set(badgesOf({ rows: before, ...ctx }).filter((b) => b.earned).map((b) => b.key));
  for (const b of badgesOf({ rows: [...before, row], ...ctx })) {
    if (!b.earned || then.has(b.key) || b.earned !== row.day) continue;
    /* The race day badge is the race's, not this row's. */
    if (b.key === "race-day") continue;
    /* A time badge is the row's "under" collection already (above). By
     * its key: since 2026-12-09 the first 5K and its like sit on the time
     * ladders as their first tier, and they are still this row's. */
    if (b.key.startsWith("time-")) continue;
    out.push({ key: `milestone-${b.key}`, kind: "milestone", name: b.name, line: b.line });
  }
  return out;
}

/* How many achievements each row earned, for a count on a card. */
export function achievementCounts(rows: BadgeRow[], ctx: { telemetryEntryIds: Set<string>; raceDay: string | null }): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const n = achievementsOf(rows, r.id, ctx).length;
    if (n) out[r.id] = n;
  }
  return out;
}
