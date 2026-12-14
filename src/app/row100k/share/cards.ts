import { cardAccent, cardLifted } from "./accent";
import {
  END_MS,
  MONTH_DAYS,
  MONTH_FIRST_DOW,
  MONTH,
  MONTH_KEY,
  MONTH_WORD,
  dayTicks,
  daysElapsed,
  fmtDay,
  fmtDuration,
  fmtMeters,
  fmtRowerNumber,
  fmtSplit,
  nowMs,
  type RecordBadge,
} from "@/lib/row100k";
import { monthFromKey } from "@/lib/rowPeriod";
import { fillLockup, lockupWidth } from "@/lib/rowWordmark";
import { ELITE_LABEL, clockShape, digitCount, shapeOf } from "@/lib/blackoutRules";

/* Shareable cards for /row100k — the images themselves.
 *
 * Deliberately separate from the menu UI (ShareMenu.tsx): this file only
 * knows how to paint a card onto a canvas, so a new card is one entry in
 * CARDS and nothing else changes.
 *
 * THE MARK on every card is ROW (MARK, below), set in the same slab with
 * the same tilt; a month on a card is its plain name (owner, 2026-11-28:
 * "it's November", never Rowvember).
 *
 * Every card paints on a TRANSPARENT canvas. They're stickers — they go on
 * top of an Instagram story, a photo, whatever the rower is already posting,
 * so anything outside the blue mark stays see-through and the type is white.
 *
 * Fonts are passed in rather than hardcoded: next/font generates hashed
 * family names at build time, so the caller reads the real names off the
 * live DOM (see ShareMenu) and hands them over.
 */

/* WHICH MONTH a calendar card draws (rowPeriod.ts Month, the three fields
 * a grid needs): the key its byDay is keyed under, the weekday of the 1st
 * and how many days it has. */
export type ShareMonth = { key: string; firstDow: number; days: number };

export type ShareData = {
  displayName: string;
  rowerNumber: number;
  instagram: string;
  meters: number;
  sessions: number;
  /* Meters per "YYYY-MM-DD" day — feeds the month-calendar card. */
  byDay: Record<string, number>;
  /* THE MONTH the calendar and day cards draw (owner, 2026-09-24: "the
   * month share card, when looking at previous months, is not populated:
   * the total is right but the calendar squares are empty" — the cards
   * spelled September into every byDay key). A page that filtered byDay to
   * a month says which one here. Absent = the month the clock is in (the
   * front page, the dev preview); null = no month at all (an all-time
   * view), and the cards that draw days stay out of the menu. */
  month?: ShareMonth | null;
  /* One highlighted session — set when sharing straight from a logged row;
   * unlocks the single-row cards. Real numbers even for a hidden rower (it
   * is their own dialog): under `masked` the row cards draw blocks for the
   * meters, no time at all, and the SPLIT — the one figure of theirs the
   * feed prints (feed/view.ts: pace stays public, the paceTag rule), so a
   * card that leaves the site carries exactly what the board shows. */
  row?: {
    day: string;
    meters: number;
    seconds: number;
    title?: string;
    /* Off a connected erg only: the monitor's averages, and each 500 m
     * with its time, for the receipt and the splits stickers. */
    erg?: { watts: number | null; spm: number | null } | null;
    splits?: { endMeters: number; seconds: number }[];
  } | null;
  /* "M" | "F" — unlocks the profile card's board tag. */
  division?: string;
  /* Longest single row, meters. */
  longest?: number;
  /* Standing on total meters within the rower's division. */
  rank?: { place: number; of: number } | null;
  /* Top-10 record-board placements within the division, each carrying its
   * display-formatted stat ("16:03.7" / "22,179 m"). The profile card
   * headlines the best of them. */
  records?: RecordBadge[];
  /* One personal best, set when the dialog opens from a bests card —
   * "Fastest 5k" / "22:30.4" / #2 in division when placed. The card drops
   * the tenth (roundToSeconds: "22:30"). Under `masked` the card draws the
   * value's silhouette instead (shapeOf, minus the tenth: "##:##" for a
   * pace best, "##,### m" for a meters best); a page that blanks `value`
   * before it reaches the client hands the silhouette over as `shape`. */
  best?: { label: string; value: string; place?: number | null; shape?: string };
  /* September days elapsed (daysElapsed()), 1..30. Every calendar and curve
   * stops here instead of framing the whole month (owner call, 2026-09-05:
   * the curve looked dumb against thirty days). Absent = the full month. */
  days?: number;
  /* Blackout (blackoutRules.ts): this rower is one of THE ELITE — the top
   * ten of their board — while a window is open, so none of their numbers
   * is shareable. The total cards draw `digits` blocks where the number
   * would go, the row and best cards draw blocks for their meters and
   * times, the curve and month cards drop out of the menu, the elite card
   * comes in, and every ROWTEMBER mark on their cards goes white on ink
   * (drawMark). Set by the pages. */
  masked?: boolean;
  digits?: number;
  /* Everyone's September, set only where the caller loads community totals
   * (the stats page) — unlocks the three community cards. */
  /* M2D, the Concept2 Holiday Challenge in dollars (owner, 2026-11-25:
   * "make sure we have stickers for the dollar amounts ... for the meters
   * that you rode during that specific row, and total meters as well for
   * everyone"). Set by the app's sticker deck (serverCard.ts) once the
   * window is open; the three M2D cards ride on it. The rules and the
   * figures are row100k/m2d.ts. */
  m2d?: {
    meters: number;
    dollars: number;
    in: boolean;
    allMeters: number;
    allRaised: number;
    row: { meters: number; dollars: number } | null;
    /* The challenge day for DAY X (0 before Nov 26), and how many there are. */
    day?: number;
    days?: number;
    /* The site's dialog: every in-window row's figures, keyed day|meters
     * (m2d.ts m2dSiteShare); m2dRowOf picks the shown row's. */
    rows?: Record<string, { meters: number; dollars: number; day: number }>;
  } | null;
  /* Every meter the rower has logged, all months (2026-11-29): set by the
   * app's deck only (serverCard.ts), for the ALL TIME sticker. */
  lifetime?: { meters: number } | null;
  community?: {
    meters: number;
    rowers: number;
    sessions: number;
    /* Combined meters per "YYYY-MM-DD" day. */
    byDay: Record<string, number>;
    /* Cumulative combined meters, ascending. */
    daily: { day: string; cum: number }[];
    /* Days elapsed — same meaning as the top-level `days`, for the
     * community calendar and curves. Falls back to the top-level one. */
    days?: number;
    /* The month the community byDay is keyed under — same meaning as the
     * top-level `month`; StatsShare lifts it there. */
    month?: ShareMonth | null;
    /* Meters logged per hour of day (24 slots), one row per September day
     * elapsed so far — the stats page's hour grid. Unlocks the hours card. */
    hourGrid?: number[][];
    /* Everyone in standings order (total meters, descending) — unlocks the
     * board stickers, one per ten places. */
    standings?: {
      name: string;
      rowerNumber: number;
      meters: number;
      /* Blackout (blackoutRules.ts): the number is hidden — `meters` is a
       * tier floor and `digits` says how many blocks to draw in its place. */
      masked?: boolean;
      digits?: number;
      /* Blackout, the places half: one of the hidden elite. The row has
       * no place at all — the sticker leaves its place column blank and
       * never paints a medal on it (maskStandings reorders these rows by
       * average split then name, so their order carries no ranking either). */
      unranked?: boolean;
    }[];
    /* "Sep 3" — the day the standings were read, for the sticker title. */
    asOf?: string;
  };
  /* THE DAILY STICKERS (owner, 2026-11-04: "a really easy cut and paste way
   * to add stats to my daily video ... here's what the leaderboard looks
   * like ... It shouldn't say top 10. It should just be the board"; "I also
   * want stickers for people that submitted meters that day"). Set only by
   * the poster page, for an admin (poster/data.ts dailyStickerData), off
   * the PUBLIC board: a hidden row arrives masked and unranked already.
   * Unlocks the DAILY_CARD_IDS cards and nothing else. */
  daily?: DailyShare;
  /* RACE DAY (owner, 2026-09-11: "just a shareable with the event name and
   * logo"). Set by the race day page — and, since 2026-09-16, by the front
   * page and a rower's own profile too, but ONLY with `mine` on it (see
   * shareables/waveShare.ts): a wave a rower has been told is the one race
   * fact that is theirs to post from their own deck.
   *
   * THERE WERE TWO CARDS AND THERE IS ONE. The other half of that ask — "a
   * shareable for whenever you sign up for race day, showing that you have
   * signed up to race" — was built as I'M RACING and the owner took it back
   * the same evening: "I do not like the I am racing sticker. I just like
   * the race day sticker. So let us just keep it Rowtember race day." The
   * card is gone, because the bill is about the EVENT and says nothing
   * about whoever posts it. `mine` is back (owner, 2026-09-16: "For race day
   * add a shareable that shows their wave and start time") for one card,
   * MY WAVE, and carries only what that card prints.
   *
   * EVERY STRING ARRIVES DISPLAY-READY AND UPPER-CASED, derived off the race
   * AS IT STANDS (resolvedRace(), overrides and all) the way the page derives
   * its own bill. cards.ts does not read a clock, format a day or know what a
   * wave grid is: two surfaces that formatted the same evening their own way
   * would disagree the first time a door moved in the console. */
  race?: {
    /* "RACE DAY" — the event's name, stacked one word to a line, each word
     * fitted to the measure. */
    title: string;
    /* "A TIMED 5,000 M TRIAL" — RaceDef.sub. */
    sub: string;
    /* "SUN SEP 27 · 6 – 9 PM" — the card's one acting line, built off
     * hoursLine(race) and never typed, so moving the doors in the console
     * moves the sticker.
     *
     * IT USED TO END IN FREE and does not (owner, 2026-09-11: "on the share
     * race day, let us remove free"). The race IS free and the ads still say
     * so once, in the bracket cell the whole frame is built around; a
     * sticker that a rower lays over their own photograph is an invitation,
     * and an invitation that leads with a price is answering a question
     * nobody asked it. */
    when: string;
    /* "THE ENGINE ROOM" — the room under the house's mark, and the whole
     * address line. The gym's NAME is not in it: the mark is the credit
     * (owner, 2026-09-11, taking the house eyebrow off every surface). Nor
     * is the TOWN, which used to follow it behind a middle dot — "remove Las
     * Vegas whenever we are saying the strip barbell engine room". */
    where: string;
    /* RaceDef.venueMark: white on transparent, so it needs no treatment over
     * a photograph. `ratio` is width over height, which reserves the box
     * before the file exists; `alt` is the gym's name, which the card sets in
     * type if the PNG never arrives. */
    mark: { src: string; ratio: number; alt: string } | null;
    /* THE SPONSOR OF THE ROOM (owner, 2026-09-21: "add their logo to the
     * race day flyer shareable"). Same shape as the house mark, drawn beside
     * it in the bill's foot. */
    sponsor?: { src: string; ratio: number; alt: string } | null;
    /* THE VIEWER'S OWN WAVE (owner, 2026-09-16) — unlocks MY WAVE. Set only
     * for a racer who HAS a wave AND HAS BEEN TOLD IT (Racer.wave and
     * waveEmailedAt both set, role racer, not withdrawn): a rower only ever
     * learns their wave from the note, so a card must never print one the
     * note has not. `time` is waveTime(race, wave), display-ready and
     * upper-cased ("6:15 PM"). The gate lives in shareables/waveShare.ts
     * (toldWave) and SignupPanel, never here. */
    mine?: { wave: number; time: string };
    /* THE BLOCK CAME WITH THE WAVE, NOT FROM RACE DAY (review, 2026-09-16).
     * Set by shareables/waveShare.ts on a rower's own deck — the front page
     * and their profile — so that only MY WAVE unlocks there; the bill and
     * the name read it and stay out. The race day page never sets it, and
     * keeps all three. The owner asked for the wave card, not for the race
     * day event cards in every told racer's picker. */
    waveOnly?: boolean;
    /* A RACER'S TIME (owner, 2026-10-01: "a share image per racer in the
     * style of the winners box — the big bold time, the name, the wave")
     * — unlocks the three RACE TIME cards and nothing else. Set by the
     * archive's SHARE YOUR TIME picker (raceresults/ShareTime.tsx) off the
     * finished board, display-ready: the time already floored to the
     * second (types.ts fmtRaceTime), the split likewise, the day off the
     * bill's `when`. `tag` is the one mark the sheet gives a time (types.ts
     * raceTag) so the card can never say PR where the sheet does not. */
    time?: {
      /* "21:41" */
      time: string;
      /* "LINDSAY ENSING" */
      name: string;
      wave: number;
      /* "2:10" — per 500 m. */
      split: string;
      /* "SUN SEP 27" */
      day: string;
      tag: "PR" | "FIRST 5K" | null;
    };
  };
};

/* One line of a list sticker. `meters` is a real number unless `masked`,
 * when it is nothing to print and `digits` says how many blocks to draw. */
export type StickerRow = {
  name: string;
  rowerNumber: number;
  meters: number;
  masked?: boolean;
  digits?: number;
  /* One of the hidden elite: no place is printed for the row. */
  unranked?: boolean;
};

export type DailyShare = {
  /* One per board, in board order: "Men", "Women". Ten rows each, in
   * PUBLIC order (the elite first, unranked, while the lights are out). */
  boards: { key: "M" | "F"; label: string; asOf: string; rows: StickerRow[] }[];
  /* Today and yesterday (Pacific): everyone who logged meters that day,
   * their meters that day summed, biggest first, the hidden after them by
   * name. `meters` is the day's whole, a public aggregate. */
  days: { key: "today" | "yesterday"; asOf: string; meters: number; rows: StickerRow[] }[];
};

/* THE MARK ON EVERY CARD IS ROW (owner, 2026-11-20: months go back to their
 * normal names, "except for shareables, they should be ROW or ROWTEMBER";
 * and, of the two, "Lets try it w/ just ROW"). It was the edition word off
 * row100k.ts (ROWTEMBER, ROWVEMBER) until then. The month, where a card
 * names it, is the plain month word. */
const MARK = "ROW";

/* AND THE MARK IS THE WORDMARK'S WORD (owner, 2026-11-29: "I'm picking 3
 * ... Anywhere where we have ROW or our logo, let's replace that there"):
 * ROW in Nunito 800 at +0.06em, drawn from its outlines (lib/rowWordmark.ts)
 * at the cap height the Archivo Black caps stood at, 0.72 of the size, in
 * the browser and on the server alike. The stamp's box and its lean stay.
 *
 * AND THE CURVE GOES BACK BESIDE IT (owner, 2026-11-29, of the stamp as the
 * word alone: "we changed the logo on these shareables, huh? ... We
 * definitely want our logo there on the shareable ... our logo somewhere
 * there with row ... we definitely should include the logo"): the whole
 * lockup, the 23% curve then ROW (rowWordmark.ts fillLockup), in the caps'
 * colour on the stamp's box. The box keeps its height and lean and grows
 * the curve's width. markWidth is the lockup's width at a size, for the
 * cards that lay out round the box before they draw it. */
const markWidth = (size: number): number => lockupWidth(size * 0.72);

export type ShareFonts = { black: string; mono: string };

export type ShareCard = {
  id: string;
  /* Menu label. */
  label: string;
  /* A label that has to read the data before it can be true. The board
   * stickers use it: under a blackout their page has no places to name, and
   * a picker chip saying "1–10" over a sticker that refuses to print a place
   * would hand the elite back the ranking the rule takes away. Falls back
   * to `label` (review, 2026-09-05). */
  labelFor?: (data: ShareData) => string;
  width: number;
  height: number;
  /* True when the art is white-on-transparent and needs a dark preview
   * backdrop to be visible at all. */
  light: boolean;
  /* Absent = always in the menu. The club card earns its slot at 50k. */
  available?: (data: ShareData) => boolean;
  /* Anything the card must have LOADED before it can be painted. Every other
   * card in this file is type, and type is synchronous once the webfonts have
   * settled; the race cards carry the house's own PNG, so it is waited for
   * where the fonts already are. UNCAPPED, and it must always settle and
   * never reject — the cap belongs to the caller (prepareCard), so a caller
   * that wants to repaint on a late arrival can await this one directly. */
  prepare?: (data: ShareData) => Promise<void>;
  draw: (ctx: CanvasRenderingContext2D, data: ShareData, fonts: ShareFonts) => void;
};

/* The accent is not a constant any more: it is the site palette's, asked
 * for at draw time (accent.ts cardAccent, set by RowSite — 2026-10-01). */
const INK = "#15171A";
const GOLD = "#D4AF37";
const SILVER = "#C0C0C0";
const BRONZE = "#CD7F32";

const medalColor = (place: number): string | null =>
  place === 1 ? GOLD : place === 2 ? SILVER : place === 3 ? BRONZE : null;

/* ------------------------------------------------------------ primitives */

/* The page's "open to everyone" mark: caps on a box of the accent, rotated a
 * degree and a half and skewed, so it reads as something stamped on rather
 * than typeset. Returns the drawn width so callers can centre it. The box
 * paints the site accent (accent.ts — it was the water blue until
 * 2026-10-01) unless a medal color is handed in, and the caps are the type
 * a slab of that accent carries: ink on the October pumpkin, white on a
 * red or the blue. Silver is too light for white caps, so text flips to
 * ink on it too.
 *
 * THE ELITE wear it white on ink (owner, 2026-09-08: "where someone is in
 * the elite, make the Rowtember logo white on black"): `masked` is the
 * payload's own flag, handed in by every card in the rower family, and it
 * turns the box INK with the caps still white. An explicit `box` — the
 * medal on a placed best — still wins, since it is the rarer claim. The
 * rule lives here and nowhere else. */
