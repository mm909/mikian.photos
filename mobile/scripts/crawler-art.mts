/* THE ROW CRAWLER'S PICTURES, painted at build time (owner, 2026-11-28: the crawler into the app;
 * it updates over the air, so no new native drawing module). Run from mobile/:
 *
 *   npx tsx scripts/crawler-art.mts
 *
 * Ports the prototype's pixel art (.claude/arcade-art/crawler-prototype-v3.html: the sprite builder
 * with its 1-px outline, the hero, the mobs, the bosses, the small objects, renderFloor) onto
 * @napi-rs/canvas and writes, for each of the three skins:
 *   assets/crawler/<look>-sprites.png        every sprite, SPR_S times size, nearest-neighbour
 *   assets/crawler/<look>-f<F>-<cx>-<cy>.png  each floor in CHUNK-tile squares, FLOOR_S times size,
 *                                             the empty ones left out
 * and assets/crawler/glow.png (a soft round light), and src/crawler/atlas.ts (where each sprite sits
 * on the sheet, the chunks and their require()s). The floors are painted from the layouts the phone
 * generates (src/crawler/floor.ts, FLOOR_SEED), so the picture and the walls agree. */
import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TS, genFloor, type Floor } from "../src/crawler/floor";
import { hash2 } from "../src/crawler/rng";
import { ART_FLOORS, FLOOR_SEED, T, ZONES, type MobType } from "../src/crawler/tune";
import { BLUE, LOOK_IDS, POCKET, famOf, heroPal, hsl, inkOf, lumOf, mobPal, objPal, rgb, rgba, styleOf, zonePal, type Look, type Pal, type Style } from "../src/crawler/palette";
import sharp from "sharp";

const ASSETS = fileURLToPath(new URL("../assets/crawler/", import.meta.url));
const ATLAS = fileURLToPath(new URL("../src/crawler/atlas.ts", import.meta.url));
export const SPR_S = 4;
export const FLOOR_S = 2;
export const CHUNK = 32;
mkdirSync(ASSETS, { recursive: true });
/* An indexed-colour PNG when it is exact (256 colours or fewer), else the PNG as drawn. */
async function small(buf: Buffer): Promise<Buffer> {
  try {
    const out = await sharp(buf).png({ palette: true, colours: 256, dither: 0, compressionLevel: 9, effort: 10 }).toBuffer();
    return out.length < buf.length ? out : buf;
  } catch {
    return buf;
  }
}

/* ---------- sprite builder: palette keys + automatic 1-px outline ---------- */
type PX = {
  p: (c: string | 0, x: number, y: number) => void;
  r: (c: string, x: number, y: number, w: number, h: number) => void;
  ps: (c: string, a: number[]) => void;
  el: (c: string, cx: number, cy: number, rx: number, ry: number) => void;
};
type Built = { w: number; h: number; data: Uint8ClampedArray };
function build(w: number, h: number, pal: Pal, fn: (P: PX) => void, opt: { flash?: boolean; noOutline?: boolean } = {}): Built {
  const W2 = w + 2,
    H2 = h + 2,
    px: (string | 0)[] = new Array(W2 * H2).fill(0);
  const P: PX = {
    p(c, x, y) {
      x = Math.round(x) + 1;
      y = Math.round(y) + 1;
      if (x >= 0 && y >= 0 && x < W2 && y < H2) px[y * W2 + x] = c;
    },
    r(c, x, y, ww, hh) {
      for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) P.p(c, x + i, y + j);
    },
    ps(c, a) {
      for (let i = 0; i < a.length; i += 2) P.p(c, a[i], a[i + 1]);
    },
    el(c, cx, cy, rx, ry) {
      for (let y = Math.floor(cy - ry) - 1; y <= Math.ceil(cy + ry); y++)
        for (let x = Math.floor(cx - rx) - 1; x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx,
            dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) P.p(c, x, y);
        }
    },
  };
  fn(P);
  const data = new Uint8ClampedArray(W2 * H2 * 4);
  const out = opt.noOutline ? null : rgb(pal.k);
  for (let i = 0; i < px.length; i++) {
    let col: [number, number, number] | null = null;
    const v = px[i];
    if (v) col = opt.flash ? [255, 255, 255] : rgb(pal[v] || (v[0] === "#" ? v : "#ff00ff"));
    else if (out) {
      const x = i % W2,
        y = (i / W2) | 0;
      if ((x > 0 && px[i - 1]) || (x < W2 - 1 && px[i + 1]) || (y > 0 && px[i - W2]) || (y < H2 - 1 && px[i + W2])) col = out;
    }
    if (col) {
      data[i * 4] = col[0];
      data[i * 4 + 1] = col[1];
      data[i * 4 + 2] = col[2];
      data[i * 4 + 3] = 255;
    }
  }
  return { w: W2, h: H2, data };
}

