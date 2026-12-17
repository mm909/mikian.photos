import type { AdditionalSplitData, AdditionalSummary1, AdditionalSummary2, HeartRateBelt, SplitData, WorkoutSummary } from "./pm5";

/* THE SAVED SESSION (owner, 2026-09-17: the option to save the live
 * telemetry of a row). Moved here from the Rowtember console the same day,
 * unchanged but for the two fields that named a rower: the erg product
 * lives at /erg now and knows nothing about a challenge.
 *
 * HEART RATE is still parsed, still built into the document and still
 * stored — the owner has no belt this month, so no surface SHOWS it, and
 * the day one arrives the numbers are already here.
 *
 * READY FOR A STRAP (owner, 2026-12-09: "let's start grabbing heart rate
 * data from the monitor, even though it'll read zeros all the time or
 * whatever. And we can store it and log it. And I just want to be ready
 * for whenever we actually do that."). Every stroke and every tick carries
 * `hr` as the monitor sent it: null where the byte was 255 (no belt
 * paired), the number otherwise, a 0 kept as a 0 (a belt paired but not
 * reading) so the two never blur. The summary keeps the monitor's own
 * ending, average, min, max and recovery beats, the splits their work and
 * rest beats, and `belt` says which strap the monitor was paired to, when
 * it said. A time-in-zone count later reads the ticks (one a second); no
 * screen shows any of it yet.
 *
 * The document a SAVE writes into RowTelemetry.data,
 * built from the console's in-memory model, checked on the way into the
 * route, and turned back into the scalar columns the list prints. NO DOM,
 * NO REACT, NO DATABASE: the scratchpad check imports this file straight.
 *
 * UNITS ARE INTEGERS, the way the monitor sends them: hundredths of a
 * second, tenths of a metre, centimetres of drive, tenths of a pound of
 * force, tenths of a joule. The console keeps floats for its charts; the
 * builder rounds on the way out and the loader divides on the way back.
 *
 * SIZE. A 45-minute piece at 250 ms is about 0.8 MB, an hour about 1.1 MB.
 * A 100 K row is some 200,000 status ticks and 9,000 strokes; the document
 * keeps one tick a second and thins each list evenly to its cap, and at
 * the caps it is still some 2.6 MB — past the 2 MB the route will take.
 * So fitTelemetryDoc thins a long piece before the upload (ticks every
 * two seconds, every other force curve, every other stroke, again until
 * it fits) and says so in notes.thinned; nothing is refused after a full
 * upload for size alone. */

export const TELEMETRY_SCHEMA = "pm5-telemetry/1";

export const CAPS = {
  strokes: 5_000,
  samples: 7_200,
  splits: 500,
  curves: 2_000,
  curvePoints: 64,
  intervals: 100,
  jsonBytes: 2_000_000,
  title: 80,
} as const;

export type TelemetryDevice = {
  name: string;
  serial: string;
  simulated: boolean;
  model?: string;
  firmware?: string;
  hardware?: string;
};

export type TelemetryStroke = {
  n: number;
  elapsedHundredths: number;
  distanceTenths: number;
  watts: number;
  spm: number;
  hr: number | null;
  driveLengthCm: number;
  driveTimeHundredths: number;
  recoveryTimeHundredths: number;
  peakForceTenthsLbf: number;
  avgForceTenthsLbf: number;
  workTenthsJ: number;
  /* Hundredths of a second per 500 m, from the status packet under the stroke. */
  pace?: number;
};

export type TelemetrySample = {
  elapsedHundredths: number;
  distanceTenths: number;
  paceHundredths: number;
  avgPaceHundredths: number;
  spm: number;
  hr: number | null;
  watts: number | null;
  drag: number;
};

export type TelemetrySplit = { n: number; a: SplitData | null; b: AdditionalSplitData | null };

export type TelemetryCurve = { n: number; points: number[] };

/* ONE INTERVAL OF AN INTERVAL WORKOUT (owner, 2026-12-15, of 8 × 30 s at the gym: "keep one
 * workout, track work vs rest, never auto-discard on a new interval"; "label each interval work vs
 * rest, with rest times"). The work and the rest that follows it, in the document's integer units.
 *
 * THE TOTAL METERS COUNT THE REST'S (owner, 2026-12-16: "Total can count the rest meters as
 * well"): an interval document's totals.meters is its intervals' work meters and the meters pulled
 * in their rests (restOf), the way Concept2 credits rest meters to a rower's total. Its time and pace
 * are the WORK's alone (workOf), as Concept2's logbook adds an interval workout up; the rest's time
 * is kept here, beside each interval, and never in the totals. Before 2026-12-16 the meters were the
 * work's alone too (the rest's were almost always none). The monitor's own summary (0x39) is the
 * work alone and is not read for these totals, so a rest meter is never counted twice.
 *
 * `startHundredths` is where the work began on the piece's whole clock (work and rest, from the
 * first stroke), so the work runs to start + work and the rest to start + work + rest.
 * `fromTenths` is the work meters rowed before it, the place the interval sits on the work-only
 * distance the strokes and ticks are laid along. */
export type TelemetryInterval = {
  n: number;
  startHundredths: number;
  fromTenths: number;
  workHundredths: number;
  workTenths: number;
  /* Tenths of a second per 500 m over the work; null with nothing rowed. */
  paceTenths: number | null;
  restHundredths: number;
  restTenths: number;
};

export type TelemetryTotals = {
  meters: number;
  tenths: number;
  strokes: number;
  avgPaceTenths: number | null;
  avgWatts: number | null;
  avgSpm: number | null;
  avgHr: number | null;
  dragFactor: number | null;
  calories: number | null;
};

