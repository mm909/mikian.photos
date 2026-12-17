import { memo, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Animated, BackHandler, Easing, Image, PanResponder, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { pulled } from "../buzz";
import { ROWER_URL } from "../files";
import Svg, { Line, Path, Rect } from "react-native-svg";
import { api, edits, onRowsChanged, type Best, type Blocked, type Counts, type FiveK, type LogRow, type Person, type Profile, type Rel } from "../api";
import { HourGrid, MonthGrid, PaceLine } from "../charts";
import { ChevronIcon, M2dIcon, GridIcon, RingIcon, StatsIcon } from "../icons";
import { arcadeFor } from "../arcade/gate";
import { M2dPanel } from "./M2D";
import { useIsLive, useLiveNow } from "../live/watch";
import { LiveTag } from "./Watch";
import { useSession } from "../session";
import { Chip, Ctl, Dash, Eye, WordMenu, mono } from "../site";
import { C, F, MONTHS, fmtClock, fmtInt, isDark } from "../theme";
import { Avatar, Blocks, Btn, FigTiles, LinkChip, PhotoViewer, RevealCtx, Waiting, modals, scrub, ScrollTop, setSideDrag, Thumb, useLoad, useScrollDir } from "../ui";
import { colW } from "../layout";
import { RowGrid } from "./Feed";
import { Join, SignIn } from "./Account";
import { RaceDayBanner } from "./RaceDay";
import { ShareModal } from "./ShareMenu";
import { FieldCards, YearHeat } from "./Stats";
import { Lab } from "./reviewBits";
import { useWallClock } from "../arcade/BoatArt";
import { grant } from "../arcade/locker";
import { CHEST_COST, UPGRADES, buy, buyChest, costOf, useBoat } from "../arcade/boat";
import { prng } from "../arcade/rng";
import { ChestSheet } from "./Locker";
import { rollChest, wear, type Chest, type Equipped } from "../arcade/skins";
import { TokenArt } from "../arcade/Token";
import { CrawlerCard, GameTabIcon } from "../crawler/Card";
import { StoryRing } from "./Recap";
import { localToday } from "../pacific";
import type { SettingsPage } from "./Settings";
import { FollowButton, RowerDetailsView, RowerMenu, Sheet, type PeopleList } from "./Social";
import { BestsBlock, DragLine, MedalIcon, MetersClimb, Milestones, StatsHead, TelemetryLog, type HeadPick } from "./profileCards";
import { ForceSection } from "./forceShapes";
/* No FINISH SETTING UP on the profile (owner, 2026-12-01: "We no longer need the finish setting
 * up ... we've already finished setting up"): the first touch's About you sets the board; a rower
 * without one is still taken to it by the + (App.tsx). */
import { isSetUp, LogFirstRow, setNewRowerDemo, useNewRowerDemo } from "./ProfileSetup";

/* A ROWER'S PROFILE, the site's /r/[num] on a phone (looks/Profile.tsx and
 * its pieces), in the site's order:
 *
 *   the nameplate: 095 MIKIAN MUSSER, the number grey, on a hairline;
 *   the month word (a menu: every month and all time);
 *   the meters of that month as the big blue odometer, seven wheels, the
 *     leading zeros faint, and "METERS · 6.7 H ON THE ERG" under it;
 *   LOG A ROW, on the rower's own page;
 *   the identity line, and the ledger: time rowed, sessions, average split;
 *   then THE BESTS, THE MONTH, THE PACE, THE FIELD, THE ERG and THE LOG,
 *     each under its eyebrow.
 *
 * UNDER THE NAMEPLATE, ONE LINE THE SITE DOES NOT HAVE (pass 3,
 * 2026-11-21): how many follow the rower and how many they follow, each a
 * way into its list, and at its right, on somebody else's page, the bell
 * and FOLLOW. What else can be done about a rower (block, report) is behind
 * the three dots in the app's top bar; the viewer's own settings are behind
 * the three lines there. A PRIVATE account seen by somebody it has not
 * accepted keeps its totals and shows no rows (owner, 2026-11-20); across
 * a block there is no page at all.
 *
 * TAKEN OFF, on the owner's read of the first version (2026-11-21, "we
 * really just reference the website"): the all-time line with its lifetime
 * tag and the meters to the next one ("it doesn't make sense, at least how
 * it's presented here"), the PRIVATE label, the underlines on the two
 * counts. The name is ONE line, shrunk to fit and cut short only if it
 * still will not ("the name can't be on 2 lines").
 *
 * THREE TABS UNDER THE LEDGER (owner, 2026-11-21: "the profile maybe needs
 * some tabs like the Strava one does ... not having to scroll so far down
 * to look at the log ... one for stats, one for the activities. And then
 * ... maybe it's something about the 100K"):
 *
 *   ROWS    the rower's rows as the feed's own cards, newest first
 *   STATS   the pace, the field, the bests, the telemetry
 *   100K    the month's calendar, and every month against the 100K
 *
 * The followers and the following are STACKED, the figure over its word,
 * as Instagram sets them; the bio sits under them; and on somebody else's
 * page a bell beside FOLLOWING asks to be told when that rower rows.
 *
 * Everything is the view the site computes (api/row100k/app/profile), so a
 * hidden rower is hidden here by the same rule and gets the same dog tag.
 *
 * THE HEAD AND THE FIRST TAB ARE INSTAGRAM'S (owner, 2026-11-22, with his
 * own Instagram page open beside the app: "I need you to rebuild a lot of
 * this Instagram UI. It's just so good"; "we have to make it exactly like
 * Instagram"). What he named, and where it went:
 *
 *   the face at the left, and beside it three counts, the figure over its
 *     word: ROWS ("it's definitely rows, bro. 161 rows"), followers,
 *     following;
 *   the name under them, the black check after it for a rower who has
 *     Telemetry ("it's a black verified check mark");
 *   under the name, where Instagram prints what an account is, THE TOTAL
 *     METERS ROWED, in the secondary grey ("instead of 100X being where
 *     the photographer is, let's put total meters rowed");
 *   the bio; no link to Instagram ("let's not link to their Instagram
 *     anymore"); no highlights;
 *   the first tab a GRID of the rower's photos and nothing else ("the
 *     exact same Instagram grid with just a photo ... none of the stats");
 *   the month word, the meters of that month, the time rowed, the sessions
 *     and the average split moved INTO the stats tab ("I don't want to see
 *     that if I don't have to ... we're always just going to be showing
 *     the total amounts on the main screen").
 *
 * The rower's number is the word in the app's top bar on this page, as it
 * was (App.tsx). The third tab is still the 100K: he had not decided what
 * it becomes ("I kind of want it to be like a trophy case, but not like a
 * badge collector"). Until that day the head was the site's nameplate over
 * the big blue odometer of the month.
 *
 * THE THREE TABS LIE SIDE BY SIDE, AND A DRAG UNDER THE SELECTOR MOVES
 * BETWEEN THEM (owner, 2026-11-22: "if I'm on the Stats tab of the profile
 * and I'm swiping left or right, then that should just swap whether I'm
 * looking at the 100K or the grid view ... those little panels should
 * change. Right now ... it takes me to the rankings page ... it swipes that
 * whole profile through"). A sideways drag that starts under the selector
 * is this page's, and drags the row of the three as the shell drags its
 * own tabs (App.tsx); at either end it is the shell's again ("unless ...
 * I'm on the very far left ... and then I swipe to the right. That should
 * take me to the stats page"), and so is a drag on the head above the
 * selector. The rule under the open tab travels with the finger.
 *
 * A MONTH PICKED IN THE STATS TAB READS THE STATS AGAIN AND NOTHING ELSE
 * (owner, the same day: "why is it that when I select the time frame for
 * the stats section on the profile, it reloads the whole page instead of
 * just ... the stats ... we just can't reload the whole page"). The page
 * was one read keyed by its month, so a new month had nothing to show and
 * the whole screen went to its waiting state. What was last read stays up
 * now, the stats faint under the new word until the month arrives.
 *
 * THE THIRD TAB IS RATINGS, AND THE CALENDAR IS BACK IN THE STATS (owner,
 * 2026-11-24: "the third tab in the player profile. I want to move that
 * stat, the calendar, back to the stats tab, and this tab I need their elo
 * here ... the person's average 5K pace and the standard deviation of that
 * time"). The 100K tab's calendar, and its list of every month against the
 * 100,000 that picks the calendar's month, are the last section of STATS
 * (`Hundred`; since 2026-11-30 the calendar alone, the month arrows at its
 * head, the 100K months on the badges tab). The third tab (`Ratings`) is the rower's 5Ks over
 * all months: the average pace, the spread, how many, and the dots. */

/* M2D IS THE THIRD COLUMN, AND THE GAME A FOURTH FOR THE OWNER ALONE (owner,
 * 2026-11-25: "let's replace where our current thing for game is. That will
 * be the third column. On mine, let's give me 4 columns, but let's just hide
 * the game column ... for everyone else except for me"). The game column is
 * RATINGS (the arcade's Elo, the boat, the 5K spread); it is drawn for whom
 * the arcade is drawn (arcade/gate.ts). M2D is screens/M2D.tsx M2dPanel. */
/* ON SOMEBODY ELSE'S PAGE THE FOURTH IS INFO, FOR AN ADMIN (owner,
 * 2026-11-28: "I don't care about their 5K page. Rowers ... can't see their
 * 5K page anyways, so make that the info section and have that just be
 * visible from me"): what the site keeps about them (Social.tsx
 * RowerDetailsView), where their Ratings stood. His own page keeps Ratings. */
/* MILESTONES IS THE THIRD (owner, 2026-11-29: "we need a badge system ...
 * another tab on their profile"): the badges, earned and to come, for
 * everybody whose rows are open to the viewer (profileCards.tsx). */
const ALL_SUBS = ["rows", "stats", "badges", "m2d", "ratings", "info"] as const;
type Sub = (typeof ALL_SUBS)[number];
/* BADGES ARE THE OWNER'S UNTIL HE SAYS (owner, 2026-11-30: "hide the
 * badges from everyone. ATM we only have test users"): the tab is drawn for
 * an admin alone; the 100K months stay off the stats for now. */
/* AND ON HIS OWN PAGE TOO (owner, 2026-12-11: "you know how I have an info page for every [rower]?
 * Also give me that info page on mine"): an admin's own page has Info as well, after Ratings,
 * which it keeps; on somebody else's, Info still stands where Ratings was. */
const subsFor = (game: boolean, info: boolean, admin: boolean, self = false): readonly Sub[] => ALL_SUBS.filter((t) => (t === "info" ? info : t === "ratings" ? game && (self || !info) : t === "badges" ? admin : true));

const m2 = (s: number) => fmtClock(s, false);

/* A COLUMN OUT OF SIGHT IS NOT DRAWN AGAIN (owner, 2026-11-29: "between the
 * profile tabs, it's just a little bit laggy"): every column is built once
 * the page settles, and each change of tab drew all of them again, the
 * gallery, the charts and the badges together. Now only the one in view (or
 * being built toward) follows the page; the rest keep what they last drew
 * until they are in view again. */
const Frozen = memo(
  function Frozen({ children }: { live: boolean; children: ReactNode }) {
    return <>{children}</>;
  },
  (_was, next) => !next.live,
);

export function ProfileScreen({
  num,
  onLog,
  onRow,
  onPeople,
  menu,
  onMenu,
  onGone,
  onErg,
  onScrollDir,
  onBest,
  onPlus,
  onEdit,
  onSettings,
  onLocker,
  onM2dFaq,
  startSub,
  onWatch,
  onTelemetryLog,
  onDragFactor,
  onSetup,
  onLogByHand,
}: {
  /* FINISH SETTING UP YOUR PROFILE, pressed: the panel (App.tsx holds it). */
  onSetup?: () => void;
  /* VIEW LOG under the telemetry log's three: the whole log, its own page. */
  onTelemetryLog?: (num: number, device?: string) => void;
  /* TELEMETRY · DRAG FACTOR, its own page (owner, 2026-12-02; profileCards.tsx DragFactorScreen). */
  onDragFactor?: (num: number) => void;
  /* The column to open on (PICK MY CHARITY opens the M2D one). */
  startSub?: "rows" | "stats" | "badges" | "m2d" | "ratings";
  num?: number;
  /* The arcade tab's CHANGE THE LOOK: the locker. */
  onLocker?: () => void;
  onM2dFaq?: () => void;
  /* EDIT PROFILE, pressed on the rower's own page: the account's settings. */
  onEdit?: () => void;
  /* A page of the settings, for the bell's question (2026-11-23). */
  onSettings?: (page: SettingsPage) => void;
  /* Whether this rower wears the black check, for the bar over the page. */
  onPlus?: (num: number, on: boolean) => void;
  /* LOG YOUR FIRST ROW's two buttons (owner, 2026-12-01): the log, looking
     for monitors; and the log open on the by-hand form. */
  onLog?: () => void;
  onLogByHand?: () => void;
  onRow?: (id: string) => void;
  onPeople?: (list: PeopleList, num?: number) => void;
  /* The three dots in the top bar, pressed (App.tsx holds it). */
  menu?: boolean;
  onMenu?: (open: boolean) => void;
  /* The rower was deleted from here: leave the page. */
  onGone?: () => void;
  /* An erg piece that no logged row is tied to: open the session itself. */
  onErg?: (id: string) => void;
  onScrollDir?: (down: boolean) => void;
  /* A best, pressed: the rower's own ranking for it. */
  onBest?: (num: number, key: string) => void;
  /* The LIVE mark under the face, pressed: the rower watched live. */
  onWatch?: (num: number) => void;
}) {
  const dir = useScrollDir(onScrollDir);
  const { ready, me } = useSession();
  const setUp = isSetUp(me.me?.division);
  const demo = useNewRowerDemo();
  /* the replay's new rower: not set up until its SET UP is pressed (nothing is saved) */
  const [demoSet, setDemoSet] = useState(false);
  useEffect(() => {
    if (!demo) setDemoSet(false);
  }, [demo]);
  /* The columns this viewer gets: the game only where the arcade is drawn. */
  const own = num === undefined;
  const self = own || num === me.me?.rowerNumber;
  const info = !!me.isAdmin && !!me.me;
  const subsRef = useRef<readonly Sub[]>(subsFor(arcadeFor(me), info, !!me.isAdmin, self));
  subsRef.current = subsFor(arcadeFor(me), info, !!me.isAdmin, self);
  /* ALL TIME FIRST (owner, 2026-11-23: "On the stats page on the profile,
   * we should default to all-time first"). */
  const [period, setPeriod] = useState<string>("all");
  const mine = me.me?.rowerNumber;
  const path = `/api/row100k/app/profile?${own ? "" : `num=${num}&`}${period ? `m=${period}` : ""}`;
  const { data, error, loading, reload } = useLoad(
    () => (own && mine == null ? Promise.resolve(null) : api<{ profile?: Profile; blocked?: Blocked }>(path)),
    [path, mine, own ? edits.n : 0],
    own && mine == null ? null : path,
  );
  /* How the two stand after a press here, until the page is read again. */
  const [live, setLive] = useState<{ rel: Rel; counts: Counts } | null>(null);
  const [sharing, setSharing] = useState(false);
  /* How wide the field's cards are, to page across. */
  const [fieldW, setFieldW] = useState(0);
  /* SESSIONS FIRST (owner, 2026-12-09: "it should probably default to maybe should it be sessions?
     I don't think it should default to meters rowed"). */
  const [headPick, setHeadPick] = useState<HeadPick>("sessions");
  const [tab, setTab] = useState<Sub>("rows");
  /* Counts up while the end of the page is near, for the gallery. */
  const [near, setNear] = useState(0);
  const nearAt = useRef(0);
  useEffect(() => setLive(null), [data]);
  /* What was last read of this rower stays up while another month of them
   * is read. */
  const who = own ? `me${mine ?? ""}` : `r${num}`;
  const keep = useRef<{ who: string; d: NonNullable<typeof data> } | null>(null);
  if (data) keep.current = { who, d: data };
  const held = data ?? (keep.current?.who === who ? keep.current.d : null);
  const turning = !data && !!held;
  const shown = held?.profile;

  /* The three tabs as one row, dragged: `pos` is which is in view, counted
   * in tabs. Only the one in view and the one dragged toward are mounted. */
  const win = useWindowDimensions();
  const paneW = colW(win.width);
  const paneRef = useRef(paneW);
  paneRef.current = paneW;
  const tabRef = useRef<Sub>(tab);
  tabRef.current = tab;
  const at = subsRef.current.indexOf(tab);
  const pos = useRef(new Animated.Value(at)).current;
  const [peek, setPeek] = useState<Sub | null>(null);
  const peekRef = useRef<Sub | null>(null);
  /* NOTHING JUMPS AS A COLUMN LANDS (owner, 2026-11-29: "there's always a
   * bit of a jump, it's a little jittery"). The column in view holds the
   * page's height, so landing on a shorter one cut the page short under
   * where it stood and the page was pulled up to its new end (ui.tsx
   * useScrollDir); and the column coming in was laid at the selector, off
   * the top of the screen when the page had been read down. Now the page
   * keeps the height it needs where it stands, the column coming in is laid
   * at the top of the screen, and the page lands with the selector just
   * over it, as Instagram's does. */
  const scrollY = useRef(0);
  const viewH = useRef(win.height);
  const selY = useRef(0);
  const boxY = useRef(0);
  const [lift, setLift] = useState(0);
  const liftRef = useRef(0);
  liftRef.current = lift;
  const [floor, setFloor] = useState(0);
  const sv = useRef<{ scrollTo?: (o: { y: number; animated?: boolean }) => void } | null>(null);
  /* A chart a pick changed, brought on screen (ui.tsx useReveal). */
  const revealBy = useCallback((dy: number) => {
    if (Math.abs(dy) < 4) return;
    sv.current?.scrollTo?.({ y: Math.max(0, scrollY.current + dy), animated: true });
  }, []);
  const landTo = useRef<number | null>(null);
  const hold = useCallback(() => {
    const l = Math.max(0, Math.round(scrollY.current - selY.current));
    if (l !== liftRef.current) setLift(l);
  }, []);
  const land = useCallback(() => {
    const l = liftRef.current;
    const y = l > 0 ? selY.current : scrollY.current;
    setFloor(Math.max(0, Math.ceil(y + viewH.current - boxY.current - 140)));
    if (l > 0) {
      landTo.current = selY.current;
      setLift(0);
    }
  }, []);
  useLayoutEffect(() => {
    const y = landTo.current;
    if (y === null) return;
    landTo.current = null;
    sv.current?.scrollTo?.({ y, animated: false });
  }, [tab]);
  /* Whether there are tabs to drag: not on a private or a hidden page. */
  const swipeOk = useRef(false);
  swipeOk.current = false;
  useEffect(() => {
    pos.setValue(at);
  }, [pos, at]);
  /* One place for where a tab stands, and a glide that is cut short is
   * finished on the spot: App.tsx says why (the page that came up blank). */
  const glide = useRef<number | null>(null);
  const settle = useCallback(() => {
    const to = glide.current;
    if (to === null) return;
    glide.current = null;
    pos.stopAnimation();
    pos.setValue(to);
    peekRef.current = null;
    setPeek(null);
    if (subsRef.current[to] !== tabRef.current) {
      land();
      tabRef.current = subsRef.current[to];
      setTab(subsRef.current[to]);
    } else if (liftRef.current) setLift(0);
  }, [pos, land]);
  const glideTo = useCallback(
    (to: number, ms: number) => {
      glide.current = to;
      /* ON THE PHONE'S OWN THREAD (owner, 2026-11-26, of swiping the
       * profile's tabs: "it's pretty laggy ... chunky ... it just is not
       * smooth"): the glide no longer waits on the app's script. */
      Animated.timing(pos, { toValue: to, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start(({ finished }) => {
        if (finished && glide.current === to) settle();
      });
    },
    [pos, settle],
  );
  /* At once, for the column a page opens on. */
  const jumpTab = useCallback(
    (t: Sub) => {
      glide.current = null;
      pos.stopAnimation();
      pos.setValue(subsRef.current.indexOf(t));
      peekRef.current = null;
      setPeek(null);
      tabRef.current = t;
      setTab(t);
    },
    [pos],
  );
  /* A TAP SLIDES (owner, 2026-11-26: "when I tap the icon at the top of the
   * tab, we jump to the page rather than slide to it"): the same glide a
   * swipe ends in. */
  const pickTab = useCallback(
    (t: Sub) => {
      const to = subsRef.current.indexOf(t);
      if (to < 0) return;
      if (t === tabRef.current && glide.current === null) return;
      hold();
      glideTo(to, 280);
    },
    [glideTo, hold],
  );
  /* THE PROFILE TAB PRESSED AGAIN ON THE STATS GOES TO THE GALLERY (owner, 2026-12-15: "if I'm on
   * the user profile, but I'm looking at the stats tab and I click the user profile on the
   * navigation bar again, it should probably go to the gallery"), in ROW Dev. The page goes to its
   * top as on every second press (ui.tsx ScrollTop); on the gallery that is all it does. */
  const topAsk = useContext(ScrollTop);
  const topSeen = useRef(topAsk);
  useEffect(() => {
    if (topAsk === topSeen.current) return;
    topSeen.current = topAsk;
    if (!own || tabRef.current !== "stats") return; /* everyone's (owner, 2026-12-17: "can go live") */
    scrollY.current = 0;
    pickTab("rows");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topAsk]);
  /* EVERY COLUMN READY BEFORE THE FINGER (owner, the same day: "laggy"): a
   * swipe used to build the column it moved toward as it began, and the
   * drag stuttered while it did. Once the page has settled, the others are
   * built behind it, out of sight. */
  const [allBuilt, setAllBuilt] = useState(false);
  const allBuiltRef = useRef(false);
  allBuiltRef.current = allBuilt;
  useEffect(() => {
    const h = setTimeout(() => setAllBuilt(true), 700);
    return () => clearTimeout(h);
  }, []);
  useEffect(() => {
    if (startSub && subsRef.current.includes(startSub)) jumpTab(startSub);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const swipe = useRef(
    PanResponder.create({
      /* TAKEN BEFORE THE PAGE SCROLLS (owner, 2026-12-01: "if I'm swiping left and right,
       * sometimes there's some vertical movement ... it's really hard to scroll left. I have to ...
       * go really slow"): a drag that is plainly sideways is claimed in the capture phase, ahead
       * of the page's own up-and-down scroll, at 14 points and half again as wide as it is tall
       * (it waited for 28 points and more than twice, by when a quick swipe had been read as a
       * scroll). A chart being scrubbed still keeps its drag (scrub.on). */
      onMoveShouldSetPanResponderCapture: (_e, g) => {
        if (!swipeOk.current || modals.open !== 0 || scrub.on) return false;
        if (!(Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5)) return false;
        /* Past either end there is no tab of this page: the drag is left
         * for the shell, which moves to the tab beside the profile. */
        const i = glide.current ?? subsRef.current.indexOf(tabRef.current);
        return g.dx < 0 ? i < subsRef.current.length - 1 : i > 0;
      },
      onPanResponderTerminationRequest: () => false,
      /* The page does not scroll up and down under a drag across it. */
      onPanResponderGrant: () => {
        settle();
        hold();
        setSideDrag(true);
      },
      onPanResponderMove: (_e, g) => {
        const i = subsRef.current.indexOf(tabRef.current);
        pos.setValue(Math.max(0, Math.min(subsRef.current.length - 1, i - g.dx / paneRef.current)));
        const n = i + (g.dx < 0 ? 1 : -1);
        const want = n >= 0 && n < subsRef.current.length ? subsRef.current[n] : null;
        if (peekRef.current !== want) {
          peekRef.current = want;
          /* Built already, it needs no new drawing of the page mid-drag. */
          if (!allBuiltRef.current) setPeek(want);
        }
      },
      onPanResponderRelease: (_e, g) => {
        setSideDrag(false);
        const i = subsRef.current.indexOf(tabRef.current);
        const far = Math.abs(g.dx) > paneRef.current * 0.28 || Math.abs(g.vx) > 0.5;
        glideTo(Math.max(0, Math.min(subsRef.current.length - 1, far ? i + (g.dx < 0 ? 1 : -1) : i)), 220);
      },
      onPanResponderTerminate: () => {
        setSideDrag(false);
        glideTo(subsRef.current.indexOf(tabRef.current), 180);
      },
    }),
  ).current;
  useEffect(() => {
    if (shown) onPlus?.(shown.rower.rowerNumber, !!shown.plus);
    // The page's own word about its rower, once it is read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown?.rower.rowerNumber, shown?.plus]);

  if (own && ready && !me.signedIn)
    return (
      <View style={{ flex: 1 }}>
        <SignIn why="Your profile, your rows and logging a row need your account. The feed, the board and the stats are open to everyone." />
      </View>
    );
  if (own && ready && me.signedIn && !me.me) return <Join />;
  if (!held) return <Waiting error={error} onRetry={reload} />;
  if (held.blocked) return <BlockedPage b={held.blocked} onChange={reload} />;
  if (!held.profile) return <Waiting error="That profile could not be read." onRetry={reload} />;
  const p = held.profile;
  const t = p.totals;
  const rel = live?.rel ?? p.rel;
  const counts = live?.counts ?? p.counts;
  const locked = !!p.rel.locked;
  /* Only the bests there are: a distance never rowed is not a line. */
  const rowed = p.bests.filter((b) => b.sub !== "not yet rowed" && b.value !== "—");

  swipeOk.current = !locked && !p.masked;
  const panel = (sub: Sub): ReactNode =>
    sub === "rows" ? (
      /* LOG YOUR FIRST ROW (owner, 2026-12-01: "this landing page can just
         be honestly like the log instructions and also a call to manually
         log a row"): their own page with no rows yet is the log's steps and
         its two buttons (ProfileSetup.tsx LogFirstRow). A rower with no
         board yet gets a small FINISH SETTING UP over it. */
      <>
        {own && p.isMe && demo ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="End the new rower preview" onPress={() => setNewRowerDemo(false)} style={{ alignSelf: "center", marginTop: 10, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: C.tint }}>
              <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.4, color: C.accent }}>REPLAY · A NEW ROWER · END</Text>
            </Pressable>
            <LogFirstRow onConnect={() => onLog?.()} onByHand={() => (onLogByHand ?? onLog)?.()} />
          </>
        ) : null}
        {own && p.isMe && demo ? null : <RowGrid num={p.rower.rowerNumber} mine={p.isMe} onRow={(id) => onRow?.(id)} more={near} empty={own && p.isMe && onLog ? <LogFirstRow onConnect={onLog} onByHand={onLogByHand ?? onLog} /> : undefined} />}
      </>
    ) : sub === "badges" ? (
      <Milestones num={p.rower.rowerNumber} />
    ) : sub === "info" ? (
      <RowerDetailsView num={p.rower.rowerNumber} />
    ) : sub === "ratings" ? (
      <Ratings p={p} onLocker={onLocker} />
    ) : sub === "m2d" ? (
      <M2dPanel num={p.rower.rowerNumber} own={p.isMe} onFaq={onM2dFaq} />
    ) : (
          <>
          {/* WHICH MONTH, and that month's figures, here and not in the
              head (owner, 2026-11-22). The word is the menu. */}
          {/* A centred button with a caret, as on the stats tab (owner,
              2026-11-23: "I just didn't like how the all-time looks on the
              profile"). */}
          {/* Back at the left, as a button (owner, 2026-11-23: "I don't
              really like the placement there in the middle ... maybe just
              back to the left"). */}
          {/* The time frame and the four figures, one head in the bests'
              look (owner, 2026-11-29; profileCards.tsx StatsHead). */}
          <StatsHead
            menu={<WordMenu options={p.periodOptions} value={turning && period ? period : p.period.key} onPick={setPeriod} ariaLabel="Which time frame" chip />}
            reading={turning}
            meters={t?.meters ?? 0}
            sessions={t?.sessions ?? 0}
            seconds={t?.seconds ?? 0}
            pick={headPick}
            onPick={setHeadPick}
            can={{ split: p.paceCurve.length >= 2, time: !!p.weekHours, sessions: Object.keys(p.byDay ?? {}).length > 0, meters: Object.keys(p.byDay ?? {}).length > 0 }}
          />
          {/* The month before, faint, until the one picked is read. */}
          <View pointerEvents={turning ? "none" : "auto"} style={{ opacity: turning ? 0.3 : 1 }}>
          <HeadChart p={p} pick={headPick} />

          {/* THE BESTS, above the field, and only the ones there are (owner,
              2026-11-21: "if I haven't rowed a 10K yet or a 5K, then on the
              best, let's hide it"; 2026-11-29: "the bests should be above
              these charts ... above the field"); graph first since
              2026-11-29 (profileCards.tsx). */}
          <BestsBlock p={p} bests={rowed} onBest={onBest ? (key) => onBest(p.rower.rowerNumber, key) : undefined} />

          {p.field ? (
            <>
              <Eye left="The field" right={`${fmtInt(p.field.field.sessions)} rows · ${p.field.field.rowers} rowers`} />
              {/* The two standings side by side (owner, 2026-11-21: "average
                  row and average pace might be able to get moved on the same
                  line"). */}
              {/* In tiles, the stats head's and the bests' look (owner,
                  2026-11-29: "Let's put them into some nice looking
                  boxes"); they were two cells between ink rules. */}
              {/* The stats tab's own cards, the rower first and everyone a
                  swipe away (owner, 2026-11-23: "make the user page ... the
                  exact same KDEs ... but starts with their data, and then
                  swiping is everyone else's data"). */}
              {/* The two averages are the switch for the one curve under
                  them, and the 5K and 10K the same (owner, 2026-11-30;
                  Stats.tsx FieldCards). */}
              <View onLayout={(e) => setFieldW(Math.round(e.nativeEvent.layout.width))}>
                <FieldCards
                  w={fieldW}
                  youFirst
                  lengthCell={{ k: "Average row", v: fmtInt(p.field.you.avgLen), u: "m", line: `Longer than ${p.field.you.lenPct}%` }}
                  paceCell={{ k: "Average pace", v: m2(p.field.you.avgPace), u: "/500m", line: `Faster than ${p.field.you.pacePct}%` }}
                  field={p.field.field}
                  you={p.field.you}
                  distances={p.field.distances.map((d) => ({ meters: d.meters, label: d.label, field: d.field, fieldN: d.fieldN, you: d.you, youN: d.youN }))}
                />
              </View>
            </>
          ) : null}

          {p.paceCurve.length < 2 && !p.field && !rowed.length && !p.ergRows.length ? <Text style={[mono(11, false, C.gray), { paddingVertical: 20 }]}>The stats fill in with the first timed rows.</Text> : null}
          {/* THE CALENDAR, BACK IN THE STATS (owner, 2026-11-24: "move that
              stat, the calendar, back to the stats tab"): the month's meters
              a day, the arrows to another month at its head (2026-11-30;
              the list of every month against the 100K is the badges' now).
              Read over all months, whatever time frame is picked.
              Before the telemetry log (owner, 2026-11-29: "the November,
              the calendar should go before the telemetry log"). */}
          <Hundred p={p} />

          {/* THE FORCE CURVE (owner, 2026-11-30: "we should have a section on
              the user stat page for the force curve. Compare it to the
              optimal show our variations?"): the latest recorded rows'
              average stroke, its band and each row's own line, over the
              ideal (forceShapes.tsx ForceSection). */}
          {p.ergRows.length ? <View style={{ marginTop: 8 }}><ForceSection num={p.rower.rowerNumber} period={p.period.key} /></View> : null}

          {/* THE TELEMETRY LOG (owner, 2026-11-21: "instead of the erg, let's
              label that telemetry"; cards, 2026-11-29; the newest three and
              VIEW LOG, the same day): each piece opens the page of its row. */}
          {/* The drag they row at and the range to row in, on their own
              page (owner, 2026-11-30; profileCards.tsx DragLine). Off the
              top the same day ("drag factor can get removed from the
              top"): it sits over the recordings it is read from. */}
          {/* Room under the calendar (owner, 2026-11-30: "it needs a little more space below the cal"). */}
          {p.isMe && p.ergRows.length ? <View style={{ marginTop: 22 }}><DragLine num={p.rower.rowerNumber} onOpen={onDragFactor ? () => onDragFactor(p.rower.rowerNumber) : undefined} /></View> : null}
          {p.ergRows.length ? <TelemetryLog p={p} onRow={onRow} onErg={onErg} onAll={onTelemetryLog ? () => onTelemetryLog(p.rower.rowerNumber) : undefined} /> : null}
          {p.isMe ? <MonitorsRowed onOpen={onTelemetryLog ? (device) => onTelemetryLog(p.rower.rowerNumber, device) : undefined} /> : null}
          </View>
          </>
    );

  return (
    <ScrollView
      {...dir}
      ref={(r) => {
        dir.ref(r);
        sv.current = r as typeof sv.current;
      }}
      /* THE GALLERY GOES ON AS IT IS READ (owner, 2026-11-23: "there's a
         button down there that says more rows. I don't want that. I want
         that continuous loading page"): as the end of the page comes near,
         the grid is told, and it shows its next rows (Feed.tsx RowGrid). */
      onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
        dir.onScroll(e);
        const n = e.nativeEvent;
        scrollY.current = n.contentOffset.y;
        viewH.current = n.layoutMeasurement.height;
        if (tabRef.current !== "rows" || n.contentOffset.y + n.layoutMeasurement.height < n.contentSize.height - 900) return;
        const now = Date.now();
        if (now - nearAt.current < 350) return;
        nearAt.current = now;
        setNear((x) => x + 1);
      }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 140 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={pulled(reload)} tintColor={C.ink} />}>
      {own && p.isMe ? <RaceDayBanner /> : null}
      <SocialLine
        p={p}
        rel={rel}
        counts={counts}
        onPeople={onPeople}
        onRow={onRow}
        onSettings={onSettings}
        onWatch={onWatch}
        onShare={() => setSharing(true)}
        onChange={(r) => {
          setLive(r);
          /* A follow that opened a private page: read it again. */
          if (r.rel.following !== p.rel.following) reload();
        }}
      />
      {/* SHARE OPENS SHAREABLES, on anybody's page (owner, 2026-12-01: "that
          share button should bring up the shareables. Definitely"), with the
          page's own address on its copy-link button at the top right. On
          somebody else's page it opens on the month: the site draws a
          rower's own deck for that rower (and an admin) only, so YOU there
          is the viewer's. */}
      {sharing ? <ShareModal rower={p.isMe ? undefined : { num: p.rower.rowerNumber, name: p.rower.displayName }} link={ROWER_URL(p.rower.rowerNumber)} onClose={() => setSharing(false)} /> : null}
      {menu && onMenu && !p.isMe ? <RowerMenu num={p.rower.rowerNumber} name={p.rower.displayName} rel={rel} adminId={p.adminId} onClose={() => onMenu(false)} onRel={setLive} onBlocked={reload} onGone={() => onGone?.()} /> : null}

      {p.masked ? (
        <DogTag p={p} />
      ) : (
        <>
          {/* Two buttons side by side, as Instagram sets them (owner,
              2026-11-22, of SHARE alone across the page: "it's just so
              large ... what are the other actions that we could even take
              there?"): EDIT PROFILE, which is the account's settings, and
              SHARE, the rower's own stickers. */}
          {p.isMe ? (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
              {onEdit ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Edit your profile" onPress={onEdit} style={({ pressed }) => ({ flex: 1, alignItems: "center", justifyContent: "center", height: 32, borderCurve: "continuous", borderRadius: 8, backgroundColor: C.pale, opacity: pressed ? 0.6 : 1 })}>
                  <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: C.ink }}>Edit profile</Text>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" accessibilityLabel="Your shareables" onPress={() => setSharing(true)} style={({ pressed }) => ({ flex: 1, alignItems: "center", justifyContent: "center", height: 32, borderCurve: "continuous", borderRadius: 8, backgroundColor: C.pale, opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: C.ink }}>Share</Text>
              </Pressable>
              {/* No POSTERS beside it (owner, 2026-11-29: "This posters tab
                  on the profile ... is now condensed into the shareables
                  menu"): the posters are SHAREABLES' last chip. */}
            </View>
          ) : null}

          {locked ? (
            <View style={{ borderWidth: 2, borderColor: C.ink, padding: 18, marginTop: 30 }}>
              <Text style={mono(12, true)}>Private account</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 8 }}>
                {rel.following === "pending" ? "Your request is waiting. The rows open when it is accepted." : "The rows and photos are shown to followers this rower has accepted."}
              </Text>
            </View>
          ) : null}

          {locked ? null : (
            <View onLayout={(e) => (selY.current = e.nativeEvent.layout.y)}>
              <Tabs value={tab} onPick={pickTab} pos={pos} width={paneW - 32} subs={subsRef.current} />
            </View>
          )}
        </>
      )}

      {/* UNDER THE SELECTOR: the tab in view, and during a drag the one
          beside it, each moved by the finger. The one in view keeps its
          place in the page and the other is laid over the same ground
          beside it, so nothing under the finger changes height mid-drag (a
          page that grew then moved itself, and in a browser that movement
          ended the drag). Tall enough that a drag under a short tab is
          still a drag on it. */}
      {locked || p.masked ? null : (
        <View {...swipe.panHandlers} onLayout={(e) => (boxY.current = e.nativeEvent.layout.y)} style={{ marginHorizontal: -16, overflow: "hidden", minHeight: Math.max(360, win.height - 300, floor) }}>
          {subsRef.current.map((t, i) =>
            t === tab || t === peek || allBuilt ? (
              <Animated.View
                key={t}
                pointerEvents={t === tab ? "auto" : "none"}
                style={[
                  t === tab ? null : { position: "absolute", left: 0, top: lift, width: paneW },
                  { paddingHorizontal: t === "rows" ? 0 : 16, transform: [{ translateX: pos.interpolate({ inputRange: [0, subsRef.current.length - 1], outputRange: [i * paneW, (i - (subsRef.current.length - 1)) * paneW] }) }] },
                ]}
              >
                <Frozen live={t === tab || t === peek}><RevealCtx.Provider value={revealBy}>{panel(t)}</RevealCtx.Provider></Frozen>
              </Animated.View>
            ) : null,
          )}
        </View>
      )}
      {p.masked && !locked ? <Log p={p} onRow={onRow} /> : null}
    </ScrollView>
  );
}

