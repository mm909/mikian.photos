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
export const LIST_LOOKS: { n: LiveLook; name: string; sub: string }[] = [
  { n: 1, name: "Tabs", sub: "LIVE and UPCOMING, one or the other" },
  { n: 2, name: "Strip", sub: "The live races across the top, a swipe; upcoming under" },
  { n: 3, name: "One list", sub: "Upcoming, then the live ones under them" },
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
const list = store("dev/liveListLook/1");
export const setCardLook = card.set;
export const setListLook = list.set;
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
}
