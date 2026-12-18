import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StatusBar, Text, TextInput, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "../safe";
import { copyImage, copyLink, shareFile, type Fetched } from "../files";
import { CloseIcon, LinkIcon } from "../icons";
import { localToday } from "../pacific";
import { useSession } from "../session";
import { devFor } from "../arcade/gate";
import { Chip, Dash, Eye, mono } from "../site";
import { Mark } from "../mark";
import { M2D_REELS, OWNER_PICS, RACE_DAY_CARDS, raceDayCard, raceDayCardName, SKI_DEFAULT, keepSki, savedSki, shareSki, skiUri, TESTERS_DEFAULT, keepTesters, ownerPicUrl, savedTesters, shareOwnerPic, shareTesters, testersUri, copySticker, copyPrint, printUri, sharePrint, type PrintBuild, type PrintLook, type PrintStyle, deck, monthDeck, monthReels, rankStickers, sawStickers, shareSticker, type ReelSource, type Sticker, rowerDeck } from "../stickers";
import { C, F } from "../theme";
import { Btn, sideways, useLoad, useModalHold, holdTouches } from "../ui";
import { MAX_W, colW } from "../layout";
import { PackPicker } from "./PackPicker";
import { PostersScreen, type PosterSubject } from "./Posters";
import { Reels, StickerImage, stickerGround } from "./RowPage";

/* THE STICKERS MENU (owner, 2026-11-29: "whenever we hit share, we can go
 * to a new menu ... the most efficient way to build the sticker we're
 * making ... still preset things ... navigate through ... all the possible
 * stickers"; "I need a kind of like a sticker poster menu"). One place for
 * everything that is shared: a chip a kind, as the posters page picks
 * whose poster, and under it the kind's stickers one big preview to a
 * page, swiped through, a strip of small ones to jump with, and COPY and
 * SHARE under them (the share sheet is where a sticker is saved).
 *
 *   ROW (or YOU, opened off no row): the row's own deck, the rower's;
 *   MONTH: everyone's month (/api/row100k/app/month-cards);
 *   M2D: the dollar stickers;
 *   REELS: the count-ups and the recording's clips, with the length wheel;
 *   POSTERS: the posters page itself.
 *
 * Every list is in the recommender's order (stickers.ts rankStickers),
 * near-duplicates left out, and each sticker put on the screen is counted
 * as seen (sawStickers), so the order learns what gets used.
 *
 * Named one way (owner: "do we call it stickers? Do we call it shareables?
 * I don't think I like saying for your story or for your edit"; then,
 * 2026-11-29: "it needs to be shareables. So that's the verbiage we're
 * going for"): SHARE on the button, SHAREABLES on the menu and every link
 * to it, no asides, and no titles on the art ("The titles are for us"); a
 * label is for the screen reader.
 *
 * ONE MENU, ONE HEADER (owner, 2026-11-29: "when I click the stickers on
 * the board, on the M2D board, it gives me a different menu than when I
 * look at the stickers page on the player profile ... we want to make sure
 * it's the same"). Every way in opens ShareModal: the row page, the feed's
 * held row, the profile's SHARE, the board's and the stats' link (the
 * month), the M2D tab's link and its SHARE (M2D). Its title is the bar's
 * mark (mark.tsx), as on any page over the tabs. The posters are its last
 * chip; the profile's own POSTERS button is gone (the same day: "This
 * posters tab on the profile ... is now condensed into the shareables
 * menu"). */

export type ShareCat = "row" | "print" | "month" | "m2d" | "reels" | "posters" | "mine";
export type ShareMenuProps = {
  /* The row it was opened from; none is the viewer's own deck. */
  rowId?: string;
  /* Another rower's profile it was opened from: their own deck under their name (owner,
   * 2026-12-01); the site sends it only where their page is open to the viewer. */
  rower?: { num: number; name: string };
  /* The row's reels (RowPage rowReels), when it has them. */
  rowReel?: ReelSource | null;
  /* The month shown, "2026-11"; this month when none. */
  month?: string;
  monthLabel?: string;
  /* The blackout hides the month's meters: no month count-ups. */
  hidden?: boolean;
  cat?: ShareCat;
  /* The sticker to open on, in `cat`. */
  start?: string;
  /* The address of what it was opened on, a row's (files.ts ROW_URL) or a
   * rower's page (ROWER_URL): the copy-link button at the top right. */
  link?: string;
  /* The row's PM5 recording, when the viewer may draw its print (the
   * rower's own, or an admin's): the PRINT chip. */
  print?: string;
  onClose?: () => void;
};

const notM2d = (id: string) => !id.startsWith("m2d-");
const isM2d = (id: string) => id.startsWith("m2d-");
const anyId = () => true;
/* MY MONTH (owner, 2026-11-29: "my meters for just this month"): the
 * month's figures off the rower's own deck: the total, the calendar, today.
 * MY ALL TIME (row-lifetime) is in the rower's own deck, under ROW / YOU. */
const MY_MONTH = new Set(["rowtember-total", "rowtember-month", "rowtember-today"]);
const isMyMonth = (id: string) => MY_MONTH.has(id);
const isM2dAll = (id: string) => id.startsWith("m2d-all");
const isM2dMine = (id: string) => isM2d(id) && !isM2dAll(id);
type Who = "me" | "all";

