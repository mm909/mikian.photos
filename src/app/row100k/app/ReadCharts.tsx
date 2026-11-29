"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { READ } from "./readData";
import { LIFE } from "./lifeData";
import { BLUE, ChartCard, FIELD, GRAY, INK, RULE, pace } from "./LiveCharts";

/* THE READ OF A ROW AND THE ROW AGAINST EVERYONE, drawn on the page
 * (owner, 2026-11-28, fourth pass: every chart a real title and a short
 * headline of why it is useful, "animation where it helps", no box inside
 * a box, nothing cut off, and "REAL DATA everywhere"). Each card is the
 * owner's own 5K of 2026-11-27 and the field the app compares it with
 * (readData.ts), worked the way the app works it.
 *
 * FIFTH PASS (owner, 2026-11-29):
 *   - the first 50 m of every stroke series is left off every chart (the
 *     first pull's 2:03 stretched the axes): `afterStart`;
 *   - paces and times floored to the whole second (`pace`), no 5,000 m
 *     time with a decimal;
 *   - a caption says what changed and whether it is good, in words and
 *     percentages ("each stroke did 3% more work late in the row"), never
 *     "first third 24.7 spm", never a "Work on:" label, never a "±";
 *   - standing against the field as a share of rowers ("steadier than 67%
 *     of rowers", "more consistent than", "your strokes varied more
 *     than"); the force curve said in words, not 45% against 42%;
 *   - the splits play again every time the card comes back into view.
 * A card draws itself in when it comes into view; with reduced motion it
 * is simply there. */

const W = 340;
const LIGHT = "#CFE3F0";

/* 0 to 1 over `ms` when the card comes into view, eased: once, or every
 * time it comes back (`replay`). */
function useSeen(ms = 1400, replay = false, threshold = 0.35): [RefObject<HTMLDivElement>, number] {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setK(1);
      return;
    }
    const el = box.current;
    if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) {
          if (replay) {
            cancelAnimationFrame(raf);
            setK(0);
          }
          return;
        }
        if (!replay) io.disconnect();
        cancelAnimationFrame(raf);
        let t0 = 0;
        const frame = (t: number) => {
          if (!t0) t0 = t;
          const v = Math.min(1, (t - t0) / ms);
          setK(1 - (1 - v) ** 3);
          if (v < 1) raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      },
      { threshold },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ms, replay, threshold]);
  return [box, k];
}

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const mean = (a: readonly number[]) => a.reduce((s, v) => s + v, 0) / a.length;
const quantile = (sorted: readonly number[], p: number) => {
  const i = (sorted.length - 1) * p;
  const a = Math.floor(i);
  const b = Math.ceil(i);
  return sorted[a] + (sorted[b] - sorted[a]) * (i - a);
};
const fmtInt = (v: number) => Math.round(v).toLocaleString("en-US");
const pct = (v: number) => `${Math.round(Math.abs(v))}%`;

/* THE STROKE SERIES FROM 50 M ON. Rate, length and work come a sample
 * every few strokes; a sample is kept once the row had covered 50 m before
 * it began (meters from the strokes' own lengths). */
type Series = readonly (readonly [number, number])[];
const KEEP: boolean[] = (() => {
  let d = 0;
  return READ.len.map(([s, l], i) => {
    const before = d;
    d += (s - (i ? READ.len[i - 1][0] : 0)) * l;
    return before >= 50;
  });
})();
const afterStart = (a: Series): Series => a.filter((_, i) => KEEP[i]);
const RATE = afterStart(READ.rate);
const LEN = afterStart(READ.len);
const WORK = afterStart(READ.work);
const thirds = (a: Series) => {
  const t = Math.floor(a.length / 3);
  return [mean(a.slice(0, t).map((p) => p[1])), mean(a.slice(-t).map((p) => p[1]))] as const;
};

/* A line through points, the first `k` of it. */
function linePath(pts: Series, x: (v: number) => number, y: (v: number) => number, k = 1): string {
  const n = Math.max(2, Math.round(pts.length * clamp(k)));
  return pts
    .slice(0, n)
    .map(([a, b], i) => `${i ? "L" : "M"}${x(a).toFixed(1)},${y(b).toFixed(1)}`)
    .join("");
}