/* ---------- hero art (16x20): dir d/u/r (left = mirrored r) ---------- */
function heroArt(P: PX, dir: string, pose: string, f: number) {
  if (pose === "fall") {
    P.r("C", 3, 13, 10, 4);
    P.r("t", 5, 13, 6, 3);
    P.r("b", 8, 13, 1, 3);
    P.r("c", 0, 12, 4, 5);
    P.r("s", 1, 13, 2, 3);
    P.p("h", 1, 14);
    P.p("h", 2, 14);
    P.r("T", 11, 14, 2, 2);
    P.r("o", 13, 14, 2, 2);
    return;
  }
  if (pose === "roll" && (f === 1 || f === 2)) {
    P.el("C", 8, 13, 5.6, 5);
    P.el("c", 8, 12.6, 4.4, 3.9);
    if (f === 1) {
      P.r("h", 9, 8, 3, 2);
      P.p("s", 11, 10);
      P.p("s", 12, 11);
      P.r("o", 3, 15, 3, 2);
      P.p("t", 6, 13);
    } else {
      P.r("h", 4, 15, 3, 2);
      P.p("s", 3, 14);
      P.p("s", 4, 13);
      P.r("o", 10, 8, 3, 2);
      P.p("t", 9, 12);
    }
    P.p("m", 8, 13);
    return;
  }
  const sit = pose === "sit",
    crouch = pose === "roll",
    run = pose === "run",
    walk = pose === "walk",
    mv = run || walk;
  let oy = sit ? 3 : crouch ? (f === 0 ? 3 : 2) : mv && (f === 1 || f === 3) ? -1 : 0;
  if (pose === "idle" && f === 1) oy = 1;
  if (pose === "wind") oy = 1;
  const hx = pose === "hurt" && dir === "r" ? -1 : 0,
    hy = 0;
  const R = (c: string, x: number, y: number, w: number, h: number) => P.r(c, x, y + oy, w, h),
    Q = (c: string | 0, x: number, y: number) => P.p(c, x, y + oy);
  const RH = (c: string, x: number, y: number, w: number, h: number) => P.r(c, x + hx, y + oy + hy, w, h),
    QH = (c: string | 0, x: number, y: number) => P.p(c, x + hx, y + oy + hy);
  const blink = pose === "idle" && f === 2,
    squint = pose === "hurt";
  if (sit || crouch) {
    P.r("T", 4, 16, 8, 2);
    P.r("o", 3, 17, 2, 1);
    P.r("o", 11, 17, 2, 1);
  } else if (dir === "r") {
    let a = 6,
      b = 8,
      la = 0,
      lb = 0;
    if (walk) {
      if (f === 1) {
        a = 5;
        b = 10;
      } else if (f === 3) {
        a = 9;
        b = 5;
      }
    }
    if (run) {
      if (f === 0) {
        a = 4;
        b = 10;
        lb = -1;
      } else if (f === 1) {
        a = 6;
        b = 9;
        la = -1;
      } else if (f === 2) {
        a = 10;
        b = 4;
        la = -1;
      } else {
        a = 9;
        b = 6;
        lb = -1;
      }
    }
    if (pose === "throw") {
      a = 5;
      b = 9;
    }
    P.r("T", a, 14, 2, 2);
    P.r("o", a, 16 + la, 3, 2);
    P.r("T", b, 14, 2, 2);
    P.r("o", b, 16 + lb, 3, 2);
  } else {
    const leg = (x: number, e: number) => {
      P.r("T", x, 14, 2, 2);
      P.r("o", x, 16 + e, 2, 2);
    };
    let l = 0,
      r = 0;
    if (walk) {
      if (f === 1) {
        l = 1;
        r = -1;
      }
      if (f === 3) {
        l = -1;
        r = 1;
      }
    }
    if (run) {
      if (f === 0) {
        l = 1;
        r = -1;
      } else if (f === 1) {
        l = 1;
        r = -2;
      } else if (f === 2) {
        l = -1;
        r = 1;
      } else {
        l = -2;
        r = 1;
      }
    }
    leg(5, l);
    leg(9, r);
  }
  if (dir === "r") {
    R("C", 4, 9, 3, 6);
    if (mv && (f === 1 || f === 3)) {
      Q("C", 3, 13);
      Q("C", 3, 14);
    }
    if (run) {
      Q("C", 2, 11);
      Q("C", 3, 11);
      Q("C", 2, 12);
      Q("C", 1, 12);
    }
    R("t", 6, 9, 5, 5);
    R("b", 6, 12, 5, 1);
    R("T", 6, 13, 5, 1);
    Q("m", 9, 12);
    RH("c", 5, 2, 7, 7);
    QH(0, 5, 2);
    QH(0, 11, 2);
    QH("c", 4, 3);
    QH("c", 4, 4);
    QH("C", 5, 8);
    QH("C", 6, 8);
    RH("s", 8, 4, 3, 4);
    QH("s", 11, 6);
    QH("h", 8, 4);
    QH("h", 9, 4);
    if (squint) {
      QH("e", 9, 6);
      QH("e", 10, 6);
    } else if (!blink) QH("e", 10, 6);
    if (pose === "throw") {
      R("t", 10, 9, 2, 1);
      Q("s", 12, 9);
      Q("s", 13, 9);
      Q("s", 13, 8);
    } else if (pose === "wind") {
      Q("t", 6, 9);
      Q("t", 5, 8);
      Q("t", 4, 7);
      Q("s", 3, 6);
      Q("s", 3, 5);
    } else if (pose === "hurt") {
      Q("t", 11, 10);
      Q("s", 12, 9);
      Q("t", 5, 10);
      Q("s", 4, 9);
    } else if (sit) {
      Q("t", 9, 11);
      Q("s", 10, 11);
    } else {
      const hx2 = walk ? (f === 1 ? 10 : f === 3 ? 6 : 8) : run ? (f === 0 ? 11 : f === 2 ? 5 : 8) : 8;
      Q("t", 8, 10);
      Q("t", 8, 11);
      Q("s", hx2, 12);
      if (run && (f === 0 || f === 2)) Q("t", hx2 > 8 ? 9 : 7, 11);
    }
  } else if (dir === "d") {
    R("C", 4, 9, 1, 6);
    R("C", 11, 9, 1, 6);
    R("t", 5, 9, 6, 5);
    R("b", 5, 12, 6, 1);
    Q("m", 7, 12);
    Q("m", 8, 12);
    R("T", 5, 13, 6, 1);
    RH("c", 4, 2, 8, 7);
    QH(0, 4, 2);
    QH(0, 11, 2);
    QH("c", 7, 1);
    QH("c", 8, 1);
    QH("c", 7, 0);
    RH("s", 5, 4, 6, 4);
    QH("c", 5, 4);
    QH("c", 10, 4);
    RH("h", 6, 4, 4, 1);
    if (squint) {
      QH("e", 5, 5);
      QH("e", 6, 6);
      QH("e", 10, 5);
      QH("e", 9, 6);
      QH("e", 7, 7);
      QH("e", 8, 7);
    } else if (!blink) {
      QH("e", 6, 6);
      QH("e", 9, 6);
    }
    RH("C", 5, 8, 6, 1);
    if (pose === "wind") {
      Q("t", 11, 8);
      Q("t", 12, 7);
      Q("s", 12, 6);
      Q("s", 13, 5);
      Q("t", 4, 10);
      Q("s", 4, 11);
    } else if (pose === "throw") {
      Q("t", 11, 10);
      Q("t", 12, 11);
      Q("s", 12, 12);
      Q("t", 4, 10);
      Q("s", 4, 11);
    } else if (pose === "hurt") {
      Q("t", 4, 9);
      Q("s", 3, 8);
      Q("t", 11, 9);
      Q("s", 12, 8);
    } else if (sit) {
      Q("s", 4, 11);
      Q("s", 11, 11);
    } else {
      let ly = 11,
        ry = 11;
      if (walk) {
        if (f === 1) {
          ly = 12;
          ry = 10;
        }
        if (f === 3) {
          ly = 10;
          ry = 12;
        }
      }
      if (run) {
        if (f === 0 || f === 1) {
          ly = 13;
          ry = 9;
        } else {
          ly = 9;
          ry = 13;
        }
      }
      Q("t", 4, 9);
      Q("t", 4, 10);
      Q("s", 4, ly);
      Q("t", 11, 9);
      Q("t", 11, 10);
      Q("s", 11, ry);
    }
  } else {
    R("C", 4, 9, 8, 6);
    R("c", 4, 9, 1, 5);
    R("c", 11, 9, 1, 5);
    if (run) {
      Q("C", 3, 13);
      Q("C", 12, 13);
    }
    R("b", 6, 10, 4, 3);
    Q("m", 8, 9);
    Q("m", 7, 9);
    RH("c", 4, 2, 8, 7);
    QH(0, 4, 2);
    QH(0, 11, 2);
    QH("c", 7, 1);
    QH("c", 8, 1);
    QH("c", 7, 0);
    RH("C", 7, 3, 2, 5);
    RH("C", 4, 7, 1, 2);
    RH("C", 11, 7, 1, 2);
    RH("h", 6, 8, 4, 1);
    R("T", 4, 14, 8, 1);
    if (pose === "wind") {
      Q("t", 12, 8);
      Q("s", 12, 7);
      Q("s", 13, 6);
    } else if (pose === "throw") {
      Q("t", 11, 6);
      Q("s", 11, 5);
      Q("s", 11, 4);
    } else if (pose === "hurt") {
      Q("s", 3, 8);
      Q("s", 12, 8);
    } else {
      let ly = 11,
        ry = 11;
      if (walk) {
        if (f === 1) {
          ly = 10;
          ry = 12;
        }
        if (f === 3) {
          ly = 12;
          ry = 10;
        }
      }
      if (run) {
        if (f === 0 || f === 1) {
          ly = 9;
          ry = 13;
        } else {
          ly = 13;
          ry = 9;
        }
      }
      Q("s", 3, ly);
      Q("s", 12, ry);
    }
  }
}

