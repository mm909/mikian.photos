import * as WebBrowser from "expo-web-browser";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, type ScrollViewInstance, StatusBar, Text, TextInput, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "../safe";
import { API, SITE, api } from "../api";
import { copyImage, copyText, fetchFile, shareFile, shareLink, type Fetched } from "../files";
import { BirthdaySheet, showBirthday } from "../pickers";
import { Eye, mono } from "../site";
import { C, F } from "../theme";
import { Waiting, useLoad } from "../ui";
import { Wordmark } from "../wordmark";
import { CloseIcon, ShareIcon } from "../icons";
import { Small } from "./Social";
import { SignIn } from "./Account";
import { useSession } from "../session";
import { devFor } from "../arcade/gate";
import { RaceLive, RemoteSignup } from "./RaceLive";
import { RoomErgs } from "./RoomErgs";
import { RaceDayPageModal } from "./RaceDayEvent";
import AsyncStorage from "@react-native-async-storage/async-storage";

/* RACE DAY 2 IN THE APP (owner, 2026-12-09). Two pages under Settings:
 *
 *   THE SIGN-UP, made over on 2026-12-10 with the site's page
 *   (src/app/row100k/raceday2/RaceFlow.tsx), the same five pages in the
 *   same words (owner: "we designed the web page the same way that we're
 *   designing the app one, because most people are going to be setting up
 *   on their phones"; "white on black"; "it should function kind of like
 *   we're signing up for an app ... from one page to the next page"). It
 *   covers the whole screen, black whatever the app's own look, each page
 *   sliding in from the side it is going to: the night, singles or
 *   doubles picked side by side with the places left, and OPT IN; about
 *   you; your partner; the night in detail and CONFIRM; OPTED IN, the
 *   card to share and then the gym's waiver as a link. Back with an
 *   entry, the first page is the entry: share it, change it, opt out, opt
 *   in to the other kind too. It writes through the same route as the site,
 *   and the card is the site's own picture (/api/row100k/raceday2/card).
 *
 *   THE OWNER'S CONSOLE ("inside of the options menu ... a special race day
 *   section"): who is in, the waves, the ergs, the waivers, the best 5Ks,
 *   the message to the field; and since 2026-12-10 the entries no wave has
 *   yet, and PLAN, which sets a kind's waves (raceday2.ts planWaves: fill,
 *   then balance women and men).
 *
 * The console is an admin's. The sign-up is live since 2026-12-10 (the
 * site's raceday2.ts RACE2_LIVE; owner: "publish it live"): every rower
 * opens it from the top of Settings, and the console opens it too. */

const PATH = "/api/row100k/raceday2";
const ADMIN = "/api/row100k/raceday2/admin";
const WEB_NO_RING = (Platform.OS === "web" ? { outlineStyle: "none" } : {}) as object;
const field = () => ({ borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderCurve: "continuous", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontFamily: F.sans, fontSize: 16, color: C.ink }) as const;
const label = (t: string) => <Text style={[mono(10, false, C.gray, 0.14), { marginTop: 18, marginBottom: 6 }]}>{t}</Text>;

export type Format = "single" | "double";
type WaveOpen = { n: number; format: Format; time: string; at: number; places: number; taken: number };
type Gender = "F" | "M";
type Racer = { name: string; email: string; birthday: string; gender: Gender | ""; shirt: string };
type Mine = { id: string; format: Format; wave: number; time: string; arrive: string; choices: string; me: Racer; partner: Racer | null; waiver: boolean; asPartner: boolean; by: string };
type Kind = { format: Format; word: string; line: string; places: number; taken: number; waves: string[]; choices: string };
export type RaceState = State;
type State = {
  race: { slug: string; title: string; when: string; year: number; venue: string; room: string; venueUrl: string; hours: string; meters: number; waiver: string; wavesBy: string; arriveMin: number; timeline: { at: string; what: string; format: Format | null; n: number | null }[] };
  open: boolean;
  kinds: Record<Format, Kind>;
  mine: Mine[];
  signedIn: boolean;
  prefill: Racer;
};

const errOf = (e: unknown) => (e instanceof Error ? e.message : "That did not work.");

/* ---------------------------------------------------------------- sign-up */

/* The sign-up's own colours: white on black in either look. */
const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", soft: "#cfcfcf", warn: "#ff8a80" };
const GENDERS: { v: Gender; label: string }[] = [
  { v: "F", label: "Women" },
  { v: "M", label: "Men" },
];
const SHIRTS = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
const NO_RACER: Racer = { name: "", email: "", birthday: "", gender: "", shirt: "" };
const STRIP = `${SITE}/row100k/partners/bw/strip-barbell-white.png`;
const kmono = (size: number, color = K.gray, track = 0.14) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });

type Step = "home" | "signin" | "you" | "partner" | "night" | "done" | "invite";
const ORDER: Step[] = ["home", "signin", "you", "partner", "night", "done"];

/* The birthday is picked on the wheels (pickers.tsx BirthdaySheet; owner,
 * 2026-12-10: "Let's have a calendar entry"), so it is always "1995-03-07"
 * or nothing. */
const toIso = (t: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(t) ? t : "");
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/* The site's raceday2.ts racerProblem, in the same words. */
function problem(p: Racer, typed: string, who: "you" | "partner"): string | null {
  const your = who === "you" ? "your" : "your partner's";
  if (p.name.trim().length < 2) return `Add ${your} name.`;
  if (!isEmail(p.email)) return `Add ${your} email.`;
  if (!typed.trim()) return `Add ${your} birthday.`;
  const iso = toIso(typed);
  const [y, mo, d] = iso.split("-").map(Number);
  const back = new Date(Date.UTC(y, mo - 1, d));
  if (!iso || y < 1920 || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || back.getTime() > Date.now()) return "That birthday doesn't look right.";
  /* 18 by the night, January 30, 2027 (the site's raceday2.ts oldEnough). */
  if (2027 - y - (mo > 1 || (mo === 1 && d > 30) ? 1 : 0) < 18) return who === "you" ? "Racers must be 18 by race day." : "Your partner must be 18 by race day.";
  if (p.gender !== "F" && p.gender !== "M") return who === "you" ? "Pick women or men." : "Pick women or men for your partner.";
  if (!SHIRTS.includes(p.shirt)) return `Pick ${your} shirt size.`;
  return null;
}

/* `start`: singles or doubles already picked in the feed's ad (owner, 2026-12-11: "pick singles or
 * doubles right in the ad, then tap Opt in to go straight to the next step"), so the sign-up opens
 * on that kind's first step, or on the sign-in before it; a kind they are already in opens their
 * entry. Without it, the sign-up's own first page. */
/* OPENED FROM THE ONE RACE DAY PAGE (RaceDayEvent.tsx, 2026-12-15, ROW Dev): the page is the
 * entry, so the sign-up opens on the step asked for (a new entry's form, CHANGE's form, SHARE's
 * cards) and whatever would have gone back to the sign-up's own first page closes it instead. */
