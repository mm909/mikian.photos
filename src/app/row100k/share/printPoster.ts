import { createCanvas, Path2D, type SKRSContext2D } from "@napi-rs/canvas";
import type { TelemetryDoc } from "@/lib/pm5/session";
import { lockup, MARK_BOX, MARK_PATH, WORD_PATH, WORDMARK_INK, WORDMARK_PAPER } from "@/lib/rowWordmark";
import { loadFaces } from "./faces";

/* THE ROW AS A PRINT (owner, 2026-12-03, of the printmaker poster: "I like
 * the use of stats in all the lines. I like that it looks like a poster ...
 * The blue part underneath is the power of the whole piece. Yeah, I really
 * like that"; "We should surface this in the app as a shareable for a row
 * ... Let's try both" — a cream ground and a clear one). Drawn from the PM5
 * recording, four ways:
 *
 *   print     every few strokes' force curve is one cut line, taller with
 *             peak force, wider with drive length, heavier with watts; the
 *             blue plate under them is the row's power across the piece.
 *   splits    (owner, same day: "the version that has the splits in there
 *             ... We should provide both options until we find one that
 *             works best"; then: "the bands are cool, but ... the version
 *             that is A with the splits and then with the not banded power
 *             is probably the best") one line per stroke where there is
 *             room, the print's own smooth plate, and in the left margin
 *             the mark and the pace of every split, level with that split's
 *             strokes; the stroke count and the drag at the head.
 *   bands     the splits version as first drawn: the plate cut into one
 *             block per split. Kept, not shown in the app.
 *   iris      (owner: "I really like the flywheel, like the sort of iris.
 *             I think that's what we should call it, this iris") one turn
 *             of the wheel is the whole row, clockwise from twelve; each
 *             blade is a force curve laid along a spoke, the rim is the
 *             splits. The wheel is whole (owner, later that day: "why does
 *             the iris not close? Why is there like a gap in there? It
 *             should take up the whole space"): no wedge at twelve.
 *   ring      (owner: "there could be a shareable of just the iris ...
 *             just those bands around the circle ... that can be a sticker
 *             ... something we can copy and paste") the iris alone on a
 *             square: blades, plate and rim, no meters, no stats, no hub
 *             number, no logo. 1080 x 1080.
 *
 * Off his notes the same day: no registration marks, no colour swatch, no
 * peak dots, whole seconds; "somewhere on here needs to be the row logo"
 * (the lockup of lib/rowWordmark.ts, small, top left); "On the posters
 * version, we can put [the name] for yourself and others. On the shareable,
 * we can leave that out" (opts.name; then "we don't need the version with
 * the name on it": the path stays, the app no longer asks for it). No
 * address on it. 1080 x 1920.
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
/* The iris's blades are cut on fewer points. */
const MW = 64;
const LOGO_CAP = 38;

export type PrintGround = "cream" | "clear";
export type PrintStyle = "print" | "splits" | "bands" | "iris" | "ring";
/* THE BUILDER (owner, 2026-12-03: "How can we have a builder for this ...
 * how can we swap in and out certain things here?"). What sits in the iris's
 * middle; which numbers stand under the picture; and the brand: a STICKER
 * (laid over a story) carries the mark alone, a POSTER (the whole picture,
 * kept or printed) carries ROW at the foot's left and FOR YOURSELF AND
 * OTHERS at its right ("for these shareables that we intend for people to
 * copy and put over stories ... just keeping the row icon ... But on
 * posters, including row and for yourself and others is not a bad idea"). */
export type PrintHub = "meters" | "strokes" | "none";
export type PrintShow = { meters: boolean; time: boolean; pace: boolean; date: boolean };
export type PrintBrand = "mark" | "poster" | "none";
export type PrintOpts = { style: PrintStyle; ground: PrintGround; name?: string; hub?: PrintHub; show?: PrintShow; brand?: PrintBrand };
export type PrintRow = { meters: number; tenths: number; day: string; doc: TelemetryDoc; drag?: number | null };

