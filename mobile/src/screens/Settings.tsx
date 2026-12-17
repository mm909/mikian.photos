import { ConnectTest } from "./ConnectTest";
import Constants from "expo-constants";
import { IgFollowPage } from "./IgFollow";
import { RaceDayAdmin, RaceDaySignup } from "./RaceDay";
import { RaceDayPageModal } from "./RaceDayEvent";
import { M2dPlanner, M2dReturn } from "./M2D";
import { AppUsage } from "./Usage";
import { GameTuning } from "../crawler/GameTuning";
import { TelemetryLogScreen } from "./profileCards";
import { ArcadeOptions } from "../crawler/ArcadeOptions";
import { PlannerPage } from "./Planner";
import { ChurnPage, CostsPage } from "./Analytics";
import * as Updates from "expo-updates";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, AppState, Linking, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { SITE, api, edits, type SocialSettings } from "../api";
import { resetBoat, resetCoins, resetHull, resetSkills } from "../arcade/boat";
import { resetLook, resetUnlocks, unlockAll } from "../arcade/locker";
import { setXp } from "../arcade/progress";
import { addBoxes, resetBoxes, resetRun } from "../arcade/run";
import { useLookSwitch } from "../look";
import { forgetSeen, GLOSSARY, setHighlight, useGloss } from "../glossary";
import { arcadeFor, devFor } from "../arcade/gate";
import { REPLAYS, type ReplayKind } from "../erg/replay";
import { AddMeSetting, ErgsPage, SimsPage } from "./DevRaces"; /* 12-14 director */
import { EventsLookPicker } from "./EventsLookPicker"; /* 12-15 events3 */
import { ArcadeSwitch, LobbyLookPicker } from "./LobbyLookPicker"; /* 12-15 lobby */
import { LiveLookPicker } from "./LiveRaces"; /* 12-16b end */
import { WatchLookPicker } from "./RaceSpectate"; /* 12-16c watch */
import { CLUB_HIDDEN } from "../club";
import { openTelemetry } from "../telemetryDemo";
import { useSession } from "../session";
import { STAMP } from "../splash";
import { Eye, mono } from "../site";
import { C, F } from "../theme";
import { pickFace, setAvatar } from "../upload";
import { Avatar, Waiting, useLoad } from "../ui";
import { Act, Sheet, Small, type PeopleList } from "./Social";
import { Concept2Card } from "../concept2";
import { BirthdayPicker, HeightPicker, WeightPicker } from "../pickers";
import { setHeadCheck } from "../headCheck";
import { useNameCheck } from "../nameCheck";

/* SETTINGS, behind the three lines on the rower's own profile (owner,
 * 2026-11-21: "the settings should probably just be like ... how do they
 * have it on Instagram").
 *
 * A SHORT LIST THAT LEADS TO PAGES (owner, 2026-11-21: "let's tuck some of
 * these things into other settings pages ... private account can be under
 * privacy. The notifications can be under notifications, and the dark mode
 * can be under appearance ... I want to have to click on them to go to
 * their settings. And then ... the profile photo can just be account"):
 *
 *   ACCOUNT        the photo, the bio ("allow me to put in a bio"), and the
 *                  rower's own birthday, height and weight ("places to fill
 *                  in things like height, weight"), which print nowhere
 *   PRIVACY        private account, the muted and the blocked
 *   NOTIFICATIONS  each kind and its switch; the two about rows being
 *                  logged are OFF until turned on
 *   APPEARANCE     dark mode, on this phone
 *
 * and the way out. A switch saves as it is pressed; what is typed on the
 * account page saves itself (2026-11-29, AccountPage).
 *
 * THE DEVELOPER ACCOUNT (owner, 2026-11-23; lib/devAccount.ts on the site):
 * signed in as the Developer, RESET THIS ACCOUNT puts rower 001's copy
 * back at once; signed in as an admin, DEVELOPER PASSWORD sets the one
 * password that opens it, so the host's settings never need opening. */
/* DEVELOPER is one page (owner, 2026-11-24: every developer option "into
 * one submenu", like the others): the arcade's resets, the Developer
 * account's reset, and the way to PASSWORD. */
/* An admin's ten-minute pass, then the page in the browser sheet; the phone
 * turns freely until the sheet is closed. */
export type SettingsPage = "sims" | "ergs" | "connect" | "account" | "privacy" | "notifications" | "appearance" | "concept2" | "developer" | "password" | "planner" | "return" | "m2d" | "usage" | "analytics" | "costs" | "churn" | "utilities" | "plan" | "about" | "arcade" | "glossary" | "tuning" | "telemetry" | "igfollow" | "raceday" | "eventslook" | "lobbylook" | "livelook" | "watchlook";

const KIND: Record<string, [string, string]> = {
  passed: ["A rower I follow passes me", "At most one a day, however many passed."],
  follow: ["Somebody follows me", "Requests to follow a private account always arrive."],
  liked: ["Likes", "Of a row of mine, or of a comment."],
  commented: ["Comments, replies and tags", "A comment on my row, a reply to one of mine, or my name in one."],
  rowed: ["A rower I follow logs a row", "Every row, from everybody you follow."],
  rowedAll: ["Anybody logs a row", "Every row there is."],
};
const WEB_NO_RING = (Platform.OS === "web" ? { outlineStyle: "none" } : {}) as object;
const PATH = "/api/row100k/app/settings";

