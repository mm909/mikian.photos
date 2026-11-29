/* The Row Crawler (src/crawler/), checked with no phone: `npx tsx scripts/crawler-check.ts` in
 * mobile/. Rows whole dives through the pure rules a thirtieth of a second at a time, a stroke
 * every 60/spm s at a steady pace, and prints how far each got. The bar (prototype v3, owner
 * 2026-11-28): a 5K held on target clears the dive at about 4,700–4,850 m with half her health
 * or more left on each floor; one second slower never throws; bomb pace clears sooner. The
 * skills come a floor at a time (tune.ts UNLOCKS, owner 2026-11-29): the last table counts each
 * floor's casts in a mixed dive and flags any skill cast before its floor teaches it.
 *
 *   npx tsx scripts/crawler-check.ts            the table
 *   npx tsx scripts/crawler-check.ts --wobble   ±1.5 s of noise on every stroke */
import { createCrawler, fmtPace, type CrawlerCfg } from "../src/crawler/game";
import { mulberry } from "../src/crawler/rng";
import { SKILLS, SKILL_NAME, PATTERN_OF, known, type Diff, type Skill } from "../src/crawler/tune";

const wobble = process.argv.includes("--wobble");

function dive(cfg: CrawlerCfg, off: number, seed: number, spm = cfg.spmT, rest = false, mixed = false) {
  const c = createCrawler(cfg, seed);
  const wr = mulberry(seed ^ 0x5bd1e995);
  const tg = c.target();
  const pace = tg + off;
  const dt = 1 / 30;
  let acc = 0,
    t = 0,
    n = 0;
  /* the casts on each floor, to check a skill never goes before its floor teaches it */
  const byFloor: Record<Skill, number>[] = [];
  let seen = { ...c.G.casts };
  while (c.G.mode !== "over" && c.G.mode !== "win" && n < 500000) {
    /* A rest plan: 4 minutes on, 1 off; the monitor's meters stand still in the rest. */
    const resting = rest && t % 300 >= 240;
    c.step(dt, { dm: resting ? 0 : (500 / pace) * dt, rest: resting, ended: false });
    t += dt;
    if (!resting) {
      acc += dt;
      const per = 60 / spm;
      while (acc >= per) {
        acc -= per;
        /* mixed: every stroke at target or at bomb pace, at random, so all eight skills come up */
        const p = mixed ? (wr() < 0.5 ? tg : tg - 2) : pace;
        c.stroke(wobble ? Math.max(90, p + (wr() * 2 - 1) * 1.5) : p);
      }
    }
    const f = c.G.fi;
    byFloor[f] ??= Object.fromEntries(SKILLS.map((k) => [k, 0])) as Record<Skill, number>;
    for (const k of SKILLS) if (c.G.casts[k] !== seen[k]) byFloor[f][k] += c.G.casts[k] - seen[k];
    seen = { ...c.G.casts };
    n++;
  }
  const G = c.G;
  const at = G.rooms[Math.min(G.idx, G.rooms.length - 1)];
  return {
    win: G.mode === "win",
    meters: Math.round(G.meters),
    reached: G.mode === "win" ? "clear" : `F${at.floor + 1} R${at.k + 1}`,
    ko: G.koN,
    minHp: Math.round(G.minHp),
    floorEnd: G.floorEnd.slice(),
    stars: G.stars,
    bombs: G.bombs,
    fails: G.fails,
    minutes: +(t / 60).toFixed(1),
    casts: G.casts,
    byFloor,
  };
}