type Ctx = SKRSContext2D;
type Facts = { meters: string; time: string; split: string; date: string };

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
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const ss = `${s < 10 ? "0" : ""}${s}`;
  return h > 0 ? `${h}:${m < 10 ? "0" : ""}${m}:${ss}` : `${m}:${ss}`;
}
/* "2026-09-28" -> "28 SEP 2026", the row's own Pacific day. */
function dayWord(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${MONTHS[(m || 1) - 1]} ${y}`;
}
function facts(row: PrintRow): Facts {
  const sec = row.tenths / 10;
  return {
    meters: `${Math.round(row.meters).toLocaleString("en-US")} M`,
    time: clock(sec),
    split: row.meters > 0 ? `${clock((sec / row.meters) * 500)} /500M` : "",
    date: dayWord(row.day),
  };
}

/* ---------- the row, cleaned (print and splits) ---------- */

type Stroke = { f: number[]; watts: number; len: number; dist: number; t: number };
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
    out.push({ f, watts: s.watts, len: s.driveLengthCm, dist: s.distanceTenths / 10, t: s.elapsedHundredths / 100 });
  }
  /* A stray drive length is pulled back to the row's own range. */
  const med = quantile(out.map((o) => o.len), 0.5);
  for (const o of out) o.len = clamp(o.len, med * 0.85, med * 1.1);
  return out;
}

type Line = { f: number[]; watts: number; len: number; peak: number; wn: number; sm: number; dist: number; t: number };
type Grouped = { rows: Line[]; maxF: number };
/* Strokes to a line = round(strokes / target), never under one: at 140 a 5K
 * is three to a line, a 1K one, and the field is the same size either way. */
function group(strokes: Stroke[], target: number): Grouped {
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
    const end = strokes[k + n - 1];
    rows.push({ f, watts, len, peak: Math.max(...f), wn: 0, sm: 0, dist: end.dist, t: end.t });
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

/* ---------- shared passes ---------- */

const inkOf = (clear: boolean) => (clear ? CREAM : INK);

function paper(ctx: Ctx, clear: boolean) {
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  if (!clear) {
    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, W, H);
  }
}

type Field = { L: number; R: number; CX: number; Y0: number; Y1: number; AMP: number; wide: number };
/* The black block: one cut line per row. The hump hides the lines behind
 * it: cream on paper, a real hole on a clear ground. Returns the pitch. */
function cutLines(ctx: Ctx, G: Grouped, g: Field, clear: boolean, tex: () => number): number {
  const rows = G.rows;
  const R = rows.length;
  const DY = (g.Y1 - g.Y0) / Math.max(1, R - 1);
  const k = clamp(Math.sqrt(DY / 7.1), 0.62, 1.45);
  const xx = new Array<number>(M);
  const topY = new Array<number>(M);
  const botY = new Array<number>(M);
  for (let i = 0; i < R; i++) {
    const rw = rows[i];
    const base = g.Y0 + i * DY;
    const w = (rw.len / 145) * g.wide;
    const xs = g.CX - w * 0.42;
    const tb = Math.min(k * (1.1 + 1.1 * rw.wn), DY * 0.5);
    const swell = Math.min(k * (2 + 5.5 * rw.wn), DY * 1.1);
    for (let j = 0; j < M; j++) {
      const fn = Math.min(1.12, rw.f[j] / G.maxF);
      xx[j] = xs + (w * j) / (M - 1);
      topY[j] = base - g.AMP * fn + (tex() - 0.5) * 0.9;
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
    ctx.moveTo(g.L, base);
    for (let j = 0; j < M; j++) ctx.lineTo(xx[j], topY[j]);
    ctx.lineTo(g.R, base);
    ctx.lineTo(g.R, base + tb);
    for (let j = M - 1; j >= 0; j--) ctx.lineTo(xx[j], botY[j]);
    ctx.lineTo(g.L, base + tb);
    ctx.closePath();
    ctx.fillStyle = inkOf(clear);
    ctx.fill();
  }
  return DY;
}

/* The blue plate. On paper it overprints; on a clear ground there is
 * nothing to multiply against, so it goes behind the cream lines. */
function plate(ctx: Ctx, clear: boolean, alpha: number, path: () => void, rule: "nonzero" | "evenodd" = "nonzero", off = true) {
  ctx.save();
  ctx.globalCompositeOperation = clear ? "destination-over" : "multiply";
  ctx.globalAlpha = alpha;
  if (off) ctx.translate(8, -6);
  ctx.fillStyle = BLUE;
  ctx.beginPath();
  path();
  ctx.fill(rule);
  ctx.restore();
}

/* The meters, big, on a blue offset. */
function bigType(ctx: Ctx, clear: boolean, text: string, x: number, y: number, maxW: number, cap: number, blueAlpha: number) {
  let size = 200;
  ctx.font = `${size}px ${FONT_BIG}`;
  const mw = ctx.measureText(text).width;
  if (mw > 0) size = Math.min(cap, Math.floor((size * maxW) / mw));
  ctx.font = `${size}px ${FONT_BIG}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.save();
  ctx.globalCompositeOperation = clear ? "source-over" : "multiply";
  ctx.globalAlpha = blueAlpha;
  ctx.fillStyle = BLUE;
  ctx.fillText(text, x + 9, y - 7);
  ctx.restore();
  ctx.fillStyle = inkOf(clear);
  ctx.fillText(text, x, y);
}
/* The time, the split and the day under it. */
function statRow(ctx: Ctx, clear: boolean, F: Facts, L: number, R: number, y: number) {
  ctx.font = `bold 30px ${FONT_MONO}`;
  ctx.fillStyle = inkOf(clear);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText(F.time, L, y);
  ctx.textAlign = "center";
  ctx.fillText(F.split, (L + R) / 2, y);
  ctx.textAlign = "right";
  ctx.fillText(F.date, R, y);
  ctx.textAlign = "left";
}