export function SettingsScreen({ page, onPage, onPeople, onSignedOut, onWiki, onLocker, onClub, onRower, onRow, onErg, onIntro, onReplay }: { /* Replay the first touch (screens/Intro.tsx), nothing sent. */ onIntro?: () => void; /* Replay the end of a row (erg/replay.ts), nothing sent. */ onReplay?: (k: ReplayKind) => void; page?: SettingsPage; /* All telemetry: a piece opens its row, or the saved session. */ onRow?: (id: string) => void; onErg?: (id: string) => void; /* A rower pressed on the usage page: their profile. */ onRower?: (num: number) => void; /* Row Club's lobby (screens/RowClub.tsx), for an admin to open one. */ onClub?: () => void; onPage: (p: SettingsPage) => void; onPeople: (list: PeopleList) => void; onSignedOut: () => void; /* The owner's wiki (screens/Wiki.tsx), for an admin only. */ onWiki?: () => void; /* The skins won from the arcade's chests (screens/Locker.tsx), for an admin only while the arcade is his. */ onLocker?: () => void }) {
  const { refresh, signOut, me } = useSession();
  const look = useLookSwitch();
  const { data, error, reload } = useLoad(() => api<{ settings: SocialSettings }>(PATH), [], PATH);
  const [s, setS] = useState<SocialSettings | null>(data?.settings ?? null);
  const [failed, setFailed] = useState("");
  const [raceDay, setRaceDay] = useState(false);
  useEffect(() => {
    if (data) setS(data.settings);
  }, [data]);

  const save = async (body: Record<string, unknown>): Promise<boolean> => {
    if (!s) return false;
    const before = s;
    setS({ ...s, ...(body.avatarKey === null ? { avatar: null } : (body as Partial<SocialSettings>)) });
    setFailed("");
    try {
      setS((await api<{ settings: SocialSettings }>(PATH, { body })).settings);
      edits.n++;
      refresh();
      return true;
    } catch (err) {
      setS(before);
      setFailed(err instanceof Error ? err.message : "That did not save.");
      return false;
    }
  };
  const wrap = (children: ReactNode) => (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 140 }}>
      {children}
      {failed ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 12 }]}>{failed}</Text> : null}
    </ScrollView>
  );

  /* THE LIST, IN GROUPS BY WHO SEES WHAT (owner, 2026-11-30: "in the settings
   * page, I do kind of want separated the stuff that the normal people have
   * and what I have ... they're still like touching glossary, appearance,
   * notifications ... And same thing with like developer ... privacy policy,
   * terms of use, about can be grouped up together, and then sign out can be
   * at the bottom"): every rower's rows; the owner's, under a heading of
   * their own; the policy, the terms and About; the way out, last. */
  if (!page) {
    return wrap(
      <>
        {/* RACE DAY 2, live for every rower since 2026-12-10 (owner: "publish
            it live"): the black sign-up, over the whole screen
            (screens/RaceDay.tsx). */}
        {/* ROW Dev: the one race day page (owner, 2026-12-15); the store app, the sign-up. */}
        {raceDay && devFor(me) ? <RaceDayPageModal onClose={() => setRaceDay(false)} /> : raceDay ? <RaceDaySignup onClose={() => setRaceDay(false)} /> : null}
        <Go label="Race day 2" sub="January 30 · The Strip Barbell · opt in" onPress={() => setRaceDay(true)} />
        <Go label="Account" sub="Name, photo, Instagram, bio, birthday, height, weight" onPress={() => onPage("account")} />
        <Go label="Privacy" sub={s ? (s.isPrivate ? "Private account" : "Public account") : ""} onPress={() => onPage("privacy")} />
        <Go label="Notifications" sub="What you are told about" onPress={() => onPage("notifications")} />
        <Go label="Appearance" sub={look.dark ? "Dark" : "Light"} onPress={() => onPage("appearance")} />
        {/* THE GLOSSARY (owner, 2026-11-29: "If we're using a rowing term ...
            we should have a glossary ... put that in settings ... They can
            turn it off"). */}
        <Go label="Glossary" sub="Rowing words, in plain English" onPress={() => onPage("glossary")} />
        {/* The day the arcade opens to everybody (arcade/gate.ts), the
            Locker is on the list for them; the owner's is on Developer. */}
        {arcadeFor(me) && !me.isAdmin && onLocker ? <Go label="Locker" sub="Your piece's skins from the arcade's chests." onPress={onLocker} /> : null}
        {/* THE OWNER'S. Each row keeps the gate it had: an admin's alone,
            but Developer, which rower 000 (the reviewer's account) sees too.
            App usage (2026-11-29: "Where's my ... weekly active users"),
            the Concept2 Logbook (2026-11-26, ../concept2.tsx, in
            development), Utilities (2026-11-28, the planner), Game tuning
            (2026-11-30, crawler/GameTuning.tsx) and Developer (2026-11-28: Row
            Club, analytics, the arcade and the wiki live there). */}
        {me.isAdmin || me.isDev ? (
          <>
            <View style={{ height: 34 }} />
            {/* DEVELOPER (owner, 2026-11-30: "owner, let's rename that to
                developer"), and the arcade's two rows together under it
                ("things like game tuning, arcade should be grouped up
                together"): Arcade was on the Developer page and Game tuning
                out here. */}
            <Eye style={{ marginTop: 0, marginBottom: 0 }} left="Developer" />
            {me.isAdmin ? <Go label="App usage" onPress={() => onPage("usage")} /> : null}
            {/* RACE DAY (owner, 2026-12-09: "inside of the options menu ...
                a special race day section"): January 30, who is in which
                wave and on which erg, the waivers, the best 5Ks, the
                message to the field, and the sign-up page to preview
                (screens/RaceDay.tsx). */}
            {me.isAdmin ? <Go label="Race day" sub="January 30 · waves, ergs, waivers, send" onPress={() => onPage("raceday")} /> : null}
            {me.isAdmin ? <Go label="Concept2 Logbook" sub="Send your rows there by themselves" onPress={() => onPage("concept2")} /> : null}
            {me.isAdmin ? <Go label="Utilities" sub="The meters planner" onPress={() => onPage("utilities")} /> : null}
            {me.isAdmin ? <Go label="All telemetry" sub="With the recordings no row is tied to" onPress={() => onPage("telemetry")} /> : null}
            <Go label="Developer" sub={me.isAdmin ? "Analytics, the wiki" : "Reset this account"} onPress={() => onPage("developer")} />
            {/* The arcade's rows in ROW Dev only (arcade/gate.ts; owner, 2026-12-12: retired from the store app). */}
            {arcadeFor(me) ? (
              <>
                <View style={{ height: 26 }} />
                <Eye style={{ marginTop: 0, marginBottom: 0 }} left="Arcade" />
                {/* TELEMETRY, the rowing MMO's demo, with the arcade (owner, 2026-12-01: "I don't see it"). */}
                <Go label="Telemetry" sub="The rowing MMO demo. Turn the phone either way." onPress={() => void openTelemetry()} />
                <Go label="Arcade" sub="Pace, play without rowing, the Locker" onPress={() => onPage("arcade")} />
                <Go label="Game tuning" onPress={() => onPage("tuning")} />
              </>
            ) : null}
          </>
        ) : null}
        <View style={{ height: 34 }} />
        {/* What the store asks to be a press away: the policy and the terms;
            and About with them. */}
        <Go label="Privacy policy" onPress={() => Linking.openURL(SITE + "/row100k/app-privacy").catch(() => null)} />
        <Go label="Terms of use" onPress={() => Linking.openURL(SITE + "/row100k/app-terms").catch(() => null)} />
        <Go label="About" sub={`Version ${nativeVersion() || "—"} · ${STAMP}`} onPress={() => onPage("about")} />
        <View style={{ height: 34 }} />
        <Act
          label="Sign out"
          onPress={async () => {
            await signOut();
            onSignedOut();
          }}
        />
        {/* THE FOOT OF SETTINGS (owner, 2026-11-24: "we just put it just not
            a link to my Instagram. We just put for yourself and others as a
            footer there in the settings tab"): the splash's line, plain. */}
        <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1.2, color: C.gray, textAlign: "center", marginTop: 40 }}>FOR YOURSELF AND OTHERS</Text>
      </>,
    );
  }

  if (page === "password") return wrap(<DeveloperPassword />);
  /* What M2D costs, and ROWTEMBER's rate (owner, 2026-11-25): an admin
   * only, in the developer settings (screens/M2D.tsx M2dPlanner). */
  if (page === "planner") return wrap(me.isAdmin ? <M2dPlanner /> : null);
  if (page === "return") return wrap(me.isAdmin ? <M2dReturn /> : null);
  if (page === "m2d")
    return wrap(
      me.isAdmin ? (
        <>
          <M2dPlanner />
          <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, textTransform: "uppercase", marginTop: 44, paddingBottom: 8, borderBottomWidth: 3, borderColor: C.ink }}>Return</Text>
          <M2dReturn />
        </>
      ) : null,
    );
  if (page === "usage") return wrap(me.isAdmin ? <AppUsage onRower={onRower} /> : null);
  /* RACE DAY, the owner's console and the sign-up it previews. The sign-up
   * is not gated here: the route answers whoever it is open to (an admin
   * alone in production until race day 2 goes live), and nothing links it
   * but the console. */
  if (page === "raceday") return wrap(me.isAdmin ? <RaceDayAdmin /> : null);
  /* GAME TUNING, the owner's alone (crawler/GameTuning.tsx). */
  if (page === "tuning") return wrap(me.isAdmin ? <GameTuning /> : null);
  /* ALL TELEMETRY (owner, 2026-11-30: "there's probably a utility for us to
   * view all telemetry logs"): his own recordings, the ones never tied to a
   * logged row too, which the profile leaves off. */
  if (page === "telemetry") return me.isAdmin && me.me ? <TelemetryLogScreen num={me.me.rowerNumber} all onRow={onRow} onErg={onErg} /> : wrap(null);
  if (page === "costs") return wrap(me.isAdmin ? <CostsPage /> : null);
  if (page === "churn") return wrap(me.isAdmin ? <ChurnPage /> : null);
  if (page === "igfollow") return wrap(me.isAdmin ? <IgFollowPage /> : null);
  /* The Analytics page of before (2026-11-26), kept so a page pushed to it
   * still opens; its rows are on Developer now. */
  if (page === "analytics") return wrap(me.isAdmin ? <AnalyticsRows onPage={onPage} /> : null);
  if (page === "utilities")
    return wrap(me.isAdmin ? <Go label="Planner" sub="Meters by a day: a calendar of what to row, at a pace, in steps." onPress={() => onPage("plan")} /> : null);
  if (page === "plan") return wrap(me.isAdmin ? <PlannerPage rower={me.me?.rowerNumber ?? 0} /> : null);
  /* ABOUT, A PAGE OF ITS OWN (owner, 2026-11-25: "the about should
   * definitely just be in its own little settings folder"). */
  if (page === "about") return wrap(<About />);
  if (page === "concept2") return wrap(me.isAdmin ? <Concept2Card full /> : null);
  if (page === "arcade")
    return wrap(
      me.isAdmin ? (
        <>
          {/* The screen the connect page's Arcade row opens (crawler/ArcadeOptions.tsx), then the Locker and the resets. */}
          <ArcadeOptions onTuning={() => onPage("tuning")} telemetry admin />
          <View style={{ height: 12 }} />
          {onLocker ? <Go label="Locker" sub="Your piece's skins from the arcade's chests." onPress={onLocker} /> : null}
          <View style={{ height: 14 }} />
          <ArcadeDev />
        </>
      ) : null,
    );
  /* DEVELOPER, IN GROUPS (owner, 2026-11-28; see the list above): ROW CLUB,
   * ANALYTICS (each page a press away, as the Analytics page had them), THE
   * ARCADE (the Locker and the resets), THE WIKI, and the Developer account.
   * All of it an admin's alone but the last, which rower 000 sees too. */
  if (page === "developer") {
    return wrap(
      <>
        {me.isAdmin ? (
          <>
            <Eye style={{ marginTop: 0, marginBottom: 0 }} left="In development" />
            {/* ROW CLUB (owner, 2026-11-28): the host opened a lobby from here. Hidden 12-15 (src/club.ts CLUB_HIDDEN). */}
            {onClub && !CLUB_HIDDEN ? <Go label="Row Club" sub="Open a lobby and start a row for everyone." onPress={onClub} /> : null}
            {/* 12-14 director: the made-up races and the PM5s we know, in ROW Dev (DevRaces.tsx). */}
            {devFor(me) ? <Go label="Simulations" sub="A race of 300 mid-race, a rower live, a race about to start, race day mid-race" onPress={() => onPage("sims")} /> : null}
            {devFor(me) ? <Go label="Ergs" sub="Every PM5 we have data from" onPress={() => onPage("ergs")} /> : null}
            {devFor(me) ? <Go label="Connect test" sub="Several ergs at once" onPress={() => onPage("connect")} /> : null}
            {devFor(me) ? <Go label="Events tab" sub="The month, new or as it is; events and races apart; the race card" onPress={() => onPage("eventslook")} /> /* 12-15 events3 */ : null}
            {devFor(me) ? <Go label="Connected screen" sub="Its looks, and the log screen's; 1 is the store app's" onPress={() => onPage("lobbylook")} /> /* 12-15 lobby, 12-16 six */ : null}
            {devFor(me) ? <Go label="Races" sub="The races page, the card before the gun, start and code, the live card" onPress={() => onPage("livelook")} /> /* 12-16b end (was End of a row) */ : null}
            {devFor(me) ? <Go label="Watching a race" sub="The block over the field, three ways" onPress={() => onPage("watchlook")} /> /* 12-16c watch */ : null}
            {devFor(me) ? <ArcadeSwitch /> /* 12-15 lobby */ : null}
            <View style={{ height: 26 }} />
            <Eye style={{ marginTop: 0, marginBottom: 0 }} left="Analytics" right="Only you" />
            <AnalyticsRows onPage={onPage} />
            <View style={{ height: 26 }} />
            {/* The Arcade's row is on the list with Game tuning (owner, 2026-11-30). */}
            {/* THE WIKI, the owner's plans, for him alone (owner, 2026-11-24). */}
            <Eye style={{ marginTop: 0, marginBottom: 0 }} left="Wiki" right="Only you" />
            {onWiki ? <Go label="Wiki" sub="The plans, the arcade, the order of work." onPress={onWiki} /> : null}
            {/* THE FIRST TOUCH AGAIN (owner, 2026-11-30: "What is the best way to
                test this over and over? w/o having to make a real account"). */}
            {onIntro ? <Go label="Replay first touch" sub="Every screen a new rower sees, sign-in and join included. Nothing is saved." onPress={onIntro} /> : null}
            {/* THE TELEMETRY DEMO (owner, 2026-12-01: "Get the telemetry demo
                in the app ... horizontally as well as vertically"): the
                prototype page, in the phone's browser sheet, free to turn. */}
            {arcadeFor(me) ? <Go label="Telemetry demo" sub="The rowing MMO prototype. Turn the phone either way. Keys 0–3 or DEMO." onPress={() => void openTelemetry()} /> : null}
            {/* THE END OF A ROW, AGAIN (owner, 2026-12-14: "I need a way in the dev to simulate the end
                of a row ... I need to be able to play through that dopamine loop a lot"): a finished
                row made up on the phone, on the page a logged row lands on. Nothing is saved. */}
            {onReplay && devFor(me) ? (
              <>
                <View style={{ height: 26 }} />
                <Eye style={{ marginTop: 0, marginBottom: 0 }} left="End of a row" right="Nothing is saved" />
                {REPLAYS.map((r) => (
                  <Go key={r.kind} label={r.label} sub={r.sub} onPress={() => onReplay(r.kind)} />
                ))}
              </>
            ) : null}
          </>
        ) : null}
        {me.isDev || me.isAdmin ? <DeveloperRows isDev={!!me.isDev} onPassword={() => onPage("password")} onReset={() => refresh()} /> : null}
      </>,
    );
  }
  if (page === "sims") return wrap(devFor(me) ? <SimsPage /> : null);
  if (page === "ergs") return wrap(devFor(me) ? <ErgsPage /> : null);
  if (page === "connect") return wrap(devFor(me) ? <ConnectTest /> : null);
  if (page === "eventslook") return wrap(devFor(me) ? <EventsLookPicker /> : null);
  if (page === "lobbylook") return wrap(devFor(me) ? <LobbyLookPicker /> : null);
  if (page === "livelook") return wrap(devFor(me) ? <LiveLookPicker /> : null);
  if (page === "watchlook") return wrap(devFor(me) ? <WatchLookPicker /> : null);
  if (page === "glossary") return wrap(<GlossaryPage />);
  if (page === "appearance") {
    return wrap(<Setting title="Dark mode" body="Ink for the page, cream for the type. Only on this phone." on={look.dark} onChange={look.setDark} />);
  }
  if (!s) return <Waiting error={error} onRetry={reload} />;

  if (page === "privacy") {
    return wrap(
      <>
        <Setting title="Private account" body="Your rows and photos are shown only to followers you accept. You stay on the board, and your page keeps your totals." on={s.isPrivate} onChange={(v) => save({ isPrivate: v })} />
        {me.me ? <AddMeSetting /> /* 12-14 director; live with the races 12-16 */ : null}
        <View style={{ height: 18 }} />
        <Go label="Muted rowers" onPress={() => onPeople("muted")} />
        <Go label="Blocked rowers" onPress={() => onPeople("blocked")} />
      </>,
    );
  }

  if (page === "notifications") {
    const on = s.notifyOn ?? [];
    return wrap(
      <>
        <Eye style={{ marginTop: 0, marginBottom: 0 }} left="About you" />
        {s.kinds.map((k) => (
          <Setting key={k} title={KIND[k]?.[0] ?? k} body={KIND[k]?.[1] ?? ""} on={!s.notifyOff.includes(k)} onChange={(v) => save({ notifyOff: v ? s.notifyOff.filter((x) => x !== k) : [...s.notifyOff, k] })} />
        ))}
        {/* OFF until asked for (owner, 2026-11-21: "leave that as off for
            now, like default off"). */}
        <Eye style={{ marginBottom: 0 }} left="When a row is logged" right="Off until you turn them on" />
        {(s.optIn ?? []).map((k) => (
          <Setting key={k} title={KIND[k]?.[0] ?? k} body={KIND[k]?.[1] ?? ""} on={on.includes(k)} onChange={(v) => save({ notifyOn: v ? [...on, k] : on.filter((x) => x !== k) })} />
        ))}
        <Text style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 12 }}>For one rower only, press the bell beside FOLLOWING on their page.</Text>
      </>,
    );
  }

  return wrap(
    <AccountPage
      s={s}
      name={me.me?.displayName ?? ""}
      instagram={me.me?.instagram ?? ""}
      division={me.me?.division ?? ""}
      num={me.me?.rowerNumber ?? 0}
      save={save}
      onPhoto={async () => setS((await api<{ settings: SocialSettings }>(PATH)).settings)}
      onDeleted={async () => {
        await signOut();
        onSignedOut();
      }}
    />,
  );
}

