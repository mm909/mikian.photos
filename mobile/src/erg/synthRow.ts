import { TELEMETRY_SCHEMA, type TelemetryDoc, type TelemetryStroke } from "../pm5/session";

/* A MADE-UP RECORDING, stroke by stroke, from a shape (2026-12-14): the pace, the rate, the heart
 * rate, the peak force and the recovery as each stands at a fraction of the piece. It feeds the
 * row readings' check (scripts/reading-check.ts) and the developer's replay of a row's end
 * (erg/replay.ts), so each can be given the row it needs: a fade, a late push, a steady row.
 * Nothing here talks to a monitor; the document is the shape a recording is saved in, and
 * analyseSession reads it as it reads a real one. */

export type Shape = {
  meters: number;
  /* Seconds a 500 at a fraction (0 to 1) of the piece. */
  pace: (f: number) => number;
  /* Strokes a minute at a fraction of the piece. */
  spm: (f: number) => number;
  /* Beats a minute, or none (no strap). */
  hr?: ((f: number) => number) | null;
  /* Peak force in newtons. */
  peakN?: (f: number) => number;
  /* Seconds of recovery a stroke; a share of the stroke's time when left out. */
  recS?: (f: number) => number;
  /* A small wobble stroke to stroke, seeded, so two runs give the same row. */
  seed?: number;
  wobble?: number;
  startedAt?: string;
};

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

const LBF = 4.448222;
const bell = (peakLbf: number) => Array.from({ length: 24 }, (_, i) => Math.round(peakLbf * Math.sin((Math.PI * (i + 0.5)) / 24) ** 1.4));

export function synthDoc(sh: Shape): TelemetryDoc {
  const rnd = prng(sh.seed ?? 1);
  const wob = sh.wobble ?? 0.6;
  const strokes: TelemetryStroke[] = [];
  const curves: { n: number; points: number[] }[] = [];
  let t = 0;
  let d = 0;
  let n = 0;
  /* The first strokes off a standing start are slow, as on a monitor. */
  const start = [22, 12, 6, 3, 1];
  while (d < sh.meters) {
    const f = d / sh.meters;
    const pace = Math.max(80, sh.pace(f) + (start[n] ?? 0) + (rnd() - 0.5) * 2 * wob);
    const spm = Math.max(14, Math.round(sh.spm(f) + (rnd() - 0.5) * 0.8));
    let period = 60 / spm;
    let step = (period * 500) / pace;
    if (d + step >= sh.meters) {
      const k = (sh.meters - d) / step;
      period *= k;
      step = sh.meters - d;
    }
    t += period;
    d += step;
    n++;
    const watts = Math.round(2.8 / (pace / 500) ** 3);
    const rec = sh.recS ? sh.recS(f) : (60 / spm) * 0.64;
    const drive = Math.max(0.4, 60 / spm - rec);
    const peakN = (sh.peakN ? sh.peakN(f) : 760) * (1 + (rnd() - 0.5) * 0.04);
    const peakLbf = peakN / LBF;
    strokes.push({
      n,
      elapsedHundredths: Math.round(t * 100),
      distanceTenths: Math.round(d * 10),
      watts,
      spm,
      hr: sh.hr ? Math.round(sh.hr(f)) : null,
      driveLengthCm: 138,
      driveTimeHundredths: Math.round(drive * 100),
      recoveryTimeHundredths: Math.round(rec * 100),
      peakForceTenthsLbf: Math.round(peakLbf * 10),
      avgForceTenthsLbf: Math.round(peakLbf * 5.6),
      workTenthsJ: Math.round(watts * (60 / spm) * 10),
      pace: Math.round(pace * 100),
    });
    curves.push({ n, points: bell(peakLbf) });
  }
  const seconds = t;
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const avgHr = sh.hr ? avg(strokes.map((s) => s.hr ?? 0)) : null;
  const started = sh.startedAt ?? new Date().toISOString();
  return {
    schema: TELEMETRY_SCHEMA,
    device: { name: "Replay", serial: "", simulated: true },
    startedAt: started,
    endedAt: new Date(Date.parse(started) + seconds * 1000).toISOString(),
    workout: { type: 0, target: sh.meters, durationType: 0 },
    totals: {
      meters: sh.meters,
      tenths: Math.round(seconds * 10),
      strokes: n,
      avgPaceTenths: Math.round((seconds / sh.meters) * 5000),
      avgWatts: Math.round(avg(strokes.map((s) => s.watts)) ?? 0),
      avgSpm: Math.round(avg(strokes.map((s) => s.spm)) ?? 0),
      avgHr: avgHr === null ? null : Math.round(avgHr),
      dragFactor: 120,
      calories: null,
    },
    strokes,
    samples: strokes.map((s) => ({ elapsedHundredths: s.elapsedHundredths, distanceTenths: s.distanceTenths, paceHundredths: s.pace ?? 0, avgPaceHundredths: s.pace ?? 0, spm: s.spm, hr: s.hr, watts: s.watts, drag: 120 })),
    splits: [],
    forceCurves: curves,
    summary: { s39: null, s3a: null, s3c: null },
    notes: { packetsRecorded: strokes.length * 4, packetsDropped: 0 },
  };
}

/* A line from a to b over the piece, flat before `from` and after `to`. */
export const ramp = (a: number, b: number, from = 0, to = 1) => (f: number) => (f <= from ? a : f >= to ? b : a + ((b - a) * (f - from)) / (to - from));
/* Held at a until `at`, then b. */
export const step = (a: number, b: number, at: number) => (f: number) => (f < at ? a : b);
export const flat = (a: number) => () => a;
