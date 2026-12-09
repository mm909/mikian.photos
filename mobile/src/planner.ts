/* THE PLANNER, as arithmetic (owner, 2026-11-28, Settings → Utilities;
 * the page is screens/Planner.tsx). His words:
 *
 *   "a certain number of meters by a given day ... I want to do 200,000
 *   meters between this time and this time ... we need to consider like the
 *   start time and end time for the date range ... the holiday challenge
 *   goes from Thanksgiving to Christmas Eve, so it's not just the month."
 *
 *   "we want to let users put in their own numbers, like, well, it says 10K
 *   on Saturday, but I'm actually going to do a 5, or turn off a day
 *   altogether."
 *
 *   "we want to recommend nice spacing ... I know that I'm only going to row
 *   in 5K increments ... 200K ... I'm not going to row like 6,000 meters.
 *   Instead, I'm going to have 2 days at 5K and 1 day at 10K. So ... assign
 *   meters in increments of X meters ... Or we could say split evenly."
 *
 * The site's plan (src/app/row100k/plan/planMath.ts) is one month and days
 * on or off; this one is any run of days, a number of the rower's own on a
 * day, and the spread in steps. Pure functions over "YYYY-MM-DD" strings,
 * no React and no clock.
 *
 * The rule: what the rower rowed in the range counts first; a day with a
 * number of their own holds that number; what is still left is spread over
 * the days still to come that are neither off nor their own. Every change
 * spreads again by itself. Today, once rowed, is done (afterToday). */

export const DEFAULT_GOAL = 100_000;
export const DEFAULT_STEP = 5_000;
export const PLAN_V = 2;

/* WHERE THE DATES CAME FROM (owner, 2026-12-09: "if I select the holiday
 * challenge, then these dates are already set, right?"; "I want to set a
 * goal for number of meters in like a week or something, like in my own
 * time frame"). A chip sets the dates once, as it is chosen, and they stay
 * put after: a plan for November does not slide into December. Stepping a
 * date makes the range the rower's own. */
export type RangeKind = "month" | "holiday" | "week" | "own";

export type MPlan = {
  v: number;
  /* Which plan in the book (several plans, one at work; see Book). */
  id: string;
  range: RangeKind;
  goal: number;
  /* The first and last day of the range, both rowed. */
  from: string;
  to: string;
  /* The target average split for the whole range, as typed ("2:00");
   * "" for none. */
  pace: string;
  /* 0 splits evenly; otherwise every planned day is a whole number of
   * these meters. */
  step: number;
  /* The days with a number of the rower's own. */
  set: Record<string, number>;
  /* The days turned off. */
  off: string[];
};

/* A day of the rower's own rows: all the meters, and the seconds and meters
 * of the timed rows among them (api/row100k/app/plan). */
export type Rowed = { m: number; s: number; tm: number };

export type PlanDay = {
  day: string;
  /* Gone, the one it is, or still to come. */
  when: "past" | "today" | "next";
  rowed: number;
  /* What the plan has for the day; 0 for a day off or a day gone. */
  plan: number;
  off: boolean;
  own: boolean;
};

/* ------------------------------------------------------------- the days */

const ms = (d: string) => Date.parse(d + "T00:00:00Z");
const key = (t: number) => new Date(t).toISOString().slice(0, 10);

export const isDay = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(ms(d)) && key(ms(d)) === d;
export const addDays = (d: string, n: number) => key(ms(d) + n * 86_400_000);
/* 0 is Sunday. */
export const dow = (d: string) => new Date(ms(d)).getUTCDay();

export function daysIn(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
}

/* The day on this phone's clock. The site's answer (Pacific) wins when it
 * is in. */
