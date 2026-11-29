"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { READ } from "./readData";
import { BLUE, ChartCard, FIELD, GRAY, INK, RULE, clock } from "./LiveCharts";

/* THE READ OF A ROW AND THE ROW AGAINST EVERYONE, drawn on the page
 * (owner, 2026-11-28, fourth pass: every chart a real title and a short
 * headline of why it is useful, "animation where it helps", no box inside
 * a box, nothing cut off, no dots that mean nothing, and "REAL DATA
 * everywhere ... make sure it is"). Each card is the owner's own 5K of
 * 2026-11-27 and the field the app compares it with (readData.ts), worked
 * the way the app works it: the comparison lines are the app's own
 * (mobile/src/screens/Field.tsx standing: "Steadier than 67% of rowers").
 * A card draws itself in the first time it comes into view; with reduced
 * motion it is simply there. */

const W = 340;
const LIGHT = "#CFE3F0";

/* 0 to 1 over `ms` the first time the card is in view, eased. */
function useSeen(ms = 1400): [RefObject<HTMLDivElement>, number] {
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
        if (!e.isIntersecting) return;
        io.disconnect();
        let t0 = 0;
        const frame = (t: number) => {
          if (!t0) t0 = t;
          const v = Math.min(1, (t - t0) / ms);
          setK(1 - (1 - v) ** 3);
          if (v < 1) raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ms]);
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

/* A line through points, the first `k` of it. */
function linePath(pts: readonly (readonly [number, number])[], x: (v: number) => number, y: (v: number) => number, k = 1): string {
  const n = Math.max(2, Math.round(pts.length * clamp(k)));
  return pts
    .slice(0, n)
    .map(([a, b], i) => `${i ? "L" : "M"}${x(a).toFixed(1)},${y(b).toFixed(1)}`)
    .join("");
}

/* WHERE A ROW STANDS AMONG THE ROWERS, said the way the app says it
 * (Field.tsx standing): from the side most of the field is on, as a share
 * of rowers once there are ten. */
function standing(vals: readonly number[], mine: number, side: "low" | "high", tie: number, win: string, lose: string): string {
  let under = 0;
  let over = 0;
  for (const v of vals) {
    if (v < mine - tie) under++;
    else if (v > mine + tie) over++;
  }
  const n = vals.length;
  const beaten = side === "low" ? over : under;
  const ahead = side === "low" ? under : over;
  const of = (c: number) => (n >= 10 ? `${clamp(Math.round((100 * c) / n), 1, 99)}% of rowers` : `${c} of the ${n} rowers`);
  if (!beaten && !ahead) return "Level with every rower on record";
  if (beaten === n) return `${win} than every rower on record`;
  if (ahead === n) return `${lose} than every rower on record`;
  return beaten >= ahead ? `${win} than ${of(beaten)}` : `${lose} than ${of(ahead)}`;
}

/* ================================================================ THE READ */

/* HOW STEADY: the two scores and the split spread, over every stroke's
 * split in half-second bars. */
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
  return (
    <ChartCard box={box} title="How steady" head="How evenly you held your pace, stroke after stroke." foot={`Every stroke's split. The blue band is your average, give or take ${sd.toFixed(1)} s.`}>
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
          <span className="mono">Split spread</span>
          <b>±{sd.toFixed(1)}</b>
          <small className="mono">s</small>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Every stroke's split, from ${clock(lo)} to ${clock(hi)}, most of them within ${sd.toFixed(1)} seconds of ${clock(avg)}`}>
        <rect x={x(avg - sd)} y={P.t} width={x(avg + sd) - x(avg - sd)} height={H - P.t - P.b} fill={LIGHT} opacity={0.7} />
        {bins.map(([s, c]) => (
          <rect key={s} x={x(s) + 1} y={y(c * k)} width={Math.max(1, bw - 2)} height={H - P.b - y(c * k)} fill={INK} />
        ))}
        <line x1={x(avg)} x2={x(avg)} y1={P.t - 4} y2={H - P.b} stroke={BLUE} strokeWidth={2} />
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke={INK} strokeWidth={1.5} />
        <text x={P.l} y={H - P.b + 15} className="al-ax">{clock(lo)}</text>
        <text x={x(avg)} y={H - P.b + 15} textAnchor="middle" className="al-ax al-blue">{clock(avg)}</text>
        <text x={W - P.r} y={H - P.b + 15} textAnchor="end" className="al-ax">{clock(hi)}</text>
        <text x={P.l} y={H - 2} className="al-ax">← FASTER</text>
        <text x={W - P.r} y={H - 2} textAnchor="end" className="al-ax">SLOWER →</text>
      </svg>
    </ChartCard>
  );
}

