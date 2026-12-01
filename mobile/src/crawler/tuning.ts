import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { INTENT, T } from "./tune";

/* THE GAME'S TUNING, KEPT ON THE PHONE (owner, 2026-11-30: "we need like a tuning page for the
 * arcade. It can be inside of my settings ... I could tune damage and stuff like that, but I'm
 * really caring about tuning like the casting times, like how many turns does it take to cast a
 * thing for an enemy ... The thing that I ... need fine control of ... is the pacing that things
 * happen at"). The numbers the owner turns, read from and written onto the rules' own tables
 * (tune.ts T and INTENT), so a real row and the Playtest play the same ones. Only what differs
 * from the defaults is stored. Loaded as the app starts (App.tsx) and again before a dive is made.
 * The page is Settings → Game tuning, the owner's alone; the Playtest's knobs write here too. */

export type Tuning = {
  /* The pace bands, whole seconds a 500 from the game's target (negative = faster). */
  lightSlow: number;
  lightFast: number;
  heavySlow: number;
  heavyFast: number;
  /* The pulls an enemy's jab and slam take to cast. */
  jabCharge: number;
  slamCharge: number;
  jabHit: number;
  slamHit: number;
  lastSlam: number; // the last boss's slam ×
  mob: number; // a big mob's hits ×
  shieldPulls: number;
  boss: number; // boss health, in throws
  roomFit: number; // room health ×
  /* The pulls a spell takes: 1 one pull, 2 two-slot casting (cast.ts; owner, 2026-11-30). */
  casting: number;
};
export type TuneKey = keyof Tuning;

const read = (): Tuning => ({
  lightSlow: T.band.light.slow,
  lightFast: T.band.light.fast,
  heavySlow: T.band.heavy.slow,
  heavyFast: T.band.heavy.fast,
  jabCharge: INTENT.jab.charge,
  slamCharge: INTENT.slam.charge,
  jabHit: INTENT.jab.hit,
  slamHit: INTENT.slam.hit,
  lastSlam: INTENT.lastSlam,
  mob: INTENT.mob,
  shieldPulls: T.shieldPulls,
  boss: T.boss,
  roomFit: T.roomFit,
  casting: T.casting,
});
/* As tune.ts has them, read before anything is applied. */
export const TUNE_DEFAULTS: Tuning = read();

/* How far each may be turned, and by what step. */
export const TUNE_LIMIT: Record<TuneKey, { min: number; max: number; step: number }> = {
  lightSlow: { min: -90, max: 30, step: 1 },
  lightFast: { min: -90, max: 30, step: 1 },
  heavySlow: { min: -90, max: 30, step: 1 },
  heavyFast: { min: -90, max: 30, step: 1 },
  jabCharge: { min: 1, max: 10, step: 1 },
  slamCharge: { min: 1, max: 10, step: 1 },
  jabHit: { min: 0, max: 30, step: 1 },
  slamHit: { min: 0, max: 60, step: 1 },
  lastSlam: { min: 1, max: 4, step: 0.25 },
  mob: { min: 0, max: 2, step: 0.1 },
  shieldPulls: { min: 1, max: 6, step: 1 },
  boss: { min: 1, max: 20, step: 1 },
  roomFit: { min: 0.2, max: 2, step: 0.05 },
  casting: { min: 1, max: 2, step: 1 },
};

const KEY = "arcade/tuning/1";
let now: Tuning = { ...TUNE_DEFAULTS };
let loaded = false;
const subs = new Set<(t: Tuning) => void>();

function clean(patch: Partial<Record<TuneKey, unknown>>, base: Tuning): Tuning {
  const t = { ...base };
  for (const k of Object.keys(TUNE_LIMIT) as TuneKey[]) {
    const v = Number(patch[k]);
    if (patch[k] == null || !Number.isFinite(v)) continue;
    const { min, max } = TUNE_LIMIT[k];
    t[k] = Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  }
  /* a band's fast end is never slower than its slow end */
  if (t.lightFast > t.lightSlow) t.lightFast = t.lightSlow;
  if (t.heavyFast > t.heavySlow) t.heavyFast = t.heavySlow;
  return t;
}
function apply(t: Tuning) {
  now = t;
  T.band.light.slow = t.lightSlow;
  T.band.light.fast = t.lightFast;
  T.band.heavy.slow = t.heavySlow;
  T.band.heavy.fast = t.heavyFast;
  INTENT.jab.charge = t.jabCharge;
  INTENT.slam.charge = t.slamCharge;
  INTENT.jab.hit = t.jabHit;
  INTENT.slam.hit = t.slamHit;
  INTENT.lastSlam = t.lastSlam;
  INTENT.mob = t.mob;
  T.shieldPulls = t.shieldPulls;
  T.boss = t.boss;
  T.roomFit = t.roomFit;
  T.casting = t.casting;
  subs.forEach((f) => f(t));
}
const changedOf = (t: Tuning): Partial<Tuning> => {
  const out: Partial<Tuning> = {};
  for (const k of Object.keys(TUNE_LIMIT) as TuneKey[]) if (Math.abs(t[k] - TUNE_DEFAULTS[k]) > 1e-9) out[k] = t[k];
  return out;
};
const store = (t: Tuning) => AsyncStorage.setItem(KEY, JSON.stringify(changedOf(t))).catch(() => null);

export const tuningNow = (): Tuning => now;
/* The keys turned away from their defaults. */
export const tuningChanged = (t: Tuning = now): TuneKey[] => Object.keys(changedOf(t)) as TuneKey[];

export async function loadTuning(): Promise<Tuning> {
  if (loaded) return now;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!loaded && raw) apply(clean(JSON.parse(raw) as Partial<Tuning>, TUNE_DEFAULTS));
  } catch {
    /* the defaults stand */
  }
  loaded = true;
  return now;
}

export async function setTuning(patch: Partial<Tuning>): Promise<void> {
  loaded = true;
  apply(clean(patch, now));
  await store(now);
}

export async function resetTuning(): Promise<void> {
  loaded = true;
  apply({ ...TUNE_DEFAULTS });
  await AsyncStorage.removeItem(KEY).catch(() => null);
}

export function useTuning(): Tuning {
  const [t, setT] = useState<Tuning>(now);
  useEffect(() => {
    let on = true;
    loadTuning().then((v) => on && setT(v));
    const f = (v: Tuning) => on && setT(v);
    subs.add(f);
    return () => {
      on = false;
      subs.delete(f);
    };
  }, []);
  return t;
}
