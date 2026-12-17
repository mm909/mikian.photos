import { useSyncExternalStore } from "react";
import { StrokeLog } from "./trail";
import { api } from "../api";
import * as ble from "./ble";
import { simulate, type ErgLink, type Found } from "./link";
import { createLive, type Live } from "./model";
import { monitorMatches, pieceKey, sendWorkout, type MonitorSaid, type Workout } from "./workout";
import { raceWorkout, type RaceWorkout } from "./raceWorkout";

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
/* `set`: the race's workout on this erg, read back off the monitor (keepSet, 12-16b): "" not tried,
   "sending", "set", "not set" (sent, and the monitor does not say it yet). */
export type Slot = { n: number; found: Found | null; link: ErgLink | null; live: Live | null; racer: { id: string; name: string } | null; /* Put on by the race's own list (syncRace): off the list, off this phone. */ site?: boolean; state: "empty" | "connecting" | "on" | "dropped"; practice: boolean; error: string; set?: "" | "sending" | "set" | "not set"; sentAt?: number; mark?: number; /* What the monitor last said it is set to (model.ts said), for the read-back of any workout (12-16c). */ said?: () => MonitorSaid | null; /* A fake erg: the piece it took (pieceKey). */ took?: string };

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
export const setRoomRace = (r: { id: string; title: string }) => put({ race: r, slots: st.slots.map((x) => ({ ...x, racer: null, site: false, set: "" })) });

/* THE RACE'S WORKOUT, KEPT ON EVERY ERG (owner, 2026-12-16: "add erg → assign a rower → the race's
 * workout is sent to that erg automatically → read back at ~30 s and ~15 s before the start and re-set
 * if needed"). Armed by the race's ergs screen with the race's distance and gun; a second's clock,
 * here, so it goes on with the screen closed (the director back in the room). Each erg with a monitor
 * and a rower on it: the monitor's own word on its piece (model.ts targetM, off the PM5's general
 * status) is the read-back; not the race's distance, the piece is sent (a stop, then the distance,
 * pm5/csafe.ts), and again ten seconds on while it still is not; at thirty and at fifteen seconds out,
 * read again and sent again if it is not set. Nothing is sent in the last five seconds, or after the
 * gun. A fake erg (ROW Dev) takes it at once and rows from the gun. */
/* THE RACE'S WORKOUT, NOT ONLY A DISTANCE (12-16c, erg/raceWorkout.ts): a number is a distance, as before. */
let armed: { w: RaceWorkout; meters: number; gun: number } | null = null;
let keeper: ReturnType<typeof setInterval> | null = null;
const metersOfPiece = (w: RaceWorkout): number => (w.kind === "distance" ? w.meters : w.kind === "time" ? Math.round((w.seconds / 120) * 500) : 2000);
export function armRace(piece: number | RaceWorkout, gun: number): void {
  const w = typeof piece === "number" ? raceWorkout({ meters: piece }) : piece;
  armed = (w.kind !== "distance" || w.meters > 0) && gun > 0 ? { w, meters: metersOfPiece(w), gun } : null;
  if (!armed) {
    if (keeper) clearInterval(keeper);
    keeper = null;
    return;
  }
  if (!keeper) keeper = setInterval(keepSet, 1000);
  keepSet();
}
const RESEND_MS = 10_000;
function keepSet(): void {
  if (!armed || !st.race) return;
  const { w, gun } = armed;
  /* On the piece: a fake erg by what it took, a monitor by its own word, else a distance by its meters. */
  const isOn = (s: Slot) => {
    if (s.practice) return s.took === pieceKey(w);
    const sd = s.said?.();
    if (sd) return monitorMatches(w, sd.type, sd.duration, sd.durationType);
    return w.kind === "distance" && s.live?.targetM === w.meters;
  };
  const toGun = gun - Date.now();
  if (toGun <= 0) {
    for (const s of st.slots) if (s.practice && s.racer && s.link && "setSpeed" in s.link && s.mark !== 9) (putSlot(s.n, { mark: 9 }), (s.link as { setSpeed: (n: number) => void }).setSpeed(1));
    if (toGun < -60 * 60_000 && keeper) (clearInterval(keeper), (keeper = null));
    return;
  }
  if (toGun < 5000) return;
  /* 0 until thirty seconds out, 1 to fifteen, 2 after: a mark crossed is a read-back owed. */
  const mark = toGun <= 15_000 ? 2 : toGun <= 30_000 ? 1 : 0;
  for (const s of st.slots) {
    if (s.state !== "on" || !s.racer || !s.live) continue;
    if (isOn(s)) {
      if (s.set !== "set" || (s.mark ?? 0) < mark) putSlot(s.n, { set: "set", mark });
      continue;
    }
    if (s.set === "sending") continue;
    const owed = (s.mark ?? 0) < mark || !s.sentAt || Date.now() - s.sentAt >= RESEND_MS;
    if (!owed) {
      if (s.set !== "not set") putSlot(s.n, { set: "not set" });
      continue;
    }
    putSlot(s.n, { set: "sending", sentAt: Date.now(), mark });
    if (s.practice) {
      setTimeout(() => {
        const now = st.slots.find((x) => x.n === s.n);
        if (now?.live) putSlot(s.n, { live: { ...now.live, targetM: w.kind === "distance" ? w.meters : now.live.targetM }, took: pieceKey(w), set: "set" });
      }, 600);
      continue;
    }
    if (!s.link?.send) {
      putSlot(s.n, { set: "not set", error: "This monitor can't be set from the phone." });
      continue;
    }
    sendWorkout(s.link.send, w, s.said)
      .then(() => putSlot(s.n, { set: "not set" }))
      .catch((e) => putSlot(s.n, { set: "not set", error: e instanceof Error ? e.message : "The monitor said no." }));
  }
}