/* ---------- mob art (16x16, facing right) + boss (32x30) ---------- */
function mobArt(P: PX, type: MobType, pose: string, f: number) {
  const atk = pose === "attack" || pose === "tele";
  if (type === "rat") {
    const ln = pose === "attack" ? 1 : 0,
      b = pose === "move" && f ? -1 : 0;
    P.ps("r", [3, 11 + b, 2, 10 + b, 1, 10 + b, 0, 9 + b]);
    P.el("m", 7, 10.5 + b, 4.6, 2.7);
    P.r("l", 4, 12 + b, 6, 1);
    P.r("d", 5, 9 + b, 1, 1);
    P.r("m", 10 + ln, 8 + b, 3, 3);
    P.p("m", 13 + ln, 9 + b);
    P.p("m", 13 + ln, 10 + b);
    P.p("r", 14 + ln, 10 + b);
    P.p("l", 10 + ln, 7 + b);
    P.p("l", 11 + ln, 6 + b);
    P.p("e", 12 + ln, 9 + b);
    if (atk) {
      P.p("w", 13 + ln, 11 + b);
      P.p("w", 14 + ln, 11 + b);
    }
    if (pose === "move") P.ps("d", f ? [4, 13, 9, 13] : [5, 13, 10, 13]);
    else P.ps("d", [5, 13, 9, 13]);
  } else if (type === "eel") {
    const ph = f * 1.6,
      Y = (x: number) => Math.round(11 + 1.4 * Math.sin(x / 1.7 + ph));
    for (let x = 1; x <= 11; x++) {
      const y = Y(x);
      P.r("m", x, y - 1, 1, 2);
      P.p("l", x, y + 1);
      if (x % 3 === 0) P.p("d", x, y - 2);
    }
    const hy = Y(11) - 3 + (atk ? -2 : 0);
    P.r("m", 11, hy, 4, 3);
    P.r("m", 10, hy + 2, 2, 2);
    P.p("l", 12, hy + 2);
    P.p("e", 13, hy);
    P.ps("r", [11, hy - 1, 12, hy - 2, 10, hy - 1]);
    if (atk) {
      P.p("w", 15, hy + 1);
      P.p("d", 14, hy + 2);
    }
  } else if (type === "crab") {
    P.el("m", 8, 10, 5.6, 3.2);
    P.r("l", 5, 8, 6, 1);
    P.p("d", 8, 10);
    P.p("d", 6, 11);
    P.p("d", 10, 11);
    P.ps("d", f ? [2, 12, 3, 13, 13, 12, 12, 13, 4, 13, 11, 13] : [2, 13, 3, 12, 13, 13, 12, 12, 5, 13, 10, 13]);
    P.ps("d", [6, 6, 10, 6]);
    P.ps("w", [6, 5, 10, 5]);
    P.ps("e", [6, 4, 10, 4]);
    if (atk) {
      P.r("r", 0, 2, 3, 3);
      P.p(0, 1, 2);
      P.r("r", 13, 2, 3, 3);
      P.p(0, 14, 2);
      P.ps("r", [2, 5, 3, 6, 13, 5, 12, 6]);
    } else {
      P.r("r", 0, 7, 3, 3);
      P.p(0, 1, 7);
      P.r("r", 13, 7, 3, 3);
      P.p(0, 14, 7);
      P.ps("r", [3, 9, 12, 9]);
    }
  } else {
    const t = f % 2;
    P.el("m", 8, 10, 4.6, 4.3);
    P.el("l", 8, 10.6, 3, 2.8);
    P.p("w", 8, 11);
    P.ps("m", t ? [6, 5, 8, 4, 10, 5, 7, 6, 9, 6] : [5, 6, 7, 5, 9, 4, 10, 6, 8, 6]);
    P.ps("l", t ? [8, 5] : [9, 5]);
    P.ps("m", t ? [5, 14, 8, 15, 11, 14] : [6, 15, 9, 14, 11, 15]);
    P.ps("e", [6, 10, 10, 10]);
    if (atk) P.ps("e", [7, 12, 8, 12, 9, 12]);
  }
}
function bossArt(P: PX, pose: string, f: number) {
  const atk = pose === "attack" || pose === "tele",
    b = pose === "idle" && f ? 1 : 0;
  const lf = pose === "move" ? (f ? 1 : -1) : 0;
  P.r("d", 6, 23 + lf, 5, 6);
  P.r("d", 21, 23 - lf, 5, 6);
  P.r("l", 5, 28 + lf, 7, 1);
  P.r("l", 20, 28 - lf, 7, 1);
  P.el("m", 16, 16 + b, 12.5, 9.5);
  P.el("l", 16, 11 + b, 9, 3.2);
  P.el("m", 16, 12.5 + b, 9, 2.5);
  P.ps("d", [6, 18 + b, 8, 21 + b, 25, 18 + b, 23, 21 + b, 16, 24 + b]);
  for (const [x, y] of [
    [8, 8],
    [7, 7],
    [6, 6],
    [6, 5],
    [5, 4],
    [5, 3],
  ])
    P.p("l", x, y + b);
  for (const [x, y] of [
    [23, 8],
    [24, 7],
    [25, 6],
    [25, 5],
    [26, 4],
    [26, 3],
  ])
    P.p("l", x, y + b);
  P.r("d", 10, 15 + b, 12, 7);
  P.r("g", 11, 16 + b, 4, 2);
  P.r("g", 17, 16 + b, 4, 2);
  P.p("e", 13, 17 + b);
  P.p("e", 19, 17 + b);
  if (atk) {
    P.r("e", 12, 19 + b, 8, 3);
    P.ps("w", [12, 19 + b, 14, 19 + b, 16, 19 + b, 18, 19 + b]);
  } else P.r("e", 13, 20 + b, 6, 1);
  if (atk) {
    P.el("r", 4, 8, 3.4, 4);
    P.el("r", 28, 8, 3.4, 4);
    P.ps("r", [5, 12, 6, 13, 26, 12, 25, 13]);
  } else {
    P.el("r", 3, 19 + b, 3.4, 4.4);
    P.el("r", 29, 19 + b, 3.4, 4.4);
  }
  P.ps("w", [12, 10 + b, 16, 9 + b, 20, 10 + b]);
}
const OBJ_SZ: Record<string, [number, number]> = { heart: [7, 7], star: [7, 7], bomb: [9, 9], fire: [12, 11], chest: [14, 12], flame: [5, 8] };
function objArt(P: PX, name: string, f: number) {
  if (name === "heart") {
    P.ps("h", [1, 1, 2, 1, 4, 1, 5, 1]);
    P.r("h", 0, 2, 7, 2);
    P.r("h", 1, 4, 5, 1);
    P.r("h", 2, 5, 3, 1);
    P.p("h", 3, 6);
    P.p("y", 1, 2);
    P.ps("H", [5, 3, 4, 4]);
  } else if (name === "star") {
    if (f % 2) {
      P.ps("m", [3, 0, 3, 1, 3, 2, 0, 3, 1, 3, 2, 3, 3, 3, 4, 3, 5, 3, 6, 3, 3, 4, 3, 5, 3, 6]);
      P.p("M", 3, 3);
    } else {
      P.ps("m", [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 6, 0, 5, 1, 4, 2, 2, 4, 1, 5, 0, 6]);
      P.p("M", 3, 3);
    }
  } else if (name === "bomb") {
    P.el("d", 4.5, 5.5, 3.6, 3.6);
    P.p("M", 3, 4);
    P.p("m", 3, 3);
    P.ps("w", [6, 1, 7, 0]);
    P.p(f % 2 ? "f" : "F", 8, 0);
  } else if (name === "fire") {
    P.r("W", 1, 9, 10, 2);
    P.ps("w", [0, 8, 11, 8, 2, 10, 9, 10]);
    const t = f % 3;
    P.el("F", 6, 6.5, 3.6, 3.6);
    P.ps("F", t === 0 ? [5, 2, 6, 1] : t === 1 ? [6, 2, 7, 1, 4, 3] : [5, 1, 6, 2, 8, 3]);
    P.el("f", 6, 7, 2, 2.4);
    P.ps("y", [6, 7, t === 1 ? 5 : 6, 6]);
  } else if (name === "chest") {
    if (f) {
      P.r("W", 0, 2, 14, 3);
      P.r("w", 1, 3, 12, 1);
      P.r("d", 1, 5, 12, 1);
    } else {
      P.r("w", 0, 3, 14, 3);
      P.r("W", 0, 5, 14, 1);
    }
    P.r("w", 0, 6, 14, 6);
    P.r("W", 0, 8, 14, 1);
    P.r("g", 6, f ? 6 : 4, 2, 3);
    P.ps("G", [0, 6, 13, 6, 0, 11, 13, 11]);
  } else if (name === "flame") {
    const t = f % 3;
    P.el("F", 2.5, 4.5, 2.2, 3.2);
    P.ps("F", t === 0 ? [2, 0] : t === 1 ? [3, 0, 1, 1] : [1, 0, 3, 1]);
    P.el("f", 2.5, 5, 1.2, 1.8);
    P.p("y", 2, 5);
  }
}

