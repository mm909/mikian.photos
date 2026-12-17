import { readFileSync } from "node:fs";
import path from "node:path";
import { createCanvas, loadImage, Path2D, type Canvas, type SKRSContext2D } from "@napi-rs/canvas";
import type { TelemetryDoc } from "@/lib/pm5/session";
import { lockup, MARK_BOX, MARK_PATH, WORD_PATH, WORDMARK_INK } from "@/lib/rowWordmark";
import { loadFaces } from "./faces";
import { drawWheel, type PrintRow } from "./printPoster";
import { RACE2, hours, type RaceFormat } from "../raceday2";

/* RACE DAY 2, THE SHAREABLE (owner, 2026-12-10: "the last page here needs
 * to be a shareable ... with this white on black aesthetic ... the Strip
 * Barbell logo ... race day 2 on it"; "the row logo and the Strip Barbell
 * logo ... side by side"; "an iris with race day ... Maybe if it's
 * doubles, there's 2 irises"). After the first round the same day: "just
 * race day 2 opted in, and then singles [or] doubles, and then the names
 * without the graphic"; "Race day 2 on a single line"; "Instead of like
 * I'm in or we're in, it's opted in"; "I can keep the irises, but I want a
 * shareable without them for sure"; "only having first names". The second
 * round: "I think we just do race day 2, singles or doubles, their name,
 * and opted in" (the date is off); "I like the opted in. It needs to be a
 * little bigger"; "I just worry that text is a little too small or a
 * little too thin", so OPTED IN and the names are bold and larger; "a
 * different iris for everyone. They shouldn't look the same", so each
 * name turns its own. Two, both a 1080 x 1920 story, clear (no ground; was black to 12-11):
 *
 *   plain  RACE DAY 2 on one line, OPTED IN under it, the kind, the first
 *          names. The default.
 *   iris   the same words under the iris of a 5,000 (share/printPoster.ts
 *          drawWheel, fed a made-up piece seeded by the rower's name, not
 *          anybody's row), in black and white; a double is two irises
 *          side by side, one for each of them.
 *
 * Both are signed with ROW beside THE STRIP BARBELL, above RACE DAY 2 and
 * close to it (owner, 2026-12-10, of the first cards: "there's a lot of
 * space between my name and where the logos are ... Logos have to go above
 * race day 2, and it just needs to be closer"); CLAUDE.md: a shareable is
 * signed ROW. No address, no handle (CLAUDE.md: "No
 * address on a sticker"). SERVER ONLY. */

/* The third round, the same day: three cards, swiped in this order, the
 * plain one in the middle and showing first ("the main sticker be the
 * current main one ... the one on the right can be the one with the iris.
 * And then on the left should just be the logo or the logos and race day
 * 2"); and the words read as a sentence, the names first ("this person
 * opted in, or these people opted in, and then singles or doubles"):
 *
 *   logos  ROW | THE STRIP BARBELL over RACE DAY 2, and nothing else. */
export type Race2CardStyle = "logos" | "plain" | "iris";
export const RACE2_CARDS: Race2CardStyle[] = ["logos", "plain", "iris"];
export type Race2CardOpts = { style: Race2CardStyle; format: RaceFormat; names: string[]; meters: number };

type Ctx = SKRSContext2D;
const W = 1080;
const H = 1920;
const BLACK = "#000000";
const WHITE = "#F5F5F5";
const BIG = '"Archivo Black"';
const MONO = '"Space Mono"';

/* A made-up 5,000 for the iris to turn, about 480 strokes, its shape drawn
 * from the seed so no two rowers' irises match: how hard the start and how
 * long the sprint, two surges somewhere in the middle, a fade or a build,
 * the stroke's own length and the hump of its force curve. Seeded, so the
 * same name always turns the same iris. */