/* THE HEAD, as Instagram sets one: the face, and beside it the name and
 * the three counts, each a figure over its word (ROWS is not a way
 * anywhere; the other two open their lists). Under them the bio, and on
 * somebody else's page FOLLOW and SHARE, with the bell beside them once
 * they are followed.
 *
 * EVERY METER THE ROWER HAS LOGGED IS AFTER THE NAME, on its line (owner,
 * 2026-11-23: "I want it to be a little more prominent ... it should just
 * say that number meters, not meters rowed ... let's put it after the
 * person's name ... their name, hyphen, and then their total number
 * lifetime. And we could probably just put an M"): "Ada Lovelace - 412,300
 * m", the figure in the heavier face. Until that day it was a grey line of
 * its own under the face, "412,300 meters rowed".
 *
 * FOLLOW IS HALF THE WIDTH ("I also don't like how long this follow button
 * is. Like it's so massive ... the follow button and the following button
 * are too big. I don't know if we can come up with some other options"):
 * it was one bar across the page. It is now one of two, as the rower's own
 * page has EDIT PROFILE and SHARE: FOLLOW, in the blue until it is
 * pressed, and SHARE, which opens Shareables (until 2026-12-01 it handed
 * the address of this rower's page to the share sheet; that is under the
 * dots now). SHARE beside it is MINE. */
