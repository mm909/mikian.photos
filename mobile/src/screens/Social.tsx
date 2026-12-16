import { useIsLive } from "../live/watch";
import { LiveTag } from "./Watch";
import * as Clipboard from "expo-clipboard";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, FlatList, Keyboard, Linking, Modal, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { buzz, pulled } from "../buzz";
import { ROWER_URL, shareLink } from "../files";
import { api, rowsChanged, type Counts, type FollowState, type Notice, type Person, type Rel } from "../api";
import { SearchIcon } from "../icons";
import { useSession } from "../session";
import { mono } from "../site";
import { C, F, MONTHS, fmtClock, fmtInt } from "../theme";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Avatar, Waiting, useKeyboardHeight, useLoad, useModalHold, useScrollDir, holdTouches } from "../ui";
import { sheetLook, useWide } from "../layout";
import { PackPicker } from "./PackPicker";
import { ExploreView } from "./Explore";

/* FOLLOWING, SEARCH, THE NOTIFICATION CENTRE, PRIVACY, BLOCK AND REPORT
 * (pass 3, 2026-11-21). The owner's list, 2026-11-20: "follow someone, set
 * my account private, accept (or decline) a follow request when private,
 * block someone, see only who I follow in my feed, turn notifications on
 * or off per person, a notification centre"; "search function"; "we will
 * need a report func to comply w/ apple".
 *
 * THE LOOK, after his read of the first version (2026-11-21): no tinted
 * rows ("not a fan of this yellow backdrop"), no boxed buttons on a line
 * that can simply be pressed ("we don't need the follow button on the
 * search ... let us just click on the rower"), no labels a rower does not
 * need ("we do not need to label if an account is private"). So: paper,
 * hairlines between lines, the grey number and the bold name as on the
 * board, and the blue kept for the one thing to press.
 *
 * Every rule about who sees what is the server's (lib/rowSocial.ts there);
 * these screens only ask and draw the answer. */

const num3 = (n: number) => String(n).padStart(3, "0");
/* In a browser the field must not draw the browser's own focus ring. */
const WEB_NO_RING = (Platform.OS === "web" ? { outlineStyle: "none" } : {}) as object;

/* ---- pieces ---------------------------------------------------------- */

/* A small button: the blue one acts, the outlined one is the way out. */
export function Small({ label, onPress, fill, disabled }: { label: string; onPress: () => void; fill?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} hitSlop={4} style={({ pressed }) => ({ height: 32, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1.5, borderColor: fill ? C.accent : C.gray, backgroundColor: fill ? C.accent : "transparent", opacity: disabled ? 0.4 : pressed ? 0.6 : 1 })}>
      <Text style={mono(10, true, fill ? C.onAccent : C.ink, 0.12)}>{label}</Text>
    </Pressable>
  );
}

/* FOLLOW (the blue), REQUESTED (a private rower has been asked; a press
 * takes it back), FOLLOWING (a press stops). The server answers how the
 * two now stand and the caller redraws from that. */
export function FollowButton({ num, state, onChange, block }: { num: number; state: Rel["following"]; onChange: (r: { rel: Rel; counts: Counts }) => void; /* On a profile: one of the two buttons under the head, as Instagram sets them. */ block?: boolean }) {
  const { me, refresh } = useSession();
  const [busy, setBusy] = useState(false);
  /* AT ONCE, AND FELT (owner, 2026-12-01: "when I follow, I feel like it should happen quicker
     ... when we unfollow or follow, it should get a little haptic feedback"): the button turns
     the moment it is pressed, with a tick, and the server's answer settles it after; a press that
     fails puts it back. */
  const [guess, setGuess] = useState<Rel["following"] | null>(null);
  useEffect(() => setGuess(null), [state]);
  if (!me.me) return null;
  const shown = guess ?? state;
  const press = async () => {
    if (busy) return;
    buzz.tick();
    const action = shown === "none" ? "follow" : "unfollow";
    setGuess(action === "follow" ? "accepted" : "none");
    setBusy(true);
    try {
      onChange(await api<{ rel: Rel; counts: Counts }>("/api/row100k/app/follow", { body: { num, action } }));
      refresh();
    } catch {
      setGuess(null);
    }
    setBusy(false);
  };
  const label = shown === "none" ? "Follow" : shown === "pending" ? "Requested" : "Following";
  if (block)
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} style={({ pressed }) => ({ flex: 1, alignItems: "center", justifyContent: "center", height: 32, borderCurve: "continuous", borderRadius: 8, backgroundColor: shown === "none" ? C.accent : C.pale, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontFamily: F.semi, fontSize: 13.5, color: shown === "none" ? C.onAccent : C.ink }}>{label}</Text>
      </Pressable>
    );
  return <Small label={label} fill={shown === "none"} onPress={press} />;
}

/* One rower in a list: the grey number, the bold name, the handle under
 * it, and whatever the list puts at the right. The whole line opens them. */