/* THE PROOF A PIECE WAS ROWED ON THIS MONITOR (owner, 2026-12-16: "As long as we have the PM5
 * serial number. Let's see if we can read the verification code over Bluetooth. If we can, let's
 * grab that."). The 16-digit verification code never comes over Bluetooth (pm5/pm5.ts "THE PROOF");
 * this is what does, each field absent when the monitor did not say it:
 *   serialFrom   where device.serial came from: "monitor" (read off 0x0012), "name" (off its
 *                Bluetooth name, as every row before 2026-12-16)
 *   hash         0x003F: the logged workout's hash, 16 hex digits, most significant first
 *   logAddress   0x003F: where the piece sits in the monitor's own log
 *   logSize      0x003F: its size there
 *   ergModel     0x003F: the erg model type
 *   verified     0x003C byte 6, upper nibble: the monitor's "Workout Verified" flag
 *   verifyState  0x003E byte 1: "Workout Verification State", the last one heard in the piece
 * Kept in RowTelemetry.data, no column of its own; absent on everything saved before 2026-12-16. */
export type TelemetryProof = {
  serialFrom?: "monitor" | "name";
  hash?: string;
  logAddress?: number;
  logSize?: number;
  ergModel?: number;
  verified?: number;
  verifyState?: number;
};

export type TelemetryDoc = {
  schema: typeof TELEMETRY_SCHEMA;
  device: TelemetryDevice;
  startedAt: string;
  endedAt: string | null;
  workout: { type: number; target: number; durationType: number };
  totals: TelemetryTotals;
  strokes: TelemetryStroke[];
  samples: TelemetrySample[];
  splits: TelemetrySplit[];
  forceCurves: TelemetryCurve[];
  summary: { s39: WorkoutSummary | null; s3a: AdditionalSummary1 | null; s3c: AdditionalSummary2 | null };
  /* The heart rate strap the monitor was paired to (0x003B), when it said
   * so; absent without one, and on everything saved before 2026-12-09. */
  belt?: HeartRateBelt;
  /* thinned: what fitTelemetryDoc took out to get under the byte cap,
   * absent when nothing was.
   * headTrimmedFromS: the elapsed second the ticks and strokes in this
   * document START at, when the console ran long enough to fill its
   * buffers and drop the front of the piece. Absent when the whole row is
   * here — which it is for anything under a couple of hours. */
  notes: { packetsRecorded: number; packetsDropped: number; thinned?: string; headTrimmedFromS?: number };
  /* WHAT WAS ROWED (owner, 2026-12-14: "we should be able to keep track of whether these meters came
   * from a just rowing session ... a 5K piece or a 20-minute piece or ... 30-second on, 30-second off
   * intervals ... we should be able to ID it"): a short id, "free", "dist:5000", "time:1200",
   * "int:t30r30x8" (mobile/src/erg/workout.ts has them all), and whether the app's picker set it or
   * it was read off the monitor. Absent on everything saved before 2026-12-14 (pieceOfDoc reads
   * those off `workout`). */
  piece?: string;
  pieceFrom?: "app" | "monitor";
  /* AN INTERVAL WORKOUT, interval by interval (TelemetryInterval; owner, 2026-12-15). Absent on
   * every piece that is not intervals, and on everything saved before 2026-12-15. When present the
   * totals are the work alone. */
  intervals?: TelemetryInterval[];
  /* What the monitor says of the piece beyond its figures (TelemetryProof). */
  proof?: TelemetryProof;
};

/* The piece id off what the monitor said it was set to (OBJ_WORKOUTTYPE_T and the duration's unit,
 * 0x00 time in hundredths, 0x40 calories, 0x80 meters). Intervals carry one interval's work; the
 * rest and the count are not on the monitor's status. */
export function pieceOfMonitor(type: number, duration: number, durationType: number): string {
  const per = durationType === 0x00 ? `t${Math.round(duration / 100)}` : durationType === 0x80 ? `d${duration}` : durationType === 0x40 ? `c${duration}` : "";
  if (type === 0 || type === 1) return "free";
  if (type === 2 || type === 3) return `dist:${duration}`;
  if (type === 4 || type === 5) return `time:${Math.round(duration / 100)}`;
  if (type === 6 || type === 7 || type === 12) return per ? `int:${per}` : "int";
  if (type === 8 || type === 9) return "var";
  if (type === 10) return `cal:${duration}`;
  return `pm5:${type}`;
}
export const pieceOfDoc = (doc: Pick<TelemetryDoc, "piece" | "workout">): string => doc.piece ?? pieceOfMonitor(doc.workout.type, doc.workout.target, doc.workout.durationType);
const PIECE_RE = /^[a-z0-9:]{1,40}$/;

/* One row of SESSIONS: the scalar columns of a saved piece. Dates are ISO
 * strings so the page can hand the list to the client as it is. The rower
 * number and the name went with the move out of Rowtember (owner,
 * 2026-09-17: these things should be a little disjoint) — a session belongs
 * to an account now, and the list prints the erg and the piece. */
export type TelemetrySavedRow = {
  id: string;
  device: string;
  simulated: boolean;
  startedAt: string;
  endedAt: string | null;
  meters: number;
  tenths: number;
  strokes: number;
  avgPaceTenths: number | null;
  avgWatts: number | null;
  avgSpm: number | null;
  avgHr: number | null;
  dragFactor: number | null;
  title: string;
  /* LEGACY: the RowEntry a pre-move session was filed against. Null on
   * everything saved since. */
  entryId: string | null;
  /* The Rowtember rower the erg was assigned to when it was saved. */
  rowerNumber: number | null;
  createdAt: string;
};