const pad = (s: string | number, n: number) => String(s).padEnd(n);
const SEEDS = [12345, 777, 4242];
const rowsOut: string[] = [];
rowsOut.push([pad("median", 7), pad("level", 7), pad("spmT", 5), pad("pace", 13), pad("seed", 6), pad("result", 7), pad("meters", 7), pad("reached", 8), pad("KO", 3), pad("minHP", 6), pad("floor end HP", 22), pad("throws", 6), pad("bombs", 6), "min"].join(" "));
const cases: { median: number; diff: Diff; spmT: number; label: string; off: number; spm?: number; rest?: boolean; mixed?: boolean }[] = [];
for (const median of [120, 105, 150])
  for (const [label, off] of [
    ["target", 0],
    ["+0.9 s", 0.9],
    ["+1 s", 1],
    ["bomb (−2 s)", -2],
  ] as [string, number][])
    cases.push({ median, diff: "medium", spmT: 24, label, off });
cases.push({ median: 120, diff: "medium", spmT: 30, label: "target", off: 0, spm: 30 });
cases.push({ median: 120, diff: "hard", spmT: 24, label: "target", off: 0 });
cases.push({ median: 120, diff: "easy", spmT: 24, label: "target", off: 0 });
cases.push({ median: 120, diff: "medium", spmT: 24, label: "target+rests", off: 0, rest: true });
cases.push({ median: 120, diff: "medium", spmT: 24, label: "mixed N/F", off: 0, mixed: true });
for (const k of cases)
  for (const seed of SEEDS) {
    const cfg: CrawlerCfg = { median: k.median, diff: k.diff, spmT: k.spmT, distance: 5000 };
    const c0 = createCrawler(cfg, seed);
    const r = dive(cfg, k.off, seed, k.spm ?? k.spmT, !!k.rest, !!k.mixed);
    rowsOut.push(
      [
        pad(fmtPace(k.median), 7),
        pad(k.diff, 7),
        pad(k.spmT, 5),
        pad(`${k.label} ${fmtPace(c0.target() + k.off)}`, 13),
        pad(seed, 6),
        pad(r.win ? "CLEAR" : "short", 7),
        pad(r.meters, 7),
        pad(r.reached, 8),
        pad(r.ko, 3),
        pad(r.minHp, 6),
        pad(r.floorEnd.join(","), 22),
        pad(r.stars, 6),
        pad(r.bombs, 6),
        r.minutes,
      ].join(" "),
    );
  }
console.log(rowsOut.join("\n"));
/* A 2K and a 1K: the dive scales its halls and HP to the piece. */
for (const distance of [2000, 1000]) {
  const cfg: CrawlerCfg = { median: 120, diff: "medium", spmT: 24, distance };
  const r = dive(cfg, 0, 12345);
  console.log(`${distance} m at target: ${r.win ? "CLEAR" : "short"} at ${r.meters} m, reached ${r.reached}, KO ${r.ko}, min HP ${r.minHp}`);
}
/* The eight skills: each pattern of the three strokes (N at target, F at bomb pace), cast in a mixed dive. */
{
  const r = dive({ median: 120, diff: "medium", spmT: 24, distance: 5000 }, 0, 12345, 24, false, true);
  console.log("\nskills cast in a mixed dive (" + (r.win ? "CLEAR" : "short") + " at " + r.meters + " m):");
  for (const k of SKILLS) console.log(`  ${PATTERN_OF[k]}  ${SKILL_NAME[k].padEnd(12)} ${r.casts[k]}`);
  /* THE SKILLS COME A FLOOR AT A TIME (tune.ts UNLOCKS): floor 1 the shuriken and the bomb, each
   * floor after two more; a pattern not yet learned casts the shuriken. */
  console.log("\nby floor (" + SKILLS.map((k) => PATTERN_OF[k]).join(" ") + "):");
  r.byFloor.forEach((b, f) => {
    const bad = SKILLS.filter((k) => b[k] > 0 && !known(f).includes(k));
    console.log(`  F${f + 1}  ${SKILLS.map((k) => String(b[k]).padStart(3)).join(" ")}   knows ${known(f).length}${bad.length ? "   CAST BEFORE ITS FLOOR: " + bad.join(", ") : ""}`);
  });
}