function raceRow(meters: number, seed: number): PrintRow {
  let a = seed >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (lo: number, hi: number) => lo + (hi - lo) * rnd();
  const start = between(0.05, 0.3);
  const startFall = between(5, 18);
  const sprint = between(0.1, 0.35);
  const sprintFrom = between(0.75, 0.93);
  const tilt = between(-0.12, 0.12);
  const surges = Array.from({ length: 2 }, () => ({ at: between(0.2, 0.75), size: between(-0.12, 0.16), width: between(0.03, 0.1) }));
  const wave = { f: between(2, 9), ph: between(0, 6.28), size: between(0, 0.06) };
  const jitter = between(0.04, 0.16);
  const skew = between(0.6, 1.3);
  const tail = between(1.1, 2.1);
  const reach = between(128, 150);
  const n = Math.round(meters / between(9.6, 11.2));
  const strokes = [];
  const forceCurves = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const s = Math.max(0, u - sprintFrom) / (1 - sprintFrom);
    let push = 0.6 + start * Math.exp(-u * startFall) + sprint * s * s + tilt * (u - 0.5) + wave.size * Math.sin(u * wave.f * 6.28 + wave.ph);
    for (const g of surges) push += g.size * Math.exp(-((u - g.at) ** 2) / (2 * g.width * g.width));
    push += (rnd() - 0.5) * jitter;
    const watts = 220 + 130 * push;
    const pts = Array.from({ length: 24 }, (_, j) => {
      const x = j / 23;
      return Math.max(0, Math.pow(x, skew) * Math.pow(1 - x, tail + rnd() * 0.3) * 1000);
    });
    strokes.push({ n: i + 1, watts, driveLengthCm: reach + push * 14 + rnd() * 6, peakForceTenthsLbf: Math.round((190 + push * 70 + rnd() * 12) * 10), distanceTenths: Math.round(((i + 1) / n) * meters * 10) });
    forceCurves.push({ n: i + 1, points: pts });
  }
  const doc = { strokes, forceCurves } as unknown as TelemetryDoc;
  return { meters, tenths: 0, day: "", doc };
}

