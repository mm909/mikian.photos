"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { LIVE_CURVES, LIVE_MEAN } from "./liveData";
import { READ } from "./readData";

/* THE TWO CARDS DRAWN DURING A ROW (owner, 2026-11-28: the force curve
 * "animated ... each stroke, just like it does on the screen"; on the
 * fourth pass, of the pace: "it stops at 1,049 ... let's draw the whole
 * chart ... finish it in like 5 seconds", and of the force curve, "I like
 * the drawing"). Drawn here in the app's own card, off the owner's real 5K
 * of 2026-11-27 (readData.ts, liveData.ts). They run while they are on the
 * screen; with reduced motion each is its last frame, still. */

export const BLUE = "#0077B6";
export const INK = "#15171a";
export const GRAY = "#8a8d91";
export const RULE = "#E6E6E6";
export const FIELD = "#E4E5E7";
const W = 340;
const H = 250;

/* A PACE OR A TIME, FLOORED TO THE WHOLE SECOND (owner, 2026-11-29: "a
 * 1:59.9 is a 1:59"; "5,000 m times: no decimal"). `clock` keeps tenths
 * only where a caller asks for them. */
export const pace = (s: number) => {
  const t = Math.floor(s + 1e-6);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

export const clock = (s: number, dp = 1) => {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return dp ? `${m}:${r.toFixed(dp).padStart(3 + dp, "0")}` : `${m}:${String(Math.round(r)).padStart(2, "0")}`;
};

/* A frame clock that runs only while the card is in view. */
function useRun(): [RefObject<HTMLDivElement>, number, boolean] {
  const box = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      return;
    }
    const el = box.current;
    if (!el) return;
    let raf = 0;
    let t0 = 0;
    const frame = (t: number) => {
      if (!t0) t0 = t;
      setNow(t - t0);
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) raf = requestAnimationFrame(frame);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  return [box, now, still];
}

/* THE CARD every chart on the page sits in, left-aligned (owner,
 * 2026-11-29: "no centred text inside cards"): its title with a small tag
 * in the top right corner when it has one, one line of why it is worth a
 * look, the chart, and the caption at the bottom ("banger idea"). */
export function ChartCard({ title, tag, live = false, head, foot, children, box, className = "" }: { title: string; tag?: string; live?: boolean; head: string; foot?: ReactNode; children: ReactNode; box?: RefObject<HTMLDivElement>; className?: string }) {
  return (
    <div className={`al-chart ${className}`} ref={box}>
      <div className="al-chart-top">
        <h3 className="al-chart-title">{title}</h3>
        {tag ? (
          <span className={`al-tag mono${live ? " al-tag-live" : ""}`}>
            {live ? <i aria-hidden="true" /> : null}
            {tag}
          </span>
        ) : null}
      </div>
      <p className="al-chart-head">{head}</p>
      <div className="al-chart-body">{children}</div>
      {foot ? <p className="al-chart-foot">{foot}</p> : null}
    </div>
  );
}

/* PACE ALONG THE PIECE, live: the whole 5,000 m drawn across in five
 * seconds, held a beat, and rowed again. The first 50 m are left off
 * (owner, 2026-11-29: the first pull's 2:03 stretched the axes). */
