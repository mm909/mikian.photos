/* The coaching under a row (src/erg/coach.ts, and the site's sentences in
 * src/pm5/analysis.ts), checked on a few made-up rows with no phone and no
 * server: `npx tsx scripts/coach-check.ts` in mobile/.
 *
 * Owner, 2026-11-28: a split we tell them to hold is a whole second and is
 * never the one they held; a strong measure is said so plainly; three cues
 * at most ("4 is too many"); and the highlights are the rower's own. */
import { createLive } from "../src/erg/model";
import { coachOf, MAX_CUES, moreCue, planCues, rateWords, steadyWords, type Cue, type PlanNow } from "../src/erg/coach";
import { highlightFacts, highlightsOf, type HistRow } from "../src/erg/highlights";
import { cornerOf, gradeCuts, gradeOf, letterOf } from "../src/erg/grades";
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
ok("three cues at most", planned.length <= 3, planned.length);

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

/* 8. Three cues at most (owner, 2026-11-28: "Let's limit coaching to 3
 * things. 4 is too many"), what is going well counted in. */
ok("the cap is three", MAX_CUES === 3, MAX_CUES);
for (const [name, cues] of [["steady", steadyCues], ["faded", fadeCues], ["negative", negCues], ["plan", planned], ["month", later]] as const) ok(`${name}: ${cues.length} cues, three at most`, cues.length <= 3, cues.map((q) => q.act));
ok("a faded row's three are things to change", fadeCues.every((q) => q.goal !== "What's working"), fadeCues.map((q) => q.goal));

/* 9. The words follow the field (owner, 2026-11-28: "one definitely can't
 * say you're less steady on one and then more steady on the other"): a
 * steady score of 86 on a split spread the field puts on the less steady
 * side is not praised, in the box or the coaching. */
const lessC = { ...steadyC, lessSteady: true };
const lessCues = coachOf(steadyA, lessC, [], new Map(), null);
ok("less steady than the field: the box does not praise the pacing", !/really good/.test(steadyWords(lessC) ?? ""), steadyWords(lessC));
ok("less steady than the field: nor does the coaching", lessCues.every((q) => !/really good at holding one pace/.test(q.act)), lessCues);
ok("less steady than the field, level halves: hold one number", lessCues.some((q) => /one number/.test(q.act)), lessCues);

/* 10. HIGHLIGHTS, off the rower's own rows only (owner, 2026-11-28, of
 * Abe's row: "we should be comparing it against his, not including mine").
 * The row route sends one rower's rows; these are Abe's. */
const r5 = (id: string, day: string, s: number, m = 5000, at = 0): HistRow => ({ id, day, m, s, at });
const abe: HistRow[] = [r5("a1", "2026-10-02", 1500), r5("a2", "2026-10-20", 1520), r5("a3", "2026-11-03", 1530), r5("a4", "2026-11-10", 1525), r5("a5", "2026-11-28", 1510), r5("a6", "2026-11-29", 1400)];
const abeH = highlightsOf("a5", abe, "Abe's");
console.log(`\nAbe's 5K on Nov 28: ${abeH.join(" ")}`);
ok("someone else's row is said with their name", abeH[0] === "Abe's fastest 5K this month.", abeH);
ok("a quicker row the day after does not count against it", !abeH.some((l) => /yet/.test(l)), abeH);
ok("the fastest of all is yet", highlightsOf("a6", abe, "Your")[0] === "Your fastest 5K yet.", highlightsOf("a6", abe, "Your"));
ok("a first piece at a distance has no rank", highlightsOf("a1", abe, "Your").every((l) => !/fastest/.test(l)), highlightsOf("a1", abe, "Your"));
const since = [r5("s1", "2026-09-01", 1400), r5("s2", "2026-09-10", 1500), r5("s3", "2026-09-20", 1510), r5("s4", "2026-10-15", 1520), r5("s5", "2026-11-05", 1450)];
ok("fastest since the last one quicker", highlightsOf("s5", since, "Your")[0] === "Your fastest 5K since Sep 1.", highlightsOf("s5", since, "Your"));
const long = [r5("l1", "2026-11-01", 480, 2000), r5("l2", "2026-11-02", 700, 3000), r5("l3", "2026-11-03", 470, 2000), r5("l4", "2026-11-04", 490, 2000), r5("l5", "2026-11-05", 300, 1000), r5("l6", "2026-11-20", 3800, 12_000)];
const longH = highlightsOf("l6", long, "Your");
console.log(`A 12,000 m on Nov 20: ${longH.join(" ")}`);
ok("the longest row is said", longH.includes("Your longest row yet."), longH);
ok("most meters in a week, with two weeks behind it", longH.includes("Your most meters in a week."), longH);
ok("three highlights at most, with a negative split", highlightsOf("l6", long, "Your", true).length <= 3, highlightsOf("l6", long, "Your", true));
ok("a negative split is said when it fits", highlightsOf("x", [], "Your", true)[0] === "A negative split.", highlightsOf("x", [], "Your", true));
ok("nothing true, nothing said", highlightsOf("a1", abe, "Your").length === 0, highlightsOf("a1", abe, "Your"));