/* ---------- every sprite the phone asks for, by key ---------- */
type Job = { key: string; make: (look: Look) => Built };
const jobs: Job[] = [];
const HERO_POSES: [string, number][] = [
  ["idle", 3],
  ["walk", 4],
  ["run", 4],
  ["wind", 1],
  ["throw", 1],
  ["hurt", 1],
  ["roll", 4],
  ["sit", 1],
  ["fall", 1],
];
for (const d of ["d", "u", "r"])
  for (const [pose, n] of HERO_POSES)
    for (let f = 0; f < n; f++)
      for (const flash of pose === "hurt" || pose === "roll" ? [0, 1] : [0])
        jobs.push({ key: `h|${d}|${pose}|${f}|${flash}`, make: (look) => build(16, 20, heroPal(look), (P) => heroArt(P, d, pose, f), { flash: !!flash }) });
for (let z = 0; z < ART_FLOORS; z++) {
  for (const type of ZONES[z].mobs)
    for (const pose of ["idle", "move", "tele"])
      for (let f = 0; f < 2; f++)
        for (const flash of [0, 1]) jobs.push({ key: `m|${z}|${type}|${pose}|${f}|${flash}`, make: (look) => build(16, 16, mobPal(type, z, false, look), (P) => mobArt(P, type, pose, f), { flash: !!flash }) });
  for (const pose of ["idle", "move", "tele", "attack"])
    for (let f = 0; f < 2; f++)
      for (const flash of [0, 1]) jobs.push({ key: `B|${z}|${pose}|${f}|${flash}`, make: (look) => build(32, 30, mobPal(ZONES[z].mobs[0], z, true, look), (P) => bossArt(P, pose, f), { flash: !!flash }) });
}
for (const [name, n] of [
  ["heart", 1],
  ["star", 2],
  ["bomb", 2],
  ["fire", 3],
  ["chest", 2],
  ["flame", 3],
] as [string, number][])
  for (let f = 0; f < n; f++) jobs.push({ key: `o|${name}|${f}`, make: (look) => build(OBJ_SZ[name][0], OBJ_SZ[name][1], objPal(look), (P) => objArt(P, name, f)) });

/* Shelf-pack by height, the same places for every skin (the sizes do not change with the skin). */
const SHEET_W = 512;
const sizes = jobs.map((j) => {
  const b = j.make("stone");
  return { key: j.key, w: b.w, h: b.h };
});
const order = sizes.map((_, i) => i).sort((a, b) => sizes[b].h - sizes[a].h || sizes[b].w - sizes[a].w);
const place: Record<string, [number, number, number, number]> = {};
let sx = 0,
  sy = 0,
  shelf = 0;
for (const i of order) {
  const s = sizes[i];
  if (sx + s.w > SHEET_W) {
    sx = 0;
    sy += shelf + 1;
    shelf = 0;
  }
  place[s.key] = [sx, sy, s.w, s.h];
  sx += s.w + 1;
  shelf = Math.max(shelf, s.h);
}
const SHEET_H = sy + shelf;
console.log(`sprites: ${jobs.length}, sheet ${SHEET_W}x${SHEET_H} (x${SPR_S})`);

/* ---------- THE STYLES (owner, 2026-11-29: "a whole different art style", not a tint) ----------
 * A styled look is painted as its family, then redrawn here pixel by pixel: POCKET to four greens
 * with the shading dithered, 1-BIT to black and white dithered, BLUEPRINT to its edges in white on
 * the blue. Sprites are redrawn without the dither, so they stay solid against the floor. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const POCKET_RGB = POCKET.map((c) => rgb(c));
const BLUE_RGB = { ground: rgb(BLUE.ground), deep: rgb(BLUE.deep), line: rgb(BLUE.line), grid: rgb(BLUE.grid) };
/* Light, 0 to 1, stretched over what a painted floor uses (its stone runs dark). */
const stretch = (l: number, lo: number, hi: number) => Math.max(0, Math.min(1, (l - lo) / (hi - lo)));
function restyle(d: Uint8ClampedArray, W: number, H: number, st: Style, sprite: boolean) {
  const L = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) L[i] = d[i * 4 + 3] ? lumOf([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]) : -1;
  const put = (i: number, c: [number, number, number]) => {
    d[i * 4] = c[0];
    d[i * 4 + 1] = c[1];
    d[i * 4 + 2] = c[2];
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (L[i] < 0) continue;
      const th = sprite ? 0.5 : BAYER[(y % 4) * 4 + (x % 4)];
      if (st === "pocket") {
        const l = sprite ? L[i] : stretch(L[i], 0.06, 0.5);
        const v = l * 3,
          k = Math.min(3, Math.floor(v) + (v - Math.floor(v) > th ? 1 : 0));
        put(i, POCKET_RGB[k]);
      } else if (st === "onebit") {
        /* three tones, no noise: white, a 50% checker, black (the old paint program's fills) */
        const l = sprite ? L[i] : stretch(L[i], 0.05, 0.46);
        const hi = sprite ? 0.42 : 0.4,
          lo = sprite ? 0.08 : 0.33;
        const on = (sprite ? L[i] : l) < lo ? false : l > hi ? true : (x + y) % 2 === 0;
        put(i, on ? [255, 255, 255] : [0, 0, 0]);
      } else {
        /* an edge: a neighbour of another light, or the edge of the drawing */
        let edge = false;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const xx = x + dx,
            yy = y + dy;
          const n = xx < 0 || yy < 0 || xx >= W || yy >= H ? -1 : L[yy * W + xx];
          if ((n < 0 && sprite) || (n >= 0 && Math.abs(n - L[i]) > (sprite ? 0.12 : 0.09) && (L[i] > n || sprite))) edge = true;
        }
        if (edge) put(i, BLUE_RGB.line);
        else if (sprite) put(i, L[i] > 0.5 ? BLUE_RGB.ground : BLUE_RGB.deep);
        else put(i, x % 16 === 0 || y % 16 === 0 ? BLUE_RGB.grid : L[i] < 0.4 ? BLUE_RGB.deep : BLUE_RGB.ground);
      }
    }
}

for (const look of LOOK_IDS) {
  const cv = createCanvas(SHEET_W * SPR_S, SHEET_H * SPR_S);
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  const st = styleOf(look);
  for (const j of jobs) {
    const b = j.make(look);
    if (st) restyle(b.data, b.w, b.h, st, true);
    const [x, y] = place[j.key];
    for (let yy = 0; yy < b.h; yy++)
      for (let xx = 0; xx < b.w; xx++) {
        const i = (yy * b.w + xx) * 4;
        if (!b.data[i + 3]) continue;
        g.fillStyle = `rgb(${b.data[i]},${b.data[i + 1]},${b.data[i + 2]})`;
        g.fillRect((x + xx) * SPR_S, (y + yy) * SPR_S, SPR_S, SPR_S);
      }
  }
  writeFileSync(ASSETS + `${look}-sprites.png`, await small(cv.toBuffer("image/png")));
}

