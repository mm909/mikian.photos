/* THE OPENING (owner, 2026-11-23: "add a small splash screen for row, it
 * should prob have the ROW title and count up to the total number of
 * meters rowed"). Once a launch: the mark, and under it every meter anybody
 * has logged (the stats tab's number, api/row100k/app/total) rolling up
 * from nothing, then the whole of it fades and the app is there under it.
 *
 * The app is drawn and reading ahead the whole time, so the opening costs
 * no wait of its own. The last total this phone saw is kept, so the count
 * starts at once; a fresher one that lands while it runs is where it ends.
 * With no total at all (first launch with no network) it is the mark alone.
 * A tap anywhere lets it go at once. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Text, View } from "react-native";
import { api } from "./api";
import { BUILD } from "./build";
import { Logo, LOGO_ASPECT } from "./logo";
import { C, F } from "./theme";

const KEEP = "row.splash.total";
const HOLD_MS = 380;
const FADE_MS = 280;
/* How long to wait for a total when this phone has none kept. */
const WAIT_MS = 700;

/* THE LOGO, NOT THE WORD (owner, 2026-11-28: "23% is what we're going to go
 * with"; "the splash screen, instead of having ROW on it, it can just have
 * the icon and then the number of meters going up. I don't think I want to
 * say ROW on it"). The force curve draws itself in from the catch to the
 * finish, left to right, as the round-6 splash did, and the count runs
 * with it. Until then the word rolled in letter by letter (11-23).
 *
 * Nothing else is written on it: the foot line, FOR YOURSELF AND OTHERS and
 * the version stamp (11-23), came off with the word. The stamp is still in
 * Settings, under About. */
const LOGO_W = 150;
/* The line and the count share it, so it is the old draw and count in one. */
const DRAW_MS = 1600;
const DRAW_EASE = Easing.bezier(0.55, 0, 0.25, 1);

const VERSION = (() => {
  try {
    return Constants.expoConfig?.version ?? "";
  } catch {
    return "";
  }
})();
/* THE VERSION IS MADE OF METERS (owner, 2026-11-24: "the first version in
 * our counter the actual version number, like that we control ... Second
 * is the millions number for the rower ... Then after that, it's the
 * hundred thousands and beyond place"). MAJOR is ours; then every meter
 * anybody had logged, in millions, then the meters under the million:
 * 8,066,757 m reads V1.8.66757.
 *
 * A SNAPSHOT, NOT LIVE (owner, 2026-11-24: "Show only the meters version
 * from the start ... It is a snapshot of the all-time meters taken when an
 * update is published, so it only changes when an update ships ... If two
 * updates go out at the same meters, add letters at the end: A, B, C"):
 * the meters are the stamp baked into this bundle (src/build.ts, written by
 * scripts/stamp-version.mjs as the update is published), shown from the
 * first frame. The store's own number (app.json) is apart from it: the
 * updates a phone takes are keyed to that one. */
const MAJOR = 1;
export function metersVersion(total: number): string {
  const t = Math.max(0, Math.floor(total));
  return `${MAJOR}.${Math.floor(t / 1_000_000)}.${t % 1_000_000}`;
}
/* The stamp as the splash prints it, V and all; Settings' ABOUT shows it too. */
export const STAMP = `V${BUILD.meters > 0 ? `${metersVersion(BUILD.meters)}${BUILD.letter}` : VERSION}`;

/* THE METERS ARE THERE FROM THE START (owner, 2026-11-29: "we don't want
 * the meters to pop in. We want the meters to be there and just start
 * counting up while the wave is being drawn"). The zeros and the M stand
 * under the mark from the first frame the mark does, and the count rides
 * the same 0 → 1 the line is drawn on: half the line, half the meters.
 * Until then (11-23) the zeros sprang up once the line had landed and the
 * count ran after it. */

/* EVERY PLACE IS THERE FROM THE START, AND ONE MORE (owner, 2026-11-23:
 * "Always add a 0 in front of the digits that we end with ... Even when
 * we're counting and it only has the 100,000s place and doesn't have the
 * million yet, those ... million places should be 00"). The count wears as
 * many digits as the total, plus a leading 0, the whole way up, so it rolls
 * like a meter: 13,303,326 counts 000,000,000 → 013,303,326. */
