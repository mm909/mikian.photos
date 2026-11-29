/* COACHING, the words under a row (Review.tsx), kept out of the screen so
 * a script can read them with no phone: `npx tsx scripts/coach-check.ts`.
 *
 * WHAT TO DO NEXT ROW, at most three things (owner, 2026-11-28: "Let's
 * limit coaching to 3 things. 4 is too many"; what is going well counts
 * toward the three), each read off this row's own
 * numbers and nothing else: how it was paced, what the rate and the length
 * did, where the work per stroke peaked (a piece whose strongest strokes
 * come a thousand meters in wanted a warm-up: owner, 2026-11-21, "I reach
 * a peak work per stroke at like 110 strokes in. So maybe I should warm up
 * for 1,000 before doing a fast 5K"), and where the push peaks against
 * everybody's.
 *
 * EVERY CUE IS FOR A GOAL (owner, 2026-11-23: "if you want a faster time,
 * or if you want to be more consistent ... then here are the things that
 * you can do"). `goal` is what the cue is for, said first.
 *
 * A SPLIT TO HOLD IS A WHOLE SECOND, AND NEVER THE ONE THEY HELD (owner,
 * 2026-11-28: "you rowed at a 1:57.1, but pieces that are usually longer
 * than that are usually held about 1.3 seconds slower. Maybe you should
 * hold a 1:58"; "we shouldn't say we recommend you holding a 1:57 when they
 * held a 1:57"): `fmtHold` (pm5/analysis.ts). What they did keeps its
 * tenths. A rate to hold is a whole number.
 *
 * WHAT IS GOING WELL IS SAID SO (owner, 2026-11-28: "you are really good at
 * holding a steady pace ... Your force curve is really good ... instead of
 * percentiles ... You're really good at pacing. The way to get faster isn't
 * to work on pacing. It's instead to work on just raw speed"): a strong
 * measure gets a WORKING cue that says it plainly and points at what to
 * work on instead. No scores or percentiles in the words; the scores are on
 * the screen. */
import { fmtGap, fmtHold, fmtSplit, type ErgAnalysis } from "../pm5/analysis";
import { meanOf, type Craft } from "../pm5/craft";
import { fmtPace } from "../pm5/pm5";
import { addDays, layOut, parseSplit, shortDate, type MPlan, type Rowed } from "../planner";
import { fmtInt } from "../theme";
import type { XY } from "./reviewGeom";

export type Cue = { goal: string; act: string; why: string };
/* The force curve of everybody, as Field.tsx serves it. */
export type CoachField = { peakPct: number; rowers: number };
export type MonthNow = { meters: number; goal: number; key: string; label: string };

const FASTER = "For a faster time";
const ONE_PACE = "To hold one pace";
const WORKING = "What's working";
/* A steady score this high is good pacing, said so (owner: "Steady pace 82
 * out of 100 ... you are really good at staying consistent"). */
export const STEADY_GOOD = 80;

const num = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const fig = (s: string) => (s === "—" ? "--" : s);
const split = (tenths: number | null | undefined) => fig(fmtSplit(tenths));
const paceFmt = (seconds: number) => fig(fmtPace(seconds));

/* TO ROW MORE METERS: the next distance up from this one, at the split a
 * rower usually holds for it. A distance twice as long is held about five
 * seconds a 500 slower (Paul's law). */
const LADDER = [1000, 2000, 3000, 5000, 6000, 8000, 10_000, 15_000, 21_097, 30_000, 42_195];
export function moreCue(a: ErgAnalysis): Cue | null {
  if (!(a.meters >= 500) || !num(a.avgPaceTenths) || a.avgPaceTenths <= 0) return null;
  const next = LADDER.find((d) => d >= a.meters * 1.15);
  if (!next) return null;
  const avg = a.avgPaceTenths;
  const slower = Math.round(50 * Math.log2(next / a.meters));
  const name = next === 21_097 ? "a half marathon" : next === 42_195 ? "a marathon" : `${fmtInt(next)} m`;
  return {
    goal: "To row more meters",
    act: `try ${name} at ${fmtHold(avg + slower, avg)}.`,
    why: `You rowed this one at ${split(avg)}. A piece that long is usually held about ${fmtGap(slower)} slower.`,
  };
}

