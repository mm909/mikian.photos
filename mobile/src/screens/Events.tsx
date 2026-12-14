import { Pressable, ScrollView, Text, View } from "react-native";
import { api, peek, type BoardData } from "../api";
import { useSession } from "../session";
import { useUnder } from "../bleed";
import { C, F, fmtInt } from "../theme";
import { useLoad } from "../ui";
import { monthMark, useBoardMonth } from "./Board";
import { M2D_PATH, type M2dView } from "./M2D";
import { useRaceDay } from "./RaceDay";
import { RD1_PATH, type Rd1Board } from "./RaceDay1";

/* THE EVENTS TAB, OPT IN (owner, 2026-12-12: "cards for each of these events that have like a
 * summary of where they're at and how far ... I am in them"; then, 2026-12-13, reading the PDF:
 * "What if we just have the four things we need to get across? We have the month 100K, we have the
 * M2D, we have race day, and then we have past events"; "1226 without the slash"; "we don't need to
 * show how much there is to go, just your progress"; "I don't think we need to show days left";
 * "this white on black is meant for that race day"; "we don't need to see the future events for
 * the 100Ks"; "we don't want like multiple opt-in buttons ... Specifically race day does"). The
 * four, in this order:
 *
 *   THIS MONTH'S 100K   the rower's meters and a bar; everyone's meters and rowers in one line.
 *   M2D                 while it runs: the rower's meters and dollars; everyone's raised.
 *   RACE DAY            the next one, white on black: in, or sign up.
 *   PAST EVENTS         one line, its own page: every month done, race day 1, M2D once over.
 *
 * IN DEVELOPMENT: the owner's dev app (App.tsx, devFor). */

export type EventKey = { kind: "rd2" } | { kind: "rd1" } | { kind: "m2d" } | { kind: "month"; key: string } | { kind: "past" };
type Card = { key: EventKey; when: string; live: boolean; title: string; mine: string; bar?: number; all: string };