function SocialLine({ p, rel, counts, onPeople, onChange, onRow, onSettings, onWatch, onShare }: { p: Profile; rel: Rel; counts: Counts; onPeople?: (list: PeopleList, num?: number) => void; onChange: (r: { rel: Rel; counts: Counts }) => void; onRow?: (id: string) => void; onSettings?: (page: SettingsPage) => void; onWatch?: (num: number) => void; onShare: () => void }) {
  const { me } = useSession();
  const n = p.rower.rowerNumber;
  /* ROWING NOW (owner, 2026-11-29: "when someone is rowing live, show them
   * as LIVE"): LIVE under the face, and a press on it watches them
   * (screens/Watch.tsx). Who is on the water is read every ten seconds
   * while a profile is up (live/watch.ts). */
  useLiveNow(!!onWatch && !!me.me);
  const isLive = useIsLive(n) && !!onWatch;
  const count = (v: number, word: string, list?: PeopleList) => (
    <Pressable accessibilityRole={list ? "link" : "text"} accessibilityLabel={`${v} ${word}`} onPress={() => list && onPeople?.(list, n)} disabled={!list || !onPeople} hitSlop={8} style={{ flex: 1 }}>
      <Text style={{ fontFamily: F.semi, fontSize: 16, lineHeight: 21, color: C.ink, fontVariant: ["tabular-nums"] }}>{fmtInt(v)}</Text>
      <Text numberOfLines={1} style={{ fontFamily: F.sans, fontSize: 13.5, color: C.ink }}>
        {word}
      </Text>
    </Pressable>
  );
  /* THE BELL on this rower: told when they log a row (and when they pass
   * me), or not. Off until pressed. */
  const [ringing, setRinging] = useState(false);
  const set = async (on: boolean) => {
    setRinging(true);
    try {
      onChange(await api<{ rel: Rel; counts: Counts }>("/api/row100k/app/follow", { body: { num: n, action: "bell", on } }));
    } catch {
      /* The bell stays as it was; a second press tries again. */
    }
    setRinging(false);
  };
  /* ON FOR EVERYBODY, OFF FOR ONE (owner, 2026-11-23: "If you have the
   * setting for all notifications ... the notification bell is on for every
   * rower. And if we have that setting turned on and we turn off the
   * notification button, we should give them ... a pop-up that says, you
   * have notifications turned on for everyone. Do you want to turn off for
   * just this rower? ... or go to settings and you can change it"). */
  const ring = () => {
    if (!(rel.bell && rel.bellAll)) return void set(!rel.bell);
    const name = p.rower.displayName;
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.confirm(`Notifications are on for every rower. Turn them off for ${name} only?`)) void set(false);
      return;
    }
    Alert.alert("Notifications are on for everyone", `You're told about every row. Turn that off for ${name} only, or change it for everyone in Settings.`, [
      { text: `Off for ${name}`, onPress: () => void set(false) },
      ...(onSettings ? [{ text: "Open Settings", onPress: () => onSettings("notifications") }] : []),
      { text: "Cancel", style: "cancel" as const },
    ]);
  };
  const rows = p.lifetime?.sessions ?? p.sessions;
  /* To his screenshot of it: the name beside the face with the three
   * counts under it, each set from its own left edge; then, under the
   * face, the line in grey, and the bio. The check is in the bar over the
   * page, after the number (App.tsx), where Instagram has it. */
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", columnGap: 18 }}>
        <View>
          <StoryRing num={p.rower.rowerNumber} size={88} onRow={onRow}>
            <Avatar uri={p.avatar} name={p.rower.displayName} num={p.rower.rowerNumber} size={88} />
          </StoryRing>
          {isLive ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${p.rower.displayName} is rowing now. Watch live.`} onPress={() => onWatch?.(n)} hitSlop={10} style={({ pressed }) => ({ position: "absolute", bottom: -6, left: 0, right: 0, alignItems: "center", opacity: pressed ? 0.6 : 1 })}>
              <LiveTag small />
            </Pressable>
          ) : null}
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", marginBottom: 8 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.sans, fontSize: 14, color: C.ink, flexShrink: 1 }}>
              {p.rower.displayName}
            </Text>
            {p.lifetime ? (
              <>
                {/* The hyphen has its room as a margin: a browser folds a
                    space at the start of a line of type away. */}
                <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.ink, marginHorizontal: 5 }}>-</Text>
                <Text numberOfLines={1} accessibilityLabel={`${fmtInt(p.lifetime.meters)} meters`} style={{ fontFamily: F.semi, fontSize: 14, color: C.ink, fontVariant: ["tabular-nums"] }}>
                  {fmtInt(p.lifetime.meters)} m
                </Text>
              </>
            ) : null}
          </View>
          <View style={{ flexDirection: "row" }}>
            {count(rows, rows === 1 ? "row" : "rows")}
            {count(counts.followers, counts.followers === 1 ? "follower" : "followers", "followers")}
            {count(counts.following, "following", "following")}
          </View>
        </View>
      </View>
      {p.bio ? <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: C.ink, marginTop: 10 }}>{p.bio}</Text> : null}
      {!p.isMe && me.me ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14 }}>
          <FollowButton block num={n} state={rel.following} onChange={onChange} />
          {/* SHAREABLES, NOT THE LINK (owner, 2026-12-01: "let's put the
              share, like the link to the accounts in the 3 dot options, and
              then let's move the shareables to the front"): the link is
              SHARE PROFILE LINK under the dots (Social.tsx RowerMenu) and the
              copy-link button in Shareables. */}
          <Pressable accessibilityRole="button" accessibilityLabel="Shareables" onPress={onShare} style={({ pressed }) => ({ flex: 1, alignItems: "center", justifyContent: "center", height: 32, borderCurve: "continuous", borderRadius: 8, backgroundColor: C.pale, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: C.ink }}>Share</Text>
          </Pressable>
          {rel.following === "accepted" ? (
            <Pressable accessibilityRole="switch" accessibilityState={{ checked: rel.bell }} accessibilityLabel={rel.bell ? `Stop notifications when ${p.rower.displayName} rows` : `Notify me when ${p.rower.displayName} rows`} disabled={ringing} onPress={ring} hitSlop={8} style={({ pressed }) => ({ width: 40, height: 32, alignItems: "center", justifyContent: "center", borderCurve: "continuous", borderRadius: 8, backgroundColor: C.pale, opacity: pressed || ringing ? 0.5 : 1 })}>
              <RingIcon on={rel.bell} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

/* THE THREE TABS of a profile, as Instagram draws them: a picture each, a
 * short ink rule under the open one. The grid of photos, the stats, and the
 * ratings (2026-11-24), a bell curve with its middle marked: the average
 * and the spread the tab is. Until that day the third was the word 100K. */
function Tabs({ value, onPick, pos, width, subs }: { value: Sub; onPick: (t: Sub) => void; pos: Animated.Value; width: number; subs: readonly Sub[] }) {
  const cell = width / subs.length;
  const tabs: { id: Sub; label: string }[] = ([
    { id: "rows" as Sub, label: "Photos of every row" },
    { id: "stats", label: "Stats" },
    { id: "badges", label: "Milestones" },
    { id: "m2d", label: "M2D, the Concept2 Holiday Challenge" },
    { id: "ratings", label: "Ratings" },
    { id: "info", label: "Info" },
  ] as { id: Sub; label: string }[]).filter((t) => subs.includes(t.id));
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", marginTop: 18, marginBottom: 2 }}>
      {tabs.map((t) => {
        const on = value === t.id;
        const tone = on ? C.ink : C.gray;
        return (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => onPick(t.id)} style={{ flex: 1, alignItems: "center", paddingTop: 10 }}>
            <View style={{ height: 26, justifyContent: "center" }}>{t.id === "rows" ? <GridIcon color={tone} size={24} /> : t.id === "stats" ? <StatsIcon color={tone} size={24} /> : t.id === "badges" ? <MedalIcon color={tone} size={24} /> : t.id === "m2d" ? <M2dIcon color={tone} size={24} /> : t.id === "info" ? <InfoIcon color={tone} size={24} /> : <GameTabIcon color={tone} size={24} />}</View>
            <View style={{ height: 2, marginTop: 10 }} />
          </Pressable>
        );
      })}
      {/* The short ink rule under the open tab: it goes with the finger. */}
      <Animated.View pointerEvents="none" style={{ position: "absolute", left: (cell - 64) / 2, bottom: 0, width: 64, height: 2, backgroundColor: C.ink, transform: [{ translateX: pos.interpolate({ inputRange: [0, subs.length - 1], outputRange: [0, cell * (subs.length - 1)] }) }] }} />
    </View>
  );
}

/* THE MONTH'S CALENDAR, on the stats tab (it was the 100K tab until
 * 2026-11-24): the meters a day of one month, and at its head the way to
 * another month.
 *
 * THE CONTROLS ARE AT THE CALENDAR, AND THE 100K IS A BADGE (owner,
 * 2026-11-30: "the controls can be like closer to the calendar rather than
 * having to scroll down, especially like, what does this look like when we
 * have like 10 months here? ... we don't rely on showing the 100K months
 * here. Instead, we rely for that to show in their achievements"). Under it
 * sat EVERY MONTH, a bar a month against the 100,000, which was also what
 * picked the calendar's month. That list is gone: the head is an arrow, the
 * month and its meters, an arrow, stepping through the months the rower has
 * rows in (and the one the page is on), however many. A month's 100K is its
 * badge on the badges tab (badges.tsx, the 100K months), with its meters
 * under it. The months are reckoned from the rower's whole log, read once
 * and kept, so a step does not read again or move the page. */
/* THE CHART UNDER THE HEAD, the one its pick asks for (profileCards.tsx StatsHead). METERS: the
 * time frame's meters climbing. SESSIONS: every day as a square, all time. TIME ROWED: the hours
 * of the week, all time. AVG SPLIT: the pace. A rower with nothing for the pick sees nothing. */
function HeadChart({ p, pick }: { p: Profile; pick: HeadPick }) {
  const [w, setW] = useState(0);
  const path = `/api/row100k/app/profile?num=${p.rower.rowerNumber}&m=all`;
  const { data } = useLoad(() => api<{ profile?: Profile }>(path), [path], path);
  const allDays: Record<string, number> = {};
  for (const r of data?.profile?.logRows ?? []) if (!r.masked && r.meters) allDays[r.day] = (allDays[r.day] ?? 0) + r.meters;
  const body =
    pick === "meters" ? (
      <>
        <Eye left="The meters" right={p.period.key === "all" ? "All time" : "This month"} />
        <MetersClimb byDay={p.byDay ?? {}} month={p.period.key === "all" ? null : p.month} w={w} />
      </>
    ) : pick === "sessions" ? (
      <>
        <Eye left="Every day" right="Meters rowed" />
        <YearHeat byDay={Object.keys(allDays).length ? allDays : (p.byDay ?? {})} />
      </>
    ) : pick === "time" && p.weekHours ? (
      <>
        <Eye left="The hours" right="All time" />
        <HourGrid grid={p.weekHours} rowLabels={["S", "M", "T", "W", "T", "F", "S"]} />
      </>
    ) : pick === "split" && p.paceCurve.length >= 2 ? (
      <>
        <Eye left="The pace" right={`${fmtInt(Math.max(p.paceCurve.length, p.paceDots.length))} rows`} />
        <PaceLine curve={p.paceCurve} dots={p.paceDots} fmt={(s) => fmtClock(s, false)} />
      </>
    ) : null;
  return <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>{body}</View>;
}

/* The first month of the challenge, September 2026: where the calendar's arrows can go back to. */
const FIRST_MONTH = "2026-09";
function Hundred({ p }: { p: Profile }) {
  const path = `/api/row100k/app/profile?num=${p.rower.rowerNumber}&m=all`;
  const { data } = useLoad(() => api<{ profile?: Profile }>(path), [path], path);
  const by = new Map<string, number>();
  const days: Record<string, number> = {};
  for (const r of data?.profile?.logRows ?? []) {
    if (r.masked || !r.meters) continue;
    by.set(r.day.slice(0, 7), (by.get(r.day.slice(0, 7)) ?? 0) + r.meters);
    days[r.day] = (days[r.day] ?? 0) + r.meters;
  }
  const [pick, setPick] = useState<string | null>(null);
  /* Oldest first, so the right arrow is the later month. */
  /* AND FROM THE FIRST MONTH TO THIS ONE, whoever's page it is (owner, 2026-12-09, on a rower with
     rows in one month alone: "even if they have not rowed that month, let me still go back and
     forth on the calendar ... and see the months where there's zeros"): September 2026, the
     first month there was, to the month it is now, as well as any month with rows. */
  const had = [...new Set([...by.keys(), FIRST_MONTH, localToday().slice(0, 7), ...(p.month?.key ? [p.month.key] : []), ...(pick ? [pick] : [])])].sort();
  /* EVERY MONTH FROM THE FIRST, ROWED OR NOT (owner, 2026-11-30: "If we
   * miss a month rowing we should still show it even if there are no
   * enteries"): the arrows step through each calendar month between the
   * first with rows and the latest, an empty one an empty calendar. */
  const months: string[] = [];
  if (had.length) {
    let [y, m] = [Number(had[0].slice(0, 4)), Number(had[0].slice(5, 7))];
    const last = had[had.length - 1];
    for (let k = 0; k < 600; k++) {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      months.push(key);
      if (key >= last) break;
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
  }
  const open = pick ?? p.month?.key ?? months[months.length - 1] ?? null;
  if (!open) return null;
  const at = months.indexOf(open);
  const ownMonth = open === p.month?.key;
  const cal = { key: open, firstDow: new Date(Date.UTC(Number(open.slice(0, 4)), Number(open.slice(5, 7)) - 1, 1)).getUTCDay(), days: new Date(Date.UTC(Number(open.slice(0, 4)), Number(open.slice(5, 7)), 0)).getUTCDate() };
  const calDays: Record<string, number> = ownMonth ? p.byDay : Object.fromEntries(Object.entries(days).filter(([d]) => d.startsWith(open)));
  const meters = Object.values(calDays).reduce((a, m) => a + m, 0);
  const name = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
  const arrow = (dir: -1 | 1) => {
    const to = months[at + dir];
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={to ? `Show ${name(to)}` : dir < 0 ? "No earlier month" : "No later month"} disabled={!to} onPress={() => to && setPick(to)} hitSlop={6} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: !to ? 0.2 : pressed ? 0.5 : 1 })}>
        <ChevronIcon color={C.ink} size={22} right={dir > 0} />
      </Pressable>
    );
  };
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: C.ink, marginTop: 36, marginBottom: 14, marginHorizontal: -10 }}>
        {arrow(-1)}
        <View accessible accessibilityLabel={`${name(open)}, ${fmtInt(meters)} meters`} style={{ flex: 1, alignItems: "center" }}>
          <Text style={mono(11, true)}>{name(open)}</Text>
          <Text style={[mono(10, false, C.gray), { marginTop: 3, fontVariant: ["tabular-nums"] }]}>{fmtInt(meters)} m</Text>
        </View>
        {arrow(1)}
      </View>
      <MonthGrid month={cal} byDay={calDays} today={cal.key === p.thisMonthKey ? p.days : undefined} marks={marksOf(calDays)} />
    </>
  );
}

/* THE RATINGS TAB (owner, 2026-11-24: "this tab I need their elo here ...
 * the person's average 5K pace and the standard deviation of that time").
 *
 *   RATING, the arcade's Elo (arcade/rating.ts), on the rower's own page
 *     and for an admin only while the arcade is the owner's alone: the
 *     figure big, the games, wins and draws beside it;
 *   THE 5K: the average pace of the rower's 5Ks and their spread (one
 *     standard deviation, a 500 m and over the whole 5K), how many 5Ks it
 *     is from, and every 5K as a dot on one line of pace, the average the
 *     blue line and one standard deviation either side of it washed in the
 *     blue. "No 5Ks yet" when there are none.
 *
 * The figures are the server's (api/row100k/app/profile `fiveK`, all
 * months, whatever time frame the stats tab is on). A server from before
 * them sends none, and the same rule is run here over the log in hand. A
 * private or masked page never reaches this tab (no tabs are drawn). */
/* THE BOAT'S UPGRADES, bought with the coins the course gives (owner,
 * 2026-11-24: "Spend it on boat upgrades: more damage, shorter cooldowns");
 * here, between rows, never while rowing (arcade/boat.ts). */
function Upgrades() {
  const b = useBoat();
  const [chest, setChest] = useState<{ c: Chest; at: number; note?: string } | null>(null);
  const [buying, setBuying] = useState(false);
  /* A chest for coins, the rower's on the press (owner, 2026-11-24). */
  const buyOne = async () => {
    if (buying) return;
    setBuying(true);
    try {
      if (!(await buyChest())) return;
      const c = rollChest(prng(Date.now() % 1e9), false);
      await grant(c.items, false).catch(() => null);
      setChest({ c, at: Date.now() / 1000, note: "BOUGHT WITH COINS · IT'S YOURS" });
    } finally {
      setBuying(false);
    }
  };
  const canChest = !buying && b.coins >= CHEST_COST;
  return (
    <>
      <Eye style={{ marginTop: 14 }} left="The boat" right={`${fmtInt(b.coins)} coins`} />
      {UPGRADES.map((u) => {
        const lv = b[u.id];
        const cost = costOf(u.id, lv);
        const top = lv >= u.max;
        const can = !top && b.coins >= cost;
        return (
          <View key={u.id} style={{ flexDirection: "row", alignItems: "center", columnGap: 10, paddingVertical: 6 }}>
            <View style={{ flex: 1 }}>
              <Text style={mono(11, true)}>{`${u.name} · LEVEL ${lv}`}</Text>
              <Text style={mono(10, false, C.gray, 0.1)}>{u.line}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={top ? `${u.name} is at the top` : `Buy ${u.name} for ${cost} coins`} disabled={!can} onPress={() => buy(u.id).catch(() => null)} style={({ pressed }) => ({ minWidth: 96, paddingVertical: 7, paddingHorizontal: 8, borderCurve: "continuous", borderRadius: 6, borderWidth: 1.5, borderColor: can ? C.ink : C.line, backgroundColor: can ? C.ink : C.paper, alignItems: "center", opacity: pressed ? 0.6 : 1 })}>
              <Text style={mono(10, true, can ? C.paper : C.gray)}>{top ? "TOP" : `${fmtInt(cost)} COINS`}</Text>
            </Pressable>
          </View>
        );
      })}
      <View style={{ flexDirection: "row", alignItems: "center", columnGap: 10, paddingVertical: 6 }}>
        <View style={{ flex: 1 }}>
          <Text style={mono(11, true)}>A CHEST</Text>
          <Text style={mono(10, false, C.gray, 0.1)}>One item, sometimes three; yours when you press</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Buy a chest for ${CHEST_COST} coins`} disabled={!canChest} onPress={buyOne} style={({ pressed }) => ({ minWidth: 96, paddingVertical: 7, paddingHorizontal: 8, borderCurve: "continuous", borderRadius: 6, borderWidth: 1.5, borderColor: canChest ? C.ink : C.line, backgroundColor: canChest ? C.ink : C.paper, alignItems: "center", opacity: pressed ? 0.6 : 1 })}>
          <Text style={mono(10, true, canChest ? C.paper : C.gray)}>{`${fmtInt(CHEST_COST)} COINS`}</Text>
        </Pressable>
      </View>
      {chest ? <ChestSheet chest={chest} onClose={() => setChest(null)} /> : null}
    </>
  );
}

