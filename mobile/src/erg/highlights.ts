/* HIGHLIGHTS, the few lines at the head of a row's read (Review.tsx), in
 * place of the rank and the pacing sentences (owner, 2026-11-28: "we want
 * to say something about how the row went, like a great row, you're
 * fastest in something time, or great row, you're more meters than you
 * have in the past week ... those generic analytic statements that Strava
 * would give").
 *
 * Three at most, and only the true ones, read off THAT ROWER'S OWN rows
 * (owner, the same day, of "7th fastest of the 7 5,000 meter pieces": "we
 * should be comparing it against his, not including mine"): the row route
 * sends them (`history`), as they stood when this row was logged, so an old
 * row is read as of its own day. Checked by scripts/coach-check.ts.
 *
 * EACH ONE IS A PICTURE (owner, 2026-11-29: "we need to not have words here
 * ... We need busy boxes and graphs ... that still tell a story"): a fact
 * carries what its chart needs, the weeks' meters with this week marked
 * and the week it beat as a rule, the past paces at the distance with this
 * one marked, the past lengths with this one marked. The line is kept for
 * a screen reader and the check script; the screen draws the chart.
 *
 * THE WEEK IS A CALENDAR (owner, 2026-11-30: "instead of a bar chart of
 * them grouped up in the week is like a calendar ... the amount rowed each
 * day and then the total for that week ... Probably just like the last
 * 4"): the fact carries the meters of each of the last 28 days (`days`,
 * oldest first, the last one this row's day), which the screen lays out as
 * four weeks of seven. */
import { addDays, shortDate } from "../planner";
import { fmtClock, fmtInt } from "../theme";

/* One of the rower's rows: its id, its day ("2026-11-28"), meters,
 * seconds, and when it was logged (ms), to order two on one day. */
export type HistRow = { id: string; day: string; m: number; s: number; at: number };

/* A point on a highlight's chart: the day, and the figure (seconds a 500
 * for a pace, meters for a length or a week). */
export type HiPoint = { day: string; v: number };
/* The rule a highlight is measured against: what it beat, and when. Null
 * when it is the best of all ("yet"): then the rule is the best before. */
export type HiRule = { day: string; v: number; yet: boolean };
export type Highlight =
  | { kind: "fastest"; line: string; tag: string; since: string; name: string; past: HiPoint[]; me: HiPoint; rule: HiRule | null }
  | { kind: "week"; line: string; tag: string; since: string; weeks: HiPoint[]; days: HiPoint[]; me: HiPoint; rule: HiRule | null }
  | { kind: "longest"; line: string; tag: string; since: string; past: HiPoint[]; me: HiPoint; rule: HiRule | null }
  | { kind: "negative"; line: string; tag: string; since: string };

/* Within a percent, or ten meters (pm5/analysis.ts sameDistance). */
const same = (a: number, b: number) => Math.abs(a - b) <= Math.max(10, a * 0.01);
const NAMES: [number, string][] = [
  [1000, "1K"],
  [2000, "2K"],
  [5000, "5K"],
  [10_000, "10K"],
  [21_097, "half marathon"],
  [42_195, "marathon"],
];
const distName = (m: number) => NAMES.find(([d]) => same(d, m))?.[1] ?? `${fmtInt(m)} m`;
/* How many bars a chart carries at most: the latest ones. */
const LAST = 16;

/* `who` is "Your" or "Abe's". `negative`: the row's halves came in as a
 * negative split (the analysis). */
export function highlightsOf(id: string, history: HistRow[] | null | undefined, who: string, negative = false): string[] {
  return highlightFacts(id, history, who, negative).map((h) => h.line);
}

