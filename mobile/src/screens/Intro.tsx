import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Animated, Easing, Image, Pressable, SafeAreaView, ScrollView, Text, View, useWindowDimensions, type GestureResponderEvent, type ImageSourcePropType } from "react-native";
import { api } from "../api";
import { ErgStepArt } from "../ergSteps";
import { PlusIcon } from "../icons";
import { Logo } from "../logo";
import { pacificToday } from "../pacific";
import { useSession } from "../session";
import { C, F, daysLeftIn, fmtInt } from "../theme";
import { BigBtn } from "../ui";
import Svg, { Path, Circle } from "react-native-svg";
import type { BoardData } from "../api";
import { Join, SignIn } from "./Account";
import { M2D_PATH } from "./M2D";

/* THE FIRST TOUCH (owner, 2026-11-30: "lets make a whole intro first touch
 * onboarding like sign up and showing them how to log and what the 100k
 * challange is and maybe a page for M2D when its live"). One screen at a
 * time over the whole app, a NEXT at the foot:
 *
 *   ROW         what it is, in one line
 *   LOG A ROW   the two ways: the PM5 connected, or the numbers by hand
 *   LIVE        the race on the phone while rowing, a picture of it
 *   AFTER       the coaching after a row, a picture of it
 *   THE 100K    this month's 100,000 m
 *   M2D         only while the Holiday Challenge is on
 *   SIGN IN     unless signed in
 *   YOUR ROWER  unless already a rower (the join, as on the profile)
 *   YOUR NUMBER and LOG YOUR FIRST ROW, or look around
 *
 * Shown once on a phone, to an account that is not yet a rower (App.tsx);
 * a rower who has joined never sees it. SKIP leaves the explaining for the
 * sign-in or the join, and from there for the app.
 *
 * REPLAY (Settings, Developer): every screen, the sign-in and the join
 * included, and nothing is sent. The way to look at it again and again
 * without making an account and deleting it. */

export const INTRO_KEY = "row.intro.done";
export const introDone = async (): Promise<boolean> => (await AsyncStorage.getItem(INTRO_KEY).catch(() => null)) === "1";
const markDone = () => AsyncStorage.setItem(INTRO_KEY, "1").catch(() => null);

type Step = "row" | "log" | "live" | "after" | "month" | "m2d" | "signin" | "join" | "number";

/* AN AD FOR THE APP, NOT A TOUR OF ITS BUTTONS (owner, 2026-11-30: "should
 * also just introduce/touch on analytics and the live view ... instead of a
 * walk through of them touching the literal buttons we can do it through
 * text screenshots"): the landing page's own pictures (public/row100k/
 * app-landing live-race and coaching), bundled. */
const LIVE_PIC = require("../../assets/intro/live.jpg") as ImageSourcePropType;

/* The Holiday Challenge, while it is on: the site says (M2D's own route). */
function useM2dOn(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    api<{ window?: { started: boolean; over: boolean } }>(M2D_PATH).then(
      (v) => setOn(!!v.window && v.window.started && !v.window.over),
      () => null,
    );
  }, []);
  return on;
}

/* EVERY METER ROWED, GOING UP (owner, 2026-11-30: "The first screen is
 * definitely our total lifetime meters just going up"). The site's total,
 * run on at the rate of the last seven days (api/row100k/app/total
 * perSec), drawn ten times a second. An older site with no rate: a quiet
 * 1.5 m a second. */
function useLifetime(): number | null {
  const [shown, setShown] = useState<number | null>(null);
  const base = useRef<{ m: number; rate: number; at: number } | null>(null);
  useEffect(() => {
    api<{ meters: number; perSec?: number }>("/api/row100k/app/total").then(
      (r) => {
        base.current = { m: r.meters, rate: r.perSec && r.perSec > 0 ? r.perSec : 1.5, at: Date.now() };
        setShown(r.meters);
      },
      () => null,
    );
    const id = setInterval(() => {
      const b = base.current;
      if (b) setShown(Math.floor(b.m + ((Date.now() - b.at) / 1000) * b.rate));
    }, 100);
    return () => clearInterval(id);
  }, []);
  return shown;
}

