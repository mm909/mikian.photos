import { Archivo_400Regular, Archivo_600SemiBold, Archivo_700Bold } from "@expo-google-fonts/archivo";
import { armConcept2 } from "./src/concept2";
import { ArchivoBlack_400Regular } from "@expo-google-fonts/archivo-black";
import { SpaceMono_400Regular, SpaceMono_700Bold } from "@expo-google-fonts/space-mono";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, PanResponder, Platform, Pressable, SafeAreaView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { ME_PATH, api, warm } from "./src/api";
import { useLiveRaceFeed } from "./src/erg/liveRace";
import { useRaceDayFeed } from "./src/erg/raceDayLive";
import * as Updates from "expo-updates";
import { RaceDayEvent } from "./src/screens/RaceDayEvent";
import { setRaceDayDoor } from "./src/live/raceDayDoor";
import { devFor, useArcadeOn } from "./src/arcade/gate";
import { EventsScreen, PastEvents, monthName, type EventKey } from "./src/screens/Events";
import { PastIcon, RaceHistory } from "./src/screens/RaceCards"; /* 12-15 events3: race history, Past in the bell's place */
import { setPast, useMonthLook, usePast, useSide } from "./src/screens/eventsLook";
import { monthTop } from "./src/screens/MonthLooks";
import { racesBack, StartButton, useRacesHead } from "./src/screens/Races"; /* 12-16b: the app's ← closes the races page first; 12-16c: its head reads RACES, START at the right */
import { EventRace } from "./src/screens/EventRace";
import { RaceDay1Results } from "./src/screens/RaceDay1";
import { useLiveBeat } from "./src/live/watch";
import { WatchScreen } from "./src/screens/Watch";
import { useClub, useClubFeed, useClubWarmFeed } from "./src/club";
import { ClubCountdown, RowClubScreen } from "./src/screens/RowClub";
import { useErg } from "./src/erg/useErg";
import { BackIcon, BellIcon, CheckIcon, DotsIcon, FeedIcon, MenuIcon, PlusIcon, ProfileIcon, QuestionIcon, RowTabIcon, SearchIcon, StatsIcon, VerifiedIcon } from "./src/icons";
import { useHeadCheck } from "./src/headCheck";
import { BadgeSlot, MARKS_STILL, Mark, RowLockupIn, type MarkKind } from "./src/mark";
import { LookCtx, loadLook, saveLook } from "./src/look";
import { BoardScreen, loadBoardMonths, monthMark, pickBoardMonth, useBoardMonth } from "./src/screens/Board";
import { M2dFaqPage, M2dScreen, m2dTop } from "./src/screens/M2D";
import { BackyardRowScreen, backyardRowTop } from "./src/screens/BackyardRow";
import { ShareModal, type ShareMenuProps } from "./src/screens/ShareMenu";
import { FeedScreen } from "./src/screens/Feed";
import { BestsScreen, ProfileScreen } from "./src/screens/Profile";
import { DragFactorScreen, TelemetryLogScreen } from "./src/screens/profileCards";
import { DemoPage, ErgPage, RowPage, type Fresh } from "./src/screens/RowPage";
import { replayOf } from "./src/erg/replay";
import { localToday } from "./src/pacific";
import type { TelemetryDoc } from "./src/pm5/session";
import { RowScreen, type Faked, type Logged } from "./src/screens/RowScreen";
import { LogLayer } from "./src/logSwipe";
import { SettingsScreen, type SettingsPage } from "./src/screens/Settings";
import { WikiScreen } from "./src/screens/Wiki";
import { Intro, introDone } from "./src/screens/Intro";
import { Join, SignIn } from "./src/screens/Account";
import { SetupSheet, isSetUp, setNewRowerDemo } from "./src/screens/ProfileSetup";
import { LockerScreen } from "./src/screens/Locker";
import { NewsScreen, PeopleScreen, SearchScreen, type PeopleList } from "./src/screens/Social";
import { StoriesScreen, StoryScreen, type StoryId } from "./src/screens/Stories";
import { MetricScreen, type MetricId } from "./src/screens/Field";
import type { RowMeasure } from "./src/pm5/craft";
import { RankingsScreen, StatsScreen } from "./src/screens/Stats";
import { SessionProvider, useSession } from "./src/session";
import { loadRows, saveDoc, saveRows, type Row } from "./src/store";
import { C, F, fmtClock, fmtInt, isDark, setLook } from "./src/theme";
import { onPushTap, registerPush } from "./src/push";
import { forgetStickers } from "./src/stickers";
import { Avatar, ScrollTell, ScrollTop, TelemetryMark, freeTouches, modals, scrub, setSideDrag } from "./src/ui";
import { buzz } from "./src/buzz";
import { monitorShown } from "./src/orient";
import { pressPm5Badge, useSettingUp } from "./src/settingUp";
import { TelemetryBadge } from "./src/screens/TelemetryBadge"; /* 12-17: a PM5 on, no row yet: the head and the bar stay */
import { colW } from "./src/layout";
import { setFoot, setInsets, useBleed, useFoot, useInsets } from "./src/bleed";
import { Splash, holdSplash } from "./src/splash";
import { TelemetryHost } from "./src/arcade/TelemetryScreen";
import { Playtest } from "./src/crawler/Playtest";
import { loadTuning } from "./src/crawler/tuning";
import { onToLog } from "./src/toLog";
import { BarRoom, RaceBar } from "./src/live/RaceBar"; /* 12-16b room */
import { BackyardBar, BackyardRoot } from "./src/screens/Backyard"; /* 12-17, ROW Dev's */
import { PlusMenu } from "./src/screens/PlusMenu"; /* 12-17, ROW Dev's */

/* Android pads the app clear of its own bars (src/insets.tsx); required here
   and only on Android, so an iPhone build without the module never loads it. */
const Insets: ComponentType<{ color: string; children: ReactNode }> | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Platform.OS === "android" ? require("./src/insets").default : null;
function Padded({ children }: { children: ReactNode }) {
  return Insets ? <Insets color={C.paper}>{children}</Insets> : <>{children}</>;
}

/* ROW, THE APP.
 *
 * THE SHAPE (owner, 2026-11-21: "I really like how Instagram's app is set
 * up ... the top bar could look kind of like Instagram, where it's plus on
 * the left, top left, and then a row in the middle, and then notifications
 * on the right. Search at the bottom. We do icons instead of the words").
 *
 *   TOP     +  (log a row)  ·  ROW  ·  the bell
 *   BOTTOM  feed · search · board · stats · profile, white glyphs on a
 *           dark rounded bar, a rounded blue highlight sliding under the
 *           one that is open ("I really want to just copy this Instagram
 *           nav bar ... white on black icons, rounded bars at the bottom, a
 *           highlight that follows each of the buttons").
 *
 * THE MARK IN THE MIDDLE ROLLS OVER into what the screen is about ("ROW
 * turns into 001 ... I think that is one of the coolest transitions ... how
 * can we make that a thing in other places?"): a rower's number on a
 * profile and on a row's page, LOG on the log screen, every meter anybody
 * has rowed on the stats tab.
 *
 * WHAT IS OPENED OVER A TAB (a rower, a row, a list of people, the
 * notifications, the settings) SLIDES IN from the right and goes back with
 * a swipe from the left edge ("it should swing in from the right ... I
 * obviously want to swipe to go back a page"). Everything under it stays
 * where it was, mounted, so going back is instant and nothing reads again.
 *
 * Every screen reads the site (src/api.ts): the same routes, the same
 * numbers, the same rules about who is hidden; and what has been read once
 * is drawn at once the next time. The one thing that lives on the phone is
 * the row in progress (erg/useErg.ts), held above the screens so leaving
 * the monitor for the feed does not end it. */

type Tab = "feed" | "search" | "board" | "stats" | "profile";
/* Race day 2's plus look: 6 PM Pacific the evening before (January 29) to 11 PM on the night. */
const RD2_LOOK_FROM = Date.UTC(2027, 0, 30, 2, 0, 0);
const RD2_LOOK_TO = Date.UTC(2027, 0, 31, 7, 0, 0);
const TABS: { id: Tab; label: string; Icon: ComponentType<{ color?: string; size?: number }> }[] = [
  { id: "feed", label: "Feed", Icon: FeedIcon },
  { id: "search", label: "Search", Icon: SearchIcon },
  /* M2D, where the 100K board stood (owner, 2026-11-25: "Let's take over
   * that middle tab that's usually the 100K ... M2D is what we'll call
   * it"): the Concept2 Holiday Challenge in dollars (screens/M2D.tsx). The
   * monthly boards are still the title's menu on this tab. */
  /* Its glyph in the bar is our own mark, not the gift (owner, 2026-11-29;
   * icons.tsx RowTabIcon); the profile's M2D tab keeps the gift box. */
  /* The events tab since 2026-12-15 (screens/Events.tsx): M2D and the months are cards on it. */
  { id: "board", label: "Events", Icon: RowTabIcon },
  { id: "stats", label: "Stats", Icon: StatsIcon },
  { id: "profile", label: "Profile", Icon: ProfileIcon },
];


type Over = { k: number } & (
  | { kind: "rower"; num: number; sub?: "m2d" | "stats" }
  | { kind: "row"; id: string; fresh?: Fresh; doc?: TelemetryDoc; talk?: boolean; fake?: Faked }
  | { kind: "news" }
  | { kind: "settings"; page?: SettingsPage }
  | { kind: "stories" }
  | { kind: "story"; id: StoryId }
  /* The questions behind one card of a row's analytics, with that row's
   * own figures (screens/Field.tsx). */
  | { kind: "metric"; id: MetricId; mine: RowMeasure }
  /* The analytics of a demo row: read off the phone, logged nowhere. */
  | { kind: "demo"; doc: TelemetryDoc; meters: number }
  | { kind: "wiki"; id?: string }
  | { kind: "locker" }
  | { kind: "m2dfaq"; focus?: "concept2" | "rowtember" | "all" }
  | { kind: "people"; list: PeopleList; num?: number }
  | { kind: "rankings"; period: string; rec: string }
  | { kind: "erg"; id: string }
  | { kind: "bests"; num: number; best: string }
  /* THE WHOLE TELEMETRY LOG (owner, 2026-11-29: "a button that says like
   * view log and take me to another page that shows the whole log"). */
  | { kind: "dragfactor"; num: number }
  | { kind: "telemetrylog"; num: number; /* Only one monitor's pieces (owner, 2026-12-01: "a filtered version of the telemetry log"). */ device?: string }
  /* ROW CLUB'S LOBBY (owner, 2026-11-28): screens/RowClub.tsx. */
  | { kind: "club" }
  /* ONE ROWER, WATCHED LIVE (owner, 2026-11-29): screens/Watch.tsx. */
  | { kind: "watch"; num: number }
);
type Push = Over extends infer O ? (O extends { k: number } ? Omit<O, "k"> : never) : never;

const PEOPLE: Record<PeopleList, string> = { followers: "Followers", following: "Following", requests: "Requests", blocked: "Blocked", muted: "Muted" };

/* Where the app was, kept above the shell so that changing the look (which
 * mounts the shell afresh) lands on the screen it was changed from. */
type Nav = { tab: Tab; stack: Over[] };
let nextKey = 1;

/* DEVELOPMENT ONLY, in a browser: ?shot=<name> opens one screen, signed out
 * and with no first touch over it, for the landing page's pictures
 * (scripts/landing-shots.mjs). board (&month=2026-09 for an earlier month),
 * feed, bests and profile (&num=, rower 001 if none; bests takes &best=,
 * profile &sub=stats), row (&id=; with window.__SHOT_DOC, a row's stroke
 * record handed in by landing-shots.mjs --doc, the page shows the whole
 * analytics signed out: owner, 2026-12-01, "we need more on the analytics
 * after a row"). A production build never reads it (__DEV__ is false there). */
