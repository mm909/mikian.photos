import { createCanvas } from "@napi-rs/canvas";
import { GIFEncoder, applyPalette, quantize } from "gifenc";
import type { TelemetryDoc } from "@/lib/pm5/session";
import { loadFaces } from "@/app/row100k/share/faces";
import { paintClip, type BgId, type ClipId, type Fonts, type PaintOpts, type ScreenId, type UnitId } from "./paint";
import { buildSeries, frameAt, rowTimeAt } from "./series";

/* A REEL OVERLAY, FILMED ON THE SERVER (2026-11-20; owner the same day, of
 * the stickers and the reels in the phone app: "I really think we should be
 * able to figure this out. Lets get the stickers working first then the
 * reels").
 *
 * On the site a reel is a canvas animation (paint.ts) that the browser
 * films as it plays (ReelStudio.tsx, MediaRecorder). A phone app has neither
 * the canvas nor the recorder. But the painting is pure: one function draws
 * one frame from the saved row and a moment in it. So the same function is
 * run here, frame after frame, on the server's canvas (@napi-rs/canvas),
 * and the frames are encoded to an H.264 MP4 by an encoder that is plain
 * WebAssembly (h264-mp4-encoder: no ffmpeg, no binary to ship, nothing to
 * pay for). The app gets a video file, as it gets a sticker.
 *
 * Unlike the studio it does not film in real time: a ten second clip is
 * three hundred frames painted as fast as they will go.
 *
 * Video has no transparency, here as on the site: the overlay is filmed on
 * a ground to key out (green, blue) or to blend (black). SERVER ONLY. */

/* `phone` is the story at two thirds the size: four ninths of the pixels
 * to paint and to encode, so a clip asked for from the phone app is done
 * well inside the route's minute (2026-11-22, after one filmed at full
 * size from the app never came back). */
export const REEL_FORMATS = { story: [1080, 1920], post: [1080, 1350], square: [1080, 1080], phone: [720, 1280] } as const;
export type ReelFormat = keyof typeof REEL_FORMATS;
export const REEL_CLIPS: readonly ClipId[] = ["meters", "clock", "pace", "stack", "stroke", "monitor"];
export const REEL_GROUNDS: readonly BgId[] = ["green", "blue", "black", "ink", "cream"];
/* ANY WHOLE SECOND FROM 1 TO 30 (owner, 2026-11-28: "I definitely need a
 * time option. Like I actually need it to go for 2 seconds ... not a
 * slider, but like an input for how long I want it to be. Maybe like a
 * dial"). It was four lengths, 1, 5, 10 and 15 (1 s from 2026-11-27); every
 * one of them is still good. A length that is not a whole second in the
 * range is refused, not quietly made ten; none asked for is ten, as before. */
export const REEL_MIN_S = 1;
export const REEL_MAX_S = 30;
export const REEL_DEFAULT_S = 10;
export const REEL_LENGTH_SAY = `A reel is ${REEL_MIN_S} to ${REEL_MAX_S} whole seconds long.`;
/* The length asked for; the default when none was; null when it is not one. */
export function reelLength(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === "") return REEL_DEFAULT_S;
  const n = Number(raw);
  return Number.isInteger(n) && n >= REEL_MIN_S && n <= REEL_MAX_S ? n : null;
}
const FPS = 30;
/* THE PHONE'S FILM RUNS AT 20 FRAMES A SECOND (owner, 2026-11-21: "there's
 * got to be a really smart way for us to reduce the amount of time needed
 * to film ... we don't need it to be ... 60 frames per second"). Figures
 * counting up read the same at 20 as at 30, and a third of the frames are
 * never painted or encoded. */
const FPS_OF: Partial<Record<ReelFormat, number>> = { phone: 20 };
/* A LONG CLIP IS FILMED AT FEWER FRAMES A SECOND, so thirty seconds is done
 * inside the route's minute (2026-11-28, when the lengths went to 30 s): no
 * film paints more than 450 frames, which is the phone's 20 a second up to
 * 22 s and 15 a second at 30 s (the story's 30 a second up to 15 s). A
 * figure counting up still reads at 15. */
const MP4_MAX_FRAMES = 450;
export function reelFps(format: ReelFormat, lengthS: number): number {
  const fps = FPS_OF[format] ?? FPS;
  return Math.max(10, Math.min(fps, Math.floor(MP4_MAX_FRAMES / Math.max(1, lengthS))));
}

/* THE ENCODER, loaded by Node at the moment a clip is asked for and never
 * by the bundler: it is a megabyte of WebAssembly that one route needs, and
 * a machine that has not installed it yet must still build and serve
 * everything else. next.config.mjs ships the package with the reel route
 * (outputFileTracingIncludes), since the bundler no longer sees it.
 *
 * __non_webpack_require__ is the bundler's own name for Node's plain
 * require. Not createRequire: webpack rewrites that call too, and what it
 * left behind was not a function (found 2026-11-20, the first time the
 * route ran with the package installed). */
