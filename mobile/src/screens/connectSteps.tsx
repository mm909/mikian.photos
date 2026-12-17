import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Platform, Text, View } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import { ErgStepArt } from "../ergSteps";
import { C, F } from "../theme";

/* HOW TO CONNECT A PM5, FIVE WAYS (owner, 2026-12-16c: "give me the 5 different ways we can present
 * these ... maybe just 'here's what your monitor looks like, here's the button to press'"). Drawn in
 * the ? sheet and under No PM5 found, on the paper (never on the black card). The look is ROW Dev's
 * pick (logLooks.ts STEPS); look 1, the monitor, is everyone's.
 *
 *   1 THE MONITOR    the PM5's face drawn big, its menu with CONNECT lit and the key beside it ringed;
 *                    one line under it.
 *   2 ONE LINE       the line alone.
 *   3 THREE STEPS    1, 2, 3 with their small pictures (ergSteps.tsx), as the store app had them.
 *   4 PHOTO          the PM5 as it looks: the grey case, the greenish screen, the round keys.
 *   5 TWO PICTURES   press Connect there, tap it here: the monitor, then the phone.
 *
 * As ergSteps.tsx: the monitor's screen is a sketch of its menu, not the menu; no maker's logo, no
 * Bluetooth rune (the link is radio waves). */

export const LINE = "On your PM5, press Connect.";
const STEP_LINES = ["On the PM5, press Connect. Close ErgData.", "Tap your PM5 when it shows here.", "Set a workout and row."];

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

/* LOOK 1: the PM5's face, line art. 200 by 150. */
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

/* LOOK 4: the PM5 as it looks, not as a line drawing. 200 by 150. */
function MonitorPhoto({ width }: { width: number }) {
  return (
    <Svg width={width} height={(width * 150) / 200} viewBox="0 0 200 150" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="case" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4a4e54" />
          <Stop offset="1" stopColor="#1c1e21" />
        </LinearGradient>
        <LinearGradient id="lcd" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#d3dbc9" />
          <Stop offset="1" stopColor="#a9b39f" />
        </LinearGradient>
        <LinearGradient id="key" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5d6268" />
          <Stop offset="1" stopColor="#2a2d31" />
        </LinearGradient>
      </Defs>
      <Rect x={8} y={6} width={184} height={138} rx={18} fill="url(#case)" />
      <Rect x={8.75} y={6.75} width={182.5} height={136.5} rx={17.5} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={1.5} />
      <Rect x={18} y={16} width={134} height={94} rx={6} fill="#0d0e10" />
      <Rect x={23} y={21} width={124} height={84} rx={3} fill="url(#lcd)" />
      {MENU_Y.map((y) =>
        y === CONNECT_Y ? (
          <G key={y}>
            <Rect x={28} y={y - 9} width={114} height={18} rx={2} fill="#1f241d" />
            <Waves x={37} y={y} color="#d3dbc9" s={0.75} />
            <SvgText x={50} y={y + 4.5} fontSize={12} fontFamily={F.monoBold} fill="#d3dbc9" letterSpacing={1}>
              Connect
            </SvgText>
          </G>
        ) : (
          <Rect key={y} x={34} y={y - 3} width={y === MENU_Y[0] ? 80 : y === MENU_Y[1] ? 68 : 60} height={6} rx={1} fill="#3a4236" opacity={0.75} />
        ),
      )}
      {KEYS_Y.map((y) => (
        <G key={y}>
          <Circle cx={168} cy={y} r={6.5} fill="url(#key)" />
          <Circle cx={168} cy={y - 1.4} r={4.4} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
        </G>
      ))}
      <Circle cx={168} cy={CONNECT_Y} r={13} fill="none" stroke={C.accent} strokeWidth={3} />
      {[0, 1, 2, 3].map((i) => (
        <Rect key={i} x={28 + i * 30} y={120} width={20} height={9} rx={4.5} fill="url(#key)" />
      ))}
    </Svg>
  );
}

/* LOOK 5, the second picture: the phone, the PM5 in its list, tapped. 70 by 120. */
function PhoneList({ height }: { height: number }) {
  return (
    <Svg width={(height * 70) / 120} height={height} viewBox="0 0 70 120" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect x={4} y={4} width={62} height={112} rx={11} {...stroke(C.ink, 2.5)} />
      <Line x1={28} y1={12} x2={42} y2={12} {...stroke(C.ink, 2)} />
      <Line x1={13} y1={28} x2={40} y2={28} {...stroke(C.line, 3)} />
      <Rect x={11} y={40} width={48} height={20} rx={4} fill={C.tint} stroke={C.line} strokeWidth={1.2} />
      <SvgText x={16} y={54} fontSize={9.5} fontFamily={F.monoBold} fill={C.ink}>
        PM5
      </SvgText>
      <Circle cx={50} cy={50} r={8} {...stroke(C.accent, 2.2)} />
      <Circle cx={50} cy={50} r={2.8} fill={C.accent} />
      <Line x1={13} y1={72} x2={44} y2={72} {...stroke(C.line, 3)} />
    </Svg>
  );
}

