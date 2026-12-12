import { Fragment, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Animated, Easing, Image, Platform, Pressable, SafeAreaView, ScrollView, Text, TextInput, View, useWindowDimensions, type GestureResponderEvent, type ImageSourcePropType } from "react-native";
import { api } from "../api";
import { ErgStepArt } from "../ergSteps";
import { PlusIcon } from "../icons";
import { Wordmark } from "../wordmark";
import { localToday } from "../pacific";
import { useSession } from "../session";
import { C, F, daysLeftIn, fmtInt } from "../theme";
import { BigBtn, useKeyboardHeight } from "../ui";
import Svg, { Path, Circle, Defs, LinearGradient, Line as SvgLine, Rect, Stop, Text as SvgText } from "react-native-svg";
import type { BoardData } from "../api";
import { SignIn } from "./Account";
import { BirthdayPicker, HeightPicker, WeightPicker } from "../pickers";
import { DrawnMark } from "../splash";
import { useNameCheck } from "../nameCheck";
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
 *   YOUR NUMBER and LOG YOUR FIRST ROW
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

type Step = "row" | "log" | "live" | "after" | "month" | "m2d" | "signin" | "number" | "details";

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
/* AND IT COUNTS UP FROM NOTHING FIRST (owner, 2026-12-01: "It should scroll all the way up to the
 * 8 million like we do on the splash with that leading 0"): from 0 to the total over COUNT_MS,
 * eased, then on at the rate. */
const COUNT_MS = 1800;
function useLifetime(): number | null {
  const [shown, setShown] = useState<number | null>(0);
  const base = useRef<{ m: number; rate: number; at: number } | null>(null);
  useEffect(() => {
    api<{ meters: number; perSec?: number }>("/api/row100k/app/total").then(
      (r) => {
        base.current = { m: r.meters, rate: r.perSec && r.perSec > 0 ? r.perSec : 1.5, at: Date.now() };
        setShown(0);
      },
      () => null,
    );
    const id = setInterval(() => {
      const b = base.current;
      if (!b) return;
      /* all zeros from the first frame, rolling once the total is in (owner, 2026-12-01: "it
         needs to start in at all zeros and then start rolling up ... It just pops in") */
      const k = Math.min(1, (Date.now() - b.at) / COUNT_MS);
      const live = b.m + ((Date.now() - b.at) / 1000) * b.rate;
      setShown(Math.floor(live * (1 - Math.pow(1 - k, 3))));
    }, 33);
    return () => clearInterval(id);
  }, []);
  return shown;
}

/* THE LIFETIME BOARD (api/row100k/app/lifetime-board), read when the first touch opens so it is
 * there, whole, the moment the number screen is (owner, 2026-12-01: "the leaderboard, kind of just
 * pops into place ... we definitely need to show the leaderboard at the same time"). `next` is the
 * number the next new rower will be given. */
type Lifetime = { rows: { num: number; m: number; me: boolean }[]; next: number | null };
function useLifetimeBoard(): Lifetime {
  const [b, setB] = useState<Lifetime>({ rows: [], next: null });
  useEffect(() => {
    api<{ rows: { num: number; m: number; me: boolean }[]; next?: number }>("/api/row100k/app/lifetime-board").then(
      (r) => setB({ rows: (r.rows ?? []).filter((x) => !x.me && x.m > 0), next: r.next ?? null }),
      () => null,
    );
  }, []);
  return b;
}

const monthName = (key: string) => new Date(`${key}-15T12:00:00Z`).toLocaleString("en-US", { month: "long", timeZone: "UTC" });