export function highlightFacts(id: string, history: HistRow[] | null | undefined, who: string, negative = false): Highlight[] {
  const out: Highlight[] = [];
  const me = history?.find((r) => r.id === id);
  if (me && me.m > 0 && me.s > 0 && history) {
    const before = (r: HistRow) => r.id !== id && (r.day < me.day || (r.day === me.day && r.at < me.at));
    const prev = history.filter((r) => before(r) && r.m > 0 && r.s > 0).sort((a, b) => (a.day === b.day ? a.at - b.at : a.day < b.day ? -1 : 1));
    /* Seconds a 500. */
    const pace = (r: HistRow) => (r.s / r.m) * 500;

    /* FASTEST AT THIS DISTANCE: yet, this month, or since the last one quicker. */
    const alike = prev.filter((r) => same(me.m, r.m));
    if (alike.length) {
      const name = distName(me.m);
      const month = alike.filter((r) => r.day.slice(0, 7) === me.day.slice(0, 7));
      let last = -1;
      for (let i = 0; i < alike.length; i++) if (pace(alike[i]) <= pace(me)) last = i;
      const past = alike.slice(-LAST).map((r) => ({ day: r.day, v: pace(r) }));
      const mine = { day: me.day, v: pace(me) };
      const tag = `Fastest ${name}`;
      if (last < 0) {
        const best = alike.reduce((b, r) => (pace(r) < pace(b) ? r : b), alike[0]);
        out.push({ kind: "fastest", line: `${who} fastest ${name} yet.`, tag, since: "Yet", name, past, me: mine, rule: { day: best.day, v: pace(best), yet: true } });
      } else if (month.length && month.every((r) => pace(r) > pace(me))) {
        const best = month.reduce((b, r) => (pace(r) < pace(b) ? r : b), month[0]);
        out.push({ kind: "fastest", line: `${who} fastest ${name} this month.`, tag, since: "This month", name, past, me: mine, rule: { day: best.day, v: pace(best), yet: false } });
      } else if (alike.length - 1 - last >= 2) {
        out.push({ kind: "fastest", line: `${who} fastest ${name} since ${shortDate(alike[last].day)}.`, tag, since: `Since ${shortDate(alike[last].day)}`, name, past, me: mine, rule: { day: alike[last].day, v: pace(alike[last]), yet: false } });
      }
    }

    /* MOST METERS IN A WEEK: the seven days ending on this row's, against
     * every seven days that ended before it, with two weeks rowed at least. */
    if (prev.length && prev[0].day <= addDays(me.day, -13)) {
      const sum = (end: string, rows: HistRow[]) => rows.reduce((n, r) => (r.day > addDays(end, -7) && r.day <= end ? n + r.m : n), 0);
      const now = sum(me.day, [...prev, me]);
      let beat: string | null = null;
      let best: HiPoint | null = null;
      for (let d = addDays(me.day, -1); d >= prev[0].day; d = addDays(d, -1)) {
        const v = sum(d, prev);
        if (!best || v > best.v) best = { day: d, v };
        if (v >= now) {
          beat = d;
          break;
        }
      }
      /* The bars: the seven days ending on this row's day, and each seven
       * before them, back to the first row (the latest LAST of them). */
      const weeks: HiPoint[] = [];
      for (let end = me.day; end >= prev[0].day && weeks.length < LAST; end = addDays(end, -7)) weeks.unshift({ day: end, v: sum(end, [...prev, me]) });
      const mine = { day: me.day, v: now };
      const tag = "Meters in a week";
      /* The last 28 days, a figure a day, for the calendar. */
      const perDay = new Map<string, number>();
      for (const r of [...prev, me]) perDay.set(r.day, (perDay.get(r.day) ?? 0) + r.m);
      const days: HiPoint[] = [];
      for (let i = 27; i >= 0; i--) {
        const day = addDays(me.day, -i);
        days.push({ day, v: perDay.get(day) ?? 0 });
      }
      if (!beat) out.push({ kind: "week", line: `${who} most meters in a week.`, tag, since: "Most yet", weeks, days, me: mine, rule: best ? { ...best, yet: true } : null });
      else if (beat <= addDays(me.day, -14)) out.push({ kind: "week", line: `${who} most meters in a week since ${shortDate(beat)}.`, tag, since: `Most since ${shortDate(beat)}`, weeks, days, me: mine, rule: { day: beat, v: sum(beat, prev), yet: false } });
    }

    /* LONGEST ROW: yet, or since the last one as long, three rows back at least. */
    if (prev.length >= 3) {
      let last = -1;
      for (let i = 0; i < prev.length; i++) if (prev[i].m >= me.m) last = i;
      const past = prev.slice(-LAST).map((r) => ({ day: r.day, v: r.m }));
      const mine = { day: me.day, v: me.m };
      const tag = "Longest row";
      if (last < 0) {
        const best = prev.reduce((b, r) => (r.m > b.m ? r : b), prev[0]);
        out.push({ kind: "longest", line: `${who} longest row yet.`, tag, since: "Yet", past, me: mine, rule: { day: best.day, v: best.m, yet: true } });
      } else if (prev.length - 1 - last >= 3) out.push({ kind: "longest", line: `${who} longest row since ${shortDate(prev[last].day)}.`, tag, since: `Since ${shortDate(prev[last].day)}`, past, me: mine, rule: { day: prev[last].day, v: prev[last].m, yet: false } });
    }
  }
  if (negative) out.push({ kind: "negative", line: "A negative split.", tag: "Negative split", since: "Second half quicker" });
  return out.slice(0, 3);
}

