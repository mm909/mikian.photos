/* THE REAL PACIFIC CLOCK, for every day and clock the app works out itself
 * (owner, 2026-11-29: "Amy's row came in at 12:38 a.m. on November 29th, but
 * it's still 11:51 here"). UTC-8 in winter, UTC-7 in summer, on the US rule:
 * from 2 AM on the second Sunday of March to 2 AM on the first Sunday of
 * November. A fixed UTC-7 ran an hour ahead from November: rows logged
 * between 11 PM and midnight were filed under tomorrow (found 2026-11-28 at
 * 11 PM), and clocks printed an hour late. Worked out by hand so it does not
 * lean on the phone's time-zone data; the site does the same
 * (src/lib/blackoutRules.ts pacificShiftMs). */
export function pacificOffsetH(now: number): number {
  const y = new Date(now).getUTCFullYear();
  const nthSunday = (month: number, n: number) => {
    const first = new Date(Date.UTC(y, month, 1)).getUTCDay();
    return 1 + ((7 - first) % 7) + (n - 1) * 7;
  };
  const start = Date.UTC(y, 2, nthSunday(2, 2), 10); // 2 AM PST = 10:00 UTC
  const end = Date.UTC(y, 10, nthSunday(10, 1), 9); // 2 AM PDT = 09:00 UTC
  return now >= start && now < end ? 7 : 8;
}

/* The day in Las Vegas, "2026-11-29": the day the site files a row under. */
export function pacificToday(now = Date.now()): string {
  return new Date(now - pacificOffsetH(now) * 3600_000).toISOString().slice(0, 10);
}

/* THE ROWER'S OWN DAY (owner, 2026-12-09, of a rower in the UK whose early
 * rows were filed under the day before: "it should be their time zone
 * that's in effect. So if she does it before 8 a.m. in the UK, it should
 * land on their day, not the previous day"; "make sure their month is their
 * month"). The phone's time zone, as the runtime names it ("Europe/London"),
 * goes to the site on every request (api.ts, `x-row-tz`), and the site files
 * a row under the day it is there (src/lib/rowDay.ts). Null where the
 * runtime cannot say; then the phone keeps to the Pacific day, the one the
 * site will fall back to, so the two never disagree. */
export function phoneZone(): string | null {
  try {
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof z === "string" && /^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(z) && z.length <= 64 ? z : null;
  } catch {
    return null;
  }
}

/* The day it is on this phone, "2026-12-09": the day the rower's own rows
 * are logged under, and "today" on their own log, stats and streaks. The
 * Pacific day when the phone cannot name its zone. */
export function localToday(now = Date.now()): string {
  if (!phoneZone()) return pacificToday(now);
  const n = new Date(now);
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

/* The later of the phone's day and the Pacific day: where a chart of rows
 * filed in many zones ends, so a row already on tomorrow somewhere is drawn. */
export function latestToday(now = Date.now()): string {
  const a = localToday(now);
  const b = pacificToday(now);
  return a > b ? a : b;
}
