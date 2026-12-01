import { useEffect, useMemo, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image, Pressable, ScrollView, Text, View, type ImageSourcePropType } from "react-native";
import { api } from "../api";
import { ErgStepArt } from "../ergSteps";
import { PlusIcon } from "../icons";
import { Logo } from "../logo";
import { pacificToday } from "../pacific";
import { useSession } from "../session";
import { C, F, daysLeftIn } from "../theme";
import { Btn, Eyebrow } from "../ui";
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
const COACH_PIC = require("../../assets/intro/coaching.jpg") as ImageSourcePropType;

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
  const close = () => {
    if (!preview) markDone();
    onClose();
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
        <Logo size={120} color={C.accent} />
        <Head>Every stroke, on the record.</Head>
        <Line>Connect your phone to the rower. ROW keeps every row and coaches you after each one.</Line>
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
          <Text style={{ fontFamily: F.mono, fontSize: 12, letterSpacing: 1, color: C.gray }}>BOTH START FROM THE + AT THE TOP</Text>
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
      <Page pic={<Shot src={COACH_PIC} aspect={720 / 1368} />}>
        <Head>Coached after every row</Head>
        <Line>Every stroke read: what to change next time, and what is working.</Line>
      </Page>
    );
  else if (step === "month")
    body = (
      <Page>
        <Eyebrow>{`${monthName(monthKey)}${left !== null ? ` · ${left} ${left === 1 ? "day" : "days"} left` : ""}`}</Eyebrow>
        <Text numberOfLines={1} style={{ textAlign: "center", fontFamily: F.black, fontSize: 60, lineHeight: 66, color: C.accent, fontVariant: ["tabular-nums"], marginTop: 8 }}>100,000</Text>
        <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.gray }}>meters</Text>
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
        <SignIn why="" />
      </View>
    ) : (
      <SignIn why="" />
    );
  else if (step === "join")
    body = (
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 20 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Join preview={preview} onPreviewJoin={next} />
      </ScrollView>
    );
  else
    body = (
      <Page>
        <Eyebrow>You are rower</Eyebrow>
        <Text style={{ fontFamily: F.black, fontSize: 96, lineHeight: 104, color: C.accent, fontVariant: ["tabular-nums"], marginTop: 4 }}>{n != null && !preview ? String(n).padStart(3, "0") : "142"}</Text>
        <Line>Your number on the board, on every row and every poster.</Line>
      </Page>
    );

  return (
    <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.paper }}>
      {/* The head: SKIP while explaining, a REPLAY tag when replayed. */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 12, minHeight: 44 }}>
        <Text style={{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 1.6, color: C.accent }}>{preview ? "REPLAY · NOTHING IS SAVED" : ""}</Text>
        {explaining || preview ? (
          <Pressable accessibilityRole="button" accessibilityLabel={preview ? "Close the replay" : "Skip"} onPress={preview ? onClose : skip} hitSlop={12}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2, color: C.gray }}>{preview ? "CLOSE" : "SKIP"}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={{ flex: 1 }}>{body}</View>

      {/* The foot: the dots, and the one thing to press. The sign-in and
          the join carry their own buttons; a replay steps past them. */}
      <View style={{ paddingHorizontal: 20, paddingBottom: 28, paddingTop: 10, gap: 14 }}>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}>
          {steps.map((s, i) => (
            <View key={s} style={{ width: i === at ? 18 : 6, height: 6, backgroundColor: i === at ? C.accent : C.line }} />
          ))}
        </View>
        {explaining ? <Btn label="Next" onPress={next} /> : null}
        {step === "signin" && preview ? <Btn label="Next" onPress={next} /> : null}
        {step === "signin" && !preview ? <Btn label="Look around first" quiet onPress={close} /> : null}
        {step === "number" ? (
          <>
            <Btn
              label="Log your first row"
              onPress={() => {
                close();
                if (!preview) onFirstRow();
              }}
            />
            <Btn label="Look around" quiet onPress={close} />
          </>
        ) : null}
      </View>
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
    <View style={{ flex: 1, aspectRatio: aspect, maxHeight: "100%", borderRadius: phone ? 30 : 14, borderWidth: phone ? 6 : 1, borderColor: phone ? C.ink : C.line, overflow: "hidden", backgroundColor: "#fff", marginTop: 8 }}>
      <Image source={src} resizeMode="cover" accessibilityIgnoresInvertColors style={{ width: "100%", height: "100%" }} />
    </View>
  );
}
function Head({ children }: { children: ReactNode }) {
  return <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: C.ink, textAlign: "center", marginTop: 22 }}>{children}</Text>;
}
function Line({ children }: { children: ReactNode }) {
  return <Text style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.soft, textAlign: "center", marginTop: 10 }}>{children}</Text>;
}
function Way({ art, title, line }: { art: ReactNode; title: string; line: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 16, alignSelf: "stretch", marginTop: 22, paddingBottom: 18, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ width: 118, alignItems: "center", overflow: "hidden" }}>{art}</View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>{title}</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: C.gray, marginTop: 2 }}>{line}</Text>
      </View>
    </View>
  );
}