/* Ink that did not quite take, and tooth in the paper. On a clear ground
 * the missed ink is real holes and there is no paper to give tooth to. */
function grain(ctx: Ctx, clear: boolean, tex: () => number, x0: number, x1: number, y0: number, y1: number, n: number, tooth = true) {
  ctx.save();
  ctx.globalCompositeOperation = clear ? "destination-out" : "source-over";
  ctx.fillStyle = clear ? "#000" : CREAM;
  ctx.globalAlpha = 0.4;
  for (let i = 0; i < n; i++) {
    const gx = x0 + tex() * (x1 - x0);
    const gy = y0 + tex() * (y1 - y0);
    const gr = 0.4 + tex() * 1.1;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  if (!clear && tooth) {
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

/* THE ROW LOGO: the lockup's curve and word off their own paths, the
 * board's colours for the ground. `x`, `top` are the lockup box's corner;
 * `align` right puts its right edge on x. Drawn last, so no grain is cut
 * out of it. */
function logo(ctx: Ctx, clear: boolean, x: number, top: number, align: "left" | "right" = "left") {
  const l = lockup(LOGO_CAP);
  const col = clear ? WORDMARK_INK : WORDMARK_PAPER;
  const x0 = align === "right" ? x - l.width : x;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.save();
  const s = l.mark.w / MARK_BOX.w;
  ctx.translate(x0 + l.mark.x, top + l.mark.y);
  ctx.scale(s, s);
  ctx.translate(-MARK_BOX.x, -MARK_BOX.y);
  ctx.strokeStyle = col.mark;
  ctx.lineWidth = l.mark.stroke;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(MARK_PATH));
  ctx.restore();
  ctx.translate(x0 + l.word.x, top + l.word.y);
  ctx.scale(l.word.s, l.word.s);
  ctx.fillStyle = col.word;
  ctx.fill(new Path2D(WORD_PATH));
  ctx.restore();
}

/* THE NAME, on the poster form only: one line under the stat row, shrunk
 * to the measure if it is long. */
function nameLine(ctx: Ctx, clear: boolean, name: string | undefined, L: number, R: number, y: number) {
  const text = (name ?? "").replace(/\s+/g, " ").trim().toUpperCase().slice(0, 40);
  if (!text) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  let size = 38;
  ctx.font = `${size}px ${FONT_BIG}`;
  const mw = ctx.measureText(text).width;
  if (mw > R - L) size = Math.floor((size * (R - L)) / mw);
  ctx.font = `${size}px ${FONT_BIG}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = inkOf(clear);
  ctx.fillText(text, L, y);
  ctx.restore();
}

/* THE NUMBERS UNDER THE PICTURE: one column each, the figure flat in ink
 * over a small label (owner, 2026-12-03, of the iris's 5,000 M on its blue
 * offset: "I don't think I like the double text"). Only the ones asked for;
 * none, and nothing is drawn. */
export function statBlock(ctx: Ctx, clear: boolean, row: PrintRow, show: PrintShow, L: number, R: number, y: number) {
  const sec = row.tenths / 10;
  const [yy, mm, dd] = row.day.split("-").map(Number);
  const cols: [string, string][] = [];
  if (show.meters) cols.push([Math.round(row.meters).toLocaleString("en-US"), "METERS"]);
  if (show.time) cols.push([clock(sec), "TIME"]);
  if (show.pace && row.meters > 0) cols.push([clock((sec / row.meters) * 500), "PACE /500M"]);
  if (show.date) cols.push([`${MONTHS[(mm || 1) - 1]} ${dd}`, String(yy)]);
  if (!cols.length) return;
  const cw = (R - L) / cols.length;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = inkOf(clear);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  cols.forEach(([v, label], i) => {
    const x = L + cw * (i + 0.5);
    let size = 76;
    ctx.font = `${size}px ${FONT_BIG}`;
    const mw = ctx.measureText(v).width;
    if (mw > cw - 24) size = Math.floor((size * (cw - 24)) / mw);
    ctx.font = `${size}px ${FONT_BIG}`;
    ctx.fillText(v, x, y);
    ctx.font = `bold 24px ${FONT_MONO}`;
    ctx.fillText(label, x, y + 46);
  });
  ctx.restore();
}
/* The height statBlock takes, figure top to label foot. */
export const STAT_H = 130;

/* THE MARK ALONE, the curve without the word, `w` wide, its middle on cx
 * and its top on `top`: a sticker's only brand. */
export function markAt(ctx: Ctx, clear: boolean, cx: number, top: number, w: number) {
  const col = clear ? WORDMARK_INK : WORDMARK_PAPER;
  const s = w / MARK_BOX.w;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.translate(cx - w / 2, top);
  ctx.scale(s, s);
  ctx.translate(-MARK_BOX.x, -MARK_BOX.y);
  ctx.strokeStyle = col.mark;
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(MARK_PATH));
  ctx.restore();
}
export const markH = (w: number) => (w * MARK_BOX.h) / MARK_BOX.w;

/* THE POSTER'S FOOT: ROW at the left, FOR YOURSELF AND OTHERS at the right,
 * on one line whose middle is `mid`. */
export function posterFoot(ctx: Ctx, clear: boolean, L: number, R: number, mid: number) {
  const l = lockup(LOGO_CAP);
  logo(ctx, clear, L, mid - l.height / 2);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = inkOf(clear);
  ctx.font = `bold 26px ${FONT_MONO}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("FOR YOURSELF AND OTHERS", R, mid + 2);
  ctx.restore();
}
/* The brand at the foot of a picture whose content ends at `y`: the mark
 * centred under it, or the poster's foot on the sheet's last line. */
export function brandAt(ctx: Ctx, clear: boolean, brand: PrintBrand, L: number, R: number, y: number, footMid: number) {
  if (brand === "mark") markAt(ctx, clear, (L + R) / 2, y, 120);
  else if (brand === "poster") posterFoot(ctx, clear, L, R, footMid);
}

/* ================= PRINT: the original ================= */
function drawPrint(ctx: Ctx, row: PrintRow, clear: boolean, name?: string) {
  const tex = mulberry32(77);
  const F = facts(row);
  const G = group(prep(row.doc), 140);
  const rows = G.rows;
  const R = rows.length;
  const L = 90;
  const RR = 990;
  const CX = 540;
  const Y0 = 350;
  const Y1 = 1480;
  /* The poster form lifts the type a little to seat the name under it. */
  const up = name ? 34 : 0;

  paper(ctx, clear);
  const DY = cutLines(ctx, G, { L, R: RR, CX, Y0, Y1, AMP: 170, wide: 640 }, clear, tex);

  const half = (i: number) => 130 + rows[i].sm * 300;
  if (R > 0) {
    plate(ctx, clear, 0.93, () => {
      ctx.moveTo(CX - half(0), Y0 - 14);
      for (let i = 0; i < R; i++) ctx.lineTo(CX - half(i), Y0 + i * DY);
      ctx.lineTo(CX - half(R - 1), Y1 + 16);
      ctx.lineTo(CX + half(R - 1), Y1 + 16);
      for (let i = R - 1; i >= 0; i--) ctx.lineTo(CX + half(i), Y0 + i * DY);
      ctx.lineTo(CX + half(0), Y0 - 14);
      ctx.closePath();
    });
  }

  bigType(ctx, clear, F.meters, L, 1745 - up, 900, 236, 0.93);
  statRow(ctx, clear, F, L, RR, 1822 - up);
  grain(ctx, clear, tex, L - 10, RR + 10, 150, 1850, 15000);
  nameLine(ctx, clear, name, L, RR, 1852);
  logo(ctx, clear, L, 78);
}

/* ================= SPLITS: every stroke, the split marks in the margin =================
 * `banded` is the first drawing (style "bands"): the plate cut into one
 * block per split. Without it the plate is the print's smooth one. */
function splitUnit(meters: number): number {
  const units = [100, 200, 250, 500, 1000, 2000, 2500, 5000];
  let best = units[0];
  for (const u of units) if (Math.abs(meters / u - 10) < Math.abs(meters / best - 10)) best = u;
  return best;
}
type Block = { i0: number; i1: number; w: number; n: number; half: number; y0: number; y1: number; mark: string; pace: string };
function drawSplits(ctx: Ctx, row: PrintRow, clear: boolean, banded: boolean, name?: string) {
  const tex = mulberry32(78);
  const F = facts(row);
  const G = group(prep(row.doc), 420);
  const rows = G.rows;
  const R = rows.length;
  const L = 214;
  const RR = 990;
  const CX = 602;
  const Y0 = 380;
  const Y1 = 1480;
  const ML = 90;
  const up = name ? 34 : 0;

  paper(ctx, clear);
  const DY = cutLines(ctx, G, { L, R: RR, CX, Y0, Y1, AMP: 150, wide: 600 }, clear, tex);

  /* The splits. */
  const unit = splitUnit(row.meters);
  const nB = Math.max(1, Math.floor(row.meters / unit + 0.6));
  const all: Block[] = [];
  for (let i = 0; i < nB; i++) all.push({ i0: -1, i1: -1, w: 0, n: 0, half: 0, y0: 0, y1: 0, mark: "", pace: "" });
  for (let i = 0; i < R; i++) {
    const b = all[Math.min(nB - 1, Math.floor(Math.max(0, rows[i].dist - 0.01) / unit))];
    if (b.i0 < 0) b.i0 = i;
    b.i1 = i;
    b.w += rows[i].watts;
    b.n++;
  }
  const blocks = all.filter((b) => b.n > 0);
  const bw = blocks.map((b) => b.w / b.n);
  const lo = Math.min(...bw);
  const span = Math.max(1, Math.max(...bw) - lo);
  let prevD = 0;
  let prevT = 0;
  blocks.forEach((b, i) => {
    const e = rows[b.i1];
    const last = i === blocks.length - 1;
    const d = last ? row.meters : e.dist;
    const t = last ? row.tenths / 10 : e.t;
    b.half = 120 + (0.12 + (0.88 * (bw[i] - lo)) / span) * 268;
    b.y0 = b.i0 === 0 ? Y0 - 14 : Y0 + (b.i0 - 0.5) * DY + 3;
    b.y1 = last ? Y1 + 16 : Y0 + (b.i1 + 0.5) * DY - 3;
    b.mark = Math.round(last ? row.meters : (i + 1) * unit).toLocaleString("en-US");
    b.pace = d > prevD ? clock(((t - prevT) / (d - prevD)) * 500) : "";
    prevD = d;
    prevT = t;
  });
  if (banded) {
    plate(ctx, clear, 0.93, () => {
      for (const b of blocks) ctx.rect(CX - b.half, b.y0, b.half * 2, b.y1 - b.y0);
    });
  } else if (R > 0) {
    /* The print's plate, to this sheet's narrower field. The print smooths
     * power over seven of its 140 lines; with a line per stroke the same
     * stretch of the row is more lines, or the edge goes to spikes. */
    const rad = Math.max(3, Math.round((3 * R) / 140));
    const sm = rows.map((_, i) => {
      let acc = 0;
      let cnt = 0;
      for (let j = Math.max(0, i - rad); j <= Math.min(R - 1, i + rad); j++) {
        acc += rows[j].wn;
        cnt++;
      }
      return acc / cnt;
    });
    const half = (i: number) => 116 + sm[i] * 268;
    plate(ctx, clear, 0.93, () => {
      ctx.moveTo(CX - half(0), Y0 - 14);
      for (let i = 0; i < R; i++) ctx.lineTo(CX - half(i), Y0 + i * DY);
      ctx.lineTo(CX - half(R - 1), Y1 + 16);
      ctx.lineTo(CX + half(R - 1), Y1 + 16);
      for (let i = R - 1; i >= 0; i--) ctx.lineTo(CX + half(i), Y0 + i * DY);
      ctx.lineTo(CX + half(0), Y0 - 14);
      ctx.closePath();
    });
  }

  /* The margin: the mark and the pace of every split. */
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `bold 24px ${FONT_MONO}`;
  for (const b of blocks) {
    const mid = (b.y0 + b.y1) / 2;
    ctx.fillStyle = inkOf(clear);
    ctx.fillRect(ML, b.y0, 96, 3);
    ctx.fillText(b.mark, ML, mid + 2);
    ctx.fillStyle = clear ? inkOf(clear) : BLUE;
    ctx.fillText(b.pace, ML, mid + 32);
  }
  ctx.fillStyle = inkOf(clear);
  ctx.fillRect(ML, Y1 + 16, 96, 3);

  /* The head: what the lines are. */
  ctx.font = `bold 26px ${FONT_MONO}`;
  ctx.fillStyle = inkOf(clear);
  ctx.textAlign = "left";
  ctx.fillText(`${row.doc.strokes.filter((s) => s.watts > 0).length} STROKES`, ML, 186);
  if (row.drag && row.drag > 0) {
    ctx.textAlign = "right";
    ctx.fillText(`DRAG ${Math.round(row.drag)}`, RR, 186);
  }
  ctx.textAlign = "left";

  bigType(ctx, clear, F.meters, ML, 1745 - up, 900, 236, 0.93);
  statRow(ctx, clear, F, ML, RR, 1822 - up);
  grain(ctx, clear, tex, ML - 10, RR + 10, 150, 1850, 15000);
  nameLine(ctx, clear, name, ML, RR, 1852);
  logo(ctx, clear, ML, 78);
}

/* ================= IRIS (first called the flywheel) ================= */

type WStroke = { watts: number; len: number; peak: number; dist: number; shape: number[] | null; wn: number; ln: number; pn: number; band: number };
type Blade = { shape: number[]; wn: number; ln: number; pn: number; band: number; sm: number };
type Wheel = { S: WStroke[]; bandWn: number[] };

/* A force curve on MW points, 0..1 of its own peak, starting and ending on
 * the spoke. */
function resample(pts: number[]): number[] {
  const out = new Array<number>(MW);
  const mx = Math.max(...pts);
  for (let j = 0; j < MW; j++) {
    const x = (j / (MW - 1)) * (pts.length - 1);
    const i = Math.floor(x);
    const fr = x - i;
    const v = i >= pts.length - 1 ? pts[pts.length - 1] : pts[i] * (1 - fr) + pts[i + 1] * fr;
    out[j] = (Math.max(0, v) / mx) * Math.min(1, j / 3, (MW - 1 - j) / 3);
  }
  return out;
}
function genericShape(): number[] {
  const out = new Array<number>(MW);
  for (let j = 0; j < MW; j++) {
    const u = j / (MW - 1);
    out[j] = Math.pow(u, 0.9) * Math.pow(1 - u, 1.5);
  }
  const mx = Math.max(...out);
  return out.map((v) => v / mx);
}
/* A field clamped to its 2nd..98th percentile (a mis-read stroke must not
 * set the scale), then 0..1. */
function norm(S: WStroke[], key: "watts" | "len" | "peak", out: "wn" | "ln" | "pn") {
  const v = S.map((s) => s[key]).sort((a, b) => a - b);
  const lo = v[Math.floor((v.length - 1) * 0.02)];
  const hi = v[Math.ceil((v.length - 1) * 0.98)];
  for (const s of S) {
    s[key] = clamp(s[key], lo, hi);
    s[out] = hi > lo ? (s[key] - lo) / (hi - lo) : 0.5;
  }
}
function wheelPrep(row: PrintRow): Wheel {
  const curves = new Map<number, number[]>();
  for (const c of row.doc.forceCurves) {
    if (!c || !c.points || c.points.length < 6) continue;
    if (Math.max(...c.points) > 0) curves.set(c.n, c.points);
  }
  const S: WStroke[] = [];
  for (const x of row.doc.strokes) {
    if (!(x.watts > 0) || !(x.driveLengthCm > 0) || !(x.peakForceTenthsLbf > 0)) continue;
    const pts = curves.get(x.n);
    S.push({
      watts: x.watts,
      len: x.driveLengthCm,
      peak: x.peakForceTenthsLbf / 10,
      dist: (x.distanceTenths || 0) / 10,
      shape: pts ? resample(pts) : null,
      wn: 0,
      ln: 0,
      pn: 0,
      band: 0,
    });
  }
  if (S.length < 2) return { S, bandWn: [] };

  /* A stroke with no curve borrows the shape of its nearest neighbour. */
  const had = S.map((s) => s.shape);
  for (let i = 0; i < S.length; i++) {
    if (S[i].shape) continue;
    for (let j = 1; j < S.length && !S[i].shape; j++) S[i].shape = had[i - j] ?? had[i + j] ?? null;
    if (!S[i].shape) S[i].shape = genericShape();
  }
  norm(S, "watts", "wn");
  norm(S, "len", "ln");
  norm(S, "peak", "pn");

  /* Splits: about ten of them, on a round number of meters. */
  const nice = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];
  let bm = nice[0];
  for (const n of nice) if (n <= row.meters / 10 + 1e-6) bm = n;
  const nB = Math.max(1, Math.min(14, Math.floor(row.meters / bm)));
  const sum = new Array<number>(nB).fill(0);
  const cnt = new Array<number>(nB).fill(0);
  for (const s of S) {
    s.band = clamp(Math.floor(s.dist / bm - 1e-9), 0, nB - 1);
    sum[s.band] += s.watts;
    cnt[s.band]++;
  }
  const avg = sum.map((w, i) => (cnt[i] ? w / cnt[i] : 0));
  const live = avg.filter((_, i) => cnt[i] > 0);
  const lo = Math.min(...live);
  const hi = Math.max(...live);
  return { S, bandWn: avg.map((w, i) => (cnt[i] && hi > lo ? (w - lo) / (hi - lo) : 0.5)) };
}
/* Strokes averaged in runs of `per`, so a long row and a short one cut
 * about the same number of blades. */
function blades(S: WStroke[], per: number): Blade[] {
  const G: Blade[] = [];
  for (let k = 0; k < S.length; k += per) {
    const n = Math.min(per, S.length - k);
    const g: Blade = { shape: new Array<number>(MW).fill(0), wn: 0, ln: 0, pn: 0, band: S[k + (n >> 1)].band, sm: 0 };
    for (let q = 0; q < n; q++) {
      const s = S[k + q];
      const shape = s.shape ?? [];
      g.wn += s.wn / n;
      g.ln += s.ln / n;
      g.pn += s.pn / n;
      for (let j = 0; j < MW; j++) g.shape[j] += (shape[j] ?? 0) / n;
    }
    G.push(g);
  }
  G.forEach((g, i) => {
    let acc = 0;
    let c = 0;
    for (let j = -3; j <= 3; j++) {
      const o = G[i + j];
      if (o) {
        acc += o.wn;
        c++;
      }
    }
    g.sm = acc / c;
  });
  return G;
}

/* THE WHEEL, wherever it is wanted: the iris sheet, the ring on its own,
 * and the sun of the rise (share/rangePoster.ts). Centre (cx, cy), `k` its
 * size against the iris sheet's (rim radius 492 * k). One whole turn from
 * twelve, clockwise, closed. With `hub` the middle carries the stroke
 * count; without it the middle is open, a pupil. `tooth` is the paper's
 * own grain, wanted once a sheet. False if the row has no wheel in it. */
export type WheelAt = { cx: number; cy: number; k: number; hub: boolean | PrintHub; tooth: boolean };
export function drawWheel(ctx: Ctx, row: PrintRow, clear: boolean, at: WheelAt): boolean {
  const tex = mulberry32(53);
  const FG = inkOf(clear);
  const hub: PrintHub = at.hub === true ? "strokes" : at.hub === false ? "none" : at.hub;
  const { cx: CX, cy: CY, k } = at;
  const R0 = 128 * k;
  const LEN = 338 * k;
  const RING = 492 * k;

  const d = wheelPrep(row);
  if (d.S.length < 2) return false;
  const G = blades(d.S, Math.max(1, Math.round(d.S.length / 165)));
  const R = G.length;
  const dth = (Math.PI * 2) / R;
  const A0 = -Math.PI / 2;
  const px = (r: number, a: number) => CX + r * Math.cos(a);
  const py = (r: number, a: number) => CY + r * Math.sin(a);
  /* A short row has fewer, wider spokes, and a blade drawn to the same
   * share of its spoke closes the wheel into one black disc: under 160
   * blades each is thinned by the same ratio, so the gaps stay open. */
  const fat = clamp(R / 160, 0.5, 1);

  /* Pass 1: the blades. */
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.fillStyle = FG;
  const rr = new Array<number>(MW);
  const ha = new Array<number>(MW);
  for (let i = 0; i < R; i++) {
    const g = G[i];
    const th = A0 + (i + 0.5) * dth;
    const len = (0.6 + 0.4 * g.ln) * LEN;
    for (let j = 0; j < MW; j++) {
      rr[j] = R0 + (len * j) / (MW - 1) + (tex() - 0.5) * 0.8;
      ha[j] = dth * (0.05 + g.shape[j] * (0.55 + 0.45 * g.pn) * (0.15 + 0.37 * g.wn)) * fat;
    }
    ctx.beginPath();
    ctx.moveTo(px(rr[0], th - ha[0]), py(rr[0], th - ha[0]));
    for (let j = 1; j < MW; j++) ctx.lineTo(px(rr[j], th - ha[j]), py(rr[j], th - ha[j]));
    for (let j = MW - 1; j >= 0; j--) ctx.lineTo(px(rr[j], th + ha[j]), py(rr[j], th + ha[j]));
    ctx.closePath();
    ctx.fill();
  }

  /* The rim: one arc per split, thicker when the split was faster. The
   * break between the last split and the first is the same hairline as
   * between any two, and the only word on where the row starts. */
  ctx.strokeStyle = FG;
  ctx.lineCap = "butt";
  let b0 = 0;
  for (let i = 1; i <= R; i++) {
    if (i < R && G[i].band === G[b0].band) continue;
    const lw = (3 + 15 * (d.bandWn[G[b0].band] ?? 0.5)) * k;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(CX, CY, RING + lw / 2, A0 + b0 * dth + 0.007, A0 + i * dth - 0.007);
    ctx.stroke();
    b0 = i;
  }
  ctx.restore();
  const box = 520 * k;
  grain(ctx, clear, tex, CX - box, CX + box, CY - box, CY + box, Math.round(12000 * k * k), at.tooth);

  /* Pass 2: the blue plate, power around the whole wheel. The last strokes
   * meet the first at twelve: the few blades either side are eased to one
   * radius, so the plate closes without a step. */
  const ease = Math.max(1, Math.min(10, Math.floor(R / 6)));
  const raw = (i: number) => 205 + 250 * G[i].sm;
  const meet = (raw(0) + raw(R - 1)) / 2;
  const rp = (i: number) => {
    const e = Math.min(i + 0.5, R - 0.5 - i) / ease;
    if (e >= 1) return raw(i) * k;
    const t = e * e * (3 - 2 * e);
    return (meet + (raw(i) - meet) * t) * k;
  };
  plate(
    ctx,
    clear,
    clear ? 1 : 0.93,
    () => {
      ctx.moveTo(px(meet * k, A0), py(meet * k, A0));
      for (let i = 0; i < R; i++) {
        const a = A0 + (i + 0.5) * dth;
        ctx.lineTo(px(rp(i), a), py(rp(i), a));
      }
      ctx.closePath();
      if (hub === "none") {
        ctx.moveTo(CX + R0 * 0.8, CY);
        ctx.arc(CX, CY, R0 * 0.8, 0, Math.PI * 2);
        ctx.closePath();
      }
    },
    "evenodd",
    /* On register: the plate's middle is the wheel's middle (owner,
     * 2026-12-03: "the center of the iris also looks a little off center
     * ... more space on the left than there is on the right"). */
    false,
  );

  /* The hub: the meters (owner, same day: "this iris needs to have the
   * number of meters in the middle"), or how many strokes it took. */
  if (hub !== "none") {
    const fig = hub === "meters" ? Math.round(row.meters).toLocaleString("en-US") : String(d.S.length);
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = CREAM;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    let size = 88 * k;
    ctx.font = `${size}px ${FONT_BIG}`;
    const room = 2 * R0 * 0.86;
    const mw = ctx.measureText(fig).width;
    if (mw > room) size = (size * room) / mw;
    ctx.font = `${Math.round(size)}px ${FONT_BIG}`;
    ctx.fillText(fig, CX, CY + 22 * k);
    ctx.font = `bold ${Math.round(22 * k)}px ${FONT_MONO}`;
    ctx.fillText(hub === "meters" ? "METERS" : "STROKES", CX, CY + 58 * k);
    ctx.restore();
  }
  return true;
}

const SHOW_ALL: PrintShow = { meters: false, time: true, pace: true, date: true };
/* The iris on a story-sized sheet: the wheel high, the numbers under it,
 * the brand at the foot. No lockup at the head (owner, 2026-12-03: "I don't
 * like that it's in the top left ... If we put it anywhere, we're
 * definitely putting it center below the iris"). */
function drawIris(ctx: Ctx, row: PrintRow, clear: boolean, o: PrintOpts) {
  const show = o.show ?? SHOW_ALL;
  const brand = o.brand ?? "mark";
  paper(ctx, clear);
  drawWheel(ctx, row, clear, { cx: 540, cy: 760, k: 1, hub: o.hub ?? "meters", tooth: true });
  const any = show.meters || show.time || show.pace || show.date;
  statBlock(ctx, clear, row, show, 90, 990, 1440);
  brandAt(ctx, clear, brand, 90, 990, any ? 1640 : 1400, 1800);
}

/* ================= RING: the iris alone, a sticker ================= */
/* The square of the wheel, and under it only what was asked for: the
 * sheet grows to hold it. Meters in the middle by default (owner,
 * 2026-12-03: "Let's see if we can just get the shareable to look good
 * with just meters there in the middle"). */
const RING_SIDE = 1080;
function ringH(o: PrintOpts): number {
  const show = o.show ?? { meters: false, time: false, pace: false, date: false };
  const any = show.meters || show.time || show.pace || show.date;
  const brand = o.brand ?? "none";
  return RING_SIDE + (any ? STAT_H + 60 : 0) + (brand === "mark" ? Math.round(markH(120)) + 60 : brand === "poster" ? 130 : 0);
}
function drawRing(ctx: Ctx, row: PrintRow, clear: boolean, o: PrintOpts) {
  const show = o.show ?? { meters: false, time: false, pace: false, date: false };
  const any = show.meters || show.time || show.pace || show.date;
  const brand = o.brand ?? "none";
  const h = ringH(o);
  ctx.clearRect(0, 0, RING_SIDE, h);
  if (!clear) {
    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, RING_SIDE, h);
  }
  drawWheel(ctx, row, clear, { cx: RING_SIDE / 2, cy: RING_SIDE / 2, k: 1, hub: o.hub ?? "meters", tooth: !clear });
  let y = RING_SIDE + 20;
  if (any) {
    statBlock(ctx, clear, row, show, 60, RING_SIDE - 60, y + 76);
    y += STAT_H + 60;
  }
  brandAt(ctx, clear, brand, 60, RING_SIDE - 60, y, h - 70);
}

export function renderPrintPng(row: PrintRow, opts: PrintOpts): Buffer {
  loadFaces();
  const canvas = opts.style === "ring" ? createCanvas(RING_SIDE, ringH(opts)) : createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const clear = opts.ground === "clear";
  if (opts.style === "ring") drawRing(ctx, row, clear, opts);
  else if (opts.style === "splits" || opts.style === "bands") drawSplits(ctx, row, clear, opts.style === "bands", opts.name);
  else if (opts.style === "iris") drawIris(ctx, row, clear, opts);
  else drawPrint(ctx, row, clear, opts.name);
  return canvas.toBuffer("image/png");
}