/* RATE AND LENGTH along the piece: strokes a minute in the blue, meters a
 * stroke dashed, each on its own scale. */
export function RateLengthCard() {
  const [box, k] = useSeen(1600);
  const H = 220;
  const P = { l: 34, r: 40, t: 22, b: 30 };
  const rate = READ.rate;
  const len = READ.len;
  const n = rate[rate.length - 1][0];
  const span = (a: readonly (readonly [number, number])[], pad: number) => [Math.min(...a.map((p) => p[1])) - pad, Math.max(...a.map((p) => p[1])) + pad];
  const [r0, r1] = span(rate, 0.3);
  const [l0, l1] = span(len, 0.05);
  const x = (s: number) => P.l + (s / n) * (W - P.l - P.r);
  const yr = (v: number) => H - P.b - ((v - r0) / (r1 - r0)) * (H - P.t - P.b);
  const yl = (v: number) => H - P.b - ((v - l0) / (l1 - l0)) * (H - P.t - P.b);
  const third = Math.floor(len.length / 3);
  const lenA = mean(len.slice(0, third).map((p) => p[1]));
  const lenB = mean(len.slice(-third).map((p) => p[1]));
  const rateA = mean(rate.slice(0, third).map((p) => p[1]));
  const rateB = mean(rate.slice(-third).map((p) => p[1]));
  return (
    <ChartCard
      box={box}
      title="Rate and length"
      head="How quick your strokes were, how far each one went, and when that changed."
      foot={`First third ${rateA.toFixed(1)} strokes a minute at ${lenA.toFixed(2)} m a stroke; last third ${rateB.toFixed(1)} at ${lenB.toFixed(2)} m.`}
    >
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
        <path d={linePath(len, x, yl, k)} fill="none" stroke={INK} strokeWidth={1.6} strokeDasharray="4 3" />
        <path d={linePath(rate, x, yr, k)} fill="none" stroke={BLUE} strokeWidth={2.2} strokeLinejoin="round" />
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke={INK} strokeWidth={1.5} />
        {[100, 200, 300, 400].filter((s) => s < n).map((s) => (
          <text key={s} x={x(s)} y={H - P.b + 15} textAnchor="middle" className="al-ax">{s}</text>
        ))}
        <text x={W - P.r} y={H - 2} textAnchor="end" className="al-ax">STROKE</text>
      </svg>
    </ChartCard>
  );
}

/* WORK PER STROKE: joules in each stroke, its moving average, and the
 * straight trend through the row. */