/* WHERE A ROW STANDS AMONG THE ROWERS (Field.tsx standing): how many it
 * beats and how many beat it, `side` the better end. `share` is the bigger
 * of the two as a percent of the field, and whether that is the good side. */
function standing(vals: readonly number[], mine: number, side: "low" | "high", tie: number): { good: boolean; share: number } {
  let under = 0;
  let over = 0;
  for (const v of vals) {
    if (v < mine - tie) under++;
    else if (v > mine + tie) over++;
  }
  const n = vals.length;
  const beaten = side === "low" ? over : under;
  const ahead = side === "low" ? under : over;
  const good = beaten >= ahead;
  return { good, share: clamp(Math.round((100 * (good ? beaten : ahead)) / n), 1, 99) };
}

/* ================================================================ THE READ */

/* HOW STEADY: the two scores and where the steadiness stands, over every
 * stroke's split in half-second bars. */
export function SteadyCard() {
  const [box, k] = useSeen(1200);
  const bins = READ.bins;
  const H = 190;
  const P = { l: 10, r: 10, t: 12, b: 30 };
  const top = Math.max(...bins.map((b) => b[1]));
  const lo = bins[0][0];
  const hi = bins[bins.length - 1][0] + 0.5;
  const x = (s: number) => P.l + ((s - lo) / (hi - lo)) * (W - P.l - P.r);
  const y = (c: number) => H - P.b - (c / top) * (H - P.t - P.b);
  const avg = READ.row.avgPace;
  const sd = READ.mine.spread;
  const bw = (W - P.l - P.r) / bins.length;
  const st = standing(READ.field.spread, sd, "low", 0.05);
  return (
    <ChartCard
      box={box}
      title="How steady"
      tag="After"
      head="How evenly you held your pace, stroke after stroke."
      foot={st.good ? `Your splits held tight around ${pace(avg)}, steadier than ${st.share}% of rowers. Even pacing turns the same fitness into a faster time.` : `Your split swung more than ${st.share}% of rowers'. Evening it out is the quickest time there is to find.`}
    >
      <div className="al-figs">
        <div>
          <span className="mono">Steady pace</span>
          <b>{READ.mine.steady}</b>
          <small className="mono">/100</small>
        </div>
        <div>
          <span className="mono">Same stroke</span>
          <b>{READ.mine.same}</b>
          <small className="mono">/100</small>
        </div>
        <div>
          <span className="mono">{st.good ? "Steadier than" : "Less steady than"}</span>
          <b>{st.share}</b>
          <small className="mono">%</small>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Every stroke's split, from ${pace(lo)} to ${pace(hi)}, most of them close to ${pace(avg)}`}>
        <rect x={x(avg - sd)} y={P.t} width={x(avg + sd) - x(avg - sd)} height={H - P.t - P.b} fill={LIGHT} opacity={0.7} />
        {bins.map(([s, c]) => (
          <rect key={s} x={x(s) + 1} y={y(c * k)} width={Math.max(1, bw - 2)} height={H - P.b - y(c * k)} fill={INK} />
        ))}
        <line x1={x(avg)} x2={x(avg)} y1={P.t - 4} y2={H - P.b} stroke={BLUE} strokeWidth={2} />
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke={INK} strokeWidth={1.5} />
        <text x={P.l} y={H - P.b + 15} className="al-ax">{pace(lo)}</text>
        <text x={x(avg)} y={H - P.b + 15} textAnchor="middle" className="al-ax al-blue">{pace(avg)}</text>
        <text x={W - P.r} y={H - P.b + 15} textAnchor="end" className="al-ax">{pace(hi)}</text>
        <text x={P.l} y={H - 2} className="al-ax">← FASTER</text>
        <text x={W - P.r} y={H - 2} textAnchor="end" className="al-ax">SLOWER →</text>
      </svg>
    </ChartCard>
  );
}

/* RATE AND LENGTH along the piece: strokes a minute in the blue, meters a
 * stroke dashed, each on its own scale. The caption says what changed,
 * first third against last, and what it means. */
