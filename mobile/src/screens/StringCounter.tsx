import { useEffect, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { BEAT_MS, IN_AT, IN_MS, OUT_MS, STEP_MS, STEPS, STRING, glyph, layout, written, type Glyph } from "../stringDigits";

/* THE STRING COUNTER, in the app (../stringDigits.ts has the figures and the why; the site's twin is the
 * stream overlay's StringCounter.tsx). Owner, 2026-12-17: "I'm pulling down the knot and the string forms
 * the number. And whenever meters are coming in and that total count is updating, we can animate to go to
 * that next number. We can pull the string down and count up."
 *
 * Each figure is its own little component and keeps its own string: when its figure changes, the old
 * string runs out through its knot as the knot drops away, and the new one is pulled down off the line
 * behind its knot. A figure that has not changed is not touched. A new number is taken no sooner than a
 * beat after the last, so a total that moves every few seconds changes in one unhurried pull.
 *
 * Moved by Animated with the JS driver, as the logo's line is (logo.tsx): a dash offset, an opacity and a
 * circle's centre are not styles the native driver carries. */

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);
const STEP_IN = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);

/* The number shown: the newest one given, but never changed twice within a beat. */
function useBeat(value: number): number {
  const [shown, setShown] = useState(value);
  const last = useRef(0);
  useEffect(() => {
    if (value === shown) return;
    const wait = last.current + BEAT_MS - Date.now();
    const go = () => {
      last.current = Date.now();
      setShown(value);
    };
    if (wait <= 0) return go();
    const t = setTimeout(go, wait);
    return () => clearTimeout(t);
  }, [value, shown]);
  return shown;
}

function Figure({ ch, x, color, order, weight }: { ch: string; x: number; color: string; /* Its turn among the figures: the ones first. */ order: number; weight: number }) {
  /* The string that hangs here and the one on its way out, each with its own clock: a change swaps both
     in one render, so nothing already on screen is ever rewound under the eye. */
  const [cur, setCur] = useState(() => ({ ch, t: new Animated.Value(0) }));
  const [old, setOld] = useState<{ g: Glyph; t: Animated.Value } | null>(null);
  /* Hung: pulled down off the line as the counter first shows. */
  useEffect(() => {
    const a = Animated.timing(cur.t, { toValue: 1, duration: IN_MS, delay: order * 40, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (ch === cur.ch) return;
    const was = glyph(cur.ch);
    const tin = new Animated.Value(0);
    const tout = new Animated.Value(0);
    setOld(was ? { g: was, t: tout } : null);
    setCur({ ch, t: tin });
    Animated.parallel([
      Animated.timing(tout, { toValue: 1, duration: OUT_MS, delay: order * STEP_MS, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      Animated.timing(tin, { toValue: 1, duration: IN_MS, delay: order * STEP_MS + IN_AT, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
    ]).start(() => setOld((o) => (o && o.t === tout ? null : o)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ch]);

  const g = glyph(cur.ch);
  if (!g) return null;
  const tin = cur.t;
  const string = { fill: "none", stroke: color, strokeWidth: weight, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const knotR = weight * 0.86;
  const going = old ? old.t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.75, 0] }) : null;
  return (
    <>
      {old && going ? (
        <>
          {/* The old string runs out through its knot, from the line end down, and the knot drops away. */}
          <APath d={old.g.d} transform={`translate(${x} 0)`} {...string} strokeDasharray={[old.g.len, old.g.len]} strokeDashoffset={old.t.interpolate({ inputRange: [0, 1], outputRange: [2 * old.g.len, old.g.len] })} opacity={going} />
          {old.g.knot ? <ACircle cx={x + old.g.knot[STEPS][0]} cy={old.t.interpolate({ inputRange: [0, 1], outputRange: [old.g.knot[STEPS][1], old.g.knot[STEPS][1] + 20] })} r={knotR} fill={color} opacity={going} /> : null}
        </>
      ) : null}
      {g.knot ? <Circle cx={x + g.hang} cy={0} r={weight * 0.62} fill={color} /> : null}
      {/* A dash of no length still wears its round cap: the dot waits for the string. */}
      <APath d={g.d} transform={`translate(${x} 0)`} {...string} strokeDasharray={[g.len, g.len]} strokeDashoffset={tin.interpolate({ inputRange: [0, 1], outputRange: [g.len, 0] })} opacity={tin.interpolate({ inputRange: [0, 0.02, 1], outputRange: [0, 1, 1] })} />
      {g.knot ? (
        <ACircle
          cx={tin.interpolate({ inputRange: STEP_IN, outputRange: g.knot.map((p) => x + p[0]) })}
          cy={tin.interpolate({ inputRange: STEP_IN, outputRange: g.knot.map((p) => p[1]) })}
          r={knotR}
          fill={color}
          opacity={tin.interpolate({ inputRange: [0, 0.02, 1], outputRange: [0, 1, 1] })}
        />
      ) : null}
    </>
  );
}

const FALL = 30;

/* `height` tall, and as wide as its figures need; never wider than `maxWidth` (it is drawn smaller to fit).
   `weight`: the string's, in the figures' own units; a small counter wants a little more than a big one. */
export function StringCounter({ value, height, maxWidth, color = "#FFFFFF", weight = STRING.weight }: { value: number; height: number; maxWidth?: number; color?: string; weight?: number }) {
  const shown = useBeat(value);
  const text = written(shown);
  const { w, cells } = layout(text);
  const h = maxWidth && (w * height) / STRING.height > maxWidth ? (maxWidth * STRING.height) / w : height;
  const width = (w * h) / STRING.height;
  /* ROOM UNDER THE FIGURES for a string on its way down: the drawing is that much taller than the space
     the counter takes, so a falling knot fades out in the open and is never cut off at an edge. */
  const tall = STRING.height + FALL;
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={`${text} meters`} style={{ width, height: h }}>
      <Svg width={width} height={(h * tall) / STRING.height} viewBox={`0 ${STRING.top} ${w} ${tall}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <Path d={`M2 0L${w - 2} 0`} fill="none" stroke={color} strokeWidth={weight * 0.5} strokeLinecap="round" />
        {cells.map((c) => (
          <Figure key={c.place} ch={c.ch} x={c.x} color={color} order={Math.min(6, c.place)} weight={weight} />
        ))}
      </Svg>
    </View>
  );
}