const monthName = (key: string) => new Date(`${key}-15T12:00:00Z`).toLocaleString("en-US", { month: "long", timeZone: "UTC" });

export function Intro({ preview, onClose, onFirstRow }: { preview?: boolean; onClose: () => void; onFirstRow: () => void }) {
  const { me } = useSession();
  const m2d = useM2dOn();
  /* What the steps were when the intro opened: signing in or joining part
     way through does not take their screens out from under the rower. */
  const [needs] = useState({ signin: preview || !me.signedIn, join: preview || !me.me });
  const steps = useMemo<Step[]>(() => ["row", "log", "live", "after", "month", ...(m2d ? (["m2d"] as const) : []), ...(needs.signin ? (["signin"] as const) : []), ...(needs.join ? (["join"] as const) : []), "number"], [m2d, needs]);
  const [at, setAt] = useState(0);
  const step = steps[Math.min(at, steps.length - 1)];
  const next = () => setAt((i) => Math.min(i + 1, steps.length - 1));
  const back = () => setAt((i) => Math.max(0, i - 1));
  const lifetime = useLifetime();
  /* A TAP ON THE RIGHT GOES ON, ON THE LEFT GOES BACK (owner, 2026-11-30:
     "if I tap anywhere on the right, let's just go to the next one. If I
     tap anywhere on the left, let's go back one"), as a story does, on the
     screens that only explain. */
  const { width: w } = useWindowDimensions();
  /* The screen's own x: locationX is the tapped child's. */
  const tapSide = (e: GestureResponderEvent) => (e.nativeEvent.pageX < w / 2 ? back() : next());
  const close = () => {
    if (!preview) markDone();
    onClose();
  };
  const [opting, setOpting] = useState(false);
  const optIn = async () => {
    if (!preview) {
      setOpting(true);
      await api("/api/row100k/month-optin", { body: {} }).catch(() => null);
      setOpting(false);
    }
    close();
  };

  /* Signed in, or joined: on to the next screen by itself. */
  useEffect(() => {
    if (preview) return;
    if (step === "signin" && me.signedIn) next();
    if (step === "join" && me.me) next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, me.signedIn, me.me]);

  const explaining = step === "row" || step === "log" || step === "live" || step === "after" || step === "month" || step === "m2d";
  /* SKIP: past the explaining, to the sign-in or the join if they are
     still to do; with neither, out into the app. */
  const skip = () => {
    const to = steps.findIndex((s) => s === "signin" || s === "join");
    if (to > at && !(steps[to] === "signin" && me.signedIn && !preview)) setAt(to);
    else close();
  };

  const monthKey = me.month?.key ?? pacificToday().slice(0, 7);
  const left = daysLeftIn(monthKey);
  const n = me.me?.rowerNumber;

  let body: ReactNode = null;
  if (step === "row")
    body = (
      <Page>
        <Logo size={72} color={C.accent} />
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ alignSelf: "stretch", textAlign: "center", fontFamily: F.black, fontSize: 48, lineHeight: 54, color: C.accent, fontVariant: ["tabular-nums"], marginTop: 28 }}>{lifetime === null ? " " : fmtInt(lifetime)}</Text>
        <Text style={{ fontFamily: F.monoBold, fontSize: 13, letterSpacing: 2, color: C.ink, marginTop: 6 }}>METERS ROWED ON ROW</Text>
      </Page>
    );
  else if (step === "log")
    body = (
      <Page>
        <Head>Two ways to log a row</Head>
        <Way art={<ErgStepArt step={2} height={52} />} title="Connect your PM5" line="Every stroke recorded as you row." />
        <Way art={<ErgStepArt step={0} height={52} />} title="Or log by hand" line="The time and meters off the monitor." />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 22 }}>
          <PlusIcon color={C.ink} size={22} />
          <Text style={{ fontFamily: F.monoBold, fontSize: 13, letterSpacing: 1.2, color: C.ink }}>BOTH START FROM THE + AT THE TOP</Text>
        </View>
      </Page>
    );
  else if (step === "live")
    body = (
      <Page pic={<Shot src={LIVE_PIC} aspect={584 / 1264} phone />}>
        <Head>Race while you row</Head>
        <Line>Your boat against your best and other rowers, the gap in seconds, live on the phone.</Line>
      </Page>
    );
  else if (step === "after")
    body = (
      <Page pic={<CoachCard />}>
        <Head>Coached after every row</Head>
      </Page>
    );
  else if (step === "month")
    body = (
      <Page>
        <Text style={{ fontFamily: F.monoBold, fontSize: 14, letterSpacing: 1.6, color: C.ink }}>{`${monthName(monthKey).toUpperCase()}${left !== null ? ` · ${left} ${left === 1 ? "DAY" : "DAYS"} LEFT` : ""}`}</Text>
        <Text numberOfLines={1} style={{ textAlign: "center", fontFamily: F.black, fontSize: 60, lineHeight: 66, color: C.accent, fontVariant: ["tabular-nums"], marginTop: 8 }}>100,000</Text>
        <Text style={{ fontFamily: F.monoBold, fontSize: 14, letterSpacing: 1.6, color: C.ink }}>METERS</Text>
        <Head>Row it in a month</Head>
        <Line>Every month starts again. Every rower is on the board, and every meter counts toward the total.</Line>
      </Page>
    );
  else if (step === "m2d")
    body = (
      <Page>
        <Text style={{ fontFamily: F.black, fontSize: 56, lineHeight: 62, color: C.ink }}>
          M<Text style={{ color: C.accent }}>2</Text>D
        </Text>
        <Head>Your meters raise money</Head>
        <Line>Through December 24, every meter you row raises money for a Las Vegas charity, matched by ROWTEMBER.</Line>
      </Page>
    );
  else if (step === "signin")
    body = preview ? (
      /* Replayed: the sign-in as a new rower sees it, nothing pressable. */
      <View style={{ flex: 1 }} pointerEvents="none">
        <SignIn why="" bare />
      </View>
    ) : (
      <SignIn why="" bare />
    );
  else if (step === "join")
    body = (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Join preview={preview} onPreviewJoin={next} />
      </ScrollView>
    );
  else
    body = <RowerNumber n={n != null && !preview ? n : 142} lifetime={lifetime} />;

  return (
    <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.paper }}>
      {/* Its own safe area: laid over the app from the very top, the head
          sat under an iPhone's clock (owner, 2026-11-30: "There's like text
          behind stuff"). */}
      <SafeAreaView style={{ flex: 1 }}>
      {/* The head: SKIP while explaining, a REPLAY tag when replayed. */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 12, minHeight: 44 }}>
        <Text style={{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 1.6, color: C.accent }}>{preview ? "REPLAY · NOTHING IS SAVED" : ""}</Text>
        {explaining || preview ? (
          <Pressable accessibilityRole="button" accessibilityLabel={preview ? "Close the replay" : "Skip"} onPress={preview ? onClose : skip} hitSlop={12}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2, color: C.gray }}>{preview ? "CLOSE" : "SKIP"}</Text>
          </Pressable>
        ) : null}
      </View>

      {explaining ? (
        <Pressable accessible={false} onPress={tapSide} style={{ flex: 1 }}>
          {body}
        </Pressable>
      ) : (
        <View style={{ flex: 1 }}>{body}</View>
      )}

      {/* The foot: the dots, and the one thing to press. The sign-in and
          the join carry their own buttons; a replay steps past them. */}
      <View style={{ paddingHorizontal: 20, paddingBottom: 28, paddingTop: 10, gap: 14 }}>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}>
          {steps.map((s, i) => (
            <View key={s} style={{ width: i === at ? 18 : 6, height: 6, backgroundColor: i === at ? C.accent : C.line }} />
          ))}
        </View>
        {explaining || (step === "signin" && preview) ? <BigBtn label="Next" onPress={next} /> : null}
        {step === "signin" && !preview ? <BigBtn label="Look around first" quiet onPress={close} /> : null}
        {/* OPT IN, and nothing else (owner, 2026-11-30: "It should be
            opt-in ... The button is opt-in. And it's big"): this month's
            100K, as the board's own OPT IN; then into the app. */}
        {step === "number" ? <BigBtn label="Opt in" busy={opting} onPress={optIn} /> : null}
      </View>
      </SafeAreaView>
    </View>
  );
}