/* ---- the console model, as much of it as the builder reads ------------ */

/* Structural: Telemetry.tsx's Model satisfies this without importing it. */
export type TelemetryModel = {
  device: { name: string; serial: string; simulated: boolean; model: string | null; firmware: string | null; hardware: string | null } | null;
  general: { elapsedHundredths: number; distanceM: number; workoutType: number; workoutDuration: number; workoutDurationType: number; dragFactor: number } | null;
  a1: { averagePaceS: number; averagePowerW: number | null } | null;
  a2: { averagePowerW: number | null; totalCalories: number } | null;
  summary: WorkoutSummary | null;
  summary1: AdditionalSummary1 | null;
  summary2: AdditionalSummary2 | null;
  /* 0x003B, the paired strap; absent or null without one. */
  belt?: HeartRateBelt | null;
  strokes: {
    n: number;
    elapsedS: number | null;
    distanceM: number | null;
    driveLengthM: number | null;
    driveTimeS: number | null;
    recoveryTimeS: number | null;
    peakLbf: number | null;
    avgLbf: number | null;
    workJ: number | null;
    watts: number | null;
    paceS: number | null;
    spm: number | null;
    hr: number | null;
  }[];
  samples: { t: number; dist: number; pace: number; avgPace: number; spm: number; hr: number | null; watts: number | null; drag: number }[];
  splits: TelemetrySplit[];
  forces: TelemetryCurve[];
  /* pieceStartedAt: the seam of the latest piece on the same erg, when
   * the console saw one; the document starts there, not at the first
   * packet of the recording, so each piece is its own row. */
  rec: { startedAt: string | null; pieceStartedAt?: string | null; packets: ArrayLike<{ t: number }>; dropped: number; headTrimmedFromS?: number | null };
  /* An interval workout's intervals, seconds and meters as floats (the app's erg/model.ts); absent
   * or empty for any other piece. */
  intervals?: { n: number; startS: number; fromM: number; workS: number; workM: number; restS: number; restM: number }[];
  /* The proof the monitor gave (TelemetryProof); absent or null when it gave none. */
  proof?: TelemetryProof | null;
};

const r = (v: number | null | undefined, scale = 1): number => (v === null || v === undefined || !Number.isFinite(v) ? 0 : Math.round(v * scale));
const orNull = (v: number | null | undefined): number | null => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v));

function mean(values: (number | null)[]): number | null {
  let sum = 0;
  let n = 0;
  for (const v of values) {
    if (v === null || !Number.isFinite(v) || v <= 0) continue;
    sum += v;
    n++;
  }
  return n ? Math.round(sum / n) : null;
}

/* Every k-th element counting back from the last, so the last one stays
 * and the whole piece is still there at a coarser step; k of 1 returns the
 * list untouched. */
export function thinBy<T>(items: T[], k: number): T[] {
  if (k <= 1) return items;
  const out: T[] = [];
  for (let i = items.length - 1; i >= 0; i -= k) out.push(items[i]);
  return out.reverse();
}

/* Under the cap by thinning evenly, never by cutting the head off: a 100 K
 * row keeps its first hour as well as its last. */
export function thinTo<T>(items: T[], cap: number): T[] {
  return items.length <= cap ? items : thinBy(items, Math.ceil(items.length / cap));
}

/* At most one tick a second: the LAST tick of each elapsed second wins,
 * so a loaded chart ends where the piece did. Order is kept; past the cap
 * the seconds thin evenly. */
export function downsample(samples: TelemetrySample[], cap = CAPS.samples): TelemetrySample[] {
  const out: TelemetrySample[] = [];
  let lastSec = -1;
  for (const s of samples) {
    const sec = Math.floor(s.elapsedHundredths / 100);
    if (sec === lastSec && out.length) out[out.length - 1] = s;
    else {
      out.push(s);
      lastSec = sec;
    }
  }
  return thinTo(out, cap);
}

/* Tenths of a second per 500 m from a distance and a time; null when
 * there is nothing to divide. */
export function derivePaceTenths(meters: number, tenths: number): number | null {
  if (!(meters > 0) || !(tenths > 0)) return null;
  return Math.round((tenths / meters) * 500);
}

/* The summary's pace is 0x39's when the direct packet carried it, else
 * 0x3C's (the multiplexed 0x39 leaves it out). */
function summaryPaceTenths(summary: TelemetryDoc["summary"]): number | null {
  if (summary.s39?.avgPaceS) return Math.round(summary.s39.avgPaceS * 10);
  if (summary.s3c?.avgPaceS) return Math.round(summary.s3c.avgPaceS * 10);
  return null;
}

