import { Packet, encodeForceCurve, pkt } from "./encode";
import { DurationType, PM5_UUID, RowingState, StrokeState, WorkoutState, WorkoutType } from "./pm5";
import type { Pm5Sim, SimPacket } from "./simulate";

/* A SYNTHETIC PM5 ROWING INTERVALS (owner, 2026-12-15, after 8 × 30 s at the gym broke the phone:
 * "keep one workout, track work vs rest, never auto-discard on a new interval"). The same bytes as
 * simulate.ts, for a variable-interval workout of `count` × `work` seconds on, `rest` off — what
 * the picker writes for "30 s on · 30 s off × 8" (erg/workout.ts) — so the phone's handling of one
 * can be replayed in ROW Dev (Settings › Developer › Simulations) with no erg in the room.
 *
 * HOW IT TALKS, as a PM5 does on an interval workout (the part the phone got wrong):
 *   - general status (0x31) counts EACH INTERVAL from nothing: its clock and its meters start again
 *     with every work, and through the rest they stand where the work ended;
 *   - the workout state walks WAIT TO BEGIN → INTERVAL WORK (TIME) → WORK TO REST → INTERVAL REST
 *     → REST ENDING TO WORK → INTERVAL WORK (TIME) … → WORKOUT END after the last rest;
 *   - the stroke count starts again from one each interval, and stroke data carries the interval's
 *     own clock and meters;
 *   - the rest counts DOWN on additional status 1 (0x32, rest time); the interval count rides on
 *     additional status 2 (0x33);
 *   - each interval's split (0x35/0x36) goes out as its rest ends, its work time and meters with
 *     the rest time and the rest's meters beside them; the summaries (0x39/0x3A/0x3C) at the end:
 *     0x39 the work only, 0x3A the rests' meters added up;
 *   - METERS IN A REST (owner, 2026-12-16: "They might be rowing some meters during the rest periods
 *     as well ... make sure we check it"): in the rests of intervals 2, 5 and 7 the rower paddles a
 *     few easy strokes, five to twelve seconds into the rest, ten meters or so. The rest's meters go
 *     out on 0x32 (rest distance) as they are pulled; 0x31's clock and meters stand still, the work's.
 * The workout type is VARIABLE_INTERVAL (8), the interval's work in its duration (0.01 s, TIME).
 *
 * Seeded, driven by virtual time like simulate.ts: step(dtMs) hands back every packet due. */

const WARM_IN_MS = 4000;
const AFTER_END_MS = 2000;
const DRAG = 120;
const FORCE_POINTS = 32;
const LOG_DATE = 0x2b31;
const LOG_TIME = 0x0512;

function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const speedFromWatts = (w: number) => 1 / Math.cbrt(2.8 / w);

export type IntervalSimOpts = { work?: number; rest?: number; count?: number; seed?: number; statusEveryMs?: number };