export function zeroed(n: number, total: number): string {
  const width = String(Math.max(0, Math.round(total))).length + 1;
  return String(Math.max(0, n)).padStart(width, "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/* THE LEADING ZEROS, FADED (owner, 2026-12-01: "that front 0, I think it should be a little
 * opaque ... because it's not filled in yet"): the places not reached yet, and their commas, at
 * a third, then the figure. */
export function Zeroed({ n, total, color }: { n: number; total: number; color: string }) {
  const s = zeroed(n, total);
  const lead = s.match(/^[0,]*(?=\d)/)?.[0] ?? "";
  return (
    <>
      <Text style={{ color, opacity: 0.3 }}>{lead}</Text>
      <Text style={{ color }}>{s.slice(lead.length)}</Text>
    </>
  );
}

/* EVERY METER, ZEROS FIRST, ROLLING UP (owner, 2026-12-01, of the signed-out profile: "on this
 * page, let's have our meters counting up"): the kept total at once (or a million's worth of
 * zeros), from 0 to it over 1.8 s, eased. */
export function MetersUp({ size = 34 }: { size?: number }) {
  const total = useAllTimeMeters();
  const [n, setN] = useState(0);
  const t0 = useRef(0);
  useEffect(() => {
    if (!(total > 0)) return;
    t0.current = Date.now();
    const id = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0.current) / 1800);
      setN(Math.floor(total * (1 - Math.pow(1 - k, 3))));
      if (k >= 1) clearInterval(id);
    }, 33);
    return () => clearInterval(id);
  }, [total]);
  return (
    <View style={{ alignItems: "center" }}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: size, lineHeight: size * 1.15, color: C.accent, fontVariant: ["tabular-nums"] }}>
        <Zeroed n={n} total={Math.max(total, 1_000_000)} color={C.accent} />
      </Text>
      <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2, color: C.ink, marginTop: 4 }}>METERS ROWED</Text>
    </View>
  );
}

/* THE SPLASH'S OPENING, ANYWHERE (owner, 2026-12-01, of the first touch: "that animation and
 * count up should just be the same as our splash screen ... let's have that like the logo draw
 * itself, the meters count up, just the same as our splash screen ... when I hit next to go to the
 * login page, let's draw the logo"). The mark draws itself in over DRAW_MS and, with `count`, every
 * meter rolls up on the same 0 → 1, zeros first, its M in the blue: the opening as Splash has it,
 * without the fade. It starts on the kept total, or after WAIT_MS with none. */
/* NOT TWICE IN A ROW (owner, 2026-12-09, of a first open on an Android phone: "we see the splash
 * screen twice. So the numbers count up and the little animation plays, and then ... it plays
 * again, and it has the next button ... it doesn't look good that it runs twice and it goes from
 * like no button to a button"). The first touch's first screen is the splash's picture; opened
 * under the splash as it goes, it is there already drawn, the count already at the total, and the
 * splash fades onto it. Opened any other time (a replay, the sign-in's mark), it draws itself. */
