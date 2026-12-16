import type { Pm5Packet } from "../pm5/encode";
import {
  DurationType,
  PM5_UUID,
  StrokeState,
  WorkoutState,
  createForceCurveAssembler,
  isEnded,
  isNewPiece,
  parseAdditionalSplitData,
  parseAdditionalStatus1,
  parseAdditionalStatus2,
  parseAdditionalStatus3,
  parseAdditionalStrokeData,
  parseAdditionalSummary1,
  parseAdditionalSummary2,
  parseForceCurve,
  parseGeneralStatus,
  parseHeartRateBelt,
  parseLoggedWorkout,
  parseMultiplexed,
  parseSplitData,
  parseStrokeData,
  parseWorkoutSummary,
  type AdditionalSplitData,
  type AdditionalStatus1,
  type AdditionalStatus2,
  type AdditionalStatus3,
  type AdditionalStrokeData,
  type AdditionalSummary1,
  type AdditionalSummary2,
  type GeneralStatus,
  type HeartRateBelt,
  type LoggedWorkout,
  type SplitData,
  type StrokeData,
  type WorkoutSummary,
} from "../pm5/pm5";
import { chosenWorkout, pieceFor } from "./workout";
import { buildTelemetryDoc, fitTelemetryDoc, type TelemetryCurve, type TelemetryDoc, type TelemetryModel, type TelemetryProof, type TelemetrySplit } from "../pm5/session";

/* WHO THE MONITOR IS, off its information service (owner, 2026-12-16: "As long as we have the PM5
 * serial number"): 0x0012 the serial, 0x0014 the firmware, read once as it connects (erg/ble.ts,
 * erg/ble.native.ts ErgLink.ident). null for what it would not say. */
export type ErgIdent = { serial: string | null; firmware: string | null };

/* WHAT THE MONITOR IS SAYING, AND EVERYTHING IT SAID. Every packet off a
 * PM5 (a real one over Bluetooth or the built-in simulator) goes through
 * feed(), which runs the same parsers the Rowtember web console runs
 * (src/pm5 is a copy of the site's src/lib/pm5).
 *
 * Two things come out. `get()` is the handful of numbers the live screen
 * shows. `toDoc()` is the whole piece — every stroke, tick, split and force
 * curve — as the same saved document the website writes, so the same
 * analysis reads it afterwards. */

/* WHERE AN INTERVAL WORKOUT IS (owner, 2026-12-15, of 8 × 30 s at the gym: the phone took each
 * rest for the row stopping, and each new interval for a new row). `index` counts from 1; `of` is
 * how many the workout has, when the app wrote it to the monitor (null for one set at the PM5, or an
 * open-ended one); `restLeft` is the seconds of rest still to go, when the monitor says. `workS` and
 * `workM` are this interval's own work so far; `restS` and `restM` its rest so far (meters pulled in
 * a rest: owner, 2026-12-16, "They might be rowing some meters during the rest periods as well").
 * `plan` is one interval's work (seconds or meters) and rest (seconds), off the picker when the app
 * wrote the workout, else off what the monitor says (the work on its status, the rest off its rest
 * clock); null parts are not known yet. `past` is every interval that is over. For the live
 * monitor's timeline (screens/Intervals.tsx IntervalBar, owner 12-16: "a horizontal timeline of the
 * interval ... label it with colours, work, rest ... show how close they are"). */
export type IntervalPart = { workS: number; workM: number; restS: number; restM: number };
export type IntervalNow = IntervalPart & { index: number; of: number | null; phase: "work" | "rest"; restLeft?: number; plan: { unit: "time" | "distance"; work: number | null; rest: number | null }; past: IntervalPart[]; /* The workout is over. */ over?: boolean };

