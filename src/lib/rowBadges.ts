/* BADGES: the collection on a rower's profile (owner, 2026-11-29: "we
 * definitely need achievements and badges ... a badge for first 5K, 100th
 * activity ... but we don't call it an XP system"). Called milestones
 * until the same day's second pass ("these buttons look the same ... one
 * doesn't look cooler than the other ... a little bland"; "We want to be
 * able to complete it ... collect all"): now BADGES, a finite set in six
 * families. A family is made of LADDERS, and every rung up a ladder is
 * drawn cooler than the one under it.
 *
 *   firsts       first row (owner, 2026-11-30: "on this first, we also
 *                need first row"), first 5K, 10K, half, marathon, a ladder
 *                each (no first telemetry row)
 *   rows         10, 25, 50, 100, 250, 500 rows logged
 *   meters       50K, 100K, 250K, 500K, a million, all time ("we keep it
 *                in for sure")
 *   months       100K in a month, one badge for every month since
 *                September 2026, named by its number ("0926") and drawn
 *                as a peak of its own (the app's)
 *   streaks      days in a row (3, 7, 14, 30) and weeks in a row with a
 *                row in them (2, 4, 8, 12, 26, 52)
 *                and perfect attendance, a row on every day of one
 *                calendar month (owner, 2026-11-30)
 *   performance  a 10K day, the hour, and pace ladders (2:30 to 2:00 a
 *                500 m) at the 5K, the 10K, the half and the marathon
 *                ("you have a 5K, you have a half, you have a marathon")
 *
 * Every badge is worked out from the rower's logged rows (RowEntry: the
 * day, the meters, the seconds). Nothing is stored; a badge is earned the
 * day the rows first made it true, and that day is its date. A row edited
 * or deleted later can take a badge back, as it would take back a best.
 *
 * Pure: the route (api/row100k/app/badges) reads, this reckons.
 *
 * ONE MILESTONE PER STAT (owner, 2026-12-09: "I feel like what we should
 * do here is have a single medal per stat ... the streak stat, we have one
 * for 14-day and another for 2-week. That's the same. Why? ... we should
 * just have a streak stat that continuously builds up"; "these sort of like
 * first 5Ks, first whatever, that can just be the first tier in this
 * milestone"; "let's call these instead of badges ... milestones"). Every
 * rung is still answered as a badge of its own, so an app from before
 * keeps working; what changed is the ladders they hang on:
 *
 *   rows         first row, then 10, 25, 50, 100, 250, 500 rows
 *   meters       50K to a million, as before
 *   streaks      ONE streak, days in a row (3, 7, 14, 30); the weeks in a
 *                row are gone ("That's the same")
 *   performance  the 5K, the 10K, the half and the marathon: the first one
 *                rowed is tier one, then the pace rungs (2:30 to 2:00 a
 *                500 m), each rung carrying the rower's fastest (`best`);
 *                the 10K day and the hour stand alone
 *   months       a month's 100K, one a month, as before
 *   attendance   perfect attendance PER MONTH ("perfect attendance, for
 *                example, is like per month"), in the streaks family, one
 *                a month since September 2026 as the 100K is
 *
 * The app draws one medal a ladder, its highest rung earned. The code
 * keeps the word badge; a rower reads milestone. */

import { FIRST_MONTH_KEY, monthFromKey, monthsThrough, pacificDayKey } from "./rowPeriod";

export type BadgeRow = { id: string; day: string; meters: number; seconds: number };

export type BadgeFamily = "firsts" | "rows" | "meters" | "months" | "streaks" | "performance";

export type Badge = {
  key: string;
  /* The badge's name, and one plain line of what it takes. */
  name: string;
  line: string;
  /* Its family (the poster's grouping, the badge's shape and colour), its
   * ladder inside the family, and its rung on that ladder, 1 the first;
   * `tiers` is the ladder's height. A badge alone is tier 1 of 1. */
  family: BadgeFamily;
  ladder: string;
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
   * (a time is met or not; a month that is over). */
  progress?: { have: number; need: number; unit: "rows" | "m" | "days" | "weeks" | "months" };
  /* A month's badge: the month ("2026-10") and whether it can still be
   * earned (the month, or its late-log days, not over). `meters` is what
   * the rower logged in it, a month that is over included (2026-11-30: the
   * badges tab is where a month's 100K is read now, not the stats tab). */
  month?: string;
  open?: boolean;
  meters?: number;
  /* A distance milestone's rungs (2026-12-09): the rower's fastest at the
   * distance, seconds scaled to the exact distance; absent until one is
   * rowed ("it can just be your fastest version"). */
  best?: number;
};

