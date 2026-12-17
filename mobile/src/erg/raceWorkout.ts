import { saidTime, type Workout } from "./workout";

/* A RACE IS MORE THAN A DISTANCE (owner, 2026-12-16 night: "when I'm starting a race, I feel like this menu
 * should be something similar to the menu that I have on this main telemetry page ... my time, my distance,
 * my interval, because race can be something more than just distance. It can be time").
 *
 * ONE PLACE THAT TURNS A RACE INTO A WORKOUT, for everything that sends a race to a PM5 (the racer's own in
 * the race room, the ergs on a director's phone in erg/roomErgs.ts) and everything that says what a race is
 * (the cards, the room). The site keeps the race's piece on RowLobby.workout (row100k/lobbies.ts
 * raceWorkoutOf); a race made before, or a distance race, has none and is its `meters`.
 *
 *   raceWorkout(r)   the Workout to send (erg/workout.ts sendWorkout)
 *   raceWords(r)     the piece said big: "5,000 m", "20 min", "8 × 500 m"
 *   raceUnder(r)     what goes with it, or "": "30 s rest" on intervals
 *   wonOnMeters(r)   a time race (or intervals by the clock): most meters wins, not first home */

export type RaceWorkout = Exclude<Workout, { kind: "free" }>;
/* What a race read from the site carries. */
export type HasWorkout = { meters: number; workout?: RaceWorkout | null };

export function raceWorkout(r: HasWorkout): RaceWorkout {
  const w = r.workout;
  if (w && (w.kind === "time" || w.kind === "intervals" || w.kind === "distance")) return w;
  return { kind: "distance", meters: r.meters };
}

const meters = (m: number) => `${Math.round(m).toLocaleString("en-US")} m`;
const work = (w: Extract<RaceWorkout, { kind: "intervals" }>) => (w.unit === "distance" ? meters(w.work) : saidTime(w.work));

export function raceWords(r: HasWorkout): string {
  const w = raceWorkout(r);
  if (w.kind === "distance") return meters(w.meters);
  if (w.kind === "time") return saidTime(w.seconds);
  return `${w.count} × ${work(w)}`;
}
export function raceUnder(r: HasWorkout): string {
  const w = raceWorkout(r);
  return w.kind === "intervals" ? `${saidTime(w.rest)} rest` : "";
}
/* Short, for a line of small type: "5K", "20 min", "8 × 500 m". */
export function raceShort(r: HasWorkout): string {
  const w = raceWorkout(r);
  if (w.kind === "distance") return w.meters % 1000 === 0 ? `${w.meters / 1000}K` : meters(w.meters);
  return raceWords(r);
}
export const wonOnMeters = (r: HasWorkout): boolean => {
  const w = raceWorkout(r);
  return w.kind === "time" || (w.kind === "intervals" && w.unit === "time");
};
/* How long the piece takes by the clock, where the clock sets it (a time race, intervals by the clock):
   the course of a live card runs on the race clock then, not on the leader's meters. */
export function raceSeconds(r: HasWorkout): number | null {
  const w = raceWorkout(r);
  if (w.kind === "time") return w.seconds;
  if (w.kind === "intervals" && w.unit === "time") return w.work * w.count + w.rest * Math.max(0, w.count - 1);
  return null;
}