function PersonLine({ p, onRower, right, share, handle = true, sub }: { p: { rowerNumber: number; numStr: string; name: string; instagram: string; avatar?: string | null }; onRower: (n: number) => void; right?: ReactNode; share?: number; /* The search leaves the handle off (owner, 2026-11-23: "Maybe we can leave out the Instagram handle from the search results"). */ handle?: boolean; /* THE SEARCH'S LINE, AS INSTAGRAM'S (owner, 2026-11-24: "the text is a little large ... what I want to copy from this is just the text sizing and placement, and where they have like a bio or who's following them, we can just put their total number of meters rowed"): a bigger round avatar, the name in a medium semibold line, a smaller grey line under it with the rower's number and all-time meters. */ sub?: string }) {
  /* Over a bar, the small type is a shade darker (owner, 2026-11-21: "the
   * lighter text is a little hard to read, especially when we have ... the
   * colored bars behind them"). */
  const small = share !== undefined ? C.soft : C.gray;
  /* ROWING NOW, as last heard (live/watch.ts): a LIVE mark at the line's
   * end. Asks for nothing itself; the line opens the profile, where the
   * mark opens the rower watched. */
  const live = useIsLive(p.rowerNumber);
  if (sub !== undefined)
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64 }}>
        {share !== undefined ? <Wash share={share} /> : null}
        <Avatar uri={p.avatar} name={p.name} num={p.numStr || p.rowerNumber} size={48} />
        <Pressable accessibilityRole="link" accessibilityLabel={`${p.name}, rower ${p.numStr}, ${sub}`} onPress={() => onRower(p.rowerNumber)} style={({ pressed }) => ({ flex: 1, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
          <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 15, lineHeight: 19, color: C.ink }}>
            {p.name}
          </Text>
          <Text numberOfLines={1} style={{ fontFamily: F.sans, fontSize: 13.5, lineHeight: 18, color: small, marginTop: 1, fontVariant: ["tabular-nums"] }}>
            {sub}
          </Text>
        </Pressable>
        {live ? <LiveTag small /> : null}
        {right}
      </View>
    );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58, borderBottomWidth: 1, borderColor: C.line }}>
      {share !== undefined ? <Wash share={share} /> : null}
      <Avatar uri={p.avatar} name={p.name} num={p.numStr || p.rowerNumber} size={36} />
      <Pressable accessibilityRole="link" accessibilityLabel={`${p.name}, rower ${p.numStr}`} onPress={() => onRower(p.rowerNumber)} style={({ pressed }) => ({ flex: 1, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>
          <Text style={{ fontFamily: F.mono, fontSize: 12, color: small }}>{p.numStr} · </Text>
          {p.name}
        </Text>
        {handle && p.instagram ? <Text style={{ fontFamily: F.mono, fontSize: 12, color: small, marginTop: 3 }}>@{p.instagram}</Text> : null}
      </Pressable>
      {live ? <LiveTag small /> : null}
      {right}
    </View>
  );
}

/* THE BAR BEHIND A LINE of the opening list on the search tab (owner,
 * 2026-11-22: "bars that fill up kind of like the board ... the bar full
 * for the first one and then a proportion of that for all the others").
 * The board's own wash, grown in from the left once. */
function Wash({ share }: { share: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: Math.max(0, Math.min(1, share)), duration: 800, easing: Easing.bezier(0.2, 0.7, 0.2, 1), useNativeDriver: false }).start();
  }, [a, share]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: -20, right: -20, top: 0, bottom: 0 }}>
      <Animated.View style={{ height: "100%", backgroundColor: C.wash, width: a.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
    </View>
  );
}

/* A sheet that comes up from the foot of the screen, for a short choice. */
export function Sheet({ title, right, onClose, children }: { title: string; right?: string; onClose: () => void; children: ReactNode }) {
  /* UP FROM THE FOOT (owner, 2026-11-22: "especially when we click these
   * three dots ... it animates up from the bottom. So let's make sure we
   * animate up from the bottom"): the shade fades in while the sheet rises. */
  useModalHold();
  /* A sheet with a field in it stands on the keyboard, paper behind it. */
  const kb = useKeyboardHeight();
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start();
  }, [a]);
  /* ON AN IPAD, A CARD IN THE MIDDLE (src/layout.ts sheetLook): a slab
   * across the foot of a big screen is a long way from the thumb and from
   * what opened it. The keyboard, when up, still lifts it. */
  const wide = useWide();
  const look = sheetLook(wide);
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <View {...holdTouches} style={[look.frame, { paddingBottom: kb }]}>
        <Animated.View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.5)", opacity: a }}>
          <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1 }} />
        </Animated.View>
        {kb > 0 && !wide ? <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: kb + 40, backgroundColor: C.paper }} /> : null}
        <Animated.View style={[{ backgroundColor: C.paper, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 20, paddingTop: 18, paddingBottom: kb > 0 || wide ? 14 : 34, width: "100%", maxWidth: 560, alignSelf: "center", opacity: wide ? a : 1, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [look.rise, 0] }) }] }, look.card]}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", borderBottomWidth: 1, borderColor: C.ink, paddingBottom: 8, marginBottom: 6 }}>
            <Text style={mono(11, true)}>{title}</Text>
            {right ? (
              <Text numberOfLines={1} style={[mono(11, false, C.gray), { flexShrink: 1, marginLeft: 12 }]}>
                {right}
              </Text>
            ) : null}
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

/* A line of a sheet that does something. */
export function Act({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 52, justifyContent: "center", borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: F.bold, fontSize: 16, color: danger ? C.accent : C.ink }}>{label}</Text>
    </Pressable>
  );
}

/* THE SWITCH (owner, 2026-11-21, of a square one: "these buttons still are
 * looking a little silly ... let's make them like the Apple on-offs, but I
 * don't want it to be green ... they should be like a little oval ...
 * really just what Instagram's buttons look like. Let's just copy that").
 * A pill with a round knob that slides: white with a dark knob when off,
 * the blue with a white knob when on. */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  const a = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: on ? 1 : 0, duration: 160, useNativeDriver: Platform.OS !== "web" }).start();
  }, [a, on]);
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={() => onChange(!on)} hitSlop={10} style={{ width: 52, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: on ? C.accent : C.gray, backgroundColor: on ? C.accent : "#fff", justifyContent: "center" }}>
      <Animated.View style={{ width: 22, height: 22, borderRadius: 11, marginLeft: 2.5, backgroundColor: on ? C.onAccent : "#15171a", transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) }] }} />
    </Pressable>
  );
}

/* ---- search ---------------------------------------------------------- */

/* SEARCH (owner, 2026-11-20: "search function"; 2026-11-21: "rower 01,
 * first name, last name, meters, Instagram handle. That's it"): one field,
 * the roster under it. A name, a handle or a rower number.
 *
 * As it stands after his read of 2026-11-22: the FIELD is in the app's top
 * bar, where the mark is on other tabs ("maybe that's where the search text
 * box actually goes"); the keyboard waits to be asked for ("let's not open
 * up the keyboard right when we click the search button") and goes away
 * when the list is dragged ("the same behavior as Instagram"). With
 * nothing typed: the rowers lately opened from here ("a recent section,
 * just like Instagram search"), then the ten with the most lifetime
 * meters, wearing the board's bars. A line opens the rower.
 *
 * Since 2026-11-29, with nothing typed, the EXPLORE PAGE instead
 * (Explore.tsx; owner: "What would it look like if we copied Instagram's
 * search page"): the big card and the grid of rowers' pictures, the recent
 * rowers riding along at its top as faces.
 *
 * THREE STATES (owner, 2026-12-01: "When we first get to the search page and
 * we haven't clicked anything yet, we remove the search history, those
 * bubbles from the top, and just have this preview and those preview rows.
 * And then when I click on the search bar ... it will replace it with my
 * current search history, like in a list ... my name and my profile icon and
 * my total meters rowed lifetime"; "Let's not let users hit the X on those
 * recent searches"): the field idle and empty, the explore page alone; the
 * field focused (App.tsx onFocus) and empty, the recent rowers as lines, no
 * way to clear them; something typed, the search. */
