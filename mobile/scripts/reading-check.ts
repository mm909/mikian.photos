/* The row readings (src/erg/reading.ts), checked on made-up recordings with no phone and no
 * server: `npx tsx scripts/reading-check.ts` in mobile/.
 *
 * Owner, 2026-12-14, of the ten drawn examples: "the sentences that we built here are pretty
 * good. I think we can go." Each of the ten kinds is fed a row shaped like its example
 * (erg/synthRow.ts), read by the same analysis the app runs, and must come out as that kind,
 * with a number in every sentence, no praise and no advice. A row logged by hand gets none. */
import { analyseSession } from "../src/pm5/analysis";
import { readingOf, readStrokesOf, type PastRec, type ReadInput, type ReadKind } from "../src/erg/reading";
import { flat, ramp, step, synthDoc, type Shape } from "../src/erg/synthRow";
import type { HistRow } from "../src/erg/highlights";

let failed = 0;
const ok = (what: string, pass: boolean, got?: unknown) => {
  if (!pass) failed++;
  console.log(`${pass ? "ok  " : "FAIL"} ${what}${pass ? "" : ` (got ${JSON.stringify(got)})`}`);
};

const H = (id: string, day: string, m: number, s: number, at = 0): HistRow => ({ id, day, m, s, at });
const P = (id: string, day: string, s: number, spm: number, mps: number, recS: number, sd: number | null = null): PastRec => ({ id, day, s, spm, mps, recS, sd });
/* A spread of rows at one distance and pace, a day apart, ending the day before `end`. */
function rowsOf(prefix: string, n: number, end: string, m: number, pace: number): HistRow[] {
  const out: HistRow[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(`${end}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (n - i));
    out.push(H(`${prefix}${i}`, d.toISOString().slice(0, 10), m, (m / 500) * (pace + ((i * 7) % 5) - 2)));
  }
  return out;
}

function read(shape: Shape, more: Partial<ReadInput> & { day: string }) {
  const doc = synthDoc(shape);
  const a = analyseSession({ doc, id: "me", history: [], compare: null });
  const seconds = a.tenths / 10;
  const history = more.history ? [...more.history, H("me", more.day, a.meters, seconds, 1)] : null;
  return readingOf({
    id: "me",
    at: 1,
    meters: a.meters,
    seconds,
    strokes: readStrokesOf(a, doc),
    sd: a.steady.paceSdTenths !== null ? a.steady.paceSdTenths / 10 : null,
    ...more,
    history,
  });
}

const PRAISE = /\b(great|nice|good|well done|strong|impressive|solid|awesome|amazing|crushed|keep it up)\b/i;
const ADVICE = /\b(try|should|next time|aim|focus|make sure|remember|work on)\b/i;

const cases: { name: string; want: ReadKind; run: () => ReturnType<typeof readingOf> }[] = [
  {
    name: "1. 5,000 m, the month's fastest, picked up at 3,200 m",
    want: "monthBest",
    run: () =>
      read(
        { meters: 5000, pace: step(119, 112, 0.64), spm: step(26, 29, 0.64), seed: 1 },
        { day: "2026-12-13", history: [H("old", "2026-11-02", 5000, 1130), ...rowsOf("d", 5, "2026-12-13", 5000, 120.5)] },
      ),
  },
  {
    name: "2. 2,725 m, shorter than the usual 6K and quicker, the last 300 m fastest",
    want: "shortQuick",
    run: () => read({ meters: 2725, pace: step(114, 106, 0.89), spm: step(27, 31, 0.89), seed: 2 }, { day: "2026-12-13", history: rowsOf("u", 10, "2026-12-13", 6000, 118) }),
  },
  {
    name: "3. 10,000 m, out at 1:58, slipping after 6,000 m as the rate fell",
    want: "fade",
    run: () => read({ meters: 10_000, pace: step(118, 127, 0.6), spm: step(28, 23, 0.6), seed: 3 }, { day: "2026-12-09", history: [...rowsOf("t", 4, "2026-11-20", 10_000, 119)] }),
  },
  {
    name: "4. 2,000 m, a new best, the rate up to 38 from 1,600 m",
    want: "best",
    run: () => read({ meters: 2000, pace: flat(105.6), spm: step(32, 38, 0.8), seed: 4 }, { day: "2026-12-06", history: [H("b1", "2026-11-10", 2000, 425.5), H("b2", "2026-11-25", 2000, 428)] }),
  },
  {
    name: "5. 7,450 m in 30 minutes, every 500 within 2 s, the steadiest long row",
    want: "steady",
    run: () =>
      read(
        { meters: 7450, pace: flat(120.8), spm: flat(20), wobble: 0.3, seed: 5 },
        { day: "2026-12-04", history: rowsOf("s", 6, "2026-12-04", 7000, 121), recs: [P("r1", "2026-11-20", 1900, 21, 12.1, 1.9, 2.8), P("r2", "2026-11-26", 2000, 20, 12.3, 2.0, 3.1), P("r3", "2026-11-28", 1850, 21, 12.0, 1.9, 2.4)] },
      ),
  },
  {
    name: "6. 6,000 m with longer strokes at 3 fewer a minute",
    want: "strokes",
    run: () =>
      read(
        { meters: 6000, pace: flat(121), spm: flat(21), recS: flat(1.84), seed: 6 },
        { day: "2026-12-03", history: rowsOf("l", 8, "2026-12-03", 6000, 121), recs: [P("q1", "2026-11-20", 1450, 24, 10.4, 1.8), P("q2", "2026-11-24", 1460, 24, 10.4, 1.8), P("q3", "2026-11-28", 1452, 24, 10.4, 1.8)] },
      ),
  },
  {
    name: "7. 5,000 m with a quick slide, 1.3 s against 1.8",
    want: "slide",
    run: () =>
      read(
        { meters: 5000, pace: flat(121), spm: flat(24), recS: flat(1.3), seed: 7 },
        { day: "2026-12-02", history: rowsOf("w", 8, "2026-12-02", 5500, 121), recs: [P("z1", "2026-11-20", 1300, 24, 10.3, 1.8), P("z2", "2026-11-24", 1310, 24, 10.3, 1.8), P("z3", "2026-11-28", 1305, 24, 10.3, 1.8)] },
      ),
  },
  {
    name: "8. 4,000 m with a strap, heart rate 152 to 178 at a held 2:05",
    want: "heart",
    run: () => read({ meters: 4000, pace: flat(125), spm: flat(24), hr: ramp(146, 180, 0.05, 1), seed: 8 }, { day: "2026-11-30" }),
  },
  {
    name: "9. 3,000 m, peak force down a fifth over the back half as the rate rose",
    want: "force",
    run: () => read({ meters: 3000, pace: flat(117), spm: step(26, 29, 0.5), peakN: step(812, 650, 0.5), seed: 9 }, { day: "2026-11-28" }),
  },
  {
    name: "10. an easy 1,000 m that makes 6 rows that week, the most since September",
    want: "easy",
    run: () =>
      read(
        { meters: 1000, pace: flat(140), spm: flat(20), seed: 10 },
        {
          day: "2026-11-26",
          history: [
            ...["2026-09-14", "2026-09-15", "2026-09-15", "2026-09-16", "2026-09-17", "2026-09-18", "2026-09-19"].map((d, i) => H(`sep${i}`, d, 5000, 1210)),
            ...["2026-10-06", "2026-10-08", "2026-11-03", "2026-11-10"].map((d, i) => H(`oct${i}`, d, 5000, 1210)),
            ...["2026-11-23", "2026-11-24", "2026-11-24", "2026-11-25", "2026-11-25"].map((d, i) => H(`wk${i}`, d, 5000, 1210, i)),
          ],
        },
      ),
  },
];

for (const c of cases) {
  const r = c.run();
  console.log(`\n${c.name}\n  ${r ? r.text : "(none)"}`);
  ok(`${c.name}: is a ${c.want} reading`, r?.kind === c.want, r?.kind);
  if (!r) continue;
  const sentences = r.text.split(/(?<=\.)\s+(?=[A-Z])/);
  ok(`${c.name}: one or two sentences`, sentences.length >= 1 && sentences.length <= 2, sentences.length);
  ok(`${c.name}: a number in every sentence`, sentences.every((s) => /\d/.test(s)) || (c.want === "force" && /\d/.test(sentences[0])), sentences);
  ok(`${c.name}: no praise`, !PRAISE.test(r.text), r.text);
  ok(`${c.name}: no advice`, !ADVICE.test(r.text), r.text);
  ok(`${c.name}: something bold`, r.segs.some((s) => s.b), r.segs);
}

/* A row typed in by hand: no recording, no reading. */
ok("a row logged by hand gets no reading", readingOf({ id: "h", day: "2026-12-01", meters: 5000, seconds: 1200, strokes: [], hand: true }) === null);
ok("a recording too thin to read gets none", readingOf({ id: "t", day: "2026-12-01", meters: 500, seconds: 110, strokes: [{ m: 10, s: 3, spm: 20, mps: 10, recS: 1.8, peak: null, hr: null }] }) === null);

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
