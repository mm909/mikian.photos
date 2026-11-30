/* THE ROW WORDMARK (owner, 2026-11-29, of round 2's rounded faces,
 * .claude/arcade-art/wordmark-fonts-2.html: "If I had to pick one today ...
 * I'm picking 3. Yep, I like it. Let's move forward with it ... And deploy
 * it, man. Anywhere where we have ROW or our logo, let's replace that
 * there"). Option 3: ROW in Nunito 800 at +0.06em, the 23% force curve to
 * its left.
 *
 * The letters are Nunito 800's own outlines (OFL), taken off the font file
 * once and kept here as one path, so the word is the same on the page, on a
 * canvas in the browser and on the server's canvas, with no font to load
 * anywhere. The units are the font's: 1000 to the em, the cap height 705.
 * The path sits with the cap top at y 0 and the baseline at y 705; x runs
 * 0 to WORD_W, the word's advance with the spacing after the W taken off
 * (the board's margin-right: -0.06em). The O and the W's points dip about a
 * hundredth of an em past both lines, as round letters do.
 *
 * The app draws the same thing from mobile/src/wordmark.tsx; the two copies
 * of the path are one drawing. */

export const WORD_PATH =
  "M149 714L149 714Q111 714 91 693Q71 672 71 634L71 634L71 79Q71 40 91.5 20Q112 0 150 0L150 0L393 0Q511 0 575 57Q639 114 639 216L639 216Q639 282 610 330Q581 378 526.5 404Q472 430 393 430L393 430L401 413L442 413Q484 413 515.5 433.5Q547 454 570 496L570 496L632 611Q646 636 645 660Q644 684 627 699Q610 714 577 714L577 714Q544 714 523.5 700Q503 686 487 657L487 657L391 480Q376 452 354.5 442Q333 432 302 432L302 432L226 432L226 634Q226 672 206.5 693Q187 714 149 714ZM226 121L226 320L365 320Q427 320 458.5 295Q490 270 490 220L490 220Q490 171 458.5 146Q427 121 365 121L365 121L226 121ZM1154 716L1154 716Q1050 716 971.5 670.5Q893 625 849.5 543Q806 461 806 352L806 352Q806 269 830.5 202.5Q855 136 901 88.5Q947 41 1011.5 15Q1076-11 1154-11L1154-11Q1260-11 1338 34Q1416 79 1459.5 160.5Q1503 242 1503 351L1503 351Q1503 434 1478 501Q1453 568 1407 616Q1361 664 1297 690Q1233 716 1154 716ZM1154 584L1154 584Q1213 584 1254.5 556.5Q1296 529 1318.5 476.5Q1341 424 1341 352L1341 352Q1341 242 1292 181.5Q1243 121 1154 121L1154 121Q1096 121 1054 148Q1012 175 990 227Q968 279 968 352L968 352Q968 461 1017 522.5Q1066 584 1154 584ZM1944 714L1944 714Q1912 714 1892 698.5Q1872 683 1860 651L1860 651L1658 83Q1645 45 1663.5 18Q1682-9 1728-9L1728-9Q1760-9 1777.5 6Q1795 21 1806 53L1806 53L1971 544L1928 544L2102 54Q2114 22 2131.5 6.5Q2149-9 2178-9L2178-9Q2206-9 2223 6.5Q2240 22 2252 55L2252 55L2418 544L2381 544L2549 53Q2559 22 2577 6.5Q2595-9 2626-9L2626-9Q2665-9 2683 18Q2701 45 2687 83L2687 83L2483 652Q2472 683 2453 698.5Q2434 714 2401 714L2401 714Q2369 714 2350 698.5Q2331 683 2319 651L2319 651L2161 204L2185 204L2025 652Q2013 683 1994.5 698.5Q1976 714 1944 714Z";
export const WORD_W = 2732;
export const WORD_CAP = 705;
/* How far past the cap line and the baseline the round letters reach, in
 * the same units: a box this much taller each way holds every point. */
export const WORD_OVER = 12;

/* The mark, as the board drew it beside the word: the 23% curve
 * (mobile/src/logo.tsx LOGO_PATH) in the view box 4 20 94 58. */
export const MARK_PATH = "M12 70C13.28 44.31 20.07 28.57 29.94 28.57C41.31 28.57 59.69 70 90 70";
export const MARK_BOX = { x: 4, y: 20, w: 94, h: 58 };

/* THE LOCKUP, from the board's own sizes. Two settings: the big one (the
 * mark 84 wide beside caps 48 tall, a gap of 15.36: so 1.75, 0.32 of the
 * cap) and the one in a bar (30 beside 13, a gap of 6, the line a touch
 * heavier at 10.5). Caps under 20 take the bar's. Everything is in px off
 * the cap height. */