/* ACCOUNT: the photo, the name and the handle, the bio, and three lines
 * that are the rower's own.
 *
 * THE NAME ON THE BOARD (owner, 2026-11-28: "on the account page. We need a
 * section to edit your name") and THE INSTAGRAM, optional (the same day:
 * "We don't need to ask for Instagram when we first sign up ... I like
 * having their Instagram because I want to be able to see who they are"):
 * both go to the site's own profile save, POST /api/row100k/join, which is
 * the join and the settings page's name/handle/board save in one route.
 * It writes all three of name, handle and board each time, so the board the
 * rower is on is sent back as it is. The name is 2 to 40 characters, as at
 * Join; a blank handle is none. */
const HANDLE = /^@?[a-zA-Z0-9._]{1,30}$/;
function AccountPage({ s, name, instagram, division, num, save, onPhoto, onDeleted }: { s: SocialSettings; name: string; instagram: string; division: string; num: number; save: (body: Record<string, unknown>) => Promise<boolean>; onPhoto: () => Promise<void>; onDeleted: () => Promise<void> }) {
  const [deleting, setDeleting] = useState(false);
  const { refresh } = useSession();
  /* The profile photo: one picture out of the library, sent, then named
   * as mine. `face` is "busy" while it goes, or what went wrong. */
  const [face, setFace] = useState("");
  const choose = async () => {
    setFace("");
    try {
      const got = await pickFace();
      if (!got) return;
      setFace("busy");
      await setAvatar(got);
      await onPhoto();
      edits.n++;
      refresh();
      setFace("");
    } catch (err) {
      setFace(err instanceof Error ? err.message : "That photo did not go up.");
    }
  };

  /* Birthday, height and weight are PICKED on wheels (owner, 2026-12-01:
   * "It should be a date entry ... We need both those metrics there";
   * src/pickers.tsx), shown in ft/in or cm and lb or kg, and kept metric,
   * as the site keeps them. */
  const [bio, setBio] = useState(s.bio ?? "");
  const [nm, setNm] = useState(name);
  const [ig, setIg] = useState(instagram);
  const [cm, setCm] = useState<number | null>(s.heightCm ?? null);
  const [kg, setKg] = useState<number | null>(s.weightKg ?? null);
  const [born, setBorn] = useState<string | null>(s.birthday ? s.birthday.slice(0, 10) : null);
  /* IT SAVES ITSELF (owner, 2026-11-29: "I just want the changes to be
   * saved whenever I leave the page. I don't want to have to click the save
   * button. I definitely don't want to make a change, leave the page, and
   * have it not be saved"). A moment after the typing stops, and again as
   * the page goes (the arrow, a swipe, another tab) or the app does, what is
   * typed goes up; there is no SAVE. What does not pass (a name too
   * short) stays here with its line in the
   * accent, and the rest is saved without it. Until that day, SAVE. */
  const [state, setState] = useState<"" | "busy" | "saved" | "failed">("");
  const [bad, setBad] = useState("");
  const now = useRef({ nm, ig, bio, cm, kg, born });
  now.current = { nm, ig, bio, cm, kg, born };
  const saveRef = useRef(save);
  saveRef.current = save;
  const alive = useRef(true);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const read = (v: typeof now.current) => {
    const body: Record<string, unknown> = {
      bio: v.bio,
      heightCm: v.cm ? Math.round(v.cm) : null,
      weightKg: v.kg ? Math.round(v.kg * 10) / 10 : null,
      birthday: v.born,
    };
    const cleanName = v.nm.replace(/\s+/g, " ").trim();
    const cleanIg = v.ig.trim().replace(/^@+/, "");
    return { body, cleanName, nameOk: cleanName.length >= 2 && cleanName.length <= 40, cleanIg, igOk: !cleanIg || HANDLE.test(cleanIg) };
  };
  /* What the server has, so an untouched page sends nothing. */
  const kept = useRef<{ name: string; ig: string; body: string } | null>(null);
  if (!kept.current) kept.current = { name, ig: instagram, body: JSON.stringify(read(now.current).body) };
  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!dirty.current) return chain.current;
    dirty.current = false;
    chain.current = chain.current.then(async () => {
      const k = kept.current!;
      const v = read(now.current);
      const why: string[] = [];
      if (!v.nameOk) why.push("The name on the board is 2 to 40 characters.");
      if (!v.igOk) why.push("That Instagram handle does not look right: letters, numbers, dots and underscores only.");
      let failed = false;
      let went = false;
      if (alive.current) setState("busy");
      /* The name and the handle go by the join route, only when one changed. */
      let sendName = v.nameOk ? v.cleanName : k.name;
      const sendIg = v.igOk ? v.cleanIg : k.ig;
      /* A NAME ANOTHER ROWER WEARS IS NOT SENT (owner, 2026-12-09, of a tester whose "Sharry"
         kept coming back as Sharry_149: "we need to give some indication as to whether or not the
         username that they're putting in is taken"). Asked again here, just before it would go,
         so a save never races the check under the field; it stays here, said in the accent. */
      if (sendName !== k.name) {
        const asked = await api<{ handle: string; taken: boolean }>(`/api/row100k/app/name?name=${encodeURIComponent(sendName)}`).catch(() => null);
        if (asked?.taken) {
          why.push(`${asked.handle} is taken. Try another name.`);
          sendName = k.name;
          failed = true;
        }
      }
      if (sendName !== k.name || sendIg !== k.ig) {
        try {
          await api("/api/row100k/join", { body: { displayName: sendName, instagram: sendIg, division } });
          k.name = sendName;
          k.ig = sendIg;
          edits.n++;
          went = true;
        } catch (err) {
          failed = true;
          why.push(err instanceof Error ? err.message : "The name did not save.");
        }
      }
      const key = JSON.stringify(v.body);
      if (key !== k.body) {
        if (await saveRef.current(v.body)) {
          k.body = key;
          went = true;
        } else failed = true;
      }
      /* A failed send is tried again on the next edit or the way out. */
      if (failed) dirty.current = true;
      allWent.current = !failed && v.nameOk && v.igOk;
      if (!alive.current) return;
      setBad(why.join(" "));
      setState(failed ? "failed" : went ? "saved" : "");
    });
    return chain.current;
  };
  /* Whether the last save sent everything that was typed. */
  const allWent = useRef(true);
  const [changed, setChanged] = useState(false);
  const edited = () => {
    dirty.current = true;
    setChanged(true);
    setState("");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 1200);
  };
  /* THE TICK AT THE TOP RIGHT once anything has changed (owner, 2026-12-09; src/headCheck.ts):
     a press saves what is there now and, if all of it went, goes back. Leaving any other way
     still saves, as above. */
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => {
    if (!changed) return;
    setHeadCheck({
      busy: state === "busy",
      press: async () => {
        await flushRef.current();
        return allWent.current;
      },
    });
  }, [changed, state]);
  useEffect(() => () => setHeadCheck(null), []);
  /* the name another rower wears, said under the field as it is typed */
  const nameCheck = useNameCheck(nm, kept.current?.name ?? name);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st !== "active") void flush();
    });
    return () => {
      sub.remove();
      alive.current = false;
      void flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const field = { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderCurve: "continuous", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontFamily: F.sans, fontSize: 16, color: C.ink } as const;
  const label = (t: string) => <Text style={[mono(10, false, C.gray, 0.14), { marginTop: 18, marginBottom: 6 }]}>{t}</Text>;

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingBottom: 14, borderBottomWidth: 1, borderColor: C.line }}>
        <Avatar uri={s.avatar} name={name} num={num} size={64} />
        <View style={{ flex: 1, gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Small label={face === "busy" ? "Sending" : s.avatar ? "Change photo" : "Add a photo"} fill disabled={face === "busy"} onPress={choose} />
            {s.avatar ? <Small label="Remove" disabled={face === "busy"} onPress={() => save({ avatarKey: null })} /> : null}
          </View>
          {/* No line of what the photo is for (owner, 2026-11-23: "we can
              remove the text that says shown beside your name, without one
              your initials are"); only a word while it is being sent. */}
          {face && face !== "busy" ? <Text style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray }}>{face}</Text> : null}
        </View>
      </View>

      {label("Name on the board")}
      <TextInput
        accessibilityLabel="Name on the board"
        value={nm}
        onChangeText={(t) => {
          setNm(t.slice(0, 40));
          edited();
        }}
        maxLength={40}
        autoCorrect={false}
        style={[field, WEB_NO_RING]}
      />
      {nameCheck.state === "taken" ? (
        <Text accessibilityLiveRegion="polite" style={[mono(11, false, C.accent, 0.1), { marginTop: 8 }]}>{`${nameCheck.handle} is taken. Try another name.`}</Text>
      ) : null}
      {label("Instagram")}
      <TextInput
        accessibilityLabel="Instagram handle"
        value={ig}
        onChangeText={(t) => {
          setIg(t);
          edited();
        }}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={31}
        placeholder="@yourhandle"
        placeholderTextColor={C.gray}
        style={[field, WEB_NO_RING]}
      />

      {label(`Bio · ${bio.length}/150`)}
      <TextInput
        accessibilityLabel="Bio"
        value={bio}
        onChangeText={(t) => {
          setBio(t.slice(0, 150));
          edited();
        }}
        multiline
        maxLength={150}
        placeholder="A line or two, shown on your page"
        placeholderTextColor={C.gray}
        style={[field, { minHeight: 76, textAlignVertical: "top" }, WEB_NO_RING]}
      />

      <Eye left="Only you see these" style={{ marginBottom: 0, marginTop: 30 }} />
      <BirthdayPicker
        value={born}
        onChange={(v) => {
          setBorn(v);
          edited();
        }}
      />
      <HeightPicker
        value={cm}
        onChange={(v) => {
          setCm(v);
          edited();
        }}
      />
      <WeightPicker
        value={kg}
        onChange={(v) => {
          setKg(v);
          edited();
        }}
      />

      {bad ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 12 }]}>{bad}</Text> : null}
      {/* No SAVE: a quiet word of where it stands, and RETRY when it did not go. */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 18, minHeight: 18 }}>
        {state === "busy" ? <Text style={mono(11, false, C.gray)}>Saving</Text> : state === "saved" ? <Text style={mono(11, false, C.gray)}>Saved</Text> : null}
        {state === "failed" ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Not saved. Try again." onPress={() => void flush()} hitSlop={10}>
            <Text style={mono(11, false, C.accent)}>Not saved · Retry</Text>
          </Pressable>
        ) : null}
      </View>

      {/* THE WAY OUT FOR GOOD. Apple asks that an account made in an app
          can be deleted in it; and it is the rower's own to delete. */}
      <View style={{ marginTop: 44, borderTopWidth: 1, borderColor: C.line }}>
        <Act label="Delete account" danger onPress={() => setDeleting(true)} />
      </View>
      {deleting ? <DeleteSheet num={num} onClose={() => setDeleting(false)} onDeleted={onDeleted} /> : null}
    </>
  );
}