/* 11. THE READ AS PICTURES (owner, 2026-11-29: "we need to not have words
 * here ... We need busy boxes and graphs"): each highlight carries its
 * chart, this one last and the mark it beat; the grades; the corner; and
 * the rate cue says what happened and whether it was good. */
const facts = highlightFacts("l6", long, "Your");
const wk = facts.find((f) => f.kind === "week");
ok("the week's chart ends on this row's week", wk?.kind === "week" && wk.weeks[wk.weeks.length - 1].day === "2026-11-20" && wk.weeks[wk.weeks.length - 1].v === wk.me.v, wk);
ok("a most-yet week is measured against the best week before", wk?.kind === "week" && !!wk.rule?.yet && wk.rule.v < wk.me.v, wk?.kind === "week" ? wk.rule : null);
ok("the week's calendar is the 28 days ending on this row, its last seven the week", wk?.kind === "week" && wk.days.length === 28 && wk.days[27].day === "2026-11-20" && wk.days.slice(21).reduce((n, d) => n + d.v, 0) === wk.me.v, wk?.kind === "week" ? wk.days : null);
ok("the letter is the score's, on the school scale", letterOf(92) === "A" && letterOf(90) === "A" && letterOf(89) === "B" && letterOf(75) === "C" && letterOf(60) === "D" && letterOf(59) === "F");
const fs = highlightFacts("s5", since, "Your").find((f) => f.kind === "fastest");
ok("fastest since: the rule is the one quicker, on its day", fs?.kind === "fastest" && fs.rule?.day === "2026-09-01" && !fs.rule.yet && fs.past.length === 4, fs);
ok("the lines are the facts' lines", JSON.stringify(highlightsOf("l6", long, "Your")) === JSON.stringify(facts.map((f) => f.line)));

const field = [0.6, 0.8, 1.0, 1.2, 1.5, 1.9, 2.4, 3.0, 3.8, 5.0];
ok("the steadiest spread is an A", gradeOf(field, 0.5, "low")?.letter === "A", gradeOf(field, 0.5, "low"));
ok("the widest spread is an F", gradeOf(field, 6, "low")?.letter === "F", gradeOf(field, 6, "low"));
ok("the middle is a C", gradeOf(field, 1.7, "low")?.letter === "C", gradeOf(field, 1.7, "low"));
ok("a high score grades the other way", gradeOf([60, 65, 70, 75, 80, 85], 90, "high")?.letter === "A");
ok("under five rowers, no grade", gradeOf([1, 2, 3, 4], 1, "low") === null);
/* What each letter takes: a figure on a cut earns that letter, a hair past it the next. */
for (const [vals, better, tie] of [[field, "low", 0.05], [[60, 65, 70, 75, 80, 85, 88, 90, 93], "high", 0.5]] as const) {
  const cuts = gradeCuts([...vals], better, tie);
  const past = better === "low" ? 0.02 : -0.02;
  for (const L of ["A", "B", "C", "D"] as const) {
    const c = cuts?.[L];
    const at = c === undefined ? null : gradeOf([...vals], c, better, tie)?.letter;
    const beyond = c === undefined ? null : gradeOf([...vals], c + past, better, tie)?.letter;
    ok(`the ${better} ${L} cut earns ${L}, a hair past it does not`, !!at && !!beyond && "ABCDF".indexOf(at) <= "ABCDF".indexOf(L) && "ABCDF".indexOf(beyond) > "ABCDF".indexOf(L), { L, c, at, beyond });
  }
}

const pairs: [number, number][] = [[20, 10.5], [21, 10.8], [24, 9.6], [26, 9.2], [28, 9.0], [22, 10.0], [30, 8.6], [25, 9.9], [19, 11.0]];
const longLow = cornerOf({ rate: 20, length: 10.9 }, pairs);
ok("a low rate and a long stroke is long and low", longLow?.id === "longLow" && longLow.name === "Long & low", longLow);
ok("the share counts the rowers in that corner", longLow?.count === pairs.filter((p) => p[0] < longLow!.mid.rate && p[1] >= longLow!.mid.length).length && longLow!.share === Math.round((longLow!.count / pairs.length) * 100), longLow);
ok("short and high is the other corner", cornerOf({ rate: 30, length: 8.5 }, pairs)?.id === "shortHigh");
ok("too small a field has no corner", cornerOf({ rate: 20, length: 10 }, pairs.slice(0, 2)) === null);

const rated = coachOf(fadeA, fadeC, [], new Map(), null);
const rq = rated.find((q) => q.goal === "For the same speed on less effort");
ok("no 'when it bites'", rated.every((q) => !/bites/.test(q.act + q.why)) && !/bites/.test(rateWords(fadeA) ?? ""), rated);
ok("the rate cue says what happened and that it cost more", !rq || /rated up .* as your stroke shortened .*the same speed for more effort/.test(rq.why), rq);
ok("the words under rate and length say it was a bad trade", /rated up 24 to 27 as your stroke shortened.*bad trade/.test(rateWords(fadeA) ?? ""), rateWords(fadeA));

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
