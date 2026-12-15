import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View, type TextStyle } from "react-native";
import { api, peek, type BoardData } from "../api";
import { devFor } from "../arcade/gate";
import { useSession } from "../session";
import { C, F, fmtInt } from "../theme";
import { useLoad, useScrollDir } from "../ui";
import { monthMark, useBoardMonth } from "./Board";
import { LOBBIES_PATH, type LobbyList } from "./Lobbies";
import { M2D_PATH, type M2dView } from "./M2D";
import { useRaceDay, type RaceState } from "./RaceDay";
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
 * ONE LAYOUT, THE CARDS, ON THE STORE APP (owner, 2026-12-15: "on the events page, let's go with
 * the first one. The cards for now. I don't think I really like it, but it's going to be the best
 * option so far"; "Events tab ... let's make sure those pushes go to store app"): this month, M2D,
 * race day 2, then past events. Soon, Up next and Timeline were tried on 12-14 and dropped (git has
 * them). The races rowers start (lobbies) stay the owner's dev app's (devFor) until he opens them. */

export type EventKey = { kind: "rd2" } | { kind: "rd1" } | { kind: "m2d" } | { kind: "month"; key: string } | { kind: "past" } | { kind: "race"; id: string };
type Card = { key: EventKey; when: string; live: boolean; title: string; mine: string; bar?: number; all: string; flag?: string };
export type Race = LobbyList["open"][number];

const D = { paper: "#000000", ink: "#F5F5F5", gray: "#8C8C8C" };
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

/* RACES: when, in the fewest words. */
export const hhmm = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
export const dayOf = (ms: number) => (sameDay(ms, Date.now()) ? "Today" : sameDay(ms, Date.now() + 86_400_000) ? "Tomorrow" : new Date(ms).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }));
export const distOf = (m: number) => (m % 1000 === 0 ? `${m / 1000}K` : `${m} m`);
const SOON_MS = 30 * 60_000;
const REMOTE_PATH = "/api/row100k/raceday2/remote";
/* A race is live from its gun until the site says it is done (lobbies.ts OPEN_AFTER_MS). */
export const raceLive = (r: Race, now = Date.now()) => r.state !== "done" && now >= r.startsAt;
const raceSoon = (r: Race, now = Date.now()) => !raceLive(r, now) && r.startsAt - now <= SOON_MS;
const minsTo = (ms: number) => Math.max(1, Math.ceil((ms - Date.now()) / 60_000));
const minsIn = (ms: number) => Math.max(0, Math.floor((Date.now() - ms) / 60_000));
export const raceWhen = (r: Race) => (raceLive(r) ? `Live · ${minsIn(r.startsAt)} min in` : raceSoon(r) ? `In ${minsTo(r.startsAt)} min · ${hhmm(r.startsAt)}` : `${dayOf(r.startsAt)} · ${hhmm(r.startsAt)}`);
/* RACE DAY 2 ON THE CLOCK (owner, 2026-12-15: "this event page shows it as like happening now
   type of deal, or about to happen ... where we have live in 7 minutes"). The race's state gives
   its day and its timeline as Las Vegas wall clock ("6:15 PM"); the first wave's gun and the close
   are read off them. Live from the first wave to the close; "Live in N min" in the hour before. */
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const vegas = (y: number, mo: number, d: number, at: string): number | null => {
  const t = /(\d{1,2}):(\d{2})\s*([AP])M/i.exec(at);
  if (!t) return null;
  const h = (Number(t[1]) % 12) + (t[3].toUpperCase() === "P" ? 12 : 0);
  const wall = Date.UTC(y, mo, d, h, Number(t[2]));
  /* Las Vegas's offset at that moment (PST in winter); eight hours if the phone cannot say. */
  let off = 8 * 3_600_000;
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(wall + off)).map((x) => [x.type, x.value]));
    const seen = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute));
    off += wall - seen;
  } catch {
    /* keep eight hours */
  }
  return wall + off;
};
const SOON_RD2_MS = 60 * 60_000;
function rd2Clock(r: RaceState["race"], now = Date.now()): { live: boolean; flag?: string } {
  const day = /([A-Za-z]+)\s+(\d{1,2})/.exec(r.when.replace(/^[A-Za-z]+,\s*/, ""));
  const mo = day ? MONTHS.indexOf(day[1].toLowerCase()) : -1;
  const waves = (r.timeline ?? []).filter((t) => t.n !== null);
  const closeAt = r.timeline?.length ? r.timeline[r.timeline.length - 1].at : "";
  if (!day || mo < 0 || !waves.length) return { live: false };
  const first = vegas(r.year, mo, Number(day[2]), waves[0].at);
  let close = vegas(r.year, mo, Number(day[2]), closeAt);
  if (first === null) return { live: false };
  if (close === null || close <= first) close = (close ?? first) + (close === null ? 3 * 3_600_000 : 86_400_000);
  if (now >= first && now < close) return { live: true, flag: "Live" };
  if (now < first && first - now <= SOON_RD2_MS) return { live: false, flag: `Live in ${minsTo(first)} min` };
  return { live: false };
}
const raceAbout = (r: Race) => `${distOf(r.meters)} · ${r.joined.length} in${r.mine === "host" || r.mine === "joined" ? " · you're in" : ""}`;

