import { sendWorkout, type Workout } from "./workout";
import { StrokeLog } from "./trail";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { api } from "../api";
import type { Erg, ErgPhase } from "./useErg";
import type { Found } from "./link";

/* RACE DAY 2, LIVE, ON THE PHONE (owner, 2026-12-11: "everyone connects to it with telemetry ...
 * we have their exact like stuff live ... you can see them going there live"). The site keeps
 * the wave (api/row100k/raceday2/live, src/app/row100k/raceday2Live.ts); this file is the one loop
 * that talks to it, held at the app's root beside the row in progress (App.tsx), so the word
 * keeps going out while the rower looks at another screen.
 *
 *   RACING   the race screen said "I'm racing wave N" and the PM5 is on: every two seconds the
 *            phone says where its rower is, and the answer is the wave.
 *   WATCHING the race screen is open and the phone is not racing: the wave is read every two
 *            seconds.
 *   SIM      the owner's made-up field (raceday2Live.ts simSnapshot), read every second.
 *
 * Nothing is asked while no race screen is open. */

export type LiveBoat = { k: string; name: string; room: boolean; m: number; t: number; spm: number; pace: number; ended: boolean; age: number; early?: boolean; best?: string | null };
export type LiveSnap = { code?: string; director?: boolean; set?: { meters: number; at: number } | null; screen?: { tv: string; overlay: string }; ok: boolean; wave: number; format: "single" | "double"; title: string; startsAt: number; now: number; meters: number; boats: LiveBoat[]; room: number; remote: number; sim: boolean; me?: string; kept?: boolean; backend?: string; cap?: number; overlay?: string };
/* This rower's every stroke, the ones the race has not had sent with each line (erg/trail.ts). */
const myStrokes = new StrokeLog();
export type Sim = { count: number; start: number; speed: number };

type State = {
  wave: number;
  /* A lobby's race instead of a wave (lobbies: api/row100k/app/lobbies/live). */
  lobby: string | null;
  watching: boolean;
  racing: boolean;
  sim: Sim | null;
  snap: LiveSnap | null;
  /* When the snapshot came, on this phone's clock, and how far the site's clock is off it. */
  got: number;
  skew: number;
  error: string;
  phase: ErgPhase;
  connect: (() => void) | null;
  /* JOINING CONNECTS (owner, 2026-12-15: "you need to be prompted if you don't have a rower connected
     already ... when we go to join one of these races, we can connect our rower"): the monitors found
     while looking, the one to tap, and the one on; and the race's distance to the PM5. */
  found: Found[];
  pick: ((d: Found) => void) | null;
  ergName: string;
  demo: boolean;
  error2: string;
  /* The race's piece to the PM5: a distance, or (12-16c) the race's workout (erg/raceWorkout.ts), read back off the monitor. */
  setPiece: ((piece: number | Workout) => Promise<void>) | null;
  targetM: number;
  /* What became of the director's last SET EVERY ERG on this phone's PM5. */
  setSaid: string;
  /* THE RACE ROOM HOLDS THE MONITOR (RaceRoom.tsx, owner 2026-12-15: "that screen is probably just the
     current screen that we already have for watching how I'm doing during the race"): the plus's own
     monitor (RowScreen.tsx) stands aside while it does, so there is one. */
  roomMonitor: boolean;
};

let st: State = { wave: 1, lobby: null, watching: false, racing: false, sim: null, snap: null, got: 0, skew: 0, error: "", phase: "idle", connect: null, found: [], pick: null, ergName: "", demo: false, error2: "", setPiece: null, targetM: 0, setSaid: "", roomMonitor: false };
let applied = "";
const subs = new Set<() => void>();
function put(next: Partial<State>): void {
  st = { ...st, ...next };
  subs.forEach((f) => f());
}
const listen = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
const get = () => st;
export const useRaceLive = (): State => useSyncExternalStore(listen, get, get);

