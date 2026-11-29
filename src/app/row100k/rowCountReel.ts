import type { Painter } from "@/app/erg/reel/serverReel";
import { LOOKS, fitSize, line, mFig, rolled } from "./m2dReel";

/* A ROW'S OWN COUNT-UPS (owner, 2026-11-28: "the normal row reels are
 * drawn from the recording, but the normal row reels should still get ...
 * reels for like their numbers counting up. Maybe that's in the M2D. But if
 * it is in the M2D, we should have ... a M2D reel should be specific just
 * to M2D. So if we have one normally, then it should be in its own
 * section").
 *
 * The M2D count-ups' drawing (m2dReel.ts: the same grounds, the same bold
 * lines in equal digit cells, the same roll) with this row's own numbers,
 * read off the logged row and nothing else, so a typed row with no PM5
 * recording has them too. At most two lines of type, then the month's
 * word: the edition's name where the month has one (ROWVEMBER), its plain
 * name otherwise. No address, no handle (CLAUDE.md). Three clips:
 *
 *   up-m      this row's meters
 *   up-mt     its meters, its time under them          (a timed row only)
 *   up-split  its split a 500, its time under it       (a timed row only)
 *
 * Every figure rolls up from zero in step and holds on the real one. */

export const ROW_COUNT_CLIPS = ["up-m", "up-mt", "up-split"] as const;
export type RowCountClip = (typeof ROW_COUNT_CLIPS)[number];
/* The clips that need the row's seconds. */
export const TIMED_COUNT_CLIPS: readonly RowCountClip[] = ["up-mt", "up-split"];

export type RowCountAsk = {
  clip: RowCountClip;
  meters: number;
  /* 0 for a row logged without a time. */
  seconds: number;
  /* The word under the figures, in capitals: "ROWVEMBER", "DECEMBER". */
  word: string;
};

/* A clock without tenths, as the feed prints a row's time (row100k.ts
 * fmtDuration), and a split with them, as it prints the split. */
function clock(totalS: number): string {
  const s = Math.round(totalS);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
function split(perFiveS: number): string {
  const t = Math.round(perFiveS * 10);
  return `${Math.floor(t / 600)}:${String(Math.floor((t % 600) / 10)).padStart(2, "0")}.${t % 10}`;
}

export function rowCountPainter(a: RowCountAsk): Painter {
  const meters = Math.max(0, Math.round(a.meters));
  const seconds = Math.max(0, a.seconds);
  const splitS = meters > 0 && seconds > 0 ? (seconds / meters) * 500 : 0;
  const two = a.clip !== "up-m";
  /* The sizes are set by the figures the count ends on, so the type does
   * not grow as it counts. */
  const bigAt = (p: number) => (a.clip === "up-split" ? `${split(splitS * p)} /500` : mFig(meters * p));
  const bigEnd = bigAt(1);
  const subAt = (p: number) => clock(seconds * p);
  const subEnd = subAt(1);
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
    const bigSize = fitSize(ctx, bigEnd, 230 * s, maxW);
    const wordSize = fitSize(ctx, a.word, 80 * s, maxW);
    if (two) {
      const subSize = fitSize(ctx, subEnd, 96 * s, maxW);
      line(ctx, L, p >= 1 ? bigEnd : bigAt(p), cx, cy - 20 * s, bigSize, L.fg);
      line(ctx, L, p >= 1 ? subEnd : subAt(p), cx, cy - 20 * s + 40 * s + subSize, subSize, L.fg);
      line(ctx, L, a.word, cx, cy + 300 * s, wordSize, L.fg);
    } else {
      line(ctx, L, p >= 1 ? bigEnd : bigAt(p), cx, cy + 40 * s, bigSize, L.fg);
      line(ctx, L, a.word, cx, cy + 250 * s, wordSize, L.fg);
    }
  };
}