const SHOT = __DEV__ && Platform.OS === "web" && typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
const shotName = SHOT?.get("shot") ?? null;
function shotNav(): Nav | null {
  if (!SHOT || !shotName) return null;
  const num = Number(SHOT.get("num")) || 1;
  const id = SHOT.get("id");
  const month = SHOT.get("month");
  if (shotName === "board") {
    if (month) pickBoardMonth(month);
    return { tab: "board", stack: [] };
  }
  if (shotName === "feed") return { tab: "feed", stack: [] };
  if (shotName === "bests") return { tab: "board", stack: [{ k: nextKey++, kind: "bests", num, best: SHOT.get("best") ?? "fastest5000" }] };
  const sub = SHOT.get("sub") === "stats" ? ("stats" as const) : undefined;
  if (shotName === "profile") return { tab: "board", stack: [{ k: nextKey++, kind: "rower", num, sub }] };
  const doc = (window as unknown as { __SHOT_DOC?: TelemetryDoc }).__SHOT_DOC;
  if (shotName === "row" && id) return { tab: "board", stack: [{ k: nextKey++, kind: "row", id, doc }] };
  return null;
}

/* Handlers that never change, each calling the latest of its kind: what the
 * five tabs are handed, so a tab is not drawn again because the shell was
 * (a scroll that tucks the bars, a drag across the tabs, a count landing). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function useLatest<T extends Record<string, (...a: any[]) => unknown>>(fns: T): T {
  const ref = useRef(fns);
  ref.current = fns;
  const [stable] = useState(() => {
    const o: Record<string, unknown> = {};
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const k of Object.keys(fns)) o[k] = (...a: any[]) => ref.current[k](...a);
    return o as T;
  });
  return stable;
}

export default function App() {
  const [fontsIn] = useFonts({ ArchivoBlack_400Regular, Archivo_400Regular, Archivo_600SemiBold, Archivo_700Bold, SpaceMono_400Regular, SpaceMono_700Bold });
  /* The look this phone last chose is put on before anything is drawn. */
  const [dark, setDarkState] = useState<boolean | null>(null);
  useEffect(() => {
    loadLook().then(setDarkState, () => setDarkState(false));
    /* the crawler's stored tuning (crawler/tuning.ts), on before a dive begins */
    void loadTuning();
  }, []);
  if (!fontsIn || dark === null) return <View style={{ flex: 1, backgroundColor: C.paper }} />;
  /* THE CRAWLER'S PLAYTEST on a computer (src/crawler/Playtest.tsx): the web build opened with
   * ?playtest is the game alone, played with a controller or the keyboard, no sign-in. */
  if (Platform.OS === "web" && typeof window !== "undefined" && /[?&]playtest/.test(window.location.search)) return <Playtest />;
  const setDark = (v: boolean) => {
    setLook(v);
    saveLook(v);
    setDarkState(v);
  };
  return (
    <SessionProvider>
      <LookCtx.Provider value={{ dark, setDark }}>
        <Root dark={dark} />
      </LookCtx.Provider>
    </SessionProvider>
  );
}

/* What must outlive a change of look: the row in progress, and where the
 * app was. */
function Root({ dark }: { dark: boolean }) {
  const erg = useErg();
  /* Who else is rowing the same distance this minute, for the race page
   * (erg/liveRace.ts). It asks once a piece and is told it is not on. */
  useLiveRaceFeed(erg);
  /* Race day 2, live: where this rower is in their wave, while the race screen is open (erg/raceDayLive.ts). */
  useRaceDayFeed(erg);
  /* Row Club's lobby: whether this PM5 is warming up, for its boat (src/club.ts). */
  useClubWarmFeed(erg);
  /* Where this rower is, for whoever is watching them (src/live/watch.ts). */
  const { me } = useSession();
  useLiveBeat(erg, !!me.me);
  /* THE APP OPENS ON THE PROFILE (owner, 2026-12-11: "The app also needs to default open to the
     profile page, because that's the page that they can sign in on"). */
  const [first] = useState<Nav>(() => shotNav() ?? { tab: "profile", stack: [] });
  const nav = useRef<Nav>(first);
  const keep = useRef((n: Nav) => {
    nav.current = n;
  }).current;
  return (
    <>
      <Shell key={dark ? "dark" : "light"} dark={dark} erg={erg} init={nav.current} onNav={keep} />
      <Splash />
      {/* Telemetry, the owner's game in development, over everything while it is open (src/telemetryDemo.ts). */}
      <TelemetryHost />
    </>
  );
}

