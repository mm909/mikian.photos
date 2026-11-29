import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas";
import type { Painter } from "@/app/erg/reel/serverReel";
import { loadFaces } from "./share/faces";
import { LOOKS, fitSize, line, mFig, rolled } from "./m2dReel";
import type { MonthClip, MonthStats } from "./monthStats";

/* THE MONTH SHAREABLES, DRAWN (owner, 2026-11-28: "I need stickers and
 * shareables for total meters rowed in a given month, like for November ...
 * can the ones you give me be a GIF that's the meters rolling up").
 *
 * The stickers keep the M2D stickers' rule (share/cards.ts): white on
 * clear, at most two lines of type, both bold, the figure big and one line
 * under it, laid down with the bib's soft shadow (share/serverCard.ts). The
 * count-ups are the M2D count-ups' drawing (m2dReel.ts: the same grounds,
 * the same lines in equal digit cells, the same roll) with the month's
 * figures, the month's title under them. No address, no handle, no URL on
 * any of it (CLAUDE.md). Numbers come from monthStats.ts, which holds the
 * blackout: no total, no meters sticker and no reel while it is masked.
 * SERVER ONLY. */

export type MonthSticker = { id: string; label: string; width: number; height: number; big: string; line?: string };

const fig = (n: number) => Math.round(n).toLocaleString("en-US");

/* The month's stickers, as the numbers allow. */
export function monthStickers(s: MonthStats): MonthSticker[] {
  const out: MonthSticker[] = [];
  if (s.meters !== null) {
    out.push({ id: "month-m", label: `${s.title}: meters`, width: 1080, height: 470, big: mFig(s.meters), line: s.title });
    out.push({ id: "month-m-solo", label: "Meters only", width: 1080, height: 310, big: mFig(s.meters) });
  }
  if (s.rowers > 0) out.push({ id: "month-rowers", label: "Rowers", width: 1080, height: 470, big: fig(s.rowers), line: `${s.rowers === 1 ? "ROWER" : "ROWERS"} IN ${s.word}` });
  if (s.milestone) out.push({ id: "month-to-go", label: `To ${fig(s.milestone.target)}`, width: 1080, height: 470, big: mFig(s.milestone.toGo), line: `TO ${fig(s.milestone.target)}` });
  if (s.live) out.push({ id: "month-day", label: "Day of the month", width: 1080, height: 470, big: `DAY ${s.day}`, line: `OF ${s.days} · ${s.word}` });
  return out;
}

const FACE = '"Archivo Black"';
function fitted(ctx: SKRSContext2D, text: string, size: number, min: number, maxW: number): number {
  ctx.font = `${size}px ${FACE}`;
  while (size > min && ctx.measureText(text).width > maxW) {
    size -= 4;
    ctx.font = `${size}px ${FACE}`;
  }
  return size;
}

export function renderMonthSticker(c: MonthSticker): Buffer {
  loadFaces();
  const flat = createCanvas(c.width, c.height);
  const f = flat.getContext("2d");
  const cx = c.width / 2;
  const maxW = c.width - 90;
  f.textAlign = "center";
  f.textBaseline = "alphabetic";
  f.fillStyle = "#ffffff";
  fitted(f, c.big, 220, 100, maxW);
  f.fillText(c.big, cx, 250, maxW);
  if (c.line) {
    fitted(f, c.line, 72, 36, maxW);
    f.fillText(c.line, cx, 370, maxW);
  }
  /* Laid down with the bib's shadow, cast from everything drawn. */
  const canvas = createCanvas(c.width, c.height);
  const ctx = canvas.getContext("2d");
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(flat, 0, 0);
  return canvas.toBuffer("image/png");
}

/* THE COUNT-UPS. Two clips:
 *
 *   m         everyone's meters that month, then the month's title
 *   m-rowers  the meters, the rowers under them, then the title
 *
 * Both figures roll up from zero in step and hold on the real ones. */
export function monthPainter(a: { clip: MonthClip; meters: number; rowers: number; title: string }): Painter {
  const meters = Math.max(0, Math.round(a.meters));
  const rowers = Math.max(0, Math.round(a.rowers));
  const who = (n: number) => `${fig(n)} ${rowers === 1 ? "ROWER" : "ROWERS"}`;
  /* Sized by the figures the count ends on, so the type does not grow. */
  const bigEnd = mFig(meters);
  const subEnd = who(rowers);
  return (ctx, W, H, clipS, lengthS, bg) => {
    const L = LOOKS[bg];
    ctx.clearRect(0, 0, W, H);
    if (L.ground) {
      ctx.fillStyle = L.ground;
      ctx.fillRect(0, 0, W, H);
    }
    const s = W / 1080;
    const cx = W / 2;
    const cy = H / 2;
    const maxW = W - 120 * s;
    const p = rolled(clipS, lengthS);
    const done = p >= 1;
    const bigSize = fitSize(ctx, bigEnd, 230 * s, maxW);
    const wordSize = fitSize(ctx, a.title, 80 * s, maxW);
    const big = done ? bigEnd : mFig(meters * p);
    if (a.clip === "m-rowers") {
      const subSize = fitSize(ctx, subEnd, 96 * s, maxW);
      line(ctx, L, big, cx, cy - 20 * s, bigSize, L.fg);
      line(ctx, L, done ? subEnd : who(rowers * p), cx, cy - 20 * s + 40 * s + subSize, subSize, L.fg);
      line(ctx, L, a.title, cx, cy + 300 * s, wordSize, L.fg);
    } else {
      line(ctx, L, big, cx, cy + 40 * s, bigSize, L.fg);
      line(ctx, L, a.title, cx, cy + 250 * s, wordSize, L.fg);
    }
  };
}
