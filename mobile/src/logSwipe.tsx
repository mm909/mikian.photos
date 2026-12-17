import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, PanResponder, Platform, View, useWindowDimensions, type GestureResponderHandlers, type StyleProp, type ViewStyle } from "react-native";
import { C } from "./theme";
import { modals, scrub, setSideDrag } from "./ui";

/* THE LOG SLIDES, AND A SWIPE TAKES IT AWAY UNDER THE FINGER (owner, 2026-12-16: "When I click my log
 * button (the plus) and it opens up my connected screen, and I try to swipe ... to close it, it just
 * kind of pops out and disappears. It doesn't swipe. It probably should swipe, as to close").
 *
 * Why it popped: the log (RowScreen, under the plus) was a plain layer shown or hidden at once
 * (App.tsx, `display`), and the connected screen's swipe only waited for the finger to lift past
 * 80 pt and then hid it. Now the layer is this one: it slides in from the right as every page
 * opened over a tab does (App.tsx Slide), and a drag across the connect page or the connected screen
 * moves it with the finger; past a third of the way or flicked, it goes off to the right, short of
 * that it springs back. Not on the monitor: its pages turn sideways under the same finger. */

type Drag = { move: (dx: number) => void; release: (dx: number, vx: number) => void; cancel: () => void };
const DragCtx = createContext<Drag | null>(null);

export function LogLayer({ shown, onClose, style, children }: { shown: boolean; /* Dragged away: the log put away (App.tsx back). */ onClose: () => void; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const width = useWindowDimensions().width;
  const native = Platform.OS !== "web";
  const x = useRef(new Animated.Value(width)).current;
  const [vis, setVis] = useState(shown);
  /* Dragged off already: put away where it is, not slid out a second time. */
  const gone = useRef(false);
  useEffect(() => {
    if (shown) {
      gone.current = false;
      setVis(true);
      x.setValue(width);
      Animated.timing(x, { toValue: 0, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
      return;
    }
    if (gone.current) {
      setVis(false);
      return;
    }
    Animated.timing(x, { toValue: width, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(({ finished }) => {
      if (finished) setVis(false);
    });
    // On each opening and putting away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const drag = useRef<Drag>({
    move: (dx) => x.setValue(Math.max(0, dx)),
    release: (dx, vx) => {
      if (dx > width / 3 || vx > 0.6) {
        Animated.timing(x, { toValue: width, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => {
          gone.current = true;
          closeRef.current();
        });
      } else Animated.spring(x, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start();
    },
    cancel: () => Animated.spring(x, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start(),
  }).current;
  return (
    <DragCtx.Provider value={drag}>
      <Animated.View style={[{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, display: vis || shown ? "flex" : "none", transform: [{ translateX: x }] }, style]}>{children}</Animated.View>
    </DragCtx.Provider>
  );
}

/* The drag, for a screen inside the log: its handlers go on the screen's outer view. Outside the
   layer (none above it), a swipe right past 80 pt still calls `fallback` when the finger lifts. */
export function useLogSwipe(fallback: () => void): GestureResponderHandlers {
  const ctx = useContext(DragCtx);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const back = useRef(fallback);
  back.current = fallback;
  return useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => modals.open === 0 && !scrub.on && g.dx > 10 && g.dx > Math.abs(g.dy) * 1.8,
      onPanResponderGrant: () => setSideDrag(true),
      onPanResponderMove: (_e, g) => ctxRef.current?.move(g.dx),
      onPanResponderRelease: (_e, g) => {
        setSideDrag(false);
        if (ctxRef.current) ctxRef.current.release(g.dx, g.vx);
        else if (g.dx > 80 || g.vx > 0.6) back.current();
      },
      onPanResponderTerminate: () => {
        setSideDrag(false);
        ctxRef.current?.cancel();
      },
    }),
  ).current.panHandlers;
}

/* A plain wrapper, for a screen that wants the drag on all of itself. */
export function LogSwipeArea({ onBack, children, style }: { onBack: () => void; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const h = useLogSwipe(onBack);
  return (
    <View style={[{ flex: 1 }, style]} {...h}>
      {children}
    </View>
  );
}

/* A PAGE OVER THE LOG (owner, 2026-12-17: "the races menu doesn't really fly in ... should be flying in from
   the right"): in from the right as every page does, the log still under it, and out the same way; a drag
   from its left edge moves it with the finger. `children` are handed the way out; `onGone` once it is off. */
export function SlideOver({ onGone, children }: { onGone: () => void; children: (leave: () => void) => ReactNode }) {
  const width = useWindowDimensions().width;
  const native = Platform.OS !== "web";
  const x = useRef(new Animated.Value(width)).current;
  const going = useRef(false);
  const gone = useRef(onGone);
  gone.current = onGone;
  const w = useRef(width);
  w.current = width;
  useEffect(() => {
    Animated.timing(x, { toValue: 0, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [x, native]);
  const leave = useRef(() => {
    if (going.current) return;
    going.current = true;
    Animated.timing(x, { toValue: w.current, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => gone.current());
  }).current;
  const home = () => Animated.spring(x, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start();
  const edge = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => modals.open === 0 && !scrub.on && g.dx > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderGrant: () => setSideDrag(true),
      onPanResponderMove: (_e, g) => x.setValue(Math.max(0, g.dx)),
      onPanResponderRelease: (_e, g) => {
        setSideDrag(false);
        if (g.dx > w.current / 3 || g.vx > 0.6) leave();
        else home();
      },
      onPanResponderTerminate: () => {
        setSideDrag(false);
        home();
      },
    }),
  ).current;
  return (
    <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.paper, transform: [{ translateX: x }] }}>
      {children(leave)}
      <View {...edge.panHandlers} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 22 }} />
    </Animated.View>
  );
}