function Ratings({ p, onLocker }: { p: Profile; onLocker?: () => void }) {
  const [w, setW] = useState(0);
  const five = p.fiveK === undefined ? fiveKFrom(p.logRows) : p.fiveK;
  const n = five?.n ?? 0;
  /* THE RATING: the arcade's Elo, kept on this phone (arcade/rating.ts), so
   * on the rower's own page only, and for an admin only while the arcade is
   * the owner's alone. */
  const { me } = useSession();
  const showRating = p.isMe && arcadeFor(me);
  void onLocker;
  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {/* THE GAME IS THE ROW CRAWLER NOW (owner, 2026-11-29: "since we've
          changed how this game looks, we should change what the game tab
          looks like on my user"): the hero in the look picked, the looks,
          what a pull does (crawler/Card.tsx). The boat's portrait, level,
          upgrades and locker were the old arcade's; Portrait and Upgrades
          stay in this file, unused. */}
      {showRating && w ? <CrawlerCard width={w} /> : null}
      <Eye style={showRating ? undefined : { marginTop: 14 }} left="The 5K" right={n ? `${n} ${n === 1 ? "5K" : "5Ks"} · all time` : "All time"} />
      {!five || n === 0 ? (
        <Text style={[mono(11, false, C.gray), { paddingVertical: 16 }]}>No 5Ks yet.</Text>
      ) : (
        <>
          <FigTiles
            cells={[
              { k: "Average pace", v: fmtClock(five.meanPace), u: "/500m", line: `A ${fmtClock(five.meanPace * 10)} 5K` },
              { k: "Spread", v: five.sdPace === null ? "-" : `±${five.sdPace.toFixed(1)}`, u: "s /500m", line: five.sdPace === null ? "Needs a second 5K" : `±${five.sdPace * 10 < 60 ? `${Math.round(five.sdPace * 10)} s` : fmtClock(five.sdPace * 10, false)} over the 5K` },
            ]}
          />
          <Text style={[mono(10, false, C.gray, 0.1), { marginTop: 10 }]}>
            From {n} {n === 1 ? "5K" : "5Ks"}: rows within 50 m of 5,000 m. Spread is one standard deviation of their paces.
          </Text>
          <FiveKDots paces={five.paces} mean={five.meanPace} sd={five.sdPace} w={w} />
        </>
      )}
    </View>
  );
}