/* DELETE ACCOUNT: what goes, and the rower's own number typed back before
 * it will. */
function DeleteSheet({ num, onClose, onDeleted }: { num: number; onClose: () => void; onDeleted: () => Promise<void> }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const n3 = String(num).padStart(3, "0");
  const go = async () => {
    setBusy(true);
    setError("");
    try {
      await api("/api/row100k/app/account", { method: "DELETE", body: { confirm: num } });
      await onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not go through.");
      setBusy(false);
    }
  };
  return (
    <Sheet title="Delete account" right={"Rower " + n3} onClose={onClose}>
      <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 10 }}>
        This deletes your rower for good: every row you have logged, your photos, your followers and who you follow, your likes, comments and saved telemetry. It cannot be undone. Type your rower number, {n3}, to go ahead.
      </Text>
      <TextInput accessibilityLabel="Your rower number" value={typed} onChangeText={setTyped} keyboardType="number-pad" placeholder={n3} placeholderTextColor={C.line} style={[{ marginTop: 14, borderBottomWidth: 2, borderColor: C.ink, fontFamily: F.black, fontSize: 28, color: C.ink, paddingVertical: 6 }, WEB_NO_RING]} />
      {error ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{error}</Text> : null}
      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
        <Small label="Cancel" onPress={onClose} />
        <Small label={busy ? "Deleting" : "Delete my account"} fill disabled={busy || typed.trim() === "" || Number(typed) !== num} onPress={go} />
      </View>
    </Sheet>
  );
}

