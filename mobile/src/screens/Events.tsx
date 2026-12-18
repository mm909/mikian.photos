import { useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View, type TextStyle } from "react-native";
import { pulled } from "../buzz";
import { api, peek, type BoardData } from "../api";
import { devFor } from "../arcade/gate";
import { useBackyard } from "../live/backyard";
import { BackyardCard } from "./Backyard";
import { BackyardRowCard } from "./BackyardRow";
import { useSession } from "../session";
import { C, F, fmtInt, isDark } from "../theme";
import { useLoad, useScrollDir } from "../ui";
import { monthMark, useBoardMonth } from "./Board";
import { M2D_PATH, M2dCard, type M2dView } from "./M2D";
import { Mark, useRaceDay, type RaceState } from "./RaceDay";
import { RD1_PATH, type Rd1Board } from "./RaceDay1";
import { cardBox, raceLive, raceSoon, RaceCard, RaceCardSkels, RaceCardTicking, Settle, skin, Unread, useLobbyList, usePastRaces, useRaceExtras, useWhole, type Race } from "./RaceCards";
import { RaceList } from "./LiveRaces";
import { Empty, useRaceDoor } from "./Races";
import { setSide, useMonthLook, usePast, useSide, type Side } from "./eventsLook";
import { CheckeredFlag } from "./EventArt";
import { MonthCard, leftWords, type MonthFigs } from "./MonthLooks";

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
 * them). The races rowers start (lobbies) were the owner's dev app's until 12-16; now every rower's,
 * with Events and Races apart (the Switch) and the one race card (RaceCards.tsx). */

export type EventKey = { kind: "rd2" } | { kind: "rd1" } | { kind: "m2d" } | { kind: "month"; key: string } | { kind: "past" } | { kind: "race"; id: string } | { kind: "history" } | /* Backyard Row, the meters event (BackyardRow.tsx), ROW Dev's. */ { kind: "meters" };
type Card = { key: EventKey; when: string; live: boolean; title: string; mine: string; bar?: number; all: string; flag?: string; /* The month on the water, in numbers, for ROW Dev's card of it (MonthLooks.tsx). */ figs?: MonthFigs; /* Race day 2's card (12-16c): the iris's kind. */ iris?: "single" | "double" };
export type { Race } from "./RaceCards";

