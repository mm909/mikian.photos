import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { api, peek, type BoardData } from "../api";
import { useSession } from "../session";
import { useUnder } from "../bleed";
import { C, F, fmtInt } from "../theme";
import { useLoad } from "../ui";
import { monthMark, useBoardMonth } from "./Board";
import { LOBBIES_PATH, type LobbyList } from "./Lobbies";
import { M2D_PATH, type M2dView } from "./M2D";
import { useRaceDay } from "./RaceDay";
import { RD1_PATH, type Rd1Board } from "./RaceDay1";

/* THE EVENTS TAB, OPT IN (owner, 2026-12-12: "cards for each of these events that have like a
 * summary of where they're at and how far ... I am in them"; 2026-12-13: "What if we just have the
 * four things we need to get across? We have the month 100K, we have the M2D, we have race day, and
 * then we have past events"; "1226 without the slash"; "just your progress"; "this white on black is
 * meant for that race day").
 *
 * 2026-12-14, reading the PDF: "I don't like labeling the 100K here. I like just calling it with the
 * number. The like 1026, 1126, 0926 ... And I don't like labeling 1st of 26 on this page. I also
 * don't like saying like 100K done." A month is its number, and a past race carries the rower's time
 * and no place. "We don't need to have the buttons that say opt-in or spectate on this page. We just
 * need them to have the info for what's happening, and then they can click into it ... there isn't
 * really an option to spectate. You just start by looking at it"; "there's too many buttons here ...
 * because this is going to be a list." So the races here are info only; the race's own page
 * (EventRace.tsx) is the watching, and carries the one action, OPT IN.
 *
 * FOUR LAYOUTS, picked under Settings › Developer › Events layout (owner, 2026-12-14: "I think we
 * need more layouts here ... Maybe on this page could also live current races that are about to
 * happen ... say there's a race that's going to happen in 30 minutes"). He picks one from the PDF;
 * the others go.
 *
 *   1 CARDS     this month, M2D, race day, then the races, then past events (the 12-13 page, fixed).
 *   2 SOON      a strip of what is live and what starts in the next half hour, then the rest.
 *   3 UP NEXT   the one thing on next, big; everything else as a list by when it is.
 *   4 TIMELINE  now at the top, then today, this month, next month, down one line.
 *
 * IN DEVELOPMENT: the owner's dev app (App.tsx, devFor). */

export type EventKey = { kind: "rd2" } | { kind: "rd1" } | { kind: "m2d" } | { kind: "month"; key: string } | { kind: "past" } | { kind: "race"; id: string };
type Card = { key: EventKey; when: string; live: boolean; title: string; mine: string; bar?: number; all: string; ends?: number };
export type Race = LobbyList["open"][number];