/* ---------- floor painting ---------- */
type Px = (col: string, x: number, y: number, w?: number, h?: number) => void;
function floorTile(px: Px, X: number, Y: number, x: number, y: number, P: ReturnType<typeof zonePal>, pat: number, S0: number) {
  const h = (a: number, b: number) => hash2(x * 16 + a, y * 16 + b, S0);
  if (pat === 0) {
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        const sx = X + i * 8,
          sy = Y + j * 8;
        px(h(i, j) < 0.5 ? P.fl : P.fa, sx, sy, 8, 8);
        px(P.fd, sx + 7, sy, 1, 8);
        px(P.fd, sx, sy + 7, 8, 1);
        if (h(i + 5, j) < 0.6) px(P.fh, sx, sy, 4, 1);
        if (h(i, j + 5) < 0.15) px(P.fd, sx + 2, sy + 3, 3, 1);
      }
  } else if (pat === 1) {
    for (let r = 0; r < 4; r++) {
      const off = ((r + y) % 2) * 4;
      px(P.fl, X, Y + r * 4, TS, 4);
      for (let b = -off; b < TS; b += 8) {
        px(h(b + 8, r) < 0.5 ? P.fa : P.fl, X + Math.max(0, b), Y + r * 4, Math.min(8, TS - Math.max(0, b)), 3);
        if (b >= 0) px(P.fd, X + b, Y + r * 4, 1, 4);
        if (h(b + 20, r) < 0.4) px(P.fh, X + Math.max(0, b) + 1, Y + r * 4, 2, 1);
      }
      px(P.fd, X, Y + r * 4 + 3, TS, 1);
    }
  } else if (pat === 2) {
    px(P.fl, X, Y, TS, TS);
    for (let k = 0; k < 4; k++) {
      const sx = X + k * 4;
      if (h(k, 0) < 0.4) px(P.fa, sx, Y, 3, TS);
      px(P.fd, sx + 3, Y, 1, TS);
      const cut = Math.floor(h(k, 1) * 14);
      px(P.fd, sx, Y + cut, 3, 1);
      px(P.fh, sx + 1, Y + ((cut + 4) % 16), 1, 1);
      if (h(k, 2) < 0.3) px(P.fa, sx + 1, Y + ((cut + 8) % 16), 1, 3);
    }
  } else if (pat === 3) {
    px(P.fd, X, Y, TS, TS);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++) {
        const cx = X + 1 + i * 5 + Math.floor(h(i, j) * 2),
          cy = Y + 1 + j * 5 + Math.floor(h(j, i + 9) * 2);
        px(h(i + 3, j + 3) < 0.5 ? P.fl : P.fa, cx, cy, 4, 4);
        px(P.fh, cx, cy, 2, 1);
        px(P.fd, cx, cy, 1, 1);
        px(P.fd, cx + 3, cy + 3, 1, 1);
      }
  } else {
    const alt = (x + y) % 2 === 0;
    px(alt ? P.fl : P.fa, X, Y, TS, TS);
    px(P.fd, X + 15, Y, 1, TS);
    px(P.fd, X, Y + 15, TS, 1);
    px(P.fh, X, Y, 15, 1);
    px(P.fh, X, Y, 1, 15);
    if (alt) {
      px(P.fd, X + 7, Y + 6, 2, 1);
      px(P.fd, X + 6, Y + 7, 4, 2);
      px(P.fd, X + 7, Y + 9, 2, 1);
    }
  }
}
function renderFloor(fl: Floor, look: Look, g: SKRSContext2D) {
  const fam = famOf(look),
    I = inkOf(look);
  const P = zonePal(fl.zi, look),
    pat = ZONES[fl.zi].pat,
    S0 = fl.seed,
    mw = fl.mw;
  const T0 = (x: number, y: number) => (x < 0 || y < 0 || x >= mw || y >= fl.mh ? 0 : fl.t[y * mw + x]);
  const px: Px = (col, x, y, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  for (let y = 0; y < fl.mh; y++)
    for (let x = 0; x < mw; x++) {
      const v = T0(x, y),
        X = x * TS,
        Y = y * TS;
      if (v === 1) {
        floorTile(px, X, Y, x, y, P, pat, S0);
        if (T0(x, y - 1) === 2) {
          g.fillStyle = rgba(rgb(P.wt), 0.45);
          g.fillRect(X, Y, TS, 3);
          g.fillStyle = rgba(rgb(P.wt), 0.2);
          g.fillRect(X, Y + 3, TS, 2);
        }
        if (T0(x - 1, y) === 2) {
          g.fillStyle = rgba(rgb(P.wt), 0.25);
          g.fillRect(X, Y, 2, TS);
        }
      } else if (v === 2) {
        if (T0(x, y + 1) === 1) {
          px(P.wt, X, Y, TS, 4);
          px(P.wl, X, Y + 3, TS, 1);
          px(P.wf, X, Y + 4, TS, 12);
          for (let r = 0; r < 3; r++) {
            const by = Y + 4 + r * 4,
              off = ((r + y) % 2) * 4;
            px(P.wd, X, by + 3, TS, 1);
            for (let bx = off; bx < TS; bx += 8) {
              px(P.wd, X + bx, by, 1, 3);
              if (hash2(x * 4 + bx, y * 3 + r, S0) < 0.5) px(P.wl, X + bx + 1, by, 3, 1);
              if (hash2(x * 7 + bx, y * 5 + r, S0 + 3) < 0.18) px(P.wd, X + bx + 3, by + 1, 2, 1);
            }
          }
          px(P.wd, X, Y + 15, TS, 1);
        } else {
          px(P.wt, X, Y, TS, TS);
          if (fam === "ink") {
            px(P.wl, X, Y, TS, TS);
            for (let k = 0; k < TS; k++) for (let j = 0; j < TS; j++) if ((X + k + Y + j) % 4 === 0) px(P.wd, X + k, Y + j);
          } else
            for (let k = 0; k < 5; k++) {
              const hx = Math.floor(hash2(x, y * 9 + k, S0) * 14),
                hy = Math.floor(hash2(x * 3 + k, y, S0) * 14);
              px(P.wd, X + hx + 1, Y + hy + 1);
            }
          if (T0(x - 1, y) === 1) px(P.wl, X, Y, 1, TS);
          if (T0(x + 1, y) === 1) px(P.wl, X + TS - 1, Y, 1, TS);
          if (T0(x, y - 1) === 1) px(P.wl, X, Y, TS, 1);
        }
      }
    }
  const O = objPal(look);
  // a rug / inlay / pond in the middle of every fight room, a hanging on the wall between torches
  for (const r of fl.rooms) {
    if (r.kind === "ante" || r.kind === "side") continue;
    const big = r.kind === "boss",
      ix = (r.x + (big ? 4 : 3)) * TS,
      iy = (r.y + 3) * TS,
      iw = (r.w - (big ? 8 : 6)) * TS,
      ih = (r.h - 6) * TS;
    if (iw > TS * 2 && ih > TS * 2) {
      if (fam === "stone") {
        g.fillStyle = rgba(rgb(hsl(ZONES[fl.zi].hue + 180, 40, 24)), 0.85);
        g.fillRect(ix, iy, iw, ih);
        g.fillStyle = rgba(rgb(hsl(45, 60, 52)), 0.8);
        g.fillRect(ix + 3, iy + 3, iw - 6, 1);
        g.fillRect(ix + 3, iy + ih - 4, iw - 6, 1);
        g.fillRect(ix + 3, iy + 3, 1, ih - 6);
        g.fillRect(ix + iw - 4, iy + 3, 1, ih - 6);
        for (let k = ix + 8; k < ix + iw - 8; k += 8) {
          g.fillRect(k, iy + 1, 2, 1);
          g.fillRect(k, iy + ih - 2, 2, 1);
        }
        if (big) {
          g.beginPath();
          g.ellipse(ix + iw / 2, iy + ih / 2, iw * 0.22, ih * 0.24, 0, 0, 7);
          g.strokeStyle = rgba(rgb(hsl(45, 60, 52)), 0.8);
          g.lineWidth = 2;
          g.stroke();
        }
      } else if (fam === "moss") {
        g.fillStyle = rgba(rgb(P.water), 0.55);
        g.beginPath();
        g.ellipse(ix + iw / 2, iy + ih / 2, iw / 2, ih / 2, 0, 0, 7);
        g.fill();
        g.fillStyle = rgba(rgb(P.waterHi), 0.5);
        for (let k = 0; k < 6; k++) {
          const a = hash2(r.id, k, S0) * 6.28;
          g.fillRect(Math.round(ix + iw / 2 + Math.cos(a) * iw * 0.3), Math.round(iy + ih / 2 + Math.sin(a) * ih * 0.3), 4, 1);
        }
        g.fillStyle = hsl(110, 45, 34);
        for (let k = 0; k < 5; k++) {
          const a = hash2(r.id, k + 9, S0) * 6.28;
          g.beginPath();
          g.ellipse(ix + iw / 2 + Math.cos(a) * iw * 0.36, iy + ih / 2 + Math.sin(a) * ih * 0.36, 4, 2.5, 0, 0, 7);
          g.fill();
        }
      } else {
        g.strokeStyle = rgba(rgb(I.ink), 0.55);
        g.lineWidth = 1;
        g.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1);
        g.strokeRect(ix + 3.5, iy + 3.5, iw - 7, ih - 7);
        g.fillStyle = rgba(rgb(I.acc), 0.18);
        g.fillRect(ix + 4, iy + 4, iw - 8, ih - 8);
      }
    }
    const tx0 = new Set(r.torches.map((t) => t.tx));
    for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
      const ty = r.y - 1;
      if (tx0.has(x) || tx0.has(x - 1) || tx0.has(x + 1) || T0(x, ty) !== 2 || hash2(x, ty, S0 + 11) > 0.3) continue;
      const X = x * TS,
        Y = ty * TS;
      if (fam === "stone") {
        const c = hsl(ZONES[fl.zi].hue + (x % 2 ? 0 : 180), 50, 36);
        px(P.k, X + 3, Y + 4, 10, 11);
        px(c, X + 4, Y + 4, 8, 9);
        px(hsl(45, 60, 55), X + 4, Y + 4, 8, 1);
        px(c, X + 4, Y + 13, 3, 1);
        px(c, X + 9, Y + 13, 3, 1);
        px(hsl(45, 60, 55), X + 7, Y + 8, 2, 2);
      } else if (fam === "moss") {
        const c = hsl(105, 40, 30),
          c2 = hsl(95, 50, 44);
        for (let k = 0; k < 4; k++) {
          const vx = X + 2 + k * 4,
            len = 5 + Math.floor(hash2(x, k, S0) * 9);
          px(c, vx, Y + 4, 1, len);
          px(c2, vx + 1, Y + 4 + Math.floor(len / 2), 1, 1);
          px(c2, vx - 1, Y + 4 + len - 1, 1, 1);
        }
      } else {
        px(I.ink, X + 3, Y + 6, 10, 8);
        px(I.paper, X + 4, Y + 7, 8, 6);
        px(I.acc, X + 5, Y + 10, 6, 2);
        px(I.ink, X + 6, Y + 8, 1, 1);
      }
    }
  }
  for (const d of fl.deco) {
    const X = d.x * TS,
      Y = d.y * TS;
    if (d.kind === "crate") {
      px(P.k, X + 2, Y + 3, 12, 11);
      px(O.w, X + 3, Y + 4, 10, 9);
      px(O.W, X + 3, Y + 8, 10, 1);
      px(O.W, X + 7, Y + 4, 1, 9);
      px(hsl(30, 40, 55), X + 3, Y + 4, 10, 1);
    } else if (d.kind === "puddle") {
      g.fillStyle = P.water;
      g.beginPath();
      g.ellipse(X + 8, Y + 9, 6 + d.v * 3, 3.5, 0, 0, 7);
      g.fill();
      px(P.waterHi, X + 5, Y + 8, 3, 1);
      px(P.waterHi, X + 10, Y + 10, 2, 1);
    } else if (d.kind === "bones") {
      const b = fam === "ink" ? I.paper : "#d8d0bc";
      px(b, X + 3, Y + 9, 7, 1);
      px(b, X + 2, Y + 8, 1, 3);
      px(b, X + 10, Y + 8, 1, 3);
      px(b, X + 10, Y + 5, 3, 3);
      px(P.k, X + 11, Y + 6, 1, 1);
    } else if (d.kind === "web") {
      g.fillStyle = rgba(fam === "ink" ? rgb(I.ink) : [220, 220, 230], 0.45);
      for (let k = 0; k < 9; k++) {
        g.fillRect(X + k, Y + k, 1, 1);
        g.fillRect(X + k, Y, 1, 1);
        g.fillRect(X, Y + k, 1, 1);
      }
      g.fillRect(X + 4, Y + 1, 1, 3);
      g.fillRect(X + 1, Y + 4, 3, 1);
    } else if (d.kind === "crystal") {
      const c1 = fam === "ink" ? I.acc : hsl(190, 60, 70),
        c2 = fam === "ink" ? "#7fc0e6" : hsl(190, 70, 88);
      px(P.k, X + 5, Y + 4, 5, 10);
      px(c1, X + 6, Y + 5, 3, 8);
      px(c2, X + 6, Y + 5, 1, 6);
      px(c1, X + 10, Y + 9, 2, 4);
      px(c2, X + 10, Y + 9, 1, 2);
    } else if (d.kind === "barrel") {
      const w = fam === "ink" ? "#e8dcc0" : O.w,
        W2 = fam === "ink" ? I.ink : O.W;
      px(P.k, X + 3, Y + 3, 10, 12);
      px(w, X + 4, Y + 4, 8, 10);
      px(W2, X + 4, Y + 6, 8, 1);
      px(W2, X + 4, Y + 11, 8, 1);
      px(fam === "ink" ? I.paper : hsl(30, 40, 55), X + 5, Y + 4, 2, 10);
    } else if (d.kind === "rubble") {
      const a = fam === "ink" ? "#7a7266" : P.wl,
        b = P.wd;
      px(b, X + 2, Y + 10, 5, 4);
      px(a, X + 3, Y + 10, 3, 2);
      px(b, X + 8, Y + 11, 4, 3);
      px(a, X + 8, Y + 11, 2, 1);
      px(b, X + 6, Y + 7, 3, 3);
      px(a, X + 6, Y + 7, 2, 1);
    } else if (d.kind === "growth") {
      if (fam === "moss") {
        px(hsl(15, 60, 48), X + 4, Y + 6, 5, 3);
        px(hsl(40, 70, 80), X + 5, Y + 6, 1, 1);
        px(hsl(40, 30, 80), X + 6, Y + 9, 1, 4);
        px(hsl(15, 60, 48), X + 9, Y + 9, 3, 2);
        px(hsl(40, 30, 80), X + 10, Y + 11, 1, 2);
      } else if (fam === "ink") {
        for (let k = 0; k < 5; k++) px(I.ink, X + 3 + k * 2, Y + 9 - (k % 2) * 2, 1, 4 + (k % 2) * 2);
      } else {
        const c = hsl(ZONES[fl.zi].hue + 60, 30, 30);
        px(c, X + 2, Y + 11, 12, 2);
        px(c, X + 4, Y + 9, 3, 2);
        px(c, X + 9, Y + 10, 4, 1);
        px(hsl(ZONES[fl.zi].hue + 60, 35, 42), X + 5, Y + 9, 1, 1);
      }
    } else if (d.kind === "skulls") {
      const b = fam === "ink" ? I.paper : "#d8d0bc";
      for (const [ox, oy] of [
        [3, 9],
        [8, 10],
        [5, 6],
      ]) {
        px(P.k, X + ox - 1, Y + oy - 1, 6, 5);
        px(b, X + ox, Y + oy, 4, 3);
        px(P.k, X + ox, Y + oy + 1, 1, 1);
        px(P.k, X + ox + 2, Y + oy + 1, 1, 1);
      }
    } else if (d.kind === "candle") {
      const c = fam === "ink" ? I.paper : "#e8dcc0";
      px(c, X + 5, Y + 9, 2, 4);
      px(c, X + 9, Y + 7, 2, 6);
      px(O.F, X + 5, Y + 8, 2, 1);
      px(O.F, X + 9, Y + 6, 2, 1);
    }
  }
  // the stair you came down
  const sx0 = fl.arr.x * TS,
    sy0 = fl.arr.y * TS;
  for (let k = 0; k < 4; k++) {
    px(P.fd, sx0, sy0 + k * 4, TS, 4);
    px(P.fh, sx0 + 1, sy0 + k * 4, TS - 2, 1);
    px(P.wd, sx0, sy0 + k * 4 + 3, TS, 1);
  }
  // camp ring of stones
  const fx0 = fl.fire.x,
    fy0 = fl.fire.y;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.283;
    px(P.wd, Math.round(fx0 + Math.cos(a) * 8) - 1, Math.round(fy0 + Math.sin(a) * 4) - 1, 3, 2);
  }
}

