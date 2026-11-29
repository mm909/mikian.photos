/* The coaching under a row (src/erg/coach.ts, and the site's sentences in
 * src/pm5/analysis.ts), checked on a few made-up rows with no phone and no
 * server: `npx tsx scripts/coach-check.ts` in mobile/.
 *
 * Owner, 2026-11-28: a split we tell them to hold is a whole second and is
 * never the one they held; a strong measure is said so plainly. */
import { createLive } from "../src/erg/model";
import { coachOf, moreCue, planCues, rateWords, steadyWords, type Cue, type PlanNow } from "../src/erg/coach";
import type { MPlan, Rowed } from "../src/planner";
import { analyseSession, holdSplitS, nextSentences, type ErgAnalysis } from "../src/pm5/analysis";
import { craftOf, type Craft } from "../src/pm5/craft";
import { createPm5Sim } from "../src/pm5/simulate";

let failed = 0;
const ok = (what: string, pass: boolean, got?: unknown) => {
  if (!pass) failed++;
  console.log(`${pass ? "ok  " : "FAIL"} ${what}${pass ? "" : ` (got ${JSON.stringify(got)})`}`);
};

/* One simulated piece, analysed, as the base each made-up row is cut from. */
function piece(distanceM: number, seed: number): { a: ErgAnalysis; c: Craft } {
  const model = createLive();
  const sim = createPm5Sim({ distanceM, seed });
  while (!sim.done) for (const p of sim.step(1000)) model.feed(p);
  const doc = model.toDoc("Check erg", true);
  const a = analyseSession({ doc, id: `c${seed}`, history: [], compare: null });
  return { a, c: craftOf(a, doc) };
}

const SPLIT = /(\d+):(\d\d)(\.\d)?/g;
const splitsIn = (s: string) => [...s.matchAll(SPLIT)].map((m) => ({ text: m[0], whole: Number(m[1]) * 60 + Number(m[2]), tenths: !!m[3] }));
const trend = (first: number, last: number) => ({ slope: (last - first) / 100, first, last, mean: (first + last) / 2 });
const show = (name: string, cues: Cue[]) => {
  console.log(`\n${name}`);
  for (const q of cues) console.log(`  ${q.goal}: ${q.act}\n    ${q.why}`);
};

/* Every split a cue tells them to hold is a whole second, and not the one
 * they held; every rate it tells them is a whole number. */
function checkCues(name: string, a: ErgAnalysis, cues: Cue[]) {
  const held = Math.floor((a.avgPaceTenths as number) / 10);
  for (const q of cues) {
    const recs = splitsIn(q.act);
    ok(`${name}: "${q.act}" names no split with tenths`, recs.every((r) => !r.tenths), recs);
    ok(`${name}: "${q.act}" is not the split they held`, recs.every((r) => r.whole !== held), { held, recs });
    ok(`${name}: "${q.act}" names whole rates`, !/\d\.\d+ strokes/.test(q.act), q.act);
    ok(`${name}: "${q.goal}: ${q.why}" says no score or percentile`, !/out of 100|percentile/i.test(q.act + q.why), q.why);
  }
}

const base = piece(5000, 7);
const avg = 1171; // 1:57.1

/* 1. A steady row with level halves and a rate and length held. */
const steadyA: ErgAnalysis = {
  ...base.a,
  avgPaceTenths: avg,
  halves: { firstPaceTenths: 1172, secondPaceTenths: 1170, deltaTenths: -2, negative: true, level: true },
  rateTrend: trend(24.2, 24.4),
  mpsTrend: trend(10.1, 10.1),
  force: base.a.force ? { ...base.a.force, peakPct: 40 } : base.a.force,
};
const steadyC: Craft = { ...base.c, steady: 86, within1: 0.9, paceMean: 117.1, same: 88 };
const steadyCues = coachOf(steadyA, steadyC, [], new Map(), { peakPct: 41, rowers: 30 });
show("A steady 5,000 m at 1:57.1", steadyCues);
checkCues("steady", steadyA, steadyCues);
ok("a steady row is told it holds one pace", steadyCues.some((q) => /really good at holding one pace/.test(q.act)), steadyCues);
ok("a steady row is pointed at raw speed, not pacing", steadyCues.some((q) => /raw speed/.test(q.why)), steadyCues);
ok("a level row is never told to pace the next one the same way", steadyCues.every((q) => !/same way/.test(q.act)), steadyCues);
ok("two things going well at most", steadyCues.filter((q) => q.goal === "What's working").length <= 2, steadyCues);
const forceOnly = coachOf({ ...steadyA, halves: null, rateTrend: null, mpsTrend: null }, { ...steadyC, steady: 70, same: 75 }, [], new Map(), { peakPct: 41, rowers: 30 });
ok("a force curve like the field's is said to be good", !steadyA.force || forceOnly.some((q) => /force curve is really good/.test(q.act)), forceOnly);
ok("the steady box says so too", /really good at holding one pace/.test(steadyWords(steadyC) ?? ""), steadyWords(steadyC));
ok("rate and length held is said so, with a whole rate to try", /really good.*at 25\.$/.test(rateWords(steadyA) ?? ""), rateWords(steadyA));

