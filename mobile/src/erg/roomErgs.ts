import { useSyncExternalStore } from "react";
import { StrokeLog } from "./trail";
import { api } from "../api";
import * as ble from "./ble";
import { simulate, type ErgLink, type Found } from "./link";
import { createLive, type Live } from "./model";
import { sendWorkout, type Workout } from "./workout";

/* THE ROOM'S ERGS ON ONE PHONE (owner, 2026-12-12: "I connect to all 10 of the rowers with just my
 * phone, and then that reports the data live ... I don't want to force my racers to download the
 * app and connect to the erg ... I can still assign them to rowers ... I want my app to be
 * self-sufficient"). TEN SLOTS, ERG 1 to ERG 10, the floor's own numbers. Each slot holds its own
 * monitor link and its own reading of the monitor (model.ts createLive, the same reader the app's
 * own row uses), and the racer on it (a room entry of the wave). While SENDING is on, every slot
 * with a racer says where it is to the race every two seconds, as that racer (the site's live route
 * takes `as` from the owner). IN DEVELOPMENT: the owner's.
 *
 * NOT MESSY: one list of ten, each line its erg number, the monitor's own name (the PM5's serial,
 * as printed on the monitor), the racer, and the live meters; a monitor already on a slot is not
 * offered again; a dropped monitor says so on its line and is tried again with a tap. PRACTICE
 * fills the empty slots with simulated monitors, to see ten move with no ergs in reach.
 *
 * HOW MANY: a phone's Bluetooth holds roughly 7 to 10 links at once, unproven for PM5s; this is
 * where the room finds out. */

export const SLOTS = 10;
export type Slot = { n: number; found: Found | null; link: ErgLink | null; live: Live | null; racer: { id: string; name: string } | null; state: "empty" | "connecting" | "on" | "dropped"; practice: boolean; error: string };

type Store = { slots: Slot[]; wave: number; /* A race this phone directs, in place of race day 2's wave (owner, 2026-12-13: "Ergs on this phone ... assign a rower"). */ race: { id: string; title: string } | null; sending: boolean; found: Found[]; scanning: boolean; sent: number; error: string };
let st: Store = { slots: Array.from({ length: SLOTS }, (_, i) => ({ n: i + 1, found: null, link: null, live: null, racer: null, state: "empty", practice: false, error: "" })), wave: 1, race: null, sending: false, found: [], scanning: false, sent: 0, error: "" };
const subs = new Set<() => void>();
const put = (next: Partial<Store>) => {
  st = { ...st, ...next };
  subs.forEach((f) => f());
};
const putSlot = (n: number, s: Partial<Slot>) => put({ slots: st.slots.map((x) => (x.n === n ? { ...x, ...s } : x)) });
const listen = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const useRoom = (): Store => useSyncExternalStore(listen, () => st, () => st);
export const setRoomWave = (w: number) => put({ wave: w, race: null, slots: st.slots.map((x) => ({ ...x, racer: null })) });
export const setRoomRace = (r: { id: string; title: string }) => put({ race: r, slots: st.slots.map((x) => ({ ...x, racer: null })) });

/* A HEAT ONTO THE ERGS (owner, 2026-12-14: "load up that like config sheet"): the race's config
   sheet for one heat (screens/RaceDirector.tsx), each rower onto the erg of the same number; an erg
   with nobody in the heat is emptied. The monitors stay paired. */
export function loadHeat(race: { id: string; title: string }, seats: { erg: number; rowerNumber: number; name: string }[]): void {
  put({ race, slots: st.slots.map((x) => {
    const s = seats.find((y) => y.erg === x.n);
    return { ...x, racer: s ? { id: String(s.rowerNumber), name: s.name } : null };
  }) });
}

/* EVERY PM5 WE CONNECT TO (owner, 2026-12-14: "We need to keep track of rowers that we are
   connected to"): its name, said to the site once a connection (api/row100k/app/ergs). */
export function noteErg(name: string): void {
  if (!name || /simulat|practice|demo/i.test(name)) return;
  void api("/api/row100k/app/ergs", { body: { device: name } }).catch(() => null);
}

/* ROWERS ONLY (owner, 2026-12-15, the gym test: "Filter out SkiErgs from pairing"): a PM5 says what
   it sits on in the name it calls itself ("PM5 530724321 Row", "... Ski", "... Bike"); a SkiErg or a
   BikeErg is left out of every list a rower's monitor is picked from. A name with no word (an older
   firmware) stays in. */
export const isRowErg = (name: string | null | undefined): boolean => !/\b(ski|bike)/i.test(name ?? "");

/* Every PM5 in reach, for the PAIR sheet; rowers only. */
let stopScan: (() => void) | null = null;
export async function startScan(): Promise<void> {
  if (stopScan) return;
  put({ scanning: true, found: [], error: "" });
  try {
    stopScan = await ble.scan((d) => {
      if (isRowErg(d.name) && !st.found.some((x) => x.id === d.id)) put({ found: [...st.found, d].sort((a, b) => a.name.localeCompare(b.name)) });
    });
  } catch (e) {
    put({ scanning: false, error: e instanceof Error ? e.message : "Bluetooth is off." });
  }
}
export function endScan(): void {
  stopScan?.();
  stopScan = null;
  put({ scanning: false });
}