export function SearchScreen({ text, focused, onRower, onRow, onScrollDir, onM2d }: { text: string; focused?: boolean; onRower: (n: number) => void; onRow: (id: string) => void; onScrollDir?: (down: boolean) => void; onM2d?: () => void }) {
  const dir = useScrollDir(onScrollDir);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Person[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [recent, setRecent] = useState<Person[]>([]);
  const turn = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(RECENT)
      .then(async (raw) => {
        const kept = raw ? (JSON.parse(raw) as Person[]) : [];
        setRecent(kept);
        /* KEPT ON THE PHONE, READ AGAIN (owner, 2026-12-01: "I still see Zach Grizzly and Sue
           Trout instead of just Zach or Sue"): a recent rower is saved as they were when opened,
           so each one's name and picture are fetched fresh and the list saved again. */
        const fresh = await Promise.all(
          kept.map((p) =>
            api<{ people: Person[] }>(`/api/row100k/app/people?q=${encodeURIComponent(String(p.rowerNumber))}`)
              .then((r) => r.people.find((x) => x.rowerNumber === p.rowerNumber) ?? p)
              .catch(() => p),
          ),
        );
        setRecent(fresh);
        AsyncStorage.setItem(RECENT, JSON.stringify(fresh)).catch(() => null);
      })
      .catch(() => null);
  }, []);

  /* The roster is read a beat after the typing stops, and only the last
   * answer asked for is drawn. Cleared, the ten are back AT ONCE, with
   * nothing of the last search left on screen (owner, 2026-11-22: "I hit
   * clear, and for a second, the bars come back, and then it swaps"). */
  useEffect(() => {
    const t = text.trim();
    if (!t) {
      turn.current++;
      setQ("");
      setFound(null);
      return;
    }
    const wait = setTimeout(() => setQ(t), 220);
    return () => clearTimeout(wait);
  }, [text]);
  useEffect(() => {
    if (!q) return;
    const mine = ++turn.current;
    api<{ people: Person[]; more?: boolean }>(`/api/row100k/app/people?q=${encodeURIComponent(q)}`)
      .then((r) => {
        if (mine !== turn.current) return;
        setFound(r.people);
        setMore(!!r.more);
        setError("");
      })
      .catch((err) => {
        if (mine === turn.current) setError(err instanceof Error ? err.message : "That could not be read.");
      });
  }, [q]);

  /* A rower opened from here is remembered on the phone, newest first. */
  const open = (p: Person) => {
    const next = [p, ...recent.filter((r) => r.rowerNumber !== p.rowerNumber)].slice(0, 8);
    setRecent(next);
    AsyncStorage.setItem(RECENT, JSON.stringify(next)).catch(() => null);
    /* The keyboard does not follow to the rower's page (owner, 2026-11-22:
     * "when I ... click on someone, the keyboard stays up"). */
    Keyboard.dismiss();
    onRower(p.rowerNumber);
  };
  const searching = text.trim() !== "";
  const list = found;
  /* The grey line: the rower's number, then their all-time meters. */
  const subOf = (p: Person) => (p.meters !== null ? `${p.numStr} · ${fmtInt(p.meters)} m` : p.numStr);

  if (!searching && focused)
    return (
      <FlatList
        data={recent}
        keyExtractor={(p) => String(p.rowerNumber)}
        /* The list stays while it is dragged: a drag that put the keyboard
           away would blur the field and swap the page back to explore. */
        keyboardDismissMode="none"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 360 }}
        renderItem={({ item }) => <PersonLine p={item} sub={subOf(item)} onRower={() => open(item)} />}
      />
    );
  if (!searching) return <ExploreView onRower={onRower} onRow={onRow} onScrollDir={onScrollDir} onM2d={onM2d} />;
  if (!list) return <Waiting error={error} />;
  return (
    <FlatList
      data={list}
      keyExtractor={(p) => String(p.rowerNumber)}
      /* A drag on the list puts the keyboard away, and a press on a line
         goes through with it still up. */
      {...dir}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 124 }}
      renderItem={({ item }) => <PersonLine p={item} sub={subOf(item)} onRower={() => open(item)} />}
      ListEmptyComponent={<Text style={[mono(11, false, C.gray), { paddingVertical: 20 }]}>Nobody by that name, handle or number.</Text>}
      ListFooterComponent={more ? <Text style={[mono(11, false, C.gray), { paddingVertical: 20 }]}>More than this match. Type a little more.</Text> : undefined}
    />
  );
}
const RECENT = "search/recent/1";

/* ---- followers, following, requests, blocked ------------------------- */

export type PeopleList = "followers" | "following" | "requests" | "blocked" | "muted";

/* A list of rowers: who follows one, who they follow (owner, 2026-11-20:
 * "anyone can see who a rower follows and who follows them"), and the
 * viewer's own two: requests to answer, and the rowers they have blocked. */
export function PeopleScreen({ list, num, onRower }: { list: PeopleList; num?: number; onRower: (n: number) => void }) {
  const { refresh, me } = useSession();
  const path = `/api/row100k/app/people?list=${list}${num != null ? `&num=${num}` : ""}`;
  const { data, error, loading, reload } = useLoad(() => api<{ people: Person[] }>(path), [path], path);
  /* My own FOLLOWING list is where I stop following (owner, 2026-11-21:
   * "when I'm on my profile and I click following ... I should be able to
   * unfollow from there"). What a press here changed, until read again. */
  const mineFollowing = list === "following" && num !== undefined && num === me.me?.rowerNumber;
  const [now, setNow] = useState<Record<number, FollowState>>({});
  const [busy, setBusy] = useState(0);
  if (!data) return <Waiting error={error} onRetry={reload} />;

  const act = async (n: number, path: string, body: Record<string, unknown>) => {
    setBusy(n);
    try {
      await api(path, { body: { num: n, ...body } });
      await reload();
      refresh();
    } catch {
      /* The line stays; the next press tries again. */
    }
    setBusy(0);
  };
  const empty = list === "followers" ? "No followers yet." : list === "following" ? "Not following anybody yet." : list === "requests" ? "No requests waiting." : list === "muted" ? "Nobody muted." : "Nobody blocked.";

  return (
    <FlatList
      data={data.people}
      keyExtractor={(p) => String(p.rowerNumber)}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 124 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={pulled(reload)} tintColor={C.ink} />}
      renderItem={({ item }) => (
        <PersonLine
          p={item}
          onRower={onRower}
          right={
            list === "requests" ? (
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Small label="Confirm" fill disabled={busy === item.rowerNumber} onPress={() => act(item.rowerNumber, "/api/row100k/app/follow", { action: "accept" })} />
                <Small label="Delete" disabled={busy === item.rowerNumber} onPress={() => act(item.rowerNumber, "/api/row100k/app/follow", { action: "decline" })} />
              </View>
            ) : list === "blocked" ? (
              <Small label="Unblock" disabled={busy === item.rowerNumber} onPress={() => act(item.rowerNumber, "/api/row100k/app/block", { on: false })} />
            ) : list === "muted" ? (
              <Small label="Unmute" disabled={busy === item.rowerNumber} onPress={() => act(item.rowerNumber, "/api/row100k/app/follow", { action: "mute", on: false })} />
            ) : mineFollowing ? (
              <FollowButton num={item.rowerNumber} state={now[item.rowerNumber] ?? item.following} onChange={(r) => setNow((m) => ({ ...m, [item.rowerNumber]: r.rel.following }))} />
            ) : null
          }
        />
      )}
      ListEmptyComponent={<Text style={[mono(11, false, C.gray), { paddingTop: 20 }]}>{empty}</Text>}
    />
  );
}

