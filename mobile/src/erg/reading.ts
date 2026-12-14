import type { ErgAnalysis } from "../pm5/analysis";
import { lbfToNewtons } from "../pm5/pm5";
import type { TelemetryDoc } from "../pm5/session";
import { addDays } from "../planner";
import { fmtInt } from "../theme";
import type { HistRow } from "./highlights";

/* THE ROW READING (owner, 2026-12-13, go/no-go on ten drawn examples; 2026-12-14: "overall, the
 * sentences that we built here are pretty good. I think we can go ... So let's put them in the dev
 * app"). Two sentences under Time · Distance · Average split at the top of a row's analytics,
 * above the charts, worked out on the phone from the row's recording.
 *
 * HOW IT PICKS (the approved page, .claude/row-readings-2026-12-13.pdf):
 *  - the row against the rower's LAST 10 ROWS, and against their rows at the SAME DISTANCE;
 *  - the one or two things that stand out most: a best, a fade, a late push, steadiness, longer
 *    or shorter strokes, a rushed slide, heart-rate drift (only with a strap), force fading, and
 *    a short easy row, which says the week instead of the row;
 *  - every sentence has a number, and a meter mark when something changed partway;
 *  - no praise and no advice: only what happened;
 *  - a row logged by hand has no recording and gets none.
 *
 * A pure function of plain figures, so scripts/reading-check.ts can feed it made-up rows
 * (erg/synthRow.ts) and see each of the ten kinds come out. `readInputOf` turns an analysed
 * recording into those figures. */

export type ReadStroke = { m: number; s: number; spm: number | null; mps: number | null; recS: number | null; peak: number | null; hr: number | null };
/* One of the rower's earlier recordings, as figures: for the usual stroke length, rate and
 * recovery, and how steady the long ones were. */
export type PastRec = { id: string; day: string; s: number; spm: number | null; mps: number | null; recS: number | null; sd: number | null };
export type ReadInput = {
  id: string;
  day: string;
  at?: number;
  meters: number;
  seconds: number;
  strokes: ReadStroke[];
  /* The rower's rows, this one among them or not. */
  history?: HistRow[] | null;
  /* Their earlier recordings (the phone's, on their own row). */
  recs?: PastRec[] | null;
  /* Their usual rate and length off the site, when the recordings are not on this phone. */
  usualStroke?: { rows: number; rate: number; length: number } | null;
  /* This row's split spread, seconds (the analysis's). */
  sd?: number | null;
  /* The phone's day, so the week is "this week" or "that week". */
  today?: string;
  hand?: boolean;
};
export type ReadKind = "best" | "monthBest" | "shortQuick" | "fade" | "push" | "steady" | "strokes" | "slide" | "heart" | "force" | "easy";
export type Seg = { t: string; b?: boolean };
export type Reading = { kind: ReadKind; also: ReadKind | null; segs: Seg[]; text: string };

/* ---- small arithmetic -------------------------------------------------- */

const ok = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const mean = (xs: (number | null | undefined)[]) => {
  const v = xs.filter(ok);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};
