import { createCanvas, Path2D, type SKRSContext2D } from "@napi-rs/canvas";
import { lockup, MARK_BOX, MARK_PATH, WORD_PATH, WORDMARK_INK, WORDMARK_PAPER } from "@/lib/rowWordmark";
import { loadFaces } from "./faces";
import { drawWheel, type PrintRow } from "./printPoster";

/* THE RANGE (owner, 2026-12-03: "overall this is looking really good"; "I
 * like the thickness"). The row as a woodcut landscape: the first stroke is
 * on the horizon, the last one is at your feet; every ridge is a force
 * curve, taller with peak force, wider with drive length, heavier with
 * watts.
 *
 * Off his notes the same day: "I don't know if I like the sun ... can we
 * work in our logo into the graph at all?" — no sun; the ROW mark (the 23%
 * curve of lib/rowWordmark.ts) stands in the picture where the sun was, and
 * the small lockup stays at the head. "I just don't know what I want that
 * blue in the background to look like" — three answers, opts.v:
 *
 *   1  the road   power is a road narrowing to the horizon; the mark rises
 *                 behind the range, in blue, the far peak.
 *   2  the tide   power is water: it stands across the whole valley floor,
 *                 row by row, as deep as that stretch's watts, and the range
 *                 is an island in it; the horizon itself is drawn as the mark.
 *   3  the sky    power is a plate of sky behind the range, its top edge the
 *                 watts across the piece left to right; the mark is cut out
 *                 of it in cream.
 *   4  (owner, later: "I really like the ones where the logo is
 *                 incorporated in the force graph, like the middle line, but
 *                 I don't think that I like the middle's coloring. Can we
 *                 color the middle graph like we're coloring the top graph?")
 *                 the road's colouring, and the tide's horizon: one blue
 *                 line that swells into the mark.
 *
 * And THE RISE (opts.rise; owner, of the flywheel as a sun over the range:
 * "I don't like the ones with just the little sun ... I do like the iris,
 * and it's possible that I could like the iris and the strokes there"): the
 * whole iris of printPoster.ts, in ink and blue, coming up behind the range,
 * the road of 4 under it.
 *
 * Cream, blue and ink only. No dots, no crosshairs, no swatches, whole
 * seconds, no address. opts.name is the poster form. 1080 x 1920.
 * SERVER ONLY. */

const CREAM = "#F4F3EE";
const BLUE = "#0077B6";
const INK = "#15171a";
const W = 1080;
const H = 1920;
const FONT_BIG = '"Archivo Black"';
const FONT_MONO = '"Space Mono"';
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const M = 96;
const LOGO_CAP = 38;
const L = 80;
const RR = 1000;
const TL = 90;
const TR = 990;
const CX = 540;
const YB = 1812;
/* How hard the ground runs away: the far ridge is 1 / (1 + K) the near one. */
const K = 2.3;
/* The rise: where its horizon is, how far over it the wheel's centre
 * stands, and the wheel's size against the iris sheet's. */
const RISE_HZ = 1010;
const RISE_UP = 150;
const RISE_K = 0.78;

export type RangeOpts = { ground: "cream" | "clear"; name?: string; v?: number; rise?: boolean };

