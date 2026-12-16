import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Modal, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { C, F, fmtClock, fmtInt, isDark } from "../theme";
import { TelemetryMark, holdTouches, useModalHold } from "../ui";
import { Eye } from "../site";
import { sheetLook } from "../layout";
import { END_LOOKS, SHEET_LOOKS, setEndLook, setSheetLook, useEndLook, useSheetLook, type EndLook } from "./endLook";

/* THE END OF A ROW (owner, 2026-12-16: "The log / discard / keep rowing confirmation menu needs
 * another pass. The UI doesn't look very good. And ... the UI for when the row is done as well is
 * also a little ugly ... You can pick a new one and then give me maybe a couple different options").
 * Two pieces of the live monitor (RowScreen Monitor), each in three looks picked in ROW Dev under
 * Settings › Developer › End of a row (endLook.ts); look 1 of each is the pick and everybody's.
 *
 *   EndPage   the END page, the monitor's first page (a swipe to the left, and where the app turns
 *             when the PM5 says the piece is finished): the meters and the time, nothing else
 *             (owner, 12-15: "total meters, total time, Log or Discard. No stats there"), and the
 *             way out under the thumb.
 *   EndSheet  what ← BACK asks of a row with meters on it ("never lose the row"): Log, Discard,
 *             Keep rowing. It slides up; Log is the one blue thing, Discard is red, Keep rowing is
 *             the quiet way back to the monitor (a tap off the sheet does the same).
 *
 * The one red in the app's black and white is here, on Discard: it throws a row away. */

export const danger = (): string => (isDark() ? "#FF6B5E" : "#D92D20");
const native = Platform.OS !== "web";

/* A way out: Log (or Add photos, Try again) is `log`, the blue one; Discard is `danger`, and `sure`
   once it has been pressed once on the END page; the rest are `quiet`. */
export type EndAct = { label: string; onPress: () => void; kind: "log" | "danger" | "quiet"; disabled?: boolean; sure?: boolean };
export type EndStatus = { big: string; small?: string; color: string };

function Act({ a, k, h = 64, on = "page", style }: { a: EndAct; k: number; h?: number; on?: "page" | "black"; style?: object }) {
  const red = on === "black" ? "#FF6B5E" : danger();
  const fill = a.kind === "log" ? C.accent : a.kind === "danger" && a.sure ? red : "transparent";
  const edge = a.kind === "log" ? C.accent : a.kind === "danger" ? red : on === "black" ? "#F5F5F5" : C.ink;
  const ink = a.kind === "log" ? C.onAccent : a.kind === "danger" ? (a.sure ? "#FFFFFF" : red) : on === "black" ? "#F5F5F5" : C.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a.label}
      disabled={a.disabled}
      onPress={a.onPress}
      style={({ pressed }) => [{ minHeight: (a.kind === "log" ? h : h - 8) * k, borderRadius: 14 * k, borderWidth: a.kind === "log" ? 0 : 2, borderColor: edge, backgroundColor: fill, alignItems: "center", justifyContent: "center", paddingHorizontal: 10, opacity: a.disabled ? 0.35 : pressed ? 0.7 : 1 }, style]}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.3} style={{ fontFamily: F.black, fontSize: (a.kind === "log" ? 22 : 18) * k, letterSpacing: 0.5, textTransform: "uppercase", color: ink, fontVariant: ["tabular-nums"] }}>
        {a.label}
      </Text>
    </Pressable>
  );
}

function Status({ s, k, center, color }: { s: EndStatus; k: number; center?: boolean; color?: string }) {
  return (
    <View style={{ alignItems: center ? "center" : "flex-start", marginTop: 14 * k }}>
      <Text style={{ fontFamily: F.black, fontSize: 22 * k, lineHeight: 27 * k, color: color ?? s.color }}>{s.big}</Text>
      {s.small ? <Text style={{ fontFamily: F.mono, fontSize: 12 * k, lineHeight: 17 * k, color: C.gray, marginTop: 2, textAlign: center ? "center" : "left" }}>{s.small}</Text> : null}
    </View>
  );
}

/* ---- THE END PAGE ------------------------------------------------------------------------------ */

