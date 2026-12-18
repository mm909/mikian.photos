import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Platform, Pressable, Text, View } from "react-native";
import { openBackyard, openBackyardSheet, useBackyard, yardNow } from "../live/backyard";
import { openRaceRoom } from "../live/RaceBar";
import { C, F, isDark } from "../theme";
import { useRaceDoor } from "./Races";

/* ONE + (owner, 2026-12-17: "we have 2 plus buttons. We have this log button, and then we also have this
 * start a race button. And it'd be kind of nice maybe that they combine ... let's experiment with that plus
 * button, bringing up a sub menu to log by hand, connect my rower, start a race ... workout or race ... This
 * definitely has to be in the dev"). ROW DEV'S: the + at the top left drops this panel.
 *
 *   WORKOUT and RACE   the two things to do, the same size, side by side: a workout is the log screen (the
 *                      PM5, then the piece), a race is the start sheet (when, then the same piece picker).
 *   BACKYARD ROW       its own format (screens/Backyard.tsx), the one on now first.
 *   Two lines          log by hand, and a race's code.
 *
 * An overlay in the app, not a Modal: what it opens may be a Modal, and nothing native is taken down under it. */
export function PlusMenu({ top, left = 0, onClose, onWorkout, onByHand }: { /* Where the head ends. */ top: number; /* Where the app's column starts (an iPad). */ left?: number; onClose: () => void; onWorkout: () => void; onByHand: () => void }) {
  const native = Platform.OS !== "web";
  const a = useRef(new Animated.Value(0)).current;
  const [gone, setGone] = useState(false);
  const door = useRaceDoor({
    onRoom: (r) => {
      onClose();
      openRaceRoom(r);
    },
    /* The sheet shut with nothing made: the menu goes with it. */
    reload: () => setTimeout(onClose, 700),
  });
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 170, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [a, native]);
  const go = (then: () => void) => Animated.timing(a, { toValue: 0, duration: 120, useNativeDriver: native }).start(then);
  const leave = (then?: () => void) =>
    go(() => {
      onClose();
      then?.();
    });
  /* The race's sheet is held here, so the panel goes and this stays until the sheet is done. */
  const sheet = (open: () => void) =>
    go(() => {
      setGone(true);
      open();
    });
  const yard = useBackyard().list.find((y) => y.state === "on");
  const line = isDark() ? "#3a3a3a" : C.line;
  const tile = (label: string, sub: string, art: ReactNode, onPress: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}. ${sub}`} onPress={onPress} style={({ pressed }) => ({ flex: 1, borderRadius: 14, backgroundColor: label === "Race" ? "#000000" : C.accent, borderWidth: label === "Race" && isDark() ? 1 : 0, borderColor: "#5c5c5c", padding: 14, height: 132, justifyContent: "space-between", opacity: pressed ? 0.8 : 1 })}>
      {art}
      <View>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: label === "Race" ? "#FFFFFF" : C.onAccent }}>{label}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.bold, fontSize: 13, color: label === "Race" ? "#FFFFFF" : C.onAccent, opacity: 0.85, marginTop: 1 }}>{sub}</Text>
      </View>
    </Pressable>
  );
  const row = (label: string, onPress: () => void, sub = "") => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={sub ? `${label}. ${sub}` : label} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, borderTopWidth: 1, borderColor: line, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ flex: 1, fontFamily: F.black, fontSize: 16, color: C.ink }}>{label}</Text>
      {sub ? <Text style={{ fontFamily: F.bold, fontSize: 13, color: yard && label === "Backyard row" ? "#ff3b30" : C.gray }}>{sub}</Text> : null}
      <Text style={{ fontFamily: F.black, fontSize: 18, color: C.ink }}>›</Text>
    </Pressable>
  );
  return (
    <>
      {gone ? null : (
        <View accessibilityViewIsModal style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}>
          <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)", opacity: a }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close the menu" onPress={() => leave()} style={{ flex: 1 }} />
          </Animated.View>
          <Animated.View
            style={{ position: "absolute", left: left + 10, right: 10, top, maxWidth: 460, borderRadius: 20, backgroundColor: isDark() ? "#141414" : C.paper, borderWidth: isDark() ? 1 : 0, borderColor: line, padding: 12, paddingBottom: 2, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 12, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }] }}
          >
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
              {tile("Workout", "Row on your own", <Lanes n={1} ink={C.onAccent} />, () => leave(onWorkout))}
              {tile("Race", "Start one", <Lanes n={3} ink="#FFFFFF" />, () => sheet(door.open))}
            </View>
            {row("Backyard row", () => leave(() => (yard ? openBackyard(yard.id) : openBackyardSheet())), yard ? `● Yard ${yardNow(yard, Date.now()).n} of ${yard.yards}` : "10K every hour")}
            {row("Log by hand", () => leave(onByHand))}
            {row("Enter a race code", () => sheet(door.code))}
          </Animated.View>
        </View>
      )}
      {door.el}
    </>
  );
}

/* The two tiles' picture: one lane, or three with boats apart. */
function Lanes({ n, ink }: { n: 1 | 3; ink: string }) {
  const at = n === 1 ? [0.62] : [0.78, 0.5, 0.64];
  return (
    <View style={{ height: 34, justifyContent: n === 1 ? "center" : "space-between" }}>
      {at.map((x, i) => (
        <View key={i} style={{ height: 6, borderRadius: 3, overflow: "hidden" }}>
          <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: ink, opacity: 0.25 }} />
          <View style={{ width: `${x * 100}%`, height: 6, borderRadius: 3, backgroundColor: ink }} />
        </View>
      ))}
    </View>
  );
}
