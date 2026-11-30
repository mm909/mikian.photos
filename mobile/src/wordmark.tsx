import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { LOGO_PATH } from "./logo";
import { C } from "./theme";

/* THE ROW WORDMARK (owner, 2026-11-29, of round 2's rounded faces,
 * .claude/arcade-art/wordmark-fonts-2.html: "If I had to pick one today ...
 * I'm picking 3. Yep, I like it. Let's move forward with it ... And deploy
 * it, man. Anywhere where we have ROW or our logo, let's replace that
 * there"). Option 3: ROW in Nunito 800 at +0.06em, the 23% force curve
 * (logo.tsx) to its left, the "side" lockup.
 *
 * The letters are Nunito 800's own outlines (OFL), taken off the font file
 * once, so nothing is loaded for them and they are the same on every phone
 * and on the web build: the font's units, 1000 to the em, the cap height
 * 705, the cap top at y 0 and the baseline at 705, x from 0 to WORD_W (the
 * word's advance with the spacing after the W taken off). The site draws
 * the same path (src/lib/rowWordmark.ts).
 *
 * THE LOCKUP is the board's own sizes, off the cap height: the big setting
 * (the mark 84 wide beside caps 48 tall, a gap of 15.36) and the bar's (30
 * beside 13, a gap of 6, the line a touch heavier at 10.5), which caps
 * under 20 take. The mark sits in the board's view box round the curve,
 * 4 20 94 58, and the caps are centred on it. Paper: the blue and ink; the
 * dark look: its accent (white, monochrome) and its ink. */
export const WORD_PATH =
  "M149 714L149 714Q111 714 91 693Q71 672 71 634L71 634L71 79Q71 40 91.5 20Q112 0 150 0L150 0L393 0Q511 0 575 57Q639 114 639 216L639 216Q639 282 610 330Q581 378 526.5 404Q472 430 393 430L393 430L401 413L442 413Q484 413 515.5 433.5Q547 454 570 496L570 496L632 611Q646 636 645 660Q644 684 627 699Q610 714 577 714L577 714Q544 714 523.5 700Q503 686 487 657L487 657L391 480Q376 452 354.5 442Q333 432 302 432L302 432L226 432L226 634Q226 672 206.5 693Q187 714 149 714ZM226 121L226 320L365 320Q427 320 458.5 295Q490 270 490 220L490 220Q490 171 458.5 146Q427 121 365 121L365 121L226 121ZM1154 716L1154 716Q1050 716 971.5 670.5Q893 625 849.5 543Q806 461 806 352L806 352Q806 269 830.5 202.5Q855 136 901 88.5Q947 41 1011.5 15Q1076-11 1154-11L1154-11Q1260-11 1338 34Q1416 79 1459.5 160.5Q1503 242 1503 351L1503 351Q1503 434 1478 501Q1453 568 1407 616Q1361 664 1297 690Q1233 716 1154 716ZM1154 584L1154 584Q1213 584 1254.5 556.5Q1296 529 1318.5 476.5Q1341 424 1341 352L1341 352Q1341 242 1292 181.5Q1243 121 1154 121L1154 121Q1096 121 1054 148Q1012 175 990 227Q968 279 968 352L968 352Q968 461 1017 522.5Q1066 584 1154 584ZM1944 714L1944 714Q1912 714 1892 698.5Q1872 683 1860 651L1860 651L1658 83Q1645 45 1663.5 18Q1682-9 1728-9L1728-9Q1760-9 1777.5 6Q1795 21 1806 53L1806 53L1971 544L1928 544L2102 54Q2114 22 2131.5 6.5Q2149-9 2178-9L2178-9Q2206-9 2223 6.5Q2240 22 2252 55L2252 55L2418 544L2381 544L2549 53Q2559 22 2577 6.5Q2595-9 2626-9L2626-9Q2665-9 2683 18Q2701 45 2687 83L2687 83L2483 652Q2472 683 2453 698.5Q2434 714 2401 714L2401 714Q2369 714 2350 698.5Q2331 683 2319 651L2319 651L2161 204L2185 204L2025 652Q2013 683 1994.5 698.5Q1976 714 1944 714Z";
export const WORD_W = 2732;
export const WORD_CAP = 705;
/* How far the round letters run past the cap line and the baseline. */
const WORD_OVER = 12;
/* Exported for the lockup drawn in (mark.tsx RowLockupIn). */
export const BOX = { x: 4, y: 20, w: 94, h: 58 };

export function lockup(cap: number) {
  const bar = cap < 20;
  const markW = bar ? (cap * 30) / 13 : cap * 1.75;
  const gap = bar ? (cap * 6) / 13 : cap * 0.32;
  const stroke = bar ? 10.5 : 10;
  const markH = (markW * BOX.h) / BOX.w;
  const s = cap / WORD_CAP;
  const height = Math.max(markH, (WORD_CAP + 2 * WORD_OVER) * s);
  return { width: markW + gap + WORD_W * s, height, markW, markH, gap, stroke, s, wordY: (height - cap) / 2 };
}

/* `cap`: the height of the capitals in px. */
export function Wordmark({ cap = 13, markColor, color }: { cap?: number; markColor?: string; color?: string }) {
  const l = lockup(cap);
  const mk = markColor ?? C.accent;
  const ink = color ?? C.ink;
  const w = l.width;
  const wx = l.markW + l.gap;
  const ms = l.markW / BOX.w;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Row" style={{ width: w, height: l.height }}>
      <Svg width={w} height={l.height} viewBox={`0 0 ${w} ${l.height}`}>
        <G transform={`translate(0 ${(l.height - l.markH) / 2}) scale(${ms}) translate(${-BOX.x} ${-BOX.y})`}>
          <Path d={LOGO_PATH} fill="none" stroke={mk} strokeWidth={l.stroke} strokeLinecap="round" strokeLinejoin="round" />
        </G>
        <G transform={`translate(${wx} ${l.wordY}) scale(${l.s})`}>
          <Path d={WORD_PATH} fill={ink} />
        </G>
      </Svg>
    </View>
  );
}
