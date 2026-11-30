import { hardDrop, type BgId } from "@/app/erg/reel/paint";
import type { Painter } from "@/app/erg/reel/serverReel";
import { fitSize, line, mFig, rolled } from "./m2dReel";

/* THE MONTH CALENDAR SHAREABLE (owner, 2026-11-28: "I need a shareable
 * calendar, like the month ... I want to be able to share the month graph
 * that shows like, hey, we have 2 days left this month. And with the
 * numbers of the full of everyone who rowed during November").
 *
 * The month as seven columns, Sunday first (the posters' calendar,
 * poster/calendar.ts, in one block): every day's cell holds everyone's
 * meters that day in the short form (42K, 7.5K) on a fill that deepens
 * with the meters, today ringed, the days still to come drawn empty, in
 * outline. Over it the month's name, everyone's meters for the month, and
 * while the month is live how long is left of it ("2 DAYS LEFT", "LAST
 * DAY"); a month that is over says nothing more.
 *
 * Drawn three ways from one geometry:
 *   clear  white on clear, the month stickers' look (monthShare.ts): the
 *          fills are white at a strength, laid down with the bib's shadow
 *   card   a solid post, 1080 x 1350, on the posters' cream with their
 *          water-blue heat ramp (poster/paint.ts CREAM)
 *   reel   the count-up (monthCalendarPainter): the days fill one by one
 *          over the reel and the meters climb with them, on any reel
 *          ground; the fills are solid there, since a key or a GIF cannot
 *          hold a half-clear pixel
 *
 * The numbers are monthStats.ts's, which hides the calendar whole while
 * the blackout masks anyone (the days would add up to the hidden meters).
 * No address, no handle, no URL on any of it (CLAUDE.md). PURE drawing. */

type Ctx = Parameters<Painter>[0];

export type CalData = {
  /* "NOVEMBER 2026" */
  title: string;
  /* Everyone's meters, one per day of the month; days to come are 0. */
  dayMeters: number[];
  /* The month total as the board prints it. */
  meters: number;
  /* Weekday of the 1st, 0 = Sunday. */
  firstDow: number;
  /* The day it is (a past month's last), and whether the month is live. */
  day: number;
  live: boolean;
};

export type CalLook = "clear" | "card";

/* "2 DAYS LEFT", "LAST DAY", or nothing for a month that is over. TODAY
 * COUNTS AS A DAY LEFT (owner, 2026-11-29, on the 29th of a 30-day month,
 * of "1 DAY LEFT": there are 2, today and tomorrow). `day` is the
 * Pacific day of the month (monthStats.ts). */
export function daysLeftLine(d: Pick<CalData, "live" | "day" | "dayMeters">): string | null {
  if (!d.live) return null;
  const left = d.dayMeters.length - d.day + 1;
  if (left <= 1) return "LAST DAY";
  return `${left} ${left === 1 ? "DAY" : "DAYS"} LEFT`;
}

/* 42K, 7.5K, 1.2M; a day nobody rowed is 0. */
export function shortM(m: number): string {
  if (m <= 0) return "0";
  if (m >= 999_500) return `${(m / 1_000_000).toFixed(1)}M`;
  const k = m / 1000;
  if (k < 0.95) return String(Math.round(m));
  if (k < 9.95) return `${k.toFixed(1).replace(/\.0$/, "")}K`;
  return `${Math.round(k)}K`;
}

const FACE = '"Archivo Black"';
const MONO = '"Space Mono"';
const DOW = ["S", "M", "T", "W", "T", "F", "S"];
const INK = "#15171a";
const PAPER = "#F4F3EE";
const WATER = "#0077B6";
const LINE = "#c9c8c0";
const GRAY = "#8a8a85";

/* ------------------------------------------------------------- geometry */

type Geo = {
  W: number;
  H: number;
  cx: number;
  titleY: number;
  titleSize: number;
  bigY: number;
  bigSize: number;
  leftY: number | null;
  leftSize: number;
  dowY: number;
  dowSize: number;
  gridX: number;
  gridY: number;
  cell: number;
  gap: number;
  rows: number;
};

const rowsOf = (d: Pick<CalData, "firstDow" | "dayMeters">) => Math.ceil((d.firstDow + d.dayMeters.length) / 7);

