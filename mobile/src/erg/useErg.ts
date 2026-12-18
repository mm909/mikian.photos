import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import type { TelemetryDoc } from "../pm5/session";
import * as ble from "./ble";
import { simulate, type DemoLink, type ErgLink, type Found, type Handlers } from "./link";
import { EMPTY_LIVE, createLive, type Live } from "./model";
import { localToday } from "../pacific";
import { PENDING_MIN_M, dropPending, putPending } from "../store";
import { sendHeld } from "../upload";
import { api } from "../api";
import { armAuto, autoOf, logsItself, onAuto, sendPiece, sweep, type AutoState } from "../autolog";
import { noteErg } from "./roomErgs";
import { terminate } from "../pm5/csafe";

import type { IntervalSimOpts } from "../pm5/simIntervals";
import { chosenWorkout, monitorOf, type MonitorSaid, type Workout } from "./workout";

/* THE ROW IN PROGRESS, held above the screens (owner, 2026-11-20: "allow me
 * to go to another part of the app and have it not disrupt the logging of
 * my row"). The connection, the decoder and everything the monitor has said
 * live here, in the app's root, so opening the feed or a profile mid-piece
 * unmounts nothing that matters: the row keeps recording and the strip over
 * the tabs leads back to it.
 *
 * Three ways in: CONNECT (a real PM5; a list of monitors on a phone, the
 * browser's own chooser on a computer), DEMO (the site's simulator through
 * the same decoder), and by hand, which never touches this.
 *
 * AND IT IS WRITTEN TO THE PHONE AS IT GOES (owner, 2026-11-22, of a row
 * that was gone when he came back to the app: "is there a way to get that
 * data back?"; "how do we prevent this from happening again?"). Memory was
 * the only place a piece lived until LOG, so the app being closed behind
 * him, or the monitor going back to its menu, lost it. Now a real piece of
 * 100 m or more is kept as an unlogged row (store.ts) every fifteen
 * seconds, as the app is left, as the monitor says it is over, as the
 * connection drops, and whole as the monitor re-arms. It stays until it is
 * logged or deleted; the log screen lists them. A demo row is never kept.
 *
 * AND IT LOGS ITSELF (owner, 2026-11-23: "it automatically logs the row and
 * then lets you add the photos ... the intention is that every row gets
 * logged"; autolog.ts has the whole of it). The sending is started HERE, at
 * the root of the app and not on the monitor's screen, so a rower who is
 * looking at the feed when the piece ends, or who never comes back to the
 * monitor at all, has the row logged all the same. `auto` is where the
 * piece on the monitor has got to on its way in, for the screen to print. */

const KEEP_EVERY_MS = 15_000;
/* How long the monitor has to have called a piece finished before it is
 * sent: one stray word from it as a piece starts must not log anything, and
 * its closing figures (the summary) land a moment after the word. */
const END_HOLD_MS = 1500;
const SUMMARY_WAIT_MS = 8000;
/* How long, a second at a time, the logged workout's hash is listened for after the row is logged. */
const PROOF_TRIES = 30;
/* How often what is kept is gone through for pieces that are over. */
const SWEEP_EVERY_MS = 45_000;

/* THE DUMMY ROWER (owner, 2026-12-16: "There should always just be a rower that I can ... connect to
 * whenever we start looking for it, and that way I can go through these screens as if my row is
 * connected"). ROW Dev only (RowScreen.tsx allowDummy, devFor): first in the list of monitors every
 * time the phone looks, tapped like any PM5. Connected, it sits still the way a PM5 does until the
 * rower presses Row, then rows the workout picked (distance, time or intervals) through the same
 * simulator as the demo, in real time, with the demo's bar to speed it up. Its rows are never sent:
 * logging it ends like a demo row. */
export const DUMMY: Found = { id: "dummy-pm5", name: "PM5 DUMMY" };
/* A SECOND DUMMY, ALREADY ROWING (owner, 2026-12-16: "Connecting to a rower with the app should not
 * reset anything that's happening currently ... if I join halfway through a 5K ... We can still trust
 * it"): a PM5 2,400 m into a 5K when the phone comes in, so joining mid-piece can be walked through
 * at will. ROW Dev only, under the first in the list. */
export const DUMMY_MID: Found = { id: "dummy-pm5-mid", name: "PM5 DUMMY · 5K UNDER WAY" };
const MID_AT = 2400;

export type ErgPhase = "idle" | "scanning" | "connecting" | "live";
/* Where the rower was at each 500 m line, for the splits so far. */
export type Mark = { m: number; t: number };
/* The current split along the piece, for the pace page. */
export type Trail = { m: number; pace: number };

