/* BADGES: the collection on a rower's profile (owner, 2026-11-29: "we
 * definitely need achievements and badges ... a badge for first 5K, 100th
 * activity ... but we don't call it an XP system"). Called milestones
 * until the same day's second pass ("these buttons look the same ... one
 * doesn't look cooler than the other ... a little bland"; "We want to be
 * able to complete it ... collect all"): now BADGES, a finite set in six
 * families, each a ladder that climbs in tiers, the app drawing each tier
 * cooler than the one under it.
 *
 *   firsts       first 5K, 10K, half, marathon (no first row, no first
 *                telemetry row: "NOT first row")
 *   rows         10, 25, 50, 100, 250, 500 rows logged
 *   meters       50K, 100K, 250K, 500K, a million, all time ("we keep it
 *                in for sure")
 *   months       100K in a month, one badge for every month since
 *                September 2026, each with its month's name ("I've done
 *                100K 2 times, so I should get the 2 badges ... I didn't do
 *                the 100K for October ... But I could see it")
 *   streaks      3, 7, 14, 30 days in a row
 *   performance  a 10K day, the hour, a sub-2:00 5K, a sub-2:00 10K
 *
 * Every badge is worked out from the rower's logged rows (RowEntry: the
 * day, the meters, the seconds). Nothing is stored; a badge is earned the
 * day the rows first made it true, and that day is its date. A row edited
 * or deleted later can take a badge back, as it would take back a best.
 *
 * Pure: the route (api/row100k/app/badges) reads, this reckons. */

import { FIRST_MONTH_KEY, monthFromKey, monthName, monthsThrough, pacificDayKey } from "./rowPeriod";

export type BadgeRow = { id: string; day: string; meters: number; seconds: number };

export type BadgeFamily = "firsts" | "rows" | "meters" | "months" | "streaks" | "performance";

export type Badge = {
  key: string;
  /* The badge's name, and one plain line of what it takes. */
  name: string;
  line: string;
  /* Its family (the poster's grouping, the badge's shape and colour) and
   * its rung on the family's ladder, 1 the first; `tiers` is the ladder's
   * height. A month's badge is tier 1 of 1. */
  family: BadgeFamily;
  tier: number;
  tiers: number;
  /* The shelf of the first version of the tab (2026-11-29 morning), for an
   * app that has not taken the update: it filters on these and skips the
   * rest. */
  group: "firsts" | "distance" | "count" | "meters" | "habit" | "speed";
  /* The day ("YYYY-MM-DD", Pacific) it was earned; null while locked. */
  earned: string | null;
  /* How far along a locked badge is, for the ones that count up: `have`
   * of `need`, in `unit`. Absent where there is nothing to count toward
   * (a pace badge is met or not; a month that is over). */
  progress?: { have: number; need: number; unit: "rows" | "m" | "days" | "months" };
  /* A month's badge: the month ("2026-10") and whether it can still be
   * earned (the month, or its late-log days, not over). */
  month?: string;
  open?: boolean;
};

/* THE LADDERS (owner, 2026-11-29: "100th row, 250 rows. I think that
 * makes sense"), steps a rower who rows a few times a week climbs a few
 * times a year, the top ones far off but there. */
export const ROW_LADDER = [10, 25, 50, 100, 250, 500];
export const METER_LADDER = [50_000, 100_000, 250_000, 500_000, 1_000_000];
export const STREAK_LADDER = [3, 7, 14, 30];

/* The distances a "first" counts at. A row within this much short of the
 * distance counts, the slack the app's 5K chip and the bests use. */
const SLACK = 50;
const HALF = 21_097;
const FULL = 42_195;
const MONTH_GOAL = 100_000;

const dayNum = (d: string) => Math.round(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 86_400_000);
const kOf = (m: number) => `${(m / 1000).toLocaleString("en-US")}K`;