/* The two words: the one on in ink, underlined; the other grey. */
function WhoSwitch({ who, onWho }: { who: Who; onWho: (w: Who) => void }) {
  const word = (w: Who, label: string) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: who === w }} accessibilityLabel={label} onPress={() => onWho(w)} hitSlop={8}>
      <Text style={[mono(11, true, who === w ? C.ink : C.gray, 0.14), who === w ? { textDecorationLine: "underline" } : null]}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 14, paddingBottom: 6 }}>
      {word("me", "You")}
      <Text style={mono(11, false, C.gray)}>·</Text>
      {word("all", "Everyone")}
    </View>
  );
}

/* A deck, cut to a kind and put in the recommender's order. */
type Ranked = { cards: Sticker[]; rowerNumber?: number };
function useRanked(deckKey: string | undefined, keep: (id: string) => boolean, tag: string) {
  return useLoad<Ranked>(
    () =>
      deck(deckKey).then(async (d) => {
        const pool = d.cards.filter((c) => keep(c.id));
        const by = new Map(pool.map((c) => [c.id, c]));
        const order = await rankStickers(pool.map((c) => c.id));
        return { rowerNumber: d.rowerNumber, cards: order.map((id) => by.get(id)).filter((c): c is Sticker => !!c) };
      }),
    [deckKey, tag],
  );
}

/* THE ROW PAGE'S STICKERS (owner, 2026-11-29: "there's like 3 whole
 * scrolls of my finger to get through the stickers. And if I'm not gonna
 * post anything, then I don't want that ... we only show just our normal
 * stickers. So not the reels and not the M2D ones"). One row of the
 * recommender's first few, big, on no box, with no titles; a tap opens the
 * menu on that one, SHARE opens it on the first. */