function Shell({ dark, erg, init, onNav }: { dark: boolean; erg: ReturnType<typeof useErg>; init: Nav; onNav: (n: Nav) => void }) {
  const { refresh, me, asRower, flipView, ready } = useSession();
  /* ROW DEV'S ARCADE SWITCH (arcade/gate.ts): every screen draws again when it moves. */
  useArcadeOn();
  const win = useWindowDimensions();
  /* THE FIRST TOUCH (screens/Intro.tsx): once on a phone, for an account
   * that is not yet a rower; "replay" is the owner's look at it from
   * Settings, Developer, with nothing sent. */
  const [intro, setIntro] = useState<"off" | "live" | "replay">("off");
  const introAsked = useRef(false);
  /* The splash stays up until this is decided (splash.tsx holdSplash), so a first touch opens
     under it and is not laid over the app after it (owner, 2026-12-09). */
  const [letSplashGo] = useState(holdSplash);
  useEffect(() => letSplashGo, [letSplashGo]);
  useEffect(() => {
    if (!ready || introAsked.current) return;
    introAsked.current = true;
    if ((me.signedIn && me.me) || shotName) return letSplashGo();
    introDone().then(
      (done) => {
        if (!done) setIntro("live");
        /* a frame for the first touch to be drawn under the splash before it fades */
        setTimeout(letSplashGo, 60);
      },
      () => letSplashGo(),
    );
  }, [ready, me.signedIn, me.me, letSplashGo]);
  const [tab, setTab] = useState<Tab>(init.tab);
  const [stack, setStack] = useState<Over[]>(init.stack);
  /* The screens that were already open when this shell was mounted (a
   * change of look): they are simply there, they do not slide in again. */
  const settled = useRef(new Set(init.stack.map((o) => o.k))).current;
  useEffect(() => {
    onNav({ tab, stack });
  }, [tab, stack, onNav]);
  /* THE CONCEPT2 LOGBOOK: what is waiting goes as the app opens
   * (src/concept2.tsx). In development, an admin only. */
  useEffect(() => {
    /* Every signed-in account: the site says whose Logbook link is open (concept2/gate.ts reads
       the account itself), so the owner's rows still go to Concept2 from the store app. */
    if (me.signedIn) armConcept2();
  }, [me.signedIn]);
  /* LOG A ROW sits over everything. Once opened it stays mounted until the
   * row is logged, shown or not, so a form half filled survives a look at
   * the feed (the row in progress itself lives in useErg and needs no such
   * care). */
  const [log, setLog] = useState<"closed" | "hidden" | "shown">("closed");
  /* Moves when a row is logged, so the screens that list rows read again. */
  const [stamp, setStamp] = useState(0);
  /* The three dots at the top right of a rower or a row, pressed. */
  const [menu, setMenu] = useState(false);
  /* SHAREABLES off the board, the stats and the M2D tab: the one menu every
   * share opens (screens/ShareMenu.tsx ShareModal), on the month shown or on
   * M2D. It was a page over the tabs, with the bar's mark for a title, and
   * the rest opened it as a sheet with a smaller title (owner, 2026-11-29:
   * "it gives me a different menu ... we want to make sure it's the same"). */
  const [shareables, setShareables] = useState<ShareMenuProps | null>(null);
  const monthShareables = (t: { month: string; label: string; hidden: boolean }) => setShareables({ cat: "month", month: t.month, monthLabel: t.label, hidden: t.hidden });
  /* Whose row a row's page is, once the page knows: its number goes in the bar. */
  const [rowNum, setRowNum] = useState<Record<string, number>>({});
  /* WHICH ROWERS WEAR THE BLACK CHECK, as their pages say so (owner,
   * 2026-11-22, of the top of his Instagram page: "up at the top where we
   * put that verified check mark ... where mine says mikian_, that's where
   * we're going to put their rower number"). It stands after the number in
   * the bar while a page of theirs is the one in view. */
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const onPlus = (n: number, on: boolean) => setChecked((prev) => (!!prev[n] === on ? prev : { ...prev, [n]: on }));
  /* The board's month (Board.tsx): what a month's card opens, and the live month's key. */
  const boardMonth = useBoardMonth();
  /* Every meter anybody has logged: the mark on the stats tab. */
  const [total, setTotal] = useState<number | null>(null);
  /* THE EVENTS TAB (owner, 2026-12-12; screens/Events.tsx): the middle tab is every event as a
     card, a press opening one (`evt`); the title takes it back. On the store app since 2026-12-15
     ("Events tab ... let's make sure those pushes go to store app"); what the tab showed before,
     M2D and a month's board, is a card on it. Lobbies went under the plus (RowScreen.tsx). */
  const [evt, setEvt] = useState<EventKey | null>(() => (shotName === "board" && SHOT?.get("month") ? { kind: "month", key: SHOT.get("month") as string } : null));
  /* 12-15 events3, ROW Dev's: how the events tab splits, and which side of the switch shows (eventsLook.ts). */
  const evSide = useSide();
  /* 12-16b: the events tab on what is over (eventsLook.ts usePast), toggled by the head's clock. */
  const evPast = usePast();
  /* The month's page on its peak (MonthLooks.tsx), everyone's since 12-17 (owner, of the store sheet with it on
     Fig. 298: "this is all a yes ... submit this as is"); ROW Dev can still look at the old one. */
  const monthLookPicked = useMonthLook();
  const monthLook = devFor(me) ? monthLookPicked : 1;
  /* The month on the water, opened as its card would (a PASSED push, the notifications' board line). */
  const openMonthNow = () => {
    const k = boardMonth.months[boardMonth.months.length - 1]?.key;
    if (k) pickBoardMonth(k);
    setEvt(k ? { kind: "month", key: k } : null);
  };
  /* What is typed in the search field, which sits in the bar on that tab. */
  const [find, setFind] = useState("");
  /* Whether the search field has the cursor: empty and focused, the search
     tab lists the recent rowers (Social.tsx SearchScreen, owner 2026-12-01). */
  const [findFocus, setFindFocus] = useState(false);
  /* The pieces this phone has recorded, for THE READ to rank against. */
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    loadRows().then(setRows);
  }, []);

  /* READ AHEAD: the five tabs and the two screens behind the bar's glyphs,
   * quietly, as the app opens and whenever a row is logged, so opening any
   * of them shows what is already here (api.ts keeps every answer). */
  const mine = me.me?.rowerNumber;
  useEffect(() => {
    warm(["/api/row100k/app/board", "/api/row100k/app/feed", "/api/row100k/stats", "/api/row100k/app/explore"]);
    if (mine != null) warm(["/api/row100k/app/profile?", "/api/row100k/app/settings", "/api/row100k/app/notifications"]);
    api<{ meters: number }>("/api/row100k/app/total").then((r) => setTotal(r.meters), () => null);
    loadBoardMonths();
  }, [mine, stamp]);

  /* DEVELOPMENT, in a browser: ?row=<id> opens that row's page, and
   * &fresh=<meters> plays it as if those meters had just been logged, so
   * the LOGGED animation can be looked at without rowing. */
  const deep = useRef(false);
  useEffect(() => {
    if (!__DEV__ || Platform.OS !== "web" || deep.current || !me.signedIn) return;
    deep.current = true;
    const q = new URLSearchParams(window.location.search);
    const id = q.get("row");
    const m = Number(q.get("fresh"));
    if (!id) return;
    const fresh: Fresh | undefined =
      m > 0 && me.totals && me.month ? { meters: m, monthBefore: me.totals.monthMeters - m, lifeBefore: me.totals.meters - m, inMonth: true, goal: me.month.goal, monthWord: me.month.label.split(" ")[0] } : undefined;
    setStack([{ k: nextKey++, kind: "row", id, fresh }]);
  }, [me]);

  const logOn = log === "shown";
  const top = logOn ? undefined : stack[stack.length - 1];
  /* ROW CLUB (src/club.ts): the lobby read now and then, every two seconds
   * while it is in front; the plus lights while one is open. */
  useClubFeed(!!me.me, top?.kind === "club");
  const club = useClub();
  const clubOpen = !!club.lobby;
  const over = logOn || top !== undefined;
  /* ONE PAGE A PRESS (owner, 2026-11-26: "If I spam click on m2d exposure
   * it opens a row"): a second press while a page is still sliding in is
   * let go, and the tabs under an open page take no touch (below). */
  const pushedAt = useRef(0);
  const push = (o: Push) => {
    const now = Date.now();
    if (now - pushedAt.current < 400) return;
    pushedAt.current = now;
    setMenu(false);
    setStack((s) => [...s, { ...o, k: nextKey++ } as Over]);
  };
  const drop = useCallback(() => {
    setMenu(false);
    setStack((s) => s.slice(0, -1));
  }, []);
  /* The screen on top hands over how it leaves (it slides out, then drops),
   * so the arrow in the bar and a swipe from the edge go the same way. */
  const leave = useRef<(() => void) | null>(null);
  const back = () => {
    setMenu(false);
    /* ONE BACK ARROW ON THE RACES PAGE (owner's review, 2026-12-16 evening: "two back arrows (app top +
       races) → one; back on Races goes to the log screen"): the races page goes first. */
    if (logOn) {
      if (!racesBack()) setLog("hidden");
    }
    else if (stack.length && leave.current) leave.current();
    else drop();
  };
  const rowing = erg.phase === "live";
  /* The monitor takes the whole screen: no bar, no tabs, its own way out. NOT WHILE THE WORKOUT IS BEING
     PICKED (owner, 2026-12-17, of the log and the connected screens: "if we can combine those two
     screens, then great"): a PM5 coming on leaves the head and the bar where they are (settingUp.ts). */
  const settingUp = useSettingUp();
  const monitor = rowing && logOn && !settingUp;
  /* Upright unless the live row is in front (src/orient.ts); said as the
   * app opens, too. */
  useEffect(() => {
    monitorShown(monitor);
  }, [monitor]);
  /* Each open of the log from the plus, so a form left there goes
   * (RowScreen, `opened`). */
  const [logOpened, setLogOpened] = useState(0);
  /* That opening was a new rower's LOG BY HAND (owner, 2026-12-01; ProfileSetup.tsx LogFirstRow). */
  const [logByHand, setLogByHand] = useState(false);
  /* FINISH SETTING UP YOUR PROFILE (owner, 2026-12-01; screens/ProfileSetup.tsx):
   * a rower with no board picked is taken to their own profile, the panel up,
   * instead of the log. A row in progress, or a form left open, still opens. */
  const [setupOpen, setSetupOpen] = useState(false);
  const needsSetup = !!me.me && !isSetUp(me.me.division);
  const openLog = (byHand = false) => {
    /* SIGNED OUT, THE + IS THE PROFILE'S SIGN-IN (owner, 2026-12-01: "Let's just have them do it
       on the profile page"), not the log's own sign-in. */
    if (!me.signedIn) {
      setStack([]);
      goTab("profile");
      return;
    }
    if (needsSetup && !rowing && log === "closed") {
      setStack([]);
      goTab("profile");
      setSetupOpen(true);
      return;
    }
    setLog("shown");
    setLogByHand(byHand);
    setLogOpened((n) => n + 1);
  };
  /* What the plus at the top left does, for the feed's LOG A ROW too
   * (owner, 2026-11-28: "It does the same thing that clicking the top left
   * button does"). */
  /* ONE + WITH A MENU, ROW DEV'S (owner, 2026-12-17; screens/PlusMenu.tsx). With a row in progress, or the
   * log up, it is still the way back to that. */
  const [plusUp, setPlusUp] = useState(false);
  const plusMenu = devFor(me) && !!me.me && !needsSetup && !rowing && log !== "shown";
  const tapPlus = !rowing && clubOpen ? () => push({ kind: "club" }) : plusMenu ? () => setPlusUp(true) : () => openLog();
  const openRower = (num: number) => push({ kind: "rower", num });
  const openWatch = (num: number) => push({ kind: "watch", num });
  const openRow = (id: string, talk?: boolean) => push({ kind: "row", id, talk });
  const openPeople = (list: PeopleList, num?: number) => push({ kind: "people", list, num });
  const openMetric = (id: MetricId, mine: RowMeasure) => push({ kind: "metric", id, mine });

  /* The bell is read again every minute the app is open, so a line that
   * lands while a screen is being looked at still shows up on it. */
  useEffect(() => {
    if (!me.me) return;
    const t = setInterval(refresh, 60_000);
    return () => clearInterval(t);
  }, [me.me?.participantId, refresh]);
  const waiting = (me.social?.unread ?? 0) + (me.social?.requests ?? 0);
  /* The phone's own notifications, asked for once a rower is signed in. */
  useEffect(() => {
    if (me.me) registerPush();
  }, [me.me?.participantId]);

  /* THE BARS STEP ASIDE while the feed is being read downward, and come
   * back on the way up (owner, 2026-11-22: "as I scroll down on the feed,
   * the bar at the bottom should get smaller, and then the bar at the top
   * of my page should go away. Just like on Instagram"). */
  /* AND NOW THE HEAD GOES TOO, on every tab and every page opened over one
   * (owner, 2026-12-01: "When I scroll, my header should go away, right? ...
   * this row, the plus and then the row and the notifications, it shouldn't
   * be sticky. And that same thing goes for the search bar and the M2D and
   * the meter number and our rower number ... On every one of these pages,
   * ... if we're scrolling down, then that thing can go away"). It slides up
   * and the page takes its room; scrolling up brings it back. A page opened
   * or left, or another tab, starts with it in view. */
  const [away, setAway] = useState(false);
  const tucked = away;
  const topKey = top?.k;
  /* An event opened or closed shows the head again too (2026-12-15). */
  useEffect(() => {
    setAway(false);
  }, [tab, topKey, logOn, evt]);
  const tuck = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(tuck, { toValue: tucked ? 1 : 0, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [tuck, tucked]);

  /* EACH TAB WEARS ITS OWN HEAD, AND IT GOES WITH THE PAGE (owner,
   * 2026-11-29: "When we shift tabs on Instagram, usually it takes the whole
   * header with us ... let's stop the text coming in and out ... and let's
   * just start the header transitioning with the whole page, like it swipes
   * with the whole page. That way ... the header doesn't jump between search
   * and the other things"). The five heads lie side by side over the five
   * panes and are moved by the same `pos`: a drag or a press carries the
   * title and its buttons with the page, and nothing rolls between tabs.
   * What is opened over a tab still has the one shared bar, whose mark rolls
   * from the tab's title into the page's and back (mark.tsx). Coming back,
   * that bar stays up while its mark rolls home, then gives way to the tab's
   * own head, which by then reads the same. */
  const [returning, setReturning] = useState(false);
  const returnTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endReturn = useRef(() => {
    if (returnTimer.current) clearTimeout(returnTimer.current);
    returnTimer.current = null;
    setReturning(false);
  });
  const wasOver = useRef(over);
  const wasTab = useRef(tab);
  useLayoutEffect(() => {
    const was = wasOver.current;
    const tabWas = wasTab.current;
    wasOver.current = over;
    wasTab.current = tab;
    /* Over a page, or onto another tab (whose head comes with it): no roll home. */
    if (over || tab !== tabWas) {
      endReturn.current();
      return;
    }
    if (!was) return;
    /* STATIC HEADERS (owner, 2026-11-29: "we just want to go with static
     * headers"; mark.tsx STILL): no mark rolls home any more, so the tab's
     * own head is back the moment the page over it is gone. */
    if (MARKS_STILL) return;
    setReturning(true);
    if (returnTimer.current) clearTimeout(returnTimer.current);
    returnTimer.current = setTimeout(() => {
      returnTimer.current = null;
      setReturning(false);
    }, 1100);
  }, [over, tab]);
  useEffect(() => () => endReturn.current(), []);

  /* A SWIPE ACROSS A TAB goes to the one beside it (owner, 2026-11-22: "on
   * Instagram, if I'm on my page, I can swipe ... so let's do that"). Only
   * a clearly sideways drag, and only on a tab itself: anything opened
   * over it has its own swipe, back. */
  /* THE TABS LIE SIDE BY SIDE and the finger drags the row of them (owner,
   * 2026-11-21: "I want to see the pane swipe. Like on Instagram ... it's
   * like they exist, but they're just off the screen. On my app, it just
   * teleports there"). `pos` is which tab is in view, counted in tabs: a
   * drag moves it with the finger, and letting go carries it on to the next
   * tab or back. Only the tab in view and the one being dragged toward are
   * mounted. A press on the bar still goes straight there. */
  const tabRef = useRef<Tab>(tab);
  tabRef.current = tab;
  const at = TABS.findIndex((t) => t.id === tab);
  const pos = useRef(new Animated.Value(at)).current;
  const [peek, setPeek] = useState<Tab | null>(null);
  const peekRef = useRef<Tab | null>(null);
  /* EVERY TAB STAYS BUILT ONCE IT HAS BEEN (owner, 2026-11-29: "Whenever I
   * swap between stats and profile, there's always a bit of a jump, it's a
   * little jittery"). Only the tab in view and the one dragged toward were
   * mounted, so every swipe built the whole of the next screen while the
   * finger was on it (the profile, its charts and its grid among them), and
   * the one left behind was taken down as the glide ended, its scroll lost:
   * the drag stuttered and the page jumped as it landed. Now a tab built is
   * kept, out of sight beside the others, and the ones not yet opened are
   * built one at a time behind the open one once the app has settled, so a
   * swipe moves screens that are already there. */
  const [built, setBuilt] = useState<ReadonlySet<Tab>>(() => new Set([init.tab]));
  const builtRef = useRef(built);
  const dragging = useRef(false);
  builtRef.current = built;
  const build = useCallback((t: Tab | null) => {
    if (t && !builtRef.current.has(t)) setBuilt((b) => (b.has(t) ? b : new Set([...b, t])));
  }, []);
  useEffect(() => {
    build(tab);
    build(peek);
  }, [tab, peek, build]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      const t = TABS.find((x) => !builtRef.current.has(x.id));
      if (!t) return;
      /* Never under a finger or a glide: a moment later. */
      if (glide.current === null && !dragging.current) build(t.id);
      timer = setTimeout(next, 400);
    };
    timer = setTimeout(next, 1800);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [build]);
  /* Each arrival on the feed, which draws its ROW in again (mark.tsx
   * RowLockupIn): the app opening on it, a press on its glyph, a drag
   * toward it. */
  const [feedPlay, setFeedPlay] = useState(init.tab === "feed" ? 1 : 0);
  /* The column (src/layout.ts): the screen on a phone, centred on an iPad. */
  const paneW = colW(win.width);
  const paneRef = useRef(paneW);
  paneRef.current = paneW;
  useEffect(() => {
    pos.setValue(at);
  }, [pos, at]);
  /* A PAGE THAT CAME UP BLANK (owner, 2026-11-23: "if I've had the app open
   * for a bit and I'm like flicking back and forth between a bunch of the
   * pages, it'll go blank ... the data's still there. I just have to like
   * move it a little bit and it'll show up"). Where a pane stands was held
   * in two places: the app's own count of it, and the phone's copy, which
   * ran the glide after a drag. A page drawn while the two disagreed (a
   * second drag begun before the first glide was over, a press on the bar
   * mid-glide) was put where the stale one said, a screen's width off, and
   * stayed there until a finger moved the count again. Now there is one
   * place: the glide is run by the app itself, the count is right before
   * anything is drawn from it, and a glide that is cut short is finished on
   * the spot, the tab it was on its way to becoming the tab, before the
   * next drag or press is read. NOT seen on a phone: the fault could not be
   * made to happen in a browser, so this is the cause as read from the code. */
  const glide = useRef<number | null>(null);
  const settle = useCallback(() => {
    const to = glide.current;
    if (to === null) return;
    glide.current = null;
    pos.stopAnimation();
    pos.setValue(to);
    peekRef.current = null;
    setPeek(null);
    if (TABS[to].id !== tabRef.current) {
      tabRef.current = TABS[to].id;
      setTab(TABS[to].id);
    }
  }, [pos]);
  const glideTo = useCallback(
    (to: number, ms: number) => {
      glide.current = to;
      /* ON THE PHONE'S OWN THREAD, as the profile's own tabs glide
       * (Profile.tsx): `pos` moves nothing but the panes' and the heads'
       * transforms, so the glide no longer waits on the app's script. */
      Animated.timing(pos, { toValue: to, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start(({ finished }) => {
        if (finished && glide.current === to) settle();
      });
    },
    [pos, settle],
  );
  /* A press on the bar, or the app itself going to a tab: straight there. */
  const goTab = useCallback(
    (t: Tab) => {
      glide.current = null;
      pos.stopAnimation();
      pos.setValue(TABS.findIndex((x) => x.id === t));
      peekRef.current = null;
      setPeek(null);
      if (t === "feed" && tabRef.current !== "feed") setFeedPlay((n) => n + 1);
      tabRef.current = t;
      setTab(t);
    },
    [pos],
  );
  /* A TAP ON A NOTIFICATION opens what it is about (owner, 2026-11-25: "a
   * push notification that says this person rowed this many meters at this
   * pace ... should take me to the summary of their row. Right now ... it
   * just opened up the app on whatever page I had left it on"). The data
   * is lib/rowNotify's: a row line ({ row }) opens that row, its comments
   * for a comment, reply or mention; PASSED opens the board; a follow,
   * request or accept opens the notifications; the owner's M2D line opens
   * the M2D tab; the owner's sign-up line opens the new rower. */
  const pushTap = useRef<(d: Record<string, unknown>) => void>(() => undefined);
  /* RACE DAY'S PAGE FROM ANYWHERE (owner, 2026-12-17: a wave's race asks "in the room or remote"; in the
     room is race day's own sign-up): the events tab, race day open. */
  setRaceDayDoor(() => {
    setEvt({ kind: "rd2" });
    goTab("board");
  });
  pushTap.current = (d) => {
    const kind = typeof d.kind === "string" ? d.kind : "";
    if (kind === "m2d") {
      setEvt({ kind: "m2d" });
      goTab("board");
    } else if (kind === "raceday") {
      /* A RACE DAY 2 SIGN-UP opens the owner's race day console, who is
       * in and in which wave (owner, 2026-12-10: "When I click on a
       * notification of someone signing up, it should bring me to the race
       * day ... for me to see who's signed up"). */
      push({ kind: "settings", page: "raceday" });
    } else if (typeof d.row === "string" && d.row) {
      push({ kind: "row", id: d.row, talk: kind === "commented" || kind === "replied" || kind === "mentioned" || kind === "likedComment" });
    } else if (kind === "signup" && Number(d.rower) >= 0 && d.rower !== "") {
      /* A NEW ROWER opens their profile (owner, 2026-11-27: "clicking on
       * that notification should take me to their profile"). */
      push({ kind: "rower", num: Number(d.rower) });
    } else if (kind === "passed") {
      openMonthNow();
      goTab("board");
    } else if (kind === "follow" || kind === "request" || kind === "accepted") {
      push({ kind: "news" });
    }
  };
  useEffect(() => onPushTap((d) => pushTap.current(d)), []);
  /* THE LITTLE BUZZ as the tab changes, by a press or by a drag (buzz.ts). */
  const buzzed = useRef(tab);
  useEffect(() => {
    if (buzzed.current === tab) return;
    buzzed.current = tab;
    buzz.tick();
  }, [tab]);
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => modals.open === 0 && !scrub.on && Math.abs(g.dx) > 28 && Math.abs(g.dx) > Math.abs(g.dy) * 2.2,
      /* The page does not scroll up and down under a drag across it
       * (ui.tsx setSideDrag). A glide still under way is finished first. */
      onPanResponderGrant: () => {
        settle();
        endReturn.current();
        dragging.current = true;
        setSideDrag(true);
      },
      onPanResponderMove: (_e, g) => {
        const i = TABS.findIndex((t) => t.id === tabRef.current);
        pos.setValue(Math.max(0, Math.min(TABS.length - 1, i - g.dx / paneRef.current)));
        const n = i + (g.dx < 0 ? 1 : -1);
        const want = n >= 0 && n < TABS.length ? TABS[n].id : null;
        if (peekRef.current !== want) {
          peekRef.current = want;
          if (want === "feed") setFeedPlay((k) => k + 1);
          /* Built already, it needs no new drawing of the shell mid-drag. */
          if (want && !builtRef.current.has(want)) setPeek(want);
        }
      },
      onPanResponderRelease: (_e, g) => {
        dragging.current = false;
        setSideDrag(false);
        const i = TABS.findIndex((t) => t.id === tabRef.current);
        const far = Math.abs(g.dx) > paneRef.current * 0.28 || Math.abs(g.vx) > 0.5;
        glideTo(Math.max(0, Math.min(TABS.length - 1, far ? i + (g.dx < 0 ? 1 : -1) : i)), 220);
      },
      onPanResponderTerminate: () => {
        dragging.current = false;
        setSideDrag(false);
        glideTo(TABS.findIndex((t) => t.id === tabRef.current), 180);
      },
    }),
  ).current;
  /* EACH TAB'S SCREEN IS MADE ONCE AND KEPT (the jitter, above): handed
   * only handlers that never change (useLatest), it is drawn again when what
   * it shows changes, not each time the shell is. */
  const ev = useLatest({ openRower, openRow, openWatch, openPeople, tapPlus, openLog, push, monthShareables, onPlus });
  /* A race's Discard lands on the log (src/toLog.ts, 12-16b). */
  useEffect(() => onToLog(() => ev.openLog()), [ev]);
  const feedIn = !over && tab === "feed";
  /* A SECOND PRESS ON THE TAB ALREADY OPEN (owner, 2026-12-01: "if I am
   * already on the home page and I click the home icon, it should throw me
   * up to the top ... and probably start a refresh"; and "This probably
   * happens everywhere ... we should do this in all cases"): each tab's count
   * of those presses (ui.tsx ScrollTop), and the feed's, which reads again. */
  const [tops, setTops] = useState<Partial<Record<Tab, number>>>({});
  const [feedAgain, setFeedAgain] = useState(0);
  const feedPane = useMemo(() => <FeedScreen onRower={ev.openRower} onRow={ev.openRow} onLog={ev.tapPlus} stamp={stamp} again={feedAgain} onScrollDir={setAway} onWatch={ev.openWatch} inView={feedIn} />, [ev, stamp, feedIn, feedAgain]);
  const searchPane = useMemo(() => <SearchScreen text={find} focused={findFocus} onRower={ev.openRower} onRow={ev.openRow} onScrollDir={setAway} onM2d={() => { setEvt({ kind: "m2d" }); goTab("board"); }} />, [ev, find, findFocus, goTab]);
  const boardPane = useMemo(
    () => (
        /* THE EVENTS UNDER THE ONE OPEN (owner, 2026-12-13: "maybe it can just pop open. But then I'd
           like to be able to kind of like swipe back"; "whenever we come back here, it takes a second
           to load"): the list stays drawn, numbers and all, and an event pops open over it. */
        <View style={{ flex: 1 }}>
          <EventsScreen
            key={stamp}
            onScrollDir={setAway}
            onOpen={(e) => {
              if (e.kind === "month") pickBoardMonth(e.key);
              setEvt(e);
            }}
          />
          {evt ? (
            <EventPop key={`${JSON.stringify(evt)}-${stamp}`} dark={evt.kind === "rd2" || evt.kind === "rd1" || evt.kind === "race"} bare={evt.kind === "race"} onGone={() => setEvt(null)}>
              {evt.kind === "race" ? (
                <EventRace id={evt.id} onScrollDir={setAway} onClose={() => setEvt(null)} /* 12-15 raceflow: the race room at once */ />
              ) : evt.kind === "rd2" ? (
                /* The one race day page is ROW Dev's until race day's next round (owner, 2026-12-15: "I
                   think race day needs another iteration, so let's not move anything live"); the store
                   app opens the sign-up and its entry page, as the feed's ad does. */
                <RaceDayEvent onScrollDir={setAway} />
              ) : evt.kind === "rd1" ? (
                <RaceDay1Results onScrollDir={setAway} />
              ) : evt.kind === "history" ? (
                <RaceHistory onScrollDir={setAway} onOpen={(id) => setEvt({ kind: "race", id })} />
              ) : evt.kind === "past" ? (
                <PastEvents
                  onScrollDir={setAway}
                  onOpen={(e) => {
                    if (e.kind === "month") pickBoardMonth(e.key);
                    setEvt(e);
                  }}
                />
              ) : evt.kind === "meters" ? (
                /* Backyard Row, the meters event, ROW Dev's (BackyardRow.tsx). Its one button is the +. */
                <BackyardRowScreen onRower={ev.openRower} onRow={ev.tapPlus} onScrollDir={setAway} />
              ) : evt.kind === "m2d" ? (
                <M2dScreen onRower={ev.openRower} onScrollDir={setAway} onShareables={() => setShareables({ cat: "m2d" })} onFaqPage={(focus) => ev.push({ kind: "m2dfaq", focus })} onConcept2={() => ev.push({ kind: "settings", page: "concept2" })} />
              ) : (
                <BoardScreen onRower={ev.openRower} onScrollDir={setAway} onShareables={ev.monthShareables} monthLook={monthLook} />
              )}
            </EventPop>
          ) : null}
        </View>
      ),
    [ev, evt, stamp, monthLook],
  );
  const statsPane = useMemo(() => <StatsScreen onRower={ev.openRower} onRow={ev.openRow} onRankings={(period, rec) => ev.push({ kind: "rankings", period, rec })} onScrollDir={setAway} onShareables={ev.monthShareables} stamp={stamp} />, [ev, stamp]);
  const profilePane = useMemo(
    () => (
      <ProfileScreen key={stamp} onLocker={() => ev.push({ kind: "locker" })} onM2dFaq={() => ev.push({ kind: "m2dfaq" })} onPlus={ev.onPlus} onEdit={() => ev.push({ kind: "settings", page: "account" })} onRow={ev.openRow} onPeople={ev.openPeople} onErg={(id) => ev.push({ kind: "erg", id })} onBest={(num, best) => ev.push({ kind: "bests", num, best })} onTelemetryLog={(num, device) => ev.push({ kind: "telemetrylog", num, device })} onDragFactor={(num) => ev.push({ kind: "dragfactor", num })} onScrollDir={setAway} onWatch={ev.openWatch} onSetup={() => setSetupOpen(true)} onLog={() => ev.openLog()} onLogByHand={() => ev.openLog(true)} />
    ),
    [ev, stamp],
  );
  const pane = (t: Tab): ReactNode => (t === "feed" ? feedPane : t === "search" ? searchPane : t === "board" ? boardPane : t === "stats" ? statsPane : profilePane);

  /* A ROW LOGGED lands on its own page, with what the totals were a moment
   * before so the page can show them move (the session is read again only
   * after these are taken). A recording is kept on the phone too, so THE
   * READ opens even where the site did not take it. */
  const logged = async (r: Logged) => {
    const inMonth = !!me.month && r.day.startsWith(me.month.key);
    /* THE TOTALS BEFORE, FROM THE SITE (owner, 2026-12-13: "I should be at an even 700K, but I think
     * it's showing me at 700,000 plus what I just did"). A row that logged itself on the monitor is
     * on the site, and the app's copy of the totals may have been read again since (the app coming
     * back to the front reads it), so "before" was already "after" and the row went on twice. Now
     * the site's totals, which hold the row, less the row; the app's copy only if the site is slow. */
    let lifeBefore = me.totals?.meters ?? 0;
    let monthBefore = me.totals?.monthMeters ?? 0;
    if (!r.fake) {
      try {
        const now = await Promise.race([api<typeof me>(ME_PATH), new Promise<null>((ok) => setTimeout(() => ok(null), 2500))]);
        if (now?.totals) {
          lifeBefore = Math.max(0, now.totals.meters - r.meters);
          monthBefore = Math.max(0, now.totals.monthMeters - (inMonth ? r.meters : 0));
        }
      } catch {
        /* The app's own copy stands. */
      }
    }
    const fresh: Fresh = {
      meters: r.meters,
      monthBefore,
      lifeBefore,
      inMonth,
      goal: me.month?.goal ?? 100_000,
      monthWord: me.month?.label.split(" ")[0] ?? "This month",
    };
    /* A demo row "logged" (RowScreen.tsx Faked): the page it lands on and
     * nothing else; no recording kept, no read again, no stickers dropped. */
    if (r.fake) {
      setLog("closed");
      setStack([{ k: nextKey++, kind: "row", id: r.id, fresh, doc: r.doc, fake: r.fake }]);
      return;
    }
    if (r.doc) {
      const row: Row = { id: r.id, day: r.day, at: Date.now(), meters: r.meters, seconds: r.seconds, strokes: r.strokes, avgWatts: r.avgWatts, source: r.demo ? "demo" : "erg", hasDoc: true, device: r.device };
      try {
        await saveDoc(r.id, r.doc);
        const next = [...rows, row];
        setRows(next);
        saveRows(next).catch(() => null);
      } catch {
        /* The page still has the recording in hand for this visit. */
      }
    }
    setStamp((n) => n + 1);
    /* Every sticker counts this row now. */
    forgetStickers();
    refresh();
    goTab("board");
    setLog("closed");
    setStack([{ k: nextKey++, kind: "row", id: r.id, fresh, doc: r.doc }]);
  };

  /* THE MIDDLE OF THE BAR: the mark, and what it has rolled over into; or,
   * on a screen that is about nothing in particular, its name. */
  const num3 = (n: number) => String(n).padStart(3, "0");
  const rowOf = top?.kind === "row" ? rowNum[top.id] : undefined;
  /* A tab's own title: what its head wears, and what the shared bar's mark
   * rolls from when a page is opened over it. */
  const markFor = (t: Tab): { mark: string; kind: MarkKind } => {
    if (t === "profile" && mine != null) return { mark: num3(mine), kind: "word" };
    /* Every meter rowed is the stats tab's title again (owner, 2026-11-26:
     * "the title be the total meters rode. So let's revert that change"). */
    if (t === "stats" && total !== null) return { mark: `${fmtInt(total)}M`, kind: "meters" };
    if (t === "board" && !evt) return { mark: evPast ? "PAST" : "OPT IN", kind: "word" }; /* What you can opt into (owner, 2026-12-13: "the top of the events page should read opt-in"). */
    if (t === "board" && evt?.kind === "rd2") return { mark: "RACE DAY 2", kind: "word" };
    if (t === "board" && evt?.kind === "rd1") return { mark: "RACE DAY 1", kind: "word" };
    if (t === "board" && evt?.kind === "past") return { mark: "PAST", kind: "word" };
    if (t === "board" && evt?.kind === "history") return { mark: "HISTORY", kind: "word" };
    if (t === "board" && evt?.kind === "race") return { mark: "RACE", kind: "word" };
    /* A month is its number on the events tab, "1226" (owner, 2026-12-14: "I like just calling it
       with the number. The like 1026, 1126, 0926"). */
    if (t === "board" && evt?.kind === "month") return { mark: monthName(evt.key), kind: "month" };
    if (t === "board" && evt?.kind === "m2d") return { mark: "M2D", kind: "word" };
    if (t === "board" && evt?.kind === "meters") return { mark: "BACKYARD ROW", kind: "word" };
    /* The board's month, "11/26", with the month in the blue (owner,
     * 2026-11-23: "where the 100K is ... that's where we should put the
     * November 2026 ... I think I like the 11/26 ... we'll make the month
     * there colored"); a press opens the months. "100K" until the board
     * has said which months it has. */
    if (t === "board") return { mark: monthMark(boardMonth.shown) || "100K", kind: monthMark(boardMonth.shown) ? "month" : "meters" };
    return { mark: "ROW", kind: "word" };
  };
  const racesHead = useRacesHead();
  /* A PM5 ON, THE WORKOUT BEING PICKED (owner, 2026-12-17, his screenshot): the head is ← and the PM5's
     badge, its sheet a press away; no word between them. */
  const pm5Head = logOn && settingUp && !racesHead.on;
  let mark: string | null = null;
  let markIs: MarkKind = "word";
  /* THE RACES PAGE'S HEAD (owner, 2026-12-16 night: "RACES at the top (not ← LOG), START top right"). */
  if (logOn) mark = racesHead.on ? "RACES" : "LOG";
  else if (!top) ({ mark, kind: markIs } = markFor(tab));
  else if (top.kind === "rower") mark = num3(top.num);
  else if (top.kind === "row") mark = rowOf ? num3(rowOf) : "ROW";
  const pageOf = logOn ? null : !top ? (tab === "profile" && mine != null ? mine : null) : top.kind === "rower" ? top.num : null;
  /* Every screen's name is set in the mark's own face with one letter in
   * the blue (owner, 2026-11-22: "let's try and have that always have one
   * item blue in it ... and we should also retain that same font"). */
  if (top && !mark) mark = (top.kind === "news" ? "Notifications" : top.kind === "settings" ? (top.page === "planner" ? "Exposure" : top.page === "return" ? "M2D return" : top.page === "m2d" ? "M2D" : top.page === "usage" ? "App usage" : top.page === "analytics" ? "Analytics" : top.page === "costs" ? "Costs" : top.page === "churn" ? "Churn" : top.page === "igfollow" ? "Instagram" : top.page === "raceday" ? "Race day" : top.page === "concept2" ? "Concept2" : top.page === "plan" ? "Planner" : top.page === "tuning" ? "Game tuning" : top.page === "telemetry" ? "Telemetry" : top.page === "eventslook" ? "Events tab" : (top.page ?? "Settings")) : top.kind === "stories" || top.kind === "story" || top.kind === "metric" ? "FAQs" : top.kind === "people" ? PEOPLE[top.list] : top.kind === "rankings" ? "Rankings" : top.kind === "erg" || top.kind === "demo" || top.kind === "telemetrylog" || top.kind === "dragfactor" ? "Telemetry" : top.kind === "bests" ? "Bests" : top.kind === "club" ? "Row Club" : top.kind === "watch" ? "Telemetry" /* drawn as the telemetry mark, below; live 12-16 (was ROW Dev's) */ : top.kind === "wiki" ? "Wiki" : top.kind === "locker" ? "Locker" : top.kind === "m2dfaq" ? "M2D" : "Row").toUpperCase();
  /* The shared bar is up over an opened page, and while its mark rolls home;
   * otherwise the tabs' own heads are (above, `returning`). The search tab's
   * head is its field, which no mark rolls into. */
  const sharedOn = over || (returning && tab !== "search");
  /* WATCHING A ROWER takes the screen's whole width: on an iPad on its side
   * the numbers are for the room, not a column (screens/Watch.tsx). */
  const watching = top?.kind === "watch";
  const wide = win.width > win.height;
  const bleed = useBleed();
  const insets = useInsets();
  const side = { width: 64, height: 54, justifyContent: "center" as const };
  const press = ({ pressed }: { pressed: boolean }) => ({ width: 44, height: 44, alignItems: "center" as const, justifyContent: "center" as const, opacity: pressed ? 0.5 : 1 });
  const headCheck = useHeadCheck();
  const dots = !logOn && me.me && ((top?.kind === "rower" && top.num !== mine) || (top?.kind === "row" && !top.fake));

  /* WHILE A ROW CLUB IS OPEN THE PLUS SAYS SO (owner, 2026-11-28: "When row
     club's live, we probably put like an indicator on that where the log a
     row button is"): a dot on it, red while the lobby waits, green once the
     row is on, and a press opens the lobby. While rowing it goes back to the
     row, as ever. */
  /* RACE DAY'S PLUS (owner, 2026-12-12: "It just needs to turn into a different color ... go onto
     the white on black aesthetic during race day, or ... right before"): white on a black square
     from the evening before race day 2 to the night's end, and only then (owner, the same day:
     "whenever it is race day, then that should be what the plus looks like"). */
  const raceDayLook = Date.now() >= RD2_LOOK_FROM && Date.now() <= RD2_LOOK_TO;
  /* RACE DAY'S PAGES ARE BLACK TO THE TOP (owner, 2026-12-13: "When we open up a race day page, the
     top isn't black ... it doesn't extend all the way up to the top"): the head and the strip over
     it go black, white on black, while race day 1 or 2 is open on the middle tab. */
  const blackTop = !!evt && (evt.kind === "rd1" || evt.kind === "rd2" || evt.kind === "race");
  /* AND THE MONTH'S PAGE IS ITS BLUE TO THE TOP, ROW Dev's (owner, 2026-12-16, of the head built that day:
     "I need that blue to stretch through the entire top"; of the drawing he liked, "the blue extended the
     whole way up the top"): the head and the strip over it take the sky of the month's peak, white on it
     (MonthLooks.tsx monthTop). `topBg` is the colour of whichever page owns the top, or null. */
  /* M2D's tab wears its own colours to the top too (owner, 2026-12-16 night, M2D.tsx m2dTop). */
  /* And Backyard Row its sky (BackyardRow.tsx backyardRowTop). */
  const topBg = blackTop ? "#000" : evt?.kind === "month" && monthLook ? monthTop(evt.key) : evt?.kind === "m2d" ? m2dTop() : evt?.kind === "meters" ? backyardRowTop() : null;
  const plusFor = (t: Tab) => (t === "board" && topBg ? plusBlack : plusButton);
  const plusButton = (
    <Pressable accessibilityRole="button" accessibilityLabel={rowing ? "Back to the row in progress" : clubOpen ? "Row Club is open" : "Log a row"} onPress={tapPlus} hitSlop={8} style={raceDayLook ? (st) => [typeof press === "function" ? press(st) : press, { backgroundColor: "#000", borderRadius: 9, padding: 3 }] : press}>
      <PlusIcon color={raceDayLook ? "#F5F5F5" : rowing || clubOpen ? C.accent : C.ink} />
      {clubOpen ? <View style={{ position: "absolute", top: -2, right: -4, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: C.paper, backgroundColor: club.lobby?.live ? C.good : C.accent }} /> : null}
    </Pressable>
  );
  const plusBlack = (
    <Pressable accessibilityRole="button" accessibilityLabel={rowing ? "Back to the row in progress" : "Log a row"} onPress={tapPlus} hitSlop={8} style={press}>
      <PlusIcon color={rowing ? C.accent : "#F5F5F5"} />
    </Pressable>
  );
  /* What stands at the right of a tab's head. */
  const rightFor = (t: Tab): ReactNode =>
    t === "profile" ? (
      me.me ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => push({ kind: "settings" })} hitSlop={8} style={press}>
          <MenuIcon />
        </Pressable>
      ) : null
    ) : t === "stats" ? (
      /* On the stats, the questions the numbers answer (owner, 2026-11-21:
         "the notification button on the stats page gets replaced with like
         little FAQ button"). */
      <Pressable accessibilityRole="button" accessibilityLabel="FAQs about the stats" onPress={() => push({ kind: "stories" })} hitSlop={8} style={press}>
        <QuestionIcon />
      </Pressable>
    ) : t === "board" && evt?.kind === "m2d" ? (
      /* On M2D, how it adds up (owner, 2026-11-25: "it should be a little
         question mark thing"). */
      <Pressable accessibilityRole="button" accessibilityLabel="M2D FAQ" onPress={() => push({ kind: "m2dfaq" })} hitSlop={8} style={press}>
        <QuestionIcon color={topBg ? "#F5F5F5" : undefined} />
      </Pressable>
    ) : t === "board" && !evt && me.me ? (
      /* PAST IN THE BELL'S PLACE (owner, 2026-12-15: "this like kind of like rogue past events option ...
         doesn't have a home ... Maybe we can get rid of this notification bell and change and put
         something there"), live 12-16, looks 1 and 3: on the switch's Races side it opens the race
         history, else the past events. The bell stays on every other tab's head (the feed's first). */
      /* ONE PAGE, NOW OR PAST (owner's review, 2026-12-16 evening: "History button toggles the same page
         between now and past (not a separate page). Today it opens a separate page and the history button
         turns into the bell — no way back"): the clock turns the tab to what is over, filled while it is,
         and the same clock turns it back. */
      <Pressable accessibilityRole="button" accessibilityLabel={evPast ? "Back to now" : evSide === "races" ? "Past races" : "Past events"} accessibilityState={{ selected: evPast }} onPress={() => setPast(!evPast)} hitSlop={8} style={press}>
        {evPast ? (
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.ink, alignItems: "center", justifyContent: "center" }}>
            <PastIcon color={C.paper} size={24} />
          </View>
        ) : (
          <PastIcon />
        )}
      </Pressable>
    ) : me.me ? (
      <Pressable accessibilityRole="button" accessibilityLabel={waiting ? `Notifications, ${waiting} waiting` : "Notifications"} onPress={() => push({ kind: "news" })} hitSlop={8} style={press}>
        {/* White on a black head (2026-12-15: it was ink on black, there and not seen). */}
        <BellIcon count={waiting} color={t === "board" && topBg ? "#F5F5F5" : undefined} />
      </Pressable>
    ) : null;
  /* ONE TAB'S HEAD, drawn in its place in the row of heads. */
  const head = (t: Tab): ReactNode => {
    /* Signed out, the profile is the sign-in and nothing over it (owner, 2026-12-01: "we can hide
       the top banner there ... We can hide the plus"). */
    if (t === "profile" && !me.signedIn) return null;
    if (t === "search")
      return (
        /* THE SEARCH FIELD, where the mark is on the other tabs, the blue
           glass at its left (owner, 2026-11-22: "maybe that's where the
           search text box actually goes ... we can still have that blue
           magnifying glass, but maybe that gets moved to the left"). */
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", alignSelf: "stretch", gap: 10, height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: C.card, borderWidth: 1, borderColor: C.line }}>
            {/* 44 tall, the touch size a phone's own search bars keep (owner, 2026-11-30: "the search bar can probably be a little bit bigger"). */}
            <SearchIcon color={C.accent} size={20} />
            <TextInput
              accessibilityLabel="Search rowers by name, Instagram or number"
              value={find}
              onChangeText={setFind}
              onFocus={() => setFindFocus(true)}
              onBlur={() => setFindFocus(false)}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              placeholder="Search"
              placeholderTextColor={C.gray}
              style={[{ flex: 1, fontFamily: F.bold, fontSize: 17, color: C.ink, paddingVertical: 0 }, Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null]}
            />
            {find ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Clear the search" onPress={() => setFind("")} hitSlop={10}>
                <Text style={{ fontFamily: F.monoBold, fontSize: 14, color: C.gray }}>✕</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      );
    const m = markFor(t);
    return (
      <>
        <View style={[side, { alignItems: "flex-start" }]}>{plusFor(t)}</View>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          {t === "feed" ? (
            <RowLockupIn play={feedPlay} />
          ) : t === "board" ? (
            <Pressable
              accessibilityRole={evt ? "button" : undefined}
              accessibilityLabel={evt ? "Back to the events" : undefined}
              disabled={!evt}
              onPress={() => setEvt(null)}
              hitSlop={8}
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              {/* No arrow by the title (owner, 2026-12-14: "we have like a little arrow that goes to the
                  left on the center item where it says like M2D. Let's remove that"): the title, the
                  tab and a swipe still go back. */}
              {topBg ? <Text accessibilityRole="header" style={{ fontFamily: F.black, fontSize: 22, letterSpacing: 0.5, color: "#F5F5F5" }}>{evt?.kind === "month" ? "ROWTEMBER" : m.mark}</Text> : <Mark label={m.mark} kind={m.kind} />}
            </Pressable>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Mark label={m.mark} kind={m.kind} />
              {t === "profile" ? (
                <BadgeSlot word={m.mark} on={mine != null && !!checked[mine]}>
                  <VerifiedIcon size={17} />
                </BadgeSlot>
              ) : null}
            </View>
          )}
        </View>
        <View style={[side, { alignItems: "flex-end" }]}>{rightFor(t)}</View>
      </>
    );
  };

  const screen = (o: Over): ReactNode =>
    o.kind === "rower" ? (
      <ProfileScreen num={o.num} startSub={o.sub} onM2dFaq={() => push({ kind: "m2dfaq" })} onPlus={onPlus} onRow={openRow} onPeople={openPeople} onSettings={(page) => push({ kind: "settings", page })} menu={menu && top === o} onMenu={setMenu} onGone={drop} onErg={(id) => push({ kind: "erg", id })} onBest={(num, best) => push({ kind: "bests", num, best })} onTelemetryLog={(num, device) => push({ kind: "telemetrylog", num, device })} onDragFactor={(num) => push({ kind: "dragfactor", num })} onScrollDir={setAway} onWatch={openWatch} />
    ) : o.kind === "watch" ? (
      <WatchScreen num={o.num} onRower={openRower} onRow={openRow} />
    ) : o.kind === "people" ? (
      <PeopleScreen list={o.list} num={o.num} onRower={openRower} />
    ) : o.kind === "bests" ? (
      <BestsScreen num={o.num} best={o.best} onRow={openRow} onRower={openRower} onRankings={(period, rec) => push({ kind: "rankings", period, rec })} />
    ) : o.kind === "dragfactor" ? (
      <DragFactorScreen num={o.num} />
    ) : o.kind === "telemetrylog" ? (
      <TelemetryLogScreen num={o.num} device={o.device} onRow={openRow} onErg={(id) => push({ kind: "erg", id })} />
    ) : o.kind === "erg" ? (
      <ErgPage id={o.id} rows={rows} onMetric={openMetric} onPlan={() => push({ kind: "settings", page: "plan" })} />
    ) : o.kind === "rankings" ? (
      <RankingsScreen period={o.period} rec={o.rec} onRower={openRower} onRow={openRow} />
    ) : o.kind === "settings" ? (
      <SettingsScreen page={o.page} onPage={(page) => push({ kind: "settings", page })} onPeople={openPeople} onSignedOut={() => setStack([])} onWiki={() => push({ kind: "wiki" })} onLocker={() => push({ kind: "locker" })} onClub={() => push({ kind: "club" })} onRower={openRower} onRow={openRow} onErg={(id) => push({ kind: "erg", id })} onIntro={() => setIntro("replay")} onReplay={(k) => {
          /* THE END OF A ROW, AGAIN (erg/replay.ts): a made-up finished row on the page a logged row lands on; nothing is sent. */
          const sc = replayOf(k, me, localToday());
          push({ kind: "row", id: "demo", fresh: sc.fresh, doc: sc.doc, fake: sc.fake });
        }} />
    ) : o.kind === "club" ? (
      <RowClubScreen erg={erg} onRow={() => openLog()} />
    ) : o.kind === "locker" ? (
      <LockerScreen />
    ) : o.kind === "m2dfaq" ? (
      <M2dFaqPage focus={o.focus} onScrollDir={setAway} onCharity={mine != null ? () => push({ kind: "rower", num: mine, sub: "m2d" }) : undefined} />
    ) : o.kind === "wiki" ? (
      <WikiScreen id={o.id} onPage={(id) => push({ kind: "wiki", id })} />
    ) : o.kind === "stories" ? (
      <StoriesScreen onStory={(id) => push({ kind: "story", id })} />
    ) : o.kind === "story" ? (
      <StoryScreen id={o.id} />
    ) : o.kind === "metric" ? (
      <MetricScreen id={o.id} mine={o.mine} />
    ) : o.kind === "demo" ? (
      <DemoPage doc={o.doc} meters={o.meters} rows={rows} onMetric={openMetric} />
    ) : o.kind === "news" ? (
      <NewsScreen
        onRower={openRower}
        onRow={openRow}
        onPeople={openPeople}
        onBoard={() => {
          setStack([]);
          openMonthNow();
          goTab("board");
        }}
      />
    ) : (
      <RowPage id={o.id} talk={o.talk} fresh={o.fresh} localDoc={o.doc} fake={o.fake} rows={rows} onRower={openRower} onDone={drop} menu={menu && top === o} onMenu={setMenu} onWho={(n) => setRowNum((m) => (m[o.id] === n ? m : { ...m, [o.id]: n }))} onMetric={openMetric} onPlan={() => push({ kind: "settings", page: "plan" })} onBest={(num, best) => push({ kind: "bests", num, best })} />
    );

  /* EDGE TO EDGE while the crawler is the page in view on its side (src/bleed.ts): the app is let
   * out past the safe area by negative margins (the same views, so nothing remounts), the game
   * under the notch and the home bar; the crawler keeps its HUD inside. Not on Android, whose
   * padding is src/insets.tsx's. */
  const out = bleed && monitor && wide && Platform.OS !== "android" ? insets : null;
  /* UNDER THE HOME LINE (bleed.ts): the strip under the safe area on an iPhone, which the pages'
     scrolls now run into. Not while the monitor has the whole glass, and nowhere but iOS. */
  const foot = Platform.OS === "ios" && !out ? insets.bottom : 0;
  useEffect(() => {
    setFoot(foot);
  }, [foot]);
  /* SIGN-IN ONLY (owner, 2026-12-12: "The app should be sign-in only"; "we're definitely removing
     the bottom bar when signed [out]"). Signed out, the sign-in page is the whole app and nothing
     else is mounted: no tabs, no bar, nothing under it that could open a sheet over Google's
     sign-in sheet and close it (owner, 2026-12-12: "login on prod is broken"). The first touch
     (Intro) still runs first where it runs. */
  if (ready && !me.signedIn && intro === "off")
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
        <StatusBar style={dark ? "light" : "dark"} />
        <Padded>
          <View style={{ flex: 1 }}>
            <SignIn why="" />
          </View>
        </Padded>
      </SafeAreaView>
    );
  /* REGISTRATION FIRST (owner, 2026-12-12: "we need to complete registration before we see any of
     the other buttons ... the navigation bar at the bottom"). Signed in with no rower yet, the
     join page is the whole app, as the sign-in page is before it. */
  if (ready && me.signedIn && !me.me && intro === "off")
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
        <StatusBar style={dark ? "light" : "dark"} />
        <Padded>
          <View style={{ flex: 1 }}>
            <Join />
          </View>
        </Padded>
      </SafeAreaView>
    );
  return (
    <>
    {/* NO PAGE STAYS FROZEN (owner, 2026-12-01: after a drag across a pace chart "I can't scroll
        anywhere ... I can still swipe between [the tabs]. Oh, there we go. Now I can go
        vertically"). A drag across switches the page's scroll off until its finger lifts
        (ui.tsx setSideDrag); when that lift was never told to the drag, the scroll stayed off
        until a tab swipe turned it back on. Now the last finger off the screen turns it back on,
        whoever was told. */}
    <SafeAreaView style={{ flex: 1, backgroundColor: topBg && tab === "board" && !over ? topBg : C.paper }} onTouchEnd={freeTouches} onTouchCancel={freeTouches}>
      {/* The strip over the head, black under a race day page (blackTop). NO SEAM (owner,
          2026-12-14: "since race day 2 is white on black, there's ... a bounce ... up at the top where
          it connects with the header, there's some white lines that appear"): while a black page is
          open the whole ground is black, the app's, the tab's and the page's, so a bounce or a head
          tucking half way shows black where it parts. */}
      {topBg && tab === "board" && !over ? <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, height: (insets.top || 60) + 54, backgroundColor: topBg }} /> : null}
      <StatusBar style={dark || (topBg && tab === "board" && !over) ? "light" : "dark"} hidden={monitor && wide} />
      <View style={{ flex: 1, marginLeft: out ? -out.left : 0, marginRight: out ? -out.right : 0, marginBottom: out ? -out.bottom : 0, marginTop: out ? -out.top : 0 }}>
      <Padded>
      <View
        style={{ flex: 1, width: "100%", maxWidth: monitor || watching ? undefined : paneW, alignSelf: "center", paddingTop: 0 }}
        /* EVERY TOUCH STARTS CLEAN; a chart under it then says if it is the
           chart's (ui.tsx scrub). Here, over the whole app, and not on the
           tabs alone (owner, 2026-11-23: "if I'm on the stats part of the
           profile page and I ... scrubbed the pace meter graph ... then I can
           no longer swipe left or right between the two tabs"). A page opened
           over the tabs, a rower's profile from the feed among them, is not
           inside the tabs' view: the mark a chart left there was never taken
           off, and the profile's own tabs would not swipe again. */
        onTouchStartCapture={(e) => {
          scrub.on = false;
          scrub.chart = false;
          /* A FIRST FINGER DOWN ENDS ANY DRAG ACROSS (owner, 2026-12-09: "I was opening up the
             bests and kind of swiping left and right to close it again. And I couldn't scroll up
             or scroll down on the profile page ... I could still click ... the bottom navigation
             bar, and that got me out of it"). A page swiped away under the finger can take the
             finger's lift with it, and the hold on scrolling (ui.tsx setSideDrag) outlived the
             drag. A new touch with no other finger down cannot be part of one, so it lets go;
             a real drag across takes the hold again as it starts. */
          if ((e.nativeEvent.touches?.length ?? 1) <= 1) setSideDrag(false);
        }}
      >
        {/* WHICH ONE YOU ARE (owner, 2026-11-26: "I don't want to get
            confused between am I on the developer account, am I on the
            just non-admin account"): while viewing as a rower, a strip
            says so, and how to go back. */}
        {asRower ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Viewing as a rower. Press to go back." onPress={flipView} style={{ backgroundColor: C.accent, paddingVertical: 5, alignItems: "center" }}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 1.6, color: C.onAccent }}>VIEWING AS A ROWER · NOTHING IS SAVED · TAP TO GO BACK</Text>
          </Pressable>
        ) : null}
        {monitor ? null : (
          /* No rule under the bar (owner, 2026-11-22: "I don't need that
             line at the top"). THE HEAD GOES AWAY ON THE WAY DOWN, on every
             tab and page alike (owner, 2026-12-01, above at `away`; it had
             been held still since 2026-11-29 "let's have it consistent
             everywhere"): its room closes as it slides up out of it, so the
             page under it rises with it rather than jumping. */
          <Animated.View style={{ overflow: "hidden", backgroundColor: topBg && tab === "board" && !over ? topBg : undefined, height: tuck.interpolate({ inputRange: [0, 1], outputRange: [54, 0] }) }}>
          <Animated.View style={{ height: 54, opacity: tuck.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.3, 0] }), transform: [{ translateY: tuck.interpolate({ inputRange: [0, 1], outputRange: [0, -54] }) }] }}>
            {/* THE TABS' OWN HEADS, side by side, each moved by `pos` with
                its pane, and dragged with it (the same swipe). */}
            <View
              pointerEvents={sharedOn ? "none" : "auto"}
              accessibilityElementsHidden={sharedOn}
              importantForAccessibility={sharedOn ? "no-hide-descendants" : "auto"}
              style={{ position: "absolute", left: 0, right: 0, top: 0, height: 54, opacity: sharedOn ? 0 : 1 }}
              {...swipe.panHandlers}
            >
              {TABS.map((t, i) => (
                <Animated.View
                  key={t.id}
                  pointerEvents={t.id === tab ? "auto" : "none"}
                  style={{ position: "absolute", left: 0, top: 0, width: paneW, height: 54, flexDirection: "row", alignItems: "center", paddingHorizontal: 10, backgroundColor: t.id === "board" && topBg ? topBg : undefined, transform: [{ translateX: pos.interpolate({ inputRange: [0, TABS.length - 1], outputRange: [i * paneW, (i - (TABS.length - 1)) * paneW] }) }] }}
                >
                  {head(t.id)}
                </Animated.View>
              ))}
            </View>
            {/* THE SHARED BAR, over a page opened over a tab. */}
            <View
              pointerEvents={sharedOn ? "auto" : "none"}
              accessibilityElementsHidden={!sharedOn}
              importantForAccessibility={sharedOn ? "auto" : "no-hide-descendants"}
              style={{ height: 54, flexDirection: "row", alignItems: "center", paddingHorizontal: 10, opacity: sharedOn ? 1 : 0 }}
            >
              <View style={[side, { alignItems: "flex-start" }]}>
                {over ? (
                  <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={8} style={press}>
                    <BackIcon />
                  </Pressable>
                ) : (
                  plusButton
                )}
              </View>
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                {mark && !pm5Head ? (
                  /* A ROW'S NUMBER GOES TO ITS ROWER (owner, 2026-12-01: "I
                   * click on a row, and I'm looking at the row, and then I
                   * click the bib number up at the top, I should be taken to
                   * their page"). Pressable on a row page only. */
                  <Pressable
                    disabled={!(!logOn && top?.kind === "row" && rowOf)}
                    accessibilityRole={!logOn && top?.kind === "row" && rowOf ? "button" : undefined}
                    accessibilityLabel={!logOn && top?.kind === "row" && rowOf ? `Rower ${num3(rowOf)}'s page` : undefined}
                    onPress={() => rowOf && push({ kind: "rower", num: rowOf })}
                    hitSlop={8}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, opacity: pressed ? 0.5 : 1 })}
                  >
                    {/* WATCHING, IN ROW DEV (owner, 2026-12-15: "instead of having row up there, we put
                        telemetry up there at the top, and we can keep live down here ... on the page"):
                        the telemetry mark, once; LIVE and the clock are on the page (live/Monitor.tsx). */}
                    {!logOn && top?.kind === "watch" ? <TelemetryMark k={1.3} /> : <Mark label={mark} kind={markIs} />}
                    <BadgeSlot word={mark} on={pageOf !== null && !!checked[pageOf]}>
                      <VerifiedIcon size={17} />
                    </BadgeSlot>
                  </Pressable>
                ) : null}
              </View>
              <View style={[side, { alignItems: "flex-end" }]}>
                {headCheck && over && !logOn && top?.kind === "settings" ? (
                  /* the edit page's tick, once something has changed: save, then back (src/headCheck.ts) */
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Save"
                    disabled={headCheck.busy}
                    onPress={() => {
                      void headCheck.press().then((ok) => {
                        if (ok) back();
                      });
                    }}
                    hitSlop={8}
                    style={press}
                  >
                    {headCheck.busy ? <ActivityIndicator color={C.accent} /> : <CheckIcon color={C.accent} size={26} />}
                  </Pressable>
                ) : dots ? (
                  <Pressable accessibilityRole="button" accessibilityLabel="More" onPress={() => setMenu(true)} hitSlop={8} style={press}>
                    <DotsIcon />
                  </Pressable>
                ) : pm5Head ? (
                  <View style={{ width: 220, alignItems: "flex-end", marginLeft: -156 }}>
                    <TelemetryBadge erg={erg} onPress={pressPm5Badge} />
                  </View>
                ) : logOn && racesHead.on && racesHead.start ? (
                  <View style={{ width: 120, alignItems: "flex-end", marginLeft: -56 }}>
                    <StartButton onPress={racesHead.start} />
                  </View>
                ) : over ? null : (
                  rightFor(tab)
                )}
              </View>
            </View>
          </Animated.View>
          </Animated.View>
        )}

        {/* The clip is let out to the foot of the glass, and the box inside it is the one the pages
            always had (bleed.ts): only a page's scroll goes into the strip between them. */}
        <View style={{ flex: 1, overflow: "hidden", marginBottom: -foot }}>
        <View style={{ flex: 1, marginBottom: foot }}>
          {/* The tab stays where it was, mounted, under whatever is opened
              over it. */}
          <View
            style={{ flex: 1 }}
            pointerEvents={over ? "none" : "auto"}
            {...swipe.panHandlers}
          >
            {TABS.map((t, i) =>
              t.id === tab || t.id === peek || built.has(t.id) ? (
                <Animated.View key={t.id} pointerEvents={t.id === tab ? "auto" : "none"} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: t.id === "board" && blackTop ? "#000" : C.paper, transform: [{ translateX: pos.interpolate({ inputRange: [0, TABS.length - 1], outputRange: [i * paneW, (i - (TABS.length - 1)) * paneW] }) }] }}>
                  <ScrollTop.Provider value={tops[t.id] ?? 0}>{pane(t.id)}</ScrollTop.Provider>
                </Animated.View>
              ) : null,
            )}
          </View>
          {stack.map((o, i) => (
            <Slide
              key={o.k}
              top={i === stack.length - 1 && !logOn}
              still={settled.has(o.k)}
              width={o.kind === "watch" ? win.width : paneW}
              onGone={drop}
              hand={(f) => {
                if (i === stack.length - 1) leave.current = f;
              }}
            >
              <ScrollTell.Provider value={setAway}>{screen(o)}</ScrollTell.Provider>
            </Slide>
          ))}
          {/* The log stays mounted under whatever is opened over it, so its
              form survives a look at the feed. */}
          {log !== "closed" ? (
            /* It slides in, and a swipe takes it away under the finger (src/logSwipe.tsx, 12-16). */
            <LogLayer shown={logOn} onClose={back} style={{ backgroundColor: C.paper }}>
              {foot ? <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: "100%", height: foot, backgroundColor: C.paper }} /> : null}
              <RowScreen
                erg={erg}
                opened={logOpened}
                byHand={logByHand}
                shown={logOn}
                onLogged={logged}
                onLeave={back}
                onDemoRead={(doc, meters) => {
                  setLog("closed");
                  setStack([{ k: nextKey++, kind: "demo", doc, meters }]);
                }}
              />
            </LogLayer>
          ) : null}
        </View>
        </View>

        {shareables ? <ShareModal {...shareables} onClose={() => setShareables(null)} /> : null}
        {/* The race bar's room (live/RaceBar.tsx), held here so it stays up through the gun. */}
        <BarRoom />
        {/* The backyard row, ROW Dev's: draws and asks nothing for anyone else (screens/Backyard.tsx). */}
        <BackyardRoot />
        {monitor ? null : (
          <TabBar
            small={tuck}
            above={
              /* THE ROW IN PROGRESS, while the monitor is not on screen. It
                 rides on the floating bar, over it and moving with it
                 (owner, 2026-11-24, of the strip drawn under the bar: "This
                 shouldn't be able to happen"). It was a line at the foot of
                 the page, and the bar floats over the foot of the page. */
              rowing && logOn ? null : rowing ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Back to the row in progress" onPress={() => openLog()} style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, backgroundColor: isDark() ? "rgba(56,56,56,0.94)" : "rgba(21,23,26,0.94)", borderCurve: "continuous", borderRadius: 23, paddingHorizontal: 18, minHeight: 46, marginBottom: 8, opacity: pressed ? 0.8 : 1 }, Platform.OS === "web" ? ({ backdropFilter: "blur(14px)" } as object) : null]}>
                  <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>
                    <Text style={{ color: C.accentLight }}>● </Text>
                    {/* CONNECTED, NOT ROWING YET (owner, 2026-12-13): the monitor's name, not "ROWING · 0 M". */}
                    {erg.live.meters < 1 && !erg.live.ended ? `CONNECTED · ${(erg.demo && !erg.dummy ? "DEMO" : erg.name || "PM5").toUpperCase()}` : `${erg.live.ended ? "FINISHED" : erg.demoCtl?.speed === 0 ? "PAUSED" : "ROWING"} · ${fmtInt(Math.floor(erg.live.meters))} M · ${fmtClock(erg.live.elapsedS, false)}`}
                  </Text>
                  <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2, color: "#FFFFFF" }}>OPEN →</Text>
                </Pressable>
              ) : (
                /* THE RACE BAR (live/RaceBar.tsx, 12-16b): a race this rower is in, soon or on the water. */
                <>
                  <BackyardBar />
                  <RaceBar />
                </>
              )
            }
            tab={tab}
            onTab={(t) => {
              setMenu(false);
              /* The events tab pressed again: back to every event. */
              if (t === "board" && tab === "board" && !stack.length) setEvt(null);
              setAway(false);
              /* THE PAGE SLIDES BACK (owner, 2026-11-26: "when I'm on the
                 profile and then I go to the poster screen and then I click
                 the profile icon again, then it snaps to the profile page
                 instead of transitions ... It should know that, oh, we
                 actually can just slide this thing back"): a press on the
                 tab the pages are open over lets the pages under the top
                 one go, and the top one slides away the way the arrow takes
                 it. Another tab still goes at once. */
              if (t === tab && stack.length && !logOn && leave.current) {
                const out = leave.current;
                if (stack.length > 1) setStack((s) => s.slice(-1));
                requestAnimationFrame(() => out());
                return;
              }
              /* The tab already open, nothing over it: to its top, and the
                 feed reads again (`tops`, above). */
              if (t === tab && !stack.length && !logOn) {
                setTops((m) => ({ ...m, [t]: (m[t] ?? 0) + 1 }));
                if (t === "feed") setFeedAgain((n) => n + 1);
                return;
              }
              leave.current = null;
              setStack([]);
              if (logOn) setLog("hidden");
              goTab(t);
            }}
          />
        )}
      </View>
      </Padded>
      </View>
      {/* THE + MENU, OVER THE WHOLE SCREEN (owner, 2026-12-17, a screenshot with the phone's own top
          strip ringed: "The top of this screen is not covered"). Laid over the safe area and not
          inside it, so its shade reaches the clock and the bottom edge too; the panel still hangs
          from the head. */}
      {plusUp && plusMenu ? <PlusMenu top={insets.top + 50} left={Math.max(0, (win.width - paneW) / 2)} onClose={() => setPlusUp(false)} onWorkout={() => openLog()} onByHand={() => openLog(true)} /> : null}
      {/* Row Club's ten second count, over everything (screens/RowClub.tsx). */}
      <ClubCountdown hidden={!logOn && top?.kind === "club"} />
      {/* A real first touch lands on the rower's own profile, where the
          card to finish setting it up is (owner, 2026-12-01); a replay
          leaves the app where it was. */}
      {/* CLEAR OF ANDROID'S OWN BARS (a tester on Android, 2026-12-09: "the option buttons are a
          little close to the bottom functions for Android's navigation bar"; "the top option to go
          'back', the arrow is really close to the top time/notifications bar"). The first touch is
          laid over the app outside its padding, so on an Android phone, drawn edge to edge, its
          back arrow sat under the clock and OPT IN under the back and home bar. It wears the
          app's padding now (src/insets.tsx); an iPhone keeps the first touch's own safe area. */}
      {intro !== "off" ? (
        <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}>
        <Padded>
        <View style={{ flex: 1 }}>
        <Intro
          preview={intro === "replay"}
          onClose={() => {
            const live = intro === "live";
            setIntro("off");
            if (live && me.signedIn) {
              setStack([]);
              goTab("profile");
            }
            /* a replay ends on his profile as a new rower's (ProfileSetup.tsx setNewRowerDemo) */
            if (!live && me.signedIn) {
              setStack([]);
              goTab("profile");
              setNewRowerDemo(true);
            }
          }}
          onFirstRow={() => openLog()}
        />
        </View>
        </Padded>
        </View>
      ) : null}
      {setupOpen ? <SetupSheet onClose={() => setSetupOpen(false)} /> : null}
    </SafeAreaView>
    {monitor || Platform.OS === "ios" ? <BleedProbe /> : null}
    </>
  );
}

