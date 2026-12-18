import { useEffect, useRef, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { api, viewAs, type Person } from "../api";
import { clubRowing, useClub } from "../club";
import { useClubField } from "../erg/liveRace";
import type { Erg } from "../erg/useErg";

/* WATCHING A ROWER LIVE (owner, 2026-11-29): "when someone is rowing live,
 * show them as LIVE. Tap them and see their current live stats and where
 * they are in the game", not their exact screen; on his iPad, passed
 * around, to show people "where he's at, what he's doing, what the race
 * looks like". Phones and iPads both, read from three to six feet.
 *
 *   THE BEAT (useLiveBeat, held at the app's root beside the live race's
 *   feed): every two seconds while this phone's PM5 is rowing, the
 *   monitor's numbers and the page in front of the rower with the game's
 *   summary go to api/row100k/app/live/beat; once more with ended: true at
 *   the end. Never a demo row, and never while the owner views the app as
 *   a rower (nothing is saved then, and he is not that rower).
 *
 *   WHO IS ON THE WATER (useLiveNow): api/row100k/app/live/now, read every
 *   ten seconds while something that shows it is in view (the feed's
 *   ROWING NOW strip, a profile's LIVE mark). Anything else may read what
 *   was last heard (useIsLive) without asking.
 *
 *   ONE ROWER (screens/Watch.tsx): api/row100k/app/live/watch?num=, every
 *   two seconds.
 *
 * WHAT THE GAME IS DOING is said by the screens that draw it, into
 * `liveView` here, and the beat reads it as it goes: the monitor names the
 * page in front (RowScreen.tsx), the race its place and its gaps
 * (GhostRace.tsx), the crawler hands over its snapshot (RowScreen.tsx);
 * Row Club's place is worked out here from the club's field. */

export const BEAT_MS = 2000;
/* Read every five seconds (owner, 2026-12-17: "the latency was pretty large between the two"; it
   was ten). */
export const NOW_MS = 5_000;

/* ---- what the routes answer ------------------------------------------- */

export type WatchView = {
  page: string | null;
  pieceM: number;
  pieceS: number;
  /* What is being rowed (erg/workout.ts pieceKey) and the last stroke's force curve, from 12-15. */
  piece?: string;
  curve?: number[];
  race: { place: number; of: number; ahead: number | null; behind: number | null; pb: number | null } | null;
  crawl: { floor: number; room: number; rooms: number; hp: number; ko: number; mode: string } | null;
  club: { place: number; of: number } | null;
};
export type WatchLine = { m: number; t: number; spm: number; pace: number; avgPace: number; watts: number | null; hr: number | null; ended: boolean; age: number; view: WatchView };
/* `row`: once the line is no longer live, the row the piece was logged as (from 12-15; absent before). */
export type Watched = { person: Person; status: "live" | "finished" | "off"; line: WatchLine | null; row?: string | null };
export type LiveNow = Person & { m: number; t: number; pace: number; spm: number };

/* ---- what the game is doing, said by the screens that draw it ---------- */

type RaceSaid = { place: number; of: number; ahead: number | null; behind: number | null; pb: number | null };
type CrawlSaid = { floor: number; room: number; rooms: number; hp: number; ko: number; mode: string };
export const liveView: { page: string | null; race: RaceSaid | null; raceAt: number; crawl: (() => CrawlSaid | null) | null } = { page: null, race: null, raceAt: 0, crawl: null };

/* THE RACE, from its frame (GhostRace.tsx): the seconds each boat on the
 * water is ahead of the rower (+) or behind, and the rower's best's. Taken
 * twice a second at most; a frame is thirty. */
export function tellRace(leads: number[], bestLead: number | null): void {
  const now = Date.now();
  if (now - liveView.raceAt < 500) return;
  let ahead: number | null = null;
  let behind: number | null = null;
  let up = 0;
  for (const s of leads) {
    if (!Number.isFinite(s)) continue;
    if (s > 0) {
      up++;
      if (ahead === null || s < ahead) ahead = s;
    } else if (behind === null || -s < behind) behind = -s;
  }
  liveView.race = { place: up + 1, of: leads.length + 1, ahead, behind, pb: bestLead === null || !Number.isFinite(bestLead) ? null : -bestLead };
  liveView.raceAt = now;
}

/* ---- the beat ------------------------------------------------------------ */

/* The last force curve, cut to 32 points or fewer, whole pounds: about a hundred bytes a beat. */
const curveOf = (c: number[]): number[] | undefined => {
  if (c.length < 3) return undefined;
  const step = Math.max(1, c.length / 32);
  const out: number[] = [];
  for (let i = 0; i < c.length && out.length < 32; i += step) out.push(Math.round(c[Math.floor(i)]));
  return out;
};

/* Held at the app's root (App.tsx), so the beat goes on while the rower is
 * on another screen. */
export function useLiveBeat(erg: Erg, signedIn: boolean): void {
  const now = useRef(erg);
  now.current = erg;
  const club = useClub();
  const field = useClubField();
  const clubNow = useRef({ on: false, field });
  clubNow.current = { on: clubRowing(club), field };
  const rowing = signedIn && erg.phase === "live" && !erg.demo;

  useEffect(() => {
    if (!rowing) return;
    let busy = false;
    let told = false;
    /* What was last said, for the end told after the row has gone. */
    let said: ReturnType<typeof body> | null = null;
    const body = (ended: boolean) => {
      const v = now.current.live;
      const fresh = Date.now() - liveView.raceAt < 3000;
      const k = clubNow.current;
      const crawl = liveView.crawl ? liveView.crawl() : null;
      return {
        t: v.elapsedS,
        m: v.meters,
        spm: v.spm,
        pace: v.pace,
        watts: v.watts,
        hr: v.hr,
        ended,
        view: {
          page: liveView.page,
          pieceM: v.targetM,
          pieceS: v.targetS,
          piece: v.piece,
          curve: curveOf(v.curve),
          race: fresh ? liveView.race : null,
          crawl,
          club: k.on ? { place: 1 + k.field.filter((r) => r.m > v.meters).length, of: k.field.length + 1 } : null,
        },
      };
    };
    const say = async () => {
      if (busy || viewAs.rower) return;
      const v = now.current.live;
      if (!v.ended) told = false;
      if (!v.awake || !(v.meters >= 1) || told) return;
      busy = true;
      try {
        const b = body(v.ended);
        await api("/api/row100k/app/live/beat", { body: b });
        said = b;
        if (v.ended) told = true;
      } catch {
        /* The next beat tries again. */
      } finally {
        busy = false;
      }
    };
    say();
    const timer = setInterval(say, BEAT_MS);
    return () => {
      clearInterval(timer);
      /* The row went (logged, thrown away, the monitor dropped) before its
       * end was told: tell it, so nobody watches a row that is not there. */
      if (said && !told && !viewAs.rower) api("/api/row100k/app/live/beat", { body: { ...said, ended: true } }).catch(() => null);
    };
  }, [rowing]);
}

/* ---- who is on the water ------------------------------------------------- */

let rowers: LiveNow[] = [];
let nums = new Set<number>();
const subs = new Set<() => void>();
let wanted = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let busy = false;

function put(next: LiveNow[]): void {
  const key = (l: LiveNow[]) => l.map((r) => `${r.rowerNumber}:${r.m}`).join(",");
  if (key(next) === key(rowers)) return;
  rowers = next;
  nums = new Set(next.map((r) => r.rowerNumber));
  subs.forEach((f) => f());
}
async function read(): Promise<void> {
  if (busy || AppState.currentState !== "active") return;
  busy = true;
  try {
    const r = await api<{ rowers?: LiveNow[] }>("/api/row100k/app/live/now");
    put(r.rowers ?? []);
  } catch {
    /* Signed out, offline, or an older site: nobody is shown live. */
  } finally {
    busy = false;
  }
}
const listen = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
const readRowers = () => rowers;
const readNums = () => nums;

/* NOBODY LEFT LIVE BY A LIST NOBODY READS (owner, 2026-12-17: "it's showing that I'm still live
 * rowing when I'm not"). The list was read only while a screen asked for it, and kept as it was once
 * none did, so a LIVE drawn later off it was as old as the last screen that read. Now: the list goes
 * empty once nobody has read it for two turns; it is read again the moment the app is back in front;
 * and a screen that only asks "is this rower live" reads it too (useIsLive). */
let idle: ReturnType<typeof setTimeout> | null = null;
AppState.addEventListener("change", (s) => {
  if (s === "active" && wanted > 0) void read();
});
function want(): () => void {
  wanted++;
  if (idle) {
    clearTimeout(idle);
    idle = null;
  }
  if (wanted === 1) {
    void read();
    timer = setInterval(read, NOW_MS);
  }
  return () => {
    wanted--;
    if (wanted === 0 && timer) {
      clearInterval(timer);
      timer = null;
      idle = setTimeout(() => {
        idle = null;
        if (wanted === 0) put([]);
      }, NOW_MS * 2);
    }
  };
}

/* Everybody rowing now, read every five seconds while `on` (more than one
 * reader shares the one request). */
export function useLiveNow(on: boolean): LiveNow[] {
  useEffect(() => (on ? want() : undefined), [on]);
  return useSyncExternalStore(listen, readRowers, readRowers);
}

/* Whether this rower is rowing now: the list read while it is asked (the one request, shared). */
export function useIsLive(num: number | null | undefined): boolean {
  const on = num !== null && num !== undefined;
  useEffect(() => (on ? want() : undefined), [on]);
  const set = useSyncExternalStore(listen, readNums, readNums);
  return on && set.has(num);
}
