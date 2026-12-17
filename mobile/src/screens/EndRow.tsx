import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, Modal, Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { C, F, fmtClock, fmtInt, isDark } from "../theme";
import { TelemetryMark, holdTouches, useModalHold } from "../ui";
import { TABLET, sheetLook } from "../layout";
import { holdUpright } from "../orient";

/* THE END OF A ROW (owner, 2026-12-16: "The log / discard / keep rowing confirmation menu needs
 * another pass ... the UI for when the row is done as well is also a little ugly"). Two pieces of the
 * live monitor (RowScreen Monitor), one look each since the owner picked (12-16 evening: "End look 2.
 * Simplify to LOG / DISCARD — drop 'Just its analytics' ... ← Back: Fig 77 (modal at the bottom)"):
 *
 *   EndPage   the END page, the monitor's first page (a swipe to the left, and where the app turns
 *             when the PM5 says the piece is finished): the row on a black TELEMETRY card, the meters
 *             and the time and nothing else (12-15: "total meters, total time, Log or Discard. No
 *             stats there"); under the thumb DISCARD | LOG side by side. Logged, the card says so and
 *             the two become DONE | ADD PHOTOS.
 *   EndSheet  what ← BACK asks of a row with meters on it ("never lose the row"), the race's opt out
 *             too (RaceRoom): it slides up from the foot, the meters at stake, LOG and DISCARD. No
 *             Keep rowing: a tap off the sheet slides it back down (owner, 12-16 evening: "← Back
 *             sheet should animate (slide), not pop. Drop 'Keep racing' (tap outside closes)").
 *
 * The one red in the app's black and white is here, on Discard: it throws a row away. */

export const danger = (): string => (isDark() ? "#FF6B5E" : "#D92D20");
const native = Platform.OS !== "web";

/* A way out: Log (or Add photos, Try again) is `log`, the blue one; Discard is `danger`, and `sure`
   once it has been pressed once on the END page; the rest are `quiet`. */
export type EndAct = { label: string; onPress: () => void; kind: "log" | "danger" | "quiet"; disabled?: boolean; sure?: boolean };
export type EndStatus = { big: string; small?: string; color: string };

function Act({ a, k, h = 64, size, style }: { a: EndAct; k: number; h?: number; /* The label's size; side by side a touch smaller. */ size?: number; style?: object }) {
  const red = danger();
  const fill = a.kind === "log" ? C.accent : a.kind === "danger" && a.sure ? red : "transparent";
  const edge = a.kind === "log" ? C.accent : a.kind === "danger" ? red : C.ink;
  const ink = a.kind === "log" ? C.onAccent : a.kind === "danger" ? (a.sure ? "#FFFFFF" : red) : C.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a.label}
      disabled={a.disabled}
      onPress={a.onPress}
      style={({ pressed }) => [{ minHeight: h * k, borderRadius: 14 * k, borderWidth: a.kind === "log" ? 0 : 2, borderColor: edge, backgroundColor: fill, alignItems: "center", justifyContent: "center", paddingHorizontal: 10, opacity: a.disabled ? 0.35 : pressed ? 0.7 : 1 }, style]}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.3} style={{ fontFamily: F.black, fontSize: (size ?? (a.kind === "log" ? 22 : 19)) * k, letterSpacing: 0.5, textTransform: "uppercase", color: ink, fontVariant: ["tabular-nums"] }}>
        {a.label}
      </Text>
    </Pressable>
  );
}

/* ---- THE END PAGE ------------------------------------------------------------------------------ */

/* Logged is said on the card itself, in the corner where TELEMETRY's mark leaves room; anything else
   (logging, not sent, not logged) under the card. */
const LOGGED = "Logged";

