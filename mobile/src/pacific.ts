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
