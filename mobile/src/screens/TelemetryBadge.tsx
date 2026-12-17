import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Modal, PanResponder, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import type { Erg } from "../erg/useErg";
import { Logo } from "../logo";
import { C, F, isDark } from "../theme";
import { Btn, holdTouches, useModalHold } from "../ui";

/* THE TELEMETRY BADGE, top right of the connected screen (owner, 2026-12-16: "I don't like how round
 * this pill is ... I like showing the PM5 ID number up there as well, and maybe it's like a flashing
 * green button or lights, or maybe it's something with telemetry branded ... Maybe this is like
 * TELEMETRY with the ROW logo and then the PM5 ID up there"). The telemetry mark's black chip (ui.tsx
 * TelemetryMark, a 5 corner, not a pill): the white ROW curve, TELEMETRY over the monitor's number,
 * and a light that breathes green while the PM5 talks, red once it has gone. A press slides up the
 * monitor's sheet (ErgSheet). 12-16b: smaller, the word TELEMETRY gone, the light flashes (below). */

const GREEN = "#2FD27A";
const RED = "#FF4D4D";

/* "PM5 530724321 Row" → "PM5 530724321"; the dummy, the demo, a monitor with no number as they are. */
export function ergId(erg: Pick<Erg, "name" | "demo" | "dummy">): string {
  if (erg.demo && !erg.dummy) return "DEMO";
  const n = (erg.name || "PM5").match(/(\d{6,12})/)?.[1];
  return n ? `PM5 ${n}` : (erg.name || "PM5").toUpperCase();
}

/* The light: breathing while connected, still and red once lost. */
export function ErgLight({ lost, size = 10 }: { lost: boolean; size?: number }) {
  const a = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (lost) {
      a.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 0.25, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(a, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [lost, a]);
  const col = lost ? RED : GREEN;
  return (
    <View style={{ width: size * 2, height: size * 2, alignItems: "center", justifyContent: "center" }}>
      {/* The glow round it, breathing with it. */}
      {!lost ? <Animated.View style={{ position: "absolute", width: size * 2, height: size * 2, borderRadius: size, backgroundColor: col, opacity: a.interpolate({ inputRange: [0.25, 1], outputRange: [0, 0.28] }) }} /> : null}
      <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: col, opacity: lost ? 1 : a.interpolate({ inputRange: [0.25, 1], outputRange: [0.55, 1] }) }} />
    </View>
  );
}

/* THE CONNECTED MARK, SMALLER (owner, 2026-12-16b: "too big. Drop the word TELEMETRY; white-on-black
   logo + PM5 serial + a flashing light (green or white). Must still be where you disconnect"): a
   black chip, the white ROW curve, the monitor's number, a light that blinks while the PM5 talks (red
   and still once it has gone). A press slides up the monitor's sheet (ErgSheet). */
export function TelemetryBadge({ erg, onPress }: { erg: Erg; onPress: () => void }) {
  const lost = !!erg.error;
  const id = ergId(erg);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={lost ? `${id}, connection lost` : `Connected to ${id}`}
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, height: 32, paddingLeft: 9, paddingRight: 8, borderRadius: 6, backgroundColor: "#000000", borderWidth: 1, borderColor: isDark() ? "#3a3a3a" : "#000000", opacity: pressed ? 0.75 : 1 })}
    >
      <Logo size={17} color="#FFFFFF" />
      <Text numberOfLines={1} style={{ fontFamily: F.monoBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.6, color: lost ? RED : "#FFFFFF", fontVariant: ["tabular-nums"] }}>{lost ? "LOST" : id}</Text>
      <Blink lost={lost} />
    </Pressable>
  );
}

/* A light that FLASHES (on, off), not one that breathes: the PM5 is talking. */
function Blink({ lost }: { lost: boolean }) {
  const a = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (lost) {
      a.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a, { toValue: 1, duration: 80, useNativeDriver: Platform.OS !== "web" }),
        Animated.delay(620),
        Animated.timing(a, { toValue: 0.12, duration: 80, useNativeDriver: Platform.OS !== "web" }),
        Animated.delay(420),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [lost, a]);
  return <Animated.View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: lost ? RED : isDark() ? "#FFFFFF" : GREEN, opacity: a }} />;
}