export function buildTelemetryDoc(model: TelemetryModel, now = new Date()): TelemetryDoc {
  const dev = model.device;
  const device: TelemetryDevice = {
    name: dev?.name ?? "NO ERG",
    serial: dev?.serial ?? "",
    simulated: dev?.simulated ?? false,
  };
  if (dev?.model) device.model = dev.model;
  if (dev?.firmware) device.firmware = dev.firmware;
  if (dev?.hardware) device.hardware = dev.hardware;

  const packets = model.rec.packets;
  const last = packets.length ? packets[packets.length - 1] : null;
  const startedAt = model.rec.pieceStartedAt ?? model.rec.startedAt ?? now.toISOString();
  const endedAt = last ? new Date(last.t).toISOString() : null;

  const strokes: TelemetryStroke[] = thinTo(model.strokes, CAPS.strokes).map((s) => {
    const row: TelemetryStroke = {
      n: s.n,
      elapsedHundredths: r(s.elapsedS, 100),
      distanceTenths: r(s.distanceM, 10),
      watts: r(s.watts),
      spm: r(s.spm),
      hr: orNull(s.hr),
      driveLengthCm: r(s.driveLengthM, 100),
      driveTimeHundredths: r(s.driveTimeS, 100),
      recoveryTimeHundredths: r(s.recoveryTimeS, 100),
      peakForceTenthsLbf: r(s.peakLbf, 10),
      avgForceTenthsLbf: r(s.avgLbf, 10),
      workTenthsJ: r(s.workJ, 10),
    };
    if (s.paceS !== null && s.paceS > 0) row.pace = Math.round(s.paceS * 100);
    return row;
  });

  const samples = downsample(
    model.samples.map((s) => ({
      elapsedHundredths: r(s.t, 100),
      distanceTenths: r(s.dist, 10),
      paceHundredths: r(s.pace, 100),
      avgPaceHundredths: r(s.avgPace, 100),
      spm: r(s.spm),
      hr: orNull(s.hr),
      watts: orNull(s.watts),
      drag: r(s.drag),
    })),
  );

  const splits = model.splits.slice(-CAPS.splits).map((s) => ({ n: s.n, a: s.a, b: s.b }));
  const forceCurves = thinTo(model.forces, CAPS.curves).map((c) => ({ n: c.n, points: c.points.slice(0, CAPS.curvePoints).map((p) => r(p)) }));

  const headTrimmedFromS = model.rec.headTrimmedFromS;

  const summary = { s39: model.summary, s3a: model.summary1, s3c: model.summary2 };
  const g = model.general;
  const lastStroke = model.strokes.length ? model.strokes[model.strokes.length - 1] : null;

  const intervals = intervalsOf(model.intervals);
  /* An interval workout's totals are its work alone (TelemetryInterval): summed here, never read off
   * the monitor's status, whose clock and meters start again with every interval. */
  const work = intervals ? workOf(intervals) : null;
  const meters = work && intervals ? work.meters + restOf(intervals).meters : Math.floor(summary.s39?.distanceM ?? g?.distanceM ?? lastStroke?.distanceM ?? 0);
  const tenths = work ? work.tenths : Math.round((summary.s39?.elapsedHundredths ?? g?.elapsedHundredths ?? r(lastStroke?.elapsedS, 100)) / 10);
  const totals: TelemetryTotals = {
    meters,
    tenths,
    strokes: lastStroke?.n ?? 0,
    avgPaceTenths: work ? derivePaceTenths(work.meters, tenths) : (summaryPaceTenths(summary) ?? (model.a1?.averagePaceS ? Math.round(model.a1.averagePaceS * 10) : null) ?? derivePaceTenths(meters, tenths)),
    avgWatts: orNull(summary.s3a?.watts) ?? orNull(model.a2?.averagePowerW) ?? orNull(model.a1?.averagePowerW) ?? mean(model.strokes.map((s) => s.watts)),
    avgSpm: orNull(summary.s39?.avgStrokeRate) ?? mean(model.strokes.map((s) => s.spm)),
    avgHr: orNull(summary.s39?.avgHeartRate) ?? mean(model.strokes.map((s) => s.hr)),
    dragFactor: orNull(summary.s39?.dragFactorAvg) ?? orNull(g?.dragFactor),
    calories: orNull(summary.s3a?.totalCalories) ?? orNull(model.a2?.totalCalories),
  };

  const notes: TelemetryDoc["notes"] = { packetsRecorded: packets.length, packetsDropped: model.rec.dropped };
  /* The console dropped the front of the piece to stay in memory. The
   * totals still describe the whole row, so the document has to say where
   * its own ticks and strokes begin or a reader will take them for the
   * start. */
  if (headTrimmedFromS !== null && headTrimmedFromS !== undefined && Number.isFinite(headTrimmedFromS)) {
    notes.headTrimmedFromS = Math.max(0, Math.round(headTrimmedFromS));
  }

  return {
    schema: TELEMETRY_SCHEMA,
    device,
    startedAt,
    endedAt,
    workout: { type: g?.workoutType ?? 0, target: g?.workoutDuration ?? 0, durationType: g?.workoutDurationType ?? 0 },
    totals,
    strokes,
    samples,
    splits,
    forceCurves,
    summary,
    ...(model.belt ? { belt: { manufacturerId: model.belt.manufacturerId, deviceType: model.belt.deviceType, beltId: model.belt.beltId } } : {}),
    notes,
    ...(intervals ? { intervals } : {}),
    ...(model.proof && Object.keys(model.proof).length ? { proof: { ...model.proof } } : {}),
  };
}

/* The model's intervals in the document's units; null when there are none. */
function intervalsOf(list: TelemetryModel["intervals"]): TelemetryInterval[] | null {
  if (!list || !list.length) return null;
  return list.slice(0, CAPS.intervals).map((v) => {
    const workTenths = Math.max(0, r(v.workM, 10));
    const workHundredths = Math.max(0, r(v.workS, 100));
    return {
      n: v.n,
      startHundredths: Math.max(0, r(v.startS, 100)),
      fromTenths: Math.max(0, r(v.fromM, 10)),
      workHundredths,
      workTenths,
      paceTenths: derivePaceTenths(workTenths / 10, Math.round(workHundredths / 10)),
      restHundredths: Math.max(0, r(v.restS, 100)),
      restTenths: Math.max(0, r(v.restM, 10)),
    };
  });
}

