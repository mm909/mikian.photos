/* Two-slot casting (src/crawler/cast.ts), checked with no phone: `npx tsx scripts/cast-check.ts`
 * in mobile/ (or `npm run check:cast`). The pure rules first (the nine spells, a lone L's jab, the
 * hard pull read as a light one, a spell a room), then whole dives through the game with the
 * switch on (owner, 2026-11-30, mobile/BUG-JUICE.md section 4), and one pull left as it was. */
import { CAST, SPELL, TEACH, knownAt, pullOf, pushPull, readPull, taughtAt, type Pull, type Spell } from "../src/crawler/cast";
import { createCrawler, type CrawlerCfg } from "../src/crawler/game";
import { T, paceFor } from "../src/crawler/tune";

let bad = 0;
function ok(name: string, cond: boolean, got?: unknown) {
  if (cond) console.log(`  ok  ${name}`);
  else {
    bad++;
    console.log(`  BAD ${name}`, got === undefined ? "" : JSON.stringify(got));
  }
}

console.log("The table");
ok("nine pairs", Object.keys(SPELL).length === 9);
ok("nine spells, rest one of them", new Set(Object.values(SPELL)).size === 9 && Object.values(SPELL).includes("rest"));
ok("L L strike, L H heavy, H H shield, H L dash", SPELL.LL === "strike" && SPELL.LH === "heavy" && SPELL.HH === "shield" && SPELL.HL === "dash");
ok("N L heal, N H frost, L N mark, H N bomb, N N rest", SPELL.NL === "heal" && SPELL.NH === "frost" && SPELL.LN === "mark" && SPELL.HN === "bomb" && SPELL.NN === "rest");

console.log("A spell a room, in the doc's order");
ok("the order", TEACH.join(",") === "strike,shield,heal,heavy,dash,frost,mark,bomb", TEACH);
ok("room 1 knows the strike only", knownAt(0).join(",") === "rest,strike", knownAt(0));
ok("room 2 adds the shield", knownAt(1).join(",") === "rest,strike,shield", knownAt(1));
ok("room 3 adds the heal", knownAt(2).includes("heal") && !knownAt(2).includes("heavy"));
ok("room 8 on knows all eight", knownAt(7).length === 9 && knownAt(30).length === 9);
ok("each room teaches one, then none", TEACH.every((s, i) => taughtAt(i) === s) && taughtAt(8) === null);

console.log("Reading a pull");
const tg = 120;
ok("on target is L", pullOf(tg, tg) === "L");
ok("2:00.9 is L (whole seconds)", pullOf(tg + 0.9, tg) === "L");
ok("a second slow is N", pullOf(tg + 1, tg) === "N");
ok("three under is H", pullOf(tg + T.band.heavy.slow, tg) === "H");
ok("the Playtest's presses read as their pulls", pullOf(paceFor("none", tg), tg) === "N" && pullOf(paceFor("star", tg), tg) === "L" && pullOf(paceFor("ward", tg), tg) === "H");
ok("an H no known spell takes is an L (room 1)", readPull("H", null, knownAt(0)) === "L");
ok("an H first is an H once the shield is known", readPull("H", null, knownAt(1)) === "H");
ok("L then H before the heavy strike is known: an L", readPull("H", "L", knownAt(2)) === "L");
ok("L then H once it is known: an H", readPull("H", "L", knownAt(3)) === "H");
ok("N and L are never changed", readPull("N", null, []) === "N" && readPull("L", "H", []) === "L");

console.log("Two slots, left to right");
const all = knownAt(99);
const play = (pulls: Pull[], known: Spell[] = all) => {
  let slots: Pull[] = [];
  const out: ReturnType<typeof pushPull>[] = [];
  for (const p of pulls) {
    const r = pushPull(slots, p, known);
    slots = r.slots;
    out.push(r);
  }
  return out;
};
{
  const [a, b] = play(["L", "L"]);
  ok("the first pull fills the left slot", a.slots.join("") === "L" && a.spell === null);
  ok("a lone L jabs on the pull it is rowed", a.jab);
  ok("the second casts and both clear", b.slots.length === 0 && b.spell === "strike" && b.pair?.join("") === "LL");
  ok("the second L of a strike is the strike, not another jab", !b.jab);
}
for (const k of Object.keys(SPELL) as (keyof typeof SPELL)[]) {
  const [, b] = play([k[0] as Pull, k[1] as Pull]);
  ok(`${k[0]} ${k[1]} casts ${SPELL[k]}`, b.spell === SPELL[k], b);
}
ok("N first and H first do not jab", !play(["N"])[0].jab && !play(["H"])[0].jab);
ok("four pulls are two spells", play(["H", "H", "N", "L"]).map((r) => r.spell).join(",") === ",shield,,heal");
{
  const r = play(["N", "L"], knownAt(0));
  ok("an untaught pair with an L in it is a lone L's jab", r[1].spell === null && r[1].jab, r[1]);
  const r2 = play(["L", "N"], knownAt(0));
  ok("an untaught pair with no second L: nothing, slots clear", r2[1].spell === null && !r2[1].jab && r2[1].slots.length === 0, r2[1]);
  const r3 = play(["H", "H"], knownAt(0));
  ok("room 1, hard pulls are a strike (never worse than light)", r3[0].jab && r3[1].spell === "strike", r3);
}