export type Erg = {
  phase: ErgPhase;
  found: Found[];
  live: Live;
  name: string;
  demo: boolean;
  error: string;
  marks: Mark[];
  trail: Trail[];
  bluetooth: boolean;
  connect: () => void;
  /* The dummy rower is connected (still a demo underneath: nothing it rows is sent). */
  dummy: boolean;
  /* ROW Dev turns the dummy rower on (RowScreen.tsx). */
  allowDummy: (on: boolean) => void;
  /* Row on the dummy: the workout the picker chose. */
  rowDummy: (w: Workout) => void;
  /* CSAFE bytes to the connected monitor (pm5/csafe.ts): the race director's SET EVERY ERG,
     carried to this rower's PM5 (erg/raceDayLive.ts). Refused on the simulator. */
  send: (bytes: number[]) => Promise<void>;
  pick: (d: Found) => void;
  /* The simulator, as many times faster than a clock as `speed` says.
   * `real`, in development only: the simulator's row is treated as a row
   * off a monitor, kept and logged, so the whole of a row logging itself
   * can be driven on a laptop against the sandbox (RowScreen.tsx). */
  startDemo: (distanceM?: number, speed?: number, real?: boolean, intervals?: IntervalSimOpts) => void;
  /* What the monitor last said it is set to, for a workout written to it to be read back
     (erg/workout.ts sendWorkout). */
  said: () => MonitorSaid | null;
  /* Drop the connection and whatever was recorded, the copy kept on the
   * phone included: the rower logged it, or said to throw it away. */
  discard: () => void;
  /* DISCARD THAT KEEPS THE MONITOR (owner, 2026-12-15: "discard must keep the rower connected and go
   * back to this screen"): the piece and its kept copy are dropped, the PM5 stays connected, and is told
   * to stop the piece. What it says of that piece after is not taken up again; the next piece is. */
  drop: () => void;
  /* ON TO THE NEXT PIECE (the backyard row, 12-17): as drop, but nothing is thrown away: a row not yet in is
   * sent, or kept on the phone to send itself. The monitor stays connected, told to stop. */
  next: () => Promise<void>;
  /* The whole piece as a saved document, or undefined when it is too short
   * to analyse. Does not end the row. */
  doc: () => TelemetryDoc | undefined;
  /* Where the piece on the monitor has got to on its way to the site
   * (autolog.ts): null until it is sent. A demo row is "saved" with the
   * row id "demo" and nothing sent. */
  auto: AutoState | null;
  /* Send the piece now, because the rower pressed LOG: a piece stopped
   * short of logging itself. Null when there is nothing that can be sent
   * (under 100 m, or too few strokes for a recording). */
  logNow: () => Promise<AutoState | null>;
  /* A DEMO ROW'S CONTROLS (owner, 2026-11-24: real time or sped up, and a
   * scrubber): null on a real monitor. `run` counts the scrubs, so the
   * monitor can start its pages' own memory again (a scrub back is the
   * piece rowed again from the start). */
  demoCtl: DemoCtl | null;
};

export type DemoCtl = { speed: number; distanceM: number; run: number; setSpeed: (n: number) => void; seek: (meters: number) => void };

