import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { api } from "../api";
import { devFor } from "../arcade/gate";
import { useSession } from "../session";
import { NOW_MS } from "./watch";

/* THE BACKYARD ROW, THE METERS EVENT, what the app holds of it (owner, 2026-12-17: "an event where people
 * can just join. They can row live. They can log just like they normally do ... their meters count towards
 * a total for the room, but their individual effort is logged, and there's a live leaderboard"; the site's
 * row100k/metersEvent.ts has what counts). Nobody joins it, so there is nothing here to send: one read,
 * the whole of it, held outside any screen so the events tab's card and the page show the same number.
 *
 * ROW DEV'S ALONE (devFor): nothing here asks the site anything, and nothing is drawn, for anyone else.
 * "Not release anything in production that relates to the backyard row."
 *
 * READ AT THE LIVE STRIP'S PACE AND NO FASTER (watch.ts NOW_MS, five seconds) while it is open and
 * something that shows it is on screen; every half minute before and after, and right on its start. Not
 * at all while the app is away. */
export const METERS_EVENT = "backyard-row";
export const METERS_PATH = `/api/row100k/app/meters-event`;
const IDLE_MS = 30_000;

export type MetersLine = { place: number; name: string; num: string; n: number; meters: number; rowing: boolean; me: boolean; /* A made-up rower of the rehearsal: nobody's profile. */ sim?: true };
export type MetersNow = { name: string; num: string; n: number; m: number; me: boolean; sim?: true };
export type MetersView = {
  event: string;
  name: string;
  state: "before" | "open" | "over";
  startsAt: number;
  endedAt: number | null;
  now: number;
  total: number;
  rowers: number;
  rowing: MetersNow[];
  board: MetersLine[];
  me: MetersLine | null;
  /* ROW Dev's rehearsal (Settings › Developer › Simulations), not the day. */
  rehearsal: boolean;
  /* An admin's: the stream overlay's address, and which of the two it can do now. */
  admin?: { overlay: string; end: boolean; reopen: boolean };
};

let view: MetersView | null = null;
let heardAt = 0;
let users = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let away: { remove: () => void } | null = null;
const subs = new Set<() => void>();
const listen = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
const get = () => view;

async function read(): Promise<void> {
  try {
    view = await api<MetersView>(`${METERS_PATH}?event=${METERS_EVENT}`);
    heardAt = Date.now();
    subs.forEach((f) => f());
  } catch {
    /* what was there stays */
  }
}
function plan(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!users) return;
  /* Before it opens: the next read lands just after the start, by the site's clock. */
  const toStart = view?.state === "before" ? view.startsAt - (view.now + Date.now() - heardAt) + 800 : Infinity;
  const wait = view?.state === "open" ? NOW_MS : Math.max(1000, Math.min(IDLE_MS, toStart));
  timer = setTimeout(() => void turn(), wait);
}
async function turn(): Promise<void> {
  if (AppState.currentState === "active") await read();
  plan();
}
/* Read now: a pull, the end pressed, the rehearsal switched. */
export const metersKick = (): Promise<void> => turn();

/* END IT, or open it again (an admin's). `rehearsal` is what this phone was looking at. */
export async function metersEnd(end: boolean, rehearsal: boolean): Promise<void> {
  await api(METERS_PATH, { body: { event: METERS_EVENT, action: end ? "end" : "reopen", rehearsal } });
  await turn();
}

/* The event, kept fresh while whoever calls this is mounted. Null outside ROW Dev and until first read. */
export function useMetersEvent(): MetersView | null {
  const { me } = useSession();
  const on = devFor(me) && !!me.me;
  useEffect(() => {
    if (!on) return;
    users++;
    if (users === 1) {
      void turn();
      away = AppState.addEventListener("change", (a) => (a === "active" ? void turn() : null));
    }
    return () => {
      users--;
      if (users) return;
      away?.remove();
      away = null;
      if (timer) clearTimeout(timer);
      timer = null;
    };
  }, [on]);
  const v = useSyncExternalStore(listen, get, get);
  return on ? v : null;
}