function drawMark(
  ctx: CanvasRenderingContext2D,
  segments: { text: string; strike?: boolean }[],
  opts: { cx: number; cy: number; size: number; fontFamily: string; box?: string; masked?: boolean },
) {
  const { cx, cy, size, fontFamily } = opts;
  const site = cardAccent();
  const onAccent = opts.box === undefined && !opts.masked;
  const boxColor = opts.box ?? (opts.masked ? INK : site.accent);
  /* INK itself when the caps are ink, so the strike below still knows. */
  const siteCaps = site.caps.toLowerCase() === INK.toLowerCase() ? INK : site.caps;
  const textColor = boxColor === SILVER ? INK : onAccent ? siteCaps : "#ffffff";
  ctx.save();
  ctx.font = `${size}px ${fontFamily}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  /* The mark alone is the lockup, drawn; anything else is type. */
  const isWord = (s: { text: string; strike?: boolean }) => s.text === MARK && !s.strike;
  const widths = segments.map((s) => (isWord(s) ? markWidth(size) : ctx.measureText(s.text).width));
  const textWidth = widths.reduce((a, b) => a + b, 0);
  const padX = size * 0.34;
  const padTop = size * 0.3;
  const padBottom = size * 0.26;
  const capHeight = size * 0.72;
  const boxW = textWidth + padX * 2;
  const boxH = capHeight + padTop + padBottom;

  ctx.translate(cx, cy);
  ctx.rotate((-1.2 * Math.PI) / 180);
  ctx.transform(1, 0, Math.tan((-2 * Math.PI) / 180), 1, 0, 0);

  ctx.fillStyle = boxColor;
  ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);

  const baseline = -boxH / 2 + padTop + capHeight;
  let x = -boxW / 2 + padX;
  ctx.fillStyle = textColor;
  segments.forEach((seg, i) => {
    if (isWord(seg)) fillLockup(ctx, x, baseline, capHeight);
    else ctx.fillText(seg.text, x, baseline);
    if (seg.strike) {
      // Through the middle of the caps, at the weight of the letterforms —
      // a struck-out SEP, not a hairline.
      ctx.save();
      ctx.strokeStyle = textColor === INK ? "rgba(21,23,26,0.66)" : "rgba(255,255,255,0.66)";
      ctx.lineWidth = size * 0.085;
      ctx.beginPath();
      ctx.moveTo(x - size * 0.02, baseline - capHeight * 0.46);
      ctx.lineTo(x + widths[i] + size * 0.02, baseline - capHeight * 0.46);
      ctx.stroke();
      ctx.restore();
    }
    x += widths[i];
  });

  ctx.restore();
  return boxW;
}

function drawCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  opts: {
    cx: number;
    baseline: number;
    font: string;
    color: string;
    tracking?: number;
    /* Cap the drawn width — the canvas condenses the glyphs to fit. */
    maxWidth?: number;
  },
) {
  ctx.save();
  ctx.font = opts.font;
  ctx.fillStyle = opts.color;
  ctx.textBaseline = "alphabetic";
  const tracking = opts.tracking ?? 0;
  if (!tracking) {
    ctx.textAlign = "center";
    ctx.fillText(text, opts.cx, opts.baseline, opts.maxWidth);
    ctx.restore();
    return;
  }
  // Manual tracking — ctx.letterSpacing isn't available everywhere yet.
  const chars = [...text];
  const width =
    chars.reduce((sum, c) => sum + ctx.measureText(c).width, 0) + tracking * (chars.length - 1);
  let x = opts.cx - width / 2;
  ctx.textAlign = "left";
  for (const c of chars) {
    ctx.fillText(c, x, opts.baseline);
    x += ctx.measureText(c).width + tracking;
  }
  ctx.restore();
}

/* Trim text with an ellipsis until it fits maxW at the current ctx.font —
 * the escape hatch under every shrink-to-fit loop, so a worst-case name can
 * never run off the canvas edge. */
function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}\u2026`).width > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}\u2026`;
}

/* Blackout digits on canvas: one fat block per hidden digit with a real
 * comma glyph between thousands groups \u2014 the board's .bo blocks, painted.
 * Each block sits in a 0.6*size cell (the mono advance) so the run is as
 * wide as the number it stands in for; the block itself is 0.54*size with
 * the 0.06*size gap split either side, 0.92*size tall on the baseline
 * `y`. `x` is the left edge, or the right edge with align right. Returns
 * the drawn width so a name can yield to it the way it yields to digits. */
/* Blocks are INK, everywhere (owner, 2026-09-05: "instead of those squares
 * being white on the blackout shareables — and anywhere — make them
 * black"), which is what the page already draws (.bo i is var(--ink)) —
 * and MATTE: flat ink with nothing behind it (owner, 2026-09-08: "instead
 * of the white glowing background behind each of the black squares and
 * fonts, I want it to be just matte black"). The white halo that used to
 * sit under every run is gone; the commas and colons inside a run are the
 * same flat ink. A caller that hands in its own fill keeps it. */

export function drawBlockDigits(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  digits: number,
  size: number,
  fonts: ShareFonts,
  opts: { align?: "left" | "right"; fill?: string } = {},
): number {
  const n = Math.max(1, Math.floor(digits));
  const cell = size * 0.6;
  const gap = size * 0.06;
  const block = cell - gap;
  ctx.save();
  // Matte: a caller's drop shadow (the board sticker sets one before its
  // rows) must not paint under the blocks.
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.font = `${size}px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const commaW = ctx.measureText(",").width;
  const commas = Math.floor((n - 1) / 3);
  const width = n * cell + commas * commaW;
  const start = opts.align === "right" ? x - width : x;
  ctx.fillStyle = opts.fill ?? INK;
  let cx = start;
  for (let i = 0; i < n; i++) {
    ctx.fillRect(cx + gap / 2, y - size * 0.88, block, size * 0.92);
    cx += cell;
    if (i < n - 1 && (n - i - 1) % 3 === 0) {
      ctx.fillText(",", cx, y);
      cx += commaW;
    }
  }
  ctx.restore();
  return width;
}

/* The width drawBlockDigits will take, without painting — the shrink-to-fit
 * loops need it the same way they need measureText for real digits. */
function blockDigitsWidth(
  ctx: CanvasRenderingContext2D,
  digits: number,
  size: number,
  fonts: ShareFonts,
): number {
  const n = Math.max(1, Math.floor(digits));
  ctx.save();
  ctx.font = `${size}px ${fonts.mono}`;
  const commaW = ctx.measureText(",").width;
  ctx.restore();
  return n * size * 0.6 + Math.floor((n - 1) / 3) * commaW;
}

/* A hidden number of any shape (shapeOf / clockShape in blackoutRules.ts):
 * a block in every `#` cell, and every other character — the colon of a
 * time, the point before a tenth, a comma, a unit — drawn as the real mono
 * glyph on the baseline, so ▮▮:▮▮ reads as a time and ▮▮,▮▮▮ m as meters.
 * Same cell geometry as drawBlockDigits. `x` is the left edge, the right
 * edge with align right, or the middle with align center. Returns the
 * drawn width. `paint` off only measures (the shrink-to-fit loops). */
function drawBlockShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shape: string,
  size: number,
  fonts: ShareFonts,
  opts: { align?: "left" | "right" | "center"; fill?: string; paint?: boolean } = {},
): number {
  const cell = size * 0.6;
  const gap = size * 0.06;
  const block = cell - gap;
  const chars = [...(shape || "#")];
  ctx.save();
  ctx.font = `${size}px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const width = chars.reduce((w, ch) => w + (ch === "#" ? cell : ctx.measureText(ch).width), 0);
  if (opts.paint !== false) {
    const start = opts.align === "right" ? x - width : opts.align === "center" ? x - width / 2 : x;
    ctx.fillStyle = opts.fill ?? INK;
    let cx = start;
    for (const ch of chars) {
      if (ch === "#") {
        ctx.fillRect(cx + gap / 2, y - size * 0.88, block, size * 0.92);
        cx += cell;
      } else {
        ctx.fillText(ch, cx, y);
        cx += ctx.measureText(ch).width;
      }
    }
  }
  ctx.restore();
  return width;
}

/* Blackout time on canvas: the digits of fmtDuration (or fmtRecordTime
 * with `tenths`) as blocks with the colons kept — 22:14 -> ▮▮:▮▮, 1:04:01
 * -> ▮:▮▮:▮▮ — the card's twin of the page's BlockClock. The rule behind
 * it (owner, 2026-09-05): an elite rower's time is their meters by another
 * route, so a card that leaves the site shows its shape and nothing else. */
export function drawBlockClock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  seconds: number,
  size: number,
  fonts: ShareFonts,
  opts: { align?: "left" | "right" | "center"; fill?: string; tenths?: boolean } = {},
): number {
  return drawBlockShape(ctx, x, y, clockShape(seconds, opts.tenths), size, fonts, {
    align: opts.align,
    fill: opts.fill,
  });
}

/* The month the clock is in, as the calendar cards need it — the fallback
 * for a payload that names no month (the front page, the dev preview). */
const THIS_MONTH: ShareMonth = { key: MONTH_KEY, firstDow: MONTH_FIRST_DOW, days: MONTH_DAYS };

/* Which month a card draws: the payload's, or this one. A payload that says
 * `month: null` (an all-time view) has no calendar to draw — the cards that
 * draw days check hasMonth() in their menu predicate and never get here
 * with it. */
function monthFor(data: { month?: ShareMonth | null }): ShareMonth {
  return data.month ?? THIS_MONTH;
}

function hasMonth(data: { month?: ShareMonth | null }): boolean {
  return data.month !== null;
}

/* Is the payload's month the one the clock is in? TODAY is only a claim
 * about this month: a past month's card (owner, 2026-09-24: the profile
 * over any month) must not offer its last day as today. */
function isThisMonth(data: { month?: ShareMonth | null }): boolean {
  return data.month == null || data.month.key === MONTH_KEY;
}

/* "SEP", "OCT" — the axis tag of a month, off its key (owner, 2026-09-25:
 * ready for the October rollover; the tag was a hard SEP). */
function monthTag(mon: ShareMonth): string {
  return monthFromKey(mon.key)?.short ?? MONTH.short;
}

/* "2026-10-06" — the byDay key of day `d` in a month. */
function dayKeyOf(mon: ShareMonth, d: number): string {
  return `${mon.key}-${String(d).padStart(2, "0")}`;
}

/* How many days of the month a chart draws: the caller's day count, clamped
 * to the month — or today's day number off the challenge clock when the
 * caller did not say. The fallback is the clock, not the whole month,
 * because the personal pages hand the cards no `days` at all, and the whole
 * point was to stop framing thirty days (owner, 2026-09-05). daysElapsed()
 * is DOM-free and runs off nowMs(), so the server-side import of this file
 * stays safe. */
function spanFor(days: number | undefined, mon: ShareMonth = THIS_MONTH): number {
  return Math.min(mon.days, Math.max(1, Math.round(days ?? daysElapsed())));
}

/* Which byDay key a card means by "today". The day count the page already
 * handed over IS the clock: `days` is daysElapsed() read once by the page
 * (1..days in the month), so day 6 is "2026-09-06" and the drawing stays
 * pure — two cards painted from one payload can never disagree about what
 * day it is, and a card saved at 11:59 says the same thing as the page
 * behind it.
 *
 * With no `days` at all the card falls back to the LAST day byDay actually
 * carries. That is the most recent day with meters on it, which is only
 * really today when the rower rowed today — the honest reading of a payload
 * that never says what day it is. Every surface that matters passes `days`
 * (page.tsx -> Dashboard, r/[num]/page.tsx, StatsShare); the dev preview
 * does not, and there the card names its mock month's last logged day. */
function todayKey(byDay: Record<string, number>, days: number | undefined, mon: ShareMonth = THIS_MONTH): string | null {
  if (typeof days === "number" && Number.isFinite(days)) {
    return dayKeyOf(mon, spanFor(days, mon));
  }
  // "YYYY-MM-DD" sorts lexically, so the last key is the latest day.
  const logged = Object.keys(byDay).sort();
  return logged.length > 0 ? logged[logged.length - 1] : null;
}

/* Meters logged on that day — 0 when the day is empty or unknown, which is
 * what keeps a card reading "0 METERS TODAY" out of the menu. */
function metersToday(byDay: Record<string, number>, days: number | undefined, mon: ShareMonth = THIS_MONTH): number {
  const key = todayKey(byDay, days, mon);
  return key ? Math.max(0, byDay[key] ?? 0) : 0;
}

/* Is the month still running? The word TODAY is the one claim in this
 * family that expires. daysElapsed() pins to the last day from then on and
 * stays there forever, so without this gate both day cards would go on
 * offering the last day's meters under "METERS TODAY" through the late-log
 * window and every archive view after it — the rest of the family are
 * statements that stay true for good (review, 2026-09-06).
 *
 * The clock lives HERE, in the menu predicate, and never in a draw: a card
 * that is offered paints the same picture whenever it is painted. Safe for
 * the server render too — availableCards has one caller (ShareMenu), and the
 * chip list it feeds only renders inside a dialog the rower has opened, so no
 * server HTML depends on the answer. */
function monthIsRunning(): boolean {
  return nowMs() < END_MS;
}

/* A rounded rectangle path — roundRect is still missing from a few WebViews
 * the share sheet runs in, so the corners are drawn by hand. */
function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

/* The grids run Sunday-first like the profile heatmap; the month's own
 * firstDow (rowPeriod.ts) says how many blanks lead day 1 — Sep 1, 2026
 * was a Tuesday, two in. */
const DOW_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
/* Room for the weekday header above the first row of cells — shared by the
 * grid and its height estimate so the centring stays honest. */
const MONTH_HEAD_H = 52;

/* The month as a compact calendar: only the days elapsed, seven to a row,
 * a weekday-letter header, rows only through today (owner call, 2026-09-05:
 * a full calendar of empty cells made the numbers hard to read). Cells are
 * big enough for a legible k-label. Returns the y just under the last row so
 * the caller can hang the total off it. `labelFor` formats a rowed day; the
 * alpha buckets are the caller's (personal thresholds vs. community scale). */
function drawMonthGrid(
  ctx: CanvasRenderingContext2D,
  fonts: ShareFonts,
  opts: {
    byDay: Record<string, number>;
    /* Which month the keys belong to, and where its 1st falls. */
    month: ShareMonth;
    span: number;
    top: number;
    width: number;
    alphaFor: (m: number) => number;
    labelFor: (m: number) => string;
    labelSize: number;
  },
): number {
  const cell = 112;
  const gap = 14;
  const cols = 7;
  const gridW = cols * cell + (cols - 1) * gap;
  const left = (opts.width - gridW) / 2;
  const headH = MONTH_HEAD_H;
  const top = opts.top + headH;
  const firstDow = opts.month.firstDow;

  // The weekday letters are the one thing the owner asked for by name, so
  // they get the board sticker's soft shadow and near-white bold mono: a
  // faint 60% row vanished over a bright photo while the cells read fine.
  ctx.save();
  ctx.font = `700 31px ${fonts.mono}`;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  /* Once only: where the server lifts the whole card, not again here. */
  if (!cardLifted()) {
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  DOW_LETTERS.forEach((l, i) => ctx.fillText(l, left + i * (cell + gap) + cell / 2, opts.top + 32));
  ctx.restore();

  for (let d = 1; d <= opts.span; d++) {
    const idx = firstDow + (d - 1);
    const x = left + (idx % cols) * (cell + gap);
    const y = top + Math.floor(idx / cols) * (cell + gap);
    const m = opts.byDay[dayKeyOf(opts.month, d)] ?? 0;
    const a = opts.alphaFor(m);
    if (a === 0) {
      // Rest day: an outline, so the month's shape stays legible.
      ctx.strokeStyle = "rgba(255,255,255,0.30)";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
    } else {
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(x, y, cell, cell);
      ctx.save();
      ctx.font = `${opts.labelSize}px ${fonts.mono}`;
      ctx.fillStyle = INK;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(opts.labelFor(m), x + cell / 2, y + cell / 2 + 2, cell - 12);
      ctx.restore();
    }
  }

  const rows = Math.ceil((firstDow + opts.span) / cols);
  return top + rows * (cell + gap) - gap;
}

/* How tall drawMonthGrid will be, so a short month can be centred on the
 * card instead of hugging the top. */
function monthGridHeight(span: number, mon: ShareMonth): number {
  const rows = Math.ceil((mon.firstDow + span) / 7);
  return MONTH_HEAD_H + rows * 126 - 14;
}

/* ----------------------------------------------------------------- cards */

/* Card one: the wordmark and your number. Nothing else — it has to survive
 * being 300px wide on someone's story. Top-10 rowers get their place drawn
 * big on the meters' baseline (owner call, cycle 2 — it was fading into the
 * caption); a podium place paints the mark's box in the medal metal. */
const rowtemberTotal: ShareCard = {
  id: "rowtember-total",
  /* The month's name, not the brand (2026-09-28): OCTOBER TOTAL in October. */
  label: `${MONTH_WORD} total`,
  width: 1080,
  height: 620,
  light: true,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    const top10 = data.rank && data.rank.place <= 10 ? data.rank : null;

    // Meters + "#4" share one baseline, centered as a single line; the
    // meters shrink until the pair fits, so a huge total can't push the
    // place off the canvas. Under a blackout the meters are blocks — the
    // place is public, so it still rides along.
    const metersText = data.meters.toLocaleString("en-US");
    const digits = data.digits ?? digitCount(data.meters);
    const rankText = top10 ? `#${top10.place}` : null;
    const rankSize = 76;
    const gap = 30;
    const maxW = this.width - 90;
    let mSize = 210;
    const metersW = () => {
      if (data.masked) return blockDigitsWidth(ctx, digits, mSize, fonts);
      ctx.font = `${mSize}px ${fonts.black}`;
      return ctx.measureText(metersText).width;
    };
    const lineW = () => {
      let w = metersW();
      if (rankText) {
        ctx.font = `${rankSize}px ${fonts.black}`;
        w += gap + ctx.measureText(rankText).width;
      }
      return w;
    };
    while (mSize > 110 && lineW() > maxW) mSize -= 6;

    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ffffff";
    let x = cx - lineW() / 2;
    if (data.masked) {
      x += drawBlockDigits(ctx, x, 250, digits, mSize, fonts) + gap;
    } else {
      ctx.font = `${mSize}px ${fonts.black}`;
      ctx.fillText(metersText, x, 250);
      x += ctx.measureText(metersText).width + gap;
    }
    if (rankText) {
      ctx.font = `${rankSize}px ${fonts.black}`;
      ctx.fillText(rankText, x, 250);
    }
    ctx.restore();

    drawCenteredText(ctx, "METERS", {
      cx,
      baseline: 318,
      font: `38px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 9,
    });

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 470,
      size: 112,
      fontFamily: fonts.black,
      box: (top10 && medalColor(top10.place)) || undefined,
      masked: data.masked,
    });
  },
};

/* The total card's twin, one day wide: the meters logged TODAY, the label,
 * the mark. The card you post straight after the row, when the season total
 * is not the news — same 1080x620 stage, same figure baseline, same shrink-
 * to-fit, so the two read as one pair.
 *
 * No place and no medal on the mark: a standing is the total's story, and a
 * day's meters next to "#3" would read as a place in a race that isn't run.
 *
 * Out of the menu on a day with nothing logged — a card saying 0 is worse
 * than no card at all — and out of the menu once the month is over, when
 * there is no today left to have rowed (monthIsRunning). */
const rowtemberToday: ShareCard = {
  id: "rowtember-today",
  label: "Today",
  width: 1080,
  height: 620,
  light: true,
  // Only over the month the clock is in (isThisMonth): a past month has no
  // today, however many days it hands over.
  available: (d) => monthIsRunning() && isThisMonth(d) && metersToday(d.byDay, d.days, monthFor(d)) > 0,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    const meters = metersToday(data.byDay, data.days, monthFor(data));
    if (meters <= 0) return;

    // Blackout: blocks for the figure, exactly as the total card draws them
    // — the day is the season total by another route once you have a few of
    // them. The count comes off TODAY's number: `data.digits` is the SEASON
    // total's digit count (six blocks for a four-figure day), so reusing it
    // would tell the reader the wrong size of number.
    const digits = digitCount(meters);
    const metersText = meters.toLocaleString("en-US");
    const maxW = this.width - 90;
    let mSize = 210;
    const lineW = () => {
      if (data.masked) return blockDigitsWidth(ctx, digits, mSize, fonts);
      ctx.font = `${mSize}px ${fonts.black}`;
      return ctx.measureText(metersText).width;
    };
    while (mSize > 110 && lineW() > maxW) mSize -= 6;

    if (data.masked) {
      drawBlockDigits(ctx, cx - lineW() / 2, 250, digits, mSize, fonts);
    } else {
      drawCenteredText(ctx, metersText, {
        cx,
        baseline: 250,
        font: `${mSize}px ${fonts.black}`,
        color: "#ffffff",
        maxWidth: maxW,
      });
    }

    drawCenteredText(ctx, "METERS TODAY", {
      cx,
      baseline: 318,
      font: `38px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 9,
    });

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 470,
      size: 112,
      fontFamily: fonts.black,
      masked: data.masked,
    });
  },
};

/* Card two: the club stamp. Earned, not given — it only appears in the menu
 * once the rower crosses 50k, and upgrades itself through the clubs. Each
 * club has its own colour (owner call, 2026-09-05) and it is the SAME ink
 * the board's tier tag uses (theme.ts --tier-*-ink: 50K green, 100K the
 * site accent, .25M gold-brown, 500K ink), so the sticker and the table say
 * the same thing; the card stays see-through outside the tag. A null plaque
 * is the accent, asked for when the card is drawn (accent.ts). */
const MILESTONES: { meters: number; label: string; plaque: string | null }[] = [
  { meters: 500_000, label: "500K", plaque: INK },
  // The quarter-million club is ".25M", not "250K" (owner rebrand).
  { meters: 250_000, label: ".25M", plaque: "#8a6508" },
  { meters: 100_000, label: "100K", plaque: null },
  { meters: 50_000, label: "50K", plaque: "#256e45" },
];

