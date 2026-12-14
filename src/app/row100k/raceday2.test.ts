/* Race day 2's wave planning, checked by hand: npx tsx src/app/row100k/raceday2.test.ts
 * (plain asserts, exit 1 on the first miss, as the other tests here). The
 * owner, 2026-12-10: rowers do not pick a wave; he sets them once the
 * places fill, about five women and five men to a singles wave. */
import assert from "node:assert/strict";
import { askedWave, capacityOf, keepAsks, oldEnough, parseBirthday, planWaves, racerProblem, wavesFor, type Racer } from "./raceday2";

const people = (spec: string) => spec.split("").map((g, i) => ({ id: `e${i}`, gender: g, createdAt: i }));
const tally = (plan: Map<string, number>, list: { id: string; gender: string }[]) => {
  const t: Record<number, { F: number; M: number; all: number }> = {};
  for (const e of list) {
    const n = plan.get(e.id);
    if (n === undefined) continue;
    t[n] ??= { F: 0, M: 0, all: 0 };
    t[n].all++;
    if (e.gender === "F" || e.gender === "M") t[n][e.gender]++;
  }
  return Object.values(t);
};

/* A field that fits in one wave runs one wave. */
{
  const list = people("FFFMMMM");
  const plan = planWaves("single", list);
  assert.equal(plan.size, 7);
  assert.equal(new Set(plan.values()).size, 1);
}

/* Twenty singles: two waves of five women and five men. */
{
  const list = people("FMFMMMFMFFMMFMFFFMMF");
  const t = tally(planWaves("single", list), list);
  assert.equal(t.length, 2);
  for (const w of t) assert.deepEqual(w, { F: 5, M: 5, all: 10 });
}

/* Never more than a wave holds; the overflow is left out. */
{
  const list = people("F".repeat(capacityOf("single") + 3));
  const plan = planWaves("single", list);
  assert.equal(plan.size, capacityOf("single"));
  for (const w of tally(plan, list)) assert.ok(w.all <= capacityOf("single") / wavesFor("single").length);
}

/* Doubles fill evenly, gender aside. */
{
  const list = people("MFMFMFMFMFMF");
  assert.deepEqual(tally(planWaves("double", list), list).map((w) => w.all), [6, 6]);
}

/* Eighteen by the night, January 30, 2027 (owner, 2026-12-10). */
assert.equal(oldEnough("2009-01-30"), true);
assert.equal(oldEnough("2009-01-31"), false);
assert.equal(oldEnough("1990-06-01"), true);
assert.equal(parseBirthday("2010-02-30"), null);
const racer: Racer = { name: "Alex Rivera", email: "alex@example.com", birthday: "2010-05-02", gender: "F", shirt: "S" };
assert.equal(racerProblem(racer, "partner"), "Your partner must be 18 by race day.");
assert.equal(racerProblem({ ...racer, birthday: "" }, "partner"), "Add your partner's birthday.");
assert.equal(racerProblem({ ...racer, birthday: "1996-05-02" }, "partner"), null);

console.log("raceday2: wave planning and ages ok");

/* A racer's ask holds through the plan, by a swap within the gender. */
{
  const list = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, gender: i % 2 ? "M" : "F", createdAt: i, note: i === 0 ? "Asked: wave 3 · off work at 6:30" : "" }));
  const plan = planWaves("single", list);
  const kept = keepAsks(plan, list);
  assert.equal(kept.get("r0"), 3);
  const per = (m: Map<string, number>) => [...m.values()].sort().join(",");
  assert.equal(per(kept), per(plan));
  assert.equal(askedWave("asked: wave 3"), 3);
  assert.equal(askedWave("wants wave 3"), null);
}