/* The rower's arcade piece, hopping, in a round frame. */
function Portrait({ equipped }: { equipped: Equipped }) {
  const t = useWallClock(true);
  const q = ((t * 26) / 60) % 1;
  const hop = q < 0.3 ? Math.sin((q / 0.3) * Math.PI) : 0;
  return (
    <View style={{ width: 104, height: 104, borderRadius: 52, borderWidth: 2, borderColor: C.ink, backgroundColor: C.tint, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <TokenArt paint={wear(equipped)} size={78} t={t} hop={hop} look={0.3} uid="portrait" />
    </View>
  );
}

/* The 5K rule the server runs (profileData.ts fiveKOf), for a server that
 * does not yet send `fiveK`: over the log in hand, so over the time frame
 * the page was read for. */
function fiveKFrom(rows: LogRow[]): FiveK {
  const paces = rows.filter((r) => !r.masked && r.meters !== undefined && Math.abs(r.meters - 5000) <= 50 && (r.seconds ?? 0) > 0).map((r) => (r.seconds ?? 0) / ((r.meters ?? 1) / 500)).reverse();
  const n = paces.length;
  if (!n) return { n: 0, meanPace: 0, sdPace: null, paces: [] };
  const mean = paces.reduce((a, b) => a + b, 0) / n;
  const sd = n >= 2 ? Math.sqrt(paces.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : null;
  return { n, meanPace: mean, sdPace: sd, paces };
}

/* EVERY 5K AS A HASH MARK under one line of pace, quicker to the left, as
 * the other 5K charts mark them (owner, 2026-11-24: he likes "the little
 * hash marks along the bottom" better than the dots): the average the blue
 * line, one standard deviation either side washed in the blue, and from
 * four 5Ks a faint curve of where they fall. */
function FiveKDots({ paces, mean, sd, w }: { paces: number[]; mean: number; sd: number | null; w: number }) {
  if (w < 80 || !paces.length) return null;
  const spread = sd ?? 0;
  const a = Math.min(...paces, mean - spread);
  const b = Math.max(...paces, mean + spread);
  const air = Math.max(1, (b - a) * 0.12);
  const lo = a - air;
  const hi = b + air;
  const edge = 8;
  const sx = (v: number) => edge + ((v - lo) / (hi - lo)) * (w - 2 * edge);
  const RUG = 10;
  const base = 110;
  const H = base + RUG + 30;
  /* The faint curve: a Gaussian over the 5Ks, Silverman's width. */
  let curve: string | null = null;
  if (paces.length >= 4 && spread > 0) {
    const h = Math.max(1.06 * spread * Math.pow(paces.length, -0.2), (hi - lo) / 60);
    const N = 80;
    const xs = Array.from({ length: N }, (_, i) => lo + ((hi - lo) * i) / (N - 1));
    const ys = xs.map((x) => paces.reduce((s, v) => s + Math.exp(-0.5 * ((x - v) / h) ** 2), 0));
    const top = Math.max(...ys) || 1;
    const room = base - 34;
    curve = `M${xs.map((x, i) => `${sx(x).toFixed(1)} ${(base - (ys[i] / top) * room).toFixed(1)}`).join(" L")}`;
  }
  const step = [1, 2, 5, 10, 15, 30, 60].find((s) => (hi - lo) / s <= 5) ?? 60;
  const marks: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) marks.push(v);
  const xm = sx(mean);
  return (
    <View style={{ marginTop: 18 }}>
      <Svg width={w} height={H} accessibilityLabel={`${paces.length} 5Ks, averaging ${fmtClock(mean)} a 500 m`}>
        {sd ? <Rect x={sx(mean - sd)} y={22} width={sx(mean + sd) - sx(mean - sd)} height={base - 22} fill={C.accent} opacity={0.12} /> : null}
        {curve ? <Path d={curve} stroke={C.soft} strokeWidth={1.5} fill="none" strokeLinejoin="round" opacity={0.6} /> : null}
        <Line x1={0} x2={w} y1={base} y2={base} stroke={C.ink} strokeWidth={2} />
        <Line x1={xm} x2={xm} y1={18} y2={base} stroke={C.accent} strokeWidth={2.5} />
        <Lab x={xm} y={13} anchor={xm < w * 0.3 ? "start" : xm > w * 0.7 ? "end" : "middle"} color={C.accent} bold>
          {`AVERAGE ${fmtClock(mean)}`}
        </Lab>
        {paces.map((v, i) => (
          <Line key={i} x1={sx(v)} x2={sx(v)} y1={base + 3} y2={base + 3 + RUG} stroke={C.accent} strokeWidth={1.5} opacity={0.7} />
        ))}
        {marks.map((v) => (
          <Lab key={v} x={sx(v)} y={base + RUG + 18} anchor={sx(v) < 16 ? "start" : sx(v) > w - 16 ? "end" : "middle"}>
            {fmtClock(v, false)}
          </Lab>
        ))}
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={mono(9, false, C.gray, 0.1)}>← Quicker</Text>
        <Text style={mono(9, false, C.gray, 0.1)}>A mark a 5K · /500m</Text>
      </View>
    </View>
  );
}

/* THE RATINGS TAB'S PICTURE: a bell curve on its line, the middle marked. */
/* INFO: a ring with an i in it. */
function InfoIcon({ color, size }: { color: string; size: number }) {
  const s = { stroke: color, strokeWidth: 2, fill: "none", strokeLinecap: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 3 a9 9 0 1 0 0.001 0 Z" {...s} />
      <Path d="M12 11 V17" {...s} />
      <Path d="M12 7.6 V7.7" {...s} strokeWidth={2.6} />
    </Svg>
  );
}

function CurveIcon({ color, size }: { color: string; size: number }) {
  const s = { stroke: color, strokeWidth: 2, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M2.5 19 C7 19 8.5 6 12 6 C15.5 6 17 19 21.5 19" {...s} />
      <Path d="M12 9.5 V19" {...s} />
    </Svg>
  );
}

/* ACROSS A BLOCK there is no page: the name, and the way back if the block
 * is the viewer's own. */
function BlockedPage({ b, onChange }: { b: Blocked; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const unblock = async () => {
    setBusy(true);
    try {
      await api("/api/row100k/app/block", { body: { num: b.rowerNumber, on: false } });
    } catch {
      /* Read again either way. */
    }
    setBusy(false);
    onChange();
  };
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 22 }}>
      <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 18, color: C.ink }}>
        {b.displayName}
      </Text>
      <Text style={[mono(12, true), { marginTop: 22 }]}>{b.byMe ? "You blocked this rower" : "This page is not available"}</Text>
      {b.byMe ? (
        <>
          <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 8 }}>Neither of you sees the other's rows or page. Unblocking does not bring back a follow.</Text>
          <View style={{ marginTop: 18 }}>
            <LinkChip label={busy ? "Unblocking" : "Unblock"} mark="" disabled={busy} onPress={unblock} />
          </View>
        </>
      ) : null}
    </View>
  );
}