export function phoneToday(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

export function monthOf(today: string): [string, string] {
  const first = today.slice(0, 8) + "01";
  const [y, m] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
  return [first, addDays(key(Date.UTC(y, m, 1)), -1)];
}

/* THE HOLIDAY CHALLENGE: Thanksgiving (the fourth Thursday of November)
 * through Christmas Eve; this year's, or next year's once it is over. In
 * 2026, Nov 26 – Dec 24. */
export function holidayOf(today: string): [string, string] {
  let y = Number(today.slice(0, 4));
  if (today > `${y}-12-24`) y += 1;
  const nov1 = `${y}-11-01`;
  const firstThu = addDays(nov1, (4 - dow(nov1) + 7) % 7);
  return [addDays(firstThu, 21), `${y}-12-24`];
}

/* SEVEN DAYS from today, today the first of them. */
export const weekOf = (today: string): [string, string] => [today, addDays(today, 6)];

export function rangeOf(kind: Exclude<RangeKind, "own">, today: string): [string, string] {
  return kind === "holiday" ? holidayOf(today) : kind === "week" ? weekOf(today) : monthOf(today);
}

/* ------------------------------------------------------------ the spread */

/* `total` in `n` whole-meter parts that add back up to it. */
export function evenSplit(total: number, n: number): number[] {
  if (n <= 0) return [];
  const t = Math.max(0, Math.round(total));
  const base = Math.floor(t / n);
  const extra = t - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

/* `total` in whole steps over `n` days, rounded UP to a step (a 5K rower
 * does not row 6,000 m): every day gets the same number of steps, and the
 * steps over are spaced through the days, not stacked at the front. 20K in
 * 5Ks over three days is 5K, 10K, 5K; 20K over ten days is 5K on four of
 * them, every two or three days. */
export function stepSplit(total: number, n: number, step: number): number[] {
  if (n <= 0) return [];
  if (!(step > 0)) return evenSplit(total, n);
  const k = Math.ceil(Math.max(0, Math.round(total)) / step);
  const base = Math.floor(k / n);
  const extra = k - base * n;
  const out = Array.from({ length: n }, () => base);
  for (let j = 0; j < extra; j++) out[Math.floor(((j + 0.5) * n) / extra)] += 1;
  return out.map((c) => c * step);
}

export type Laid = {
  days: PlanDay[];
  rowed: number;
  /* The goal less what is rowed. */
  left: number;
  /* What the days to come add up to: `left`, or more when the steps
   * round up, or less when no day is open to take the rest. */
  planned: number;
  /* Days to come that the spread could use. */
  open: number;
};

/* The days in `days` laid out for `total`: a day with a number of the
 * rower's own holds it, an off day has none, the rest share what is left. */
function spreadOver(plan: MPlan, days: string[], total: number, off: Set<string>): Record<string, number> {
  const own = days.filter((d) => !off.has(d) && plan.set[d] !== undefined);
  const free = days.filter((d) => !off.has(d) && plan.set[d] === undefined);
  const ownSum = own.reduce((s, d) => s + plan.set[d], 0);
  const parts = stepSplit(Math.max(0, total - ownSum), free.length, plan.step);
  const out: Record<string, number> = {};
  own.forEach((d) => (out[d] = plan.set[d]));
  free.forEach((d, i) => (out[d] = parts[i]));
  return out;
}

/* TODAY, ONCE ROWED, IS DONE (owner, 2026-11-28: "If I did 10K today, then
 * I probably don't have to do a 10K tomorrow, and I could wait another day,
 * maybe ... You'll have to tell me"). Today's meters count, today leaves
 * the spread, and the days after it share what is left. Split evenly, they
 * share it evenly. In steps, the days after keep the steps they had this
 * morning, and a surplus comes off the SOONEST HEAVY DAYS FIRST: a whole
 * step at a time off the biggest day to come, the nearest of them when they
 * tie, until the steps just cover what is left; so 10K rowed on a 5K day
 * takes the 5K off the next day that had one, and that day rests. Short of
 * today's plan, what is left is spread again over the days after. */
function afterToday(plan: MPlan, later: string[], left: number, morning: Record<string, number>, off: Set<string>): Record<string, number> {
  const out = spreadOver(plan, later, left, off);
  if (!(plan.step > 0)) return out;
  const free = later.filter((d) => !off.has(d) && plan.set[d] === undefined);
  const ownSum = later.filter((d) => !off.has(d) && plan.set[d] !== undefined).reduce((s, d) => s + plan.set[d], 0);
  const need = Math.ceil(Math.max(0, left - ownSum) / plan.step);
  const steps = free.map((d) => Math.round((morning[d] ?? 0) / plan.step));
  let have = steps.reduce((s, c) => s + c, 0);
  if (have < need) return out;
  while (have > need) {
    let at = 0;
    for (let i = 1; i < steps.length; i++) if (steps[i] > steps[at]) at = i;
    steps[at] -= 1;
    have -= 1;
  }
  free.forEach((d, i) => (out[d] = steps[i] * plan.step));
  return out;
}

export function layOut(plan: MPlan, today: string, rowed: Record<string, Rowed>): Laid {
  const all = daysIn(plan.from, plan.to);
  const off = new Set(plan.off);
  let done = 0;
  for (const d of all) done += rowed[d]?.m ?? 0;
  const goal = Math.round(plan.goal);
  const left = Math.max(0, goal - done);
  const ahead = all.filter((d) => d >= today);
  const rowedToday = ahead[0] === today ? (rowed[today]?.m ?? 0) : 0;
  /* The plan as the day began: today still in it, its meters not yet in.
   * AHEAD OF THE PLAN, THE NEAREST DAYS GET LIGHTER (owner, 2026-11-30: "I
   * rowed 20,000 meters extra over the last 2 days ... you rowed more, so
   * you actually don't have to row 10,000 tomorrow. You only have to row
   * 5,000"). The days to come start from the plan as it was made, every
   * day of the range sharing the whole goal, and what the rower is ahead
   * by comes off the soonest heavy days a step at a time, as today's own
   * surplus does (afterToday). Behind it, they share what is left again. */
  const made = spreadOver(plan, all, goal, off);
  const morning = afterToday(plan, ahead, Math.max(0, goal - (done - rowedToday)), made, off);
  const spread = rowedToday > 0 ? afterToday(plan, ahead.slice(1), left, morning, off) : morning;
  const days = all.map<PlanDay>((d) => {
    const when = d < today ? "past" : d === today ? "today" : "next";
    const isOff = when !== "past" && off.has(d);
    const isOwn = when !== "past" && !isOff && plan.set[d] !== undefined;
    const doneToday = when === "today" && rowedToday > 0;
    return { day: d, when, rowed: rowed[d]?.m ?? 0, plan: when === "past" || isOff || doneToday ? 0 : (spread[d] ?? 0), off: isOff, own: isOwn };
  });
  const open = ahead.filter((d) => !(d === today && rowedToday > 0) && !off.has(d) && plan.set[d] === undefined).length;
  return { days, rowed: done, left, planned: days.reduce((s, d) => s + d.plan, 0), open };
}

/* --------------------------------------------------------- the pace */

/* "1:59.9" or "2:05" into seconds per 500 m; null for anything else. */
export function parseSplit(v: string): number | null {
  const m = /^\s*(\d{1,2}):(\d{2})(?:\.(\d))?\s*$/.exec(v);
  if (!m || Number(m[2]) > 59) return null;
  const s = Number(m[1]) * 60 + Number(m[2]) + (m[3] ? Number(m[3]) / 10 : 0);
  return s > 0 ? s : null;
}

/* 40:00 for 2,400 s; 1:05:00 over the hour. */
export function hms(sec: number): string {
  const t = Math.round(sec);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function splitClock(s: number): string {
  const t = Math.round(s * 10);
  return `${Math.floor(t / 600)}:${String(Math.floor((t % 600) / 10)).padStart(2, "0")}.${t % 10}`;
}

/* THE PACE FOR THE REST (the site's requiredSplit): the split the meters
 * still to row must average for the whole goal to average `goal` per
 * 500 m, given the timed rows so far. Untimed meters are left out of both
 * sides. Null with nothing left, or nothing timed yet (then the rest is the
 * goal split itself). */
export function restSplit(goalM: number, split: number, rowed: Record<string, Rowed>, from: string, to: string): number | null {
  let m = 0;
  let s = 0;
  let tm = 0;
  for (const d of daysIn(from, to)) {
    m += rowed[d]?.m ?? 0;
    s += rowed[d]?.s ?? 0;
    tm += rowed[d]?.tm ?? 0;
  }
  if (!(tm > 0)) return null;
  const target = goalM - (m - tm);
  const left = target - tm;
  if (left <= 0) return null;
  return ((target / 500) * split - s) / (left / 500);
}

/* ------------------------------------------------------- what is typed */

/* "200000", "200,000", "200k", "7.5k". */
export function parseMeters(text: string): number | null {
  const t = text.trim().replace(/,/g, "").toLowerCase();
  if (t === "") return null;
  const k = /^(\d+(?:\.\d+)?)\s*k$/.exec(t);
  if (k) return Math.round(Number(k[1]) * 1000);
  return /^\d+$/.test(t) ? Number(t) : null;
}

/* "11/26/2026" into "2026-11-26". */
export function parseDate(text: string): string | null {
  const b = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(text);
  if (!b) return null;
  const d = `${b[3]}-${b[1].padStart(2, "0")}-${b[2].padStart(2, "0")}`;
  return isDay(d) ? d : null;
}
export const showDate = (d: string) => `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}`;

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const shortDate = (d: string) => `${MON[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
export const longDate = (d: string) => `${DOW[dow(d)]} · ${shortDate(d)}`;

/* "10K", "7.5K", "800": what fits in a calendar square. */
export function fmtK(m: number): string {
  if (m < 1000) return String(Math.round(m));
  const k = Math.round(m / 100) / 10;
  return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
}

/* A target split typed as digits on the number pad, put in its places from
 * the right (as the log-by-hand time is, screens/RowScreen.tsx): "200" is
 * 2:00, "15" is 0:15 until the next digit. Three digits at most. */
export const SPLIT_DIGITS = 3;
export const splitOfDigits = (d: string) => (d.length <= 2 ? d : `${d.slice(0, -2)}:${d.slice(-2)}`);
export const digitsOfSplit = (v: string) => v.split(".")[0].replace(/\D/g, "").replace(/^0+/, "").slice(0, SPLIT_DIGITS);

/* --------------------------------------------------------- kept */

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function freshPlan(today: string): MPlan {
  const [from, to] = monthOf(today);
  return { v: PLAN_V, id: newId(), range: "month", goal: DEFAULT_GOAL, from, to, pace: "", step: 0, set: {}, off: [] };
}

/* A plan kept before the range was kept (v1): what its dates match. */
function guessRange(from: string, to: string, today: string): RangeKind {
  const [hf, ht] = holidayOf(today);
  if (from === hf && to === ht) return "holiday";
  if (from.slice(8) === "01" && to === monthOf(from)[1]) return "month";
  return "own";
}

/* A saved plan, read back: anything unreadable is a fresh one, and a
 * number or an off day outside the range is dropped. */
export function revive(raw: string | null, today: string): MPlan {
  if (!raw) return freshPlan(today);
  try {
    return reviveOne(JSON.parse(raw), today);
  } catch {
    return freshPlan(today);
  }
}

const KINDS: RangeKind[] = ["month", "holiday", "week", "own"];

function reviveOne(raw: unknown, today: string): MPlan {
  const fresh = freshPlan(today);
  if (!raw || typeof raw !== "object") return fresh;
  const p = raw as Partial<MPlan>;
  const from = isDay(p.from) ? p.from : fresh.from;
  const to = isDay(p.to) && p.to >= from ? p.to : from > fresh.to ? from : fresh.to;
  return inRange({
    v: PLAN_V,
    id: typeof p.id === "string" && p.id ? p.id.slice(0, 24) : fresh.id,
    range: KINDS.includes(p.range as RangeKind) ? (p.range as RangeKind) : guessRange(from, to, today),
    goal: typeof p.goal === "number" && p.goal > 0 ? Math.round(p.goal) : DEFAULT_GOAL,
    from,
    to,
    pace: typeof p.pace === "string" ? p.pace : "",
    step: typeof p.step === "number" && p.step > 0 ? Math.round(p.step) : 0,
    set: p.set && typeof p.set === "object" ? Object.fromEntries(Object.entries(p.set).filter(([d, m]) => isDay(d) && typeof m === "number" && m >= 0).map(([d, m]) => [d, Math.round(m as number)])) : {},
    off: Array.isArray(p.off) ? p.off.filter(isDay) : [],
  });
}

/* MORE THAN ONE PLAN (owner, 2026-12-09: "What if I have a couple of
 * different plans?"): a book of them, one at work. Kept in the same one
 * RowSetting row the single plan was (api/row100k/app/plan), so no new
 * table: the plan at work sits at the top of what is kept, as a v1 plan
 * did, and the book beside it under `book`. A build from before, and the
 * review (screens/Review.tsx), read the plan at work and nothing else; a v1
 * plan read here is a book of one. */
export const MAX_PLANS = 8;
export type Book = { active: string; plans: MPlan[] };

export function reviveBook(raw: unknown, today: string): Book {
  const b = raw && typeof raw === "object" ? (raw as { book?: { active?: unknown; plans?: unknown } }).book : undefined;
  if (b && Array.isArray(b.plans) && b.plans.length) {
    const seen = new Set<string>();
    const plans: MPlan[] = [];
    for (const r of b.plans.slice(0, MAX_PLANS)) {
      const p = reviveOne(r, today);
      if (seen.has(p.id)) p.id = newId();
      seen.add(p.id);
      plans.push(p);
    }
    const active = typeof b.active === "string" && seen.has(b.active) ? b.active : plans[0].id;
    return { active, plans };
  }
  const one = raw ? reviveOne(raw, today) : freshPlan(today);
  return { active: one.id, plans: [one] };
}

export const activeOf = (book: Book): MPlan => book.plans.find((p) => p.id === book.active) ?? book.plans[0];

/* What is sent to be kept: the plan at work on top, the book beside it. */
export const keepBook = (book: Book) => ({ ...activeOf(book), book });

const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/* A plan's name, never typed: its goal and its range. "100K · December",
 * "200K · Holiday Challenge", "35K · Dec 9 – Dec 15". */
export function planName(p: MPlan): string {
  const span = p.range === "holiday" ? "Holiday Challenge" : p.range === "month" ? MONTH[Number(p.from.slice(5, 7)) - 1] : `${shortDate(p.from)} – ${shortDate(p.to)}`;
  return `${fmtK(p.goal)} · ${span}`;
}

/* A new range keeps the rower's own days that are still in it. */
export function inRange(plan: MPlan): MPlan {
  const within = (d: string) => d >= plan.from && d <= plan.to;
  return { ...plan, set: Object.fromEntries(Object.entries(plan.set).filter(([d]) => within(d))), off: plan.off.filter(within).sort() };
}

/* A day's own number, or the day off, or back to the plan. */
export function setDay(plan: MPlan, day: string, m: number | "off" | null): MPlan {
  const set = { ...plan.set };
  delete set[day];
  const off = plan.off.filter((d) => d !== day);
  if (m === "off") return { ...plan, set, off: [...off, day].sort() };
  if (typeof m === "number") set[day] = Math.max(0, Math.round(m));
  return { ...plan, set, off };
}