/* Everything the cards and the past page read, read once. */
function useEvents() {
  const { me } = useSession();
  const mine = me.me?.rowerNumber ?? null;
  const { s: rd2 } = useRaceDay();
  const rd1 = useLoad(() => api<{ ok: boolean; board: Rd1Board }>(RD1_PATH), [], RD1_PATH);
  const m2d = useLoad(() => api<M2dView>(M2D_PATH), [mine], M2D_PATH);
  /* The races are the dev app's alone (devFor): nobody else's phone asks for them. */
  const races = devFor(me);
  /* THE SECOND PASS (owner, 2026-12-15) is ROW Dev's: the store app's tab stays as published. */
  const dev = races;
  const lobbies = useLoad(() => (races ? api<LobbyList>(LOBBIES_PATH) : Promise.resolve(null)), [mine, races], races ? LOBBIES_PATH : null);
  /* Race from anywhere is the dev app's alone, as the races are: whether the rower races remote. */
  const remote = useLoad(() => (races ? api<{ mine: { waves: number[] } | null }>(REMOTE_PATH) : Promise.resolve(null)), [mine, races], races ? REMOTE_PATH : null);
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
    if (!races) return;
    const t = setInterval(() => {
      tick((n) => n + 1);
      void lobbies.reload();
    }, 30_000);
    return () => clearInterval(t);
  }, [lobbies.reload, races]);

  const month = (k: string, isLive: boolean): Card => {
    const b = boardsNow[keys.indexOf(k)] ?? null;
    const meters = b?.me?.meters ?? 0;
    return {
      key: { kind: "month", key: k },
      when: months.find((m) => m.key === k)?.name ?? "",
      live: isLive,
      title: monthName(k),
      /* YOURS OUT OF 100K, EVERYONE'S NAMED (owner, 2026-12-15: "we don't need to say U 80K ...
         there's nowhere where it says out of 100K"): in ROW Dev the rower's line is their meters
         over the month's 100K, and the total under it says whose it is. */
      mine: b?.me ? (dev ? `${fmtInt(meters)} / 100K` : `You: ${fmtInt(meters)} m`) : "",
      bar: b?.me ? Math.min(1, meters / 100_000) : undefined,
      all: b ? (dev ? (b.meters ? `Everyone · ${fmtInt(b.meters)} m` : `${b.rows.length} rowers`) : `${b.meters ? `${fmtInt(b.meters)} m · ` : ""}${b.rows.length} rowers`) : "",
    };
  };

  const v = m2d.data;
  const m2dCard: Card | null = v?.window
    ? {
        key: { kind: "m2d" },
        when: `${shortDay(v.window.first)} – ${shortDay(v.window.last)}`,
        live: v.window.started && !v.window.over,
        /* "let's show this as M2D. And let's highlight that 2 ... with that blue color" (owner,
           2026-12-15): ROW Dev's card reads M2D (the 2 drawn blue by Title), yours, then everyone's. */
        title: dev ? "M2D" : "Meters to dollars",
        mine: v.me ? (dev ? `${money(v.me.dollars)} · ${fmtInt(v.me.meters)} m` : `You: ${fmtInt(v.me.meters)} m · ${money(v.me.dollars)}`) : "",
        all: dev ? `Everyone · ${money(v.totals.total ?? v.totals.raised)}` : `${money(v.totals.total ?? v.totals.raised)} raised · ${v.totals.rowers} rowers`,
      }
    : null;

  let rd2Card: Card | null = null;
  if (rd2) {
    /* WHAT THEY'RE IN, NOT A WAVE NUMBER (owner, 2026-12-15: "I don't like saying you're in wave 0. We
       should probably say you're in singles, you're in doubles, you're in for singles and doubles,
       you're in remote"): an entry not yet given its wave was "wave 0". The time once it has one. */
    const kinds = (["single", "double"] as const).filter((f) => rd2.mine.some((m) => m.format === f)).map((f) => (f === "single" ? "singles" : "doubles"));
    const timed = rd2.mine.length === 1 && rd2.mine[0].wave > 0 ? rd2.mine[0].time : "";
    const remoteIn = !!remote.data?.mine?.waves.length;
    const inWhat = kinds.length ? `You're in ${kinds.join(" and ")}${remoteIn ? " · remote" : ""}${timed ? ` · ${timed}` : ""}` : remoteIn ? "You're in remote" : "";
    const on = dev ? rd2Clock(rd2.race) : { live: false };
    rd2Card = { key: { kind: "rd2" }, when: rd2.race.when, live: on.live, flag: on.flag, title: "Race day 2", mine: inWhat || (on.flag ? "" : rd2.open ? "Sign up ›" : "Sign-up closed"), all: `${rd2.race.venue} · ${fmtInt(rd2.race.meters)} m` };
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
  const list: Race[] = !races ? [] : [...(l?.mine ?? []), ...(l?.invites ?? []), ...(l?.open ?? [])].filter((r) => r.state !== "done" && !seen.has(r.id) && !!seen.add(r.id)).sort((a, b) => a.startsAt - b.startsAt);
  return { dev, now: live ? month(live, true) : null, m2d: m2dCard && !v?.window.over ? m2dCard : null, race: rd2Card, past, races: list };
}
type Ev = ReturnType<typeof useEvents>;
/* THE BOUNCE (owner, 2026-12-15: "it still bounces a little bit"): the list told the head to go
   at 40 points down on every scroll event, so on a list a little taller than the screen the head
   went, the page grew by its 54 points, the scroll was pulled back under 40 and the head came
   back, over and over. The list now tells it as every other page does (ui.tsx useScrollDir: 80
   points down, held near the end). */