/* 2. The owner's own: 5,000 m at 1:57.1, so 6,000 m at 1:58 (1:58.4 by the law). */
const more = moreCue(steadyA);
console.log(`\nTo row more meters: ${more?.act}  ${more?.why}`);
ok("6,000 m off a 1:57.1 5K is 1:58", more?.act === "try 6,000 m at 1:58.", more);
ok("what they rowed keeps its tenths", /1:57\.1/.test(more?.why ?? ""), more);

/* 3. A faded row: out hard, home slow, the rate climbing as the stroke shortened. */
const fadeA: ErgAnalysis = {
  ...base.a,
  avgPaceTenths: 1173,
  halves: { firstPaceTenths: 1160, secondPaceTenths: 1186, deltaTenths: 26, negative: false, level: false },
  rateTrend: trend(24.4, 27.3),
  mpsTrend: trend(10.4, 9.7),
  force: base.a.force ? { ...base.a.force, peakPct: 58 } : base.a.force,
};
const fadeC: Craft = { ...base.c, steady: 61, within1: 0.4, paceMean: 117.3, same: 62 };
const fadeCues = coachOf(fadeA, fadeC, [], new Map(), { peakPct: 41, rowers: 30 });
show("A faded 5,000 m at 1:57.3", fadeCues);
checkCues("faded", fadeA, fadeCues);
ok("a faded row opens slower, at a whole second over its average", fadeCues.some((q) => q.act === "open at 1:58 and hold it."), fadeCues);
ok("a faded row is not told it holds one pace", fadeCues.every((q) => !/really good at holding one pace/.test(q.act)), fadeCues);

/* 4. A negative split. */
const negA: ErgAnalysis = { ...base.a, avgPaceTenths: 1172, halves: { firstPaceTenths: 1183, secondPaceTenths: 1161, deltaTenths: -22, negative: true, level: false } };
const negCues = coachOf(negA, { ...base.c, steady: 70 }, [], new Map(), null);
show("A negative-split 5,000 m at 1:57.2", negCues);
checkCues("negative", negA, negCues);
ok("a negative split holds a whole second quicker than its average", negCues.some((q) => q.act === "hold 1:56 from the first stroke."), negCues);

/* 5. The rounding, at its edges. */
ok("a target on the held second goes a second slower", holdSplitS(1170, 1170) === 118);
ok("a quicker target a few tenths off goes a whole second quicker", holdSplitS(1168, 1171) === 116);
ok("a slower target keeps the second it shows on", holdSplitS(1184, 1171) === 118);
ok("a much quicker target is its own second", holdSplitS(1150, 1171) === 115);

/* 6. The site's sentences (THE NEXT ROW on the site, the app's fallback),
 * the same rules: they read only fields of the analysis. */
for (const [name, a] of [["steady", steadyA], ["faded", fadeA], ["negative", negA]] as const) {
  const lines = nextSentences(a);
  console.log(`\nsite, ${name}:\n  ${lines.join("\n  ")}`);
  for (const line of lines) {
    const recs = [...line.matchAll(/(?:[Hh]old|[Oo]pen at) (\d+:\d\d(?:\.\d)?)/g)].map((m) => m[1]);
    ok(`site ${name}: whole splits to hold`, recs.every((r) => !r.includes(".")), recs);
    ok(`site ${name}: not the split they held`, recs.every((r) => r !== `${Math.floor((a.avgPaceTenths as number) / 600)}:${String(Math.floor(((a.avgPaceTenths as number) % 600) / 10)).padStart(2, "0")}`), recs);
  }
  if (name === "steady") ok("the site tells a level row it holds one pace", lines.some((l) => /really good at holding one pace/.test(l)), lines);
}

