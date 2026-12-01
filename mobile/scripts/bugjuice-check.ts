/* Bug Juice, single player (src/arcade/bugjuice.ts), checked with no phone:
 * `npx tsx scripts/bugjuice-check.ts` in mobile/. First the pull reader against the crawler's
 * bands; then whole 30-minute rows through the pure rules a tenth of a second at a time, a pull
 * every 60/24 s, under a few policies, for each ship tier, printing the haul. The bar
 * (BUG-JUICE.md section 3): "a gnat is 1, a queen is 50, and a good 30-minute row brings home 100
 * to 300. Never hundreds from one bug." Exits 1 when a check fails. */
import { PULLS, TIER, createBugJuice, paceOfPull, pullOf, type Pull, type Tier } from "../src/arcade/bugjuice";

let failed = 0;
const ok = (cond: boolean, what: string) => {
  if (!cond) {
    failed++;
    console.log(`FAIL ${what}`);
  }
};

/* THE PULL READER: each pull's own pace reads as itself, at a few targets. */
for (const target of [100, 120, 135]) {
  for (const p of PULLS) ok(pullOf(paceOfPull(p, target), target) === p, `paceOfPull(${p}, ${target}) reads as ${pullOf(paceOfPull(p, target), target)}`);
  ok(pullOf(target + 6, target) === "neutral", "six seconds slow is neutral");
  ok(pullOf(target, target) === "light", "the target is light");
  ok(pullOf(target - 4, target) === "heavy", "four under is heavy");
  ok(pullOf(target - 9, target) === "plus", "nine under is heavy+");
}

/* No bug is worth hundreds. */
for (const t of [1, 2, 3, 4, 5] as Tier[]) ok(TIER[t].juice <= 50, `${TIER[t].name} juice ${TIER[t].juice} <= 50`);

type Policy = "smart" | "light" | "drift";
function row(policy: Policy, ship: Tier, seed: number, minutes = 30, spm = 24) {
  const g = createBugJuice({ seed, ship, target: 120 });
  const dt = 0.1;
  let next = 0;
  let n = 0;
  while (g.S.t < minutes * 60) {
    if (g.S.t >= next) {
      next += 60 / spm;
      n++;
      let p: Pull = "light";
      if (policy === "drift" && n % 3) p = "neutral";
      else if (policy === "smart" || policy === "drift") {
        const S = g.S;
        const near = S.hunters.some((h) => h.state === "hunt" && Math.hypot(h.x - S.ship.x, h.y - S.ship.y) < 3);
        const on = S.bugs.find((b) => b.id === S.ship.on && Math.hypot(b.x - S.ship.x, b.y - S.ship.y) < 0.75);
        p = near ? "plus" : on && g.canMine(on) ? "heavy" : "light";
      } else {
        /* never reads the field: a heavy every third pull, blind */
        p = n % 3 === 0 ? "heavy" : "light";
      }
      g.pull(p);
    }
    g.step(dt);
  }
  return g.S;
}

console.log("policy  ship  haul  lost  hits  downed  mined g/b/w/m/q");
const hauls: Record<string, number[]> = {};
for (const policy of ["smart", "light", "drift"] as Policy[]) {
  for (const ship of [1, 3, 5] as Tier[]) {
    const S = row(policy, ship, 7 + ship);
    (hauls[`${policy}${ship}`] ??= []).push(S.juice);
    console.log(
      `${policy.padEnd(7)} ${String(ship).padStart(4)}  ${String(S.juice).padStart(4)}  ${String(S.lost).padStart(4)}  ${String(S.hits).padStart(4)}  ${String(S.downed).padStart(6)}  ${[1, 2, 3, 4, 5].map((t) => S.mined[t as Tier]).join("/")}`,
    );
    ok(S.juice >= 0, "juice never below zero");
  }
}
/* The bar: a good row brings home 100 to 300. A tier-1 or tier-3 ship rowed well lands inside it;
 * the top ship (600 juice of upgrades) rowed without a slip, two queens included, may pass 300 a
 * little, never by hundreds. */
for (const ship of [1, 3]) {
  const h = hauls[`smart${ship}`][0];
  ok(h >= 100 && h <= 300, `smart row, ship ${ship}: ${h} in 100..300`);
}
ok(hauls.smart5[0] <= 400, `smart row, ship 5: ${hauls.smart5[0]} <= 400`);
ok(hauls.smart1[0] < hauls.smart5[0], "a better ship brings home more");
ok(hauls.drift1[0] < hauls.smart1[0], "drifting brings home less than rowing well");
/* The same seed, the same row. */
ok(row("smart", 2, 99).juice === row("smart", 2, 99).juice, "a seed repeats");

console.log(failed ? `${failed} failed` : "all good");
process.exit(failed ? 1 : 0);