function rateLengthLine(): string {
  const [ra, rb] = thirds(RATE);
  const [la, lb] = thirds(LEN);
  const one = Math.round(ra) === Math.round(rb);
  const r = (v: number) => (one ? v.toFixed(1) : String(Math.round(v)));
  const dl = ((lb - la) / la) * 100;
  const up = rb > ra;
  const longer = lb > la;
  if (up && !longer) return `Your rate climbed from ${r(ra)} to ${r(rb)} a minute while each stroke got ${pct(dl)} shorter: the speed came from quicker strokes, not longer ones. Hold the length as the rate climbs and the same effort goes further.`;
  if (!up && longer) return `Your strokes got ${pct(dl)} longer and your rate came down from ${r(ra)} to ${r(rb)} as you went: more speed out of every pull, on less effort. That is efficient rowing.`;
  if (up && longer) return `Your rate rose from ${r(ra)} to ${r(rb)} and each stroke got ${pct(dl)} longer: you built all the way to the finish, the way a strong piece ends.`;
  return `Your rate eased from ${r(ra)} to ${r(rb)} and each stroke got ${pct(dl)} shorter as you went: the stroke shrank as you tired, and the length is where the time is.`;
}
export function RateLengthCard() {
  const [box, k] = useSeen(1600);
  const H = 220;
  const P = { l: 34, r: 40, t: 22, b: 30 };
  const n = RATE[RATE.length - 1][0];
  const s0 = RATE[0][0];
  const span = (a: Series, pad: number) => [Math.min(...a.map((p) => p[1])) - pad, Math.max(...a.map((p) => p[1])) + pad];
  const [r0, r1] = span(RATE, 0.3);
  const [l0, l1] = span(LEN, 0.05);
  const x = (s: number) => P.l + ((s - s0) / (n - s0)) * (W - P.l - P.r);
  const yr = (v: number) => H - P.b - ((v - r0) / (r1 - r0)) * (H - P.t - P.b);
  const yl = (v: number) => H - P.b - ((v - l0) / (l1 - l0)) * (H - P.t - P.b);
  return (
    <ChartCard box={box} title="Rate and length" tag="After" head="How quick your strokes were, how far each one went, and when that changed." foot={rateLengthLine()}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Strokes a minute and meters a stroke over ${n} strokes`}>
        <text x={P.l} y={12} className="al-ax al-blue">STROKES A MINUTE</text>
        <text x={W - P.r + 36} y={12} textAnchor="end" className="al-ax">METERS A STROKE ---</text>
        {[0, 0.5, 1].map((f) => {
          const v = r0 + f * (r1 - r0);
          const lv = l0 + f * (l1 - l0);
          return (
            <g key={f}>
              <line x1={P.l} x2={W - P.r} y1={yr(v)} y2={yr(v)} stroke={RULE} />
              <text x={P.l - 5} y={yr(v) + 3.5} textAnchor="end" className="al-ax al-blue">{v.toFixed(1)}</text>
              <text x={W - P.r + 5} y={yl(lv) + 3.5} className="al-ax">{lv.toFixed(2)}</text>
            </g>
          );
        })}
        <path d={linePath(LEN, x, yl, k)} fill="none" stroke={INK} strokeWidth={1.6} strokeDasharray="4 3" />
        <path d={linePath(RATE, x, yr, k)} fill="none" stroke={BLUE} strokeWidth={2.2} strokeLinejoin="round" />
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke={INK} strokeWidth={1.5} />
        {[100, 200, 300, 400].filter((s) => s < n).map((s) => (
          <text key={s} x={x(s)} y={H - P.b + 15} textAnchor="middle" className="al-ax">{s}</text>
        ))}
        <text x={W - P.r} y={H - 2} textAnchor="end" className="al-ax">STROKE</text>
      </svg>
    </ChartCard>
  );
}

/* WORK PER STROKE: joules in each stroke and the straight trend through
 * the row; the caption is the change, first third to last, in percent. */
export function WorkCard() {
  const [box, k] = useSeen(1600);
  const H = 220;
  const P = { l: 40, r: 10, t: 22, b: 30 };
  const work = WORK;
  const s0 = work[0][0];
  const n = work[work.length - 1][0];
  const lo = Math.floor((Math.min(...work.map((p) => p[1])) - 10) / 20) * 20;
  const hi = Math.ceil((Math.max(...work.map((p) => p[1])) + 10) / 20) * 20;
  const x = (s: number) => P.l + ((s - s0) / (n - s0)) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - ((v - lo) / (hi - lo)) * (H - P.t - P.b);
  /* the straight trend, least squares */
  const mx = mean(work.map((p) => p[0]));
  const my = mean(work.map((p) => p[1]));
  const slope = work.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / work.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  const at = (s: number) => my + slope * (s - mx);
  const [wa, wb] = thirds(work);
  const dw = ((wb - wa) / wa) * 100;
  const foot =
    Math.abs(dw) < 1
      ? "Each stroke did the same work from the first 500 m to the last: your power held all the way to the line."
      : dw > 0
        ? `Each stroke did ${pct(dw)} more work late in the row than early: your power held and grew to the line. That is a strong finish.`
        : `Each stroke did ${pct(dw)} less work late in the row than early: the power faded toward the line, and that is where the time went.`;
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += 40) ticks.push(v);
  const end = s0 + (n - s0) * k;
  return (
    <ChartCard box={box} title="Work per stroke" tag="After" head="Whether the power in your stroke held up to the line." foot={foot}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Joules a stroke over ${n} strokes, ${dw >= 0 ? "up" : "down"} ${pct(dw)} from the first third to the last`}>
        <text x={P.l} y={12} className="al-ax">JOULES A STROKE</text>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={RULE} />
            <text x={P.l - 5} y={y(v) + 3.5} textAnchor="end" className="al-ax">{v}</text>
          </g>
        ))}
        <path d={linePath(work, x, y, k)} fill="none" stroke={BLUE} strokeWidth={2.2} strokeLinejoin="round" />
        <line x1={x(s0)} x2={x(end)} y1={y(at(s0))} y2={y(at(end))} stroke={GRAY} strokeWidth={1.5} strokeDasharray="5 4" />
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke={INK} strokeWidth={1.5} />
        {[100, 200, 300, 400].filter((s) => s < n).map((s) => (
          <text key={s} x={x(s)} y={H - P.b + 15} textAnchor="middle" className="al-ax">{s}</text>
        ))}
        <text x={W - P.r} y={H - 2} textAnchor="end" className="al-ax">STROKE</text>
      </svg>
    </ChartCard>
  );
}

