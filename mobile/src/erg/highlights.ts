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
 * row is read as of its own day. Checked by scripts/coach-check.ts. */
import { addDays, shortDate } from "../planner";
import { fmtInt } from "../theme";

/* One of the rower's rows: its id, its day ("2026-11-28"), meters,
 * seconds, and when it was logged (ms), to order two on one day. */
export type HistRow = { id: string; day: string; m: number; s: number; at: number };

/* Within a percent, or ten meters (pm5/analysis.ts sameDistance). */
const same = (a: number, b: number) => Math.abs(a - b) <= Math.max(10, a * 0.01);
const NAMES: [number, string][] = [
  [1000, "1K"],
  [2000, "2K"],
  [5000, "5K"],
  [6000, "6K"],
  [10_000, "10K"],
  [21_097, "half marathon"],
  [42_195, "marathon"],
];
const distName = (m: number) => NAMES.find(([d]) => same(d, m))?.[1] ?? `${fmtInt(m)} m`;

/* `who` is "Your" or "Abe's". `negative`: the row's halves came in as a
 * negative split (the analysis). */
export function highlightsOf(id: string, history: HistRow[] | null | undefined, who: string, negative = false): string[] {
  const out: string[] = [];
  const me = history?.find((r) => r.id === id);
  if (me && me.m > 0 && me.s > 0 && history) {
    const before = (r: HistRow) => r.id !== id && (r.day < me.day || (r.day === me.day && r.at < me.at));
    const prev = history.filter((r) => before(r) && r.m > 0 && r.s > 0).sort((a, b) => (a.day === b.day ? a.at - b.at : a.day < b.day ? -1 : 1));
    const pace = (r: HistRow) => r.s / r.m;

    /* FASTEST AT THIS DISTANCE: yet, this month, or since the last one quicker. */
    const alike = prev.filter((r) => same(me.m, r.m));
    if (alike.length) {
      const name = distName(me.m);
      const month = alike.filter((r) => r.day.slice(0, 7) === me.day.slice(0, 7));
      let last = -1;
      for (let i = 0; i < alike.length; i++) if (pace(alike[i]) <= pace(me)) last = i;
      if (last < 0) out.push(`${who} fastest ${name} yet.`);
      else if (month.length && month.every((r) => pace(r) > pace(me))) out.push(`${who} fastest ${name} this month.`);
      else if (alike.length - 1 - last >= 2) out.push(`${who} fastest ${name} since ${shortDate(alike[last].day)}.`);
    }

    /* MOST METERS IN A WEEK: the seven days ending on this row's, against
     * every seven days that ended before it, with two weeks rowed at least. */
    if (prev.length && prev[0].day <= addDays(me.day, -13)) {
      const sum = (end: string, rows: HistRow[]) => rows.reduce((n, r) => (r.day > addDays(end, -7) && r.day <= end ? n + r.m : n), 0);
      const now = sum(me.day, [...prev, me]);
      let beat: string | null = null;
      for (let d = addDays(me.day, -1); d >= prev[0].day; d = addDays(d, -1))
        if (sum(d, prev) >= now) {
          beat = d;
          break;
        }
      if (!beat) out.push(`${who} most meters in a week.`);
      else if (beat <= addDays(me.day, -14)) out.push(`${who} most meters in a week since ${shortDate(beat)}.`);
    }

    /* LONGEST ROW: yet, or since the last one as long, three rows back at least. */
    if (prev.length >= 3) {
      let last = -1;
      for (let i = 0; i < prev.length; i++) if (prev[i].m >= me.m) last = i;
      if (last < 0) out.push(`${who} longest row yet.`);
      else if (prev.length - 1 - last >= 3) out.push(`${who} longest row since ${shortDate(prev[last].day)}.`);
    }
  }
  if (negative) out.push("A negative split.");
  return out.slice(0, 3);
}