/* ---- the notification centre ----------------------------------------- */

/* NOTIFICATIONS (owner, 2026-11-20: "a notification centre lists them
 * all"). Newest first under a head for each day. A line leads where it is
 * about: a pass to the board, a follow to the rower. A request still
 * waiting carries CONFIRM and DELETE on its own line, at the right, the
 * way a phone's own apps lay one out (owner, 2026-11-21, of the first
 * version: "looks like a high school computer science student made it").
 * Unread lines wear a blue square. Opening the screen marks them read.
 * Nothing else lives here: settings are behind the menu on the profile
 * (screens/Settings.tsx). */

/* A CARD, NOT A SENTENCE, FOR A LINE THAT IS NUMBERS (owner, 2026-11-28:
 * "most notifications are name, row, this many meters at this time ... I
 * like the amount of space vertically that this is currently taking up ...
 * But I don't like that I'm reading a sentence when I'm actually looking at
 * 3 stats. I'm looking at who did what, when ... maybe we could make those
 * notifications be little cards"). WHO: the grey number and the bold name,
 * as the board prints them. WHAT: a small mono tag. WHEN: beside the tag.
 * The numbers at the right, big, in tabular figures: a ROWED line its
 * metres with the time and the split under them (the split drops its
 * tenths, not rounded, as the push does), a PASSED line the passer's total
 * on that month's board. A line the server sent no numbers for (lights out,
 * or a server not yet updated) keeps its tag and draws no numbers. The
 * social lines (a follow, a like, a comment) stay a sentence, under the
 * same name line. */
/* NO "ROWED" ON A ROW'S CARD, AND NO TIME OR /500 (owner, 2026-11-29: "it
 * doesn't need to say ROWED because we know that they've rowed, but I like
 * that we have the time there, and it should probably say X hours or X
 * minutes ago ... we don't need the total time there because we have the
 * pace, and ... I also don't need the per 500"): a row's card is the name,
 * how long ago, and at the right the meters big with the pace under them.
 * A pass keeps PASSED YOU; a row whose numbers are hidden says LOGGED A ROW,
 * as nothing else on it would. */
const CARD_TAG: Partial<Record<Notice["kind"], string>> = { rowed: "", passed: "Passed you" };

/* WHEN: "just now", "12 minutes ago", "3 hours ago" within the day; past
 * that the clock, since the day is already the head above it (the server
 * prints it on the real Pacific clock, feed/view.ts stampParts). */
