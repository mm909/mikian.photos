/* The Row Crawler (src/crawler/), checked with no phone: `npx tsx scripts/crawler-check.ts` in
 * mobile/. Rows whole dives through the pure rules a thirtieth of a second at a time, a pull every
 * 60/spm s, and prints how far each got.
 *
 * ONE PULL, ONE ACTION (owner, 2026-11-29; tune.ts actOf): a light pull (the light band)
 * throws a shuriken, a heavy one (the heavy band's slow end here) raises the shield once the first boss is down. The acting
 * enemy (the boss; from floor 2 the room's big mob) charges a jab or a slam on her pulls. The
 * policies below: every pull at target; at target but the shield on the pull before a slam lands
 * ("smart"); the shield blind every 4th pull; one second slow (never throws). Since 2026-11-30
 * a heavy pull casts its room's skill (tune.ts HEAVY_ROTATION): "shields" counts the shields,
 * "heavy" every heavy cast; the policies pull heavy at the same moments whatever the room gives.
 *
 *   npx tsx scripts/crawler-check.ts            the table
 *   npx tsx scripts/crawler-check.ts --wobble   ±1.5 s of noise on every pull */
import { createCrawler, fmtPace, type CrawlerCfg } from "../src/crawler/game";
import { mulberry } from "../src/crawler/rng";
import { T, type Diff } from "../src/crawler/tune";

const wobble = process.argv.includes("--wobble");
type Policy = "target" | "smart" | "blind" | "slow";

function dive(cfg: CrawlerCfg, policy: Policy, seed: number, spm = cfg.spmT, rest = false) {
  const c = createCrawler(cfg, seed);
  const wr = mulberry(seed ^ 0x5bd1e995);
  const tg = c.target();
  const dt = 1 / 30;
  let acc = 0,
    t = 0,
    n = 0,
    pulls = 0,
    shields = 0;
  let koFloor = -1;
  /* the dive is cleared when the last boss falls: the victory lap (game.ts) is not counted */
  while (c.G.mode !== "over" && c.G.mode !== "win" && c.G.mode !== "lap" && n < 500000) {
    const resting = rest && t % 300 >= 240;
    const pace = policy === "slow" ? tg + 1 : tg;
    const fi0 = c.G.fi;
    c.step(dt, { dm: resting ? 0 : (500 / pace) * dt, rest: resting, ended: false });
    if (c.G.mode === "ko" && koFloor < 0) koFloor = fi0;
    t += dt;
    if (!resting) {
      acc += dt;
      const per = 60 / spm;
      while (acc >= per) {
        acc -= per;
        let p = pace;
        const f = c.G.foe;
        if (policy === "smart" && c.fighting() && f && f.intent && f.intent.kind === "slam" && f.intent.ch === f.intent.need - 1 && c.G.ward === 0) p = tg + T.band.heavy.slow;
        if (policy === "blind" && c.fighting() && pulls % 4 === 3) p = tg + T.band.heavy.slow;
        if (p < tg) shields++;
        pulls++;
        c.stroke(wobble ? Math.max(90, p + (wr() * 2 - 1) * 1.5) : p);
      }
    }
    n++;
  }
  const G = c.G;
  const at = G.rooms[Math.min(G.idx, G.rooms.length - 1)];
  return {
    win: G.mode === "win" || G.mode === "lap",
    meters: Math.round(G.meters),
    reached: G.mode === "win" || G.mode === "lap" ? "clear" : `F${at.floor + 1} R${at.k + 1}`,
    lastMin: Math.round(G.floorMin[T.floors - 1] ?? -1),
    ko: G.koN,
    koFloor,
    minHp: Math.round(G.minHp),
    floorEnd: G.floorEnd.slice(),
    stars: G.casts.star,
    wards: G.casts.ward,
    /* every heavy pull's cast: the room's skill since 2026-11-30 (tune.ts HEAVY_ROTATION) */
    heavy: (Object.keys(G.casts) as (keyof typeof G.casts)[]).reduce((s, k) => s + (k === "star" ? 0 : G.casts[k]), 0),
    blocks: G.blocks,
    minutes: +(t / 60).toFixed(1),
    shields,
  };
}

const pad = (s: string | number, n: number) => String(s).padEnd(n);
const SEEDS = [12345, 777, 4242];
const out: string[] = [];
out.push([pad("median", 7), pad("level", 7), pad("spmT", 5), pad("policy", 16), pad("seed", 6), pad("result", 7), pad("meters", 7), pad("reached", 8), pad("KO", 3), pad("1st KO", 7), pad("minHP", 6), pad("floor end HP", 22), pad("F5 min", 7), pad("stars", 6), pad("shields", 8), pad("heavy", 6), pad("blocks", 7), "min"].join(" "));
const cases: { median: number; diff: Diff; spmT: number; policy: Policy; spm?: number; rest?: boolean }[] = [];
for (const median of [120, 105, 150]) for (const policy of ["target", "smart", "blind", "slow"] as Policy[]) cases.push({ median, diff: "medium", spmT: 24, policy });
cases.push({ median: 120, diff: "medium", spmT: 30, policy: "smart", spm: 30 });
cases.push({ median: 120, diff: "medium", spmT: 24, policy: "smart", rest: true });
for (const k of cases)
  for (const seed of SEEDS) {
    const cfg: CrawlerCfg = { median: k.median, diff: k.diff, spmT: k.spmT, distance: 5000 };
    const c0 = createCrawler(cfg, seed);
    const r = dive(cfg, k.policy, seed, k.spm ?? k.spmT, !!k.rest);
    out.push(
      [
        pad(fmtPace(k.median), 7),
        pad(k.diff, 7),
        pad(k.spmT, 5),
        pad(`${k.policy}${k.rest ? "+rests" : ""} ${fmtPace(c0.target() + (k.policy === "slow" ? 1 : 0))}`, 16),
        pad(seed, 6),
        pad(r.win ? "CLEAR" : "short", 7),
        pad(r.meters, 7),
        pad(r.reached, 8),
        pad(r.ko, 3),
        pad(r.koFloor >= 0 ? `F${r.koFloor + 1}` : "-", 7),
        pad(r.minHp, 6),
        pad(r.floorEnd.join(","), 22),
        pad(r.lastMin, 7),
        pad(r.stars, 6),
        pad(r.wards, 8),
        pad(r.heavy, 6),
        pad(r.blocks, 7),
        r.minutes,
      ].join(" "),
    );
  }
console.log(out.join("\n"));
for (const distance of [2000, 1000]) {
  const cfg: CrawlerCfg = { median: 120, diff: "medium", spmT: 24, distance };
  const r = dive(cfg, "smart", 12345);
  console.log(`${distance} m, smart: ${r.win ? "CLEAR" : "short"} at ${r.meters} m, reached ${r.reached}, KO ${r.ko}, min HP ${r.minHp}`);
}