export function RaceDaySignup({ onClose, start, edit, share, fromPage }: { onClose: () => void; start?: Format | null; edit?: Format | null; share?: Format | null; fromPage?: boolean }) {
  const { data, error, reload } = useLoad(() => api<State>(PATH), [], PATH);
  const [s, setS] = useState<State | null>(data);
  const cur = s;
  const [step, setStep] = useState<Step>("home");
  const [format, setFormat] = useState<Format>("single");
  const [me, setMe] = useState<Racer>(NO_RACER);
  const [meDay, setMeDay] = useState("");
  const [partner, setPartner] = useState<Racer>(NO_RACER);
  const [partnerDay, setPartnerDay] = useState("");
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const [shareOf, setShareOf] = useState<Format>("single");
  const slide = useRef(new Animated.Value(1)).current;
  const dir = useRef(1);
  const scroll = useRef<ScrollViewInstance>(null);
  /* SIGNED OUT, THE RACE IS STILL THERE TO SEE (owner, 2026-12-11: "make sure that users still see
     the prompts to register for race day, even if they aren't logged in. And then ... when they go
     click to sign up for race day, then they're prompted to log in"). OPT IN signed out asks for
     the sign-in here, in the sign-up; signed in, the race is read again as theirs and the form
     opens on the kind they picked. */
  const session = useSession();
  const signedIn = session.me.signedIn;
  const waiting = useRef<Format | null>(null);

  useEffect(() => {
    if (data) setS(data);
  }, [data]);

  const go = (to: Step) => {
    if (fromPage && to === "home") return onClose();
    setBad("");
    dir.current = ORDER.indexOf(to) >= ORDER.indexOf(step) ? 1 : -1;
    setStep(to);
    scroll.current?.scrollTo({ y: 0, animated: false });
    slide.setValue(0);
    Animated.timing(slide, { toValue: 1, duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start();
  };
  const back = () => {
    if (step === "home" || (fromPage && step === "done")) return onClose();
    if (step === "you" || step === "done" || step === "signin" || step === "invite") return go("home");
    if (step === "partner") return go("you");
    if (step === "night") return go(format === "double" ? "partner" : "you");
  };

  const send = async (body: Record<string, unknown>): Promise<boolean> => {
    setBusy(true);
    setBad("");
    try {
      setS(await api<State>(PATH, { body }));
      return true;
    } catch (e) {
      setBad(errOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const begin = (f: Format, fresh?: State) => {
    const s = fresh ?? cur;
    if (!s) return;
    if (!signedIn && !fresh) {
      waiting.current = f;
      return go("signin");
    }
    const had = s.mine.find((m) => m.format === f && !m.asPartner);
    /* A new entry starts from the signed-in rower's own account (owner, 2026-12-12: "We can bring the
       auto fill back if they are signed in"); s.prefill is empty for anyone signed out. */
    const base = had ? had.me : s.signedIn ? s.prefill : NO_RACER;
    setFormat(f);
    setMe(base);
    setMeDay(toIso(base.birthday));
    setPartner(had?.partner ?? NO_RACER);
    setPartnerDay(toIso(had?.partner?.birthday ?? ""));
    go("you");
  };

  useEffect(() => {
    if (!signedIn || step !== "signin" || !waiting.current) return;
    const f = waiting.current;
    waiting.current = null;
    api<State>(PATH)
      .then((fresh) => {
        setS(fresh);
        if (fresh.mine.some((m) => m.format === f)) return go("home");
        begin(f, fresh);
      })
      .catch((e) => setBad(errOf(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, step]);

  const started = useRef(false);
  useEffect(() => {
    if (started.current || !s) return;
    if (edit) {
      started.current = true;
      return begin(edit);
    }
    if (share) {
      started.current = true;
      setShareOf(share);
      return go("done");
    }
    if (!start) return;
    started.current = true;
    if (s.mine.some((m) => m.format === start) || s.kinds[start].places - s.kinds[start].taken <= 0) return;
    begin(start);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, start]);

  const steps: Step[] = format === "double" ? ["you", "partner", "night"] : ["you", "night"];
  const at = steps.indexOf(step);

  let page: ReactNode = null;
  if (!s) page = <Waiting error={error} onRetry={reload} />;
  else if (step === "home") page = s.mine.length ? <Home s={s} busy={busy} onShare={(f) => { setShareOf(f); go("done"); }} onEdit={begin} onWithdraw={(f) => void send({ action: "withdraw", format: f })} /> : <Intro s={s} onOptIn={begin} />;
  else if (step === "signin")
    page = (
      <>
        <Head eye={`${s.kinds[waiting.current ?? format].word}`} title="Sign in to opt in" sub="Your entry is kept on your ROW account." />
        <View style={{ height: 520, borderRadius: 18, borderCurve: "continuous", overflow: "hidden", backgroundColor: C.paper }}>
          <SignIn why="" bare />
        </View>
      </>
    );
  else if (step === "you")
    page = (
      <>
        <Head eye={`${s.kinds[format].word} · Step 1`} title="About you" />
        <RacerForm p={me} set={setMe} day={meDay} setDay={setMeDay} who="you" />
        <Bottom>
          <Big
            label={format === "double" ? "Add your partner" : "Continue"}
            onPress={() => {
              const p = problem(me, meDay, "you");
              if (p) return setBad(p);
              setMe({ ...me, birthday: toIso(meDay) });
              go(format === "double" ? "partner" : "night");
            }}
          />
        </Bottom>
      </>
    );
  else if (step === "partner")
    page = (
      <>
        <Head eye="Doubles · Step 2" title="Your partner" sub="5,000 meters on one erg, split any way you like." />
        <RacerForm p={partner} set={setPartner} day={partnerDay} setDay={setPartnerDay} who="partner" />
        <Bottom>
          <Big
            label="Continue"
            onPress={() => {
              const p = problem(partner, partnerDay, "partner");
              if (p) return setBad(p);
              if (partner.email.trim().toLowerCase() === me.email.trim().toLowerCase()) return setBad("Your partner's email is your own.");
              setPartner({ ...partner, birthday: toIso(partnerDay) });
              go("night");
            }}
          />
        </Bottom>
      </>
    );
  else if (step === "night") {
    const had = s.mine.find((m) => m.format === format && !m.asPartner);
    page = (
      <>
        <Head eye={`${s.kinds[format].word} · ${format === "double" ? "Step 3" : "Step 2"}`} title="The night" />
        {/* Who is being signed up, before CONFIRM (owner, 2026-12-10: "on
            step 3 for doubles, we should probably put their names on the
            screen ... Just the 2 names"). */}
        {format === "double" ? (
          <View style={{ marginBottom: 14 }}>
            <Text style={kmono(11)}>Your team</Text>
            <Text style={{ fontFamily: F.black, fontSize: 26, lineHeight: 30, color: K.ink, textTransform: "uppercase", marginTop: 8 }}>{`${me.name.trim()}\n& ${partner.name.trim()}`}</Text>
          </View>
        ) : null}
        <Night s={s} format={format} />
        <Bottom>
          <Big
            label={busy ? "Saving" : had ? "Save changes" : format === "double" ? "Confirm our spot" : "Confirm my spot"}
            busy={busy}
            onPress={async () => {
              const ok = await send({ action: "enter", format, me: { ...me, birthday: toIso(meDay) }, partner: format === "double" ? { ...partner, birthday: toIso(partnerDay) } : undefined, waiver: had?.waiver ?? false });
              if (ok) {
                setShareOf(format);
                go("done");
              }
            }}
          />
        </Bottom>
      </>
    );
  } else if (step === "done") page = <Done s={s} format={shareOf} onHome={() => go("home")} />;
  else if (step === "invite") page = <Invite />;

  const shift = slide.interpolate({ inputRange: [0, 1], outputRange: [44 * dir.current, 0] });
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={back} statusBarTranslucent={false}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={step === "home" ? "Close" : "Back"} onPress={back} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 22, color: K.ink }}>{step === "home" ? "×" : "←"}</Text>
            </Pressable>
            <Wordmark cap={18} markColor="#2b9ad6" color={K.ink} />
            {/* SEND TO A FRIEND IS THE SHARE ICON (owner, 2026-12-11: "maybe in the top right, there's
                just a share icon, and that's how we can send to a friend"); it opens INVITE, the
                cards and the link ("a share that says like invite to race day ... bring up a page
                where we can show the shareables ... and a button that allows them to copy the link"). */}
            {cur?.open && step !== "invite" ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Invite to race day 2" onPress={() => go("invite")} hitSlop={10} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
                <ShareIcon color={K.ink} size={22} />
              </Pressable>
            ) : (
              <View style={{ width: 44 }} />
            )}
          </View>
          {at >= 0 ? (
            <View style={{ flexDirection: "row", gap: 6, paddingHorizontal: 22, marginBottom: 6 }}>
              {steps.map((x, i) => (
                <View key={x} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i <= at ? K.ink : K.line }} />
              ))}
            </View>
          ) : null}
          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 22, paddingBottom: 30 }}>
            <Animated.View style={{ flexGrow: 1, opacity: slide, transform: [{ translateX: shift }] }}>
              {page}
              {bad ? <Text style={[kmono(11, K.warn, 0.08), { textAlign: "center", marginTop: 14 }]}>{bad}</Text> : null}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

/* THE AD IN THE FEED (owner, 2026-12-10: "Let's place an ad for it here in
 * the home screen ... Let's try our first ad ... put it as the first item
 * when you get to this page, and then whatever a reasonable cadence is ...
 * a button to go opt in. It's saying what time, when, where"). Black, the
 * sign-up's own look, so it reads apart from the rows around it; the
 * button opens the sign-up over the screen. Feed.tsx puts it above the
 * first row and again every AD_EVERY rows, the repeats only while the
 * rower is not in yet; once they are, the one at the top says so and opens
 * their entry. Nothing at all while sign-up is closed or the race can't be
 * read. */
export const AD_EVERY = 8;
export function useRaceDay() {
  const { data, reload } = useLoad(() => api<State>(PATH), [], PATH);
  /* An answer the phone kept from an older route is shown as nothing. */
  const s = data && data.race && Array.isArray(data.mine) && data.kinds ? data : null;
  /* The iris is fetched as soon as the race is read, so the entry page has it on its first frame. */
  const f0 = s?.mine[0]?.format;
  const n0 = s?.mine[0]?.me.name ?? "";
  useEffect(() => {
    if (f0) void loadIris(f0, n0);
  }, [f0, n0]);
  return { s, reload };
}
/* THE BANNER ON THE PROFILE (owner, 2026-12-11: "a banner ad at the top, underneath the like plus
 * sign in the row logo. And then as soon as they close it out, then it's closed out"; "especially if
 * they download the app specifically to sign up for race day"). One black line at the top of the
 * rower's own page, signed in or not: RACE DAY 2 and OPT IN, which opens the sign-up; the × puts it
 * away on this phone for good. Not there once they are in, or while sign-up is closed. The feed's
 * ad is not closable; people scroll past it. */
const BANNER_KEY = "row.raceday2.banner.closed";
export function RaceDayBanner() {
  const { s, reload } = useRaceDay();
  const [closed, setClosed] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(BANNER_KEY).then((v) => setClosed(v === "1"), () => setClosed(false));
  }, []);
  /* Signed in first (owner, 2026-12-12: "when I signed out, I still get the race day 2 thing to
     opt in ... We shouldn't see that until after they've signed in"). */
  const signedIn = useSession().me.signedIn;
  if (!signedIn || closed !== false || !s || !s.open || s.mine.length) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: K.bg, borderRadius: 14, borderCurve: "continuous", paddingLeft: 16, paddingRight: 6, paddingVertical: 10, marginBottom: 12 }}>
      {open ? (
        <RaceDaySignup
          onClose={() => {
            setOpen(false);
            void reload();
          }}
        />
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Race day 2: opt in" onPress={() => setOpen(true)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.black, fontSize: 17, color: K.ink, textTransform: "uppercase" }}>Race day 2</Text>
          {/* No places left on it (owner, 2026-12-11: "remove the number of spots left"). */}
          <Text style={[kmono(9.5, K.gray, 0.12), { marginTop: 3 }]}>{s.race.when}</Text>
        </View>
        <View style={{ backgroundColor: K.ink, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
          <Text style={kmono(10.5, K.bg, 0.14)}>Opt in</Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close the race day banner"
        hitSlop={8}
        onPress={() => {
          setClosed(true);
          AsyncStorage.setItem(BANNER_KEY, "1").catch(() => null);
        }}
        style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
      >
        <Text style={{ fontSize: 20, color: K.gray }}>×</Text>
      </Pressable>
    </View>
  );
}

/* THE AD AS THE SIGN-UP'S FIRST PAGE (owner, 2026-12-11: "make the ad look closer to the Race Day
 * sign-up page: its spacing, the singles or doubles choice and copy, and the Engine Room at The Strip
 * Barbell callout"; "let people pick singles or doubles right in the ad, then tap Opt in to go
 * straight to the next step ... If they tap Opt in without picking, go to the normal sign-up page";
 * "remove the Opt in text in the top right"). The same date, title, venue and picker as Intro, a
 * size down for the feed.
 * A MIDDLE GROUND (owner, 2026-12-11, of it on his iPhone: "It shouldn't take up the whole screen
 * ... takes much less space, so the whole ad, Opt in included, fits well above the tab bar"):
 * RACE DAY 2 on one line, the gym's logo small beside its words, the picker and the button a size
 * down; about 370 points in all, under the stories. */
/* `onDismiss`: the ad at the head of the home feed can be closed (owner, 2026-12-16: "Allow users to
   close out of the race day 2 ad on the home page ... it can still show up later on in the feed"). */
export function RaceDayAd({ s, onClosed, onDismiss }: { s: State | null; onClosed: () => void; onDismiss?: () => void }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<Format | null>(null);
  /* ROW Dev: SEE YOUR ENTRY opens the one race day page, the events tab's (owner, 2026-12-15:
     "these 2 should be the same page"); the store app keeps the sign-up's own entry page. */
  const onePage = true; /* everyone's (owner, 2026-12-17: "can go live") */
  if (!s || (!s.open && !s.mine.length)) return null;
  const r = s.race;
  const inKinds = s.mine.map((m) => m.format);
  /* What is picked: the tap, else the kind they are in, else nothing. */
  const sel: Format | null = pick ?? (inKinds[0] ?? null);
  const selIn = !!sel && inKinds.includes(sel);
  const selLeft = sel ? s.kinds[sel].places - s.kinds[sel].taken : 1;
  const btn = !s.open || selIn ? "See your entry" : selLeft <= 0 ? "Full" : "Opt in";
  return (
    <View style={{ backgroundColor: K.bg, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 18, borderBottomWidth: 6, borderColor: C.tint }}>
      {open && onePage && !(s.open && sel && !selIn) ? (
        <RaceDayPageModal
          onClose={() => {
            setOpen(false);
            setPick(null);
            onClosed();
          }}
        />
      ) : open ? (
        <RaceDaySignup
          start={s.open && sel && !selIn ? sel : null}
          onClose={() => {
            setOpen(false);
            setPick(null);
            onClosed();
          }}
        />
      ) : null}
      {/* No WHO'S RACING here: the list is for those who are in (owner, 2026-12-11: "the see who's
          racing should only happen after you have opted in ... let's not have it on the ad"). */}
      {onDismiss ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onDismiss} hitSlop={12} style={({ pressed }) => ({ position: "absolute", top: 8, right: 8, width: 40, height: 40, alignItems: "center", justifyContent: "center", zIndex: 2, opacity: pressed ? 0.5 : 1 })}>
          <CloseIcon color={K.gray} size={22} />
        </Pressable>
      ) : null}
      <Text numberOfLines={1} style={[kmono(11, K.gray, 0.12), onDismiss ? { marginRight: 44 } : null]}>{r.when}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 40, lineHeight: 46, color: K.ink, textTransform: "uppercase", letterSpacing: -0.5, marginTop: 4 }}>
        Race day 2
      </Text>
      <Text numberOfLines={1} style={[kmono(12, K.ink, 0.1), { marginTop: 2 }]}>{`${r.hours} · ${r.meters.toLocaleString("en-US")} m`}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12, paddingVertical: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: K.line }}>
        <Image source={{ uri: STRIP }} accessibilityLabel="The Strip Barbell" resizeMode="contain" style={{ width: 96, height: 96 * (466 / 1170) }} />
        <Text style={[kmono(10, K.gray, 0.12), { flex: 1, lineHeight: 15 }]}>{"Inside the Engine Room\nLas Vegas"}</Text>
      </View>
      {/* ONE BUTTON, AS THE PICK SAYS (owner, 2026-12-11: "just one button that's see your entry or opt
          in based on whatever we're selecting. But allow me to select the singles and doubles, like
          allow me to click back and forth"). Both kinds are always pickable while sign-up is open;
          the kind they are in starts picked. A kind they are in: SEE YOUR ENTRY; one with places
          left: OPT IN; a full one: FULL. */}
      {s.open ? <Kinds s={s} pick={sel} setPick={setPick} compact inKinds={inKinds} pickMine /> : null}
      <View style={{ marginTop: 12 }}>
        <Big label={btn} disabled={btn === "Full"} onPress={() => setOpen(true)} compact />
      </View>
    </View>
  );
}