const rowtemberClub: ShareCard = {
  id: "rowtember-club",
  label: "Club card",
  width: 1080,
  height: 700,
  light: true,
  available: (d) => d.meters >= 50_000,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    const club = MILESTONES.find((m) => data.meters >= m.meters) ?? MILESTONES[MILESTONES.length - 1];

    // The club is drawn the way the board tags it (owner call, 2026-09-05,
    // second pass: "the same as the indicators on the table — a green square
    // for the 50K and a blue square for the 100K"). That is .tierbadge in
    // theme.ts: white mono caps on a solid rectangle in the tier ink, no
    // skew, 10px type padded 1px/6px — the ratios below are that badge,
    // blown up to sticker size. Everything outside the tag stays
    // transparent; the soft shadow keeps it legible on a photo.
    let size = 150;
    const labelW = () => {
      ctx.font = `${size}px ${fonts.mono}`;
      return ctx.measureText(club.label).width + size * 1.2;
    };
    while (size > 60 && labelW() > this.width - 160) size -= 4;

    ctx.font = `${size}px ${fonts.mono}`;
    const boxW = ctx.measureText(club.label).width + size * 1.2; // 6/10 em each side
    const boxH = size * 1.5; // the badge's line box
    const capH = size * 0.72;
    const clubSize = 118;
    const clubCap = clubSize * 0.72;
    const markSize = 96;
    const markH = markSize * 1.28; // drawMark: caps + its two paddings
    const G1 = 46; // tag -> CLUB
    const G2 = 44; // CLUB -> the mark
    const blockH = boxH + G1 + clubCap + G2 + markH;
    const boxTop = Math.max(40, (this.height - blockH) / 2);
    const clubBaseline = boxTop + boxH + G1 + clubCap;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;

    ctx.fillStyle = club.plaque ?? cardAccent().accent;
    ctx.fillRect(cx - boxW / 2, boxTop, boxW, boxH);

    // Flat white on the ink, like the table: the tag casts a shadow, the
    // caps inside it do not.
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0)";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    drawCenteredText(ctx, club.label, {
      cx,
      baseline: boxTop + (boxH + capH) / 2,
      font: `${size}px ${fonts.mono}`,
      color: club.plaque ? "#ffffff" : cardAccent().caps,
    });
    ctx.restore();

    drawCenteredText(ctx, "CLUB", {
      cx,
      baseline: clubBaseline,
      font: `${clubSize}px ${fonts.black}`,
      color: "#ffffff",
    });

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: clubBaseline + G2 + markH / 2,
      size: markSize,
      fontFamily: fonts.black,
      masked: data.masked,
    });
    ctx.restore();
  },
};

/* Card three: the month itself — September so far as the same intensity
 * calendar the profile draws, white cells on transparency, brighter = more
 * meters, only the days elapsed. Each rowed day wears its meter count,
 * rounded to the nearest k. Out of the menu under a blackout: the cells
 * add up to the number being hidden. */
const rowtemberMonth: ShareCard = {
  id: "rowtember-month",
  label: "The month",
  width: 1080,
  height: 1080,
  light: true,
  // And out of it over all time (hasMonth): there is no one month to draw.
  available: (d) => !d.masked && hasMonth(d),
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    const mon = monthFor(data);
    const span = spanFor(data.days, mon);

    // Mark, grid and total stack as one block, centred on the card, so a
    // one-row month sits in the middle instead of leaving the bottom bare.
    const markH = 120;
    const totalH = 150;
    const blockH = markH + monthGridHeight(span, mon) + totalH;
    const top = Math.max(40, (this.height - blockH) / 2);

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: top + 50,
      size: 84,
      fontFamily: fonts.black,
      masked: data.masked,
    });

    const gridBottom = drawMonthGrid(ctx, fonts, {
      byDay: data.byDay,
      month: mon,
      span,
      top: top + markH,
      width: this.width,
      alphaFor: (m) => (m <= 0 ? 0 : m < 2500 ? 0.3 : m < 5000 ? 0.55 : m < 10000 ? 0.78 : 1),
      labelFor: (m) => `${Math.max(1, Math.round(m / 1000))}k`,
      labelSize: 36,
    });

    drawCenteredText(ctx, data.meters.toLocaleString("en-US"), {
      cx,
      baseline: gridBottom + 104,
      font: `96px ${fonts.black}`,
      color: "#ffffff",
    });
    drawCenteredText(ctx, "METERS", {
      cx,
      baseline: gridBottom + 150,
      font: `28px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 8,
    });
  },
};

/* Card four: one session — the meters, the time and the split, the mark.
 * Available only when the dialog was opened from a specific row; it stays
 * in the menu for a hidden rower, who still gets a card of their row — one
 * with blocks for the meters and NO time, since either number would give
 * the other away (owner rule, 2026-09-05).
 *
 * THE SPLIT IS ON IT (owner, 2026-09-16: "when sharing a specific row also
 * include the time per 500 meters on the shareable"), in the time's own
 * type on the time's own line, whole seconds like the best card. A hidden
 * rower keeps the split and loses the time: the split is the one figure of
 * theirs the feed prints (feed/view.ts), and a split without a time or a
 * distance is not the meters by any route. */
const rowtemberRow: ShareCard = {
  id: "rowtember-row",
  label: "This row",
  width: 1080,
  height: 620,
  light: true,
  available: (d) => !!d.row,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    const row = data.row;
    if (!row) return;
    const split = row.meters > 0 && row.seconds > 0 ? `${roundToSeconds(fmtSplit(row.meters, row.seconds))} /500M` : null;

    if (data.masked) {
      // Blocks shrink to fit like the total card's, so a six-figure row
      // cannot run off the edge the way a run of fat cells would.
      const digits = digitCount(row.meters);
      let mSize = 210;
      while (mSize > 110 && blockDigitsWidth(ctx, digits, mSize, fonts) > this.width - 90) mSize -= 6;
      drawBlockDigits(ctx, cx - blockDigitsWidth(ctx, digits, mSize, fonts) / 2, 250, digits, mSize, fonts);
      // The split alone where the time would go — no clock, not even its
      // shape, beside a real split: shape times split is the distance.
      if (split) {
        drawCenteredText(ctx, split, {
          cx,
          baseline: 352,
          font: `72px ${fonts.black}`,
          color: "#ffffff",
          maxWidth: this.width - 120,
        });
      }
    } else {
      drawCenteredText(ctx, row.meters.toLocaleString("en-US"), {
        cx,
        baseline: 250,
        font: `210px ${fonts.black}`,
        color: "#ffffff",
      });
      /* The time earns second billing — solid white and big enough to read
       * from a story, not a caption fading into the backdrop — with the
       * split beside it on the same baseline, condensed to the measure when
       * an hours-long row makes the line long. */
      drawCenteredText(ctx, split ? `${fmtDuration(row.seconds)} · ${split}` : fmtDuration(row.seconds), {
        cx,
        baseline: 352,
        font: `72px ${fonts.black}`,
        color: "#ffffff",
        maxWidth: this.width - 120,
      });
    }

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 490,
      size: 100,
      fontFamily: fonts.black,
      masked: data.masked,
    });
  },
};

/* Card five: the bib — ROWTEMBER, the number, the name, nothing else. This
 * is the "I'm in" card: it auto-opens right after someone claims their
 * number, before they've rowed a meter. The white bib card, its ink frame
 * and pin holes are gone (owner call, 2026-09-05: "it's literally like a
 * bib" — a paper rectangle stuck on a photo); the type sits straight on the
 * photo in white with the board sticker's soft shadow. No @ handle. */
const rowtemberBib: ShareCard = {
  id: "rowtember-bib",
  label: "The bib",
  width: 1080,
  height: 700,
  light: true,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 152,
      size: 62,
      fontFamily: fonts.black,
      masked: data.masked,
    });

    drawCenteredText(ctx, fmtRowerNumber(data.rowerNumber), {
      cx,
      baseline: 455,
      font: `280px ${fonts.black}`,
      color: "#ffffff",
    });

    // The name shrinks to fit — names run to 40 chars.
    const nameLine = data.displayName.toUpperCase();
    let nameSize = 44;
    const tracking = 4;
    const maxW = this.width - 140;
    ctx.font = `${nameSize}px ${fonts.mono}`;
    while (
      nameSize > 22 &&
      ctx.measureText(nameLine).width + tracking * (nameLine.length - 1) > maxW
    ) {
      nameSize -= 2;
      ctx.font = `${nameSize}px ${fonts.mono}`;
    }
    const fittedLine = ellipsize(ctx, nameLine, maxW - tracking * (nameLine.length - 1));
    drawCenteredText(ctx, fittedLine, {
      cx,
      baseline: 566,
      font: `bold ${nameSize}px ${fonts.mono}`,
      color: "#ffffff",
      tracking,
    });
    ctx.restore();
  },
};

/* The profile header, redrawn white-on-transparent: number + name, the
 * meters as big as the card allows, then the total and the gap to 100k in
 * words. The @ handle is gone (owner call, 2026-09-05: just the bib number
 * and the name), so the meters move up and grow into the room it left; the
 * progress bar under them is gone the same day, for being too small to see
 * on a story. */
const rowtemberProfile: ShareCard = {
  id: "rowtember-profile",
  label: "The profile",
  width: 1080,
  height: 700,
  light: true,
  available: (d) => d.division != null && d.longest != null,
  draw(ctx, data, fonts) {
    const M = 70; // side margin
    const contentW = this.width - M * 2;
    const digits = data.digits ?? digitCount(data.meters);

    // Number + name, one line, shrunk to fit.
    const numText = fmtRowerNumber(data.rowerNumber);
    const nameText = ` ${data.displayName.toUpperCase()}`;
    let nameSize = 72;
    ctx.font = `${nameSize}px ${fonts.black}`;
    while (
      nameSize > 34 &&
      ctx.measureText(numText).width + ctx.measureText(nameText).width > contentW
    ) {
      nameSize -= 2;
      ctx.font = `${nameSize}px ${fonts.black}`;
    }
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `${nameSize}px ${fonts.black}`;
    const fittedName = ellipsize(ctx, nameText, contentW - ctx.measureText(numText).width);
    ctx.fillStyle = "#9a9a95";
    ctx.fillText(numText, M, 150);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(fittedName, M + ctx.measureText(numText).width, 150);

    // The total, as big as the card allows (owner call, day 1 — the board
    // tag and the three stat boxes are out; the meters ARE the story).
    // Blocks under a blackout, the same shrink-to-fit.
    let mSize = 220;
    const metersText = data.meters.toLocaleString("en-US");
    const metersW = () => {
      if (data.masked) return blockDigitsWidth(ctx, digits, mSize, fonts);
      ctx.font = `${mSize}px ${fonts.black}`;
      return ctx.measureText(metersText).width;
    };
    while (mSize > 90 && metersW() > contentW) mSize -= 6;
    ctx.fillStyle = "#ffffff";
    if (data.masked) {
      drawBlockDigits(ctx, M, 420, digits, mSize, fonts);
    } else {
      ctx.font = `${mSize}px ${fonts.black}`;
      ctx.fillText(metersText, M, 420);
    }
    ctx.restore();
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `30px ${fonts.mono}`;
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.fillText("M E T E R S", M, 474);
    ctx.restore();

    // The progress-to-100k bar is gone (owner call, 2026-09-05: "remove the
    // bar at the bottom, the progress to 100K — too small to see"). What sat
    // under it keeps the card balanced at the same height: the ink now runs
    // from the name's cap top (~98) to this baseline, so the air under the
    // last line matches the air over the first (~98 either side of a 700-tall
    // card). Pulled higher it left a 140px band hanging off the bottom
    // (review, 2026-09-05); the room the track had reads as space instead.
    const labelY = 596;
    ctx.save();
    ctx.font = `26px ${fonts.mono}`;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.textAlign = "left";
    if (data.masked) {
      const unit = " m";
      const w = drawBlockDigits(ctx, M, labelY, digits, 26, fonts);
      ctx.fillText(unit, M + w, labelY);
      ctx.textAlign = "right";
      ctx.fillText(ELITE_LABEL, this.width - M, labelY);
    } else {
      ctx.fillText(fmtMeters(data.meters), M, labelY);
      ctx.textAlign = "right";
      ctx.fillText(
        data.meters >= 100_000 ? "100K — DONE" : `${fmtMeters(100_000 - data.meters)} TO GO`,
        this.width - M,
        labelY,
      );
    }
    ctx.restore();
  },
};

/* The full row: bib + name, the row's title, its meters, its time and its
 * pace — everything about one session on one sticker (owner call, launch
 * day). Only in the menu when the dialog was opened from a specific row.
 * A hidden rower keeps the card, with blocks for the meters and the time
 * and no pace line at all: a split and a time together are the meters. */
const rowtemberRowFull: ShareCard = {
  id: "rowtember-row-full",
  label: "Row + name",
  width: 1080,
  height: 760,
  light: true,
  available: (d) => !!d.row,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    const row = data.row;
    if (!row) return;

    ctx.save();
    ctx.font = `48px ${fonts.black}`;
    const whoText = ellipsize(
      ctx,
      `${String(data.rowerNumber).padStart(3, "0")} ${data.displayName.toUpperCase()}`,
      this.width - 120,
    );
    ctx.restore();
    drawCenteredText(ctx, whoText, {
      cx,
      baseline: 104,
      font: `48px ${fonts.black}`,
      color: "#ffffff",
    });

    if (row.title) {
      ctx.save();
      ctx.font = `38px ${fonts.mono}`;
      const titleText = ellipsize(ctx, row.title.toUpperCase(), this.width - 140);
      ctx.restore();
      drawCenteredText(ctx, titleText, {
        cx,
        baseline: 172,
        font: `38px ${fonts.mono}`,
        color: "rgba(255,255,255,0.85)",
      });
    }

    if (data.masked) {
      const digits = digitCount(row.meters);
      let mSize = 180;
      while (mSize > 100 && blockDigitsWidth(ctx, digits, mSize, fonts) > this.width - 100) mSize -= 6;
      drawBlockDigits(ctx, cx - blockDigitsWidth(ctx, digits, mSize, fonts) / 2, 390, digits, mSize, fonts);
    } else {
      drawCenteredText(ctx, row.meters.toLocaleString("en-US"), {
        cx,
        baseline: 390,
        font: `180px ${fonts.black}`,
        color: "#ffffff",
        maxWidth: this.width - 100,
      });
    }
    drawCenteredText(ctx, "METERS", {
      cx,
      baseline: 448,
      font: `30px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 9,
    });

    if (data.masked) {
      drawBlockClock(ctx, cx, 528, row.seconds, 46, fonts, { align: "center" });
    } else {
      drawCenteredText(ctx, `${fmtDuration(row.seconds)} · ${fmtSplit(row.meters, row.seconds)} /500M`, {
        cx,
        baseline: 528,
        font: `46px ${fonts.black}`,
        color: "#ffffff",
        maxWidth: this.width - 120,
      });
    }

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 645,
      size: 96,
      fontFamily: fonts.black,
      masked: data.masked,
    });
  },
};

/* The named total: bib number + name + the meters, one sticker (owner call,
 * launch day — the plain total card forced typing the name into the story
 * by hand). No @ handle. Same shrink-to-fit meters+place line as the total
 * card, with the identity line above it. */
const rowtemberNamed: ShareCard = {
  id: "rowtember-named",
  label: "Total + name",
  width: 1080,
  height: 700,
  light: true,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    const top10 = data.rank && data.rank.place <= 10 ? data.rank : null;

    ctx.save();
    ctx.font = `52px ${fonts.black}`;
    const whoText = ellipsize(
      ctx,
      `${String(data.rowerNumber).padStart(3, "0")} ${data.displayName.toUpperCase()}`,
      this.width - 120,
    );
    ctx.restore();
    drawCenteredText(ctx, whoText, {
      cx,
      baseline: 118,
      font: `52px ${fonts.black}`,
      color: "#ffffff",
    });

    // Blocks for the meters under a blackout; the place stays (it is public).
    const metersText = data.meters.toLocaleString("en-US");
    const digits = data.digits ?? digitCount(data.meters);
    const rankText = top10 ? `#${top10.place}` : null;
    const rankSize = 70;
    const gap = 28;
    const maxW = this.width - 90;
    let mSize = 190;
    const metersW = () => {
      if (data.masked) return blockDigitsWidth(ctx, digits, mSize, fonts);
      ctx.font = `${mSize}px ${fonts.black}`;
      return ctx.measureText(metersText).width;
    };
    const lineW = () => {
      let w = metersW();
      if (rankText) {
        ctx.font = `${rankSize}px ${fonts.black}`;
        w += gap + ctx.measureText(rankText).width;
      }
      return w;
    };
    while (mSize > 100 && lineW() > maxW) mSize -= 6;

    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ffffff";
    let x = cx - lineW() / 2;
    if (data.masked) {
      x += drawBlockDigits(ctx, x, 350, digits, mSize, fonts) + gap;
    } else {
      ctx.font = `${mSize}px ${fonts.black}`;
      ctx.fillText(metersText, x, 350);
      x += ctx.measureText(metersText).width + gap;
    }
    if (rankText) {
      ctx.font = `${rankSize}px ${fonts.black}`;
      ctx.fillText(rankText, x, 350);
    }
    ctx.restore();

    drawCenteredText(ctx, "METERS", {
      cx,
      baseline: 414,
      font: `36px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 9,
    });

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 560,
      size: 104,
      fontFamily: fonts.black,
      box: (top10 && medalColor(top10.place)) || undefined,
      masked: data.masked,
    });
  },
};

/* A record time without its tenth, for the best card (owner call,
 * 2026-09-05: "it is only ever going to be seconds, never less than
 * seconds, so that .0 can be removed"). Parses fmtRecordTime's h:mm:ss.t,
 * mm:ss.t and m:ss.t, ROUNDS to the whole second in integer tenths so a
 * float can never shave a digit, and reformats through fmtDuration, which
 * carries properly: 18:51.6 -> 18:52, 59:59.5 -> 1:00:00. Anything else —
 * a meters best ("10,000 m"), a bare "—", a time already in seconds —
 * comes back untouched. */
export function roundToSeconds(value: string): string {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})\.(\d)$/.exec(value.trim());
  if (!m) return value;
  const tenths =
    (m[1] ? Number(m[1]) : 0) * 36_000 + Number(m[2]) * 600 + Number(m[3]) * 10 + Number(m[4]);
  return fmtDuration(Math.floor((tenths + 5) / 10));
}

/* The same rule for a hidden time's silhouette (clockShape with tenths):
 * "##:##.#" -> "##:##", "#:##:##.#" -> "#:##:##". A meters silhouette has
 * no tenth and passes through. The hidden number cannot be rounded, so a
 * carry that would add an hour digit is not reflected — the silhouette
 * keeps the digit count of the seconds it stands in for. */
export function shapeToSeconds(shape: string): string {
  return shape.replace(/^((?:#+:)?#{1,2}:##)\.#$/, "$1");
}

/* One personal best in the total card's idiom: the label as the mono
 * eyebrow, then the number and its place ("18:52 #1") on ONE baseline,
 * centred as a single line, the number shrinking until the pair fits; a
 * podium place paints the mark's box in the medal metal (owner call,
 * 2026-09-05: "the #1 at the end of it, like the Rowtember total card, and
 * the ROWTEMBER mark gold or silver or bronze"). Times lose their tenth
 * (roundToSeconds). Only in the menu when the dialog was opened from a
 * bests card. A hidden rower's best is drawn as its silhouette — ▮▮:▮▮
 * for a pace best, ▮▮,▮▮▮ m for a meters one — with the place kept, since
 * places are public and the number is not. */
const rowtemberBest: ShareCard = {
  id: "rowtember-best",
  label: "This best",
  width: 1080,
  height: 620,
  light: true,
  available: (d) => !!d.best,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    const best = data.best;
    if (!best) return;
    const place = best.place && best.place > 0 ? best.place : null;

    drawCenteredText(ctx, best.label.toUpperCase(), {
      cx,
      baseline: 120,
      font: `36px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 8,
    });

    // The page may have blanked the value and sent only its shape; when
    // the dialog is the rower's own the value is still here and the shape
    // is read off it — after rounding, so the silhouette is the seconds'.
    const valueText = roundToSeconds(best.value);
    const shape = best.shape ? shapeToSeconds(best.shape) : shapeOf(valueText);
    const rankText = place ? `#${place}` : null;
    const rankSize = 64;
    const gap = 26;
    const maxW = this.width - 90;
    let vSize = 170;
    const valueW = () => {
      if (data.masked) return drawBlockShape(ctx, 0, 0, shape, vSize, fonts, { paint: false });
      ctx.font = `${vSize}px ${fonts.black}`;
      return ctx.measureText(valueText).width;
    };
    const lineW = () => {
      let w = valueW();
      if (rankText) {
        ctx.font = `${rankSize}px ${fonts.black}`;
        w += gap + ctx.measureText(rankText).width;
      }
      return w;
    };
    while (vSize > 80 && lineW() > maxW) vSize -= 6;

    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ffffff";
    let x = cx - lineW() / 2;
    if (data.masked) {
      x += drawBlockShape(ctx, x, 320, shape, vSize, fonts) + gap;
    } else {
      ctx.font = `${vSize}px ${fonts.black}`;
      ctx.fillText(valueText, x, 320);
      x += ctx.measureText(valueText).width + gap;
    }
    if (rankText) {
      ctx.font = `${rankSize}px ${fonts.black}`;
      ctx.fillText(rankText, x, 320);
    }
    ctx.restore();

    // The mark moves up and grows a little into the room the old "#N" line
    // left, so the value does not float between the label and the box. It is
    // drawn at the total card's 112px (review, 2026-09-05) so a best and a
    // total posted in the same story wear the same mark. A placed best keeps
    // its medal even for one of the elite; an unplaced one wears their ink.
    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 480,
      size: 112,
      fontFamily: fonts.black,
      box: (place && medalColor(place)) || undefined,
      masked: data.masked,
    });
  },
};