const mono = (size: number, color = C.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
const clock = (s: number) => {
  const v = Math.round(s * 10) / 10;
  const m = Math.floor(v / 60);
  return `${m}:${(v - m * 60).toFixed(1).padStart(4, "0")}`;
};
const money = (d: number) => `$${d.toFixed(2)}`;
/* Whole dollars, for a big figure ("$12,480"). */
export const money0 = (d: number) => `$${fmtInt(Math.round(d))}`;
/* "1226", the month and the year, no slash (owner, 2026-12-13). */
export const monthName = (key: string) => monthMark(key).replace("/", "");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/* "2026-12-24" -> "Dec 24". */
const shortDay = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${MON[Number(m[2]) - 1]} ${Number(m[3])}` : iso;
};

/* RACES: when, in the fewest words (RaceCards.tsx, read here and by EventRace). */
export { dayOf, distOf, hhmm, raceLive, raceWhen } from "./RaceCards";
const minsTo = (ms: number) => Math.max(1, Math.ceil((ms - Date.now()) / 60_000));
const REMOTE_PATH = "/api/row100k/raceday2/remote";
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

/* Everything the cards and the past page read, read once. */
function useEvents() {
  const { me } = useSession();
  const mine = me.me?.rowerNumber ?? null;
  const { s: rd2, reload: rd2Reload } = useRaceDay();
  const rd1 = useLoad(() => api<{ ok: boolean; board: Rd1Board }>(RD1_PATH), [], RD1_PATH);
  const m2d = useLoad(() => api<M2dView>(M2D_PATH), [mine], M2D_PATH);
  /* THE RACES GO LIVE (owner, 2026-12-16: "the race stuff, and I think even the events page stuff can go
     live"): every signed-in rower's phone reads them (the site's lobbies answer a rower only). */
  const races = !!me.me;
  /* THE SECOND PASS (owner, 2026-12-15) goes live with them (12-16): Events and Races apart, the cards. */
  const dev = true;
  const lobbies = useLobbyList(races);
  /* Race from anywhere, everyone's since 12-17: whether the rower races remote. */
  const remoteOn = races;
  const remote = useLoad(() => (remoteOn ? api<{ mine: { waves: number[] } | null }>(REMOTE_PATH) : Promise.resolve(null)), [mine, remoteOn], remoteOn ? REMOTE_PATH : null);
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
  /* The races' clocks move (their list is read again every half minute, useLobbyList). */
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);

  const month = (k: string, isLive: boolean): Card => {
    const b = boardsNow[keys.indexOf(k)] ?? null;
    const meters = b?.me?.meters ?? 0;
    return {
      key: { kind: "month", key: k },
      when: months.find((m) => m.key === k)?.name ?? "",
      live: isLive,
      title: monthName(k),
      /* THE METERS ALONE, NOT OUT OF 100K (owner, 2026-12-17: "on my October, I only rode for 15,000
         meters, but it says 15,000 out of 100K. Let's just put it at 15,000 meters"). */
      mine: b?.me ? `${fmtInt(meters)} m` : "",
      bar: b?.me ? Math.min(1, meters / 100_000) : undefined,
      all: b ? (dev ? (b.meters ? `Everyone · ${fmtInt(b.meters)} m` : `${b.rows.length} rowers`) : `${b.meters ? `${fmtInt(b.meters)} m · ` : ""}${b.rows.length} rowers`) : "",
      /* Every month, the ones over too (owner, 2026-12-16 night: "the other like 11/26, 10/26, and 09/26 —
         I want those to also be redone as mountains, different ones"). */
      figs: b ? { key: k, title: monthName(k), days: b.month.days, day: b.month.day, mine: b.me && b.me.blocks === undefined && b.me.shape === undefined ? meters : null, all: typeof b.meters === "number" ? b.meters : null, rowers: b.rows.length, left: leftWords(b.month.days, b.month.day, isLive) } : undefined,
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
    /* THE IRIS ON RACE DAY 2'S CARD (owner, 2026-12-16 night: "add a white-and-black IRIS on the right").
       No M2D number (owner, 2026-12-17: "those are separate events"). */
    rd2Card = { key: { kind: "rd2" }, when: rd2.race.when, live: on.live, flag: on.flag, title: "Race day 2", mine: inWhat || (on.flag || rd2.open ? "" : "Opt in closed"), all: `${rd2.race.venue} · ${fmtInt(rd2.race.meters)} m`, iris: rd2.mine[0]?.format ?? "single" };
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
  const l = races ? lobbies.list : null;
  const seen = new Set<string>();
  const list0: Race[] = !races ? [] : [...(l?.mine ?? []), ...(l?.invites ?? []), ...(l?.open ?? [])].filter((r) => r.state !== "done" && !(r.locked && r.mine === null) && !seen.has(r.id) && !!seen.add(r.id));
  /* IN TIME ORDER (owner, 2026-12-17, of Fig. 231: the live ones across the top, "the next in time order"
     under them). */
  const list: Race[] = list0.sort((a, b) => a.startsAt - b.startsAt);
  /* PULL TO REFRESH (owner's review, 2026-12-16 evening: "a new race only popped in after waiting"): every
     read the tab makes, again, at once. */
  const reload = () => Promise.all([lobbies.reload(), boards.reload(), m2d.reload(), rd1.reload(), rd2Reload(), remote.reload()]).then(() => undefined);
  return { dev, now: live ? month(live, true) : null, m2d: m2dCard && !v?.window.over ? m2dCard : null, race: rd2Card, past, races: list, /* The site has said which races there are. */ racesRead: !races || lobbies.read, racesHad: !!l, racesOff: races && lobbies.off && !l, reload };
}
/* THE BOUNCE (owner, 2026-12-15: "it still bounces a little bit"): the list told the head to go
   at 40 points down on every scroll event, so on a list a little taller than the screen the head
   went, the page grew by its 54 points, the scroll was pulled back under 40 and the head came
   back, over and over. The list now tells it as every other page does (ui.tsx useScrollDir: 80
   points down, held near the end). */
export function EventsScreen({ onOpen, onScrollDir }: { onOpen: (e: EventKey) => void; onScrollDir?: (down: boolean) => void }) {
  const { style: underStyle, ...dir } = useScrollDir(onScrollDir);
  const e = useEvents();
  const devApp = devFor(useSession().me);
  /* The backyard rows on or to come: an empty list outside ROW Dev (live/backyard.ts). */
  const yards = useBackyard().list.filter((y) => y.state !== "over");
  /* The month's card on its peak (MonthLooks.tsx), everyone's since 12-17; ROW Dev can still look at the old one. */
  const monthLookPicked = useMonthLook();
  const monthLook = devApp ? monthLookPicked : 1;
  const pick = useSide();
  /* NOW OR PAST (eventsLook.ts usePast): the head's clock turns this same page to what is over and back. */
  const past = usePast();
  const pastRaces = usePastRaces(past);
  /* A pull reads everything again; the cards' extras too. */
  const [again, setAgain] = useState(0);
  const [pulling, setPulling] = useState(false);
  const refresh = pulled(() => {
    setPulling(true);
    setAgain((n) => n + 1);
    void Promise.all([e.reload(), past ? pastRaces.reload() : Promise.resolve()]).finally(() => setPulling(false));
  });
  const pull = <RefreshControl refreshing={pulling} onRefresh={refresh} tintColor={C.ink} />;
  /* A live race's card keeps up on its own, every five seconds (RaceCards.tsx useRaceExtras); a past one's
     faces are read once. */
  const shownIds = past ? (pastRaces.races ?? []).slice(0, 30).map((p) => p.r.id) : e.races.map((r) => r.id);
  const extras = useRaceExtras(shownIds, !past && e.races.some((r) => raceLive(r)), again);
  /* The switch opens on Races while one is on the water or starts within half an hour, else on Events,
     until the rower picks a side; then it stays where they left it. */
  const hot = e.races.some((r) => raceLive(r) || raceSoon(r));
  const side: Side = pick ?? (hot ? "races" : "events");
  useEffect(() => {
    if (pick === null && e.races.length) setSide(side);
  }, [pick, side, e.races.length]);
  const waited = useRef(!e.racesHad).current;
  const pastWaited = useRef(false);
  if (past && pastRaces.races === null) pastWaited.current = true;
  const whole = useWhole(e.racesHad ? e.races.map((r) => r.id) : null);
  const events = [e.race, e.now, e.m2d].filter((c): c is Card => !!c);
  const eventCards = events.map((c) => (c.figs && monthLook ? <MonthCard key={JSON.stringify(c.key)} f={c.figs} onPress={() => onOpen(c.key)} /> : c.key.kind === "m2d" ? <M2dCard key="m2d" when={c.when} live={!!c.live} mine={c.mine} all={c.all} onPress={() => onOpen(c.key)} /> : <EventCard key={JSON.stringify(c.key)} c={c} dev onPress={() => onOpen(c.key)} />));
  /* BACKYARD ROW AT THE HEAD OF THE EVENTS, ROW DEV'S (owner, 2026-12-17: "an event where people can just
     join"; "On the main screen it needs to have a counter"): the meters event's card, its total live. Not
     mounted, so nothing read, on the store app; over, it is among the past ones (BackyardRow.tsx). */
  const metersCard = devApp ? <BackyardRowCard key="meters" past={past} onPress={() => onOpen({ kind: "meters" })} /> : null;
  const openRace = (id: string) => onOpen({ kind: "race", id });
  const door = useRaceDoor({ onRoom: (r) => openRace(r.id), reload: () => void e.reload() });
  /* THE SAME LIST AS THE RACES PAGE (owner, 2026-12-16 night: "The races page and the events tab's races side
     = the same cards, nearly identical screens"): the live strip over the races by when (LiveRaces.tsx
     RaceList), and the + beside the switch opening start and a code as one (Races.tsx useRaceDoor). With no
     races, the empty side is the call to start one. */
  const noRaces = !e.races.length && e.racesRead;
  const yardCards = yards.map((y) => ({ on: y.state === "on", card: (width?: number) => <BackyardCard key={y.id} y={y} width={width} /> }));
  const raceSide = e.racesOff ? (
    <Unread />
  ) : !(noRaces || (e.races.length > 0 && whole)) ? (
    <View style={{ marginTop: 34 }}>
      <RaceCardSkels />
    </View>
  ) : (
    <Settle waited={waited}>
      {noRaces ? (
        <>
          {yards.map((y) => (
            <BackyardCard key={y.id} y={y} />
          ))}
          <Empty onStart={door.open} />
        </>
      ) : (
        <>
        {/* A CALLOUT, NOT A LITTLE PLUS, ROW DEV'S (owner, 2026-12-17: "I don't think I like that little plus";
            "I'll like a little call out for starting a race"). */}
        {devApp ? (
          <Pressable accessibilityRole="button" onPress={door.open} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, backgroundColor: C.accent, paddingHorizontal: 16, height: 62, marginBottom: 16, opacity: pressed ? 0.8 : 1 })}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: F.black, fontSize: 18, lineHeight: 22, color: C.onAccent }}>Start a race</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.onAccent, opacity: 0.85 }}>Pick a piece and a time</Text>
            </View>
            <Text style={{ fontFamily: F.black, fontSize: 24, color: C.onAccent }}>›</Text>
          </Pressable>
        ) : null}
        <RaceList yards={yardCards} upcoming={e.races.filter((r) => !raceLive(r))} live={e.races.filter((r) => raceLive(r))} card={(r, width) => <RaceCardTicking key={r.id} r={r} x={extras[r.id]} width={width} onPress={() => openRace(r.id)} />} />
        </>
      )}
    </Settle>
  );
  /* THE PAST, IN THE SAME CARDS: the races over with their result, the events over as event cards. */
  const pastRaceCards =
    pastRaces.races === null && pastRaces.off ? (
      <Unread />
    ) : pastRaces.races === null ? (
      <RaceCardSkels />
    ) : (
      <Settle waited={pastWaited.current}>{pastRaces.races.length ? pastRaces.races.map(({ r, result }) => <RaceCard key={r.id} r={r} x={extras[r.id]} result={result} onPress={() => openRace(r.id)} />) : <Text style={[mono(10), { paddingVertical: 14, paddingHorizontal: 4 }]}>No races yet</Text>}</Settle>
    );
  const pastEventCards = e.past.map((c) => (c.figs && monthLook ? <MonthCard key={JSON.stringify(c.key)} f={c.figs} onPress={() => onOpen(c.key)} /> : c.key.kind === "m2d" ? <M2dCard key="m2d" when={c.when} live={!!c.live} mine={c.mine} all={c.all} onPress={() => onOpen(c.key)} /> : <EventCard key={JSON.stringify(c.key)} c={c} dev onPress={() => onOpen(c.key)} />));
  /* EVENTS | RACES, one side at a time (owner, 2026-12-15: "Maybe there's an events and then a races tab or
     something"); the head's clock turns either to what is over. */
  return (
    <ScrollView {...dir} refreshControl={pull} style={[{ flex: 1, backgroundColor: C.paper }, underStyle]} contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
      <Segments side={side} hot={!past && hot} onPick={setSide} plus={!past && side === "races" && !devApp ? door.open : undefined} />
      {side === "events" ? metersCard : null}
      {past ? (side === "events" ? pastEventCards : pastRaceCards) : side === "events" ? eventCards : raceSide}
      {door.el}
    </ScrollView>
  );
}

/* EVENTS | RACES, the switch at the top of look 1; a dot on RACES while one is on or about to be. */
function Segments({ side, hot, onPick, plus }: { side: Side; hot: boolean; onPick: (s: Side) => void; /* The + beside the switch on the Races side (12-16c): start a race or enter a code. */ plus?: () => void }) {
  const seg = (s: Side, label: string) => {
    const on = side === s;
    return (
      <Pressable key={s} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onPick(s)} style={({ pressed }) => ({ flex: 1, height: 34, borderRadius: 9, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6, backgroundColor: on ? C.ink : "transparent", opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 13, letterSpacing: 0.5, color: on ? C.paper : C.gray, textTransform: "uppercase" }}>{label}</Text>
        {s === "races" && hot ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: on ? C.paper : C.accent }} /> : null}
      </Pressable>
    );
  };
  const box = <View style={{ flex: 1, flexDirection: "row", padding: 3, borderRadius: 13, borderWidth: 1, borderColor: isDark() ? "#3a3a3a" : C.line }}>{[seg("events", "Events"), seg("races", "Races")]}</View>;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
      {box}
      {plus ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Start a race or enter a code" onPress={plus} hitSlop={6} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ fontFamily: F.black, fontSize: 23, lineHeight: 25, color: C.onAccent }}>+</Text>
        </Pressable>
      ) : null}
    </View>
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
        /* Its edge kept in the dark look (RaceCards.tsx skin). */
        const k = skin(true);
        const ink = dark ? k.ink : C.ink;
        const gray = dark ? k.gray : C.gray;
        return (
          <Pressable key={JSON.stringify(c.key)} accessibilityRole="button" onPress={() => onOpen(c.key)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: dark ? k.edge : C.line, opacity: pressed ? 0.6 : 1, ...(dark ? { backgroundColor: k.bg, borderWidth: k.edgeW, paddingHorizontal: 14, borderRadius: 12, marginVertical: 6 } : null) })}>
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

/* A card's name, all ink (12-17: no coloured letters). */
function Title({ c, dev, style }: { c: Card; dev?: boolean; style: TextStyle }) {
  return <Text style={style}>{c.title}</Text>;
}

function EventCard({ c, onPress, dev }: { c: Card; onPress: () => void; dev?: boolean }) {
  const special = c.key.kind === "rd2" || c.key.kind === "rd1";
  /* The edge kept in the dark look, ROW Dev's (RaceCards.tsx skin); the store app's as published. */
  const k = skin(special, !!dev);
  /* A race day's flag is everyone's since 12-17. */
  const drawn = special ? <CheckeredFlag ink={k.ink} ground={k.bg} /> : null;
  /* The words keep clear of the art. */
  const room = drawn ? { marginRight: 96 } : null;
  if (c.iris)
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [cardBox(k, pressed), { marginBottom: 12 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <Text numberOfLines={1} style={[mono(10, k.gray), { flexShrink: 1 }]}>{c.when}</Text>
              {c.flag ? <Text style={[mono(c.live ? 12 : 11, special && dev && isDark() ? k.ink : C.accent), { fontFamily: F.monoBold }]}>{c.flag}</Text> : null}
            </View>
            <Title c={c} dev={dev} style={{ fontFamily: F.black, fontSize: 24, lineHeight: 26, color: k.ink, textTransform: "uppercase", marginTop: 6 }} />
            {c.mine ? <Text style={{ fontFamily: F.bold, fontSize: 16, color: k.ink, marginTop: 8 }}>{c.mine}</Text> : null}
            {c.all ? <Text numberOfLines={1} adjustsFontSizeToFit style={[mono(10, k.gray), { marginTop: 8 }]}>{c.all}</Text> : null}
          </View>
          {/* The race day iris, white on black, as the site draws it (RaceDay.tsx Mark). */}
          <Mark format={c.iris} size={96} />
        </View>
      </Pressable>
    );
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [cardBox(k, pressed), { marginBottom: 12 }]}>
      {drawn ? <View pointerEvents="none" style={{ position: "absolute", right: 12, bottom: 12 }}>{drawn}</View> : null}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={mono(10, k.gray)}>{c.when}</Text>
        {c.flag ? <Text style={[mono(c.live ? 12 : 11, special && dev && isDark() ? k.ink : C.accent), { fontFamily: F.monoBold }]}>{c.flag}</Text> : c.live ? <Text style={mono(10, C.accent)}>Live</Text> : null}
      </View>
      <Title c={c} dev={dev} style={{ fontFamily: F.black, fontSize: 24, lineHeight: 26, color: k.ink, textTransform: "uppercase", marginTop: 6 }} />
      {c.mine ? <Text style={[{ fontFamily: F.bold, fontSize: 16, color: k.ink, marginTop: 8 }, room]}>{c.mine}</Text> : null}
      {c.bar !== undefined ? (
        <View style={{ height: 6, borderRadius: 3, backgroundColor: k.track, marginTop: 8, overflow: "hidden" }}>
          <View style={{ width: `${Math.round(c.bar * 100)}%`, height: 6, backgroundColor: k.ink }} />
        </View>
      ) : null}
      {c.all ? <Text numberOfLines={1} adjustsFontSizeToFit style={[mono(10, k.gray), { marginTop: 8 }, room]}>{c.all}</Text> : null}
    </Pressable>
  );
}