/* The work of an interval workout, whole meters and tenths of a second: the totals' convention. */
export function workOf(intervals: TelemetryInterval[]): { meters: number; tenths: number } {
  let m = 0;
  let h = 0;
  for (const v of intervals) {
    m += v.workTenths;
    h += v.workHundredths;
  }
  return { meters: Math.floor(m / 10), tenths: Math.round(h / 10) };
}

/* The rests of an interval workout: the meters pulled in them (whole) and their time (tenths). */
export function restOf(intervals: TelemetryInterval[]): { meters: number; tenths: number } {
  let m = 0;
  let h = 0;
  for (const v of intervals) {
    m += v.restTenths;
    h += v.restHundredths;
  }
  return { meters: Math.floor(m / 10), tenths: Math.round(h / 10) };
}

/* ---- under the byte cap ---------------------------------------------- */

/* How little is worth keeping: past this a thinned list stops being a
 * picture of the piece, so the next list gives instead. */
const FIT_FLOOR = { samples: 120, curves: 16, strokes: 120 } as const;

const countWord = (was: number, now: number) => `${was.toLocaleString("en-US")} → ${now.toLocaleString("en-US")}`;

/* FIT A LONG PIECE INTO A SAVE. The route refuses a body over
 * CAPS.jsonBytes, and it refuses it after the whole thing has gone up the
 * wire — so an hour and a half of rowing would answer "2.3 MB, the cap is
 * 2 MB" and leave the only copy of the piece in the tab that recorded it.
 *
 * So thin it here instead, and say so. Ticks go first and go furthest:
 * they are a second apart to begin with, and two seconds still draws the
 * same curve. Then every other force curve, then — last, because the
 * per-stroke table IS the piece — every other stroke. Round after round
 * until it fits, and what went is written into notes.thinned for whoever
 * reads the row later.
 *
 * Nothing is cut off either end: thinBy keeps the last element and steps
 * back through the whole list, so a thinned 100 K row still starts where
 * it started and ends where it ended. */
export function fitTelemetryDoc(doc: TelemetryDoc, cap = CAPS.jsonBytes): TelemetryDoc {
  const size = (d: TelemetryDoc) => JSON.stringify(d).length;
  if (size(doc) <= cap) return doc;

  const was = { samples: doc.samples.length, curves: doc.forceCurves.length, strokes: doc.strokes.length };
  let samples = doc.samples;
  let curves = doc.forceCurves;
  let strokes = doc.strokes;

  const draft = (): TelemetryDoc => {
    const parts: string[] = [];
    if (samples.length < was.samples) parts.push(`ticks ${countWord(was.samples, samples.length)}`);
    if (curves.length < was.curves) parts.push(`force curves ${countWord(was.curves, curves.length)}`);
    if (strokes.length < was.strokes) parts.push(`strokes ${countWord(was.strokes, strokes.length)}`);
    const notes = { ...doc.notes, thinned: `over the ${cap / 1_000_000} MB cap, so it was thinned: ${parts.join(", ")}` };
    return { ...doc, samples, forceCurves: curves, strokes, notes };
  };

  /* Sixteen rounds halves a list sixty-five thousand times over; the floors
   * stop it long before that. */
  for (let round = 0; round < 16; round++) {
    if (samples.length > FIT_FLOOR.samples) {
      samples = thinBy(samples, 2);
      if (size(draft()) <= cap) return draft();
    }
    if (curves.length > FIT_FLOOR.curves) {
      curves = thinBy(curves, 2);
      if (size(draft()) <= cap) return draft();
    }
    if (strokes.length > FIT_FLOOR.strokes) {
      strokes = thinBy(strokes, 2);
      if (size(draft()) <= cap) return draft();
    }
    if (samples.length <= FIT_FLOOR.samples && curves.length <= FIT_FLOOR.curves && strokes.length <= FIT_FLOOR.strokes) break;
  }

  /* Thinned to the floors and still over — only a document with enormous
   * summary or split packets gets here. The force curves are the least of
   * it, so they go whole rather than let the save be refused. */
  if (size(draft()) > cap && curves.length) curves = [];
  return draft();
}

/* ---- validation: a clean copy or one printable line -------------------- */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const intOrNull = (v: unknown): number | null | undefined => (v === null ? null : isInt(v) ? v : undefined);
const numOrNull = (v: unknown): number | null | undefined => (v === null ? null : isNum(v) ? v : undefined);

class Bad extends Error {}
const bad = (line: string): never => {
  throw new Bad(line);
};

const str = (v: unknown, what: string, max = 200): string => {
  if (typeof v !== "string") bad(`${what} must be a string`);
  return (v as string).slice(0, max);
};
const int = (v: unknown, what: string): number => {
  if (!isInt(v)) bad(`${what} must be an integer`);
  return v as number;
};
const num = (v: unknown, what: string): number => {
  if (!isNum(v)) bad(`${what} must be a number`);
  return v as number;
};
const intN = (v: unknown, what: string): number | null => {
  const x = intOrNull(v);
  if (x === undefined) bad(`${what} must be an integer or null`);
  return x as number | null;
};
const numN = (v: unknown, what: string): number | null => {
  const x = numOrNull(v);
  if (x === undefined) bad(`${what} must be a number or null`);
  return x as number | null;
};
const iso = (v: unknown, what: string): string => {
  const s = str(v, what, 40);
  if (Number.isNaN(Date.parse(s))) bad(`${what} is not a date`);
  return s;
};
const list = (v: unknown, what: string, cap: number): unknown[] => {
  if (!Array.isArray(v)) bad(`${what} must be a list`);
  if ((v as unknown[]).length > cap) bad(`${what}: ${(v as unknown[]).length.toLocaleString("en-US")} is over the cap of ${cap.toLocaleString("en-US")}`);
  return v as unknown[];
};
const obj = (v: unknown, what: string): Record<string, unknown> => {
  if (!isObj(v)) bad(`${what} must be an object`);
  return v as Record<string, unknown>;
};
/* A decoded packet copied field by field: every value a finite number or
 * null, nothing else rides along. */