/* ANALYTICS (owner, 2026-11-26: "all those back-end analytics that are
 * designed for me"): App usage, M2D (the exposure, then the return: "the
 * two M2D settings options can be put into one M2D"), Costs and Churn. */
function AnalyticsRows({ onPage }: { onPage: (p: SettingsPage) => void }) {
  return (
    <>
      <Go label="App usage" onPress={() => onPage("usage")} />
      <Go label="M2D" sub="What the match can cost, and what it buys: cost per rower, who keeps rowing." onPress={() => onPage("m2d")} />
      <Go label="Costs" sub="What it costs a month to run, service by service." onPress={() => onPage("costs")} />
      <Go label="Churn" sub="Who signs up and never rows, the odds of another row, month to month." onPress={() => onPage("churn")} />
      <Go label="Instagram to follow" sub="Rowers with a handle @rowtember hasn't followed yet." onPress={() => onPage("igfollow")} />
    </>
  );
}

/* A line that leads to a page: its name, a word about what is there, and
 * the arrow. */
/* What the Developer and an admin see in the list, under the policy and
 * the terms. A reset is pressed twice: once to ask, once to do it. */
function DeveloperRows({ isDev, onPassword, onReset }: { isDev: boolean; onPassword: () => void; onReset: () => void }) {
  const [ask, setAsk] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const reset = async () => {
    if (!ask) {
      setAsk(true);
      setNote("Everything this account changed goes, and rower 001's rows are copied back. Press again to reset.");
      return;
    }
    setBusy(true);
    setNote("");
    try {
      const r = await api<{ rows: number }>("/api/row100k/app/dev", { body: { reset: true } });
      edits.n++;
      onReset();
      setNote(`Reset. ${r.rows.toLocaleString("en-US")} rows copied from rower 001.`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "That did not work.");
    }
    setAsk(false);
    setBusy(false);
  };
  return (
    <>
      <View style={{ height: 26 }} />
      <Eye style={{ marginTop: 0, marginBottom: 0 }} left="The Developer account" />
      {isDev ? <Act label={busy ? "Resetting" : ask ? "Press again to reset" : "Reset this account"} danger={ask} onPress={busy ? () => null : reset} /> : null}
      {isDev && !note ? <Text style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 8 }}>A copy of rower 001 that only this account sees. What you change stays until tomorrow, then rower 001 is copied again.</Text> : null}
      {note ? <Text style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 8 }}>{note}</Text> : null}
      {!isDev ? <Go label="Developer password" sub="Opens the Developer account, rower 000" onPress={onPassword} /> : null}
    </>
  );
}

