import { db } from "@/lib/db";
import { avatarsFor, blockedIds } from "@/lib/rowSocial";
import { LOBBY_SEL, OPEN_AFTER_MS, SIM_HOST, heatKey, heatOf, lobbiesClosedTo, raceDaysOf, raceWorkoutOf, resultsOf, settle, strangersIn, wonOnMeters, type LobbyRow } from "@/app/row100k/lobbies";
import { bestsAt, simSnapshot, snapOf, type LiveBoat } from "@/app/row100k/raceday2Live";
import { fmtRaceSeconds } from "@/app/row100k/raceday2";
import { simFieldOf } from "@/app/row100k/devSims";
import { asRower, no, yes } from "../../social";

/* THE RACES SIDE OF THE EVENTS TAB (owner, 2026-12-15: "give me a couple different ways that this card
 * here could look ... there's a race happening at this time. Let me click on it"; "there probably needs
 * to be a screen where we can see the races that I've participated in, and also just all the races that
 * have happened or are happening ... I would like to see races that I've competed in ... that's why I
 * want to see my places in races"). Read only; nothing here writes. Live with the races (12-16).
 *
 * GET ?ids=a,b,c    { cards: { [id]: { faces, fastest, leader } } } what a race card may show beyond the
 *                   list (lobbies GET): up to five faces of who is in, the fastest entrant's best at the
 *                   distance, and on the water the leader and their meters
 * GET ?view=history { mine, all } races started in the last 90 days (mine) and 14 days (all; one done that
 *                   nobody rowed is left off): each with
 *                   its rowers, the winner, and the rower's place. Places are READ, not stored: every
 *                   racer's result is kept on their membership (RowLobbyMember meters, seconds, written
 *                   by lobbies/live when they finish); finished first by time, then the rest by meters,
 *                   the order lobbies.ts lobbiesOut uses. On the water, the live store's order. The
 *                   simulator's races (an admin's) are read off their made-up field. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Standing = { name: string; numStr: string; meters: number | null; seconds: number | null; me: boolean };
type HistoryRow = {
  id: string;
  title: string;
  meters: number;
  startsAt: number;
  state: "live" | "done";
  rowers: number;
  place: number | null;
  of: number;
  mine: { meters: number | null; time: string | null } | null;
  winner: { name: string; time: string | null; meters: number | null } | null;
  sim: boolean;
  /* How many came home: a race over that nobody finished is not listed (homeN 0, below). */
  homeN?: number;
  /* Race day's black card on the past side too (12-16b). */
  raceday?: boolean;
  /* THE FIRST THREE (12-16c: past cards "show results"): name, number, and their time, or meters where
     the race is won on meters or they were not home. */
  podium?: { name: string; num: string; time: string | null; meters: number | null }[];
  workout?: ReturnType<typeof raceWorkoutOf>;
};

const num3 = (n: number) => String(n).padStart(3, "0");
const byMeters = (a: Standing, b: Standing) => (b.meters ?? 0) - (a.meters ?? 0);
const byResult = (a: Standing, b: Standing) => (a.seconds !== null && b.seconds !== null ? a.seconds - b.seconds : a.seconds !== null ? -1 : b.seconds !== null ? 1 : (b.meters ?? 0) - (a.meters ?? 0));
const boatsAsStandings = (boats: LiveBoat[], meK: string | null): Standing[] => boats.map((b) => ({ name: b.name, numStr: "", meters: Math.round(b.m), seconds: b.ended ? b.t : null, me: !!meK && b.k === meK }));

/* A race's standings: the simulator's off its field, one on the water off the live store, one done off
   what each racer's phone kept on their membership. */
async function standingsOf(l: LobbyRow, meId: string, members: { participantId: string; meters: number | null; seconds: number | null }[], who: Map<string, { name: string; numStr: string }>): Promise<Standing[]> {
  const at = l.startsAt.getTime();
  const live = Date.now() < at + OPEN_AFTER_MS;
  if (l.hostId === SIM_HOST) {
    const snap = simSnapshot(heatKey(l.num, heatOf(l)), await simFieldOf(l.id), at, 1, undefined, { title: l.title, meters: l.meters });
    return snap ? boatsAsStandings(snap.boats, null) : [];
  }
  if (live) {
    const snap = await snapOf(heatKey(l.num, heatOf(l)), { format: "single", title: l.title, startsAt: at, meters: l.meters }).catch(() => null);
    if (snap?.boats.length) return boatsAsStandings(snap.boats, `l:${meId}`);
  }
  return members.map((m) => ({ ...(who.get(m.participantId) ?? { name: "A rower", numStr: "" }), meters: m.meters, seconds: m.seconds, me: m.participantId === meId })).sort(wonOnMeters(raceWorkoutOf(l)) ? byMeters : byResult);
}