export const setWave = (n: number) => put({ wave: n, lobby: null, snap: st.snap?.wave === n ? st.snap : null, error: "" });
export const setLobby = (id: string | null) => ((earlyS = 0), put({ lobby: id, snap: null, error: "" }));
export const setWatching = (v: boolean) => put({ watching: v });
export const setRacing = (v: boolean) => put({ racing: v });
export const setSim = (s: Sim | null) => put({ sim: s, snap: null });
export const setRoomMonitor = (v: boolean) => st.roomMonitor !== v && put({ roomMonitor: v });
/* HOW EARLY THIS PHONE'S PM5 WENT, in seconds, said with each of its lines (RaceRoom.tsx, owner
   2026-12-15: an early start is not a DQ, it is noted on the results). 0 for on time. */
let earlyS = 0;
export const setEarly = (s: number) => {
  earlyS = s;
};

/* THE PHONE'S ERG, for a screen away from the app's root (the race room draws the monitor itself):
   the one App.tsx holds, handed over on each of its renders (useRaceDayFeed). */
let ergNow: Erg | null = null;
const ergSubs = new Set<() => void>();
const ergListen = (f: () => void) => {
  ergSubs.add(f);
  return () => {
    ergSubs.delete(f);
  };
};
const ergGet = () => ergNow;
export const useErgNow = (): Erg | null => useSyncExternalStore(ergListen, ergGet, ergGet);

const SAY_MS = 2000;
const SIM_MS = 1000;
const STROKE_MS = 1000;