/* THE SAFE AREA, MEASURED (src/bleed.ts): a SafeAreaView over the whole window that touches
 * nothing; the view inside it sits where the safe area is. */
function BleedProbe() {
  const win = useWindowDimensions();
  return (
    <SafeAreaView pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: win.width, height: win.height }}>
      <View
        pointerEvents="none"
        style={{ flex: 1 }}
        onLayout={(e) => {
          const l = e.nativeEvent.layout;
          setInsets({ left: Math.round(l.x), top: Math.round(l.y), right: Math.max(0, Math.round(win.width - l.x - l.width)), bottom: Math.max(0, Math.round(win.height - l.y - l.height)) });
        }}
      />
    </SafeAreaView>
  );
}

/* ONE SCREEN OPENED OVER THE TAB. It slides in from the right, covers what
 * is under it with the page's own ground, and leaves the way it came: by
 * the arrow in the bar, or by a swipe that starts at the left edge and
 * drags it off (past a third of the way, or flicked, it goes; short of
 * that it springs back). Only the one on top can be touched. */
/* AN EVENT, OPENED FROM THE EVENTS TAB (owner, 2026-12-13): it pops open over the list, and a drag
 * to the right anywhere on it pulls it away, back to the list. Not under a chart's scrub. */
/* AN EVENT POPS OPEN, AND NOTHING SHOWS THROUGH (owner, 2026-12-15: "it still bounces a little
 * bit, and we get the white lines"). The pop was the whole page sprung from 94% to past 100% and
 * back, faded in: at its edges, and at the top under the head gone black, the white list under it
 * showed as lines, and the overshoot was the bounce. Now the page's ground covers the list, whole
 * and at once, the head's colour from the first frame; only what is on it grows in, from 98%, and
 * stops without going past. Its ground goes on down the strip under the home line, as a page
 * opened over a tab does (Slide, bleed.ts). */
