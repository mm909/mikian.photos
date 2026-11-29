/* THE ROW CRAWLER'S NUMBERS: every one the owner might want to turn (owner, 2026-11-28, of the
 * prototype .claude/arcade-art/crawler-prototype-v3.html: "I think this is good to go into the
 * app for now ... we can replace [the current game] with this guy"). Checked with no phone by
 * `npx tsx scripts/crawler-check.ts` in mobile/. */

export type MobType = "rat" | "eel" | "crab" | "wisp";
export type Foe = MobType | "boss";

export type Zone = { n: string; boss: string; mobs: MobType[]; hue: number; pat: number; deco: string[] };

/* One zone a floor, in order; a 5K dives the first five. */
export const ZONES: Zone[] = [
  { n: "Boathouse Cellar", boss: "Big Bilge", mobs: ["rat"], hue: 30, pat: 0, deco: ["crate", "web"] },
  { n: "Sump Tunnels", boss: "The Sump Eel", mobs: ["eel", "rat"], hue: 110, pat: 3, deco: ["puddle", "bones"] },
  { n: "Barnacle Grotto", boss: "Barnacle Mother", mobs: ["crab", "eel"], hue: 12, pat: 3, deco: ["puddle", "crystal"] },
  { n: "Fog Locks", boss: "The Lock Keeper", mobs: ["wisp", "crab"], hue: 225, pat: 1, deco: ["web", "bones"] },
  { n: "Drowned Chapel", boss: "The Bell", mobs: ["wisp", "rat"], hue: 175, pat: 4, deco: ["puddle", "candle"] },
  { n: "Ice Cistern", boss: "Rime Crab", mobs: ["eel", "crab"], hue: 200, pat: 4, deco: ["crystal", "puddle"] },
  { n: "Root Cellars", boss: "The Old Root", mobs: ["rat", "wisp"], hue: 40, pat: 2, deco: ["crate", "bones"] },
  { n: "Lamp Market", boss: "The Chandler", mobs: ["wisp", "eel"], hue: 20, pat: 2, deco: ["crate", "candle"] },
  { n: "Salt Mines", boss: "Pillar of Salt", mobs: ["crab", "rat"], hue: 45, pat: 0, deco: ["crystal", "web"] },
  { n: "The Weir", boss: "The Weir Warden", mobs: ["rat", "eel", "crab", "wisp"], hue: 210, pat: 1, deco: ["puddle", "bones"] },
];

export const T = {
  floors: 5, // 5 floors × 3 rooms for a 5K
  diveM: 5000, // the dive the numbers below are tuned for; another distance scales legs and HP by distance / diveM
  legM: 64, // meters of rowing per hallway walk (a long cutscene with the dive report)
  stairM: 40, // boss room → stairs down
  descS: 0.9, // seconds she takes going down the stairs, once she stands on them
  combo: 3, // strokes in a row at target split (or faster) for one throw
  bombBy: 2, // all three at target − 2 s (or faster) and the throw is a bomb
  rooms: [
    [2, 2, 1, 1],
    [2, 2, 1, 1],
    [2, 1, 1, 1, 1],
    [2, 1, 1, 1, 1],
    [2, 2, 1, 1, 1],
  ] as number[][], // the shape of a floor's fight rooms: each mob's HP in throws at a 2:00 · 24 spm target
  /* ROOMS BEFORE THE BOSS, 3 to 5 a floor (owner, 2026-11-28). Fixed per floor, because each floor's
   * picture is painted at build time from its layout. A floor's fight budget (twice the sum of its
   * row above, as when it had two rooms) is shared out over its rooms, times roomFit; a room with a
   * small share brings fewer mobs. */
  roomsBy: [3, 4, 5, 4, 5] as number[],
  roomFit: 0.82,
  boss: 7,
  adds: [1, 1], // boss HP in throws + its two adds
  hpMax: 100,
  hit: { rat: 2, eel: 2, wisp: 2, crab: 3, boss: 4 } as Record<Foe, number>, // damage a landed hit does (at a 2:00 target; scaled for others)
  every: { rat: 3, eel: 3, wisp: 3, crab: 4, boss: 2 } as Record<Foe, number>, // a mob attacks every N beats (at a 24 spm target; scaled for other rates)
  tele: { rat: 0.5, eel: 0.55, wisp: 0.55, crab: 0.6, boss: 0.8 } as Record<Foe, number>, // wind-up before the lunge or the shot
  dodge: 0.25, // she rolls clear of this share of attacks
  enterBeat: 1.1, // seconds she stands in the doorway while the room lights and the mobs arrive
  rampIn: 1.8, // seconds for her to ease from standing to her full fighting loop
  clearHeal: 8, // a heart from every cleared room
  restHeal: 1.5, // health a second at camp in a rest interval
  splash: 0.5, // a bomb's hit on every other mob, in throws
  /* THE EIGHT SKILLS (owner, 2026-11-28: "8 different spells that I can cast by changing my pace
   * ... Shuriken can be like you rowed all 3 at the normal pace"). Each of the three strokes is
   * NORMAL (at target, not bomb pace) or FAST (bomb pace, target − bombBy or faster): 2³ patterns,
   * each its own skill. Hits are in throws; every pattern with a fast stroke does at least what
   * the shuriken does, so rowing on target still clears. */
  skill: {
    star: { hit: 1 }, // N N N  the shuriken: always hits
    twin: { hit: 0.7, n: 2 }, // N N F  two stars at the two weakest
    chain: { hit: 1, jump: 0.5, n: 2 }, // N F N  a spark that jumps to two more
    mend: { hit: 1, heal: 6 }, // F N N  a hit, and health back
    frost: { hit: 1, slow: 5 }, // N F F  a hit, and the room attacks half as often for a while
    ward: { hit: 1, block: 1 }, // F N F  a hit, and the next blow on her is blocked
    spear: { hit: 1.5 }, // F F N  pierces: what its mob cannot take goes on to the next
    bomb: { hit: 1, splash: 0.5 }, // F F F  a full hit, half a hit on everything else
  },
};

