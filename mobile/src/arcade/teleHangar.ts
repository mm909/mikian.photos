import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { LEVEL_MAX, type Kind, type Levels } from "./telemetry";

/* TELEMETRY'S HANGAR: the crystals banked and the ship they bought (owner, 2026-12-01: "caring
 * about upgrading yours to be cooler than theirs ... faster, more drills, drill two crystals at
 * once"). Kept on the phone, as Bug Juice's hangar was (hangar.ts). A run's haul goes in when the
 * run ends (`bankHaul`); the ship is upgraded between runs, never while rowing. */

export type TeleHangar = { static: number; prism: number; lv: Levels; runs: number };
export type Up = keyof Levels;
export const UPS: Up[] = ["engine", "drills", "deep"];
export const UP_NAME: Record<Up, string> = { engine: "Faster", drills: "More drills", deep: "Prism drill" };

/* What the next level of each costs, or null at the top. A level is reached in order. */
const COSTS: Record<Up, Record<Kind, number>[]> = {
  /* engine 2, 3, 4, 5 */
  engine: [
    { static: 30, prism: 0 },
    { static: 80, prism: 0 },
    { static: 120, prism: 8 },
    { static: 200, prism: 20 },
  ],
  /* two drills, three drills */
  drills: [
    { static: 60, prism: 6 },
    { static: 150, prism: 20 },
  ],
  /* the Prism drill */
  deep: [{ static: 40, prism: 0 }],
};
const BASE: Levels = { engine: 1, drills: 1, deep: 0 };

export function nextCost(h: TeleHangar, u: Up): Record<Kind, number> | null {
  if (h.lv[u] >= LEVEL_MAX[u]) return null;
  return COSTS[u][h.lv[u] - BASE[u]] ?? null;
}
export const canBuy = (h: TeleHangar, u: Up) => {
  const c = nextCost(h, u);
  return !!c && h.static >= c.static && h.prism >= c.prism;
};

const KEY = "arcade/telemetry/1";
let cache: TeleHangar | null = null;
const subs = new Set<(h: TeleHangar) => void>();
const blank = (): TeleHangar => ({ static: 0, prism: 0, lv: { ...BASE }, runs: 0 });

export async function loadTeleHangar(): Promise<TeleHangar> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : null;
    const n = (x: unknown) => (Number.isFinite(Number(x)) && Number(x) > 0 ? Math.floor(Number(x)) : 0);
    const lvl = (u: Up) => Math.min(LEVEL_MAX[u], Math.max(BASE[u], n(v?.lv?.[u])));
    cache = v ? { static: n(v.static), prism: n(v.prism), lv: { engine: lvl("engine"), drills: lvl("drills"), deep: lvl("deep") }, runs: n(v.runs) } : blank();
  } catch {
    cache = blank();
  }
  return cache;
}

let chain: Promise<unknown> = Promise.resolve();
function change(f: (h: TeleHangar) => TeleHangar): Promise<TeleHangar> {
  const job = async () => {
    const next = f(await loadTeleHangar());
    cache = next;
    subs.forEach((s) => s(next));
    await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => null);
    return next;
  };
  const p = chain.then(job, job);
  chain = p.catch(() => null);
  return p;
}

/* A run's haul, banked once, as the run ends. */
export const bankHaul = (haul: Record<Kind, number>) =>
  change((h) => ({ ...h, static: h.static + Math.max(0, Math.round(haul.static)), prism: h.prism + Math.max(0, Math.round(haul.prism)), runs: h.runs + 1 }));

/* The next level of `u`, if the crystals are there. */
export const buyUp = (u: Up) =>
  change((h) => {
    const c = nextCost(h, u);
    if (!c || h.static < c.static || h.prism < c.prism) return h;
    return { ...h, static: h.static - c.static, prism: h.prism - c.prism, lv: { ...h.lv, [u]: h.lv[u] + 1 } };
  });

/* The owner's reset, for the playtest. */
export const resetTeleHangar = () => change(() => blank());

export function useTeleHangar(): TeleHangar {
  const [h, setH] = useState<TeleHangar>(cache ?? blank());
  useEffect(() => {
    let on = true;
    loadTeleHangar().then((v) => on && setH(v));
    const f = (v: TeleHangar) => on && setH(v);
    subs.add(f);
    return () => {
      on = false;
      subs.delete(f);
    };
  }, []);
  return h;
}
