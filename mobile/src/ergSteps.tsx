import type { ReactNode } from "react";
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { C, F } from "./theme";

/* PICTURES FOR CONNECT YOUR ERG (owner, 2026-11-29: "Can you provide
 * images on these directions for connect your erg? That would be great, but
 * maybe only if they're good images. I could get some if necessary").
 *
 * ONE, TWO, THREE, AS IF SHOWING SOMEBODY (owner, 2026-11-29: "we went in
 * the right direction ... I feel like we could do better ... Think like 1,
 * 2, 3 instructions for how to ... like we're explaining to someone how to
 * do it"). Each picture is its step and nothing else, drawn bigger:
 *
 * 1. The monitor's menu, CONNECT lit (the waves), the key beside it pressed.
 * 2. The phone: CONNECT pressed at its foot, then the monitor that shows up
 *    in the list, tapped.
 * 3. A piece set on the monitor, the phone beside it reading along.
 *
 * Line art in the app's one weight (icons.tsx: 2 on the grid, round ends),
 * ink with the accent on the one thing to look at; a tap is a ring with a
 * dot. No maker's logo and no Bluetooth rune: the monitor is drawn as a
 * monitor (the screen, the column of keys at its right, the row under it),
 * the link as radio waves. Drawn, not photographed: the monitor's screen is
 * a sketch of its menu, not the menu. */

/* Connect your erg, the three steps, one line each, in the order of the
 * pictures below: the log's connect page (RowScreen.tsx) and a new rower's
 * empty profile (ProfileSetup.tsx LogFirstRow) read the same words. */
export const ERG_STEPS = ["On the monitor, press Connect.", "Tap Connect below, then your monitor.", "Set a workout and row."] as const;

const stroke = (color: string, w = 2) => ({ stroke: color, strokeWidth: w, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const });

/* The monitor, its top left at x, y: 52 wide, 44 tall. `screen` draws in
 * the screen's box (x+6, y+6, 32 by 24); the keys at its right are at
 * x+45, y+8 + 5 each. */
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

/* A finger's tap: a ring and its dot. */
function Tap({ x, y, color = C.accent }: { x: number; y: number; /* Ink on the accent's own fill. */ color?: string }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={5.5} {...stroke(color, 1.6)} />
      <Circle cx={x} cy={y} r={1.9} fill={color} />
    </G>
  );
}

/* Each picture's own frame, close round what it draws, so the drawing
 * fills its height: [x, y, width, height] on the grid above. */
const BOX: Record<0 | 1 | 2, [number, number, number, number]> = { 0: [34, 9, 62, 54], 1: [12, 7, 108, 58], 2: [10, 7, 114, 58] };

/* `height` is drawn at; the width follows the picture's frame. */
export function ErgStepArt({ step, height = 72 }: { step: 0 | 1 | 2; height?: number }) {
  const [bx, by, bw, bh] = BOX[step];
  return (
    <Svg width={Math.round((height * bw) / bh)} height={height} viewBox={`${bx} ${by} ${bw} ${bh}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {step === 0 ? (
        /* The monitor's menu: CONNECT the middle line, lit, and the key
         * beside it pressed. */
        <Monitor
          x={40}
          y={14}
          screen={
            <G>
              <Line x1={51} y1={25} x2={72} y2={25} {...stroke(C.line, 1.5)} />
              <Waves x={50} y={32} color={C.accent} s={0.5} />
              <Line x1={58} y1={32} x2={72} y2={32} {...stroke(C.accent, 2)} />
              <Line x1={51} y1={39} x2={68} y2={39} {...stroke(C.line, 1.5)} />
              <Tap x={85} y={32} />
            </G>
          }
        />
      ) : step === 1 ? (
        /* CONNECT pressed at the phone's foot, then the monitor in the
         * list, tapped. */
        <G>
          <Phone x={16} y={11}>
            <Line x1={21} y1={22} x2={34} y2={22} {...stroke(C.ink, 1.5)} />
            <Line x1={21} y1={28} x2={31} y2={28} {...stroke(C.line, 1.5)} />
            <Rect x={19.5} y={47} width={21} height={8} fill={C.accent} />
            <Tap x={30} y={51} color={C.ink} />
          </Phone>
          <Line x1={52} y1={36} x2={78} y2={36} {...stroke(C.ink, 1.6)} />
          <Path d="M73 31 L78 36 L73 41" {...stroke(C.ink, 1.6)} />
          <Phone x={88} y={11}>
            <Rect x={91.5} y={19} width={21} height={9} rx={1} fill={C.wash} stroke={C.line} strokeWidth={1} />
            <SvgText x={93.5} y={25.8} fontSize={5.5} fontFamily={F.monoBold} fill={C.ink}>
              PM5
            </SvgText>
            <Line x1={94} y1={34} x2={106} y2={34} {...stroke(C.line, 1.5)} />
            <Tap x={108.5} y={23.5} />
          </Phone>
        </G>
      ) : (
        /* A piece set on the monitor; the phone beside, reading along. */
        <G>
          <Monitor
            x={14}
            y={14}
            screen={
              <SvgText x={36} y={35.5} fontSize={9} fontFamily={F.monoBold} fill={C.ink} textAnchor="middle">
                5000
              </SvgText>
            }
          />
          <Waves x={74} y={34} color={C.accent} s={0.8} />
          <Phone x={92} y={11}>
            <Line x1={96} y1={24} x2={106} y2={24} {...stroke(C.accent, 2.4)} />
            <Line x1={96} y1={31} x2={103} y2={31} {...stroke(C.line, 1.5)} />
            <Line x1={96} y1={36} x2={105} y2={36} {...stroke(C.line, 1.5)} />
          </Phone>
        </G>
      )}
    </Svg>
  );
}