const big = (size: number) => ({ fontFamily: F.black, fontSize: size, lineHeight: size + 5, color: C.ink, textAlign: "center" as const });

/* The look picked: `inline` under No PM5 found (smaller), else the ? sheet. */
export function ConnectSteps({ look, inline }: { look: number; inline?: boolean }) {
  const [w, setW] = useState(0);
  const art = Math.min(w || 300, inline ? 210 : 300);
  if (look === 2) {
    return <Text style={[big(inline ? 22 : 28), { textAlign: "left", marginTop: inline ? 4 : 6 }]}>{LINE}</Text>;
  }
  if (look === 3) {
    return (
      <View style={{ marginTop: inline ? 4 : 8 }}>
        {STEP_LINES.map((line, i) => (
          <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: inline ? 8 : 10, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
            <Text style={{ fontFamily: F.black, fontSize: inline ? 24 : 30, lineHeight: inline ? 28 : 34, color: C.accent, width: inline ? 18 : 22 }}>{i + 1}</Text>
            <Text style={{ flex: 1, fontFamily: F.bold, fontSize: inline ? 16 : 17, lineHeight: inline ? 21 : 22, color: C.ink }}>{line}</Text>
            <ErgStepArt step={i as 0 | 1 | 2} height={inline ? 52 : 66} />
          </View>
        ))}
      </View>
    );
  }
  if (look === 5) {
    const h = inline ? 96 : 120;
    return (
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginTop: inline ? 4 : 8 }}>
        <View style={{ flex: 1, alignItems: "center" }}>
          <MonitorFace width={Math.round((h * 200) / 150)} />
          <Text style={[big(inline ? 15 : 17), { marginTop: 8 }]}>
            <Text style={{ color: C.accent }}>1 </Text>Press Connect
          </Text>
        </View>
        <Text style={{ fontFamily: F.black, fontSize: 24, color: C.gray, marginTop: h / 2 - 16 }}>›</Text>
        <View style={{ flex: 0.7, alignItems: "center" }}>
          <PhoneList height={h} />
          <Text style={[big(inline ? 15 : 17), { marginTop: 8 }]}>
            <Text style={{ color: C.accent }}>2 </Text>Tap it here
          </Text>
        </View>
      </View>
    );
  }
  /* 1 the monitor, 4 the photo: the picture, the line under it. */
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ alignItems: "center", marginTop: inline ? 4 : 8 }}>
      {look === 4 ? <MonitorPhoto width={art} /> : <MonitorFace width={art} />}
      <Text style={[big(inline ? 19 : 22), { marginTop: 12 }]}>{LINE}</Text>
    </View>
  );
}

/* NO PM5 FOUND GROWS IN (owner, 2026-12-16c: "fine to show after a while, but it should GROW in
 * (animate), not pop; a couple of versions"). Its height opens from nothing to what it holds while
 * it fades in; look 2 also slides down from under the list; look 3 brings each child in after the
 * one before. Once in, it stays (a look that is in does not grow again). */
export function GrowIn({ look, children }: { look: number; children: ReactNode }) {
  const native = Platform.OS !== "web";
  const [h, setH] = useState(0);
  const open = useRef(new Animated.Value(0)).current;
  const kids = Children.toArray(children);
  const each = useRef(kids.map(() => new Animated.Value(0))).current;
  const ran = useRef(false);
  useEffect(() => {
    if (!h || ran.current) return;
    ran.current = true;
    const grow = Animated.timing(open, { toValue: 1, duration: look === 3 ? 320 : 420, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    if (look === 3) Animated.parallel([grow, Animated.stagger(140, each.map((a) => Animated.timing(a, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: native })))]).start();
    else grow.start();
  }, [h, look, open, each, native]);
  return (
    <Animated.View style={{ overflow: "hidden", height: h ? open.interpolate({ inputRange: [0, 1], outputRange: [0, h] }) : 0, opacity: look === 3 ? 1 : open }}>
      <View
        onLayout={(e) => {
          const nh = Math.ceil(e.nativeEvent.layout.height);
          if (nh && nh !== h) setH(nh);
        }}
      >
        <Animated.View style={look === 2 ? { transform: [{ translateY: open.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] } : undefined}>
          {look === 3
            ? kids.map((k, i) => (
                <Animated.View key={i} style={{ opacity: each[i] ?? 1, transform: [{ translateY: (each[i] ?? open).interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
                  {k}
                </Animated.View>
              ))
            : children}
        </Animated.View>
      </View>
    </Animated.View>
  );
}