const packet = <T>(v: unknown, what: string, keys: (keyof T & string)[], nullable: (keyof T & string)[] = []): T | null => {
  if (v === null || v === undefined) return null;
  const o = obj(v, what);
  const out: Record<string, number | null> = {};
  for (const k of keys) out[k] = nullable.includes(k) ? numN(o[k], `${what}.${k}`) : num(o[k], `${what}.${k}`);
  return out as unknown as T;
};

const SPLIT_A: (keyof SplitData & string)[] = ["elapsedS", "distanceM", "splitTimeS", "splitDistanceM", "intervalRestTimeS", "intervalRestDistanceM", "splitType", "splitNumber"];
const SPLIT_B: (keyof AdditionalSplitData & string)[] = ["elapsedS", "avgStrokeRate", "workHeartRate", "restHeartRate", "avgPaceS", "totalCalories", "avgCalories", "speedMps", "powerW", "avgDragFactor", "splitNumber", "ergMachineType"];
const S39: (keyof WorkoutSummary & string)[] = ["logDate", "logTime", "elapsedHundredths", "elapsedS", "distanceM", "avgStrokeRate", "endingHeartRate", "avgHeartRate", "minHeartRate", "maxHeartRate", "dragFactorAvg", "recoveryHeartRate", "workoutType", "avgPaceS"];
const S3A: (keyof AdditionalSummary1 & string)[] = ["logDate", "logTime", "splitType", "splitSize", "splitCount", "totalCalories", "watts", "totalRestDistanceM", "intervalRestTimeS", "avgCalories"];
const S3C: (keyof AdditionalSummary2 & string)[] = ["logDate", "logTime", "avgPaceS", "gameId", "workoutVerified", "gameScore", "ergMachineType"];

/* The proof, field by field (TelemetryProof); undefined when nothing in it is the right shape. */
const PROOF_INTS = ["logAddress", "logSize", "ergModel", "verified", "verifyState"] as const;
function proofOf(v: unknown): TelemetryProof | undefined {
  if (!isObj(v)) return undefined;
  const p: TelemetryProof = {};
  if (v.serialFrom === "monitor" || v.serialFrom === "name") p.serialFrom = v.serialFrom;
  if (typeof v.hash === "string" && /^[0-9a-f]{16}$/.test(v.hash)) p.hash = v.hash;
  for (const k of PROOF_INTS) {
    const n = v[k];
    if (isInt(n) && n >= 0 && n <= 0xffffffff) p[k] = n;
  }
  return Object.keys(p).length ? p : undefined;
}

