/* THE STORE ICONS AND THE NATIVE SPLASH, from the logo (owner, 2026-11-28:
 * "23% is what we're going to go with"). The same path as src/logo.tsx,
 * rasterised with sharp. These ship inside a build only: an update over the
 * air never changes them. Run from mobile/:  node scripts/render-logo.mjs
 *
 *   icon.png                     1024, cream ground, no transparency (iOS); the splash's mark
 *   favicon.png                  the same, for the web build
 *   android-icon-foreground.png  1024, no ground, the mark inside the 66% safe circle
 *   android-icon-monochrome.png  the same in ink (Android's themed icon)
 *   android-icon-background.png  512, cream
 *   splash-icon.png              1024, cream ground, the mark alone */
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(new URL("../assets/", import.meta.url));
const PATH = "M12 70C13.28 44.31 20.07 28.57 29.94 28.57C41.31 28.57 59.69 70 90 70";
const CREAM = "#F4F3EE";
const BLUE = "#0077B6";
const INK = "#15171a";
const SW = 10;
/* The curve with its round caps: x 7..95, y 23.57..75; its middle. */
const MID = { x: 51, y: 49.29 };
const EXTENT = { w: 88, h: 51.43 };

const curve = (col) => `<path d="${PATH}" fill="none" stroke="${col}" stroke-width="${SW}" stroke-linecap="round" stroke-linejoin="round"/>`;
const svg = (inner, ground) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100">${ground ? `<rect width="100" height="100" fill="${ground}"/>` : ""}${inner}</svg>`;
/* The mark at `w` of the frame's width, its middle on the frame's middle. */
const centred = (w, col) => {
  const k = (w * 100) / EXTENT.w;
  return `<g transform="translate(${50 - MID.x * k} ${50 - MID.y * k}) scale(${k})">${curve(col)}</g>`;
};

/* THE ICON IS THE SPLASH (owner, 2026-12-01: "Let's make it the same thing
 * that's on the splash"; of six shadows drawn, "A is good", no shadow): the
 * mark centred at the splash's 62%, flat. Until then (11-28) it was round 6's
 * tile, 12% in from each side and set a little low; `tile` is kept below. */
const SPLASH_W = 0.62;
const PAD = 0.12;
const K = 1 - 2 * PAD;
const tile = `<g transform="translate(${PAD * 100} ${PAD * 100 + 6 * K}) scale(${K})">${curve(BLUE)}</g>`;

/* Android draws the middle 72 of 108 and may mask down to a 66-wide circle
 * (61% of the frame). The mark's corners stay inside it with room: its
 * diagonal is 51/61 of the circle. */
const FG_W = 0.44;
const diag = FG_W * Math.hypot(1, EXTENT.h / EXTENT.w);
if (diag > 0.61 * 0.85) throw new Error("the mark leaves Android's safe circle");

async function png(name, svgText, { flatten = false, size = 1024 } = {}) {
  /* Drawn at four times the size and brought down, for a crisp edge (12-01: "a little fuzzy"). */
  let img = sharp(Buffer.from(svgText), { density: 288 }).resize(size, size);
  img = flatten ? img.flatten({ background: CREAM }).removeAlpha() : img.ensureAlpha();
  const info = await img.png({ compressionLevel: 9 }).toFile(OUT + name);
  console.log(`assets/${name}  ${info.width}x${info.height}  ${info.channels === 4 ? "transparent" : "opaque"}  ${info.size} bytes`);
}

await png("icon.png", svg(centred(SPLASH_W, BLUE), CREAM), { flatten: true });
await png("favicon.png", svg(centred(SPLASH_W, BLUE), CREAM), { flatten: true });
await png("android-icon-foreground.png", svg(centred(FG_W, BLUE)));
await png("android-icon-monochrome.png", svg(centred(FG_W, INK)));
await png("android-icon-background.png", svg("", CREAM), { flatten: true, size: 512 });
await png("splash-icon.png", svg(centred(SPLASH_W, BLUE), CREAM), { flatten: true });

/* THE iOS 26 ICON, DRAWN BY THE PHONE (owner, 2026-12-02: "the icon does need
 * to be sharp"). iOS 26 softens a flat picture icon; an Icon Composer icon
 * (assets/ROW.icon, app.json ios.icon) hands it the curve as a vector layer
 * on a cream fill, so the phone draws it at its own resolution. Flat: no
 * glass, no shadow, no translucency, as the owner's "A is good" splash. */
mkdirSync(OUT + "ROW.icon/Assets", { recursive: true });
/* FILLED, NOT STROKED (owner, 2026-12-03, of build 9 on the home screen:
 * "The icon is getting cutoff"): the phone's icon renderer dropped the round
 * caps of a stroked path, so both ends came out square. The layer is the
 * stroke's outline instead, drawn as a fill in the frame's own coordinates:
 * the two sides of the curve 5 apart joined by the half-round caps, and a
 * disc along the way to cover the peak, which bends tighter (4.68) than
 * the stroke's half-width. It matches the stroked drawing to the pixel. */
function outline(w) {
  const k = (w * 100) / EXTENT.w, tx = 50 - MID.x * k, ty = 50 - MID.y * k;
  const segs = [[[12, 70], [13.28, 44.31], [20.07, 28.57], [29.94, 28.57]], [[29.94, 28.57], [41.31, 28.57], [59.69, 70], [90, 70]]];
  const R = SW / 2, f = (n) => +n.toFixed(3);
  const pts = [];
  segs.forEach(([p0, p1, p2, p3], si) => {
    for (let i = si ? 1 : 0; i <= 200; i++) {
      const t = i / 200, u = 1 - t;
      const p = [0, 1].map((j) => u * u * u * p0[j] + 3 * u * u * t * p1[j] + 3 * u * t * t * p2[j] + t * t * t * p3[j]);
      const d = [0, 1].map((j) => 3 * u * u * (p1[j] - p0[j]) + 6 * u * t * (p2[j] - p1[j]) + 3 * t * t * (p3[j] - p2[j]));
      const l = Math.hypot(d[0], d[1]);
      pts.push({ p, n: [-d[1] / l, d[0] / l] });
    }
  });
  const at = ([x, y]) => [tx + k * x, ty + k * y];
  const L = pts.map(({ p, n }) => at([p[0] + R * n[0], p[1] + R * n[1]]));
  const B = pts.map(({ p, n }) => at([p[0] - R * n[0], p[1] - R * n[1]])).reverse();
  const r = f(R * k);
  let d = `M${f(L[0][0])} ${f(L[0][1])}` + L.slice(1).map((q) => `L${f(q[0])} ${f(q[1])}`).join("");
  d += `A${r} ${r} 0 0 1 ${f(B[0][0])} ${f(B[0][1])}` + B.slice(1).map((q) => `L${f(q[0])} ${f(q[1])}`).join("");
  d += `A${r} ${r} 0 0 1 ${f(L[0][0])} ${f(L[0][1])}Z`;
  for (let i = 0; i < pts.length; i += 2) {
    const [x, y] = at(pts[i].p);
    d += `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${f(2 * r)} 0a${r} ${r} 0 1 0 ${f(-2 * r)} 0Z`;
  }
  return `<path d="${d}" fill="${BLUE}"/>`;
}
writeFileSync(OUT + "ROW.icon/Assets/curve.svg", svg(outline(SPLASH_W)) + "\n");
console.log("assets/ROW.icon/Assets/curve.svg");
