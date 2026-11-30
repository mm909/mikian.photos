import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { api } from "../api";
import type { Erg } from "../erg/useErg";
import { WorkoutState } from "../pm5/pm5";
import { diveCfg, meanSpm, median5k } from "./difficulty";
import { gamePaceNow, loadGamePace } from "./pace";
import { loadTuning } from "./tuning";
import { createCrawler, type Crawler } from "./game";
import { LOOK_IDS, type LookPick } from "./palette";

/* THE ROW CRAWLER, held by the monitor (RowScreen.tsx) so it plays the whole row whichever page is
 * up; drawn by Crawler.tsx on the arcade page. Owner only (arcade/gate.ts).
 *
 * What the row gives it:
 *   every frame   the meters since the last frame (her steps), the row's clock (a demo row's sped-up
 *                 clock too, so a fight is as long in strokes as on a real row), whether the monitor
 *                 is in a rest interval (camp), whether the piece is over;
 *   every stroke  that stroke's split: the stroke's power off the monitor as a pace (the Concept2
 *                 cube law), or the monitor's current pace when the power did not come with it.
 * What it reads of the rower, once a row: the median of their logged 5Ks (the profile) and the
 * mean stroke rate of the 5Ks the phone recorded (the ghosts route). With none, 2:00 and 24. */

export type Crawled = {
  crawler: MutableRefObject<Crawler | null>;
  /* Called on every drawn frame (about 30 a second) while on; returns the unsubscribe. */
  subscribe: (fn: () => void) => () => void;
  /* The look picked: one for the whole dive, or "auto", a look a floor. */
  look: LookPick;
  setLook: (l: LookPick) => void;
  /* The dive was cleared with meters left: dive again over what is left of the piece. */
  again: () => void;
  /* The game's page in view or not: out of view the dive is paused. */
  setPaused: (p: boolean) => void;
};

export const LOOK_KEY = "row.crawler.look";
const REST = new Set<number>([WorkoutState.INTERVALREST, WorkoutState.INTERVALRESTENDTOWORKTIME, WorkoutState.INTERVALRESTENDTOWORKDISTANCE]);
const paceOfWatts = (w: number) => 500 * Math.cbrt(2.8 / w);

