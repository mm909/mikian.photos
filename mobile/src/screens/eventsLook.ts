import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

/* WHAT THE EVENTS TAB IS SHOWING: its side (Events | Races), now or past, and the month's card, which ROW
 * Dev can still look at as it was. The tab's other splits and the race card's other looks (12-15) went on
 * 2026-12-17, his picks made. */

export type Side = "events" | "races";
/* THE MONTH, ROW DEV'S (owner, 2026-12-16; MonthLooks.tsx has his words). Ten looks were drawn, three built
 * (Blue, Peak, Card), and he took the peak: 1 is the month as built, 0 the store app's card and board, as
 * published. Kept on the phone; a phone that kept one of the three (2 or 3) reads as 1. */
export type MonthLook = 0 | 1;
export const MONTH_LOOKS: { n: MonthLook; name: string; sub: string }[] = [
  { n: 1, name: "New", sub: "The peak: the month's mountain in the blue, to the top of the page" },
  { n: 0, name: "As it is", sub: "The store app's card and board" },
];

/* One small kept value with listeners, read by the tab and the bar's head alike. */
function kept<T>(key: string | null, init: T, ok: (v: unknown) => v is T) {
  let v = init;
  let loaded = !key;
  const subs = new Set<(x: T) => void>();
  const load = async () => {
    if (loaded || !key) return v;
    loaded = true;
    try {
      const raw = await AsyncStorage.getItem(key);
      const parsed: unknown = raw === null ? null : JSON.parse(raw);
      if (ok(parsed)) v = parsed;
    } catch {
      /* the default */
    }
    subs.forEach((f) => f(v));
    return v;
  };
  const set = (x: T) => {
    v = x;
    loaded = true;
    subs.forEach((f) => f(x));
    if (key) void AsyncStorage.setItem(key, JSON.stringify(x)).catch(() => null);
  };
  /* Read as an outside store (2026-12-16): a state set from an effect could miss the first read off the
     phone, and the app's shell then wore the default while the tab under it wore what was kept. */
  const use = (): T =>
    useSyncExternalStore(
      (f) => {
        subs.add(f);
        void load();
        return () => {
          subs.delete(f);
        };
      },
      () => v,
    );
  return { set, use, get: () => v };
}

const monthLook = kept<MonthLook>("events/month/1", 1, (x): x is MonthLook => x === 0 || x === 1);
/* Which side of the switch shows: not kept past the app's life; null until the rower picks one. */
const side = kept<Side | null>(null, null, (x): x is Side | null => x === null || x === "events" || x === "races");
/* NOW OR PAST, THE SAME PAGE (owner, 2026-12-16 evening: "past events and races in the SAME card format as
   current. History button toggles the same page between now and past (not a separate page). Today it opens a
   separate page and the history button turns into the bell — no way back"). The head's clock flips the tab
   between the two; not kept past the app's life. */
const past = kept<boolean>(null, false, (x): x is boolean => typeof x === "boolean");

export const setMonthLook = monthLook.set;
export const useMonthLook = monthLook.use;
export const setSide = side.set;
export const useSide = side.use;
export const setPast = past.set;
export const usePast = past.use;
export const pastNow = past.get;

/* Development in a browser: the screenshots switch the looks from outside. */
if (typeof __DEV__ !== "undefined" && __DEV__ && typeof window !== "undefined") {
  const w = window as unknown as Record<string, unknown>;
  w.__eventsSide = (s: Side) => side.set(s);
  w.__monthLook = (n: MonthLook) => monthLook.set(n);
  w.__eventsPast = (on: boolean) => past.set(on);
}
