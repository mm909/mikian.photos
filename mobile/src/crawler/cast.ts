import { T } from "./tune";

/* TWO-SLOT CASTING (mobile/BUG-JUICE.md section 4; owner, 2026-11-30, his "2 action point"
 * question: "If it takes me two turns to cast, how does that change the balance?"; "What if I do a
 * neutral, then a heavy?"; "I need to be in danger a little more"). Behind the switch on Settings →
 * Game tuning, "Casting: One pull / Two pulls" (tuning.ts `casting`); one pull is the default and
 * plays exactly as before (tune.ts actOf, game.ts stroke).
 *
 * A spell is two pulls read together. Each pull is N (slower than the light band), L (the light
 * band) or H (the heavy band), so two slots make 3 × 3 = 9 spells. The HUD's two slots fill left to
 * right; the second pull casts and both clear. A lone L is a jab at half a strike, thrown at once
 * on the first pull, so going faster is never punished: every L does something on the pull it is
 * rowed, and an L-first spell pays the rest on the second pull. The spells are taught one a room,
 * in the doc's order (TEACH). Pure: no game state, so scripts/cast-check.ts checks it with no phone. */

export type Pull = "N" | "L" | "H";
export type Spell = "strike" | "heavy" | "shield" | "dash" | "heal" | "frost" | "mark" | "bomb" | "rest";
type Pair = `${Pull}${Pull}`;

/* The doc's table: first, then second. */
export const SPELL: Record<Pair, Spell> = {
  LL: "strike", // a plain hit: just row
  LH: "heavy", // a big hit: build, then commit
  HH: "shield", // block the next big blow: two hard pulls to be safe
  HL: "dash", // dodge out of a hit: hard then ease
  NL: "heal", // a little health: rest, then a light pull
  NH: "frost", // the enemy's charge goes back a dot: rest, then a hard pull
  LN: "mark", // the next hit does double: a light pull, then a breath
  HN: "bomb", // a slow, big area hit: the hard pull spent, then the breath
  NN: "rest", // two easy pulls is resting: no spell
};
export const SPELL_NAME: Record<Spell, string> = {
  strike: "Strike",
  heavy: "Heavy strike",
  shield: "Shield",
  dash: "Dash",
  heal: "Heal",
  frost: "Frost",
  mark: "Mark",
  bomb: "Bomb",
  rest: "Rest",
};
/* WHAT EACH ONE DOES, SAID WHEN IT IS TAUGHT (owner, 2026-12-01: "I need to know like what each one
 * of these spells are doing, and when to use them"). Short enough to read from the seat. */
export const SPELL_DOES: Record<Spell, string> = {
  strike: "A hit",
  heavy: "A big hit",
  shield: "Blocks every blow for 2 pulls",
  dash: "Dodge the next blow and hit back",
  heal: "+10 health",
  frost: "Their next move is lost",
  mark: "Your next hit does double",
  bomb: "Hits every enemy",
  rest: "Nothing",
};
/* The two pulls a spell takes, as the player reads them: "L L". */
export const pullsOf = (s: Spell): string => {
  const k = (Object.keys(SPELL) as Pair[]).find((p) => SPELL[p] === s) ?? "NN";
  return `${k[0]} ${k[1]}`;
};

/* ONE SPELL A ROOM ("How do we introduce them?" One spell a room, each taught by the room's
 * problem): room 1 the strike (rats: just row), room 2 the shield (the first slam), room 3 the heal
 * (after the slam, when you're hurt), room 4 the heavy strike (a mob with a lot of health), then
 * the dash and the frost (the doc gives both to the boss; one a room here), then the mark and the
 * bomb. Rest needs no teaching. A knockout starts the run over, and the spells with it. */
export const TEACH: Spell[] = ["strike", "shield", "heal", "heavy", "dash", "frost", "mark", "bomb"];
/* What is known in the dive's room `room` (0 = the first): rest, and the spells taught so far. */
export const knownAt = (room: number): Spell[] => ["rest", ...TEACH.slice(0, Math.min(TEACH.length, Math.max(1, Math.floor(room) + 1)))];
/* The spell room `room` teaches, if any. */
export const taughtAt = (room: number): Spell | null => (room >= 0 && room < TEACH.length ? TEACH[room] : null);

