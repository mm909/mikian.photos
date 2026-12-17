import { useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View, type TextStyle } from "react-native";
import { pulled } from "../buzz";
import { api, peek, type BoardData } from "../api";
import { devFor } from "../arcade/gate";
import { useSession } from "../session";
import { C, F, fmtInt, isDark } from "../theme";
import { useLoad, useScrollDir } from "../ui";
import { monthMark, useBoardMonth } from "./Board";
import { LOBBIES_PATH, OpenSheet, type LobbyList } from "./Lobbies";
import { M2D_PATH, type M2dView } from "./M2D";
import { Mark, useRaceDay, type RaceState } from "./RaceDay";
import { RD1_PATH, type Rd1Board } from "./RaceDay1";
import { cardBox, raceLive, raceSoon, rankJoinable, RaceCard, RaceCardTicking, skin, usePastRaces, useRaceExtras, type Race } from "./RaceCards";
import { RaceList } from "./LiveRaces";
import { useRaceDoor } from "./Races";
import { setPast, setSide, useCardLook, useMonthLook, usePast, useSide, useSplit, type Side } from "./eventsLook";
import { CheckeredFlag, Presents } from "./EventArt";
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

export type EventKey = { kind: "rd2" } | { kind: "rd1" } | { kind: "m2d" } | { kind: "month"; key: string } | { kind: "past" } | { kind: "race"; id: string } | { kind: "history" };
type Card = { key: EventKey; when: string; live: boolean; title: string; mine: string; bar?: number; all: string; flag?: string; /* The month on the water, in numbers, for ROW Dev's card of it (MonthLooks.tsx). */ figs?: MonthFigs; /* Race day 2's card (12-16c): M2D's meters and dollars, everyone's, and the iris's kind. */ m2d?: { meters: number; dollars: number } | null; iris?: "single" | "double" };
export type { Race } from "./RaceCards";