type Ctx = SKRSContext2D;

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
/* Whole seconds. */
function clock(sec: number): string {
  const t = Math.floor(sec + 1e-6);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const ss = `${s < 10 ? "0" : ""}${s}`;
  return h > 0 ? `${h}:${m < 10 ? "0" : ""}${m}:${ss}` : `${m}:${ss}`;
}
function dayWord(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${MONTHS[(m || 1) - 1]} ${y}`;
}
const inkOf = (clear: boolean) => (clear ? CREAM : INK);

/* ---------- the row, cleaned ---------- */

type Ridge = { shape: number[]; watts: number; len: number; peak: number; wn: number; ln: number; pn: number; sm: number; hv: number };

/* One ridge per few strokes (about 112 of them whatever the distance), each
 * the mean force curve of its strokes on M points, 0..1 of its own peak. A
 * short row is one stroke to a ridge, and single strokes cross each other
 * into a solid black: there each ridge leans on its neighbours' shapes. */
function ridges(row: PrintRow): Ridge[] {
  const byN = new Map(row.doc.forceCurves.map((c) => [c.n, c.points]));
  const S: { f: number[]; watts: number; len: number }[] = [];
  for (const s of row.doc.strokes) {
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
    S.push({ f, watts: s.watts, len: s.driveLengthCm });
  }
  if (S.length < 2) return [];

  const per = Math.max(1, Math.round(S.length / 112));
  const raw: { f: number[]; watts: number; len: number }[] = [];
  for (let k = 0; k < S.length; k += per) {
    const n = Math.min(per, S.length - k);
    if (n < per && raw.length) break;
    const f = new Array<number>(M).fill(0);
    let watts = 0;
    let len = 0;
    for (let q = 0; q < n; q++) {
      watts += S[k + q].watts / n;
      len += S[k + q].len / n;
      for (let j = 0; j < M; j++) f[j] += S[k + q].f[j] / n;
    }
    raw.push({ f, watts, len });
  }
  /* The lean: with fewer than three strokes to a ridge, a weighted mean
   * with the ridges either side. */
  const reach = per >= 3 ? 0 : per === 2 ? 1 : 2;
  const G: Ridge[] = raw.map((r, i) => {
    const f = new Array<number>(M).fill(0);
    let wsum = 0;
    for (let d = -reach; d <= reach; d++) {
      const o = raw[i + d];
      if (!o) continue;
      const wt = reach + 1 - Math.abs(d);
      wsum += wt;
      for (let j = 0; j < M; j++) f[j] += o.f[j] * wt;
    }
    for (let j = 0; j < M; j++) f[j] /= wsum;
    const peak = Math.max(...f) || 1;
    return { shape: f.map((v) => v / peak), watts: r.watts, len: r.len, peak, wn: 0, ln: 0, pn: 0, sm: 0, hv: 0 };
  });
  /* Each measure on its own 3rd..97th percentile, so one mis-read stroke
   * does not set the scale. */
  const norm = (key: "watts" | "len" | "peak", out: "wn" | "ln" | "pn") => {
    const v = G.map((g) => g[key]);
    const lo = quantile(v, 0.03);
    const hi = quantile(v, 0.97);
    for (const g of G) g[out] = hi > lo ? clamp((g[key] - lo) / (hi - lo), 0, 1) : 0.5;
  };
  norm("watts", "wn");
  norm("len", "ln");
  norm("peak", "pn");
  /* The weight of a line is its watts' place in the row, not their size: a
   * steady piece would otherwise cut every line at full weight and close
   * the block up. */
  const order = G.map((g, i) => [g.watts, i]).sort((a, b) => a[0] - b[0]);
  order.forEach(([, i], k) => (G[i].hv = 0.5 * G[i].wn + (0.5 * k) / (G.length - 1)));
  G.forEach((g, i) => {
    let acc = 0;
    let cnt = 0;
    for (let j = -3; j <= 3; j++) {
      const o = G[i + j];
      if (o) {
        acc += o.wn;
        cnt++;
      }
    }
    g.sm = acc / cnt;
  });
  return G;
}

/* ---------- type, logo, grain ---------- */

function bigType(ctx: Ctx, clear: boolean, text: string, x: number, y: number, maxW: number, cap: number) {
  let size = 200;
  ctx.font = `${size}px ${FONT_BIG}`;
  const mw = ctx.measureText(text).width;
  if (mw > 0) size = Math.min(cap, Math.floor((size * maxW) / mw));
  ctx.font = `${size}px ${FONT_BIG}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.save();
  ctx.globalCompositeOperation = clear ? "source-over" : "multiply";
  ctx.globalAlpha = 0.93;
  ctx.fillStyle = BLUE;
  ctx.fillText(text, x + 9, y - 7);
  ctx.restore();
  ctx.fillStyle = inkOf(clear);
  ctx.fillText(text, x, y);
}
function statRow(ctx: Ctx, clear: boolean, row: PrintRow, y: number) {
  const sec = row.tenths / 10;
  ctx.font = `bold 30px ${FONT_MONO}`;
  ctx.fillStyle = inkOf(clear);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText(clock(sec), TL, y);
  ctx.textAlign = "center";
  if (row.meters > 0) ctx.fillText(`${clock((sec / row.meters) * 500)} /500M`, (TL + TR) / 2, y);
  ctx.textAlign = "right";
  ctx.fillText(dayWord(row.day), TR, y);
  ctx.textAlign = "left";
}
/* The small lockup, top left; drawn last so no grain is cut out of it. */
function logo(ctx: Ctx, clear: boolean, x: number, top: number) {
  const l = lockup(LOGO_CAP);
  const col = clear ? WORDMARK_INK : WORDMARK_PAPER;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.save();
  const s = l.mark.w / MARK_BOX.w;
  ctx.translate(x + l.mark.x, top + l.mark.y);
  ctx.scale(s, s);
  ctx.translate(-MARK_BOX.x, -MARK_BOX.y);
  ctx.strokeStyle = col.mark;
  ctx.lineWidth = l.mark.stroke;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(MARK_PATH));
  ctx.restore();
  ctx.translate(x + l.word.x, top + l.word.y);
  ctx.scale(l.word.s, l.word.s);
  ctx.fillStyle = col.word;
  ctx.fill(new Path2D(WORD_PATH));
  ctx.restore();
}
/* The name, on the poster form only: the head's right, across from the lockup. */
function nameLine(ctx: Ctx, clear: boolean, name: string | undefined, xLeft: number, xRight: number, y: number) {
  const text = (name ?? "").replace(/\s+/g, " ").trim().toUpperCase().slice(0, 40);
  if (!text) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  let size = 38;
  ctx.font = `${size}px ${FONT_BIG}`;
  const mw = ctx.measureText(text).width;
  if (mw > xRight - xLeft) size = Math.floor((size * (xRight - xLeft)) / mw);
  ctx.font = `${size}px ${FONT_BIG}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "right";
  ctx.fillStyle = inkOf(clear);
  ctx.fillText(text, xRight, y);
  ctx.restore();
}
function grain(ctx: Ctx, clear: boolean, tex: () => number, x0: number, x1: number, y0: number, y1: number, n: number) {
  ctx.save();
  ctx.globalCompositeOperation = clear ? "destination-out" : "source-over";
  ctx.fillStyle = clear ? "#000" : CREAM;
  ctx.globalAlpha = 0.4;
  for (let i = 0; i < n; i++) {
    const gx = x0 + tex() * (x1 - x0);
    const gy = y0 + tex() * (y1 - y0);
    ctx.beginPath();
    ctx.arc(gx, gy, 0.4 + tex() * 1.1, 0, Math.PI * 2);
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
  ctx.restore();
}

/* THE MARK IN THE PICTURE: MARK_PATH's two cubics, its foot (12,70) put on
 * (x0, y0), `wide` px from foot to tail. With `from`/`to` the line runs in
 * flat from the left and out flat to the right: the horizon, drawn as the
 * mark. The caller strokes it. */
function traceMark(ctx: Ctx, x0: number, y0: number, wide: number, from?: number, to?: number) {
  const s = wide / 78;
  const X = (v: number) => x0 + (v - 12) * s;
  const Y = (v: number) => y0 + (v - 70) * s;
  ctx.beginPath();
  if (from !== undefined) {
    ctx.moveTo(from, y0);
    ctx.lineTo(X(12), Y(70));
  } else ctx.moveTo(X(12), Y(70));
  ctx.bezierCurveTo(X(13.28), Y(44.31), X(20.07), Y(28.57), X(29.94), Y(28.57));
  ctx.bezierCurveTo(X(41.31), Y(28.57), X(59.69), Y(70), X(90), Y(70));
  if (to !== undefined) ctx.lineTo(to, y0);
}

/* ---------- the picture ---------- */

function draw(ctx: Ctx, row: PrintRow, clear: boolean, name: string | undefined, v: number, rise: boolean) {
  const tex = mulberry32(41);
  const FG = inkOf(clear);
  /* The sky wants room over the horizon, the rise a whole wheel's; the
   * others start higher. */
  const HZ = rise ? RISE_HZ : v === 3 ? 830 : 730;
  const road = rise || v === 1 || v === 4;

  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  if (!clear) {
    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, W, H);
  }
  bigType(ctx, clear, `${Math.round(row.meters).toLocaleString("en-US")} M`, TL, 345, 900, 236);
  statRow(ctx, clear, row, 418);

  const G = ridges(row);
  const R = G.length;
  if (R >= 2) {
    const s0 = 1 / (1 + K);
    const scaleAt = (i: number) => 1 / (1 + K * (1 - i / (R - 1)));
    const yAt = (s: number) => HZ + ((YB - HZ) * (s - s0)) / (1 - s0);
    const BLUE_A = clear ? 1 : 0.93;

    /* Behind the range. */
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (rise) {
      /* The iris, up to the horizon and no lower; the range stands in
       * front of it. */
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, HZ + 1);
      ctx.clip();
      drawWheel(ctx, row, clear, { cx: CX, cy: HZ - RISE_UP, k: RISE_K, hub: false, tooth: false });
      ctx.restore();
    } else if (v === 1) {
      /* The mark is the far peak: it comes up behind the range, its summit
       * over the range's own, its tail running out where the sun was. */
      const wide = 440;
      ctx.globalAlpha = BLUE_A;
      ctx.strokeStyle = BLUE;
      ctx.lineWidth = 40;
      traceMark(ctx, CX - 20 - wide * 0.23, HZ - 2, wide);
      ctx.stroke();
    } else if (v === 2 || v === 4) {
      /* The horizon is the mark: the far shore, one blue line. */
      const wide = 430;
      ctx.globalAlpha = BLUE_A;
      ctx.strokeStyle = BLUE;
      ctx.lineWidth = 26;
      ctx.lineCap = "butt";
      traceMark(ctx, CX - 16 - wide * 0.23, HZ - 12, wide, L, RR);
      ctx.stroke();
    } else {
      /* The sky: a plate from the horizon up, its top edge the watts of
       * the piece from the first stroke (left) to the last (right). */
      const top = (i: number) => HZ - 190 - 150 * G[i].sm;
      ctx.globalAlpha = BLUE_A;
      ctx.fillStyle = BLUE;
      ctx.beginPath();
      ctx.moveTo(L, HZ + 2);
      ctx.lineTo(L, top(0));
      for (let i = 0; i < R; i++) ctx.lineTo(L + ((RR - L) * (i + 0.5)) / R, top(i));
      ctx.lineTo(RR, top(R - 1));
      ctx.lineTo(RR, HZ + 2);
      ctx.closePath();
      ctx.fill();
      /* The mark, cut out of it. */
      ctx.globalAlpha = 1;
      ctx.strokeStyle = CREAM;
      ctx.lineWidth = 26;
      traceMark(ctx, 676, HZ - 36, 240);
      ctx.stroke();
    }
    ctx.restore();

    /* The block: far strokes first, each nearer ridge hides what is behind
     * it (cream on paper, a real hole on a clear ground). */
    const xx = new Array<number>(M);
    const topY = new Array<number>(M);
    const botY = new Array<number>(M);
    for (let i = 0; i < R; i++) {
      const g = G[i];
      const s = scaleAt(i);
      const base = yAt(s);
      const w = (0.58 + 0.42 * g.ln) * 800 * s;
      const xs = CX - w * 0.42;
      const amp = (0.55 + 0.45 * g.pn) * 330 * s;
      const tb = (0.9 + 2.5 * g.hv) * (0.3 + 0.7 * s);
      for (let j = 0; j < M; j++) {
        const f = g.shape[j];
        xx[j] = clamp(xs + (w * j) / (M - 1), L, RR);
        topY[j] = base - amp * f + (tex() - 0.5) * 0.9;
        botY[j] = topY[j] + tb + f * (2.5 + 8 * g.hv) * s;
      }
      if (v === 2) {
        /* The tide: water across the whole floor behind this ridge, as
         * deep as the watts held here; never quite to the ridge
         * before, so a steady piece still shows its lines. */
        const pitch = i > 0 ? base - yAt(scaleAt(i - 1)) : yAt(scaleAt(1)) - base;
        const depth = pitch * (0.1 + 0.72 * Math.pow(g.sm, 1.3));
        ctx.globalAlpha = BLUE_A;
        ctx.fillStyle = BLUE;
        ctx.fillRect(L, base - depth, RR - L, depth + tb * 0.5);
        ctx.globalAlpha = 1;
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
      ctx.fillStyle = FG;
      ctx.fill();
    }
    grain(ctx, clear, tex, L - 10, RR + 10, HZ - 380, YB + 20, 12000);

    if (road) {
      /* The road of power, a little off register. On paper it overprints;
       * on a clear ground it goes behind the cream lines. */
      const hw = (i: number) => 40 + 270 * G[i].sm;
      ctx.save();
      ctx.globalCompositeOperation = clear ? "destination-over" : "multiply";
      ctx.globalAlpha = BLUE_A;
      ctx.translate(8, -6);
      ctx.fillStyle = BLUE;
      ctx.beginPath();
      for (let i = 0; i < R; i++) {
        const s = scaleAt(i);
        if (i === 0) ctx.moveTo(CX - hw(i) * s, yAt(s));
        else ctx.lineTo(CX - hw(i) * s, yAt(s));
      }
      ctx.lineTo(CX - hw(R - 1), YB + 18);
      ctx.lineTo(CX + hw(R - 1), YB + 18);
      for (let i = R - 1; i >= 0; i--) {
        const s = scaleAt(i);
        ctx.lineTo(CX + hw(i) * s, yAt(s));
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  logo(ctx, clear, TL, 78);
  nameLine(ctx, clear, name, TL + lockup(LOGO_CAP).width + 40, TR, 78 + lockup(LOGO_CAP).height / 2 + 14);
}

export function renderRangePng(row: PrintRow, opts: RangeOpts): Buffer {
  loadFaces();
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const v = opts.v === 2 || opts.v === 3 || opts.v === 4 ? opts.v : 1;
  draw(ctx, row, opts.ground === "clear", opts.name, opts.rise ? 0 : v, !!opts.rise);
  return canvas.toBuffer("image/png");
}
