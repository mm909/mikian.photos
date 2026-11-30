import { useEffect, useRef, useState, type ReactElement } from "react";
import { Animated, Easing, FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { pulled } from "../buzz";
import { useSession } from "../session";
import { api, type Person, type Photo } from "../api";
import { C, F, daysLeftIn, fmtInt, wholeSplit } from "../theme";
import { Avatar, Thumb, Waiting, useLoad, useScrollDir } from "../ui";
import { gridCols } from "../layout";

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

type Tile = { key: string; kind: "row" | "rower"; entryId: string | null; rowerNumber: number; numStr: string; name: string; photo: Photo; pick: "rank" | "explore" };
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
function CommunityCard({ c }: { c: Community }) {
  const left = daysLeftIn(c.monthKey);
  return (
    <View style={{ flex: 1, backgroundColor: C.ink, paddingHorizontal: 18, paddingVertical: 18, justifyContent: "space-between" }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.6, color: C.paper }}>{c.month.toUpperCase()}</Text>
        {left !== null ? <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.6, color: C.paper, opacity: 0.75 }}>{`${left} ${left === 1 ? "DAY" : "DAYS"} LEFT`}</Text> : null}
      </View>
      <View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: F.black, fontSize: 52, lineHeight: 58, color: C.paper, fontVariant: ["tabular-nums"] }}>
          {fmtInt(c.monthMeters)}
        </Text>
        <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.paper, opacity: 0.75 }}>meters</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 22 }}>
        <View>
          <Text style={{ fontFamily: F.bold, fontSize: 20, color: C.paper, fontVariant: ["tabular-nums"] }}>{fmtInt(c.todayRowers)}</Text>
          <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1, color: C.paper, opacity: 0.75 }}>ROWERS TODAY</Text>
        </View>
        <View>
          <Text style={{ fontFamily: F.bold, fontSize: 20, color: C.paper, fontVariant: ["tabular-nums"] }}>{fmtInt(c.todayMeters)}</Text>
          <Text style={{ fontFamily: F.mono, fontSize: 10, letterSpacing: 1, color: C.paper, opacity: 0.75 }}>METERS TODAY</Text>
        </View>
      </View>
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
  cards.push(<CommunityCard key="community" c={data.community} />);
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
      <Animated.View style={{ width, height: Math.round(width * 0.8), opacity: fade }}>{cards[shown]}</Animated.View>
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
   * columns, its squares stay about a phone's. */
  const cols = gridCols(width);
  const side = width > 0 ? (width - GAP * (cols - 1)) / cols : 0;
  const press = (t: Tile, i: number) => {
    tell({ tapped: t.key, at: i });
    if (t.kind === "row" && t.entryId) onRow(t.entryId);
    else onRower(t.rowerNumber);
  };

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
      {width > 0 ? (
        <FlatList
          data={data.tiles}
          keyExtractor={(t) => t.key}
          key={cols}
          numColumns={cols}
          {...dir}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          columnWrapperStyle={{ gap: GAP, marginBottom: GAP }}
          contentContainerStyle={{ paddingBottom: 124 }}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={pulled(reload)} tintColor={C.ink} />}
          ListHeaderComponent={
            <View>
              {recent.length ? (
                /* The rowers lately opened from here, as faces in a line. */
                <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 14 }}>
                  <View style={{ flex: 1, flexDirection: "row", gap: 12, overflow: "hidden" }}>
                    {recent.slice(0, 6).map((p) => (
                      <Pressable key={p.rowerNumber} accessibilityRole="link" accessibilityLabel={`${p.name}, rower ${p.numStr}`} onPress={() => onRecent(p)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                        <Avatar uri={p.avatar} name={p.name} num={p.numStr} size={44} />
                      </Pressable>
                    ))}
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel="Clear the recent rowers" onPress={onForget} hitSlop={10}>
                    <Text style={{ fontFamily: F.monoBold, fontSize: 14, color: C.gray }}>✕</Text>
                  </Pressable>
                </View>
              ) : null}
              <Hero data={data} width={width} onRow={onRow} onRower={onRower} />
            </View>
          }
          renderItem={({ item, index }) => (
            <Pressable accessibilityRole="button" accessibilityLabel={item.kind === "row" ? `A row by ${item.name}` : item.name} onPress={() => press(item, index)} style={({ pressed }) => ({ width: side, height: side, backgroundColor: C.pale, opacity: pressed ? 0.7 : 1 })}>
              <Thumb photo={item.photo} style={{ width: side, height: side }} />
            </Pressable>
          )}
        />
      ) : null}
    </View>
  );
}
