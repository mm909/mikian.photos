import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/* WATCHING A RACE: THE BLOCK OVER THE FIELD, A FEW WAYS (owner, 2026-12-16 night, of Fig 125: "a
 * highlight block up top in the little compartment boxes used on other screens: the leader, their
 * meters, their expected finish; the race clock; the number racing"). Picked under Settings ›
 * Developer › Watching a race (ROW Dev's alone), kept on the phone. Look 1 is the pick, and the one
 * everybody else sees (RaceSpectate.tsx Highlight). */
export type WatchLook = 1 | 2 | 3;
export const WATCH_LOOKS: { n: WatchLook; name: string; sub: string }[] = [
  { n: 1, name: "Leader first", sub: "The leader across the top; their meters and finish; the clock, racing, home" },
  { n: 2, name: "Clock first", sub: "The race clock big with racing and home; then the leader, meters, finish" },
  { n: 3, name: "Six boxes", sub: "Two rows of three, the same size: shortest, the field starts higher" },
];

const KEY = "dev/watchLook/1";
let v: WatchLook = 1;
let loaded = false;
const subs = new Set<(x: WatchLook) => void>();
const load = async () => {
  if (loaded) return v;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw === "1" || raw === "2" || raw === "3") v = Number(raw) as WatchLook;
  } catch {
    /* the first */
  }
  subs.forEach((f) => f(v));
  return v;
};
export function setWatchLook(x: WatchLook): void {
  v = x;
  loaded = true;
  subs.forEach((f) => f(x));
  void AsyncStorage.setItem(KEY, String(x)).catch(() => null);
}
/* `dev`: the picked look in ROW Dev; anybody else gets look 1. */
export function useWatchLook(dev: boolean): WatchLook {
  const [s, setS] = useState<WatchLook>(v);
  useEffect(() => {
    let on = true;
    void load().then((x) => on && setS(x));
    const f = (x: WatchLook) => on && setS(x);
    subs.add(f);
    return () => {
      on = false;
      subs.delete(f);
    };
  }, []);
  return dev ? s : 1;
}

/* Development in a browser: the screenshots switch the looks from outside. */
if (typeof __DEV__ !== "undefined" && __DEV__ && typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__watchLook = (n: WatchLook) => setWatchLook(n);
}