/* Laid out for a width at scale s (1 at 1080 across); with a height, the
 * cells shrink until it all fits and the whole is centred in it. Without
 * one the height is the drawing's own. */
function geo(d: CalData, W: number, Hfix: number | null, pad: number): Geo {
  const s = W / 1080;
  const rows = rowsOf(d);
  const left = daysLeftLine(d);
  const titleSize = 64 * s;
  const bigSize = 150 * s;
  const leftSize = 58 * s;
  const dowSize = 30 * s;
  const head = titleSize + 30 * s + bigSize + (left ? 26 * s + leftSize : 0) + 54 * s + dowSize + 22 * s;
  const gapR = 0.1;
  const side = 60 * s;
  let cell = (W - 2 * side) / (7 + 6 * gapR);
  const ring = 10 * s;
  const gridH = (c: number) => rows * c + (rows - 1) * c * gapR;
  let H = Hfix ?? pad * 2 + head + gridH(cell) + ring;
  if (Hfix !== null) {
    const room = Hfix - pad * 2 - head - ring;
    if (gridH(cell) > room) cell = room / (rows + (rows - 1) * gapR);
    H = Hfix;
  }
  const gap = cell * gapR;
  const used = head + gridH(cell) + ring;
  const top = Hfix !== null ? (Hfix - used) / 2 : pad;
  const titleY = top + titleSize * 0.86;
  const bigY = titleY + 30 * s + bigSize * 0.82;
  const leftY = left ? bigY + 26 * s + leftSize * 0.86 : null;
  const dowY = (leftY ?? bigY) + 54 * s + dowSize * 0.86;
  const gridW = 7 * cell + 6 * gap;
  return { W, H: Math.ceil(H), cx: W / 2, titleY, titleSize, bigY, bigSize, leftY, leftSize, dowY, dowSize, gridX: (W - gridW) / 2, gridY: dowY + 22 * s + ring / 2, cell, gap, rows };
}

/* The size a still of this look is, before it is drawn (the deck says). */
export function calendarSize(d: CalData, look: CalLook): { width: number; height: number } {
  if (look === "card") return { width: 1080, height: 1350 };
  const g = geo(d, 1080, null, 40);
  return { width: 1080, height: g.H };
}

/* ---------------------------------------------------------------- inks */

type Ink = {
  ground: string | null;
  fg: string;
  title: string;
  accent: string;
  /* The fill of a day rowed, for its strength 0..1. */
  fill: (t: number) => string;
  /* The type on that fill. */
  on: (t: number) => string;
  /* The outline of a day to come, its number's colour, and the ring on today. */
  edge: string;
  soon: string;
  ring: string;
  /* The solid drop under the type (hardDrop), for a key ground or a clear GIF. */
  stroke: string | null;
  /* A soft dark shadow under white type on a pale fill (the clear sticker,
   * whose own shadow is cut away under the fills): it reads on a bright photo. */
  lift?: boolean;
};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const A = hex(a);
  const B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
};

const CLEAR: Ink = {
  ground: null,
  fg: "#ffffff",
  title: "#ffffff",
  accent: "#ffffff",
  fill: (t) => `rgba(255,255,255,${(0.2 + 0.8 * t).toFixed(3)})`,
  on: (t) => (t >= 0.5 ? INK : "#ffffff"),
  edge: "rgba(255,255,255,0.55)",
  soon: "rgba(255,255,255,0.75)",
  ring: "#ffffff",
  stroke: null,
  lift: true,
};

/* The posters' cream ramp, pale water to water. */
const CARD: Ink = {
  ground: PAPER,
  fg: INK,
  title: INK,
  accent: WATER,
  fill: (t) => mix("#d9e8f2", WATER, t),
  on: (t) => (t >= 0.55 ? "#ffffff" : INK),
  edge: LINE,
  soon: GRAY,
  ring: INK,
  stroke: null,
};

