import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import type { Best } from "../erg/highlights";
import { mono } from "../site";
import { C, F } from "../theme";

/* NEW BEST, the stamp at the head of the page a row lands on (owner, 2026-12-15: "It needs to feel
 * cool when you get a new best pace, right? Or it just needs to be noted a little better. Right
 * now, I think it's like in the analytics, like text, but instead, like we should have an
 * indicator, that you rode your fastest pace or things like that").
 *
 * The first best is the stamp: what (5K), the figure now, big, and under it the gain and the
 * figure it beat. Any other best the row set is one line under a rule in the same box. It lands
 * like a stamp a moment after the page (a little large and tilted, settling), the blue rule along
 * its top draws across, and the phone gives one tap. Ink and the one accent; no praise. Nothing at
 * all when the row set no best (erg/highlights.ts bestsOf). */
export function NewBest({ bests, delay = 700 }: { bests: Best[]; delay?: number }) {
  const land = useRef(new Animated.Value(0)).current;
  const rule = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!bests.length) return;
    const t = setTimeout(() => {
      if (Platform.OS !== "web") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => null);
    }, delay + 120);
    Animated.sequence([
      Animated.delay(delay),
      Animated.spring(land, { toValue: 1, friction: 5, tension: 120, useNativeDriver: Platform.OS !== "web" }),
    ]).start();
    Animated.sequence([Animated.delay(delay + 260), Animated.timing(rule, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: false })]).start();
    return () => clearTimeout(t);
  }, [bests.length, delay, land, rule]);
  if (!bests.length) return null;
  const [top, ...rest] = bests;
  const opacity = land.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] });
  const scale = land.interpolate({ inputRange: [0, 1], outputRange: [1.35, 1] });
  const rotate = land.interpolate({ inputRange: [0, 1], outputRange: ["-5deg", "0deg"] });
  const label = `New best. ${top.what}, ${top.now}, ${top.gain}, was ${top.was}.${rest.map((b) => ` New best. ${b.what}, ${b.now}, ${b.gain}.`).join("")}`;
  return (
    <Animated.View accessible accessibilityLabel={label} style={{ marginTop: 18, opacity, transform: [{ scale }, { rotate }] }}>
      <View style={{ borderWidth: 2.5, borderColor: C.ink, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, overflow: "hidden" }}>
        <Animated.View style={{ position: "absolute", left: 0, top: 0, height: 5, backgroundColor: C.accent, width: rule.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 }}>
          <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.6, color: C.onAccent, backgroundColor: C.accent, paddingHorizontal: 8, paddingVertical: 3 }}>NEW BEST</Text>
          <Text style={mono(12, true, C.ink, 0.14)}>{top.what}</Text>
        </View>
        <Text style={{ fontFamily: F.black, fontSize: 46, lineHeight: 52, letterSpacing: -1, color: C.ink, marginTop: 8, fontVariant: ["tabular-nums"] }}>{top.now}</Text>
        <Text style={{ fontFamily: F.mono, fontSize: 13, color: C.gray, marginTop: 2, fontVariant: ["tabular-nums"] }}>
          <Text style={{ fontFamily: F.monoBold, color: C.ink }}>{top.gain}</Text>  was {top.was}
        </Text>
        {rest.map((b) => (
          <View key={b.kind} style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: C.line }}>
            <Text style={mono(11, true, C.ink, 0.12)}>{b.what}</Text>
            <Text style={{ fontFamily: F.mono, fontSize: 13, color: C.gray, fontVariant: ["tabular-nums"] }}>
              <Text style={{ fontFamily: F.black, fontSize: 17, color: C.ink }}>{b.now}</Text>  {b.gain}
            </Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}