export async function GET(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (lobbiesClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const q = new URL(req.url).searchParams;

  if (q.get("view") === "history") {
    const now = Date.now();
    const [blocked, myRows] = await Promise.all([blockedIds(me.id).catch(() => [] as string[]), db.rowLobbyMember.findMany({ where: { participantId: me.id, joinedAt: { not: null } }, select: { lobbyId: true } })]);
    const hidden = viewer.isAdmin ? blocked : [...blocked, SIM_HOST];
    const [mineL, allL] = await Promise.all([
      /* A made-up race he opted into in ROW Dev is not one of his races in the store app (owner, 2026-12-17: "Like in prod, there's a past race that shows up ... None of this data is real"). */
      db.rowLobby.findMany({ where: { id: { in: myRows.map((m) => m.lobbyId) }, ...(viewer.isAdmin ? {} : { hostId: { not: SIM_HOST } }), cancelledAt: null, startsAt: { lte: new Date(now), gt: new Date(now - 90 * 86_400_000) } }, select: LOBBY_SEL, orderBy: { startsAt: "desc" }, take: 60 }),
      db.rowLobby.findMany({ where: { cancelledAt: null, OR: [{ private: false }, { passHash: { not: null } }], hostId: { notIn: hidden }, startsAt: { lte: new Date(now), gt: new Date(now - 14 * 86_400_000) } }, select: LOBBY_SEL, orderBy: { startsAt: "desc" }, take: 60 }),
    ]);
    const lobbies = new Map<string, LobbyRow>([...mineL, ...allL].map((l) => [l.id, l]));
    /* Asked for together (12-17). `ended`: a race the site has called (lobbies.ts closeIfOver: everyone
       home, everyone left, the limit) is done, whatever the clock says (owner, 2026-12-16: a race whose
       rowers all left "should go away"). */
    const [inAll, ended, racedays] = await Promise.all([
      db.rowLobbyMember.findMany({ where: { lobbyId: { in: [...lobbies.keys()] }, joinedAt: { not: null } }, select: { lobbyId: true, participantId: true, meters: true, seconds: true } }),
      resultsOf([...lobbies.keys()]).catch(() => new Map<string, unknown>()) as Promise<Map<string, unknown>>,
      raceDaysOf([...lobbies.keys()]).catch(() => new Set<string>()),
    ]);
    const strange = await strangersIn(inAll.map((m) => m.participantId));
    const members = inAll.filter((m) => !strange.has(m.participantId));
    const people = await db.rowParticipant.findMany({ where: { id: { in: [...new Set(members.map((m) => m.participantId))] } }, select: { id: true, displayName: true, rowerNumber: true } });
    const who = new Map(people.map((p) => [p.id, { name: p.displayName, numStr: num3(p.rowerNumber) }]));
    /* JUDGED AS LISTED (12-16c, the bug: "2 races he opted out of still listed live"): a race on the
       water nobody has read since its rowers left, or never connected, is called here (lobbies.ts
       settle), not left "live" until its hour is up. */
    await Promise.all(
      [...lobbies.values()]
        .filter((l) => l.hostId !== SIM_HOST && !ended.has(l.id) && now >= l.startsAt.getTime() + 20_000 && now < l.startsAt.getTime() + OPEN_AFTER_MS)
        .slice(0, 10)
        .map(async (l) => {
          const r = await settle(l).catch(() => null);
          if (r) ended.set(l.id, r);
        }),
    );
    const rows = new Map<string, HistoryRow>();
    const sts = new Map(await Promise.all([...lobbies.values()].map(async (l) => [l.id, await standingsOf(l, me.id, members.filter((m) => m.lobbyId === l.id), who)] as const)));
    for (const l of lobbies.values()) {
      const ms = members.filter((m) => m.lobbyId === l.id);
      const st = sts.get(l.id)!;
      const at = l.startsAt.getTime();
      const meAt = st.findIndex((s) => s.me);
      const rowed = (s: Standing) => s.seconds !== null || (s.meters ?? 0) > 0;
      const first = st[0] && rowed(st[0]) ? st[0] : null;
      rows.set(l.id, {
        id: l.id,
        title: l.title,
        meters: l.meters,
        startsAt: at,
        state: now < at + OPEN_AFTER_MS && !ended.has(l.id) ? "live" : "done",
        rowers: l.hostId === SIM_HOST ? st.length : ms.length,
        /* A place only for a racer who rowed: in and never started is no place. */
        place: meAt >= 0 && rowed(st[meAt]) ? meAt + 1 : null,
        /* Out of everyone in it, as the line under it counts them ("3rd of 10"). */
        of: st.length,
        mine: meAt >= 0 ? { meters: st[meAt].meters, time: st[meAt].seconds !== null ? fmtRaceSeconds(st[meAt].seconds as number) : null } : null,
        winner: first ? { name: first.name, time: first.seconds !== null ? fmtRaceSeconds(first.seconds) : null, meters: first.meters } : null,
        sim: l.hostId === SIM_HOST,
        homeN: st.filter((x) => x.seconds !== null).length,
        raceday: racedays.has(l.id),
        podium: st.filter(rowed).slice(0, 3).map((x) => ({ name: x.name, num: x.numStr, time: x.seconds !== null && !wonOnMeters(raceWorkoutOf(l)) ? fmtRaceSeconds(x.seconds) : null, meters: x.meters })),
        workout: raceWorkoutOf(l),
      });
    }
    const inIds = new Set(mineL.map((l) => l.id));
    const byStart = (a: HistoryRow, b: HistoryRow) => b.startsAt - a.startsAt;
    /* NO PAST RACE NOBODY FINISHED (owner, 2026-12-16 night: "I can probably drop past races where no one
       rowed. Like if no one completed it, then we can probably drop it"): a race over with nobody home
       (emptied, everyone left, nobody finished; a cancelled one was never read) is left off the past,
       mine and everyone's alike. Nothing is deleted; it is not listed. One on the water stays. */
    const listed = (r: HistoryRow) => r.state === "live" || (r.homeN ?? 0) > 0;
    return yes({ mine: [...rows.values()].filter((r) => inIds.has(r.id) && listed(r)).sort(byStart), all: allL.map((l) => rows.get(l.id)!).filter((r) => r && listed(r) && (r.state === "live" || r.winner)).sort((a, b) => (a.state === b.state ? b.startsAt - a.startsAt : a.state === "live" ? -1 : 1)) });
  }

  /* THE CARDS' EXTRAS for the races the list already shows. */
  const ids = (q.get("ids") ?? "").split(",").map((s) => s.trim()).filter((s) => /^[a-z0-9]{1,40}$/i.test(s)).slice(0, 30);
  if (!ids.length) return yes({ cards: {} });
  /* TWO TRIPS, then the bests, one read a distance (12-17): it was one race after another, each asking who
     may see it and every racer's best by itself. `everyone` holds the not-in too: an invite opens a private
     race (lobbies.ts mayView, the same rule, for the list at once). */
  const [found, everyone, blocked] = await Promise.all([
    db.rowLobby.findMany({ where: { id: { in: ids }, cancelledAt: null }, select: LOBBY_SEL }),
    db.rowLobbyMember.findMany({ where: { lobbyId: { in: ids } }, select: { lobbyId: true, participantId: true, meters: true, seconds: true, joinedAt: true, declinedAt: true }, orderBy: { joinedAt: "asc" } }),
    blockedIds(me.id).catch(() => [] as string[]),
  ]);
  const may = (l: LobbyRow) => l.hostId === me.id || (!blocked.includes(l.hostId) && (!l.private || !!l.passHash || everyone.some((m) => m.lobbyId === l.id && m.participantId === me.id && !m.declinedAt)));
  const ls = found.filter((l) => (l.hostId !== SIM_HOST || viewer.isAdmin) && may(l));
  const inAll = everyone.filter((m) => m.joinedAt && ls.some((l) => l.id === m.lobbyId));
  const strange = await strangersIn(inAll.map((m) => m.participantId));
  const members = inAll.filter((m) => !strange.has(m.participantId));
  const pids = [...new Set(members.map((m) => m.participantId))];
  const firstOf = (id: string) => members.filter((m) => m.lobbyId === id).slice(0, 40).map((m) => m.participantId);
  const byDist = new Map<number, string[]>();
  for (const l of ls) if (l.hostId !== SIM_HOST && raceWorkoutOf(l).kind === "distance") byDist.set(l.meters, [...(byDist.get(l.meters) ?? []), ...firstOf(l.id)]);
  const [people, faces, bestRows] = await Promise.all([
    db.rowParticipant.findMany({ where: { id: { in: pids } }, select: { id: true, displayName: true, rowerNumber: true, division: true } }),
    avatarsFor(pids),
    Promise.all([...byDist].map(async ([m, who2]) => [m, await bestsAt(who2, m)] as const)),
  ]);
  const bestsOf = new Map(bestRows);
  const who = new Map(people.map((p) => [p.id, { name: p.displayName, numStr: num3(p.rowerNumber) }]));
  /* THE FIELD (owner, 2026-12-16 night: cards need "more MEAT"; "upcoming could show the fastest in the field
     (top 3, or fastest man and woman)"): of who is in, the three best at the race's distance on ROW, and the
     fastest man and woman (the rower's division, M or F). A race by the clock has no best to read: none. */
  type Fast = { name: string; num: string; avatar: string | null; time: string; div: string };
  const divs = new Map(people.map((p) => [p.id, p.division]));
  const cards: Record<string, { faces: { name: string; num: string; avatar: string | null }[]; fastest: { name: string; time: string } | null; leader: { name: string; meters: number; time: string | null; pace: number; ended: boolean } | null; field?: Fast[]; man?: Fast | null; woman?: Fast | null }> = {};
  const extra: Record<string, { field: Fast[]; man: Fast | null; woman: Fast | null }> = {};
  await Promise.all(ls.map(async (l) => {
    const at = l.startsAt.getTime();
    const onWater = Date.now() >= at && Date.now() < at + OPEN_AFTER_MS;
    const ms = members.filter((m) => m.lobbyId === l.id);
    let fastest: { name: string; time: string } | null = null;
    /* THE LEADER, with their pace (owner, 2026-12-16: "the leader is at this many meters ... it's not
       updating unless I have it open"): the card carries them on at it between reads (RaceCards.tsx). */
    let leader: { name: string; meters: number; time: string | null; pace: number; ended: boolean } | null = null;
    let fs: { name: string; num: string; avatar: string | null }[] = [];
    if (l.hostId === SIM_HOST) {
      const snap = simSnapshot(heatKey(l.num, heatOf(l)), await simFieldOf(l.id), at, 1, undefined, { title: l.title, meters: l.meters });
      const boats = snap?.boats ?? [];
      fs = boats.slice(0, 5).map((b) => ({ name: b.name, num: "", avatar: null }));
      const bests = boats.map((b) => b.best).filter((b): b is string => !!b);
      if (bests.length) fastest = { name: "", time: [...bests].sort((a, b) => a.split(":").reduce((x, y) => x * 60 + Number(y), 0) - b.split(":").reduce((x, y) => x * 60 + Number(y), 0))[0] };
      /* The simulator's field: its made-up bests, a division off the name's place in it. */
      const secs = (t: unknown) => String(t).split(":").reduce((acc, x) => acc * 60 + Number(x), 0);
      const sb = boats.filter((b) => !!b.best).sort((a, b) => secs(a.best) - secs(b.best));
      const sf = (b: (typeof boats)[number], i: number): Fast => ({ name: b.name, num: "", avatar: null, time: String(b.best), div: i % 2 ? "F" : "M" });
      extra[l.id] = { field: sb.slice(0, 3).map(sf), man: sb[0] ? sf(sb[0], 0) : null, woman: sb[1] ? sf(sb[1], 1) : null };
      if (onWater && boats[0] && boats[0].m > 0) leader = { name: boats[0].name, meters: Math.round(boats[0].m), time: boats[0].ended ? fmtRaceSeconds(boats[0].t) : null, pace: boats[0].pace, ended: boats[0].ended };
    } else {
      fs = ms.slice(0, 5).map((m) => ({ name: who.get(m.participantId)?.name ?? "A rower", num: who.get(m.participantId)?.numStr ?? "", avatar: faces.get(m.participantId) ?? null }));
      const bests = raceWorkoutOf(l).kind === "distance" ? firstOf(l.id).map((pid) => ({ pid, s: bestsOf.get(l.meters)?.get(pid) ?? null })) : [];
      const ranked = bests.filter((b): b is { pid: string; s: number } => b.s !== null).sort((a, b) => a.s - b.s);
      const top = ranked[0];
      if (top) fastest = { name: who.get(top.pid)?.name ?? "", time: fmtRaceSeconds(top.s) };
      const fast = (b: { pid: string; s: number }): Fast => ({ name: who.get(b.pid)?.name ?? "A rower", num: who.get(b.pid)?.numStr ?? "", avatar: faces.get(b.pid) ?? null, time: fmtRaceSeconds(b.s), div: divs.get(b.pid) ?? "X" });
      extra[l.id] = { field: ranked.slice(0, 3).map(fast), man: ranked.find((b) => divs.get(b.pid) === "M") ? fast(ranked.find((b) => divs.get(b.pid) === "M")!) : null, woman: ranked.find((b) => divs.get(b.pid) === "F") ? fast(ranked.find((b) => divs.get(b.pid) === "F")!) : null };
      if (onWater) {
        const snap = await snapOf(heatKey(l.num, heatOf(l)), { format: "single", title: l.title, startsAt: at, meters: l.meters }).catch(() => null);
        const b = snap?.boats[0];
        if (b && b.m > 0) leader = { name: b.name, meters: Math.round(b.m), time: b.ended ? fmtRaceSeconds(b.t) : null, pace: b.pace, ended: b.ended };
      }
    }
    cards[l.id] = { faces: fs, fastest, leader, ...(extra[l.id] ?? {}) };
  }));
  return yes({ cards, now: Date.now() });
}
