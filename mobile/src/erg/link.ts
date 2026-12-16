import type { Pm5Packet } from "../pm5/encode";
import { PM5_UUID } from "../pm5/pm5";
import { createPm5Sim } from "../pm5/simulate";
import { createIntervalSim, type IntervalSimOpts } from "../pm5/simIntervals";
import { createLive } from "./model";

/* What the two Bluetooth files (ble.ts on the web, ble.native.ts on a
 * phone) and the simulator all hand back. */
export type Found = { id: string; name: string };
/* `send`: CSAFE bytes to the monitor (pm5/csafe.ts), where the link can write; the simulator cannot. */
export type ErgLink = { name: string; stop(): void; send?(bytes: number[]): Promise<void> };
export type Handlers = { onPacket(p: Pm5Packet): void; onDrop(reason: string): void };

/* The characteristics the app listens to, on the rowing service. */
export const LISTEN = [
  PM5_UUID.generalStatus,
  PM5_UUID.additionalStatus1,
  PM5_UUID.additionalStatus2,
  PM5_UUID.strokeData,
  PM5_UUID.additionalStrokeData,
  PM5_UUID.splitData,
  PM5_UUID.additionalSplitData,
  PM5_UUID.workoutSummary,
  PM5_UUID.additionalWorkoutSummary1,
  PM5_UUID.forceCurve,
  /* WHICH STRAP (owner, 2026-12-09: "let's start grabbing heart rate data
   * from the monitor ... I just want to be ready"). The beats themselves
   * ride on additional status (0x32) already; this one says which belt the
   * monitor is paired to, kept in the saved row and shown nowhere. The
   * site's console has listened to it since 2026-09-17; a monitor that
   * will not send it costs nothing (ble.ts and ble.native.ts skip a
   * refusal). */
  PM5_UUID.heartRateBelt,
];

/* A DEMO ROW: the site's PM5 simulator, sped up. It sends the same bytes a
 * monitor does, so the screens can be tried (and an app reviewer can see
 * the app work) with no erg in the room.
 *
 * REAL TIME OR FAST, AND A SCRUBBER (owner, 2026-11-24: "can we do like a
 * real-time demo versus sped-up demo row? ... I would like to be able to
 * scrub the demo rows"). `speed` can be changed as it rows (0 holds it
 * still), and `until` rows the piece ahead at once, before the clock
 * starts, until it says stop: that is how a scrub lands somewhere in the
 * row (useErg.ts seekDemo). The simulator only goes forward, so a scrub
 * back starts the piece again and rows it ahead to the place. */
export type DemoLink = ErgLink & { setSpeed(n: number): void };
/* `intervals`: an interval workout instead of a distance (pm5/simIntervals.ts; owner, 2026-12-15). */
export function simulate(h: Handlers, opts: { distanceM?: number; speed?: number; until?: () => boolean; intervals?: IntervalSimOpts; /* A monitor already this far into the piece when the phone comes in (12-16): rowed ahead, heard by nobody. */ skipM?: number } = {}): DemoLink {
  const sim = opts.intervals ? createIntervalSim(opts.intervals) : createPm5Sim({ distanceM: opts.distanceM ?? 2000 });
  let speed = opts.speed ?? 12;
  const STEP_MS = 100;
  if (opts.skipM) {
    const probe = createLive();
    for (let n = 0; n < 20_000 && !sim.done && probe.get().meters < opts.skipM; n++) for (const p of sim.step(1000)) probe.feed(p);
  }
  if (opts.until) {
    for (let n = 0; n < 20_000 && !sim.done && !opts.until(); n++) for (const p of sim.step(1000)) h.onPacket(p);
  }
  const timer = setInterval(() => {
    if (speed > 0) for (const p of sim.step(STEP_MS * speed)) h.onPacket(p);
    if (sim.done) clearInterval(timer);
  }, STEP_MS);
  return {
    name: "Demo erg",
    stop: () => clearInterval(timer),
    setSpeed: (n) => {
      speed = n;
    },
  };
}