/* THE BLUEPRINT drawn from the plan itself, not from a painting: the floor a faint grid on the
 * blue, the walls hatched, a white line wherever floor meets wall, each fight room's inlay and the
 * small things drawn as white outlines. */
function renderBlueprint(fl: Floor, g: SKRSContext2D) {
  const mw = fl.mw;
  const T0 = (x: number, y: number) => (x < 0 || y < 0 || x >= mw || y >= fl.mh ? 0 : fl.t[y * mw + x]);
  const px = (col: string, x: number, y: number, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  for (let y = 0; y < fl.mh; y++)
    for (let x = 0; x < mw; x++) {
      const v = T0(x, y),
        X = x * TS,
        Y = y * TS;
      if (v === 1) {
        px(BLUE.ground, X, Y, TS, TS);
        px(BLUE.grid, X, Y, TS, 1);
        px(BLUE.grid, X, Y, 1, TS);
        if (hash2(x, y, fl.seed) < 0.08) px(BLUE.grid, X + 7, Y + 7, 2, 2);
      } else if (v === 2) {
        px(BLUE.deep, X, Y, TS, TS);
        for (let k = 0; k < TS; k++) for (let j = 0; j < TS; j++) if ((X + k - (Y + j) + 4096) % 6 === 0) px(BLUE.grid, X + k, Y + j);
        /* the line where it meets the floor, two pixels, on the wall's side */
        if (T0(x, y + 1) === 1) px(BLUE.line, X, Y + TS - 2, TS, 2);
        if (T0(x, y - 1) === 1) px(BLUE.line, X, Y, TS, 2);
        if (T0(x - 1, y) === 1) px(BLUE.line, X, Y, 2, TS);
        if (T0(x + 1, y) === 1) px(BLUE.line, X + TS - 2, Y, 2, TS);
      }
    }
  g.strokeStyle = BLUE.line;
  g.lineWidth = 1;
  for (const r of fl.rooms) {
    if (r.kind === "ante" || r.kind === "side") continue;
    const big = r.kind === "boss",
      ix = (r.x + (big ? 4 : 3)) * TS,
      iy = (r.y + 3) * TS,
      iw = (r.w - (big ? 8 : 6)) * TS,
      ih = (r.h - 6) * TS;
    if (iw > TS * 2 && ih > TS * 2) {
      g.setLineDash([4, 3]);
      g.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1);
      g.setLineDash([]);
      if (big) {
        g.beginPath();
        g.ellipse(ix + iw / 2, iy + ih / 2, iw * 0.22, ih * 0.24, 0, 0, 7);
        g.stroke();
        g.beginPath();
        g.moveTo(ix + iw / 2 - 6, iy + ih / 2);
        g.lineTo(ix + iw / 2 + 6, iy + ih / 2);
        g.moveTo(ix + iw / 2, iy + ih / 2 - 6);
        g.lineTo(ix + iw / 2, iy + ih / 2 + 6);
        g.stroke();
      }
    }
  }
  for (const d of fl.deco) {
    const X = d.x * TS,
      Y = d.y * TS;
    g.beginPath();
    if (d.kind === "crate" || d.kind === "barrel") g.rect(X + 3.5, Y + 4.5, 9, 9);
    else if (d.kind === "puddle") g.ellipse(X + 8, Y + 9, 5 + d.v * 3, 3, 0, 0, 7);
    else if (d.kind === "crystal") {
      g.moveTo(X + 8, Y + 3);
      g.lineTo(X + 11, Y + 9);
      g.lineTo(X + 8, Y + 14);
      g.lineTo(X + 5, Y + 9);
      g.closePath();
    } else {
      g.moveTo(X + 4, Y + 12);
      g.lineTo(X + 12, Y + 6);
    }
    g.stroke();
  }
  const sx0 = fl.arr.x * TS,
    sy0 = fl.arr.y * TS;
  for (let k = 0; k < 4; k++) px(BLUE.line, sx0 + 1, sy0 + k * 4 + 2, TS - 2, 1);
  g.beginPath();
  g.ellipse(fl.fire.x, fl.fire.y, 8, 4, 0, 0, 7);
  g.stroke();
}

