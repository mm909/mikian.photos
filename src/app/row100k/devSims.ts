import { db } from "@/lib/db";

/* THE DEV APP'S SIMULATIONS (owner, 2026-12-14: "I need on the dev app, I need sample races to be
 * live, like going ... simulating what it would look like for someone to be rowing live ... I want
 * to see that there's a person just rowing live and what that would look like if I clicked on them.
 * And then I also want to see that there's like a lobby that someone's opens ... and what it would
 * look like for someone to click on race day as it's going"). Three, each turned on from ROW Dev
 * (Settings › Developer › Simulations, api/row100k/app/dev/sims) and shown where a real one is, to
 * an admin alone, with no rower behind it and nothing written but this switch:
 *
 *   SOLO     a made-up rower on a 5K right now: first on the feed's ROWING NOW (live/now), and
 *            tapped, the watch screen (live/watch?num=SIM_NUM). Rows on a loop while it is on, a
 *            minute finished between one 5K and the next.
 *   LOBBY    a public race opened by "Sim director" four minutes off, its field coming onto the
 *            water (lobbies.ts SIM_HOST): under Open now on the races screen.
 *   RACEDAY  race day 2's wave 2 on the water, eight minutes in (raceday2/remote moves the wave's
 *            gun for the admin; raceday2/live makes up its 300): LIVE NOW on the race day page.
 *   RACE     a public 10K by "Sim director", 300 on the water, eight minutes in (owner, 2026-12-15:
 *            "in the simulations, we should say simulate a race that has 300 racers in it in the
 *            middle of it ... And then I can kick that off and go look at that specifically ... keep
 *            the UI that I'm looking at really similar to the UI that's going to be seen in
 *            production"): a real race row, so the races list, the race screen, its TV board, the
 *            stream overlay and the follow page all read it as they would any race. Made up off its
 *            gun on the server (raceday2Live.ts simSnapshot): no live store is read or written for it.
 *   METERS   the Backyard Row meters event opened now, on a window of its own, with ten made-up rowers
 *            logging rows and rowing live (owner, 2026-12-17: "an event where people can just join ...
 *            their meters count towards a total for the room ... and there's a live leaderboard"), so
 *            its total, ROWING NOW and board all move: metersEvent.ts madeUp has the rowers, and
 *            nothing of them is written.
 *
 * SERVER ONLY. Kept as one setting, not a table. */

export type SimState = { solo?: { start: number; piece?: "free" }; wave?: { n: number; start: number }; lobby?: string; race?: string; /* The big race's field, 50 or 300 (12-16c: "The field must read well with many racers"); 300 unless said. */ raceField?: number; test?: TestWave; meters?: SimMeters };

/* The meters event's rehearsal: when it was switched on (it lapses by itself, metersEvent.ts
   rehearsalOf), when its window starts, and when an admin ended it. */
export type SimMeters = { at: number; start: number; end?: number };

/* A TEST WAVE (owner, 2026-12-15: "How do we test the remote racing? ... I signed up ... we're going
 * to allow anyone to join it at that time"): race day 2 as the night will run it, but a wave of its
 * own, its gun five minutes from the switch, that only an admin sees (raceday2/remote lists it to an
 * admin alone; raceday2/live answers it to an admin alone). It is wave TEST_WAVE, a number the night
 * never uses, so its lines sit under their own key in the live store, apart from waves 1 to 4. Who
 * opted in is kept here, in this one setting: no RowRaceEntry, no RowRaceRemote, nothing of the
 * real night is read for it or written. A few made-up rowers race it too, so it is a race with one
 * phone; the lines of an earlier test are left where they are and kept off the board by their hour. */
export type TestWave = { start: number; format: "single" | "double"; in: string[] };
export const TEST_WAVE = 9;
/* On the water from when it is switched on to two hours after its gun. */
export function testWaveOn(t: TestWave | undefined, now = Date.now()): t is TestWave {
  return !!t && now < t.start + 2 * 3600_000;
}
const SPACE = "devsim";
const KEY = "state";

export async function simState(): Promise<SimState> {
  const r = await db.rowSetting.findUnique({ where: { challenge_key: { challenge: SPACE, key: KEY } }, select: { value: true } }).catch(() => null);
  try {
    return r ? (JSON.parse(r.value) as SimState) : {};
  } catch {
    return {};
  }
}
export async function putSimState(v: SimState): Promise<void> {
  const value = JSON.stringify(v);
  await db.rowSetting.upsert({ where: { challenge_key: { challenge: SPACE, key: KEY } }, create: { challenge: SPACE, key: KEY, value }, update: { value } });
}

/* ---- the races' fields ---------------------------------------------------- */

