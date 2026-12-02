import { useEffect, useRef, useState, type ReactElement } from "react";
import { Animated, Easing, FlatList, Image, Pressable, RefreshControl, ScrollView, Text, View, type ImageSourcePropType } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { pulled } from "../buzz";
import { M2D_PATH, totalOf, usd, type M2dView } from "./M2D";
import { useSession } from "../session";
import { api, type Person, type Photo } from "../api";
import { C, F, daysLeftIn, fmtInt, wholeSplit } from "../theme";
import { Avatar, Thumb, Waiting, scrub, useLoad, useScrollDir } from "../ui";
import { gridCols } from "../layout";
import { pacificToday } from "../pacific";
import { useLiveNow } from "../live/watch";

/* THE EXPLORE PAGE, under the search field when nothing is typed (owner,
 * 2026-11-29: "What would it look like if we copied Instagram's search
 * page ... the bottom is just the profile pics that everyone has, and it
 * can just be the ones with the most likes for that week"; "where
 * [Instagram] has this big video here, we can put ... a stat about meters
 * rowed in that month ... or the last person who submitted a row. It's like
 * a card for them ... their last row, their total meters rowed").
 *
 * A big card at the top that turns over between the last row logged and
 * the month in numbers, then three across of rowers' pictures, edge to
 * edge, ranked by the site (api/row100k/app/explore: likes and comments of
 * the last seven days, plus recency, one slot in six for somebody new).
 * Pictures first, as little type as will do. A picture of a row opens the
 * row; a profile picture opens the rower. Who may be shown, and lights out,
 * are the server's, as on the feed.
 *
 * What the grid showed, and which tile was pressed, go back to the same
 * route as a log line for a later ranking to learn from (nothing saved). */

export const EXPLORE = "/api/row100k/app/explore";

type Tile = { key: string; kind: "row" | "rower"; entryId: string | null; rowerNumber: number; numStr: string; name: string; photo: Photo; pick: "rank" | "explore" | "more" };
type Latest = { entryId: string; rowerNumber: number; numStr: string; name: string; avatar: string | null; photo: Photo | null; meters: number; seconds: number; splitStr: string; totalMeters: number; absIso: string };
type Community = { month: string; monthKey: string; monthMeters: number; monthRowers: number; todayMeters: number; todayRows: number; todayRowers: number };
export type ExploreData = { latest: Latest | null; community: Community; tiles: Tile[] };

const GAP = 2;
const TURN_MS = 6000;

/* Fire and forget: a log that does not land changes nothing on screen. */
const tell = (body: { shown?: string[]; tapped?: string; at?: number }) => {
  api(EXPLORE, { body }).catch(() => null);
};

function ago(iso: string): string {
  const m = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (!(m >= 1)) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? "day" : "days"} ago`;
}

/* ---- the big card --------------------------------------------------- */

function LatestCard({ it, onRow, onRower }: { it: Latest; onRow: (id: string) => void; onRower: (n: number) => void }) {
  const pic = it.photo ?? (it.avatar ? { full: it.avatar, thumb: null } : null);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Latest row: ${it.name}, ${fmtInt(it.meters)} meters`} onPress={() => onRow(it.entryId)} style={{ flex: 1, backgroundColor: C.pale }}>
      {pic ? <Thumb photo={pic} style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} /> : null}
      {/* The type sits on a band of shade at the foot, white over any picture. */}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingTop: 28, paddingBottom: 14, backgroundColor: "rgba(0,0,0,0.42)" }}>
        <Pressable accessibilityRole="link" accessibilityLabel={`${it.name}, rower ${it.numStr}`} onPress={() => onRower(it.rowerNumber)} hitSlop={6} style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" }}>
          <Avatar uri={it.avatar} name={it.name} num={it.numStr} size={28} />
          <Text numberOfLines={1} style={{ fontFamily: F.semi, fontSize: 15, color: "#FFFFFF" }}>
            {it.name}
          </Text>
          <Text style={{ fontFamily: F.mono, fontSize: 11, color: "rgba(255,255,255,0.8)" }}>
            {it.numStr} · {ago(it.absIso)}
          </Text>
        </Pressable>
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: 10 }}>
          <View>
            <Text style={{ fontFamily: F.black, fontSize: 34, lineHeight: 38, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{fmtInt(it.meters)} m</Text>
            <Text style={{ fontFamily: F.mono, fontSize: 12, color: "rgba(255,255,255,0.85)" }}>{wholeSplit(it.splitStr)} /500m</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontFamily: F.bold, fontSize: 17, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{fmtInt(it.totalMeters)} m</Text>
            <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1, color: "rgba(255,255,255,0.8)" }}>ALL TIME</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/* THE MONTH LINE (owner, 2026-11-29: "when we say November 2026, 1 day
 * left, there's 2 days. There's today and tomorrow. So I don't need the 16
 * rowers in November. I don't need the day 29 of 30 November"): the month
 * and the days left in it, today counted, Pacific (theme.ts daysLeftIn);
 * the meters under it with no count of rowers, and no day of the month. */