declare const __non_webpack_require__: (id: string) => unknown;
type Encoder = {
  width: number;
  height: number;
  frameRate: number;
  quantizationParameter: number;
  speed: number;
  groupOfPictures: number;
  outputFilename: string;
  FS: { readFile(name: string): Uint8Array };
  initialize(): void;
  addFrameRgba(rgba: Uint8Array): void;
  finalize(): void;
  delete(): void;
};
export class NoEncoder extends Error {}
function encoderModule(): { createH264MP4Encoder(): Promise<Encoder> } {
  try {
    return __non_webpack_require__("h264-mp4-encoder") as { createH264MP4Encoder(): Promise<Encoder> };
  } catch (err) {
    console.error("reel: the encoder would not load", err);
    throw new NoEncoder("The video encoder (h264-mp4-encoder) is not installed on this server. Run npm install.");
  }
}

const FONTS: Fonts = { black: '"Archivo Black"', sans: '"Archivo"', mono: '"Space Mono"' };

export type ReelAsk = {
  doc: TelemetryDoc;
  clip: ClipId;
  bg: BgId;
  unit: UnitId;
  screen: ScreenId;
  format: ReelFormat;
  lengthS: number;
  /* The month's metres before this row, where the running total starts. */
  startTotal: number;
  /* The month, in capitals: "NOVEMBER". */
  label: string;
  /* The month's timed metres and their seconds before this row, so the
   * running total can carry the month's own average pace. */
  startPaceM?: number;
  startPaceS?: number;
};

function optsOf(a: ReelAsk, series: ReturnType<typeof buildSeries>): PaintOpts {
  return {
    clip: a.clip,
    bg: a.bg,
    unit: a.unit,
    screen: a.screen,
    startTotal: a.startTotal,
    startPaceM: a.startPaceM ?? 0,
    startPaceS: a.startPaceS ?? 0,
    label: a.label,
    fromS: series.startS,
    toS: series.totalS,
    fonts: FONTS,
    numColor: null,
    labColor: null,
    title: "",
    mark: null,
    markRatio: 858 / 188,
  };
}

type Ctx = Parameters<typeof paintClip>[0];

/* ANY PAINTING, FILMED (2026-11-26, for the M2D count-ups; owner: "I
 * definitely need an animated meters rolling up for my total meters rowed
 * during M2D"). A painter draws one frame: the canvas, its size, the moment
 * of the clip and the clip's length, on the ground asked for. The four ways
 * a clip leaves the server (the still, the strip, the MP4, the clear GIF)
 * take any painter; a row's reel is one painter (rowPainter below), the M2D
 * count-ups (row100k/m2dReel.ts) another. */
export type Painter = (ctx: Ctx, W: number, H: number, clipS: number, lengthS: number, bg: BgId) => void;

/* The last frame, as a PNG: what the clip ends on, for a preview. */
export function paintedStill(paint: Painter, bg: BgId, format: ReelFormat, lengthS: number): Buffer {
  loadFaces();
  const [W, H] = REEL_FORMATS[format];
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  paint(ctx as unknown as Ctx, W, H, lengthS, lengthS, bg);
  return canvas.toBuffer("image/png");
}

/* THE CLIP AS A STRIP OF SMALL FRAMES, for a preview that moves (owner,
 * 2026-11-21: "when I go to click on the reel, I want to see a preview of
 * that reel going ... the preview of the reel can be like, you know, one
 * frame every 10th of a second"). The five-second version of the clip at
 * ten frames a second: fifty frames, each painted once and laid side by
 * side on ONE picture, ten to a line. The app shows one cell of it at a
 * time. A picture, so it needs no video player on the phone and is back in
 * about a second, where the film itself takes several.
 *
 * THE STRIP FOLLOWS THE LENGTH (2026-11-28, with the length wheel): the
 * fifty frames are spread over the clip's own length, so a two-second
 * reel's preview is two seconds and a thirty-second one's thirty. The app
 * plays a cell every length/50 seconds. Five seconds, when none is passed,
 * is the strip it always was (an app from before the wheel asks for 5). */