const D = { paper: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", line: "#262626", card: "#0d0d0d" };
const mono = (size: number, color = C.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
const clock = (s: number) => {
  const v = Math.round(s * 10) / 10;
  const m = Math.floor(v / 60);
  return `${m}:${(v - m * 60).toFixed(1).padStart(4, "0")}`;
};
const money = (d: number) => `$${d.toFixed(2)}`;
/* "1226", the month and the year, no slash (owner, 2026-12-13). */
export const monthName = (key: string) => monthMark(key).replace("/", "");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/* "2026-12-24" -> "Dec 24". */
const shortDay = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${MON[Number(m[2]) - 1]} ${Number(m[3])}` : iso;
};
const endOfDay = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59).getTime() : 0;
};
const monthEnd = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0, 23, 59).getTime();
};

/* RACES: when, in the fewest words. */
export const hhmm = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
export const dayOf = (ms: number) => (sameDay(ms, Date.now()) ? "Today" : sameDay(ms, Date.now() + 86_400_000) ? "Tomorrow" : new Date(ms).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }));
export const distOf = (m: number) => (m % 1000 === 0 ? `${m / 1000}K` : `${m} m`);
const SOON_MS = 30 * 60_000;
/* A race is live from its gun until the site says it is done (lobbies.ts OPEN_AFTER_MS). */
export const raceLive = (r: Race, now = Date.now()) => r.state !== "done" && now >= r.startsAt;
const raceSoon = (r: Race, now = Date.now()) => !raceLive(r, now) && r.startsAt - now <= SOON_MS;
const minsTo = (ms: number) => Math.max(1, Math.ceil((ms - Date.now()) / 60_000));
const minsIn = (ms: number) => Math.max(0, Math.floor((Date.now() - ms) / 60_000));
export const raceWhen = (r: Race) => (raceLive(r) ? `Live · ${minsIn(r.startsAt)} min in` : raceSoon(r) ? `In ${minsTo(r.startsAt)} min · ${hhmm(r.startsAt)}` : `${dayOf(r.startsAt)} · ${hhmm(r.startsAt)}`);
const raceAbout = (r: Race) => `${distOf(r.meters)} · ${r.joined.length} in${r.mine === "host" || r.mine === "joined" ? " · you're in" : ""}`;

/* THE LAYOUT, kept on the phone; Settings › Developer › Events layout. */
export type EventsLayout = 1 | 2 | 3 | 4;
export const EVENTS_LAYOUTS: { n: EventsLayout; name: string }[] = [
  { n: 1, name: "Cards" },
  { n: 2, name: "Soon" },
  { n: 3, name: "Up next" },
  { n: 4, name: "Timeline" },
];
const LAYOUT_KEY = "row.events.layout";
let layoutNow: EventsLayout = 1;
let layoutRead = false;
const layoutSubs = new Set<(n: EventsLayout) => void>();
export function setEventsLayout(n: EventsLayout): void {
  layoutNow = n;
  layoutSubs.forEach((f) => f(n));
  void AsyncStorage.setItem(LAYOUT_KEY, String(n)).catch(() => null);
}
export function useEventsLayout(): EventsLayout {
  const [n, setN] = useState(layoutNow);
  useEffect(() => {
    layoutSubs.add(setN);
    if (!layoutRead) {
      layoutRead = true;
      void AsyncStorage.getItem(LAYOUT_KEY)
        .then((v) => {
          const k = Number(v);
          if (k >= 1 && k <= 4) setEventsLayout(k as EventsLayout);
        })
        .catch(() => null);
    }
    return () => {
      layoutSubs.delete(setN);
    };
  }, []);
  return n;
}
/* The picker, on Settings › Developer. */
export function EventsLayoutPicker() {
  const n = useEventsLayout();
  return (
    <View style={{ marginTop: 12 }}>
      <View style={{ flexDirection: "row", borderRadius: 12, borderWidth: 1, borderColor: C.ink, overflow: "hidden" }}>
        {EVENTS_LAYOUTS.map((o, i) => (
          <Pressable key={o.n} accessibilityRole="button" accessibilityState={{ selected: o.n === n }} onPress={() => setEventsLayout(o.n)} style={{ flex: 1, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: o.n === n ? C.ink : "transparent", borderLeftWidth: i ? 1 : 0, borderColor: C.ink }}>
            <Text style={mono(10, o.n === n ? C.paper : C.ink)}>{`${o.n} ${o.name}`}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* Everything the cards and the past page read, read once. */
function useEvents() {
  const { me } = useSession();
  const mine = me.me?.rowerNumber ?? null;
  const { s: rd2 } = useRaceDay();
  const rd1 = useLoad(() => api<{ ok: boolean; board: Rd1Board }>(RD1_PATH), [], RD1_PATH);
  const m2d = useLoad(() => api<M2dView>(M2D_PATH), [mine], M2D_PATH);
  const lobbies = useLoad(() => api<LobbyList>(LOBBIES_PATH), [mine], LOBBIES_PATH);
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
  /* The races' clocks move: a minute's tick, and a fresh read every half minute. */
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => {
      tick((n) => n + 1);
      void lobbies.reload();
    }, 30_000);
    return () => clearInterval(t);
  }, [lobbies.reload]);

  const month = (k: string, isLive: boolean): Card => {
    const b = boardsNow[keys.indexOf(k)] ?? null;
    const meters = b?.me?.meters ?? 0;
    return {
      key: { kind: "month", key: k },
      when: months.find((m) => m.key === k)?.name ?? "",
      live: isLive,
      title: monthName(k),
      mine: b?.me ? `You: ${fmtInt(meters)} m` : "",
      bar: b?.me ? Math.min(1, meters / 100_000) : undefined,
      all: b ? `${b.meters ? `${fmtInt(b.meters)} m · ` : ""}${b.rows.length} rowers` : "",
      ends: monthEnd(k),
    };
  };

  const v = m2d.data;
  const m2dCard: Card | null = v?.window
    ? {
        key: { kind: "m2d" },
        when: `${shortDay(v.window.first)} – ${shortDay(v.window.last)}`,
        live: v.window.started && !v.window.over,
        title: "Meters to dollars",
        mine: v.me ? `You: ${fmtInt(v.me.meters)} m · ${money(v.me.dollars)}` : "",
        all: `${money(v.totals.total ?? v.totals.raised)} raised · ${v.totals.rowers} rowers`,
        ends: endOfDay(v.window.last),
      }
    : null;

  let rd2Card: Card | null = null;
  let rd2At = 0;
  if (rd2) {
    const entry = rd2.mine[0];
    rd2At = Date.parse(`${rd2.race.when.replace(/^[A-Za-z]+,\s*/, "")} ${rd2.race.year} 18:00`) || 0;
    rd2Card = { key: { kind: "rd2" }, when: rd2.race.when, live: false, title: "Race day 2", mine: entry ? `You're in · wave ${entry.wave} · ${entry.time}` : rd2.open ? "Sign up ›" : "Sign-up closed", all: `${rd2.race.venue} · ${fmtInt(rd2.race.meters)} m`, ends: rd2At };
  }
  let rd1Card: Card | null = null;
  const b1 = rd1.data?.board;
  if (b1) {
    const done = b1.racers.filter((r) => r.status === "finished" && r.seconds !== null);
    const meR = mine !== null ? done.find((r) => r.rowerNumber === mine) : undefined;
    /* The rower's time, no place (owner, 2026-12-14: "I don't like labeling 1st of 26"). */
    rd1Card = { key: { kind: "rd1" }, when: "Sep 27", live: false, title: "Race day 1", mine: meR?.seconds ? `You: ${clock(meR.seconds)}` : "", all: `${done.length} rowers · 5,000 m` };
  }
  /* Newest first; race day 1 (Sep 27) sits between October and September. */
  const past: Card[] = [...months].reverse().filter((m) => m.key !== live).map((m) => month(m.key, false));
  if (rd1Card) {
    const at = past.findIndex((c) => c.key.kind === "month" && c.key.key < "2026-10");
    past.splice(at < 0 ? past.length : at, 0, rd1Card);
  }
  if (m2dCard && v?.window.over) past.unshift(m2dCard);

  /* THE RACES rowers start (lobbies.ts): every one still to row or on the water, soonest first. */
  const l = lobbies.data;
  const seen = new Set<string>();
  const races: Race[] = [...(l?.mine ?? []), ...(l?.invites ?? []), ...(l?.open ?? [])].filter((r) => r.state !== "done" && !seen.has(r.id) && !!seen.add(r.id)).sort((a, b) => a.startsAt - b.startsAt);
  return { now: live ? month(live, true) : null, m2d: m2dCard && !v?.window.over ? m2dCard : null, race: rd2Card, rd2At, past, races };
}
type Ev = ReturnType<typeof useEvents>;

