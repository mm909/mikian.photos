import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { devFor } from "../arcade/gate";
import { useSession } from "../session";

/* WHICH LOOK THE SPECTATE PAGE WEARS (owner, 2026-12-15: "Give me like 5 different looks for how this
 * page should look ... this single rower spectate page ... anytime we're spectating a single rower
 * live, we would go to one of these pages"). Picked under Settings › Developer › Spectate look and
 * kept on the phone. ROW Dev's alone (`devFor`): the store app always draws today's page, look 1 as
 * it was before 12-15, whatever is picked. */

export type SpectateLook = 1 | 2 | 3 | 4 | 5;
export const LOOKS: { n: SpectateLook; name: string; sub: string }[] = [
  { n: 1, name: "Stacked", sub: "Today's: the figures, then every graph down the page" },
  { n: 2, name: "Tap a stat", sub: "Big figures as tiles; tap one for its chart" },
  { n: 3, name: "One chart", sub: "One big chart first, a switch over it, the figures thin" },
  { n: 4, name: "Race", sub: "Place, gaps and the finish big; small graphs" },
  { n: 5, name: "Monitor", sub: "The PM5's figures, the force curve large; turn the phone" },
];

const KEY = "spectate/look/1";
let cache: SpectateLook | null = null;
const subs = new Set<(l: SpectateLook) => void>();

async function load(): Promise<SpectateLook> {
  if (cache) return cache;
  try {
    const n = Number(await AsyncStorage.getItem(KEY));
    cache = n >= 1 && n <= 5 ? (n as SpectateLook) : 1;
  } catch {
    cache = 1;
  }
  return cache;
}

export async function setSpectateLook(l: SpectateLook): Promise<void> {
  cache = l;
  subs.forEach((f) => f(l));
  await AsyncStorage.setItem(KEY, String(l)).catch(() => null);
}

/* Development in a browser: the screenshots for the owner's PDF switch the look from outside. */
if (typeof __DEV__ !== "undefined" && __DEV__ && typeof window !== "undefined") (window as unknown as { __spectateLook?: (l: SpectateLook) => void }).__spectateLook = (l) => void setSpectateLook(l);

/* The look picked, whoever is looking. */
export function useSpectateLook(): SpectateLook {
  const [l, setL] = useState<SpectateLook>(cache ?? 1);
  useEffect(() => {
    let on = true;
    load().then((v) => on && setL(v));
    const f = (v: SpectateLook) => on && setL(v);
    subs.add(f);
    return () => {
      on = false;
      subs.delete(f);
    };
  }, []);
  return l;
}

/* What the spectate page draws here: `dev` false is the store app's page as it was (no look, no new
   graphs); in ROW Dev, the look picked. */
export function useSpectate(): { dev: boolean; look: SpectateLook } {
  const { me } = useSession();
  const look = useSpectateLook();
  const dev = devFor(me);
  return { dev, look: dev ? look : 1 };
}
