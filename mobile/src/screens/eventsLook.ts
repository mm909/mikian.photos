import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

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
/* THE MONTH'S LOOK, ROW DEV'S (owner, 2026-12-16, of the ten drawn looks: "I like the blue. I like the
 * peak as well"; of the trophies, "maybe we could present it in a way that looks like a playing card";
 * "put together 3 more looks, build them into the UI"). The month's card on the events tab and the head
 * of its page, three ways; 0 is the store app's, as published. Kept on the phone. */
export type MonthLook = 0 | 1 | 2 | 3;
export const MONTH_LOOKS: { n: MonthLook; name: string; sub: string }[] = [
  { n: 1, name: "Blue", sub: "The month is the blue: a blue card, a blue head over the board" },
  { n: 2, name: "Peak", sub: "The month's mountain, drawn in the blue, behind the numbers" },
  { n: 3, name: "Card", sub: "The month is a playing card: December the queen, the year the king" },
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

const split = kept<Split>("events/split/1", 1, (x): x is Split => x === 1 || x === 2 || x === 3);
const card = kept<CardLook>("events/card/1", 1, (x): x is CardLook => x === 1 || x === 2 || x === 3 || x === 4);
const monthLook = kept<MonthLook>("events/month/1", 1, (x): x is MonthLook => x === 0 || x === 1 || x === 2 || x === 3);
/* Which side of the switch shows: not kept past the app's life; null until the rower picks one. */
const side = kept<Side | null>(null, null, (x): x is Side | null => x === null || x === "events" || x === "races");
/* NOW OR PAST, THE SAME PAGE (owner, 2026-12-16 evening: "past events and races in the SAME card format as
   current. History button toggles the same page between now and past (not a separate page). Today it opens a
   separate page and the history button turns into the bell — no way back"). The head's clock flips the tab
   between the two; not kept past the app's life. */
const past = kept<boolean>(null, false, (x): x is boolean => typeof x === "boolean");

export const setSplit = split.set;
export const useSplit = split.use;
export const setCardLook = card.set;
export const useCardLook = card.use;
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
  w.__eventsSplit = (n: Split) => split.set(n);
  w.__raceCard = (n: CardLook) => card.set(n);
  w.__eventsSide = (s: Side) => side.set(s);
  w.__monthLook = (n: MonthLook) => monthLook.set(n);
  w.__eventsPast = (on: boolean) => past.set(on);
}