const PL = { l: 46, r: 10, t: 22, b: 34 };
const PACE = READ.pace.filter(([m]) => m >= 50);
const P_LO = Math.floor(Math.min(...PACE.map((p) => p[1]))) - 0.5;
const P_HI = Math.ceil(Math.max(...PACE.map((p) => p[1]))) + 0.5;
const DRAW_MS = 5000;
const SPL = READ.splits;
const FIRST_K = ((SPL[0][1] + SPL[1][1]) / SPL[1][0]) * 500;
const LAST = SPL[SPL.length - 1][2];
const PACE_FOOT = `The whole 5,000 m, stroke by stroke: ${pace(FIRST_K)} through the first 1,000 m, ${LAST <= Math.min(...SPL.map((r) => r[2])) ? "and the fastest 500 the last, at" : "and the last 500 at"} ${pace(LAST)}.`;
const HOLD_MS = 2600;
export function PaceLive() {
  const [box, now, still] = useRun();
  const k = still ? 1 : Math.min(1, (now % (DRAW_MS + HOLD_MS)) / DRAW_MS);
  const last = PACE[PACE.length - 1][0];
  const upTo = PACE[0][0] + (last - PACE[0][0]) * k;
  const x = (m: number) => PL.l + (m / 5000) * (W - PL.l - PL.r);
  const y = (p: number) => PL.t + ((p - P_LO) / (P_HI - P_LO)) * (H - PL.t - PL.b);
  const pts = PACE.filter(([m]) => m <= upTo);
  const head = pts[pts.length - 1] ?? PACE[0];
  const d = pts.map(([m, p], i) => `${i ? "L" : "M"}${x(m).toFixed(1)},${y(p).toFixed(1)}`).join("");
  const ticksY: number[] = [];
  for (let p = Math.ceil(P_LO); p <= P_HI; p += 2) ticksY.push(p);
  const avg = READ.row.avgPace;
  return (
    <ChartCard box={box} title="Pace" tag="Live" live head="Where you sped up and where you eased off, as you row." foot={PACE_FOOT}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Pace along the piece, drawn stroke by stroke over a 5,000 m row averaging ${pace(avg)}`}>
        <text x={PL.l} y={12} className="al-ax">SPLIT PER 500 M · FASTER IS UP</text>
        {ticksY.map((p) => (
          <g key={p}>
            <line x1={PL.l} x2={W - PL.r} y1={y(p)} y2={y(p)} stroke={RULE} />
            <text x={PL.l - 6} y={y(p) + 3.5} textAnchor="end" className="al-ax">{pace(p)}</text>
          </g>
        ))}
        <line x1={PL.l} x2={W - PL.r} y1={y(avg)} y2={y(avg)} stroke={GRAY} strokeDasharray="4 3" />
        <text x={PL.l + 4} y={y(avg) + 12} className="al-ax">{`AVERAGE ${pace(avg)}`}</text>
        {[1000, 2000, 3000, 4000].map((m) => (
          <text key={m} x={x(m)} y={H - PL.b + 16} textAnchor="middle" className="al-ax">{m.toLocaleString("en-US")}</text>
        ))}
        <line x1={PL.l} x2={W - PL.r} y1={H - PL.b} y2={H - PL.b} stroke={INK} strokeWidth={1.5} />
        <line x1={PL.l} x2={PL.l} y1={PL.t - 6} y2={H - PL.b} stroke={INK} strokeWidth={1} />
        <path d={d} fill="none" stroke={BLUE} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(head[0])} cy={y(head[1])} r={4} fill={BLUE} />
        <text x={Math.min(x(head[0]) + 8, W - PL.r - 44)} y={y(head[1]) + (head[1] > avg ? 16 : -8)} className="al-val">{pace(head[1])}</text>
        <text x={W - PL.r} y={H - 4} textAnchor="end" className="al-ax">{`${Math.round(head[0]).toLocaleString("en-US")} OF 5,000 M`}</text>
      </svg>
    </ChartCard>
  );
}

/* THE FORCE CURVE, live: each stroke drawn across the drive in the blue
 * over the row's mean so far in grey, at the rate the row was rowed (about
 * 25 a minute: a stroke every 2.4 s, the drive under a second of it). */
const FL = { l: 40, r: 10, t: 22, b: 34 };
const F_HI = 160;
const STROKE_MS = 2400;
const DRIVE_MS = 800;
export const resample = (p: readonly number[], n = 48) =>
  Array.from({ length: n }, (_, i) => {
    const at = (i / (n - 1)) * (p.length - 1);
    const a = Math.floor(at);
    const b = Math.min(p.length - 1, a + 1);
    return p[a] + (p[b] - p[a]) * (at - a);
  });
export function ForceLive() {
  const [box, now, still] = useRun();
  const n = still ? 0 : Math.floor(now / STROKE_MS) % LIVE_CURVES.length;
  const k = still ? 1 : Math.min(1, (now % STROKE_MS) / DRIVE_MS);
  const x = (f: number) => FL.l + f * (W - FL.l - FL.r);
  const y = (v: number) => H - FL.b - (v / F_HI) * (H - FL.t - FL.b);
  const line = (p: number[], upTo = 1) => {
    const q = resample(p);
    const last = Math.max(1, Math.round(upTo * (q.length - 1)));
    return q.slice(0, last + 1).map((v, i) => `${i ? "L" : "M"}${x(i / (q.length - 1)).toFixed(1)},${y(v).toFixed(1)}`).join("");
  };
  const mean = line(LIVE_MEAN);
  const meanFill = `${mean}L${x(1)},${y(0)}L${x(0)},${y(0)}Z`;
  const cur = LIVE_CURVES[n];
  const peak = Math.max(...cur);
  return (
    <ChartCard box={box} title="Force curve" tag="Live" live head="The shape of every stroke as you pull it, over your average." foot="Read off the rower itself, every stroke you take, and kept with the row for the coach to read.">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="The force curve of each stroke, drawn across the drive over the mean of the row so far">
        <text x={FL.l} y={12} className="al-ax">POUNDS OF FORCE</text>
        {[40, 80, 120, 160].map((v) => (
          <g key={v}>
            <line x1={FL.l} x2={W - FL.r} y1={y(v)} y2={y(v)} stroke={RULE} />
            <text x={FL.l - 6} y={y(v) + 3.5} textAnchor="end" className="al-ax">{v}</text>
          </g>
        ))}
        {[0, 25, 50, 75, 100].map((f) => (
          <text key={f} x={x(f / 100)} y={H - FL.b + 16} textAnchor="middle" className="al-ax">{f}</text>
        ))}
        <path d={meanFill} fill={FIELD} />
        <path d={mean} fill="none" stroke={GRAY} strokeWidth={1.5} />
        <path d={line(cur, k)} fill="none" stroke={BLUE} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />
        <line x1={FL.l} x2={W - FL.r} y1={y(0)} y2={y(0)} stroke={INK} strokeWidth={1.5} />
        <text x={W - FL.r} y={FL.t - 6} textAnchor="end" className="al-val">{k >= 1 ? `PEAK ${peak} LBF` : " "}</text>
        <text x={W - FL.r} y={H - 4} textAnchor="end" className="al-ax">PERCENT OF THE DRIVE</text>
      </svg>
    </ChartCard>
  );
}