function Page({ children, pic }: { children: ReactNode; pic?: ReactNode }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, width: "100%", maxWidth: 440, alignSelf: "center" }}>
      {pic ? <View style={{ flex: 1, alignSelf: "stretch", alignItems: "center", justifyContent: "flex-end", minHeight: 0 }}>{pic}</View> : null}
      {children}
    </View>
  );
}
/* A picture of the app: in a phone's frame, or a card on its own. It takes
 * the height there is and keeps its shape. */
function Shot({ src, aspect, phone }: { src: ImageSourcePropType; aspect: number; phone?: boolean }) {
  return (
    <View style={{ flex: 1, aspectRatio: aspect, maxHeight: "100%", borderRadius: phone ? 34 : 20, borderCurve: "continuous", borderWidth: phone ? 6 : 1, borderColor: phone ? C.ink : C.line, overflow: "hidden", backgroundColor: "#fff", marginTop: 8 }}>
      <Image source={src} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: "100%", height: "100%" }} />
    </View>
  );
}
function Head({ children }: { children: ReactNode }) {
  return <Text style={{ fontFamily: F.black, fontSize: 32, lineHeight: 36, color: C.ink, textAlign: "center", marginTop: 22 }}>{children}</Text>;
}
function Line({ children }: { children: ReactNode }) {
  /* Heavier and bigger (owner, 2026-11-30: "our text is too thin and small ... thin text has got to be used really sparingly"). */
  return <Text style={{ fontFamily: F.bold, fontSize: 18, lineHeight: 25, color: C.soft, textAlign: "center", marginTop: 12 }}>{children}</Text>;
}
function Way({ art, title, line }: { art: ReactNode; title: string; line: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 16, alignSelf: "stretch", marginTop: 22, paddingBottom: 18, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ width: 118, alignItems: "center", overflow: "hidden" }}>{art}</View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.black, fontSize: 19, color: C.ink }}>{title}</Text>
        <Text style={{ fontFamily: F.bold, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 3 }}>{line}</Text>
      </View>
    </View>
  );
}

