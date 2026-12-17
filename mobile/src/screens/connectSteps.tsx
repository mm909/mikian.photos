import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Text, View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { C, F } from "../theme";

/* HOW TO CONNECT A PM5 (owner, 2026-12-16c: "maybe just 'here's what your monitor looks like, here's
 * the button to press'"; of the five drawn, 2026-12-17, he took the monitor, Fig 179): the PM5's face
 * with CONNECT lit and the key beside it ringed, one line under it. In the ? sheet, and under No PM5
 * found.
 *
 * As ergSteps.tsx: the monitor's screen is a sketch of its menu, not the menu; no maker's logo, no
 * Bluetooth rune (the link is radio waves). */

const stroke = (color: string, w = 2) => ({ stroke: color, strokeWidth: w, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const });

function Waves({ x, y, color, s = 1 }: { x: number; y: number; color: string; s?: number }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={1.8 * s} fill={color} />
      <Path d={`M${x + 4 * s} ${y - 4 * s} A ${5.6 * s} ${5.6 * s} 0 0 1 ${x + 4 * s} ${y + 4 * s}`} {...stroke(color, 1.8)} />
      <Path d={`M${x + 7 * s} ${y - 7 * s} A ${9.9 * s} ${9.9 * s} 0 0 1 ${x + 7 * s} ${y + 7 * s}`} {...stroke(color, 1.8)} />
    </G>
  );
}

/* The menu's lines on the monitor's screen, CONNECT the third; y of each. */
const MENU_Y = [38, 54, 70, 86];
const CONNECT_Y = MENU_Y[2];
/* The five keys down the screen's right, the middle one beside CONNECT. */
const KEYS_Y = [30, 50, CONNECT_Y, 90, 110];

/* The PM5's face, line art. 200 by 150. */
function MonitorFace({ width }: { width: number }) {
  return (
    <Svg width={width} height={(width * 150) / 200} viewBox="0 0 200 150" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect x={8} y={6} width={184} height={138} rx={16} {...stroke(C.ink, 2.5)} />
      <Rect x={22} y={20} width={124} height={84} rx={5} {...stroke(C.ink, 2)} />
      {MENU_Y.map((y) =>
        y === CONNECT_Y ? (
          <G key={y}>
            <Waves x={36} y={y} color={C.accent} s={0.8} />
            <SvgText x={50} y={y + 4.5} fontSize={12.5} fontFamily={F.monoBold} fill={C.accent} letterSpacing={1}>
              CONNECT
            </SvgText>
          </G>
        ) : (
          <Line key={y} x1={34} y1={y} x2={y === MENU_Y[0] ? 116 : y === MENU_Y[1] ? 104 : 96} y2={y} {...stroke(C.line, 2.5)} />
        ),
      )}
      {/* The keys at the screen's right, the one beside CONNECT ringed. */}
      {KEYS_Y.map((y) => (
        <Circle key={y} cx={166} cy={y} r={4.5} fill={y === CONNECT_Y ? C.accent : C.ink} />
      ))}
      <Circle cx={166} cy={CONNECT_Y} r={12} {...stroke(C.accent, 2.5)} />
      <Line x1={146} y1={CONNECT_Y} x2={152} y2={CONNECT_Y} {...stroke(C.accent, 2)} />
      {[0, 1, 2, 3].map((i) => (
        <Rect key={i} x={30 + i * 28} y={118} width={18} height={8} rx={4} fill={C.ink} />
      ))}
    </Svg>
  );
}

/* `inline`: under No PM5 found, smaller than in the ? sheet. */
export function ConnectSteps({ inline }: { inline?: boolean }) {
  const [w, setW] = useState(0);
  const size = inline ? 17 : 19;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ alignItems: "center", marginTop: inline ? 0 : 8 }}>
      <MonitorFace width={Math.min(w || 260, inline ? 180 : 260)} />
      <Text style={{ fontFamily: F.black, fontSize: size, lineHeight: size + 5, color: C.ink, textAlign: "center", marginTop: 10 }}>On your PM5, press Connect.</Text>
    </View>
  );
}

/* NO PM5 FOUND GROWS IN (owner, 2026-12-16c: "it should GROW in (animate), not pop"): its height opens
 * from nothing to what it holds while it fades in. Once in, its height is its own again; and should
 * the measure never come, it is simply there (12-17: he had not seen it on his phone). */
export function GrowIn({ children }: { children: ReactNode }) {
  const [h, setH] = useState(0);
  const [done, setDone] = useState(false);
  const open = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (done) return;
    if (!h) {
      const t = setTimeout(() => setDone(true), 600);
      return () => clearTimeout(t);
    }
    const a = Animated.timing(open, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start(({ finished }) => finished && setDone(true));
    return () => a.stop();
  }, [h, done, open]);
  return (
    <Animated.View style={done ? { overflow: "visible", height: "auto", opacity: 1 } : { overflow: "hidden", height: h ? open.interpolate({ inputRange: [0, 1], outputRange: [0, h] }) : 0, opacity: open }}>
      <View
        onLayout={(e) => {
          const nh = Math.ceil(e.nativeEvent.layout.height);
          if (nh && nh !== h && !done) setH(nh);
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}
