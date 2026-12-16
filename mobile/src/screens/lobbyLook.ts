import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/* THE CONNECTED SCREEN'S LOOKS (owner, 2026-12-15: "give me a couple of options"; 2026-12-16: "I like
 * the not question version better ... We definitely need some new views of the connected screen ...
 * give me 5 different ones. But this doesn't stop us from deploying what we have"). Look 1 is the one
 * every rower has (the Lobby, with the Question look's race callout and the telemetry badge); 2 to 6
 * are the same screen laid out five other ways, picked under Settings › Developer › Connected screen
 * in ROW Dev and kept on the phone (Connected.tsx draws them all). The Question look is retired. */
export type LobbyLook = 1 | 2 | 3 | 4 | 5 | 6;
export const LOBBY_LOOKS: { n: LobbyLook; name: string; sub: string }[] = [
  { n: 1, name: "Lobby", sub: "The logo, the workout, the race bar. The store app's" },
  { n: 2, name: "Panel", sub: "The PM5's own screen up top: its number, light, clock, meters, drag" },
  { n: 3, name: "Two doors", sub: "Row or Race, side by side; the one picked opens under" },
  { n: 4, name: "Race first", sub: "The next race big at the top, your own row under it" },
  { n: 5, name: "Night", sub: "White on black, the gym at night; the workout on a card" },
  { n: 6, name: "Badge", sub: "The telemetry badge big in the middle, the rest on a panel under it" },
];

/* A new key (12-16): the old 1 was the Question look, now retired; every phone starts on look 1. */
const KEY = "dev/lobbyLook/2";
let v: LobbyLook = 1;
let loaded = false;
const subs = new Set<(x: LobbyLook) => void>();
const load = async () => {
  if (loaded) return v;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw && /^[1-6]$/.test(raw)) v = Number(raw) as LobbyLook;
  } catch {
    /* the first */
  }
  subs.forEach((f) => f(v));
  return v;
};
export function setLobbyLook(x: LobbyLook): void {
  v = x;
  loaded = true;
  subs.forEach((f) => f(x));
  void AsyncStorage.setItem(KEY, String(x)).catch(() => null);
}
export function useLobbyLook(): LobbyLook {
  const [s, setS] = useState<LobbyLook>(v);
  useEffect(() => {
    let on = true;
    void load().then((x) => on && setS(x));
    const f = (x: LobbyLook) => on && setS(x);
    subs.add(f);
    return () => {
      on = false;
      subs.delete(f);
    };
  }, []);
  return s;
}

/* Development in a browser: the screenshots switch the look from outside. */
if (typeof __DEV__ !== "undefined" && __DEV__ && typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__lobbyLook = (n: LobbyLook) => setLobbyLook(n);
}