/* TO HIT YOUR MONTH: on the viewer's own row only, the meters a day left to
 * the month's goal, and how long a day that is at this row's pace. */
export function monthCue(a: ErgAnalysis, m: MonthNow | null, now: Date = new Date()): Cue | null {
  if (!m || !(m.goal > 0)) return null;
  const left = m.goal - m.meters;
  if (left <= 0) return null;
  const [y, mo] = m.key.split("-").map(Number);
  if (!y || !mo) return null;
  if (now.getFullYear() !== y || now.getMonth() + 1 !== mo) return null;
  const daysLeft = new Date(y, mo, 0).getDate() - now.getDate() + 1;
  const perDay = Math.ceil(left / daysLeft / 100) * 100;
  const pace = num(a.avgPaceTenths) && a.avgPaceTenths > 0 ? a.avgPaceTenths : null;
  const mins = pace ? Math.max(1, Math.round(((perDay / 500) * pace) / 600)) : null;
  return {
    goal: "To hit your month",
    act: `row ${fmtInt(perDay)} m a day.`,
    why: `${fmtInt(left)} m to go in ${m.label}, ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left counting today.${mins ? ` About ${mins} minutes a day at this pace.` : ""}`,
  };
}

/* THE ROWER'S OWN PLAN (owner, 2026-11-28: "Coaching should also take into
 * account what their plan is. If they made a plan, it should say things
 * like, you've planned this ... Or to say, hey, you have 20,000 meters
 * tomorrow scheduled. Or ... in order to hit your goal, you need to be
 * doing this many meters a day"). The plan saved on the site (the Planner,
 * ../planner.ts), the rower's rows in its range by day, and the day it is
 * (Pacific, the site's). Today counts as rowed: what is left is spread from
 * tomorrow, by the Planner's own math. A plan that does not cover today
 * says nothing, and the month's cue stands. */
export type PlanNow = { plan: MPlan; today: string; days: Record<string, Rowed> };
const PLAN = "Your plan";
const wholeSplit = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function planCues(a: ErgAnalysis, p: PlanNow | null): Cue[] {
  if (!p || !(p.plan.goal > 0) || p.today < p.plan.from || p.today > p.plan.to) return [];
  const { plan, today, days } = p;
  const out: Cue[] = [];
  const by = `${fmtInt(plan.goal)} m by ${shortDate(plan.to)}`;
  const next = addDays(today, 1);
  /* Laid out from TODAY, as the Planner lays it (today's surplus comes off
   * the soonest heavy days), so "tomorrow" here is the Planner's tomorrow. */
  const laid = layOut(plan, today, days);
  if (laid.left <= 0) out.push({ goal: PLAN, act: `you've hit ${fmtInt(plan.goal)} m.`, why: `${fmtInt(laid.rowed)} m rowed since ${shortDate(plan.from)}.` });
  else if (next > plan.to) out.push({ goal: PLAN, act: `${fmtInt(laid.left)} m more today.`, why: `Today is the last day of ${by}.` });
  else {
    const on = laid.days.filter((d) => d.day > today && d.plan > 0);
    if (!on.length) out.push({ goal: PLAN, act: `${fmtInt(laid.left)} m still to go.`, why: `No day is left on for it before ${shortDate(plan.to)}.` });
    else {
      const first = on[0];
      const perDay = Math.ceil(laid.planned / on.length / 100) * 100;
      out.push({
        goal: PLAN,
        act: `${fmtInt(first.plan)} m ${first.day === next ? "tomorrow" : `on ${shortDate(first.day)}`}.`,
        why: `To hit ${by}: ${fmtInt(perDay)} m a day, ${on.length} ${on.length === 1 ? "day" : "days"} of rowing left.`,
      });
    }
  }
  /* The plan's split against this row's, in whole seconds: the plan's is
   * its own second (the quicker side of a typed tenth), the row's keeps
   * its tenths. */
  const goalS = parseSplit(plan.pace);
  const avg = num(a.avgPaceTenths) && a.avgPaceTenths > 0 ? a.avgPaceTenths : null;
  if (goalS && avg) {
    const target = Math.floor(goalS);
    const why = `Your plan's split is ${wholeSplit(target)}; this one was ${split(avg)}.`;
    const d = avg - goalS * 10;
    if (d >= 10) out.push({ goal: PLAN, act: `hold ${wholeSplit(target)} to keep to it.`, why });
    else if (d <= -10) out.push({ goal: PLAN, act: "this one beat its split.", why });
    else out.push({ goal: PLAN, act: "this one was on its split.", why });
  }
  return out;
}

