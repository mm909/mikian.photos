import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/* THE LOG SCREEN'S LOOKS FOR HIM TO PICK (owner, 2026-12-16c), ROW Dev's alone, under Settings ›
 * Developer › Connected screen (LobbyLookPicker.tsx), kept on the phone. Look 1 of each is the one
 * every rower gets.
 *
 *   STEPS   how to connect a PM5 ("give me the 5 different ways we can present these ... maybe just
 *           'here's what your monitor looks like, here's the button to press'"): the ? sheet and
 *           No PM5 found draw the look picked (connectSteps.tsx).
 *   NONE    No PM5 found ("it should GROW in (animate), not pop; a couple of versions").
 *   START   a "workout or race" choice once connected ("give me a couple options to look at in dev";
 *           "the current version is good enough to go live": look 1 is the screen as it is). */

type Look = { n: number; name: string; sub: string };
export const STEPS_LOOKS: Look[] = [
  { n: 1, name: "The monitor", sub: "A drawing of the PM5, the key to press ringed; one line under it" },
  { n: 2, name: "One line", sub: "On the PM5, press Connect. Nothing else" },
  { n: 3, name: "Three steps", sub: "1, 2, 3 with small pictures: the store app's until now" },
  { n: 4, name: "Photo", sub: "The PM5 drawn as it looks, grey case and screen, the key ringed" },
  { n: 5, name: "Two pictures", sub: "Press Connect there, tap it here: the PM5 and the phone" },
];
export const NONE_LOOKS: Look[] = [
  { n: 1, name: "Grow", sub: "Opens downward as it fades in" },
  { n: 2, name: "Slide", sub: "Fades in, sliding down from under the list" },
  { n: 3, name: "One by one", sub: "The heading first, then each line after it" },
];
export const START_LOOKS: Look[] = [
  { n: 1, name: "As it is", sub: "The workout picker; the races are the card's door" },
  { n: 2, name: "Switch", sub: "Workout | Race over the picker; Race lists the next races" },
  { n: 3, name: "Two doors", sub: "Workout or Race, two tiles; the one picked opens under" },
];

function store(key: string, max: number) {
  let v = 1;
  let loaded = false;
  const subs = new Set<(x: number) => void>();
  const load = async () => {
    if (loaded) return v;
    loaded = true;
    try {
      const raw = Number(await AsyncStorage.getItem(key));
      if (raw >= 1 && raw <= max) v = raw;
    } catch {
      /* look 1 */
    }
    subs.forEach((f) => f(v));
    return v;
  };
  const set = (x: number) => {
    v = x;
    loaded = true;
    subs.forEach((f) => f(x));
    void AsyncStorage.setItem(key, String(x)).catch(() => null);
  };
  const use = (): number => {
    const [s, setS] = useState(v);
    useEffect(() => {
      let on = true;
      void load().then((x) => on && setS(x));
      const f = (x: number) => on && setS(x);
      subs.add(f);
      return () => {
        on = false;
        subs.delete(f);
      };
    }, []);
    return s;
  };
  return { set, use };
}

const steps = store("dev/stepsLook/1", STEPS_LOOKS.length);
const none = store("dev/noneLook/1", NONE_LOOKS.length);
const start = store("dev/startLook/1", START_LOOKS.length);
export const setStepsLook = steps.set;
export const useStepsLook = steps.use;
export const setNoneLook = none.set;
export const useNoneLook = none.use;
export const setStartLook = start.set;
export const useStartLook = start.use;

/* Development in a browser: the screenshots switch the looks from outside. */
if (typeof __DEV__ !== "undefined" && __DEV__ && typeof window !== "undefined") {
  Object.assign(window as unknown as Record<string, unknown>, { __stepsLook: steps.set, __noneLook: none.set, __startLook: start.set });
}