function reelInk(bg: BgId): Ink {
  if (bg === "cream") return { ...CARD, ground: "#f3ecdd" };
  const keyed = bg === "green" || bg === "blue" || bg === "clear";
  const ground = bg === "green" ? "#00ff00" : bg === "blue" ? "#0000ff" : bg === "black" ? "#000000" : bg === "ink" ? INK : null;
  /* Solid greys from ink to white: a key or a GIF keeps every pixel or none. */
  const low = keyed ? "#3a3d42" : "#34373c";
  return {
    ground,
    fg: "#ffffff",
    title: "#ffffff",
    accent: "#ffffff",
    fill: (t) => mix(low, "#ffffff", 0.15 + 0.85 * t),
    on: (t) => (0.15 + 0.85 * t >= 0.55 ? INK : "#ffffff"),
    edge: keyed ? "#ffffff" : "#6b6e73",
    soon: "#ffffff",
    ring: "#ffffff",
    stroke: keyed ? INK : null,
  };
}

/* -------------------------------------------------------------- drawing */

function text(ctx: Ctx, ink: Ink, s: string, x: number, y: number, font: string, color: string, maxW?: number, inCell = false) {
  ctx.font = font;
  const lifted = inCell && ink.lift && color === "#ffffff";
  if (lifted) {
    /* The bib's shadow, the one every sticker casts (share/serverCard.ts). */
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;
  }
  /* The solid drop goes under white type only (erg/reel/paint.ts hardDrop,
   * the reels' one treatment): ink type on a light fill needs none. */
  if (ink.stroke && color !== ink.stroke && color !== INK) {
    const px = Number(/([\d.]+)px/.exec(font)?.[1] ?? 0);
    hardDrop(ctx, ink.stroke, px, (how, dy) => (how === "fill" ? ctx.fillText(s, x, y + dy, maxW) : ctx.strokeText(s, x, y + dy, maxW)));
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y, maxW);
  if (lifted) {
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }
}

