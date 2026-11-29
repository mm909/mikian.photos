import { createCanvas, type Canvas } from "@napi-rs/canvas";
import { GIFEncoder, applyPalette, quantize } from "gifenc";

/* A STILL STICKER AS A GIF (owner, 2026-11-29: a sticker copied out of the
 * app lost its clear ground in his video editor, Instagram Edits; the GIFs
 * kept theirs). A GIF holds one bit of alpha: a pixel is there or it is
 * not. So the soft shadow every sticker lifts off the photo on
 * (serverCard.ts renderCardPng: black 55%, blur 16, down 3) cannot come
 * with it; the card is drawn flat and laid on the same shadow made solid,
 * as the count-up reels' type is (erg/reel/paint.ts hardDrop): an ink copy
 * of everything drawn, dropped down and spread a little.
 *
 * Under every drawn pixel lies that ink, so a half-clear white (a ruled
 * line, a pale panel) comes out the grey it would show on a dark photo,
 * solid, rather than gone. Then every pixel half there or more is kept
 * whole, the rest cut, and the picture is one GIF frame with one palette
 * entry left clear. SERVER ONLY. */

const INK = "#15171a";

/* A context whose shadows are ignored: the card's own soft shadows (the
 * bib, the boards) are set on it and come to nothing, since the solid drop
 * here stands in for them. */
export function withoutShadows<T extends object>(ctx: T): T {
  const fixed: Record<string, unknown> = { shadowColor: "rgba(0,0,0,0)", shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0 };
  for (const [k, v] of Object.entries(fixed)) Object.defineProperty(ctx, k, { configurable: true, get: () => v, set: () => undefined });
  return ctx;
}

/* `drop`: lay the flat drawing on the solid ink drop (a sticker on a clear
 * ground). Off for a drawing that brings its own drop or its own ground. */
export function stillGif(flat: Canvas, drop = true): Buffer {
  const w = flat.width;
  const h = flat.height;
  const out = createCanvas(w, h);
  const ctx = out.getContext("2d");
  if (drop) {
    /* The silhouette: every pixel drawn at all, in solid ink. */
    const src = flat.getContext("2d").getImageData(0, 0, w, h);
    const sil = createCanvas(w, h);
    const sctx = sil.getContext("2d");
    const img = sctx.createImageData(w, h);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(INK.slice(i, i + 2), 16));
    for (let k = 0; k < src.data.length; k += 4) {
      if (src.data[k + 3] > 16) {
        img.data[k] = r;
        img.data[k + 1] = g;
        img.data[k + 2] = b;
        img.data[k + 3] = 255;
      }
    }
    sctx.putImageData(img, 0, 0);
    /* Down and spread, at the scale of the card (1080 wide is 1). */
    const s = w / 1080;
    const down = Math.max(2, Math.round(7 * s));
    const spread = Math.max(2, Math.round(4 * s));
    ctx.drawImage(sil, 0, 0);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.drawImage(sil, Math.round(Math.cos(a) * spread), down + Math.round(Math.sin(a) * spread));
    }
    ctx.drawImage(sil, 0, down);
  }
  ctx.drawImage(flat, 0, 0);
  return encode(ctx.getImageData(0, 0, w, h).data, w, h);
}

/* One frame, a pixel whole or gone, the clear one the palette's own. */
export function encode(px: Uint8ClampedArray, w: number, h: number): Buffer {
  for (let k = 3; k < px.length; k += 4) {
    if (px[k] >= 128) px[k] = 255;
    else px[k - 3] = px[k - 2] = px[k - 1] = px[k] = 0;
  }
  const palette = quantize(px, 256, { format: "rgba4444", oneBitAlpha: true });
  const clear = palette.findIndex((c) => c[3] === 0);
  const index = applyPalette(px, palette, "rgba4444");
  /* Each palette colour made the commonest true colour among the pixels it
   * stands for: the quantizer averages a cluster, which turned the white
   * a light grey (232,233,233) where the antialiased edges joined it. */
  const tally = palette.map(() => new Map<number, number>());
  for (let i = 0, k = 0; i < index.length; i++, k += 4) {
    if (!px[k + 3]) continue;
    const rgb = (px[k] << 16) | (px[k + 1] << 8) | px[k + 2];
    const t = tally[index[i]];
    t.set(rgb, (t.get(rgb) ?? 0) + 1);
  }
  tally.forEach((t, i) => {
    let best = -1;
    let most = 0;
    for (const [rgb, n] of t) if (n > most) [best, most] = [rgb, n];
    if (best >= 0) palette[i] = [(best >> 16) & 255, (best >> 8) & 255, best & 255, 255];
  });
  const gif = GIFEncoder();
  gif.writeFrame(index, w, h, { palette, transparent: clear >= 0, transparentIndex: Math.max(0, clear) });
  gif.finish();
  return Buffer.from(gif.bytes());
}