export const REEL_STRIP = { frames: 50, cols: 10, rows: 5, fps: 10, w: 216, h: 384 } as const;
export function paintedStrip(paint: Painter, bg: BgId, lengthS: number = REEL_STRIP.frames / REEL_STRIP.fps): Buffer {
  loadFaces();
  const S = REEL_STRIP;
  /* Painted at twice the cell and drawn down into it, so the small type
   * stays clean. */
  const W = S.w * 2;
  const H = S.h * 2;
  const one = createCanvas(W, H);
  const ctx = one.getContext("2d");
  const sheet = createCanvas(S.w * S.cols, S.h * S.rows);
  const out = sheet.getContext("2d");
  for (let i = 0; i < S.frames; i++) {
    /* The last cell is the clip's last moment, as the film ends on it. */
    const clipS = i === S.frames - 1 ? lengthS : (i * lengthS) / S.frames;
    ctx.clearRect(0, 0, W, H);
    paint(ctx as unknown as Ctx, W, H, clipS, lengthS, bg);
    out.drawImage(one, (i % S.cols) * S.w, Math.floor(i / S.cols) * S.h, S.w, S.h);
  }
  return sheet.toBuffer("image/jpeg", 78);
}

/* The clip, as an MP4. */
export async function paintedMp4(paint: Painter, bg: BgId, format: ReelFormat, lengthS: number): Promise<Buffer> {
  loadFaces();
  const [W, H] = REEL_FORMATS[format];
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  const enc = await encoderModule().createH264MP4Encoder();
  try {
    enc.width = W;
    enc.height = H;
    const fps = reelFps(format, lengthS);
    enc.frameRate = fps;
    enc.quantizationParameter = 24;
    enc.speed = format !== "phone" && fps === FPS ? 8 : 10;
    enc.groupOfPictures = fps;
    enc.initialize();
    const frames = Math.round(lengthS * fps);
    /* One more than the length, so the clip holds its last figure for a frame. */
    for (let i = 0; i <= frames; i++) {
      const clipS = Math.min(lengthS, i / fps);
      ctx.clearRect(0, 0, W, H);
      paint(ctx as unknown as Ctx, W, H, clipS, lengthS, bg);
      const px = ctx.getImageData(0, 0, W, H).data;
      enc.addFrameRgba(new Uint8Array(px.buffer, px.byteOffset, px.byteLength));
    }
    enc.finalize();
    return Buffer.from(enc.FS.readFile(enc.outputFilename));
  } finally {
    enc.delete();
  }
}

/* THE CLIP WITH NOTHING BEHIND IT, AS A GIF (owner, 2026-11-22, of keying
 * the green out in his editor: "if we can get the same thing, but with the
 * transparent background, that I don't have to do this ... ideally ... we're
 * able to copy these and paste them onto an Instagram story").
 *
 * A video has no alpha; a GIF has one bit of it, a pixel there or not, and
 * that is enough here: the painting on the clear ground is solid colour
 * under a hard ink outline, so the edge a GIF cuts is the outline's.
 *
 * Painted twice. The first pass, at a quarter of the size, only finds the
 * box the drawing ever touches, so the picture is cropped to it: a sticker
 * with no empty sheet around it, and a far smaller file. The second paints
 * each frame at the story's full size and writes that box. Every frame
 * clears the one before it (dispose 2), since nothing is behind them to
 * cover it. 12.5 frames a second, because a GIF counts its frames in
 * hundredths of a second and eight of those is a whole number; the last
 * frame is held two seconds, so the figures the clip ends on can be read
 * before it goes round.
 *
 * THE LOOPS STEP ASIDE EVERY FEW FRAMES. Each frame's pixels are megabytes
 * held outside the JavaScript heap, and they are only let go when the
 * event loop turns: 400 full frames read without a pause stood at 3.5 GB,
 * and at under 500 MB with one (measured 2026-11-22). */
const GIF_DELAY_MS = 80;
const GIF_HOLD_MS = 2000;
/* THE FIRST FRAME IS HELD TOO (owner, 2026-11-29, of the count-ups laid
 * over a video in Instagram Edits: "it didn't like start from 0 right away
 * ... it just didn't work very well"). Frame 0 always showed the zero
 * (m2dReel.ts rolled is 0 at the clip's start), but only for the reel's
 * lead, a tenth of its length: 0.1 s on a 1 s reel, one or two frames an
 * editor can skip as it lays the GIF down. Now the zero stays up 0.7 s
 * before the climb, whatever the length, so the count is seen to start at
 * 0. The film (MP4) is untouched. */
const GIF_ZERO_MS = 700;
/* No GIF paints more than 250 frames (2026-11-28, when the lengths went to
 * 30 s): 12.5 a second up to 20 s, a frame every 120 ms (8 a second) at
 * 30 s. Still whole hundredths. */
const GIF_MAX_FRAMES = 250;
const gifDelay = (lengthS: number) => Math.max(GIF_DELAY_MS, Math.ceil((lengthS * 1000) / GIF_MAX_FRAMES / 10) * 10);
const breathe = () => new Promise<void>((r) => setImmediate(r));
/* `bg`: clear unless asked otherwise. On a ground the box is the whole
 * frame and every pixel is kept (the month GIF script, scripts/month-gif.ts,
 * asks for one). */