function when(it: Notice): string {
  const m = Math.floor((Date.now() - Date.parse(it.absIso)) / 60_000);
  if (!(m >= 0)) return m < 0 ? "just now" : it.clockStr;
  if (m < 1) return "just now";
  if (m < 60) return `${m} ${m === 1 ? "minute" : "minutes"} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  return it.clockStr;
}

/* THE NAME GOES TO THE ROWER, THE CARD TO WHAT IT IS ABOUT (owner,
 * 2026-11-29: "If I click directly on their name, I should probably go to
 * their profile, versus if I click on the box ... go to whatever ... row
 * it's associated to"): the face and the name are their own press
 * (`onName`); anywhere else on the card is `onPress` (NewsScreen, open). */
function NoticeBody({ item, onPress, onName }: { item: Notice; onPress: () => void; onName: () => void }) {
  const tag = CARD_TAG[item.kind];
  const ago = when(item);
  const nameLine = (
    <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, lineHeight: 20, color: C.ink }}>
      <Text accessibilityRole="link" accessibilityLabel={`${item.name}'s profile`} onPress={onName} suppressHighlighting>
        <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.gray }}>{item.numStr} · </Text>
        {item.name}
      </Text>
    </Text>
  );
  if (tag === undefined) {
    /* A social line: the name line, the sentence under it, the when. */
    return (
      <Pressable accessibilityRole="link" accessibilityLabel={`${item.name} ${item.text} ${ago}`} onPress={onPress} style={({ pressed }) => ({ flex: 1, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
        {nameLine}
        <Text numberOfLines={2} style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 19, color: C.soft, marginTop: 2 }}>
          {item.text.replace(/\.$/, "")}
          <Text style={{ fontFamily: F.mono, fontSize: 11, color: C.gray }}>{`  ·  ${ago.toUpperCase()}`}</Text>
        </Text>
      </Pressable>
    );
  }
  const meters = item.meters && item.meters > 0 ? item.meters : null;
  const seconds = meters && item.seconds && item.seconds > 0 ? item.seconds : null;
  const others = item.kind === "passed" ? item.others ?? 0 : 0;
  const what = item.kind === "passed" ? tag : meters ? "" : "Logged a row";
  const pace = item.kind === "rowed" && seconds && meters ? fmtClock((500 * seconds) / meters, false) : null;
  /* Under the metres: the pace for a row; the month for a pass. */
  const under = item.kind === "rowed" ? pace : meters ? MONTHS[Number(item.dayKey.slice(5, 7)) - 1] ?? null : null;
  const said = [item.name, `rower ${item.numStr}`, what, others ? `and ${others} more` : "", meters ? `${fmtInt(meters)} meters` : "", pace ? `pace ${pace}` : "", ago].filter(Boolean).join(", ");
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={said} onPress={onPress} style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1 }}>
        {nameLine}
        <Text numberOfLines={1} style={[mono(10, true, C.ink, 0.14), { marginTop: 4 }]}>
          {what}
          {others ? <Text style={mono(10, true, C.ink, 0.14)}>{` +${others}`}</Text> : null}
          <Text style={mono(10, false, C.gray, 0.14)}>{what ? `  ·  ${ago}` : ago}</Text>
        </Text>
      </View>
      {meters ? (
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: C.ink, fontVariant: ["tabular-nums"] }}>
            {fmtInt(meters)}
            <Text style={{ fontFamily: F.mono, fontSize: 11, color: C.gray }}> M</Text>
          </Text>
          {under ? <Text style={[mono(10.5, false, C.soft, 0.06), { marginTop: 1, fontVariant: ["tabular-nums"] }]}>{under}</Text> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

export function NewsScreen({ onRower, onRow, onBoard, onPeople }: { onRower: (n: number) => void; onRow: (id: string, talk?: boolean) => void; onBoard: () => void; onPeople: (list: PeopleList) => void }) {
  const { me, refresh } = useSession();
  const { data, error, loading, reload } = useLoad(() => api<{ items: Notice[]; unread: number }>("/api/row100k/app/notifications"), [], "/api/row100k/app/notifications");
  const marked = useRef(false);
  const [busy, setBusy] = useState(0);
  useEffect(() => {
    if (!data || marked.current) return;
    marked.current = true;
    if (data.unread > 0) api("/api/row100k/app/notifications", { body: { read: true } }).then(refresh, () => null);
  }, [data, refresh]);

  if (!data) return <Waiting error={error} onRetry={reload} />;
  const answer = async (n: number, action: "accept" | "decline") => {
    setBusy(n);
    try {
      await api("/api/row100k/app/follow", { body: { num: n, action } });
    } catch {
      /* Read again either way: the line says what is true. */
    }
    await reload();
    refresh();
    setBusy(0);
  };
  /* A like leads to the row; a comment or a reply to the row with its
   * comments up. */
  const open = (it: Notice) =>
    (it.kind === "rowed" || it.kind === "liked") && it.entryId ? onRow(it.entryId) : (it.kind === "commented" || it.kind === "replied" || it.kind === "mentioned" || it.kind === "likedComment") && it.entryId ? onRow(it.entryId, true) : it.kind === "passed" ? onBoard() : onRower(it.rowerNumber);
  const requests = me.social?.requests ?? 0;

  return (
    <FlatList
      data={data.items}
      keyExtractor={(it) => it.id}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 124 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={pulled(reload)} tintColor={C.ink} />}
      ListHeaderComponent={
        requests > 0 ? (
          <Pressable accessibilityRole="link" accessibilityLabel={`Follow requests, ${requests}`} onPress={() => onPeople("requests")} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 58, borderBottomWidth: 1, borderColor: C.ink, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: C.ink }}>Follow requests</Text>
            <Text style={{ fontFamily: F.monoBold, fontSize: 14, color: C.accent, marginRight: 10 }}>{requests}</Text>
            <Text style={{ fontFamily: F.black, fontSize: 16, color: C.ink }}>→</Text>
          </Pressable>
        ) : undefined
      }
      renderItem={({ item, index }) => (
        <View>
          {index === 0 || data.items[index - 1].dayKey !== item.dayKey ? <Text style={[mono(11, false, C.gray, 0.14), { paddingTop: 22, paddingBottom: 4 }]}>{item.dayStr}</Text> : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, borderBottomWidth: 1, borderColor: C.line }}>
            <Pressable accessibilityRole="link" accessibilityLabel={`${item.name}'s profile`} onPress={() => onRower(item.rowerNumber)} hitSlop={6}>
              <Avatar uri={item.avatar} name={item.name} num={item.numStr || item.rowerNumber} size={36} />
              {item.unread ? <View style={{ position: "absolute", right: -2, top: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent, borderWidth: 2, borderColor: C.paper }} /> : null}
            </Pressable>
            <NoticeBody item={item} onPress={() => open(item)} onName={() => onRower(item.rowerNumber)} />
            {item.open ? (
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Small label="Confirm" fill disabled={busy === item.rowerNumber} onPress={() => answer(item.rowerNumber, "accept")} />
                <Small label="Delete" disabled={busy === item.rowerNumber} onPress={() => answer(item.rowerNumber, "decline")} />
              </View>
            ) : null}
          </View>
        </View>
      )}
      ListEmptyComponent={requests > 0 ? undefined : <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, paddingTop: 24 }}>Nothing yet. Follow a rower and you are told when they pass you on the board.</Text>}
    />
  );
}

/* ---- the three dots on somebody else's profile ----------------------- */

/* WHAT CAN BE DONE ABOUT A ROWER (owner, 2026-11-21, of a MORE word beside
 * the follow button: "it's just in a weird spot. So maybe try those 3 dots
 * type of deal"): the three dots at the top right of their profile bring
 * up this sheet. Notifications from them (off until turned on: "it's off
 * by default"), mute, block and report for everybody; for the owner, DELETE THIS
 * ROWER ("I need to be able to delete a rower"), which takes the rower's
 * number typed out before it will go, because it takes their whole log
 * with them and cannot be undone here. */