export type Skill = "star" | "twin" | "chain" | "mend" | "frost" | "ward" | "spear" | "bomb";
export const SKILLS: Skill[] = ["star", "twin", "chain", "mend", "frost", "ward", "spear", "bomb"];
/* N = a stroke at target, F = at bomb pace; first stroke first. */
export const SKILL_OF: Record<string, Skill> = { NNN: "star", NNF: "twin", NFN: "chain", FNN: "mend", NFF: "frost", FNF: "ward", FFN: "spear", FFF: "bomb" };
export const PATTERN_OF: Record<Skill, string> = Object.fromEntries(Object.entries(SKILL_OF).map(([p, s]) => [s, p])) as Record<Skill, string>;
export const SKILL_NAME: Record<Skill, string> = { star: "Shuriken", twin: "Twin stars", chain: "Chain spark", mend: "Mend", frost: "Frost", ward: "Ward", spear: "Spear", bomb: "Bomb" };

/* THE SKILLS COME A FLOOR AT A TIME (owner, 2026-11-29: "start off the user with just one skill
 * that you can either fail, neutral, or really pass ... normal or heavy ... later on ... you can
 * upgrade to have 2 skills ... that gives you 4 choices ... If you fail, you just have to restart
 * the casting"; "I kind of want a rotation"). Floor 1 is the one throw: NORMAL (all three at
 * target) is the shuriken, HEAVY (all three at bomb pace) the bomb. Each floor after adds the
 * patterns below, announced in the floor's first hallway. A pattern not yet learned casts the
 * normal throw. The three-stroke combo and the slow stroke that breaks it are the same on every
 * floor.
 * UTILITY SKILLS, LATER (owner, 2026-11-29, named, not built): heal yourself or the others (for
 * multiplayer), a lock-pick (a locked door or chest), a few dashes a dive, a blizzard. Each would
 * be another entry here with a pattern (or another control: the force curve, the stroke rate; see
 * mobile/PLANS.md) and its effect in game.ts landed(). */
export const UNLOCKS: Skill[][] = [
  ["star", "bomb"], // floor 1: the throw, normal or heavy (2 choices)
  ["mend", "frost"], // floor 2: F N N, N F F (4)
  ["twin", "spear"], // floor 3: N N F, F F N (6)
  ["chain", "ward"], // floor 4: N F N, F N F (all 8)
];
/* The skills known on floor `fi` (0-based). */
export const known = (fi: number): Skill[] => UNLOCKS.slice(0, Math.max(1, fi + 1)).flat();
/* What a pattern casts on floor `fi`: its skill once learned, else the normal throw. */
export function skillFor(pattern: string, fi: number): Skill {
  const s = SKILL_OF[pattern] ?? "star";
  return known(fi).includes(s) ? s : "star";
}

export type Diff = "easy" | "medium" | "hard";
/* Medium is the rower's median 5K split, Easy 2 s slower, Hard 2 s faster. */
export const DIFF: Record<Diff, number> = { easy: 2, medium: 0, hard: -2 };

/* pref = the distance a mob keeps from her. Melee mobs hold a short ring and lunge in to strike,
 * then back off; ranged mobs hold a wider ring and shoot. Nobody parks on top of her. */
export type MobDef = { spd: number; pref: number; acc: number; lunge?: number; reach?: number; melee?: boolean; shot?: number };
export const MOBDEF: Record<Foe, MobDef> = {
  rat: { spd: 64, pref: 50, acc: 280, lunge: 260, reach: 11, melee: true },
  crab: { spd: 40, pref: 46, acc: 180, lunge: 210, reach: 12, melee: true },
  eel: { spd: 40, pref: 78, acc: 150, shot: 125 },
  wisp: { spd: 46, pref: 88, acc: 170, shot: 92 },
  boss: { spd: 34, pref: 62, acc: 110, lunge: 190, reach: 20, melee: true, shot: 110 },
};
export const ENTER: Record<Foe, number> = { rat: 0.95, eel: 1.3, crab: 1.45, wisp: 1.3, boss: 2.7 };

/* THE FLOORS ARE PAINTED AT BUILD TIME (scripts/crawler-art.ts → assets/crawler/), so each floor's
 * layout comes from a fixed seed: the phone generates the same rooms the picture was painted from. */
export const FLOOR_SEED = (f: number): number => 0x2a17 + f * 7919;
export const ART_FLOORS = 5;
