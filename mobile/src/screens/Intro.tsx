import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Animated, Easing, Image, Pressable, SafeAreaView, ScrollView, Text, View, useWindowDimensions, type GestureResponderEvent, type ImageSourcePropType } from "react-native";
import { api } from "../api";
import { ErgStepArt } from "../ergSteps";
import { PlusIcon } from "../icons";
import { Wordmark } from "../wordmark";
import { pacificToday } from "../pacific";
import { useSession } from "../session";
import { C, F, daysLeftIn, fmtInt } from "../theme";
import { BigBtn } from "../ui";
import Svg, { Path, Circle, Defs, LinearGradient, Line as SvgLine, Rect, Stop, Text as SvgText } from "react-native-svg";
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
  /* THE ORDER (owner, 2026-12-01: "the screens are in the wrong order ...
     We need to get them in the app ... show them the brand ... Then ...
     have them sign in"; "There's 2 ways to log a row can go after these
     opt-in process"; "coaching is not a priority"): the brand, the
     sign-in, the name, the month's 100K, the number and OPT IN; then what
     the app does, the arcade first; the coaching last. */
  const steps = useMemo<Step[]>(() => ["row", ...(needs.signin ? (["signin"] as const) : []), ...(needs.join ? (["join"] as const) : []), "month", "number", "live", "log", "after", ...(m2d ? (["m2d"] as const) : [])], [m2d, needs]);
  const [at, setAt] = useState(0);
  const step = steps[Math.min(at, steps.length - 1)];
  const last = at >= steps.length - 1;
  const next = () => (at >= steps.length - 1 ? close() : setAt((i) => Math.min(i + 1, steps.length - 1)));
  /* BACK, from any screen (owner, 2026-12-01: "I get to the sign in page
     and I can't go back"): past a sign-in or a join already done, which
     would only step on again by itself. */
  const back = () =>
    setAt((i) => {
      let k = i - 1;
      while (k > 0 && !preview && ((steps[k] === "signin" && me.signedIn) || (steps[k] === "join" && !!me.me))) k--;
      return Math.max(0, k);
    });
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
    next();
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
        <Wordmark cap={44} />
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
      <Page pic={<KartAd />}>
        <Head>Race yourself and others</Head>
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
        <View style={{ flexDirection: "row", alignItems: "center", columnGap: 12 }}>
          {at > 0 && !explaining ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={14}>
              <Text style={{ fontFamily: F.black, fontSize: 26, lineHeight: 28, color: C.ink }}>‹</Text>
            </Pressable>
          ) : null}
          <Text style={{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 1.6, color: C.accent }}>{preview ? "REPLAY · NOTHING IS SAVED" : ""}</Text>
        </View>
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
        {explaining || (step === "signin" && preview) ? <BigBtn label={last ? "Let's row" : "Next"} onPress={next} /> : null}
        {step === "signin" && !preview ? <BigBtn label="Look around first" quiet onPress={close} /> : null}
        {step === "join" && preview ? <BigBtn label="Next" onPress={next} /> : null}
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
  /* A 5K's split, 500 m at a time: out too fast, then fading. Whole seconds. */
  const splits = [118, 119, 121, 122, 123, 124, 124, 125, 124, 121];
  const lo = 116, hi = 126, W = 300, H = 120, L = 34, B = 22;
  const px = (i: number) => L + 6 + (i / (splits.length - 1)) * (W - L - 12);
  const py = (s: number) => 8 + ((s - lo) / (hi - lo)) * (H - B - 12);
  const d = splits.map((s, i) => `${i ? "L" : "M"}${px(i).toFixed(1)} ${py(s).toFixed(1)}`).join(" ");
  const ticks = [118, 120, 122, 124];
  const cue = (n: number, top: string, act: string) => (
    <View style={{ flexDirection: "row", columnGap: 12, paddingTop: 14 }}>
      <Text style={{ width: 20, fontFamily: F.black, fontSize: 20, color: C.accent }}>{n}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.gray }}>{top}</Text>
        <Text style={{ fontFamily: F.black, fontSize: 19, lineHeight: 24, color: C.ink, marginTop: 2 }}>{act}</Text>
      </View>
    </View>
  );
  /* AXES (owner, 2026-12-01: "a graph with 0 axes is terrible"): the split
     up the side, in the two digits a rower reads (paceDigits), and the
     kilometers along the foot. */
  return (
    <View style={{ alignSelf: "stretch", borderRadius: 22, borderCurve: "continuous", borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, padding: 20, marginTop: 8 }}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 13, letterSpacing: 1.4, color: C.ink }}>YOUR 5K</Text>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} style={{ marginTop: 8 }}>
        {ticks.map((t) => (
          <SvgText key={t} x={L - 6} y={py(t) + 4} fontSize={12} fontFamily={F.bold} fill={C.gray} textAnchor="end">{paceDigits(t)}</SvgText>
        ))}
        {ticks.map((t) => (
          <SvgLine key={`g${t}`} x1={L} x2={W} y1={py(t)} y2={py(t)} stroke={C.line} strokeWidth={1} />
        ))}
        <SvgLine x1={L} x2={W} y1={H - B} y2={H - B} stroke={C.ink} strokeWidth={1.5} />
        {[1, 2, 3, 4, 5].map((k) => (
          <SvgText key={`k${k}`} x={L + 6 + ((k * 2 - 1) / (splits.length - 1)) * (W - L - 12)} y={H - 5} fontSize={12} fontFamily={F.bold} fill={C.gray} textAnchor="middle">{`${k}K`}</SvgText>
        ))}
        <SvgLine x1={L} x2={W} y1={py(121)} y2={py(121)} stroke={C.accent} strokeWidth={2} strokeDasharray="6 6" />
        <Path d={d} stroke={C.ink} strokeWidth={3.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={px(0)} cy={py(splits[0])} r={5} fill={C.ink} />
      </Svg>
      {cue(1, "For a faster 5K", "Start at 01, and hold it.")}
      {cue(2, "What is working", "Your rate held at 24 the whole way.")}
    </View>
  );
}