export function createIntervalSim(opts: IntervalSimOpts = {}): Pm5Sim {
  const workS = opts.work ?? 30;
  const restS = opts.rest ?? 30;
  const count = opts.count ?? 8;
  const rnd = prng(opts.seed ?? 20261215);
  let statusEveryMs = opts.statusEveryMs ?? 250;

  let now = 0;
  let done = false;
  let ended = false;
  let endedAt = 0;
  let nextStatusMs = 0;
  let sentBelt = false;

  /* Where the workout is: which interval (1-based), and whether in its work or its rest. */
  let n = 1;
  let phase: "wait" | "work" | "rest" = "wait";
  let phaseAt = WARM_IN_MS;
  /* A packet or two of the PM5's way into and out of a rest. */
  let edge: number | null = null;

  /* This interval's own clock and meters, as 0x31 says them. */
  let ivT = 0;
  let ivM = 0;
  let speed = 0;
  let watts = 0;
  let strokeCount = 0;
  let strokeStartMs = 0;
  let strokePeriodS = 2;
  let driveTimeS = 0.75;
  let nextStrokeMs = Number.POSITIVE_INFINITY;
  let calories = 0;
  /* The workout's work so far, for the summary. */
  let totalWorkS = 0;
  let totalWorkM = 0;
  let wattSum = 0;
  let wattN = 0;
  let spmSum = 0;
  let strokesAll = 0;
  let lastSplit = { timeS: 0, distM: 0 };
  /* This rest's meters, and every rest's. */
  let restM = 0;
  let totalRestM = 0;
  const PADDLED = new Set([2, 5, 7]);

  const hr = () => Math.round(118 + 50 * Math.min(1, (n - 1 + (phase === "work" ? ivT / workS : 1)) / count));
  const working = () => phase === "work" && !ended;
  const restLeft = () => (phase === "rest" ? Math.max(0, restS - (now - phaseAt) / 1000) : 0);
  const state = () => {
    if (ended) return WorkoutState.WORKOUTEND;
    if (phase === "wait") return WorkoutState.WAITTOBEGIN;
    if (edge !== null) return edge;
    return phase === "work" ? WorkoutState.INTERVALWORKTIME : WorkoutState.INTERVALREST;
  };

  const generalStatus = (): SimPacket =>
    pkt(
      PM5_UUID.generalStatus,
      new Packet(19)
        .u24(ivT * 100)
        .u24(ivM * 10)
        .u8(WorkoutType.VARIABLE_INTERVAL)
        .u8(0)
        .u8(state())
        .u8(working() ? RowingState.ACTIVE : RowingState.INACTIVE)
        .u8(working() && strokeCount > 0 && now - strokeStartMs < driveTimeS * 1000 ? StrokeState.DRIVING : working() ? StrokeState.RECOVERY : StrokeState.WAITING_FOR_WHEEL_TO_REACH_MIN_SPEED)
        .u24(totalWorkM)
        .u24(workS * 100)
        .u8(DurationType.TIME)
        .u8(DRAG),
    );

  const additionalStatus1 = (): SimPacket =>
    pkt(
      PM5_UUID.additionalStatus1,
      new Packet(17)
        .u24(ivT * 100)
        .u16(working() ? speed * 1000 : 0)
        .u8(working() && strokeCount > 0 ? Math.round(60 / strokePeriodS) : 0)
        .u8(phase === "wait" ? 255 : hr())
        .u16(working() && speed > 0 ? (500 / speed) * 100 : 0)
        .u16(ivM > 0 ? (ivT / ivM) * 500 * 100 : 0)
        .u16(Math.floor(restM))
        .u24(restLeft() * 100)
        .u8(0),
    );

  const additionalStatus2 = (): SimPacket =>
    pkt(
      PM5_UUID.additionalStatus2,
      new Packet(20)
        .u24(ivT * 100)
        .u8(n - 1)
        .u16(wattN ? wattSum / wattN : 0)
        .u16(calories)
        .u16(ivM > 0 ? (ivT / ivM) * 500 * 100 : 0)
        .u16(watts)
        .u16(4 * watts + 300)
        .u24(lastSplit.timeS * 10)
        .u24(lastSplit.distM),
    );

  const forceCurve = (peak: number): SimPacket[] => {
    const pts: number[] = [];
    for (let i = 0; i < FORCE_POINTS; i++) {
      const x = (i - 11) / 7.5;
      pts.push(Math.round(i < 2 ? 0 : peak * Math.exp(-x * x) * (i > 26 ? (FORCE_POINTS - i) / 6 : 1)));
    }
    return encodeForceCurve(pts);
  };

  const takeStroke = (): SimPacket[] => {
    strokeCount++;
    strokesAll++;
    strokeStartMs = now;
    /* Harder than a steady piece: 30 s on is rowed at about 1:45. */
    watts = Math.round(260 + rnd() * 70);
    speed = speedFromWatts(watts);
    const spmNow = 30 + rnd() * 4;
    strokePeriodS = 60 / spmNow;
    driveTimeS = 0.65 + rnd() * 0.1;
    const peak = 170 + rnd() * 50;
    nextStrokeMs = now + strokePeriodS * 1000;
    wattSum += watts;
    wattN++;
    spmSum += Math.round(spmNow);
    const stroke = pkt(
      PM5_UUID.strokeData,
      new Packet(20)
        .u24(ivT * 100)
        .u24(ivM * 10)
        .u8((1.38 + rnd() * 0.1) * 100)
        .u8(driveTimeS * 100)
        .u16((strokePeriodS - driveTimeS) * 100)
        .u16(speed * strokePeriodS * 100)
        .u16(peak * 10)
        .u16(peak * 0.6 * 10)
        .u16(watts * strokePeriodS * 10)
        .u16(strokeCount),
    );
    const more = pkt(PM5_UUID.additionalStrokeData, new Packet(15).u24(ivT * 100).u16(watts).u16(4 * watts + 300).u16(strokeCount).u24(0).u24(0));
    return [stroke, more, ...forceCurve(peak)];
  };

  const splitPackets = (): SimPacket[] => [
    pkt(PM5_UUID.splitData, new Packet(18).u24(ivT * 100).u24(ivM * 10).u24(lastSplit.timeS * 10).u24(lastSplit.distM).u16(restS).u16(Math.floor(restM)).u8(0).u8(n)),
    pkt(
      PM5_UUID.additionalSplitData,
      new Packet(19)
        .u24(ivT * 100)
        .u8(Math.round(spmSum / Math.max(1, strokesAll)))
        .u8(hr())
        .u8(255)
        .u16(lastSplit.distM > 0 ? (lastSplit.timeS / lastSplit.distM) * 500 * 10 : 0)
        .u16(calories)
        .u16(4 * watts + 300)
        .u16(lastSplit.timeS > 0 ? (lastSplit.distM / lastSplit.timeS) * 1000 : 0)
        .u16(wattN ? wattSum / wattN : 0)
        .u8(DRAG)
        .u8(n)
        .u8(0),
    ),
  ];

  const summaryPackets = (): SimPacket[] => {
    const pace = totalWorkM > 0 ? (totalWorkS / totalWorkM) * 500 : 0;
    return [
      pkt(
        PM5_UUID.workoutSummary,
        new Packet(20)
          .u16(LOG_DATE)
          .u16(LOG_TIME)
          .u24(totalWorkS * 100)
          .u24(totalWorkM * 10)
          .u8(Math.round(spmSum / Math.max(1, strokesAll)))
          .u8(hr())
          .u8(150)
          .u8(118)
          .u8(170)
          .u8(DRAG)
          .u8(0)
          .u8(WorkoutType.VARIABLE_INTERVAL)
          .u16(pace * 10),
      ),
      pkt(PM5_UUID.additionalWorkoutSummary1, new Packet(19).u16(LOG_DATE).u16(LOG_TIME).u8(0).u16(workS).u8(count).u16(calories).u16(wattN ? wattSum / wattN : 0).u24(totalRestM).u16(restS * count).u16(300)),
    ];
  };

  const statusPackets = (): SimPacket[] => {
    const out: SimPacket[] = [];
    if (!sentBelt) {
      sentBelt = true;
      out.push(pkt(PM5_UUID.heartRateBelt, new Packet(6).u8(1).u8(120).u32(0x00c2a5e1)));
    }
    out.push(generalStatus(), additionalStatus1(), additionalStatus2());
    edge = null;
    return out;
  };

  /* The interval's clock and meters run while it is worked. */
  const integrate = (toMs: number) => {
    const dt = (toMs - now) / 1000;
    if (dt > 0 && working()) {
      ivT += dt;
      if (speed > 0) ivM += speed * dt;
      calories += ((4 * watts + 300) * dt) / 3600;
    } else if (dt > 0 && phase === "rest" && !ended && PADDLED.has(n)) {
      /* A paddle between five and twelve seconds into the rest, about 1.4 m a second. */
      const a = Math.max(now, phaseAt + 5000);
      const b = Math.min(toMs, phaseAt + 12000);
      if (b > a) restM += 1.4 * ((b - a) / 1000);
    }
    now = toMs;
  };

  /* The edges of the workout: the first catch, a work's end, a rest's end, the end. */
  const turn = (): SimPacket[] => {
    const out: SimPacket[] = [];
    if (phase === "wait" && now >= phaseAt) {
      phase = "work";
      phaseAt = now;
      ivT = 0;
      ivM = 0;
      strokeCount = 0;
      nextStrokeMs = now;
    } else if (phase === "work" && ivT >= workS - 1e-6) {
      ivT = workS;
      totalWorkS += ivT;
      totalWorkM += Math.floor(ivM);
      lastSplit = { timeS: ivT, distM: Math.floor(ivM) };
      speed = 0;
      phase = "rest";
      phaseAt = now;
      nextStrokeMs = Number.POSITIVE_INFINITY;
      edge = WorkoutState.INTERVALWORKTIMETOREST;
      out.push(...statusPackets());
    } else if (phase === "rest" && now - phaseAt >= restS * 1000) {
      out.push(...splitPackets());
      totalRestM += Math.floor(restM);
      restM = 0;
      if (n >= count) {
        ended = true;
        endedAt = now;
        out.push(...summaryPackets(), generalStatus());
      } else {
        edge = WorkoutState.INTERVALRESTENDTOWORKTIME;
        out.push(...statusPackets());
        n++;
        phase = "work";
        phaseAt = now;
        ivT = 0;
        ivM = 0;
        strokeCount = 0;
        nextStrokeMs = now + 300;
      }
    }
    return out;
  };

  return {
    get done() {
      return done;
    },
    get nowMs() {
      return now;
    },
    step(dtMs: number): SimPacket[] {
      if (done || dtMs <= 0) return [];
      const out: SimPacket[] = [];
      const until = now + dtMs;
      for (;;) {
        const strokeDue = working() ? nextStrokeMs : Number.POSITIVE_INFINITY;
        /* The next edge: the end of this work by its clock, or of this rest. */
        const edgeDue = phase === "wait" ? phaseAt : phase === "work" ? now + Math.max(0, workS - ivT) * 1000 : phaseAt + restS * 1000;
        const next = Math.min(nextStatusMs, strokeDue, ended ? Number.POSITIVE_INFINITY : edgeDue);
        if (next > until) break;
        integrate(next);
        if (!ended) out.push(...turn());
        if (next === strokeDue && working()) out.push(...takeStroke());
        else if (next === nextStatusMs) {
          out.push(...statusPackets());
          nextStatusMs += statusEveryMs;
        }
        if (ended && now - endedAt >= AFTER_END_MS) {
          done = true;
          break;
        }
      }
      if (!done) integrate(until);
      return out;
    },
    setStatusEvery(ms: number) {
      if (ms > 0) statusEveryMs = ms;
    },
  };
}