/* WHO'S RACING (owner, 2026-12-11: "a 'see who's racing' link at the top right" of the ad; "a page
 * where everyone can see who's signed up for Race Day 2 (singles, doubles, spots left) ... Put a
 * link to the shareables (spots left, the 60 slots as filling dots, the roster) on that board").
 * The site's /raceday2/racers in the sign-up's black: the places left of each kind, the sixty
 * seats as boxes filling (twenty singles, twenty doubles pairs), the names (first name and the
 * last initial), and SHAREABLES, the three cards the site draws (/api/row100k/raceday2/board/card)
 * swiped as the entry's are, with SHARE and COPY. Open to everyone, signed in or not. */
type BoardData = { ok: boolean; race: { when: string; venue: string; hours: string; meters: number }; open: boolean; singles: string[]; doubles: [string, string][]; seats: { places: number; taken: number }; kinds: Record<Format, { places: number; taken: number }>; fives?: { singles: (string | null)[]; doubles: [string | null, string | null][] } | null };
const BOARD = "/api/row100k/raceday2/board";
/* The logos card first (owner, 2026-12-11: "just row, the strip barbell, race day 2"). */
const BOARD_CARDS = [
  ["row", "ROW"],
  ["rowstrip", "ROW and the Strip"],
  ["logos", "Race day 2"],
  ["optin", "Opt in"],
  ["date", "Date and time"],
  ["seatsleft", "Seats left"],
  ["singles", "Singles left"],
  ["doubles", "Doubles left"],
  ["seats", "The sixty"],
  ["roster", "Roster"],
] as const;

export function RaceBoard({ onClose, onOptIn }: { onClose: () => void; onOptIn?: () => void }) {
  const { data, error, reload } = useLoad(() => api<BoardData>(BOARD), [], BOARD);
  const [cards, setCards] = useState(false);
  /* SHAREABLES ARE THE OWNER'S (owner, 2026-12-11: "I only want those to be available to me ...
     let's not have those be shared to everyone else"): the button is an admin's alone, and the
     site's card route answers nobody else. */
  const admin = !!useSession().me.isAdmin;
  const b = data && data.ok && data.kinds ? data : null;
  const back = () => (cards ? setCards(false) : onClose());
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={back} statusBarTranslucent={false}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={cards ? "Back" : "Close"} onPress={back} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22, color: K.ink }}>{cards ? "←" : "×"}</Text>
          </Pressable>
          <Wordmark cap={18} markColor="#2b9ad6" color={K.ink} />
          <View style={{ width: 44 }} />
        </View>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 22, paddingBottom: 30 }}>
          {!b ? (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }}>
              {data || error ? (
                <>
                  <Text style={kmono(11)}>{"Couldn't read the board."}</Text>
                  <Ghost label="Try again" onPress={() => void reload()} />
                </>
              ) : (
                <ActivityIndicator color={K.ink} />
              )}
            </View>
          ) : cards && admin ? (
            <BoardCards />
          ) : (
            <>
              <Head eye={b.race.when} title={"Who's racing"} sub={`${b.race.hours} · ${b.race.venue}`} />
              <View style={{ flexDirection: "row", gap: 10 }}>
                {(["single", "double"] as Format[]).map((f) => {
                  const k = b.kinds[f];
                  const left = Math.max(0, k.places - k.taken);
                  return (
                    <View key={f} style={{ flex: 1, borderWidth: 1, borderColor: K.line, backgroundColor: K.card, borderRadius: 14, borderCurve: "continuous", padding: 14 }}>
                      <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 44, color: K.ink, fontVariant: ["tabular-nums"] }}>{left}</Text>
                      <Text style={[kmono(10, K.gray, 0.12), { marginTop: 4 }]}>{left <= 0 ? (f === "double" ? "Doubles full" : "Singles full") : `of ${k.places} ${f === "double" ? "doubles" : "singles"} left`}</Text>
                    </View>
                  );
                })}
              </View>
              <Text style={[kmono(11), { marginTop: 26 }]}>{`${b.seats.taken} of ${b.seats.places} seats taken`}</Text>
              <Seats n={b.kinds.single.places} taken={Math.min(b.kinds.single.taken, b.kinds.single.places)} />
              <Seats n={b.kinds.double.places} taken={Math.min(b.kinds.double.taken, b.kinds.double.places)} pairs />
              {/* Each racer's best 5K beside their name, where ROW has one (owner, 2026-12-11). */}
              <Roster title="Singles" names={b.singles} times={b.fives?.singles.map((t) => t ?? "")} />
              <Roster title="Doubles" names={b.doubles.map(([a, c]) => `${a} & ${c}`)} times={b.fives?.doubles.map(([x, y]) => (x || y ? `${x ?? "–"} · ${y ?? "–"}` : ""))} />
              <Bottom>
                {admin ? <Big label="Shareables" ghost onPress={() => setCards(true)} /> : null}
                {onOptIn && b.open ? <Big label="Opt in" onPress={onOptIn} /> : null}
              </Bottom>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

/* The seats as boxes, a filled box a taken seat: singles ten to a row, doubles a pair of boxes a team. */
function Seats({ n, taken, pairs }: { n: number; taken: number; pairs?: boolean }) {
  const box = { width: 22, height: 22, borderRadius: 5, borderCurve: "continuous" } as const;
  const on = (i: number) => (i < taken ? { backgroundColor: K.ink } : { borderWidth: 1.5, borderColor: K.dim });
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={[kmono(10, K.gray, 0.12), { marginBottom: 8 }]}>{pairs ? "Doubles" : "Singles"}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: pairs ? 10 : 8 }}>
        {Array.from({ length: n }, (_, i) =>
          pairs ? (
            <View key={i} style={{ flexDirection: "row", gap: 2 }}>
              <View style={[box, on(i)]} />
              <View style={[box, on(i)]} />
            </View>
          ) : (
            <View key={i} style={[box, on(i)]} />
          ),
        )}
      </View>
    </View>
  );
}

function Roster({ title, names, times }: { title: string; names: string[]; times?: string[] }) {
  return (
    <View style={{ marginTop: 26 }}>
      <Text style={kmono(11)}>{`${title} · ${names.length}`}</Text>
      {names.length ? (
        names.map((x, i) => (
          <View key={`${i}-${x}`} style={{ flexDirection: "row", gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderColor: K.line }}>
            <Text style={[kmono(11, K.dim, 0.08), { width: 22, paddingTop: 3 }]}>{i + 1}</Text>
            <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: K.ink }}>{x}</Text>
            {times?.[i] ? <Text style={[kmono(11, K.gray, 0.06), { paddingTop: 3 }]}>{times[i]}</Text> : null}
          </View>
        ))
      ) : (
        <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, marginTop: 8 }}>No one yet.</Text>
      )}
    </View>
  );
}

