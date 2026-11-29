/* MILESTONES: the badges on a rower's profile (owner, 2026-11-29: "we
 * definitely need achievements and badges ... a badge for first 5K, 100th
 * activity ... Strava has a bunch ... We need a badge system ... another
 * tab on their profile ... we need like a way for us to show [progress] ...
 * but we don't call it an XP system").
 *
 * Every badge is worked out from what is already kept: the rower's logged
 * rows (RowEntry: the day, the meters, the seconds), whether a real
 * recording from the monitor is tied to a row (lib/rowedAt.ts
 * hasTelemetry), and the race day result. Nothing is stored; a badge is
 * earned the day the rows first made it true, and that day is its date. A
 * row edited or deleted later can take a badge back, as it would take back
 * a best.
 *
 * Pure: the route (api/row100k/app/badges) reads, this reckons. */

export type BadgeRow = { id: string; day: string; meters: number; seconds: number };

export type Badge = {
  key: string;
  /* The badge's name, and one plain line of what it takes. */
  name: string;
  line: string;
  /* Which shelf it sits on, for the tab's order. */
  group: "firsts" | "distance" | "count" | "meters" | "habit" | "speed";
  /* The day ("YYYY-MM-DD", Pacific) it was earned; null while locked. */
  earned: string | null;
  /* How far along a locked badge is, for the ones that count up: `have`
   * of `need`, in `unit`. Absent where there is nothing to count toward
   * (a pace badge is met or not). */
  progress?: { have: number; need: number; unit: "rows" | "m" | "days" | "months" };
};

/* The distances a "first" counts at. A row within this much short of the
 * distance counts, the slack the app's 5K chip and the bests use. */
const SLACK = 50;
const HALF = 21_097;
const FULL = 42_195;

const dayNum = (d: string) => Math.round(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 86_400_000);

