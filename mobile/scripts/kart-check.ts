/* The kart race's rules (src/arcade/kart.ts), checked with no phone and no server:
 * `npx tsx scripts/kart-check.ts` in mobile/. */
import { T, paceFor } from "../src/crawler/tune";
import { K, createKart, kartOver, kartPull, kartStep, meOf, metersOf, placeOf, pullOf, type Kart, type Pull } from "../src/arcade/kart";

let failed = 0;
const ok = (what: string, pass: boolean, got?: unknown) => {
  if (!pass) failed++;
  console.log(`${pass ? "ok  " : "FAIL"} ${what}${pass ? "" : ` (got ${JSON.stringify(got)})`}`);
};

/* the reads, against a 2:00 target and the default bands */
ok("a pull at target is LIGHT", pullOf(120.4, 120) === "light", pullOf(120.4, 120));
ok("a pull 5 s slow is NEUTRAL", pullOf(125, 120) === "neutral", pullOf(125, 120));
ok("a pull 4 s under is HEAVY", pullOf(116, 120) === "heavy", pullOf(116, 120));
ok("a pull past the heavy band's fast end is HEAVY+", pullOf(120 + T.band.heavy.fast - 2, 120) === "heavy+");
ok("the crawler's pace for each act reads back as it", pullOf(paceFor("star", 120), 120) === "light" && pullOf(paceFor("ward", 120), 120) === "heavy" && pullOf(paceFor("none", 120), 120) === "neutral");

/* A race of 1K: the rower and four ghosts at the same real pace (4 m/s), pulls every 2.5 s. */
function race(pulls: (i: number, k: Kart) => Pull, dist = 1000): Kart {
  const k = createKart({ dist, me: "me", rivals: ["a", "b", "c", "d"].map((id) => ({ id })) });
  let i = 0;
  for (let t = 0.1; t < 400 && !kartOver(k); t += 0.1) {
    const real: Record<string, number> = {};
    for (const b of k.boats) real[b.id] = Math.min(dist, t * 4);
    if (Math.abs((t % 2.5) - 0) < 0.05) kartPull(k, pulls(i++, k));
    kartStep(k, t, real);
  }
  return k;
}

const gas = race(() => "light");
ok("all light at the ghosts' pace finishes first", placeOf(gas, "me") === 1, placeOf(gas, "me"));
const coast = race(() => "neutral");
ok("all neutral at their pace finishes last", placeOf(coast, "me") === 5, placeOf(coast, "me"));
const me = meOf(coast);
ok("and the game takes no more than its cap", me.off >= -coast.cap - 1e-9, me.off);
ok("the cap is 4% of the course", Math.abs(coast.cap - 40) < 1e-9, coast.cap);
ok("coasting finishes within the cap's seconds of the real line", (me.finish ?? 0) <= 250 + coast.cap / 4 + 0.2, me.finish);

/* items */
const k = createKart({ dist: 1000, me: "me", rivals: [{ id: "a" }] });
const m0 = meOf(k);
kartStep(k, 1, { me: K.boxFirst + 1, a: 0 });
ok("a box row fills the empty slot", m0.item !== null, m0.item);
m0.item = "autopilot";
kartPull(k, "heavy");
ok("HEAVY fires the item", m0.item === null && m0.auto === K.autoPulls, m0);
for (let i = 0; i < 5; i++) kartPull(k, "neutral");
ok("autopilot holds full gas for 5 neutral pulls", m0.v >= 1 && m0.auto === 0, m0);
kartPull(k, "neutral");
ok("and then neutral drains it again", m0.v < 1, m0.v);
m0.item = "boost";
m0.v = 0.5;
kartPull(k, "heavy");
ok("a boost is three light pulls in one", Math.abs(m0.v - (0.5 + 3 * K.light)) < 1e-9, m0.v);
m0.item = "shield";
kartPull(k, "heavy");
ok("a shield goes up", m0.shield);
k.wakes.push({ m: metersOf(k, m0) + 5, by: "a", until: 99, hit: [] });
kartStep(k, 2, { me: K.boxFirst + 20, a: 0 });
ok("and blocks the next hit", !m0.shield && m0.slow === 0, m0);
k.wakes.push({ m: metersOf(k, m0) + 5, by: "a", until: 99, hit: [] });
kartStep(k, 3, { me: K.boxFirst + 40, a: 0 });
ok("an unshielded wake slows you for 2 pulls", m0.slow === K.wakePulls, m0.slow);
const v0 = m0.v;
kartPull(k, "light");
ok("a slowed light pull loses gas", m0.v < v0 && m0.slow === 1, m0);

/* the ghosts fire on their schedule */
const g = race(() => "light");
ok("the ghosts set items off during a race", g.boats.slice(1).some((b) => b.flash > 0 || b.shield), g.boats.slice(1).map((b) => [b.flash, b.shield]));

/* the length */
ok("a 500 is raced as a 1K, a 5K as a 2K", createKart({ dist: 500, me: "m", rivals: [] }).dist === 1000 && createKart({ dist: 5000, me: "m", rivals: [] }).dist === 2000);

console.log(failed ? `\n${failed} failed` : "\nall ok");
process.exit(failed ? 1 : 0);