/* The board's three cards, swiped, SHARE left and COPY right, as the entry's cards are (Done). */
type CardList = readonly (readonly [string, string])[];
function BoardCards({ list = BOARD_CARDS, title = "Shareables", eye = "Race day 2", extra }: { list?: CardList; title?: string; eye?: string; extra?: ReactNode }) {
  const [at, setAt] = useState(0);
  const [pics, setPics] = useState<Record<string, Fetched>>({});
  const [fail, setFail] = useState("");
  const [said, setSaid] = useState<{ copy?: string; share?: string }>({});
  const [busy, setBusy] = useState(false);
  const [w, setW] = useState(0);
  const strip = useRef<ScrollViewInstance>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { height } = useWindowDimensions();
  const cardW = Math.round(Math.max(170, Math.min(280, ((height - (extra ? 470 : 400)) * 9) / 16)));
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const say = (k: "copy" | "share", v: string) => {
    if (timer.current) clearTimeout(timer.current);
    setSaid({ [k]: v });
    timer.current = setTimeout(() => setSaid({}), 2000);
  };
  const nameOf = (v: string) => `race-day-2-${v}.png`;
  useEffect(() => {
    let live = true;
    for (const [v] of list)
      fetchFile(`${API}${BOARD}/card?style=${v}`, nameOf(v), 60_000)
        .then((f) => live && setPics((o) => ({ ...o, [v]: f })))
        .catch((e) => live && setFail(errOf(e)));
    return () => {
      live = false;
    };
  }, []);
  const style = list[at][0];
  const pic = pics[style];
  const run = async (k: "copy" | "share", fn: () => Promise<string | null>, failed: string) => {
    setBusy(true);
    try {
      const v = await fn();
      if (v) say(k, v);
    } catch {
      say(k, failed);
    }
    setBusy(false);
  };
  return (
    <>
      <Head eye={eye} title={title} />
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ marginHorizontal: -22 }}>
        {w ? (
          <ScrollView
            ref={strip}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={(e) => {
              const i = Math.round(e.nativeEvent.contentOffset.x / w);
              if (i !== at && i >= 0 && i < list.length) setAt(i);
            }}
            scrollEventThrottle={32}
          >
            {list.map(([v, l]) => (
              <View key={v} style={{ width: w, alignItems: "center" }}>
                <View style={{ width: cardW, aspectRatio: 9 / 16, borderRadius: 16, borderCurve: "continuous", overflow: "hidden", borderWidth: 1, borderColor: K.line, alignItems: "center", justifyContent: "center" }}>
                  {pics[v] ? <Image source={{ uri: pics[v].uri }} accessibilityLabel={`Race day 2, ${l.toLowerCase()}`} resizeMode="contain" style={{ width: "100%", height: "100%" }} /> : fail ? <Text style={[kmono(11), { textAlign: "center", padding: 16 }]}>{fail}</Text> : <ActivityIndicator color={K.ink} />}
                </View>
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 8, marginTop: 14 }}>
        {list.map(([v, l], i) => (
          <Pressable key={v} accessibilityRole="tab" accessibilityLabel={l} accessibilityState={{ selected: at === i }} hitSlop={8} onPress={() => strip.current?.scrollTo({ x: i * w, animated: true })} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: at === i ? K.ink : K.dim }} />
        ))}
      </View>
      <Bottom>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Big label={said.share ?? "Share"} disabled={!pic || busy} onPress={() => void run("share", async () => (pic && (await shareFile(pic, nameOf(style), "image/png", "public.png")) === "download" ? "Saved" : null), "Try again")} />
          </View>
          <View style={{ flex: 1 }}>
            <Big
              label={said.copy ?? "Copy"}
              ghost
              disabled={!pic || busy}
              onPress={() =>
                void run(
                  "copy",
                  async () => {
                    if (!pic) return null;
                    await copyImage(pic);
                    return "Copied";
                  },
                  "Can't copy",
                )
              }
            />
          </View>
        </View>
        {extra}
      </Bottom>
    </>
  );
}

/* INVITE TO RACE DAY 2: the cards anyone may post (no names on them; the roster stays the
 * owner's), SHARE and COPY as everywhere, and COPY LINK, the sign-up's address alone. */
/* ROW, ROW + the Strip and the date are the owner's board's only (owner, 2026-12-12). */
const INVITE_CARDS = [
  ["logos", "Race day 2"],
  ["optin", "Opt in"],
  ["seatsleft", "Seats left"],
  ["singles", "Singles left"],
  ["doubles", "Doubles left"],
  ["seats", "The sixty"],
] as const;

function Invite() {
  const [said, setSaid] = useState("");
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (t.current && clearTimeout(t.current)), []);
  const flash = (v: string) => {
    if (t.current) clearTimeout(t.current);
    setSaid(v);
    t.current = setTimeout(() => setSaid(""), 2000);
  };
  return (
    <BoardCards
      list={INVITE_CARDS}
      title="Invite to race day 2"
      eye="Send it to a friend"
      extra={
        <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
          <View style={{ flex: 1 }}>
            <Big label={said || "Copy link"} ghost onPress={() => void copyText(SIGNUP_URL).then(() => flash("Copied"), () => flash("Can't copy"))} />
          </View>
          <View style={{ flex: 1 }}>
            <Big label="Share link" ghost onPress={() => void shareLink("", SIGNUP_URL)} />
          </View>
        </View>
      }
    />
  );
}

/* Singles or doubles side by side, with the places left (the sign-up's first page and the feed's ad). */
export function Kinds({ s, pick, setPick, compact, inKinds = [], pickMine }: { s: State; pick: Format | null; setPick: (f: Format) => void; compact?: boolean; inKinds?: Format[]; pickMine?: boolean }) {
  return (
    <View style={{ flexDirection: "row", gap: compact ? 8 : 10, marginTop: compact ? 12 : 22 }}>
      {(["single", "double"] as Format[]).map((f) => {
        const k = s.kinds[f];
        const left = Math.max(0, k.places - k.taken);
        const on = pick === f;
        const mine = inKinds.includes(f);
        /* pickMine (the ad): every kind can be picked, the button says what it does. */
        const off = pickMine ? !s.open : left <= 0 || !s.open || mine;
        return (
          <Pressable key={f} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: off }} disabled={off} onPress={() => setPick(f)} style={{ flex: 1, borderWidth: 1, borderColor: on ? K.ink : K.line, backgroundColor: on ? K.ink : K.card, borderRadius: compact ? 12 : 14, borderCurve: "continuous", padding: compact ? 11 : 14, gap: compact ? 3 : 6, opacity: off ? 0.45 : 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Text style={{ fontFamily: F.black, fontSize: compact ? 15 : 17, color: on ? K.bg : K.ink, textTransform: "uppercase" }}>{k.word}</Text>
              {f === "double" ? <New dark={on} /> : null}
            </View>
            <Text style={{ fontFamily: F.sans, fontSize: compact ? 14 : 15, color: on ? "#3a3a3a" : K.gray }}>{f === "double" ? "Bring a partner." : "Just you."}</Text>
            <Text style={[kmono(compact ? 9.5 : 10, on ? "#3a3a3a" : K.gray, 0.12), { marginTop: compact ? 2 : 4 }]}>{mine ? "You're in" : left <= 0 ? "Full" : `${left} of ${k.places} left`}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Intro({ s, onOptIn }: { s: State; onOptIn: (f: Format) => void }) {
  const r = s.race;
  const [pick, setPick] = useState<Format | null>(null);
  return (
    <>
      <View style={{ paddingTop: 26, paddingBottom: 24 }}>
        <Text style={kmono(12)}>{r.when}</Text>
        <Text style={{ fontFamily: F.black, fontSize: 96, lineHeight: 84, color: K.ink, textTransform: "uppercase", letterSpacing: -3, marginTop: 18, paddingTop: 8 }}>{"Race\nday 2"}</Text>
        <Text style={[kmono(13, K.ink, 0.12), { marginTop: 18 }]}>{`${r.hours} · ${r.meters.toLocaleString("en-US")} m`}</Text>
      </View>
      <Venue />
      {/* Singles or doubles, picked here, then OPT IN (owner, 2026-12-10). */}
      <Kinds s={s} pick={pick} setPick={setPick} />
      {/* No WHO'S RACING before they are in (owner, 2026-12-11: "the see who's racing should only
          happen after you have opted in"); their entry page has it. */}
      {s.open ? <Anywhere /> : null}
      <Bottom>{s.open ? <Big label="Opt in" disabled={!pick} onPress={() => pick && onOptIn(pick)} /> : <Text style={{ fontFamily: F.sans, fontSize: 14, color: K.gray, textAlign: "center" }}>Sign-up is closed.</Text>}</Bottom>
    </>
  );
}

/* RACE FROM ANYWHERE (RaceLive.tsx RemoteSignup), live since 12-17 (owner: go live): under the choice of
 * singles or doubles, and under an entry (a room racer's pair may row at home). */
function Anywhere() {
  const [up, setUp] = useState(false);
  return (
    <>
      {up ? <RemoteSignup onClose={() => setUp(false)} /> : null}
      <Pressable accessibilityRole="button" onPress={() => setUp(true)} hitSlop={8} style={({ pressed }) => ({ marginTop: 12, marginBottom: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: K.line, backgroundColor: K.card, flexDirection: "row", alignItems: "center", gap: 10, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.black, fontSize: 16, color: K.ink, textTransform: "uppercase" }}>Race from anywhere</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 14, color: K.gray, marginTop: 2 }}>Your own erg, with a wave.</Text>
        </View>
        <Text style={{ fontSize: 20, color: K.ink }}>›</Text>
      </Pressable>
    </>
  );
}

/* SEND TO A FRIEND (owner, 2026-12-11: "somewhere in the race day 2 signup process, we need a like
 * send link to a friend ... people say, oh, how do I sign up? And then me just be able to send them
 * a link"). The phone's share sheet with the site's sign-up page, which works for anybody with or
 * without the app; the share icon at the top right of every sign-up page. A link to send, not a
 * sticker (CLAUDE.md "No address on a sticker" is about pictures). */
const SIGNUP_URL = "https://www.rowtember.com/raceday2";

/* The Strip Barbell over "Inside the Engine Room", for the search's race day page too. */
export const STRIP_LOGO = STRIP;
export const STRIP_RATIO = 466 / 1170;

function Venue() {
  return (
    <View style={{ paddingVertical: 22, borderTopWidth: 1, borderBottomWidth: 1, borderColor: K.line, gap: 12, alignItems: "center" }}>
      <Image source={{ uri: STRIP }} accessibilityLabel="The Strip Barbell" resizeMode="contain" style={{ width: 220, height: (220 * 466) / 1170 }} />
      <Text style={kmono(11)}>Inside the Engine Room · Las Vegas</Text>
    </View>
  );
}

function New({ dark }: { dark?: boolean }) {
  return (
    <View style={{ alignSelf: "flex-start", backgroundColor: dark ? K.bg : K.ink, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
      <Text style={kmono(9, dark ? K.ink : K.bg, 0.12)}>New</Text>
    </View>
  );
}

function Home({ s, busy, onShare, onEdit, onWithdraw }: { s: State; busy: boolean; onShare: (f: Format) => void; onEdit: (f: Format) => void; onWithdraw: (f: Format) => void }) {
  const [leaving, setLeaving] = useState<Format | null>(null);
  const [board, setBoard] = useState(false);
  const r = s.race;
  const other = (["single", "double"] as Format[]).find((f) => !s.mine.some((m) => m.format === f)) ?? null;
  const otherLeft = other ? s.kinds[other].places - s.kinds[other].taken : 0;
  return (
    <>
      <View style={{ paddingTop: 16, paddingBottom: 18 }}>
        <Text style={kmono(12)}>{r.when}</Text>
        <Text style={[kmono(12, "#bdbdbd"), { marginTop: 8 }]}>{`${r.venue} · ${r.hours}`}</Text>
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
          <Text style={{ fontFamily: F.black, fontSize: 64, lineHeight: 58, color: K.ink, textTransform: "uppercase", letterSpacing: -2, marginTop: 14, paddingTop: 6 }}>{"Race\nday 2"}</Text>
          {/* Their own iris (owner, 2026-12-10: "On the right, maybe we should put an iris there"). */}
          <Mark format={s.mine[0].format} name={s.mine[0].me.name} />
        </View>
      </View>
      {s.mine.map((m) => (
        <View key={m.id} style={{ borderWidth: 1, borderColor: K.line, borderRadius: 18, borderCurve: "continuous", backgroundColor: K.card, padding: 20, marginBottom: 12 }}>
          <Text style={kmono(11)}>{m.asPartner ? `${m.by} opted you in` : "Opted in"}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 26, color: K.ink, textTransform: "uppercase", marginTop: 10 }}>{s.kinds[m.format].word}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 28, color: K.ink, marginTop: 12 }}>{m.wave ? m.time : m.choices}</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: K.soft, marginTop: 8 }}>{m.wave ? `Wave ${m.wave}. Be in the door by ${m.arrive}.` : `Start times sent out by ${r.wavesBy}.`}</Text>
          {m.partner ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.soft, marginTop: 8 }}>{`With ${m.partner.name}.`}</Text> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
            <Ghost label="Share" onPress={() => onShare(m.format)} />
            {!m.asPartner && s.open ? (
              <>
                <Ghost label="Change" onPress={() => onEdit(m.format)} />
                {leaving === m.format ? <Ghost label={busy ? "Opting out" : "Yes, opt out"} fill disabled={busy} onPress={() => onWithdraw(m.format)} /> : <Ghost label="Opt out" onPress={() => setLeaving(m.format)} />}
              </>
            ) : null}
          </View>
        </View>
      ))}
      {other && s.open && otherLeft > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => onEdit(other)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderWidth: 1, borderStyle: "dashed", borderColor: "#3a3a3a", borderRadius: 18, opacity: pressed ? 0.7 : 1, marginBottom: 18 })}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontFamily: F.black, fontSize: 19, color: K.ink, textTransform: "uppercase" }}>{`Opt in to ${s.kinds[other].word.toLowerCase()}`}</Text>
            <Text style={{ fontFamily: F.sans, fontSize: 14, color: K.gray }}>{`${s.kinds[other].line} ${otherLeft} of ${s.kinds[other].places} left.`}</Text>
          </View>
          <Text style={{ fontSize: 22, color: K.ink }}>→</Text>
        </Pressable>
      ) : null}
      {s.open ? <Anywhere /> : null}
      {s.mine.some((m) => !m.waiver) ? <Waiver url={r.waiver} center /> : null}
      {/* WHO'S RACING from an entry too (owner, 2026-12-11: "on the see my entry page ... There's no
          see who's racing link here. There's just the sign the gyms waiver"). */}
      {board ? <RaceBoard onClose={() => setBoard(false)} /> : null}
      <Pressable accessibilityRole="link" accessibilityLabel="See who's racing" onPress={() => setBoard(true)} hitSlop={8} style={({ pressed }) => ({ alignSelf: "center", marginTop: 4, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
        <Text style={[kmono(12, K.ink, 0.12), { textDecorationLine: "underline" }]}>{"See who's racing ›"}</Text>
      </Pressable>
    </>
  );
}

function Night({ s, format }: { s: State; format: Format }) {
  const r = s.race;
  const k = s.kinds[format];
  return (
    <>
      <View style={{ borderWidth: 1, borderColor: K.line, borderRadius: 18, borderCurve: "continuous", backgroundColor: K.card, padding: 20 }}>
        <Text style={kmono(11)}>Start times</Text>
        <Text style={{ fontFamily: F.black, fontSize: 32, color: K.ink, marginTop: 10 }}>{k.choices}</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: K.soft, marginTop: 10 }}>{`Start times sent out by ${r.wavesBy}.`}</Text>
      </View>
      <View style={{ marginTop: 20 }}>
        {r.timeline.map((t, i) => {
          const col = t.format === format ? K.ink : t.format ? K.dim : K.gray;
          return (
            <View key={t.at + t.what} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 7 }}>
              <Text style={{ width: 64, textAlign: "right", fontFamily: F.mono, fontSize: 13, color: col }}>{t.at}</Text>
              <View style={{ width: 10, alignItems: "center" }}>
                {i ? <View style={{ position: "absolute", top: -20, height: 20, width: 1, backgroundColor: K.line }} /> : null}
                <View style={{ width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: col, backgroundColor: t.format === format ? K.ink : K.bg }} />
              </View>
              <Text style={{ fontFamily: F.bold, fontSize: 15, color: col }}>{t.what}</Text>
            </View>
          );
        })}
      </View>
      <View style={{ marginTop: 20, borderTopWidth: 1, borderColor: K.line }}>
        <Fact b={`${r.arriveMin} minutes early.`} t={`Be there ${r.arriveMin} minutes before your wave.`} />
        <Fact b={`${r.meters.toLocaleString("en-US")} meters.`} t={format === "double" ? "Split it any way you like." : "Just you, start to finish."} />
        <Fact b={`${r.venue}.`} t="Inside the Engine Room, Las Vegas." />
      </View>
    </>
  );
}