/* Held at the app's root (App.tsx). */
export function useRaceDayFeed(erg: Erg): void {
  const now = useRef(erg);
  now.current = erg;
  const kick = useRef<((soon?: boolean) => void) | null>(null);
  const lastKick = useRef(0);
  const lastSaid = useRef(0);
  const s = useRaceLive();
  /* The erg, for the race room (useErgNow), after each render. */
  useEffect(() => {
    if (ergNow === erg) return;
    ergNow = erg;
    ergSubs.forEach((f) => f());
  });
  /* The race screen's PM5 button and what the monitor is set to. */
  useEffect(() => {
    const foundIds = (xs: Found[]) => xs.map((d) => d.id).join(",");
    if (st.phase !== erg.phase || st.targetM !== erg.live.targetM || !st.connect || foundIds(st.found) !== foundIds(erg.found) || st.ergName !== erg.name || st.demo !== erg.demo || st.error2 !== erg.error)
      put({
        phase: erg.phase,
        targetM: erg.live.targetM,
        connect: () => now.current.connect(),
        found: erg.found,
        pick: (d: Found) => now.current.pick(d),
        ergName: erg.name,
        demo: erg.demo,
        error2: erg.error,
        setPiece: (piece: number | Workout) => sendWorkout(now.current.send, typeof piece === "number" ? { kind: "distance", meters: piece } : piece, () => now.current.said()),
      });
  });
  const on = s.watching || s.racing;
  const key = `${on}|${s.wave}|${s.lobby}|${s.racing}|${s.sim ? `${s.sim.count}:${s.sim.start}:${s.sim.speed}` : ""}`;
  useEffect(() => {
    if (!on) return;
    let alive = true;
    let busy = false;
    const tick = async () => {
      /* RACING GOES ON OFF THE SCREEN (owner, 2026-12-12: "if they connect to the thing and they're
         instead watching YouTube, do we still pull their data? Hopefully"): the app keeps the PM5
         in the background (app.json, ble-plx isBackgroundEnabled), and a racing phone keeps telling
         the race; only watching stops while the app is away. */
      if (!alive || busy || (AppState.currentState !== "active" && !(st.racing && !st.sim))) return;
      /* No more than a line a second from a racing phone, however the strokes come. */
      if (st.racing && !st.sim && Date.now() - lastSaid.current < STROKE_MS) return;
      busy = true;
      const sentAt = Date.now();
      try {
        const e = now.current;
        const v = e.live;
        let r: LiveSnap;
        const read = st.lobby ? `/api/row100k/app/lobbies/live?id=${encodeURIComponent(st.lobby)}` : `/api/row100k/raceday2/live?wave=${st.wave}`;
        const where = st.lobby ? { id: st.lobby } : { wave: st.wave };
        if (st.sim) r = await api<LiveSnap>(`${read}&sim=${st.sim.count}&start=${st.sim.start}&speed=${st.sim.speed}`);
        else if (st.racing && e.phase === "live" && v.awake && !e.demo) {
          if (v.ended) myStrokes.finish();
          const strokes = myStrokes.pending();
          lastSaid.current = Date.now();
          r = await api<LiveSnap>(st.lobby ? "/api/row100k/app/lobbies/live" : "/api/row100k/raceday2/live", { body: { ...where, m: v.meters, t: v.elapsedS, spm: v.spm, pace: v.pace, ended: v.ended, watts: v.watts, hr: v.hr, curve: v.curve.slice(0, 64), pid: myStrokes.pid, strokes, ...(st.lobby && earlyS > 0 ? { early: earlyS } : {}) } });
          myStrokes.ack(strokes.length);
        } else r = await api<LiveSnap>(read);
        if (!alive) return;
        const got = Date.now();
        /* The site's clock against this phone's, from the middle of the round trip. */
        const skew = r.now - (sentAt + got) / 2;
        put({ snap: r, got, skew, error: "" });
        /* THE DIRECTOR'S SET EVERY ERG (owner, 2026-12-13: "we can set it remotely as well ...
           their phone will be connected to their rower"): a set this phone has not yet passed on,
           said before the gun, goes to this rower's own PM5 once: stop, then the piece. */
        const set = st.lobby ? r.set : null;
        const mark = set ? `${st.lobby}:${set.at}` : "";
        if (set && mark !== applied && e.phase === "live" && !e.demo && got + skew < r.startsAt) {
          applied = mark;
          put({ setSaid: `Setting your PM5 to ${set.meters.toLocaleString("en-US")} m` });
          sendWorkout(e.send, { kind: "distance", meters: set.meters })
            .then(() => put({ setSaid: `The director set your PM5 to ${set.meters.toLocaleString("en-US")} m` }))
            .catch((err) => put({ setSaid: err instanceof Error ? err.message : "Your PM5 didn't take it. Set it by hand." }));
        }
      } catch (err) {
        if (alive) put({ error: err instanceof Error ? err.message : "No connection." });
      } finally {
        busy = false;
      }
    };
    void tick();
    const timer = setInterval(tick, st.sim ? SIM_MS : SAY_MS);
    kick.current = (soon?: boolean) => {
      if (Date.now() - lastKick.current >= (soon ? STROKE_MS : SAY_MS)) {
        lastKick.current = Date.now();
        void tick();
      }
    };
    return () => {
      alive = false;
      kick.current = null;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  /* In the background the phone's timers may sleep, but each word from the PM5 still wakes the
     app: while racing, every word from the monitor can carry the word to the race (no faster than
     one every two seconds). */
  /* EVERY STROKE (owner, 2026-12-14: "at least every pole we can update"): each word from the
     monitor goes into the stroke log while racing, and a stroke just closed goes to the race at once
     (no sooner than a second after the last line), not on the next two-second tick. */
  useEffect(() => {
    if (!st.racing || st.sim || erg.phase !== "live" || erg.demo) return;
    myStrokes.feed(erg.live);
    if (AppState.currentState !== "active") kick.current?.();
    else if (myStrokes.pending().length && Date.now() - lastSaid.current >= STROKE_MS) kick.current?.(true);
  }, [erg.live]);
}

/* Where a boat is this instant: its last word carried on at its pace, never past the line and
 * never more than five seconds on. */
export function carried(b: LiveBoat, sinceS: number, meters: number): number {
  if (b.ended || b.pace <= 0 || b.m <= 0) return b.m;
  return Math.min(meters, b.m + (500 / b.pace) * Math.min(5, Math.max(0, sinceS + b.age)));
}
