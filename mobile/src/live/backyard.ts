import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { api, peek } from "../api";
import { devFor } from "../arcade/gate";
import { useSession } from "../session";

/* THE BACKYARD ROW, what the app holds of it (owner, 2026-12-17: 10,000 m on the hour, every hour, for as
 * long as you can; row100k/backyard.ts on the site has the whole of it). ROW DEV'S ALONE: nothing here asks
 * the site anything, and nothing is drawn, for anyone else (devFor). It goes to everybody whole, on his word.
 *
 * The list of them (every half minute), and which page is open, held outside any screen: the + menu, the
 * events tab, the stories, the search grid and the bar all read the one list. */
export const BACKYARD_PATH = "/api/row100k/app/backyard";

export type YardMark = "good" | "missed" | "now" | "next" | "none";
export type YardRower = { k: string; name: string; num: string; m: number; home: number | null; pace: number; spm: number; on: boolean; age: number; good: number; total: number; marks: YardMark[]; out: boolean; left: boolean };
export type YardView = { id: string; title: string; host: string; code: string; startsAt: number; everyMin: number; meters: number; yards: number; strict: boolean; sim: boolean; now: number; state: "waiting" | "on" | "over"; n: number; gun: number; next: number; together: number; goodYards: number; onWater: number; rowers: YardRower[] };
export type YardPage = { view: YardView; me: string; host: boolean; screen: { tv: string; overlay: string } };
export type YardLine = { id: string; title: string; /* A made-up one (ROW Dev), and whether it is this rower's. */ sim?: boolean; host?: boolean; startsAt: number; everyMin: number; meters: number; yards: number; strict: boolean; state: YardView["state"]; n: number; next: number; together: number; rowers: number; onWater: number; mine: boolean; good: number };

/* Which page: one of them (`open`), or the sheet that lists them and hosts one. */
type State = { list: YardLine[]; open: string | null; sheet: boolean };
let st: State = { list: [], open: null, sheet: false };
const subs = new Set<() => void>();
const put = (next: Partial<State>) => {
  st = { ...st, ...next };
  subs.forEach((f) => f());
};
const listen = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
const get = () => st;
export const useBackyard = (): State => useSyncExternalStore(listen, get, get);
export const openBackyard = (id: string | null) => put({ open: id, sheet: false });
export const openBackyardSheet = (on = true) => put({ sheet: on });

/* Where a session is at this moment (the site's clock). */
export function yardNow(s: { startsAt: number; everyMin: number; yards: number }, now: number): { state: YardView["state"]; n: number; /* Seconds to the next gun, or the last yard's end. */ left: number; since: number } {
  const every = s.everyMin * 60_000;
  const raw = Math.floor((now - s.startsAt) / every) + 1;
  if (now < s.startsAt) return { state: "waiting", n: 1, left: (s.startsAt - now) / 1000, since: (now - s.startsAt) / 1000 };
  if (raw > s.yards) return { state: "over", n: s.yards, left: 0, since: 0 };
  const gun = s.startsAt + (raw - 1) * every;
  return { state: "on", n: raw, left: (gun + every - now) / 1000, since: (now - gun) / 1000 };
}
/* The ones a rower would be shown: on, or starting within the day. */
export const yardsNear = (list: YardLine[], within = 86_400_000) => list.filter((y) => y.state === "on" || (y.state === "waiting" && y.startsAt - Date.now() < within));

export const backyardKick = () => void read();
async function read(): Promise<void> {
  try {
    put({ list: (await api<{ list: YardLine[] }>(BACKYARD_PATH)).list });
  } catch {
    /* what was there stays */
  }
}
/* Held once, at the app's root (screens/Backyard.tsx BackyardRoot). */
export function useBackyardList(): boolean {
  const { me } = useSession();
  const on = devFor(me) && !!me.me;
  useEffect(() => {
    if (!on) return put({ list: [], open: null, sheet: false });
    const had = peek<{ list: YardLine[] }>(BACKYARD_PATH);
    if (had) put({ list: had.list });
    void read();
    const t = setInterval(() => AppState.currentState === "active" && void read(), 30_000);
    const sub = AppState.addEventListener("change", (a) => (a === "active" ? void read() : null));
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [on]);
  return on;
}
