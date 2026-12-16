import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/* THE CONNECTED SCREEN, TWO WAYS, ROW DEV'S (owner, 2026-12-15: "UI of this screen should change ...
 * give me a couple of options ... maybe not 'What are you rowing' — a pre-rowing lobby"). Picked under
 * Settings › Developer › Connected screen, kept on the phone (Connected.tsx draws both). */
export type LobbyLook = 1 | 2;
export const LOBBY_LOOKS: { n: LobbyLook; name: string; sub: string }[] = [
  { n: 1, name: "Question", sub: "What are you rowing, then Row; Race lists the races" },
  { n: 2, name: "Lobby", sub: "Two blocks: Row, and Race with the races on it" },
];

const KEY = "dev/lobbyLook/1";
let v: LobbyLook = 1;
let loaded = false;
const subs = new Set<(x: LobbyLook) => void>();
const load = async () => {
  if (loaded) return v;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw === "1" || raw === "2") v = Number(raw) as LobbyLook;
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