function marksOf(byDay: Record<string, number>): [number, number, number] {
  const max = Math.max(1, ...Object.values(byDay));
  return [max * 0.25, max * 0.5, max * 0.75];
}

/* THE ODOMETER: the meters on wheels, big and blue, with ONE faint zero in
 * front (owner, 2026-11-21: "only show 7 digits if there's 6 digits worth
 * of meters rowed ... 83,000, we just show the 083,000. But if it was
 * 100,000, then we could add that extra 0 up front"). Six wheels up to
 * 99,999; seven from 100,000; and from a million on, as many as it takes. */
function Odometer({ meters }: { meters: number }) {
  const [w, setW] = useState(0);
  const n = String(Math.max(0, Math.round(meters)));
  const wheels = n.length >= 7 ? n.length : n.length === 6 ? 7 : 6;
  const lead = wheels - n.length;
  const printed = n.padStart(wheels, "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  /* How many characters of the printed string are leading zeros, with the
   * comma that follows them when a group is all zeros. */
  let faint = 0;
  for (let seen = 0; faint < printed.length && (seen < lead || (printed[faint] === "," && seen === lead && lead > 0 && n !== "0")); faint++) if (printed[faint] !== ",") seen++;
  const commas = printed.length - wheels;
  /* An Archivo Black figure runs about two thirds of an em, a comma a third. */
  const size = w ? Math.min(76, Math.floor(w / (wheels * 0.68 + commas * 0.34))) : 60;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityLabel={`${fmtInt(meters)} meters`} style={{ marginTop: 10 }}>
      <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: size, lineHeight: Math.round(size * 1.04), letterSpacing: -1, color: C.accent, fontVariant: ["tabular-nums"] }}>
        <Text style={{ opacity: isDark() ? 0.5 : 0.28 }}>{printed.slice(0, faint)}</Text>
        {printed.slice(faint)}
      </Text>
    </View>
  );
}