function fit(ctx: Ctx, s: string, face: string, size: number, maxW: number): string {
  ctx.font = `${size}px ${face}`;
  const w = ctx.measureText(s).width;
  return `${w > maxW ? (size * maxW) / w : size}px ${face}`;
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* A day's strength, spread over the month's own range: the quietest day
 * rowed is the palest fill and the biggest the fullest, so a month of 18K
 * to 42K days does not come out all one colour. */
function heatOf(d: CalData): (m: number) => number {
  const rowed = d.dayMeters.slice(0, d.day).filter((m) => m > 0);
  const lo = Math.min(...rowed);
  const hi = Math.max(...rowed);
  return (m) => (m <= 0 ? 0 : hi > lo ? 0.12 + 0.88 * ((m - lo) / (hi - lo)) : 1);
}

/* Where the filled days lie on a still of this look, for a shadow that
 * must not show through a half-clear fill (monthShare.ts). */
export function filledCells(d: CalData, look: CalLook): { x: number; y: number; w: number; h: number; r: number }[] {
  const g = look === "card" ? geo(d, 1080, 1350, 70) : geo(d, 1080, null, 40);
  const step = g.cell + g.gap;
  const out: { x: number; y: number; w: number; h: number; r: number }[] = [];
  for (let i = 0; i < Math.min(d.day, d.dayMeters.length); i++) {
    if (d.dayMeters[i] <= 0) continue;
    const at = d.firstDow + i;
    out.push({ x: g.gridX + (at % 7) * step, y: g.gridY + Math.floor(at / 7) * step, w: g.cell, h: g.cell, r: g.cell * 0.12 });
  }
  return out;
}

/* One drawing of the calendar. `lit` is how many of the elapsed days are
 * filled (a fraction fills the last one partway); `big` the figure printed. */
function draw(ctx: Ctx, d: CalData, g: Geo, ink: Ink, lit: number, big: string, bigEnd: string) {
  const s = g.W / 1080;
  const maxW = g.W - 120 * s;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  text(ctx, ink, d.title, g.cx, g.titleY, fit(ctx, d.title, FACE, g.titleSize, maxW), ink.title);
  /* Sized by the figure it ends on, so a count does not grow. */
  const bigSize = fitSize(ctx, bigEnd, g.bigSize, maxW);
  line(ctx, { ground: null, fg: ink.fg, two: ink.fg, edge: ink.stroke }, big, g.cx, g.bigY, bigSize, ink.fg);
  const left = daysLeftLine(d);
  if (left && g.leftY !== null) text(ctx, ink, left, g.cx, g.leftY, fit(ctx, left, FACE, g.leftSize, maxW), ink.accent);

  const step = g.cell + g.gap;
  for (let c = 0; c < 7; c++) text(ctx, ink, DOW[c], g.gridX + c * step + g.cell / 2, g.dowY, `${g.dowSize}px ${FACE}`, ink.fg);

  const heat = heatOf(d);
  const r = g.cell * 0.12;
  const numSize = g.cell * 0.17;
  const mSize = g.cell * 0.27;
  for (let i = 0; i < d.dayMeters.length; i++) {
    const at = d.firstDow + i;
    const x = g.gridX + (at % 7) * step;
    const y = g.gridY + Math.floor(at / 7) * step;
    const past = i < d.day;
    const m = d.dayMeters[i];
    const t = heat(m);
    const shown = past ? Math.min(1, Math.max(0, lit - i)) : 0;
    let numColor = ink.soon;
    let mColor = ink.fg;
    const full = past && shown >= 1 && m > 0;
    if (!full) {
      /* A day to come, a day nobody rowed, or one the count has not reached. */
      ctx.strokeStyle = ink.edge;
      ctx.lineWidth = Math.max(2, 3 * s);
      roundRect(ctx, x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, g.cell - ctx.lineWidth, g.cell - ctx.lineWidth, r);
      ctx.stroke();
    }
    if (past && shown > 0 && m > 0) {
      /* The day the count is on grows out from its middle, solid, never
       * half-clear (a key or a GIF keeps a pixel whole or not at all). */
      const k = g.cell * (1 - shown) * 0.5;
      ctx.fillStyle = ink.fill(t);
      roundRect(ctx, x + k, y + k, g.cell - 2 * k, g.cell - 2 * k, r * shown);
      ctx.fill();
      if (shown >= 0.5) {
        numColor = ink.on(t);
        mColor = ink.on(t);
      }
    }
    ctx.textAlign = "left";
    text(ctx, ink, String(i + 1), x + g.cell * 0.11, y + g.cell * 0.11 + numSize * 0.8, `bold ${numSize}px ${MONO}`, numColor, undefined, true);
    if (past && shown >= 0.5) {
      ctx.textAlign = "center";
      const label = shortM(m);
      text(ctx, ink, label, x + g.cell / 2, y + g.cell * 0.78, fit(ctx, label, FACE, mSize, g.cell * 0.86), mColor, undefined, true);
    }
    if (d.live && i === d.day - 1) {
      const o = 7 * s;
      ctx.strokeStyle = ink.ring;
      ctx.lineWidth = 6 * s;
      roundRect(ctx, x - o, y - o, g.cell + 2 * o, g.cell + 2 * o, r + o);
      ctx.stroke();
    }
  }
}

/* The still, on a canvas of calendarSize(d, look). */
export function paintCalendar(ctx: Ctx, d: CalData, look: CalLook): void {
  const ink = look === "card" ? CARD : CLEAR;
  const g = look === "card" ? geo(d, 1080, 1350, 70) : geo(d, 1080, null, 40);
  if (ink.ground) {
    ctx.fillStyle = ink.ground;
    ctx.fillRect(0, 0, g.W, g.H);
  }
  const end = mFig(d.meters);
  draw(ctx, d, g, ink, d.day, end, end);
}

/* THE COUNT-UP: the elapsed days fill one after another over the reel's
 * climb (m2dReel.ts rolled: zero held, an even climb, the figure held), and
 * the month's meters climb with the days filled. */
export function monthCalendarPainter(d: CalData): Painter {
  const end = mFig(d.meters);
  const cum: number[] = [];
  d.dayMeters.reduce((n, m, i) => (cum[i] = n + m), 0);
  const upTo = (lit: number) => {
    const k = Math.floor(lit);
    const whole = k > 0 ? cum[Math.min(k, cum.length) - 1] : 0;
    const part = k < d.day ? (d.dayMeters[k] ?? 0) * (lit - k) : 0;
    return whole + part;
  };
  return (ctx, W, H, clipS, lengthS, bg) => {
    const ink = reelInk(bg);
    ctx.clearRect(0, 0, W, H);
    if (ink.ground) {
      ctx.fillStyle = ink.ground;
      ctx.fillRect(0, 0, W, H);
    }
    const g = geo(d, W, H, 70 * (W / 1080));
    const p = rolled(clipS, lengthS);
    const lit = p * d.day;
    draw(ctx, d, g, ink, lit, p >= 1 ? end : mFig(upTo(lit)), end);
  };
}