export function badgesOf(args: { rows: BadgeRow[]; telemetryEntryIds?: Set<string>; raceDay?: string | null; nowMs?: number }): Badge[] {
  const nowMs = args.nowMs ?? Date.now();
  const today = pacificDayKey(nowMs);
  /* Oldest first; the same day keeps the order it was handed in. */
  const rows = [...args.rows].filter((r) => r.meters > 0).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const out: Badge[] = [];
  const firstAt = (pred: (r: BadgeRow) => boolean) => rows.find(pred)?.day ?? null;

  /* ---- firsts: one row of the distance ---- */
  const longest = rows.reduce((m, r) => Math.max(m, r.meters), 0);
  const FIRSTS: [string, string, number][] = [
    ["first-5k", "First 5K", 5000],
    ["first-10k", "First 10K", 10_000],
    ["first-half", "First half", HALF],
    ["first-marathon", "First marathon", FULL],
  ];
  FIRSTS.forEach(([key, name, meters], i) =>
    out.push({
      key,
      name,
      line: `One row of ${meters.toLocaleString("en-US")} m`,
      family: "firsts",
      tier: i + 1,
      tiers: FIRSTS.length,
      group: "distance",
      earned: firstAt((r) => r.meters >= meters - SLACK),
      progress: { have: Math.min(longest, meters), need: meters, unit: "m" },
    }),
  );

  /* ---- rows logged ---- */
  ROW_LADDER.forEach((n, i) =>
    out.push({
      key: `rows-${n}`,
      name: n === 100 ? "100th row" : `${n} rows`,
      line: `Log ${n} rows`,
      family: "rows",
      tier: i + 1,
      tiers: ROW_LADDER.length,
      group: "count",
      earned: rows.length >= n ? rows[n - 1].day : null,
      progress: { have: Math.min(rows.length, n), need: n, unit: "rows" },
    }),
  );

  /* ---- lifetime meters ---- */
  let run = 0;
  const crossed = new Map<number, string>();
  for (const r of rows) {
    run += r.meters;
    for (const t of METER_LADDER) if (run >= t && !crossed.has(t)) crossed.set(t, r.day);
  }
  METER_LADDER.forEach((t, i) =>
    out.push({
      /* "life-100k" and the rest keep the first version's keys. */
      key: `life-${t / 1000}k`,
      name: t === 1_000_000 ? "A million meters" : `${kOf(t)} meters`,
      line: `${t.toLocaleString("en-US")} m, all time`,
      family: "meters",
      tier: i + 1,
      tiers: METER_LADDER.length,
      group: "meters",
      earned: crossed.get(t) ?? null,
      progress: { have: Math.min(run, t), need: t, unit: "m" },
    }),
  );

  /* ---- 100K months: one badge a month, September 2026 on ---- */
  const byMonth = new Map<string, number>();
  const hit = new Map<string, string>();
  const byDay = new Map<string, number>();
  let tenKDay: string | null = null;
  for (const r of rows) {
    const mk = r.day.slice(0, 7);
    const m = (byMonth.get(mk) ?? 0) + r.meters;
    byMonth.set(mk, m);
    if (m >= MONTH_GOAL && !hit.has(mk)) hit.set(mk, r.day);
    const d = (byDay.get(r.day) ?? 0) + r.meters;
    byDay.set(r.day, d);
    if (d >= 10_000 && !tenKDay) tenKDay = r.day;
  }
  const firstYear = Number(FIRST_MONTH_KEY.slice(0, 4));
  for (const mo of monthsThrough(nowMs)) {
    const have = byMonth.get(mo.key) ?? 0;
    const open = nowMs < (monthFromKey(mo.key)?.logCloseMs ?? 0);
    const earned = hit.get(mo.key) ?? null;
    const name = `${monthName(mo)}${mo.year === firstYear ? "" : ` ${mo.year}`}`;
    out.push({
      key: `month-${mo.key}`,
      name: `${name} 100K`,
      line: `100,000 m in ${name}`,
      family: "months",
      tier: 1,
      tiers: 1,
      group: "habit",
      earned,
      ...(earned || open ? { progress: { have: Math.min(have, MONTH_GOAL), need: MONTH_GOAL, unit: "m" as const } } : {}),
      month: mo.key,
      open,
    });
  }

  /* ---- streaks: days in a row with a row in them ---- */
  const days = [...byDay.keys()].sort();
  let streak = 0;
  let prev = Number.NaN;
  const reached = new Map<number, string>();
  for (const d of days) {
    const n = dayNum(d);
    streak = n === prev + 1 ? streak + 1 : 1;
    prev = n;
    for (const t of STREAK_LADDER) if (streak >= t && !reached.has(t)) reached.set(t, d);
  }
  /* The streak still alive: its last day today or yesterday. A broken one
   * is not progress toward anything. */
  const alive = days.length && dayNum(today) - prev <= 1 ? streak : 0;
  STREAK_LADDER.forEach((t, i) =>
    out.push({
      key: `streak-${t}`,
      name: `${t}-day streak`,
      line: `A row every day for ${t} days`,
      family: "streaks",
      tier: i + 1,
      tiers: STREAK_LADDER.length,
      group: "habit",
      earned: reached.get(t) ?? null,
      progress: { have: Math.min(alive, t), need: t, unit: "days" },
    }),
  );

  /* ---- performance, easiest first ---- */
  const paceOf = (r: BadgeRow) => (r.seconds > 0 ? r.seconds / (r.meters / 500) : Infinity);
  const near = (r: BadgeRow, m: number) => Math.abs(r.meters - m) <= SLACK;
  const bestDay = Math.max(0, ...byDay.values());
  const PERF: Omit<Badge, "family" | "tier" | "tiers">[] = [
    { key: "day-10k", group: "habit", name: "10K day", line: "10,000 m in one day", earned: tenKDay, progress: { have: Math.min(bestDay, 10_000), need: 10_000, unit: "m" } },
    { key: "hour", group: "speed", name: "The hour", line: "One row of 60 minutes", earned: firstAt((r) => r.seconds >= 3600) },
    { key: "sub2-5k", group: "speed", name: "Sub-2:00 5K", line: "A 5K under 20:00", earned: firstAt((r) => near(r, 5000) && paceOf(r) < 120) },
    { key: "sub2-10k", group: "speed", name: "Sub-2:00 10K", line: "A 10K under 40:00", earned: firstAt((r) => near(r, 10_000) && paceOf(r) < 120) },
  ];
  PERF.forEach((b, i) => out.push({ ...b, family: "performance", tier: i + 1, tiers: PERF.length }));
  /* No race day badge (owner, 2026-11-29: "take race day off as a first on
   * the achievements"). `raceDay` and `telemetryEntryIds` are still taken,
   * for the callers. */

  return out;
}

