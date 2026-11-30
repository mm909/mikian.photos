import type { ReactNode } from "react";
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { C, F } from "./theme";

/* PICTURES FOR CONNECT YOUR ERG (owner, 2026-11-29: "Can you provide
 * images on these directions for connect your erg? That would be great, but
 * maybe only if they're good images. I could get some if necessary").
 *
 * Line art in the app's one weight (icons.tsx: 2 on the grid, round ends),
 * ink with the accent on the one thing to look at. No maker's logo and no
 * Bluetooth rune: the monitor is drawn as a monitor (the screen, the column
 * of keys at its right, the row under it), the link as radio waves.
 *
 * 1. The monitor on its connect screen, the waves lit.
 * 2. The phone on this page: the monitor found, a tap on it, CONNECT under.
 * 3. A piece set on the monitor, the phone beside it reading along.
 *
 * Drawn, not photographed: the monitor's screen is a sketch of one, not its
 * exact menu. */

const W = 96;
const H = 64;
const stroke = (color: string, w = 2) => ({ stroke: color, strokeWidth: w, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const });

/* The monitor, its top left at x, y: 52 wide, 44 tall. `screen` draws in
 * the screen's box (x+6, y+6, 32 by 24). */
function Monitor({ x, y, screen }: { x: number; y: number; screen: ReactNode }) {
  return (
    <G>
      <Rect x={x} y={y} width={52} height={44} rx={7} {...stroke(C.ink)} />
      <Rect x={x + 6} y={y + 6} width={32} height={24} rx={2} {...stroke(C.ink, 1.5)} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Circle key={i} cx={x + 45} cy={y + 8 + i * 5} r={1.4} fill={C.ink} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <Rect key={i} x={x + 7 + i * 8} y={y + 35} width={5} height={3} rx={1.5} fill={C.ink} />
      ))}
      {screen}
    </G>
  );
}

/* Radio waves to the right of a point: the link, without the rune. */
function Waves({ x, y, color, s = 1 }: { x: number; y: number; color: string; s?: number }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={1.6 * s} fill={color} />
      <Path d={`M${x + 4 * s} ${y - 4 * s} A ${5.6 * s} ${5.6 * s} 0 0 1 ${x + 4 * s} ${y + 4 * s}`} {...stroke(color, 1.6)} />
      <Path d={`M${x + 7 * s} ${y - 7 * s} A ${9.9 * s} ${9.9 * s} 0 0 1 ${x + 7 * s} ${y + 7 * s}`} {...stroke(color, 1.6)} />
    </G>
  );
}

/* The phone, its top left at x, y: 28 wide, 50 tall. */
function Phone({ x, y, children }: { x: number; y: number; children?: ReactNode }) {
  return (
    <G>
      <Rect x={x} y={y} width={28} height={50} rx={5} {...stroke(C.ink)} />
      <Line x1={x + 11} y1={y + 4} x2={x + 17} y2={y + 4} {...stroke(C.ink, 1.5)} />
      {children}
    </G>
  );
}

export function ErgStepArt({ step }: { step: 0 | 1 | 2 }) {
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {step === 0 ? (
        /* The monitor on its connect screen. */
        <Monitor x={22} y={10} screen={<Waves x={39} y={28} color={C.accent} s={1.05} />} />
      ) : step === 1 ? (
        /* This page on the phone: the monitor found, tapped; CONNECT under. */
        <G>
          <Phone x={34} y={7}>
            <Rect x={37.5} y={13} width={21} height={8} rx={1} fill={C.wash} stroke={C.line} strokeWidth={1} />
            <Line x1={40} y1={17} x2={45} y2={17} {...stroke(C.ink, 1.5)} />
            <Line x1={40} y1={25} x2={50} y2={25} {...stroke(C.line, 1.5)} />
            <Rect x={37.5} y={43} width={21} height={8} fill={C.accent} />
            <Line x1={42} y1={47} x2={54} y2={47} {...stroke(C.onAccent, 1.4)} />
          </Phone>
          {/* The tap, on the monitor's line. */}
          <Circle cx={51} cy={17} r={5} {...stroke(C.accent, 1.6)} />
          <Circle cx={51} cy={17} r={1.8} fill={C.accent} />
        </G>
      ) : (
        /* A piece set on the monitor; the phone beside, reading along. */
        <G>
          <Monitor
            x={2}
            y={10}
            screen={
              <SvgText x={24} y={31.5} fontSize={9} fontFamily={F.monoBold} fill={C.ink} textAnchor="middle">
                5000
              </SvgText>
            }
          />
          <Waves x={57} y={30} color={C.accent} s={0.75} />
          <Phone x={66} y={7}>
            <Line x1={70} y1={20} x2={80} y2={20} {...stroke(C.accent, 2.4)} />
            <Line x1={70} y1={27} x2={77} y2={27} {...stroke(C.line, 1.5)} />
            <Line x1={70} y1={32} x2={79} y2={32} {...stroke(C.line, 1.5)} />
          </Phone>
        </G>
      )}
    </Svg>
  );
}