const mono = (size: number, color = C.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
const clock = (s: number) => {
  const v = Math.round(s * 10) / 10;
  const m = Math.floor(v / 60);
  return `${m}:${(v - m * 60).toFixed(1).padStart(4, "0")}`;
};
const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const money = (d: number) => `$${d.toFixed(2)}`;
/* "1226", the month and the year, no slash (owner, 2026-12-13). */
export const monthName = (key: string) => monthMark(key).replace("/", "");

/* Everything the four cards and the past page read, read once. */
function useEvents() {
  const { me } = useSession();
  const mine = me.me?.rowerNumber ?? null;
  const { s: rd2 } = useRaceDay();
  const rd1 = useLoad(() => api<{ ok: boolean; board: Rd1Board }>(RD1_PATH), [], RD1_PATH);
  const m2d = useLoad(() => api<M2dView>(M2D_PATH), [mine], M2D_PATH);
  const { months } = useBoardMonth();
  const keys = months.map((m) => m.key);
  /* WHAT WAS READ IS SHOWN AT ONCE (owner, 2026-12-13: "we just loaded them like 3 seconds ago ...
     we don't need to reload those"): each month's board as the app last had it, and a month that
     is over is never read twice. */
  const boardPath = (k: string) => `/api/row100k/app/board?m=${k}`;
  const live = keys[keys.length - 1];
  const kept = keys.map((k) => peek<BoardData>(boardPath(k)));
  const boards = useLoad(() => Promise.all(keys.map((k, i) => (k !== live && kept[i] ? Promise.resolve(kept[i]) : api<BoardData>(boardPath(k)).catch(() => kept[i])))), [keys.join(","), mine], `events-boards-${keys.join(",")}-${mine}`);
  const boardsNow = boards.data ?? kept;

  const month = (k: string, isLive: boolean): Card => {
    const b = boardsNow[keys.indexOf(k)] ?? null;
    const meters = b?.me?.meters ?? 0;
    return {
      key: { kind: "month", key: k },
      when: months.find((m) => m.key === k)?.name ?? "",
      live: isLive,
      title: `${monthName(k)} · 100K`,
      mine: b?.me ? `You: ${fmtInt(meters)} m${meters >= 100_000 ? " · 100K done" : ""}` : "",
      bar: b?.me ? Math.min(1, meters / 100_000) : undefined,
      all: b ? `${b.meters ? `${fmtInt(b.meters)} m · ` : ""}${b.rows.length} rowers` : "",
    };
  };

  const v = m2d.data;
  const m2dCard: Card | null = v?.window
    ? {
        key: { kind: "m2d" },
        when: `${v.window.first} – ${v.window.last}`,
        live: v.window.started && !v.window.over,
        title: "Meters to dollars",
        mine: v.me ? `You: ${fmtInt(v.me.meters)} m · ${money(v.me.dollars)}` : "",
        all: `${money(v.totals.total ?? v.totals.raised)} raised · ${v.totals.rowers} rowers`,
      }
    : null;

  let rd2Card: Card | null = null;
  if (rd2) {
    const entry = rd2.mine[0];
    rd2Card = { key: { kind: "rd2" }, when: rd2.race.when, live: false, title: "Race day 2", mine: entry ? `You're in · wave ${entry.wave} · ${entry.time}` : rd2.open ? "Sign up ›" : "Sign-up closed", all: `${rd2.race.venue} · ${fmtInt(rd2.race.meters)} m` };
  }
  let rd1Card: Card | null = null;
  const b1 = rd1.data?.board;
  if (b1) {
    const done = b1.racers.filter((r) => r.status === "finished" && r.seconds !== null).sort((a, b) => (a.seconds ?? 0) - (b.seconds ?? 0));
    const meR = mine !== null ? done.find((r) => r.rowerNumber === mine) : undefined;
    rd1Card = { key: { kind: "rd1" }, when: "Sep 27", live: false, title: "Race day 1", mine: meR?.seconds ? `You: ${clock(meR.seconds)} · ${nth(done.indexOf(meR) + 1)} of ${done.length}` : "", all: `${done.length} rowers · 5,000 m` };
  }
  /* Newest first; race day 1 (Sep 27) sits between October and September. */
  const past: Card[] = [...months].reverse().filter((m) => m.key !== live).map((m) => month(m.key, false));
  if (rd1Card) {
    const at = past.findIndex((c) => c.key.kind === "month" && c.key.key < "2026-10");
    past.splice(at < 0 ? past.length : at, 0, rd1Card);
  }
  if (m2dCard && v?.window.over) past.unshift(m2dCard);
  return { now: live ? month(live, true) : null, m2d: m2dCard && !v?.window.over ? m2dCard : null, race: rd2Card, past };
}

export function EventsScreen({ onOpen, onScrollDir }: { onOpen: (e: EventKey) => void; onScrollDir?: (down: boolean) => void }) {
  const { style: underStyle, ...under } = useUnder();
  const e = useEvents();
  const cards = [e.now, e.m2d, e.race].filter((c): c is Card => !!c);
  return (
    <ScrollView {...under} style={[{ flex: 1, backgroundColor: C.paper }, underStyle]} contentContainerStyle={{ padding: 20, paddingBottom: 140 }} scrollEventThrottle={64} onScroll={(ev) => onScrollDir?.(ev.nativeEvent.contentOffset.y > 40)}>
      {cards.map((c) => (
        <EventCard key={JSON.stringify(c.key)} c={c} onPress={() => onOpen(c.key)} />
      ))}
      <Pressable accessibilityRole="button" onPress={() => onOpen({ kind: "past" })} style={({ pressed }) => ({ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 18, paddingHorizontal: 4, marginTop: 6, borderTopWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 18, color: C.ink, textTransform: "uppercase" }}>Past events</Text>
        <Text style={{ fontFamily: F.bold, fontSize: 20, color: C.gray }}>›</Text>
      </Pressable>
    </ScrollView>
  );
}

/* PAST EVENTS, its own page (owner, 2026-12-13: "past is its own page"): newest first, one line
   each, everyone's figure under the name and the rower's own on the right. */
export function PastEvents({ onOpen, onScrollDir }: { onOpen: (e: EventKey) => void; onScrollDir?: (down: boolean) => void }) {
  const { style: underStyle, ...under } = useUnder();
  const { past } = useEvents();
  return (
    <ScrollView {...under} style={[{ flex: 1, backgroundColor: C.paper }, underStyle]} contentContainerStyle={{ padding: 20, paddingBottom: 140 }} scrollEventThrottle={64} onScroll={(ev) => onScrollDir?.(ev.nativeEvent.contentOffset.y > 40)}>
      {past.map((c) => (
        <Pressable key={JSON.stringify(c.key)} accessibilityRole="button" onPress={() => onOpen(c.key)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontFamily: F.black, fontSize: 18, color: C.ink, textTransform: "uppercase" }}>{c.title}</Text>
            <Text numberOfLines={1} style={[mono(10), { marginTop: 3 }]}>{c.all}</Text>
          </View>
          {c.mine ? <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 14, color: C.ink, maxWidth: "45%" }}>{c.mine.replace(/^You: /, "")}</Text> : null}
          <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.gray, marginLeft: 8 }}>›</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function EventCard({ c, onPress }: { c: Card; onPress: () => void }) {
  const dark = c.key.kind === "rd2" || c.key.kind === "rd1";
  const ink = dark ? "#F5F5F5" : C.ink;
  const gray = dark ? "#8C8C8C" : C.gray;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ marginBottom: 10, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: dark ? "#000" : C.line, backgroundColor: dark ? "#000" : C.paper, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={mono(10, gray)}>{c.when}</Text>
        {c.live ? <Text style={mono(10, C.accent)}>Live</Text> : null}
      </View>
      <Text style={{ fontFamily: F.black, fontSize: 24, lineHeight: 26, color: ink, textTransform: "uppercase", marginTop: 6 }}>{c.title}</Text>
      {c.mine ? <Text style={{ fontFamily: F.bold, fontSize: 16, color: ink, marginTop: 8 }}>{c.mine}</Text> : null}
      {c.bar !== undefined ? (
        <View style={{ height: 6, borderRadius: 3, backgroundColor: dark ? "#262626" : C.pale, marginTop: 8, overflow: "hidden" }}>
          <View style={{ width: `${Math.round(c.bar * 100)}%`, height: 6, backgroundColor: c.bar >= 1 ? C.accent : ink }} />
        </View>
      ) : null}
      {c.all ? <Text numberOfLines={1} adjustsFontSizeToFit style={[mono(10, gray), { marginTop: 8 }]}>{c.all}</Text> : null}
    </Pressable>
  );
}