/* COACHED AFTER EVERY ROW, DRAWN (owner, 2026-11-30, of the landing page's
 * picture used here: "why we got 5 things here? Only ... 2 with a graph ...
 * none of these things where we got all these decimals ... present them
 * with dumb numbers ... text that's way too close to these boundaries"):
 * a card of its own, a row's split as a line, and two things to do, in
 * whole seconds. */
function CoachCard() {
  /* A 5K's split, 500 m at a time: out too fast, then fading. */
  const splits = [118, 119, 121, 122, 123, 124, 124, 125, 124, 121];
  const lo = 116, hi = 127, W = 280, H = 96;
  const pts = splits.map((s, i) => [12 + (i / (splits.length - 1)) * (W - 24), 10 + ((s - lo) / (hi - lo)) * (H - 20)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const goal = 10 + ((121 - lo) / (hi - lo)) * (H - 20);
  const cue = (n: number, top: string, act: string) => (
    <View style={{ flexDirection: "row", columnGap: 12, paddingTop: 14 }}>
      <Text style={{ width: 20, fontFamily: F.black, fontSize: 20, color: C.accent }}>{n}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}>{top}</Text>
        <Text style={{ fontFamily: F.black, fontSize: 19, lineHeight: 24, color: C.ink, marginTop: 2 }}>{act}</Text>
      </View>
    </View>
  );
  return (
    <View style={{ alignSelf: "stretch", borderRadius: 22, borderCurve: "continuous", borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, padding: 20, marginTop: 8 }}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 13, letterSpacing: 1.4, color: C.ink }}>YOUR 5K · EVERY 500 M</Text>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} style={{ marginTop: 10 }}>
        <Path d={`M0 ${goal} H${W}`} stroke={C.accent} strokeWidth={2} strokeDasharray="6 6" />
        <Path d={d} stroke={C.ink} strokeWidth={3.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={pts[0][0]} cy={pts[0][1]} r={5} fill={C.ink} />
      </Svg>
      {cue(1, "For a faster 5K", "Start at 2:01, and hold it.")}
      {cue(2, "What is working", "Your rate held at 24 the whole way.")}
    </View>
  );
}

