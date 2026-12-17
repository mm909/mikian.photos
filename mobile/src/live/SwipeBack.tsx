import { useEffect, useRef, type MutableRefObject, type ReactNode } from "react";
import { Animated, Easing, PanResponder, Platform, useWindowDimensions } from "react-native";
import { scrub, setSideDrag } from "../ui";

/* A SWIPE RIGHT IS THE WAY BACK (owner, 2026-12-16, of one rower watched in a race: "I also can't swipe
 * left to close this. I have to go back to the race ... I should be able to swipe to go back to the
 * race"). The screen follows the finger; past a third of the way, or flicked, it goes and `onGone`
 * closes it; short of that it springs back. The page drawn over a tab does the same (App.tsx
 * EventPop). Not under a graph being scrubbed (ui.tsx scrub), and not a drag that is more up and down.
 *
 * A PUSHED SCREEN (owner, 2026-12-16, 12-16c, of the race room: "slide in from the RIGHT, swipe to go
 * back (not from the bottom)"): `enter` slides it in from the right as it opens; `goRef` is handed the
 * way out (× pressed), the same slide to the right, then `onGone`. */
export function SwipeBack({ children, onGone, bg, enter, goRef }: { children: ReactNode; onGone: () => void; bg: string; enter?: boolean; goRef?: MutableRefObject<(() => void) | null> }) {
  const width = useWindowDimensions().width;
  const native = Platform.OS !== "web";
  const x = useRef(new Animated.Value(enter ? width : 0)).current;
  useEffect(() => {
    if (enter) Animated.timing(x, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
    // On mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const gone = useRef(onGone);
  gone.current = onGone;
  const w = useRef(width);
  w.current = width;
  if (goRef) goRef.current = () => Animated.timing(x, { toValue: w.current, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => gone.current());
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
