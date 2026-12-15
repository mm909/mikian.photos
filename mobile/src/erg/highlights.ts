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
 * fastest pace"). Only the highlights above that are the best of ALL the rower's rows ("yet"):
 * fastest at this distance, most meters in a week, longest row. Nothing else is read: a row's
 * fastest 500 or its watts are not kept for the rows behind it, so they have nothing to beat.
 * Each carries the figure now, the figure it beat and the gain, set out for the badge. */
export type Best = { kind: "fastest" | "week" | "longest"; what: string; now: string; was: string; gain: string };
export function bestsOf(id: string, history: HistRow[] | null | undefined): Best[] {
  const me = history?.find((r) => r.id === id);
  if (!me || !(me.m > 0) || !(me.s > 0)) return [];
  const out: Best[] = [];
  for (const h of highlightFacts(id, history, "Your")) {
    if (h.kind === "negative" || !h.rule?.yet) continue;
    if (h.kind === "fastest") {
      /* The old best's pace over this row's meters: the same distance, within a percent. */
      const was = (h.rule.v * me.m) / 500;
      const gain = was - me.s;
      if (gain <= 0) continue;
      out.push({ kind: "fastest", what: h.name, now: fmtClock(me.s), was: fmtClock(was), gain: `${gain.toFixed(1)} s faster` });
    } else if (h.kind === "week") {
      const gain = h.me.v - h.rule.v;
      if (gain <= 0) continue;
      out.push({ kind: "week", what: "Meters in a week", now: `${fmtInt(h.me.v)} m`, was: `${fmtInt(h.rule.v)} m`, gain: `+${fmtInt(gain)} m` });
    } else {
      const gain = h.me.v - h.rule.v;
      if (gain <= 0) continue;
      out.push({ kind: "longest", what: "Longest row", now: `${fmtInt(h.me.v)} m`, was: `${fmtInt(h.rule.v)} m`, gain: `+${fmtInt(gain)} m` });
    }
  }
  return out;
}