const D = { paper: "#000000", ink: "#F5F5F5", gray: "#8C8C8C" };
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
  const lobbies = useLoad(() => (races ? api<LobbyList>(LOBBIES_PATH) : Promise.resolve(null)), [mine, races], races ? LOBBIES_PATH : null);
  /* Race from anywhere stays the dev app's alone (race day's next round): whether the rower races remote. */
  const remoteOn = devFor(me);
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
    /* THE IRIS AND M2D ON RACE DAY 2'S CARD (owner, 2026-12-16 night: "add a white-and-black IRIS on the right
       (room for it); show M2D meters rowed for everyone and the dollars"). */
    rd2Card = { key: { kind: "rd2" }, when: rd2.race.when, live: on.live, flag: on.flag, title: "Race day 2", mine: inWhat || (on.flag ? "" : rd2.open ? "Opt in ›" : "Opt in closed"), all: `${rd2.race.venue} · ${fmtInt(rd2.race.meters)} m`, m2d: v ? { meters: v.totals.meters, dollars: v.totals.total ?? v.totals.raised } : null, iris: rd2.mine[0]?.format ?? "single" };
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
  const list0: Race[] = !races ? [] : [...(l?.mine ?? []), ...(l?.invites ?? []), ...(l?.open ?? [])].filter((r) => r.state !== "done" && !seen.has(r.id) && !!seen.add(r.id));
  /* JOINABLE FIRST, BEST FIRST (owner, 2026-12-15: he should not scroll past live races to find one to
     opt into; RaceCards.tsx rankJoinable), then the live ones and those closing, the soonest first. */
  const joinable = rankJoinable(list0);
  const list: Race[] = [...joinable, ...list0.filter((r) => !joinable.includes(r)).sort((a, b) => a.startsAt - b.startsAt)];
  /* PULL TO REFRESH (owner's review, 2026-12-16 evening: "a new race only popped in after waiting"): every
     read the tab makes, again, at once. */
  const reload = () => Promise.all([lobbies.reload(), boards.reload(), m2d.reload(), rd1.reload(), rd2Reload(), remote.reload()]).then(() => undefined);
  return { dev, now: live ? month(live, true) : null, m2d: m2dCard && !v?.window.over ? m2dCard : null, race: rd2Card, past, races: list, reload };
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
  /* LIVE 12-16 with the default split (Switch) and card; ROW Dev keeps its pickers. */
  const devApp = devFor(useSession().me);
  const splitPicked = useSplit();
  const lookPicked = useCardLook();
  const split = devApp ? splitPicked : 1;
  const look = devApp ? lookPicked : 1;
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
  /* START A RACE from the tab (owner's review, 2026-12-16 evening: "A make-a-race CTA (at least when
     empty)"): the start sheet, then the race's room at once. */
  const [making, setMaking] = useState(false);
  /* A live race's card keeps up on its own, every five seconds (RaceCards.tsx useRaceExtras); a past one's
     faces are read once. */
  const shownIds = past ? (pastRaces.races ?? []).slice(0, 30).map((p) => p.r.id) : e.races.map((r) => r.id);
  const extras = useRaceExtras(e.dev ? shownIds : [], !past && e.races.some((r) => raceLive(r)), again);
  /* The switch opens on Races while one is on the water or starts within half an hour, else on Events,
     until the rower picks a side; then it stays where they left it. */
  const hot = e.races.some((r) => raceLive(r) || raceSoon(r));
  const side: Side = pick ?? (hot ? "races" : "events");
  useEffect(() => {
    if (e.dev && split === 1 && pick === null && e.races.length) setSide(side);
  }, [e.dev, split, pick, side, e.races.length]);
  if (!e.dev)
    return (
      <ScrollView {...dir} refreshControl={pull} style={[{ flex: 1, backgroundColor: C.paper }, underStyle]} contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
        <Cards e={e} onOpen={onOpen} />
        <PastLine onOpen={onOpen} />
      </ScrollView>
    );
  const events = [e.race, e.now, e.m2d].filter((c): c is Card => !!c);
  const eventCards = events.map((c) => (c.figs && monthLook ? <MonthCard key={JSON.stringify(c.key)} f={c.figs} onPress={() => onOpen(c.key)} /> : <EventCard key={JSON.stringify(c.key)} c={c} dev art={devApp} onPress={() => onOpen(c.key)} />));
  const openRace = (id: string) => onOpen({ kind: "race", id });
  const door = useRaceDoor({ onRoom: (r) => openRace(r.id), reload: () => void e.reload() });
  const start = making ? (
    <OpenSheet
      onClose={() => {
        setMaking(false);
        void e.reload();
      }}
      onOpen={(b) => api<Record<string, unknown>>(LOBBIES_PATH, { body: { action: "open", ...b } })}
      /* The sheet gone first: one Modal going while another comes is a race iOS can lose. */
      onMade={(r) => setTimeout(() => openRace(r.id), 500)}
    />
  ) : null;
  /* THE CALL TO MAKE ONE: with no races, the empty side is the call, big; with races, a quiet line at
     the foot of the list, under what is on. */
  const startBig = (
    <View style={{ paddingVertical: 24, paddingHorizontal: 4 }}>
      <Text style={{ fontFamily: F.black, fontSize: 26, lineHeight: 30, color: C.ink }}>No races on.</Text>
      <Pressable accessibilityRole="button" onPress={() => setMaking(true)} style={({ pressed }) => ({ marginTop: 16, height: 56, borderRadius: 12, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 18, color: C.onAccent, textTransform: "uppercase" }}>Start a race</Text>
      </Pressable>
    </View>
  );
  const startSmall = (
    <Pressable accessibilityRole="button" onPress={() => setMaking(true)} style={({ pressed }) => ({ marginTop: 6, height: 52, borderRadius: 12, borderWidth: 1.5, borderColor: C.accent, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 20, lineHeight: 22, color: C.accent }}>+</Text>
      <Text style={{ fontFamily: F.black, fontSize: 16, color: C.accent, textTransform: "uppercase" }}>Start a race</Text>
    </Pressable>
  );
  const raceCards = (width?: number) => e.races.map((r) => <RaceCardTicking key={r.id} r={r} x={extras[r.id]} look={look} width={width} onPress={() => openRace(r.id)} />);
  /* THE SAME LIST AS THE RACES PAGE (owner, 2026-12-16 night: "The races page and the events tab's races side
     = the same cards, nearly identical screens"): the live strip over the races by when (LiveRaces.tsx
     RaceList), and the + beside the switch opening start and a code as one (Races.tsx useRaceDoor). */
  const raceList = (
    <RaceList
      upcoming={e.races.filter((r) => !raceLive(r))}
      live={e.races.filter((r) => raceLive(r))}
      foot={door.foot}
      card={(r, width, inStrip) => <RaceCardTicking key={r.id} r={r} x={extras[r.id]} look={look} width={width} inStrip={inStrip} onPress={() => openRace(r.id)} />}
    />
  );
  const none = startBig;
  /* THE PAST, IN THE SAME CARDS: the races over with their result, the events over as event cards. */
  const pastRaceCards = pastRaces.races === null ? <Text style={[mono(10), { paddingVertical: 14, paddingHorizontal: 4 }]}>…</Text> : pastRaces.races.length ? pastRaces.races.map(({ r, result }) => <RaceCard key={r.id} r={r} x={extras[r.id]} look={1} result={result} onPress={() => openRace(r.id)} />) : <Text style={[mono(10), { paddingVertical: 14, paddingHorizontal: 4 }]}>No races yet</Text>;
  const pastEventCards = e.past.map((c) => (c.figs && monthLook ? <MonthCard key={JSON.stringify(c.key)} f={c.figs} onPress={() => onOpen(c.key)} /> : <EventCard key={JSON.stringify(c.key)} c={c} dev art={devApp} onPress={() => onOpen(c.key)} />));
  if (past)
    return (
      <ScrollView {...dir} refreshControl={pull} style={[{ flex: 1, backgroundColor: C.paper }, underStyle]} contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
        {split === 1 ? (
          <>
            <Segments side={side} hot={false} onPick={setSide} />
            {side === "events" ? pastEventCards : pastRaceCards}
          </>
        ) : (
          <>
            <Heading text="Races" more="Now" onMore={() => setPast(false)} first />
            {pastRaceCards}
            <Heading text="Events" />
            {pastEventCards}
          </>
        )}
      </ScrollView>
    );
  return (
    <ScrollView {...dir} refreshControl={pull} style={[{ flex: 1, backgroundColor: C.paper }, underStyle]} contentContainerStyle={{ padding: 20, paddingBottom: 140 }}>
      {start}
      {split === 1 ? (
        /* 1 · SWITCH (owner, 2026-12-15: "Maybe there's an events and then a races tab or something"):
           EVENTS | RACES, one side at a time; the head's Past opens the side's history. */
        <>
          <Segments side={side} hot={hot} onPick={setSide} plus={side === "races" ? door.open : undefined} />
          {side === "events" ? eventCards : e.races.length ? raceList : none}
          {side === "races" ? door.el : null}
        </>
      ) : split === 2 ? (
        /* 2 · SECTIONS: both on one page, races first ("races go above these ones"); history and past on
           the headings, the bell left where it was. */
        <>
          <Heading text="Races" more="Past" onMore={() => setPast(true)} first />
          {e.races.length ? [...raceCards(), <View key="start">{startSmall}</View>] : none}
          <Heading text="Events" />
          {eventCards}
        </>
      ) : (
        /* 3 · STRIP: the races slide sideways over the events; the head's Past is the events' past, the
           strip's last tile the races'. */
        <>
          <Heading text="Races" more="Past" onMore={() => setPast(true)} first />
          {e.races.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginBottom: 10 }} contentContainerStyle={{ paddingHorizontal: 20 }}>
              {raceCards(e.races.length === 1 ? 350 : 290)}
            </ScrollView>
          ) : (
            none
          )}
          <Heading text="Events" />
          {eventCards}
        </>
      )}
    </ScrollView>
  );
}