export function validateTelemetryDoc(input: unknown): TelemetryDoc | string {
  try {
    const d = obj(input, "doc");
    if (d.schema !== TELEMETRY_SCHEMA) bad(`doc.schema must be ${TELEMETRY_SCHEMA}`);

    const dv = obj(d.device, "device");
    const device: TelemetryDevice = { name: str(dv.name, "device.name", 80), serial: str(dv.serial, "device.serial", 40), simulated: dv.simulated === true };
    if (typeof dv.model === "string") device.model = dv.model.slice(0, 80);
    if (typeof dv.firmware === "string") device.firmware = dv.firmware.slice(0, 80);
    if (typeof dv.hardware === "string") device.hardware = dv.hardware.slice(0, 80);

    const startedAt = iso(d.startedAt, "startedAt");
    const endedAt = d.endedAt === null || d.endedAt === undefined ? null : iso(d.endedAt, "endedAt");

    const w = obj(d.workout, "workout");
    const workout = { type: int(w.type, "workout.type"), target: int(w.target, "workout.target"), durationType: int(w.durationType, "workout.durationType") };

    const t = obj(d.totals, "totals");
    const totals: TelemetryTotals = {
      meters: int(t.meters, "totals.meters"),
      tenths: int(t.tenths, "totals.tenths"),
      strokes: int(t.strokes, "totals.strokes"),
      avgPaceTenths: intN(t.avgPaceTenths, "totals.avgPaceTenths"),
      avgWatts: intN(t.avgWatts, "totals.avgWatts"),
      avgSpm: intN(t.avgSpm, "totals.avgSpm"),
      avgHr: intN(t.avgHr, "totals.avgHr"),
      dragFactor: intN(t.dragFactor, "totals.dragFactor"),
      calories: intN(t.calories, "totals.calories"),
    };
    if (totals.meters < 0 || totals.tenths < 0 || totals.strokes < 0) bad("totals cannot be negative");

    const strokes = list(d.strokes, "strokes", CAPS.strokes).map((v, i) => {
      const s = obj(v, `strokes[${i}]`);
      const row: TelemetryStroke = {
        n: int(s.n, "stroke.n"),
        elapsedHundredths: int(s.elapsedHundredths, "stroke.elapsedHundredths"),
        distanceTenths: int(s.distanceTenths, "stroke.distanceTenths"),
        watts: int(s.watts, "stroke.watts"),
        spm: int(s.spm, "stroke.spm"),
        hr: intN(s.hr, "stroke.hr"),
        driveLengthCm: int(s.driveLengthCm, "stroke.driveLengthCm"),
        driveTimeHundredths: int(s.driveTimeHundredths, "stroke.driveTimeHundredths"),
        recoveryTimeHundredths: int(s.recoveryTimeHundredths, "stroke.recoveryTimeHundredths"),
        peakForceTenthsLbf: int(s.peakForceTenthsLbf, "stroke.peakForceTenthsLbf"),
        avgForceTenthsLbf: int(s.avgForceTenthsLbf, "stroke.avgForceTenthsLbf"),
        workTenthsJ: int(s.workTenthsJ, "stroke.workTenthsJ"),
      };
      if (s.pace !== undefined && s.pace !== null) row.pace = int(s.pace, "stroke.pace");
      return row;
    });

    const samples = list(d.samples, "samples", CAPS.samples).map((v, i) => {
      const s = obj(v, `samples[${i}]`);
      return {
        elapsedHundredths: int(s.elapsedHundredths, "sample.elapsedHundredths"),
        distanceTenths: int(s.distanceTenths, "sample.distanceTenths"),
        paceHundredths: int(s.paceHundredths, "sample.paceHundredths"),
        avgPaceHundredths: int(s.avgPaceHundredths, "sample.avgPaceHundredths"),
        spm: int(s.spm, "sample.spm"),
        hr: intN(s.hr, "sample.hr"),
        watts: intN(s.watts, "sample.watts"),
        drag: int(s.drag, "sample.drag"),
      };
    });
    /* ONE PIECE, IN ORDER. A recording made before 2026-09-22 can open on a
     * stray tick from the piece before it on the same monitor (hub.ts,
     * case additional1) — a first sample whose clock reads 19:04.2 on a
     * 19:02.7 row. Played back, that tick sorted to the end and put the
     * previous row's time on the finish. So a sample past the piece's own
     * clock is dropped, and a sample the next one runs BEHIND is a stray
     * head and comes off. */
    const clockCap = totals.tenths > 0 ? totals.tenths * 10 + 200 : Number.POSITIVE_INFINITY;
    const ordered: typeof samples = [];
    for (const smp of samples) {
      if (smp.elapsedHundredths > clockCap) continue;
      while (ordered.length && ordered[ordered.length - 1].elapsedHundredths > smp.elapsedHundredths) ordered.pop();
      ordered.push(smp);
    }
    samples.length = 0;
    samples.push(...ordered);

    const splits = list(d.splits, "splits", CAPS.splits).map((v, i) => {
      const s = obj(v, `splits[${i}]`);
      return {
        n: int(s.n, "split.n"),
        a: packet<SplitData>(s.a, "split.a", SPLIT_A),
        b: packet<AdditionalSplitData>(s.b, "split.b", SPLIT_B, ["workHeartRate", "restHeartRate", "ergMachineType"]),
      };
    });

    const forceCurves = list(d.forceCurves, "forceCurves", CAPS.curves).map((v, i) => {
      const c = obj(v, `forceCurves[${i}]`);
      const points = list(c.points, `forceCurves[${i}].points`, CAPS.curvePoints).map((p, j) => int(p, `forceCurves[${i}].points[${j}]`));
      return { n: int(c.n, "curve.n"), points };
    });

    const sm = obj(d.summary ?? {}, "summary");
    const summary = {
      s39: packet<WorkoutSummary>(sm.s39, "summary.s39", S39, ["endingHeartRate", "avgHeartRate", "minHeartRate", "maxHeartRate", "avgPaceS"]),
      s3a: packet<AdditionalSummary1>(sm.s3a, "summary.s3a", S3A, ["splitType"]),
      s3c: packet<AdditionalSummary2>(sm.s3c, "summary.s3c", S3C),
    };

    const n = obj(d.notes ?? {}, "notes");
    const notes: TelemetryDoc["notes"] = {
      packetsRecorded: isInt(n.packetsRecorded) ? n.packetsRecorded : 0,
      packetsDropped: isInt(n.packetsDropped) ? n.packetsDropped : 0,
    };
    /* Both of these say what is NOT in the document, so they have to
     * survive the copy or the row stores a quiet lie. Trusted only as far
     * as their shape: a line of text with a ceiling, and a count of
     * seconds. */
    if (typeof n.thinned === "string" && n.thinned.trim()) notes.thinned = n.thinned.trim().slice(0, 200);
    if (isInt(n.headTrimmedFromS) && n.headTrimmedFromS > 0) notes.headTrimmedFromS = n.headTrimmedFromS;

    const belt = packet<HeartRateBelt>(d.belt, "belt", ["manufacturerId", "deviceType", "beltId"]);

    const piece = typeof d.piece === "string" && PIECE_RE.test(d.piece) ? d.piece : undefined;
    const pieceFrom = d.pieceFrom === "app" || d.pieceFrom === "monitor" ? d.pieceFrom : undefined;
    /* The intervals, field by field; absent on everything that is not an interval workout. */
    const intervals =
      d.intervals === undefined || d.intervals === null
        ? undefined
        : list(d.intervals, "intervals", CAPS.intervals).map((v, i) => {
            const o = obj(v, `intervals[${i}]`);
            const iv: TelemetryInterval = {
              n: int(o.n, "interval.n"),
              startHundredths: int(o.startHundredths, "interval.startHundredths"),
              fromTenths: int(o.fromTenths, "interval.fromTenths"),
              workHundredths: int(o.workHundredths, "interval.workHundredths"),
              workTenths: int(o.workTenths, "interval.workTenths"),
              paceTenths: intN(o.paceTenths, "interval.paceTenths"),
              restHundredths: int(o.restHundredths, "interval.restHundredths"),
              restTenths: int(o.restTenths, "interval.restTenths"),
            };
            if (iv.startHundredths < 0 || iv.fromTenths < 0 || iv.workHundredths < 0 || iv.workTenths < 0 || iv.restHundredths < 0 || iv.restTenths < 0) bad("intervals cannot be negative");
            return iv;
          });
    const proof = proofOf(d.proof);
    const doc: TelemetryDoc = { schema: TELEMETRY_SCHEMA, device, startedAt, endedAt, workout, totals, strokes, samples, splits, forceCurves, summary, ...(belt ? { belt } : {}), notes, ...(piece ? { piece, ...(pieceFrom ? { pieceFrom } : {}) } : {}), ...(intervals && intervals.length ? { intervals } : {}), ...(proof ? { proof } : {}) };
    const bytes = JSON.stringify(doc).length;
    if (bytes > CAPS.jsonBytes) bad(`the session is ${(bytes / 1_000_000).toFixed(1)} MB — the cap is ${CAPS.jsonBytes / 1_000_000} MB`);
    return doc;
  } catch (e) {
    if (e instanceof Bad) return e.message;
    return `the document could not be read (${e instanceof Error ? e.message : String(e)})`;
  }
}

