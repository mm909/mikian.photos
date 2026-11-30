import { useRef, useState } from "react";
import { PanResponder, Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import { mono } from "../site";
import { C, F } from "../theme";
import { PACE_MAX, PACE_MIN, setGamePace, useGamePace } from "./pace";

/* THE GAME'S PACE AS A SCALE (owner, 2026-11-29: "I want the pace picker to be a scale. Right now
 * it's just buttons. I need to be able to put in like 159, 201, stuff like that"). A track from
 * PACE_MIN to PACE_MAX dragged or tapped to the second, a minus and a plus for the last second,
 * and MINE for the rower's own median 5K (pace.ts). Plain views: no native slider, so no rebuild. */

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const START = 120;

export function PacePicker() {
  const p = useGamePace();
  const mine = p === "mine";
  const v = mine ? START : p;
  const [w, setW] = useState(0);
  const wRef = useRef(0);
  const at = (x: number) => {
    const k = Math.min(1, Math.max(0, x / Math.max(1, wRef.current)));
    void setGamePace(Math.round(PACE_MIN + k * (PACE_MAX - PACE_MIN)));
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => at(e.nativeEvent.locationX),
      onPanResponderMove: (e) => at(e.nativeEvent.locationX),
    }),
  ).current;
  const step = (d: number) => void setGamePace(Math.min(PACE_MAX, Math.max(PACE_MIN, v + d)));
  const k = (v - PACE_MIN) / (PACE_MAX - PACE_MIN);
  const box = { height: 44, minWidth: 44, alignItems: "center" as const, justifyContent: "center" as const, borderRadius: 8, borderWidth: 2, borderColor: C.ink };
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: mine }} onPress={() => void setGamePace("mine")} style={[box, { paddingHorizontal: 12, backgroundColor: mine ? C.ink : "transparent" }]}>
          <Text style={{ fontFamily: F.bold, fontSize: 15, color: mine ? C.paper : C.ink }}>Mine</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="One second faster" onPress={() => step(-1)} style={box}>
          <Text style={{ fontFamily: F.black, fontSize: 20, color: C.ink }}>−</Text>
        </Pressable>
        <Text style={{ fontFamily: F.black, fontSize: 28, color: mine ? C.gray : C.ink, minWidth: 72, textAlign: "center" }}>{mine ? "own" : clock(v)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="One second slower" onPress={() => step(1)} style={box}>
          <Text style={{ fontFamily: F.black, fontSize: 20, color: C.ink }}>+</Text>
        </Pressable>
      </View>
      {/* The track: the split as a number, low (fast) on the left. */}
      <View
        {...pan.panHandlers}
        accessibilityRole="adjustable"
        accessibilityLabel={`Game pace ${mine ? "your own" : clock(v)}`}
        onLayout={(e: LayoutChangeEvent) => {
          wRef.current = e.nativeEvent.layout.width;
          setW(e.nativeEvent.layout.width);
        }}
        style={{ height: 40, justifyContent: "center", marginTop: 6 }}
      >
        <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: C.line }} />
        {w > 0 && !mine ? <View pointerEvents="none" style={{ position: "absolute", left: k * w - 11, width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink }} /> : null}
      </View>
      <View pointerEvents="none" style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={mono(10, false, C.gray, 0.1)}>{clock(PACE_MIN)}</Text>
        <Text style={mono(10, false, C.gray, 0.1)}>{clock(PACE_MAX)}</Text>
      </View>
    </View>
  );
}
