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

/* THE EVENTS TAB (owner, 2026-12-12: "when I go to this initial events page, we need to see cards
 * for each of these events that have like a summary of where they're at and how far ... I am in
 * them ... vertically stacked ... all of them like on this one page ... then I can click on the one
 * that I care about ... the 100Ks ... the meters to dollars, and also the both race days ... spell
 * out race day instead of RD2 ... These are series ... consider how we group these up"). In place
 * of the middle tab's month menu. IN DEVELOPMENT: the owner's dev app (App.tsx, devFor).
 *
 *   A SERIES is a head and its cards, newest first: RACE DAY (2, then 1), M2D (the Concept2
 *   Holiday Challenge, in dollars), 100K A MONTH (each month's board). The series with something
 *   on now goes first, then the one with something next, then the rest.
 *   A CARD: when and its state (LIVE, NEXT, DONE), the name, the rower's own line (meters toward
 *   the 100K, dollars raised, their place or entry), and everyone's in one line under it. */

export type EventKey = { kind: "rd2" } | { kind: "rd1" } | { kind: "m2d" } | { kind: "month"; key: string };
type State = "live" | "next" | "done";
type Card = { key: EventKey; when: string; state: State; title: string; mine: string; bar?: number; all: string };

const mono = (size: number, color = C.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
const STATE_WORD: Record<State, string> = { live: "Live", next: "Next", done: "Done" };
const clock = (s: number) => {
  const v = Math.round(s * 10) / 10;
  const m = Math.floor(v / 60);
  return `${m}:${(v - m * 60).toFixed(1).padStart(4, "0")}`;
};
const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const money = (d: number) => `$${fmtInt(d)}`;

export function EventsScreen({ onOpen, onScrollDir }: { onOpen: (e: EventKey) => void; onScrollDir?: (down: boolean) => void }) {
  const { me } = useSession();
  const { style: underStyle, ...under } = useUnder();
  const mine = me.me?.rowerNumber ?? null;
  const { s: rd2 } = useRaceDay();
  const rd1 = useLoad(() => api<{ ok: boolean; board: Rd1Board }>(RD1_PATH), [], RD1_PATH);
  const m2d = useLoad(() => api<M2dView>(M2D_PATH), [mine], M2D_PATH);
  const { months } = useBoardMonth();
  const keys = months.map((m) => m.key);
  /* WHAT WAS READ IS SHOWN AT ONCE (owner, 2026-12-13: "we just loaded them like 3 seconds ago ...
     the totals for Rowvember, October, and Rowtember ... we don't need to reload those"): each
     month's board as the app last had it, and a month that is over is never read twice. */
  const boardPath = (k: string) => `/api/row100k/app/board?m=${k}`;
  const live = keys[keys.length - 1];
  const kept = keys.map((k) => peek<BoardData>(boardPath(k)));
  const boards = useLoad(() => Promise.all(keys.map((k, i) => (k !== live && kept[i] ? Promise.resolve(kept[i]) : api<BoardData>(boardPath(k)).catch(() => kept[i])))), [keys.join(","), mine], `events-boards-${keys.join(",")}-${mine}`);
  const boardsNow = boards.data ?? kept;

  /* RACE DAY. */
  const race: Card[] = [];
  if (rd2) {
    const entry = rd2.mine[0];
    const left = (["single", "double"] as const).map((f) => Math.max(0, rd2.kinds[f].places - rd2.kinds[f].taken)).reduce((a, b) => a + b, 0);
    race.push({
      key: { kind: "rd2" },
      when: rd2.race.when,
      state: "next",
      title: "Race day 2",
      mine: entry ? `You're in · wave ${entry.wave} · ${entry.time}` : rd2.open ? "You're not in yet" : "Sign-up closed",
      all: `${rd2.race.venue} · ${fmtInt(rd2.race.meters)} m · ${left} places left`,
    });
  }
  const b1 = rd1.data?.board;
  if (b1) {
    const done = b1.racers.filter((r) => r.status === "finished" && r.seconds !== null).sort((a, b) => (a.seconds ?? 0) - (b.seconds ?? 0));
    const meR = mine !== null ? done.find((r) => r.rowerNumber === mine) : undefined;
    const fast = done[0];
    race.push({
      key: { kind: "rd1" },
      when: "Sep 27",
      state: "done",
      title: "Race day 1",
      mine: meR?.seconds ? `You rowed ${clock(meR.seconds)} · ${nth(done.indexOf(meR) + 1)} of ${done.length}` : "You didn't race",
      all: fast?.seconds ? `${done.length} rowed · fastest ${fast.name} ${clock(fast.seconds)}` : `${done.length} rowed`,
    });
  }

  /* M2D. */
  const m: Card[] = [];
  const v = m2d.data;
  if (v?.window) {
    const w = v.window;
    m.push({
      key: { kind: "m2d" },
      when: `${w.first} – ${w.last}`,
      state: w.over ? "done" : w.started ? "live" : "next",
      title: "Meters to dollars",
      mine: v.me ? `You: ${fmtInt(v.me.meters)} m · ${money(v.me.dollars)}` : "You're not in yet",
      all: `${money(v.totals.total ?? v.totals.raised)} raised · ${v.totals.rowers} rowers${w.over ? "" : ` · day ${w.day} of ${w.days}`}`,
    });
  }

  /* 100K A MONTH, newest first. */
  const hundred: Card[] = [];
  [...months].reverse().forEach((mo) => {
    const b = boardsNow[keys.indexOf(mo.key)] ?? null;
    const isLive = mo.key === live;
    const meters = b?.me?.meters ?? 0;
    hundred.push({
      key: { kind: "month", key: mo.key },
      /* Named by the month and year alone (owner, 2026-12-13: "naming as just the ... 2-digit
         date, 2-digit year"). */
      when: mo.name,
      state: isLive ? "live" : "done",
      title: `${monthMark(mo.key)} · 100K`,
      mine: b ? (b.me ? `You: ${fmtInt(meters)} m${meters >= 100_000 ? " · 100K done" : ` · ${fmtInt(100_000 - meters)} to go`}` : "You're not on this one") : "",
      bar: b?.me ? Math.min(1, meters / 100_000) : undefined,
      all: b ? `${b.meters ? `${fmtInt(b.meters)} m · ` : ""}${b.rows.length} rowers${isLive ? ` · day ${b.month.day} of ${b.month.days}` : ""}` : "",
    });
  });

  const rank = (cs: Card[]) => (cs.some((c) => c.state === "live") ? 0 : cs.some((c) => c.state === "next") ? 1 : 2);
  const series = [
    { head: "Race day", cards: race },
    { head: "M2D · Concept2 Holiday Challenge", cards: m },
    { head: "100K a month", cards: hundred },
  ]
    .filter((x) => x.cards.length)
    .sort((a, b) => rank(a.cards) - rank(b.cards));

  return (
    <ScrollView
      {...under}
      style={[{ flex: 1, backgroundColor: C.paper }, underStyle]}
      contentContainerStyle={{ padding: 20, paddingBottom: 140 }}
      scrollEventThrottle={64}
      onScroll={(e) => {
        const y = e.nativeEvent.contentOffset.y;
        onScrollDir?.(y > 40);
      }}
    >
      {series.map((x) => (
        <View key={x.head} style={{ marginBottom: 18 }}>
          <Text style={[mono(11), { marginBottom: 8 }]}>{x.head}</Text>
          {x.cards.map((c) => (
            <EventCard key={JSON.stringify(c.key)} c={c} onPress={() => onOpen(c.key)} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function EventCard({ c, onPress }: { c: Card; onPress: () => void }) {
  const dark = c.key.kind === "rd2" || c.key.kind === "rd1";
  const ink = dark ? "#F5F5F5" : C.ink;
  const gray = dark ? "#8C8C8C" : C.gray;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ marginBottom: 10, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: dark ? "#000" : C.line, backgroundColor: dark ? "#000" : C.paper, opacity: pressed ? 0.8 : c.state === "done" ? 0.92 : 1 })}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={mono(10, gray)}>{c.when}</Text>
        <Text style={mono(10, c.state === "live" ? C.accent : c.state === "next" ? ink : gray)}>{STATE_WORD[c.state]}</Text>
      </View>
      <Text style={{ fontFamily: F.black, fontSize: 24, lineHeight: 26, color: ink, textTransform: "uppercase", marginTop: 6 }}>{c.title}</Text>
      {c.mine ? <Text style={{ fontFamily: F.bold, fontSize: 16, color: ink, marginTop: 8 }}>{c.mine}</Text> : null}
      {c.bar !== undefined ? (
        <View style={{ height: 6, borderRadius: 3, backgroundColor: dark ? "#262626" : C.pale, marginTop: 8, overflow: "hidden" }}>
          <View style={{ width: `${Math.round(c.bar * 100)}%`, height: 6, backgroundColor: c.bar >= 1 ? C.accent : ink }} />
        </View>
      ) : null}
      {c.all ? <Text style={[mono(10, gray), { marginTop: 8 }]}>{c.all}</Text> : null}
    </Pressable>
  );
}