/* PACE AS ITS LAST TWO DIGITS (owner, 2026-12-01: "instead of 1 or 2
 * colon, let's just show the number. Because I know that if it's 56 ... I
 * know what pace that is. I don't need the 1 or the colon, or ... the
 * 0.6"; "we can do something crazy if it's a different number"): 1:56.6 is
 * 56, 2:02 is 02, whole seconds always; the full time only on the minute
 * itself (2:00), where the minute turns. */
export const paceDigits = (s: number): string => {
  const t = Math.floor(s);
  const ss = t % 60;
  return ss === 0 ? `${Math.floor(t / 60)}:00` : String(ss).padStart(2, "0");
};

/* RACE YOURSELF AND OTHERS, AS AN ARCADE (owner, 2026-12-01: "ideally, we
 * replace this with like the arcade, the Mario Kart thing ... lights
 * accelerate, neutrals ... brake ... Heavies can throw whatever item you ran
 * over"; "how would we advertise an arcade game?"; "we don't really need to
 * know how close or far people are away from us. We can just see them"):
 * a dark screen, four boats up a course, each wearing its pace in two
 * digits (under two minutes in blue, over it in orange), item boxes on the
 * water, one boat LIVE, and the three pulls under it. */
function KartAd() {
  const W = 300, H = 300;
  const lanes = [48, 116, 184, 252];
  const boats = [
    { lane: 0, y: 190, p: 118, you: false, live: false },
    { lane: 1, y: 70, p: 116, you: true, live: false },
    { lane: 2, y: 130, p: 117, you: false, live: true },
    { lane: 3, y: 230, p: 122, you: false, live: false },
  ];
  const NEON = "#39FF88", ORANGE = "#FF8A1F";
  const boxes = [{ x: 116, y: 150 }, { x: 184, y: 40 }, { x: 48, y: 110 }, { x: 252, y: 150 }];
  const chip = (word: string, does: string, color: string) => (
    <View style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.08)" }}>
      <Text style={{ fontFamily: F.black, fontSize: 15, color }}>{word}</Text>
      <Text style={{ fontFamily: F.bold, fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 2 }}>{does}</Text>
    </View>
  );
  return (
    <View style={{ alignSelf: "stretch", flex: 1, maxHeight: 440, borderRadius: 26, borderCurve: "continuous", backgroundColor: "#0B0D12", padding: 16, marginTop: 8, overflow: "hidden" }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} style={{ flex: 1 }} preserveAspectRatio="xMidYMid meet">
        {lanes.map((x) => (
          <SvgLine key={x} x1={x} x2={x} y1={0} y2={H} stroke="rgba(255,255,255,0.10)" strokeWidth={56} />
        ))}
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <SvgLine key={`m${k}`} x1={14} x2={W - 14} y1={k * 60 + 10} y2={k * 60 + 10} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
        ))}
        {boxes.map((b, i) => (
          <Rect key={i} x={b.x - 11} y={b.y - 11} width={22} height={22} rx={5} fill="none" stroke={NEON} strokeWidth={2.5} transform={`rotate(45 ${b.x} ${b.y})`} />
        ))}
        {boats.map((b) => {
          const x = lanes[b.lane];
          const over = b.p >= 120;
          const col = b.you ? C.accent : over ? ORANGE : "#FFFFFF";
          return (
            <Fragment key={b.lane}>
              <Path d={`M${x} ${b.y - 26} C ${x + 14} ${b.y - 12}, ${x + 12} ${b.y + 16}, ${x} ${b.y + 24} C ${x - 12} ${b.y + 16}, ${x - 14} ${b.y - 12}, ${x} ${b.y - 26} Z`} fill={col} />
              <SvgText x={x} y={b.y + 52} fontSize={26} fontFamily={F.black} fill={col} textAnchor="middle">{paceDigits(b.p)}</SvgText>
              {b.live ? (
                <>
                  <Rect x={x - 20} y={b.y - 50} width={40} height={16} rx={8} fill="#FF2D55" />
                  <SvgText x={x} y={b.y - 38} fontSize={10} fontFamily={F.black} fill="#FFFFFF" textAnchor="middle">LIVE</SvgText>
                </>
              ) : null}
              {b.you ? <SvgText x={x} y={b.y - 34} fontSize={11} fontFamily={F.black} fill={C.accent} textAnchor="middle">YOU</SvgText> : null}
            </Fragment>
          );
        })}
      </Svg>
      <View style={{ flexDirection: "row", columnGap: 8, marginTop: 12 }}>
        {chip("LIGHT", "Go", NEON)}
        {chip("NEUTRAL", "Coast", "#FFFFFF")}
        {chip("HEAVY", "Throw it", ORANGE)}
      </View>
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
    /* A month just begun has nobody on it (owner, 2026-12-01, on the 1st:
       "I didn't see like a leaderboard"): the month before stands in. */
    const read = (path: string) => api<BoardData>(path).then((b) => b.rows.filter((r) => !r.me && r.meters > 0).map((r) => ({ num: r.rowerNumber, m: r.meters, me: false })));
    (async () => {
      let list = await read("/api/row100k/app/board").catch(() => []);
      if (list.length < 12) {
        const [y, mo] = pacificToday().slice(0, 7).split("-").map(Number);
        const prev = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`;
        const before = await read(`/api/row100k/app/board?m=${prev}`).catch(() => []);
        if (before.length > list.length) list = before;
      }
      /* The new rower, at the foot with nothing rowed yet. */
      setRows([...list.slice(0, 60), { num: n, m: 0, me: true }]);
    })();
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
            <View key={`${r.num}-${i}`} style={{ height: ROW_H, flexDirection: "row", alignItems: "center", opacity: r.me ? 1 : 0.22, borderRadius: 14, paddingHorizontal: 14, backgroundColor: r.me ? C.accent : "transparent" }}>
              <Text style={{ width: 52, fontFamily: F.black, fontSize: 18, color: r.me ? C.onAccent : C.ink, fontVariant: ["tabular-nums"] }}>{i + 1}</Text>
              <Text style={{ flex: 1, fontFamily: F.black, fontSize: 18, color: r.me ? C.onAccent : C.ink, fontVariant: ["tabular-nums"] }}>{r.me ? String(r.num).padStart(3, "0") : <Bib n={r.num} color={C.ink} />}</Text>
              <Text style={{ fontFamily: F.black, fontSize: 18, color: r.me ? C.onAccent : C.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(r.m)} m</Text>
            </View>
          ))}
        </Animated.View>
      </View>
      {/* The board fades out behind the number and back in under it, so
          the number reads clean and the rower's own row lands in the clear. */}
      <Svg pointerEvents="none" width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0 }}>
        <Defs>
          <LinearGradient id="clear" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.18" stopColor={C.paper} stopOpacity="0" />
            <Stop offset="0.3" stopColor={C.paper} stopOpacity="0.96" />
            <Stop offset="0.58" stopColor={C.paper} stopOpacity="0.96" />
            <Stop offset="0.66" stopColor={C.paper} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#clear)" />
      </Svg>
      {/* over it: every meter, and the number */}
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 60 }}>
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, fontVariant: ["tabular-nums"] }}>{lifetime === null ? " " : `${fmtInt(lifetime)} m`}</Text>
          <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.6, color: C.gray, marginTop: 2 }}>ROWED TOGETHER</Text>
          <Text style={{ fontFamily: F.monoBold, fontSize: 15, letterSpacing: 2, color: C.ink, marginTop: 22 }}>YOU ARE ROWER</Text>
          <Text style={{ fontFamily: F.black, fontSize: 104, lineHeight: 112, color: C.accent, fontVariant: ["tabular-nums"] }}>
            <Bib n={shown} color={C.accent} />
          </Text>
        </View>
      </View>
    </View>
  );
}

/* THE LEADING ZEROS, GREYED (owner, 2026-12-01: "we need that leading 0.
 * That leading 0 that's a little grayed out. We always need that leading
 * 0 ... That's our brand"): 042 is a grey 0 and a 42 in the colour. */
function Bib({ n, color }: { n: number; color: string }) {
  const s = String(Math.max(0, Math.round(n))).padStart(3, "0");
  const lead = s.match(/^0+(?=\d)/)?.[0] ?? "";
  return (
    <>
      <Text style={{ color: C.gray, opacity: 0.45 }}>{lead}</Text>
      <Text style={{ color }}>{s.slice(lead.length)}</Text>
    </>
  );
}
