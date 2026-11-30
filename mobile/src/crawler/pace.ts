import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/* THE GAME'S PACE, PICKED BEFORE A ROW (owner, 2026-11-29: "While we're
 * still developing the game, I need to be able to choose the difficulty. It
 * was a little too difficult. It needs to be like 2 minutes. It needs to be
 * normal hits instead of 158 ... 157, 155 is crazy. It's too fast. So I need
 * to be able to select it."). The crawler's target split, the pace a normal
 * hit asks for, in whole seconds a 500: "mine" is the rower's own (their
 * median 5K, else 2:00, as before: difficulty.ts); the rest are set paces
 * that stand in for the median, set to the second on a scale (the bands are offsets from it, tune.ts T.band,
 * and HP and damage scale off it as they do off a median). Kept on the
 * phone; picked beside the demo buttons on the connect page, before a row,
 * while the game is in development. */

export type GamePace = "mine" | number;
/* The scale's ends (PacePicker.tsx), whole seconds a 500. */
export const PACE_MIN = 95;
export const PACE_MAX = 165;
const KEY = "arcade/pace/1";
let cache: GamePace | null = null;
const subs = new Set<(p: GamePace) => void>();

const parse = (raw: string | null): GamePace => {
  const n = Number(raw);
  return Number.isFinite(n) && n > 60 && n < 300 ? Math.round(n) : "mine";
};

/* What is picked, as last loaded or set; "mine" before the first load. */
export const gamePaceNow = (): GamePace => cache ?? "mine";

export async function loadGamePace(): Promise<GamePace> {
  if (cache !== null) return cache;
  try {
    cache = parse(await AsyncStorage.getItem(KEY));
  } catch {
    cache = "mine";
  }
  return cache;
}

export async function setGamePace(p: GamePace): Promise<void> {
  cache = p;
  subs.forEach((f) => f(p));
  await AsyncStorage.setItem(KEY, String(p)).catch(() => null);
}

export function useGamePace(): GamePace {
  const [p, setP] = useState<GamePace>(cache ?? "mine");
  useEffect(() => {
    let on = true;
    loadGamePace().then((v) => on && setP(v));
    const f = (v: GamePace) => on && setP(v);
    subs.add(f);
    return () => {
      on = false;
      subs.delete(f);
    };
  }, []);
  return p;
}
