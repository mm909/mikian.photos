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
  legM: 76, // meters of rowing per hallway walk (64 until 2026-11-29: longer halls, run for longer) (a long cutscene with the dive report)
  stairM: 40, // boss room → stairs down
  descS: 0.9, // seconds she takes going down the stairs, once she stands on them
  combo: 3, // pulls of shuriken a "throw" of mob HP is worth (the rooms below are counted in throws)
  /* THE PACE BANDS (owner, 2026-11-30: "We're just going to call it light and heavy ... a light
   * stroke versus a heavy stroke. I need to be able to say light strokes happen between 2 minutes
   * and 1:58, and heavy strokes happen between this and this"). Each band is a range of whole
   * seconds a 500, kept as offsets from the dive's target (0 = the target, −2 = two seconds
   * faster), so a new game pace moves them: `slow` its slow end, `fast` its fast end, both inside.
   * A pull in neither does nothing. As they were until then (3 s bands, 2026-11-29): light the
   * target and the two seconds under it, heavy 3 s under the target or faster. Turned on the
   * owner's Game tuning page (tuning.ts). */
  band: {
    light: { slow: 0, fast: -2 },
    heavy: { slow: -3, fast: -60 },
  },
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
  roomFit: 0.64, // 0.82 until 2026-11-29: the longer halls take the meters, so the rooms are a little lighter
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
  shieldPulls: 2, // pulls the shield stays up: the one it went up on and the next
  /* THE PULLS A SPELL TAKES, A SWITCH (owner, 2026-11-30, mobile/BUG-JUICE.md section 4): 1 is one
   * pull, one action (below, actOf); 2 is two-slot casting (cast.ts). Turned on Settings → Game
   * tuning as "Casting: One pull / Two pulls" (tuning.ts); one pull unless he turns it. */
  casting: 1,
  /* THE EIGHT SKILLS (owner, 2026-11-28: "8 different spells that I can cast by changing my pace
   * ... Shuriken can be like you rowed all 3 at the normal pace"). Each of the three strokes is
   * NORMAL (the light band) or FAST (the heavy band): 2³ patterns,
   * each its own skill. Hits are in throws; every pattern with a fast stroke does at least what
   * the shuriken does, so rowing on target still clears. */
  skill: {
    star: { hit: 1 / 3 }, // the shuriken: one pull at target, a third of a throw (a throw took three pulls)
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
export const SKILL_NAME: Record<Skill, string> = { star: "Light", twin: "Twin stars", chain: "Chain spark", mend: "Mend", frost: "Frost", ward: "Heavy", spear: "Spear", bomb: "Bomb" };

/* ONE ACTION SLOT, ONE PULL AN ACTION (owner, 2026-11-29, playing it on his phone: "we only want
 * the player to have one skill at the moment ... Just one bubble ... one turn per action. We only
 * want the skills to take one pull"). Every pull in a fight is a turn, read by its pace in whole
 * seconds against the dive's target:
 *   NOTHING  outside both bands (T.band): nothing happens (no dot);
 *   LIGHT    in the light band: a shuriken (a green dot), a third of a throw;
 *   HEAVY    in the heavy band, once taught: the shield (a blue dot), up for T.shieldPulls
 *            pulls, every blow on her blocked while it is up; it does no damage. Since
 *            2026-11-30 an experiment: the room's skill, changing every room (HEAVY_ROTATION).
 * The player reads them as LIGHT and HEAVY (owner, 2026-11-30); the keys stay "star" and "ward".
 * THE SKILLS COME WITH THE BOSSES ("at first it's just a nothing or a throw a shuriken ... all the
 * way up to the first boss. Then second boss, we introduce shielding ... the enemy is going to do a
 * big attack here. You should probably use your shield instead of throwing an attack"): floor 1,
 * its boss too, knows the shuriken; the shield joins once the first boss is down (floor 2 on), and
 * from there the acting enemy slams. The eight-pattern spells of round 70 are parked: their art and
 * effects stay in game.ts and Crawler.tsx for a later tier.
 * UTILITY SKILLS, LATER (owner, 2026-11-29, named, not built): heal yourself or the others (for
 * multiplayer), a lock-pick, a few dashes a dive, a blizzard: each a new band or another control
 * (the force curve, the stroke rate; mobile/PLANS.md). */
export type Act = "none" | "star" | "ward";
/* What a floor knows, the newest last (the walk's legend lights the last). */
export const ACTS_BY_FLOOR: Act[][] = [
  ["none", "star"],
  ["none", "star", "ward"],
];
export const actsOn = (fi: number): Act[] => ACTS_BY_FLOOR[Math.min(Math.max(0, fi), ACTS_BY_FLOOR.length - 1)];
/* THE HEAVY PULL CHANGES EVERY ROOM, AN EXPERIMENT (owner, 2026-11-30: "maybe let's just experiment
 * with my skill changing in every room. So I'm getting shield every single time. Just give me a
 * different one. I know we were specifically testing shield, and I think it works really well").
 * Once the shield is taught, each room (the bosses too) gives the heavy pull one of these, in this
 * order, counted from the first room that knows heavy: the shield first, then frost (the room
 * attacks half as often for a while), mend (health back), the bomb (splash on the rest) and the
 * chain spark (jumps to two more). The key "ward" is still what a heavy pull reads as (actOf);
 * which skill it casts is the room's (game.ts heavy()). The order is a cycle on the room's place
 * in the dive, so a run is repeatable. The spear and the twin stars are left out: the spear's red
 * reads as the enemy's slam, and the twin stars are a light pull doubled. THE LAST BOSS KEEPS THE
 * SHIELD (INTENT.lastSlam is tuned on it). Floor 1 knows no heavy, so a heavy pull is a light one
 * there, as before. To end the experiment, make this ["ward"]. */
export const HEAVY_ROTATION: Skill[] = ["ward", "frost", "mend", "bomb", "chain"];
/* A heavy pull that hits does this share of the old three-pull spell's numbers (T.skill: hit,
 * jump, splash, heal; frost's slow is kept whole): one pull, not three, but a harder one than a
 * light pull's third of a throw. */
export const HEAVY_SHARE = 0.5;
/* What the player reads for a room's heavy pull: HEAVY · SHIELD, HEAVY · FROST. */
export const heavyName = (s: Skill): string => (s === "ward" ? "Shield" : SKILL_NAME[s]);
export type Band = { slow: number; fast: number };
const inBand = (off: number, b: Band): boolean => off <= b.slow && off >= b.fast;
/* What a pull of `pace` (s/500 m) does on floor `fi` against `target`: whole seconds, so 2:00.9
 * counts as 2:00. A heavy pull before the shield is taught is a light one; where the bands
 * overlap, heavy wins. */
export function actOf(pace: number, target: number, fi: number): Act {
  const off = Math.floor(pace + 1e-9) - target;
  if (inBand(off, T.band.heavy)) return actsOn(fi).includes("ward") ? "ward" : "star";
  return inBand(off, T.band.light) ? "star" : "none";
}
/* The pace a band starts at (its slow end), for the walk's legend: a second slower than the
 * slowest band is nothing. */
export const bandPace = (a: Act, target: number): number =>
  a === "none" ? target + Math.max(T.band.light.slow, T.band.heavy.slow) + 1 : a === "star" ? target + T.band.light.slow : target + T.band.heavy.slow;
/* A band's two ends as paces, slow end first. */
export const bandEnds = (a: "star" | "ward", target: number): [number, number] => {
  const b = a === "star" ? T.band.light : T.band.heavy;
  return [target + b.slow, target + b.fast];
};
/* A pace that does `a` (the Playtest's turns, the check's policies): the middle of the light
 * band; the heavy band's middle when it is narrow, else a second inside its slow end (its fast
 * end is far off, and the meters come at this pace); for nothing, 3 s slower than both. A light
 * band wholly inside the heavy one has no pace of its own: its middle is then a heavy pull. */
export function paceFor(a: Act, target: number): number {
  const { light, heavy } = T.band;
  if (a === "none") return target + Math.max(light.slow, heavy.slow) + 3;
  if (a === "ward") return target + (heavy.slow - heavy.fast <= 6 ? Math.round((heavy.slow + heavy.fast) / 2) : heavy.slow - 1);
  const mid = Math.round((light.slow + light.fast) / 2);
  if (!inBand(mid, heavy)) return target + mid;
  for (let o = light.slow; o >= light.fast; o--) if (!inBand(o, heavy)) return target + o;
  return target + mid;
}

/* THE ENEMY'S INTENT (owner, 2026-11-29: "I also need to see the enemy's action ... above the
 * enemy's head ... always being shown"; "rats probably don't deserve an action slot, but the
 * bosses probably do, or larger mobs ... only one enemy is choosing actions"). One enemy a fight
 * acts: the boss, or from floor 2 the room's biggest melee mob. Its intent charges a dot on each of
 * her pulls and lands on the pull that fills it, after her own action that pull: a JAB, or a SLAM
 * (the big one, to shield). Floor 1 only jabs (no shield yet). The other mobs chip on the beat as
 * before. `hit` is at a 2:00 target and scaled like every other blow; a big mob's is `mob` of it. */
export type Intent = "jab" | "slam";
export const INTENT = {
  jab: { charge: 2, hit: 3 },
  slam: { charge: 3, hit: 14 },
  mob: 0.6,
  /* the order the intents come in, from floor 2: a boss's, a big mob's, the last boss's.
   * RARER SLAMS (owner, 2026-11-29: "make that like large skill be maybe a little more infrequent
   * ... it felt like it was like alternating, and it is harder to shield when it's alternating"):
   * a boss jab, jab, jab, slam (was jab, jab, slam), a big mob jab, jab, slam (was jab, slam). */
  boss: ["jab", "jab", "jab", "slam"] as Intent[],
  big: ["jab", "jab", "slam"] as Intent[],
  /* THE LAST BOSS MAKES YOU SHIELD (owner, 2026-11-29: "especially on the last boss, it needs to be
   * required that you use it. Not like if you don't, then you're going to die forever, but ... it's
   * gonna come up, so you should use it"): its slam hits this many times harder, so burning it down
   * without the shield leaves her near the floor. */
  last: ["jab", "jab", "slam"] as Intent[],
  lastSlam: 1.5, // at 1.5 a rower who never shields ends the last boss on about 12 HP at 2:00 (7 at 2:30), one who shields on about 70
};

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