/* THE SPLITS: every 500 m with its split, rate and watts, the watts as a
 * bar, the fastest in the blue. The bars grow again every time the card
 * comes back into view (owner, 2026-11-29). */
export function SplitsCard() {
  /* Sooner (owner, 2026-11-29: "The splits animation can happen a little
   * earlier"): it starts as the card's first tenth comes into view. */
  const [box, k] = useSeen(800, true, 0.1);
  const rows = READ.splits;
  const fastest = Math.min(...rows.map((r) => r[2] ?? Infinity));
  const wMax = Math.max(...rows.map((r) => r[4] ?? 0));
  const wMin = Math.min(...rows.map((r) => r[4] ?? Infinity));
  const time = pace(rows.reduce((s, r) => s + r[1], 0));
  const last = rows[rows.length - 1][2] === fastest;
  return (
    <ChartCard
      box={box}
      title="Splits"
      tag="After"
      head="Every 500 m: its split, rate and watts."
      foot={`${fmtInt(READ.row.meters)} m in ${time}, ${pace(READ.row.avgPace)} a 500 and ${READ.row.watts} watts on average.${last ? " The fastest 500 was the last one." : ""}`}
    >
      <table className="al-splits">
        <thead>
          <tr>
            <th className="mono">M</th>
            <th className="mono">Split</th>
            <th className="mono">Rate</th>
            <th className="mono">Watts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([end, , p, spm, watts]) => (
            <tr key={end} className={p === fastest ? "al-fast" : undefined}>
              <td className="mono">{fmtInt(Math.round(end / 100) * 100)}</td>
              <td className="mono">{p ? pace(p) : "-"}</td>
              <td className="mono">{spm ? Math.round(spm) : "-"}</td>
              <td className="mono al-watts">
                <i style={{ width: `${watts ? (12 + (88 * (watts - wMin)) / Math.max(1, wMax - wMin)) * k : 0}%` }} />
                <span>{watts ?? "-"}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ChartCard>
  );
}

/* LIFETIME METERS (owner, 2026-11-29: "Tracked forever. Always going up."
 * — a lifetime of rowing that only adds, not a board to fall down): every
 * meter the owner has rowed, added up day by day (lifeData.ts). */
export function LifetimeCard() {
  const [box, k] = useSeen(1800);
  const H = 220;
  const P = { l: 46, r: 12, t: 22, b: 30 };
  const DAY = 86_400_000;
  const t = (d: string) => Date.parse(`${d}T12:00:00Z`);
  const t0 = t(LIFE[0][0]);
  const t1 = t(LIFE[LIFE.length - 1][0]);
  let run = 0;
  const pts: [number, number][] = [[t0 - DAY / 2, 0]];
  for (const [d, m] of LIFE) {
    pts.push([t(d), run]);
    run += m;
    pts.push([t(d), run]);
  }
  pts.push([t1 + DAY / 2, run]);
  const total = run;
  const top = Math.ceil(total / 200_000) * 200_000;
  const x = (v: number) => P.l + ((v - (t0 - DAY / 2)) / (t1 - t0 + DAY)) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - (v / top) * (H - P.t - P.b);
  const shown = pts.slice(0, Math.max(2, Math.round(pts.length * clamp(k))));
  const line = shown.map(([a, b], i) => `${i ? "L" : "M"}${x(a).toFixed(1)},${y(b).toFixed(1)}`).join("");
  const head = shown[shown.length - 1];
  const area = `${line}L${x(head[0]).toFixed(1)},${y(0)}L${x(pts[0][0]).toFixed(1)},${y(0)}Z`;
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += 200_000) ticks.push(v);
  const months = [["2026-09-01", "SEP"], ["2026-10-01", "OCT"], ["2026-11-01", "NOV"]].map(([d, m]) => [t(d), m] as const);
  return (
    <ChartCard box={box} title="Lifetime meters" tag="All time" head="From your first row to your last, day by day." foot={`${fmtInt(total)} m since September 1. Every row adds to it, and it never comes down.`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Lifetime meters climbing from 0 on September 1 to ${fmtInt(total)}`}>
        <text x={P.l} y={12} className="al-ax">METERS, ALL TIME</text>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={RULE} />
            <text x={P.l - 5} y={y(v) + 3.5} textAnchor="end" className="al-ax">{v ? `${v / 1000}K` : "0"}</text>
          </g>
        ))}
        <path d={area} fill={LIGHT} opacity={0.6} />
        <path d={line} fill="none" stroke={BLUE} strokeWidth={2.4} strokeLinejoin="round" />
        <circle cx={x(head[0])} cy={y(head[1])} r={4} fill={BLUE} />
        <text x={Math.min(x(head[0]), W - P.r)} y={y(head[1]) - 9} textAnchor={x(head[0]) > W * 0.6 ? "end" : "start"} className="al-val al-blue">{`${fmtInt(head[1])} M`}</text>
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke={INK} strokeWidth={1.5} />
        {months.map(([v, m]) => (
          <text key={m} x={x(v)} y={H - P.b + 15} className="al-ax">{m}</text>
        ))}
      </svg>
    </ChartCard>
  );
}

/* ========================================================== AGAINST EVERYONE
 * Each card says where the row stands among the rowers on record and, at
 * the bottom, why that is good or what sets the rower apart (owner,
 * 2026-11-29: never "Work on:"). */

function VsCard({ title, stand, foot, box, children }: { title: string; stand: string; foot: string; box: RefObject<HTMLDivElement>; children: ReactNode }) {
  return (
    <ChartCard box={box} className="al-vs" title={title} tag="Vs everyone" head={`${stand}.`} foot={foot}>
      {children}
    </ChartCard>
  );
}

/* THE FIELD AS A CURVE: one figure a rower smoothed into a shape, a tick
 * for each rower under it, the middle dashed and the row in the blue. The
 * part of the field the row beats is washed blue when one side is better.
 * The curve comes across, then the row's line slides out from the middle
 * to where it stands. */
function Density({ vals, mine, fmt, beat, k, label }: { vals: readonly number[]; mine: number; fmt: (v: number) => string; beat: "low" | "high"; k: number; label: string }) {
  const H = 196;
  const P = { l: 10, r: 10, t: 40, b: 34 };
  const sorted = [...vals].sort((a, b) => a - b);
  const n = sorted.length;
  const m = mean(sorted);
  const sd = Math.sqrt(mean(sorted.map((v) => (v - m) ** 2))) || 1;
  const h = 1.06 * sd * n ** -0.2;
  const lo = Math.min(sorted[0], mine) - 1.5 * h;
  const hi = Math.max(sorted[n - 1], mine) + 1.5 * h;
  const STEPS = 90;
  const xs = Array.from({ length: STEPS }, (_, i) => lo + (i / (STEPS - 1)) * (hi - lo));
  const ds = xs.map((x0) => sorted.reduce((s, v) => s + Math.exp(-0.5 * ((x0 - v) / h) ** 2), 0));
  const top = Math.max(...ds);
  const x = (v: number) => P.l + ((v - lo) / (hi - lo)) * (W - P.l - P.r);
  const y = (d: number) => H - P.b - (d / top) * (H - P.t - P.b);
  const curve = xs.map((v, i) => `${i ? "L" : "M"}${x(v).toFixed(1)},${y(ds[i]).toFixed(1)}`).join("");
  const area = `${curve}L${x(hi)},${y(0)}L${x(lo)},${y(0)}Z`;
  const med = quantile(sorted, 0.5);
  const slide = clamp((k - 0.45) / 0.55);
  const at = med + (mine - med) * (1 - (1 - slide) ** 3);
  const dAt = sorted.reduce((s, v) => s + Math.exp(-0.5 * ((at - v) / h) ** 2), 0);
  const id = `cl-${label.replace(/[^a-z]/gi, "")}`;
  const wash = beat === "low" ? { x: x(mine), w: x(hi) - x(mine) } : { x: x(lo), w: x(mine) - x(lo) };
  const youRight = x(mine) > W * 0.62;
  const ticks = [lo + 1.5 * h, (lo + hi) / 2, hi - 1.5 * h];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: you ${fmt(mine)}, the rower in the middle ${fmt(med)}, ${n} rowers`}>
      <defs>
        <clipPath id={id}>
          <rect x={0} y={0} width={P.l + (W - P.l - P.r) * clamp(k / 0.6)} height={H} />
          </clipPath>
        <clipPath id={`${id}-w`}>
          <path d={area} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <path d={area} fill={FIELD} />
        <rect x={wash.x} y={0} width={Math.max(0, wash.w)} height={H} fill={LIGHT} clipPath={`url(#${id}-w)`} opacity={slide} />
        <path d={curve} fill="none" stroke={INK} strokeWidth={1.4} />
      </g>
      <line x1={x(med)} x2={x(med)} y1={y(sorted.reduce((s, v) => s + Math.exp(-0.5 * ((med - v) / h) ** 2), 0))} y2={H - P.b} stroke={GRAY} strokeDasharray="3 3" />
      <text x={x(med)} y={P.t - 26} textAnchor={x(med) > W * 0.6 ? "end" : "start"} dx={x(med) > W * 0.6 ? -4 : 4} className="al-ax">{`MIDDLE ${fmt(med)}`}</text>
      {sorted.map((v, i) => (
        <line key={i} x1={x(v)} x2={x(v)} y1={H - P.b + 3} y2={H - P.b + 10} stroke={GRAY} />
      ))}
      <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke={INK} strokeWidth={1.5} />
      {ticks.map((t, i) => (
        <text key={i} x={x(t)} y={H - P.b + 24} textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"} className="al-ax">{fmt(t)}</text>
      ))}
      {slide > 0 ? (
        <g opacity={clamp(slide * 3)}>
          <line x1={x(at)} x2={x(at)} y1={P.t - 4} y2={H - P.b} stroke={BLUE} strokeWidth={2.2} />
          <circle cx={x(at)} cy={y(dAt)} r={4} fill={BLUE} />
          <text x={x(at)} y={P.t - 6} textAnchor={youRight ? "end" : "start"} dx={youRight ? -5 : 5} className="al-val al-blue">{`YOU ${fmt(mine)}`}</text>
        </g>
      ) : null}
    </svg>
  );
}

