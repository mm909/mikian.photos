import { createCanvas, type Canvas, type SKRSContext2D } from "@napi-rs/canvas";
import type { Painter } from "@/app/erg/reel/serverReel";
import { loadFaces } from "./share/faces";
import { stillGif } from "./share/stickerGif";
import { LOOKS, fitSize, line, mFig, rolled } from "./m2dReel";
import { calendarSize, filledCells, monthCalendarPainter, paintCalendar, type CalData, type CalLook } from "./monthCalendar";
import type { MonthClip, MonthStats } from "./monthStats";
import type { ShareData } from "./share/cards";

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

export type MonthSticker = {
  id: string;
  label: string;
  width: number;
  height: number;
  big: string;
  line?: string;
  /* The calendar stickers (monthCalendar.ts): its numbers and its look. */
  cal?: { data: CalData; look: CalLook };
  /* The month grids: an existing share card (share/cards.ts) drawn with
   * everyone's days. The route paints these (share/serverCard.ts
   * renderCardPng), so this file stays free of the profile code. */
  share?: { card: "rowtember-month" | "rowtember-community-month"; data: ShareData };
};

/* Everyone's month as the share cards read it: the board's own per-day
 * meters keyed "YYYY-MM-DD" for the days so far. Null under the blackout. */
export function monthShareData(s: MonthStats): ShareData | null {
  if (s.meters === null || !s.dayMeters) return null;
  const byDay: Record<string, number> = {};
  s.dayMeters.forEach((m, i) => {
    if (i < s.day) byDay[`${s.key}-${String(i + 1).padStart(2, "0")}`] = m;
  });
  return {
    displayName: "Everyone",
    rowerNumber: 0,
    instagram: "",
    meters: s.meters,
    sessions: 0,
    byDay,
    month: { key: s.key, firstDow: s.firstDow, days: s.days },
    days: s.day,
    masked: false,
    community: { meters: s.meters, rowers: s.rowers, sessions: 0, byDay, daily: [], days: s.day },
  };
}

/* The calendar's numbers, or null while the blackout hides the total. */
export function calendarOf(s: MonthStats): CalData | null {
  if (s.meters === null || !s.dayMeters) return null;
  return { title: s.title, dayMeters: s.dayMeters, meters: s.meters, firstDow: s.firstDow, day: s.day, live: s.live };
}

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
  /* THE MONTH CALENDAR (owner, 2026-11-28: "I want to be able to share the
   * month graph that shows like, hey, we have 2 days left this month"):
   * white on clear, and a cream card to post as it is. */
  const cal = calendarOf(s);
  if (cal) {
    out.push({ id: "month-calendar", label: "Calendar", ...calendarSize(cal, "clear"), big: "", cal: { data: cal, look: "clear" } });
    out.push({ id: "month-calendar-card", label: "Calendar card", ...calendarSize(cal, "card"), big: "", cal: { data: cal, look: "card" } });
  }
  /* THE MONTH, AS THE ROWER'S OWN CARD (owner, 2026-11-28, sending his
   * "The month" sticker: "Give me this image, but for all of November ...
   * and give me the ability to make that in the app"): the ROW mark, the
   * week, a tile a day with its k, the total and METERS, with everyone's
   * days; and the community card, ROWERS TOGETHER under it. Hidden with
   * the total while the blackout masks anyone. */
  const data = monthShareData(s);
  if (data) {
    out.push({ id: "month-grid", label: "The month", width: 1080, height: 1080, big: "", share: { card: "rowtember-month", data } });
    /* "month-grid-rowers" (the same grid with N ROWERS TOGETHER under it) is
     * RETIRED (owner, 2026-11-29: "We have 2 different versions of the
     * calendar. One that has meters 16 rowers together, one that doesn't.
     * Let's just remove the one that has 16 rowers rowing together"). Its id
     * stays in MONTH_CARD_IDS, so the counts already logged against it still
     * read, and is never given to another sticker. */
  }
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
  if (c.cal) {
    paintCalendar(f as unknown as Parameters<Painter>[0], c.cal.data, c.cal.look);
    /* The card is a post on its own ground: no shadow to cast. */
    if (c.cal.look === "card") return flat.toBuffer("image/png");
    return shadowed(flat, c.width, c.height, filledCells(c.cal.data, c.cal.look));
  }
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
  return shadowed(flat, c.width, c.height);
}

/* THE SAME STICKER AS A GIF (owner, 2026-11-29; share/stickerGif.ts): the
 * type drawn flat on the solid ink drop. The clear calendar is the reel's
 * own last frame on the clear ground (monthCalendarPainter), whose fills
 * are solid greys and whose type brings its own drop, since a GIF cannot
 * hold the still's half-clear fills; the card calendar is its own ground. */
export function renderMonthStickerGif(c: MonthSticker): Buffer {
  loadFaces();
  const flat = createCanvas(c.width, c.height);
  const f = flat.getContext("2d");
  if (c.cal) {
    if (c.cal.look === "card") {
      paintCalendar(f as unknown as Parameters<Painter>[0], c.cal.data, c.cal.look);
    } else {
      const end = 10;
      monthCalendarPainter(c.cal.data)(f as unknown as Parameters<Painter>[0], c.width, c.height, end, end, "clear");
    }
    return stillGif(flat, false);
  }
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
  return stillGif(flat);
}

/* Laid down with the bib's shadow, cast from everything drawn. */
function shadowed(flat: Canvas, width: number, height: number, holes: { x: number; y: number; w: number; h: number; r: number }[] = []): Buffer {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;
  if (!holes.length) {
    ctx.drawImage(flat, 0, 0);
    return canvas.toBuffer("image/png");
  }
  /* The shadow alone (the drawing thrown off the sheet, its shadow cast
   * back on), cut out under the half-clear fills so it does not grey them,
   * then the drawing on top. */
  const far = width * 4;
  ctx.shadowOffsetX = far;
  ctx.drawImage(flat, -far, 0);
  ctx.shadowColor = "transparent";
  ctx.shadowOffsetX = 0;
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000";
  for (const h of holes) {
    ctx.beginPath();
    ctx.roundRect(h.x, h.y, h.w, h.h, h.r);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(flat, 0, 0);
  return canvas.toBuffer("image/png");
}

/* THE COUNT-UPS. Two clips:
 *
 *   m         everyone's meters that month, then the month's title
 *   m-rowers  the meters, the rowers under them, then the title
 *   calendar  the month calendar, its days filling one by one as the
 *             meters climb (monthCalendar.ts); needs `cal`
 *
 * The figures roll up from zero in step and hold on the real ones. */
export function monthPainter(a: { clip: MonthClip; meters: number; rowers: number; title: string; cal?: CalData | null }): Painter {
  if (a.clip === "calendar") {
    if (!a.cal) throw new Error("The calendar count-up needs the month's days.");
    return monthCalendarPainter(a.cal);
  }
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