/* NEW BESTS, called out at the head of the page a row lands on (owner, 2026-12-15: "we need to
 * call out Bests a little more. It needs to be a little more obvious. It needs to feel cool when
 * you get a new best pace ... instead of ... text, we should have an indicator, that you rode your
 * fastest pace").
 *
 * ONLY THE BESTS THE RECORDS PAGE KEEPS (owner, 2026-12-15: "New best meters in a week. We're not
 * tracking meters in a week. Like, we don't have a leaderboard for that. So let's keep it with just
 * biggest day, longest row, 5K, 10K"): the four of a rower's bests page (Profile.tsx BESTS), read
 * the way that page reads them, so the stamp and the list it opens agree. Fastest 5K and 10K: a row
 * within 50 m of the distance, ranked by its pace. Longest row: the most meters in one row. Biggest
 * day: the most meters in one day, this row's day counting every row on it. Each is called only
 * when it beats every row before it (three rows at least for longest and biggest day, so a rower's
 * first rows are not all bests), and carries the figure now, the one it beat and the gain. `key`
 * is the bests page's own key, for the press that opens it. */
export type BestKey = "fastest5000" | "fastest10000" | "longest" | "bigday";
export type Best = { key: BestKey; what: string; now: string; was: string; gain: string };
const AT: { key: BestKey; at: number; what: string }[] = [
  { key: "fastest5000", at: 5000, what: "5K" },
  { key: "fastest10000", at: 10_000, what: "10K" },
];
export function bestsOf(id: string, history: HistRow[] | null | undefined): Best[] {
  const me = history?.find((r) => r.id === id);
  if (!me || !history || !(me.m > 0) || !(me.s > 0)) return [];
  const prev = history.filter((r) => r.id !== id && r.m > 0 && (r.day < me.day || (r.day === me.day && r.at < me.at)));
  const out: Best[] = [];

  /* FASTEST 5K, 10K: the best pace before at the distance, over this row's meters. */
  for (const d of AT) {
    if (Math.abs(me.m - d.at) > 50) continue;
    const alike = prev.filter((r) => r.s > 0 && Math.abs(r.m - d.at) <= 50);
    if (!alike.length) continue;
    const pace = (r: HistRow) => r.s / r.m;
    const best = alike.reduce((b, r) => (pace(r) < pace(b) ? r : b), alike[0]);
    const was = pace(best) * me.m;
    const gain = was - me.s;
    if (gain <= 0) continue;
    out.push({ key: d.key, what: d.what, now: fmtClock(me.s), was: fmtClock(was), gain: `${gain.toFixed(1)} s faster` });
  }

  if (prev.length >= 3) {
    /* LONGEST ROW. */
    const long = Math.max(...prev.map((r) => r.m));
    if (me.m > long) out.push({ key: "longest", what: "Longest row", now: `${fmtInt(me.m)} m`, was: `${fmtInt(long)} m`, gain: `+${fmtInt(me.m - long)} m` });

    /* BIGGEST DAY: this row's day with it, against every day before (this day before it included). */
    const days = new Map<string, number>();
    for (const r of prev) days.set(r.day, (days.get(r.day) ?? 0) + r.m);
    const big = Math.max(...days.values());
    const now = (days.get(me.day) ?? 0) + me.m;
    /* A day of one row that is the longest row says the same twice: the longest row says it. */
    const same = now === me.m && out.some((b) => b.key === "longest");
    if (now > big && !same) out.push({ key: "bigday", what: "Biggest day", now: `${fmtInt(now)} m`, was: `${fmtInt(big)} m`, gain: `+${fmtInt(now - big)} m` });
  }
  return out;
}