export function EndPage({ meters, seconds, demo, status, acts, w, h, wide: turned, k = 1, padX }: { meters: number; seconds: number; demo: boolean; status: EndStatus | null; acts: EndAct[]; w: number; h: number; wide: boolean; k?: number; padX: number }) {
  /* UPRIGHT ON A PHONE (owner, 2026-12-16 night, of Fig 131: "don't show; force portrait for the back
     sheet and END"): RowScreen holds the phone upright while this page is in front (orient.ts
     holdUpright); side by side is an iPad's alone, which turns everywhere. */
  const wide = TABLET && turned;
  const m = fmtInt(meters);
  const t = fmtClock(seconds, false);
  const logged = status?.big === LOGGED;
  const pair = acts.filter((a) => a.kind === "danger" || (a.kind === "log" && !a.disabled) || a.label === "Done");
  const rest = acts.filter((a) => !pair.includes(a));
  /* Side by side, the blue one at the right under the thumb: DISCARD | LOG, DONE | ADD PHOTOS. */
  pair.sort((a, b) => (a.kind === "log" ? 1 : 0) - (b.kind === "log" ? 1 : 0));
  const card = (
    <View style={{ backgroundColor: "#000000", borderRadius: 16 * k, borderWidth: isDark() ? 1 : 0, borderColor: "#333333", padding: 20 * k }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <TelemetryMark k={k} />
        {logged ? (
          <View accessibilityLabel="Logged" style={{ flexDirection: "row", alignItems: "center", gap: 6 * k, paddingHorizontal: 10 * k, height: 26 * k, borderRadius: 13 * k, backgroundColor: "#1F7A4D" }}>
            <Text style={{ fontFamily: F.black, fontSize: 13 * k, color: "#FFFFFF" }}>✓</Text>
            <Text style={{ fontFamily: F.monoBold, fontSize: 11 * k, letterSpacing: 2, color: "#FFFFFF" }}>LOGGED</Text>
          </View>
        ) : null}
      </View>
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
  const under =
    status && !logged ? (
      <View style={{ marginTop: 12 * k }}>
        <Text style={{ fontFamily: F.black, fontSize: 20 * k, lineHeight: 25 * k, color: status.color }}>{status.big}</Text>
        {status.small ? <Text style={{ fontFamily: F.mono, fontSize: 12 * k, lineHeight: 17 * k, color: C.gray, marginTop: 2 }}>{status.small}</Text> : null}
      </View>
    ) : null;
  const figures = (
    <>
      {card}
      {demo ? <Text style={{ fontFamily: F.mono, fontSize: 12 * k, color: C.gray, marginTop: 8 * k }}>Demo · nothing is saved</Text> : null}
      {under}
    </>
  );
  const buttons = (
    <View style={{ gap: 10 * k }}>
      {pair.length ? (
        <View style={{ flexDirection: "row", gap: 10 * k }}>
          {/* Half a row each: LOG, not "Log 352 m" (the card has the meters); a Discard pressed once is
              the red SURE?; the blue one a little wider. */}
          {pair.map((a) => (
            <Act key={a.label} a={a.kind === "log" && a.label.startsWith("Log ") ? { ...a, label: "Log" } : a.sure ? { ...a, label: "Sure?" } : a} k={k} size={20} style={{ flex: a.kind === "log" ? 1.3 : 1 }} />
          ))}
        </View>
      ) : null}
      {rest.map((a) => (
        <Act key={a.label} a={a} k={k} h={56} />
      ))}
    </View>
  );
  return wide ? (
    <View style={{ width: w, height: h, paddingHorizontal: padX, flexDirection: "row", alignItems: "center", gap: 28 * k }}>
      <View style={{ flex: 1 }}>{figures}</View>
      <View style={{ flex: 1 }}>{buttons}</View>
    </View>
  ) : (
    <View style={{ width: w, height: h, paddingHorizontal: padX, paddingBottom: 10 * k }}>
      <View style={{ flex: 1, justifyContent: "center", width: "100%", maxWidth: 520 * k, alignSelf: "center" }}>{figures}</View>
      <View style={{ width: "100%", maxWidth: 520 * k, alignSelf: "center" }}>{buttons}</View>
    </View>
  );
}

/* ---- THE SHEET ← BACK BRINGS UP ------------------------------------------------------------------- */

/* `eyebrow`: the race's "Opt out" over the question; `busy` and `said` while a race's row is sent. */
export function EndSheet({ meters, seconds, onLog, onDiscard, onKeep, eyebrow, busy, said, k = 1 }: { meters: number; seconds: number; onLog: () => void; onDiscard: () => void; onKeep: () => void; eyebrow?: string; busy?: boolean; said?: string; k?: number }) {
  useModalHold();
  /* UPRIGHT (owner, 2026-12-16 night, of Fig 132: "force portrait for the back sheet and END"): the
     phone is held upright while the sheet is up; an iPad on its side has it as a card in the middle. */
  useEffect(() => holdUpright(), []);
  const win = useWindowDimensions();
  const wide = TABLET && win.width > win.height;
  /* The phone's foot (an iPhone's home bar): not safe-area-context, which the iPhone builds made
     before it was in the app do not carry (insets.tsx), so an update must not reach for it. */
  const foot = Platform.OS === "ios" ? 24 : Platform.OS === "android" ? 12 : 0;
  const shade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const going = useRef(false);
  /* IT SLIDES UP, it does not pop: the shade fades in under it while the sheet comes up from the foot. */
  useEffect(() => {
    Animated.parallel([
      Animated.timing(shade, { toValue: 1, duration: 240, useNativeDriver: native }),
      Animated.timing(rise, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
    ]).start();
  }, [shade, rise]);
  /* A tap off the sheet: it slides back down, then the monitor is the monitor again. */
  const keep = () => {
    if (going.current || busy) return;
    going.current = true;
    Animated.parallel([
      Animated.timing(shade, { toValue: 0, duration: 200, useNativeDriver: native }),
      Animated.timing(rise, { toValue: 0, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: native }),
    ]).start(() => onKeep());
  };
  const m = fmtInt(meters);
  const t = fmtClock(seconds, false);
  const sl = sheetLook(wide, 520 * k);
  /* On the dark look the sheet is a shade off the black under it, with a hairline, so it has an edge. */
  const sheetBg = isDark() ? "#121212" : C.paper;
  const y = rise.interpolate({ inputRange: [0, 1], outputRange: [sl.rise + 60, 0] });
  return (
    <Modal visible transparent animationType="none" supportedOrientations={TABLET ? ["portrait", "landscape"] : ["portrait"]} onRequestClose={keep} statusBarTranslucent>
      <View {...holdTouches} style={{ flex: 1 }}>
        <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)", opacity: shade }}>
          <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={keep} />
        </Animated.View>
        <View pointerEvents="box-none" style={sl.frame}>
          <Animated.View style={[{ width: "100%", backgroundColor: sheetBg, borderTopWidth: isDark() ? 1 : 0, borderColor: C.line, borderTopLeftRadius: 22 * k, borderTopRightRadius: 22 * k, paddingHorizontal: 22 * k, paddingTop: 10 * k, paddingBottom: 22 * k + (wide ? 0 : foot), transform: [{ translateY: y }] }, sl.card, wide ? { opacity: shade } : null]}>
            <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 16 * k }} />
            <Text style={{ fontFamily: F.monoBold, fontSize: 12 * k, letterSpacing: 2.4, color: C.gray }}>{eyebrow ? `${eyebrow.toUpperCase()} · LOG OR DISCARD?` : "LOG OR DISCARD?"}</Text>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 12 * k, marginTop: 6 * k, marginBottom: 18 * k }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ flexShrink: 1, fontFamily: F.black, fontSize: 52 * k, lineHeight: 58 * k, color: C.ink, fontVariant: ["tabular-nums"], letterSpacing: -1 }}>
                {m} m
              </Text>
              <Text style={{ fontFamily: F.black, fontSize: 26 * k, color: C.gray, fontVariant: ["tabular-nums"] }}>{t}</Text>
            </View>
            <View style={{ gap: 10 * k }}>
              <Act a={{ label: busy ? "Logging" : `Log ${m} m`, onPress: onLog, kind: "log", disabled: busy }} k={k} />
              <Act a={{ label: "Discard", onPress: onDiscard, kind: "danger", disabled: busy }} k={k} />
            </View>
            {said ? <Text style={{ fontFamily: F.mono, fontSize: 12 * k, color: C.accent, marginTop: 10 * k }}>{said}</Text> : null}
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
}