export function lockup(cap: number) {
  const bar = cap < 20;
  const markW = bar ? (cap * 30) / 13 : cap * 1.75;
  const gap = bar ? (cap * 6) / 13 : cap * 0.32;
  const stroke = bar ? 10.5 : 10;
  const markH = (markW * MARK_BOX.h) / MARK_BOX.w;
  const wordS = cap / WORD_CAP;
  const wordW = WORD_W * wordS;
  const height = Math.max(markH, (WORD_CAP + 2 * WORD_OVER) * wordS);
  return {
    width: markW + gap + wordW,
    height,
    mark: { x: 0, y: (height - markH) / 2, w: markW, h: markH, stroke },
    /* The word's cap top and its scale off the font's units. */
    word: { x: markW + gap, y: (height - cap) / 2, s: wordS, w: wordW },
  };
}

/* The colours the board set it in: on paper the water blue and ink, on ink
 * the lighter blue and cream. */
export const WORDMARK_PAPER = { mark: "#0077B6", word: "#16181b" };
export const WORDMARK_INK = { mark: "#2b9ad6", word: "#f4efe4" };

/* THE WORD ON A CANVAS, the browser's or the server's (@napi-rs/canvas):
 * the path's moves, lines and quadratics replayed, then filled in the
 * context's fillStyle. `x` is the word's left, `baseline` its baseline,
 * `cap` the cap height in px. TrueType outlines: nonzero fills the counters
 * right. */
type Cmd = [string, number[]];
let cmds: Cmd[] | null = null;
function parsed(): Cmd[] {
  if (cmds) return cmds;
  const out: Cmd[] = [];
  const re = /([MLQZ])([^MLQZ]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(WORD_PATH))) {
    const nums = (m[2].match(/-?\d*\.?\d+/g) ?? []).map(Number);
    out.push([m[1], nums]);
  }
  cmds = out;
  return out;
}

type PathCtx = {
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  closePath(): void;
  fill(): void;
};

export function fillWord(ctx: PathCtx, x: number, baseline: number, cap: number): number {
  const s = cap / WORD_CAP;
  const top = baseline - cap;
  const X = (v: number) => x + v * s;
  const Y = (v: number) => top + v * s;
  ctx.beginPath();
  for (const [c, n] of parsed()) {
    if (c === "M") ctx.moveTo(X(n[0]), Y(n[1]));
    else if (c === "L") ctx.lineTo(X(n[0]), Y(n[1]));
    else if (c === "Q") ctx.quadraticCurveTo(X(n[0]), Y(n[1]), X(n[2]), Y(n[3]));
    else ctx.closePath();
  }
  ctx.fill();
  return WORD_W * s;
}

/* The word's width at a cap height, for laying out round it. */
export const wordWidth = (cap: number): number => (WORD_W * cap) / WORD_CAP;

/* THE WHOLE LOCKUP ON A CANVAS: the curve, then ROW (owner, 2026-11-29, of
 * the stickers' stamp drawn as the word alone: "We definitely want our logo
 * there on the shareable ... our logo somewhere there with row"). The
 * board's sizes (lockup above); the curve centred on the caps' middle, as
 * the page sets it. One colour for both, the context's fillStyle: on a stamp the box is the accent already, so the
 * curve cannot be the blue. `x` is the lockup's left, `baseline` the word's
 * baseline, `cap` its cap height in px. Returns the width drawn. */
type StrokeCtx = PathCtx & {
  save(): void;
  restore(): void;
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void;
  stroke(): void;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  fillStyle: unknown;
  strokeStyle: unknown;
};

export function fillLockup(ctx: StrokeCtx, x: number, baseline: number, cap: number): number {
  const l = lockup(cap);
  const s = l.mark.w / MARK_BOX.w;
  const top = baseline - cap / 2 - l.mark.h / 2;
  const X = (v: number) => x + (v - MARK_BOX.x) * s;
  const Y = (v: number) => top + (v - MARK_BOX.y) * s;
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = l.mark.stroke * s;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  /* MARK_PATH's two cubics, replayed. */
  ctx.beginPath();
  ctx.moveTo(X(12), Y(70));
  ctx.bezierCurveTo(X(13.28), Y(44.31), X(20.07), Y(28.57), X(29.94), Y(28.57));
  ctx.bezierCurveTo(X(41.31), Y(28.57), X(59.69), Y(70), X(90), Y(70));
  ctx.stroke();
  ctx.restore();
  fillWord(ctx, x + l.word.x, baseline, cap);
  return l.width;
}

/* The lockup's width at a cap height. */
export const lockupWidth = (cap: number): number => lockup(cap).width;
