/* TELLING A PM5 WHAT TO ROW (owner, 2026-12-13: "is there any way to write back? Can I have a button
 * that sets everyone, like, reset everyone to a 5K piece"; 2026-12-14: "free row ... 5K, 10K, 1 hour,
 * 30 minutes ... custom time, custom distance ... 30 on, 30 off ... can we set that up in the app
 * that you can just send it to the erg"). Concept2's CSAFE commands, written to the monitor's
 * control service (PM5_UUID.controlReceive), the same channel ErgData sets a piece on.
 *
 * From Concept2's "PM CSAFE Communication Definition", revision 0.25 (2023), its workout examples,
 * byte for byte (the frames below rebuild every one of them; scripts in the 12-14 report):
 *
 *   Just row              F1 76 07  01 01 01  13 02 01 01  61 F2
 *   Fixed distance 2000   F1 76 18  01 01 03  03 05 80 00 00 07 D0  05 05 80 00 00 01 90  14 01 01  13 02 01 01  28 F2
 *   Fixed time 20:00      F1 76 18  01 01 05  03 05 00 00 01 D4 C0  05 05 00 00 00 5D C0  14 01 01  13 02 01 01  E0 F2
 *   Distance intervals    F1 76 15  01 01 07  03 05 80 00 00 01 F4  04 02 00 1E  14 01 01  13 02 01 01  0A F2   (500 m / :30 rest)
 *   Time intervals        F1 76 15  01 01 06  03 05 00 00 00 2E E0  04 02 00 1E  14 01 01  13 02 01 01  0A F2   (2:00 / :30 rest)
 *   Variable intervals    F1 76 6F  18 01 00  01 01 08  17 01 01  03 05 80 ..  04 02 00 3C  06 04 00 00 27 10  14 01 01
 *                                   18 01 01  17 01 00 ... (each interval in turn) ...  13 02 01 01  C6 F2
 *
 * 0x76 is Concept2's wrapper; inside it: 01 workout type, 03 workout duration (00 time in 0.01 s,
 * 80 meters; four bytes, high first), 04 rest (seconds, two bytes), 05 split duration, 06 target
 * pace (0.01 s), 17 interval type (00 time, 01 distance), 18 interval number, 14 01 01 "programming
 * on", 13 02 01 01 "prepare to row" (the monitor sits on its ready screen waiting for the catch).
 * Before any of it, "terminate workout" (13 02 01 02), so a monitor in the middle of a piece takes
 * the new one.
 *
 * WHAT A PM5 DOES WITH EACH. A fixed distance or time ends at its target. A FIXED interval workout
 * (time or distance) has no end: the monitor repeats work and rest until the rower stops. So
 * "30 on / 30 off × 8" goes over as VARIABLE intervals, eight of them, which end after the eighth;
 * "× open" goes over as fixed intervals. The spec's frame is at most 120 bytes, so a long variable
 * workout goes over in several frames, the ready screen only on the last; the monitor takes up to
 * 50 intervals.
 *
 * UNPROVEN ON A REAL PM5. The frames match the spec's examples byte for byte; whether the monitor
 * keeps a variable workout sent over several frames is not known until one is tried. */

const START = 0xf1;
const STOP = 0xf2;
/* Concept2: "a maximum frame size of 120 bytes including start/stop flags, checksum and byte stuffing". */
export const MAX_FRAME = 120;

/* 0xF0 to 0xF3 inside a frame are sent as 0xF3 then the low two bits. */
function stuff(bytes: number[]): number[] {
  const out: number[] = [];
  for (const b of bytes) {
    if (b >= 0xf0 && b <= 0xf3) out.push(0xf3, b - 0xf0);
    else out.push(b);
  }
  return out;
}

export function frame(contents: number[]): number[] {
  const chk = contents.reduce((a, b) => a ^ b, 0);
  return [START, ...stuff([...contents, chk]), STOP];
}

const u32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const u16 = (n: number) => [(n >>> 8) & 0xff, n & 0xff];
const pm = (cmds: number[]) => [0x76, cmds.length, ...cmds];

const TIME = 0x00;
const DIST = 0x80;
const READY = [0x13, 0x02, 0x01, 0x01];
const PROGRAM = [0x14, 0x01, 0x01];
const type = (t: number) => [0x01, 0x01, t];
const duration = (id: number, v: number) => [0x03, 0x05, id, ...u32(v)];
const split = (id: number, v: number) => [0x05, 0x05, id, ...u32(v)];
const rest = (s: number) => [0x04, 0x02, ...u16(s)];

/* The limits the monitor's own menus keep to. */
export const LIMITS = { minM: 100, maxM: 50_000, minS: 20, maxS: 9 * 3600 + 59 * 60 + 59, maxRestS: 9 * 60 + 59, maxIntervals: 50, minIntervalM: 100, minIntervalS: 20 } as const;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(v)));

