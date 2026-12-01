# Bug Juice: the arcade's next direction (voice note, Nov 30; a draft for him to pick from, nothing built)

His note, in short: make the race screen play like a kart race, then pivot the arcade to a **real-time battle royale**. Every rower with the phone on the monitor is in one world, live only. Each player farms a limited resource (**bug juice**, from mobs roaming outside a castle), and can fight other players for it. The look is **isometric, a high-contrast background, a colourful character, neon skills**. Also: try a different heavy skill in every crawler room (being built now), and sketch what a **two-slot casting** game would look like.

Everything below is a first draft. The **bold** lines are the questions he asked, answered.

---

## 1. The four controls (the words the whole arcade uses)

Each pull is read by its pace against the rower's own target, the way the crawler does it now.

| Word | The pull | What it does by default |
|---|---|---|
| **NEUTRAL** | slower than the light band (an easy pull, a zero) | coast: you slow down; no action |
| **LIGHT** | the light band (around target) | the gas: you move, you farm |
| **HEAVY** | the heavy band (a few seconds under target) | use what you hold: an item, a mine swing, a skill |
| **HEAVY+** | a hard pull past the heavy band | attack another player |

**Four is the ceiling.** From the seat, three bands are easy to hit and a fourth is just possible. A fifth would be guesswork.

"Neutral" stays as the word, as he said. On screen it reads as an empty dot, the way NOTHING does now.

---

## 2. The kart race (the race screen, first)

The boats already race on the live race screen. This turns that race into a kart race:

- **LIGHT is the gas.** Each light pull adds speed. **NEUTRAL is off the gas**: the boat drifts and loses speed. There is no brake; easing off is the brake.
- **Item boxes** sit on the water. Row over one and it fills your slot; the slot shows one item at a time.
- **HEAVY uses the item.** The first items:
  - **Autopilot**: for 5 pulls you hold top speed whatever you row. It's a breather; that is its whole point.
  - **Wake**: a wash behind you; a boat that rows into it loses speed for 2 pulls.
  - **Shield**: the next hit on you misses.
  - **Boost**: one surge, as if you rowed three light pulls in one.
- **The ghosts carry items too.** The past rows you race don't know the game. Their items go off on a schedule, so you're in danger without a live opponent.
- **Length:** 1K to 2K. A 500 m is too short for boxes to matter.

This can be built on the race screen we have (GhostRace). It's the smallest step from today, and it tests NEUTRAL / LIGHT / HEAVY as a gas pedal before the battle royale needs them.

---

## 3. The battle royale: Bug Juice

**The world.** A field outside a castle, seen isometric from far off (the phone sits a metre or more away). Mobs (bugs) roam the field and respawn at a fixed rate, so there is only so much juice in the field at once. Everyone rowing right now is in the same field. Real time only: no ghosts, no replays.