/* A FAKE ERG (ROW Dev, the admin's): a monitor on one erg with no PM5 in reach, still at the line
   until the gun (keepSet starts it), to try the race's ergs on a laptop. Not a link on the screen: an
   entry in the monitors to pick from (owner, 2026-12-16: "No 'remove fake rowers' link"). */
export function pairFake(n: number): void {
  endScan();
  const model = createLive();
  let shown = 0;
  const link = simulate(
    {
      onPacket: (p) => {
        model.feed(p);
        logOf(n).feed(model.get());
        if (Date.now() - shown > 250) {
          shown = Date.now();
          putSlot(n, { live: { ...model.get(), targetM: armed?.w.kind === "distance" ? armed.meters : model.get().targetM } });
        }
      },
      onDrop: () => null,
    },
    { distanceM: armed?.meters ?? 2000, speed: 0 },
  );
  putSlot(n, { found: { id: `fake-${n}`, name: `Fake PM5 ${n}` }, link, live: model.get(), state: "on", practice: true, set: "", sentAt: 0, mark: 0, error: "" });
}
/* The first erg with nothing on it (ADD AN ERG). */
export const nextFree = (): number | null => (st.slots.find((x) => x.state === "empty" && !x.racer) ?? st.slots.find((x) => x.state === "empty"))?.n ?? null;

/* THE RACE'S LIST IS WHO IS ON THIS PHONE'S ERGS (12-17, the bug: a rower off an erg was still in, and a
   phone that was gone kept a rower nobody could take off). Read off the site (lobbies.ts ergsOf): a rower
   it has on an erg here that this phone does not (the app was closed) comes back on that erg, its PM5 to
   connect again; one it no longer has here (opted out, the lockout, the director moved them) comes off.
   `readAt`: when the read was asked; one from before this phone's own last change says nothing. */
let changedAt = 0;
export const ergChanged = () => {
  changedAt = Date.now();
};
export function syncRace(raceId: string, here: { n: number; id: string; name: string }[], readAt: number): void {
  if (st.race?.id !== raceId || readAt <= changedAt) return;
  for (const s of st.slots) {
    const want = here.find((h) => h.n === s.n);
    if (want && s.racer?.id !== want.id && (!s.racer || s.site)) putSlot(s.n, { racer: { id: want.id, name: want.name }, site: true, set: "", sentAt: 0, mark: 0 });
    else if (!want && s.racer && s.site) putSlot(s.n, { racer: null, site: false, set: "", sentAt: 0, mark: 0 });
    else if (want && s.racer && !s.site) putSlot(s.n, { site: true });
  }
}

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
    putSlot(n, { link, state: "on", live: model.get(), said: () => model.said() });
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
  putSlot(n, { found: null, link: null, live: null, state: "empty", practice: false, error: "", set: "", sentAt: 0, mark: 0 });
}
export const assign = (n: number, racer: { id: string; name: string } | null, site = false) => (putSlot(n, { racer, site: !!racer && site, set: "", sentAt: 0, mark: 0 }), keepSet());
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
    /* A race still more than twenty minutes off is not on the water yet (lobbies/live): nothing to say,
       and nothing to put on the screen as an error (12-16c). */
    if (st.race && armed && armed.gun - Date.now() > 19 * 60_000) return;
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
