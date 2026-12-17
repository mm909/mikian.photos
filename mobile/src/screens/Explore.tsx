import { useEffect, useRef, useState, type ReactElement } from "react";
import { Animated, Easing, FlatList, Image, Pressable, RefreshControl, Text, View, type ImageSourcePropType } from "react-native";
import Svg, { Defs, LinearGradient, Rect as SvgRect, Stop } from "react-native-svg";
import { pulled } from "../buzz";
import { M2D_PATH, totalOf, usd, type M2dView } from "./M2D";
import { useSession } from "../session";
import { devFor } from "../arcade/gate";
import { RaceDayPageModal } from "./RaceDayEvent";
import { api, peek, type Photo } from "../api";
import { C, F, daysLeftIn, fmtClock, fmtInt, wholeSplit } from "../theme";
import { Zeroed, zeroed } from "../splash";
import { Avatar, HOLD_MS, Thumb, Waiting, useLoad, useScrollDir } from "../ui";
import { LiftMenu, whereOnScreen, type Rect, type Spot } from "../lift";
import { LinkIcon } from "../icons";
import { shareRowLink } from "../files";
import { gridCols } from "../layout";
import { pacificToday } from "../pacific";
import { useLiveNow } from "../live/watch";
import { RaceTile, linesOf, useHappening, useHappeningExtras, type GridLine } from "./RaceTiles";
import { RaceBoard, RaceDaySignup, STRIP_LOGO, STRIP_RATIO, useRaceDay } from "./RaceDay";

type Race = ReturnType<typeof useRaceDay>;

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
/* What a held tile needs of its row (api/row100k/app/row, as RowPage.tsx reads it). */
type HeldRow = { id: string; rowerNumber: number; name: string; avatar?: string | null; rowedStr: string; clockStr: string; metersStr: string; splitStr: string; durationStr: string; photos: Photo[]; masked: boolean };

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
/* THE FIGURES ALWAYS AT THE FOOT (owner, 2026-12-01: "if we can't put the
 * metric that we're looking at towards the bottom of the photo, let's just
 * not do it. Let's keep the metrics down at the bottom of the photo"): no
 * photo places its words at the top any more (m07 was the one); the shade
 * at the foot and the text shadow carry them over a busy or light floor. */
const MONTH_PICS: ImageSourcePropType[] = [
  require("../../assets/months/m01.jpg"),
  require("../../assets/months/m02.jpg"),
  require("../../assets/months/m03.jpg"),
  require("../../assets/months/m04.jpg"),
  require("../../assets/months/m05.jpg"),
  require("../../assets/months/m06.jpg"),
  require("../../assets/months/m07.jpg"),
  require("../../assets/months/m08.jpg"),
  require("../../assets/months/m09.jpg"),
  require("../../assets/months/m10.jpg"),
];
/* Behind the race day page: a rower racing, a coach shouting, the crowd behind (no Race Day 1
 * photo without words on it is in the repo yet; og.jpg has RACE DAY printed over its picture). */
const RACE_PIC = MONTH_PICS[5];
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
/* LEFT GOES BACK, RIGHT GOES ON, NO DOTS (owner, 2026-12-01: "If I click
 * left, then I should go to the last one ... Right now, if I just click, it
 * just keeps going forward. Also, I don't think I want the dots there at the
 * bottom"): the card's left half turns to the figure before, its right half
 * to the next, round either way. Which figure is shown is held by its name,
 * so one coming or going (ROWING NOW) does not move the one being read. */
type Figure = { key: string; eyebrow: string; big: string; unit: string; stats: [number | string, string][]; zeroed?: number };
/* ALL TIME, MOVING (owner, 2026-12-01: "On this all-time meters on the search bar, we should
 * increment at the pace that ... we calculate"). The site's counter's rate (lib/homeStats.ts
 * meterSnapshot): this month's meters over the seconds the month has run, an hour at the least.
 * The figure starts on the total read and climbs a meter at a time at that rate; it never runs
 * more than an hour of it ahead, and a fresh read that is higher takes over. */
