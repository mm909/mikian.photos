import { readFileSync } from "node:fs";
import path from "node:path";
import { createCanvas, loadImage, Path2D, type SKRSContext2D } from "@napi-rs/canvas";
import type { TelemetryDoc } from "@/lib/pm5/session";
import { lockup, MARK_BOX, MARK_PATH, WORD_PATH, WORDMARK_INK } from "@/lib/rowWordmark";
import { loadFaces } from "./faces";
import { drawWheel, type PrintRow } from "./printPoster";
import type { RaceFormat } from "../raceday2";

/* RACE DAY 2, THE SHAREABLE (owner, 2026-12-10: "the last page here needs
 * to be a shareable ... with this white on black aesthetic ... the Strip
 * Barbell logo ... race day 2 on it"; "the row logo and the Strip Barbell
 * logo ... side by side"; "an iris with race day ... Maybe if it's
 * doubles, there's 2 irises"). After the first round the same day: "just
 * race day 2 opted in, and then singles [or] doubles, and then the names
 * without the graphic"; "Race day 2 on a single line"; "Instead of like
 * I'm in or we're in, it's opted in"; "I can keep the irises, but I want a
 * shareable without them for sure"; "only having first names". Two, both
 * a 1080 x 1920 story, black:
 *
 *   plain  RACE DAY 2 on one line, OPTED IN under it, the kind, the first
 *          names, the date. The default.
 *   iris   the same words around the iris of a 5,000 (share/printPoster.ts
 *          drawWheel, fed an even race-pace piece, not anybody's row), in
 *          black and white; a double is two irises side by side.
 *
 * Both are signed with ROW beside THE STRIP BARBELL at the foot (CLAUDE.md:
 * a shareable is signed ROW). No address, no handle (CLAUDE.md: "No
 * address on a sticker"). SERVER ONLY. */

export type Race2CardStyle = "plain" | "iris";
export type Race2CardOpts = { style: Race2CardStyle; format: RaceFormat; names: string[]; when: string; meters: number };

type Ctx = SKRSContext2D;
const W = 1080;
const H = 1920;
const BLACK = "#000000";
const WHITE = "#F5F5F5";
const GRAY = "#8C8C8C";
const BIG = '"Archivo Black"';
const MONO = '"Space Mono"';

/* An even 5,000 at race pace, for the iris to turn: about 480 strokes, a
 * quick start, the long middle, the sprint home. Seeded, so every card of
 * a kind is the same picture. */
function raceRow(meters: number, seed: number): PrintRow {
  let a = seed >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const n = Math.round(meters / 10.4);
  const strokes = [];
  const forceCurves = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const push = 0.62 + 0.14 * Math.exp(-u * 10) + 0.2 * Math.pow(Math.max(0, u - 0.88) / 0.12, 2) + (rnd() - 0.5) * 0.1;
    const watts = 230 + 120 * push;
    const pts = Array.from({ length: 24 }, (_, j) => {
      const x = j / 23;
      return Math.max(0, Math.pow(x, 0.85) * Math.pow(1 - x, 1.4 + rnd() * 0.3) * 1000);
    });
    strokes.push({ n: i + 1, watts, driveLengthCm: 138 + push * 14 + rnd() * 6, peakForceTenthsLbf: Math.round((190 + push * 70 + rnd() * 12) * 10), distanceTenths: Math.round(((i + 1) / n) * meters * 10) });
    forceCurves.push({ n: i + 1, points: pts });
  }
  const doc = { strokes, forceCurves } as unknown as TelemetryDoc;
  return { meters, tenths: 0, day: "", doc };
}

/* The iris alone on a clear sheet the size of the card, so it lies on the
 * black without the paper's own steps; then turned to greys (owner: "a
 * black and white iris"), the blades white and the plate under them the
 * grey the water blue is in black and white. */
