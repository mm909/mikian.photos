/* EDGE TO EDGE (owner, 2026-11-29, of the crawler on his phone on its side: "the very left and the
 * very right of my screen whenever I'm horizontal view are still ... not covered, and same thing
 * with this very bottom ... the actual game fills up the full space. Our UI doesn't have to extend
 * all the way there").
 *
 * The monitor says when the crawler is the page in view on its side (RowScreen.tsx, the same moment
 * its bar goes); App.tsx then draws the app without the safe-area padding, so the game runs under
 * the notch and the home bar, and the crawler keeps its HUD inside `insets`. The insets are measured
 * by a SafeAreaView laid over the whole window (App.tsx BleedProbe), which needs no native module:
 * the iPhone builds out in the world carry none for this. iOS and the web only; Android keeps its
 * padding (src/insets.tsx). */
import { useSyncExternalStore } from "react";

export type Insets = { left: number; right: number; top: number; bottom: number };
let on = false;
let insets: Insets = { left: 0, right: 0, top: 0, bottom: 0 };
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
const sub = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export function setBleed(v: boolean) {
  if (v === on) return;
  on = v;
  tell();
}
export function setInsets(v: Insets) {
  if (v.left === insets.left && v.right === insets.right && v.top === insets.top && v.bottom === insets.bottom) return;
  insets = v;
  tell();
}
/* Whether the app is drawn edge to edge now. */
export const useBleed = (): boolean => useSyncExternalStore(sub, () => on, () => on);
/* The window's safe-area insets, measured; all zero until measured. */
export const useInsets = (): Insets => useSyncExternalStore(sub, () => insets, () => insets);

/* UNDER THE HOME LINE (owner, 2026-12-12, of the white strip under the menu bar on an iPhone: "Why
 * does the app not show anything below the menu bar"; "can we do this and also make sure the
 * buttons don't break?"). The app is laid out inside the phone's safe area, which stops above the
 * home line, so every page ended there and the strip under it was bare ground. Now a page's own
 * SCROLL, and only that, runs down under the home line: its frame is let out by the height of that
 * strip (`foot`), and its content is given the same back at its end, so the last thing on a page
 * stops where it always did. The page's box, the menu bar and every button pinned to a page's foot
 * are where they were: nothing but the scrolling picture moves into the strip.
 * App.tsx says what the strip measures (an iPhone or iPad only; 0 elsewhere, and nothing changes). */
let foot = 0;
export function setFoot(v: number) {
  if (v === foot) return;
  foot = v;
  tell();
}
export const useFoot = (): number => useSyncExternalStore(sub, () => foot, () => foot);
export type Under = { style?: { marginBottom: number }; contentInset?: { bottom: number }; scrollIndicatorInsets?: { bottom: number } };
const NONE: Under = {};
/* Spread on a page's main ScrollView or FlatList that has no `style` of its own; with one, add
 * `under.style` to it and spread the rest. */
export function useUnder(): Under {
  const f = useFoot();
  return f > 0 ? { style: { marginBottom: -f }, contentInset: { bottom: f }, scrollIndicatorInsets: { bottom: f } } : NONE;
}