/* The blackout flex: in the menu only while the rower is one of the hidden
 * elite. The mark, white on ink like every mark of theirs, their total as
 * matte ink blocks — the board's own blocks, painted, no halo — and THE
 * ELITE under it. The blocks carry no shadow at all; the label keeps the
 * dark one the type gets. */
const rowtemberElite: ShareCard = {
  id: "rowtember-elite",
  label: "Lights out · mine",
  width: 1080,
  height: 700,
  light: true,
  available: (d) => !!d.masked,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    const digits = data.digits ?? digitCount(data.meters);

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 150,
      size: 84,
      fontFamily: fonts.black,
      masked: data.masked,
    });

    let size = 168;
    const maxW = this.width - 120;
    while (size > 80 && blockDigitsWidth(ctx, digits, size, fonts) > maxW) size -= 6;
    const w = blockDigitsWidth(ctx, digits, size, fonts);
    drawBlockDigits(ctx, cx - w / 2, 440, digits, size, fonts);

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;
    drawCenteredText(ctx, ELITE_LABEL, {
      cx,
      baseline: 600,
      font: `76px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: this.width - 100,
    });
    ctx.restore();
  },
};

/* LIGHTS OUT (owner, 2026-09-21: "I need a shareable for lights out — some
 * with those black bars and a Rowtember lights out sticker, or just lights
 * out in the Rowtember font with the black bars"). The event's own sticker,
 * for anybody: the mark in its ink box, three of the board's own black bars
 * across the middle — the blocks that hide a number while the lights are
 * out — and LIGHTS OUT under them in the house face. No numbers on it and
 * nobody's name, so it is never anybody's to hide. */
const rowtemberLightsOut: ShareCard = {
  id: "rowtember-lights-out",
  label: "Lights out",
  width: 1080,
  height: 700,
  light: true,
  /* Out of every menu (owner, 2026-11-21: "let's remove lights out. Lights
   * out has not been a thing for like 2 months ... remove this shareable").
   * The drawing stays for the day a window opens again. */
  available: () => false,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 140,
      size: 72,
      fontFamily: fonts.black,
      box: INK,
    });

    /* Three bars, the board's own blocks, matte ink. */
    const size = 210;
    const w = blockDigitsWidth(ctx, 3, size, fonts);
    drawBlockDigits(ctx, cx - w / 2, 425, 3, size, fonts);

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;
    drawCenteredText(ctx, "LIGHTS OUT", {
      cx,
      baseline: 600,
      font: `${fitToWidth(ctx, "LIGHTS OUT", fonts.black, this.width - 100, 104)}px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: this.width - 100,
    });
    ctx.restore();
    void data;
  },
};

/* Just the mark. Big, centered, transparent — the sticker of stickers. In
 * a hidden rower's own menu it is their ink one. */
const rowtemberLogo: ShareCard = {
  id: "rowtember-logo",
  label: "The logo",
  width: 1080,
  height: 620,
  light: true,
  draw(ctx, data, fonts) {
    // As big as fits with breathing room; measured the way drawMark measures.
    let size = 150;
    const maxW = this.width - 70;
    for (;;) {
      const boxW = markWidth(size) + size * 0.68;
      if (boxW <= maxW || size <= 60) break;
      size -= 4;
    }
    drawMark(ctx, [{ text: MARK }], {
      cx: this.width / 2,
      cy: this.height / 2,
      size,
      fontFamily: fonts.black,
      masked: data.masked,
    });
  },
};

/* ------------------------------------------------------------- race day */

/* RACE DAY's sticker (owner, 2026-09-11: "just a shareable with the event
 * name and logo" / "There should be a share link on this race day page").
 *
 * ONE CARD, AND IT USED TO BE TWO. The first half of that ask — a card
 * "showing that you've signed up to race" — shipped as I'M RACING / I'M
 * WATCHING: the claim in the biggest type on the sheet, the piece and the
 * day under it, the wave once the rower had been told one. The owner read
 * it on his phone the same evening and took it off: "I do not like the I am
 * racing sticker. I just like the race day sticker. So let us just keep it
 * Rowtember race day, not the I am racing sticker." So the CLAIM card is
 * gone and the BILL is the whole of race day's share deck — which is why
 * everything it needed and the bill does not went with it: ShareData's
 * `mine` block, its `piece` and `stamp`, the `role` and `wave` RaceShare
 * took, and the dialog that popped itself the second somebody opted in.
 *
 * Race day is the site's one MONOCHROME surface — white on black, no water
 * blue anywhere — and every other card in this file is the blue mark on
 * transparent. This one belongs to race day WITHOUT breaking the sticker
 * convention: the ink arrives in exactly one element, the ROWTEMBER mark's
 * box (`box: INK`, the look THE ELITE already wear), and the blue is simply
 * absent everywhere else. No slab. An opaque ground would be the one card in
 * the registry you could not lay over your own photograph, and race day is
 * the most photographable thing the challenge has. */

/* The size at which `text` spans exactly `w`. Canvas advances scale linearly
 * with the font size, so one measurement at 100px answers it — which is why
 * these two need none of the advance-and-kern table raceday/page.tsx carries
 * to reach the same answer server-side. A page has no measuring context; a
 * canvas has one. */
function fitToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  w: number,
  max: number,
): number {
  ctx.save();
  ctx.font = `100px ${family}`;
  const em = ctx.measureText(text).width / 100;
  ctx.restore();
  if (!(em > 0)) return max;
  return Math.max(12, Math.min(max, Math.floor(w / em)));
}

/* Shrink a TRACKED mono line by 2 until it fits, floor 18, then trim it.
 * drawCenteredText honours maxWidth only on its untracked path — the tracked
 * path lays the glyphs out by hand, where the canvas cannot condense them —
 * and every mono line on these two cards is tracked, so the fitting happens
 * out here. The ellipsis is the bib card's own belt-and-braces: a floor is a
 * floor, so a venue line nobody foresaw cannot run off the edge at 18px. */
function fitTrackedLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  size: number,
  tracking: number,
  maxW: number,
  bold = false,
): { size: number; text: string } {
  const weight = bold ? "bold " : "";
  const chars = [...text];
  const span = () =>
    chars.reduce((w, c) => w + ctx.measureText(c).width, 0) + tracking * (chars.length - 1);
  ctx.save();
  let s = size;
  ctx.font = `${weight}${s}px ${family}`;
  while (s > 18 && span() > maxW) {
    s -= 2;
    ctx.font = `${weight}${s}px ${family}`;
  }
  const fitted = ellipsize(ctx, text, maxW - tracking * (chars.length - 1));
  ctx.restore();
  return { size: s, text: fitted };
}

/* The house's mark is an IMAGE, and every other card here paints in one
 * synchronous pass off fonts that are already loaded. So it is loaded the way
 * the fonts are — before the paint, by the caller — and draw only ever reaches
 * for one already decoded.
 *
 * `typeof Image` is checked because this module is imported on the SERVER
 * too: api/row100k/share-event reads CARDS and board/page.tsx reads
 * BOARD_CARD_IDS, and a bare new Image() would take both down.
 *
 * THE ELEMENT IS CACHED, NOT THE OUTCOME, and there is no deadline in here. A
 * deadline living inside the cached promise would be resolved forever once it
 * had won once, so every later paint would resolve instantly and draw the
 * fallback again — a mark that arrived late could never repaint. The wait
 * belongs to the caller (prepareCard): a mark that lands after a paint has
 * gone ahead is picked up by the next one, and the caller that let that paint
 * through is the one that repaints. */
const raceMarkEls = new Map<string, HTMLImageElement>();
const raceMarkWaits = new Map<string, Promise<void>>();

function loadRaceMark(src: string): Promise<void> {
  const waiting = raceMarkWaits.get(src);
  if (waiting) return waiting;
  if (typeof Image === "undefined") {
    const none = Promise.resolve();
    raceMarkWaits.set(src, none);
    return none;
  }
  const img = new Image();
  raceMarkEls.set(src, img);
  const settled = new Promise<void>((resolve) => {
    img.onload = () => resolve();
    // A 404 settles like a finish: the card has a fallback, and nothing in
    // the dialog may hang on a file that is never coming.
    img.onerror = () => resolve();
  });
  img.src = src;
  raceMarkWaits.set(src, settled);
  return settled;
}

/* The mark, but only if it is actually paintable — a half-decoded element
 * must never take the fallback's place and paint nothing. A src nobody has
 * asked for starts loading here too, so a caller that skipped prepare gets
 * the real mark on its NEXT paint instead of the fallback forever. */