export function EventsScreen({ onOpen, onScrollDir }: { onOpen: (e: EventKey) => void; onScrollDir?: (down: boolean) => void }) {
  const { style: underStyle, ...under } = useUnder();
  const e = useEvents();
  const layout = useEventsLayout();
  return (
    <ScrollView {...under} style={[{ flex: 1, backgroundColor: C.paper }, underStyle]} contentContainerStyle={{ padding: 20, paddingBottom: 140 }} scrollEventThrottle={64} onScroll={(ev) => onScrollDir?.(ev.nativeEvent.contentOffset.y > 40)}>
      {layout === 2 ? <Soon e={e} onOpen={onOpen} /> : layout === 3 ? <UpNext e={e} onOpen={onOpen} /> : layout === 4 ? <Timeline e={e} onOpen={onOpen} /> : <Cards e={e} onOpen={onOpen} />}
      <PastLine onOpen={onOpen} />
    </ScrollView>
  );
}

function PastLine({ onOpen }: { onOpen: (e: EventKey) => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => onOpen({ kind: "past" })} style={({ pressed }) => ({ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 18, paddingHorizontal: 4, marginTop: 6, borderTopWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 18, color: C.ink, textTransform: "uppercase" }}>Past events</Text>
      <Text style={{ fontFamily: F.bold, fontSize: 20, color: C.gray }}>›</Text>
    </Pressable>
  );
}