function useClimbing(total: number | null, monthKey: string, monthMeters: number): number | null {
  const [n, setN] = useState<number | null>(total);
  const base = useRef({ total: 0, at: 0 });
  useEffect(() => {
    if (total == null) return;
    base.current = { total, at: Date.now() };
    setN((was) => (was == null || total > was ? total : was));
  }, [total]);
  useEffect(() => {
    if (total == null) return;
    const start = Date.parse(`${monthKey}-01T08:00:00Z`);
    const secs = Math.max(3600, (Date.now() - start) / 1000);
    const rate = monthMeters > 0 && Number.isFinite(secs) ? monthMeters / secs : 0;
    if (!(rate > 0)) return;
    const every = Math.max(60, Math.min(2000, 1000 / rate));
    const t = setInterval(() => {
      const b = base.current;
      const ahead = Math.min(rate * 3600, (rate * (Date.now() - b.at)) / 1000);
      setN(Math.floor(b.total + ahead));
    }, every);
    return () => clearInterval(t);
  }, [total, monthKey, monthMeters]);
  return n;
}

function CommunityCard({ c, w, h, latest, race, onRow, onRower, onM2d }: { c: Community; w: number; h: number; latest: Latest | null; race: Race; onRow: (id: string) => void; onRower: (n: number) => void; onM2d?: () => void }) {
  /* WHO ROWED LAST, AND HOW MANY ARE ROWING (owner, 2026-11-30: "let's add
   * one of those stats for the last person that rowed. And also the number
   * of people that are rowing"): ROWING NOW is everyone on a monitor this
   * minute (api/row100k/app/live/now, the feed's ROWING NOW strip). A CARD OF
   * ITS OWN (owner, 2026-12-01: "One of these stats pages I think can be
   * current number of rowers, like how many people are rowing right now ...
   * If there isn't any, we don't include it"): after the month's, only while
   * anybody is. */
  const rowingNow = useLiveNow(true).length;
  const [turn, setTurn] = useState(0);
  const [at, setAt] = useState<string | null>(null);
  const [allTime, setAllTime] = useState<number | null>(null);
  const [m2d, setM2d] = useState<M2dView | null>(null);
  useEffect(() => {
    api<{ meters: number }>("/api/row100k/app/total").then((r) => setAllTime(r.meters), () => null);
    api<M2dView>(M2D_PATH).then((v) => setM2d(v.window.started && !v.window.over ? v : null), () => null);
  }, []);
  const climbing = useClimbing(allTime, c.monthKey, c.monthMeters);
  /* RACE DAY 2, ONE MORE PAGE OF THESE (owner, 2026-12-11: "remove the separate Race Day callout
   * above the search highlights ... make Race Day one more page inside the search highlights").
   * Black, the sign-up's own look, the gym under the words; OPT IN opens the sign-up. Second, after
   * the month, while sign-up is open or the rower is in. */
  const rs = race.s;
  const raceOn = !!rs && (rs.open || rs.mine.length > 0);
  const raceIn = !!rs && rs.mine.length > 0;
  const [signup, setSignup] = useState(false);
  /* ROW Dev: someone already in opens the one race day page (owner, 2026-12-15: "the search page
     should link to the same one page"); the store app keeps the sign-up's entry page. */
  const onePage = devFor(useSession().me) && raceIn;
  const [board, setBoard] = useState(false);
  const left = daysLeftIn(c.monthKey);
  const figures: Figure[] = [
    { key: "month", eyebrow: `${c.month.toUpperCase()}${left !== null ? ` · ${left} ${left === 1 ? "DAY" : "DAYS"} LEFT` : ""}`, big: fmtInt(c.monthMeters), unit: "meters", stats: [[c.todayRowers, "ROWERS TODAY"], [c.todayMeters, "METERS TODAY"]] },
    ...(raceOn && rs ? [{ key: "race", eyebrow: rs.race.when.toUpperCase(), big: "RACE DAY 2", unit: `${rs.race.hours} · ${rs.race.meters.toLocaleString("en-US")} m`, stats: [] as [number | string, string][] }] : []),
    ...(rowingNow > 0 ? [{ key: "now", eyebrow: "ROWING NOW", big: fmtInt(rowingNow), unit: rowingNow === 1 ? "rower" : "rowers", stats: [] as [number | string, string][] }] : []),
    /* THE LAST ROW, A CARD OF ITS OWN (owner, 2026-12-01, a screenshot of the
     * month's card with the last row under its stats: "puts the total meters
     * rowed for the month and also the last row ... on 2 different cards"). */
    /* A LITTLE MORE THAN THE METERS (owner, 2026-12-01: "we can include
     * things like their pace here. We can give a little more than just the
     * meters"): the pace a 500 and the time under the meters, where the row
     * has them. */
    ...(latest
      ? [
          {
            key: "last",
            eyebrow: `LAST ROW · ${ago(latest.absIso).toUpperCase()}`,
            big: fmtInt(latest.meters),
            unit: `meters · ${latest.name.split(" ")[0]}`,
            stats: [...(latest.splitStr && latest.seconds > 0 ? [[wholeSplit(latest.splitStr), "/500M"]] : []), ...(latest.seconds > 0 ? [[fmtClock(latest.seconds, false), "TIME"]] : [])] as [number | string, string][],
          },
        ]
      : []),
    /* THE LEADING 0, FADED (owner, 2026-12-01: "when we're showing the
     * all-time meters, let's put that 0 in the front. Let's fade it"): one
     * place more than the total, as the splash counts it (splash.tsx Zeroed). */
    ...(allTime && climbing ? [{ key: "all", eyebrow: "ALL TIME", big: zeroed(climbing, climbing), unit: "meters", stats: [] as [number | string, string][], zeroed: climbing }] : []),
    ...(m2d ? [{ key: "m2d", eyebrow: `M2D · DAY ${m2d.window.day} OF ${m2d.window.days}`, big: usd(totalOf(m2d)), unit: "raised for Las Vegas charities", stats: [[m2d.totals.rowers, "ROWERS"], [m2d.totals.meters, "METERS"]] as [number | string, string][] }] : []),
  ];
  const i = Math.max(0, figures.findIndex((x) => x.key === at));
  const f = figures[i];
  const go = (by: 1 | -1) => {
    setAt(figures[(i + by + figures.length) % figures.length].key);
    setTurn((t) => t + by);
  };
  const pic = MONTH_PICS[(((dayIndex() + turn) % MONTH_PICS.length) + MONTH_PICS.length) % MONTH_PICS.length];
  /* THE LAST ROW OPENS (owner, 2026-12-01: "if I click on the last row one,
   * I feel like I should be able to click to that person's row or that
   * person's page"): on that card the words at the foot are a button over
   * the halves, opening the row (the rower, should there be no row); the
   * photo above them still turns left and right. */
  /* A BUTTON, NOT THE FOOT OF THE CARD (owner, 2026-12-01: "if I just click anywhere on the
   * bottom part of this photo, I get taken to the row ... maybe it's like a literal ... take me
   * to it button"): the pill alone opens; everywhere else on the card still turns left and right.
   * The M2D card has one too, to the M2D page ("the M2D search page should also have a link"). */
  const open: { label: string; a11y: string; go: () => void } | null =
    f.key === "last" && latest
      ? { label: "OPEN ROW ›", a11y: `Open ${latest.name}'s last row`, go: () => (latest.entryId ? onRow(latest.entryId) : onRower(latest.rowerNumber)) }
      : f.key === "m2d" && onM2d
        ? { label: "OPEN M2D ›", a11y: "Open M2D", go: onM2d }
        : f.key === "race"
          ? { label: raceIn ? "YOUR ENTRY ›" : "OPT IN ›", a11y: raceIn ? "See your race day entry" : "Race day 2: opt in", go: () => setSignup(true) }
          : null;
  /* The figure fits across the card whatever its length (14,405,966 is ten
     wide): a black digit is about 0.62 of its size across. */
  /* Letters run wider than digits: RACE DAY 2 at about 0.8 of its size each. */
  const bigSize = Math.min(64, Math.floor((w - 40) / (f.big.length * (f.key === "race" ? 0.8 : 0.62))));
  const shadow = { textShadowColor: "rgba(0,0,0,0.5)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 } as const;
  /* THE LAST ROW ACROSS, THE NAME FIRST (owner, 2026-12-01: "we can make this last row more
   * horizontal than vertical ... my name should be a little more present, and then the meters,
   * and then pace"). */
  const lastWords =
    f.key === "last" && latest ? (
      <>
        <Text style={[{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.6, color: "#FFFFFF", textAlign: "center" }, shadow]}>{f.eyebrow}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[{ alignSelf: "stretch", textAlign: "center", fontFamily: F.black, fontSize: 38, lineHeight: 44, color: "#FFFFFF", marginTop: 4 }, shadow]}>
          {latest.name}
        </Text>
        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "flex-end", gap: 22, marginTop: 8 }}>
          {[[fmtInt(latest.meters), "METERS"] as const, ...f.stats.map(([v, l]) => [typeof v === "number" ? fmtInt(v) : v, l === "/500M" ? "PACE /500M" : l] as const)].map(([v, l]) => (
            <View key={l} style={{ alignItems: "center" }}>
              <Text style={[{ fontFamily: F.black, fontSize: 26, color: "#FFFFFF", fontVariant: ["tabular-nums"] }, shadow]}>{v}</Text>
              <Text style={[{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 1, color: "rgba(255,255,255,0.9)" }, shadow]}>{l}</Text>
            </View>
          ))}
        </View>
      </>
    ) : null;
  const words = lastWords ?? (
    <>
      <Text style={[{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.6, color: "#FFFFFF", textAlign: "center" }, shadow]}>{f.eyebrow}</Text>
      <Text accessibilityElementsHidden numberOfLines={1} adjustsFontSizeToFit style={[{ alignSelf: "stretch", textAlign: "center", fontFamily: F.black, fontSize: bigSize, lineHeight: Math.round(bigSize * 1.1), color: "#FFFFFF", fontVariant: ["tabular-nums"], marginTop: 4 }, shadow]}>
        {f.zeroed != null ? <Zeroed n={f.zeroed} total={f.zeroed} color="#FFFFFF" /> : f.big}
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
      {f.key === "race" ? (
        <View style={{ alignItems: "center", marginTop: 16, gap: 8 }}>
          <Image source={{ uri: STRIP_LOGO }} accessibilityLabel="The Strip Barbell" resizeMode="contain" style={{ width: 170, height: 170 * STRIP_RATIO }} />
          <Text style={{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 1.4, color: "rgba(255,255,255,0.7)" }}>INSIDE THE ENGINE ROOM · LAS VEGAS</Text>
        </View>
      ) : null}
    </>
  );
  const foot = { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingBottom: 34, alignItems: "center" } as const;
  return (
    <View style={{ width: w, height: h, backgroundColor: f.key === "race" ? "#000000" : C.pale, overflow: "hidden" }}>
      {board ? (
        <RaceBoard
          onClose={() => setBoard(false)}
          onOptIn={
            raceIn
              ? undefined
              : () => {
                  setBoard(false);
                  setSignup(true);
                }
          }
        />
      ) : null}
      {signup && onePage ? (
        <RaceDayPageModal
          onClose={() => {
            setSignup(false);
            void race.reload();
          }}
        />
      ) : signup ? (
        <RaceDaySignup
          onClose={() => {
            setSignup(false);
            void race.reload();
          }}
        />
      ) : null}
      <Image source={f.key === "race" ? RACE_PIC : pic} resizeMode="cover" accessibilityIgnoresInvertColors style={{ position: "absolute", left: 0, top: 0, width: w, height: h }} />
      {/* RACE DAY OVER A RACE (owner, 2026-12-11: "It should have an image behind it, darkened enough
          that the text stays readable"): the whole photo darkened, since its words sit in the middle. */}
      {f.key === "race" ? <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h, backgroundColor: "rgba(0,0,0,0.62)" }} /> : null}
      {/* A shade only where the words are, at the foot. */}
      <Svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
        <Defs>
          <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.45" stopColor="#000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000" stopOpacity="0.66" />
          </LinearGradient>
        </Defs>
        <SvgRect x="0" y="0" width={w} height={h} fill="url(#shade)" />
      </Svg>
      <View pointerEvents="none" style={[foot, open ? { paddingBottom: 34 + 48 } : null, f.key === "race" ? { top: 0, justifyContent: "center" } : null]}>
        {words}
      </View>
      {/* The two halves, over everything: left the one before, right the next. */}
      <View style={{ position: "absolute", left: 0, top: 0, width: w, height: h, flexDirection: "row" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${f.eyebrow}: ${f.big} ${f.unit}. The figure before.`} onPress={() => go(-1)} style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="The next figure." onPress={() => go(1)} style={{ flex: 1 }} />
      </View>
      {/* The one button, over the halves. */}
      {open ? (
        <View pointerEvents="box-none" style={[foot, { flexDirection: "row", justifyContent: "center", gap: 10 }]}>
          {/* WHO'S RACING beside it on the race day page, once they are in (owner, 2026-12-11: "the
              see who's racing should only happen after you have opted in"). */}
          {f.key === "race" && raceIn ? (
            <Pressable accessibilityRole="link" accessibilityLabel="See who's racing" onPress={() => setBoard(true)} hitSlop={6} style={({ pressed }) => ({ paddingHorizontal: 18, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: "#FFFFFF", opacity: pressed ? 0.7 : 1 })}>
              <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.4, color: "#FFFFFF" }}>{"WHO'S RACING ›"}</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="link" accessibilityLabel={open.a11y} onPress={open.go} hitSlop={6} style={({ pressed }) => ({ paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999, backgroundColor: "#FFFFFF", opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 1.4, color: "#000000" }}>{open.label}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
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

/* The cards in one frame, crossfading every few seconds (one card today: the
 * month's, whose figures turn under the finger). */
function Hero({ data, width, race, onRow, onRower, onM2d }: { data: ExploreData; width: number; race: Race; onRow: (id: string) => void; onRower: (n: number) => void; onM2d?: () => void }) {
  const cards: ReactElement[] = [];
  /* THE MONTH IN NUMBERS ALONE (owner, 2026-11-29: "let's just do the stats
   * page on the search and not the blown up profile"): the last row's card
   * is kept below, unused, should he want it back. */
  void LatestCard;
  const tallH = Math.min(640, Math.round(width * 1.25));
  cards.push(<CommunityCard key="community" c={data.community} w={width} h={tallH} latest={data.latest} race={race} onRow={onRow} onRower={onRower} onM2d={onM2d} />);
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
      {/* No dots (owner, 2026-12-01: "I don't think I want the dots there at the bottom"). */}
      <Animated.View style={{ width, height: tallH, opacity: fade }}>{cards[shown]}</Animated.View>
    </View>
  );
}

/* ---- the page ------------------------------------------------------- */

export function ExploreView({ onRower, onRow, onScrollDir, onM2d }: { onRower: (n: number) => void; onRow: (id: string) => void; onScrollDir?: (down: boolean) => void; onM2d?: () => void }) {
  const dir = useScrollDir(onScrollDir);
  const { me } = useSession();
  /* A ROW HELD, AS ON THE PROFILE (owner, 2026-12-01: "if I hold on that
   * search page ... those suggested rows ... the same thing should happen
   * when I hold it down on my profile, which it like brings it up, shows me
   * the distance, pace, stuff like that"): the profile grid's LiftMenu
   * (Feed.tsx RowGrid, lift.tsx), lifted off the square at once with the
   * tile's photo; the row's figures and its photos are read (the row page's
   * own route, so its page opens from what is in hand) and filled in. A
   * profile-picture tile has no row and is not held. */
  const [held, setHeld] = useState<{ tile: Tile; from?: Rect; row: HeldRow | null } | null>(null);
  const squares = useRef(new Map<string, Spot | null>());
  const lift = (t: Tile) => {
    if (!t.entryId) return;
    const path = `/api/row100k/app/row?id=${t.entryId}`;
    const had = peek<{ row: HeldRow }>(path)?.row ?? null;
    whereOnScreen(squares.current.get(t.key), (r) => setHeld({ tile: t, from: r, row: had }));
    api<{ row: HeldRow }>(path).then(
      (d) => setHeld((h) => (h && h.tile.key === t.key ? { ...h, row: d.row } : h)),
      () => null,
    );
  };
  /* Read again for whoever is signed in: who may be shown is theirs. */
  const { data, error, loading, reload } = useLoad(() => api<ExploreData & { ok: true }>(EXPLORE), [me.me?.rowerNumber], EXPLORE);
  /* RACE DAY 2 is a page of the highlights (CommunityCard), not a callout over them. */
  const race = useRaceDay();
  /* RACES AMONG THE PICTURES, ROW DEV'S (12-17, RaceTiles.tsx): none for anyone else, and the grid below is
     then as it was. */
  const blocks = useHappening();
  const extras = useHappeningExtras(blocks);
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

  const tile = (item: Tile, index: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={item.kind === "row" ? `A row by ${item.name}` : item.name} key={item.key} onPress={() => press(item, index)} delayLongPress={HOLD_MS} onLongPress={item.kind === "row" && item.entryId ? () => lift(item) : undefined} style={{ width: side, height: tall, backgroundColor: C.pale }}>
      <View
        ref={(v) => {
          squares.current.set(item.key, v);
        }}
        collapsable={false}
      >
        <TilePic photo={item.photo} w={side} h={tall} />
      </View>
    </Pressable>
  );
  const all = extra.length ? [...data.tiles, ...extra] : data.tiles;
  /* One line of the grid with races in it: a row of pictures, or a block and the pictures beside it. */
  const line = ({ item: l }: { item: GridLine<Tile> }) => {
    const pics = l.tiles.map(({ t, i }) => tile(t, i));
    if (!l.block) return <View style={{ flexDirection: "row", gap: GAP, marginBottom: GAP }}>{pics}</View>;
    const two = l.block.slots === 4 || l.block.slots === 6;
    const n = l.block.slots === 3 || l.block.slots === 6 ? cols : Math.min(cols, l.block.slots === 1 ? 1 : 2);
    const block = <RaceTile key={l.key} h={l.block} x={l.block.race ? extras[l.block.race.id] : undefined} w={side * n + GAP * (n - 1)} height={two ? tall * 2 + GAP : l.block.slots === 3 ? Math.round(tall * 0.92) : tall} />;
    const beside = n < cols ? <View key="pics" style={{ width: side * (cols - n) + GAP * (cols - n - 1), flexDirection: "row", flexWrap: "wrap", gap: GAP }}>{pics}</View> : null;
    return <View style={{ flexDirection: "row", gap: GAP, marginBottom: GAP }}>{l.left ? [block, beside] : [beside, block]}</View>;
  };
  const head = <Hero data={data} width={width} race={race} onRow={onRow} onRower={onRower} onM2d={onM2d} />;
  return (
    <View style={{ flex: 1 }} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
      {width > 0 && blocks.length ? (
        <FlatList
          data={linesOf(all, blocks, cols)}
          renderItem={line}
          keyExtractor={(l) => l.key}
          onEndReached={() => loadMore()}
          onEndReachedThreshold={1.5}
          key="races"
          {...dir}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 124 }}
          initialNumToRender={4}
          windowSize={7}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={pulled(reload)} tintColor={C.ink} />}
          ListHeaderComponent={head}
        />
      ) : width > 0 ? (
        <FlatList
          data={all}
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
          /* The recent rowers are not here (owner, 2026-12-01): they are the
             list under the field once it is pressed (Social.tsx SearchScreen).
             NO DIM ON A TOUCH (owner, 2026-12-02: "when we are scrolling down and touch a row preview it
             highlights even if we don't intend on clicking on it ... only do that if we are hard
             pressing/opening"): a tile does not fade under a finger; the hold lifts its card, a
             tap opens it. */
          ListHeaderComponent={head}
          renderItem={({ item, index }) => tile(item, index)}
        />
      ) : null}
      {held && held.tile.entryId ? (
        <LiftMenu
          head={{ name: held.row?.name ?? held.tile.name, sub: held.row ? `${held.row.rowedStr} · ${held.row.clockStr}` : undefined, avatar: held.row?.avatar ?? null, num: held.tile.numStr || held.tile.rowerNumber }}
          photo={held.tile.photo}
          photos={held.row && !held.row.masked ? held.row.photos.slice(0, 2) : undefined}
          figures={held.row ? { meters: held.row.metersStr, pace: wholeSplit(held.row.splitStr), time: held.row.durationStr } : { meters: "", pace: "", time: "", loading: true }}
          from={held.from}
          onClose={() => setHeld(null)}
          onOpen={() => onRow(held.tile.entryId as string)}
          items={[{ label: "Share link", icon: <LinkIcon />, wait: true, onPress: () => (held.row ? shareRowLink(held.row) : Promise.resolve()) }]}
        />
      ) : null}
    </View>
  );
}