/* THE MONTH'S CARD IS WHITE, OVER A PICTURE (owner, 2026-11-30: "I don't
 * think I like the blue background ... I liked it better when they were
 * white"; of ten photos he sent: "images that can go there"; "let's make
 * the number of meters rowed this month ... the same type of font and size
 * as the dollars on the M2D page. And we probably want to center these").
 * One of the ten fills the card, a new one each Pacific day; the numbers sit
 * on a white panel in the middle of it, centred, the meters cut as M2D's
 * RAISED figure is (M2D.tsx Raised: F.black 64 on 70, in the accent).
 * The panel went the same day (CommunityCard, below): words on the photo. */
/* THE PHOTOS, FULL SIZE, AND WHERE THEIR WORDS GO (owner, 2026-11-30: "the
 * quality is not very good in that picture"; "really look at the picture
 * and feel like where should the text go"). They had been shrunk to 800-900
 * px across, under a phone's 1,170; they are his originals now, 1,440
 * across, frames trimmed. `at` is where the words sit, looked at photo by
 * photo in the card's 4:5: low where the lower part is floor, erg or blur,
 * high where a face or a light top sits low (m07 the face is low and the
 * top is dark chest). m08 MOVED LOW (owner, 2026-11-30, a screenshot of
 * the words across her face: "Yo why would this happen"): her face sits
 * mid-frame, and the block with its stats under it ran down from the dark
 * ceiling onto it; the foot is her arms and the handle, and the shade
 * carries the words there. */
const MONTH_PICS: { src: ImageSourcePropType; at: "top" | "bottom" }[] = [
  { src: require("../../assets/months/m01.jpg"), at: "bottom" },
  { src: require("../../assets/months/m02.jpg"), at: "bottom" },
  { src: require("../../assets/months/m03.jpg"), at: "bottom" },
  { src: require("../../assets/months/m04.jpg"), at: "bottom" },
  { src: require("../../assets/months/m05.jpg"), at: "bottom" },
  { src: require("../../assets/months/m06.jpg"), at: "bottom" },
  { src: require("../../assets/months/m07.jpg"), at: "top" },
  { src: require("../../assets/months/m08.jpg"), at: "bottom" },
  { src: require("../../assets/months/m09.jpg"), at: "bottom" },
  { src: require("../../assets/months/m10.jpg"), at: "bottom" },
];
const dayIndex = () => Math.floor(Date.parse(`${pacificToday()}T00:00:00Z`) / 86_400_000);

/* THE PHOTO, ALL OF IT, AND THE WORDS ON IT (owner, 2026-11-30, of the
 * white panel on his phone: "we prob need to see more of the image and
 * don't need an opaque background for the text and there is some weird
 * spacing happening"): the frame is 4:5, as the photos nearly are, and the
 * photo is given the frame's own size (a percent left it short of the
 * frame on the iPhone, a grey strip right and below). No panel: the words
 * sit low on the photo in white, over a shade that darkens only the foot. */
/* A TAP TURNS IT (owner, 2026-11-30: "that should be clickable, or just
 * tappable ... it should swap to a different photo and a different stat ...
 * one is for November, the other one could be all time, the other could be
 * for M2D"): each tap the next photo and the next figure, round again. The
 * month first, then every meter ever, then M2D while the Holiday Challenge
 * is on. Today's photo opens it, so the first look still changes daily. */