export function RowerMenu({
  num,
  name,
  rel,
  adminId,
  onClose,
  onRel,
  onBlocked,
  onGone,
}: {
  num: number;
  name: string;
  /* How the viewer stands to them: following or not, the bell, muted. */
  rel: { following: FollowState; bell: boolean; muted?: boolean };
  adminId?: string | null;
  onClose: () => void;
  onRel: (r: { rel: Rel; counts: Counts }) => void;
  onBlocked: () => void;
  onGone: () => void;
}) {
  const [step, setStep] = useState<"" | "block" | "report" | "delete">("");
  /* Notifications from this rower, and muting them, are one press each. */
  const flip = async (body: Record<string, unknown>) => {
    try {
      onRel(await api<{ rel: Rel; counts: Counts }>("/api/row100k/app/follow", { body: { num, ...body } }));
    } catch {
      /* Nothing changed; the sheet closes and the page says what is true. */
    }
    onClose();
  };
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");

  const block = async () => {
    setBusy(true);
    try {
      await api("/api/row100k/app/block", { body: { num, on: true } });
      onBlocked();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not go through.");
    }
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await api(`/api/row100k/participants/${adminId}`, { method: "DELETE" });
      onClose();
      onGone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not go through.");
    }
    setBusy(false);
  };

  if (step === "report") return <ReportSheet num={num} name={name} onClose={onClose} />;
  return (
    <Sheet title={step === "block" ? "Block this rower" : step === "delete" ? "Delete this rower" : "This rower"} right={`${num3(num)} · ${name}`} onClose={onClose}>
      {step === "" ? (
        <>
          {/* THE PAGE'S ADDRESS, first under the dots (owner, 2026-12-01:
              "let's put the share, like the link to the accounts in the 3
              dot options"): a line and the rower's page, to the share sheet,
              as the profile's SHARE did until that day. The sheet goes when
              the share sheet does. */}
          <Act
            label="Share profile link"
            onPress={() => {
              void shareLink(`${name} on ROW.`, ROWER_URL(num))
                .catch(() => null)
                .then(onClose);
            }}
          />
          {rel.following === "accepted" ? <Act label={rel.bell ? "Turn off notifications" : "Turn on notifications"} onPress={() => flip({ action: "bell", on: !rel.bell })} /> : null}
          <Act label={rel.muted ? "Unmute" : "Mute"} onPress={() => flip({ action: "mute", on: !rel.muted })} />
          <Act label="Block" onPress={() => setStep("block")} />
          <Act label="Report" onPress={() => setStep("report")} />
          {/* ROWER DETAILS are the INFO tab of the profile now (owner,
              2026-11-28; RowerDetailsView), not a line here. */}
          {adminId ? (
            <Act
              label="Remove their profile photo"
              danger
              onPress={async () => {
                await api("/api/row100k/app/moderate", { body: { avatarOf: adminId } }).catch(() => null);
                onBlocked();
                onClose();
              }}
            />
          ) : null}
          {adminId ? <Act label="Delete this rower" danger onPress={() => setStep("delete")} /> : null}
        </>
      ) : step === "block" ? (
        <>
          <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 10 }}>You will not see each other's rows or pages, and neither of you will follow the other. You both stay on the board. They are not told.</Text>
          {error ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{error}</Text> : null}
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
            <Small label="Cancel" onPress={onClose} />
            <Small label={busy ? "Blocking" : "Block"} fill disabled={busy} onPress={block} />
          </View>
        </>
      ) : (
        <>
          <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 10 }}>
            This removes {name} from the challenge with every row they have logged, in every month. It cannot be undone from here. Type their rower number, {num3(num)}, to go ahead.
          </Text>
          <TextInput
            accessibilityLabel="The rower's number"
            value={typed}
            onChangeText={setTyped}
            keyboardType="number-pad"
            placeholder={num3(num)}
            placeholderTextColor={C.line}
            style={[{ marginTop: 14, borderBottomWidth: 2, borderColor: C.ink, fontFamily: F.black, fontSize: 28, color: C.ink, paddingVertical: 6 }, WEB_NO_RING]}
          />
          {error ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{error}</Text> : null}
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
            <Small label="Cancel" onPress={onClose} />
            <Small label={busy ? "Deleting" : "Delete this rower"} fill disabled={busy || Number(typed) !== num || typed.trim() === ""} onPress={remove} />
          </View>
        </>
      )}
    </Sheet>
  );
}

/* ROWER DETAILS, FOR AN ADMIN ONLY (owner, 2026-11-28: "I need to be able
 * to see some stats about them, like when did they join, and all of the
 * like their PII stuff, like here's their email address and here's the
 * information they filled out ... I feel like I need a place that I can see
 * it"). The INFO tab of somebody else's profile, for an admin (until
 * 2026-11-28 a line under the three dots); the site refuses the read to
 * anybody else (403,
 * api/row100k/app/rower-details). Read each time it opens, kept nowhere. */
type RowerDetails = {
  rower: { rowerNumber: number; displayName: string; instagram: string; division: string; birthday: string | null; heightCm: number | null; weightKg: number | null; shirtSize: string; bio: string; joined: string | null; isPrivate: boolean; followers: number; following: number };
  account: { email: string; name: string; created: string | null; google: boolean; apple: boolean } | null;
  months: { month: string; joined: string | null; cancelled: string | null; choice: string | null }[];
  rows: { count: number; meters: number; seconds: number; first: string | null; last: string | null };
  app: { platforms: { platform: string; days: number; opens: number; last: string | null }[]; lastSeen: string | null; lastPlatform: string; lastVersion: string };
  push: { platform: string; tokens: number }[];
  concept2: { linked: boolean; name?: string; status?: string; connected?: string | null; lastPush?: string | null };
};
const stamp = (v: string | null | undefined) => (v ? new Date(v).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—");
const onDay = (v: string | null | undefined) => (v ? new Date(v.length === 10 ? v + "T12:00:00Z" : v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: v.length === 10 ? "UTC" : undefined }) : "—");
/* THE INFO TAB OF A PROFILE, NOT A SHEET (owner, 2026-11-28: "make that the
 * info section and have that just be visible from me ... And put that info
 * screen there"): drawn inline on somebody else's profile, for an admin, in
 * place of the 5K tab (Profile.tsx). Months opted in are off it; the
 * Instagram handle opens Instagram and the email is copied with a press.
 * NO PUSH LINE (owner, 2026-11-28: "I don't need to know if they have
 * notifications on or not ... I care about it in aggregate"): the answer
 * still carries `push`; nothing here prints it. */