/* EVENTS | RACES, the switch at the top of look 1; a dot on RACES while one is on or about to be. */
function Segments({ side, hot, onPick, plus }: { side: Side; hot: boolean; onPick: (s: Side) => void; /* The + beside the switch on the Races side (12-16c): start a race or enter a code. */ plus?: () => void }) {
  const seg = (s: Side, label: string) => {
    const on = side === s;
    return (
      <Pressable key={s} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onPick(s)} style={({ pressed }) => ({ flex: 1, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6, backgroundColor: on ? C.ink : "transparent", opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ fontFamily: F.black, fontSize: 14, letterSpacing: 0.6, color: on ? C.paper : C.gray, textTransform: "uppercase" }}>{label}</Text>
        {s === "races" && hot ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: on ? C.paper : C.accent }} /> : null}
      </Pressable>
    );
  };
  const box = <View style={{ flex: 1, flexDirection: "row", padding: 3, borderRadius: 13, borderWidth: 1, borderColor: isDark() ? "#3a3a3a" : C.line }}>{[seg("events", "Events"), seg("races", "Races")]}</View>;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}>
      {box}
      {plus ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Start a race or enter a code" onPress={plus} hitSlop={6} style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ fontFamily: F.black, fontSize: 26, lineHeight: 28, color: C.onAccent }}>+</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* A section's name, and at its right the way to what is over. */
function Heading({ text, more, onMore, first }: { text: string; more?: string; onMore?: () => void; first?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: first ? 0 : 18, marginBottom: 10, paddingHorizontal: 4 }}>
      <Text style={{ fontFamily: F.black, fontSize: 18, color: C.ink, textTransform: "uppercase" }}>{text}</Text>
      {more && onMore ? (
        <Pressable accessibilityRole="button" onPress={onMore} hitSlop={10} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
          <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.accent }}>{`${more} ›`}</Text>
        </Pressable>
      ) : null}
    </View>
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