const sameDist = (a: number, b: number) => Math.abs(a - b) <= Math.max(10, a * 0.01);
/* A pace in whole seconds, 1:57. */
const pc = (s: number) => {
  const r = Math.round(s);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
};
/* Seconds, to the tenth on a 2K or shorter, else whole. */
const secs = (s: number, short: boolean) => (short ? (Math.round(s * 10) / 10).toFixed(1) : String(Math.max(1, Math.round(s))));
const NAMES: [number, string][] = [
  [1000, "1K"],
  [2000, "2K"],
  [5000, "5K"],
  [6000, "6K"],
  [10_000, "10K"],
  [21_097, "half marathon"],
  [42_195, "marathon"],
];
const distName = (m: number) => NAMES.find(([d]) => sameDist(d, m))?.[1] ?? `${fmtInt(m)} m`;
/* A usual distance said as a K when it is near one. */
const kWord = (m: number) => {
  const k = Math.round(m / 1000);
  return k >= 1 && Math.abs(m - k * 1000) <= m * 0.05 ? `${k}K` : `${fmtInt(Math.round(m / 100) * 100)} m`;
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/* Monday of a day's week. */
const monday = (day: string) => {
  const w = new Date(`${day}T12:00:00Z`).getUTCDay();
  return addDays(day, -((w + 6) % 7));
};

/* ---- the row along its length ------------------------------------------ */

type Bin = { from: number; to: number; pace: number; spm: number | null; peak: number | null; hr: number | null };
type Profile = { bins: Bin[]; timeAt: (m: number) => number; start: number; end: number };

function profileOf(strokes: ReadStroke[], meters: number): Profile | null {
  const pts = strokes.filter((x) => ok(x.m) && ok(x.s)).sort((a, b) => a.m - b.m);
  if (pts.length < 20) return null;
  const timeAt = (m: number) => {
    if (m <= pts[0].m) return (pts[0].s * m) / Math.max(1, pts[0].m);
    let lo = 0;
    let hi = pts.length - 1;
    if (m >= pts[hi].m) return pts[hi].s;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].m <= m) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[hi];
    return a.s + ((b.s - a.s) * (m - a.m)) / Math.max(1e-6, b.m - a.m);
  };
  /* The standing start is left out of the shape of the row. */
  const end = Math.min(meters, pts[pts.length - 1].m);
  const start = Math.max(pts[0].m, Math.min(end * 0.06, Math.max(60, end * 0.03)));
  const k = Math.max(8, Math.min(24, Math.round((end - start) / 250)));
  const w = (end - start) / k;
  const bins: Bin[] = [];
  for (let i = 0; i < k; i++) {
    const from = start + i * w;
    const to = from + w;
    const inside = pts.filter((x) => x.m > from && x.m <= to);
    bins.push({ from, to, pace: ((timeAt(to) - timeAt(from)) / w) * 500, spm: mean(inside.map((x) => x.spm)), peak: mean(inside.map((x) => x.peak)), hr: mean(inside.map((x) => x.hr)) });
  }
  return { bins, timeAt, start, end };
}

/* The pace over a stretch of meters. */
const paceOver = (p: Profile, a: number, b: number) => ((p.timeAt(b) - p.timeAt(a)) / Math.max(1, b - a)) * 500;
const binsMean = (bins: Bin[], f: (b: Bin) => number | null) => mean(bins.map(f));

/* Where the row changed pace most: the cut between two bins that splits it into the two most
 * different stretches, weighted so a cut at the very ends does not win on a stroke or two. */
type Cut = { at: number; i: number; before: number; after: number };
function bestCut(p: Profile, lo: number, hi: number, sign: 1 | -1): Cut | null {
  const k = p.bins.length;
  let best: Cut | null = null;
  let score = 0;
  for (let i = Math.max(2, Math.round(k * lo)); i <= Math.min(k - 1, Math.round(k * hi)); i++) {
    const at = p.bins[i].from;
    const before = paceOver(p, p.start, at);
    const after = paceOver(p, at, p.end);
    const d = (after - before) * sign;
    const sc = d * Math.sqrt((i * (k - i)) / k);
    if (d > 0 && sc > score) {
      score = sc;
      best = { at, i, before, after };
    }
  }
  return best;
}

/* ---- the sentences ------------------------------------------------------ */

/* Written with **bold** around the figure that carries it. */
type Cand = { kind: ReadKind; score: number; lines: string[] };