/* 1-BIT drawn from the plan too: a white floor with a sparse stipple, the wall faces black brick
 * with white mortar, each fight room's inlay a 50% checker framed in black, the small things in
 * black outline: the fills of an old paint program, no noise. */
function renderOnebit(fl: Floor, g: SKRSContext2D) {
  const mw = fl.mw;
  const T0 = (x: number, y: number) => (x < 0 || y < 0 || x >= mw || y >= fl.mh ? 0 : fl.t[y * mw + x]);
  const px = (col: string, x: number, y: number, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  const K = "#000000",
    Wh = "#ffffff";
  for (let y = 0; y < fl.mh; y++)
    for (let x = 0; x < mw; x++) {
      const v = T0(x, y),
        X = x * TS,
        Y = y * TS;
      if (v === 1) {
        px(Wh, X, Y, TS, TS);
        for (let j = 0; j < TS; j += 4) for (let k = (j / 4) % 2 ? 2 : 0; k < TS; k += 4) if (hash2(x * 16 + k, y * 16 + j, fl.seed) < 0.55) px(K, X + k, Y + j);
        if (T0(x, y - 1) === 2) px(K, X, Y, TS, 2);
      } else if (v === 2) {
        px(K, X, Y, TS, TS);
        if (T0(x, y + 1) === 1)
          for (let r = 0; r < 4; r++) {
            px(Wh, X, Y + r * 4 + 3, TS, 1);
            for (let b = (r + y) % 2 ? 4 : 0; b < TS; b += 8) px(Wh, X + b, Y + r * 4, 1, 3);
          }
        else {
          if (T0(x - 1, y) === 1) px(Wh, X, Y, 1, TS);
          if (T0(x + 1, y) === 1) px(Wh, X + TS - 1, Y, 1, TS);
        }
      }
    }
  for (const r of fl.rooms) {
    if (r.kind === "ante" || r.kind === "side") continue;
    const big = r.kind === "boss",
      ix = (r.x + (big ? 4 : 3)) * TS,
      iy = (r.y + 3) * TS,
      iw = (r.w - (big ? 8 : 6)) * TS,
      ih = (r.h - 6) * TS;
    if (iw > TS * 2 && ih > TS * 2) {
      px(K, ix, iy, iw, ih);
      px(Wh, ix + 1, iy + 1, iw - 2, ih - 2);
      px(K, ix + 2, iy + 2, iw - 4, ih - 4);
      for (let y = iy + 3; y < iy + ih - 3; y++) for (let x = ix + 3; x < ix + iw - 3; x++) if ((x + y) % 2 === 0) px(Wh, x, y);
      if (big) {
        g.strokeStyle = K;
        g.lineWidth = 3;
        g.beginPath();
        g.ellipse(ix + iw / 2, iy + ih / 2, iw * 0.22, ih * 0.24, 0, 0, 7);
        g.stroke();
      }
    }
  }
  g.strokeStyle = K;
  g.lineWidth = 1;
  for (const d of fl.deco) {
    const X = d.x * TS,
      Y = d.y * TS;
    g.beginPath();
    if (d.kind === "crate" || d.kind === "barrel") {
      px(K, X + 3, Y + 4, 10, 10);
      px(Wh, X + 4, Y + 5, 8, 8);
      px(K, X + 4, Y + 8, 8, 1);
    } else if (d.kind === "puddle") {
      g.ellipse(X + 8.5, Y + 9.5, 5 + d.v * 3, 3, 0, 0, 7);
      g.stroke();
    } else px(K, X + 5, Y + 9, 6, 2);
  }
  const sx0 = fl.arr.x * TS,
    sy0 = fl.arr.y * TS;
  for (let k = 0; k < 4; k++) px(K, sx0, sy0 + k * 4 + 3, TS, 1);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.283;
    px(K, Math.round(fl.fire.x + Math.cos(a) * 8) - 1, Math.round(fl.fire.y + Math.sin(a) * 4) - 1, 3, 2);
  }
}

