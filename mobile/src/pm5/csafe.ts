/* TELLING A PM5 WHAT TO ROW (owner, 2026-12-13: "is there any way to write back? Can I have a button
 * that sets everyone, like, reset everyone to a 5K piece"). Concept2's CSAFE commands, written to
 * the monitor's control service (PM5_UUID.controlReceive), the same channel ErgData sets a piece
 * on. From Concept2's "PM CSAFE Communication Definition": the fixed-distance example there is
 *
 *   F1 76 18  01 01 03  03 05 80 00 00 07 D0  05 05 80 00 00 01 F4  14 01 01  13 02 01 01  chk F2
 *
 * SETPMCFG (0x76) wrapping: workout type FixedDist_Splits, workout duration (0x80 = meters, four
 * bytes, high byte first), split duration, configure workout (programming on), and the screen
 * state "prepare to row workout", so the monitor sits on its ready screen waiting for the catch.
 * Before it, "terminate workout" (screen state 01 02), so a monitor in the middle of a piece takes
 * the new one. UNPROVEN ON A REAL PM5 until the owner's Monday test (2026-12-15). */

const START = 0xf1;
const STOP = 0xf2;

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
const pm = (cmds: number[]) => [0x76, cmds.length, ...cmds];

/* Stop whatever the monitor is doing. */
export const terminate = (): number[] => frame(pm([0x13, 0x02, 0x01, 0x02]));

/* A piece of `meters`, splits a fifth of it (at least 100 m), left on the ready screen. */
export function fixedDistance(meters: number): number[] {
  const d = Math.max(100, Math.min(50_000, Math.round(meters)));
  const split = Math.max(100, Math.round(d / 5));
  return frame(pm([0x01, 0x01, 0x03, 0x03, 0x05, 0x80, ...u32(d), 0x05, 0x05, 0x80, ...u32(split), 0x14, 0x01, 0x01, 0x13, 0x02, 0x01, 0x01]));
}

/* A BLE write carries 20 bytes; the monitor puts a frame back together up to its F2. */
export function chunks(bytes: number[], size = 20): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < bytes.length; i += size) out.push(bytes.slice(i, i + size));
  return out;
}