/* ---- LAYOUT 1, CARDS: the 12-13 page with the races under race day. ---------------------------- */
function Cards({ e, onOpen }: { e: Ev; onOpen: (k: EventKey) => void }) {
  const cards = [e.now, e.m2d, e.race].filter((c): c is Card => !!c);
  return (
    <>
      {cards.map((c) => (
        <EventCard key={JSON.stringify(c.key)} c={c} onPress={() => onOpen(c.key)} />
      ))}
      {e.races.length ? <Text style={[mono(10), { marginTop: 16, marginBottom: 2, marginLeft: 4 }]}>Races</Text> : null}
      {e.races.map((r) => (
        <RaceCard key={r.id} r={r} onPress={() => onOpen({ kind: "race", id: r.id })} />
      ))}
    </>
  );
}

/* ---- LAYOUT 2, SOON: live and the next half hour first, in a strip. --------------------------- */
function Soon({ e, onOpen }: { e: Ev; onOpen: (k: EventKey) => void }) {
  const soon = e.races.filter((r) => raceLive(r) || raceSoon(r));
  const later = e.races.filter((r) => !soon.includes(r));
  const rows = [e.now, e.m2d].filter((c): c is Card => !!c);
  return (
    <>
      {soon.length ? (
        <>
          <Text style={[mono(10), { marginBottom: 8 }]}>On the water · next 30 min</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
            {soon.map((r) => {
              const lv = raceLive(r);
              return (
                <Pressable key={r.id} accessibilityRole="button" onPress={() => onOpen({ kind: "race", id: r.id })} style={({ pressed }) => ({ width: 168, padding: 14, borderRadius: 16, backgroundColor: D.paper, opacity: pressed ? 0.85 : 1 })}>
                  <Text style={mono(10, lv ? C.accent : D.gray)}>{lv ? "Live" : hhmm(r.startsAt)}</Text>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 6 }}>
                    <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 44, color: D.ink, fontVariant: ["tabular-nums"] }}>{lv ? minsIn(r.startsAt) : minsTo(r.startsAt)}</Text>
                    <Text style={mono(10, D.ink)}>{lv ? "min in" : "min"}</Text>
                  </View>
                  <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 15, color: D.ink, marginTop: 6 }}>{r.title}</Text>
                  <Text numberOfLines={1} style={[mono(9, D.gray), { marginTop: 4 }]}>{raceAbout(r)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}
      <View style={{ marginTop: soon.length ? 22 : 0 }}>
        {rows.map((c) => (
          <Line key={JSON.stringify(c.key)} c={c} onPress={() => onOpen(c.key)} />
        ))}
      </View>
      {e.race ? <View style={{ marginTop: 14 }}><EventCard c={e.race} onPress={() => onOpen({ kind: "rd2" })} /></View> : null}
      {later.length ? <Text style={[mono(10), { marginTop: 16, marginBottom: 2 }]}>Later</Text> : null}
      {later.map((r) => (
        <RaceLine key={r.id} r={r} onPress={() => onOpen({ kind: "race", id: r.id })} />
      ))}
    </>
  );
}

/* ---- LAYOUT 3, UP NEXT: one thing big, the rest by when. ------------------------------------- */
function UpNext({ e, onOpen }: { e: Ev; onOpen: (k: EventKey) => void }) {
  const hero = e.races.find((r) => raceLive(r)) ?? e.races[0] ?? null;
  const rest = e.races.filter((r) => r !== hero);
  type Item = { at: number; node: JSX.Element };
  const items: Item[] = [];
  for (const r of rest) items.push({ at: r.startsAt, node: <RaceLine key={r.id} r={r} light onPress={() => onOpen({ kind: "race", id: r.id })} /> });
  for (const c of [e.m2d, e.now, e.race].filter((x): x is Card => !!x)) items.push({ at: c.ends ?? 0, node: <Line key={JSON.stringify(c.key)} c={c} onPress={() => onOpen(c.key)} ends /> });
  items.sort((a, b) => a.at - b.at);
  return (
    <>
      {hero ? (
        <Pressable accessibilityRole="button" onPress={() => onOpen({ kind: "race", id: hero.id })} style={({ pressed }) => ({ padding: 18, borderRadius: 18, backgroundColor: D.paper, opacity: pressed ? 0.88 : 1 })}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={mono(10, raceLive(hero) ? C.accent : D.gray)}>{raceLive(hero) ? "Live now" : "Up next"}</Text>
            <Text style={mono(10, D.gray)}>{`${hhmm(hero.startsAt)} · ${distOf(hero.meters)}`}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 10 }}>
            <Text style={{ fontFamily: F.black, fontSize: 72, lineHeight: 76, color: D.ink, fontVariant: ["tabular-nums"] }}>{raceLive(hero) ? minsIn(hero.startsAt) : minsTo(hero.startsAt)}</Text>
            <Text style={mono(12, D.ink)}>{raceLive(hero) ? "min in" : "min to the gun"}</Text>
          </View>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 22, color: D.ink, textTransform: "uppercase", marginTop: 4 }}>{hero.title}</Text>
          <Text numberOfLines={2} style={{ fontFamily: F.sans, fontSize: 14, color: D.gray, marginTop: 8 }}>{hero.joined.map((j) => (j.me ? "You" : j.name)).join(" · ")}</Text>
        </Pressable>
      ) : e.race ? (
        <EventCard c={e.race} onPress={() => onOpen({ kind: "rd2" })} />
      ) : null}
      <Text style={[mono(10), { marginTop: 22, marginBottom: 2 }]}>Then</Text>
      {items.map((i) => i.node)}
    </>
  );
}