const fracOf = (b: Badge) => (b.progress && b.progress.need > 0 ? b.progress.have / b.progress.need : 0);
const countable = (b: Badge) => !b.earned && !!b.progress && b.progress.need > 0 && b.progress.have > 0 && b.open !== false;

/* THE NEXT ONE: the locked badge that is furthest along. Null when nothing
 * that counts up is left. */
export function nextBadge(badges: Badge[]): Badge | null {
  let pick: Badge | null = null;
  for (const b of badges) if (countable(b) && (!pick || fracOf(b) > fracOf(pick))) pick = b;
  return pick;
}

/* CLOSE: the locked badges genuinely within reach, closest first, three at
 * most (owner, 2026-11-29: "no reason to show ... 49% of the way to 250
 * rows ... but when I'm 5 rows away from 250 rows"). Within reach is 85%
 * of the way, or a small gap left: 5 rows, 2 days of a live streak, 2,500
 * m. Only the lowest locked rung of a ladder is in it (the 500 behind the
 * 250 is not news). */
export function closeBadges(badges: Badge[], max = 3): Badge[] {
  const seen = new Set<string>();
  const out: Badge[] = [];
  for (const b of badges) {
    if (b.earned || b.family === "months") continue;
    if (seen.has(b.family) && b.family !== "performance") continue;
    seen.add(b.family);
    if (!countable(b)) continue;
    const p = b.progress!;
    const gap = p.need - p.have;
    const f = p.have / p.need;
    const ok = f >= 0.85 || (p.unit === "rows" ? gap <= 5 : p.unit === "days" ? gap <= 2 : p.unit === "m" ? gap <= 2500 : false);
    if (ok) out.push(b);
  }
  /* This month's 100K, when it is close and still open. */
  for (const b of badges) {
    if (b.family !== "months" || !countable(b)) continue;
    const p = b.progress!;
    if (p.have / p.need >= 0.85 || p.need - p.have <= 2500) out.push(b);
  }
  return out.sort((a, b) => fracOf(b) - fracOf(a)).slice(0, max);
}