export function EventsScreen({ onOpen, onScrollDir }: { onOpen: (e: EventKey) => void; onScrollDir?: (down: boolean) => void }) {
  const { style: underStyle, ...dir } = useScrollDir(onScrollDir);
  const e = useEvents();
  return (
    <ScrollView {...dir} style={[{ flex: 1, backgroundColor: C.paper }, underStyle]} contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
      <Cards e={e} onOpen={onOpen} />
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

/* THE CARDS: this month, M2D, race day 2; the races under them in the dev app.
   ROW Dev's order (owner, 2026-12-15: "races go above these ones, at least race day 2 for sure"):
   race day 2, the races rowers start, then the month, M2D; past under them all. */
function Cards({ e, onOpen }: { e: Ev; onOpen: (k: EventKey) => void }) {
  if (e.dev) {
    const below = [e.now, e.m2d].filter((c): c is Card => !!c);
    return (
      <>
        {e.race ? <EventCard c={e.race} dev onPress={() => onOpen(e.race!.key)} /> : null}
        {e.races.map((r) => (
          <RaceCard key={r.id} r={r} dev onPress={() => onOpen({ kind: "race", id: r.id })} />
        ))}
        {below.map((c) => (
          <EventCard key={JSON.stringify(c.key)} c={c} dev onPress={() => onOpen(c.key)} />
        ))}
      </>
    );
  }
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

/* PAST EVENTS, its own page (owner, 2026-12-13: "past is its own page"): newest first, one line
   each, everyone's figure under the name and the rower's own on the right. */
export function PastEvents({ onOpen, onScrollDir }: { onOpen: (e: EventKey) => void; onScrollDir?: (down: boolean) => void }) {
  const { style: underStyle, ...dir } = useScrollDir(onScrollDir);
  const { past, dev } = useEvents();
  return (
    <ScrollView {...dir} style={[{ flex: 1, backgroundColor: C.paper }, underStyle]} contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
      {past.map((c) => {
        /* Race day 1 white on black (owner, 2026-12-15: "on the past events, let's color race day 1
           with that white on black instead of the black on white"), in ROW Dev. */
        const dark = dev && c.key.kind === "rd1";
        const ink = dark ? D.ink : C.ink;
        const gray = dark ? D.gray : C.gray;
        return (
          <Pressable key={JSON.stringify(c.key)} accessibilityRole="button" onPress={() => onOpen(c.key)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: dark ? D.paper : C.line, opacity: pressed ? 0.6 : 1, ...(dark ? { backgroundColor: D.paper, paddingHorizontal: 14, borderRadius: 12, marginVertical: 6 } : null) })}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Title c={c} dev={dev} style={{ fontFamily: F.black, fontSize: 18, color: ink, textTransform: "uppercase" }} />
              <Text numberOfLines={1} style={[mono(10, gray), { marginTop: 3 }]}>{c.all}</Text>
            </View>
            {c.mine ? <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 14, color: ink, maxWidth: "45%" }}>{c.mine.replace(/^You: /, "")}</Text> : null}
            <Text style={{ fontFamily: F.bold, fontSize: 18, color: gray, marginLeft: 8 }}>›</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* A card's name; ROW Dev's M2D with its 2 in the accent blue (owner, 2026-12-15). */
function Title({ c, dev, style }: { c: Card; dev?: boolean; style: TextStyle }) {
  if (dev && c.key.kind === "m2d" && c.title === "M2D")
    return (
      <Text style={style}>
        M<Text style={{ color: C.accent }}>2</Text>D
      </Text>
    );
  return <Text style={style}>{c.title}</Text>;
}

function EventCard({ c, onPress, dev }: { c: Card; onPress: () => void; dev?: boolean }) {
  const dark = c.key.kind === "rd2" || c.key.kind === "rd1";
  const ink = dark ? D.ink : C.ink;
  const gray = dark ? D.gray : C.gray;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ marginBottom: 10, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: dark ? "#000" : C.line, backgroundColor: dark ? "#000" : C.paper, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={mono(10, gray)}>{c.when}</Text>
        {c.flag ? <Text style={[mono(c.live ? 12 : 11, C.accent), { fontFamily: F.monoBold }]}>{c.flag}</Text> : c.live ? <Text style={mono(10, C.accent)}>Live</Text> : null}
      </View>
      <Title c={c} dev={dev} style={{ fontFamily: F.black, fontSize: 24, lineHeight: 26, color: ink, textTransform: "uppercase", marginTop: 6 }} />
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
function RaceCard({ r, onPress, dev }: { r: Race; onPress: () => void; dev?: boolean }) {
  const lv = raceLive(r);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ ...(dev ? { marginBottom: 10 } : { marginTop: 8 }), padding: 16, borderRadius: 16, backgroundColor: D.paper, opacity: pressed ? 0.85 : 1 })}>
      <Text style={mono(10, lv ? C.accent : D.gray)}>{raceWhen(r)}</Text>
      <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: D.ink, textTransform: "uppercase", marginTop: 6 }}>{r.title}</Text>
      <Text numberOfLines={1} style={[mono(10, D.gray), { marginTop: 8 }]}>{raceAbout(r)}</Text>
    </Pressable>
  );
}
