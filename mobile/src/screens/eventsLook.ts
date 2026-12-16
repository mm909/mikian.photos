import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/* THE EVENTS TAB'S TRIES, ROW DEV'S (owner, 2026-12-15: "We definitely need a separate section for races
 * versus events ... we should dev a couple UIs with those in mind"; "give me a couple different ways that
 * this card here could look"). Two pickers under Settings › Developer › Events tab, kept on the phone:
 * how the tab splits Events from Races, and how a race card looks. The store app draws neither. */

export type Split = 1 | 2 | 3;
export const SPLITS: { n: Split; name: string; sub: string }[] = [
  { n: 1, name: "Switch", sub: "EVENTS | RACES at the top; the bell becomes Past" },
  { n: 2, name: "Sections", sub: "Races, then Events, one page; History and Past on the headings" },
  { n: 3, name: "Strip", sub: "Races slide sideways over the events; the bell becomes Past" },
];
export type CardLook = 1 | 2 | 3 | 4;
export const CARD_LOOKS: { n: CardLook; name: string; sub: string }[] = [
  { n: 1, name: "Ticket", sub: "When on top, the name big, distance and rowers under" },
  { n: 2, name: "Clock", sub: "The start time big at the left, like a departures board" },
  { n: 3, name: "Faces", sub: "Who's in, the fastest of them, the leader once live" },
  { n: 4, name: "Countdown", sub: "A clock down to the gun; live, the leader's meters" },
];
export type Side = "events" | "races";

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
  const use = (): T => {
    const [s, setS] = useState<T>(v);
    useEffect(() => {
      let on = true;
      void load().then((x) => on && setS(x));
      const f = (x: T) => on && setS(x);
      subs.add(f);
      return () => {
        on = false;
        subs.delete(f);
      };
    }, []);
    return s;
  };
  return { set, use, get: () => v };
}

const split = kept<Split>("events/split/1", 1, (x): x is Split => x === 1 || x === 2 || x === 3);
const card = kept<CardLook>("events/card/1", 1, (x): x is CardLook => x === 1 || x === 2 || x === 3 || x === 4);
/* Which side of the switch shows: not kept past the app's life; null until the rower picks one. */
const side = kept<Side | null>(null, null, (x): x is Side | null => x === null || x === "events" || x === "races");

export const setSplit = split.set;
export const useSplit = split.use;
export const setCardLook = card.set;
export const useCardLook = card.use;
export const setSide = side.set;
export const useSide = side.use;

/* Development in a browser: the screenshots switch the looks from outside. */
if (typeof __DEV__ !== "undefined" && __DEV__ && typeof window !== "undefined") {
  const w = window as unknown as Record<string, unknown>;
  w.__eventsSplit = (n: Split) => split.set(n);
  w.__raceCard = (n: CardLook) => card.set(n);
  w.__eventsSide = (s: Side) => side.set(s);
}