/* THE STORE APP'S CARDS: this month, M2D, race day 2, as published. */
function Cards({ e, onOpen }: { e: Ev; onOpen: (k: EventKey) => void }) {
  const cards = [e.now, e.m2d, e.race].filter((c): c is Card => !!c);
  return (
    <>
      {cards.map((c) => (
        <EventCard key={JSON.stringify(c.key)} c={c} onPress={() => onOpen(c.key)} />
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

function EventCard({ c, onPress, dev, art }: { c: Card; onPress: () => void; dev?: boolean; /* ROW Dev's: the card's own art at its foot (EventArt.tsx), presents for M2D, the checkered flag for a race day. */ art?: boolean }) {
  const special = c.key.kind === "rd2" || c.key.kind === "rd1";
  /* The edge kept in the dark look, ROW Dev's (RaceCards.tsx skin); the store app's as published. */
  const k = skin(special, !!dev);
  const drawn = !art ? null : c.key.kind === "m2d" ? <Presents /> : special ? <CheckeredFlag ink={k.ink} ground={k.bg} /> : null;
  /* The words keep clear of the art. */
  const room = drawn ? { marginRight: 96 } : null;
  if (c.iris)
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [cardBox(k, pressed), { marginBottom: 10 }]}>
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
        {c.m2d ? (
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 14, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderColor: "#262626" }}>
            <Text style={mono(10, k.gray)}>
              M<Text style={{ color: C.accent }}>2</Text>D
            </Text>
            <Text style={{ fontFamily: F.black, fontSize: 18, color: k.ink, fontVariant: ["tabular-nums"] }}>{`${fmtInt(c.m2d.meters)} m`}</Text>
            <Text style={{ fontFamily: F.black, fontSize: 18, color: k.ink, fontVariant: ["tabular-nums"] }}>{money0(c.m2d.dollars)}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [cardBox(k, pressed), { marginBottom: 10 }]}>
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