export type Live = {
  /* Any packet seen yet. */
  awake: boolean;
  workoutState: number;
  ended: boolean;
  elapsedS: number;
  meters: number;
  /* Seconds per 500 m; 0 = none yet. */
  pace: number;
  avgPace: number;
  spm: number;
  watts: number;
  strokes: number;
  drag: number;
  calories: number;
  /* The distance the monitor is set to, when the workout is a fixed distance; 0 otherwise. */
  targetM: number;
  /* The time the monitor is set to, seconds, when the workout is a fixed time; 0 otherwise. */
  targetS: number;
  /* What is being rowed, as the recording will name it (erg/workout.ts pieceFor: "dist:5000",
     "time:1200", "int:t30r30x8", "free"), for whoever watches (live/watch.ts, 12-15). */
  piece?: string;
  /* Heart rate off a paired belt; null without one. */
  hr: number | null;
  /* The last whole force curve, pounds of force. */
  curve: number[];
  peakLbf: number;
  /* Sum and count of stroke watts, for the average at the end. */
  wattSum: number;
  wattN: number;
  /* THE STROKE AS IT IS BEING PULLED, for a picture that rows with the
   * rower (owner, 2026-11-22: "if the boats have oars, the oars need to
   * match my stroke"): whether the handle is on the drive right now, as the
   * monitor's status says, and how long the last stroke's drive and its
   * way back took. */
  driving: boolean;
  driveS: number;
  recoveryS: number;
  /* The last stroke's drive length, meters (the race's stroke log, erg/trail.ts). */
  driveM: number;
  /* An interval workout: where it is (IntervalNow). Absent on any other piece. On an interval
   * workout `elapsedS` is the WORK so far, all the intervals added up, standing still through each
   * rest; `meters` is the work AND any meters pulled in the rests (owner, 2026-12-16: "Total can
   * count the rest meters as well"), and `avgPace` the work's alone. `workM` is the work's meters. */
  interval?: IntervalNow;
  /* JOINED MID-PIECE (owner, 2026-12-16: "if I join halfway through a 5K, even though we'll only
   * have half of the data, that's okay. We can still trust it"): where the monitor's own clock and
   * meters stood when the phone first heard it, when a piece was already under way. Absent when the
   * phone was there from the start. */
  joined?: { s: number; m: number };
  workM?: number;
};

export const EMPTY_LIVE: Live = {
  awake: false,
  workoutState: 0,
  ended: false,
  elapsedS: 0,
  meters: 0,
  pace: 0,
  avgPace: 0,
  spm: 0,
  watts: 0,
  strokes: 0,
  drag: 0,
  calories: 0,
  targetM: 0,
  targetS: 0,
  hr: null,
  curve: [],
  peakLbf: 0,
  wattSum: 0,
  wattN: 0,
  driving: false,
  driveS: 0,
  recoveryS: 0,
  driveM: 0,
};

/* A phone holds a long row; past these the oldest detail is not the worry,
 * memory is, and the document is thinned again on the way to storage. */
const MAX_SAMPLES = 30_000;
const MAX_STROKES = 12_000;
const MAX_CURVES = 4_000;

/* `onNewPiece` is told the piece that is about to be dropped because the
 * monitor re-armed, while it is still whole (owner, 2026-11-22, of a row
 * lost that way: "is there a way to get that data back?"). The caller keeps
 * it as an unlogged row (store.ts). */