function EventPop({ children, onGone, dark, bare }: { children: ReactNode; onGone: () => void; /* A white on black page: its ground black too. */ dark?: boolean; /* A race: the room is its own pushed screen (RaceRoom.tsx, 12-16c), so the page under it is nothing, and the list shows as it slides. */ bare?: boolean }) {
  const width = useWindowDimensions().width;
  const foot = useFoot();
  const native = Platform.OS !== "web";
  const pop = useRef(new Animated.Value(0)).current;
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(pop, { toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [pop, native]);
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => modals.open === 0 && !scrub.on && g.dx > 10 && g.dx > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => setSideDrag(true),
      onPanResponderMove: (_e, g) => x.setValue(Math.max(0, g.dx)),
      onPanResponderRelease: (_e, g) => {
        setSideDrag(false);
        if (g.dx > width / 3 || g.vx > 0.6) Animated.timing(x, { toValue: width, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => onGone());
        else Animated.spring(x, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start();
      },
      onPanResponderTerminate: () => {
        setSideDrag(false);
        Animated.spring(x, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start();
      },
    }),
  ).current;
  return (
    <Animated.View {...pan.panHandlers} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: bare ? "transparent" : dark ? "#000" : C.paper, transform: [{ translateX: x }] }}>
      {foot && !bare ? <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: "100%", height: foot, backgroundColor: dark ? "#000" : C.paper }} /> : null}
      <Animated.View style={{ flex: 1, opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) }] }}>{children}</Animated.View>
    </Animated.View>
  );
}