/* THE LADDERS (owner, 2026-11-29: "100th row, 250 rows. I think that
 * makes sense"), steps a rower who rows a few times a week climbs a few
 * times a year, the top ones far off but there. */
export const ROW_LADDER = [10, 25, 50, 100, 250, 500];
export const METER_LADDER = [50_000, 100_000, 250_000, 500_000, 1_000_000];
export const STREAK_LADDER = [3, 7, 14, 30];
/* PACE LADDERS (owner, 2026-11-29, fourth pass: "Is there a strategic way
 * to determine what points we need to make? ... 5K under 20 as like a 2
 * minutes per 500 meter ... you've won ... even intervals"): at every
 * distance the same four rungs, a pace a 500 m of 2:30, 2:20, 2:10 and
 * 2:00, the last the top for now. A 5K under 25:00, 23:20, 21:40, 20:00; a
 * 10K under 50:00, 46:40, 43:20, 40:00; the half and the marathon alike. */
export const PACE_LADDER = [150, 140, 130, 120];
export const TIME_LADDERS: { key: string; label: string; word: string; m: number }[] = [
  { key: "5k", label: "5K", word: "5K", m: 5000 },
  { key: "10k", label: "10K", word: "10K", m: 10_000 },
  { key: "half", label: "Half", word: "half marathon", m: 21_097 },
  { key: "marathon", label: "Marathon", word: "marathon", m: 42_195 },
];

/* A month's 100K is named by its number, month and year (owner,
 * 2026-11-29, fourth pass: "September would be 0926. You got your 0926
 * badge"); its look, a peak of its own, is the app's
 * (mobile/src/screens/badges.tsx PEAKS), drawn off `month`. */
const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/* The distances a "first" counts at. A row within this much short of the
 * distance counts, the slack the app's 5K chip and the bests use. */
const SLACK = 50;
const MONTH_GOAL = 100_000;