function readyRaceMark(mark: { src: string } | null | undefined): HTMLImageElement | null {
  if (!mark) return null;
  const img = raceMarkEls.get(mark.src);
  if (!img) {
    if (typeof Image !== "undefined") void loadRaceMark(mark.src);
    return null;
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/* How long a paint waits on a card's assets before going ahead without them.
 * The mark is a same-origin 27 KB PNG that the race day page has already
 * rendered in its own house block by the time anybody can press SHARE, so in
 * practice this never elapses; it is here so a pathological network costs the
 * picture and never the dialog. */
export const ASSET_WAIT_MS = 2500;

/* Wait for a card's assets, capped — call it immediately before draw, where
 * document.fonts.ready is already awaited. A caller that also wants the late
 * arrival awaits card.prepare directly and repaints when it resolves. */
export function prepareCard(card: ShareCard, data: ShareData, ms = ASSET_WAIT_MS): Promise<void> {
  const pending = card.prepare?.(data);
  if (!pending) return Promise.resolve();
  return Promise.race([pending, new Promise<void>((r) => setTimeout(r, ms))]);
}

const RACE_MARK_RATIO = 1170 / 466;

/* THE HOUSE — the block both cards close on: the venue's own mark, centred,
 * carrying NO label (owner, 2026-09-11: "Remove the house on race day ads" —
 * a credit that has to caption itself is not a credit).
 *
 * The box is reserved off `ratio` and never off naturalHeight, so the card
 * lays out identically whether the PNG has arrived or not and nothing reflows
 * when it does. With no mark ready the gym's NAME goes in the same box on the
 * same baseline, which is what poster/raceday.ts's `host` module does with
 * this same asset — the two surfaces fail the same way. A card that loses the
 * PNG is a complete, correct sticker that has lost a logo; it is never a
 * blank rectangle. Returns the bottom of the block, so the caller can hang
 * the room line off it. */
function drawOneMark(
  ctx: CanvasRenderingContext2D,
  fonts: ShareFonts,
  mark: { src: string; ratio: number; alt: string },
  cx: number,
  top: number,
  width: number,
  boxH: number,
): void {
  const h = width / (mark.ratio > 0 ? mark.ratio : RACE_MARK_RATIO);
  const y = top + (boxH - h) / 2;
  const img = readyRaceMark(mark);
  if (img) {
    ctx.drawImage(img, cx - width / 2, y, width, h);
  } else {
    const name = mark.alt.toUpperCase();
    const size = Math.min(h * 0.62, fitToWidth(ctx, name, fonts.black, width, 200));
    drawCenteredText(ctx, name, {
      cx,
      baseline: y + (h + size * 0.72) / 2,
      font: `${size}px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: width,
    });
  }
}

function drawRaceFoot(
  ctx: CanvasRenderingContext2D,
  fonts: ShareFonts,
  opts: { cx: number; top: number; width: number; race: NonNullable<ShareData["race"]> },
): number {
  const { cx, top, width, race } = opts;
  // No house at all: no block. The room line rides straight under the rule
  // rather than under a hole reserved for nothing.
  if (!race.mark) return top;
  ctx.save();
  // Its own scope: the PNG is keyed white on transparent, so its alpha throws
  // the same halo the type does, and the block stays right called from
  // anywhere.
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;
  /* TWO MARKS SIDE BY SIDE when the room has a sponsor (owner, 2026-09-21:
   * "add their logo to the race day flyer"): the house on the left, the
   * sponsor on the right, each fitted to its own half and centred on one
   * line, so the foot is exactly as tall as the taller of the two. Alone,
   * the house is centred at the full width, as it always was. */
  if (race.sponsor) {
    const each = Math.min(width * 0.86, (width * 2) / 2.3);
    const hA = each / (race.mark.ratio > 0 ? race.mark.ratio : RACE_MARK_RATIO);
    const hB = each / (race.sponsor.ratio > 0 ? race.sponsor.ratio : RACE_MARK_RATIO);
    const boxH = Math.max(hA, hB);
    const gap = 40;
    drawOneMark(ctx, fonts, race.mark, cx - each / 2 - gap / 2, top, each, boxH);
    drawOneMark(ctx, fonts, race.sponsor, cx + each / 2 + gap / 2, top, each, boxH);
    ctx.restore();
    return top + boxH;
  }
  const boxH = width / (race.mark.ratio > 0 ? race.mark.ratio : RACE_MARK_RATIO);
  drawOneMark(ctx, fonts, race.mark, cx, top, width, boxH);
  ctx.restore();
  return top + boxH;
}

/* THE RACE DAY CARD — the bill, and the one the owner kept. An INVITATION
 * rather than a signature: it names the event, the day, the hours and the
 * room, which is what separates it from the logo card, one mark that says
 * only WHO. The logo card is in everyone's picker everywhere; this one rides
 * the race payload — race day's picker only. Since 2026-09-16 a rower's own
 * deck carries the race block too once they have been told a wave, but it
 * arrives flagged waveOnly and this card stays out of it: MY WAVE was the
 * ask, not the event cards in every told racer's picker.
 *
 * IT NO LONGER NAMES THE PRICE. The acting line ran SUN SEP 27 · 6 – 9 PM ·
 * FREE and the owner struck the last cell (2026-09-11: "on the share race
 * day, let us remove free"). The line is built by the page, so it is short
 * by one cell rather than short by a gap — the mono fitter simply sets two
 * things bigger than it set three. FREE still rides the ads, once, in the
 * bracket; see poster/raceday.ts.
 *
 * WHAT IT CANNOT DO YET, said plainly so nobody reads a promise into it: a
 * stranger holding this picture has the day and the address and no route
 * back to the site. There is no URL on it by design, /raceday is noindex and
 * still 404s for everyone but the owner (raceOpenFor), and the page has no
 * openGraph block, so even the link pasted beside it previews as nothing.
 * None of that is this card's to fix, and all of it has to be true before
 * race week or the sticker is a poster for a room nobody can find.
 *
 * No opt-in slab and no URL: the poster studio already makes that ad in nine
 * formats, a sticker over a rower's own photo is not a worse copy of one, and
 * the slab would be the only opaque element in this vocabulary. */
const rowtemberRaceDayBill: ShareCard = {
  id: "rowtember-raceday-bill",
  label: "Race day",
  width: 1080,
  height: 1350,
  light: true,
  available: (d) => !!d.race && !d.race.waveOnly,
  prepare: (d) => Promise.all([d.race?.mark ? loadRaceMark(d.race.mark.src) : Promise.resolve(), d.race?.sponsor ? loadRaceMark(d.race.sponsor.src) : Promise.resolve()]).then(() => undefined),
  draw(ctx, data, fonts) {
    const race = data.race;
    if (!race) return;
    const cx = this.width / 2;
    const M = 60;
    const measure = this.width - M * 2;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 130,
      size: 68,
      fontFamily: fonts.black,
      box: INK,
    });

    /* RACE over DAY, each word fitted to the column on its own — the ad's own
     * masthead, and the step the owner picked out.
     *
     * ONE FACTOR FOR THE WHOLE STACK: fit every word to the measure first,
     * then, only if the stack overruns its zone, multiply ALL the sizes by
     * the same k, so the step between a four-letter word and a three-letter
     * one survives the shrink. Capping each word at its share of the zone
     * instead would hold DAY to about 421px against a flush fit of 435, and
     * the block would stop being flush. */
    const words = race.title.toUpperCase().split(/\s+/).filter(Boolean);
    const lead = 24;
    const zone = 630;
    const stackOf = (ss: number[]) =>
      ss.reduce((h, s) => h + s * 0.72, 0) + lead * Math.max(0, ss.length - 1);
    let sizes = words.map((w) => fitToWidth(ctx, w, fonts.black, measure, 460));
    const stackH = stackOf(sizes);
    if (stackH > zone) {
      const k = zone / stackH;
      sizes = sizes.map((s) => Math.max(12, Math.floor(s * k)));
    }
    // Centred in the zone; a word fitted to the measure is flush either way.
    let baseline = 200 + (zone - stackOf(sizes)) / 2;
    words.forEach((w, i) => {
      baseline += sizes[i] * 0.72;
      drawCenteredText(ctx, w, {
        cx,
        baseline,
        font: `${sizes[i]}px ${fonts.black}`,
        color: "#ffffff",
        maxWidth: measure,
      });
      baseline += lead;
    });

    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.fillRect(M, 846, measure, 3);

    const sub = fitTrackedLine(ctx, race.sub, fonts.mono, 40, 8, measure);
    drawCenteredText(ctx, sub.text, {
      cx,
      baseline: 916,
      font: `${sub.size}px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 8,
    });

    /* THE LINE A STRANGER ACTS ON: when, and how long the doors are open.
     * It is the whole reason this card is a bill and not a bare RACE DAY
     * stamp. It carried the price as a third cell until the owner took it
     * off (2026-09-11). */
    const when = fitTrackedLine(ctx, race.when, fonts.mono, 46, 4, measure, true);
    drawCenteredText(ctx, when.text, {
      cx,
      baseline: 994,
      font: `bold ${when.size}px ${fonts.mono}`,
      color: "#ffffff",
      tracking: 4,
    });

    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillRect(M, 1034, measure, 8);

    const footBottom = drawRaceFoot(ctx, fonts, { cx, top: 1078, width: 420, race });
    const where = fitTrackedLine(ctx, race.where, fonts.mono, 32, 7, measure);
    drawCenteredText(ctx, where.text, {
      cx,
      baseline: footBottom + 47,
      font: `${where.size}px ${fonts.mono}`,
      color: "rgba(255,255,255,0.86)",
      tracking: 7,
    });
    ctx.restore();
  },
};

/* THE SAME DAY WITH THE FACTS TAKEN OFF (owner, 2026-09-12: "Another
 * shareable that just says Rowtember race day, without the extra copy or
 * the Strip Barbell logos on the bottom"). ANOTHER card, not an edit of the
 * bill: the bill stays exactly as it is, for the stranger who needs to know
 * when and where.
 *
 * SO IT IS THE LOGO CARD'S RACE DAY TWIN. "Just the mark" gets one more
 * word, and the two blocks are built the two ways this file already knows:
 * the mark fitted to the column (the logo card's move) over the event's
 * name fitted to the same column (the bill's masthead move). Both flush to
 * one measure, which is what makes it a LOCKUP and not the bill's top third
 * lifted out. The bill stacks RACE over DAY because it is filling a tall
 * portrait column with the biggest type on the sheet; this one is not
 * filling anything, so the name goes on one line, the way you say it.
 *
 * THE INK BOX, NOT THE BLUE ONE. Race day is the site's one monochrome
 * surface and the bill spends its single ink element on the mark's box; a
 * card sitting beside it in the same picker has to wear the same look or
 * the two chips hand back two different events. Which also settles the
 * masked flag: an explicit `box` already beats `masked` inside drawMark, so
 * passing it would be dead — and it would be dead anyway, because the race
 * payload is built off a signup row (RaceShare) and carries no rower, no
 * numbers and no blackout to honour. Nothing on this card is anybody's to
 * hide.
 *
 * EVERYTHING ELSE IS GONE, INCLUDING THE HOUSE. No sub, no when, no where,
 * no venue mark — so no `prepare` either, since the only asset on race day
 * was the gym's PNG and this card never reaches for it. It is type, and type
 * is synchronous once the webfonts have settled.
 *
 * THE NAME IS STILL THE RACE'S OWN (race.title, upper-cased by the page),
 * never the literal "RACE DAY": renaming the event in the console has to
 * move both stickers or the picker offers two names for one day. */
const rowtemberRaceDayName: ShareCard = {
  id: "rowtember-raceday-name",
  label: "Just the name",
  width: 1080,
  /* A WIDE BAND, and not the bill's 4:5. Two blocks flush to one column are
   * 344 tall in the middle of it; a portrait card would wrap that in a field
   * of transparency that a rower still has to drag around a story and still
   * has to scale, and scaling a box that is mostly nothing makes the art
   * small. The height here is the art plus about seven tenths of the mark's
   * own height in air above it and the same below — room for the shadow and
   * the skew, and little else. */
  height: 560,
  light: true,
  // Race day only, like the bill: a waveOnly block unlocks MY WAVE alone.
  available: (d) => !!d.race && !d.race.waveOnly,
  draw(ctx, data, fonts) {
    const race = data.race;
    if (!race) return;
    const cx = this.width / 2;
    const M = 60;
    const measure = this.width - M * 2;

    /* The size whose BOX spans the column, not whose text does: drawMark
     * pads the caps by 0.34 of the size either side, so it is fitToWidth's
     * one measurement at 100px with that padding put back — the logo card's
     * shrink loop, answered instead of iterated. */
    const em = markWidth(100) / 100;
    const markSize = em > 0 ? Math.floor(measure / (em + 0.68)) : 120;
    const markH = markSize * 1.28; // drawMark: caps + its two paddings

    /* "RACE DAY" fits the column at 172 and the cap never bites; it is there
     * for a rename short enough to be set enormous — a four-letter name would
     * want 320 and crowd the card. maxWidth is the other end of the same
     * guard: a long one condenses inside the column instead of running out
     * of it. */
    const title = race.title.toUpperCase();
    const titleSize = fitToWidth(ctx, title, fonts.black, measure, 300);
    const capH = titleSize * 0.72;

    // Off the mark's height rather than the name's, so the pair keeps its
    // spacing if a rename moves the name's size. Wide enough that the skewed
    // box never leans into the caps, tight enough to read as one lockup.
    const gap = Math.round(markH * 0.42);
    const top = (this.height - (markH + gap + capH)) / 2;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;
    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: top + markH / 2,
      size: markSize,
      fontFamily: fonts.black,
      box: INK,
    });
    drawCenteredText(ctx, title, {
      cx,
      baseline: top + markH + gap + capH,
      font: `${titleSize}px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: measure,
    });
    ctx.restore();
  },
};

/* MY WAVE (owner, 2026-09-16: "For race day add a shareable that shows
 * their wave and start time"). The bill's typography — the ink-boxed mark,
 * RACE DAY fitted to the column, the rules — with the rower on it: their
 * number and name, WAVE N as the biggest thing on the sheet, the day and
 * the start time, and the house's mark at the foot.
 *
 * IT EXISTS ONLY FOR A WAVE THE ROWER HAS BEEN TOLD. `race.mine` is set by
 * the pages under one rule (waveShare.ts toldWave / SignupPanel): a racer,
 * still in, with a wave, and the wave note already sent. A wave the grid
 * still holds unsent can move; a PNG in a camera roll cannot. The card
 * reads the flag and prints what it is handed, nothing more.
 *
 * THE DAY comes off the bill's own `when` line — its first cell, "SUN SEP
 * 27", before the middle dot — so this card and the bill can never name
 * two days. No clock is read here. */
const rowtemberRaceDayWave: ShareCard = {
  id: "rowtember-raceday-wave",
  label: "My wave",
  width: 1080,
  height: 1000,
  light: true,
  available: (d) => !!d.race?.mine,
  prepare: (d) => (d.race?.mark ? loadRaceMark(d.race.mark.src) : Promise.resolve()),
  draw(ctx, data, fonts) {
    const race = data.race;
    const mine = race?.mine;
    if (!race || !mine) return;
    const cx = this.width / 2;
    const M = 60;
    const measure = this.width - M * 2;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 100,
      size: 60,
      fontFamily: fonts.black,
      box: INK,
    });

    // The event's name on one line, flush to the column — the name card's
    // move, capped so a short rename cannot crowd the wave under it.
    const title = race.title.toUpperCase();
    const titleSize = fitToWidth(ctx, title, fonts.black, measure, 190);
    drawCenteredText(ctx, title, {
      cx,
      baseline: 176 + titleSize * 0.72,
      font: `${titleSize}px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: measure,
    });

    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.fillRect(M, 330, measure, 3);

    // Who: number and name, the bib card's tracked mono line.
    const who = fitTrackedLine(
      ctx,
      `${fmtRowerNumber(data.rowerNumber)} · ${data.displayName.toUpperCase()}`,
      fonts.mono,
      36,
      4,
      measure,
      true,
    );
    drawCenteredText(ctx, who.text, {
      cx,
      baseline: 392,
      font: `bold ${who.size}px ${fonts.mono}`,
      color: "#ffffff",
      tracking: 4,
    });

    // WAVE N, the biggest thing on the sheet, fitted to the column.
    const wave = `WAVE ${Math.max(1, Math.floor(mine.wave))}`;
    const waveSize = fitToWidth(ctx, wave, fonts.black, measure, 300);
    drawCenteredText(ctx, wave, {
      cx,
      baseline: 440 + waveSize * 0.72,
      font: `${waveSize}px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: measure,
    });

    // The line they act on: the day off the bill, the start off the grid.
    const day = race.when.split("·")[0].trim();
    const when = fitTrackedLine(ctx, `${day} · ${mine.time}`, fonts.mono, 46, 4, measure, true);
    drawCenteredText(ctx, when.text, {
      cx,
      baseline: 690,
      font: `bold ${when.size}px ${fonts.mono}`,
      color: "#ffffff",
      tracking: 4,
    });

    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillRect(M, 730, measure, 8);

    drawRaceFoot(ctx, fonts, { cx, top: 770, width: 420, race });
    ctx.restore();
  },
};

/* The race day page's `only` — the bill, the name on its own, and MY WAVE
 * (which only unlocks for a told wave, so the list may always carry it).
 *
 * WHY IT IS A LIST AND NOT A COUNT: the dialog there opens on a payload
 * built from a RowRaceSignup row, which carries no meters, so the picker
 * must never be free to offer a total card reading 0 METERS. The `only`
 * list and RaceShare's zeroed rower fields ship together, and that
 * guarantee is the reason this exists. It was a list of one from
 * 2026-09-11, when the owner kept the bill and dropped the claim card,
 * until he asked for the stripped one a day later.
 *
 * AND THE SECOND ENTRY BRINGS THE CHIP ROW BACK. ShareDialog hides the
 * picker strip below two cards, so race day's dialog has been the card and
 * the buttons all week; with two it is chips again — RACE DAY and JUST THE
 * NAME. Intended: two cards nobody can choose between is not a deck.
 *
 * THE ORDER HERE IS NOT WHAT DECIDES WHICH OPENS — ShareDialog filters
 * CARDS by this list and takes the first survivor, so the CARDS array
 * decides, and the bill is above the name there. That is the right default:
 * the bill is the picture already printed down the page under the act, and
 * a stranger holding it can act on it. Stripping it back is a choice
 * somebody makes, one chip away. This list is kept in the same order so the
 * two never look like they disagree. */
export const RACE_CARD_IDS = [rowtemberRaceDayBill.id, rowtemberRaceDayName.id, rowtemberRaceDayWave.id];

/* ---------------------------------------------------- the race time cards */

/* A RACER'S TIME, TWO WAYS (owner, 2026-10-01: "a share image per racer
 * in the style of the winners box — the big bold time (whole seconds), the
 * name, the wave, in Archivo Black — with looks the racer picks from").
 * It opened as three — black on white, white on black, black type on
 * transparent — and BLACK ON WHITE CAME OFF the same night (owner, reading
 * the dialog: remove it; white on black is the default, transparent
 * second). Two chips, that order.
 *
 * ONE DRAWING, TWO GROUNDS. The composition is the finished sheet's
 * first-place block laid out on a square: a mono masthead (ROWTEMBER · RACE
 * DAY left, the day right), a thick rule, the time fitted to the measure,
 * the name under it, a hairline, and the split with the one tag the sheet
 * gives the time — PR, or FIRST 5K — in an outlined mono box. WAVE N sat
 * under the name until the owner took it off (2026-10-01). Left aligned
 * and ruled, the way the page is, and not centred the way the stickers
 * above are: this is a RESULT, and a result is a line on a sheet.
 *
 * NO BOX AROUND IT, whatever the place (owner: "no border/box around
 * 2nd/3rd — the current second-place frame style is out"), so the two
 * looks differ only in what the ground is painted: ink under white, or
 * nothing under ink. NO SHADOW on either — the ink one sits on its own
 * ink; the transparent one is ink type meant for a light photograph, and a
 * halo under black type is mud.
 *
 * THE BLOCK IS CENTRED VERTICALLY off its own measured height, so a long
 * name that fits at a smaller size does not leave the sheet bottom-heavy. */
type TimeLook = "ink" | "clear";

function drawRaceTime(ctx: CanvasRenderingContext2D, data: ShareData, fonts: ShareFonts, look: TimeLook, W: number, H: number) {
  const race = data.race;
  const t = race?.time;
  if (!race || !t) return;
  const M = 72;
  const measure = W - M * 2;
  const ink = look === "ink" ? "#ffffff" : INK;
  /* No alpha on the transparent look: a faded ink over a photograph is
   * whatever the photograph is, so the hairline goes solid there and
   * quieter only where the card paints its own ground. */
  const rule = look === "ink" ? "rgba(255,255,255,0.35)" : INK;

  if (look === "ink") {
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, W, H);
  }

  /* Measure first, so the whole block can be centred on the sheet. */
  const timeSize = fitToWidth(ctx, t.time, fonts.black, measure, 360);
  const name = t.name.toUpperCase();
  const nameSize = fitToWidth(ctx, name, fonts.black, measure, 112);
  /* No wave on the card (owner, 2026-10-01: "remove which wave you're in,
   * I don't care which wave, on the sticker"): the time, the name, the
   * split and its tag. */
  const mastSize = 26;
  const footSize = 28;
  const lead = { mast: 34, time: 44, name: 30, hair: 44, foot: 36 };
  const block =
    mastSize * 0.72 + lead.mast + 6 +
    timeSize * 0.72 + lead.time +
    nameSize * 0.72 + lead.name +
    lead.hair + 2 +
    lead.foot + footSize * 0.72;
  let y = Math.max(M, (H - block) / 2);

  ctx.save();
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  /* The masthead: the event left, the day flush right, tracked mono caps. */
  const mastL = `${MARK} · ${race.title.toUpperCase()}`;
  const mastR = t.day.toUpperCase();
  ctx.font = `bold ${mastSize}px ${fonts.mono}`;
  ctx.fillStyle = ink;
  y += mastSize * 0.72;
  drawTrackedLeft(ctx, mastL, M, y, 4);
  const rW = trackedWidth(ctx, mastR, 4);
  drawTrackedLeft(ctx, mastR, W - M - rW, y, 4);
  y += lead.mast;
  ctx.fillStyle = ink;
  ctx.fillRect(M, y, measure, 6);
  y += 6;

  /* The time, the biggest thing on the sheet, flush to the measure. */
  y += lead.time + timeSize * 0.72;
  ctx.font = `${timeSize}px ${fonts.black}`;
  ctx.fillStyle = ink;
  ctx.fillText(t.time, M, y, measure);

  /* The name. */
  y += lead.name + nameSize * 0.72;
  ctx.font = `${nameSize}px ${fonts.black}`;
  ctx.fillText(name, M, y, measure);

  /* The hairline and the foot: the split, and the one tag the sheet gave
   * this time, drawn as the page draws it — mono caps in a 2px box. */
  y += lead.hair;
  ctx.fillStyle = rule;
  ctx.fillRect(M, y, measure, 2);
  y += 2 + lead.foot + footSize * 0.72;
  ctx.font = `bold ${footSize}px ${fonts.mono}`;
  ctx.fillStyle = ink;
  const foot = `${t.split} /500`;
  drawTrackedLeft(ctx, foot, M, y, 4);
  if (t.tag) {
    const tagSize = 22;
    ctx.font = `bold ${tagSize}px ${fonts.mono}`;
    const tw = trackedWidth(ctx, t.tag, 4);
    const padX = 14;
    const boxH = tagSize * 0.72 + 22;
    const x = M + trackedWidth(ctx, foot, 4, `bold ${footSize}px ${fonts.mono}`) + 36;
    const top = y - footSize * 0.72 - (boxH - footSize * 0.72) / 2;
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    ctx.strokeRect(x, top, tw + padX * 2, boxH);
    ctx.font = `bold ${tagSize}px ${fonts.mono}`;
    drawTrackedLeft(ctx, t.tag, x + padX, top + (boxH + tagSize * 0.72) / 2, 4);
  }
  ctx.restore();
}

/* Tracked mono, LEFT aligned, at the current ctx.font and fillStyle — the
 * page's masthead idiom. drawCenteredText only centres. */
function drawTrackedLeft(ctx: CanvasRenderingContext2D, text: string, x: number, baseline: number, tracking: number) {
  let cx = x;
  for (const c of [...text]) {
    ctx.fillText(c, cx, baseline);
    cx += ctx.measureText(c).width + tracking;
  }
}

function trackedWidth(ctx: CanvasRenderingContext2D, text: string, tracking: number, font?: string): number {
  ctx.save();
  if (font) ctx.font = font;
  const chars = [...text];
  const w = chars.reduce((s, c) => s + ctx.measureText(c).width, 0) + tracking * (chars.length - 1);
  ctx.restore();
  return w;
}

const TIME_W = 1080;
const TIME_H = 1080;

/* rowtember-raceday-time-paper (BLACK ON WHITE) stood here and came off
 * (owner, 2026-10-01). The ink one is first in CARDS, so it is the one the
 * dialog opens on. */
const rowtemberRaceTimeInk: ShareCard = {
  id: "rowtember-raceday-time-ink",
  label: "White on black",
  width: TIME_W,
  height: TIME_H,
  light: true,
  available: (d) => !!d.race?.time,
  draw(ctx, data, fonts) {
    drawRaceTime(ctx, data, fonts, "ink", this.width, this.height);
  },
};

/* Ink type on nothing: a PNG with alpha, for a light photograph. The
 * preview stage shows it on paper (light: false). */
const rowtemberRaceTimeClear: ShareCard = {
  id: "rowtember-raceday-time-clear",
  label: "Transparent",
  width: TIME_W,
  height: TIME_H,
  light: false,
  available: (d) => !!d.race?.time,
  draw(ctx, data, fonts) {
    drawRaceTime(ctx, data, fonts, "clear", this.width, this.height);
  },
};

/* The archive picker's `only`: the two looks, nothing else. Same
 * guarantee as RACE_CARD_IDS — the payload is a racer's result and nothing
 * about their month, so no total card may be reachable from it. */
export const RACE_TIME_CARD_IDS = [rowtemberRaceTimeInk.id, rowtemberRaceTimeClear.id];

/* ------------------------------------------------------- community cards */

/* "561k" for a community-scale day; the month can push a single day past a
 * million combined meters, so the label rolls over to "1.2M". */
const kLabel = (m: number): string =>
  m >= 999_500 ? `${(m / 1_000_000).toFixed(1)}M` : `${Math.max(1, Math.round(m / 1000))}k`;

/* Everyone's September so far as the calendar — same compact grid as the
 * personal month card, but the alpha steps scale off the biggest community
 * day (25/50/75%) and the per-day k labels go big enough to read on a
 * story. */
const rowtemberCommunityMonth: ShareCard = {
  id: "rowtember-community-month",
  label: "The month",
  width: 1080,
  height: 1080,
  light: true,
  available: (d) => !!d.community && hasMonth(d),
  draw(ctx, data, fonts) {
    const community = data.community;
    if (!community) return;
    const cx = this.width / 2;
    const mon = monthFor(data);
    const span = spanFor(community.days ?? data.days, mon);

    // Centred as one block, like the personal month card, with room for the
    // extra ROWERS TOGETHER line under the total.
    const markH = 120;
    const totalH = 190;
    const blockH = markH + monthGridHeight(span, mon) + totalH;
    const top = Math.max(40, (this.height - blockH) / 2);

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: top + 50,
      size: 84,
      fontFamily: fonts.black,
    });

    const biggest = Math.max(0, ...Object.values(community.byDay));
    const gridBottom = drawMonthGrid(ctx, fonts, {
      byDay: community.byDay,
      month: mon,
      span,
      top: top + markH,
      width: this.width,
      alphaFor: (m) =>
        m <= 0 || biggest <= 0
          ? 0
          : m < biggest * 0.25
            ? 0.3
            : m < biggest * 0.5
              ? 0.55
              : m < biggest * 0.75
                ? 0.78
                : 1,
      labelFor: kLabel,
      labelSize: 40,
    });

    drawCenteredText(ctx, community.meters.toLocaleString("en-US"), {
      cx,
      baseline: gridBottom + 104,
      font: `96px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: this.width - 120,
    });
    drawCenteredText(ctx, "METERS", {
      cx,
      baseline: gridBottom + 146,
      font: `26px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 8,
    });
    drawCenteredText(ctx, `${community.rowers.toLocaleString("en-US")} ROWERS TOGETHER`, {
      cx,
      baseline: gridBottom + 188,
      font: `28px ${fonts.mono}`,
      color: "rgba(255,255,255,0.9)",
      tracking: 5,
    });
  },
};

/* The total, alone: the mark and everyone's combined meters, nothing else
 * (owner call, day 3 — just the number). Same shrink-to-fit loop as the
 * personal total card; digits only, so it never needs the ellipsis. */
const rowtemberCommunityTotal: ShareCard = {
  id: "rowtember-community-total",
  label: "The total",
  width: 1080,
  height: 620,
  light: true,
  available: (d) => !!d.community,
  draw(ctx, data, fonts) {
    const community = data.community;
    if (!community) return;
    const cx = this.width / 2;

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 130,
      size: 88,
      fontFamily: fonts.black,
    });

    const metersText = community.meters.toLocaleString("en-US");
    const maxW = this.width - 90;
    let mSize = 210;
    ctx.font = `${mSize}px ${fonts.black}`;
    while (mSize > 110 && ctx.measureText(metersText).width > maxW) {
      mSize -= 6;
      ctx.font = `${mSize}px ${fonts.black}`;
    }
    drawCenteredText(ctx, metersText, {
      cx,
      baseline: 440,
      font: `${mSize}px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: maxW,
    });
    drawCenteredText(ctx, "METERS", {
      cx,
      baseline: 508,
      font: `34px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 9,
    });
  },
};

/* The community total, one day wide: everyone's combined meters TODAY, with
 * the day named under the label the way the bar chart names its axis (SEP 6
 * — fmtDay, uppercased, the same mono line the month card spends on ROWERS
 * TOGETHER). A day's number is meaningless without the day on it, and this
 * is the card that goes out at night.
 *
 * Nothing is masked here, ever: the hidden elite's meters are inside this
 * number and nothing on the card says whose, so the aggregate stays the
 * public number it is on the board. Out of the menu until the day has
 * meters in it, and out of it again once the month is over — the day line
 * would keep reading SEP 30 under TODAY otherwise (monthIsRunning). */
const rowtemberCommunityToday: ShareCard = {
  id: "rowtember-community-today",
  label: "Today",
  width: 1080,
  height: 620,
  light: true,
  available: (d) =>
    monthIsRunning() &&
    isThisMonth(d) &&
    !!d.community &&
    metersToday(d.community.byDay, d.community.days ?? d.days, monthFor(d)) > 0,
  draw(ctx, data, fonts) {
    const community = data.community;
    if (!community) return;
    const cx = this.width / 2;
    const key = todayKey(community.byDay, community.days ?? data.days, monthFor(data));
    if (!key) return;
    const meters = Math.max(0, community.byDay[key] ?? 0);
    if (meters <= 0) return;

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 130,
      size: 88,
      fontFamily: fonts.black,
    });

    // Same shrink-to-fit as the community total; digits only, so no ellipsis.
    const metersText = meters.toLocaleString("en-US");
    const maxW = this.width - 90;
    let mSize = 210;
    ctx.font = `${mSize}px ${fonts.black}`;
    while (mSize > 110 && ctx.measureText(metersText).width > maxW) {
      mSize -= 6;
      ctx.font = `${mSize}px ${fonts.black}`;
    }
    // The stack sits a notch higher than the total card's to make room for
    // the date line without crowding the bottom edge.
    drawCenteredText(ctx, metersText, {
      cx,
      baseline: 430,
      font: `${mSize}px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: maxW,
    });
    drawCenteredText(ctx, "METERS TODAY", {
      cx,
      baseline: 498,
      font: `34px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 9,
    });
    drawCenteredText(ctx, fmtDay(key).toUpperCase(), {
      cx,
      baseline: 546,
      font: `28px ${fonts.mono}`,
      color: "rgba(255,255,255,0.9)",
      tracking: 5,
    });
  },
};

/* The community's cumulative line — same vocabulary as the personal curve,
 * but no 100k pace line: at this scale there's no finish to race. */
const rowtemberCommunityCurve: ShareCard = {
  id: "rowtember-community-curve",
  label: "The curve",
  width: 1080,
  height: 1080,
  light: true,
  // Same Sep 1 rule as the personal curve: one point is not a line.
  available: (d) =>
    !!d.community && hasMonth(d) && d.community.daily.length > 0 && spanFor(d.community.days ?? d.days, monthFor(d)) > 1,
  draw(ctx, data, fonts) {
    const community = data.community;
    if (!community || community.daily.length === 0) return;
    const cx = this.width / 2;
    const mon = monthFor(data);

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 120,
      size: 80,
      fontFamily: fonts.black,
    });

    // The frame ends at today (owner call, 2026-09-05).
    const span = spanFor(community.days ?? data.days, mon);
    const pts = community.daily
      .filter((p) => p.day.startsWith(`${mon.key}-`))
      .map((p) => ({ dayNum: Number(p.day.slice(8, 10)), cum: p.cum }))
      .filter((p) => p.dayNum <= span);
    if (pts.length === 0) return;
    if (pts[0].dayNum > 1) pts.unshift({ dayNum: pts[0].dayNum - 1, cum: 0 });
    const total = pts[pts.length - 1].cum;

    const L = 110;
    const R = 1010;
    const T = 240;
    const B = 790;
    const maxV = Math.max(total, 1);
    const x = (dayNum: number) => L + ((dayNum - 1) / Math.max(1, span - 1)) * (R - L);
    const y = (v: number) => B - (v / maxV) * (B - T);

    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(L, B);
    ctx.lineTo(R, B);
    ctx.stroke();
    ctx.font = `24px ${fonts.mono}`;
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillText(`${monthTag(mon)} 1`, L, B + 40);
    ctx.textAlign = "right";
    ctx.fillText(`${monthTag(mon)} ${span}`, R, B + 40);

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 7;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(x(p.dayNum), y(p.cum));
      else ctx.lineTo(x(p.dayNum), y(p.cum));
    });
    ctx.stroke();
    const last = pts[pts.length - 1];
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x(last.dayNum), y(last.cum), 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawCenteredText(ctx, total.toLocaleString("en-US"), {
      cx,
      baseline: 950,
      font: `96px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: this.width - 120,
    });
    drawCenteredText(ctx, "METERS TOGETHER", {
      cx,
      baseline: 1000,
      font: `28px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 7,
    });
  },
};

/* Everyone's September, one white bar per day — rest days keep a faint
 * outline stub so the month's shape stays legible, the biggest day wears
 * its number. */
const rowtemberCommunityDaily: ShareCard = {
  id: "rowtember-community-daily",
  label: "Day by day",
  width: 1080,
  height: 1080,
  light: true,
  available: (d) => !!d.community && hasMonth(d),
  draw(ctx, data, fonts) {
    const community = data.community;
    if (!community) return;
    const cx = this.width / 2;
    const mon = monthFor(data);

    drawMark(ctx, [{ text: MARK }], {
      cx,
      cy: 130,
      size: 88,
      fontFamily: fonts.black,
    });

    // One bar per day elapsed (owner call, 2026-09-05). Early in the month
    // the slots are wide, so the bars are capped rather than turning into
    // slabs.
    const span = spanFor(community.days ?? data.days, mon);
    const vals = Array.from({ length: span }, (_, i) => community.byDay[dayKeyOf(mon, i + 1)] ?? 0);
    const biggest = Math.max(...vals);

    const L = 90;
    const R = 990;
    const T = 300;
    const B = 780;
    const slot = (R - L) / span;
    const barW = Math.min(slot * 0.66, 140);
    const y = (v: number) => B - (biggest > 0 ? (v / biggest) * (B - T) : 0);

    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(L, B);
    ctx.lineTo(R, B);
    ctx.stroke();
    ctx.font = `24px ${fonts.mono}`;
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillText(`${monthTag(mon)} 1`, L, B + 40);
    ctx.textAlign = "right";
    ctx.fillText(`${monthTag(mon)} ${span}`, R, B + 40);

    for (let i = 0; i < span; i++) {
      const x0 = L + i * slot + (slot - barW) / 2;
      const v = vals[i];
      if (v <= 0) {
        // Rest day: a faint stub, not a hole.
        ctx.strokeStyle = "rgba(255,255,255,0.30)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x0 + 1, B - 14, barW - 2, 12);
      } else {
        // Floor at 18px — taller than the rest-day stub, so a short logged
        // day never reads emptier than a rest day (or hides under the axis).
        const h = Math.max(B - y(v), 18);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x0, B - h, barW, h);
      }
    }
    if (biggest > 0) {
      const bx = L + vals.indexOf(biggest) * slot + slot / 2;
      ctx.font = `30px ${fonts.mono}`;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(kLabel(biggest), bx, y(biggest) - 16);
    }
    ctx.restore();

    drawCenteredText(ctx, community.meters.toLocaleString("en-US"), {
      cx,
      baseline: 950,
      font: `96px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: this.width - 120,
    });
    drawCenteredText(ctx, `${community.rowers.toLocaleString("en-US")} ROWERS TOGETHER`, {
      cx,
      baseline: 1000,
      font: `28px ${fonts.mono}`,
      color: "rgba(255,255,255,0.9)",
      tracking: 5,
    });
  },
};