function iris(cx: number, cy: number, k: number, seed: number) {
  const c = createCanvas(W, H);
  const ctx = c.getContext("2d");
  drawWheel(ctx, raceRow(5000, seed), true, { cx, cy, k, hub: "none", tooth: false });
  const r = Math.ceil(540 * k);
  const x0 = Math.max(0, Math.floor(cx - r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const w = Math.min(W - x0, 2 * r);
  const h = Math.min(H - y0, 2 * r);
  const img = ctx.getImageData(x0, y0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, x0, y0);
  return c;
}

function fitFont(ctx: Ctx, text: string, face: string, size: number, maxW: number): number {
  ctx.font = `${size}px ${face}`;
  const w = ctx.measureText(text).width;
  return w > maxW ? Math.floor((size * maxW) / w) : size;
}

function centred(ctx: Ctx, text: string, y: number, face: string, size: number, color: string, maxW = W - 160, spacing = 0) {
  const s = fitFont(ctx, text, face, size, maxW);
  ctx.font = `${s}px ${face}`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  if (spacing) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${spacing}px`;
  ctx.fillText(text, W / 2, y);
  if (spacing) (ctx as unknown as { letterSpacing: string }).letterSpacing = "0px";
  return s;
}

/* ROW, its curve in the race blue and the word in white, `cap` tall, left
 * edge on x, the box's top on `top`. */
function rowLogo(ctx: Ctx, x: number, top: number, cap: number): number {
  const l = lockup(cap);
  ctx.save();
  ctx.save();
  const s = l.mark.w / MARK_BOX.w;
  ctx.translate(x + l.mark.x, top + l.mark.y);
  ctx.scale(s, s);
  ctx.translate(-MARK_BOX.x, -MARK_BOX.y);
  ctx.strokeStyle = WORDMARK_INK.mark;
  ctx.lineWidth = l.mark.stroke;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(MARK_PATH));
  ctx.restore();
  ctx.translate(x + l.word.x, top + l.word.y);
  ctx.scale(l.word.s, l.word.s);
  ctx.fillStyle = WHITE;
  ctx.fill(new Path2D(WORD_PATH));
  ctx.restore();
  return l.width;
}

const STRIP = path.join(process.cwd(), "public", "row100k", "partners", "bw", "strip-barbell-white.png");
let stripPng: Buffer | null = null;

/* THE FOOT: ROW, a hairline, THE STRIP BARBELL; one line, centred on the
 * sheet, its middle on `mid`. */
async function foot(ctx: Ctx, mid: number) {
  stripPng ??= readFileSync(STRIP);
  const strip = await loadImage(stripPng);
  const sh = 104;
  const sw = (strip.width * sh) / strip.height;
  const cap = 46;
  const lw = lockup(cap).width;
  const lh = lockup(cap).height;
  const gap = 46;
  const total = lw + gap * 2 + 2 + sw;
  const x0 = (W - total) / 2;
  rowLogo(ctx, x0, mid - lh / 2, cap);
  ctx.fillStyle = "#3a3a3a";
  ctx.fillRect(x0 + lw + gap, mid - 52, 2, 104);
  ctx.drawImage(strip, x0 + lw + gap * 2 + 2, mid - sh / 2, sw, sh);
}

const firstNames = (names: string[]) => names.map((n) => n.trim().split(/\s+/)[0] ?? "").filter(Boolean);

function whoLine(o: Race2CardOpts): string {
  const f = firstNames(o.names);
  if (o.format === "double" && f.length === 2) return `${f[0]} & ${f[1]}`.toUpperCase();
  return (f[0] ?? "").toUpperCase();
}

/* The words under the title, from `y` down: OPTED IN, the kind, the first
 * names, the date. */
function words(ctx: Ctx, o: Race2CardOpts, y: number) {
  centred(ctx, "OPTED IN", y, MONO, 40, GRAY, W - 160, 12);
  centred(ctx, o.format === "double" ? "DOUBLES" : "SINGLES", y + 150, BIG, 112, WHITE);
  const who = whoLine(o);
  let at = y + 150;
  if (who) {
    at += 96;
    centred(ctx, who, at, MONO, 44, WHITE, W - 160, 8);
  }
  centred(ctx, o.when.toUpperCase(), at + 80, MONO, 34, GRAY, W - 160, 8);
}

/* ================= PLAIN ================= */
function drawPlainCard(ctx: Ctx, o: Race2CardOpts) {
  centred(ctx, "RACE DAY 2", 760, BIG, 150, WHITE, W - 140);
  ctx.fillStyle = "#3a3a3a";
  ctx.fillRect(W / 2 - 60, 840, 120, 2);
  words(ctx, o, 950);
}

/* ================= IRIS ================= */
function drawIrisCard(ctx: Ctx, o: Race2CardOpts) {
  centred(ctx, "RACE DAY 2", 300, BIG, 150, WHITE, W - 140);
  if (o.format === "double") {
    /* Two rowers, two irises, meeting at the middle like links. */
    const k = 0.5;
    ctx.drawImage(iris(W / 2 - 238, 720, k, 11), 0, 0);
    ctx.drawImage(iris(W / 2 + 238, 720, k, 29), 0, 0);
    words(ctx, o, 1100);
  } else {
    ctx.drawImage(iris(W / 2, 740, 0.66, 11), 0, 0);
    words(ctx, o, 1170);
  }
}

export async function renderRace2Card(o: Race2CardOpts): Promise<Buffer> {
  loadFaces();
  const c = createCanvas(W, H);
  const ctx = c.getContext("2d");
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 0, W, H);
  if (o.style === "iris") drawIrisCard(ctx, o);
  else drawPlainCard(ctx, o);
  await foot(ctx, H - 170);
  return c.toBuffer("image/png");
}