export function EndPage({ dev, meters, seconds, demo, status, acts, w, h, wide, k = 1, padX }: { /* ROW Dev: the picked look; else look 1. */ dev: boolean; meters: number; seconds: number; demo: boolean; status: EndStatus | null; acts: EndAct[]; w: number; h: number; wide: boolean; k?: number; padX: number }) {
  const look = useEndLook(dev);
  const m = fmtInt(meters);
  const t = fmtClock(seconds, false);
  const log = acts.filter((a) => a.kind === "log");
  const rest = acts.filter((a) => a.kind !== "log");
  const demoLine = demo ? <Text style={{ fontFamily: F.mono, fontSize: 12 * k, color: C.gray, marginTop: 6 * k }}>Demo · nothing is saved</Text> : null;

  /* The buttons: stacked, Log first, under the thumb. */
  const stack = (
    <View style={{ gap: 10 * k }}>
      {acts.map((a) => (
        <Act key={a.label} a={a} k={k} />
      ))}
    </View>
  );
  const page = (figures: ReactNode, buttons: ReactNode, center = false) =>
    wide ? (
      <View style={{ width: w, height: h, paddingHorizontal: padX, flexDirection: "row", alignItems: "center", gap: 28 * k }}>
        <View style={{ flex: 1, alignItems: center ? "center" : "stretch" }}>{figures}</View>
        <View style={{ flex: 1 }}>{buttons}</View>
      </View>
    ) : (
      <View style={{ width: w, height: h, paddingHorizontal: padX, paddingBottom: 10 * k }}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: center ? "center" : "stretch", width: "100%", maxWidth: 520 * k, alignSelf: "center" }}>{figures}</View>
        <View style={{ width: "100%", maxWidth: 520 * k, alignSelf: "center" }}>{buttons}</View>
      </View>
    );

  if (look === 2) {
    /* TICKET: the row on a black TELEMETRY card, the way the feed marks a recorded row. */
    const card = (
      <View style={{ backgroundColor: "#000000", borderRadius: 16 * k, borderWidth: isDark() ? 1 : 0, borderColor: "#333333", padding: 20 * k }}>
        <TelemetryMark k={k} />
        <Text style={{ fontFamily: F.monoBold, fontSize: 11 * k, letterSpacing: 2, color: "#8C8C8C", marginTop: 22 * k }}>METERS</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontFamily: F.black, fontSize: (wide ? 64 : 76) * k, lineHeight: (wide ? 70 : 84) * k, color: "#FFFFFF", fontVariant: ["tabular-nums"], letterSpacing: -1.5 }}>
          {m}
        </Text>
        <View style={{ height: 1, backgroundColor: "#333333", marginVertical: 12 * k }} />
        <Text style={{ fontFamily: F.monoBold, fontSize: 11 * k, letterSpacing: 2, color: "#8C8C8C" }}>TIME</Text>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: (wide ? 40 : 46) * k, lineHeight: (wide ? 46 : 54) * k, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>
          {t}
        </Text>
      </View>
    );
    const buttons = (
      <View style={{ gap: 10 * k }}>
        {status ? <Status s={status} k={k} /> : null}
        <View style={{ flexDirection: "row", gap: 10 * k }}>
          {rest.filter((a) => a.kind === "danger").map((a) => (
            <Act key={a.label} a={a} k={k} style={{ flex: 1 }} />
          ))}
          {log.map((a) => (
            <Act key={a.label} a={a.label.startsWith("Log ") ? { ...a, label: "Log" } : a} k={k} style={{ flex: 1 }} />
          ))}
        </View>
        {rest.filter((a) => a.kind === "quiet").map((a) => (
          <Act key={a.label} a={a} k={k} />
        ))}
      </View>
    );
    return page(
      <>
        {card}
        {demoLine}
      </>,
      buttons,
    );
  }

  if (look === 3) {
    /* BOARD: the two figures as two lines of the monitor, the word left and the number right. */
    const line = (key: string, v: string, lead: boolean) => (
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: lead ? 3 : 1, borderColor: lead ? C.ink : C.line, paddingVertical: 10 * k }}>
        <Text style={{ fontFamily: F.monoBold, fontSize: 12 * k, letterSpacing: 2.2, color: C.ink }}>{key}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.black, fontSize: (wide ? 52 : 62) * k, lineHeight: (wide ? 58 : 70) * k, color: C.ink, fontVariant: ["tabular-nums"], letterSpacing: -1 }}>
          {v}
        </Text>
      </View>
    );
    return page(
      <>
        {line("METERS", m, true)}
        {line("TIME", t, false)}
        <View style={{ height: 1, backgroundColor: C.line }} />
        {demoLine}
        {status ? <Status s={status} k={k} /> : null}
      </>,
      stack,
    );
  }

  /* PLAIN, look 1: the meters as big as the page will take them, the time under, centred; Log at
     the foot under the thumb, Discard under it in red. */
  const size = Math.min((wide ? 96 : 112) * k, Math.floor(((wide ? w / 2 : w) - padX * 2) / Math.max(3.2, (m.length + 1) * 0.72)));
  return page(
    <>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontFamily: F.black, fontSize: size, lineHeight: Math.round(size * 1.08), color: C.ink, fontVariant: ["tabular-nums"], letterSpacing: -2, marginTop: 4 * k }}>
        {m}
        <Text style={{ fontSize: Math.round(size * 0.4), color: C.gray, letterSpacing: 0 }}> m</Text>
      </Text>
      <Text style={{ fontFamily: F.black, fontSize: 40 * k, lineHeight: 46 * k, color: C.gray, fontVariant: ["tabular-nums"] }}>{t}</Text>
      {demoLine}
      {status ? <Status s={status} k={k} center /> : null}
    </>,
    stack,
    true,
  );
}