export function RowerDetailsView({ num }: { num: number }) {
  const [d, setD] = useState<RowerDetails | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    api<RowerDetails>(`/api/row100k/app/rower-details?num=${num}`).then(
      (r) => {
        if (live) setD(r);
      },
      (err) => {
        if (live) setError(err instanceof Error ? err.message : "Not read.");
      },
    );
    return () => {
      live = false;
    };
  }, [num]);
  const head = (t: string) => <Text style={[mono(10, true, C.gray, 0.14), { marginTop: 18, marginBottom: 2 }]}>{t}</Text>;
  const line = (k: string, v: string, onPress?: () => void, aside?: string) => (
    <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 16, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}>
      <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.gray }}>{k}</Text>
      <Text
        selectable={!onPress}
        suppressHighlighting
        accessibilityRole={onPress && v ? "button" : undefined}
        onPress={onPress && v ? onPress : undefined}
        style={{ fontFamily: F.sans, fontSize: 14, color: onPress && v ? C.accent : C.ink, flexShrink: 1, textAlign: "right", fontVariant: ["tabular-nums"] }}
      >
        {v || "—"}
        {aside ? <Text style={mono(9.5, true, C.good, 0.1)}>{`  ${aside}`}</Text> : null}
      </Text>
    </View>
  );
  const copy = (t: string) => {
    Clipboard.setStringAsync(t)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => null);
  };
  const r = d?.rower;
  const inches = r?.heightCm ? Math.round(r.heightCm / 2.54) : 0;
  const signIn = d?.account ? [d.account.google ? "Google" : "", d.account.apple ? "Apple" : ""].filter(Boolean).join(", ") || "Neither (email)" : "";
  return (
    <View style={{ paddingBottom: 24 }}>
        {error ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{error}</Text> : null}
        {!d && !error ? <ActivityIndicator color={C.gray} style={{ marginVertical: 24 }} /> : null}
        {d && r ? (
          <>
            {head("The rower")}
            {line("Rower number", num3(r.rowerNumber))}
            {line("Name on the board", r.displayName)}
            {line("Instagram", r.instagram ? "@" + r.instagram : "", () => Linking.openURL(`https://instagram.com/${encodeURIComponent(r.instagram.replace(/^@/, ""))}`).catch(() => null))}
            {/* Only Men or Women is ever picked; X is "not picked yet" (the app's name-only join), shown as a dash
                (owner, 2026-12-14: "we should only be able to choose male or female on the board"). */}
            {line("Board", r.division === "M" ? "Men" : r.division === "F" ? "Women" : "")}
            {line("Birthday", r.birthday ? onDay(r.birthday) : "")}
            {line("Height", inches ? `${Math.floor(inches / 12)} ft ${inches % 12} in` : "")}
            {line("Weight", r.weightKg ? `${Math.round(r.weightKg * 2.2046)} lb` : "")}
            {/* No home gym (owner, 2026-12-01: "We no longer need it"). */}
            {line("Shirt size", r.shirtSize)}
            {line("Bio", r.bio)}
            {line("Joined", stamp(r.joined))}
            {line("Account", r.isPrivate ? "Private" : "Public")}
            {line("Followers · following", `${fmtInt(r.followers)} · ${fmtInt(r.following)}`)}
            {head("The sign-in")}
            {line("Email", d.account?.email ?? "", () => copy(d.account?.email ?? ""), copied ? "COPIED" : undefined)}
            {line("Name on the account", d.account?.name ?? "")}
            {line("Signs in with", signIn)}
            {line("Account made", stamp(d.account?.created))}
            {head("Rows")}
            {line("Rows, all time", fmtInt(d.rows.count))}
            {line("Meters, all time", fmtInt(d.rows.meters))}
            {line("First row", onDay(d.rows.first))}
            {line("Last row", onDay(d.rows.last))}
            {head("The app")}
            {line("Last seen", d.app.lastSeen ? `${stamp(d.app.lastSeen)} · ${d.app.lastPlatform}` : "Never")}
            {line("Version", d.app.lastVersion)}
            {d.app.platforms.map((p) => line(p.platform, `${fmtInt(p.days)} days · ${fmtInt(p.opens)} opens`))}
            {head("Concept2")}
            {line("Logbook linked", d.concept2.linked ? "Yes" : "No")}
            {d.concept2.linked ? line("Concept2 name", d.concept2.name ?? "") : null}
            {d.concept2.linked ? line("Status", d.concept2.status ?? "") : null}
            {d.concept2.linked ? line("Connected", stamp(d.concept2.connected)) : null}
            {d.concept2.linked ? line("Last sent", stamp(d.concept2.lastPush)) : null}
            <Text style={{ fontFamily: F.sans, fontSize: 12, lineHeight: 17, color: C.gray, marginTop: 14 }}>Only an admin sees this.</Text>
          </>
        ) : null}
    </View>
  );
}

/* WHAT CAN BE DONE ABOUT A ROW (owner, 2026-11-21: "on each one of these
 * rows, let's also give those three dots ... I want to steal Strava's
 * things ... turn on notifications, mute, unfollow, report"). The same
 * sheet comes up from the dots on a row in the feed, from the dots over
 * its photos, and from the dots at the top of the row's own page.
 *
 * For anybody: the rower's page, follow or unfollow, notifications from
 * them, mute, report the row. For the owner, the tools he asked not to
 * have sitting at the foot of the page ("that doesn't belong there"):
 * remove one photo, or the row. */
export type RowMenuRow = { id: string; rowerNumber: number; name: string; mine: boolean; photos: number; rel: { following: FollowState; bell: boolean; muted?: boolean } };
export type RowMenuChange = "rel" | "muted" | "blocked" | "row-gone" | "photo";
export function RowMenu({ row, onClose, onRower, onRow, onShare, onShareLink, onEdit, onChange }: { row: RowMenuRow; onClose: () => void; onRower?: (n: number) => void; onRow?: (id: string) => void; /* SHAREABLES: the menu, on this row. */ onShare?: () => void; /* SHARE THE ROW: its address, to the share sheet. */ onShareLink?: () => void; /* The rower's own row, on its page: EDIT ROW. */ onEdit?: () => void; onChange: (what: RowMenuChange, rel?: { following: FollowState; bell: boolean }) => void }) {
  const { me, refresh } = useSession();
  const [step, setStep] = useState<"" | "report" | "row" | "pack" | number>("");
  const num = row.rowerNumber;
  const go = async (body: Record<string, unknown>, what: RowMenuChange) => {
    try {
      const r = await api<{ rel: Rel }>("/api/row100k/app/follow", { body: { num, ...body } });
      onChange(what, { following: r.rel.following, bell: r.rel.bell });
      refresh();
    } catch {
      /* Nothing changed. */
    }
    onClose();
  };
  if (step === "report") return <ReportSheet num={num} name={row.name} entryId={row.id} onClose={onClose} />;
  /* WHICH ONES THE PACK TAKES (owner, 2026-11-30: "give me a section here
   * where I can select which ones it's going to take"): the row's
   * shareables, the pack's three ticked (PackPicker.tsx). */
  if (step === "pack")
    return (
      <Sheet title="Post-row pack" onClose={onClose}>
        <View style={{ marginTop: 10 }}>
          <PackPicker rowId={row.id} rowerNumber={row.rowerNumber} tall={340} onDone={onClose} />
        </View>
      </Sheet>
    );
  if (step === "row")
    return (
      <ConfirmSheet
        title={row.mine ? "Delete this row" : "Remove this row"}
        body={row.mine ? "It comes off the feed, your page and your total. It cannot be undone." : `This takes the row off the feed, off ${row.name}'s page and out of their total. It cannot be undone from here.`}
        yes={row.mine ? "Delete the row" : "Remove the row"}
        onClose={onClose}
        onYes={async () => {
          await api(`/api/row100k/rows/${row.id}`, { method: "DELETE" });
          rowsChanged();
          onChange("row-gone");
        }}
      />
    );
  if (typeof step === "number")
    return (
      <ConfirmSheet
        title={`Remove photo ${step + 1}`}
        body="The row, its meters and its other photo stay. The photo cannot be put back from here."
        yes="Remove the photo"
        onClose={onClose}
        onYes={async () => {
          await api("/api/row100k/app/moderate", { body: { entryId: row.id, photo: step } });
          onChange("photo");
        }}
      />
    );
  const others = !row.mine && !!me.me;
  return (
    <Sheet title="This row" right={`${num3(num)} · ${row.name}`} onClose={onClose}>
      {/* TWO THINGS, NAMED APART (owner, 2026-12-01: "we should just
          actually call it two different things ... there should be a link
          to shareables, and then a link to share the row. And the link to
          share the row shares like the URL, and the shareables opens the
          shareables menu"). */}
      {onShare && (row.mine || me.isAdmin) ? (
        <Act
          label="Shareables"
          onPress={() => {
            onClose();
            onShare();
          }}
        />
      ) : null}
      {onShareLink ? (
        <Act
          label="Share the row"
          onPress={() => {
            onClose();
            onShareLink();
          }}
        />
      ) : null}
      {/* EDIT ROW (owner, 2026-11-21: "you should probably have to click
          those three dots up at the top and then do like an edit activity
          ... these can just be called rows"). */}
      {onEdit && row.mine ? (
        <Act
          label="Edit row"
          onPress={() => {
            onClose();
            onEdit();
          }}
        />
      ) : null}
      {/* DELETE YOUR OWN ROW (owner, 2026-12-15: "Just like if you're a user,
          you should be able to delete your own row"): the site's DELETE
          already lets a rower take down their own row; the menu only showed
          it to the owner. */}
      {row.mine && me.me && !me.isAdmin ? <Act label="Delete this row" danger onPress={() => setStep("row")} /> : null}
      {!me.me ? <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: C.gray, paddingVertical: 12 }}>Sign in to follow this rower or report this row.</Text> : null}
      {onRow ? (
        <Act
          label="Open the row"
          onPress={() => {
            onClose();
            onRow(row.id);
          }}
        />
      ) : null}
      {onRower ? (
        <Act
          label={row.mine ? "Go to your page" : `Go to ${row.name}'s page`}
          onPress={() => {
            onClose();
            onRower(num);
          }}
        />
      ) : null}
      {others ? (
        <>
          {row.rel.following === "none" ? <Act label="Follow" onPress={() => go({ action: "follow" }, "rel")} /> : null}
          {row.rel.following === "accepted" ? <Act label={row.rel.bell ? "Turn off notifications" : "Turn on notifications"} onPress={() => go({ action: "bell", on: !row.rel.bell }, "rel")} /> : null}
          <Act label={row.rel.muted ? "Unmute" : "Mute"} onPress={() => go({ action: "mute", on: !row.rel.muted }, row.rel.muted ? "rel" : "muted")} />
          {row.rel.following !== "none" ? <Act label={row.rel.following === "pending" ? "Take back the follow request" : "Unfollow"} onPress={() => go({ action: "unfollow" }, "rel")} /> : null}
          <Act label="Report" onPress={() => setStep("report")} />
        </>
      ) : null}
      {me.isAdmin ? (
        <>
          <Text style={[mono(10, false, C.gray, 0.14), { marginTop: 18 }]}>Owner</Text>
          {/* THE POST-ROW PACK (owner, 2026-11-29: "where I click those 3
              dots, maybe that's a good place for it ... just for me"):
              the logo, the row, the month total, to the share sheet in
              turn (stickers.ts sharePostRowPack), after the tick list. */}
          {row.mine ? <Act label="Download post-row pack" onPress={() => setStep("pack")} /> : null}
          {Array.from({ length: row.photos }, (_, i) => (
            <Act key={i} label={`Remove photo ${i + 1}`} danger onPress={() => setStep(i)} />
          ))}
          <Act label="Remove this row" danger onPress={() => setStep("row")} />
        </>
      ) : null}
    </Sheet>
  );
}