/* A SHEET THAT SLIDES UP (owner, 2026-12-16: "I don't like how the menu kind of appears. Maybe it can
 * slide in, or slide up"): the dim fades in behind it, the sheet comes up from the foot and goes back
 * down the same way; a drag down on it takes it away under the finger. */
export function SlideSheet({ onClose, children }: { onClose: () => void; children: (close: (then?: () => void) => void) => ReactNode }) {
  useModalHold();
  const h = useWindowDimensions().height;
  const native = Platform.OS !== "web";
  const y = useRef(new Animated.Value(h)).current;
  const dim = useRef(new Animated.Value(0)).current;
  const going = useRef(false);
  useEffect(() => {
    Animated.parallel([
      Animated.timing(y, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      Animated.timing(dim, { toValue: 1, duration: 220, useNativeDriver: native }),
    ]).start();
  }, [y, dim, native]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  /* Down, then away; `then` after it (a Disconnect waits for the sheet to be gone). */
  const close = useRef((then?: () => void) => {
    if (going.current) return;
    going.current = true;
    Animated.parallel([
      Animated.timing(y, { toValue: h, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: native }),
      Animated.timing(dim, { toValue: 0, duration: 200, useNativeDriver: native }),
    ]).start(() => {
      closeRef.current();
      then?.();
    });
  }).current;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => g.dy > 8 && g.dy > Math.abs(g.dx) * 1.5,
      onPanResponderMove: (_e, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_e, g) => {
        if (g.dy > 90 || g.vy > 0.6) close();
        else Animated.spring(y, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start();
      },
      onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start(),
    }),
  ).current;
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => close()}>
      <View {...holdTouches} style={{ flex: 1, justifyContent: "flex-end" }}>
        <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.5)", opacity: dim }}>
          <Pressable accessibilityLabel="Close" onPress={() => close()} style={{ flex: 1 }} />
        </Animated.View>
        <Animated.View {...pan.panHandlers} style={{ backgroundColor: C.paper, borderTopLeftRadius: 14, borderTopRightRadius: 14, borderTopWidth: isDark() ? 1 : 0, borderColor: C.line, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 40, transform: [{ translateY: y }] }}>
          <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 16 }} />
          <View style={{ width: "100%", maxWidth: 520, alignSelf: "center" }}>{children(close)}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}

/* WHAT THE BADGE OPENS: the monitor, its tally on this erg, Disconnect, Close (and Reconnect once lost). */
export function ErgSheet({ erg, tally, onClose, onDisconnect }: { erg: Erg; tally: string; onClose: () => void; onDisconnect: () => void }) {
  const lost = !!erg.error;
  const demo = erg.demo && !erg.dummy;
  return (
    <SlideSheet onClose={onClose}>
      {(close) => (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "flex-start", backgroundColor: "#000000", borderRadius: 6, paddingLeft: 12, paddingRight: 8, paddingVertical: 8, borderWidth: isDark() ? 1 : 0, borderColor: "#3a3a3a" }}>
            <Logo size={26} color="#FFFFFF" />
            <ErgLight lost={lost} size={9} />
            <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.8, color: lost ? RED : GREEN }}>{lost ? "LOST" : demo ? "DEMO" : "LIVE"}</Text>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 32, lineHeight: 38, color: C.ink, marginTop: 16, fontVariant: ["tabular-nums"] }}>
            {demo ? "Demo row" : ergId(erg)}
          </Text>
          {tally && !demo ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.gray, marginTop: 4 }}>{tally}</Text> : null}
          {lost ? <Btn label="Reconnect" onPress={() => close(() => erg.connect())} style={{ marginTop: 22 }} /> : null}
          <Btn label={demo ? "Stop the demo" : "Disconnect"} quiet={lost} onPress={() => close(onDisconnect)} style={{ marginTop: lost ? 10 : 22 }} />
          <Btn label="Close" quiet onPress={() => close()} style={{ marginTop: 10 }} />
        </>
      )}
    </SlideSheet>
  );
}