console.log("Going faster is never punished");
{
  /* every pull light vs every pull heavy, room 1: the same damage */
  const dmg = (rs: ReturnType<typeof pushPull>[]) => rs.reduce((s, r) => s + (r.jab ? CAST.jab : 0) + (r.spell === "strike" ? CAST.strike : r.spell === "heavy" ? CAST.heavy : 0), 0);
  ok("room 1: all H does what all L does", Math.abs(dmg(play(["H", "H", "H", "H"], knownAt(0))) - dmg(play(["L", "L", "L", "L"], knownAt(0)))) < 1e-9);
  ok("a strike hits harder than two one-pull shuriken", CAST.jab + CAST.strike >= 2 * T.skill.star.hit - 1e-9);
  ok("a heavy strike hits harder than a strike", CAST.jab + CAST.heavy > CAST.jab + CAST.strike);
  ok("a lone jab is half a strike", Math.abs(CAST.jab - (CAST.jab + CAST.strike) / 2) < 1e-9);
}

/* ---------- whole dives ---------- */
type Policy = "light" | "smart";
function dive(casting: 1 | 2, policy: Policy, seed: number, rest = false) {
  T.casting = casting;
  const cfg: CrawlerCfg = { median: 120, diff: "medium", spmT: 24, distance: 5000 };
  const c = createCrawler(cfg, seed);
  const tgt = c.target();
  const dt = 1 / 30;
  let acc = 0,
    t = 0,
    n = 0,
    nan = false,
    two = 0;
  const koAt: string[] = [];
  while (c.G.mode !== "over" && c.G.mode !== "win" && c.G.mode !== "lap" && n < 400000) {
    const resting = rest && t % 300 >= 270;
    c.step(dt, { dm: resting ? 0 : (500 / tgt) * dt, rest: resting, ended: false });
    t += dt;
    if (!resting) {
      acc += dt;
      while (acc >= 60 / cfg.spmT) {
        acc -= 60 / cfg.spmT;
        let pace = paceFor("star", tgt);
        const f = c.G.foe;
        /* smart: start a shield (H H) so it is up when a slam lands, else L */
        if (policy === "smart" && casting === 2 && c.fighting()) {
          const slots = c.G.two.slots;
          const slamSoon = !!f && !!f.intent && f.intent.kind === "slam" && f.intent.need - f.intent.ch <= 2 && c.G.ward === 0;
          if (c.known().includes("shield") && slamSoon && (slots.length === 0 || slots[0] === "H")) pace = paceFor("ward", tgt);
          /* hurt and not about to be slammed: N L, a heal */
          else if (c.known().includes("heal") && !slamSoon && c.G.hp < 55 && (slots.length === 0 || slots[0] === "N")) pace = slots.length ? paceFor("star", tgt) : paceFor("none", tgt);
        }
        if (policy === "smart" && casting === 1 && c.fighting() && f && f.intent && f.intent.kind === "slam" && f.intent.ch === f.intent.need - 1 && c.G.ward === 0) pace = paceFor("ward", tgt);
        c.stroke(pace);
        two = Math.max(two, c.G.two.slots.length);
      }
    }
    if (c.G.koN > koAt.length) koAt.push(`F${c.G.fi + 1} R${c.floorRooms().k + 1}`);
    if (!Number.isFinite(c.G.hp) || c.G.mobs.some((m) => !Number.isFinite(m.hp) || !Number.isFinite(m.x))) nan = true;
    n++;
  }
  const G = c.G;
  return { win: G.mode === "win" || G.mode === "lap", meters: Math.round(G.meters), ko: G.koN, minHp: Math.round(G.minHp), blocks: G.blocks, spells: G.two.spells, koAt, nan, maxSlots: two, casts: { ...G.casts } };
}

console.log("Whole dives, two pulls");
for (const policy of ["light", "smart"] as Policy[])
  for (const seed of [12345, 777]) {
    const r = dive(2, policy, seed);
    console.log(`    ${policy} ${seed}: ${r.win ? "CLEAR" : "short"} at ${r.meters} m · KO ${r.ko}${r.koAt.length ? ` (${r.koAt.join(", ")})` : ""} · min HP ${r.minHp} · blocked ${r.blocks} · strikes ${r.spells.strike} · shields ${r.spells.shield} · heals ${r.spells.heal}`);
    ok(`two pulls, ${policy} ${seed}: no NaN, never more than one pull held`, !r.nan && r.maxSlots <= 1, r);
    ok(`two pulls, ${policy} ${seed}: rowing light casts strikes`, r.spells.strike > 50, r.spells);
  }
{
  const r = dive(2, "smart", 12345);
  ok("two pulls, smart: the shield is cast and blocks", r.spells.shield > 0 && r.blocks > 0, r);
  ok("two pulls, smart (shield the slams, heal when hurt): clears a 5K, never knocked out", r.win && r.ko === 0, r);
  ok("two pulls, light only: in danger (knocked out at least once)", dive(2, "light", 12345).ko > 0);
  const rr = dive(2, "light", 12345, true);
  ok("two pulls with rests: still runs", !rr.nan, rr);
}
console.log("One pull is as it was");
{
  const a = dive(1, "smart", 12345);
  ok("one pull: no spells cast, slots never used", Object.values(a.spells).every((v) => v === 0) && a.maxSlots === 0, a);
  console.log(`    one pull smart 12345: ${a.win ? "CLEAR" : "short"} at ${a.meters} m · KO ${a.ko} · min HP ${a.minHp} · blocked ${a.blocks}`);
}
T.casting = 1;

console.log(bad ? `\n${bad} BAD` : "\nall ok");
if (bad) process.exit(1);