export function Intro({ preview, onClose, onFirstRow }: { preview?: boolean; onClose: () => void; onFirstRow: () => void }) {
  const { me, refresh } = useSession();
  const m2d = useM2dOn();
  /* What the steps were when the intro opened: signing in or joining part
     way through does not take their screens out from under the rower. */
  const [needs] = useState({ signin: preview || !me.signedIn, join: preview || !me.me });
  const board = useLifetimeBoard();
  /* THE ORDER (owner, 2026-12-01: "the screens are in the wrong order ...
     We need to get them in the app ... show them the brand ... Then ...
     have them sign in"; "There's 2 ways to log a row can go after these
     opt-in process"; "coaching is not a priority"): the brand, the
     sign-in, the name, the month's 100K, the number and OPT IN; then what
     the app does, the arcade first; the coaching last. */
  /* FOUR SCREENS (owner, 2026-12-01: "Row, title screen, login, rower number, opt-in. I think I
     just want those 3 screens"; "after the rower number, they need to put in their name ... it
     could just be ... let's row"): the brand and every meter counting up; the sign-in; the rower
     number on the lifetime board, OPT IN; their name on the board, LET'S ROW. The month, the two
     ways to log, the race, the coaching and M2D are off it; their screens are kept below. */
  void m2d;
  /* THE NAME IS TYPED INTO THEIR BAR, THEN THE REST ON ONE SCREEN (owner, 2026-12-01: "When we
     click opt-in, the menu is going to animate to where the bar that currently has my number ...
     that's where I'm going to be typing in my name ... if we can keep the board above them";
     "after I put in my name is where we'll ask for ... gender, age, height, weight, all on that
     page"): ROW, the sign-in, the number (OPT IN, then the name in the bar, LET'S ROW), and the
     details. */
  const steps = useMemo<Step[]>(() => ["row", ...(needs.signin ? (["signin"] as const) : []), "number", ...(needs.join ? (["details"] as const) : [])], [needs]);
  const [at, setAt] = useState(0);
  const step = steps[Math.min(at, steps.length - 1)];
  const last = at >= steps.length - 1;
  const next = () => (at >= steps.length - 1 ? close() : setAt((i) => Math.min(i + 1, steps.length - 1)));
  /* BACK, from any screen (owner, 2026-12-01: "I get to the sign in page
     and I can't go back"): past a sign-in or a join already done, which
     would only step on again by itself. */
  const back = () => {
    /* BACK OFF THE NUMBER IN A REPLAY UNDOES THE OPT IN (owner, 2026-12-03: "if I see the
       animation and then go back to the login and then click next, it doesn't replay the
       animation"). A replay's OPT IN saves nothing, so leaving the number screen forgets it and
       the name typed into the bar; NEXT back onto it runs the board from the top again. A real
       opt in was saved, and the board lands where it ended. */
    if (preview && steps[at] === "number") {
      setOpted(false);
      setNameDraft("");
    }
    setAt((i) => {
      let k = i - 1;
      while (k > 0 && !preview && steps[k] === "signin" && me.signedIn) k--;
      return Math.max(0, k);
    });
  };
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
  /* THE NAME, its LET'S ROW at the foot where every NEXT is (owner, 2026-12-01: "the let's row
     should be at the bottom as well"). The sign-in's name, one word, is in it to start. */
  const [nameDraft, setNameDraft] = useState("");
  const [nameBusy, setNameBusy] = useState(false);
  const [nameErr, setNameErr] = useState("");
  const [opted, setOpted] = useState(false);
  /* ONE OPT IN AT A TIME (owner, 2026-12-03: "If I go back or if I click the opt-in button before
     the animation finishes, then the animation kind of breaks"): a second tap before the first
     has landed does nothing. */
  const optBusy = useRef(false);
  useEffect(() => {
    if (!opted) return;
    const had = (me.me?.displayName ?? me.name ?? "").trim().split(/\s+/)[0] ?? "";
    setNameDraft((d) => d || (had === "Rower" ? "" : had));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opted]);
  /* A NAME ANOTHER ROWER HAS STOPS HERE (owner, 2026-12-09: "if it's taken and they click opt in,
     then we shouldn't let them continue"): said under the bar, LET'S ROW held back. A replay
     asks too, and saves nothing. */
  const nameCheck = useNameCheck(nameDraft, me.me?.displayName, !opted);
  const nameHeld = nameCheck.state === "taken" || nameCheck.state === "checking";
  const saveName = async () => {
    const v = nameDraft.trim();
    if (v.length < 2 || nameHeld) return;
    if (preview || v === (me.me?.displayName ?? "").trim()) return next();
    setNameBusy(true);
    setNameErr("");
    try {
      await api("/api/row100k/join", { body: { displayName: v, nameOnly: true } });
      await refresh();
      setNameBusy(false);
      next();
    } catch (err) {
      setNameBusy(false);
      setNameErr(err instanceof Error ? err.message : "That did not work.");
      Alert.alert("That name did not save", err instanceof Error ? err.message : "Try again.");
    }
  };
  /* OPT IN makes the rower (owner, 2026-12-01: "on the rower number, it's the opt-in"; "we don't
     use the word join. This is opt in"): the join, under the name the sign-in gave (theirs to
     change on the next screen), then this month's 100K. Already a rower: the 100K alone. */
  const optIn = async () => {
    if (optBusy.current || opted) return;
    optBusy.current = true;
    if (!preview) {
      setOpting(true);
      try {
        if (!me.me) {
          const given = (me.name ?? "").trim();
          await api("/api/row100k/join", { body: { displayName: given.length >= 2 ? given : "Rower", nameOnly: true } });
          await refresh();
        }
        await api("/api/row100k/month-optin", { body: {} }).catch(() => null);
      } catch (err) {
        setOpting(false);
        optBusy.current = false;
        Alert.alert("That did not work", err instanceof Error ? err.message : "Try again.");
        return;
      }
      setOpting(false);
    }
    /* stays on the board: the bar takes the name now */
    optBusy.current = false;
    setOpted(true);
  };

  /* Signed in, or joined: on to the next screen by itself. */
  /* SIGNED IN AS A ROWER ALREADY: STRAIGHT INTO THE APP (owner, 2026-12-11, signing in on a fresh
     install with his own account: "On here for birthday, what's this going to do? I worry this is
     going to actually change something"). The steps were set while signed out, so they held the
     opt in, the name and the details for a new rower; an account that is a rower already skips them
     all, and nothing of theirs is saved over. */
  useEffect(() => {
    if (preview) return;
    if (step === "signin" && me.signedIn && me.me) return close();
    if (step === "signin" && me.signedIn) next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, me.signedIn, me.me]);

  const explaining = step === "row" || step === "log" || step === "live" || step === "after" || step === "month" || step === "m2d";
  /* SKIP: past the explaining, to the sign-in or the join if they are
     still to do; with neither, out into the app. */
  const skip = () => {
    const to = steps.findIndex((s) => s === "signin" || s === "number");
    if (to > at && !(steps[to] === "signin" && me.signedIn && !preview)) setAt(to);
    else close();
  };

  const monthKey = me.month?.key ?? localToday().slice(0, 7);
  const left = daysLeftIn(monthKey);
  const n = me.me?.rowerNumber;

  /* THE KEYBOARD NEVER COVERS THE NAME (owner, 2026-12-03: "When I am entering in my name on the
     app for my rower number, it's covering what I'm typing in. I can't even tell if I'm typing
     something"). The screen stands on top of the keyboard on both phones: an Android phone draws
     edge to edge and no longer shrinks the app for its keyboard, so the KeyboardAvoidingView that
     was here moved nothing there. The screen growing shorter is what lifts the name bar. */
  const kb = useKeyboardHeight();

  let body: ReactNode = null;
  if (step === "row")
    body = (
      <Page>
        {/* THE SPLASH, AGAIN (owner, 2026-12-01: "that animation and count up should just be the
            same as our splash screen"): the mark draws itself and every meter rolls up with it. */}
        <DrawnMark />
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
    /* Replayed too, the buttons work (owner, 2026-12-01: "Can I simulate the signing with
       Google?"): a press is a real sign-in, as whoever presses it. */
    body = <SignIn why="" bare />;
  else if (step === "details") body = <Details preview={preview} onDone={close} />;
  else body = <RowerNumber n={n != null && !preview ? n : (board.next ?? 142)} rows={board.rows} landed={opting || opted} naming={opted} taken={nameCheck.state === "taken" ? nameCheck.handle : ""} name={nameDraft} setName={setNameDraft} onSubmit={() => void saveName()} />;

  return (
    <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.paper, paddingBottom: kb }}>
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
        {/* No SKIP (owner, 2026-12-01: "we can't have the skip on the top right anymore because
            it's just one row"): a replay's CLOSE alone. */}
        {preview ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Close the replay" onPress={onClose} hitSlop={12}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2, color: C.gray }}>CLOSE</Text>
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
        {/* No LOOK AROUND FIRST (owner, 2026-12-11: "I don't think I want a look around first
            button ... Let's just have the sign in"). */}
        {/* OPT IN, and nothing else (owner, 2026-11-30: "It should be
            opt-in ... The button is opt-in. And it's big"): this month's
            100K, as the board's own OPT IN; then into the app. */}
        {step === "number" && !opted ? <BigBtn label="Opt in" busy={opting} onPress={optIn} /> : null}
        {step === "number" && opted ? <BigBtn label="Let's row" busy={nameBusy} disabled={nameDraft.trim().length < 2 || nameHeld} onPress={() => void saveName()} /> : null}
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
/* THE LIFETIME BOARD, TOP TO BOTTOM, AND THEIR BAR THE WHOLE WAY (owner, 2026-12-01: "show like
 * the whole lifetime leaderboard, starting from the top, scrolling all the way to the bottom and
 * placing them where they're at. But that means we need to see that bar the whole time"; "we
 * don't put the meters rowed together on this screen. We just do the rower number"). Their blue
 * bar holds still low on the screen from the first frame; the board (read when the first touch
 * opened, so it is there at once) runs up behind it from the leader down to the last rower, and
 * stops with their place, the slot after the last, under the bar. The number counts up over the
 * same time, so the two land together. */
function RowerNumber({ n, rows, landed, naming, taken, name, setName, onSubmit }: { n: number; rows: { num: number; m: number }[]; landed: boolean; naming: boolean; taken: string; name: string; setName: (v: string) => void; onSubmit: () => void }) {
  /* NO JUMP ON OPT IN (owner, 2026-12-01: "when I click opt-in, the whole page kind of jumps ...
     really high. And ... also did the animation again. We don't need to do the animation again.
     We just need to be able to input our name and have it not jump up to the top"). The board is
     laid out once, on the first height it is given; the keyboard shrinking the screen moves
     nothing but the lift, and the lift is only what keeps the bar clear of the keyboard (none
     where the bar is clear already). */
  const [h, setH] = useState(0);
  const [hNow, setHNow] = useState(0);
  /* After OPT IN the whole of it rides up, the number off the top, until their bar sits a third
     of the way down with the board over it and room for the keyboard under it; the bar is where
     the name is typed. */
  const lift = useRef(new Animated.Value(0)).current;
  const fadeNum = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(fadeNum, { toValue: naming ? 0 : 1, duration: 300, useNativeDriver: true }).start();
  }, [naming, fadeNum]);
  const y = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);
  /* THE BAR'S PLACE GOES DOWN THE LIST WITH IT (owner, 2026-12-01: "since it says 95, that number
     should be changing as it's going down the list as well"): the place of the row under the
     bar this moment, to theirs at the end; its number counts with the big one. */
  /* and its meters are the meters of the row it is passing, down to its own 0 (owner,
     2026-12-01: "the meters could start at the top and then be counting down to 0") */
  const [place, setPlace] = useState(1);
  const boardTop = h * 0.42;
  const barY = h * 0.78;
  const dur = Math.min(5200, 1600 + rows.length * 28);
  /* THE RUN ENDS WHERE IT ENDS, WHATEVER IS PRESSED (owner, 2026-12-03: "If I go back or if I
     click the opt-in button before the animation finishes, then the animation kind of breaks, and
     the numbers on here don't quite make sense"). OPT IN part way down lands the board, the number
     and the place at once where the run would have put them; once the name is being typed the run
     never starts again (their number coming back from the opt in lands it, it does not replay it);
     leaving the screen stops it. A replay's BACK forgets the opt in (Intro's back), so NEXT onto
     this screen again runs it from the top. */
  /* THEIR NUMBER COMING BACK DOES NOT RUN IT AGAIN (owner, 2026-12-09, of a tester's first OPT
     IN: "it like resets or something. It like goes back to the beginning"). Before the opt in the
     screen shows the number the next rower will be given; the opt in answers with theirs, and that
     answer started the run over from the top while OPT IN was still busy. Now the run reads the
     number as it goes, OPT IN lands the board the moment it is pressed, and the number that comes
     back is simply put in its place. */
  const nNow = useRef(n);
  nNow.current = n;
  useEffect(() => {
    if (landed) setShown(n);
  }, [n, landed]);
  useEffect(() => {
    if (!h) return;
    const from = boardTop;
    const to = Math.min(from, barY - rows.length * ROW_H);
    if (landed) {
      y.stopAnimation();
      y.setValue(to);
      setShown(nNow.current);
      setPlace(rows.length + 1);
      return;
    }
    y.setValue(from);
    setShown(0);
    setPlace(1);
    const id0 = y.addListener(({ value }) => setPlace(Math.max(1, Math.min(rows.length + 1, Math.round((barY - value) / ROW_H) + 1))));
    const run = Animated.timing(y, { toValue: to, duration: dur, delay: 250, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
    run.start(({ finished }) => {
      if (finished) setPlace(rows.length + 1);
    });
    const t0 = Date.now() + 250;
    const id = setInterval(() => {
      const k = Math.max(0, Math.min(1, (Date.now() - t0) / dur));
      setShown(Math.round(nNow.current * (1 - Math.pow(1 - k, 3))));
      if (k >= 1) clearInterval(id);
    }, 33);
    return () => {
      clearInterval(id);
      y.removeListener(id0);
      run.stop();
    };
  }, [rows.length, h, y, boardTop, barY, dur, landed]);
  const need = naming && h > 0 && hNow > 0 ? Math.max(0, barY + ROW_H + 44 - hNow) : 0;
  /* where the board starts: lower while the number is over it; lifted, it reaches as far up as
     the lift has made room for, and its faded edge goes with it */
  const boardEdge = naming ? Math.max(0, boardTop - need) : boardTop;
  useEffect(() => {
    Animated.timing(lift, { toValue: need, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [need, lift]);
  const rowView = (rank: number, num: number, m: number, me: boolean, key: string) => (
    <View key={key} style={{ height: ROW_H, flexDirection: "row", alignItems: "center", borderRadius: 14, paddingHorizontal: 14, backgroundColor: me ? C.accent : "transparent" }}>
      <Text style={{ width: 52, fontFamily: F.black, fontSize: 18, color: me ? C.onAccent : C.ink, fontVariant: ["tabular-nums"] }}>{rank}</Text>
      <Text style={{ flex: 1, fontFamily: F.black, fontSize: 18, color: me ? C.onAccent : C.ink, fontVariant: ["tabular-nums"] }}>{me ? String(num).padStart(3, "0") : <Bib n={num} color={C.ink} />}</Text>
      <Text style={{ fontFamily: F.black, fontSize: 18, color: me ? C.onAccent : C.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(m)} m</Text>
    </View>
  );
  return (
    <View
      style={{ flex: 1, overflow: "hidden" }}
      onLayout={(e) => {
        const v = e.nativeEvent.layout.height;
        setHNow(v);
        setH((was) => was || v);
      }}
    >
      {h > 0 ? (
        /* THE BOARD SITS ON THE BAR, KEYBOARD UP OR DOWN (owner, 2026-12-03, of the board ending
           at 94 over his bar at 98 with the keyboard up). This layer keeps the first height, h,
           the one barY and the board's end were laid out on. As flex: 1 it shrank with the
           keyboard to hNow, so the board's clip ended at hNow while the bar, lifted from barY,
           sat below it: the rows just over the bar were cut off, a gap. Now only the screen's
           own edge clips, after the lift. */
        <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, height: h, transform: [{ translateY: Animated.multiply(lift, -1) }] }}>
          {/* the board, behind, clipped to the lower part of the screen */}
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: boardEdge, bottom: 0, overflow: "hidden" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Animated.View style={{ transform: [{ translateY: Animated.subtract(y, boardEdge) }], paddingHorizontal: 28, opacity: 0.32 }}>
              {rows.map((r, i) => rowView(i + 1, r.num, r.m, false, `${r.num}-${i}`))}
            </Animated.View>
          </View>
          {/* the board fades in at its top edge */}
          <Svg pointerEvents="none" width="100%" height={ROW_H * 2} style={{ position: "absolute", left: 0, top: boardEdge }}>
            <Defs>
              <LinearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={C.paper} stopOpacity="1" />
                <Stop offset="1" stopColor={C.paper} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#edge)" />
          </Svg>
          {/* their bar, still, from the first frame; after OPT IN, where the name is typed */}
          {naming ? (
            <View style={{ position: "absolute", left: 28, right: 28, top: barY }}>
              <View style={{ height: ROW_H, flexDirection: "row", alignItems: "center", borderRadius: 14, paddingHorizontal: 14, backgroundColor: C.accent }}>
                <Text style={{ width: 52, fontFamily: F.black, fontSize: 18, color: C.onAccent, fontVariant: ["tabular-nums"] }}>{rows.length + 1}</Text>
                <TextInput
                  value={name}
                  /* ONE WORD, NO SPACES (owner, 2026-12-01: "Let's not allow spaces"): the board
                     name is a handle (lib/row100kJoin.ts handleOf). */
                  onChangeText={(t) => setName(t.replace(/^\s+/, "").replace(/\s.*$/, ""))}
                  autoFocus
                  maxLength={30}
                  placeholder="Your name"
                  placeholderTextColor="rgba(255,255,255,0.6)"
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                  returnKeyType="done"
                  onSubmitEditing={onSubmit}
                  accessibilityLabel="Your name on the board"
                  selectionColor={C.onAccent}
                  style={[{ flex: 1, fontFamily: F.black, fontSize: 18, color: C.onAccent, paddingVertical: 0 }, Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null]}
                />
                {/* THE METERS STAY IN THE METERS COLUMN (owner, 2026-12-03: "it doesn't make sense
                    to have the 147 where the meters was"; "we definitely have to keep the 0 meters
                    for sure"): the place, the name, 0 m; their number under the bar. */}
                <Text style={{ fontFamily: F.black, fontSize: 18, color: C.onAccent, fontVariant: ["tabular-nums"] }}>0 m</Text>
              </View>
              {/* a name another rower wears, said where their number is (owner, 2026-12-09) */}
              {taken ? (
                <Text accessibilityLiveRegion="polite" style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.6, color: C.accent, textAlign: "center", marginTop: 10 }}>{`${taken.toUpperCase()} IS TAKEN · TRY ANOTHER`}</Text>
              ) : (
                <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.6, color: C.gray, textAlign: "center", marginTop: 10 }}>{`ROWER ${String(n).padStart(3, "0")}`}</Text>
              )}
            </View>
          ) : (
            <View pointerEvents="none" style={{ position: "absolute", left: 28, right: 28, top: barY }}>{rowView(place, shown, place <= rows.length ? (rows[place - 1]?.m ?? 0) : 0, true, "me")}</View>
          )}
          {/* the number */}
          <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, height: boardTop, alignItems: "center", justifyContent: "center", opacity: fadeNum }}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 15, letterSpacing: 2, color: C.ink }}>YOU ARE ROWER</Text>
            <Text style={{ fontFamily: F.black, fontSize: 104, lineHeight: 112, color: C.accent, fontVariant: ["tabular-nums"] }}>
              <Bib n={shown} color={C.accent} />
            </Text>
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