/* 7. The rower's saved plan (owner, 2026-11-28: "you have 20,000 meters
 * tomorrow scheduled ... in order to hit your goal, you need to be doing
 * this many meters a day"). 200,000 m Thanksgiving to Christmas Eve, 24,000
 * m rowed by today, the 28th, today's row counted. */
const holiday: MPlan = { v: 1, goal: 200_000, from: "2026-11-26", to: "2026-12-24", pace: "2:00", step: 0, set: {}, off: [] };
const rowedSoFar: Record<string, Rowed> = { "2026-11-26": { m: 10_000, s: 2400, tm: 10_000 }, "2026-11-27": { m: 8000, s: 1900, tm: 8000 }, "2026-11-28": { m: 6000, s: 1420, tm: 6000 } };
const at = (plan: MPlan, today = "2026-11-28", days = rowedSoFar): PlanNow => ({ plan, today, days });
const month = { meters: 24_000, goal: 100_000, key: "2026-11", label: "November" };
const nov28 = new Date(2026, 10, 28, 12);

const planned = coachOf(steadyA, steadyC, [], new Map(), null, month, at(holiday), nov28);
show("A steady row, with a holiday plan saved", planned);
checkCues("plan", steadyA, planned);
ok("the plan names tomorrow's meters", planned[0]?.goal === "Your plan" && planned[0].act === "6,770 m tomorrow.", planned[0]);
ok("the plan says the meters a day to the goal, today counted", planned[0]?.why === "To hit 200,000 m by Dec 24: 6,800 m a day, 26 days of rowing left.", planned[0]?.why);
ok("a row quicker than the plan's split is said so", planned.some((q) => q.act === "this one beat its split." && q.why === "Your plan's split is 2:00; this one was 1:57.1."), planned);
ok("the plan speaks in place of the month", planned.every((q) => q.goal !== "To hit your month"), planned);
ok("five cues at most", planned.length <= 5, planned.length);

const slowA: ErgAnalysis = { ...steadyA, avgPaceTenths: 1223 };
const slowCues = planCues(slowA, at(holiday));
checkCues("plan slow", slowA, slowCues);
ok("a row slower than the plan's split is told the plan's whole second", slowCues.some((q) => q.act === "hold 2:00 to keep to it." && /this one was 2:02\.3/.test(q.why)), slowCues);
ok("a typed tenth on the plan holds the quicker second", planCues({ ...steadyA, avgPaceTenths: 1205 }, at({ ...holiday, pace: "1:59.5" })).some((q) => q.act === "hold 1:59 to keep to it."), planCues({ ...steadyA, avgPaceTenths: 1205 }, at({ ...holiday, pace: "1:59.5" })));
ok("a row within a second of it is on its split", planCues({ ...steadyA, avgPaceTenths: 1204 }, at(holiday)).some((q) => q.act === "this one was on its split."));
ok("no split on the plan, no split cue", planCues(steadyA, at({ ...holiday, pace: "" })).length === 1);

const fives = planCues(steadyA, at({ ...holiday, step: 5000, off: ["2026-11-29"] }));
console.log(`\nIn 5Ks, tomorrow off: ${fives[0]?.act}  ${fives[0]?.why}`);
ok("a day off tomorrow names the next day on", /^\d[\d,]* m on Nov 30\.$/.test(fives[0]?.act ?? ""), fives[0]);
ok("in 5Ks the day's meters are a whole number of 5Ks", Number((/^([\d,]+) m/.exec(fives[0]?.act ?? "")?.[1] ?? "1").replace(/,/g, "")) % 5000 === 0, fives[0]);

const lastDay = planCues(steadyA, at(holiday, "2026-12-24"));
ok("on the last day it is what is left today", lastDay[0]?.act === "176,000 m more today.", lastDay[0]);
const done = planCues(steadyA, at({ ...holiday, goal: 20_000 }));
ok("a goal already rowed is said so", done[0]?.act === "you've hit 20,000 m.", done[0]);

const later = coachOf(steadyA, steadyC, [], new Map(), null, month, at({ ...holiday, from: "2026-12-01" }), nov28);
ok("a plan that does not cover today leaves the month's cue", later.some((q) => q.goal === "To hit your month") && later.every((q) => q.goal !== "Your plan"), later);
ok("no plan is the coaching as before", JSON.stringify(coachOf(steadyA, steadyC, [], new Map(), null, month, null, nov28)) === JSON.stringify(coachOf(steadyA, steadyC, [], new Map(), null, month, undefined, nov28)) && JSON.stringify(later) === JSON.stringify(coachOf(steadyA, steadyC, [], new Map(), null, month, null, nov28)));

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
