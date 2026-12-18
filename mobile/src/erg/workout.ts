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
  if (w.kind === "intervals") {
    if (w.count > 0 ? m === "var" : m === `int:${w.unit === "time" ? "t" : "d"}${Math.round(w.work)}`) return true;
  } else if (m === pieceKey(w)) return true;
  /* A TARGET OF 0 IS NOT A REFUSAL (owner, 2026-12-17, at the gym: "it looks like it sets it correctly, but it
     just doesn't read it"; the read-back said "Your PM5 says 0 meters" for a 10,000 m the monitor showed). A
     PM5 just set to a distance or a time says the kind at once and the target only once the piece starts. The
     right kind with no target yet is the workout this phone sent last. */
  return duration === 0 && w.kind !== "free" && monitorTook(w, type) && sentKey === pieceKey(w);
}

/* The workout this phone last wrote to its monitor (sendWorkout). */
let sentKey: string | null = null;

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

/* WHAT THE PM5 SAYS IT IS SET TO, in words (owner, 2026-12-16: "Show the erg's state as soon as
   connected: workout already set?"): the id off its own status (pieceOfMonitor) said as the picker
   says it. An interval workout's status carries the work of one interval, not the rest or the count. */
/* "45 s", "1 min", "1:30", "20 min", "1 hr", "1:15:00": a time as it is said (the picker's words, 12-16b). */
export function saidTime(sec: number): string {
  const v = Math.max(0, Math.round(sec));
  if (v < 60) return `${v} s`;
  if (v % 3600 === 0) return `${v / 3600} hr`;
  if (v < 3600 && v % 60 === 0) return `${v / 60} min`;
  return clockWords(v);
}
export function pieceWords(key: string): string {
  if (key === "free") return "Just row";
  const [k, v = ""] = key.split(":");
  /* No target said yet (a PM5 just set, before the piece starts): the kind alone, never "0 m". */
  if (k === "dist") return Number(v) > 0 ? `${Number(v).toLocaleString("en-US")} m` : "A distance";
  if (k === "time") return Number(v) > 0 ? saidTime(Number(v)) : "A time";
  if (k === "cal") return `${v} cal`;
  if (k === "int") {
    const n = Number(v.slice(1));
    return !v ? "Intervals" : v[0] === "d" ? `${n.toLocaleString("en-US")} m intervals` : v[0] === "t" ? `${saidTime(n)} intervals` : "Intervals";
  }
  if (k === "var") return "Intervals";
  return "Its own workout";
}

/* The status a PM5 set to `w` gives (pm5.ts WorkoutType, DurationType): the dummy rower's answer
   (useErg.ts), so the read-back can be walked through with no PM5 in the room. */
export function monitorOf(w: Workout): { type: number; duration: number; durationType: number } {
  if (w.kind === "free") return { type: 1, duration: 0, durationType: 0 };
  if (w.kind === "distance") return { type: 3, duration: Math.round(w.meters), durationType: 0x80 };
  if (w.kind === "time") return { type: 5, duration: Math.round(w.seconds * 100), durationType: 0 };
  if (w.count > 0) return { type: 8, duration: 0, durationType: 0 };
  return w.unit === "time" ? { type: 6, duration: Math.round(w.work * 100), durationType: 0 } : { type: 7, duration: Math.round(w.work), durationType: 0x80 };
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

/* What the monitor last said it is set to (its general status, 0x31), and when: the read-back. */
export type MonitorSaid = { type: number; duration: number; durationType: number; state: number; at: number };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/* After the stop, the monitor closes the piece it was on (it may write it to its log) before it
   will take a new one. */
const AFTER_STOP_MS = 700;
const BETWEEN_MS = 250;
/* How long the monitor has to say it is on the new workout before it is sent again. */
const VERIFY_MS = 3500;

async function writeFrames(send: (bytes: number[]) => Promise<void>, frames: number[][]): Promise<void> {
  for (let i = 0; i < frames.length; i++) {
    if (i) await wait(i === 1 ? AFTER_STOP_MS : BETWEEN_MS);
    await send(frames[i]);
  }
}

/* The kind of workout the monitor says it is set to is the kind sent (OBJ_WORKOUTTYPE_T, pm5.ts
   WorkoutType): the type alone, so a target the monitor words its own way never reads as refused. */
export function monitorTook(w: Workout, type: number): boolean {
  if (w.kind === "free") return type === 0 || type === 1;
  if (w.kind === "distance") return type === 2 || type === 3;
  if (w.kind === "time") return type === 4 || type === 5;
  if (w.count > 0) return type === 8;
  return type === (w.unit === "time" ? 6 : 7);
}

/* Waits for the monitor's word, said after `since`, that it is on `w`: true when it says so, false
   when it says something else to the end, null when it says nothing at all (nothing to go on). */
async function onIt(read: () => MonitorSaid | null, w: Workout, since: number): Promise<boolean | null> {
  const end = Date.now() + VERIFY_MS;
  let heard = false;
  for (;;) {
    const m = read();
    if (m && m.at > since) {
      heard = true;
      if (monitorTook(w, m.type)) return true;
    }
    if (Date.now() >= end) return heard ? false : null;
    await wait(150);
  }
}

/* WRITE IT TO A MONITOR, AND SEE THAT IT TOOK (owner, 2026-12-15: interval meters and interval time
   "each needed TWO tries before the PM5 took it"; a distance or a time took the first time). Each
   frame in turn, the link waiting for the monitor's answer to each (ble.native.ts, ble.ts), a
   longer breath after the stop than between the rest: an interval workout is the stop and then
   several frames, sent a quarter second apart with nothing waited for, and the monitor, still
   closing the piece the stop ended, let the first of them go — so the workout it was left on was
   the old one, or half of the new. With `read` (the monitor's own status, erg/useErg.ts said) the
   workout is read back as well: a monitor that says it is on some other kind of workout is sent the
   whole of it once more. A monitor that says nothing is taken at its word, and so is one still
   saying something else after the second go (the rower sees his monitor; a false "it didn't take"
   would stop a workout that did). A write that fails outright is tried once more, then throws. */
export async function sendWorkout(send: (bytes: number[]) => Promise<void>, w: Workout, read?: () => MonitorSaid | null): Promise<void> {
  const frames = workoutFrames(w);
  sentKey = pieceKey(w);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await writeFrames(send, frames);
    } catch (e) {
      if (attempt >= 1) throw e;
      await wait(AFTER_STOP_MS);
      continue;
    }
    if (!read) return;
    /* Only what the monitor says once the whole of it is written. */
    if ((await onIt(read, w, Date.now())) !== false) return;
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