/* THE ARCADE'S DEVELOPER BUTTONS (owner, 2026-11-24: "Maybe there's a
 * section for developer in the settings and put that as one of them"), for
 * an admin: each pressed twice, once to ask and once to do it. They touch
 * only the arcade kept on this phone (the XP, the boat, the locker); never
 * a row, the meters or anything on the site. */
type DevReset = { id: string; label: string; ask: string; done: string; run: () => Promise<unknown> };
/* THE WHOLE CHARACTER, at the top (owner, 2026-11-24: one button that puts
 * everything back to level 1): the XP, the coins, the boat, the skills,
 * the look and the unlocks. */
const WHOLE: DevReset = {
  id: "whole",
  label: "Reset my whole character",
  ask: "Level 1: XP, coins, boat, skills, appearance, unlocks, the run, its stars and the boxes all go. Press again.",
  done: "Level 1: no XP, no coins, no upgrades, the plain box, an empty locker, floor 1, no stars, no boxes.",
  run: async () => {
    await setXp(0);
    await resetBoat();
    await resetLook();
    await resetUnlocks();
    await resetRun();
    await resetBoxes();
  },
};
const ARCADE_DEV: DevReset[] = [
  { id: "level", label: "Reset my level", ask: "Your XP goes to 0. Press again.", done: "Level 1, no XP.", run: () => setXp(0) },
  { id: "run", label: "Reset my run", ask: "Back to floor 1 of run 1, and the stars go. Press again.", done: "Floor 1, run 1, no stars.", run: () => resetRun() },
  { id: "boxes", label: "Add 5 boxes and a boss box", ask: "Five boxes and a boss box, to open after your next row. Press again.", done: "Added: five boxes and a boss box.", run: () => addBoxes(5, 1) },
  { id: "coins", label: "Reset my coins", ask: "Your coins go to 0. Press again.", done: "No coins.", run: () => resetCoins() },
  { id: "boat", label: "Reset my boat", ask: "The HULL upgrade goes to level 0. Press again.", done: "The hull is at level 0.", run: () => resetHull() },
  { id: "skills", label: "Reset my skills", ask: "DAMAGE, QUICK and EASE go to level 0. Press again.", done: "The skills' upgrades are at 0.", run: () => resetSkills() },
  { id: "look", label: "Reset my appearance", ask: "Your piece goes back to the plain box. Press again.", done: "The plain box, nothing on.", run: () => resetLook() },
  { id: "unlocks", label: "Reset all unlocks", ask: "Every item you have won goes. Press again.", done: "No items: the locker is empty.", run: () => resetUnlocks() },
  { id: "all", label: "Unlock everything", ask: "Every item in the locker becomes yours. Press again.", done: "Every item is yours.", run: () => unlockAll() },
];
function ArcadeDev() {
  const [ask, setAsk] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const press = async (d: DevReset) => {
    if (ask !== d.id) {
      setAsk(d.id);
      setNote(d.ask);
      return;
    }
    setAsk(null);
    try {
      await d.run();
      setNote(d.done);
    } catch {
      setNote("That did not work.");
    }
  };
  return (
    <>
      <Eye style={{ marginTop: 0, marginBottom: 0 }} left="Resets" />
      <Act label={ask === WHOLE.id ? `Press again: ${WHOLE.label.toLowerCase()}` : WHOLE.label} danger onPress={() => press(WHOLE)} />
      <View style={{ height: 14 }} />
      <Eye style={{ marginTop: 0, marginBottom: 0 }} left="One at a time" />
      {ARCADE_DEV.map((d) => (
        <Act key={d.id} label={ask === d.id ? `Press again: ${d.label.toLowerCase()}` : d.label} danger={ask === d.id} onPress={() => press(d)} />
      ))}
      <Text style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 8 }}>{note || "The arcade on this phone only: your rows and meters are never touched."}</Text>
    </>
  );
}