/* ---- THE SHEET ← BACK BRINGS UP ------------------------------------------------------------------- */

export function EndSheet({ dev, meters, seconds, onLog, onDiscard, onKeep, k = 1 }: { dev: boolean; meters: number; seconds: number; onLog: () => void; onDiscard: () => void; onKeep: () => void; k?: number }) {
  useModalHold();
  const look = useSheetLook(dev);
  const win = useWindowDimensions();
  const wide = win.width > win.height;
  /* The phone's foot (an iPhone's home bar): not safe-area-context, which the iPhone builds made
     before it was in the app do not carry (insets.tsx), so an update must not reach for it. */
  const inset = { bottom: Platform.OS === "ios" ? 24 : Platform.OS === "android" ? 12 : 0 };
  const shade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const going = useRef(false);
  useEffect(() => {
    Animated.timing(shade, { toValue: 1, duration: 220, useNativeDriver: native }).start();
    Animated.spring(rise, { toValue: 1, damping: 22, stiffness: 220, mass: 0.9, useNativeDriver: native }).start();
  }, [shade, rise]);
  /* Keep rowing: the sheet goes back down, then the monitor is the monitor again. */
  const keep = () => {
    if (going.current) return;
    going.current = true;
    Animated.parallel([
      Animated.timing(shade, { toValue: 0, duration: 180, useNativeDriver: native }),
      Animated.timing(rise, { toValue: 0, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: native }),
    ]).start(() => onKeep());
  };
  const m = fmtInt(meters);
  const t = fmtClock(seconds, false);
  const logA: EndAct = { label: `Log ${m} m`, onPress: onLog, kind: "log" };
  const dropA: EndAct = { label: "Discard", onPress: onDiscard, kind: "danger" };
  const keepWord = (color: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel="Keep rowing" onPress={keep} hitSlop={8} style={({ pressed }) => ({ minHeight: 52 * k, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 14 * k, letterSpacing: 2.2, color }}>KEEP ROWING</Text>
    </Pressable>
  );
  const sl = sheetLook(wide, 520 * k);
  /* On the dark look the sheet is a shade off the black under it, with a hairline, so it has an edge. */
  const sheetBg = isDark() ? "#121212" : C.paper;
  const backdrop = (
    <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)", opacity: shade }}>
      <Pressable accessibilityLabel="Keep rowing" style={{ flex: 1 }} onPress={keep} />
    </Animated.View>
  );

  let body: ReactNode;
  if (look === 2) {
    /* CARD: in the middle of the screen, Discard and Log side by side. */
    const scale = rise.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });
    body = (
      <View pointerEvents="box-none" style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 20 }}>
        <Animated.View style={{ width: "100%", maxWidth: 460 * k, backgroundColor: sheetBg, borderWidth: isDark() ? 1 : 0, borderColor: C.line, borderRadius: 20 * k, padding: 22 * k, opacity: shade, transform: [{ scale }] }}>
          <Text style={{ fontFamily: F.black, fontSize: 26 * k, lineHeight: 31 * k, color: C.ink }}>Log or discard?</Text>
          <Text style={{ fontFamily: F.black, fontSize: 20 * k, lineHeight: 26 * k, color: C.gray, fontVariant: ["tabular-nums"], marginTop: 4 * k }}>
            {m} m · {t}
          </Text>
          <View style={{ flexDirection: "row", gap: 10 * k, marginTop: 20 * k }}>
            <Act a={dropA} k={k} h={60} style={{ flex: 1 }} />
            <Act a={{ ...logA, label: "Log" }} k={k} h={60} style={{ flex: 1 }} />
          </View>
          <View style={{ marginTop: 6 * k }}>{keepWord(C.ink)}</View>
        </Animated.View>
      </View>
    );
  } else if (look === 3) {
    /* BLACK: a TELEMETRY panel slides up over the monitor, white on black. */
    const y = rise.interpolate({ inputRange: [0, 1], outputRange: [sl.rise + 120, 0] });
    body = (
      <View pointerEvents="box-none" style={sl.frame}>
        <Animated.View style={[{ width: "100%", backgroundColor: "#000000", borderTopLeftRadius: 22 * k, borderTopRightRadius: 22 * k, borderTopWidth: isDark() ? 1 : 0, borderColor: "#333333", paddingHorizontal: 22 * k, paddingTop: 20 * k, paddingBottom: 16 * k + (wide ? 0 : inset.bottom), transform: [{ translateY: y }] }, sl.card]}>
          <TelemetryMark k={k} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.black, fontSize: 64 * k, lineHeight: 70 * k, color: "#FFFFFF", fontVariant: ["tabular-nums"], letterSpacing: -1.5, marginTop: 16 * k }}>
            {m}
            <Text style={{ fontSize: 26 * k, color: "#8C8C8C", letterSpacing: 0 }}> m</Text>
          </Text>
          <Text style={{ fontFamily: F.black, fontSize: 28 * k, lineHeight: 34 * k, color: "#8C8C8C", fontVariant: ["tabular-nums"], marginBottom: 18 * k }}>{t}</Text>
          <View style={{ gap: 10 * k }}>
            <Act a={logA} k={k} on="black" />
            <Act a={dropA} k={k} on="black" />
            {keepWord("#F5F5F5")}
          </View>
        </Animated.View>
      </View>
    );
  } else {
    /* SHEET, look 1: from the foot, a handle on it; the meters at stake big, then Log, Discard, and
       Keep rowing as the quiet word under them. On its side a card in the middle (layout.ts). */
    const y = rise.interpolate({ inputRange: [0, 1], outputRange: [sl.rise, 0] });
    body = (
      <View pointerEvents="box-none" style={sl.frame}>
        <Animated.View style={[{ width: "100%", backgroundColor: sheetBg, borderTopWidth: isDark() ? 1 : 0, borderColor: C.line, borderTopLeftRadius: 22 * k, borderTopRightRadius: 22 * k, paddingHorizontal: 22 * k, paddingTop: 10 * k, paddingBottom: 10 * k + (wide ? 0 : inset.bottom), transform: [{ translateY: y }] }, sl.card, wide ? { opacity: shade } : null]}>
          <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 16 * k }} />
          <Text style={{ fontFamily: F.monoBold, fontSize: 12 * k, letterSpacing: 2.4, color: C.gray }}>LOG OR DISCARD?</Text>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 12 * k, marginTop: 6 * k, marginBottom: 18 * k }}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ flexShrink: 1, fontFamily: F.black, fontSize: 52 * k, lineHeight: 58 * k, color: C.ink, fontVariant: ["tabular-nums"], letterSpacing: -1 }}>
              {m} m
            </Text>
            <Text style={{ fontFamily: F.black, fontSize: 26 * k, color: C.gray, fontVariant: ["tabular-nums"] }}>{t}</Text>
          </View>
          <View style={{ gap: 10 * k }}>
            <Act a={logA} k={k} />
            <Act a={dropA} k={k} />
            {keepWord(C.ink)}
          </View>
        </Animated.View>
      </View>
    );
  }
  return (
    <Modal visible transparent animationType="none" supportedOrientations={["portrait", "landscape"]} onRequestClose={keep} statusBarTranslucent>
      <View {...holdTouches} style={{ flex: 1 }}>
        {backdrop}
        {body}
      </View>
    </Modal>
  );
}

/* ---- Settings › Developer › End of a row (ROW Dev's alone) ------------------------------------------ */

function Picker({ title, looks, on, set }: { title: string; looks: { n: EndLook; name: string; sub: string }[]; on: EndLook; set: (n: EndLook) => void }) {
  return (
    <View style={{ marginBottom: 26 }}>
      <Eye style={{ marginTop: 0, marginBottom: 0 }} left={title} />
      {looks.map((x) => {
        const is = on === x.n;
        return (
          <Pressable key={x.n} accessibilityRole="radio" accessibilityState={{ checked: is }} onPress={() => set(x.n)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, minHeight: 66, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.black, fontSize: 26, width: 28, color: is ? C.accent : C.ink }}>{x.n}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{x.name}</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 2 }}>{x.sub}</Text>
            </View>
            {is ? <Text style={{ fontFamily: F.monoBold, fontSize: 18, color: C.accent }}>✓</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function EndLookPicker() {
  const page = useEndLook(true);
  const sheet = useSheetLook(true);
  return (
    <View>
      <Picker title="The end page" looks={END_LOOKS} on={page} set={setEndLook} />
      <Picker title="← Back: log or discard" looks={SHEET_LOOKS} on={sheet} set={setSheetLook} />
    </View>
  );
}