export function WorkCard() {
  const [box, k] = useSeen(1600);
  const H = 220;
  const P = { l: 40, r: 10, t: 22, b: 30 };
  const work = READ.work;
  const n = work[work.length - 1][0];
  const lo = Math.floor((Math.min(...work.map((p) => p[1])) - 10) / 20) * 20;
  const hi = Math.ceil((Math.max(...work.map((p) => p[1])) + 10) / 20) * 20;
  const x = (s: number) => P.l + (s / n) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - ((v - lo) / (hi - lo)) * (H - P.t - P.b);
  /* the straight trend, least squares */
  const mx = mean(work.map((p) => p[0]));
  const my = mean(work.map((p) => p[1]));
  const slope = work.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / work.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  const at = (s: number) => my + slope * (s - mx);
  const first = Math.round(at(work[0][0]));
  const last = Math.round(at(n));
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += 40) ticks.push(v);
  return (
    <ChartCard box={box} title="Work per stroke" head="Whether the power in your stroke held up to the line." foot={`The trend went from ${first} to ${last} joules a stroke: ${last >= first ? "the power held and grew" : "the power slipped"} through the row.`}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Joules a stroke over ${n} strokes, trending from ${first} to ${last}`}>
        <text x={P.l} y={12} className="al-ax">JOULES A STROKE</text>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={RULE} />
            <text x={P.l - 5} y={y(v) + 3.5} textAnchor="end" className="al-ax">{v}</text>
          </g>
        ))}
        <path d={linePath(work, x, y, k)} fill="none" stroke={BLUE} strokeWidth={2.2} strokeLinejoin="round" />
        <line x1={x(work[0][0])} x2={x(work[0][0] + (n - work[0][0]) * k)} y1={y(first)} y2={y(at(work[0][0] + (n - work[0][0]) * k))} stroke={GRAY} strokeWidth={1.5} strokeDasharray="5 4" />
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke={INK} strokeWidth={1.5} />
        {[100, 200, 300, 400].filter((s) => s < n).map((s) => (
          <text key={s} x={x(s)} y={H - P.b + 15} textAnchor="middle" className="al-ax">{s}</text>
        ))}
        <text x={W - P.r} y={H - 2} textAnchor="end" className="al-ax">STROKE</text>
      </svg>
    </ChartCard>
  );
}

/* THE SPLITS: every 500 m with its time, split, rate and watts, the watts
 * as a bar, the fastest in the blue. Laid out to the card's width, so no
 * column is ever off its edge. */
export function SplitsCard() {
  const [box, k] = useSeen(1000);
  const rows = READ.splits;
  const fastest = Math.min(...rows.map((r) => r[2] ?? Infinity));
  const wMax = Math.max(...rows.map((r) => r[4] ?? 0));
  const wMin = Math.min(...rows.map((r) => r[4] ?? Infinity));
  return (
    <ChartCard box={box} title="Splits" head="Each 500 m: its time, rate and watts, and the fastest of them." foot={`${fmtInt(READ.row.meters)} m in ${READ.row.clock}, ${clock(READ.row.avgPace)} a 500, ${READ.row.watts} watts on average.`}>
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
          {rows.map(([end, , pace, spm, watts]) => (
            <tr key={end} className={pace === fastest ? "al-fast" : undefined}>
              <td className="mono">{fmtInt(Math.round(end / 100) * 100)}</td>
              <td className="mono">{pace ? clock(pace) : "-"}</td>
              <td className="mono">{spm ? spm.toFixed(1) : "-"}</td>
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

/* ========================================================== AGAINST EVERYONE
 * Each card says where the row stands among the rowers on record and what
 * to work on next (owner, 2026-11-28: "Less alike stroke to stroke than
 * 77% of rowers ... that's good. And that's what we should have"; "you can
 * better yourself because you can compare and see how everyone else is
 * doing"). */

function VsCard({ title, stand, work, box, children }: { title: string; stand: string; work: string; box: RefObject<HTMLDivElement>; children: ReactNode }) {
  return (
    <ChartCard box={box} className="al-vs" title={title} head={`${stand}.`} foot={<><b>Work on:</b> {work}</>}>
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
  const q1 = quantile([...f].sort((a, b) => a - b), 0.25);
  return (
    <VsCard box={box} title="Split spread" stand={standing(f, mine, "low", 0.05, "Steadier", "Less steady")} work={`holding within ±${q1.toFixed(1)} s of your average split, where the steadiest quarter of rowers sit. You held ±${mine.toFixed(1)} s.`}>
      <Density vals={f} mine={mine} fmt={(v) => `± ${v.toFixed(1)} s`} beat="low" k={k} label="Split spread" />
      <p className="al-scale mono">Lower is steadier · {f.length} rowers</p>
    </VsCard>
  );
}

export function SameVsCard() {
  const [box, k] = useSeen(1800);
  const f = READ.field.same;
  const mine = READ.mine.same;
  const med = Math.round(quantile([...f].sort((a, b) => a - b), 0.5));
  return (
    <VsCard box={box} title="Same stroke" stand={standing(f, mine, "high", 0.5, "More alike stroke to stroke", "Less alike stroke to stroke")} work={`the same catch and the same drive, stroke after stroke. You scored ${mine}; the rower in the middle scores ${med}.`}>
      <Density vals={f} mine={mine} fmt={(v) => String(Math.round(v))} beat="high" k={k} label="Same stroke" />
      <p className="al-scale mono">Out of 100 · higher is more alike · {f.length} rowers</p>
    </VsCard>
  );
}

export function LengthVsCard() {
  const [box, k] = useSeen(1800);
  const f = READ.field.length;
  const mine = READ.mine.length;
  const len = READ.len;
  const rate = READ.rate;
  const third = Math.floor(len.length / 3);
  const lenA = mean(len.slice(0, third).map((p) => p[1]));
  const lenB = mean(len.slice(-third).map((p) => p[1]));
  const rateA = mean(rate.slice(0, third).map((p) => p[1]));
  const rateB = mean(rate.slice(-third).map((p) => p[1]));
  const work = lenB < lenA && rateB > rateA ? `keeping that length as the rate climbs. From the first third of the row to the last, the rate went from ${rateA.toFixed(1)} to ${rateB.toFixed(1)} and each stroke shortened from ${lenA.toFixed(2)} m to ${lenB.toFixed(2)} m.` : `holding ${mine.toFixed(2)} m a stroke as the rate climbs.`;
  return (
    <VsCard box={box} title="Meters a stroke" stand={standing(f, mine, "high", 0.01, "Longer strokes", "Shorter strokes")} work={work}>
      <Density vals={f} mine={mine} fmt={(v) => `${v.toFixed(1)} m`} beat="high" k={k} label="Meters a stroke" />
      <p className="al-scale mono">At the same rate, longer is faster · {f.length} rowers</p>
    </VsCard>
  );
}

/* THE FORCE CURVE against everyone's: each scaled to its own peak, so it is
 * the shape that is compared, not the size. */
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
  const myPeak = READ.forcePeakPct / 100;
  const fieldPeak = (READ.field.forcePeakPct ?? 0) / 100;
  const myAt = Math.round(READ.forcePeakPct);
  const fieldAt = Math.round(READ.field.forcePeakPct ?? 0);
  const close = Math.abs(myAt - fieldAt) <= 6 && myAt >= 33 && myAt <= 50;
  return (
    <VsCard
      box={box}
      title="Force curve"
      stand={`Your push peaks ${myAt}% of the way through the drive; everyone's peaks at ${fieldAt}%`}
      work={close ? "the push, not the shape. A third to half way is the mark, and yours is in it, so the speed is in pushing harder." : `moving your peak toward a third to half way through the drive, where the field's is.`}
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Your force curve against everyone's: yours peaks at ${myAt}% of the drive, everyone's at ${fieldAt}%`}>
        {[0.25, 0.5, 0.75, 1].map((v) => (
          <line key={v} x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={RULE} />
        ))}
        <path d={`${path(field)}L${x(k >= 1 ? 1 : k)},${y(0)}L${x(0)},${y(0)}Z`} fill={FIELD} />
        <path d={path(field)} fill="none" stroke={GRAY} strokeWidth={1.8} />
        <path d={path(mine)} fill="none" stroke={BLUE} strokeWidth={2.4} strokeLinejoin="round" />
        {k >= 1 ? (
          <g>
            <line x1={x(fieldPeak)} x2={x(fieldPeak)} y1={y(1) - 6} y2={H - P.b} stroke={GRAY} strokeDasharray="3 3" />
            <line x1={x(myPeak)} x2={x(myPeak)} y1={y(1) - 6} y2={H - P.b} stroke={BLUE} strokeDasharray="3 3" />
            <text x={x(Math.min(myPeak, fieldPeak))} dx={-4} y={P.t - 12} textAnchor="end" className="al-ax">{myPeak < fieldPeak ? `YOU ${myAt}%` : `EVERYONE ${fieldAt}%`}</text>
            <text x={x(Math.max(myPeak, fieldPeak))} dx={4} y={P.t - 12} className={myPeak >= fieldPeak ? "al-val al-blue" : "al-ax"}>{myPeak >= fieldPeak ? `YOU ${myAt}%` : `EVERYONE ${fieldAt}%`}</text>
          </g>
        ) : null}
        <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} stroke={INK} strokeWidth={1.5} />
        {[0, 25, 50, 75, 100].map((f) => (
          <text key={f} x={x(f / 100)} y={H - P.b + 15} textAnchor="middle" className="al-ax">{f}</text>
        ))}
        <text x={W - P.r} y={H - 2} textAnchor="end" className="al-ax">PERCENT OF THE DRIVE</text>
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
  const halves = READ.mine.halves;
  const splits = READ.splits;
  const firstK = (splits[0][1] + splits[1][1]) / (splits[0][0] + (splits[1][0] - splits[0][0])) * 500;
  const restK = splits.slice(2).reduce((s, r) => s + r[1], 0) / (splits[splits.length - 1][0] - splits[1][0]) * 500;
  const slowStart = firstK > restK;
  return (
    <VsCard
      box={box}
      title="Pacing"
      stand={standing(READ.field.halves ?? [], halves, "low", 0.05, "A faster second half", "A slower second half")}
      work={slowStart ? `a quicker start. Your first 1,000 m averaged ${clock(firstK)} a 500; the rest ${clock(restK)}.` : `holding your opening pace through the middle 2,000 m.`}
    >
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
