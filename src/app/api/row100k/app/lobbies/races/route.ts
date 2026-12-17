import { db } from "@/lib/db";
import { avatarsFor, blockedIds } from "@/lib/rowSocial";
import { LOBBY_SEL, OPEN_AFTER_MS, SIM_HOST, heatKey, heatOf, lobbiesClosedTo, mayView, raceDaysOf, resultsOf, type LobbyRow } from "@/app/row100k/lobbies";
import { bestAt, simSnapshot, snapOf, type LiveBoat } from "@/app/row100k/raceday2Live";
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
};

const num3 = (n: number) => String(n).padStart(3, "0");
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
  return members.map((m) => ({ ...(who.get(m.participantId) ?? { name: "A rower", numStr: "" }), meters: m.meters, seconds: m.seconds, me: m.participantId === meId })).sort(byResult);
}

export async function GET(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (lobbiesClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const q = new URL(req.url).searchParams;

  if (q.get("view") === "history") {
    const now = Date.now();
    const blocked = await blockedIds(me.id).catch(() => [] as string[]);
    const hidden = viewer.isAdmin ? blocked : [...blocked, SIM_HOST];
    const myRows = await db.rowLobbyMember.findMany({ where: { participantId: me.id, joinedAt: { not: null } }, select: { lobbyId: true } });
    const [mineL, allL] = await Promise.all([
      db.rowLobby.findMany({ where: { id: { in: myRows.map((m) => m.lobbyId) }, cancelledAt: null, startsAt: { lte: new Date(now), gt: new Date(now - 90 * 86_400_000) } }, select: LOBBY_SEL, orderBy: { startsAt: "desc" }, take: 60 }),
      db.rowLobby.findMany({ where: { cancelledAt: null, OR: [{ private: false }, { passHash: { not: null } }], hostId: { notIn: hidden }, startsAt: { lte: new Date(now), gt: new Date(now - 14 * 86_400_000) } }, select: LOBBY_SEL, orderBy: { startsAt: "desc" }, take: 60 }),
    ]);
    const lobbies = new Map<string, LobbyRow>([...mineL, ...allL].map((l) => [l.id, l]));
    const members = await db.rowLobbyMember.findMany({ where: { lobbyId: { in: [...lobbies.keys()] }, joinedAt: { not: null } }, select: { lobbyId: true, participantId: true, meters: true, seconds: true } });
    const people = await db.rowParticipant.findMany({ where: { id: { in: [...new Set(members.map((m) => m.participantId))] } }, select: { id: true, displayName: true, rowerNumber: true } });
    const who = new Map(people.map((p) => [p.id, { name: p.displayName, numStr: num3(p.rowerNumber) }]));
    /* A race the site has called (lobbies.ts closeIfOver: everyone home, everyone left, the limit) is
       done, whatever the clock says (owner, 2026-12-16: a race whose rowers all left "should go away"). */
    const ended = await resultsOf([...lobbies.keys()]).catch(() => new Map<string, unknown>());
    const rows = new Map<string, HistoryRow>();
    const racedays = await raceDaysOf([...lobbies.keys()]).catch(() => new Set<string>());
    for (const l of lobbies.values()) {
      const ms = members.filter((m) => m.lobbyId === l.id);
      const st = await standingsOf(l, me.id, ms, who);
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
  const ls = await db.rowLobby.findMany({ where: { id: { in: ids }, cancelledAt: null }, select: LOBBY_SEL });
  const members = await db.rowLobbyMember.findMany({ where: { lobbyId: { in: ls.map((l) => l.id) }, joinedAt: { not: null } }, select: { lobbyId: true, participantId: true, meters: true, seconds: true, joinedAt: true }, orderBy: { joinedAt: "asc" } });
  const pids = [...new Set(members.map((m) => m.participantId))];
  const [people, faces] = await Promise.all([db.rowParticipant.findMany({ where: { id: { in: pids } }, select: { id: true, displayName: true, rowerNumber: true } }), avatarsFor(pids)]);
  const who = new Map(people.map((p) => [p.id, { name: p.displayName, numStr: num3(p.rowerNumber) }]));
  const cards: Record<string, { faces: { name: string; num: string; avatar: string | null }[]; fastest: { name: string; time: string } | null; leader: { name: string; meters: number; time: string | null; pace: number; ended: boolean } | null }> = {};
  for (const l of ls) {
    if ((l.hostId === SIM_HOST && !viewer.isAdmin) || !(await mayView(l, me.id))) continue;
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
      if (bests.length) fastest = { name: "", time: bests.sort()[0] };
      if (onWater && boats[0] && boats[0].m > 0) leader = { name: boats[0].name, meters: Math.round(boats[0].m), time: boats[0].ended ? fmtRaceSeconds(boats[0].t) : null, pace: boats[0].pace, ended: boats[0].ended };
    } else {
      fs = ms.slice(0, 5).map((m) => ({ name: who.get(m.participantId)?.name ?? "A rower", num: who.get(m.participantId)?.numStr ?? "", avatar: faces.get(m.participantId) ?? null }));
      const bests = await Promise.all(ms.slice(0, 40).map(async (m) => ({ pid: m.participantId, s: await bestAt(m.participantId, l.meters) })));
      const top = bests.filter((b): b is { pid: string; s: number } => b.s !== null).sort((a, b) => a.s - b.s)[0];
      if (top) fastest = { name: who.get(top.pid)?.name ?? "", time: fmtRaceSeconds(top.s) };
      if (onWater) {
        const snap = await snapOf(heatKey(l.num, heatOf(l)), { format: "single", title: l.title, startsAt: at, meters: l.meters }).catch(() => null);
        const b = snap?.boats[0];
        if (b && b.m > 0) leader = { name: b.name, meters: Math.round(b.m), time: b.ended ? fmtRaceSeconds(b.t) : null, pace: b.pace, ended: b.ended };
      }
    }
    cards[l.id] = { faces: fs, fastest, leader };
  }
  return yes({ cards, now: Date.now() });
}