const STRIP_N = 4;
export function StickerStrip({ rowId, onOpen, onShare }: { rowId: string; onOpen: (id: string) => void; onShare: () => void }) {
  const win = useWindowDimensions();
  const { data, error, reload } = useRanked(rowId, notM2d, "row");
  const top = data?.cards.slice(0, STRIP_N) ?? null;
  useEffect(() => {
    if (top?.length) sawStickers(top.map((c) => c.id), rowId, data?.rowerNumber);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  if (top && !top.length) return null;
  /* Two and a bit across, so the row says it goes on. */
  const tile = Math.round(Math.min(220, (colW(win.width) - 40 - 10) / 2.25));
  const box = { width: tile, height: tile, borderRadius: 12, borderCurve: "continuous" as const, overflow: "hidden" as const, backgroundColor: stickerGround(), alignItems: "center" as const, justifyContent: "center" as const, padding: 4 };
  return (
    <>
      <Eye left="Shareables" />
      <ScrollView horizontal {...sideways} showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
        {top
          ? top.map((c) => (
              <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`Shareable: ${c.label}`} onPress={() => onOpen(c.id)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
                <View style={box}>
                  <StickerImage id={c.id} rowId={rowId} ratio={c.width / c.height} fill />
                </View>
              </Pressable>
            ))
          : [0, 1, 2].map((k) =>
              error && k === 0 ? (
                <Pressable key={k} accessibilityRole="button" accessibilityLabel="The shareables did not load. Try again" onPress={() => reload()}>
                  <View style={box}>
                    <Text style={[mono(10, true, C.gray, 0.12), { textAlign: "center", lineHeight: 15 }]}>{"Did not load\nTap to try again"}</Text>
                  </View>
                </Pressable>
              ) : (
                <View key={k} style={[box, { opacity: error ? 0.4 : 1 }]}>
                  {error ? null : <ActivityIndicator color={C.gray} />}
                </View>
              ),
            )}
      </ScrollView>
      <Btn label="Share" onPress={onShare} style={{ marginTop: 14 }} />
      <Dash style={{ marginTop: 18 }} />
    </>
  );
}

/* The menu over whatever opened it, with a way out. */
export function ShareModal(props: ShareMenuProps & { onClose: () => void }) {
  useModalHold();
  return (
    <Modal visible animationType="slide" onRequestClose={props.onClose}>
      {/* CLEAR OF THE CAMERA, WITH ROOM (owner, 2026-11-29: "there needs to
          be some more white space on the shareables ... the top here is a
          little squished. Like shareables is right next to my Claude app").
          It sat a fixed 44 down, which on a phone with the Dynamic Island
          put the title against the status bar. Now the phone's own top
          inset (react-native's SafeAreaView, in every build; on Android the
          status bar's height, which SafeAreaView does not give), then 16 of
          air. */}
      <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: C.paper }}>
        <View style={{ flex: 1, paddingTop: 16, alignItems: "center" }}>
          {/* The app's column on an iPad (src/layout.ts), as its pages are. */}
          <View style={{ flex: 1, width: "100%", maxWidth: MAX_W }}>
            <ShareMenu {...props} />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

export function ShareMenu({ rowId, rower, rowReel, month, monthLabel, hidden, cat: first, start, link, print, onClose }: ShareMenuProps) {
  const { me } = useSession();
  const m = month || localToday().slice(0, 7);
  const cats: [ShareCat, string][] = [
    ["row", rower ? rower.name : rowId ? "Row" : "You"],
    ...(print ? ([["print", "Print"]] as [ShareCat, string][]) : []),
    ["month", "Month"],
    ["m2d", "M2D"],
    ["reels", "Reels"],
    ["posters", "Posters"],
    /* The owner's own (stickers.ts OWNER_PICS, the post-row pack): an
     * admin's, last. */
    ...(me.isAdmin ? ([["mine", "Mine"]] as [ShareCat, string][]) : []),
  ];
  const deckOf = rower ? rowerDeck(rower.num) : rowId;
  const opened = first ?? (rowId || rower || me.signedIn ? "row" : "month");
  const [cat, setCat] = useState<ShareCat>(opened);
  const monthSrc = useMemo(() => monthReels(m), [m]);
  const posterStart: PosterSubject | undefined = opened === "m2d" ? "m2d" : opened === "month" ? "rowtember" : undefined;
  /* YOU OR EVERYONE, on MONTH and M2D (owner, 2026-11-29: "maybe we need
   * another control for everyone versus just you ... That feels like a lot.
   * But maybe ... we can do it tastefully"). Two words under the chips,
   * nothing more. MONTH opens on everyone's (the board's link is about the
   * month), M2D on the rower's own; a sticker opened on picks its side. My
   * month is the rower's own deck, which is the row's month or this one, so
   * a past month seen off the board has everyone's only. */
  const mineMonth = me.signedIn && (!!rowId || !!rower || m === localToday().slice(0, 7));
  const [who, setWho] = useState<{ month: Who; m2d: Who }>({
    month: start && isMyMonth(start) ? "me" : "all",
    m2d: start && isM2dAll(start) ? "all" : "me",
  });
  const [copied, setCopied] = useState(false);
  const copiedAt = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (copiedAt.current) clearTimeout(copiedAt.current);
  }, []);
  const copy = () => {
    if (!link) return;
    void copyLink(link).then((how) => {
      if (how !== "copy") return;
      setCopied(true);
      if (copiedAt.current) clearTimeout(copiedAt.current);
      copiedAt.current = setTimeout(() => setCopied(false), 1600);
    });
  };
  /* Opened as a sheet everywhere now (ShareModal); with no way out of its
   * own it would sit under the tab bar, which floats over its foot. */
  return (
    <View style={{ flex: 1, paddingBottom: onClose ? 0 : 96 }}>
      {onClose ? (
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <CloseIcon color={C.ink} size={26} />
          </Pressable>
          {/* The name in the bar's own face, one letter in the blue, as
              every page over the tabs wears it (mark.tsx), rolling in as
              the sheet comes up, whichever way it was opened. */}
          <View style={{ flex: 1, alignItems: "center" }}>
            <Mark label="SHAREABLES" kind="word" enter />
          </View>
          {/* COPY THE LINK, top right (owner, 2026-12-01: "on the shareables
              on the top right, I feel like there should be a copy link button
              ... that'll copy the link to whatever it is that we were
              sharing"): the row's address on a row, the rower's on a
              profile, put on the clipboard with a small COPIED under it;
              where the clipboard fails, the share sheet (files.ts copyLink). */}
          {link ? (
            <View style={{ width: 44, height: 44 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={copied ? "Link copied" : "Copy the link"} onPress={copy} hitSlop={8} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
                <LinkIcon color={C.ink} size={24} />
              </Pressable>
              {copied ? (
                <View pointerEvents="none" style={{ position: "absolute", top: 40, right: 0, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: C.ink }}>
                  <Text accessibilityLiveRegion="polite" style={mono(10, true, C.paper, 0.12)}>Copied</Text>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>
      ) : null}
      <View>
        <ScrollView horizontal {...sideways} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 10, gap: 8 }}>
          {cats.map(([k, label]) => (
            <Chip key={k} label={label} on={cat === k} onPress={() => setCat(k)} />
          ))}
        </ScrollView>
      </View>
      {(cat === "month" && mineMonth) || (cat === "m2d" && me.signedIn) ? (
        <WhoSwitch who={who[cat]} onWho={(w) => setWho((o) => ({ ...o, [cat]: w }))} />
      ) : null}
      {cat === "row" ? (
        <Pager key="row" deckKey={deckOf} keep={notM2d} tag="row" start={opened === "row" ? start : undefined} empty={rower ? `Nothing of ${rower.name}'s to share yet.` : rowId ? "No shareables for this row." : "Log a row for your shareables."} />
      ) : cat === "print" && print ? (
        <PrintPane id={print} />
      ) : cat === "month" && mineMonth && who.month === "me" ? (
        <Pager key={`month-me${m}`} deckKey={deckOf} keep={isMyMonth} tag="month-me" start={opened === "month" ? start : undefined} empty={`Nothing of yours to share for ${monthLabel ?? "this month"} yet.`} />
      ) : cat === "month" ? (
        <Pager key={`month${m}`} deckKey={monthDeck(m)} keep={anyId} tag="month" start={opened === "month" ? start : undefined} empty={`Nothing to share for ${monthLabel ?? "this month"} yet.`} />
      ) : cat === "m2d" ? (
        <Pager key={`m2d-${who.m2d}`} deckKey={deckOf} keep={who.m2d === "all" ? isM2dAll : isM2dMine} tag={`m2d-${who.m2d}`} start={opened === "m2d" ? start : undefined} empty="The M2D shareables come with your first M2D meters." />
      ) : cat === "reels" ? (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60 }}>
          {rowReel ? <Reels src={rowReel} title="This row" /> : null}
          {hidden ? null : <Reels src={monthSrc} title={monthLabel ?? "The month"} />}
          {me.signedIn ? <Reels src={M2D_REELS} title="M2D" /> : null}
        </ScrollView>
      ) : cat === "mine" ? (
        <OwnerShelf rowId={rowId} rowerNumber={me.me?.rowerNumber} />
      ) : (
        <View style={{ flex: 1 }}>
          <PostersScreen start={posterStart} />
        </View>
      )}
    </View>
  );
}

/* THE ROW AS A PRINT (owner, 2026-12-03: "We should surface this in the app
 * as a shareable for a row ... Let's try both"): one picture, on CREAM or
 * CLEAR, with SHARE and COPY as the pager has them. */
function PrintPane({ id }: { id: string }) {
  const [st, setSt] = useState<PrintStyle>("iris");
  const [look, setLook] = useState<PrintLook>("cream");
  const [v, setV] = useState<"1" | "2" | "3" | "4">("4");
  const n = Number(v);
  /* THE BUILDER (owner, 2026-12-03: "How can we swap in and out certain
   * things here?"), one set of choices per style, each starting where he
   * asked: the iris with the meters in its middle, time and pace under it
   * and the mark below; the iris alone with the meters and nothing else;
   * the range with its numbers at the head and no logo. */
  const [builds, setBuilds] = useState<Record<PrintStyle, PrintBuild>>({
    iris: { hub: "meters", show: "tp", brand: "mark" },
    ring: { hub: "meters", show: "", brand: "none" },
    range: { hub: "none", show: "mtp", brand: "none" },
    rise: { hub: "none", show: "mtp", brand: "mark" },
    print: { hub: "none", show: "mtpd", brand: "mark" },
    splits: { hub: "none", show: "mtpd", brand: "mark" },
  });
  const b = builds[st];
  const setB = (p: Partial<PrintBuild>) => setBuilds((o) => ({ ...o, [st]: { ...o[st], ...p } }));
  const built = st !== "print" && st !== "splits";
  const key = `${st}|${st === "range" ? v : ""}|${look}|${b.hub}|${b.show}|${b.brand}`;
  const [uri, setUri] = useState<Record<string, string>>({});
  const [fail, setFail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"" | Act>("");
  useEffect(() => {
    let live = true;
    setFail("");
    if (!uri[key])
      printUri(id, st, look, n, b)
        .then((u) => live && setUri((o) => ({ ...o, [key]: u })))
        .catch((e) => live && setFail(e instanceof Error ? e.message : "The print did not load."));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, key]);
  const run = async (what: Act) => {
    setBusy(what);
    setNote("");
    try {
      if (what === "copy") {
        await copyPrint(id, st, look, n, b);
        setNote("Copied");
      } else if ((await sharePrint(id, st, look, n, b)) === "download") setNote("Saved to your downloads.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "That did not work.");
    }
    setBusy("");
  };
  const shown = uri[key];
  const words = <T extends string>(on: T, set: (v: T) => void, list: [T, string][]) => (
    <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 14, paddingBottom: 6 }}>
      {list.map(([k, label], i) => (
        <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          {i ? <Text style={mono(11, false, C.gray)}>·</Text> : null}
          <Pressable accessibilityRole="button" accessibilityState={{ selected: on === k }} accessibilityLabel={label} onPress={() => set(k)} hitSlop={8}>
            <Text style={[mono(11, true, on === k ? C.ink : C.gray, 0.14), on === k ? { textDecorationLine: "underline" } : null]}>{label}</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
  const pill = (label: string, what: Act, fill: boolean) => (
    <Pressable accessibilityRole="button" disabled={busy !== "" || !shown} onPress={() => run(what)} style={({ pressed }) => ({ flex: 1, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: fill ? C.accent : "transparent", borderWidth: fill ? 0 : 2, borderColor: C.ink, opacity: busy !== "" || !shown ? 0.5 : pressed ? 0.7 : 1 })}>
      <Text style={mono(12, true, fill ? "#fff" : C.ink, 0.14)}>{busy === what ? "Working" : label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, paddingBottom: 30 }}>
      {/* THE STYLES, swiped (six do not fit one line). No POSTER look (owner,
          2026-12-03: "we don't need the version with the name on it"). */}
      <ScrollView horizontal {...sideways} showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 10, gap: 8 }}>
        {(
          [
            ["iris", "Iris"],
            ["ring", "Iris only"],
            ["range", "Range"],
            ["rise", "Iris + Range"],
            ["print", "Print"],
            ["splits", "Splits"],
          ] as [PrintStyle, string][]
        ).map(([k, label]) => (
          <Chip key={k} label={label} on={st === k} onPress={() => setSt(k)} />
        ))}
      </ScrollView>
      {words(look, setLook, [
        ["cream", "Cream"],
        ["clear", "Clear"],
      ])}
      {st === "range"
        ? words(v, setV, [
            ["1", "1"],
            ["2", "2"],
            ["3", "3"],
            ["4", "4"],
          ])
        : null}
      {st === "iris" || st === "ring"
        ? words(b.hub, (hub) => setB({ hub }), [
            ["meters", "Meters"],
            ["strokes", "Strokes"],
            ["none", "Open"],
          ])
        : null}
      {built ? (
        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 14, paddingBottom: 6 }}>
          {(
            [
              ["m", "Meters"],
              ["t", "Time"],
              ["p", "Pace"],
              ["d", "Date"],
            ] as [string, string][]
          ).map(([k, label]) => {
            const on = b.show.includes(k);
            return (
              <Pressable key={k} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} hitSlop={8} onPress={() => setB({ show: "mtpd".split("").filter((c) => (c === k ? !on : b.show.includes(c))).join("") })}>
                <Text style={[mono(11, true, on ? C.ink : C.gray, 0.14), on ? { textDecorationLine: "underline" } : null]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {built
        ? words(b.brand, (brand) => setB({ brand }), [
            ["mark", "Mark"],
            ["poster", "Poster"],
            ["none", "No logo"],
          ])
        : null}
      <View style={{ flex: 1, paddingHorizontal: 20, paddingVertical: 8 }}>
        <View accessible accessibilityLabel="The row as a print" style={{ flex: 1, borderRadius: 16, borderCurve: "continuous", overflow: "hidden", backgroundColor: look === "clear" ? stickerGround() : C.paper, alignItems: "center", justifyContent: "center", padding: 10 }}>
          {shown ? (
            <Image source={{ uri: shown }} resizeMode="contain" style={{ width: "100%", height: "100%" }} />
          ) : fail ? (
            <Text style={[mono(11, false, C.gray, 0.12), { textAlign: "center", lineHeight: 18 }]}>{fail}</Text>
          ) : (
            <ActivityIndicator color={C.ink} />
          )}
        </View>
      </View>
      <Text style={[mono(11, false, C.gray, 0.12), { textAlign: "center", marginTop: 8, minHeight: 16 }]}>{note}</Text>
      <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 20, marginTop: 8 }}>
        {pill("Share", "share", false)}
        {pill("Copy", "copy", true)}
      </View>
    </View>
  );
}

/* ONE KIND'S STICKERS: a big preview to a page, swiped; the small ones
 * under it to jump; COPY (the one filled, owner 2026-11-22: "copy should
 * be the primary") and SHARE. COPY puts the picture on the clipboard and
 * says so, no share sheet (owner, 2026-11-30: "it should just copy it to
 * my clipboard. If I want to save it, then I'll hit the share"). The GIF
 * button is gone the same day: it was the sticker as one still frame, and
 * "if we're going to have a GIF as an option, it needs to actually work". */
type Act = "share" | "copy";
const THUMB = 58;
const THUMB_GAP = 8;
const STRIP_PAD = 20;
function Pager({ deckKey, keep, tag, start, empty }: { deckKey?: string; keep: (id: string) => boolean; tag: string; start?: string; empty: string }) {
  const win = useWindowDimensions();
  const w = colW(win.width);
  const { data, error, reload } = useRanked(deckKey, keep, tag);
  const cards = data?.cards ?? null;
  const [at, setAt] = useState(0);
  const [tall, setTall] = useState(0);
  const [busy, setBusy] = useState<"" | Act>("");
  const [note, setNote] = useState("");
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  /* THE SMALL ONES FOLLOW THE BIG ONE (owner, 2026-11-29: "The carousel
   * down at the bottom should scroll if I'm scrolling. If the thing that I'm
   * looking at is no longer there ... It should scroll with the stuff that I'm
   * looking at"): the strip keeps the one showing in its middle. */
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const stripW = useRef(0);
  const stripMoved = useRef(false);
  const placed = useRef(false);
  /* A jump from the small ones scrolls past the pages between: those are not seen. */
  const jumping = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = cards && start ? Math.max(0, cards.findIndex((c) => c.id === start)) : 0;
  useEffect(() => {
    if (cards) setAt(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);
  const place = () => {
    if (placed.current || !cards?.length) return;
    placed.current = true;
    if (first) pager.current?.scrollTo({ x: first * w, animated: false });
  };
  const card = cards?.[at];
  useEffect(() => {
    if (card) sawStickers([card.id], deckKey, data?.rowerNumber);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.id]);
  const follow = (animated: boolean) => {
    if (!cards || cards.length < 2 || !stripW.current) return;
    const whole = 2 * STRIP_PAD + cards.length * THUMB + (cards.length - 1) * THUMB_GAP;
    const x = STRIP_PAD + at * (THUMB + THUMB_GAP) + THUMB / 2 - stripW.current / 2;
    strip.current?.scrollTo({ x: Math.max(0, Math.min(whole - stripW.current, x)), animated });
    stripMoved.current = true;
  };
  useEffect(() => {
    follow(stripMoved.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, cards]);
  const go = (i: number) => {
    setAt(i);
    setNote("");
    if (jumping.current) clearTimeout(jumping.current);
    jumping.current = setTimeout(() => {
      jumping.current = null;
    }, 450);
    pager.current?.scrollTo({ x: i * w, animated: true });
  };
  const run = async (what: Act) => {
    if (!card) return;
    setBusy(what);
    setNote("");
    try {
      if (what === "copy") {
        await copySticker(card.id, deckKey, data?.rowerNumber);
        setNote("Copied");
      } else if ((await shareSticker(card.id, deckKey, data?.rowerNumber)) === "download") setNote("Saved to your downloads.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : "That did not work.");
    }
    setBusy("");
  };
  const pill = (label: string, what: Act, fill: boolean) => (
    <Pressable accessibilityRole="button" disabled={busy !== "" || !card} onPress={() => run(what)} style={({ pressed }) => ({ flex: 1, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: fill ? C.accent : "transparent", borderWidth: fill ? 0 : 2, borderColor: C.ink, opacity: busy !== "" || !card ? 0.5 : pressed ? 0.7 : 1 })}>
      <Text style={mono(12, true, fill ? "#fff" : C.ink, 0.14)}>{busy === what ? "Working" : label}</Text>
    </Pressable>
  );

  if (!cards) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }}>
        {error ? (
          <Pressable accessibilityRole="button" onPress={() => reload()}>
            <Text style={[mono(11, false, C.gray, 0.12), { textAlign: "center", lineHeight: 18 }]}>{`${error}\nTap to try again`}</Text>
          </Pressable>
        ) : (
          <ActivityIndicator color={C.ink} />
        )}
      </View>
    );
  }
  if (!cards.length) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20 }}>
        <Text style={[mono(11, false, C.gray, 0.12), { textAlign: "center", lineHeight: 18 }]}>{empty}</Text>
      </View>
    );
  }
  const thumb = THUMB;
  return (
    <View style={{ flex: 1, paddingBottom: 30 }}>
      <ScrollView
        ref={pager}
        horizontal
        {...sideways}
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: first * w, y: 0 }}
        onContentSizeChange={place}
        onLayout={(e) => {
          setTall(Math.floor(e.nativeEvent.layout.height));
          place();
        }}
        /* Read as it scrolls (a browser sends no momentum end); only a
         * change of page is kept. Before the pager is placed on the one it
         * opened on, its first offset is not the rower's. */
        onScroll={(e) => {
          if (!placed.current || jumping.current) return;
          const i = Math.max(0, Math.min(cards.length - 1, Math.round(e.nativeEvent.contentOffset.x / Math.max(1, w))));
          if (i !== at) {
            setAt(i);
            setNote("");
          }
        }}
        scrollEventThrottle={32}
        style={{ flex: 1 }}
      >
        {cards.map((c) => (
          <View key={c.id} style={{ width: w, height: tall || undefined, paddingHorizontal: 20, paddingVertical: 8 }}>
            <View accessible accessibilityLabel={c.label} style={{ flex: 1, borderRadius: 16, borderCurve: "continuous", overflow: "hidden", backgroundColor: stickerGround(), alignItems: "center", justifyContent: "center", padding: 10 }}>
              <StickerImage id={c.id} rowId={deckKey} ratio={c.width / c.height} fill />
            </View>
          </View>
        ))}
      </ScrollView>
      {cards.length > 1 ? (
        <ScrollView
          ref={strip}
          horizontal
          {...sideways}
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => {
            stripW.current = e.nativeEvent.layout.width;
            follow(false);
          }}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ paddingHorizontal: STRIP_PAD, paddingTop: 6, gap: THUMB_GAP }}
        >
          {cards.map((c, i) => (
            <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={c.label} accessibilityState={{ selected: i === at }} onPress={() => go(i)}>
              <View style={{ width: thumb, height: thumb, borderRadius: 8, borderCurve: "continuous", overflow: "hidden", borderWidth: 2, borderColor: i === at ? C.accent : "transparent", backgroundColor: stickerGround(), alignItems: "center", justifyContent: "center", padding: 3 }}>
                <StickerImage id={c.id} rowId={deckKey} ratio={c.width / c.height} fill />
              </View>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <Text style={[mono(11, false, C.gray, 0.12), { textAlign: "center", marginTop: 8, minHeight: 16 }]}>{note}</Text>
      <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 20, marginTop: 8 }}>
        {pill("Share", "share", false)}
        {pill("Copy", "copy", true)}
      </View>
    </View>
  );
}

