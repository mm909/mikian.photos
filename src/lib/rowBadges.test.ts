/* The milestones, checked by hand: npx tsx src/lib/rowBadges.test.ts
 * (plain asserts, exit 1 on the first miss). What the file promises since
 * 2026-12-09 (owner: "have a single medal per stat"): the first row is the
 * rows milestone's first tier, a first 5K the 5K's, one streak and no week
 * streak, perfect attendance one a month, a distance carries the rower's
 * fastest, and a row's achievements still name the firsts it made. */
import assert from "node:assert/strict";
import { badgesOf, type BadgeRow } from "./rowBadges";
import { achievementsOf } from "./rowAchievements";

const NOW = Date.UTC(2026, 11, 9, 20); // 2026-12-09, midday Pacific
let id = 0;
const row = (day: string, meters: number, seconds: number): BadgeRow => ({ id: `r${++id}`, day, meters, seconds });

/* Every day of November 2026, a 5K each; the last at 21:12, the rest 24:00. */
const rows: BadgeRow[] = [];
for (let d = 1; d <= 30; d++) rows.push(row(`2026-11-${String(d).padStart(2, "0")}`, 5000, d === 30 ? 1272 : 1440));
const all = badgesOf({ rows, nowMs: NOW });
const by = (k: string) => all.find((b) => b.key === k);

// The rows milestone: first row, 10, 25, 50, 100, 250, 500.
const rowsRungs = all.filter((b) => b.ladder === "rows").sort((a, b) => a.tier - b.tier);
assert.deepEqual(rowsRungs.map((b) => b.key), ["first-row", "rows-10", "rows-25", "rows-50", "rows-100", "rows-250", "rows-500"]);
assert.ok(rowsRungs.every((b) => b.tiers === 7 && b.family === "rows"));
assert.equal(by("first-row")?.earned, "2026-11-01");
assert.equal(by("rows-25")?.earned, "2026-11-25");

// The 5K milestone: the first 5K, then the four pace rungs; the best on every rung.
const fiveK = all.filter((b) => b.ladder === "time-5k").sort((a, b) => a.tier - b.tier);
assert.deepEqual(fiveK.map((b) => b.key), ["first-5k", "time-5k-150", "time-5k-140", "time-5k-130", "time-5k-120"]);
assert.ok(fiveK.every((b) => b.family === "performance" && b.tiers === 5 && b.best === 1272));
assert.equal(by("first-5k")?.earned, "2026-11-01");
assert.equal(by("time-5k-150")?.earned, "2026-11-01"); // 24:00 is under 25:00
assert.equal(by("time-5k-130")?.earned, "2026-11-30"); // 21:12 is under 21:40
assert.equal(by("time-5k-120")?.earned, null);
// No 10K rowed: the 10K milestone has no best.
assert.equal(by("first-10k")?.earned, null);
assert.equal(by("first-10k")?.best, undefined);

// One streak, in days; no week streak.
assert.equal(all.filter((b) => b.key.startsWith("weeks-")).length, 0);
assert.equal(by("streak-30")?.earned, "2026-11-30");
assert.ok(!all.some((b) => b.family === "firsts"));

// Perfect attendance, a month each since September 2026.
assert.equal(by("attendance-2026-11")?.earned, "2026-11-30");
assert.equal(by("attendance-2026-11")?.name, "Perfect November");
assert.equal(by("attendance-2026-10")?.earned, null);
assert.deepEqual(all.filter((b) => b.key.startsWith("attendance-")).map((b) => b.month), ["2026-09", "2026-10", "2026-11", "2026-12"]);
assert.equal(by("attendance")?.key, undefined);

// Every key once.
assert.equal(new Set(all.map((b) => b.key)).size, all.length);

// A row's achievements: the first 5K is still named on the row that made it; a pace rung is not (it is the row's "under").
const first = achievementsOf(rows, rows[0].id, { telemetryEntryIds: new Set(), raceDay: null }).map((a) => a.key);
assert.ok(first.includes("milestone-first-5k"), first.join(","));
assert.ok(first.includes("milestone-first-row"), first.join(","));
assert.ok(!first.some((k) => k.startsWith("milestone-time-")), first.join(","));

console.log(`rowBadges: ${all.length} badges, all checks pass`);