export async function paintedGif(paint: Painter, lengthS: number, bg: BgId = "clear"): Promise<Buffer> {
  loadFaces();
  const [W, H] = REEL_FORMATS.story;
  const delay = gifDelay(lengthS);
  const frames = Math.round((lengthS * 1000) / delay);
  const clipAt = (i: number) => Math.min(lengthS, (i * delay) / 1000);

  /* Pass one: the box, on a sheet a quarter the size. Anything at all in
   * a pixel counts there, so a hairline is not missed. */
  const K = 4;
  const sw = W / K;
  const sh = H / K;
  const small = createCanvas(sw, sh);
  const sctx = small.getContext("2d");
  let x0 = sw, y0 = sh, x1 = -1, y1 = -1;
  for (let i = 0; i <= frames; i++) {
    sctx.clearRect(0, 0, sw, sh);
    paint(sctx as unknown as Ctx, sw, sh, clipAt(i), lengthS, bg);
    const px = sctx.getImageData(0, 0, sw, sh).data;
    for (let y = 0; y < sh; y++) {
      const row = y * sw * 4 + 3;
      const inside = y >= y0 && y <= y1;
      /* In a row the box already has, only what lies outside it can widen it. */
      for (let x = 0; x < (inside ? x0 : sw); x++) {
        if (px[row + x * 4] > 0) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
          break;
        }
      }
      for (let x = sw - 1; x > (inside ? x1 : -1); x--) {
        if (px[row + x * 4] > 0) {
          if (x > x1) x1 = x;
          if (x < x0) x0 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
          break;
        }
      }
    }
    if (i % 8 === 7) await breathe();
  }
  /* Back to full size, with room for what the small sheet rounded away. */
  const M = 8;
  const bx = x1 < 0 ? 0 : Math.max(0, x0 * K - M);
  const by = x1 < 0 ? 0 : Math.max(0, y0 * K - M);
  const w = (x1 < 0 ? W : Math.min(W, (x1 + 1) * K + M)) - bx;
  const h = (x1 < 0 ? H : Math.min(H, (y1 + 1) * K + M)) - by;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  /* A pixel is there or it is not. */
  const cut = (i: number): Uint8ClampedArray => {
    ctx.clearRect(0, 0, W, H);
    paint(ctx as unknown as Ctx, W, H, clipAt(i), lengthS, bg);
    const px = ctx.getImageData(bx, by, w, h).data;
    for (let k = 3; k < px.length; k += 4) {
      if (px[k] >= 128) px[k] = 255;
      else px[k - 3] = px[k - 2] = px[k - 1] = px[k] = 0;
    }
    return px;
  };

  /* One palette for the whole clip, from four moments of it, so a colour
   * does not shimmer from frame to frame. */
  const at = [0, Math.round(frames / 3), Math.round((frames * 2) / 3), frames];
  const sample = new Uint8ClampedArray(w * h * 4 * at.length);
  at.forEach((i, k) => sample.set(cut(i), k * w * h * 4));
  const palette = quantize(sample, 256, { format: "rgba4444", oneBitAlpha: true });
  const clear = palette.findIndex((c) => c[3] === 0);

  const gif = GIFEncoder();
  for (let i = 0; i <= frames; i++) {
    const index = applyPalette(cut(i), palette, "rgba4444");
    gif.writeFrame(index, w, h, {
      palette: i === 0 ? palette : undefined,
      delay: i === frames ? GIF_HOLD_MS : i === 0 ? Math.max(delay, GIF_ZERO_MS) : delay,
      transparent: clear >= 0,
      transparentIndex: Math.max(0, clear),
      dispose: 2,
      repeat: 0,
    });
    if (i % 2 === 1) await breathe();
  }
  gif.finish();
  return Buffer.from(gif.bytes());
}

/* A ROW'S REEL as a painter: the site's reel painting (paint.ts) at the row
 * time the clip's moment stands for. */
function rowPainter(a: ReelAsk): Painter {
  const series = buildSeries(a.doc);
  const opts = new Map<BgId, PaintOpts>();
  return (ctx, W, H, clipS, lengthS, bg) => {
    let o = opts.get(bg);
    if (!o) opts.set(bg, (o = optsOf({ ...a, bg }, series)));
    paintClip(ctx, W, H, series, frameAt(series, rowTimeAt(clipS, lengthS, series.startS, series.totalS)), o);
  };
}

export const renderReelStill = (a: ReelAsk): Buffer => paintedStill(rowPainter(a), a.bg, a.format, a.lengthS);
export const renderReelStrip = (a: ReelAsk): Buffer => paintedStrip(rowPainter(a), a.bg, a.lengthS);
export const renderReelMp4 = (a: ReelAsk): Promise<Buffer> => paintedMp4(rowPainter(a), a.bg, a.format, a.lengthS);
export const renderReelGif = (a: ReelAsk): Promise<Buffer> => paintedGif(rowPainter(a), a.lengthS);