export function useErg(): Erg {
  const [phase, setPhase] = useState<ErgPhase>("idle");
  const [found, setFound] = useState<Found[]>([]);
  const [live, setLive] = useState<Live>(EMPTY_LIVE);
  const [name, setName] = useState("");
  const [demo, setDemo] = useState(false);
  const [dummy, setDummy] = useState(false);
  const dummyOk = useRef(false);
  /* Held as state too: the list draws the dummy whenever the phone is looking, whichever of the
     look and ROW Dev's word came first (it was missing when the look started before the word). */
  const [dummyOn, setDummyOn] = useState(false);
  const [error, setError] = useState("");
  const [auto, setAuto] = useState<AutoState | null>(null);
  /* The demo row's distance and speed, and how many times it was scrubbed. */
  const [demoOpt, setDemoOpt] = useState<{ distanceM: number; speed: number; run: number; real: boolean; intervals?: IntervalSimOpts } | null>(null);
  /* The connection to the monitor has gone: its piece is no longer one the
   * monitor is "still on", and is sent once it has stood long enough. */
  const dropped = useRef(false);
  /* The piece being kept: its id among the unlogged rows, when it began,
   * and what was last written, so a monitor sitting on its result is not
   * written again and again. */
  const piece = useRef<{ id: string; at: number } | null>(null);
  const kept = useRef("");
  const keptAt = useRef(0);
  const isDemo = useRef(false);
  const who = useRef("PM5");
  /* THE DUMMY ANSWERS (12-16b): connected and still, it says it is set to whatever was last sent to
     it, as a PM5 does, so Send to rower's read-back can be walked through in ROW Dev. Null: never
     sent anything (it says Just row). */
  const dummyIdle = useRef(false);
  const dummySent = useRef<Workout | null>(null);
  /* A set piece rowed to its end: all of its meters, or all of its time. */
  /* An interval workout is all of its intervals (erg/model.ts IntervalNow), when the app knows how many. */
  const isFull = (l: Live) => l.ended && (l.interval ? l.interval.of !== null && l.interval.index >= l.interval.of : (l.targetM > 0 && l.meters >= l.targetM - 1) || (l.targetS > 0 && l.elapsedS >= l.targetS - 1));
  /* `force`: the rower tapped LOG, and a piece of any length is kept to be sent (owner,
     2026-12-17: the first 30 meters have their recording too). Otherwise only what could log
     itself, or be picked up later, is kept: PENDING_MIN_M and up. */
  const keepAs = (l: Live, doc: TelemetryDoc | undefined, over = false, force = false) => {
    const p = piece.current;
    if (!p || isDemo.current || l.meters < (force ? 1 : PENDING_MIN_M)) return;
    /* Logged already: it is the site's now, and is not kept here again. */
    if (autoOf(p.id)?.state === "saved") return;
    const mark = `${p.id}/${Math.floor(l.meters)}/${l.strokes}/${l.ended}/${over}`;
    if (mark === kept.current) return;
    kept.current = mark;
    putPending({ id: p.id, at: p.at, savedAt: Date.now(), meters: Math.floor(l.meters), seconds: Math.max(1, Math.round(l.elapsedS)), strokes: l.strokes, avgWatts: l.wattN ? Math.round(l.wattSum / l.wattN) : 0, device: who.current, ended: l.ended, hasDoc: !!doc, full: isFull(l), ...(over ? { over: true } : {}) }, doc).catch(() => null);
  };
  const model = useRef(
    createLive((was, doc) => {
      /* The monitor re-armed: what was rowed is kept whole, and the next
       * piece is another row. The one it left cannot be picked up again, so
       * it is sent now if it has not been (autolog.ts). */
      keepAs(was, doc, true);
      piece.current = null;
      setAuto(null);
      void sweep(null);
    }),
  ).current;
  const keep = (force = false) => {
    keptAt.current = Date.now();
    const l = model.get();
    if (!piece.current || isDemo.current || l.meters < (force ? 1 : PENDING_MIN_M)) return;
    let doc: TelemetryDoc | undefined;
    try {
      doc = l.strokes >= 1 ? model.toDoc(who.current, false) : undefined;
    } catch {
      doc = undefined;
    }
    keepAs(l, doc, false, force);
  };
  /* THE PIECE IS FINISHED, says the monitor, and has said so for a moment:
   * its last figures are written, and it is sent if it is a row that logs
   * itself. A demo row is "logged" on the phone and goes nowhere. */
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demoSaved = (l: Live): AutoState => ({ state: "saved", rowId: "demo", day: localToday(), meters: Math.floor(l.meters), seconds: Math.max(1, Math.round(l.elapsedS)), title: "", recorded: false });
  /* WAIT FOR THE MONITOR'S SUMMARY (owner, 2026-11-26: "if we stop getting
   * the end of workout summary, check to see if that's something we're
   * doing"): since a row began logging itself the moment it ends (Nov 24),
   * it went before the monitor's end-of-workout summary came in, a moment
   * after the piece ends, and every recording since was saved without it.
   * The row now waits for the summary, up to SUMMARY_WAIT_MS more. */
  const endedAt = useRef(0);
  const finished = (id: string | null) => {
    const l = model.get();
    if (!l.ended) return;
    if (isDemo.current) {
      setAuto(demoSaved(l));
      return;
    }
    if (!id || piece.current?.id !== id) return;
    if (!model.hasSummary() && Date.now() - endedAt.current < SUMMARY_WAIT_MS) {
      if (endTimer.current) clearTimeout(endTimer.current);
      endTimer.current = setTimeout(() => finished(id), 500);
      return;
    }
    keep();
    if (l.meters >= PENDING_MIN_M && l.strokes >= 8 && logsItself({ meters: Math.floor(l.meters), full: isFull(l) })) {
      const proofLate = model.proofDue();
      void sendPiece(id).then((st) => {
        if (proofLate && st.state === "saved") proofAfter(id);
      });
    }
  };
  /* THE PROOF COMES AFTER THE ROW (owner, 2026-12-16 night: "If this takes 8 seconds to log, holy
   * cow ... log and then it gets updated afterwards ... read it in the background. If we don't get
   * it, we don't get it."). The row is logged the moment the summary is in; the logged workout's
   * hash (0x003F, model.ts proofDue) is listened for a while longer, and when it lands the
   * recording is sent again: the site knows it (erg/route.ts, ASKED BEFORE) and adds the proof to
   * the recording it already has. Nothing waits on it and nothing is said if it never comes. */
  const proofTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const proofAfter = (id: string, tries = 0) => {
    if (proofTimer.current) clearTimeout(proofTimer.current);
    proofTimer.current = setTimeout(() => {
      if (piece.current?.id !== id) return;
      if (model.proofDue()) {
        if (tries < PROOF_TRIES) proofAfter(id, tries + 1);
        return;
      }
      let doc: TelemetryDoc | undefined;
      try {
        doc = model.toDoc(who.current, false);
      } catch {
        doc = undefined;
      }
      if (doc?.proof) void api("/api/row100k/app/erg", { body: { doc, log: {} } }).catch(() => null);
    }, 1000);
  };
  /* What the sender says of the piece on the monitor is what the screen
   * prints; and the pieces that are over are gone through as the app opens,
   * as it comes back to the front, and every so often while it is open. */
  useEffect(() => {
    armAuto();
    const off = onAuto((id, st) => {
      if (piece.current?.id === id) setAuto(st);
    });
    const pass = () => {
      void sweep(dropped.current ? null : (piece.current?.id ?? null));
      /* Rows typed with no signal (upload.ts sendHeld). */
      void sendHeld();
    };
    pass();
    const t = setInterval(pass, SWEEP_EVERY_MS);
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") pass();
    });
    return () => {
      off();
      clearInterval(t);
      sub.remove();
      if (endTimer.current) clearTimeout(endTimer.current);
      if (proofTimer.current) clearTimeout(proofTimer.current);
    };
    // Refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const link = useRef<ErgLink | null>(null);
  const stopScan = useRef<(() => void) | null>(null);
  const marks = useRef<Mark[]>([]);
  const trail = useRef<Trail[]>([]);

  /* A piece dropped while the monitor stays connected (drop): its meters and time, until the monitor
   * is on another piece (fewer meters, less time) or at nothing. */
  const dropped2 = useRef<{ m: number; s: number } | null>(null);
  const handlers: Handlers = {
    onPacket: (p) => {
      const wasOver = model.get().ended;
      model.feed(p);
      const l = model.get();
      const gone = dropped2.current;
      if (gone) {
        if (l.meters < 1 || l.meters + 5 < gone.m || l.elapsedS + 2 < gone.s) dropped2.current = null;
        else {
          model.reset();
          return;
        }
      }
      if (!piece.current && !isDemo.current && l.meters >= 1) piece.current = { id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now() - Math.round(l.elapsedS * 1000) };
      /* By the packets' own clock as well as the timer below: a timer may
       * not run while the app is behind another, and packets still land. */
      if ((l.ended && !wasOver) || Date.now() - keptAt.current > KEEP_EVERY_MS) keep();
      if (l.ended && !wasOver) {
        const id = piece.current?.id ?? null;
        if (endTimer.current) clearTimeout(endTimer.current);
        endedAt.current = Date.now();
        endTimer.current = setTimeout(() => finished(id), END_HOLD_MS);
      }
      /* A new piece on the monitor starts the splits and the trail again. */
      const lastM = trail.current.length ? trail.current[trail.current.length - 1].m : 0;
      if (l.meters + 5 < lastM) {
        marks.current = [];
        trail.current = [];
      }
      const nextMark = (marks.current.length + 1) * 500;
      if (l.meters >= nextMark) marks.current = [...marks.current, { m: nextMark, t: l.elapsedS }];
      if (l.pace > 0 && l.meters - (trail.current.length ? trail.current[trail.current.length - 1].m : -99) >= 10 && trail.current.length < 5000) trail.current = [...trail.current, { m: l.meters, pace: l.pace }];
      setLive(l);
    },
    onDrop: (reason) => {
      setError(reason);
      link.current = null;
      dropped.current = true;
      /* The numbers stay so a dropped piece can still be logged. */
      keep();
    },
  };

  const leave = () => {
    stopScan.current?.();
    stopScan.current = null;
    link.current?.stop();
    link.current = null;
  };
  useEffect(() => leave, []);

  /* Written every fifteen seconds while a monitor is up, and the moment the
   * app is left: the phone may close it behind the rower without a word. */
  useEffect(() => {
    if (phase !== "live") return;
    const t = setInterval(keep, KEEP_EVERY_MS);
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") keep();
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
    // `keep` reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const fresh = () => {
    setError("");
    setDummy(false);
    setDemoOpt(null);
    setAuto(null);
    dropped.current = false;
    dropped2.current = null;
    if (endTimer.current) clearTimeout(endTimer.current);
    model.reset();
    piece.current = null;
    kept.current = "";
    marks.current = [];
    trail.current = [];
    setLive(EMPTY_LIVE);
  };
  const begin = (l: ErgLink, demoRow: boolean) => {
    dummyIdle.current = false;
    link.current = l;
    isDemo.current = demoRow;
    who.current = l.name || "PM5";
    model.sign(who.current, demoRow);
    /* The serial and firmware the monitor reads out (link.ts ErgLink.ident), kept for its rows. */
    l.ident
      ?.then((i) => {
        if (link.current === l) model.identify(i);
      })
      .catch(() => null);
    /* Every PM5 we connect to, kept (erg/roomErgs.ts noteErg; owner, 2026-12-14). */
    if (!demoRow) noteErg(who.current);
    setName(l.name);
    setDemo(demoRow);
    setPhase("live");
  };

  const connect = async () => {
    fresh();
    if (!ble.available()) return setError("This browser has no Bluetooth. Use the phone app, or Chrome on a computer.");
    try {
      if (ble.hasScanList) {
        setFound([]);
        setPhase("scanning");
        try {
          stopScan.current = await ble.scan((d) => setFound((prev) => (prev.some((x) => x.id === d.id) ? prev : [...prev, d])));
        } catch (err) {
          /* Bluetooth off or refused: the dummy is still there to tap. */
          if (!dummyOk.current) throw err;
        }
      } else {
        setPhase("connecting");
        begin(await ble.connect(null, handlers), false);
      }
    } catch (err) {
      setPhase("idle");
      setError(err instanceof Error ? err.message : "Could not start Bluetooth.");
    }
  };

  /* The dummy, connected and still: a link that takes every write and sends nothing. */
  const idleDummy = () => {
    begin(
      {
        name: DUMMY.name,
        stop: () => null,
        send: async () => {
          dummySent.current = chosenWorkout() ?? { kind: "free" };
        },
      },
      true,
    );
    dummyIdle.current = true;
    setDummy(true);
  };
  /* DEVELOPMENT IN A BROWSER (no list of monitors there): the screenshots put the page in the
     phone's looking state, the dummies in it (12-16). */
  useEffect(() => {
    if (typeof __DEV__ === "undefined" || !__DEV__ || typeof window === "undefined" || ble.hasScanList) return;
    (window as unknown as Record<string, unknown>).__ergLook = () => {
      fresh();
      setFound([]);
      setPhase("scanning");
    };
    // Refs and setters only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pick = async (d: Found) => {
    stopScan.current?.();
    stopScan.current = null;
    if (d.id === DUMMY.id) {
      fresh();
      dummySent.current = null;
      idleDummy();
      return;
    }
    if (d.id === DUMMY_MID.id) {
      fresh();
      begin({ ...simulate(handlers, { distanceM: 5000, speed: 1, skipM: MID_AT }), name: DUMMY.name }, true);
      setDummy(true);
      setDemoOpt({ distanceM: 5000, speed: 1, run: 0, real: false });
      return;
    }
    setPhase("connecting");
    try {
      begin(await ble.connect(d.id, handlers), false);
    } catch (err) {
      setPhase("idle");
      setError(err instanceof Error ? err.message : "Could not connect to that monitor.");
    }
  };

  return {
    send: (bytes: number[]) => (link.current?.send ? link.current.send(bytes) : Promise.reject(new Error("This monitor can't be set from the phone."))),
    phase,
    found: dummyOn && phase === "scanning" ? [DUMMY, DUMMY_MID, ...found.filter((d) => d.id !== DUMMY.id && d.id !== DUMMY_MID.id)] : found,
    live,
    name,
    demo,
    error,
    marks: marks.current,
    trail: trail.current,
    bluetooth: ble.available(),
    connect,
    pick,
    dummy,
    allowDummy: (on) => {
      dummyOk.current = on;
      setDummyOn(on);
    },
    rowDummy: (w) => {
      if (!dummy) return;
      link.current?.stop();
      fresh();
      /* A time piece rows as the distance it would come to at about 2:00 /500 m. */
      const d = w.kind === "distance" ? w.meters : w.kind === "time" ? Math.max(100, Math.round(w.seconds * 4.17)) : 5000;
      const iv = w.kind === "intervals" ? { work: w.unit === "time" ? w.work : Math.max(10, Math.round(w.work / 4.17)), rest: w.rest, count: w.count || 8 } : undefined;
      const l = simulate(handlers, { distanceM: d, speed: 1, intervals: iv });
      begin({ ...l, name: DUMMY.name }, true);
      setDummy(true);
      setDemoOpt({ distanceM: iv ? 1200 : d, speed: 1, run: 0, real: false, intervals: iv });
    },
    startDemo: (distanceM, speed, real, intervals) => {
      fresh();
      const d = distanceM ?? 5000;
      const sp = speed ?? 12;
      begin(simulate(handlers, { distanceM: d, speed: sp, intervals }), !(real && __DEV__));
      setDemoOpt({ distanceM: d, speed: sp, run: 0, real: !!real, intervals });
    },
    said: () => (dummyIdle.current ? { ...monitorOf(dummySent.current ?? { kind: "free" }), state: 0, at: Date.now() } : model.said()),
    discard: () => {
      const p = piece.current;
      leave();
      fresh();
      if (p) dropPending(p.id).catch(() => null);
      setPhase("idle");
    },
    drop: () => {
      if (dummy) {
        link.current?.stop();
        link.current = null;
        fresh();
        idleDummy();
        return;
      }
      if (isDemo.current) return;
      const p = piece.current;
      const l = model.get();
      const gone = l.meters >= 1 ? { m: l.meters, s: l.elapsedS } : null;
      /* A logged piece is the site's: only the copy on the phone goes. */
      if (p && autoOf(p.id)?.state !== "saved") dropPending(p.id).catch(() => null);
      const lk = link.current;
      fresh();
      dropped2.current = gone;
      if (lk?.send) void lk.send(terminate()).catch(() => null);
    },
    next: async () => {
      if (dummy) {
        link.current?.stop();
        link.current = null;
        fresh();
        idleDummy();
        return;
      }
      if (isDemo.current) return;
      const l = model.get();
      const gone = l.meters >= 1 ? { m: l.meters, s: l.elapsedS } : null;
      const p = piece.current;
      if (p && l.meters >= PENDING_MIN_M && l.strokes >= 8) {
        keep();
        const st = autoOf(p.id)?.state;
        if (st !== "saved" && st !== "saving") void sendPiece(p.id).catch(() => null);
      }
      const lk = link.current;
      fresh();
      dropped2.current = gone;
      if (lk?.send) await lk.send(terminate()).catch(() => null);
    },
    doc: () => {
      try {
        return model.get().strokes >= 1 ? model.toDoc(name || "PM5", demo) : undefined;
      } catch {
        return undefined;
      }
    },
    auto,
    demoCtl:
      demoOpt && isDemo.current
        ? {
            ...demoOpt,
            setSpeed: (n) => {
              (link.current as DemoLink | null)?.setSpeed(n);
              setDemoOpt((o) => (o ? { ...o, speed: n } : o));
            },
            /* The piece from the start, rowed ahead at once to the meters
             * the scrubber was let go at, then on at the speed it had. All
             * in one go, so the screen never draws the empty monitor in
             * between. */
            seek: (to) => {
              const o = demoOpt;
              link.current?.stop();
              link.current = null;
              fresh();
              const m = Math.max(0, Math.min(o.distanceM, to));
              const sim = simulate(handlers, { distanceM: o.distanceM, speed: o.speed, intervals: o.intervals, until: () => model.get().meters >= m });
              begin(dummy ? { ...sim, name: DUMMY.name } : sim, true);
              if (dummy) setDummy(true);
              setDemoOpt({ ...o, run: o.run + 1 });
            },
          }
        : null,
    logNow: async () => {
      const l = model.get();
      if (isDemo.current) {
        const st = demoSaved(l);
        setAuto(st);
        return st;
      }
      const p = piece.current;
      if (!p || l.meters < 1 || l.strokes < 1) return null;
      keep(true);
      return sendPiece(p.id);
    },
  };
}