function Fact({ b, t }: { b: string; t: string }) {
  return (
    <Text style={{ paddingVertical: 14, borderBottomWidth: 1, borderColor: K.line, fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: K.soft }}>
      <Text style={{ fontFamily: F.bold, color: K.ink }}>{b}</Text>
      {` ${t}`}
    </Text>
  );
}

/* The rower's own iris, drawn by the site (/card?style=mark), fetched with
 * their key. ON TIME (owner, 2026-12-15: "the iris just kind of like pops in ... we should make
 * sure that loads on time"): fetched once per kind and name and kept for the app's life, started
 * by useRaceDay as soon as the race is read (the feed, the events tab), so a page that draws it
 * finds it ready; a new name keeps the old picture until the new one is in. */
const irisKept = new Map<string, string>();
const irisOut = new Map<string, Promise<string>>();
const irisLast = new Map<Format, string>();
const irisKey = (format: Format, name: string) => `${format}:${name.trim().toLowerCase()}`;
export function loadIris(format: Format, name: string): Promise<string> {
  const k = irisKey(format, name);
  const had = irisKept.get(k);
  if (had) return Promise.resolve(had);
  const out = irisOut.get(k);
  if (out) return out;
  const file = `race-day-2-iris-${format}-${Math.abs([...k].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7))}.png`;
  const p = fetchFile(`${API}${PATH}/card?style=mark&format=${format}`, file, 30_000)
    .then(async (f) => {
      if (Platform.OS === "web") await Image.prefetch(f.uri).catch(() => null);
      irisKept.set(k, f.uri);
      irisLast.set(format, f.uri);
      return f.uri;
    })
    .finally(() => irisOut.delete(k));
  irisOut.set(k, p);
  return p;
}
export function Mark({ format, name = "", size = 118 }: { format: Format; name?: string; size?: number }) {
  const [uri, setUri] = useState(() => irisKept.get(irisKey(format, name)) ?? irisLast.get(format) ?? "");
  useEffect(() => {
    let live = true;
    loadIris(format, name)
      .then((u) => live && setUri(u))
      .catch(() => null);
    return () => {
      live = false;
    };
  }, [format, name]);
  return uri ? <Image source={{ uri }} accessibilityIgnoresInvertColors style={{ width: size, height: size }} /> : <View style={{ width: size, height: size }} />;
}

/* Three cards, the plain one in the middle and showing first (owner,
 * 2026-12-10: "the main sticker be the current main one ... the one on the
 * right can be the one with the iris ... on the left should just be the
 * logos and race day 2"). */
const STYLES = [
  ["logos", "Logos"],
  ["plain", "Plain"],
  ["iris", "Iris"],
] as const;
const FIRST = 1;

/* OPTED IN, and the cards: the site draws them (/api/row100k/raceday2/card),
 * the phone fetches them with the rower's own key; swiped left and right
 * (owner, 2026-12-10: "the shareables should be swipeable"). SHARE on the
 * left opens the share sheet, COPY on the right puts the one showing on the
 * clipboard ("copy button on the right-hand side and share button on the
 * left-hand side"). What a press did shows in the button's own words for
 * two seconds and nowhere else, so nothing on the page moves ("I don't like
 * text jittering"); the card is sized so the page is one screen ("I like
 * single screen pages"). The gym's waiver is on the page DONE goes to. */