export function DrawnMark({ count = true }: { count?: boolean }) {
  const total = useAllTimeMeters();
  const [settled] = useState(() => count && splashJustPlayed());
  const draw = useRef(new Animated.Value(settled ? 1 : 0)).current;
  const target = useRef(settled ? splashTotal : 0);
  const [meters, setMeters] = useState(settled ? splashTotal : 0);
  const started = useRef(settled);
  const p = useRef(settled ? 1 : 0);
  target.current = Math.max(target.current, total);
  useEffect(() => {
    const sub = draw.addListener(({ value }) => {
      p.current = value;
      setMeters(Math.round(target.current * value));
    });
    const go = () => {
      if (started.current) return;
      started.current = true;
      Animated.timing(draw, { toValue: 1, duration: DRAW_MS, easing: DRAW_EASE, useNativeDriver: false }).start(() => setMeters(target.current));
    };
    const wait = setTimeout(go, WAIT_MS);
    if (target.current > 0) go();
    return () => {
      clearTimeout(wait);
      draw.removeListener(sub);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (total > 0 && !started.current) {
      started.current = true;
      Animated.timing(draw, { toValue: 1, duration: DRAW_MS, easing: DRAW_EASE, useNativeDriver: false }).start(() => setMeters(target.current));
    } else if (p.current >= 1) setMeters(target.current);
  }, [total, draw]);
  return (
    <View style={{ alignItems: "center" }}>
      <View accessibilityRole="header" accessibilityLabel="Row" style={{ height: LOGO_W * LOGO_ASPECT }}>
        <Logo size={LOGO_W} color={C.accent} draw={draw} />
      </View>
      {count ? (
        <View style={{ height: 64, alignItems: "center", justifyContent: "flex-start", marginTop: 14 }}>
          <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 36, color: C.ink, fontVariant: ["tabular-nums"] }}>
            <Zeroed n={meters} total={Math.max(target.current, 1_000_000)} color={C.ink} />
            <Text style={{ color: C.accent }}> M</Text>
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/* THE SAME TOTAL, FOR THE SIGN-IN PAGE (owner, 2026-11-24: "login page
 * should probably have the same preview as our splash screen"): the last
 * total this phone kept, at once, then the fresh one when it lands. 0 when
 * there is none (no network on a first launch). */
export function useAllTimeMeters(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(KEEP)
      .then((kept) => {
        const k = Number(kept);
        if (live && k > 0) setN((c) => c || k);
      })
      .catch(() => null);
    api<{ meters: number }>("/api/row100k/app/total").then(
      (r) => {
        if (!live || !(r.meters > 0)) return;
        setN(r.meters);
        AsyncStorage.setItem(KEEP, String(r.meters)).catch(() => null);
      },
      () => null,
    );
    return () => {
      live = false;
    };
  }, []);
  return n;
}

/* Once per launch: a change of look mounts the app afresh, not the opening. */
let shown = false;

/* Whether the splash is up, or went a moment ago, and the total it counted to (DrawnMark). */
let splashOn = false;
let splashEndAt = 0;
let splashTotal = 0;
function splashJustPlayed(): boolean {
  return splashOn || (splashEndAt > 0 && Date.now() - splashEndAt < 1500);
}

/* THE SPLASH WAITS FOR THE FIRST TOUCH TO BE DECIDED (owner, 2026-12-09: the splash, then the
 * first touch's own opening over again). The shell holds it while it reads whether this phone
 * still owes the first touch, so the first touch is under the splash when it fades, not laid over
 * the app after it. However long the reading takes, the splash goes by HOLD_CAP_MS. */
const HOLD_CAP_MS = 6000;
const holds = new Set<object>();
let whenClear: (() => void) | null = null;
export function holdSplash(): () => void {
  const k = {};
  holds.add(k);
  return () => {
    if (!holds.delete(k) || holds.size || !whenClear) return;
    const f = whenClear;
    whenClear = null;
    f();
  };
}

/* WHAT PLAYS AS THE APP OPENS waits for the opening to go (mark.tsx
 * RowLockupIn, the feed's ROW drawn in): run `f` once the splash has faded,
 * or at once if it is gone or never came. Returns a way to call it off. */
let splashDone = false;
const afterSplashWaiting = new Set<() => void>();
function splashGone() {
  splashDone = true;
  const fs = [...afterSplashWaiting];
  afterSplashWaiting.clear();
  fs.forEach((f) => f());
}
export function afterSplash(f: () => void): () => void {
  if (splashDone) {
    f();
    return () => undefined;
  }
  afterSplashWaiting.add(f);
  return () => {
    afterSplashWaiting.delete(f);
  };
}

export function Splash() {
  const [on, setOn] = useState(() => {
    if (shown) return false;
    /* In a browser in development, a page opened at a test address (?demo=,
       ?row=) goes straight to it. */
    if (Platform.OS === "web" && typeof window !== "undefined" && window.location.search.length > 1) return false;
    return true;
  });
  useEffect(() => {
    if (!on) splashGone();
  }, [on]);
  const [meters, setMeters] = useState(0);
  /* The opening waits only on the kept total (a read off the phone) before
     the line and the count set off together. */
  const [ready, setReady] = useState(false);
  const [known, setKnown] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  const draw = useRef(new Animated.Value(0)).current;
  const target = useRef(0);
  const gone = useRef(false);

  const leave = (force = false) => {
    if (gone.current) return;
    if (holds.size && !force) {
      whenClear = () => leave();
      return;
    }
    gone.current = true;
    Animated.timing(fade, { toValue: 0, duration: FADE_MS, easing: Easing.in(Easing.quad), useNativeDriver: Platform.OS !== "web" }).start(() => {
      splashOn = false;
      splashEndAt = Date.now();
      setOn(false);
    });
  };

  useEffect(() => {
    if (!on) return;
    shown = true;
    splashOn = true;
    const hardCap = setTimeout(() => leave(true), HOLD_CAP_MS);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let wait: ReturnType<typeof setTimeout> | undefined;
    let started = false;
    let still = false;
    let p = 0;
    /* The count is read off the line, so a fresher total landing mid-draw
       only moves where it ends. */
    const sub = draw.addListener(({ value }) => {
      p = value;
      splashTotal = target.current;
      setMeters(Math.round(target.current * value));
    });

    const start = () => {
      if (started || gone.current) return;
      started = true;
      if (wait) clearTimeout(wait);
      setKnown(target.current > 0);
      setReady(true);
      if (still) {
        draw.setValue(1);
        setMeters(target.current);
        timer = setTimeout(leave, HOLD_MS + 400);
        return;
      }
      /* A dash offset is not a style the native driver carries. */
      Animated.timing(draw, { toValue: 1, duration: DRAW_MS, easing: DRAW_EASE, useNativeDriver: false }).start(() => {
        setMeters(target.current);
        timer = setTimeout(leave, HOLD_MS);
      });
    };

    api<{ meters: number }>("/api/row100k/app/total").then(
      (r) => {
        if (!(r.meters > 0)) return;
        /* A fresher total is where the count ends, if it is still counting. */
        if (r.meters > target.current) {
          target.current = r.meters;
          if (started) setMeters(Math.round(r.meters * p));
        }
        AsyncStorage.setItem(KEEP, String(r.meters)).catch(() => null);
        start();
      },
      () => null,
    );

    Promise.all([
      AccessibilityInfo.isReduceMotionEnabled().then((v) => v, () => false),
      AsyncStorage.getItem(KEEP).catch(() => null),
    ]).then(([v, kept]) => {
      still = v;
      const n = Number(kept);
      if (n > 0 && !target.current) target.current = n;
      if (target.current) start();
      /* No total kept on this phone: the fresh one gets a moment, then the mark goes alone. */
      else wait = setTimeout(start, WAIT_MS);
    });
    /* However it goes, the app is never held behind the opening for long. */
    const cap = setTimeout(leave, WAIT_MS + DRAW_MS + HOLD_MS + 800);

    return () => {
      draw.removeListener(sub);
      if (timer) clearTimeout(timer);
      if (wait) clearTimeout(wait);
      clearTimeout(cap);
      clearTimeout(hardCap);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!on) return null;
  return (
    <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, zIndex: 1000, elevation: 1000, backgroundColor: C.paper, opacity: fade }}>
      {/* NO TAP TO OPEN (owner, 2026-11-30: "If i tap while the app is
          loading I start seeing the screen, i dont want that"): the opening
          takes every touch and runs its course. */}
      <View accessibilityLabel="Row" onStartShouldSetResponder={() => true} style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 40 }}>
        <View accessibilityRole="header" accessibilityLabel="Row" style={{ height: LOGO_W * LOGO_ASPECT }}>
          <Logo size={LOGO_W} color={C.accent} draw={draw} />
        </View>
        <View style={{ height: 64, alignItems: "center", justifyContent: "flex-start", marginTop: 14 }}>
          {ready && known ? (
            <Text style={{ fontFamily: F.black, fontSize: 30, lineHeight: 36, color: C.ink, fontVariant: ["tabular-nums"] }}>
              {/* the leading zeros faded, as the first touch's opening has them, so the one hands
                  over to the other without a change (owner, 2026-12-09) */}
              <Zeroed n={meters} total={Math.max(target.current, 1_000_000)} color={C.ink} />
              <Text style={{ color: C.accent }}> M</Text>
            </Text>
          ) : null}
          {/* No METERS ROWED under it (owner, 2026-11-26: "Take meters
              rowed out of the splash"). */}
        </View>
        {/* THE FOOT LINE, without the version (owner, 2026-11-28: "I still
            want for yourself and others down at the bottom, but we don't
            need the version number"). */}
        <Text style={{ position: "absolute", left: 16, right: 16, bottom: 28, textAlign: "center", fontFamily: F.mono, fontSize: 10, letterSpacing: 1.2, color: C.gray }}>FOR YOURSELF AND OTHERS</Text>
      </View>
    </Animated.View>
  );
}