export function coachOf(a: ErgAnalysis, c: SteadyCraft, work: XY[], metersAt: Map<number, number>, field: CoachField | null, month: MonthNow | null = null, plan: PlanNow | null = null, now?: Date): Cue[] {
  /* A plan that covers today speaks in place of the month. */
  const out: Cue[] = planCues(a, plan);
  const mc = out.length ? null : monthCue(a, month, now);
  if (mc) out.push(mc);
  const more = moreCue(a);
  if (more) out.push(more);
  const avg = num(a.avgPaceTenths) && a.avgPaceTenths > 0 ? a.avgPaceTenths : null;
  const steadyGood = steadyGoodOf(c);

  const h = a.halves;
  if (h) {
    if (h.level && c.steady !== null && !steadyGood)
      out.push({ goal: ONE_PACE, act: "keep the monitor on one number, stroke to stroke.", why: "The halves came in level, but the split wandered from stroke to stroke." });
    else if (h.level) out.push({ goal: WORKING, act: "you're really good at holding one pace.", why: "The halves came in level. The way to get faster isn't pacing, it's raw speed." });
    else if (h.negative) out.push({ goal: FASTER, act: `hold ${fmtHold(h.secondPaceTenths, avg ?? h.firstPaceTenths)} from the first stroke.`, why: `You opened at ${split(h.firstPaceTenths)} and came home at ${split(h.secondPaceTenths)}: the front half had room.` });
    else out.push({ goal: ONE_PACE, act: `open at ${fmtHold(avg ?? h.firstPaceTenths + h.deltaTenths / 2, avg ?? h.firstPaceTenths)} and hold it.`, why: `You went out at ${split(h.firstPaceTenths)} and came home at ${split(h.secondPaceTenths)}.` });
  } else if (steadyGood) {
    out.push({ goal: WORKING, act: "you're really good at holding one pace.", why: "The way to get faster isn't pacing, it's raw speed." });
  }

  /* WHAT TO DO IS WHAT THE ROWER CAN WORK FROM THE SEAT (owner,
   * 2026-11-28: "I can't really control how many meters a stroke I get at
   * the end ... Whereas my pace and my stroke rate is, and ... if I push
   * with my legs"): the cue names a split, a rate or the legs; meters a
   * stroke stays in the why, as what happened. */
  const r = a.rateTrend;
  const m = a.mpsTrend;
  if (r && m) {
    const dS = r.last - r.first;
    const dM = m.last - m.first;
    const r0 = Math.round(r.first);
    const r1 = Math.round(r.last);
    /* SAY WHAT HAPPENED, AND WHETHER IT WAS GOOD (owner, 2026-11-29, of
     * "push harder with legs when it bites": "What does ... 'when it bites'
     * mean?"): no jargon without help, and the cue names the trade. */
    if (dS >= 1 && dM <= -0.05) out.push({ goal: "For the same speed on less effort", act: `hold ${r0} strokes a minute, and when it gets hard push harder with the legs instead of rating up.`, why: `You rated up ${r0} to ${r1} as your stroke shortened ${m.first.toFixed(2)} m to ${m.last.toFixed(2)} m: the same speed for more effort.` });
    else if (dM <= -0.05) out.push({ goal: "To not fade at the end", act: "drive the legs harder in the last third.", why: `The stroke shortened ${m.first.toFixed(2)} m to ${m.last.toFixed(2)} m at much the same rate, so the split slipped.` });
    else if (dS <= -1 && dM >= 0) out.push({ goal: FASTER, act: `bring the rate back to ${r0} for the last third.`, why: `The rate came down ${r0} to ${r1} and the stroke held, so the length is there to rate up on.` });
    else out.push({ goal: WORKING, act: "you're really good at holding rate and length.", why: `For a faster time, the same stroke at ${Math.round(r.mean) + 1} strokes a minute.` });
  }

  if (work.length >= 30) {
    const top = work.reduce((b, p) => (p.y > b.y ? p : b), work[0]);
    const at = work.indexOf(top) / (work.length - 1);
    const open = meanOf(work.slice(0, Math.max(3, Math.round(work.length * 0.06))).map((p) => p.y));
    const dist = metersAt.get(top.x) ?? 0;
    const third = Math.floor(work.length / 3);
    const first = meanOf(work.slice(0, third).map((p) => p.y));
    const last = meanOf(work.slice(-third).map((p) => p.y));
    if (at >= 0.06 && at <= 0.6 && dist >= 300 && open > 0 && open < top.y * 0.96) {
      const warm = Math.max(500, Math.round(dist / 250) * 250);
      out.push({ goal: FASTER, act: `warm up for ${fmtInt(warm)} m before a fast one.`, why: `Work per stroke peaked about ${fmtInt(Math.round(dist / 50) * 50)} m in. Row that far easy first and the piece starts where this one peaked.` });
    } else if (first > 0 && last < first * 0.95) {
      out.push({ goal: "To not fade or burn out", act: "open a little lighter.", why: `Each stroke did ${Math.round((1 - last / first) * 100)}% less work in the last third than the first.` });
    }
  }

  if (a.force) {
    const p = a.force.peakPct;
    const late = field ? p - field.peakPct >= 5 : p > 50;
    const early = field ? field.peakPct - p >= 8 : p < 30;
    if (late) out.push({ goal: "For more speed from each stroke", act: "push with the legs before you pull.", why: `Your push peaks late in the drive${field ? `, later than the field's` : ""}. Squeeze the legs down off the catch with the arms still long.` });
    else if (early) out.push({ goal: "For more speed from each stroke", act: "hold the pressure on through the back.", why: `Your push peaks early and falls away${field ? `, earlier than the field's` : ""}. Keep pushing as the back opens.` });
    else out.push({ goal: WORKING, act: "your force curve is really good.", why: `${field ? "It peaks where the field's does" : "It peaks mid-drive, where it should"}. The speed is in a harder push, not a new shape.` });
  }

  if (c.same !== null && c.same < 70) out.push({ goal: "To be more consistent", act: "make every stroke the same stroke.", why: "The shape of the push kept changing. For the first 1,000 m think only of repeating the stroke before." });
  else if (c.same !== null && c.same >= 85) out.push({ goal: WORKING, act: "you're really good at repeating the stroke.", why: "Every push has the same shape. Put more into it." });

  /* Two things going well at most, the first two found (pacing leads),
   * and what to change comes before them when there are more than three. */
  let good = 0;
  const kept = out.filter((q) => q.goal !== WORKING || ++good <= 2);
  if (kept.length <= MAX_CUES) return kept;
  return [...kept.filter((q) => q.goal !== WORKING), ...kept.filter((q) => q.goal === WORKING)].slice(0, MAX_CUES);
}
export const MAX_CUES = 3;

/* GOOD PACING IS SAID ONLY WHEN THE FIELD AGREES (owner, 2026-11-28: "these
 * definitely have to correlate ... one definitely can't say you're less
 * steady on one and then more steady on the other"): a steady score of 80
 * is not "really good" on a row the split spread puts on the less steady
 * side of everyone (Field.tsx spreadStand). */
const steadyGoodOf = (c: SteadyCraft) => c.steady !== null && c.steady >= STEADY_GOOD && !c.lessSteady;
/* The row's craft, and whether the field put its split spread on the less
 * steady side. */
export type SteadyCraft = Craft & { lessSteady?: boolean };

/* THE WORDS UNDER RATE AND LENGTH: what happened, whether it was good, then
 * what to do (owner, 2026-11-21: "when we say rate climbed and stroke
 * dropped, then like let's maybe give a suggestion"; 2026-11-29: say WHAT
 * happened and whether it was good or bad, "you rated up as your stroke
 * shortened: the same speed for more effort"). Speed is rate times length,
 * so each pair of moves has one plain verdict. */
export function rateWords(a: ErgAnalysis): string | null {
  if (!a.rateTrend || !a.mpsTrend) return null;
  const dSpm = a.rateTrend.last - a.rateTrend.first;
  const dMps = a.mpsTrend.last - a.mpsTrend.first;
  const r0 = Math.round(a.rateTrend.first);
  const r1 = Math.round(a.rateTrend.last);
  const m0 = a.mpsTrend.first.toFixed(1);
  const m1 = a.mpsTrend.last.toFixed(1);
  if (Math.abs(dSpm) < 1 && Math.abs(dMps) < 0.1) return `You're really good at holding rate and length: about ${Math.round(a.rateTrend.mean)} at ${a.mpsTrend.mean.toFixed(1)} m a stroke, start to finish. For a faster time, the same stroke at ${Math.round(a.rateTrend.mean) + 1}.`;
  const up = dSpm >= 1;
  const down = dSpm <= -1;
  const longer = dMps >= 0.1;
  const shorter = dMps <= -0.1;
  if (up && shorter) return `You rated up ${r0} to ${r1} as your stroke shortened ${m0} m to ${m1} m: the same speed for more effort, a bad trade. Next time hold ${r0} and push harder with the legs.`;
  if (down && longer) return `You rated down ${r0} to ${r1} and the stroke grew ${m0} m to ${m1} m: the length is there, a good sign. For a faster time, keep it and bring the rate back to ${r0} for the last third.`;
  if (up && longer) return `You rated up ${r0} to ${r1} and the stroke grew ${m0} m to ${m1} m: more speed on both counts, a strong finish.`;
  if (down && shorter) return `The rate fell ${r0} to ${r1} and the stroke shortened ${m0} m to ${m1} m: both gave way, so the split slipped. Open a little lighter.`;
  if (up) return `You rated up ${r0} to ${r1} and kept the stroke at ${m0} m: more speed, and a good one, as long as the length holds.`;
  if (down) return `The rate eased ${r0} to ${r1} at the same ${m0} m a stroke: the split slipped. Hold ${r0} to the end.`;
  if (longer) return `Same rate, about ${Math.round(a.rateTrend.mean)}, and the stroke grew ${m0} m to ${m1} m: more speed for nothing, good.`;
  return `Same rate, about ${Math.round(a.rateTrend.mean)}, but the stroke shortened ${m0} m to ${m1} m: the legs faded and the split slipped. Drive them harder in the last third.`;
}

/* THE WORDS UNDER HOW STEADY. */
export function steadyWords(c: SteadyCraft): string | null {
  if (c.steady === null) return null;
  const tens = Math.round(c.within1 * 10);
  const band = `${tens} strokes in 10 within a second of ${paceFmt(c.paceMean)}.`;
  return steadyGoodOf(c) ? `You're really good at holding one pace: ${band}` : band.charAt(0).toUpperCase() + band.slice(1);
}