/* ---- LAYOUT 4, TIMELINE: down one line, now at the top. --------------------------------------- */
function Timeline({ e, onOpen }: { e: Ev; onOpen: (k: EventKey) => void }) {
  const now = Date.now();
  type Stop = { at: number; left: string; key: string; node: JSX.Element; hot?: boolean };
  const stops: Stop[] = [];
  for (const r of e.races) {
    const lv = raceLive(r, now);
    stops.push({
      at: lv ? now - 1 : r.startsAt,
      left: lv ? "Now" : raceSoon(r, now) ? `${minsTo(r.startsAt)} min` : sameDay(r.startsAt, now) ? hhmm(r.startsAt) : dayOf(r.startsAt),
      key: r.id,
      hot: lv,
      node: (
        <>
          <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 18, color: C.ink, textTransform: "uppercase" }}>{r.title}</Text>
          <Text numberOfLines={1} style={[mono(9), { marginTop: 3 }]}>{`${hhmm(r.startsAt)} · ${raceAbout(r)}`}</Text>
        </>
      ),
    });
  }
  for (const c of [e.m2d, e.now].filter((x): x is Card => !!x)) {
    stops.push({
      at: c.ends ?? 0,
      left: c.ends ? new Date(c.ends).toLocaleDateString([], { month: "short", day: "numeric" }) : "",
      key: JSON.stringify(c.key),
      node: (
        <>
          <Text style={{ fontFamily: F.black, fontSize: 18, color: C.ink, textTransform: "uppercase" }}>{c.key.kind === "m2d" ? "M2D ends" : `${c.title} ends`}</Text>
          {c.mine ? <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink, marginTop: 3 }}>{c.mine}</Text> : null}
          {c.bar !== undefined ? (
            <View style={{ height: 4, borderRadius: 2, backgroundColor: C.pale, marginTop: 6, overflow: "hidden" }}>
              <View style={{ width: `${Math.round(c.bar * 100)}%`, height: 4, backgroundColor: C.ink }} />
            </View>
          ) : null}
          <Text numberOfLines={1} style={[mono(9), { marginTop: 5 }]}>{c.all}</Text>
        </>
      ),
    });
  }
  if (e.race)
    stops.push({
      at: e.rd2At || Number.MAX_SAFE_INTEGER,
      left: e.rd2At ? new Date(e.rd2At).toLocaleDateString([], { month: "short", day: "numeric" }) : "",
      key: "rd2",
      node: (
        <View style={{ padding: 12, borderRadius: 12, backgroundColor: D.paper, marginRight: 4 }}>
          <Text style={{ fontFamily: F.black, fontSize: 18, color: D.ink, textTransform: "uppercase" }}>Race day 2</Text>
          <Text style={{ fontFamily: F.bold, fontSize: 14, color: D.ink, marginTop: 3 }}>{e.race.mine}</Text>
          <Text numberOfLines={1} style={[mono(9, D.gray), { marginTop: 4 }]}>{e.race.all}</Text>
        </View>
      ),
    });
  stops.sort((a, b) => a.at - b.at);
  const open = (key: string): EventKey => (key === "rd2" ? { kind: "rd2" } : key.startsWith("{") ? (JSON.parse(key) as EventKey) : { kind: "race", id: key });
  return (
    <View>
      {stops.map((s, i) => (
        <Pressable key={s.key} accessibilityRole="button" onPress={() => onOpen(open(s.key))} style={({ pressed }) => ({ flexDirection: "row", opacity: pressed ? 0.6 : 1 })}>
          <Text numberOfLines={1} style={[mono(10, s.hot ? C.accent : C.ink), { width: 64, paddingTop: 4 }]}>{s.left}</Text>
          <View style={{ width: 18, alignItems: "center" }}>
            <View style={{ position: "absolute", top: i === 0 ? 8 : 0, bottom: i === stops.length - 1 ? undefined : 0, height: i === stops.length - 1 ? 8 : undefined, width: 2, backgroundColor: C.line }} />
            <View style={{ width: s.hot ? 12 : 9, height: s.hot ? 12 : 9, borderRadius: 6, marginTop: s.hot ? 4 : 6, backgroundColor: s.hot ? C.accent : C.ink }} />
          </View>
          <View style={{ flex: 1, paddingLeft: 8, paddingBottom: 22 }}>{s.node}</View>
        </Pressable>
      ))}
    </View>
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
  const ink = dark ? D.ink : C.ink;
  const gray = dark ? D.gray : C.gray;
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
          <View style={{ width: `${Math.round(c.bar * 100)}%`, height: 6, backgroundColor: ink }} />
        </View>
      ) : null}
      {c.all ? <Text numberOfLines={1} adjustsFontSizeToFit style={[mono(10, gray), { marginTop: 8 }]}>{c.all}</Text> : null}
    </Pressable>
  );
}