export function badgesOf(args: { rows: BadgeRow[]; telemetryEntryIds: Set<string>; raceDay: string | null }): Badge[] {
  /* Oldest first; the same day keeps the order it was handed in. */
  const rows = [...args.rows].filter((r) => r.meters > 0).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const out: Badge[] = [];

  /* ---- firsts and distances ---- */
  const firstAt = (pred: (r: BadgeRow) => boolean) => rows.find(pred)?.day ?? null;
  const longest = rows.reduce((m, r) => Math.max(m, r.meters), 0);
  out.push({ key: "first-row", group: "firsts", name: "First row", line: "Log a row", earned: firstAt(() => true) });
  out.push({
    key: "first-telemetry",
    group: "firsts",
    name: "First telemetry row",
    line: "Row with the app connected to a monitor",
    earned: firstAt((r) => args.telemetryEntryIds.has(r.id)),
  });
  const dist = (key: string, name: string, meters: number) =>
    out.push({
      key,
      group: "distance",
      name,
      line: `One row of ${meters.toLocaleString("en-US")} m`,
      earned: firstAt((r) => r.meters >= meters - SLACK),
      progress: { have: Math.min(longest, meters), need: meters, unit: "m" },
    });
  dist("first-5k", "First 5K", 5000);
  dist("first-10k", "First 10K", 10_000);
  dist("first-half", "First half marathon", HALF);
  dist("first-marathon", "First marathon", FULL);

  /* ---- how many rows ---- */
  for (const n of [10, 50, 100, 250]) {
    out.push({
      key: `rows-${n}`,
      group: "count",
      name: n === 100 ? "100th row" : `${n} rows`,
      line: `Log ${n} rows`,
      earned: rows.length >= n ? rows[n - 1].day : null,
      progress: { have: Math.min(rows.length, n), need: n, unit: "rows" },
    });
  }

  /* ---- lifetime meters ---- */
  let run = 0;
  const crossed = new Map<number, string>();
  const LIFE = [100_000, 500_000, 1_000_000];
  for (const r of rows) {
    run += r.meters;
    for (const t of LIFE) if (run >= t && !crossed.has(t)) crossed.set(t, r.day);
  }
  for (const t of LIFE) {
    out.push({
      key: `life-${t / 1000}k`,
      group: "meters",
      name: t === 1_000_000 ? "A million meters" : `${t / 1000}K meters`,
      line: `${t.toLocaleString("en-US")} m, all time`,
      earned: crossed.get(t) ?? null,
      progress: { have: Math.min(run, t), need: t, unit: "m" },
    });
  }

  /* ---- habits: a 100K month, a big day, streaks, months rowed ---- */
  const byMonth = new Map<string, number>();
  let hundredMonth: string | null = null;
  const byDay = new Map<string, number>();
  let tenKDay: string | null = null;
  for (const r of rows) {
    const mk = r.day.slice(0, 7);
    const m = (byMonth.get(mk) ?? 0) + r.meters;
    byMonth.set(mk, m);
    if (m >= 100_000 && !hundredMonth) hundredMonth = r.day;
    const d = (byDay.get(r.day) ?? 0) + r.meters;
    byDay.set(r.day, d);
    if (d >= 10_000 && !tenKDay) tenKDay = r.day;
  }
  const bestMonth = Math.max(0, ...byMonth.values());
  out.push({
    key: "month-100k",
    group: "habit",
    name: "100K month",
    line: "100,000 m in one calendar month",
    earned: hundredMonth,
    progress: { have: Math.min(bestMonth, 100_000), need: 100_000, unit: "m" },
  });
  const bestDay = Math.max(0, ...byDay.values());
  out.push({ key: "day-10k", group: "habit", name: "10K day", line: "10,000 m in one day", earned: tenKDay, progress: { have: Math.min(bestDay, 10_000), need: 10_000, unit: "m" } });

  /* Days in a row with a row in them, the longest run, and the day each
   * length was first reached. */
  const days = [...byDay.keys()].sort();
  let streak = 0;
  let best = 0;
  let prev = Number.NaN;
  const reached = new Map<number, string>();
  for (const d of days) {
    const n = dayNum(d);
    streak = n === prev + 1 ? streak + 1 : 1;
    prev = n;
    best = Math.max(best, streak);
    for (const t of [7, 30]) if (streak >= t && !reached.has(t)) reached.set(t, d);
  }
  for (const t of [7, 30]) {
    out.push({
      key: `streak-${t}`,
      group: "habit",
      name: `${t}-day streak`,
      line: `A row every day for ${t} days`,
      earned: reached.get(t) ?? null,
      progress: { have: Math.min(best, t), need: t, unit: "days" },
    });
  }
  const months = [...byMonth.keys()].sort();
  out.push({
    key: "months-3",
    group: "habit",
    name: "Three months",
    line: "Row in three different months",
    earned: months.length >= 3 ? (rows.find((r) => r.day.slice(0, 7) === months[2])?.day ?? null) : null,
    progress: { have: Math.min(months.length, 3), need: 3, unit: "months" },
  });

  /* ---- speed ---- */
  const paceOf = (r: BadgeRow) => (r.seconds > 0 ? r.seconds / (r.meters / 500) : Infinity);
  const near = (r: BadgeRow, m: number) => Math.abs(r.meters - m) <= SLACK;
  out.push({ key: "sub2-5k", group: "speed", name: "Sub-2:00 5K", line: "A 5K under 2:00 a 500 m (under 20:00)", earned: firstAt((r) => near(r, 5000) && paceOf(r) < 120) });
  out.push({ key: "sub2-10k", group: "speed", name: "Sub-2:00 10K", line: "A 10K under 2:00 a 500 m (under 40:00)", earned: firstAt((r) => near(r, 10_000) && paceOf(r) < 120) });
  out.push({ key: "hour", group: "speed", name: "The hour", line: "One row of 60 minutes or more", earned: firstAt((r) => r.seconds >= 3600) });
  /* No race day badge (owner, 2026-11-29: "take race day off as a first on
   * the achievements"). `raceDay` is still taken, for the callers. */

  return out;
}

/* THE NEXT ONE: the locked badge that is furthest along, for the line over
 * the shelves. Null when nothing that counts up is left. */
export function nextBadge(badges: Badge[]): Badge | null {
  let pick: Badge | null = null;
  let at = -1;
  for (const b of badges) {
    if (b.earned || !b.progress || b.progress.need <= 0) continue;
    const f = b.progress.have / b.progress.need;
    if (f > at) {
      at = f;
      pick = b;
    }
  }
  return pick;
}