export function SpreadVsCard() {
  const [box, k] = useSeen(1800);
  const f = READ.field.spread;
  const mine = READ.mine.spread;
  const st = standing(f, mine, "low", 0.05);
  return (
    <VsCard
      box={box}
      title="Steady pace"
      stand={st.good ? `Steadier than ${st.share}% of rowers` : `Less steady than ${st.share}% of rowers`}
      foot={st.good ? "You hold your split where most rowers wander. Even pacing spends your energy evenly, so the same fitness rows a faster time." : "Your split wanders more than most. Evening it out is the cheapest speed there is."}
    >
      <Density vals={f} mine={mine} fmt={(v) => `${v.toFixed(1)} s`} beat="low" k={k} label="Split spread" />
      <p className="al-scale mono">How far each split strays · lower is steadier · {f.length} rowers</p>
    </VsCard>
  );
}

export function SameVsCard() {
  const [box, k] = useSeen(1800);
  const f = READ.field.same;
  const mine = READ.mine.same;
  const st = standing(f, mine, "high", 0.5);
  return (
    <VsCard
      box={box}
      title="Same stroke"
      stand={st.good ? `More consistent stroke to stroke than ${st.share}% of rowers` : `Your strokes varied more than ${st.share}% of rowers'`}
      foot={st.good ? "The same catch and the same drive, every time. A stroke that repeats is speed you do not have to train for." : "Your pace stays steady while the stroke itself changes: you adjust stroke by stroke to hold the split. A stroke that repeats is the next free speed."}
    >
      <Density vals={f} mine={mine} fmt={(v) => String(Math.round(v))} beat="high" k={k} label="Same stroke" />
      <p className="al-scale mono">Out of 100 · higher is more alike · {f.length} rowers</p>
    </VsCard>
  );
}