/* THE REST, ON ONE SCREEN, AFTER THE NAME (owner, 2026-12-01: "after I put in my name is where
 * we'll ask for ... gender, age, height, weight, all on that page"). The
 * board (Men or Women) and the birthday are needed (owner, 2026-12-11: "birthday and gender
 * required; Instagram, weight and height optional"); height, weight and Instagram may be left. DONE saves them (the join for the board and the handle, the app's settings
 * for the rest) and goes into the app. A replay sends nothing. No field says it is optional
 * (owner, 2026-12-03: "Don't say that it's optional for the Instagram handle ... everything is
 * optional there, so I don't think we need to say optional"). */
function Details({ preview, onDone }: { preview?: boolean; onDone: () => void }) {
  const { me, refresh } = useSession();
  const [div, setDiv] = useState<"M" | "F" | null>(me.me?.division === "M" || me.me?.division === "F" ? (me.me.division as "M" | "F") : null);
  const [born, setBorn] = useState<string | null>(null);
  const [cm, setCm] = useState<number | null>(null);
  const [kg, setKg] = useState<number | null>(null);
  const [ig, setIg] = useState("");
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const done = async () => {
    if (!div || !born) return;
    if (preview || !me.me) return onDone();
    const cleanIg = ig.trim().replace(/^@+/, "");
    if (cleanIg && !/^[a-zA-Z0-9._]{1,30}$/.test(cleanIg)) return setBad("That Instagram handle does not look right.");
    setBusy(true);
    setBad("");
    try {
      await api("/api/row100k/join", { body: { displayName: me.me.displayName, instagram: cleanIg, division: div } });
      const body: Record<string, unknown> = {};
      body.birthday = born;
      if (cm) body.heightCm = Math.round(cm);
      if (kg) body.weightKg = Math.round(kg * 10) / 10;
      if (Object.keys(body).length) await api("/api/row100k/app/settings", { body });
      await refresh();
      setBusy(false);
      onDone();
    } catch (err) {
      setBusy(false);
      setBad(err instanceof Error ? err.message : "That did not save.");
    }
  };
  const board = (v: "M" | "F", t: string) => (
    <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: div === v }} onPress={() => setDiv(v)} style={({ pressed }) => ({ flex: 1, height: 58, borderRadius: 14, borderCurve: "continuous", alignItems: "center", justifyContent: "center", backgroundColor: div === v ? C.accent : C.tint, opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 19, color: div === v ? C.onAccent : C.ink }}>{t}</Text>
    </Pressable>
  );
  const head = (t: string, top = 22) => <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.6, color: C.gray, marginTop: top, marginBottom: 8 }}>{t}</Text>;
  /* NO TITLE, THE OPTIONS ALONE (owner, 2026-12-03: "we don't need to have about you ... we just
     provide the options here"): the board first, the one they must pick, then the rest. */
  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end", padding: 24, paddingTop: 8, width: "100%", maxWidth: 440, alignSelf: "center" }} keyboardShouldPersistTaps="handled">
        {/* THE LOGO AND THE METERS IN THE ROOM OVER THE FIELDS (owner, 2026-12-11: "the logo and
            total meters rowed in the empty space at the top"): the splash's mark and count. */}
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 16 }}>
          <DrawnMark />
        </View>
        {head("YOUR BOARD", 0)}
        <View style={{ flexDirection: "row", gap: 10 }}>
          {board("M", "Men")}
          {board("F", "Women")}
        </View>
        <View style={{ height: 14 }} />
        <BirthdayPicker value={born} onChange={setBorn} />
        {/* height and weight side by side, and left if they like (owner, 2026-12-11) */}
        <View style={{ flexDirection: "row", gap: 18 }}>
          <View style={{ flex: 1 }}>
            <HeightPicker value={cm} onChange={setCm} />
          </View>
          <View style={{ flex: 1 }}>
            <WeightPicker value={kg} onChange={setKg} />
          </View>
        </View>
        {head("INSTAGRAM")}
        <TextInput
          value={ig}
          /* the handle is the last thing on the screen: in sight over the keyboard while typed */
          onFocus={() => setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 350)}
          onChangeText={setIg}
          placeholder="@handle"
          placeholderTextColor={C.gray}
          autoCapitalize="none"
          autoCorrect={false}
          style={[{ borderBottomWidth: 2, borderColor: C.ink, paddingVertical: 8, fontFamily: F.black, fontSize: 20, color: C.ink }, Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null]}
        />
        {bad ? <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.accent, marginTop: 12 }}>{bad}</Text> : null}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <BigBtn label="Done" busy={busy} disabled={!div || !born} onPress={() => void done()} />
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