function Slide({ children, top, still, width, onGone, hand }: { children: ReactNode; top: boolean; still: boolean; width: number; onGone: () => void; hand: (leave: (() => void) | null) => void }) {
  const foot = useFoot();
  const x = useRef(new Animated.Value(still ? 0 : width)).current;
  const native = Platform.OS !== "web";
  const going = useRef(false);
  useEffect(() => {
    if (!still) Animated.timing(x, { toValue: 0, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [x, still, native]);
  const leave = useCallback(() => {
    if (going.current) return;
    going.current = true;
    Animated.timing(x, { toValue: width, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(() => onGone());
  }, [x, width, native, onGone]);
  useEffect(() => {
    if (top) hand(leave);
  });
  const edge = useRef(
    PanResponder.create({
      /* NOT UNDER A SCRUB (owner, 2026-11-26: "when I'm scrubbing through
       * the stories ... it's also moving the page. In general, anytime we're
       * moving something left or right or scrubbing through something on a
       * page, you probably should also not control that page movement"): a
       * drag that began on a chart or a sideways scroller (ui.tsx scrub)
       * never pulls the page back. */
      onMoveShouldSetPanResponder: (_e, g) => modals.open === 0 && !scrub.on && g.dx > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderGrant: () => setSideDrag(true),
      onPanResponderMove: (_e, g) => x.setValue(Math.max(0, g.dx)),
      onPanResponderRelease: (_e, g) => {
        setSideDrag(false);
        if (g.dx > width / 3 || g.vx > 0.6) leave();
        else Animated.spring(x, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start();
      },
      onPanResponderTerminate: () => {
        setSideDrag(false);
        Animated.spring(x, { toValue: 0, friction: 9, tension: 90, useNativeDriver: native }).start();
      },
    }),
  ).current;
  return (
    <Animated.View pointerEvents={top ? "auto" : "none"} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.paper, transform: [{ translateX: x }] }}>
      {/* Its ground goes on down the strip under the home line (bleed.ts), so the tab under it
          does not show there. */}
      {foot ? <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: "100%", height: foot, backgroundColor: C.paper }} /> : null}
      {children}
      {/* Where a swipe back starts: a strip down the left edge. */}
      <View {...edge.panHandlers} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 22 }} />
    </Animated.View>
  );
}

