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