export function readingOf(inp: ReadInput): Reading | null {
  if (inp.hand || !(inp.meters > 0) || !(inp.seconds > 0)) return null;
  const p = profileOf(inp.strokes, inp.meters);
  if (!p) return null;
  const short = inp.meters <= 2000;
  const mark = (m: number) => fmtInt(inp.meters <= 3000 ? Math.round(m / 10) * 10 : Math.round(m / 100) * 100);
  const pace = (inp.seconds / inp.meters) * 500;
  const counted = inp.strokes;

  /* The rower's rows before this one, oldest first. */
  const hist = (inp.history ?? []).filter((r) => r.m > 0 && r.s > 0);
  const me = hist.find((r) => r.id === inp.id) ?? { id: inp.id, day: inp.day, m: inp.meters, s: inp.seconds, at: inp.at ?? Number.MAX_SAFE_INTEGER };
  const before = (r: HistRow) => r.id !== inp.id && (r.day < me.day || (r.day === me.day && r.at < me.at));
  const prev = hist.filter(before).sort((a, b) => (a.day === b.day ? a.at - b.at : a.day < b.day ? -1 : 1));
  const last10 = prev.slice(-10);
  const paceOf = (r: { m: number; s: number }) => (r.s / r.m) * 500;
  const usualPace = median(last10.map(paceOf));
  const usualDist = median(last10.map((r) => r.m));
  const alike = prev.filter((r) => sameDist(inp.meters, r.m));

  /* The usual stroke: the earlier recordings first, the site's figures after. */
  const recs = (inp.recs ?? []).filter((r) => r.id !== inp.id && r.day <= inp.day).slice(-10);
  const usualMps = recs.length >= 3 ? mean(recs.map((r) => r.mps)) : (inp.usualStroke && inp.usualStroke.rows >= 3 ? inp.usualStroke.length : null);
  const usualSpm = recs.length >= 3 ? mean(recs.map((r) => r.spm)) : (inp.usualStroke && inp.usualStroke.rows >= 3 ? inp.usualStroke.rate : null);
  const usualRec = recs.length >= 3 ? mean(recs.map((r) => r.recS)) : null;
  const spmNow = mean(counted.map((x) => x.spm));
  const mpsNow = mean(counted.map((x) => x.mps));
  const recNow = mean(counted.map((x) => x.recS));

  /* Second sentences a best can borrow. */
  const k = p.bins.length;
  const rateJump = (): string | null => {
    let best: { i: number; a: number; b: number } | null = null;
    for (let i = Math.round(k * 0.55); i <= k - 1; i++) {
      const a = binsMean(p.bins.slice(0, i), (b) => b.spm);
      const b = binsMean(p.bins.slice(-1), (x) => x.spm);
      if (ok(a) && ok(b) && b - a >= 3 && (!best || b - a > best.b - best.a)) best = { i, a, b };
    }
    if (!best) return null;
    /* The mark is where the rate first left what it held. */
    const held = best.a;
    const st = counted.filter((x) => ok(x.spm) && x.m >= inp.meters * 0.5).sort((x, y) => x.m - y.m);
    const leave = st.findIndex((x, i) => {
      const next = st.slice(i, i + 5).map((y) => y.spm as number);
      return next.length === 5 && next.every((v) => v - held >= 2);
    });
    const at = leave >= 0 ? st[leave].m : p.bins[best.i].from;
    return `Rate held at ${Math.round(held)} until **${mark(at)} m**, then went to ${Math.round(best.b)} for the finish.`;
  };
  const pushCut = bestCut(p, 0.45, 0.95, -1);
  const lastBin = p.bins[k - 1];
  const pushLine = (): string | null => {
    if (!pushCut || pushCut.before - pushCut.after < 2.5) return null;
    const len = p.end - pushCut.at;
    const fastest = p.bins.slice(0, pushCut.i).every((b) => b.pace > pushCut.after);
    if (len <= inp.meters * 0.2 && fastest) return `The last ${fmtInt(Math.round(len / 10) * 10)} m were your fastest stretch, **${pc(pushCut.after)} from ${mark(pushCut.at)} m** on.`;
    return `You went out at ${pc(pushCut.before)} and picked it up at **${mark(pushCut.at)} m**, finishing at ${pc(lastBin.pace)}.`;
  };

  const out: Cand[] = [];

  /* A BEST at the distance, or the month's fastest. */
  if (alike.length) {
    const quickest = Math.min(...alike.map((r) => r.s));
    if (inp.seconds < quickest) {
      const second = rateJump() ?? pushLine();
      out.push({ kind: "best", score: 100, lines: [`A new ${distName(inp.meters)} best by **${secs(quickest - inp.seconds, short)} s**.`, ...(second ? [second] : [])] });
    } else {
      const month = alike.filter((r) => r.day.slice(0, 7) === inp.day.slice(0, 7));
      const usual = mean(alike.slice(-10).map((r) => r.s));
      if (month.length && inp.seconds < Math.min(...month.map((r) => r.s)) && ok(usual) && usual - inp.seconds >= 3) {
        const second = pushLine() ?? rateJump();
        out.push({ kind: "monthBest", score: 72, lines: [`Your fastest ${distName(inp.meters)} this month, **${secs(usual - inp.seconds, short)} s** under your usual.`, ...(second ? [second] : [])] });
      }
    }
  }

  /* SHORTER THAN USUAL: quicker, or easy (the week, then). */
  if (ok(usualDist) && ok(usualPace) && last10.length >= 3 && usualDist >= 2000 && inp.meters <= usualDist * 0.6) {
    if (pace <= usualPace - 2) {
      const second = pushLine();
      out.push({ kind: "shortQuick", score: 62, lines: [`Shorter than your usual ${kWord(usualDist)}, and quicker: **${pc(pace)}** against ${pc(usualPace)}.`, ...(second ? [second] : [])] });
    } else if (pace >= usualPace + 6) {
      const wk = monday(inp.day);
      const inWeek = (d: string) => d >= wk && d <= addDays(wk, 6);
      const n = prev.filter((r) => inWeek(r.day)).length + 1;
      let line: string | null = null;
      if (n >= 2) {
        const counts = new Map<string, number>();
        for (const r of prev) if (!inWeek(r.day)) counts.set(monday(r.day), (counts.get(monday(r.day)) ?? 0) + 1);
        const higher = [...counts.entries()].filter(([w, c]) => w < wk && c >= n).sort((a, b) => (a[0] < b[0] ? 1 : -1))[0];
        const which = inp.today && monday(inp.today) === wk ? "this week" : "that week";
        const span = prev.length ? (Date.parse(`${wk}T12:00:00Z`) - Date.parse(`${prev[0].day}T12:00:00Z`)) / 86_400_000 : 0;
        const since = higher ? `, your most since ${MONTHS[Number(higher[0].slice(5, 7)) - 1]}` : span >= 21 ? ", your most yet" : "";
        line = `It makes **${n} rows ${which}**${since}.`;
      }
      out.push({ kind: "easy", score: 66, lines: [`An easy ${fmtInt(inp.meters)} m at ${pc(pace)}.`, ...(line ? [line] : [])] });
    }
  }

  /* A FADE: the back of the row slower by 3 s a 500 or more. */
  const fade = bestCut(p, 0.2, 0.85, 1);
  if (fade && fade.after - fade.before >= 3) {
    const ra = binsMean(p.bins.slice(0, fade.i), (b) => b.spm);
    const rb = binsMean(p.bins.slice(fade.i), (b) => b.spm);
    const rate = ok(ra) && ok(rb) && ra - rb >= 2 ? ` as your rate fell from ${Math.round(ra)} to ${Math.round(rb)}` : "";
    out.push({ kind: "fade", score: 30 + (fade.after - fade.before) * 6, lines: [`You held ${pc(fade.before)} to **${mark(fade.at)} m**, then slipped to **${pc(fade.after)}**${rate}.`] });
  }

  /* A LATE PUSH, when no best has taken it already. */
  /* A best or a short quick row that already says the push carries it; it is not said twice. */
  const push = pushLine();
  if (push && pushCut && !out.some((c) => c.lines.includes(push))) out.push({ kind: "push", score: 28 + (pushCut.before - pushCut.after) * 5, lines: [push] });

  /* STEADY: every 500 inside a couple of seconds, on a row of ten minutes or more. */
  if (inp.seconds >= 600 && inp.meters >= 2000) {
    const splits: number[] = [];
    for (let m = 500; m <= p.end + 0.5; m += 500) splits.push(((p.timeAt(m) - p.timeAt(m - 500)) / 500) * 500);
    const spread = (xs: number[]) => {
      const c = mean(xs) as number;
      return { c, w: Math.max(...xs.map((x) => Math.abs(x - c))) };
    };
    const all = splits.length >= 4 ? spread(splits) : null;
    const rest = splits.length >= 5 ? spread(splits.slice(1)) : null;
    const use = all && all.w <= 2.5 ? { s: all, head: "Every 500" } : rest && rest.w <= 2.5 ? { s: rest, head: "After the first, every 500" } : null;
    if (use) {
      const lines = [`${use.head} was within **${Math.max(1, Math.ceil(use.s.w))} s of ${pc(use.s.c)}**${ok(spmNow) ? `, at ${Math.round(spmNow)} strokes a minute` : ""}.`];
      const mins = Math.floor(inp.seconds / 600) * 10;
      const longs = (inp.recs ?? []).filter((r) => r.id !== inp.id && r.s >= mins * 60 && ok(r.sd));
      let score = 40;
      if (ok(inp.sd) && longs.length >= 2 && longs.every((r) => (r.sd as number) > (inp.sd as number))) {
        lines.push(`Your steadiest row of ${mins} minutes or more.`);
        score = 58;
      }
      out.push({ kind: "steady", score, lines });
    }
  }

  /* LONGER OR SHORTER STROKES than usual, a twentieth or more. */
  if (ok(mpsNow) && ok(usualMps) && Math.abs(mpsNow - usualMps) / usualMps >= 0.05) {
    const longer = mpsNow > usualMps;
    const lines = [`Your strokes were ${longer ? "longer" : "shorter"} than usual: **${mpsNow.toFixed(1)} m** each against ${usualMps.toFixed(1)}.`];
    if (ok(spmNow) && ok(usualSpm) && Math.abs(spmNow - usualSpm) >= 2 && ok(usualPace)) {
      const ds = Math.round(Math.abs(spmNow - usualSpm));
      const dp = pace - usualPace;
      const head = Math.abs(dp) < 1.5 ? "Same pace as usual" : `${secs(Math.abs(dp), short)} s a 500 ${dp < 0 ? "quicker" : "slower"} than usual`;
      lines.push(`${head} at **${ds} ${spmNow < usualSpm ? "fewer" : "more"}** strokes a minute.`);
    }
    out.push({ kind: "strokes", score: (Math.abs(mpsNow - usualMps) / usualMps) * 600, lines });
  }

  /* A RUSHED SLIDE: the recovery a fifth or more under the usual. */
  if (ok(recNow) && ok(usualRec) && recNow <= usualRec * 0.8) {
    const lines = [`Recovery took **${recNow.toFixed(1)} s** a stroke against your usual ${usualRec.toFixed(1)}, so the slide was quicker than usual.`];
    if (ok(usualPace)) {
      const dp = pace - usualPace;
      lines.push(Math.abs(dp) < 1.5 ? `The pace was your usual ${pc(usualPace)}.` : `The pace was ${pc(pace)}, ${secs(Math.abs(dp), short)} s ${dp < 0 ? "under" : "over"} your usual.`);
    }
    out.push({ kind: "slide", score: (1 - recNow / usualRec) * 160, lines });
  }

  /* HEART RATE DRIFT, only with a strap, while the pace held. */
  const withHr = counted.filter((x) => ok(x.hr) && (x.hr as number) > 40).length;
  if (withHr >= counted.length * 0.6) {
    const h1 = binsMean(p.bins.filter((b) => b.from >= p.start + (p.end - p.start) * 0.1 && b.to <= p.start + (p.end - p.start) * 0.35), (b) => b.hr);
    const h2 = binsMean(p.bins.slice(-Math.max(2, Math.round(k * 0.2))), (b) => b.hr);
    const half = p.start + (p.end - p.start) / 2;
    const held = Math.abs(paceOver(p, half, p.end) - paceOver(p, p.start, half)) < 2.5;
    if (ok(h1) && ok(h2) && h2 - h1 >= 12 && held) {
      const halfM = inp.meters / 2;
      const halfWord = halfM % 1000 === 0 ? `${halfM / 1000}K` : `${fmtInt(Math.round(halfM / 100) * 100)} m`;
      out.push({ kind: "heart", score: 20 + (h2 - h1) * 1.4, lines: [`Heart rate climbed from **${Math.round(h1)} to ${Math.round(h2)}** while the pace held at ${pc(pace)}.`, `The last ${halfWord} cost more than the first.`] });
    }
  }

  /* FORCE FADING while the rate went up and the speed held. */
  const withPeak = p.bins.every((b) => ok(b.peak));
  if (withPeak) {
    let f: { i: number; a: number; b: number; ra: number; rb: number } | null = null;
    let fs = 0;
    const lo10 = Math.round(k * 0.1);
    const tail = binsMean(p.bins.slice(-Math.max(2, Math.round(k * 0.15))), (x) => x.peak) as number;
    for (let i = Math.round(k * 0.3); i <= Math.round(k * 0.8); i++) {
      const a = binsMean(p.bins.slice(lo10, i), (b) => b.peak) as number;
      const after = binsMean(p.bins.slice(i), (b) => b.peak) as number;
      const ra = binsMean(p.bins.slice(0, i), (x) => x.spm);
      const rb = binsMean(p.bins.slice(i), (x) => x.spm);
      const sc = (a - after) * Math.sqrt((i * (k - i)) / k);
      if (ok(ra) && ok(rb) && tail <= a * 0.85 && rb - ra >= 1 && sc > fs) {
        fs = sc;
        f = { i, a, b: tail, ra, rb };
      }
    }
    const speedHeld = f ? paceOver(p, p.bins[f.i].from, p.end) - paceOver(p, p.start, p.bins[f.i].from) < 2 : false;
    if (f && speedHeld) {
      const drop = 1 - f.b / f.a;
      const words: [number, string][] = [
        [0.1, "a tenth"],
        [0.2, "a fifth"],
        [0.25, "a quarter"],
        [1 / 3, "a third"],
      ];
      const word = words.find(([v]) => Math.abs(v - drop) <= 0.025)?.[1] ?? `${Math.round(drop * 100)}%`;
      const len = Math.round((p.end - p.bins[f.i].from) / 100) * 100;
      out.push({
        kind: "force",
        score: drop * 260,
        lines: [`Peak force fell by ${word} over the last ${fmtInt(len)} m, from **${Math.round(f.a)} to ${Math.round(f.b)} N**, while the rate went up.`, `The speed came from rating, not pulling.`],
      });
    }
  }

  if (!out.length) return null;
  out.sort((a, b) => b.score - a.score);
  const top = out[0];
  let lines = top.lines.slice(0, 2);
  let also: ReadKind | null = null;
  /* One line from the next, when the first said only one and the next stands out too. */
  if (lines.length < 2) {
    const next = out.find((c) => c !== top && c.score >= 30 && !(top.kind === "push" && c.kind === "best") && !lines.includes(c.lines[0]));
    if (next) {
      lines = [...lines, next.lines[0]];
      also = next.kind;
    }
  }
  const text = lines.join(" ");
  return { kind: top.kind, also, segs: segsOf(text), text: text.replace(/\*\*/g, "") };
}

const segsOf = (s: string): Seg[] =>
  s
    .split("**")
    .map((t, i) => (i % 2 ? { t, b: true } : { t }))
    .filter((x) => x.t.length > 0);

/* An analysed recording as the reading's figures. Heart rate is the document's (the analysis
 * leaves it out); force in newtons. */
export function readStrokesOf(a: ErgAnalysis, doc: TelemetryDoc): ReadStroke[] {
  const hr = new Map(doc.strokes.map((s) => [s.n, s.hr]));
  return a.series
    .filter((s) => s.counted)
    .map((s) => ({
      m: s.distanceM,
      s: s.elapsedS,
      spm: s.spm,
      mps: s.mps,
      recS: s.recoveryS,
      peak: ok(s.peakLbf) ? lbfToNewtons(s.peakLbf) : null,
      hr: hr.get(s.n) ?? null,
    }));
}