/* THE BAR AT THE BOTTOM: five white glyphs on a dark rounded bar that
 * floats over the page's ground, and a rounded square of the blue that
 * slides under whichever is open. */
const BAR = 62;
/* The tab row's inset from the bar's ends, the capsule's gap from the bar's
 * ends, and its gap from the bar's top and foot. */
const TAB_PAD = 10;
const TAB_EDGE = 6;
const TAB_AIR = 7;
/* The bar's widest, on an iPad; a phone's is narrower and is as it was. */
const TAB_MAX = 460;
function TabBar({ tab, onTab, small, above }: { tab: Tab; onTab: (t: Tab) => void; small: Animated.Value; /* Rides on the bar, over it: the row in progress. */ above?: ReactNode }) {
  const [w, setW] = useState(0);
  const at = TABS.findIndex((t) => t.id === tab);
  const x = useRef(new Animated.Value(at)).current;
  useEffect(() => {
    /* Eased, not sprung: a spring carries the highlight past the end of the bar. */
    Animated.timing(x, { toValue: at, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start();
  }, [x, at]);
  /* The row stands IN from the bar's ends by PAD, so the end tabs' capsules
   * have room to be centred on their icons; each capsule is its slot plus
   * PAD - EDGE either side, and is EDGE from the bar's end at the ends. */
  const cell = (w - 2 * TAB_PAD) / TABS.length;
  const pill = cell + 2 * (TAB_PAD - TAB_EDGE);
  const { me, asRower, canView, flipView } = useSession();
  const faceTap = useRef(0);
  return (
    /* It floats over the page, which shows around and through it, and draws
       in while a screen is read downward. Made after Instagram's bar, which
       he sent as the reference (2026-11-22: "let's really try to mimic the
       bar of Instagram"): see-through dark glass, a soft capsule the width
       of its slot under the open tab, and the rower's own face where the
       profile is. */
    <Animated.View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 18, paddingBottom: 10, transform: [{ scale: small.interpolate({ inputRange: [0, 1], outputRange: [1, 0.8] }) }, { translateY: small.interpolate({ inputRange: [0, 1], outputRange: [0, 6] }) }] }}>
      {/* ON AN IPAD THE BAR KEEPS A PHONE'S SIZE (src/layout.ts), in the
          middle of the column: five glyphs spread across an iPad's column
          sit too far apart to read as one bar. */}
      <View style={{ width: "100%", maxWidth: TAB_MAX, alignSelf: "center" }}>
      {above}
      <View accessibilityRole="tablist" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ flexDirection: "row", height: BAR, borderRadius: BAR / 2, paddingHorizontal: TAB_PAD, backgroundColor: isDark() ? "rgba(56,56,56,0.9)" : "rgba(21,23,26,0.9)", overflow: "hidden" }, Platform.OS === "web" ? ({ backdropFilter: "blur(14px)" } as object) : null]}>
        {w ? (
          <Animated.View
            pointerEvents="none"
            /* BIGGER, as Instagram's (owner, 2026-11-23: "the highlighting of
               what icon we're on could be slightly larger ... a little bit
               taller and wider, close to the Instagram view of it"), a
               little wider than its slot. CENTRED ON ITS ICON, WITH AIR
               ABOVE AND BELOW (owner, 2026-11-24: "The highlight on the
               button at the home button is like off center, and there
               should be some vertical margin"): it had been pushed in at the
               ends to stay inside the bar, off its icon, and stood 4 points
               from the bar's top and foot. */
            style={{ position: "absolute", top: TAB_AIR, left: 0, width: pill, height: BAR - 2 * TAB_AIR, borderRadius: (BAR - 2 * TAB_AIR) / 2, backgroundColor: "rgba(255,255,255,0.2)", transform: [{ translateX: x.interpolate({ inputRange: TABS.map((_, i) => i), outputRange: TABS.map((_, i) => TAB_EDGE + cell * i) }) }] }}
          />
        ) : null}
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: tab === t.id }}
            onPress={() => {
              /* TWO TAPS ON YOUR FACE: viewing as a rower, or back (owner,
                 2026-11-26; session.tsx flipView). The owner's alone. */
              if (t.id === "profile" && canView) {
                const now = Date.now();
                if (now - faceTap.current < 350) {
                  faceTap.current = 0;
                  flipView();
                  return;
                }
                faceTap.current = now;
              }
              onTab(t.id);
            }}
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            {t.id === "profile" && me.me ? (
              <View style={{ borderCurve: "continuous", borderRadius: 16, borderWidth: 2, borderColor: asRower ? C.accentLight : tab === t.id ? "#fff" : "transparent" }}>
                <Avatar uri={me.avatar} name={me.me.displayName} num={me.me.rowerNumber} size={28} />
              </View>
            ) : (
              <t.Icon color="#fff" size={26} />
            )}
          </Pressable>
        ))}
      </View>
      </View>
    </Animated.View>
  );
}