/* A name as a seed: the same name, the same iris. */
function seedOf(name: string): number {
  let h = 2166136261;
  for (const ch of name.trim().toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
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

function fitFont(ctx: Ctx, text: string, face: string, size: number, maxW: number, weight = ""): number {
  /* The weight goes before the size: "46px bold ..." is not a font, and the canvas would measure
     with whatever font it had last. */
  ctx.font = `${weight ? `${weight} ` : ""}${size}px ${face}`;
  const w = ctx.measureText(text).width;
  return w > maxW ? Math.floor((size * maxW) / w) : size;
}

function centred(ctx: Ctx, text: string, y: number, face: string, size: number, color: string, maxW = W - 160, spacing = 0, weight = "") {
  /* The tracking takes room too, a space after every letter. */
  const s = fitFont(ctx, text, face, size, maxW - spacing * text.length, weight);
  ctx.font = `${weight ? `${weight} ` : ""}${s}px ${face}`;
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

/* THE MARKS: ROW, a hairline, THE STRIP BARBELL; one line, centred on the
 * sheet, its middle on `mid`. */
async function marks(ctx: Ctx, mid: number) {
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
  ctx.fillStyle = LINE;
  ctx.fillRect(x0 + lw + gap, mid - 52, 2, 104);
  ctx.drawImage(strip, x0 + lw + gap * 2 + 2, mid - sh / 2, sw, sh);
}

/* CUT TO THE STICKER (owner, 2026-12-12: "Why are the ... shareables the size of a story? Let's make
 * them normal sticker shareable size ... cut to the size of the sticker"). Made as the normal stickers
 * are (serverCard.ts renderCardPng), which keep their clear ground in Instagram Edits where the first
 * cut of these came out on white ("We've had this figured out with the normal stickers"): the full
 * 1080 wide, cut top and bottom only to the art and a margin, and laid down with the normal stickers'
 * shadow (black at 55%, blur 16, down 3). */
const MARGIN = 60;
const MIN_H = 620;
function cut(c: Canvas): Buffer {
  const d = c.getContext("2d").getImageData(0, 0, W, H).data;
  let y0 = H, y1 = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (d[(y * W + x) * 4 + 3] > 8) {
        if (y < y0) y0 = y;
        y1 = y;
        break;
      }
  if (y1 < 0) return c.toBuffer("image/png");
  y0 = Math.max(0, y0 - MARGIN);
  y1 = Math.min(H - 1, y1 + MARGIN);
  const h = y1 - y0 + 1;
  /* NO SHORTER THAN THE NORMAL STICKERS (owner, 2026-12-12: OPT IN at 1080x227 still came into
   * Edits on white). Every normal sticker is 1080 by 620 or more and keeps its clear ground there;
   * a short strip does not. The cut is centred in a frame at least MIN_H high. */
  const oh = Math.max(h, MIN_H);
  const out = createCanvas(W, oh);
  const ctx = out.getContext("2d");
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(c, 0, y0, W, h, 0, Math.round((oh - h) / 2), W, h);
  return out.toBuffer("image/png");
}

/* SHOWN BIT BY BIT (owner, 2026-12-12: "a shareable for just the row logo, the row and strip logo
 * together, and then all 3 of them together ... I'm going to show row first, then row and strip
 * barbell, and then all 3"). ROW alone; ROW | THE STRIP BARBELL; the third is the logos card. ROW
 * alone is drawn twice the logos card's size, so the sticker is sharp when it is pulled big. */
async function drawRowCard(ctx: Ctx) {
  const cap = 46 * 2;
  const l = lockup(cap);
  rowLogo(ctx, (W - l.width) / 2, H / 2 - l.height / 2, cap);
}
/* OPT IN, and the night's date and hours (owner, 2026-12-12: "a shareable ... that says opt-in";
 * "another for the date and time"), each alone. */
function drawOptInCard(ctx: Ctx) {
  centred(ctx, "OPT IN", H / 2 + 54, BIG, 150, WHITE, W - 140);
}
function drawDateCard(ctx: Ctx) {
  centred(ctx, RACE2.when.toUpperCase(), H / 2, BIG, 110, WHITE, W - 80);
  centred(ctx, hours().toUpperCase(), H / 2 + 110, MONO, 72, WHITE, W - 80, 8, "bold");
}
async function drawRowStripCard(ctx: Ctx) {
  await marks(ctx, H / 2);
}

const firstNames = (names: string[]) => names.map((n) => n.trim().split(/\s+/)[0] ?? "").filter(Boolean);

function whoLine(o: Race2CardOpts): string {
  const f = firstNames(o.names);
  if (o.format === "double" && f.length === 2) return `${f[0]} & ${f[1]}`.toUpperCase();
  return (f[0] ?? "").toUpperCase();
}

/* The words under the title, from `y` down, read as a sentence: MIKIAN
 * OPTED IN (or MIKIAN & JACOB OPTED IN), then the kind. With no entry to
 * name, OPTED IN alone. Bold and large enough to read on a phone in a
 * story. */
function words(ctx: Ctx, o: Race2CardOpts, y: number) {
  const who = whoLine(o);
  const line = who ? `${who} OPTED IN` : "OPTED IN";
  /* Two names on one line would come out small: the names, then OPTED IN
   * under them, still read as one sentence. */
  ctx.font = `bold 64px ${MONO}`;
  const fits = ctx.measureText(line).width + 8 * line.length <= W - 140;
  if (fits || !who) centred(ctx, line, y, MONO, 64, WHITE, W - 140, 8, "bold");
  else {
    centred(ctx, who, y - 40, MONO, 64, WHITE, W - 140, 8, "bold");
    centred(ctx, "OPTED IN", y + 40, MONO, 64, WHITE, W - 140, 8, "bold");
  }
  centred(ctx, o.format === "double" ? "DOUBLES" : "SINGLES", y + (fits || !who ? 170 : 200), BIG, 120, WHITE);
}

/* ================= LOGOS ================= */
async function drawLogosCard(ctx: Ctx) {
  await marks(ctx, 870);
  centred(ctx, "RACE DAY 2", 1090, BIG, 150, WHITE, W - 140);
}

/* ================= PLAIN ================= */
async function drawPlainCard(ctx: Ctx, o: Race2CardOpts) {
  await marks(ctx, 700);
  centred(ctx, "RACE DAY 2", 920, BIG, 150, WHITE, W - 140);
  ctx.fillStyle = LINE;
  ctx.fillRect(W / 2 - 60, 1000, 120, 2);
  words(ctx, o, 1120);
}

/* ================= IRIS ================= */
async function drawIrisCard(ctx: Ctx, o: Race2CardOpts) {
  await marks(ctx, o.format === "double" ? 390 : 310);
  centred(ctx, "RACE DAY 2", o.format === "double" ? 610 : 530, BIG, 150, WHITE, W - 140);
  const seeds = o.names.length ? o.names.map(seedOf) : [11, 29];
  if (o.format === "double") {
    /* Two rowers, two irises, each their own, meeting at the middle. */
    const k = 0.5;
    ctx.drawImage(iris(W / 2 - 238, 960, k, seeds[0]), 0, 0);
    ctx.drawImage(iris(W / 2 + 238, 960, k, seeds[1] ?? seeds[0] + 1), 0, 0);
    words(ctx, o, 1350);
  } else {
    ctx.drawImage(iris(W / 2, 940, 0.66, seeds[0]), 0, 0);
    words(ctx, o, 1400);
  }
}

export async function renderRace2Card(o: Race2CardOpts): Promise<Buffer> {
  loadFaces();
  const c = createCanvas(W, H);
  const ctx = c.getContext("2d");
  /* CLEAR, NOT BLACK (owner, 2026-12-11: "we need to have a transparent background for the
     shareables"): the white words lie on whatever the story is over. */
  if (o.style === "iris") await drawIrisCard(ctx, o);
  else if (o.style === "logos") await drawLogosCard(ctx);
  else await drawPlainCard(ctx, o);
  return cut(c);
}

/* The rower's own iris alone, square on black, for the page that shows
 * their entry (owner, 2026-12-10: "On the right, maybe we should put an
 * iris there"). */
export function renderRace2Iris(name: string): Buffer {
  const big = iris(W / 2, H / 2, 0.5, name.trim() ? seedOf(name) : 11);
  /* The square around what was drawn, whatever the wheel's own margins. */
  const d = big.getContext("2d").getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (d[(y * W + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  const side = Math.max(x1 - x0, y1 - y0) + 24;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const out = 480;
  const c = createCanvas(out, out);
  const ctx = c.getContext("2d");
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 0, out, out);
  ctx.drawImage(big, cx - side / 2, cy - side / 2, side, side, 0, 0, out, out);
  return c.toBuffer("image/png");
}

/* ================= THE BOARD'S CARDS =================
 * Owner, 2026-12-11: "I'm going to need some for number of spots left for singles and doubles. I
 * can imagine using that for reels. And I'll also want one for the board ... showing spots filled
 * up as boxes ... 60 total slots, but 20 of them are going to be solos and 40 of them are going to
 * be doubles ... Maybe shows some urgency to sign up. And I also want just a list, like ... a
 * roster." Three stories, black, signed ROW and THE STRIP BARBELL as the entry cards are, no
 * address:
 *
 *   left    RACE DAY 2, then the places left in each kind, large.
 *   seats   the 60 seats as boxes, the taken ones filled: 20 singles, 40 doubles (a team's two
 *           side by side), and how many are taken.
 *   roster  the names who are in, singles then doubles.
 *   logos   ROW | THE STRIP BARBELL over RACE DAY 2 and nothing else, the entry cards' own logos
 *           card (owner, 2026-12-11: "give me a shareable that's just row, the strip barbell, race
 *           day 2, like just that top section"). First, as it is among the entry cards.
 *   singles, doubles   the places left in ONE kind, each its own card (owner, 2026-12-11: "the 20
 *           spots left for singles and doubles should be separate"). They replace `left` in the
 *           list; `left`, both on one card, still draws for an app that asks for it by name.
 * The board's cards are the owner's alone (owner, 2026-12-11: "I only want those to be available
 * to me ... let's not have those be shared to everyone else"): the route answers an admin only. */
export type Race2BoardStyle = "row" | "rowstrip" | "logos" | "optin" | "date" | "left" | "singles" | "doubles" | "seats" | "seatsleft" | "roster";
export const RACE2_BOARD_CARDS: Race2BoardStyle[] = ["row", "rowstrip", "logos", "optin", "date", "seatsleft", "singles", "doubles", "seats", "roster"];
export type Race2BoardOpts = {
  style: Race2BoardStyle;
  singles: string[];
  doubles: [string, string][];
  places: Record<RaceFormat, number>;
};

const GREY = "#8C8C8C";
const LINE = "rgba(245,245,245,0.55)";

function leftOf(o: Race2BoardOpts, f: RaceFormat): number {
  const taken = f === "double" ? o.doubles.length : o.singles.length;
  return Math.max(0, o.places[f] - taken);
}

async function drawLeftCard(ctx: Ctx, o: Race2BoardOpts) {
  await marks(ctx, 380);
  centred(ctx, "RACE DAY 2", 600, BIG, 150, WHITE, W - 140);
  centred(ctx, "PLACES LEFT", 720, MONO, 48, GREY, W - 140, 8, "bold");
  const block = (f: RaceFormat, top: number) => {
    const n = leftOf(o, f);
    centred(ctx, n > 0 ? String(n) : "FULL", top + 300, BIG, n > 0 ? 340 : 220, WHITE, W - 140);
    centred(ctx, `OF ${o.places[f]} ${f === "double" ? "DOUBLES" : "SINGLES"}`, top + 400, MONO, 46, WHITE, W - 140, 6, "bold");
  };
  block("single", 760);
  ctx.fillStyle = LINE;
  ctx.fillRect(W / 2 - 60, 1250, 120, 2);
  block("double", 1270);
}

/* One kind's places left, alone and large. */
async function drawLeftOneCard(ctx: Ctx, o: Race2BoardOpts, f: RaceFormat) {
  await marks(ctx, 420);
  centred(ctx, "RACE DAY 2", 640, BIG, 150, WHITE, W - 140);
  centred(ctx, f === "double" ? "DOUBLES" : "SINGLES", 790, MONO, 60, GREY, W - 140, 10, "bold");
  const n = leftOf(o, f);
  centred(ctx, n > 0 ? String(n) : "FULL", 1240, BIG, n > 0 ? 460 : 260, WHITE, W - 140);
  centred(ctx, n > 0 ? `OF ${o.places[f]} PLACES LEFT` : `ALL ${o.places[f]} PLACES TAKEN`, 1380, MONO, 50, WHITE, W - 140, 6, "bold");
}

/* One box, `s` on a side, filled white when taken, a white outline when open. */
function box(ctx: Ctx, x: number, y: number, s: number, taken: boolean) {
  if (taken) {
    ctx.fillStyle = WHITE;
    ctx.fillRect(x, y, s, s);
  } else {
    ctx.strokeStyle = "rgba(245,245,245,0.6)";
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
  }
}

async function drawSeatsCard(ctx: Ctx, o: Race2BoardOpts) {
  await marks(ctx, 330);
  centred(ctx, "RACE DAY 2", 540, BIG, 150, WHITE, W - 140);
  const seatsAll = o.places.single + o.places.double * 2;
  const taken = Math.min(o.singles.length, o.places.single) + Math.min(o.doubles.length, o.places.double) * 2;
  centred(ctx, `${taken} OF ${seatsAll} TAKEN`, 650, MONO, 52, WHITE, W - 140, 8, "bold");
  const s = 72;
  const g = 18;
  const cols = 10;
  const gridW = cols * s + (cols - 1) * g;
  const x0 = (W - gridW) / 2;
  /* Singles: one box a place, ten to a row. */
  let y = 820;
  ctx.font = `bold 34px ${MONO}`;
  ctx.fillStyle = GREY;
  ctx.textAlign = "left";
  (ctx as unknown as { letterSpacing: string }).letterSpacing = "5px";
  ctx.fillText(`SINGLES · ${leftOf(o, "single")} LEFT`, x0, y);
  (ctx as unknown as { letterSpacing: string }).letterSpacing = "0px";
  y += 30;
  for (let i = 0; i < o.places.single; i++) box(ctx, x0 + (i % cols) * (s + g), y + Math.floor(i / cols) * (s + g), s, i < o.singles.length);
  y += Math.ceil(o.places.single / cols) * (s + g) + 90;
  /* Doubles: a team is two boxes touching, five teams to a row. */
  ctx.font = `bold 34px ${MONO}`;
  ctx.fillStyle = GREY;
  (ctx as unknown as { letterSpacing: string }).letterSpacing = "5px";
  ctx.fillText(`DOUBLES · ${leftOf(o, "double")} LEFT`, x0, y);
  (ctx as unknown as { letterSpacing: string }).letterSpacing = "0px";
  y += 30;
  const teamW = 2 * s + 4;
  const tg = (gridW - 5 * teamW) / 4;
  for (let i = 0; i < o.places.double; i++) {
    const tx = x0 + (i % 5) * (teamW + tg);
    const ty = y + Math.floor(i / 5) * (s + g);
    box(ctx, tx, ty, s, i < o.doubles.length);
    box(ctx, tx + s + 4, ty, s, i < o.doubles.length);
  }
}

/* SEATS LEFT, THE BOARD AS THE APP DRAWS IT (owner, 2026-12-17, a picture of the board's top: "Can I
 * get a shareable with this info"): the marks and RACE DAY 2; the two kinds' places left, each in a
 * box; how many of the sixty are taken; the seats, a filled box a taken one. No address on it. */
async function drawSeatsLeftCard(ctx: Ctx, o: Race2BoardOpts) {
  await marks(ctx, 300);
  centred(ctx, "RACE DAY 2", 510, BIG, 150, WHITE, W - 140);
  const x0 = 70;
  const inner = W - 140;
  const track = (v: string) => ((ctx as unknown as { letterSpacing: string }).letterSpacing = v);
  /* The two kinds, side by side. */
  const bw = (inner - 30) / 2;
  const bt = 580;
  const bh = 300;
  (["single", "double"] as RaceFormat[]).forEach((f, i) => {
    const bx = x0 + i * (bw + 30);
    ctx.beginPath();
    ctx.roundRect(bx, bt, bw, bh, 34);
    ctx.fillStyle = "#101010";
    ctx.fill();
    ctx.strokeStyle = "rgba(245,245,245,0.14)";
    ctx.lineWidth = 3;
    ctx.stroke();
    const n = leftOf(o, f);
    ctx.textAlign = "left";
    ctx.fillStyle = WHITE;
    ctx.font = `${n > 0 ? 170 : 110}px ${BIG}`;
    ctx.fillText(n > 0 ? String(n) : "FULL", bx + 44, bt + (n > 0 ? 190 : 170));
    ctx.font = `bold 26px ${MONO}`;
    ctx.fillStyle = GREY;
    track("4px");
    ctx.fillText(n > 0 ? `OF ${o.places[f]} ${f === "double" ? "DOUBLES" : "SINGLES"} LEFT` : `ALL ${o.places[f]} TAKEN`, bx + 44, bt + 254);
    track("0px");
  });
  /* How many of the sixty. */
  const seatsAll = o.places.single + o.places.double * 2;
  const taken = Math.min(o.singles.length, o.places.single) + Math.min(o.doubles.length, o.places.double) * 2;
  ctx.textAlign = "left";
  ctx.fillStyle = WHITE;
  ctx.font = `bold 38px ${MONO}`;
  track("6px");
  const s = 76;
  const g = 18;
  const gridW = 10 * s + 9 * g;
  const gx = x0 + (inner - gridW) / 2;
  ctx.fillText(`${taken} OF ${seatsAll} SEATS TAKEN`, gx, 990);
  track("0px");
  const seat = (x: number, y: number, on: boolean) => {
    ctx.beginPath();
    ctx.roundRect(on ? x : x + 2, on ? y : y + 2, on ? s : s - 4, on ? s : s - 4, 16);
    if (on) {
      ctx.fillStyle = WHITE;
      ctx.fill();
    } else {
      ctx.strokeStyle = "rgba(245,245,245,0.45)";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  };
  const head = (t: string, y: number) => {
    ctx.font = `bold 30px ${MONO}`;
    ctx.fillStyle = GREY;
    track("5px");
    ctx.fillText(t, gx, y);
    track("0px");
  };
  let y = 1080;
  head("SINGLES", y);
  y += 28;
  for (let i = 0; i < o.places.single; i++) seat(gx + (i % 10) * (s + g), y + Math.floor(i / 10) * (s + g), i < o.singles.length);
  y += Math.ceil(o.places.single / 10) * (s + g) + 72;
  head("DOUBLES", y);
  y += 28;
  const teamW = 2 * s + 6;
  const tg = (gridW - 5 * teamW) / 4;
  for (let i = 0; i < o.places.double; i++) {
    const tx = gx + (i % 5) * (teamW + tg);
    const ty = y + Math.floor(i / 5) * (s + g);
    seat(tx, ty, i < o.doubles.length);
    seat(tx + s + 6, ty, i < o.doubles.length);
  }
}

async function drawRosterCard(ctx: Ctx, o: Race2BoardOpts) {
  await marks(ctx, 200);
  centred(ctx, "RACE DAY 2", 400, BIG, 130, WHITE, W - 140);
  centred(ctx, "WHO'S RACING", 500, MONO, 48, GREY, W - 140, 8, "bold");
  const lines: { head?: string; text?: string }[] = [];
  if (o.singles.length) lines.push({ head: `SINGLES · ${o.singles.length}` }, ...o.singles.map((t) => ({ text: t.toUpperCase() })));
  if (o.doubles.length) lines.push({ head: `DOUBLES · ${o.doubles.length}` }, ...o.doubles.map(([a, b]) => ({ text: `${a} & ${b}`.toUpperCase() })));
  if (!lines.length) {
    centred(ctx, "BE THE FIRST", 1000, BIG, 110, WHITE, W - 140);
    return;
  }
  /* Two columns when the list is long; the type shrinks to fit, and past what fits, +N MORE. */
  const top = 600;
  const bottom = H - 120;
  const twoCols = lines.length > 18;
  const cols = twoCols ? 2 : 1;
  const per = Math.ceil(lines.length / cols);
  const lh = Math.max(34, Math.min(64, Math.floor((bottom - top) / Math.max(per, 1))));
  const fit = Math.floor((bottom - top) / lh) * cols;
  const shown = lines.length > fit ? lines.slice(0, fit - 1) : lines;
  const more = lines.length - shown.length;
  const colW = (W - 160) / cols;
  shown.forEach((l, i) => {
    const c = Math.floor(i / Math.ceil(shown.length / cols));
    const r = i % Math.ceil(shown.length / cols);
    const x = 80 + c * colW;
    const y = top + r * lh + lh * 0.75;
    ctx.textAlign = "left";
    if (l.head) {
      ctx.font = `bold ${Math.round(lh * 0.5)}px ${MONO}`;
      ctx.fillStyle = GREY;
      ctx.fillText(l.head, x, y);
    } else {
      const size = fitFont(ctx, l.text ?? "", BIG, Math.round(lh * 0.66), colW - 24);
      ctx.font = `${size}px ${BIG}`;
      ctx.fillStyle = WHITE;
      ctx.fillText(l.text ?? "", x, y);
    }
  });
  if (more > 0) centred(ctx, `+${more} MORE`, bottom + 50, MONO, 40, GREY, W - 140, 6, "bold");
}

export async function renderRace2BoardCard(o: Race2BoardOpts): Promise<Buffer> {
  loadFaces();
  const c = createCanvas(W, H);
  const ctx = c.getContext("2d");
  /* Clear, as the entry cards are. */
  if (o.style === "row") await drawRowCard(ctx);
  else if (o.style === "rowstrip") await drawRowStripCard(ctx);
  else if (o.style === "logos") await drawLogosCard(ctx);
  else if (o.style === "optin") drawOptInCard(ctx);
  else if (o.style === "date") drawDateCard(ctx);
  else if (o.style === "singles") await drawLeftOneCard(ctx, o, "single");
  else if (o.style === "doubles") await drawLeftOneCard(ctx, o, "double");
  else if (o.style === "seats") await drawSeatsCard(ctx, o);
  else if (o.style === "seatsleft") await drawSeatsLeftCard(ctx, o);
  else if (o.style === "roster") await drawRosterCard(ctx, o);
  else await drawLeftCard(ctx, o);
  return cut(c);
}