function Done({ s, format, onHome }: { s: State; format: Format; onHome: () => void }) {
  const [at, setAt] = useState(FIRST);
  const [pics, setPics] = useState<Record<string, Fetched>>({});
  const [fail, setFail] = useState("");
  const [said, setSaid] = useState<{ copy?: string; share?: string }>({});
  const [busy, setBusy] = useState(false);
  const [w, setW] = useState(0);
  const strip = useRef<ScrollViewInstance>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { height } = useWindowDimensions();
  /* What is left of the screen once the bar, the title, the dots and the
   * buttons are placed. */
  const cardW = Math.round(Math.max(170, Math.min(280, ((height - 470) * 9) / 16)));
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const say = (k: "copy" | "share", v: string) => {
    if (timer.current) clearTimeout(timer.current);
    setSaid({ [k]: v });
    timer.current = setTimeout(() => setSaid({}), 2000);
  };
  const style = STYLES[at][0];
  const nameOf = (v: string) => `race-day-2-${format === "double" ? "doubles" : "singles"}-${v}.png`;
  useEffect(() => {
    let live = true;
    setFail("");
    for (const [v] of STYLES)
      fetchFile(`${API}${PATH}/card?style=${v}&format=${format}`, nameOf(v), 60_000)
        .then((f) => live && setPics((o) => ({ ...o, [v]: f })))
        .catch((e) => live && setFail(errOf(e)));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format]);
  const m = s.mine.find((x) => x.format === format);
  const pic = pics[style];
  const run = async (k: "copy" | "share", fn: () => Promise<string | null>, failed: string) => {
    setBusy(true);
    try {
      const v = await fn();
      if (v) say(k, v);
    } catch {
      say(k, failed);
    }
    setBusy(false);
  };
  return (
    <>
      <Head eye={m && m.wave ? `Wave ${m.wave} · ${m.time}` : `Start times by ${s.race.wavesBy.split(", ")[1]}`} title="Opted in." />
      {/* The strip's own width is a page: it is drawn 22 past each side
          already, so nothing more is added (the cards sat right of centre,
          the second far right, while 44 was). */}
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ marginHorizontal: -22 }}>
        {w ? (
          <ScrollView
            ref={strip}
            horizontal
            pagingEnabled
            contentOffset={{ x: FIRST * w, y: 0 }}
            onLayout={() => strip.current?.scrollTo({ x: at * w, animated: false })}
            showsHorizontalScrollIndicator={false}
            onScroll={(e) => {
              const i = Math.round(e.nativeEvent.contentOffset.x / w);
              if (i !== at && i >= 0 && i < STYLES.length) setAt(i);
            }}
            scrollEventThrottle={32}
          >
            {STYLES.map(([v, l]) => (
              <View key={v} style={{ width: w, alignItems: "center" }}>
                <View style={{ width: cardW, aspectRatio: 9 / 16, borderRadius: 16, borderCurve: "continuous", overflow: "hidden", borderWidth: 1, borderColor: K.line, alignItems: "center", justifyContent: "center" }}>
                  {pics[v] ? <Image source={{ uri: pics[v].uri }} accessibilityLabel={`Race day 2, the ${l.toLowerCase()} card`} resizeMode="contain" style={{ width: "100%", height: "100%" }} /> : fail ? <Text style={[kmono(11), { textAlign: "center", padding: 16 }]}>{fail}</Text> : <ActivityIndicator color={K.ink} />}
                </View>
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 8, marginTop: 14 }}>
        {STYLES.map(([v, l], i) => (
          <Pressable key={v} accessibilityRole="tab" accessibilityLabel={l} accessibilityState={{ selected: at === i }} hitSlop={8} onPress={() => strip.current?.scrollTo({ x: i * w, animated: true })} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: at === i ? K.ink : K.dim }} />
        ))}
      </View>
      <Bottom>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Big
              label={said.share ?? "Share"}
              disabled={!pic || busy}
              onPress={() => void run("share", async () => (pic && (await shareFile(pic, nameOf(style), "image/png", "public.png")) === "download" ? "Saved" : null), "Try again")}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Big
              label={said.copy ?? "Copy"}
              ghost
              disabled={!pic || busy}
              onPress={() =>
                void run(
                  "copy",
                  async () => {
                    if (!pic) return null;
                    await copyImage(pic);
                    return "Copied";
                  },
                  "Can't copy",
                )
              }
            />
          </View>
        </View>
        <Pressable accessibilityRole="button" onPress={onHome} hitSlop={8} style={{ alignItems: "center", padding: 12 }}>
          <Text style={kmono(13, K.ink)}>Done</Text>
        </Pressable>
      </Bottom>
    </>
  );
}

function RacerForm({ p, set, day, setDay, who }: { p: Racer; set: (p: Racer) => void; day: string; setDay: (t: string) => void; who: "you" | "partner" }) {
  const input = { fontFamily: F.sans, fontSize: 18, color: K.ink, borderBottomWidth: 1, borderColor: K.line, paddingTop: 6, paddingBottom: 12 } as const;
  const [picking, setPicking] = useState(false);
  return (
    <View>
      <Text style={[kmono(10), { marginBottom: 8 }]}>{who === "you" ? "Your name" : "Their name"}</Text>
      <TextInput accessibilityLabel={who === "you" ? "Your name" : "Their name"} value={p.name} onChangeText={(t) => set({ ...p, name: t.slice(0, 60) })} placeholder="First and last" placeholderTextColor={K.dim} autoCorrect={false} autoComplete="off" textContentType="none" style={[input, WEB_NO_RING]} />
      <Text style={[kmono(10), { marginTop: 18, marginBottom: 8 }]}>Email</Text>
      <TextInput accessibilityLabel="Email" value={p.email} onChangeText={(t) => set({ ...p, email: t.slice(0, 120) })} placeholder={who === "you" ? "you@example.com" : "For their wave time"} placeholderTextColor={K.dim} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="off" style={[input, WEB_NO_RING]} />
      <Text style={[kmono(10), { marginTop: 18, marginBottom: 8 }]}>Birthday</Text>
      {/* Picked on the month, day and year wheels, not typed. */}
      <Pressable accessibilityRole="button" accessibilityLabel={`Birthday, ${day ? showBirthday(day) : "not set"}`} accessibilityHint="Opens the birthday picker" onPress={() => setPicking(true)} style={({ pressed }) => ({ borderBottomWidth: 1, borderColor: K.line, paddingTop: 6, paddingBottom: 12, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontFamily: F.sans, fontSize: 18, lineHeight: 24, color: day ? K.ink : K.dim }}>{day ? showBirthday(day) : "Month, day, year"}</Text>
      </Pressable>
      {picking ? <BirthdaySheet value={day || null} onChange={(v) => setDay(v ?? "")} onClose={() => setPicking(false)} /> : null}
      <Text style={[kmono(10), { marginTop: 18, marginBottom: 8 }]}>Gender</Text>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {GENDERS.map((g) => (
          <Seg key={g.v} label={g.label} on={p.gender === g.v} onPress={() => set({ ...p, gender: g.v })} grow />
        ))}
      </View>
      <Text style={[kmono(10), { marginTop: 18, marginBottom: 8 }]}>Shirt size</Text>
      {/* XS to 5XL, scrolled sideways (owner: "allow us to scroll past a 3XL"). */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -22 }} contentContainerStyle={{ paddingHorizontal: 22, gap: 6 }}>
        {SHIRTS.map((z) => (
          <Seg key={z} label={z} on={p.shirt === z} onPress={() => set({ ...p, shirt: z })} />
        ))}
      </ScrollView>
    </View>
  );
}

function Seg({ label: l, on, onPress, grow }: { label: string; on: boolean; onPress: () => void; grow?: boolean }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={l} onPress={onPress} style={{ flex: grow ? 1 : undefined, width: grow ? undefined : 58, height: 46, borderRadius: 12, borderCurve: "continuous", borderWidth: 1, borderColor: on ? K.ink : K.line, backgroundColor: on ? K.ink : "transparent", alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: F.bold, fontSize: 15, color: on ? K.bg : K.ink }}>{l}</Text>
    </Pressable>
  );
}

function Head({ eye, title, sub }: { eye: string; title: string; sub?: string }) {
  return (
    <View style={{ paddingTop: 20, paddingBottom: 22 }}>
      <Text style={kmono(12)}>{eye}</Text>
      <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 42, color: K.ink, textTransform: "uppercase", marginTop: 12 }}>{title}</Text>
      {sub ? <Text style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: K.gray, marginTop: 12 }}>{sub}</Text> : null}
    </View>
  );
}

function Bottom({ children }: { children: ReactNode }) {
  return <View style={{ marginTop: "auto", paddingTop: 28, gap: 12 }}>{children}</View>;
}

export function Big({ label: l, onPress, busy, disabled, ghost, compact, half }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; ghost?: boolean; compact?: boolean; half?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }} disabled={disabled || busy} onPress={onPress} style={({ pressed }) => ({ height: compact ? 48 : 60, borderRadius: compact ? 12 : 14, borderCurve: "continuous", backgroundColor: ghost ? "transparent" : K.ink, borderWidth: ghost ? 1 : 0, borderColor: K.ink, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10, opacity: disabled ? 0.4 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      {busy ? <ActivityIndicator color={K.bg} /> : null}
      <Text maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: half ? 14 : compact ? 17 : 19, color: ghost ? K.ink : K.bg, textTransform: "uppercase", letterSpacing: 0.4 }}>{l}</Text>
    </Pressable>
  );
}

export function Ghost({ label: l, onPress, fill, disabled }: { label: string; onPress: () => void; fill?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => ({ height: 40, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1, borderColor: fill ? K.ink : K.line, backgroundColor: fill ? K.ink : "transparent", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Text style={kmono(12, fill ? K.bg : K.ink, 0.12)}>{l}</Text>
    </Pressable>
  );
}

/* The gym's waiver, after the spot is confirmed (owner, 2026-12-10: "maybe
 * we just have a link to sign the waiver at the bottom"); the owner ticks
 * it off in the console. */
export function Waiver({ url, center }: { url: string; center?: boolean }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url).catch(() => null)} hitSlop={8} style={{ alignSelf: center ? "center" : "flex-start", marginTop: center ? 4 : 16, paddingVertical: 10 }}>
      <Text style={[kmono(12, K.ink, 0.12), { lineHeight: 18, textDecorationLine: "underline" }]}>{"Sign the gym's waiver →"}</Text>
    </Pressable>
  );
}

/* The waiver tick, in the console. */
function Tick({ on }: { on: boolean }) {
  return (
    <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: on ? C.accent : C.gray, backgroundColor: on ? C.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
      {on ? <Text style={{ fontFamily: F.black, fontSize: 13, color: C.onAccent, lineHeight: 15 }}>✓</Text> : null}
    </View>
  );
}

/* ---------------------------------------------------------------- console */

type Person = { name: string; email: string; waiver: boolean; best5k: string | null; rowerNumber: number | null; gender: string; shirt: string; birthday: string };
type Line = { id: string; format: Format; slot: number | null; rower: Person; partner: Person | null; note: string; told: boolean; createdAt: number };
type Pool = { format: Format; places: number; lines: Line[] };
type Board = {
  race: { title: string; when: string; year: number; venue: string; hours: string; slots: number };
  waves: (WaveOpen & { lines: Line[] })[];
  pools: Pool[];
  shirts: Record<string, number>;
  withdrawn: (Line & { wave: number })[];
  messages: { id: string; wave: number | null; body: string; pushed: number; emailed: number; at: number }[];
  message: { draft: string; fields: string[] };
  sent?: { people: number; pushed: number; emailed: number; dryRun: boolean };
};
type Preview = { people: number; withEmail: number; withAccount: number; sample: { to: string; subject: string; body: string } };

/* THE CONSOLE NEVER TAKES THE APP DOWN (owner, 2026-12-10: "the race day
 * underneath the developer ... every time I click it, it crashes"). The
 * board is read with every list defaulted, and anything that still throws
 * drawing it is caught here: the page shows what broke, to screenshot, and
 * TRY AGAIN draws it afresh, where a release build would close the app. */