/* A monitor onto a slot. Throttled: the reading updates the screen at most four times a second. */
export async function pair(n: number, d: Found): Promise<void> {
  endScan();
  const model = createLive();
  let shown = 0;
  putSlot(n, { found: d, state: "connecting", error: "", practice: false });
  try {
    const link = await ble.connect(d.id, {
      onPacket: (p) => {
        model.feed(p);
        logOf(n).feed(model.get());
        if (Date.now() - shown > 250) {
          shown = Date.now();
          putSlot(n, { live: { ...model.get() } });
        }
      },
      onDrop: (why) => putSlot(n, { state: "dropped", error: why, link: null }),
    });
    putSlot(n, { link, state: "on", live: model.get() });
    noteErg(d.name);
  } catch (e) {
    putSlot(n, { state: "dropped", error: e instanceof Error ? e.message : "Couldn't connect." });
  }
}

/* SET EVERY ERG TO ONE PIECE (owner, 2026-12-13: "reset everyone to a 5K piece"): each monitor on a
 * slot is stopped and handed a fixed distance, left on its ready screen (pm5/csafe.ts). Answers
 * how many took it and the first refusal, said on the screen. */
export async function setAllPiece(meters: number, workout?: Workout): Promise<{ done: number; tried: number; error: string }> {
  /* Any workout off the picker (erg/workout.ts, 12-14); a distance when only meters are given. */
  const w: Workout = workout ?? { kind: "distance", meters };
  const on = st.slots.filter((s) => s.state === "on" && s.link?.send && !s.practice);
  let done = 0;
  let error = "";
  await Promise.all(
    on.map(async (s) => {
      try {
        await sendWorkout(s.link!.send!, w);
        done++;
      } catch (e) {
        error ||= `Erg ${s.n}: ${e instanceof Error ? e.message : "the monitor said no"}`;
      }
    }),
  );
  return { done, tried: on.length, error };
}

/* FAKE ROWERS (was PRACTICE): a simulated 5K on every empty slot, each a little faster or slower. */
export function practice(): void {
  for (const s of st.slots) {
    if (s.state !== "empty") continue;
    const model = createLive();
    let shown = 0;
    const link = simulate(
      {
        onPacket: (p) => {
          model.feed(p);
          logOf(s.n).feed(model.get());
          if (Date.now() - shown > 250) {
            shown = Date.now();
            putSlot(s.n, { live: { ...model.get() } });
          }
        },
        onDrop: () => null,
      },
      { distanceM: 5000, speed: 0.9 + ((s.n * 37) % 20) / 100 },
    );
    putSlot(s.n, { found: { id: `practice-${s.n}`, name: `Fake ${s.n}` }, link, state: "on", practice: true });
  }
}

/* The fake rowers off again, the real monitors left as they are. */
export function clearPractice(): void {
  for (const s of st.slots) if (s.practice) unpair(s.n);
}

export function unpair(n: number): void {
  const s = st.slots.find((x) => x.n === n);
  s?.link?.stop();
  putSlot(n, { found: null, link: null, live: null, state: "empty", practice: false, error: "" });
}
export const assign = (n: number, racer: { id: string; name: string } | null) => putSlot(n, { racer });
/* Who a wave's erg speaks as (12-15): a room entry's id as it always was ("e:" put on it), or
   "n:<rower number>" (anyone on ROW, found by the search) or "t:<name>" (a name typed in), as the
   lobby's ADD ERG puts them on. */
const asOf = (id: string) => (/^[nt]:/.test(id) ? id : `e:${id}`);

/* SENDING: every slot with a racer and a monitor, to the race, every two seconds. */
let timer: ReturnType<typeof setInterval> | null = null;
/* Each erg's every stroke (erg/trail.ts), by its place on the phone, fed with every packet. */
const logs = new Map<number, StrokeLog>();
function logOf(n: number): StrokeLog {
  let l = logs.get(n);
  if (!l) logs.set(n, (l = new StrokeLog()));
  return l;
}
export function setSending(on: boolean): void {
  put({ sending: on });
  if (timer) clearInterval(timer);
  timer = null;
  if (!on) return;
  timer = setInterval(() => {
    for (const s of st.slots) {
      const v = s.live;
      if (!s.racer || !v || s.state !== "on") continue;
      const log = logOf(s.n);
      if (v.ended) log.finish();
      const strokes = log.pending();
      const row = { m: v.meters, t: v.elapsedS, spm: v.spm, pace: v.pace, ended: v.ended, watts: v.watts, hr: v.hr, curve: v.curve.slice(0, 64), pid: log.pid, strokes };
      (st.race ? api("/api/row100k/app/lobbies/live", { body: { id: st.race.id, asNum: Number(s.racer.id), ...row } }) : api("/api/row100k/raceday2/live", { body: { wave: st.wave, as: asOf(s.racer.id), ...row } }))
        .then(() => {
          log.ack(strokes.length);
          put({ sent: st.sent + 1, error: "" });
        })
        .catch((e) => put({ error: e instanceof Error ? e.message : "Not sent." }));
    }
  }, 2000);
}