export function useCrawler(erg: Erg, on: boolean): Crawled {
  const crawler = useRef<Crawler | null>(null);
  /* Whether the game's page is out of view (CrawlerPage says, from its `active`). */
  const paused = useRef(false);
  const listeners = useRef(new Set<() => void>());
  const [look, setLookState] = useState<LookPick>("auto");
  const now = useRef(erg);
  now.current = erg;
  const live = on && erg.phase === "live";
  /* What is known of the rower: null until the routes answer. */
  const known = useRef<{ median: number | null; spm: number | null }>({ median: null, spm: null });
  /* Where the dive started on the monitor's meters and clock. */
  const base = useRef({ m: 0, t: 0 });

  useEffect(() => {
    AsyncStorage.getItem(LOOK_KEY)
      .then((v) => {
        if (v && (v === "auto" || (LOOK_IDS as string[]).includes(v))) setLookState(v as LookPick);
      })
      .catch(() => null);
  }, []);
  const setLook = (l: LookPick) => {
    setLookState(l);
    AsyncStorage.setItem(LOOK_KEY, l).catch(() => null);
  };

  const cfgNow = () => {
    const l = now.current.live;
    const total = l.targetM > 0 ? l.targetM : 5000;
    /* The game's pace picked before the row (pace.ts), else the rower's own median. */
    const picked = gamePaceNow();
    return diveCfg({ median: typeof picked === "number" ? picked : known.current.median, spm: known.current.spm, distance: Math.max(500, total - base.current.m) });
  };
  /* A dive not yet begun takes the latest of what is known (the routes, the monitor's distance). */
  const refit = () => {
    const c = crawler.current;
    if (!c || c.G.meters >= 1 || c.G.strokes > 0) return;
    Object.assign(c.cfg, cfgNow());
    c.newGame(c.G.seed);
  };

  useEffect(() => {
    if (!live) return;
    let alive = true;
    /* the pace picked and the owner's tuning (tuning.ts), both on before the dive is made */
    Promise.all([loadGamePace(), loadTuning()])
      .then(() => alive && refit())
      .catch(() => null);
    api<{ profile?: { logRows: { meters?: number; seconds?: number; masked: boolean }[] } }>("/api/row100k/app/profile?m=all")
      .then((d) => {
        if (!alive || !d.profile) return;
        known.current.median = median5k(d.profile.logRows ?? []) ?? known.current.median;
        refit();
      })
      .catch(() => null);
    api<{ ghosts: { kind: string; seconds: number; spm: number }[] }>("/api/row100k/app/ghosts?meters=5000")
      .then((r) => {
        if (!alive) return;
        const mine = r.ghosts.filter((g) => g.kind === "me");
        known.current.spm = meanSpm(mine) ?? known.current.spm;
        if (known.current.median === null && mine.length) {
          const p = mine.map((g) => (g.seconds / 5000) * 500).sort((a, b) => a - b);
          known.current.median = Math.round(p[p.length >> 1]);
        }
        refit();
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [live]);

  /* The monitor's distance can land a moment after the row goes live. */
  const targetM = erg.live.targetM;
  useEffect(() => {
    if (live) refit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetM, live]);

  useEffect(() => {
    if (!live) {
      crawler.current = null;
      return;
    }
    const l0 = now.current.live;
    base.current = { m: l0.meters, t: l0.elapsedS };
    crawler.current = createCrawler(cfgNow());
    let prevM = l0.meters;
    /* SMOOTH PLAYBACK (owner, 2026-11-29, of the demo: "a little jittery. Why can't we just have a
     * nice smooth playback?"). The monitor's meters come in steps (the demo's ten a second, a
     * PM5's few), so they are not handed to her as they land: they go into `owed` and are paid
     * out every frame at the speed they have been arriving (`vel`, meters a second of the row's
     * clock), plus a share of what is owed, so she walks evenly and never falls behind. */
    let owed = 0;
    let vel = 0;
    let lastArrive = 0;
    let prevStrokes = l0.strokes;
    let pending: { w0: number; at: number } | null = null;
    let last = Date.now();
    let drawn = 0;
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const c = crawler.current;
      if (!c) return;
      const e = now.current;
      const l = e.live;
      const wall = Date.now();
      const speed = e.demoCtl ? Math.max(1, e.demoCtl.speed) : 1;
      /* a slow frame still moves the game its whole time (a quarter second at most), so the fight
       * keeps pace with the meters */
      const rdt = Math.min(0.25, (wall - last) / 1000);
      last = wall;
      /* PAUSED OFF THE GAME'S PAGE (owner, 2026-11-29: "if I am not on the game view, my game
       * should effectively be paused ... progress shouldn't be happening if I scroll off of the
       * game view"): while another page of the live row is in view nothing moves, no pull is a
       * turn and the meters rowed meanwhile are not the dive's; it picks up where it was. */
      if (paused.current) {
        prevM = l.meters;
        prevStrokes = l.strokes;
        pending = null;
        owed = 0;
        vel = 0;
        lastArrive = 0;
        if (!l.ended) return;
      }
      /* The meters since the last frame; an interval starts its own count from nothing. */
      let dm = l.meters - prevM;
      if (dm < -1) dm = l.meters;
      dm = Math.max(0, dm);
      prevM = l.meters;
      if (dm > 0) {
        const gap = lastArrive ? Math.min(2, ((wall - lastArrive) / 1000) * speed) : 0;
        if (gap > 0.02) vel = vel ? vel + (dm / gap - vel) * 0.35 : dm / gap;
        lastArrive = wall;
        owed += dm;
      } else if (lastArrive && wall - lastArrive > 1500) vel *= 0.9; // the row has stopped: ease off
      /* A stroke: its split, once its power has come (or a quarter second has gone). */
      const fire = (p: { w0: number }) => {
        const pace = l.watts !== p.w0 && l.watts > 0 ? paceOfWatts(l.watts) : l.pace;
        if (pace > 60 && pace < 400) c.stroke(pace);
      };
      if (l.strokes > prevStrokes) {
        /* a stroke still waiting for its power when the next lands goes in as it stands */
        if (pending) fire(pending);
        pending = { w0: l.watts, at: wall };
        prevStrokes = l.strokes;
      } else if (l.strokes < prevStrokes) prevStrokes = l.strokes;
      if (pending && (l.watts !== pending.w0 || wall - pending.at > 250)) {
        const p = pending;
        pending = null;
        fire(p);
      }
      const rest = REST.has(l.workoutState);
      /* The row's clock: a demo row runs `speed` times a clock. Steps of a thirtieth at most. */
      let left = rdt * speed;
      const n = Math.max(1, Math.ceil(left / (1 / 30)));
      const each = left / n;
      for (let i = 0; i < n; i++) {
        /* the piece over: everything owed at once, so the last meters count */
        const pay = l.ended ? owed : Math.min(owed, vel * each + owed * Math.min(1, each * 1.5));
        owed -= pay;
        c.step(each, { dm: pay, rest, ended: l.ended, rowT: Math.max(0, l.elapsedS - base.current.t) });
        left -= each;
      }
      if (wall - drawn >= 30) {
        drawn = wall;
        for (const fn of listeners.current) fn();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);

  const again = () => {
    const c = crawler.current;
    if (!c) return;
    const l = now.current.live;
    base.current = { m: l.meters, t: l.elapsedS };
    Object.assign(c.cfg, cfgNow());
    c.newGame();
  };

  return {
    crawler,
    subscribe: (fn) => {
      listeners.current.add(fn);
      return () => {
        listeners.current.delete(fn);
      };
    },
    look,
    setLook,
    again,
    setPaused: (p) => {
      paused.current = p;
    },
  };
}