/* THE ROOM'S TV AND THE STREAM'S OVERLAY (owner, 2026-12-15: "I don't want to have the simulate
   button down here ... keep the UI that I'm looking at really similar to the UI that's going to be
   seen in production"): the real pages, opened by their key, no made-up field of their own. With
   Settings › Developer › Simulations › Race day 2, mid-race on, they show that wave. The site gives
   the owner the overlay's address with the key (api/row100k/raceday2/live, `overlay`); the wave is
   left off, so the page takes the wave on the water (or the simulated one). */
async function openScreen(overlay: boolean): Promise<void> {
  try {
    const r = await api<{ overlay?: string }>("/api/row100k/raceday2/live?wave=1");
    if (!r.overlay) return;
    const keyed = r.overlay.replace(/&wave=\d+/, "");
    const path = overlay ? keyed : keyed.replace("overlay=1&", "");
    await WebBrowser.openBrowserAsync(`${SITE}${path}`);
  } catch {
    /* nothing opens */
  }
}

export function RaceDayAdmin() {
  const [tries, setTries] = useState(0);
  /* REMOTE AND THE RACE SCREEN, IN DEVELOPMENT (RaceLive.tsx): the owner's way in. */
  const [dev, setDev] = useState<"race" | "remote" | "room" | null>(null);
  /* Only in the dev app (owner, 2026-12-12: "Only for dev/testing"); the store app keeps the console. */
  const devApp = devFor(useSession().me);
  return (
    <ConsoleCatch key={tries} onRetry={() => setTries((n) => n + 1)}>
      {dev === "race" ? <RaceLive onClose={() => setDev(null)} /> : null}
      {dev === "remote" ? <RemoteSignup onClose={() => setDev(null)} /> : null}
      {dev === "room" ? <RoomErgs onClose={() => setDev(null)} /> : null}
      {/* Wrapped, so none is off the edge (owner, 2026-12-12: "the last one I can see is room ergs"). */}
      {devApp ? (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
        <Small label="Race screen (dev)" onPress={() => setDev("race")} />
        <Small label="Remote sign-up (dev)" onPress={() => setDev("remote")} />
        <Small label="Ergs on this phone (dev)" onPress={() => setDev("room")} />
        <Small label="TV (dev)" onPress={() => void openScreen(false)} />
        <Small label="Stream overlay (dev)" onPress={() => void openScreen(true)} />
      </View>
      ) : null}
      <RaceDayConsole />
    </ConsoleCatch>
  );
}

class ConsoleCatch extends Component<{ onRetry: () => void; children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  componentDidCatch(err: Error) {
    console.warn("Race day console broke:", err);
  }
  render() {
    const { err } = this.state;
    if (!err) return this.props.children;
    return (
      <View style={{ paddingTop: 10 }}>
        <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink }}>The race day console broke</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.gray, marginTop: 6 }}>Screenshot this and send it over.</Text>
        <Text selectable style={{ fontFamily: F.mono, fontSize: 13, color: C.accent, marginTop: 14 }}>{String(err.message || err)}</Text>
        <Text selectable style={{ fontFamily: F.mono, fontSize: 11, color: C.gray, marginTop: 10 }}>{String(err.stack ?? "").slice(0, 1500)}</Text>
        <View style={{ marginTop: 18, alignSelf: "flex-start" }}>
          <Small label="Try again" onPress={this.props.onRetry} />
        </View>
      </View>
    );
  }
}

/* Every list there, whatever the route sent. */
const person = (p: Partial<Person> | null | undefined): Person => ({ name: p?.name ?? "", email: p?.email ?? "", waiver: !!p?.waiver, best5k: p?.best5k ?? null, rowerNumber: typeof p?.rowerNumber === "number" ? p.rowerNumber : null, gender: p?.gender ?? "", shirt: p?.shirt ?? "", birthday: p?.birthday ?? "" });
const lineOf = <X extends Partial<Line>>(l: X): X & Line => ({ ...l, id: String(l.id), format: l.format === "double" ? "double" : "single", slot: l.slot ?? null, rower: person(l.rower), partner: l.partner ? person(l.partner) : null, note: l.note ?? "", told: !!l.told, createdAt: l.createdAt ?? 0 });
function boardOf(raw: Board): Board {
  const r = raw as Partial<Board>;
  return {
    ...raw,
    race: { title: "", when: "", year: 0, venue: "", hours: "", slots: 10, ...(r.race ?? {}) },
    waves: (r.waves ?? []).map((w) => ({ ...w, lines: (w.lines ?? []).map(lineOf) })),
    pools: (r.pools ?? []).map((p) => ({ ...p, lines: (p.lines ?? []).map(lineOf) })),
    shirts: r.shirts ?? {},
    withdrawn: (r.withdrawn ?? []).map(lineOf),
    messages: r.messages ?? [],
    message: { draft: r.message?.draft ?? "", fields: r.message?.fields ?? [] },
  };
}

function RaceDayConsole() {
  const [signup, setSignup] = useState(false);
  const { data, error, reload } = useLoad(() => api<Board>(ADMIN).then(boardOf), [], ADMIN);
  const [b, setB] = useState<Board | null>(data ? boardOf(data) : null);
  const [bad, setBad] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data) setB(boardOf(data));
  }, [data]);
  if (!b) return <Waiting error={error} onRetry={reload} />;

  const act = async (body: Record<string, unknown>): Promise<Board | null> => {
    setBusy(true);
    setBad("");
    try {
      const next = boardOf(await api<Board>(ADMIN, { body }));
      setB(next);
      return next;
    } catch (e) {
      setBad(errOf(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const all = [...b.waves.flatMap((w) => w.lines), ...b.pools.flatMap((p) => p.lines)];
  const total = all.length;
  const people = all.reduce((u, l) => u + (l.partner ? 2 : 1), 0);
  const owed = all.reduce((u, l) => u + (l.rower.waiver ? 0 : 1) + (l.partner && !l.partner.waiver ? 1 : 0), 0);
  const shirts = Object.entries(b.shirts).sort(([a], [z]) => SHIRTS.indexOf(a) - SHIRTS.indexOf(z));

  return (
    <>
      <Text style={mono(11, true, C.accent, 0.14)}>{`${b.race.when}, ${b.race.year}`}</Text>
      <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.soft, marginTop: 6 }}>{`${b.race.venue} · ${b.race.hours}`}</Text>
      <View style={{ flexDirection: "row", marginTop: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line }}>
        <Fig v={String(total)} k="Places" />
        <Fig v={String(people)} k="Rowers" />
        <Fig v={String(owed)} k="Waivers owed" />
      </View>
      {signup ? <RaceDaySignup onClose={() => setSignup(false)} /> : null}
      <Pressable accessibilityRole="link" onPress={() => setSignup(true)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 56, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>Sign-up page</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 3 }}>As a rower sees it. Not linked for rowers yet.</Text>
        </View>
        <Text style={{ fontFamily: F.black, fontSize: 16, color: C.gray }}>→</Text>
      </Pressable>

      {shirts.length ? <Text style={[mono(10, false, C.gray, 0.12), { marginTop: 12 }]}>{`Shirts · ${shirts.map(([z, n]) => `${z === "?" ? "No size" : z} ${n}`).join(" · ")}`}</Text> : null}

      {b.pools.map((p) => (
        <PoolBlock key={p.format} p={p} waves={b.waves.filter((w) => w.format === p.format)} busy={busy} act={act} />
      ))}

      {b.waves.map((w) => (
        <WaveBlock key={w.n} w={w} others={b.waves.filter((x) => x.n !== w.n && x.format === w.format)} busy={busy} act={act} />
      ))}

      {b.withdrawn.length ? (
        <>
          <Eye left="Withdrawn" right={String(b.withdrawn.length)} />
          {b.withdrawn.map((l) => (
            <Gone key={l.id} l={l} busy={busy} act={act} />
          ))}
        </>
      ) : null}

      <SendBox b={b} busy={busy} setBusy={setBusy} setBad={setBad} onSent={setB} />
      {bad ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 12 }]}>{bad}</Text> : null}
    </>
  );
}

function Fig({ v, k }: { v: string; k: string }) {
  return (
    <View style={{ flex: 1, paddingVertical: 12 }}>
      <Text style={{ fontFamily: F.black, fontSize: 26, color: C.ink }}>{v}</Text>
      <Text style={mono(9, false, C.gray, 0.14)}>{k}</Text>
    </View>
  );
}

/* ONE WAVE: its ten ergs, in the owner's order. A line is a single rower,
 * or a pair one above the other with a bracket; the arrows move it an erg
 * up or down (and the whole order is saved, so the numbers are always
 * 1..n with no holes); the ticks are the waivers; the figure on the right
 * is the best 5K. The ergs nobody has are drawn as OPEN, to ten. */
