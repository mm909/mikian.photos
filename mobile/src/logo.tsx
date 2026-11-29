/* THE ROW LOGO (owner, 2026-11-28: "23% is what we're going to go with"):
 * one stroke of a rower's force curve, rising fast to a round crest a
 * little under a quarter of the way along and sliding off to the finish.
 * One smooth blue line, round caps, no baseline; the drawing is round 6's
 * 23% option (.claude/arcade-art/logo-options-6.html) at the mid stroke.
 *
 * The path is drawn on the round-6 board's 100-wide frame; the view box
 * crops it to the curve and its round caps, so `size` is the width of the
 * mark itself (the height is 3/5 of it). The store icons and the native
 * splash are the same path, rendered by scripts/render-logo.mjs. */
import { Animated } from "react-native";
import Svg, { Path } from "react-native-svg";
import { C } from "./theme";

export const LOGO_PATH = "M12 70C13.28 44.31 20.07 28.57 29.94 28.57C41.31 28.57 59.69 70 90 70";
/* The curve's length in the same units, for drawing it in. */
export const LOGO_LENGTH = 123.66;
/* The mid stroke; round 6 thickened it to 15.5 at app-icon sizes of 64 px and under. */
export const LOGO_STROKE = 10;
export const LOGO_SMALL_STROKE = 15.5;
export const LOGO_VIEWBOX = "6 22.3 90 54";
export const LOGO_ASPECT = 54 / 90;

const APath = Animated.createAnimatedComponent(Path);

/* The view box round the curve (x 12 to 90, y 28.57 to 70) and its round
 * caps, half the stroke and a hair each side. */
export function boxFor(sw: number): { box: string; aspect: number } {
  const pad = sw / 2 + 0.6;
  const x = 12 - pad;
  const y = 28.57 - pad;
  const w = 78 + 2 * pad;
  const h = 70 - 28.57 + 2 * pad;
  return { box: `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`, aspect: h / w };
}

/* `draw`, when given, runs 0 → 1 and lays the line down from the catch to
 * the finish, left to right, as the round-6 splash did. Without it the
 * mark is simply there. */
export function Logo({ size = 120, color, strokeWidth, draw }: { size?: number; color?: string; strokeWidth?: number; draw?: Animated.Value }) {
  const sw = strokeWidth ?? (size <= 64 ? LOGO_SMALL_STROKE : LOGO_STROKE);
  const col = color ?? C.accent;
  /* THE BOX FITS THE STROKE (owner, 2026-11-29: "the top of the curve looks
   * like it's a little cut off ... it's in a box that's maybe a little too
   * small for it"): the fixed box held the 10-wide line, and the 15.5 one
   * drawn at small sizes ran past it at the crest and both ends. */
  const vb = boxFor(sw);
  return (
    <Svg width={size} height={size * vb.aspect} viewBox={vb.box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {draw ? (
        <APath
          d={LOGO_PATH}
          fill="none"
          stroke={col}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[LOGO_LENGTH, LOGO_LENGTH * 2]}
          strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [LOGO_LENGTH, 0] })}
          /* A dash of no length still wears its round cap: the dot waits for the line. */
          opacity={draw.interpolate({ inputRange: [0, 0.03, 1], outputRange: [0, 1, 1] })}
        />
      ) : (
        <Path d={LOGO_PATH} fill="none" stroke={col} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
      )}
    </Svg>
  );
}