export function createLive(onNewPiece?: (was: Live, doc: TelemetryDoc | undefined) => void) {
  let live: Live = { ...EMPTY_LIVE };
  let prevState: number | null = null;
  const curves = createForceCurveAssembler();

  /* The recording. */
  let gen: GeneralStatus | null = null;
  let la1: AdditionalStatus1 | null = null;
  let la2: AdditionalStatus2 | null = null;
  let sum: WorkoutSummary | null = null;
  let sum1: AdditionalSummary1 | null = null;
  let sum2: AdditionalSummary2 | null = null;
  /* The paired strap (0x003B). Kept across pieces: the belt stays paired
   * when the monitor re-arms; reset() forgets it with the monitor. */
  let belt: HeartRateBelt | null = null;
  /* THE PROOF (pm5/pm5.ts "THE PROOF", session.ts TelemetryProof). Who the monitor is: kept across
   * pieces and across reset() (the monitor stays the same one), forgotten by sign(), as a monitor
   * connects. `speaks`: this monitor has sent 0x003E or 0x003F, so it is new enough to send the
   * logged workout's hash, and a row that has ended waits a moment for it (proofDue). */
  let ident: ErgIdent = { serial: null, firmware: null };
  let speaks = false;
  /* The piece's own: the last 0x003E heard, and the 0x003F the monitor sent as it logged it. */
  let st3: AdditionalStatus3 | null = null;
  let logged: LoggedWorkout | null = null;
  let strokes: TelemetryModel["strokes"] = [];
  let samples: TelemetryModel["samples"] = [];
  let splits: TelemetrySplit[] = [];
  let forces: TelemetryCurve[] = [];
  let startedAt: string | null = null;
  let packets = 0;
  let lastAt = 0;
  /* JOINED MID-PIECE (Live.joined): the monitor's clock and meters at the first status the phone
   * heard, and the phone's clock then, when the piece was already under way. The meters and the time
   * are the monitor's own count from its start; the strokes, ticks and force curves are only from
   * here on. */
  let joined: { s: number; m: number; at: number } | null = null;

  /* ---- AN INTERVAL WORKOUT, kept as ONE piece (owner, 2026-12-15) ----
   * On an interval workout the PM5's status (0x31) counts each interval from nothing: its clock and
   * its meters start again with every work, and its stroke count may too. Read straight, as every
   * other piece is, that put the phone back at 0 m at each new interval and left it standing still
   * through each rest (the live monitor then took the row for stopped and offered LOG and DISCARD).
   * So on an interval workout the intervals are added up here: `done` is the work of the intervals
   * that are over, `cur` the one being rowed or rested, and what the screens get as the row's
   * meters and time is the two together — the work only (the rest is kept beside each interval,
   * TelemetryInterval in pm5/session.ts). */
  type Iv = { n: number; startS: number; fromM: number; workS: number; workM: number; restS: number; restM: number; phase: "work" | "rest"; restFirst: number | null; restLast: number | null; restWall: number; /* The rest meters the monitor said first in this rest (a count that runs on across rests, below). */ restM0: number | null };
  let ivOn = false;
  let ivType = -1;
  let ivDone: Iv[] = [];
  let cur: Iv | null = null;
  /* The monitor's own figures this interval started from, when they had not gone back to nothing
   * yet; the last ones read while working; the clock and meters of the intervals that are over. */
  let base = { t: 0, m: 0 };
  let lastRaw = { t: 0, m: 0 };
  let doneWorkS = 0;
  let doneWorkM = 0;
  let doneClockS = 0;
  let doneRestM = 0;
  let ivOver = false;
  /* Strokes counted again from one each interval are numbered on from the last. */
  let strokeBase = 0;
  let rawStrokePrev = 0;

  const wipe = () => {
    live = { ...EMPTY_LIVE };
    gen = la1 = la2 = null;
    sum = sum1 = sum2 = null;
    st3 = null;
    logged = null;
    strokes = [];
    samples = [];
    splits = [];
    forces = [];
    startedAt = null;
    packets = 0;
    joined = null;
    ivOn = false;
    ivType = -1;
    ivDone = [];
    cur = null;
    base = { t: 0, m: 0 };
    lastRaw = { t: 0, m: 0 };
    doneWorkS = doneWorkM = doneClockS = doneRestM = 0;
    ivOver = false;
    strokeBase = 0;
    rawStrokePrev = 0;
  };

  /* The rest so far, seconds: off the monitor's rest clock (0x32) whichever way it runs, else off
   * the phone's own clock. */
  const restSoFar = (v: Iv): number => {
    const rest = restPlanned();
    if (v.restFirst !== null && v.restLast !== null && v.restFirst !== v.restLast) {
      if (v.restLast < v.restFirst) return Math.max(0, (rest ?? v.restFirst) - v.restLast);
      return v.restLast;
    }
    return Math.max(0, (Date.now() - v.restWall) / 1000);
  };
  /* The workout the app wrote, when the monitor is rowing it (erg/workout.ts). */
  const planned = () => {
    const w = chosenWorkout();
    if (!w || w.kind !== "intervals" || !gen) return null;
    return pieceFor(gen.workoutType, gen.workoutDuration, gen.workoutDurationType).from === "app" ? w : null;
  };
  const restPlanned = (): number | null => planned()?.rest ?? null;
  const closeIv = (v: Iv) => {
    if (v.phase === "rest") v.restS = restSoFar(v);
    ivDone.push(v);
    doneWorkS += v.workS;
    doneWorkM += v.workM;
    doneClockS += v.workS + v.restS;
    doneRestM += v.restM;
  };
  const openIv = (): Iv => ({ n: ivDone.length + 1, startS: doneClockS, fromM: doneWorkM, workS: 0, workM: 0, restS: 0, restM: 0, phase: "work", restFirst: null, restLast: null, restWall: Date.now(), restM0: null });
  /* The interval states the PM5 rests in: the rest itself, and its way in and out. */
  const RESTING = new Set<number>([WorkoutState.INTERVALREST, WorkoutState.INTERVALWORKTIMETOREST, WorkoutState.INTERVALWORKDISTANCETOREST, WorkoutState.INTERVALRESTENDTOWORKTIME, WorkoutState.INTERVALRESTENDTOWORKDISTANCE]);
  const INTERVAL_TYPES = new Set<number>([6, 7, 8, 9, 12]);
  const interval = (g: GeneralStatus) => {
    if (ivOver) return;
    const resting = RESTING.has(g.workoutState);
    const over = isEnded(g.workoutState);
    const raw = { t: g.elapsedS, m: g.distanceM };
    if (!cur) {
      if (over || resting || !(raw.t > 0 || raw.m > 0)) return;
      cur = openIv();
      base = { t: 0, m: 0 };
      lastRaw = { t: 0, m: 0 };
    }
    /* Work: this interval's figures are the monitor's less what it started from. A monitor that
       has started again from nothing under the base drops the base. A clock that goes back while
       working is the next interval begun with no rest between. */
    if (cur.phase === "work" && !resting && !over) {
      if (raw.t + 1 < base.t || raw.m + 5 < base.m) base = { t: 0, m: 0 };
      const t = raw.t - base.t;
      const m = raw.m - base.m;
      if (t + 1 < cur.workS || m + 5 < cur.workM) {
        closeIv(cur);
        cur = openIv();
        base = { t: 0, m: 0 };
      }
      cur.workS = Math.max(0, raw.t - base.t);
      cur.workM = Math.max(0, raw.m - base.m);
      lastRaw = raw;
      return;
    }
    if (cur.phase === "work") {
      /* The work is over (a rest, or the end): the last figures it read are the interval's, or the
         ones the monitor says now when it has not yet gone back to nothing. */
      if (raw.t - base.t >= cur.workS && raw.m - base.m >= cur.workM) {
        cur.workS = Math.max(0, raw.t - base.t);
        cur.workM = Math.max(0, raw.m - base.m);
      }
      if (over) {
        closeIv(cur);
        cur = null;
        ivOver = true;
        return;
      }
      /* The rest clock is read as it ticks on 0x32 (a1, below). */
      cur.phase = "rest";
      cur.restWall = Date.now();
      cur.restFirst = null;
      cur.restLast = null;
      cur.restM0 = null;
      return;
    }
    /* Resting. */
    if (resting && !over) return;
    closeIv(cur);
    cur = null;
    if (over) {
      ivOver = true;
      return;
    }
    /* The next work has begun: from the monitor's figures as they stand, should they not have gone
       back to nothing yet. */
    cur = openIv();
    base = raw.t >= lastRaw.t * 0.5 && raw.t > 1 ? raw : { t: 0, m: 0 };
    lastRaw = raw;
  };
  /* The work so far, every interval added up; and the meters pulled in the rests beside it. */
  const workNow = () => ({ s: doneWorkS + (cur?.workS ?? 0), m: doneWorkM + (cur?.workM ?? 0), restM: doneRestM + (cur?.restM ?? 0) });
  /* One interval's work and rest: the picker's when the app wrote the workout; else the monitor's
     own (its status carries one interval's work: time in hundredths or meters), and the rest off
     the first rest it counted down, or the rests that are over. */
  const planOf = (): IntervalNow["plan"] => {
    const p = planned();
    if (p) return { unit: p.unit, work: p.work, rest: p.rest };
    const unit = gen?.workoutDurationType === DurationType.DISTANCE ? "distance" : "time";
    const work = gen && gen.workoutDuration > 0 && (gen.workoutDurationType === DurationType.DISTANCE || gen.workoutDurationType === DurationType.TIME) ? (unit === "time" ? gen.workoutDuration / 100 : gen.workoutDuration) : null;
    const counted = [...ivDone, ...(cur ? [cur] : [])].find((v) => v.restFirst !== null && v.restLast !== null && v.restLast < v.restFirst);
    const rest = counted && counted.restFirst !== null ? Math.round(counted.restFirst) : ivDone.length ? Math.round(ivDone[0].restS) : null;
    return { unit, work, rest };
  };
  const partOf = (v: Iv): IntervalPart => ({ workS: v.workS, workM: v.workM, restS: v.restS, restM: v.restM });
  const intervalNow = (): IntervalNow | undefined => {
    if (!ivOn) return undefined;
    const p = planned();
    const of = p && p.count > 0 ? p.count : null;
    const plan = planOf();
    const v = cur ?? ivDone[ivDone.length - 1];
    if (!v) return { index: 1, of, phase: "work", workS: 0, workM: 0, restS: 0, restM: 0, plan, past: [] };
    if (ivOver && !cur) return { index: v.n, of, phase: "work", workS: v.workS, workM: v.workM, restS: v.restS, restM: v.restM, plan, past: ivDone.map(partOf), over: true };
    const resting = !!cur && cur.phase === "rest";
    const now: IntervalNow = { index: v.n, of, phase: resting ? "rest" : "work", workS: v.workS, workM: v.workM, restS: resting && cur ? restSoFar(cur) : v.restS, restM: v.restM, plan, past: (cur ? ivDone : ivDone.slice(0, -1)).map(partOf) };
    if (cur && cur.phase === "rest") {
      if (cur.restFirst !== null && cur.restLast !== null && cur.restLast < cur.restFirst) now.restLeft = cur.restLast;
      else if (p) now.restLeft = Math.max(0, p.rest - restSoFar(cur));
    }
    return now;
  };
  /* Every interval, the one under way included, for the saved document. */
  const intervalList = () => {
    const all = cur && (cur.workS > 0 || cur.workM > 0) ? [...ivDone, { ...cur, restS: cur.phase === "rest" ? restSoFar(cur) : 0 }] : ivDone;
    return all.map((v) => ({ n: v.n, startS: v.startS, fromM: v.fromM, workS: v.workS, workM: v.workM, restS: v.restS, restM: v.restM }));
  };


  const general = (g: GeneralStatus) => {
    /* The monitor re-armed: a new piece starts from nothing. Not in the middle of an interval
       workout that has not ended: a monitor between intervals is the same workout (owner,
       2026-12-15: "never auto-discard on a new interval"). */
    const midIntervals = ivOn && !ivOver && !live.ended && g.workoutType === ivType;
    if (isNewPiece(prevState, g.workoutState) && !midIntervals) {
      if (onNewPiece && live.meters >= 1) {
        let doc: TelemetryDoc | undefined;
        try {
          doc = live.strokes >= 8 ? toDoc(docName, docSim) : undefined;
        } catch {
          doc = undefined;
        }
        onNewPiece({ ...live }, doc);
      }
      wipe();
    }
    /* The first word from a monitor already in a piece (not waiting, not finished, three seconds or
       ten meters in): it is that piece, picked up where it is, nothing written to the monitor. */
    if (prevState === null && !joined && !isEnded(g.workoutState) && g.workoutState !== WorkoutState.WAITTOBEGIN && g.workoutState !== WorkoutState.REARM && (g.elapsedS >= 3 || g.distanceM >= 10)) {
      joined = { s: g.elapsedS, m: g.distanceM, at: Date.now() };
      live.joined = { s: g.elapsedS, m: g.distanceM };
    }
    prevState = g.workoutState;
    gen = g;
    monitorAt = Date.now();
    live.awake = true;
    live.workoutState = g.workoutState;
    live.drag = g.dragFactor;
    live.driving = g.strokeState === StrokeState.DRIVING;
    live.piece = pieceFor(g.workoutType, g.workoutDuration, g.workoutDurationType).piece;
    if (!ivOn && (INTERVAL_TYPES.has(g.workoutType) || RESTING.has(g.workoutState))) {
      ivOn = true;
      ivType = g.workoutType;
    }
    if (ivOn) {
      /* One interval's target is not the workout's: none is said. */
      interval(g);
      const w = workNow();
      live.elapsedS = w.s;
      live.meters = w.m + w.restM;
      live.workM = w.m;
      live.targetM = 0;
      live.targetS = 0;
      live.ended = isEnded(g.workoutState) && w.m > 0;
      /* The monitor's average is the interval's: the workout's is its work so far. */
      live.avgPace = w.m > 0 && w.s > 0 ? (w.s / w.m) * 500 : 0;
      live.interval = intervalNow();
      if (cur && cur.phase === "work" && w.s > 0 && w.m > 0 && !isEnded(g.workoutState) && samples.length < MAX_SAMPLES) {
        samples.push({ t: w.s, dist: w.m, pace: la1?.currentPaceS ?? 0, avgPace: la1?.averagePaceS ?? 0, spm: la1?.strokeRate ?? 0, hr: la1?.heartRate ?? null, watts: live.watts > 0 ? live.watts : null, drag: g.dragFactor });
      }
      return;
    }
    live.elapsedS = g.elapsedS;
    live.meters = g.distanceM;
    live.targetM = g.workoutDurationType === DurationType.DISTANCE && g.workoutDuration > 0 ? g.workoutDuration : 0;
    live.targetS = g.workoutDurationType === DurationType.TIME && g.workoutDuration > 0 ? g.workoutDuration / 100 : 0;
    live.ended = isEnded(g.workoutState) && g.distanceM > 0;
    if (g.elapsedS > 0 && g.distanceM > 0 && !isEnded(g.workoutState) && samples.length < MAX_SAMPLES) {
      samples.push({ t: g.elapsedS, dist: g.distanceM, pace: la1?.currentPaceS ?? 0, avgPace: la1?.averagePaceS ?? 0, spm: la1?.strokeRate ?? 0, hr: la1?.heartRate ?? null, watts: live.watts > 0 ? live.watts : null, drag: g.dragFactor });
    }
  };
  const a1 = (a: AdditionalStatus1) => {
    la1 = a;
    /* The rest clock ticks on 0x32: the rest left is said as it goes, and the meters pulled in the
       rest beside it (0x32's rest distance; owner, 2026-12-16: "They might be rowing some meters
       during the rest periods as well ... make sure we check it"). The spec has that count as this
       rest's; should a monitor run it on across the rests instead, the first it says in a rest is the
       rests before it (to the meter), and that is taken from what follows: never counted twice. */
    if (ivOn && cur && cur.phase === "rest") {
      if (cur.restFirst === null) cur.restFirst = a.restTimeS;
      cur.restLast = a.restTimeS;
      if (cur.restM0 === null) cur.restM0 = a.restDistanceM;
      const runsOn = doneRestM >= 5 && cur.restM0 >= doneRestM - 1 && cur.restM0 <= doneRestM + 3;
      cur.restM = Math.max(cur.restM, runsOn ? a.restDistanceM - cur.restM0 : a.restDistanceM);
      const w = workNow();
      live.meters = w.m + w.restM;
      live.interval = intervalNow();
    }
    live.spm = a.strokeRate;
    live.hr = a.heartRate ?? null;
    if (a.currentPaceS > 0) live.pace = a.currentPaceS;
    if (a.averagePaceS > 0 && !ivOn) live.avgPace = a.averagePaceS;
  };
  const a2 = (a: AdditionalStatus2) => {
    la2 = a;
    live.calories = a.totalCalories;
  };
  /* A stroke's number on the whole piece: on an interval workout a count that starts again is
     numbered on from where the last interval's left off. */
  const strokeN = (raw: number) => (ivOn ? strokeBase + raw : raw);
  const stroke = (s: StrokeData) => {
    if (ivOn) {
      /* The first catch of the workout can come before a status that says it has started. */
      if (!cur && !ivOver) {
        cur = openIv();
        base = { t: 0, m: 0 };
      }
      if (s.strokeCount < rawStrokePrev) strokeBase += rawStrokePrev;
      rawStrokePrev = s.strokeCount;
      /* A stroke paddled in a rest is not the work's: counted nowhere. */
      if (!cur || cur.phase === "rest") return;
      s = { ...s, strokeCount: strokeN(s.strokeCount), elapsedS: doneWorkS + Math.max(0, s.elapsedS - base.t), distanceM: doneWorkM + Math.max(0, s.distanceM - base.m) };
    }
    live.strokes = s.strokeCount;
    if (s.driveTimeS > 0) live.driveS = s.driveTimeS;
    if (s.recoveryTimeS > 0) live.recoveryS = s.recoveryTimeS;
    if (s.driveLengthM > 0) live.driveM = s.driveLengthM;
    const row = {
      n: s.strokeCount,
      elapsedS: s.elapsedS,
      distanceM: s.distanceM,
      driveLengthM: s.driveLengthM,
      driveTimeS: s.driveTimeS,
      recoveryTimeS: s.recoveryTimeS,
      peakLbf: s.peakDriveForceLbf,
      avgLbf: s.avgDriveForceLbf,
      workJ: s.workPerStrokeJ,
      watts: null as number | null,
      paceS: la1 && la1.currentPaceS > 0 ? la1.currentPaceS : null,
      spm: la1 ? la1.strokeRate : null,
      hr: la1?.heartRate ?? null,
    };
    const last = strokes[strokes.length - 1];
    if (last && last.n === row.n) strokes[strokes.length - 1] = { ...row, watts: last.watts };
    else if (strokes.length < MAX_STROKES) strokes.push(row);
  };
  const stroke2 = (s: AdditionalStrokeData) => {
    if (ivOn) {
      if (!cur || cur.phase === "rest") return;
      s = { ...s, strokeCount: strokeN(s.strokeCount) };
    }
    live.watts = s.strokePowerW;
    if (s.strokePowerW > 0) {
      live.wattSum += s.strokePowerW;
      live.wattN += 1;
    }
    for (let i = strokes.length - 1; i >= 0 && i >= strokes.length - 3; i--) {
      if (strokes[i].n === s.strokeCount) {
        strokes[i].watts = s.strokePowerW;
        if (strokes[i].workJ === null && s.workPerStrokeJ !== null) strokes[i].workJ = s.workPerStrokeJ;
        break;
      }
    }
  };
  const split = (a: SplitData | null, b: AdditionalSplitData | null) => {
    const n = (a ?? b)?.splitNumber;
    if (n === undefined) return;
    const at = splits.findIndex((x) => x.n === n);
    if (at >= 0) splits[at] = { n, a: a ?? splits[at].a, b: b ?? splits[at].b };
    else splits.push({ n, a, b });
  };
  const summary = (s: WorkoutSummary) => {
    sum = s;
    if (ivOn) {
      /* The intervals' own work stands; the summary closes the one under way. */
      if (cur) {
        closeIv(cur);
        cur = null;
      }
      ivOver = true;
      const w = workNow();
      live.elapsedS = w.s;
      live.meters = w.m + w.restM;
      live.workM = w.m;
      live.avgPace = w.m > 0 && w.s > 0 ? (w.s / w.m) * 500 : 0;
      live.ended = w.m > 0;
      live.interval = intervalNow();
      return;
    }
    live.elapsedS = s.elapsedS;
    live.meters = s.distanceM;
    if (s.avgPaceS) live.avgPace = s.avgPaceS;
    live.ended = s.distanceM > 0;
  };

  /* The name and kind the next document is signed with, for a piece kept
   * as the monitor re-arms. */
  let docName = "PM5";
  let docSim = false;
  /* When the monitor last said what it is set to (erg/workout.ts sendWorkout reads it back). */
  let monitorAt = 0;
  /* The piece so far as a saved document, small enough to store. */
  const toDoc = (deviceName: string, simulated: boolean): TelemetryDoc => {
    /* The serial the monitor said (0x0012); else, as before 12-16, the one in its name. */
    const named = deviceName.match(/(\d{6,12})/)?.[1] ?? "";
    const serial = ident.serial ?? named;
    const proof: TelemetryProof = {
      ...(serial ? { serialFrom: ident.serial ? ("monitor" as const) : ("name" as const) } : {}),
      ...(logged ? { hash: logged.hash, logAddress: logged.logAddress, logSize: logged.logSize, ergModel: logged.ergModel } : {}),
      ...(sum2 ? { verified: sum2.workoutVerified } : {}),
      ...(st3 ? { verifyState: st3.verificationState } : {}),
    };
    const model: TelemetryModel = {
      /* THE MONITOR'S SERIAL (owner, 2026-11-26: "Let's save the monitor's
       * serial number if we have it"): a PM5 calls itself "PM5 530724321
       * Row", and the number is its serial. */
      device: { name: deviceName, serial, simulated, model: null, firmware: ident.firmware, hardware: null },
      /* An interval workout's clock and meters are its work so far, not the one interval's. */
      general: gen && ivOn ? { ...gen, elapsedHundredths: Math.round(live.elapsedS * 100), distanceM: live.workM ?? live.meters } : gen,
      a1: la1,
      a2: la2,
      summary: sum,
      summary1: sum1,
      summary2: sum2,
      belt,
      strokes,
      samples,
      splits,
      forces,
      /* Joined mid-piece: the row began when the monitor's clock says it did, and the ticks and strokes
         start where the phone came in (the same note a console that dropped the head of a long piece
         leaves). An interval workout's intervals are counted from the one under way. */
      rec: {
        startedAt,
        packets: { length: packets, [Math.max(0, packets - 1)]: { t: lastAt } },
        dropped: 0,
        ...(joined ? { pieceStartedAt: new Date(joined.at - Math.round(joined.s * 1000)).toISOString(), ...(ivOn ? {} : { headTrimmedFromS: joined.s }) } : {}),
      },
      ...(ivOn ? { intervals: intervalList() } : {}),
      proof,
    };
    const doc = fitTelemetryDoc(buildTelemetryDoc(model));
    /* What was rowed (erg/workout.ts): the picker's piece when the monitor is on it, else the monitor's own. */
    if (!gen) return doc;
    const p = pieceFor(gen.workoutType, gen.workoutDuration, gen.workoutDurationType);
    return { ...doc, piece: p.piece, pieceFrom: p.from };
  };

  return {
    get: (): Live => live,
    /* The monitor's own end-of-workout summary has come in. */
    hasSummary: (): boolean => sum !== null,
    /* Where the piece stood when the phone came in on it (Live.joined), or null. */
    joined: (): { s: number; m: number } | null => (joined ? { s: joined.s, m: joined.m } : null),
    /* What the monitor last said it is set to, and when (Date.now()); null before it has said. */
    said: (): { type: number; duration: number; durationType: number; state: number; at: number } | null => (gen ? { type: gen.workoutType, duration: gen.workoutDuration, durationType: gen.workoutDurationType, state: gen.workoutState, at: monitorAt } : null),
    reset() {
      wipe();
      belt = null;
      prevState = null;
      curves.reset();
    },
    /* Who the monitor is, for a document made without being asked. A new monitor: what the last one
       said of itself is forgotten. */
    sign(deviceName: string, simulated: boolean) {
      docName = deviceName || "PM5";
      docSim = simulated;
      ident = { serial: null, firmware: null };
      speaks = false;
    },
    /* What the monitor said of itself as it connected (ErgIdent). */
    identify(i: ErgIdent) {
      ident = { serial: i.serial || null, firmware: i.firmware || null };
    },
    ident: (): ErgIdent => ({ ...ident, serial: ident.serial ?? (docName.match(/(\d{6,12})/)?.[1] || null) }),
    /* A monitor that sends the proof has not yet sent this piece's hash (useErg.ts finished waits). */
    proofDue: (): boolean => speaks && !logged,
    toDoc,
    feed({ uuid, dv }: Pm5Packet) {
      const u = uuid.toLowerCase();
      packets++;
      lastAt = Date.now();
      if (!startedAt) startedAt = new Date(lastAt).toISOString();
      /* A new object every packet, so React sees the change. */
      live = { ...live };
      if (u === PM5_UUID.generalStatus) {
        const g = parseGeneralStatus(dv);
        if (g) general(g);
      } else if (u === PM5_UUID.additionalStatus1) {
        const a = parseAdditionalStatus1(dv);
        if (a) a1(a);
      } else if (u === PM5_UUID.additionalStatus2) {
        const a = parseAdditionalStatus2(dv);
        if (a) a2(a);
      } else if (u === PM5_UUID.strokeData) {
        const s = parseStrokeData(dv);
        if (s) stroke(s);
      } else if (u === PM5_UUID.additionalStrokeData) {
        const s = parseAdditionalStrokeData(dv);
        if (s) stroke2(s);
      } else if (u === PM5_UUID.splitData) {
        split(parseSplitData(dv), null);
      } else if (u === PM5_UUID.additionalSplitData) {
        split(null, parseAdditionalSplitData(dv));
      } else if (u === PM5_UUID.workoutSummary) {
        const s = parseWorkoutSummary(dv);
        if (s) summary(s);
      } else if (u === PM5_UUID.additionalWorkoutSummary1) {
        sum1 = parseAdditionalSummary1(dv) ?? sum1;
      } else if (u === PM5_UUID.heartRateBelt) {
        belt = parseHeartRateBelt(dv) ?? belt;
      } else if (u === PM5_UUID.additionalWorkoutSummary2) {
        sum2 = parseAdditionalSummary2(dv) ?? sum2;
      } else if (u === PM5_UUID.additionalStatus3) {
        const a = parseAdditionalStatus3(dv);
        if (a) {
          st3 = a;
          speaks = true;
        }
      } else if (u === PM5_UUID.loggedWorkout) {
        const w = parseLoggedWorkout(dv);
        if (w) {
          logged = w;
          speaks = true;
        }
      } else if (u === PM5_UUID.forceCurve) {
        const chunk = parseForceCurve(dv);
        const whole = chunk ? curves.push(chunk) : null;
        if (whole && !(ivOn && cur?.phase === "rest")) {
          live.curve = whole.pointsLbf;
          live.peakLbf = whole.peakLbf;
          if (forces.length < MAX_CURVES) forces.push({ n: Math.max(1, live.strokes), points: whole.pointsLbf });
        }
      } else if (u === PM5_UUID.multiplexed) {
        const m = parseMultiplexed(dv);
        if (!m) return;
        if (m.kind === "general") general(m.data);
        else if (m.kind === "additional1") a1(m.data);
        else if (m.kind === "additional2") a2(m.data);
        else if (m.kind === "stroke") stroke(m.data);
        else if (m.kind === "additionalStroke") stroke2(m.data);
        else if (m.kind === "split") split(m.data, null);
        else if (m.kind === "additionalSplit") split(null, m.data);
        else if (m.kind === "summary") summary(m.data);
        else if (m.kind === "additionalSummary1") sum1 = m.data;
        else if (m.kind === "additionalSummary2") sum2 = m.data;
        else if (m.kind === "heartRateBelt") belt = m.data;
        else if (m.kind === "additionalStatus3") {
          st3 = m.data;
          speaks = true;
        } else if (m.kind === "loggedWorkout") {
          logged = m.data;
          speaks = true;
        }
      }
    },
  };
}