/* YOUR NUMBER, ON THE BOARD (owner, 2026-11-30: "terrible presentation of
 * my rower number. It needs to tick up. It also needs to show ... the total
 * number of meters being rowed, and ... other bib numbers ... faded in the
 * background ... the leaderboard with different bib numbers and meters
 * they've rowed ... and then it can like scroll down to their place"). The
 * month's board runs faded behind, and slides down to where the new rower
 * stands; the number counts up to theirs; every meter rowed counts on over
 * it. */
const ROW_H = 46;
function RowerNumber({ n, lifetime }: { n: number; lifetime: number | null }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t0 = Date.now(), dur = 1400;
    const id = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / dur);
      setShown(Math.round(n * (1 - Math.pow(1 - k, 3))));
      if (k >= 1) clearInterval(id);
    }, 33);
    return () => clearInterval(id);
  }, [n]);
  const [rows, setRows] = useState<{ num: number; m: number; me: boolean }[]>([]);
  useEffect(() => {
    api<BoardData>("/api/row100k/app/board").then(
      (b) => {
        const list = b.rows.filter((r) => !r.me).map((r) => ({ num: r.rowerNumber, m: r.meters, me: false }));
        /* The new rower, at the foot with nothing rowed yet. */
        setRows([...list.slice(0, 60), { num: n, m: 0, me: true }]);
      },
      () => null,
    );
  }, [n]);
  const [h, setH] = useState(0);
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!rows.length || !h) return;
    const meAt = rows.length - 1;
    const to = -(meAt * ROW_H - h * 0.72);
    Animated.timing(y, { toValue: Math.min(0, to), duration: 3200, delay: 300, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
  }, [rows, h, y]);
  return (
    <View style={{ flex: 1 }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      {/* the board, faded, behind */}
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, overflow: "hidden" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={{ transform: [{ translateY: y }], paddingHorizontal: 28 }}>
          {rows.map((r, i) => (
            <View key={`${r.num}-${i}`} style={{ height: ROW_H, flexDirection: "row", alignItems: "center", opacity: r.me ? 1 : 0.1, borderRadius: 14, paddingHorizontal: 14, backgroundColor: r.me ? C.accent : "transparent" }}>
              <Text style={{ width: 52, fontFamily: F.black, fontSize: 18, color: r.me ? C.onAccent : C.ink, fontVariant: ["tabular-nums"] }}>{i + 1}</Text>
              <Text style={{ flex: 1, fontFamily: F.black, fontSize: 18, color: r.me ? C.onAccent : C.ink, fontVariant: ["tabular-nums"] }}>{String(r.num).padStart(3, "0")}</Text>
              <Text style={{ fontFamily: F.black, fontSize: 18, color: r.me ? C.onAccent : C.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(r.m)} m</Text>
            </View>
          ))}
        </Animated.View>
      </View>
      {/* over it: every meter, and the number */}
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 60 }}>
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, fontVariant: ["tabular-nums"] }}>{lifetime === null ? " " : `${fmtInt(lifetime)} m`}</Text>
          <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.6, color: C.gray, marginTop: 2 }}>ROWED TOGETHER</Text>
          <Text style={{ fontFamily: F.monoBold, fontSize: 15, letterSpacing: 2, color: C.ink, marginTop: 22 }}>YOU ARE ROWER</Text>
          <Text style={{ fontFamily: F.black, fontSize: 104, lineHeight: 112, color: C.accent, fontVariant: ["tabular-nums"] }}>{String(shown).padStart(3, "0")}</Text>
        </View>
      </View>
    </View>
  );
}