/* How many a made-up race has on the water: the big race 300, the one about to start 12. Read off the
   switch, held ten seconds (the TV board asks every second). */
export const SIM_RACE_FIELD = 300;
export const SIM_LOBBY_FIELD = 12;
/* The fields the big race may have (the 12 is the race about to start's). */
export const SIM_RACE_FIELDS = [50, SIM_RACE_FIELD];
let held: { at: number; race: string; field: number } = { at: 0, race: "", field: SIM_RACE_FIELD };
export async function simFieldOf(lobbyId: string): Promise<number> {
  if (Date.now() - held.at > 10_000) {
    const s = await simState();
    held = { at: Date.now(), race: s.race ?? "", field: SIM_RACE_FIELDS.includes(s.raceField ?? 0) ? s.raceField! : SIM_RACE_FIELD };
  }
  return held.race && held.race === lobbyId ? held.field : SIM_LOBBY_FIELD;
}
export function forgetSimField(): void {
  held = { at: 0, race: "", field: SIM_RACE_FIELD };
}

/* ---- the solo rower ---------------------------------------------------- */

/* Not a rower number anyone holds (the board's numbers are three figures). */
export const SIM_NUM = 999_999;
const SOLO_M = 5000;
const SOLO_S = 1150;
export const SIM_PERSON = { rowerNumber: SIM_NUM, numStr: "SIM", name: "Sam Sim", instagram: "", isPrivate: false, following: "none" as const, followsYou: "none" as const, me: false, avatar: null, meters: null };

/* Where the made-up rower is now: a 5K in about 19:10 with a wander and a kick, a minute finished
   (the watcher is handed to the end of the row, 12-15), then round again. */
const SOLO_REST_S = 60;
export function soloLine(start: number, now = Date.now()) {
  const lap = SOLO_S + SOLO_REST_S;
  const el = (((now - start) / 1000) % lap + lap) % lap;
  const rowing = el < SOLO_S;
  const u = Math.min(1, el / SOLO_S);
  const mAt = (x: number) => SOLO_M * (x + 0.015 * Math.sin(x * 3.14) - 0.01 * Math.max(0, x - 0.9) * 10 * (1 - x));
  const m = rowing ? Math.max(0, mAt(u)) : SOLO_M;
  const v = Math.max(0.1, (mAt(Math.min(1, u + 1 / SOLO_S)) - mAt(Math.max(0, u - 1 / SOLO_S))) / 2);
  const pace = Math.max(95, Math.min(160, 500 / v + 2 * Math.sin(el / 13)));
  const t = rowing ? el : SOLO_S;
  /* A force curve a stroke: a hump that peaks a third of the way through the drive, its height
     moving with the watts and a little from stroke to stroke. */
  const stroke = Math.floor(el / 2);
  const peak = 150 + 1.1 * (2.8 / (pace / 500) ** 3 - 200) + 12 * Math.sin(stroke * 1.7);
  const curve = rowing ? Array.from({ length: 24 }, (_, i) => Math.max(0, Math.round(peak * Math.sin(Math.PI * (i / 23) ** 0.8) ** 1.4))) : [];
  return { curve, m: Math.floor(m), t: Math.round(t * 10) / 10, spm: rowing ? Math.round(28 + 2 * Math.sin(el / 30) + (u > 0.9 ? 4 : 0)) : 0, pace: Math.round(pace * 10) / 10, avgPace: m > 0 ? Math.round((t / m) * 5000) / 10 : 0, watts: rowing ? Math.round(2.8 / (pace / 500) ** 3) : null, hr: rowing ? Math.round(150 + 30 * u) : null, ended: !rowing, age: 0.5 };
}

/* A made-up boat shown as a real one: its key "dev:N", not the owner's preview's "sim:N", so the race
   screen reads its strokes as it would a rower's (RaceLive RacerSheet asks the race for them). */
export function asDev<T extends { boats: { k: string }[] }>(snap: T): T {
  return { ...snap, boats: snap.boats.map((b) => ({ ...b, k: b.k.replace(/^sim:/, "dev:") })) };
}
/* A made-up race's boats are all from home: the room's blue is race day's alone. */
export function asRace<T extends { boats: { room: boolean }[]; room: number; remote: number }>(snap: T): T {
  return { ...snap, boats: snap.boats.map((b) => ({ ...b, room: false })), room: 0, remote: snap.boats.length };
}
export const simK = (k: string): string => k.replace(/^dev:/, "sim:");
export function lineAsDev<T extends { k: string }>(line: T | null): T | null {
  return line ? { ...line, k: line.k.replace(/^sim:/, "dev:") } : null;
}