/* What a chart measures, said plainly over it (owner, 2026-11-21: "I would
 * like the title of what this is measuring to be maybe a little more
 * apparent"). */
function ChartHead({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <View style={{ marginTop: 28, marginBottom: 10, flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", columnGap: 12 }}>
      <Text style={mono(12, true)}>{children}</Text>
      {note ? <Text style={mono(10, false, C.gray, 0.12)}>{note}</Text> : null}
    </View>
  );
}

/* A ROWER'S OWN RANKING FOR ONE BEST (owner, 2026-11-22: "if I click on the
 * best, then let it take me to a page that ranks my rows in order of my
 * fastest 5Ks. Same thing with longest row, 10Ks ... we don't need to show
 * just 10. We can just rank"). Every row of theirs that counts for it, all
 * time, best first; a row opens its page. The word at the top switches
 * which best. */
/* THE MONITORS ROWED ON, in the stats of the rower's own page (owner,
 * 2026-11-29: "I want to remove the list of [monitors] from the connection
 * page ... move monitors rowed on ... to the stats page on the profile";
 * the connect screen had them since 2026-11-28). Each monitor by the name
 * the phone saw it by, its meters, and the last day it was rowed, newest
 * first, off the account's own recordings (GET /api/row100k/app/monitors,
 * which leaves out pieces filed against other rowers). Nothing at all while
 * there is none, or the site has no answer.
 *
 * A LINE OPENS ITS LOG (owner, 2026-12-01: "I also really want to click
 * these monitors ... Maybe just the telemetry log for that rower ... a
 * filtered version of the telemetry log"): the log page, only the pieces
 * rowed on that monitor. */
type Rowed = { device: string; meters: number; pieces: number; lastAt: string | null };
function MonitorsRowed({ onOpen }: { onOpen?: (device: string) => void }) {
  const [list, setList] = useState<Rowed[]>([]);
  const [news, setNews] = useState(0);
  useEffect(() => onRowsChanged(() => setNews((n) => n + 1)), []);
  useEffect(() => {
    let on = true;
    api<{ ok: boolean; monitors?: Rowed[] }>("/api/row100k/app/monitors")
      .then((r) => on && setList(r.monitors ?? []))
      .catch(() => null);
    return () => {
      on = false;
    };
  }, [news]);
  if (!list.length) return null;
  const today = localToday();
  const yesterday = localToday(Date.now() - 86_400_000);
  const when = (at: string | null) => {
    if (!at) return "";
    const day = localToday(Date.parse(at));
    if (day === today) return "Today";
    if (day === yesterday) return "Yesterday";
    const [y, m, d] = day.split("-").map(Number);
    return `${MONTHS[m - 1].slice(0, 3)} ${d}${y === Number(today.slice(0, 4)) ? "" : `, ${y}`}`;
  };
  return (
    <>
      <Eye left="Monitors rowed on" right={`${list.length}`} />
      {list.map((m) => (
        <Pressable key={m.device} accessibilityRole={onOpen ? "link" : undefined} accessibilityLabel={`${m.device}: ${fmtInt(m.meters)} meters, last ${when(m.lastAt)}`} disabled={!onOpen} onPress={() => onOpen?.(m.device)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>
              {m.device}
            </Text>
            <Text style={[mono(10, false, C.gray), { marginTop: 2 }]}>{when(m.lastAt)}</Text>
          </View>
          <Text style={{ fontFamily: F.mono, fontSize: 13, color: C.ink, fontVariant: ["tabular-nums"] }}>
            <Text style={{ fontFamily: F.monoBold }}>{fmtInt(m.meters)}</Text> m
          </Text>
        </Pressable>
      ))}
    </>
  );
}

/* A best's own rankings board on the stats tab. */
const RANK_OF: Record<string, string> = { fastest5000: "5000", fastest10000: "10000", longest: "longest", bigday: "bigday" };
const BESTS: { key: string; label: string; at?: number }[] = [
  { key: "fastest5000", label: "Fastest 5k", at: 5000 },
  { key: "fastest10000", label: "Fastest 10k", at: 10000 },
  { key: "longest", label: "Longest row" },
  { key: "bigday", label: "Biggest day" },
];
/* RACE DAY IS ITS OWN KIND OF BEST (owner, 2026-11-21: "when we click on
 * the race day 5K for the best, we can just show all the results from race
 * day ... it's okay if it's a little different than all the other ones"):
 * not the rower's own rows ranked, but everybody who raced, in order of
 * time, the rower's own line marked. Only on the menu of a rower who came
 * here from that line. */
const RACE = { key: "raceday", label: "Race day 5k" };
type RaceLine = { place: number; rowerNumber: number; name: string; division: string; bracket: string; bracketPlace: number; time: string; wave: number | null; rowId?: string | null };
function RaceDay({ num, onRower, onRow }: { num: number; onRower?: (n: number) => void; onRow?: (id: string) => void }) {
  const path = "/api/row100k/app/raceday";
  const { data, error, reload } = useLoad(() => api<{ title: string; dayStr: string; results: RaceLine[] }>(path), [path], path);
  if (!data) return <Waiting error={error} onRetry={reload} />;
  const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
  return (
    <>
      <Text style={[mono(11, true), { borderBottomWidth: 2, borderColor: C.ink, paddingBottom: 8, marginTop: 24 }]}>
        {data.results.length} {data.results.length === 1 ? "finisher" : "finishers"} · {data.dayStr}
      </Text>
      {data.results.length === 0 ? <Text style={[mono(11, false, C.gray), { paddingVertical: 16 }]}>No times posted yet.</Text> : null}
      {data.results.map((r) => {
        const me = r.rowerNumber === num;
        return (
          <Pressable key={r.rowerNumber} accessibilityRole="link" accessibilityLabel={`${r.name}, ${r.time}`} disabled={!onRower && !(r.rowId && onRow)} onPress={() => (r.rowId && onRow ? onRow(r.rowId) : onRower?.(r.rowerNumber))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, borderBottomWidth: 1, borderColor: C.line, backgroundColor: me ? C.pale : "transparent", paddingHorizontal: 6, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ width: 30, fontFamily: F.mono, fontSize: 13, color: me ? C.accent : C.gray, fontVariant: ["tabular-nums"] }}>{r.place}</Text>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>
                <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.gray }}>{String(r.rowerNumber).padStart(3, "0")} </Text>
                {r.name}
              </Text>
              <Text numberOfLines={1} style={{ fontFamily: F.mono, fontSize: 11, color: C.gray, marginTop: 2 }}>
                {[r.bracket ? `${nth(r.bracketPlace)} ${r.bracket.toLowerCase()}` : "", r.wave !== null ? `wave ${r.wave}` : ""].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <Text style={{ fontFamily: F.black, fontSize: 17, color: me ? C.accent : C.ink, fontVariant: ["tabular-nums"] }}>{r.time}</Text>
          </Pressable>
        );
      })}
    </>
  );
}

export function BestsScreen({ num, best, onRow, onRower, onRankings }: { num: number; best: string; onRow: (id: string) => void; onRower?: (n: number) => void; onRankings?: (period: string, rec: string) => void }) {
  const options = best === RACE.key ? [...BESTS, RACE] : BESTS;
  const [key, setKey] = useState(options.some((b) => b.key === best) ? best : "longest");
  /* WHOSE BESTS: the name is a press, and a search of the roster picks
   * another rower (owner, 2026-11-29: "On the best page, allow me to select
   * my name and search a different rower"). Their page is read as their
   * profile is, so a private or hidden rower shows no rows here either. */
  const [who, setWho] = useState(num);
  const [picking, setPicking] = useState(false);
  const path = `/api/row100k/app/profile?num=${who}&m=all`;
  const { data, error, reload } = useLoad(() => api<{ profile?: Profile }>(path), [path], path);
  if (!data?.profile) return <Waiting error={error} onRetry={reload} />;
  const p = data.profile;
  const closed = !!p.rel?.locked || !!p.masked;
  const def = BESTS.find((b) => b.key === key) ?? BESTS[2];
  const rows = closed ? [] : p.logRows.filter((r) => !r.masked && (r.meters ?? 0) > 0);
  type Line = { id: string | null; head: string; sub: string; value: string };
  let lines: Line[];
  if (def.at) {
    const at = def.at;
    lines = rows
      .filter((r) => Math.abs((r.meters ?? 0) - at) <= 50 && (r.seconds ?? 0) > 0)
      .sort((a, b) => (a.seconds ?? 0) / (a.meters ?? 1) - (b.seconds ?? 0) / (b.meters ?? 1))
      .map((r) => ({ id: r.id, head: r.dayStr, sub: `${r.splitStr} /500m`, value: r.durationStr }));
  } else if (def.key === "longest") {
    lines = [...rows].sort((a, b) => (b.meters ?? 0) - (a.meters ?? 0)).map((r) => ({ id: r.id, head: r.dayStr, sub: `${r.durationStr} · ${r.splitStr} /500m`, value: r.metersStr }));
  } else {
    const days = new Map<string, { head: string; meters: number; n: number }>();
    for (const r of rows) {
      const d = days.get(r.day) ?? { head: r.dayStr, meters: 0, n: 0 };
      d.meters += r.meters ?? 0;
      d.n += 1;
      days.set(r.day, d);
    }
    lines = [...days.values()].sort((a, b) => b.meters - a.meters).map((d) => ({ id: null, head: d.head, sub: `${d.n} ${d.n === 1 ? "row" : "rows"}`, value: `${fmtInt(d.meters)} m` }));
  }
  /* PICKING ANOTHER ROWER IS A PAGE OF ITS OWN, the field at its top
   * (owner, 2026-11-29: "whenever I'm on the best and I click to go search
   * for a name, the keyboard is covering whatever I'm typing in"; "if I
   * click to search my name and then I click off of it, the darkening of
   * the background stays"). It was a sheet from the foot, dimming the page
   * behind: the field sat under the keyboard, and the dim could outlive the
   * sheet. Now nothing dims, and the field is at the top of the screen. */
  if (picking) {
    return (
      <RowerPick
        onPick={(n) => {
          setWho(n);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    );
  }
  const count = `${lines.length} ${def.key === "bigday" ? (lines.length === 1 ? "day" : "days") : lines.length === 1 ? "row" : "rows"} · all time`;
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 140 }}>
      {/* THE HEAD, ONE TILE (owner, 2026-11-29: "Let's take another pass at
          what this header looks like on the best ... here's how you can go
          to everyone's ranking, here's what we're ranking, and here's who's
          being ranked"). WHO across its top: the face and the name, a press
          to switch rower; EVERYONE at its right, everybody's board for this
          best. WHAT under a hairline, large, a press to pick the best; the
          count and the stretch under it. In the stats head's and the bests'
          look. It was a name pill, a boxed menu, an underlined link and a
          ruled count line. */}
      <View style={{ borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${p.rower.displayName}'s bests. Pick another rower`} onPress={() => setPicking(true)} hitSlop={6} style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, opacity: pressed ? 0.6 : 1 })}>
            <Avatar uri={p.avatar} name={p.rower.displayName} num={p.rower.rowerNumber} size={34} />
            <View style={{ flexShrink: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: C.ink, flexShrink: 1 }}>
                  {p.rower.displayName}
                </Text>
                <Text style={{ fontFamily: F.semi, fontSize: 11, color: C.gray }}>▾</Text>
              </View>
              <Text numberOfLines={1} style={[mono(9.5, false, C.gray, 0.12), { marginTop: 1 }]}>
                {who === num ? "Your bests" : `Rower ${String(p.rower.rowerNumber).padStart(3, "0")}`}
              </Text>
            </View>
          </Pressable>
          {/* EVERYBODY'S, A PRESS AWAY (owner, 2026-11-23: "I need a link
              to that rankings page after my best, so that way I can see
              where I fall"; 2026-11-29: "on the top half"). Race day is
              everybody already. */}
          {onRankings && key !== RACE.key ? <LinkChip label="Everyone" tone="accent" a11y={`Everyone's ${def.label.toLowerCase()}, ranked`} onPress={() => onRankings("all", RANK_OF[def.key] ?? "total")} /> : null}
        </View>
        <View style={{ height: 1, backgroundColor: C.line, marginVertical: 12 }} />
        <WordMenu
          options={options}
          value={key}
          onPick={setKey}
          ariaLabel="Which best"
          face={(word) => (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 26, lineHeight: 31, color: C.ink, textTransform: "uppercase", flexShrink: 1 }}>
                {word}
              </Text>
              <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.gray }}>▾</Text>
            </View>
          )}
        />
        <Text style={[mono(10, true, C.gray, 0.14), { marginTop: 6 }]}>{key === RACE.key ? "Everyone who raced" : count}</Text>
      </View>
      {key === RACE.key ? (
        <RaceDay num={who} onRower={onRower} onRow={onRow} />
      ) : (
        <>
      <View style={{ height: 2, backgroundColor: C.ink, marginTop: 18 }} />
      {lines.length === 0 ? <Text style={[mono(11, false, C.gray), { paddingVertical: 16 }]}>{closed ? (p.masked ? "Hidden while the lights are out." : "Private account.") : "None yet."}</Text> : null}
      {lines.map((l, i) => (
        <Pressable key={`${l.id ?? l.head}${i}`} accessibilityRole={l.id ? "link" : undefined} disabled={!l.id} onPress={() => l.id && onRow(l.id)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, borderBottomWidth: 1, borderColor: C.line, backgroundColor: i === 0 ? C.pale : "transparent", paddingHorizontal: 6, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ width: 30, fontFamily: F.mono, fontSize: 13, color: i === 0 ? C.accent : C.gray, fontVariant: ["tabular-nums"] }}>{i + 1}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{l.head}</Text>
            <Text numberOfLines={1} style={{ fontFamily: F.mono, fontSize: 11, color: C.gray, marginTop: 2 }}>
              {l.sub}
            </Text>
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 17, color: i === 0 ? C.accent : C.ink, fontVariant: ["tabular-nums"] }}>{l.value}</Text>
        </Pressable>
      ))}
        </>
      )}
    </ScrollView>
  );
}

