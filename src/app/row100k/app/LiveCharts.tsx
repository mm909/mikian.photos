"use client";

import { useEffect, useRef, useState } from "react";
import { LIVE_CURVES, LIVE_MEAN, LIVE_PACE } from "./liveData";

/* THE TWO CARDS DRAWN DURING A ROW (owner, 2026-11-28: "the pace along the
 * piece ... drawn live left to right as if the row is at the 1,000 m mark";
 * the force curve "animated ... each stroke, just like it does on the
 * screen"). Drawn here in the app's own card (white, a hairline border,
 * the title in Archivo Black, the labels in Space Mono, the line in the
 * app's blue), so they are as crisp as the app is, off the owner's real 5K
 * of 2026-11-27 (liveData.ts). They run while they are on the screen; with
 * reduced motion each is its last frame, still. */

const BLUE = "#0077B6";
const INK = "#15171a";
const GRAY = "#8a8d91";
const RULE = "#E6E6E6";
const W = 340;
const H = 250;

const clock = (s: number) => {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, "0")}`;
};

/* A frame clock that runs only while the card is in view. */
function useRun(): [React.RefObject<HTMLDivElement>, number, boolean] {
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

function Card({ title, tag, children, box }: { title: string; tag: string; children: React.ReactNode; box: React.RefObject<HTMLDivElement> }) {
  return (
    <div className="al-chart" ref={box}>
      <div className="al-chart-top">
        <b>{title}</b>
        <span className="mono">{tag}</span>
      </div>
      {children}
    </div>
  );
}

/* PACE ALONG THE PIECE, live: the line comes across to 1,000 m of 5,000,
 * holds there a beat, and rows it again. */
const PL = { l: 46, r: 8, t: 22, b: 34 };
const P_LO = 113;
const P_HI = 121;
const DRAW_MS = 7000;
const HOLD_MS = 2600;
export function PaceLive() {
  const [box, now, still] = useRun();
  const k = still ? 1 : Math.min(1, (now % (DRAW_MS + HOLD_MS)) / DRAW_MS);
  const upTo = LIVE_PACE[0][0] + (LIVE_PACE[LIVE_PACE.length - 1][0] - LIVE_PACE[0][0]) * k;
  const x = (m: number) => PL.l + (m / 5000) * (W - PL.l - PL.r);
  const y = (p: number) => PL.t + ((p - P_LO) / (P_HI - P_LO)) * (H - PL.t - PL.b);
  const pts = LIVE_PACE.filter(([m]) => m <= upTo);
  const head = pts[pts.length - 1] ?? LIVE_PACE[0];
  const d = pts.map(([m, p], i) => `${i ? "L" : "M"}${x(m).toFixed(1)},${y(p).toFixed(1)}`).join("");
  const ticksY = [114, 116, 118, 120];
  return (
    <Card box={box} title="Pace along the piece" tag="LIVE">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Pace along the piece, drawn stroke by stroke to the 1,000 m mark of a 5,000 m row">
        <text x={PL.l} y={12} className="al-ax">SPLIT PER 500 M · FASTER IS UP</text>
        {ticksY.map((p) => (
          <g key={p}>
            <line x1={PL.l} x2={W - PL.r} y1={y(p)} y2={y(p)} stroke={RULE} />
            <text x={PL.l - 6} y={y(p) + 3.5} textAnchor="end" className="al-ax">{clock(p)}</text>
          </g>
        ))}
        {[1000, 2000, 3000, 4000].map((m) => (
          <text key={m} x={x(m)} y={H - PL.b + 16} textAnchor="middle" className="al-ax">{m.toLocaleString("en-US")}</text>
        ))}
        <line x1={PL.l} x2={W - PL.r} y1={H - PL.b} y2={H - PL.b} stroke={INK} strokeWidth={1.5} />
        <line x1={PL.l} x2={PL.l} y1={PL.t - 6} y2={H - PL.b} stroke={INK} strokeWidth={1} />
        <line x1={x(head[0])} x2={x(head[0])} y1={PL.t - 6} y2={H - PL.b} stroke={GRAY} strokeDasharray="3 3" />
        <path d={d} fill="none" stroke={BLUE} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(head[0])} cy={y(head[1])} r={4} fill={BLUE} />
        <text x={x(head[0]) + 8} y={y(head[1]) - 8} className="al-val">{clock(head[1])}</text>
        <text x={W - PL.r} y={H - 4} textAnchor="end" className="al-ax">{`${Math.round(head[0]).toLocaleString("en-US")} OF 5,000 M`}</text>
      </svg>
    </Card>
  );
}

/* THE FORCE CURVE, live: each stroke drawn across the drive in the blue
 * over the row's mean so far in grey, at the rate the row was rowed (about
 * 25 a minute: a stroke every 2.4 s, the drive under a second of it). */
const FL = { l: 40, r: 10, t: 22, b: 34 };
const F_HI = 160;
const STROKE_MS = 2400;
const DRIVE_MS = 800;
const resample = (p: number[], n = 48) =>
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
    <Card box={box} title="Force curve" tag="EVERY STROKE">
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
        <path d={meanFill} fill="#E4E5E7" />
        <path d={mean} fill="none" stroke={GRAY} strokeWidth={1.5} />
        <path d={line(cur, k)} fill="none" stroke={BLUE} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />
        <line x1={FL.l} x2={W - FL.r} y1={y(0)} y2={y(0)} stroke={INK} strokeWidth={1.5} />
        <text x={W - FL.r} y={FL.t - 6} textAnchor="end" className="al-val">{k >= 1 ? `PEAK ${peak} LBF` : " "}</text>
        <text x={W - FL.r} y={H - 4} textAnchor="end" className="al-ax">PERCENT OF THE DRIVE</text>
      </svg>
    </Card>
  );
}