/* Stop whatever the monitor is doing. */
export const terminate = (): number[] => frame(pm([0x13, 0x02, 0x01, 0x02]));

/* Just row, splits on. */
export const justRow = (): number[] => frame(pm([...type(1), ...READY]));

/* A piece of `meters`, splits a fifth of it (at least 100 m), left on the ready screen. */
export function fixedDistance(meters: number): number[] {
  const d = clamp(meters, LIMITS.minM, LIMITS.maxM);
  const s = Math.max(100, Math.round(d / 5));
  return frame(pm([...type(3), ...duration(DIST, d), ...split(DIST, s), ...PROGRAM, ...READY]));
}

/* A piece of `seconds`, splits a fifth of it (at least 20 s), left on the ready screen. */
export function fixedTime(seconds: number): number[] {
  const t = clamp(seconds, LIMITS.minS, LIMITS.maxS);
  const s = Math.max(20, Math.round(t / 5));
  return frame(pm([...type(5), ...duration(TIME, t * 100), ...split(TIME, s * 100), ...PROGRAM, ...READY]));
}

/* Work and rest, over and over until the rower stops: the monitor's own "Intervals". */
export function fixedIntervals(unit: "time" | "distance", work: number, restS: number): number[] {
  const w = unit === "time" ? clamp(work, LIMITS.minIntervalS, LIMITS.maxS) * 100 : clamp(work, LIMITS.minIntervalM, LIMITS.maxM);
  return frame(pm([...type(unit === "time" ? 6 : 7), ...duration(unit === "time" ? TIME : DIST, w), ...rest(clamp(restS, 0, LIMITS.maxRestS)), ...PROGRAM, ...READY]));
}

export type Interval = { unit: "time" | "distance"; work: number; rest: number };
/* A target pace the spec's example sends with each interval (the pace boat, when a rower turns it on
   at the monitor); 2:00 /500. */
const PACE = 12_000;

/* Each interval as its own run of commands, the first also setting the workout type. */
function intervalCmds(iv: Interval, i: number): number[] {
  const w = iv.unit === "time" ? clamp(iv.work, LIMITS.minIntervalS, LIMITS.maxS) * 100 : clamp(iv.work, LIMITS.minIntervalM, LIMITS.maxM);
  return [0x18, 0x01, i, ...(i === 0 ? type(8) : []), 0x17, 0x01, iv.unit === "time" ? 0x00 : 0x01, ...duration(iv.unit === "time" ? TIME : DIST, w), ...rest(clamp(iv.rest, 0, LIMITS.maxRestS)), 0x06, 0x04, ...u32(PACE), ...PROGRAM];
}

/* A workout that ends: each interval in turn, as many to a frame as fit in 120 bytes, the ready
   screen at the end of the last. */
export function variableIntervals(list: Interval[]): number[][] {
  const ivs = list.slice(0, LIMITS.maxIntervals);
  const frames: number[][] = [];
  let cmds: number[] = [];
  ivs.forEach((iv, i) => {
    const next = intervalCmds(iv, i);
    if (cmds.length && frame(pm([...cmds, ...next, ...READY])).length > MAX_FRAME) {
      frames.push(frame(pm(cmds)));
      cmds = [];
    }
    cmds.push(...next);
  });
  frames.push(frame(pm([...cmds, ...READY])));
  return frames;
}

/* A BLE write carries 20 bytes; the monitor puts a frame back together up to its F2. */
export function chunks(bytes: number[], size = 20): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < bytes.length; i += size) out.push(bytes.slice(i, i + size));
  return out;
}

/* WAITING FOR THE MONITOR'S ANSWER (owner, 2026-12-15: interval workouts needed two tries). The PM5
 * answers every CSAFE frame on its transmit characteristic (0x0022), in 20-byte notifications, the
 * answer's own frame ending F2. A link calls next() before it writes a frame and waits on what it
 * hands back: it settles when an answer's F2 comes in, or after `ms` regardless — never rejects, so
 * a monitor (or a browser) that does not answer is only a second slower. heard() is each
 * notification. */
export function replyWaiter(ms = 1000) {
  let waiting: (() => void) | null = null;
  return {
    heard(dv: DataView) {
      for (let i = 0; i < dv.byteLength; i++) {
        if (dv.getUint8(i) === STOP && waiting) {
          const w = waiting;
          waiting = null;
          w();
          return;
        }
      }
    },
    next(): Promise<void> {
      waiting?.();
      return new Promise<void>((resolve) => {
        const t = setTimeout(() => {
          if (waiting === done) waiting = null;
          resolve();
        }, ms);
        const done = () => {
          clearTimeout(t);
          resolve();
        };
        waiting = done;
      });
    },
  };
}

export const hex = (bytes: number[]): string => bytes.map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join(" ");