export function LengthVsCard() {
  const [box, k] = useSeen(1800);
  const f = READ.field.length;
  const mine = READ.mine.length;
  const st = standing(f, mine, "high", 0.01);
  return (
    <VsCard
      box={box}
      title="Meters a stroke"
      stand={st.good ? `Longer strokes than ${st.share}% of rowers` : `Shorter strokes than ${st.share}% of rowers`}
      foot={st.good ? "Each pull carries you further than almost anyone's. A long stroke at a moderate rate is how the biggest engines row." : "A longer drive at the same rate is free speed: more meters for every pull."}
    >
      <Density vals={f} mine={mine} fmt={(v) => `${v.toFixed(1)} m`} beat="high" k={k} label="Meters a stroke" />
      <p className="al-scale mono">At the same rate, longer is faster · {f.length} rowers</p>
    </VsCard>
  );
}

/* THE FORCE CURVE against everyone's: each scaled to its own peak, so it is
 * the shape that is compared, not the size. Said in words (owner,
 * 2026-11-29, of "peaks 45% ... everyone's 42%": "I just can't feel"):
 * the same shape as the field, or a push earlier or later than most. */
export function ForceVsCard() {
  const [box, k] = useSeen(1800);
  const mineRaw = READ.force;
  const peak = Math.max(...mineRaw);
  const mine = mineRaw.map((v) => Math.max(0, v) / peak);
  const field = READ.field.force ?? [];
  const H = 210;
  const P = { l: 30, r: 10, t: 34, b: 30 };
  const x = (f: number) => P.l + f * (W - P.l - P.r);
  const y = (v: number) => H - P.b - v * (H - P.t - P.b);
  const path = (pts: readonly number[]) => linePath(pts.map((v, i) => [i / (pts.length - 1), v] as const), x, y, k);
  const myAt = Math.round(READ.forcePeakPct);
  const fieldAt = Math.round(READ.field.forcePeakPct ?? 0);
  const close = Math.abs(myAt - fieldAt) <= 6;
  return (
    <VsCard
      box={box}
      title="Force curve"
      stand={close ? "Your stroke has the same shape as everyone's" : `You push ${myAt < fieldAt ? "earlier" : "later"} in the drive than most rowers`}
      foot={close ? "A quick catch, the peak just before halfway, a long finish. The shape is right, so the speed is in a harder push." : myAt < fieldAt ? "You hit your hardest early, off the catch. Most rowers build into it, legs first and then the back." : "You build into your hardest push late in the drive. Most rowers reach it sooner, off the legs."}
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={close ? "Your force curve against everyone's: the same shape" : `Your force curve against everyone's: you push ${myAt < fieldAt ? "earlier" : "later"}`}>
        {[0.25, 0.5, 0.75, 1].map((v) => (
          <line key={v} x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={RULE} />
        ))}
        <path d={`${path(field)}L${x(k >= 1 ? 1 : k)},${y(0)}L${x(0)},${y(0)}Z`} fill={FIELD} />
        <path d={path(field)} fill="none" stroke={GRAY} strokeWidth={1.8} />
        <path d={path(mine)} fill="none" stroke={BLUE} strokeWidth={2.4} strokeLinejoin="round" />
        <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} stroke={INK} strokeWidth={1.5} />
        <text x={P.l} y={H - P.b + 15} className="al-ax">CATCH</text>
        <text x={W - P.r} y={H - P.b + 15} textAnchor="end" className="al-ax">FINISH</text>
        <text x={W - P.r} y={H - 2} textAnchor="end" className="al-ax">ACROSS THE DRIVE</text>
      </svg>
      <p className="al-scale mono">
        <span className="al-key al-key-you" /> You <span className="al-key al-key-all" /> Everyone · {READ.field.forceRowers} rowers
      </p>
    </VsCard>
  );
}

