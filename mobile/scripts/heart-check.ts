/* The heart rate, off the bytes: cd mobile && npx tsx scripts/heart-check.ts
 *
 * Packets laid out by hand from Concept2's "PM Bluetooth Smart Communication Interface Definition":
 *  - 0x0032 additional status 1: elapsed 0-2, speed 3-4, stroke rate 5, HEART RATE 6, pace 7-8 ...
 *  - 0x0039 end of workout summary: ... stroke rate 10, ENDING 11, AVERAGE 12, LOWEST 13, HIGHEST 14,
 *    drag 15, RECOVERY 16
 *  - 0x0038 additional split data: ... split stroke rate 3, WORK 4, REST 5
 *  - 0x003B the strap: manufacturer 0, type 1, id 2-5
 *  255 is "no strap"; a 0 is nobody's heart either, so both are null. Then a whole simulated row goes
 *  through the phone's own model: the beats are live, on the samples and the strokes, in the average,
 *  and along the row (erg/heartAlong.ts), and a row with no strap has none of them. */
import assert from "node:assert/strict";
import { heartAlong } from "../src/erg/heartAlong";
import { createLive } from "../src/erg/model";
import { MUX_ID, PM5_UUID, parseAdditionalSplitData, parseAdditionalStatus1, parseHeartRateBelt, parseMultiplexed, parseWorkoutSummary } from "../src/pm5/pm5";
import { createPm5Sim } from "../src/pm5/simulate";

const dv = (b: number[]) => new DataView(new Uint8Array(b).buffer);

/* 60.00 s, 4.000 m/s, 24 a minute, the heart, 2:05.00 now, 2:06.00 average, no rest, rower type 0. */
const s32 = (hr: number) => [0x70, 0x17, 0x00, 0xa0, 0x0f, 24, hr, 0xd4, 0x30, 0x38, 0x31, 0, 0, 0, 0, 0, 0];
for (const [byte, want] of [[152, 152], [61, 61], [0, null], [255, null]] as const) {
  const a = parseAdditionalStatus1(dv(s32(byte)));
  assert.ok(a);
  assert.equal(a.heartRate, want, `0x32 byte ${byte}`);
  assert.equal(a.strokeRate, 24);
  assert.equal(a.currentPaceS, 125);
  /* Multiplexed, the average power comes in before the rower type. */
  const m = parseMultiplexed(dv([MUX_ID.additionalStatus1, ...s32(byte).slice(0, 16), 220, 0, 0]));
  assert.ok(m && m.kind === "additional1");
  assert.equal(m.data.heartRate, want, `0x80/0x32 byte ${byte}`);
}

/* The summary of a 2,000 in 8:00.00. */
const s39 = (end: number, avg: number, lo: number, hi: number) => [0, 0, 0, 0, 0x80, 0xbb, 0x00, 0x20, 0x4e, 0x00, 25, end, avg, lo, hi, 120, 0, 3, 0xb0, 0x04];
{
  const s = parseWorkoutSummary(dv(s39(174, 158, 96, 176)));
  assert.ok(s);
  assert.deepEqual([s.endingHeartRate, s.avgHeartRate, s.minHeartRate, s.maxHeartRate], [174, 158, 96, 176]);
  const none = parseWorkoutSummary(dv(s39(255, 0, 255, 0)));
  assert.ok(none);
  assert.deepEqual([none.endingHeartRate, none.avgHeartRate, none.minHeartRate, none.maxHeartRate], [null, null, null, null]);
}
{
  const b = parseAdditionalSplitData(dv([0, 0, 0, 26, 161, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]));
  assert.ok(b);
  assert.deepEqual([b.workHeartRate, b.restHeartRate], [161, null]);
}
{
  const b = parseHeartRateBelt(dv([1, 2, 0x39, 0x30, 0, 0]));
  assert.ok(b);
  assert.equal(b.beltId, 12345);
}

/* A whole row, strap on and strap off (the simulator's beats blanked). */
for (const strap of [true, false]) {
  const sim = createPm5Sim({ distanceM: 1000 });
  const model = createLive();
  let seen = 0;
  while (!sim.done) {
    for (const p of sim.step(250)) {
      if (!strap && p.uuid === PM5_UUID.additionalStatus1) p.dv.setUint8(6, 255);
      if (!strap && p.uuid === PM5_UUID.workoutSummary) for (const i of [11, 12, 13, 14]) p.dv.setUint8(i, 255);
      model.feed(p);
    }
    const hr = model.get().hr;
    if (hr) seen++;
    assert.ok(hr === null || (hr > 60 && hr < 200), `live ${hr}`);
  }
  const doc = model.toDoc("PM5 TEST", true);
  const line = heartAlong(doc.samples);
  const beats = doc.strokes.filter((s) => s.hr !== null).length;
  if (strap) {
    assert.ok(seen > 100 && beats > 80, `live ${seen}, strokes ${beats}`);
    assert.ok(doc.totals.avgHr && doc.totals.avgHr > 120 && doc.totals.avgHr < 168, `average ${doc.totals.avgHr}`);
    assert.ok(line && line.hi > 160 && line.hi <= 168, `high ${line?.hi}`);
  } else {
    assert.equal(seen + beats, 0);
    assert.equal(doc.totals.avgHr, null);
    assert.equal(line, null);
  }
}

console.log("heart-check: all right");