/* A question with one way forward and one way back, for the owner's tools
 * on a row. */
export function ConfirmSheet({ title, body, yes, onYes, onClose }: { title: string; body: string; yes: string; onYes: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const go = async () => {
    setBusy(true);
    setError("");
    try {
      await onYes();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not go through.");
      setBusy(false);
    }
  };
  return (
    <Sheet title={title} onClose={onClose}>
      <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 10 }}>{body}</Text>
      {error ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{error}</Text> : null}
      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 20 }}>
        <Small label="Cancel" onPress={onClose} />
        <Small label={busy ? "Working" : yes} fill disabled={busy} onPress={go} />
      </View>
    </Sheet>
  );
}

/* ---- report ---------------------------------------------------------- */

const REASONS: [string, string][] = [
  ["photo", "A photo that should not be here"],
  ["fake", "A row that was not rowed"],
  ["abuse", "Harassment or hate"],
  ["spam", "Spam"],
  ["other", "Something else"],
];

/* REPORT (owner, 2026-11-20: "we will need a report func to comply w/
 * apple"): a rower, or one row with its photos. Why, a line if there is
 * more to say, and it goes to the owner. The rower is not told. */
export function ReportSheet({ num, name, entryId, onClose }: { num: number; name: string; entryId?: string; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"" | "busy" | "sent">("");
  const [error, setError] = useState("");
  const send = async () => {
    setState("busy");
    setError("");
    try {
      await api("/api/row100k/app/report", { body: { num, entryId, reason, note } });
      setState("sent");
    } catch (err) {
      setState("");
      setError(err instanceof Error ? err.message : "That did not go through.");
    }
  };
  return (
    <Sheet title={entryId ? "Report this row" : "Report this rower"} right={`${num3(num)} · ${name}`} onClose={onClose}>
      {state === "sent" ? (
        <>
          <Text style={{ fontFamily: F.black, fontSize: 28, color: C.ink, marginTop: 14 }}>Sent.</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 8 }}>It has gone to the people who run ROW. The rower is not told who reported them.</Text>
          <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 20 }}>
            <Small label="Done" fill onPress={onClose} />
          </View>
        </>
      ) : (
        <>
          {REASONS.map(([key, label]) => (
            <Pressable key={key} accessibilityRole="radio" accessibilityState={{ selected: reason === key }} onPress={() => setReason(key)} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46 }}>
              <View style={{ width: 16, height: 16, borderWidth: 2, borderColor: reason === key ? C.accent : C.ink, backgroundColor: reason === key ? C.accent : "transparent" }} />
              <Text style={{ fontFamily: reason === key ? F.bold : F.sans, fontSize: 15, color: C.ink }}>{label}</Text>
            </Pressable>
          ))}
          <TextInput
            accessibilityLabel="Anything to add"
            value={note}
            onChangeText={setNote}
            maxLength={500}
            multiline
            placeholder="Anything to add (optional)"
            placeholderTextColor={C.gray}
            style={[{ marginTop: 10, minHeight: 64, borderWidth: 1, borderColor: C.line, padding: 10, fontFamily: F.sans, fontSize: 15, color: C.ink, textAlignVertical: "top" }, WEB_NO_RING]}
          />
          {error ? <Text style={[mono(11, false, C.accent, 0.1), { marginTop: 10 }]}>{error}</Text> : null}
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
            <Small label="Cancel" onPress={onClose} />
            <Small label={state === "busy" ? "Sending" : "Send report"} fill disabled={!reason || state === "busy"} onPress={send} />
          </View>
        </>
      )}
    </Sheet>
  );
}
