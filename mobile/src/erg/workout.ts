import AsyncStorage from "@react-native-async-storage/async-storage";
import { pieceOfMonitor } from "../pm5/session";
import { LIMITS, fixedDistance, fixedIntervals, fixedTime, justRow, terminate, variableIntervals } from "../pm5/csafe";

/* WHAT THE ROWER IS ROWING (owner, 2026-12-14: "when we say just row, let's give them the option of
 * like free row ... Or we can do 5K, 10K, 1 hour, 30 minutes ... set time, set distance, and then
 * custom time, custom distance ... preset on whatever you put it at last time ... 30 on, 30 off ...
 * can we set that up in the app that you can just send it to the erg"). One workout, four kinds,
 * written to the PM5 (pm5/csafe.ts) from the picker (screens/WorkoutPicker.tsx).
 *
 * AND EVERY ROW SAYS WHICH IT WAS (owner, the same day: "we should be able to keep track of whether
 * these meters came from a just rowing session ... a 5K piece or a 20-minute piece or ... 30-second
 * on, 30-second off intervals. We don't have to necessarily display any of that right now, but we
 * should be able to ID it"). `pieceKey` is the short id kept with the recording (TelemetryDoc.piece,
 * and RowTelemetry.workout on the site):
 *
 *   free            just row
 *   dist:5000       a fixed distance
 *   time:1200       a fixed time, seconds
 *   int:t30r30x8    intervals: t time or d meters of work, r seconds of rest, x how many (none: open)
 *   cal:100         a fixed calorie piece (set on the monitor; the app does not offer it)
 *   var             variable intervals set on the monitor, which the app cannot read back
 *
 * Set from the picker when the monitor is rowing what the picker sent; otherwise read off the
 * monitor's own workout type (pieceOfMonitor), so a piece set by hand at the PM5 is named too. */

export type Workout =
  | { kind: "free" }
  | { kind: "distance"; meters: number }
  | { kind: "time"; seconds: number }
  | { kind: "intervals"; unit: "time" | "distance"; work: number; rest: number; /* 0: until the rower stops */ count: number };

export function pieceKey(w: Workout): string {
  if (w.kind === "free") return "free";
  if (w.kind === "distance") return `dist:${Math.round(w.meters)}`;
  if (w.kind === "time") return `time:${Math.round(w.seconds)}`;
  return `int:${w.unit === "time" ? "t" : "d"}${Math.round(w.work)}r${Math.round(w.rest)}${w.count > 0 ? `x${w.count}` : ""}`;
}

/* The same id off what the monitor says it is set to (pm5/session.ts, shared with the site). */
export { pieceOfMonitor };

/* Whether the monitor is set to what the picker sent: the same kind, and the same target where the
   monitor says one. */
export function monitorMatches(w: Workout, type: number, duration: number, durationType: number): boolean {
  const m = pieceOfMonitor(type, duration, durationType);
  if (w.kind === "intervals") return w.count > 0 ? m === "var" : m === `int:${w.unit === "time" ? "t" : "d"}${Math.round(w.work)}`;
  return m === pieceKey(w);
}

/* Words for a workout: "5,000 m", "20:00", "30 s on · 30 s off × 8". */
export const clockWords = (s: number): string => {
  const v = Math.max(0, Math.round(s));
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  const r = v % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
};
const onWords = (unit: "time" | "distance", v: number) => (unit === "distance" ? `${Math.round(v).toLocaleString("en-US")} m` : v < 60 ? `${v} s` : clockWords(v));
export function workoutWords(w: Workout): string {
  if (w.kind === "free") return "Free row";
  if (w.kind === "distance") return `${Math.round(w.meters).toLocaleString("en-US")} m`;
  if (w.kind === "time") return clockWords(w.seconds);
  return `${onWords(w.unit, w.work)} on · ${w.rest < 60 ? `${w.rest} s` : clockWords(w.rest)} off${w.count > 0 ? ` × ${w.count}` : ""}`;
}

/* The frames that set the monitor to it, the stop first. */
export function workoutFrames(w: Workout): number[][] {
  const stop = terminate();
  if (w.kind === "free") return [stop, justRow()];
  if (w.kind === "distance") return [stop, fixedDistance(w.meters)];
  if (w.kind === "time") return [stop, fixedTime(w.seconds)];
  if (w.count > 0) return [stop, ...variableIntervals(Array.from({ length: Math.min(w.count, LIMITS.maxIntervals) }, () => ({ unit: w.unit, work: w.work, rest: w.rest })))];
  return [stop, fixedIntervals(w.unit, w.work, w.rest)];
}

/* Write it to a monitor: each frame in turn, a breath between, so the monitor finishes one before
   the next comes. */
export async function sendWorkout(send: (bytes: number[]) => Promise<void>, w: Workout): Promise<void> {
  const frames = workoutFrames(w);
  for (let i = 0; i < frames.length; i++) {
    if (i) await new Promise((r) => setTimeout(r, 250));
    await send(frames[i]);
  }
}

/* ---------------------------------------------------------------- the last one picked */

/* Each kind starts on what the rower put it on last time, else 5,000 m, 20:00, 30 s on / 30 s off × 8. */
export type Lasts = { distance: number; time: number; intervals: { unit: "time" | "distance"; work: number; rest: number; count: number }; kind: Workout["kind"] };
export const DEFAULT_LASTS: Lasts = { distance: 5000, time: 20 * 60, intervals: { unit: "time", work: 30, rest: 30, count: 8 }, kind: "free" };
const KEY = "row.workout.last/1";
let lasts: Lasts = DEFAULT_LASTS;
let loaded = false;
export async function loadLasts(): Promise<Lasts> {
  if (loaded) return lasts;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) lasts = { ...DEFAULT_LASTS, ...(JSON.parse(raw) as Partial<Lasts>) };
  } catch {
    /* the defaults */
  }
  return lasts;
}
export function keepLast(w: Workout): void {
  lasts = { ...lasts, kind: w.kind, ...(w.kind === "distance" ? { distance: w.meters } : w.kind === "time" ? { time: w.seconds } : w.kind === "intervals" ? { intervals: { unit: w.unit, work: w.work, rest: w.rest, count: w.count } } : {}) };
  AsyncStorage.setItem(KEY, JSON.stringify(lasts)).catch(() => null);
}

/* ---------------------------------------------------------------- the piece this phone set */

/* What the picker last sent to this phone's monitor, for the recording to say (model.ts toDoc reads
   it through chosenPiece, and keeps it only when the monitor is set to it). */
let chosen: { w: Workout; at: number } | null = null;
export const choose = (w: Workout | null) => {
  chosen = w ? { w, at: Date.now() } : null;
};
export const chosenWorkout = (): Workout | null => chosen?.w ?? null;

/* The id for the recording: the picker's, when the monitor is rowing it, else the monitor's own. */
export function pieceFor(type: number, duration: number, durationType: number): { piece: string; from: "app" | "monitor" } {
  const w = chosen?.w;
  if (w && monitorMatches(w, type, duration, durationType)) return { piece: pieceKey(w), from: "app" };
  return { piece: pieceOfMonitor(type, duration, durationType), from: "monitor" };
}

/* "m:ss", "mm:ss" or "h:mm:ss" typed in: seconds, or null. "15:30" is 930; "90" is 90. */
export function parseClock(s: string): number | null {
  const parts = s.trim().split(":").map((p) => p.trim());
  if (!parts.length || parts.some((p) => !/^\d+$/.test(p)) || parts.length > 3) return null;
  return parts.reduce((a, p) => a * 60 + Number(p), 0);
}
