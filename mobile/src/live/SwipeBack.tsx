import { useRef, type ReactNode } from "react";
import { Animated, Easing, PanResponder, Platform, useWindowDimensions } from "react-native";
import { scrub, setSideDrag } from "../ui";

/* A SWIPE RIGHT IS THE WAY BACK (owner, 2026-12-16, of one rower watched in a race: "I also can't swipe
 * left to close this. I have to go back to the race ... I should be able to swipe to go back to the
 * race"). The screen follows the finger; past a third of the way, or flicked, it goes and `onGone`
 * closes it; short of that it springs back. The page drawn over a tab does the same (App.tsx
 * EventPop). Not under a graph being scrubbed (ui.tsx scrub), and not a drag that is more up and down. */
export function SwipeBack({ children, onGone, bg }: { children: ReactNode; onGone: () => void; bg: string }) {
  const width = useWindowDimensions().width;
  const native = Platform.OS !== "web";
  const x = useRef(new Animated.Value(0)).current;
  const gone = useRef(onGone);
  gone.current = onGone;
  const w = useRef(width);
  w.current = width;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => !scrub.on && g.dx > 12 && g.dx > Math.abs(g.dy) * 1.6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => setSideDrag(true),
      onPanResponderMove: (_e, g) => x.setValue(Math.max(0, g.dx)),
      onPanResponderRelease: (_e, g) => {
        setSideDrag(false);
        if (g.dx > w.current / 3 || g.vx > 0.6) Animated.timing(x, { toValue: w.current, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => gone.current());
        else Animated.spring(x, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start();
      },
      onPanResponderTerminate: () => {
        setSideDrag(false);
        Animated.spring(x, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start();
      },
    }),
  ).current;
  return (
    <Animated.View {...pan.panHandlers} style={{ flex: 1, backgroundColor: bg, transform: [{ translateX: x }] }}>
      {children}
    </Animated.View>
  );
}