/* ------------------------------------------------------------ hours cards */

/* The stats page's commit-graph as two stickers: one laid out like the page
 * (days down, hours across) and one turned tall (hours down, days across),
 * because a story is portrait and a feed post is not (owner call,
 * 2026-09-05: "we need to be able to share both horizontally and
 * vertically"). Both are 1080 squares and both draw SQUARE cells ("squares,
 * not rectangles — squares like git commits"): the side is whatever fits
 * BOTH axes, so a two-day grid is a short strip of squares in the middle of
 * the card instead of a slab of wide rectangles, and a thirty-day grid is
 * GitHub-graph texture. The block — cells plus their label gutters — is
 * what sits centred. Same alpha ramp on both (25/50/75% of the busiest
 * hour, counted in sessions), same faint outline on an empty hour so the
 * grid keeps its shape. No mark and no caption on either (owner call, day
 * 3, still standing): the grid is the whole sticker. */

const HOURS = 24;
/* One gap on both axes, so the squares stay squares. */
const HOURS_GAP = 6;
/* Breathing room between the block and the card edge. */
const HOURS_PAD = 40;
const HOUR_TICKS = [[0, "12A"], [6, "6A"], [12, "12P"], [18, "6P"]] as const;

/* In the menu once anyone has logged a row: an all-outline grid says nothing. */
const hoursAvailable = (d: ShareData): boolean =>
  !!d.community?.hourGrid && d.community.hourGrid.some((row) => row.some((m) => m > 0));

/* The alpha ramp, bucketed off the busiest hour of the month so far. */
function hourAlpha(grid: number[][]): (m: number) => number {
  const busiest = Math.max(0, ...grid.map((row) => Math.max(...row, 0)));
  return (m) =>
    m <= 0 || busiest <= 0
      ? 0
      : m < busiest * 0.25
        ? 0.3
        : m < busiest * 0.5
          ? 0.55
          : m < busiest * 0.75
            ? 0.78
            : 1;
}

/* The square's side for a cols × rows grid inside availW × availH: the
 * smaller of the width fit and the height fit, floored so every edge lands
 * on a whole pixel. Never below 1, so a stray oversized grid still paints. */
function squareCell(cols: number, rows: number, availW: number, availH: number): number {
  const g = HOURS_GAP;
  const wFit = (availW - (cols - 1) * g) / cols;
  const hFit = (availH - (rows - 1) * g) / rows;
  return Math.max(1, Math.floor(Math.min(wFit, hFit)));
}

/* The page's tick rule (dayTicks: every day while the month is short,
 * 1 · 10 · 20 · today once it is long), thinned so two labels never crowd:
 * walking back from the last day — which always stays — a tick is kept only
 * when it sits at least minGap px from the tick kept after it. Squares make
 * the steps small (a 30px step on Sep 30), so the old fixed 60px rule would
 * have dropped every label but the last on a short month. */
function thinTicks(n: number, step: number, minGap: number): number[] {
  const kept: number[] = [];
  for (const d of [...dayTicks(n)].reverse()) {
    if (kept.length === 0 || (kept[kept.length - 1] - d) * step >= minGap) kept.push(d);
  }
  return kept.reverse();
}

/* One hour: a fill at its alpha, or the faint outline for an empty hour. */
function drawHourCell(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, a: number) {
  if (a === 0) {
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
  } else {
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.fillRect(x, y, cell, cell);
  }
}

/* Like the page: one row per September day so far, 24 hour columns, the
 * quarter-day ticks along the top and the day numbers down the left. The
 * month word is gone (owner call, 2026-09-06: the card never had to say
 * September), so day 1 is a bare 1 like every other day and the gutter is
 * measured off the widest number instead of off SEP 1. */
const rowtemberCommunityHours: ShareCard = {
  id: "rowtember-community-hours",
  label: "The hours",
  width: 1080,
  height: 1080,
  light: true,
  available: hoursAvailable,
  draw(ctx, data, fonts) {
    const grid = data.community?.hourGrid;
    if (!grid || grid.length === 0) return;
    const n = grid.length;
    const alphaFor = hourAlpha(grid);

    // Geometry: the day gutter on the left and the hour ticks above are part
    // of the block, so the block — not just the cells — is what sits centred.
    // The gutter is measured rather than guessed: the type is monospaced, so
    // the widest day label is just the last day, plus its 16px gap.
    ctx.save();
    ctx.font = `24px ${fonts.mono}`;
    const labelW = Math.round(ctx.measureText(String(n)).width) + 16;
    const tickH = 40;
    const gap = HOURS_GAP;
    const cell = squareCell(
      HOURS,
      n,
      this.width - HOURS_PAD * 2 - labelW,
      this.height - HOURS_PAD * 2 - tickH,
    );
    const step = cell + gap;
    const gridW = HOURS * cell + (HOURS - 1) * gap;
    const gridH = n * cell + (n - 1) * gap;
    const left = Math.round((this.width - (labelW + gridW)) / 2) + labelW;
    const top = Math.round((this.height - (tickH + gridH)) / 2) + tickH;

    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    for (const [h, label] of HOUR_TICKS) {
      ctx.fillText(label, left + h * step + cell / 2, top - 14);
    }

    // Day labels, right-aligned in the gutter and centred on their row; a
    // row is never shorter than a line of 24px type, so the thinning only
    // bites if the tick rule ever changes.
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const d of thinTicks(n, step, 30)) {
      ctx.fillText(String(d), left - 16, top + (d - 1) * step + cell / 2 + 1);
    }

    for (let di = 0; di < n; di++) {
      for (let h = 0; h < HOURS; h++) {
        drawHourCell(ctx, left + h * step, top + di * step, cell, alphaFor(grid[di]?.[h] ?? 0));
      }
    }
    ctx.restore();
  },
};

/* Turned tall: the 24 hours run top to bottom, midnight at the top, with
 * their ticks down the left; the days run left to right with bare numbers
 * along the bottom. The month word that used to sit in the corner of the
 * gutter is gone (owner call, 2026-09-06) — the gutter is the hour ticks
 * column, so the corner simply stays empty and no geometry moves. */
const rowtemberCommunityHoursTall: ShareCard = {
  id: "rowtember-community-hours-tall",
  label: "The hours · tall",
  width: 1080,
  height: 1080,
  light: true,
  available: hoursAvailable,
  draw(ctx, data, fonts) {
    const grid = data.community?.hourGrid;
    if (!grid || grid.length === 0) return;
    const n = grid.length;
    const alphaFor = hourAlpha(grid);

    // The gutter is the hour ticks, measured the same way as the wide card:
    // the widest of them plus its 16px gap. The old rounded-up 72 left 13px
    // of slack inside the gutter, which pushed the whole block off centre.
    ctx.save();
    ctx.font = `24px ${fonts.mono}`;
    const labelW = Math.round(ctx.measureText("12A").width) + 16;
    const tickH = 48;
    const gap = HOURS_GAP;
    const cell = squareCell(
      n,
      HOURS,
      this.width - HOURS_PAD * 2 - labelW,
      this.height - HOURS_PAD * 2 - tickH,
    );
    const step = cell + gap;
    const gridW = n * cell + (n - 1) * gap;
    const gridH = HOURS * cell + (HOURS - 1) * gap;
    const left = Math.round((this.width - (labelW + gridW)) / 2) + labelW;
    const top = Math.round((this.height - (gridH + tickH)) / 2);

    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.textBaseline = "middle";
    ctx.textAlign = "right";
    for (const [h, label] of HOUR_TICKS) {
      ctx.fillText(label, left - 16, top + h * step + cell / 2 + 1);
    }

    for (let di = 0; di < n; di++) {
      for (let h = 0; h < HOURS; h++) {
        drawHourCell(ctx, left + di * step, top + h * step, cell, alphaFor(grid[di]?.[h] ?? 0));
      }
    }

    // The bottom row: the day numbers centred under their columns, thinned
    // so a two-digit label never touches the next one.
    ctx.textBaseline = "alphabetic";
    const baseline = top + gridH + 42;
    ctx.textAlign = "center";
    for (const d of thinTicks(n, step, ctx.measureText("30").width + 8)) {
      ctx.fillText(String(d), left + (d - 1) * step + cell / 2, baseline);
    }
    ctx.restore();
  },
};

/* --------------------------------------------------------- board stickers */

/* The standings, ten places to a sticker, in the schedule-list idiom the
 * owner already posts (a bold mono title, a dim section label, then a
 * name-left / value-right list in white mono on whatever photo is
 * underneath). Every line carries a soft shadow so it stays legible on a
 * bright frame — these are the only cards that do, because they are the
 * only ones that are all thin type. One card per page: 1–10, 11–20, … up
 * to BOARD_PAGES; a page with nobody on it never shows in the picker. */
const BOARD_PAGE = 10;
const BOARD_PAGES = 12;

/* THE ELITE in the sticker's own voice: the section line under the title
 * is sentence case ("The board · 11–20"), so the group's name is set the
 * same way rather than shouted mid-sentence. Same words as ELITE_LABEL,
 * and the same words as the elite card's chip. */
const ELITE_SECTION = "Lights out";

/* Blackout, the places half (blackoutRules.ts): a hidden row carries no
 * place at all, so the sticker leaves the place column blank — the name and
 * the meters stay on exactly the grid a ranked row uses, so the ten lines
 * still read as one list. Exported so the rule can be checked without a
 * canvas. */
export function boardPlaceText(row: { unranked?: boolean }, place: number): string {
  return row.unranked ? "" : String(place).padStart(2, "0");
}

/* How many rows of the whole board are hidden — the elite run to twenty
 * (ten a board), which is two stickers of ten, so an all-hidden page has to
 * say which of them it is. */
function hiddenCount(rows: { unranked?: boolean }[]): number {
  return rows.filter((r) => r.unranked).length;
}

/* The name of an all-hidden page: "The elite" when they fit one sticker,
 * "The elite · 1/2" and "· 2/2" when they run past it — a PART number, the
 * way the post pack counts a club welcome that spills over, never a place
 * range: the rows are in pace order, and "1–10" over them would be the
 * ranking the rule takes away. `hidden` is the whole board's count, so
 * page one knows a page two exists. */
function elitePageName(start: number, hidden: number): string {
  const parts = Math.ceil(hidden / BOARD_PAGE);
  if (parts <= 1) return ELITE_SECTION;
  return `${ELITE_SECTION} · ${Math.floor((start - 1) / BOARD_PAGE) + 1}/${parts}`;
}

/* The dim line under the title. A page whose rows are ALL hidden is the
 * elite and says so, with its part when they take two pages. A page that
 * mixes them with real places (11–20 with twelve hidden: two unranked, then
 * 13 to 20) prints no range at all — no range is true of all ten lines, and
 * "11–20" over blank places would be the ranking the rule just took away.
 * Everything else: the places, as before. `hidden` is how many rows the
 * whole board hides; left out, the page counts its own. */
export function boardSectionLabel(
  rows: { unranked?: boolean }[],
  start: number,
  end: number,
  hidden: number = hiddenCount(rows),
): string {
  if (rows.length > 0 && rows.every((r) => r.unranked)) {
    return `The board · ${elitePageName(start, hidden)}`;
  }
  if (rows.some((r) => r.unranked)) return "The board";
  return `The board · ${start}–${end}`;
}

/* The same decision at chip length, for the picker (review, 2026-09-05): a
 * chip reading "1–10" over a sticker that prints no place at all IS a place,
 * and a false one — after the reorder those ten are in pace-then-name
 * order, not places 1 to 10. "The elite" is the chip the elite card already
 * uses, so the picker keeps one vocabulary; two elite pages count themselves
 * so the picker never shows the same chip twice. */