/* THE PASSWORD, for an admin: typed here, kept on the site only as a
 * digest. Nobody can read it back, so a forgotten one is set again. */
function DeveloperPassword() {
  const { data } = useLoad(() => api<{ passwordSet: boolean }>("/api/row100k/app/dev"), [], "/api/row100k/app/dev");
  const [pass, setPass] = useState("");
  const [state, setState] = useState<"" | "busy" | "saved">("");
  const [bad, setBad] = useState("");
  const field = { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderCurve: "continuous", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontFamily: F.sans, fontSize: 16, color: C.ink } as const;
  const submit = async () => {
    if (pass.length < 8) {
      setBad("At least 8 characters.");
      return;
    }
    setBad("");
    setState("busy");
    try {
      await api("/api/row100k/app/dev", { body: { password: pass } });
      setPass("");
      setState("saved");
    } catch (err) {
      setBad(err instanceof Error ? err.message : "That did not save.");
      setState("");
    }
  };
  return (
    <>
      <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.ink }}>
        The Developer account is rower 000: a copy of rower 001 that only it can see. Under the sign-in buttons, Developer sign-in opens it with this password alone. Give it to Apple's reviewer in the review notes.
      </Text>
      <Text style={[mono(10, false, C.gray, 0.14), { marginTop: 22, marginBottom: 6 }]}>
        {state === "saved" || data?.passwordSet ? "New password · one is set" : "Password · none set yet"}
      </Text>
      <TextInput
        accessibilityLabel="Developer password"
        value={pass}
        onChangeText={(t) => {
          setPass(t);
          if (state === "saved") setState("");
        }}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="8 characters or more"
        placeholderTextColor={C.gray}
        onSubmitEditing={submit}
        style={[field, WEB_NO_RING]}
      />
      {bad ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 12 }]}>{bad}</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 18 }}>
        <Small label={state === "busy" ? "Saving" : "Save"} fill disabled={state === "busy"} onPress={submit} />
        {state === "saved" ? <Text style={mono(11, false, C.gray)}>Saved</Text> : null}
      </View>
    </>
  );
}