/* MINE, the owner's shelf (owner, 2026-11-29: "there should probably be a
 * sticker page that's just like for me"): the post-row pack for the row it
 * was opened from, and his own pictures, each with SHARE. An admin's only.
 *
 * THE PACK IS TICKED, THE COUNT IS SET (owner, 2026-11-30: "That 10 out of
 * 12 needs to be editable. And then when I go to download this pack ...
 * give me a section here where I can select which ones it's going to
 * take"). The pack is the tick list (PackPicker.tsx). The testers picture
 * has its two numbers under it, a minus and a plus each; the site draws it
 * with them (stickers.ts testersUri) and the pair is kept on the phone. */
export function OwnerShelf({ rowId, rowerNumber }: { rowId?: string; rowerNumber?: number }) {
  const win = useWindowDimensions();
  const w = colW(win.width) - 40;
  const { me } = useSession();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const run = async (key: string, job: () => Promise<string>) => {
    setBusy(key);
    setNote("");
    try {
      setNote(await job());
    } catch (err) {
      setNote(err instanceof Error ? err.message : "That did not work.");
    }
    setBusy("");
  };
  /* The count: the pair last set, then the picture the site draws with it.
   * `drawn` is empty while it is drawn and when the site cannot draw it (a
   * site from before the route); the file stands in then, faint unless the
   * count is the 10 of 12 painted in it, the only one it can be shared at. */
  const [testers, setTesters] = useState(TESTERS_DEFAULT);
  const [drawn, setDrawn] = useState("");
  useEffect(() => {
    savedTesters().then(setTesters);
  }, []);
  useEffect(() => {
    let live = true;
    setDrawn("");
    testersUri(testers)
      .then((u) => live && setDrawn(u))
      .catch(() => null);
    return () => {
      live = false;
    };
  }, [testers]);
  /* The SKICEMBER meters: typed in, drawn by the site a moment after the
   * typing stops (stickers.ts skiUri), kept on the phone. */
  const [ski, setSki] = useState(SKI_DEFAULT);
  const [skiText, setSkiText] = useState(String(SKI_DEFAULT));
  const [skiDrawn, setSkiDrawn] = useState("");
  const [skiRatio, setSkiRatio] = useState(3);
  useEffect(() => {
    savedSki().then((m) => {
      setSki(m);
      setSkiText(String(m));
    });
  }, []);
  useEffect(() => {
    const m = Number(skiText.replace(/[^0-9]/g, ""));
    if (!skiText.trim() || !Number.isInteger(m) || m === ski) return;
    const t = setTimeout(() => {
      setSki(m);
      keepSki(m);
    }, 600);
    return () => clearTimeout(t);
  }, [skiText, ski]);
  useEffect(() => {
    let live = true;
    setSkiDrawn("");
    skiUri(ski)
      .then((u) => {
        if (!live) return;
        setSkiDrawn(u);
        Image.getSize(u, (iw, ih) => live && ih > 0 && setSkiRatio(iw / ih), () => null);
      })
      .catch(() => null);
    return () => {
      live = false;
    };
  }, [ski]);
  const stock = testers.n === TESTERS_DEFAULT.n && testers.of === TESTERS_DEFAULT.of;
  const setCount = (t: { n: number; of: number }) => {
    const of = Math.max(1, Math.min(999, t.of));
    const next = { n: Math.max(0, Math.min(of, t.n)), of };
    setTesters(next);
    keepTesters(next);
  };
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60 }}>
      {devFor(me) ? <RaceDayShelf w={w} /> : null}
      <Eye left="Post-row pack" style={{ marginTop: devFor(me) ? 30 : 10 }} />
      {rowId ? <PackPicker rowId={rowId} rowerNumber={rowerNumber} /> : <Text style={[mono(10, false, C.gray, 0.06), { lineHeight: 15 }]}>Open SHARE from a row for its pack.</Text>}
      {OWNER_PICS.map((p) => (
        <View key={p.file} style={{ marginTop: 30 }}>
          <Eye left={p.label} right={`${testers.n} of ${testers.of}`} />
          <View style={{ borderRadius: 12, borderCurve: "continuous", overflow: "hidden", backgroundColor: stickerGround(), padding: 10 }}>
            <Image source={{ uri: drawn || ownerPicUrl(p.file) }} style={{ width: w - 20, height: (w - 20) / p.ratio, opacity: drawn || stock ? 1 : 0.35 }} resizeMode="contain" accessibilityLabel={`${p.label}, ${testers.n} of ${testers.of}`} />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 18, marginTop: 12 }}>
            <Step label="Testers in" value={testers.n} onStep={(d) => setCount({ n: testers.n + d, of: testers.of })} />
            <Text style={mono(11, false, C.gray)}>of</Text>
            <Step label="Testers needed" value={testers.of} onStep={(d) => setCount({ n: testers.n, of: testers.of + d })} />
          </View>
          <Btn
            label={busy === p.file ? "Opening" : "Share"}
            disabled={!!busy || (!drawn && !stock)}
            onPress={() => run(p.file, async () => ((await (drawn ? shareTesters(testers) : shareOwnerPic(p.file))) === "download" ? "Saved to your downloads." : ""))}
            style={{ marginTop: 12 }}
          />
        </View>
      ))}
      <View style={{ marginTop: 30 }}>
        <Eye left="Skicember" right={`${ski.toLocaleString("en-US")} m`} />
        <View style={{ borderRadius: 12, borderCurve: "continuous", overflow: "hidden", backgroundColor: stickerGround(), padding: 10, alignItems: "center", justifyContent: "center", minHeight: (w - 20) / 3 }}>
          {skiDrawn ? <Image source={{ uri: skiDrawn }} style={{ width: w - 20, height: (w - 20) / skiRatio }} resizeMode="contain" accessibilityLabel={`Skicember, ${ski} meters`} /> : <ActivityIndicator color={C.gray} />}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10, marginTop: 12 }}>
          <TextInput
            value={skiText}
            onChangeText={(t) => setSkiText(t.replace(/[^0-9]/g, "").slice(0, 7))}
            keyboardType="number-pad"
            returnKeyType="done"
            selectTextOnFocus
            accessibilityLabel="Skicember meters"
            style={{ fontFamily: F.black, fontSize: 24, color: C.ink, minWidth: 120, textAlign: "center", borderBottomWidth: 2, borderColor: C.ink, paddingVertical: 4, fontVariant: ["tabular-nums"] }}
          />
          <Text style={mono(11, false, C.gray)}>M</Text>
        </View>
        <Btn
          label={busy === "ski" ? "Opening" : "Share"}
          disabled={!!busy || !skiDrawn}
          onPress={() => run("ski", async () => ((await shareSki(ski)) === "download" ? "Saved to your downloads." : ""))}
          style={{ marginTop: 12 }}
        />
      </View>
      {note ? <Text style={[mono(10, false, C.gray, 0.06), { marginTop: 14, textAlign: "center" }]}>{note}</Text> : null}
    </ScrollView>
  );
}

