import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/* LIVE RACES, A FEW WAYS (owner, 2026-12-16 evening, of Fig 34, the live card on the races page, and Fig
 * 41, that page: "Fig 34 (on the water / live list): needs iterations"; "Fig 41 needs a better live
 * interface; maybe tabs Live / Upcoming"). Two pickers under Settings › Developer › Live races (ROW
 * Dev's alone), kept on the phone: the live card (LiveRaces.tsx LiveCardBody, wherever a race card is
 * drawn live) and the races page's list (LiveRaces.tsx RaceList). Look 1 of each is the pick, and the one
 * everybody else sees. */
export type LiveLook = 1 | 2 | 3;
export const CARD_LOOKS: { n: LiveLook; name: string; sub: string }[] = [
  { n: 1, name: "Course", sub: "The race as a line: the leader's dot on it, the finish post, the field's count" },
  { n: 2, name: "Meters", sub: "The leader's meters big, a bar under them" },
  { n: 3, name: "Ticker", sub: "One short line a race: LIVE, the name, a bar, the leader's meters" },
];
/* 12-16c: his pick, Fig 122's STRIP, is look 1 now (owner: "a carousel of live races up top ... upcoming
   below"); Tabs moves to 2. Its key moved on (…/2) so a phone that kept 12-16b's number starts on 1. */
export const LIST_LOOKS: { n: LiveLook; name: string; sub: string }[] = [
  { n: 1, name: "Strip", sub: "The live races across the top, a swipe; upcoming under, by when" },
  { n: 2, name: "Tabs", sub: "LIVE and UPCOMING, one or the other" },
  { n: 3, name: "One list", sub: "Upcoming by when, then the live ones under them" },
];
/* A RACE BEFORE ITS GUN, three ways (owner, 2026-12-16 night: "Cards need more MEAT and to tell races apart
   ... upcoming could show the fastest in the field (top 3, or fastest man and woman)"). */
export const UP_LOOKS: { n: LiveLook; name: string; sub: string }[] = [
  { n: 1, name: "Field", sub: "The piece big, then the three fastest in it at that distance" },
  { n: 2, name: "Man and woman", sub: "The piece big, the fastest man and the fastest woman in it" },
  { n: 3, name: "Slim", sub: "As 12-16b, and one line: the fastest in it" },
];
/* START, JOIN, A CODE AS ONE (owner, 2026-12-16 night: "combine into one UI ... what if I never have a
   code? It's UI I don't need"; "a + beside the tab title"). */
export const DOOR_LOOKS: { n: LiveLook; name: string; sub: string }[] = [
  { n: 1, name: "One sheet", sub: "+ opens one sheet: Start a race | Enter a code" },
  { n: 2, name: "Menu", sub: "+ opens two choices: Start a race, Enter a code" },
  { n: 3, name: "Code at the foot", sub: "+ starts a race; a quiet Have a code? under the list" },
];

const store = (key: string) => {
  let v: LiveLook = 1;
  let loaded = false;
  const subs = new Set<(x: LiveLook) => void>();
  const load = async () => {
    if (loaded) return v;
    loaded = true;
    try {
      const raw = await AsyncStorage.getItem(key);
      if (raw === "1" || raw === "2" || raw === "3") v = Number(raw) as LiveLook;
    } catch {
      /* the first */
    }
    subs.forEach((f) => f(v));
    return v;
  };
  const set = (x: LiveLook) => {
    v = x;
    loaded = true;
    subs.forEach((f) => f(x));
    void AsyncStorage.setItem(key, String(x)).catch(() => null);
  };
  const use = (): LiveLook => {
    const [s, setS] = useState<LiveLook>(v);
    useEffect(() => {
      let on = true;
      void load().then((x) => on && setS(x));
      const f = (x: LiveLook) => on && setS(x);
      subs.add(f);
      return () => {
        on = false;
        subs.delete(f);
      };
    }, []);
    return s;
  };
  return { set, use };
};

const card = store("dev/liveCardLook/1");
const list = store("dev/liveListLook/2");
const up = store("dev/raceUpLook/1");
const door = store("dev/raceDoorLook/1");
export const setCardLook = card.set;
export const setListLook = list.set;
export const setUpLook = up.set;
export const setDoorLook = door.set;
export function useUpLook(dev: boolean): LiveLook {
  const v = up.use();
  return dev ? v : 1;
}
export function useDoorLook(dev: boolean): LiveLook {
  const v = door.use();
  return dev ? v : 1;
}
/* `dev`: the picked look in ROW Dev; anybody else gets look 1. */
export function useCardLook(dev: boolean): LiveLook {
  const v = card.use();
  return dev ? v : 1;
}
export function useListLook(dev: boolean): LiveLook {
  const v = list.use();
  return dev ? v : 1;
}

/* Development in a browser: the screenshots switch the looks from outside. */
if (typeof __DEV__ !== "undefined" && __DEV__ && typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__cardLook = (n: LiveLook) => setCardLook(n);
  (window as unknown as Record<string, unknown>).__listLook = (n: LiveLook) => setListLook(n);
  (window as unknown as Record<string, unknown>).__upLook = (n: LiveLook) => setUpLook(n);
  (window as unknown as Record<string, unknown>).__doorLook = (n: LiveLook) => setDoorLook(n);
}