/* PACING against everyone's: the split along the piece as percent off the
 * row's own average, quicker up, for this row and for the field's average
 * rower. Its line is the second half against the first. */
export function PacingVsCard() {
  const [box, k] = useSeen(1800);
  const mine = READ.mine.pacing;
  const field = READ.field.pacing ?? [];
  const H = 210;
  const P = { l: 34, r: 10, t: 22, b: 30 };
  const all = [...mine, ...field];
  const span = Math.ceil(Math.max(...all.map(Math.abs)) + 0.5);
  const x = (f: number) => P.l + f * (W - P.l - P.r);
  const y = (v: number) => P.t + ((v + span) / (2 * span)) * (H - P.t - P.b);
  const path = (pts: readonly number[]) => linePath(pts.map((v, i) => [i / (pts.length - 1), v] as const), x, y, k);
  const splits = READ.splits;
  const firstK = ((splits[0][1] + splits[1][1]) / splits[1][0]) * 500;
  const restK = (splits.slice(2).reduce((s, r) => s + r[1], 0) / (splits[splits.length - 1][0] - splits[1][0])) * 500;
  const lastSplit = splits[splits.length - 1][2];
  const fastestLast = lastSplit === Math.min(...splits.map((r) => r[2]));
  const st = standing(READ.field.halves ?? [], READ.mine.halves, "low", 0.05);
  const foot =
    firstK > restK
      ? `You finished faster than you started: the first 1,000 m was the slowest stretch at ${pace(firstK)}${fastestLast ? `, the last 500 m the fastest at ${pace(lastSplit)}` : `, the rest ${pace(restK)}`}.`
      : `You went out hard at ${pace(firstK)} for the first 1,000 m and held ${pace(restK)} after it.`;
  return (
    <VsCard box={box} title="Pacing" stand={st.good ? `A faster second half than ${st.share}% of rowers` : `A slower second half than ${st.share}% of rowers`} foot={foot}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Your split along the piece against everyone's, as percent off each row's own average">
        <text x={P.l} y={12} className="al-ax">PERCENT OFF YOUR AVERAGE · QUICKER IS UP</text>
        {[-span, 0, span].map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={v === 0 ? GRAY : RULE} strokeDasharray={v === 0 ? "4 3" : undefined} />
            <text x={P.l - 5} y={y(v) + 3.5} textAnchor="end" className="al-ax">{v === 0 ? "0" : `${v > 0 ? "+" : "−"}${Math.abs(v)}`}</text>
          </g>
        ))}
        <path d={path(field)} fill="none" stroke={GRAY} strokeWidth={1.8} />
        <path d={path(mine)} fill="none" stroke={BLUE} strokeWidth={2.4} strokeLinejoin="round" />
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke={INK} strokeWidth={1.5} />
        {[0, 25, 50, 75, 100].map((f) => (
          <text key={f} x={x(f / 100)} y={H - P.b + 15} textAnchor="middle" className="al-ax">{f}</text>
        ))}
        <text x={W - P.r} y={H - 2} textAnchor="end" className="al-ax">PERCENT OF THE PIECE</text>
      </svg>
      <p className="al-scale mono">
        <span className="al-key al-key-you" /> You <span className="al-key al-key-all" /> Everyone · {READ.field.halvesN} rowers
      </p>
    </VsCard>
  );
}