/* RACE DAY 2'S CARDS AT THE HEAD OF MINE (owner, 2026-12-17: "I need those race day shareables to
 * be put in the My section on the dev application"). The board's ten (stickers.ts RACE_DAY_CARDS),
 * which until now sat three screens down (race day 2's page, See who's racing, Shareables): in a
 * row to swipe, the one pressed ringed and named at the head, SHARE and COPY under them as
 * everywhere, each button saying what it did. ROW Dev's, as he asked. */
function RaceDayShelf({ w }: { w: number }) {
  const [pics, setPics] = useState<Record<string, Fetched>>({});
  const [fail, setFail] = useState("");
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ copy?: string; share?: string }>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    let live = true;
    for (const [v] of RACE_DAY_CARDS)
      raceDayCard(v)
        .then((f) => live && setPics((o) => ({ ...o, [v]: f })))
        .catch((e) => live && setFail(e instanceof Error ? e.message : "The cards did not come."));
    return () => {
      live = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  const [style, label] = RACE_DAY_CARDS[at];
  const pic = pics[style];
  const run = async (k: "copy" | "share", job: (f: Fetched) => Promise<string>, failed: string) => {
    if (!pic) return;
    setBusy(true);
    let v = failed;
    try {
      v = await job(pic);
    } catch {
      /* `failed` says it. */
    }
    setBusy(false);
    if (timer.current) clearTimeout(timer.current);
    setSaid(v ? { [k]: v } : {});
    timer.current = setTimeout(() => setSaid({}), 2000);
  };
  const cw = Math.round(Math.min(180, (w - 10) / 2.25));
  return (
    <View>
      <Eye left="Race day 2" right={label} style={{ marginTop: 10 }} />
      <ScrollView horizontal {...sideways} showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
        {RACE_DAY_CARDS.map(([v, l], i) => (
          <Pressable key={v} accessibilityRole="button" accessibilityLabel={`Race day 2, ${l}`} accessibilityState={{ selected: i === at }} onPress={() => setAt(i)}>
            <View style={{ width: cw, aspectRatio: 9 / 16, borderRadius: 12, borderCurve: "continuous", overflow: "hidden", borderWidth: 3, borderColor: i === at ? C.accent : "transparent", backgroundColor: stickerGround(), alignItems: "center", justifyContent: "center" }}>
              {pics[v] ? <Image source={{ uri: pics[v].uri }} resizeMode="contain" style={{ width: "100%", height: "100%" }} /> : fail ? <Text style={[mono(10, false, C.gray, 0.06), { textAlign: "center", padding: 10, lineHeight: 15 }]}>{fail}</Text> : <ActivityIndicator color={C.gray} />}
            </View>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
        <Btn label={said.share ?? "Share"} disabled={!pic || busy} onPress={() => void run("share", async (f) => ((await shareFile(f, raceDayCardName(style), "image/png", "public.png")) === "download" ? "Saved" : ""), "Try again")} style={{ flex: 1 }} />
        <Btn label={said.copy ?? "Copy"} quiet disabled={!pic || busy} onPress={() => void run("copy", async (f) => (await copyImage(f), "Copied"), "Can't copy")} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

/* A number with a minus and a plus (the testers picture's count). */
function Step({ label, value, onStep }: { label: string; value: number; onStep: (d: -1 | 1) => void }) {
  const key = (d: -1 | 1) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${d < 0 ? "one fewer" : "one more"}`} onPress={() => onStep(d)} hitSlop={6} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: C.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: F.bold, fontSize: 20, lineHeight: 24, color: C.ink }}>{d < 0 ? "\u2212" : "+"}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      {key(-1)}
      <Text accessibilityLabel={`${label}: ${value}`} style={{ fontFamily: F.black, fontSize: 24, color: C.ink, minWidth: 34, textAlign: "center", fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
      {key(1)}
    </View>
  );
}