function WaveBlock({ w, others, busy, act }: { w: WaveOpen & { lines: Line[] }; others: WaveOpen[]; busy: boolean; act: (b: Record<string, unknown>) => Promise<unknown> }) {
  const [open, setOpen] = useState<string | null>(null);
  const ids = w.lines.map((l) => l.id);
  const swap = (i: number, j: number) => {
    if (j < 0 || j >= ids.length) return;
    const next = [...ids];
    [next[i], next[j]] = [next[j], next[i]];
    void act({ action: "order", wave: w.n, ids: next });
  };
  const empty = Math.max(0, w.places - w.lines.length);
  return (
    <>
      <Eye left={`Wave ${w.n} · ${w.time} · ${w.format === "double" ? "Doubles" : "Singles"}`} right={`${w.taken} of ${w.places}`} />
      {w.lines.map((l, i) => (
        <View key={l.id} style={{ borderBottomWidth: 1, borderColor: C.line, paddingVertical: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ width: 30, fontFamily: F.black, fontSize: 20, color: l.slot ? C.ink : C.line }}>{String(i + 1)}</Text>
            <View style={{ flex: 1, gap: 6 }}>
              <PersonRow p={l.rower} onWaiver={(on) => void act({ action: "waiver", id: l.id, who: "rower", on })} disabled={busy} />
              {l.partner ? <PersonRow p={l.partner} onWaiver={(on) => void act({ action: "waiver", id: l.id, who: "partner", on })} disabled={busy} /> : null}
              {/* The entry's note, where a racer's own ask is kept ("Asked: wave 3 · ..."; owner
                  2026-12-14: "we just want to make sure that we remember that request"). */}
              {l.note ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray }}>{l.note}</Text> : null}
            </View>
            <View style={{ gap: 4 }}>
              <Arrow label="▲" a11y="Up an erg" disabled={busy || i === 0} onPress={() => swap(i, i - 1)} />
              <Arrow label="▼" a11y="Down an erg" disabled={busy || i === w.lines.length - 1} onPress={() => swap(i, i + 1)} />
            </View>
          </View>
          <Pressable onPress={() => setOpen(open === l.id ? null : l.id)} hitSlop={6} style={{ marginLeft: 40, marginTop: 6 }}>
            <Text style={mono(9, false, C.gray, 0.12)}>{`${l.told ? "Told · " : ""}${open === l.id ? "Less" : "More"}`}</Text>
          </Pressable>
          {open === l.id ? (
            <View style={{ marginLeft: 40, marginTop: 8, flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {others.map((o) => (
                <Small key={o.n} label={`To wave ${o.n}`} disabled={busy || o.taken >= o.places} onPress={() => void act({ action: "move", id: l.id, wave: o.n })} />
              ))}
              <Small label="No wave yet" disabled={busy} onPress={() => void act({ action: "move", id: l.id, wave: 0 })} />
              <Small label="Take out" disabled={busy} onPress={() => void act({ action: "withdraw", id: l.id })} />
            </View>
          ) : null}
        </View>
      ))}
      {Array.from({ length: empty }, (_, k) => (
        <View key={`open${k}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40, borderBottomWidth: 1, borderColor: C.line }}>
          <Text style={{ width: 30, fontFamily: F.black, fontSize: 20, color: C.line }}>{String(w.lines.length + k + 1)}</Text>
          <Text style={mono(10, false, C.gray, 0.14)}>Open</Text>
        </View>
      ))}
    </>
  );
}

/* NO WAVE YET: a kind's entries as they signed up. PLAN sets the waves of
 * the whole kind at once (the site's planWaves: as few waves as hold the
 * field, then women and men dealt evenly across them), on a second press,
 * since it moves people already placed; or put one in a wave by hand. */
function PoolBlock({ p, waves, busy, act }: { p: Pool; waves: WaveOpen[]; busy: boolean; act: (b: Record<string, unknown>) => Promise<unknown> }) {
  const [sure, setSure] = useState(false);
  const placed = waves.reduce((t, w) => t + w.taken, 0);
  const field = p.lines.length + placed;
  const kind = p.format === "double" ? "Doubles" : "Singles";
  const women = p.lines.filter((l) => l.rower.gender === "F").length;
  if (!field) return null;
  return (
    <>
      <Eye left={`${kind} · no wave yet`} right={`${p.lines.length} · ${field} of ${p.places} in`} />
      {p.format === "single" && p.lines.length ? <Text style={[mono(10, false, C.gray, 0.12), { marginBottom: 6 }]}>{`${women} women · ${p.lines.length - women} men`}</Text> : null}
      {p.lines.map((l) => (
        <View key={l.id} style={{ borderBottomWidth: 1, borderColor: C.line, paddingVertical: 10, gap: 8 }}>
          <PersonRow p={l.rower} onWaiver={(on) => void act({ action: "waiver", id: l.id, who: "rower", on })} disabled={busy} />
          {l.partner ? <PersonRow p={l.partner} onWaiver={(on) => void act({ action: "waiver", id: l.id, who: "partner", on })} disabled={busy} /> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginLeft: 32 }}>
            {waves.map((w) => (
              <Small key={w.n} label={`To wave ${w.n}`} disabled={busy || w.taken >= w.places} onPress={() => void act({ action: "move", id: l.id, wave: w.n })} />
            ))}
          </View>
        </View>
      ))}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 }}>
        {sure ? (
          <>
            <Small label="Not yet" onPress={() => setSure(false)} />
            <Small
              label={busy ? "Planning" : `Set ${kind.toLowerCase()} waves`}
              fill
              disabled={busy}
              onPress={() => void act({ action: "plan", format: p.format, confirm: true }).then(() => setSure(false))}
            />
          </>
        ) : (
          <Small label={`Plan ${kind.toLowerCase()} waves`} disabled={busy} onPress={() => setSure(true)} />
        )}
      </View>
      {sure ? <Text style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 8 }}>{`Every ${kind.toLowerCase()} entry is placed afresh, ${p.format === "single" ? "women and men spread evenly, " : ""}in as few waves as hold them. Nobody is told until you send.`}</Text> : null}
    </>
  );
}

/* A WITHDRAWN ENTRY: PUT BACK, or DELETE for good (owner, 2026-12-11: "let me delete people from
 * the withdrawn section of race day 2"). Delete asks once more on the button itself. */
function Gone({ l, busy, act }: { l: Line & { wave: number }; busy: boolean; act: (b: Record<string, unknown>) => Promise<unknown> }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line, gap: 10 }}>
      <Text style={{ flex: 1, fontFamily: F.sans, fontSize: 15, color: C.gray }}>{`${l.rower.name}${l.partner ? ` & ${l.partner.name}` : ""}${l.wave ? ` · wave ${l.wave}` : ""}`}</Text>
      <Small label="Put back" disabled={busy} onPress={() => void act({ action: "restore", id: l.id })} />
      <Small label={sure ? "Sure? Delete" : "Delete"} disabled={busy} onPress={() => (sure ? void act({ action: "delete", id: l.id, confirm: true }).then(() => setSure(false)) : setSure(true))} />
    </View>
  );
}

function PersonRow({ p, onWaiver, disabled }: { p: Person; onWaiver: (on: boolean) => void; disabled: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={`Waiver, ${p.name}`} accessibilityState={{ checked: p.waiver, disabled }} disabled={disabled} onPress={() => onWaiver(!p.waiver)} hitSlop={8}>
        <Tick on={p.waiver} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>
          {p.name}
          {p.rowerNumber !== null ? <Text style={{ fontFamily: F.sans, color: C.gray }}>{`  ${String(p.rowerNumber).padStart(3, "0")}`}</Text> : null}
        </Text>
        {p.email || p.shirt ? <Text numberOfLines={1} style={{ fontFamily: F.sans, fontSize: 12, color: C.gray }}>{[p.gender === "F" ? "W" : p.gender === "M" ? "M" : "", p.shirt, p.email].filter(Boolean).join(" · ")}</Text> : null}
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={{ fontFamily: F.black, fontSize: 15, color: p.best5k ? C.ink : C.line }}>{p.best5k ?? "—"}</Text>
        <Text style={mono(8, false, C.gray, 0.12)}>5K</Text>
      </View>
    </View>
  );
}

function Arrow({ label: l, a11y, onPress, disabled }: { label: string; a11y: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled} onPress={onPress} hitSlop={4} style={({ pressed }) => ({ width: 32, height: 28, borderWidth: 1, borderColor: C.line, borderRadius: 6, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.3 : pressed ? 0.6 : 1 })}>
      <Text style={{ fontSize: 11, color: C.ink }}>{l}</Text>
    </Pressable>
  );
}

/* THE MESSAGE (owner, 2026-12-09: "the ability to send out"). Written
 * here, words in braces filled in per rower ({name}, {wave}, {time},
 * {arrive}, {format}, {erg}); to every wave or one. PREVIEW shows how it
 * reads for the first rower and to how many it goes; only then does SEND
 * TO N appear, and that second press is what sends — a push to each phone
 * with the app, and the email to every address. Rowers outside the app get
 * mail from this, so it never goes on one press. */
function SendBox({ b, busy, setBusy, setBad, onSent }: { b: Board; busy: boolean; setBusy: (v: boolean) => void; setBad: (v: string) => void; onSent: (b: Board) => void }) {
  const [text, setText] = useState(b.message.draft);
  const [wave, setWave] = useState<number | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [done, setDone] = useState("");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setBad("");
    try {
      await fn();
    } catch (e) {
      setBad(errOf(e));
    } finally {
      setBusy(false);
    }
  };
  const change = (f: () => void) => {
    f();
    setPreview(null);
    setDone("");
  };
  const chips: ReactNode[] = [null, ...b.waves.map((w) => w.n)].map((n) => (
    <Small key={String(n)} label={n === null ? "Every wave" : `Wave ${n}`} fill={wave === n} onPress={() => change(() => setWave(n))} />
  ));
  return (
    <>
      <Eye left="Send to the field" right="Push and email" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{chips}</View>
      {label(`The message · ${b.message.fields.join(" ")}`)}
      <TextInput accessibilityLabel="The message" value={text} onChangeText={(t) => change(() => setText(t.slice(0, 600)))} multiline maxLength={600} style={[field(), { minHeight: 110, textAlignVertical: "top" }, WEB_NO_RING]} />
      {preview ? (
        <View style={{ marginTop: 16, backgroundColor: C.tint, borderRadius: 10, borderCurve: "continuous", padding: 14 }}>
          <Text style={mono(10, true, C.gray, 0.12)}>{`To ${preview.sample.to} · ${preview.sample.subject}`}</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.ink, marginTop: 8 }}>{preview.sample.body}</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 10 }}>
            {`${preview.people} people: ${preview.withEmail} by email, a push to any of ${preview.withAccount} with an account and the app.`}
          </Text>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
        {preview ? (
          <>
            <Small label="Change" onPress={() => setPreview(null)} />
            <Small
              label={busy ? "Sending" : `Send to ${preview.people}`}
              fill
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  const next = boardOf(await api<Board>(ADMIN, { body: { action: "send", text, wave, people: preview.people, confirm: true } }));
                  onSent(next);
                  setPreview(null);
                  const s = next.sent;
                  setDone(s ? `${s.dryRun ? "Not sent (not production): would have been " : "Sent: "}${s.pushed} pushes, ${s.emailed} emails, ${s.people} people.` : "Sent.");
                })
              }
            />
          </>
        ) : (
          <Small
            label="Preview"
            disabled={busy}
            onPress={() =>
              void run(async () => {
                const r = await api<{ preview: Preview }>(ADMIN, { body: { action: "preview", text, wave } });
                setPreview(r.preview);
              })
            }
          />
        )}
      </View>
      {done ? <Text style={[mono(11, false, C.good, 0.1), { marginTop: 12 }]}>{done}</Text> : null}
      {b.messages.length ? (
        <>
          <Eye left="Sent" style={{ marginTop: 30 }} />
          {b.messages.map((m) => (
            <View key={m.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
              <Text style={mono(9, false, C.gray, 0.12)}>{`${new Date(m.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · ${m.wave ? `wave ${m.wave}` : "every wave"} · ${m.pushed} pushes · ${m.emailed} emails`}</Text>
              <Text numberOfLines={3} style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 19, color: C.ink, marginTop: 4 }}>{m.body}</Text>
            </View>
          ))}
        </>
      ) : null}
    </>
  );
}