/* ---- the scalar columns --------------------------------------------- */

export type TelemetryColumns = {
  device: string;
  simulated: boolean;
  startedAt: Date;
  endedAt: Date | null;
  meters: number;
  tenths: number;
  strokes: number;
  avgPaceTenths: number | null;
  avgWatts: number | null;
  avgSpm: number | null;
  avgHr: number | null;
  dragFactor: number | null;
  /* The piece id (pieceOfDoc), for RowTelemetry.workout. */
  workout: string;
};

/* The scalar columns of the row: the summary is the monitor's own
 * arithmetic and wins, the totals the builder worked out come next, the
 * stroke means are the last resort. NOTHING ROWTEMBER comes out of here —
 * no challenge, no participant, no rower number; the store sets the
 * account and leaves those columns as the schema left them. */
export function columnsFrom(doc: TelemetryDoc): TelemetryColumns {
  const { summary, totals, strokes } = doc;
  const s39 = summary.s39;
  /* An interval workout's pace is its work's (TelemetryInterval): the totals', not the monitor's. */
  const ivPace = doc.intervals?.length ? (totals.avgPaceTenths ?? derivePaceTenths(totals.meters, totals.tenths)) : null;
  return {
    device: doc.device.name,
    simulated: doc.device.simulated,
    startedAt: new Date(doc.startedAt),
    endedAt: doc.endedAt ? new Date(doc.endedAt) : null,
    meters: totals.meters,
    tenths: totals.tenths,
    strokes: totals.strokes,
    avgPaceTenths: ivPace ?? summaryPaceTenths(summary) ?? totals.avgPaceTenths ?? derivePaceTenths(totals.meters, totals.tenths),
    avgWatts: orNull(summary.s3a?.watts) ?? totals.avgWatts ?? mean(strokes.map((s) => s.watts)),
    avgSpm: orNull(s39?.avgStrokeRate) ?? totals.avgSpm ?? mean(strokes.map((s) => s.spm)),
    avgHr: orNull(s39?.avgHeartRate) ?? totals.avgHr ?? mean(strokes.map((s) => s.hr)),
    dragFactor: orNull(s39?.dragFactorAvg) ?? totals.dragFactor,
    workout: pieceOfDoc(doc),
  };
}

/* "SIMULATED PM5 · 2,000 m · 7:52.3": what the title box starts with. */
export function defaultTitle(doc: Pick<TelemetryDoc, "device" | "totals">): string {
  return `${doc.device.name} · ${doc.totals.meters.toLocaleString("en-US")} m · ${fmtTenthsClock(doc.totals.tenths)}`;
}

/* The same title straight off the model, without building the arrays —
 * the console reads this on every paint. */
export function quickTitle(model: Pick<TelemetryModel, "device" | "general" | "summary" | "strokes">): string {
  const last = model.strokes.length ? model.strokes[model.strokes.length - 1] : null;
  const meters = Math.floor(model.summary?.distanceM ?? model.general?.distanceM ?? last?.distanceM ?? 0);
  const tenths = Math.round((model.summary?.elapsedHundredths ?? model.general?.elapsedHundredths ?? r(last?.elapsedS, 100)) / 10);
  return defaultTitle({ device: { name: model.device?.name ?? "NO ERG", serial: "", simulated: false }, totals: { meters, tenths } as TelemetryTotals });
}

/* 47523 tenths -> "1:19:12.3"; short pieces without the hour. */
export function fmtTenthsClock(tenths: number): string {
  const t = Math.max(0, Math.round(tenths));
  const h = Math.floor(t / 36000);
  const m = Math.floor((t % 36000) / 600);
  const s = Math.floor((t % 600) / 10);
  const ms = `${String(m).padStart(h ? 2 : 1, "0")}:${String(s).padStart(2, "0")}.${t % 10}`;
  return h ? `${h}:${ms}` : ms;
}

export function cleanTitle(v: unknown, fallback: string): string {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, CAPS.title) : "";
  return s || fallback;
}