/* THE NUMBERS. Damage in throws (a shuriken is a third of one, tune.ts T.skill.star), health in HP.
 * "Every spell costs two pulls, so spells hit roughly twice as hard as today's one-pull shuriken":
 * a strike is the jab on its first pull and as much again on its second. Checked by
 * scripts/cast-check.ts: at a third of a throw each (a strike two shuriken, the doc's "twice") a
 * rower who shields the slams and heals when hurt never clears a 5K, the pulls spent on the kit
 * cost too much; at half a throw each (a strike three shuriken) that rower clears at about 4,600 m
 * with no knockout (one pull clears at about 4,800 m), and one who only rows light is knocked out
 * on floors 2 and 3. */
export const CAST = {
  jab: 0.5, // a lone L, and the first pull of every L-first spell: half a strike
  strike: 0.5, // L L's second pull (with the jab: a throw)
  heavy: 1.5, // L H's second pull (with the jab: two throws)
  bomb: 1, // H N on the weakest, and half of it on every other mob (tune.ts T.skill.bomb.splash)
  heal: 10, // N L, HP
  frost: 1, // N H: dots the acting enemy's charge goes back, and it loses that pull's turn
  mark: 2, // L N: the next hit ×
  /* H L: THE DASH HITS BACK (owner, 2026-12-01: "Why would I use the shield ever instead of the
   * dash? Or why would I use the dash instead of the shield?"). The shield covers every blow for
   * its two pulls and then it is gone: for a flurry, or a slam that is coming now. The dash waits
   * for the one next blow however long that takes, rolls out of it and strikes back for a throw:
   * for a single big blow you can see coming, cast early. */
  dash: 1,
};

/* A pull, read by its pace in whole seconds against the target, the way tune.ts actOf reads it:
 * where the bands overlap, heavy wins. Not gated by the floor: what is known is read in readPull. */
export function pullOf(pace: number, target: number): Pull {
  const off = Math.floor(pace + 1e-9) - target;
  const inB = (b: { slow: number; fast: number }) => off <= b.slow && off >= b.fast;
  if (inB(T.band.heavy)) return "H";
  return inB(T.band.light) ? "L" : "N";
}

/* A HARD PULL IS NEVER WORSE THAN A LIGHT ONE: an H that no known spell takes in its slot is read
 * as an L (before the shield is taught a heavy pull is a light one, as tune.ts actOf has it). */
export function readPull(raw: Pull, first: Pull | null, known: readonly Spell[]): Pull {
  if (raw !== "H") return raw;
  const fits = first == null ? (["L", "H", "N"] as Pull[]).some((s) => known.includes(SPELL[`H${s}`])) : known.includes(SPELL[`${first}H`]);
  return fits ? "H" : "L";
}

/* What a pull does to the slots.
 *   slots  what the slots hold after it (none once a pair is read);
 *   jab    a lone L's jab goes now: the first pull an L, or a second L whose pair isn't taught yet;
 *   spell  the pair cast (rest included), or null;
 *   pair   the two pulls read, for the HUD's moment before the slots clear. */
export type Cast = { slots: Pull[]; jab: boolean; spell: Spell | null; pair: [Pull, Pull] | null };
export function pushPull(slots: readonly Pull[], raw: Pull, known: readonly Spell[]): Cast {
  if (!slots.length) {
    const p = readPull(raw, null, known);
    return { slots: [p], jab: p === "L", spell: null, pair: null };
  }
  const a = slots[0];
  const b = readPull(raw, a, known);
  const s = SPELL[`${a}${b}`];
  if (known.includes(s)) return { slots: [], jab: false, spell: s, pair: [a, b] };
  /* a pair not taught yet: nothing but a lone L's jab */
  return { slots: [], jab: b === "L", spell: null, pair: [a, b] };
}