const dayNum = (d: string) => Math.round(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 86_400_000);
const kOf = (m: number) => `${(m / 1000).toLocaleString("en-US")}K`;
/* 1500 -> "25:00", 6329.1 -> "1:45:29"; whole seconds. */
export const clockSec = (t: number) => {
  const s = Math.floor(t);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/* Runs of consecutive numbers: the longest-so-far's first day at each
 * length in `ladder`, and the run still alive at `now` (its last number
 * `now` or the one before). */
function runs(nums: { n: number; day: string }[], ladder: number[], now: number) {
  let run = 0;
  let prev = Number.NaN;
  const reached = new Map<number, string>();
  for (const { n, day } of nums) {
    if (n === prev) continue;
    run = n === prev + 1 ? run + 1 : 1;
    prev = n;
    for (const t of ladder) if (run >= t && !reached.has(t)) reached.set(t, day);
  }
  return { reached, alive: nums.length && now - prev <= 1 ? run : 0 };
}

export function badgesOf(args: { rows: BadgeRow[]; telemetryEntryIds?: Set<string>; raceDay?: string | null; nowMs?: number }): Badge[] {
  const nowMs = args.nowMs ?? Date.now();
  const today = pacificDayKey(nowMs);
  /* Oldest first; the same day keeps the order it was handed in. */
  const rows = [...args.rows].filter((r) => r.meters > 0).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const out: Badge[] = [];
  const firstAt = (pred: (r: BadgeRow) => boolean) => rows.find(pred)?.day ?? null;
  const ladder = <T,>(family: BadgeFamily, name: string, steps: T[], make: (s: T, i: number) => Omit<Badge, "family" | "ladder" | "tier" | "tiers">) =>
    steps.forEach((s, i) => out.push({ ...make(s, i), family, ladder: name, tier: i + 1, tiers: steps.length }));

  const longest = rows.reduce((m, r) => Math.max(m, r.meters), 0);

  /* ---- rows logged ----
   * THE FIRST ROW (owner, 2026-11-30: "on this first, we also need first
   * row") is the rows milestone's first tier since 2026-12-09 ("first
   * whatever, that can just be the first tier in this milestone"); its key
   * stays "first-row". */
  ladder("rows", "rows", [1, ...ROW_LADDER], (n) =>
    n === 1
      ? { key: "first-row", name: "First row", line: "Log a row", group: "firsts", earned: rows[0]?.day ?? null, progress: { have: Math.min(rows.length, 1), need: 1, unit: "rows" } }
      : {
          key: `rows-${n}`,
          name: n === 100 ? "100th row" : `${n} rows`,
          line: `Log ${n} rows`,
          group: "count",
          earned: rows.length >= n ? rows[n - 1].day : null,
          progress: { have: Math.min(rows.length, n), need: n, unit: "rows" },
        },
  );

  /* ---- lifetime meters ---- */
  let total = 0;
  const crossed = new Map<number, string>();
  for (const r of rows) {
    total += r.meters;
    for (const t of METER_LADDER) if (total >= t && !crossed.has(t)) crossed.set(t, r.day);
  }
  ladder("meters", "meters", METER_LADDER, (t) => ({
    /* "life-100k" and the rest keep the first version's keys. */
    key: `life-${t / 1000}k`,
    name: t === 1_000_000 ? "A million meters" : `${kOf(t)} meters`,
    line: `${t.toLocaleString("en-US")} m, all time`,
    group: "meters",
    earned: crossed.get(t) ?? null,
    progress: { have: Math.min(total, t), need: t, unit: "m" },
  }));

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
    const word = `${LONG[mo.month - 1]}${mo.year === firstYear ? "" : ` ${mo.year}`}`;
    out.push({
      key: `month-${mo.key}`,
      name: `${String(mo.month).padStart(2, "0")}${String(mo.year % 100).padStart(2, "0")}`,
      line: `100,000 m in ${word}`,
      family: "months",
      ladder: `month-${mo.key}`,
      tier: 1,
      tiers: 1,
      group: "habit",
      earned,
      ...(earned || open ? { progress: { have: Math.min(have, MONTH_GOAL), need: MONTH_GOAL, unit: "m" as const } } : {}),
      month: mo.key,
      open,
      meters: have,
    });
  }

  /* ---- the streak: days in a row ----
   * ONE STREAK (owner, 2026-12-09: "we have one for 14-day and another for
   * 2-week. That's the same. Why? ... we should just have a streak stat
   * that continuously builds up"): the days-in-a-row ladder is the streak;
   * the weeks-in-a-row ladder (2 to 52 weeks) is gone. */
  const days = [...byDay.keys()].sort();
  const d = runs(days.map((day) => ({ n: dayNum(day), day })), STREAK_LADDER, dayNum(today));
  ladder("streaks", "days", STREAK_LADDER, (t) => ({
    key: `streak-${t}`,
    name: `${t}-day streak`,
    line: `A row every day for ${t} days`,
    group: "habit",
    earned: d.reached.get(t) ?? null,
    /* A broken streak is not progress toward anything. */
    progress: { have: Math.min(d.alive, t), need: t, unit: "days" },
  }));

  /* PERFECT ATTENDANCE (owner, 2026-11-30: "One achievement we should have
   * is definitely perfect attendance"): a row on every day of a calendar
   * month, Pacific days, dated the month's last day (so never in a month
   * still short of its end). ONE A MONTH since 2026-12-09 ("perfect
   * attendance, for example, is like per month"), as the 100K is, every
   * month since September 2026, "Perfect November". The month under way
   * counts its days while none has been missed; a month still taking late
   * logs counts what it has. */
  const perMonth = new Map<string, number>();
  for (const day of days) perMonth.set(day.slice(0, 7), (perMonth.get(day.slice(0, 7)) ?? 0) + 1);
  const daysIn = (mk: string) => new Date(Date.UTC(Number(mk.slice(0, 4)), Number(mk.slice(5, 7)), 0)).getUTCDate();
  const thisMonth = today.slice(0, 7);
  /* Today may still be rowed: every day before it has to have been. */
  const unbroken = days.filter((day) => day.startsWith(thisMonth) && day < today).length === Number(today.slice(8, 10)) - 1;
  for (const mo of monthsThrough(nowMs)) {
    const n = perMonth.get(mo.key) ?? 0;
    const need = daysIn(mo.key);
    const open = nowMs < (monthFromKey(mo.key)?.logCloseMs ?? 0);
    const earned = n >= need ? `${mo.key}-${String(need).padStart(2, "0")}` : null;
    const word = `${LONG[mo.month - 1]}${mo.year === firstYear ? "" : ` ${mo.year}`}`;
    const have = mo.key === thisMonth ? (unbroken ? n : 0) : n;
    out.push({
      key: `attendance-${mo.key}`,
      name: `Perfect ${word}`,
      line: `A row every day of ${word}`,
      family: "streaks",
      ladder: `attendance-${mo.key}`,
      tier: 1,
      tiers: 1,
      group: "habit",
      earned,
      ...(earned || open ? { progress: { have: Math.min(have, need), need, unit: "days" as const } } : {}),
      month: mo.key,
      open,
    });
  }

  /* ---- performance ---- */
  const paceOf = (r: BadgeRow) => (r.seconds > 0 ? r.seconds / (r.meters / 500) : Infinity);
  const near = (r: BadgeRow, m: number) => Math.abs(r.meters - m) <= SLACK;
  const bestDay = Math.max(0, ...byDay.values());
  /* THE DISTANCES, A MILESTONE EACH (owner, 2026-12-09: "one of them can be
   * 10K. Like, congratulations, you did a 10K. Then it can be a 10K sub 22,
   * then sub 21, then sub 20. And it can just be your fastest version"):
   * the first row of the distance is tier one (its key still "first-5k"
   * and so on), the pace rungs above it. A first counts any row of the
   * distance or longer; a pace rung, a row within the slack of it, its
   * pace its time scaled to the exact distance (a 5,030 m row is read as a
   * 5K), as the row achievements read it. Every rung carries the rower's
   * fastest at the distance, read the same way. */
  for (const L of TIME_LADDERS) {
    const timed = rows.filter((r) => near(r, L.m) && r.seconds > 0);
    const best = timed.length ? Math.min(...timed.map((r) => (r.seconds * L.m) / r.meters)) : undefined;
    const firstName = L.key === "half" ? "First half" : L.key === "marathon" ? "First marathon" : `First ${L.label}`;
    ladder("performance", `time-${L.key}`, [0, ...PACE_LADDER], (pace) => ({
      ...(pace === 0
        ? {
            key: `first-${L.key}`,
            name: firstName,
            line: `One row of ${L.m.toLocaleString("en-US")} m`,
            group: "distance" as const,
            earned: firstAt((r) => r.meters >= L.m - SLACK),
            progress: { have: Math.min(longest, L.m), need: L.m, unit: "m" as const },
          }
        : {
            key: `time-${L.key}-${pace}`,
            name: `${L.label} under ${clockSec((pace * L.m) / 500)}`,
            line: `A ${L.word} at ${clockSec(pace)} a 500 m`,
            group: "speed" as const,
            earned: firstAt((r) => near(r, L.m) && paceOf(r) < pace),
          }),
      ...(best !== undefined ? { best: Math.round(best * 10) / 10 } : {}),
    }));
  }
  const ONE: Omit<Badge, "family" | "ladder" | "tier" | "tiers">[] = [
    { key: "day-10k", group: "habit", name: "10K day", line: "10,000 m in one day", earned: tenKDay, progress: { have: Math.min(bestDay, 10_000), need: 10_000, unit: "m" } },
    { key: "hour", group: "speed", name: "The hour", line: "One row of 60 minutes", earned: firstAt((r) => r.seconds >= 3600) },
  ];
  for (const b of ONE) out.push({ ...b, family: "performance", ladder: b.key, tier: 1, tiers: 1 });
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
 * of the way, or a small gap left: 5 rows, 2 days or 1 week of a live
 * streak, 2,500 m. Only the lowest locked rung of a ladder is in it (the
 * 500 behind the 250 is not news). */
export function closeBadges(badges: Badge[], max = 3): Badge[] {
  const seen = new Set<string>();
  const out: Badge[] = [];
  for (const b of badges) {
    if (b.earned || seen.has(b.ladder)) continue;
    seen.add(b.ladder);
    if (!countable(b)) continue;
    const p = b.progress!;
    const gap = p.need - p.have;
    const f = p.have / p.need;
    const small = p.unit === "rows" ? gap <= 5 : p.unit === "days" ? gap <= 2 : p.unit === "weeks" ? gap <= 1 : p.unit === "m" ? gap <= 2500 : false;
    if (f >= 0.85 || small) out.push(b);
  }
  return out.sort((a, b) => fracOf(b) - fracOf(a)).slice(0, max);
}