**What you do.** Your rower is a small colourful character in a ship. (He said "your boat"; the ship is the boat, it fits the theme and it's the thing that levels up.)

- **LIGHT** moves you, toward the nearest bugs by itself. Steering by pace alone isn't possible, so the ship picks its own path, as the crawler hero walks herself.
- **HEAVY** swings at the bug you're on (mining). Each heavy is a hit, and a downed bug drops juice.
- **HEAVY+** hits the nearest player in range with the same tool. A hit knocks juice out of their tank onto the ground, and anyone can pick it up.
- **NEUTRAL** is drifting. You're safe only if no one is near.

**Tiers, like New World's ores** (names to pick; colours from dull to neon):

| Tier | Bug | Juice | Where |
|---|---|---|---|
| 1 | Gnat | grey | everywhere, many |
| 2 | Beetle | green | the near field |
| 3 | Wasp | amber | by the walls |
| 4 | Moth | violet | the castle gate, few |
| 5 | Queen | neon pink | one at a time, on a timer; everyone sees her spawn |

Your **ship tier** decides what you can mine. A tier-1 ship can't crack a wasp. Juice upgrades the ship. That's the StarCraft piece he named: gather, upgrade, gather better. One run is one row; the upgrades carry over to your next row.

**The scale.** Juice should be small numbers you can count: a gnat is 1, a queen is 50, and a good 30-minute row brings home 100 to 300. Never hundreds from one bug.

**When there are few players.** Real time only means 3 a.m. could be empty. Then the field fills with mobs that hunt you (danger without players). The lobby says how many are rowing right now.

**Fights.** A hit costs juice, never the run. You can't be knocked out of a row, because the rower keeps rowing whatever happens on the screen. The worst case is going home light.

---

## 4. Two-slot casting (his "2 action point" question)

**What it would look like.** A spell is two pulls, read together. Each pull is N, L or H, so two slots make 3 × 3 = 9 spells. The HUD shows two empty slots that fill left to right; the second pull casts and both clear.

| First, then second | Spell (draft) | Why it reads |
|---|---|---|
| L L | Strike: a plain hit | the default: just row |
| L H | Heavy strike: a big hit | build, then commit |
| H H | Shield: block the next big blow | two hard pulls to be safe |
| H L | Dash: dodge out of a hit | hard then ease |
| N L | Heal, a little | rest, then a light pull |
| N H | Frost: the enemy's charge goes back a dot | rest, then a hard pull |
| L N | Mark: the next hit does double | a light pull, then a breath |
| H N | Bomb: a slow, big area hit | the hard pull spent, then the breath |
| N N | Nothing: rest (no spell) | two easy pulls is resting |

**"If it takes me two turns to cast, how does that change the balance?"**
- The enemy gets a turn between your two pulls, so **reading the enemy matters more**. If a slam lands in 2, you have to start the shield now.
- Every spell costs two pulls, so spells hit roughly twice as hard as today's one-pull shuriken.
- **Casting in one** stays possible as a cheap fallback: a lone L is a jab at half damage. This keeps the "don't punish going faster" rule.

**"What if I do a neutral, then a heavy?"** That's N H in the table: an easy pull followed by a hard one, which is the natural rhythm of a rower recovering. The N-first spells are the support kit (heal, frost) because you pay for them by resting.

**"How do we introduce them?"** One spell a room, each taught by the room's problem (his "get them on a use case"):
1. L L, Strike: room 1 is rats, so just row.
2. H H, Shield: the first big mob shows a 3-dot slam. The room is built so that without a shield the slam lands hard.
3. N L, Heal: the room after the slam, when you're hurt.
4. L H, Heavy strike: a mob with a lot of health and no slam.
5. H L, Dash, and N H, Frost: the boss, whose attacks charge faster.
Then one more spell per floor. You never get all nine at once.

**"I need to be in danger a little more."** Three levers:
- The acting enemy always shows what it's about to do.
- Every room has one attack that hurts if you don't answer it.
- Health only refills at a camp (a rest on the monitor), not between rooms.

---

## 5. Pacing: rooms or no rooms

He asked: "we're not doing rooms anymore, right?"
- **The crawler keeps rooms.** Rooms are its rhythm (fight, hallway, fight) and they work.
- **Bug Juice has no rooms.** It's an open field, and the pacing comes from the world instead:
  - **Spawns:** a new tier opens every 5 minutes of the row.
  - **The queen's timer:** every 10 minutes, everyone hears it.
  - **Other players arriving** shape the pace too.
- **The kart race paces itself by laps.**

---

## 6. The look

- **Isometric**, from far off. It fits a phone read from a metre away, and it shows many players at once without a scrolling map.
- **High contrast:** a near-black field (or near-white; he likes both). The ground is one flat tone with a thin line grid.
- **The character and the ship are colourful.** Your own is always the brightest thing on screen.
- **Skills and juice in neon:** each skill and each juice tier has one neon colour, used for its cast, its trail and its number.
- **Big numbers, few of them:** your juice, your pace and the slot. The rule from the monitor pages applies: it's read from 3 to 6 feet.

---

## Order to build (a proposal)

1. **Now:** a different heavy skill in every crawler room (being built).
2. **The kart race** on the existing race screen: NEUTRAL / LIGHT / HEAVY as the gas, plus 4 items. It's the smallest real test of the controls.
3. **Two-slot casting** in the crawler, behind a switch, to compare against one-pull.
4. **Bug Juice, single player:** the field, the tiers and the ship upgrades, with mobs as the only danger.
5. **Bug Juice, live:** the Row Club lobby and RowLive carry the players.

Open for him: the names (Bug Juice, the bug tiers, HEAVY+), black or white field, and which of 2 to 4 comes first.
