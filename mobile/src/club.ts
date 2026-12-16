import { useEffect, useRef, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { api } from "./api";
import type { Erg } from "./erg/useErg";

/* ROW CLUB, ON THE PHONE (owner, 2026-11-28: "I should have an option to
 * make a row club lobby and then be able to start row club ... it'll give
 * a 10-second timer or something, and then the row starts"; "When row
 * club's live, we probably put like an indicator on that where the log a
 * row button is"). The site keeps the one lobby (api/row100k/app/club);
 * this file keeps what it last said, for the plus at the top of the app,
 * the lobby screen (screens/RowClub.tsx) and the race page, whose live
 * lanes take the club's rowers while the club row is on (erg/liveRace.ts).
 *
 * THE START IS ON THIS PHONE'S CLOCK. The site says how many seconds there
 * are to the start; the phone adds that to its own clock once, and counts
 * down from there. No two phones' clocks are compared. */

/* `warm`: what their PM5 last said while the lobby waited (useClubWarmFeed),
 * `age` seconds old; null when it has said nothing. */
export type ClubWarm = { pace: number; spm: number; rowing: boolean; age: number };
export type ClubMember = { key?: string; name: string; numStr: string; me: boolean; warm?: ClubWarm | null };
export type ClubLobby = { id: string; title: string; meters: number; startsAt: number | null; startsIn: number | null; pretend: boolean; live: boolean; members: ClubMember[]; joined: boolean };
type Said = { lobby: ClubLobby | null; canHost: boolean; countdown?: number };

export type Club = { lobby: ClubLobby | null; canHost: boolean; countdown: number; /* The start on this phone's clock, ms; null until started. */ startAt: number | null; read: boolean; error: string };

let club: Club = { lobby: null, canHost: false, countdown: 10, startAt: null, read: false, error: "" };
const subs = new Set<() => void>();
function put(next: Club): void {
  club = next;
  subs.forEach((f) => f());
}
const listen = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
const get = () => club;
export const useClub = (): Club => useSyncExternalStore(listen, get, get);
export const clubNow = (): Club => club;

function take(r: Said): void {
  const l = r.lobby;
  let startAt: number | null = null;
  if (l && l.startsIn !== null) {
    const fresh = Date.now() + l.startsIn * 1000;
    const kept = club.lobby?.id === l.id ? club.startAt : null;
    startAt = kept !== null && Math.abs(kept - fresh) < 1500 ? kept : fresh;
  }
  put({ lobby: l, canHost: r.canHost, countdown: r.countdown ?? 10, startAt, read: true, error: "" });
}

export async function readClub(): Promise<void> {
  try {
    take(await api<Said>("/api/row100k/app/club"));
  } catch {
    /* Signed out, or no signal: what was last said stands. */
  }
}

export async function clubDo(action: "open" | "start" | "unstart" | "end" | "join" | "pretend", extra: Record<string, unknown> = {}): Promise<boolean> {
  try {
    take(await api<Said>("/api/row100k/app/club", { body: { action, ...extra } }));
    return true;
  } catch (err) {
    put({ ...club, error: err instanceof Error ? err.message : "Could not reach Row Club." });
    return false;
  }
}

/* The club row is on (or counting down) and this phone is in it. */
/* ROW CLUB IS HIDDEN (owner, 2026-12-15: "Row Club is deprecated; races replace it. Hide it ... the
 * name comes back later for a real row club"). The code stays; with the lobby never read, no door to it
 * is drawn: the plus never lights for one, the monitor has no club page, no countdown, and Settings
 * has no Row Club row. Bring it back by setting this to false. */
export const CLUB_HIDDEN = true;

export const clubRowing = (c: Club): boolean => !!c.lobby?.joined && c.startAt !== null;

/* Held at the app's root: the lobby read now and then, faster while one is
 * open, so the plus lights as the host starts it. `fast` while the lobby
 * screen is in front. */
export function useClubFeed(signedIn: boolean, fast: boolean): void {
  useEffect(() => {
    if (!signedIn || CLUB_HIDDEN) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      if (!alive) return;
      if (AppState.currentState === "active") await readClub();
      if (!alive) return;
      const c = club;
      const waiting = !!c.lobby && (c.startAt === null || c.startAt > Date.now() - 5000);
      timer = setTimeout(tick, fast ? 2000 : waiting ? 5000 : c.lobby ? 15000 : 30000);
    };
    tick();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [signedIn, fast]);
}

/* WARMING UP IN THE LOBBY (owner, 2026-11-28: "if someone's rowing, they
 * could be like, rowing around, and if you're not rowing, you could be just
 * sitting there"). Held at the app's root beside the row in progress: while
 * this phone is in a lobby that has not started, and its PM5 is connected,
 * it says every two seconds whether strokes are coming and at what pace
 * (api/row100k/app/club/position, `warm`), so its boat paddles on everyone
 * else's water. A demo row says nothing: its boat paddles on this phone
 * alone (the lobby draws its own boat from the monitor). */
const WARM_MS = 2000;
/* Strokes this recent are rowing; longer than this, the boat sits. */
export const ROWING_S = 6;

/* Whether the monitor's strokes are still coming: the stroke count moved
 * within ROWING_S. Read again on each render (the lobby redraws thirty
 * times a second; the root, as the monitor speaks). */
export function useStrokesComing(erg: Erg): boolean {
  const seen = useRef({ strokes: -1, at: 0 });
  const k = seen.current;
  const st = erg.live.strokes;
  if (st !== k.strokes) {
    if (k.strokes >= 0 && st > k.strokes) k.at = Date.now();
    k.strokes = st;
  }
  return erg.phase === "live" && erg.live.spm > 0 && Date.now() - k.at < ROWING_S * 1000;
}

export function useClubWarmFeed(erg: Erg): void {
  const now = useRef(erg);
  now.current = erg;
  const c = useClub();
  const waiting = !!c.lobby?.joined && (c.startAt === null || c.startAt > Date.now());
  const on = waiting && erg.phase === "live" && !erg.demo;
  useEffect(() => {
    if (!on) return;
    let alive = true;
    /* The stroke count, and when it last moved, read at each word. */
    let strokes = -1;
    let movedAt = 0;
    const say = async () => {
      if (!alive || AppState.currentState !== "active") return;
      const v = now.current.live;
      if (strokes >= 0 && v.strokes > strokes) movedAt = Date.now();
      strokes = v.strokes;
      const rowing = v.spm > 0 && v.pace > 0 && Date.now() - movedAt < ROWING_S * 1000;
      try {
        await api("/api/row100k/app/club/position", { body: { warm: true, pace: v.pace, spm: v.spm, rowing } });
      } catch {
        /* The next word tries again. */
      }
    };
    say();
    const timer = setInterval(say, WARM_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [on]);
}