export function boardPageLabel(
  rows: { unranked?: boolean }[],
  start: number,
  end: number,
  hidden: number = hiddenCount(rows),
): string {
  if (rows.length > 0 && rows.every((r) => r.unranked)) return elitePageName(start, hidden);
  if (rows.some((r) => r.unranked)) return "The board";
  return `${start}–${end}`;
}

function boardCard(page: number): ShareCard {
  const start = page * BOARD_PAGE + 1;
  const end = start + BOARD_PAGE - 1;
  const pad = (n: number) => String(n).padStart(2, "0");
  const pageRows = (d: ShareData) =>
    d.community?.standings?.slice(page * BOARD_PAGE, (page + 1) * BOARD_PAGE) ?? [];
  const hiddenRows = (d: ShareData) => hiddenCount(d.community?.standings ?? []);
  return {
    id: `rowtember-board-${pad(start)}-${pad(end)}`,
    label: `${start}–${end}`,
    labelFor: (d) => boardPageLabel(pageRows(d), start, end, hiddenRows(d)),
    width: 1080,
    height: 1080,
    light: true,
    available: (d) => (d.community?.standings?.length ?? 0) > page * BOARD_PAGE,
    draw(ctx, data, fonts) {
      const rows = pageRows(data);
      if (rows.length === 0) return;
      const L = 70;
      const R = this.width - 70;

      ctx.save();
      ctx.textBaseline = "alphabetic";
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 3;

      // Title: "Rowtember · Sep 3" — bold mono, like a date line. The
      // month's name ("October · Oct 3" after September, 2026-09-28).
      ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold 46px ${fonts.mono}`;
      const asOf = data.community?.asOf;
      ctx.fillText(asOf ? `${MONTH_WORD} · ${asOf}` : `${MONTH_WORD} ${MONTH.year}`, L, 118);

      // Section label, dim: which ten places this is — or the elite's
      // name when the page has no places to give.
      ctx.font = `30px ${fonts.mono}`;
      ctx.fillStyle = "rgba(255,255,255,0.62)";
      ctx.fillText(boardSectionLabel(rows, start, end, hiddenRows(data)), L, 196);

      const top = 292;
      const step = 82;
      const size = 42;
      rows.forEach((r, i) => {
        const place = start + i;
        const y = top + i * step;
        // No place, no metal: a hidden row is not on the podium, whatever
        // index it happens to sit at after the reorder.
        const medal = r.unranked ? null : medalColor(place);

        // Meters, right-aligned, measured first so the name can yield to it.
        // A blacked-out row gets blocks where the digits would go: the
        // sticker leaves the site, so it hides exactly what the board hides.
        ctx.font = `${size}px ${fonts.mono}`;
        ctx.textAlign = "right";
        ctx.fillStyle = "#ffffff";
        let metersW: number;
        if (r.masked) {
          const unit = " m";
          ctx.fillText(unit, R, y);
          const unitW = ctx.measureText(unit).width;
          metersW =
            unitW +
            drawBlockDigits(ctx, R - unitW, y, r.digits ?? digitCount(r.meters), size, fonts, {
              align: "right",
            });
        } else {
          const metersText = fmtMeters(r.meters);
          ctx.fillText(metersText, R, y);
          metersW = ctx.measureText(metersText).width;
        }

        // Place number — dim, or the medal colour on the podium. A hidden
        // row draws nothing here and keeps the column, so the names stay on
        // one line down the sticker.
        // (textAlign is set back to left for the name either way — the
        // meters above left it on right.)
        ctx.textAlign = "left";
        const placeText = boardPlaceText(r, place);
        if (placeText) {
          ctx.font = `${size * 0.72}px ${fonts.mono}`;
          ctx.fillStyle = medal ?? "rgba(255,255,255,0.55)";
          ctx.fillText(placeText, L, y);
        }

        // Name, ellipsized into what is left between the number and the meters.
        ctx.font = `${size}px ${fonts.mono}`;
        ctx.fillStyle = "#ffffff";
        const nameX = L + 86;
        const maxW = R - metersW - 36 - nameX;
        ctx.fillText(ellipsize(ctx, r.name, maxW), nameX, y);
      });
      ctx.restore();
    },
  };
}

const boardCards = Array.from({ length: BOARD_PAGES }, (_, i) => boardCard(i));

/* ---------------------------------------------------------- daily stickers */

/* THE DAILY (owner, 2026-11-04, for the video he films straight off the
 * erg: "here's what the leaderboard looks like ... It shouldn't say top 10.
 * It should just be the board"; "stickers for people that submitted meters
 * that day"). The board stickers' idiom exactly — bold mono date line, a
 * dim section line, white mono name-left / meters-right with the soft
 * shadow — on 1080 squares that sit over a phone video. No address, no
 * handle (CLAUDE.md, the sticker rule). Opened from the poster page's
 * DAILY section (posters/DailyStickers.tsx), an admin's. */

/* The list itself, shared by both kinds. `places` false leaves the place
 * column out and starts the names at the margin. */
function drawStickerList(
  ctx: CanvasRenderingContext2D,
  width: number,
  fonts: ShareFonts,
  title: string,
  section: string,
  rows: StickerRow[],
  places: boolean,
): void {
  const L = 70;
  const R = width - 70;
  ctx.save();
  ctx.textBaseline = "alphabetic";
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;

  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 46px ${fonts.mono}`;
  ctx.fillText(ellipsize(ctx, title, R - L), L, 118);

  ctx.font = `30px ${fonts.mono}`;
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  ctx.fillText(ellipsize(ctx, section, R - L), L, 196);

  const top = 292;
  const step = 82;
  const size = 42;
  rows.forEach((r, i) => {
    const y = top + i * step;
    const place = i + 1;

    ctx.font = `${size}px ${fonts.mono}`;
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    let metersW: number;
    if (r.masked) {
      const unit = " m";
      ctx.fillText(unit, R, y);
      const unitW = ctx.measureText(unit).width;
      metersW =
        unitW +
        drawBlockDigits(ctx, R - unitW, y, r.digits ?? digitCount(r.meters), size, fonts, { align: "right" });
    } else {
      const metersText = fmtMeters(r.meters);
      ctx.fillText(metersText, R, y);
      metersW = ctx.measureText(metersText).width;
    }

    ctx.textAlign = "left";
    let nameX = L;
    if (places) {
      const placeText = boardPlaceText(r, place);
      if (placeText) {
        ctx.font = `${size * 0.72}px ${fonts.mono}`;
        ctx.fillStyle = (!r.unranked && medalColor(place)) || "rgba(255,255,255,0.55)";
        ctx.fillText(placeText, L, y);
      }
      nameX = L + 86;
    }
    ctx.font = `${size}px ${fonts.mono}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(ellipsize(ctx, r.name, R - metersW - 36 - nameX), nameX, y);
  });
  ctx.restore();
}

/* THE BOARD, one per division: "November · Nov 3" over "The board · Men",
 * then the ten. Never "top ten" (owner). A place is the row's place on the
 * public board; a hidden row prints none (boardPlaceText), so under lights
 * out the elite stay unranked here as they are everywhere. */
function dailyBoardCard(key: "M" | "F", label: string): ShareCard {
  const board = (d: ShareData) => d.daily?.boards.find((b) => b.key === key);
  return {
    id: `rowtember-daily-board-${key.toLowerCase()}`,
    label: `The board · ${label}`,
    width: 1080,
    height: 1080,
    light: true,
    available: (d) => (board(d)?.rows.length ?? 0) > 0,
    draw(ctx, data, fonts) {
      const b = board(data);
      if (!b || b.rows.length === 0) return;
      const rows = b.rows.slice(0, 10);
      const allHidden = rows.every((r) => r.unranked);
      drawStickerList(
        ctx,
        this.width,
        fonts,
        `${MONTH_WORD} · ${b.asOf}`,
        allHidden ? `The board · ${b.label} · ${ELITE_SECTION}` : `The board · ${b.label}`,
        rows,
        true,
      );
    },
  };
}

/* ROWED TODAY (and yesterday — the morning video has a short today), ten
 * names a page: "Rowed today · 7 rowers · 41,250 m". No places: it is who
 * showed up, not a race. */
const DAY_PAGE = 10;
const DAY_PAGES = 4;
function dailyDayCard(key: "today" | "yesterday", page: number): ShareCard {
  const day = (d: ShareData) => d.daily?.days.find((x) => x.key === key);
  const word = key === "today" ? "Rowed today" : "Rowed yesterday";
  const pages = (d: ShareData) => Math.ceil((day(d)?.rows.length ?? 0) / DAY_PAGE);
  return {
    id: `rowtember-daily-${key}-${page + 1}`,
    label: page === 0 ? word : `${word} · ${page + 1}`,
    labelFor: (d) => (pages(d) > 1 ? `${word} · ${page + 1}/${pages(d)}` : word),
    width: 1080,
    height: 1080,
    light: true,
    available: (d) => (day(d)?.rows.length ?? 0) > page * DAY_PAGE,
    draw(ctx, data, fonts) {
      const x = day(data);
      if (!x) return;
      const rows = x.rows.slice(page * DAY_PAGE, (page + 1) * DAY_PAGE);
      if (rows.length === 0) return;
      const n = x.rows.length;
      const head = `${word} · ${n} ${n === 1 ? "rower" : "rowers"} · ${fmtMeters(x.meters)}`;
      const section = pages(data) > 1 ? `${head} · ${page + 1}/${pages(data)}` : head;
      drawStickerList(ctx, this.width, fonts, `${MONTH_WORD} · ${x.asOf}`, section, rows, false);
    },
  };
}

const dailyCards: ShareCard[] = [
  dailyBoardCard("M", "Men"),
  dailyBoardCard("F", "Women"),
  ...Array.from({ length: DAY_PAGES }, (_, i) => dailyDayCard("today", i)),
  ...Array.from({ length: DAY_PAGES }, (_, i) => dailyDayCard("yesterday", i)),
];

/* THE RECEIPT (owner, 2026-11-22, of the stickers another sports app
 * hands out: "we can copy the, I'm going to call it the receipt type ...
 * where it's like distance dot dot dot dot, and then the distance, and
 * then next line pace dot dot dot, and then the pace"). The row as a till
 * slip: the mark, then a line a figure, the name at the left, the figure at
 * the right and a run of dots between. Meters, pace, time and the day for
 * every row; the monitor's watts and rate when the row came off an erg.
 * Never for a hidden rower: every line of it is a number. */
function receiptLines(row: NonNullable<ShareData["row"]>): [string, string][] {
  const out: [string, string][] = [
    ["METERS", row.meters.toLocaleString("en-US")],
    ["PACE", row.meters > 0 && row.seconds > 0 ? roundToSeconds(fmtSplit(row.meters, row.seconds)) : "-"],
    ["TIME", fmtDuration(row.seconds)],
  ];
  if (row.erg?.watts) out.push(["WATTS", String(Math.round(row.erg.watts))]);
  if (row.erg?.spm) out.push(["STROKES /MIN", String(Math.round(row.erg.spm))]);
  const d = new Date(`${row.day}T12:00:00Z`);
  if (!Number.isNaN(d.getTime())) out.push(["DATE", d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase()]);
  return out;
}
function dottedLine(ctx: CanvasRenderingContext2D, left: string, right: string, x0: number, x1: number, baseline: number, size: number, fonts: ShareFonts) {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  ctx.font = `${size}px ${fonts.mono}`;
  ctx.textAlign = "left";
  ctx.fillText(left, x0, baseline);
  const lw = ctx.measureText(left).width;
  ctx.font = `${size}px ${fonts.black}`;
  ctx.textAlign = "right";
  ctx.fillText(right, x1, baseline);
  const rw = ctx.measureText(right).width;
  /* The dots, as many as fit between the two with air either side. */
  ctx.font = `${size}px ${fonts.mono}`;
  const dot = ctx.measureText(".").width;
  const room = x1 - rw - (x0 + lw) - size * 0.9;
  const n = Math.max(0, Math.floor(room / dot));
  ctx.globalAlpha = 0.6;
  ctx.textAlign = "left";
  ctx.fillText(".".repeat(n), x0 + lw + size * 0.45, baseline);
  ctx.restore();
}
const rowtemberReceipt: ShareCard = {
  id: "rowtember-receipt",
  label: "The receipt",
  width: 1080,
  height: 900,
  light: true,
  available: (d) => !!d.row && !d.masked,
  draw(ctx, data, fonts) {
    const row = data.row;
    if (!row) return;
    drawMark(ctx, [{ text: MARK }], { cx: this.width / 2, cy: 120, size: 96, fontFamily: fonts.black });
    const lines = receiptLines(row);
    const step = Math.min(104, (this.height - 300) / lines.length);
    lines.forEach(([k, v], i) => dottedLine(ctx, k, v, 90, this.width - 90, 300 + i * step, 50, fonts));
  },
};

/* THE RECEIPT, M2D (owner, 2026-11-28, passing on a rower's note on the
 * receipt: "if the dollar amount was added, I'm thinking right below the
 * meters and 'meters 2 dollars' somewhere on it"; "Add this as a
 * shareable"). The receipt line for line, with DOLLARS under METERS — this
 * row's own dollars, the figure the M2D: this row stickers carry
 * (m2d.ts m2dShare row) — and METERS 2 DOLLARS set small at its foot.
 * Offered with the row's M2D stickers (the m2d- prefix the app's M2D strip
 * matches on), so only for a row inside the M2D window, and never for a
 * hidden rower. The plain receipt is unchanged. No address, no cap. */
/* The row's M2D figures: the app's deck sets m2d.row for its one row; the
 * site's dialog carries every row's (m2d.rows) and picks by the shown row. */
function m2dRowOf(d: ShareData): { meters: number; dollars: number } | null {
  if (d.m2d?.row) return d.m2d.row;
  if (!d.row || !d.m2d?.rows) return null;
  return d.m2d.rows[`${d.row.day}|${d.row.meters}`] ?? null;
}

const m2dReceipt: ShareCard = {
  id: "m2d-receipt",
  label: "The receipt, M2D",
  width: 1080,
  height: 1020,
  light: true,
  available: (d) => !!d.row && !d.masked && (m2dRowOf(d)?.meters ?? 0) > 0,
  draw(ctx, data, fonts) {
    const row = data.row;
    const m = m2dRowOf(data);
    if (!row || !m) return;
    drawMark(ctx, [{ text: MARK }], { cx: this.width / 2, cy: 120, size: 96, fontFamily: fonts.black });
    /* No watts and no strokes a minute on this one (owner, 2026-11-29: "I
     * need to drop the watts and strokes"): meters, dollars, pace, time and
     * the day, as the receipt the rower asked after. */
    const lines = receiptLines(row).filter(([k]) => k !== "WATTS" && k !== "STROKES /MIN");
    lines.splice(1, 0, ["DOLLARS", usd(m.dollars)]);
    const step = Math.min(104, (this.height - 450) / (lines.length - 1));
    lines.forEach(([k, v], i) => dottedLine(ctx, k, v, 90, this.width - 90, 300 + i * step, 50, fonts));
    /* The foot sits a clear line under the last figure, whatever the count. */
    drawCenteredText(ctx, "METERS 2 DOLLARS", { cx: this.width / 2, baseline: 300 + (lines.length - 1) * step + 120, font: `40px ${fonts.mono}`, color: "#ffffff", tracking: 10, maxWidth: this.width - 180 });
  },
};

/* THE SPLITS (owner, the same day: "we can definitely replicate the mile
 * splits shareable, because that can just be the ... 500 meter splits").
 * Each 500 m of a row off a connected erg as a bar as long as it was fast,
 * the distance at its left and the time on it, the fastest whole. Only for
 * a row with a recording behind it, and never for a hidden rower. */
const rowtemberSplits: ShareCard = {
  id: "rowtember-splits",
  label: "500 m splits",
  width: 1080,
  height: 1040,
  light: true,
  available: (d) => !!d.row && !d.masked && (d.row.splits?.length ?? 0) >= 2,
  /* Laid out after the splits sticker he sent as a reference (2026-11-22,
   * of the first cut: "the average 1:58 per 500 meters gets a little
   * crowded. Maybe we move that to the bottom ... it just looks a little
   * cluttered"): a plain title at the left, thin bars with the distance
   * before each and its time after it, and only then the average and the
   * mark, under the bars. */
  draw(ctx, data, fonts) {
    const row = data.row;
    const raw = row?.splits ?? [];
    if (!row || raw.length < 2) return;
    /* EACH ONE AS A PACE (owner, 2026-12-13: "If we don't finish a 500 ... we only did like 140
       meters at the end, and so it says we did it in 30 seconds, but that wasn't our split pace. It
       should just show our pace on each one"): a split's time over its own meters, per 500, so a
       short last piece reads at the pace it was rowed. */
    const all = raw.map((s, i) => {
      const len = s.endMeters - (i ? raw[i - 1].endMeters : 0);
      return { endMeters: s.endMeters, seconds: len > 0 ? (s.seconds * 500) / len : s.seconds };
    });
    /* At most twelve bars: a long row is shown by its first eleven and its last. */
    const splits = all.length > 12 ? [...all.slice(0, 11), all[all.length - 1]] : all;
    const fastest = Math.min(...splits.map((s) => s.seconds));
    const slowest = Math.max(...splits.map((s) => s.seconds));
    const clock = (sec: number) => `${Math.floor(sec / 60)}:${(sec - Math.floor(sec / 60) * 60).toFixed(1).padStart(4, "0")}`;
    const x0 = 250;
    const x1 = this.width - 250;
    const rowH = Math.min(62, (this.height - 370) / splits.length);
    const top = 170;
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "alphabetic";
    splits.forEach((s, i) => {
      const y = top + i * rowH + rowH / 2;
      /* Faster is longer: the fastest runs the whole measure, the slowest 55% of it. */
      const share = slowest === fastest ? 1 : 0.55 + (0.45 * (slowest - s.seconds)) / (slowest - fastest);
      ctx.globalAlpha = s.seconds === fastest ? 1 : 0.55;
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(10, rowH * 0.3);
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + (x1 - x0) * share, y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.textBaseline = "middle";
      ctx.font = `${Math.round(rowH * 0.5)}px ${fonts.mono}`;
      ctx.textAlign = "right";
      ctx.fillText(s.endMeters.toLocaleString("en-US"), x0 - 26, y);
      ctx.textAlign = "left";
      ctx.font = `${Math.round(rowH * 0.5)}px ${s.seconds === fastest ? fonts.black : fonts.mono}`;
      ctx.fillText(clock(s.seconds), x1 + 26, y);
    });
    ctx.restore();
    const foot = top + splits.length * rowH;
    /* The row in one line ABOVE the bars, where the title was, and no title
     * (owner, 2026-11-22: "we actually don't need the title 500-meter splits
     * ... let's just put the stat line at the top"). */
    drawCenteredText(ctx, `${row.meters.toLocaleString("en-US")} M · ${fmtDuration(row.seconds)} · AVG ${roundToSeconds(fmtSplit(row.meters, row.seconds))}`, { cx: this.width / 2, baseline: 100, font: `46px ${fonts.black}`, color: "#ffffff", maxWidth: this.width - 160 });
    drawMark(ctx, [{ text: MARK }], { cx: this.width / 2, cy: foot + 110, size: 84, fontFamily: fonts.black });
  },
};

/* THE PACE (owner, 2026-11-22, of the first two: "those two are good ...
 * give me two more"). One figure, as big as the card: the average split,
 * with /500M under it and the meters and the time on one line below. The
 * split is the one number a rower quotes. Every row has one. */
const rowtemberPace: ShareCard = {
  id: "rowtember-pace",
  label: "The pace",
  width: 1080,
  height: 760,
  light: true,
  available: (d) => !!d.row && d.row.meters > 0 && d.row.seconds > 0,
  draw(ctx, data, fonts) {
    const row = data.row;
    if (!row) return;
    const cx = this.width / 2;
    drawCenteredText(ctx, roundToSeconds(fmtSplit(row.meters, row.seconds)), { cx, baseline: 330, font: `330px ${fonts.black}`, color: "#ffffff", maxWidth: this.width - 80 });
    drawCenteredText(ctx, "AVERAGE PACE", { cx, baseline: 410, font: `44px ${fonts.mono}`, color: "#ffffff" });
    /* A hidden rower keeps the split and nothing that gives the meters away. */
    if (!data.masked) drawCenteredText(ctx, `${row.meters.toLocaleString("en-US")} M · ${fmtDuration(row.seconds)}`, { cx, baseline: 500, font: `64px ${fonts.black}`, color: "#ffffff", maxWidth: this.width - 160 });
    drawMark(ctx, [{ text: MARK }], { cx, cy: 640, size: 96, fontFamily: fonts.black, masked: data.masked });
  },
};

/* THE STACK, after one he sent as a reference (2026-11-22): the mark, then
 * each figure under its own small name, centered, one over the other.
 * Meters, pace and time for every row; the watts when it came off an erg. */
const rowtemberStack: ShareCard = {
  id: "rowtember-stack",
  label: "The stack",
  width: 1080,
  height: 1000,
  light: true,
  available: (d) => !!d.row && !d.masked,
  draw(ctx, data, fonts) {
    const row = data.row;
    if (!row) return;
    const cx = this.width / 2;
    drawMark(ctx, [{ text: MARK }], { cx, cy: 110, size: 90, fontFamily: fonts.black });
    const figs: [string, string][] = [
      ["Meters", row.meters.toLocaleString("en-US")],
      ["Pace", roundToSeconds(fmtSplit(row.meters, row.seconds))],
      ["Time", fmtDuration(row.seconds)],
    ];
    if (row.erg?.watts) figs.push(["Watts", String(Math.round(row.erg.watts))]);
    const step = (this.height - 250) / figs.length;
    figs.forEach(([k, v], i) => {
      const y = 280 + i * step;
      drawCenteredText(ctx, k.toUpperCase(), { cx, baseline: y, font: `38px ${fonts.mono}`, color: "#ffffff" });
      drawCenteredText(ctx, v, { cx, baseline: y + 104, font: `104px ${fonts.black}`, color: "#ffffff", maxWidth: this.width - 120 });
    });
  },
};

/* THE TAGS, after another: each figure in its own outlined capsule, set in
 * rows like labels on a parcel, the mark among them filled. */
const rowtemberTags: ShareCard = {
  id: "rowtember-tags",
  label: "The tags",
  width: 1080,
  height: 620,
  light: true,
  available: (d) => !!d.row && !d.masked,
  draw(ctx, data, fonts) {
    const row = data.row;
    if (!row) return;
    const d = new Date(`${row.day}T12:00:00Z`);
    const day = Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase();
    const tags: { text: string; fill?: boolean }[] = [
      { text: MARK, fill: true },
      ...(day ? [{ text: day }] : []),
      { text: `METERS ${row.meters.toLocaleString("en-US")}` },
      { text: `PACE ${roundToSeconds(fmtSplit(row.meters, row.seconds))}` },
      { text: `TIME ${fmtDuration(row.seconds)}` },
      ...(row.erg?.watts ? [{ text: `${Math.round(row.erg.watts)} WATTS` }] : []),
      ...(row.erg?.spm ? [{ text: `${Math.round(row.erg.spm)} STROKES /MIN` }] : []),
    ];
    const size = 46;
    const h = 92;
    const pad = 34;
    const gap = 14;
    ctx.save();
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const font = (t: { fill?: boolean }) => `${size}px ${t.fill ? fonts.black : fonts.mono}`;
    const widthOf = (t: { text: string; fill?: boolean }) => {
      ctx.font = font(t);
      return (t.text === MARK ? markWidth(size) : ctx.measureText(t.text).width) + pad * 2;
    };
    /* Flow the capsules into rows no wider than the card, each row centered. */
    const lines: (typeof tags)[] = [[]];
    let run = 0;
    for (const t of tags) {
      const w = widthOf(t);
      if (run + w > this.width - 120 && lines[lines.length - 1].length) {
        lines.push([]);
        run = 0;
      }
      lines[lines.length - 1].push(t);
      run += w + gap;
    }
    let y = (this.height - (lines.length * (h + gap) - gap)) / 2;
    for (const line of lines) {
      const total = line.reduce((n, t) => n + widthOf(t), 0) + gap * (line.length - 1);
      let x = (this.width - total) / 2;
      for (const t of line) {
        const w = widthOf(t);
        const r = h / 2;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
        ctx.lineTo(x + r, y + h);
        ctx.arc(x + r, y + r, r, Math.PI / 2, (3 * Math.PI) / 2);
        ctx.closePath();
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#ffffff";
        ctx.fillStyle = "#ffffff";
        if (t.fill) ctx.fill();
        else ctx.stroke();
        ctx.font = font(t);
        ctx.fillStyle = t.fill ? INK : "#ffffff";
        /* The filled tag is the mark: the lockup, its caps on the
           capsule's middle. */
        if (t.text === MARK) fillLockup(ctx, x + pad, y + r + size * 0.36, size * 0.72);
        else ctx.fillText(t.text, x + pad, y + r + 2);
        x += w + gap;
      }
      y += h + gap;
    }
    ctx.restore();
  },
};

export const DAILY_CARD_IDS = dailyCards.map((c) => c.id);

export const BOARD_CARD_IDS = boardCards.map((c) => c.id);

/* THE M2D STICKERS (owner, 2026-11-25; 11-26: "I don't like saying for
 * charity ... dollars raised is fine"; later the same day: "the small text
 * that's not bolded is hard to read ... we definitely don't want 3 layers
 * of text, 2 layers of text most ... we definitely need stickers where one
 * has meters first and one has dollars first, or just solo"). At most two
 * lines, both bold: the figure, big, and one line under it; then the mark.
 * Each figure four ways: dollars first, meters first, and each alone. Ids
 * share a prefix so the app's M2D buttons (which match on the start of an
 * id) pick up every version. A hidden rower's own stay out of the menu, as
 * the dollars would give their meters away. No address. */
const usd = (d: number) => `$${d.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const mFig = (m: number) => `${m.toLocaleString("en-US")} M`;
function drawFigure(ctx: CanvasRenderingContext2D, fonts: ShareFonts, W: number, big: string, baseline: number) {
  const maxW = W - 90;
  let size = 220;
  ctx.font = `${size}px ${fonts.black}`;
  while (size > 110 && ctx.measureText(big).width > maxW) {
    size -= 6;
    ctx.font = `${size}px ${fonts.black}`;
  }
  drawCenteredText(ctx, big, { cx: W / 2, baseline, font: `${size}px ${fonts.black}`, color: "#ffffff", maxWidth: maxW });
}
/* The figure, one bold line, the mark. */
function drawDollars(ctx: CanvasRenderingContext2D, fonts: ShareFonts, W: number, big: string, line: string) {
  drawFigure(ctx, fonts, W, big, 250);
  drawCenteredText(ctx, line, { cx: W / 2, baseline: 340, font: `56px ${fonts.black}`, color: "#ffffff", tracking: 2, maxWidth: W - 90 });
  drawMark(ctx, [{ text: MARK }], { cx: W / 2, cy: 480, size: 104, fontFamily: fonts.black });
}
type M2dFigure = {
  id: string;
  label: string;
  pick: (d: ShareData) => { meters: number; dollars: number } | null;
  /* The line under the figure: [under dollars, under meters]. */
  line: (meters: number, dollars: number) => [string, string];
};
function m2dFour(f: M2dFigure): ShareCard[] {
  const make = (id: string, label: string, h: number, draw: (ctx: CanvasRenderingContext2D, fonts: ShareFonts, W: number, x: { meters: number; dollars: number }) => void): ShareCard => ({
    id,
    label,
    width: 1080,
    height: h,
    light: true,
    available: (d) => !!f.pick(d),
    draw(ctx, data, fonts) {
      const x = f.pick(data);
      if (x) draw(ctx, fonts, this.width, x);
    },
  });
  return [
    make(f.id, `${f.label} ($)`, 580, (ctx, fonts, W, x) => drawDollars(ctx, fonts, W, usd(x.dollars), f.line(x.meters, x.dollars)[0])),
    make(`${f.id}-m`, `${f.label} (m)`, 580, (ctx, fonts, W, x) => drawDollars(ctx, fonts, W, mFig(x.meters), f.line(x.meters, x.dollars)[1])),
    /* The figure and a mark under it, no line (owner, 2026-11-26: "I need a
     * sticker that's got the 49 cents with just row underneath it"; then
     * "instead of ROW, can we have it be M2D?"): the M2D mark under it. */
    make(`${f.id}-mark`, `${f.label} ($ + M2D)`, 470, (ctx, fonts, W, x) => {
      drawFigure(ctx, fonts, W, usd(x.dollars), 250);
      drawM2d(ctx, fonts, W / 2, 420, 140);
    }),
    make(`${f.id}-mark-m`, `${f.label} (m + M2D)`, 470, (ctx, fonts, W, x) => {
      drawFigure(ctx, fonts, W, mFig(x.meters), 250);
      drawM2d(ctx, fonts, W / 2, 420, 140);
    }),
    make(`${f.id}-solo`, `${f.label} ($ only)`, 310, (ctx, fonts, W, x) => drawFigure(ctx, fonts, W, usd(x.dollars), 250)),
    make(`${f.id}-solo-m`, `${f.label} (m only)`, 310, (ctx, fonts, W, x) => drawFigure(ctx, fonts, W, mFig(x.meters), 250)),
  ];
}
const m2dRowCards = m2dFour({
  id: "m2d-row",
  label: "M2D: this row",
  pick: (d) => { const r = m2dRowOf(d); return !d.masked && r && r.meters > 0 ? r : null; },
  line: (m, dl) => [`${mFig(m)} ROWED`, `${usd(dl)} RAISED`],
});
/* MY M2D METERS (owner, 2026-11-26: "the total number of meters that I've
 * rowed for M2D"): the meters-first versions of my total. */
const m2dMeCards = m2dFour({
  id: "m2d-me",
  label: "M2D: my total",
  pick: (d) => (!d.masked && d.m2d ? { meters: d.m2d.meters, dollars: d.m2d.dollars } : null),
  line: (m, dl) => [`${mFig(m)} ROWED`, `${usd(dl)} RAISED`],
});
const m2dAllCards = m2dFour({
  id: "m2d-all",
  label: "M2D: everyone",
  pick: (d) => (d.m2d ? { meters: d.m2d.allMeters, dollars: d.m2d.allRaised } : null),
  line: (m, dl) => [`${mFig(m)} TOGETHER`, `${usd(dl)} RAISED`],
});

/* THE M2D MARK (owner, 2026-11-25: "give me definitely one with row M2D. I
 * want one that's just M2D ... I also want these to be shareable in the
 * app"). White on clear, like the dollar stickers. One blue per lockup: the
 * 2 carries it; ROW above it wears its own blue box, as it does
 * everywhere (owner, later: "I want row with the blue background like it
 * normally has") (owner: "there's these two
 * blue items, that 2, and then ... the O ... I don't know how those should
 * look if they're on the same page"). App only, like the dollar stickers. */
const M2D_BLUE = "#1A90D4";
function drawM2d(ctx: CanvasRenderingContext2D, fonts: ShareFonts, cx: number, baseline: number, size: number) {
  ctx.save();
  ctx.font = `${size}px ${fonts.black}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const parts: [string, string][] = [["M", "#ffffff"], ["2", M2D_BLUE], ["D", "#ffffff"]];
  const kern = -size * 0.03;
  const widths = parts.map(([t]) => ctx.measureText(t).width);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + kern * 2) / 2;
  parts.forEach(([t, color], i) => {
    ctx.fillStyle = color;
    ctx.fillText(t, x, baseline);
    x += widths[i] + kern;
  });
  ctx.restore();
}
const m2dMarkCard: ShareCard = {
  id: "m2d-mark",
  label: "M2D",
  width: 1080,
  height: 620,
  light: true,
  available: (d) => !!d.m2d,
  draw(ctx, _data, fonts) {
    drawM2d(ctx, fonts, this.width / 2, 400, 330);
    drawCenteredText(ctx, "METERS TO DOLLARS", { cx: this.width / 2, baseline: 500, font: `44px ${fonts.mono}`, color: "#ffffff", tracking: 10, maxWidth: this.width - 90 });
  },
};
const m2dMarkRowCard: ShareCard = {
  id: "m2d-mark-row",
  label: "ROW M2D",
  width: 1080,
  height: 760,
  light: true,
  available: (d) => !!d.m2d,
  draw(ctx, _data, fonts) {
    drawMark(ctx, [{ text: MARK }], { cx: this.width / 2, cy: 130, size: 120, fontFamily: fonts.black });
    drawM2d(ctx, fonts, this.width / 2, 530, 330);
    drawCenteredText(ctx, "METERS TO DOLLARS", { cx: this.width / 2, baseline: 630, font: `44px ${fonts.mono}`, color: "#ffffff", tracking: 10, maxWidth: this.width - 90 });
  },
};
/* DAY X (owner, 2026-11-26: "I need a day X sticker for meters to
 * dollars"; then "I don't want of 29 and I don't want meters to dollars on
 * there. I just want the M2D day 1"): the M2D mark over the day, nothing
 * else. The row's own day on a row's deck, otherwise today. Only once the
 * window is open: there is no DAY 0. No address. */
/* The site's dialog: the shown row's challenge day, else today's. */
function m2dDayOf(d: ShareData): number {
  const r = d.row && d.m2d?.rows ? d.m2d.rows[`${d.row.day}|${d.row.meters}`] : undefined;
  return r?.day ?? d.m2d?.day ?? 0;
}

const m2dDayCard: ShareCard = {
  id: "m2d-day",
  label: "M2D: day",
  width: 1080,
  height: 600,
  light: true,
  available: (d) => !!m2dDayOf(d),
  draw(ctx, data, fonts) {
    const day = m2dDayOf(data);
    if (!day) return;
    const cx = this.width / 2;
    drawM2d(ctx, fonts, cx, 230, 190);
    drawCenteredText(ctx, `DAY ${day}`, { cx, baseline: 520, font: `250px ${fonts.black}`, color: "#ffffff", maxWidth: this.width - 90 });
  },
};

/* THE BIB, BACK, IN THE APP (owner, 2026-11-26: "we don't have their bib
 * number anymore on a sticker, so we should have like a sticker that shows
 * their name, their bib number, and the row logo"). The old bib
 * (rowtember-bib) stays retired from the site's pickers (rowSettings.ts
 * DEFAULT_CARDS_OFF); this is a new card under a new id, so it is on by
 * default, and it is handed to the app's deck alone (serverCard.ts
 * serverCards) — not in CARDS, so the site's share dialog is unchanged.
 * The ROW mark, the number zero-padded to three, the name, all bold, white
 * on clear with the board sticker's soft shadow. A hidden rower's mark is
 * their ink one, as on every rower card; the number and the name are
 * public. No address, no handle. */
export const rowBibCard: ShareCard = {
  id: "row-bib",
  label: "My bib",
  width: 1080,
  height: 820,
  light: true,
  draw(ctx, data, fonts) {
    const cx = this.width / 2;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;
    drawMark(ctx, [{ text: MARK }], { cx, cy: 140, size: 96, fontFamily: fonts.black, masked: data.masked });
    drawCenteredText(ctx, String(data.rowerNumber).padStart(3, "0"), {
      cx,
      baseline: 560,
      font: `330px ${fonts.black}`,
      color: "#ffffff",
      maxWidth: this.width - 80,
    });
    // The name shrinks to fit — names run to 40 chars.
    const name = data.displayName.toUpperCase();
    const maxW = this.width - 120;
    let size = 76;
    ctx.font = `${size}px ${fonts.black}`;
    while (size > 34 && ctx.measureText(name).width > maxW) {
      size -= 2;
      ctx.font = `${size}px ${fonts.black}`;
    }
    drawCenteredText(ctx, ellipsize(ctx, name, maxW), { cx, baseline: 700, font: `${size}px ${fonts.black}`, color: "#ffffff" });
    ctx.restore();
  },
};

/* MY METERS, ALL TIME (owner, 2026-11-29: "I need shareables for my
 * lifetime meters"): every meter the rower has logged, every month, the
 * total card's stage (1080 x 620: the figure, a word under it, the ROW
 * mark). App only, as the bib is (serverCard.ts serverCards), and set only
 * by the app's deck (data.lifetime). Out of the deck while the rower is
 * masked: all time holds this month's hidden meters. No address, no
 * handle. */
export const rowLifetimeCard: ShareCard = {
  id: "row-lifetime",
  label: "All time",
  width: 1080,
  height: 620,
  light: true,
  available: (d) => !d.masked && !!d.lifetime && d.lifetime.meters > 0,
  draw(ctx, data, fonts) {
    const meters = data.lifetime?.meters ?? 0;
    if (meters <= 0) return;
    const cx = this.width / 2;
    const text = meters.toLocaleString("en-US");
    const maxW = this.width - 90;
    let size = 210;
    ctx.font = `${size}px ${fonts.black}`;
    while (size > 110 && ctx.measureText(text).width > maxW) {
      size -= 6;
      ctx.font = `${size}px ${fonts.black}`;
    }
    drawCenteredText(ctx, text, { cx, baseline: 250, font: `${size}px ${fonts.black}`, color: "#ffffff" });
    drawCenteredText(ctx, "METERS · ALL TIME", {
      cx,
      baseline: 318,
      font: `38px ${fonts.mono}`,
      color: "rgba(255,255,255,0.82)",
      tracking: 9,
    });
    drawMark(ctx, [{ text: MARK }], { cx, cy: 470, size: 112, fontFamily: fonts.black });
  },
};

export const CARDS: ShareCard[] = [
  // M2D (2026-11-25): the dollar stickers first while the Holiday Challenge
  // runs. The app's deck (serverCard.ts) and the rower's own site page
  // (r/[num]/shareData.ts) set data.m2d.
  ...m2dRowCards,
  m2dReceipt,
  m2dDayCard,
  ...m2dMeCards,
  ...m2dAllCards,
  m2dMarkCard,
  m2dMarkRowCard,
  rowtemberRow,
  rowtemberRowFull,
  rowtemberReceipt,
  rowtemberSplits,
  rowtemberPace,
  rowtemberStack,
  rowtemberTags,
  rowtemberBest,
  rowtemberTotal,
  rowtemberToday,
  rowtemberNamed,
  rowtemberProfile,
  // The personal curve card is retired (owner call, 2026-09-05: "the curve
  // shareable can be retired"). The community curve on the stats page stays.
  rowtemberBib,
  rowtemberClub,
  rowtemberMonth,
  rowtemberElite,
  rowtemberLightsOut,
  rowtemberLogo,
  // I'M RACING is retired (owner, 2026-09-11: "I just like the race day
  // sticker"). Race day ships the bill and, since 09-12, the same day with
  // the facts taken off — in that order, because this order is the one the
  // race day dialog opens on.
  rowtemberRaceDayBill,
  rowtemberRaceDayName,
  // MY WAVE (owner, 2026-09-16): a told wave, on race day and on the
  // rower's own deck.
  rowtemberRaceDayWave,
  // A RACER'S TIME, two looks (owner, 2026-10-01), off the archive's SHARE
  // YOUR TIME button. White on black first: it is the default, and the
  // sheet it came off is ink.
  rowtemberRaceTimeInk,
  rowtemberRaceTimeClear,
  rowtemberCommunityMonth,
  rowtemberCommunityTotal,
  rowtemberCommunityToday,
  rowtemberCommunityCurve,
  rowtemberCommunityDaily,
  rowtemberCommunityHours,
  rowtemberCommunityHoursTall,
  ...boardCards,
  ...dailyCards,
];

export function availableCards(data: ShareData): ShareCard[] {
  return CARDS.filter((c) => !c.available || c.available(data));
}

export function cardById(id: string, data: ShareData): ShareCard {
  const pool = availableCards(data);
  return pool.find((c) => c.id === id) ?? pool[0];
}