/* ABOUT (owner, 2026-11-24, unable to tell whether his phone had the
 * newest code: "Maybe if I could have the Apple version be in my settings
 * somewhere, right? Like an about type of deal"). At the foot of the list:
 * the store's version and build number, the update stamp the splash
 * prints, the channel, and whether a newer update is waiting, with a
 * button that fetches it and starts the app again on it.
 *
 * The build number comes from expo-application, which the build already
 * carries (expo-notifications brings it), read in a try so a build without
 * it shows the version alone. */
function nativeVersion(): string {
  let v = "";
  let n = "";
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const A = require("expo-application") as { nativeApplicationVersion: string | null; nativeBuildVersion: string | null };
    v = A.nativeApplicationVersion ?? "";
    n = A.nativeBuildVersion ?? "";
  } catch {
    /* not in this build */
  }
  if (!v) v = Constants.expoConfig?.version ?? "";
  return n ? `${v} (${n})` : v;
}

type Fresh = "checking" | "current" | "newer" | "fetching" | "failed" | "off";
function About() {
  const off = Platform.OS === "web" || __DEV__ || !Updates.isEnabled;
  const [state, setState] = useState<Fresh>(off ? "off" : "checking");
  const check = () => {
    setState("checking");
    Updates.checkForUpdateAsync().then(
      (r) => setState(r.isAvailable ? "newer" : "current"),
      () => setState("failed"),
    );
  };
  useEffect(() => {
    if (!off) check();
    // Once, as the list opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const take = async () => {
    setState("fetching");
    try {
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch {
      setState("failed");
    }
  };
  const published = !off && !Updates.isEmbeddedLaunch && Updates.createdAt ? Updates.createdAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  const line = (k: string, v: string) => (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
      <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.ink }}>{k}</Text>
      <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.gray, fontVariant: ["tabular-nums"], flexShrink: 1, textAlign: "right" }}>{v}</Text>
    </View>
  );
  /* CHECK FOR UPDATES, A LINE OF THE TABLE (owner, 2026-11-25: "the up to
   * date and check it again buttons are a little weird ... there could be a
   * check version ... not in a table, not in a button"): its name on the
   * left, what the check found on the right; a press checks again, or,
   * with one waiting, gets it. */
  const right =
    state === "checking" ? "Checking…" : state === "current" ? "Up to date ✓" : state === "newer" ? "Get the update" : state === "fetching" ? "Getting it…" : state === "failed" ? "Try again" : "—";
  const say =
    state === "off"
      ? Platform.OS === "web"
        ? "The web build is always the newest: the site serves it fresh."
        : "Updates are off in a development build: it runs the code on this computer."
      : state === "checking"
        ? "Checking for a newer update…"
        : state === "current"
          ? "Up to date."
          : state === "newer"
            ? "A newer update is ready: close and reopen ROW, or get it now."
            : state === "fetching"
              ? "Getting the update…"
              : "Could not check just now. Try again in a moment.";
  return (
    <View>
      <Eye left="About" />
      {line("Version", nativeVersion() || "—")}
      {line("Update", published ? `${STAMP} · ${published}` : `${STAMP} · in the build`)}
      {!off && Updates.channel ? line("Channel", Updates.channel) : null}
      {off ? (
        <Text style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 12 }}>{say}</Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Check for updates. ${say}`}
          accessibilityLiveRegion="polite"
          disabled={state === "checking" || state === "fetching"}
          onPress={state === "newer" ? take : check}
          style={({ pressed }) => ({ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 16, minHeight: 48, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}
        >
          <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.ink }}>Check for updates</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {state === "checking" || state === "fetching" ? <ActivityIndicator color={C.gray} /> : null}
            <Text style={{ fontFamily: state === "newer" ? F.bold : F.sans, fontSize: 15, color: state === "newer" ? C.accent : C.gray }}>{right}</Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}

function Go({ label, sub, onPress }: { label: string; sub?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 60, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{label}</Text>
        {sub ? <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 3 }}>{sub}</Text> : null}
      </View>
      <Text style={{ fontFamily: F.black, fontSize: 16, color: C.gray }}>→</Text>
    </Pressable>
  );
}

/* THE GLOSSARY: the switch that underlines a rowing word the first time it
 * shows (term.tsx), and every word with what it is. A word pressed once is
 * not underlined again; turning the switch back on underlines them all
 * again. */
function GlossaryPage() {
  const g = useGloss();
  return (
    <>
      <Setting
        title="Highlight terms"
        body="Underline a rowing word the first time it shows. Press it once to read it, and it is not underlined again."
        on={g.on}
        onChange={(v) => {
          setHighlight(v);
          if (v) forgetSeen();
        }}
      />
      <Eye left="Every word" right={`${GLOSSARY.length} words`} style={{ marginBottom: 0 }} />
      {GLOSSARY.map((t) => (
        <View key={t.id} style={{ paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line }}>
          <Text style={{ fontFamily: F.black, fontSize: 18, lineHeight: 22, color: C.ink }}>{t.word}</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 4 }}>{t.say}</Text>
        </View>
      ))}
    </>
  );
}

/* A setting: what it is, what it does in a sentence, and its switch. */
function Setting({ title, body, on, onChange }: { title: string; body: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{title}</Text>
        {body ? <Text style={{ fontFamily: F.sans, fontSize: 13, lineHeight: 18, color: C.gray, marginTop: 4 }}>{body}</Text> : null}
      </View>
      <Switch accessibilityLabel={title} value={on} onValueChange={onChange} trackColor={{ false: C.line, true: C.accent }} thumbColor={Platform.OS === "android" ? (on ? C.onAccent : "#fff") : undefined} ios_backgroundColor={C.line} />
    </View>
  );
}