/* ---------- each floor, in chunks ---------- */
const chunks = Object.fromEntries(LOOK_IDS.map((l) => [l, []])) as unknown as Record<Look, { f: number; x: number; y: number; w: number; h: number; file: string }[]>;
let bytes = 0;
for (let f = 0; f < ART_FLOORS; f++) {
  /* Stand-in specs of the run's kinds: room, room, boss (game.ts buildRun). */
  const fl = genFloor(f, [...Array.from({ length: T.roomsBy[f] }, () => ({ kind: "mob" as const })), { kind: "boss" as const }], FLOOR_SEED(f));
  for (const look of LOOK_IDS) {
    const W = fl.mw * TS,
      H = fl.mh * TS;
    const full = createCanvas(W, H);
    const g = full.getContext("2d");
    const st = styleOf(look);
    if (st === "blueprint") renderBlueprint(fl, g);
    else if (st === "onebit") renderOnebit(fl, g);
    else renderFloor(fl, look, g);
    if (st === "pocket") {
      const im = g.getImageData(0, 0, W, H);
      restyle(im.data, W, H, st, false);
      g.putImageData(im, 0, 0);
    }
    const img = g.getImageData(0, 0, W, H);
    const C = CHUNK * TS;
    for (let cy = 0; cy * C < H; cy++)
      for (let cx = 0; cx * C < W; cx++) {
        const x0 = cx * C,
          y0 = cy * C,
          w = Math.min(C, W - x0),
          h = Math.min(C, H - y0);
        let any = false;
        for (let y = y0; y < y0 + h && !any; y++) for (let x = x0; x < x0 + w; x++) if (img.data[(y * W + x) * 4 + 3]) {
          any = true;
          break;
        }
        if (!any) continue;
        const out = createCanvas(w * FLOOR_S, h * FLOOR_S);
        const o = out.getContext("2d");
        o.imageSmoothingEnabled = false;
        o.drawImage(full, x0, y0, w, h, 0, 0, w * FLOOR_S, h * FLOOR_S);
        const file = `${look}-f${f}-${cx}-${cy}.png`;
        const buf = await small(out.toBuffer("image/png"));
        bytes += buf.length;
        writeFileSync(ASSETS + file, buf);
        chunks[look].push({ f, x: x0, y: y0, w, h, file });
      }
  }
}
console.log(`floor chunks: ${LOOK_IDS.reduce((a, l) => a + chunks[l].length, 0)}, ${(bytes / 1024).toFixed(0)} KB`);

/* ---------- a soft round light (white; the phone tints it) ---------- */
{
  const N = 128;
  const cv = createCanvas(N, N);
  const g = cv.getContext("2d");
  const id = g.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) / (N / 2);
      const k = Math.max(0, 1 - u);
      const i = (y * N + x) * 4;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = 255;
      id.data[i + 3] = Math.round(255 * k * k);
    }
  g.putImageData(id, 0, 0);
  writeFileSync(ASSETS + "glow.png", cv.toBuffer("image/png"));
}
/* ---------- the dark round the hero's light: clear in the middle, the fog at the edge ---------- */
{
  const N = 128;
  const cv = createCanvas(N, N);
  const g = cv.getContext("2d");
  const id = g.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = Math.min(1, Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) / (N / 2));
      /* the prototype's light: darkness = base − 1.28 (1 − r/R)², R at the edge */
      const a = Math.max(0, Math.min(1, 1 - 1.28 * (1 - u) * (1 - u)));
      /* six steps, the way the prototype quantises its fog */
      const q = Math.round(a * 6) / 6;
      const i = (y * N + x) * 4;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = 255;
      id.data[i + 3] = Math.round(255 * q);
    }
  g.putImageData(id, 0, 0);
  writeFileSync(ASSETS + "dark.png", cv.toBuffer("image/png"));
}

/* ---------- the atlas the phone reads ---------- */
const lines: string[] = [];
lines.push("/* GENERATED by scripts/crawler-art.mts: do not edit by hand. Where every sprite sits on its skin's");
lines.push(" * sheet (x, y, w, h in sprite pixels; the sheet is SPR_S times that), and each floor's chunks. */");
lines.push('import type { ImageSourcePropType } from "react-native";');
lines.push('import type { Look } from "./palette";');
lines.push("");
lines.push(`export const SPR_S = ${SPR_S};`);
lines.push(`export const FLOOR_S = ${FLOOR_S};`);
lines.push(`export const SHEET_W = ${SHEET_W};`);
lines.push(`export const SHEET_H = ${SHEET_H};`);
lines.push("export const SPRITES: Record<string, [number, number, number, number]> = {");
for (const k of Object.keys(place).sort()) lines.push(`  "${k}": [${place[k].join(", ")}],`);
lines.push("};");
lines.push("export const SHEETS: Record<Look, ImageSourcePropType> = {");
for (const look of LOOK_IDS) lines.push(`  ${look}: require("../../assets/crawler/${look}-sprites.png"),`);
lines.push("};");
lines.push("export type Chunk = { x: number; y: number; w: number; h: number; src: ImageSourcePropType };");
lines.push("/* FLOORS[look][floor]: the painted squares of that floor, world pixels. */");
lines.push("export const FLOORS: Record<Look, Chunk[][]> = {");
for (const look of LOOK_IDS) {
  lines.push(`  ${look}: [`);
  for (let f = 0; f < ART_FLOORS; f++) {
    lines.push("    [");
    for (const c of chunks[look].filter((c) => c.f === f)) lines.push(`      { x: ${c.x}, y: ${c.y}, w: ${c.w}, h: ${c.h}, src: require("../../assets/crawler/${c.file}") },`);
    lines.push("    ],");
  }
  lines.push("  ],");
}
lines.push("};");
lines.push('export const GLOW: ImageSourcePropType = require("../../assets/crawler/glow.png");');
lines.push('export const DARK: ImageSourcePropType = require("../../assets/crawler/dark.png");');
lines.push("");
writeFileSync(ATLAS, lines.join("\n"));
console.log("wrote", ATLAS);