type Figure = { eyebrow: string; big: string; unit: string; stats: [number | string, string][] };
function CommunityCard({ c, w, h, latest }: { c: Community; w: number; h: number; latest: Latest | null }) {
  /* WHO ROWED LAST, AND HOW MANY ARE ROWING (owner, 2026-11-30: "let's add
   * one of those stats for the last person that rowed. And also the number
   * of people that are rowing"): ROWING NOW is everyone on a monitor this
   * minute (api/row100k/app/live/now, the feed's ROWING NOW strip), shown
   * when anybody is; the last row is a card of its own (below). */
  const rowingNow = useLiveNow(true).length;
  const [turn, setTurn] = useState(0);
  const [allTime, setAllTime] = useState<number | null>(null);
  const [m2d, setM2d] = useState<M2dView | null>(null);
  useEffect(() => {
    api<{ meters: number }>("/api/row100k/app/total").then((r) => setAllTime(r.meters), () => null);
    api<M2dView>(M2D_PATH).then((v) => setM2d(v.window.started && !v.window.over ? v : null), () => null);
  }, []);
  const left = daysLeftIn(c.monthKey);
  const figures: Figure[] = [
    { eyebrow: `${c.month.toUpperCase()}${left !== null ? ` · ${left} ${left === 1 ? "DAY" : "DAYS"} LEFT` : ""}`, big: fmtInt(c.monthMeters), unit: "meters", stats: [...(rowingNow > 0 ? ([[rowingNow, "ROWING NOW"]] as [number, string][]) : []), [c.todayRowers, "ROWERS TODAY"], [c.todayMeters, "METERS TODAY"]] },
    /* THE LAST ROW, A CARD OF ITS OWN (owner, 2026-12-01, a screenshot of the
     * month's card with the last row under its stats: "puts the total meters
     * rowed for the month and also the last row ... on 2 different cards"). */
    ...(latest ? [{ eyebrow: `LAST ROW · ${ago(latest.absIso).toUpperCase()}`, big: fmtInt(latest.meters), unit: `meters · ${latest.name.split(" ")[0]}`, stats: [] as [number | string, string][] }] : []),
    ...(allTime ? [{ eyebrow: "ALL TIME", big: fmtInt(allTime), unit: "meters", stats: [] as [number | string, string][] }] : []),
    ...(m2d ? [{ eyebrow: `M2D · DAY ${m2d.window.day} OF ${m2d.window.days}`, big: usd(totalOf(m2d)), unit: "raised for Las Vegas charities", stats: [[m2d.totals.rowers, "ROWERS"], [m2d.totals.meters, "METERS"]] as [number | string, string][] }] : []),
  ];
  const f = figures[turn % figures.length];
  const pic = MONTH_PICS[(dayIndex() + turn) % MONTH_PICS.length];
  const low = pic.at === "bottom";
  /* The figure fits across the card whatever its length (14,405,966 is ten
     wide): a black digit is about 0.62 of its size across. */
  const bigSize = Math.min(64, Math.floor((w - 40) / (f.big.length * 0.62)));
  const shadow = { textShadowColor: "rgba(0,0,0,0.5)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 } as const;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${f.eyebrow}: ${f.big} ${f.unit}. Tap for the next.`} onPress={() => setTurn((t) => t + 1)} style={{ width: w, height: h, backgroundColor: C.pale, overflow: "hidden" }}>
      <Image source={pic.src} resizeMode="cover" accessibilityIgnoresInvertColors style={{ position: "absolute", left: 0, top: 0, width: w, height: h }} />
      {/* A shade only where the words are. */}
      <Svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
        <Defs>
          <LinearGradient id="shade" x1="0" y1={low ? "0" : "1"} x2="0" y2={low ? "1" : "0"}>
            <Stop offset="0.45" stopColor="#000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000" stopOpacity="0.66" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={w} height={h} fill="url(#shade)" />
      </Svg>
      <View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, paddingHorizontal: 20, alignItems: "center" }, low ? { bottom: 0, paddingBottom: 34 } : { top: 0, paddingTop: 24 }]}>
        <Text style={[{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.6, color: "#FFFFFF", textAlign: "center" }, shadow]}>{f.eyebrow}</Text>
        <Text accessibilityElementsHidden numberOfLines={1} adjustsFontSizeToFit style={[{ alignSelf: "stretch", textAlign: "center", fontFamily: F.black, fontSize: bigSize, lineHeight: Math.round(bigSize * 1.1), color: "#FFFFFF", fontVariant: ["tabular-nums"], marginTop: 4 }, shadow]}>
          {f.big}
        </Text>
        <Text style={[{ fontFamily: F.monoBold, fontSize: 13, color: "rgba(255,255,255,0.92)", textAlign: "center" }, shadow]}>{f.unit}</Text>
        {f.stats.length ? (
          <View style={{ flexDirection: "row", justifyContent: "center", gap: f.stats.length > 2 ? 18 : 28, marginTop: 12 }}>
            {f.stats.map(([n, label]) => (
              <View key={label} style={{ alignItems: "center" }}>
                <Text style={[{ fontFamily: F.bold, fontSize: 20, color: "#FFFFFF", fontVariant: ["tabular-nums"] }, shadow]}>{typeof n === "number" ? fmtInt(n) : n}</Text>
                <Text style={[{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 1, color: "rgba(255,255,255,0.9)" }, shadow]}>{label}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      {/* Which of the figures this is: a dot each, the one shown white, at the
          card's foot whatever the photo (owner, 2026-12-01, the dots circled
          on her eyes). */}
      {figures.length > 1 ? (
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 12, flexDirection: "row", justifyContent: "center", gap: 6 }}>
          {figures.map((x, i) => (
            <View key={x.eyebrow} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i === turn % figures.length ? "#FFFFFF" : "rgba(255,255,255,0.4)", shadowColor: "#000", shadowOpacity: 0.5, shadowRadius: 3 }} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

/* A TILE OF THE GRID, cut as the profile's are and sharp (owner,
 * 2026-11-30: "the images look a little like their quality is a little bad,
 * and I think they should have the same aspect ratio that they do on the
 * profile"). 3 wide to 4 tall, as Feed.tsx RowGrid cuts them. The small copy
 * is 320 px across (upload.ts), under a phone's third at 3x, so it shows at
 * once and the whole photo is laid over it as it arrives, decoded at the
 * tile's size. */
function TilePic({ photo, w, h }: { photo: Photo; w: number; h: number }) {
  return (
    <View style={{ width: w, height: h }}>
      {photo.thumb ? <Thumb photo={photo} style={{ position: "absolute", left: 0, top: 0, width: w, height: h }} /> : null}
      <Image source={{ uri: photo.full }} resizeMode="cover" resizeMethod="resize" style={{ width: w, height: h }} />
    </View>
  );
}

/* The two cards in one frame, crossfading every few seconds; a press on a
 * dot turns it at once. */
function Hero({ data, width, onRow, onRower }: { data: ExploreData; width: number; onRow: (id: string) => void; onRower: (n: number) => void }) {
  const cards: ReactElement[] = [];
  /* THE MONTH IN NUMBERS ALONE (owner, 2026-11-29: "let's just do the stats
   * page on the search and not the blown up profile"): the last row's card
   * is kept below, unused, should he want it back. */
  void LatestCard;
  const tallH = Math.min(640, Math.round(width * 1.25));
  cards.push(<CommunityCard key="community" c={data.community} w={width} h={tallH} latest={data.latest} />);
  const [at, setAt] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const n = cards.length;
  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => {
      Animated.timing(fade, { toValue: 0, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => {
        setAt((i) => (i + 1) % n);
        Animated.timing(fade, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      });
    }, TURN_MS);
    return () => clearInterval(t);
  }, [n, fade, at]);
  const shown = Math.min(at, n - 1);
  return (
    <View style={{ marginBottom: GAP }}>
      <Animated.View style={{ width, height: tallH, opacity: fade }}>{cards[shown]}</Animated.View>
      {n > 1 ? (
        <View style={{ position: "absolute", top: 12, right: 12, flexDirection: "row", gap: 6 }}>
          {cards.map((c, i) => (
            <Pressable key={c.key} accessibilityRole="button" accessibilityLabel={`Card ${i + 1} of ${n}`} hitSlop={8} onPress={() => setAt(i)}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i === shown ? "#FFFFFF" : "rgba(255,255,255,0.45)" }} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/* ---- the page ------------------------------------------------------- */

export function ExploreView({ recent, onRecent, onForget, onRower, onRow, onScrollDir }: { recent: Person[]; onRecent: (p: Person) => void; onForget: () => void; onRower: (n: number) => void; onRow: (id: string) => void; onScrollDir?: (down: boolean) => void }) {
  const dir = useScrollDir(onScrollDir);
  const { me } = useSession();
  /* Read again for whoever is signed in: who may be shown is theirs. */
  const { data, error, loading, reload } = useLoad(() => api<ExploreData & { ok: true }>(EXPLORE), [me.me?.rowerNumber], EXPLORE);
  const [width, setWidth] = useState(0);
  const told = useRef<string>("");
  /* MORE UNDER THE GRID (owner, 2026-11-30: "Let the search page free
   * scroll keep adding entries if we keep scrolling"): near the foot, the
   * next rows with a photo, newest first (the route's ?more), a row already
   * in the grid left out; until there are none. A reload starts again. */
  const [extra, setExtra] = useState<Tile[]>([]);
  const next = useRef<string | null | undefined>(undefined);
  const fetching = useRef(false);
  useEffect(() => {
    setExtra([]);
    next.current = undefined;
  }, [data]);
  const loadMore = (tries = 0) => {
    if (!data || fetching.current || next.current === null) return;
    fetching.current = true;
    const before = next.current ? `&before=${encodeURIComponent(next.current)}` : "";
    api<{ tiles: Tile[]; next: string | null }>(`${EXPLORE}?more=1${before}`).then(
      (r) => {
        next.current = r.next;
        let added = 0;
        setExtra((had) => {
          const seen = new Set([...data.tiles.map((t) => t.key), ...had.map((t) => t.key)]);
          const fresh = r.tiles.filter((t) => !seen.has(t.key));
          added = fresh.length;
          return [...had, ...fresh];
        });
        fetching.current = false;
        /* A page that added nothing (all already shown): the next one at
           once, a few at most, so the foot never stalls. */
        setTimeout(() => {
          if (added === 0 && r.next && tries < 4) loadMore(tries + 1);
        }, 0);
      },
      () => {
        fetching.current = false;
      },
    );
  };

  /* What this load of the grid showed, logged once per distinct grid. */
  useEffect(() => {
    if (!data?.tiles.length) return;
    const shown = data.tiles.map((t) => t.key);
    const sig = shown.join(",");
    if (sig === told.current) return;
    told.current = sig;
    tell({ shown });
  }, [data]);

  if (!data) return <Waiting error={error} onRetry={reload} />;
  /* Three across on a phone, four or five on an iPad (src/layout.ts): the grid gains
   * columns, its tiles stay about a phone's. */
  const cols = gridCols(width);
  const side = width > 0 ? (width - GAP * (cols - 1)) / cols : 0;
  const tall = Math.round((side * 4) / 3);
  const press = (t: Tile, i: number) => {
    tell({ tapped: t.key, at: i });
    if (t.kind === "row" && t.entryId) onRow(t.entryId);
    else onRower(t.rowerNumber);
  };

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
      {width > 0 ? (
        <FlatList
          data={extra.length ? [...data.tiles, ...extra] : data.tiles}
          onEndReached={() => loadMore()}
          onEndReachedThreshold={1.5}
          keyExtractor={(t) => t.key}
          key={cols}
          numColumns={cols}
          {...dir}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          columnWrapperStyle={{ gap: GAP, marginBottom: GAP }}
          contentContainerStyle={{ paddingBottom: 124 }}
          initialNumToRender={cols * 3}
          windowSize={7}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={pulled(reload)} tintColor={C.ink} />}
          ListHeaderComponent={
            <View>
              {recent.length ? (
                /* The rowers lately opened from here, as faces in a line. */
                /* BIGGER (owner, 2026-11-30: "those like search history bubbles,
                   they need to be way bigger"): a face the size of a story's,
                   the name under it, a line that scrolls. */
                <View style={{ flexDirection: "row", alignItems: "center", paddingTop: 10, paddingBottom: 14 }}>
                  {/* A DRAG ALONG THE RECENT ROWERS SCROLLS THEM, NOT THE PAGES (owner, 2026-12-01: "when
                      I'm trying to scroll, horizontally through my recently searched things, it's
                      swapping the screens"): a finger on the strip holds off the swipe between
                      screens (ui.tsx scrub), as a chart being scrubbed does. */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 14 }} onTouchStart={() => (scrub.on = true)} onTouchEnd={() => (scrub.on = false)} onTouchCancel={() => (scrub.on = false)} onMomentumScrollEnd={() => (scrub.on = false)}>
                    {recent.map((p) => (
                      <Pressable key={p.rowerNumber} accessibilityRole="link" accessibilityLabel={`${p.name}, rower ${p.numStr}`} onPress={() => onRecent(p)} style={({ pressed }) => ({ width: 68, alignItems: "center", opacity: pressed ? 0.6 : 1 })}>
                        <Avatar uri={p.avatar} name={p.name} num={p.numStr} size={64} />
                        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 12, color: C.ink, marginTop: 5, maxWidth: 68 }}>{p.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  <Pressable accessibilityRole="button" accessibilityLabel="Clear the recent rowers" onPress={onForget} hitSlop={10} style={{ paddingHorizontal: 14, alignSelf: "flex-start", paddingTop: 22 }}>
                    <Text style={{ fontFamily: F.monoBold, fontSize: 14, color: C.gray }}>✕</Text>
                  </Pressable>
                </View>
              ) : null}
              <Hero data={data} width={width} onRow={onRow} onRower={onRower} />
            </View>
          }
          renderItem={({ item, index }) => (
            <Pressable accessibilityRole="button" accessibilityLabel={item.kind === "row" ? `A row by ${item.name}` : item.name} onPress={() => press(item, index)} style={({ pressed }) => ({ width: side, height: tall, backgroundColor: C.pale, opacity: pressed ? 0.7 : 1 })}>
              <TilePic photo={item.photo} w={side} h={tall} />
            </Pressable>
          )}
        />
      ) : null}
    </View>
  );
}
