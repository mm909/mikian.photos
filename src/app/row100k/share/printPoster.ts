import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas";
import type { TelemetryDoc } from "@/lib/pm5/session";
import { loadFaces } from "./faces";

/* THE ROW AS A PRINT (owner, 2026-12-03, of the printmaker poster: "I like
 * the use of stats in all the lines. I like that it looks like a poster ...
 * The blue part underneath is the power of the whole piece. Yeah, I really
 * like that"; "We should surface this in the app as a shareable for a row
 * ... Let's try both" — a cream ground and a clear one). Drawn from the PM5
 * recording: every few strokes' force curve is one cut line, taller with
 * peak force, wider with drive length, heavier with watts; the blue plate
 * under them is the row's power across the piece. Off his notes the same
 * day: no registration marks, no colour swatch, no peak dots, whole
 * seconds. No address on it. 1080 x 1920. SERVER ONLY. */

const CREAM = "#F4F3EE";
const BLUE = "#0077B6";
const INK = "#15171a";
const W = 1080;
const H = 1920;
const FONT_BIG = '"Archivo Black"';
const FONT_MONO = '"Space Mono"';
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const M = 96;

export type PrintGround = "cream" | "clear";
export type PrintRow = { meters: number; tenths: number; day: string; doc: TelemetryDoc };

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
function quantile(values: number[], q: number): number {
  const s = values.slice().sort((a, b) => a - b);
  if (!s.length) return 0;
  const x = q * (s.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  return i + 1 < s.length ? s[i] * (1 - f) + s[i + 1] * f : s[i];
}
/* Whole seconds (owner: "we can remove the decimal places for the time and the pace"). */
function clock(sec: number): string {
  const t = Math.floor(sec + 1e-6);
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}
/* "2026-09-28" -> "28 SEP 2026", the row's own Pacific day. */
function dayWord(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${MONTHS[(m || 1) - 1]} ${y}`;
}

type Stroke = { f: number[]; watts: number; len: number };
/* The strokes with a usable force curve, each padded to zero at both ends,
 * resampled to M points and smoothed. */
function prep(doc: TelemetryDoc): Stroke[] {
  const byN = new Map(doc.forceCurves.map((c) => [c.n, c.points]));
  const out: Stroke[] = [];
  for (const s of doc.strokes) {
    const p = byN.get(s.n);
    if (!p || p.length < 16 || !(s.watts > 0) || !(s.driveLengthCm > 0)) continue;
    const pts = [0, ...p.map((v) => Math.max(0, +v || 0)), 0];
    const f = new Array<number>(M);
    for (let j = 0; j < M; j++) {
      const x = (j / (M - 1)) * (pts.length - 1);
      const k = Math.floor(x);
      const fr = x - k;
      f[j] = k >= pts.length - 1 ? pts[pts.length - 1] : pts[k] * (1 - fr) + pts[k + 1] * fr;
    }
    for (let pass = 0; pass < 2; pass++) {
      const g = f.slice();
      for (let j = 1; j < M - 1; j++) f[j] = (g[j - 1] + 2 * g[j] + g[j + 1]) / 4;
    }
    if (!(Math.max(...f) > 0)) continue;
    out.push({ f, watts: s.watts, len: s.driveLengthCm });
  }
  /* A stray drive length is pulled back to the row's own range. */
  const med = quantile(out.map((o) => o.len), 0.5);
  for (const o of out) o.len = clamp(o.len, med * 0.85, med * 1.1);
  return out;
}

type Line = { f: number[]; watts: number; len: number; peak: number; wn: number; sm: number };
/* Strokes to a line = round(strokes / target), never under one: a 5K is
 * three to a line, a 1K one, and the field is the same size either way. */
function group(strokes: Stroke[], target: number): { rows: Line[]; maxF: number } {
  const per = Math.max(1, Math.round(strokes.length / target));
  const rows: Line[] = [];
  for (let k = 0; k < strokes.length; k += per) {
    const n = Math.min(per, strokes.length - k);
    if (n < per && rows.length) break;
    const f = new Array<number>(M).fill(0);
    let watts = 0;
    let len = 0;
    for (let q = 0; q < n; q++) {
      const st = strokes[k + q];
      watts += st.watts / n;
      len += st.len / n;
      for (let j = 0; j < M; j++) f[j] += st.f[j] / n;
    }
    rows.push({ f, watts, len, peak: Math.max(...f), wn: 0, sm: 0 });
  }
  const ws = rows.map((r) => r.watts);
  const lo = quantile(ws, 0.03);
  const span = Math.max(1, quantile(ws, 0.97) - lo);
  const maxF = quantile(rows.map((r) => r.peak), 0.99) || 1;
  for (const r of rows) r.wn = clamp((r.watts - lo) / span, 0, 1);
  rows.forEach((r, k) => {
    let acc = 0;
    let cnt = 0;
    for (let j = -3; j <= 3; j++) {
      const o = rows[k + j];
      if (o) {
        acc += o.wn;
        cnt++;
      }
    }
    r.sm = acc / cnt;
  });
  return { rows, maxF };
}

export function printable(doc: TelemetryDoc): boolean {
  return prep(doc).length >= 20;
}

export function renderPrintPng(row: PrintRow, ground: PrintGround): Buffer {
  loadFaces();
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d") as SKRSContext2D;
  const clear = ground === "clear";
  const ink = clear ? CREAM : INK;
  const tex = mulberry32(77);
  const { rows, maxF } = group(prep(row.doc), 140);
  const R = rows.length;
  const L = 90;
  const RR = 990;
  const CX = 540;
  const Y0 = 350;
  const Y1 = 1480;
  const AMP = 170;
  const WIDE = 640;

  if (!clear) {
    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, W, H);
  }

  /* The cut lines. The hump hides the lines behind it: cream on paper, a
   * real hole on a clear ground. */
  const DY = (Y1 - Y0) / Math.max(1, R - 1);
  const k = clamp(Math.sqrt(DY / 7.1), 0.62, 1.45);
  const xx = new Array<number>(M);
  const topY = new Array<number>(M);
  const botY = new Array<number>(M);
  for (let i = 0; i < R; i++) {
    const rw = rows[i];
    const base = Y0 + i * DY;
    const w = (rw.len / 145) * WIDE;
    const xs = CX - w * 0.42;
    const tb = Math.min(k * (1.1 + 1.1 * rw.wn), DY * 0.5);
    const swell = Math.min(k * (2 + 5.5 * rw.wn), DY * 1.1);
    for (let j = 0; j < M; j++) {
      const fn = Math.min(1.12, rw.f[j] / maxF);
      xx[j] = xs + (w * j) / (M - 1);
      topY[j] = base - AMP * fn + (tex() - 0.5) * 0.9;
      botY[j] = topY[j] + tb + fn * swell;
    }
    ctx.beginPath();
    ctx.moveTo(xx[0], base + tb);
    for (let j = 0; j < M; j++) ctx.lineTo(xx[j], topY[j]);
    ctx.lineTo(xx[M - 1], base + tb);
    ctx.closePath();
    ctx.globalCompositeOperation = clear ? "destination-out" : "source-over";
    ctx.fillStyle = clear ? "#000" : CREAM;
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";

    ctx.beginPath();
    ctx.moveTo(L, base);
    for (let j = 0; j < M; j++) ctx.lineTo(xx[j], topY[j]);
    ctx.lineTo(RR, base);
    ctx.lineTo(RR, base + tb);
    for (let j = M - 1; j >= 0; j--) ctx.lineTo(xx[j], botY[j]);
    ctx.lineTo(L, base + tb);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
  }

  /* The blue plate: the row's power across the piece. On paper it
   * overprints; on a clear ground it goes behind the cream lines. */
  const half = (i: number) => 130 + rows[i].sm * 300;
  if (R > 0) {
    ctx.save();
    ctx.globalCompositeOperation = clear ? "destination-over" : "multiply";
    ctx.globalAlpha = 0.93;
    ctx.translate(8, -6);
    ctx.fillStyle = BLUE;
    ctx.beginPath();
    ctx.moveTo(CX - half(0), Y0 - 14);
    for (let i = 0; i < R; i++) ctx.lineTo(CX - half(i), Y0 + i * DY);
    ctx.lineTo(CX - half(R - 1), Y1 + 16);
    ctx.lineTo(CX + half(R - 1), Y1 + 16);
    for (let i = R - 1; i >= 0; i--) ctx.lineTo(CX + half(i), Y0 + i * DY);
    ctx.lineTo(CX + half(0), Y0 - 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* The meters, big, on a blue offset; the time, split and day under. */
  const sec = row.tenths / 10;
  const meters = `${Math.round(row.meters).toLocaleString("en-US")} M`;
  let size = 200;
  ctx.font = `${size}px ${FONT_BIG}`;
  const mw = ctx.measureText(meters).width;
  if (mw > 0) size = Math.min(236, Math.floor((size * 900) / mw));
  ctx.font = `${size}px ${FONT_BIG}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.save();
  ctx.globalCompositeOperation = clear ? "source-over" : "multiply";
  ctx.globalAlpha = 0.93;
  ctx.fillStyle = BLUE;
  ctx.fillText(meters, L + 9, 1745 - 7);
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.fillText(meters, L, 1745);

  ctx.font = `bold 30px ${FONT_MONO}`;
  ctx.fillStyle = ink;
  const split = row.meters > 0 ? `${clock((sec / row.meters) * 500)} /500M` : "";
  ctx.textAlign = "left";
  ctx.fillText(clock(sec), L, 1822);
  ctx.textAlign = "center";
  ctx.fillText(split, (L + RR) / 2, 1822);
  ctx.textAlign = "right";
  ctx.fillText(dayWord(row.day), RR, 1822);
  ctx.textAlign = "left";

  /* Ink that did not quite take; on a clear ground, real holes. */
  ctx.globalCompositeOperation = clear ? "destination-out" : "source-over";
  ctx.fillStyle = clear ? "#000" : CREAM;
  ctx.globalAlpha = 0.4;
  for (let i = 0; i < 15000; i++) {
    const gx = L - 10 + tex() * (RR - L + 20);
    const gy = 150 + tex() * 1700;
    const gr = 0.4 + tex() * 1.1;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  if (!clear) {
    ctx.fillStyle = INK;
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 3500; i++) {
      ctx.beginPath();
      ctx.arc(tex() * W, tex() * H, 0.5 + tex() * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  return canvas.toBuffer("image/png");
}