/* ANOTHER ROWER'S BESTS: the page with the roster's search at its top (the
 * search tab's own read, api/row100k/app/people?q=), a press on a line
 * picks that rower. */
function RowerPick({ onPick, onClose }: { onPick: (n: number) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<Person[] | null>(null);
  const turn = useRef(0);
  useEffect(() => {
    const q = text.trim();
    const mine = ++turn.current;
    if (!q) {
      setFound(null);
      return;
    }
    const wait = setTimeout(() => {
      api<{ people: Person[] }>(`/api/row100k/app/people?q=${encodeURIComponent(q)}`)
        .then((r) => mine === turn.current && setFound(r.people))
        .catch(() => mine === turn.current && setFound([]));
    }, 220);
    return () => clearTimeout(wait);
  }, [text]);
  /* Back (Android) closes it; so does leaving the field with nothing in
   * it, which is a tap off it. With a name typed the list stays, to be
   * read with the keyboard down. */
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);
  return (
    <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <TextInput
          autoFocus
          value={text}
          onChangeText={setText}
          onBlur={() => {
            if (!text.trim()) onClose();
          }}
          placeholder="Search a rower: name or number"
          placeholderTextColor={C.gray}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search rowers"
          style={{ flex: 1, height: 42, borderRadius: 12, borderCurve: "continuous", backgroundColor: C.tint, paddingHorizontal: 14, fontFamily: F.sans, fontSize: 15, color: C.ink }}
        />
        <LinkChip label="Cancel" tone="quiet" mark="" onPress={onClose} style={{ alignSelf: "center" }} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={{ flex: 1, marginTop: 8 }} contentContainerStyle={{ paddingBottom: 140 }}>
        {found && !found.length ? <Text style={[mono(11, false, C.gray), { paddingVertical: 14 }]}>Nobody by that name.</Text> : null}
        {(found ?? []).map((r) => (
          <Pressable key={r.rowerNumber} accessibilityRole="button" accessibilityLabel={`${r.name}'s bests`} onPress={() => onPick(r.rowerNumber)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
            <Avatar uri={r.avatar} name={r.name} num={r.numStr || r.rowerNumber} size={34} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.semi, fontSize: 15, color: C.ink }}>
              {r.name}
            </Text>
            <Text style={mono(11, false, C.gray)}>{r.numStr}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/* THE LOG: the distance filter the site has, the count and the meters of
 * what is showing, and each row on the tint; PHOTOS opens its pair. */
function Log({ p, onRow }: { p: Profile; onRow?: (id: string) => void }) {
  const [only, setOnly] = useState<0 | 5000 | 10000>(0);
  const rows = p.logRows.filter((r) => only === 0 || (r.meters !== undefined && Math.abs(r.meters - only) <= 50));
  const meters = rows.reduce((n, r) => n + (r.meters ?? 0), 0);
  /* EVERY PHOTO IN THE LOG, in one run (owner, 2026-11-22: "if I click
   * specifically on the photos of a row on the log, then just bring up the
   * photo viewer and let me scroll through all photos ... if I keep
   * swiping, then show me the ones after that row"). */
  const all = rows.filter((r) => !r.masked).flatMap((r) => r.photos.slice(0, 2).map((ph) => ({ row: r.id, ph })));
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <Eye left="The log" />
      {p.masked ? null : (
        <View style={{ flexDirection: "row", gap: 8, marginBottom: 14 }}>
          <Chip label="All" on={only === 0} onPress={() => setOnly(0)} />
          <Chip label="5K" on={only === 5000} onPress={() => setOnly(5000)} />
          <Chip label="10K" on={only === 10000} onPress={() => setOnly(10000)} />
        </View>
      )}
      <Text style={[mono(12, false, C.gray), { marginBottom: 12 }]}>
        <Text style={{ fontFamily: F.monoBold, color: C.ink }}>{rows.length}</Text> {rows.length === 1 ? "row" : "rows"}
        {p.masked ? "" : " · "}
        {p.masked ? null : <Text style={{ fontFamily: F.monoBold, color: C.ink }}>{fmtInt(meters)} m</Text>}
      </Text>
      {rows.length === 0 ? <Text style={mono(11, false, C.gray)}>{p.isMe ? "Nothing logged in this stretch yet." : "Nothing logged in this stretch."}</Text> : null}
      {rows.map((r) => (
        <LogLine key={r.id} r={r} onRow={onRow} onPhoto={(i) => setOpen(all.findIndex((x) => x.row === r.id) + i)} />
      ))}
      {open !== null && open >= 0 ? <PhotoViewer photos={all.map((x) => x.ph)} start={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/* One logged row on the tint. A tap opens the page of that row, where its
 * photos, its stickers and its read are. */
function LogLine({ r, onRow, onPhoto }: { r: LogRow; onRow?: (id: string) => void; onPhoto?: (i: number) => void }) {
  return (
    <View style={{ backgroundColor: C.tint }}>
      <Pressable accessibilityRole="link" accessibilityLabel={`Open the row of ${r.dayStr}: ${r.metersStr || "hidden"}`} onPress={() => onRow?.(r.id)} disabled={!onRow} style={{ paddingHorizontal: 8, paddingVertical: 11, flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
          <Text numberOfLines={1} style={[mono(11, false, C.gray, 0.1), { flexShrink: 1 }]}>
            <Text style={{ fontFamily: F.monoBold, color: C.ink }}>{r.dayStr}</Text>
            {r.title ? ` · ${r.title}` : ""}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 14, marginTop: 6 }}>
          {r.masked ? <Blocks n={r.digits ?? 4} size={14} /> : <Text numberOfLines={1} style={{ fontFamily: F.monoBold, fontSize: 15, color: C.ink, fontVariant: ["tabular-nums"] }}>{r.metersStr}</Text>}
          {r.masked ? null : (
            <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.mono, fontSize: 13, color: C.ink, fontVariant: ["tabular-nums"] }}>
              {r.durationStr} <Text style={{ color: C.gray }}> {r.splitStr} /500m</Text>
            </Text>
          )}
        </View>
        </View>
        {/* The row's two photos, small (owner, 2026-11-21: "I should see the
            photos on the log ... they should be small in the log, kind of
            like they are in the live version"). */}
        {r.masked
          ? null
          : r.photos.slice(0, 2).map((ph, i) => (
              <Pressable key={i} accessibilityRole="imagebutton" accessibilityLabel="Open the photo" onPress={() => onPhoto?.(i)}>
                <Thumb key={ph.full} photo={ph} style={{ width: 40, height: 50, backgroundColor: C.pale }} />
              </Pressable>
            ))}
      </Pressable>
      <Dash />
    </View>
  );
}

/* One of the hidden elite, seen by anybody else while the lights are out:
 * the tag the site prints in place of the page. The split is the one
 * figure of theirs that stays public. */
function DogTag({ p }: { p: Profile }) {
  return (
    <View style={{ borderWidth: 2, borderColor: C.ink, padding: 22, marginTop: 26 }}>
      <Text style={mono(12, true, C.accent)}>{p.blackoutNote}</Text>
      <Text style={{ fontFamily: F.black, fontSize: 56, lineHeight: 62, color: C.ink, marginTop: 10 }}>{p.paceTag ?? "-:--"}</Text>
      <Text style={mono(11, false, C.gray)}>
        Average /500m · {p.sessions} sessions
      </Text>
      <Text style={[mono(11, false, C.gray, 0.12), { marginTop: 14, lineHeight: 18 }]}>The numbers are hidden while the lights are out{p.until ? `, through ${p.until}` : ""}.</Text>
    </View>
  );
}
