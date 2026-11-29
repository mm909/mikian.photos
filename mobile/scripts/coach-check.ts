/* The coaching under a row (src/erg/coach.ts, and the site's sentences in
 * src/pm5/analysis.ts), checked on a few made-up rows with no phone and no
 * server: `npx tsx scripts/coach-check.ts` in mobile/.
 *
 * Owner, 2026-11-28: a split we tell them to hold is a whole second and is
 * never the one they held; a strong measure is said so plainly. */
import { createLive } from "../src/erg/model";
import { coachOf, moreCue, rateWords, steadyWords, type Cue } from "../src/erg/coach";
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

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