/* A race as a card: what it is and when, no buttons (owner, 2026-12-14). */
function RaceCard({ r, onPress }: { r: Race; onPress: () => void }) {
  const lv = raceLive(r);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ marginTop: 8, padding: 16, borderRadius: 16, backgroundColor: D.paper, opacity: pressed ? 0.85 : 1 })}>
      <Text style={mono(10, lv ? C.accent : D.gray)}>{raceWhen(r)}</Text>
      <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: D.ink, textTransform: "uppercase", marginTop: 6 }}>{r.title}</Text>
      <Text numberOfLines={1} style={[mono(10, D.gray), { marginTop: 8 }]}>{raceAbout(r)}</Text>
    </Pressable>
  );
}

/* One line for a race (layouts 2 and 3). */
function RaceLine({ r, onPress, light }: { r: Race; onPress: () => void; light?: boolean }) {
  const lv = raceLive(r);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 74 }}>
        <Text style={{ fontFamily: F.black, fontSize: 15, color: lv ? C.accent : C.ink }}>{lv ? "LIVE" : hhmm(r.startsAt).replace(/\s?[AP]M$/i, "")}</Text>
        <Text style={[mono(9), { marginTop: 2 }]}>{lv ? `${minsIn(r.startsAt)} min in` : sameDay(r.startsAt, Date.now()) ? hhmm(r.startsAt).slice(-2) : dayOf(r.startsAt)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 17, color: C.ink, textTransform: "uppercase" }}>{r.title}</Text>
        <Text numberOfLines={1} style={[mono(9), { marginTop: 3 }]}>{raceAbout(r)}</Text>
      </View>
      {light ? null : <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.gray, marginLeft: 8 }}>›</Text>}
    </Pressable>
  );
}

/* One line for the month or M2D (layouts 2 and 3); `ends` puts the last day on the left. */
function Line({ c, onPress, ends }: { c: Card; onPress: () => void; ends?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
      {ends ? (
        <View style={{ width: 74 }}>
          <Text style={{ fontFamily: F.black, fontSize: 15, color: c.key.kind === "rd2" ? C.ink : C.ink }}>{c.ends ? new Date(c.ends).toLocaleDateString([], { month: "short", day: "numeric" }).toUpperCase() : ""}</Text>
          <Text style={[mono(9), { marginTop: 2 }]}>{c.key.kind === "rd2" ? "6 PM" : "ends"}</Text>
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: c.key.kind === "month" ? 22 : 17, color: C.ink, textTransform: "uppercase" }}>{c.key.kind === "m2d" ? "M2D" : c.title}</Text>
        {c.mine ? <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 14, color: C.ink, marginTop: 3 }}>{c.mine}</Text> : null}
        {c.bar !== undefined ? (
          <View style={{ height: 4, borderRadius: 2, backgroundColor: C.pale, marginTop: 6, overflow: "hidden" }}>
            <View style={{ width: `${Math.round(c.bar * 100)}%`, height: 4, backgroundColor: C.ink }} />
          </View>
        ) : null}
        <Text numberOfLines={1} style={[mono(9), { marginTop: 5 }]}>{c.all}</Text>
      </View>
      {c.live && !ends ? <Text style={[mono(9, C.accent), { marginLeft: 8 }]}>Live</Text> : null}
    </Pressable>
  );
}
