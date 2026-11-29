/* The single-player dungeon (src/arcade/pve.ts), checked with no phone:
 * `npx tsx scripts/pve-check.ts` in mobile/. Rows whole pieces through it a
 * tenth of a second at a time at a steady pace with stroke-to-stroke noise
 * and a stroke every 60/28 s (the skills go off on the catch), and prints
 * how far the dungeon got. The bar (owner, 2026-11-28): "you're entering in
 * a 5K dungeon ... if you rowed this 5K how we expect you to, you'll be able
 * to get through all of it"; "if you want to do it in 5 1K increments,
 * that's okay". */
import { DUNGEON_M, createPve, dungeonDone, pacesOf, roomOf, restOf, type BoatLv } from "../src/arcade/pve";
import { prng } from "../src/arcade/rng";

const NONE: BoatLv = { dmg: 0, hull: 0, quick: 0, ease: 0 };

function row(own: number, pace: number, seed: number, meters = 5000, from: { at: number; run: number; hp?: number } = { at: 0, run: 0 }, spm = 28) {
  const rnd = prng(seed);
  const scale = Math.max(0.2, Math.min(1, meters / 5000));
  const INTRO = 125 * scale;
  const KICK = 250 * scale;
  let t = 0;
  let m = 0;
  let noise = 0;
  let strokes = 0;
  let nextStroke = 0;
  let pve: ReturnType<typeof createPve> | null = null;
  const fights: { floor: number; s: number; m: number }[] = [];
  let fightAt = { t: 0, m: 0, floor: 0 };
  let had = false;
  let out = false;
  let clearedAt = 0;
  while (m < meters) {
    noise = 0.8 * noise + 0.6 * (rnd() - 0.5) * 2;
    const p = pace + noise;
    t += 0.1;
    m += (500 / p) * 0.1;
    if (t >= nextStroke) {
      strokes++;
      nextStroke += 60 / spm;
    }
    if (!pve && m >= INTRO) pve = createPve({ t0: t, m0: m, seed, own, boat: NONE, from, scale });
    if (!pve) continue;
    if (!out && m >= meters - KICK) {
      pve.kickOut(t);
      out = true;
    }
    const v = pve.step(t, p, m, strokes);
    if (v.runsDone && !clearedAt) clearedAt = m;
    if (v.monster && !had) fightAt = { t, m, floor: v.monster.floor };
    if (!v.monster && had) fights.push({ floor: fightAt.floor, s: Math.round(t - fightAt.t), m: Math.round(m - fightAt.m) });
    had = !!v.monster;
  }
  const v = pve!.view();
  return { v, fights, t, clearedAt };
}

const own = 118;
const fmt = (p: number) => `${Math.floor(p / 60)}:${String(p % 60).padStart(2, "0")}`;
console.log("paces at own 1:58:", pacesOf(own).map(fmt).join(" "));
const c0 = 1;
console.log("rooms dungeon 1:", Array.from({ length: 10 }, (_, i) => roomOf(i, c0)).join(" "), "rests:", Array.from({ length: 9 }, (_, i) => Math.round(restOf(roomOf(i, c0), 1, i % 5 === 4))).join(" "));
for (const pace of [121, 120, 119, 118, 117, 116]) {
  const r = row(own, pace, 7);
  const v = r.v;
  const done = Math.round(DUNGEON_M * (v.runsDone ? 1 : dungeonDone(v.at, v.left, v.course, v.run)));
  console.log(`pace ${fmt(pace)}: dungeons done ${v.runsDone} · now room ${v.at + 1} of dungeon ${v.run + 1} (${done} m of it) · cleared at ${Math.round(r.clearedAt) || "-"} m · wrecks ${v.wrecks} · hull ${Math.round(v.hull)}/${v.hullMax}`);
}
let ok = true;
/* Rowed as expected: the dungeon is cleared, and not long before the end. */
const steady = row(own, own, 3);
if (!steady.v.runsDone || steady.clearedAt < 4000) {
  ok = false;
  console.log("own pace should clear the dungeon late in the 5K", steady.clearedAt, steady.v.at);
}
const slow = row(own, own + 3, 3);
if (slow.v.runsDone) {
  ok = false;
  console.log("3 s slower should not clear it");
}
/* FIVE 1Ks: each row goes on from where the last stopped. */
let from: { at: number; run: number; hp?: number } = { at: 0, run: 0 };
const steps: string[] = [];
let cleared = false;
for (let k = 0; k < 5; k++) {
  const r = row(own, own, 11 + k, 1000, from);
  steps.push(`room ${r.v.at + 1} hp ${r.v.left.toFixed(2)}`);
  if (r.v.runsDone) cleared = true;
  from = { at: r.v.at, run: r.v.run, hp: r.v.left };
}
console.log("five 1Ks at own pace:", steps.join(" → "), cleared ? "· CLEARED" : "");
if (!cleared && from.at < 8) {
  ok = false;
  console.log("five 1Ks should get through most of the dungeon");
}
/* A slow stroke rate still lets the skills go off. */
const low = row(own, own, 3, 5000, { at: 0, run: 0 }, 18);
if (!low.v.runsDone) console.log("note: at 18 spm the dungeon was not cleared (room", low.v.at + 1, ")");
console.log(ok ? "all ok" : "NOT OK");
