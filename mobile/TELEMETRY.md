# TELEMETRY: a rowing MMO (voice notes, Nov 30 and Dec 1; a deep draft, nothing in the app)

His words: "I just want to play a rowing MMO ... we can call it telemetry. Maybe." Then, Dec 1: "When I said StarCraft, I definitely meant EVE Online. I want to make an EVE Online for rowing ... MMO EVE Online. Yes."

So the loop we borrow is EVE's: one persistent universe, your ship is your character, mining for ore of rising value, refining, a market the players make, safe space near the station and lawless space at the edge, ships you can lose, skills that train over time. We borrow the loop only: no names, art, ships or lore from EVE.

The playable sketch is `.claude/arcade-art/telemetry-prototype.html` (one file, no network; keys 0 1 2 3, or DEMO; your pilot is kept in that browser). Its numbers are the numbers below, in one `T` table and the `HULLS`, `MODS`, `SKILLS` tables at the top of the script.

It grows out of `mobile/BUG-JUICE.md` section 3 (the battle royale field outside a castle). The castle stays: it is the station.

---

## 1. The pitch, in two lines

Everyone rowing right now flies one shared, persistent universe around a castle-station, mining neon rock that gets richer and more dangerous the further out you go. Your pace drives your ship, your meters train your pilot, and what you bring home builds the next, better ship.

---

## 2. The four controls

Each pull is read once, by its pace against **the rower's own target**, in whole seconds, as the crawler reads it (`actOf` in `mobile/src/crawler/tune.ts`). On a 2:00 target:

| Word | Offset | On 2:00 | What the pull does |
|---|---|---|---|
| **NEUTRAL** | +1 s or slower | 2:01 and slower | Coast. Drones keep mining. A charge refills slowly. **Four in a row warps you home** to the station. |
| **LIGHT** | 0 to −2 s | 2:00 to 1:58 | Sail and mine. On a rock, three pulls make one piece. A charge refills. Docked, it undocks you. |
| **HEAVY** | −3 to −5 s | 1:57 to 1:55 | **Web** (1 charge): freeze the nearest threat. |
| **HEAVY+** | −6 s or faster | 1:54 and faster | **Strike** (2 charges): hull damage to a pirate or a rival, double on a webbed target. |

- **Four is the ceiling.** Three bands are easy from the seat; the fourth is a one-stroke burst.
- **Nothing is wasted.** A HEAVY with no charge or nothing in range is read as a LIGHT. A HEAVY+ with one charge is read as a HEAVY.
- **You never steer.** The ship picks its own rock (market price over distance, less where rivals or pirates are, less the deeper it is for a careful pilot or a hurt hull). You choose what each pull does and when.
- **Resting is a choice, not a penalty.** Four easy strokes take you home safe, which is also how you bank and refit. A rower who needs a breather gets one, and the ship is safe while they take it.

### A pull is worth its seconds

A rower at 20 strokes a minute pulls less often than one at 30. So each pull counts for the seconds it covers: `worth = seconds since your last pull ÷ 2.5`, capped at 1.6. Over a minute, everyone at their own target earns the same. Mashing earns nothing.

### Optimising the stroke

- **LOCK.** Six LIGHT pulls in a row, each within 1 s of the last, and the HUD reads LOCK: mining yields 1.5×. A wobbly LIGHT or a NEUTRAL breaks it; a HEAVY pauses it.
- **Later, the force curve** (ARCADE-RESEARCH.md section C): a clean single-peak stroke could raise yield a little. Gated on PM5v2+. Not in v1.

### Option: two-slot casting (BUG-JUICE.md section 4, not required)

Read the last two pulls together for fitted modules: LIGHT then HEAVY = long web, HEAVY then HEAVY = web everything in range, NEUTRAL then HEAVY = an emergency warp that ignores webs. A module you fit, never the starting kit.

---

## 3. The loop, mapped from EVE

| EVE's piece | Telemetry | Why it works for someone who can only change pace once a stroke |
|---|---|---|
| One persistent universe | **One field around the Keep**, always on. Rocks deplete and come back on timers whoever mined them. Your wallet, hangar, ships and skills live on the server between rows. | A row is a visit, not a match. You come back to the same place and the same things you own, which is what an MMO is. |
| The ship is your character | **Your ship.** You start in a free **Skiff**. You build bigger hulls and fit modules into slots. | Rowers can't steer, so the decisions that matter happen before the row (what to fly, what to fit) and in the pull pattern during it. Fitting is the thinking part; rowing is the doing part. |
| Losing your ship | A ship at zero hull is a **wreck**: its hull, everything fitted and the hold are gone (the hold spills where anyone can scoop it). **Insurance pays half the hull's price**, and on the same pull you're back at the Keep in a free Skiff. | EVE's sting is loss. Ours keeps the sting (gear) and drops the part that would end a workout. The rower never stops rowing. |
| Mining belts, ore tiers | **Rocks**: Static, Volt, Ember, Prism. Each needs its drill. | LIGHT, the default pull, is earning. Higher tiers are worth more and sit further out. |
| Gas | **Flux clouds** at the rim, drawn with a **Siphon** module. | A second resource that gates the best gear, as gas and rare minerals do. It lives in the dangerous ring. |
| Refining | Ore unloads at the Keep and is **refined into materials** at 70%, +5% per Refining level. | A reason to train a quiet skill, and a small, visible loss that skill wins back. |
| Security levels | **SAFE** (near the Keep), **WILD** (the middle), **DEEP** (the rim). See section 5. | The risk-for-reward gradient is the heart of it. A rower picks how brave to be by what they fit and fly. |
| NPC police | In SAFE the Keep's lamps **shoot any pirate** that drifts in, and no rower can web or strike another. | A beginner, a tired rower or a CALM rower always has somewhere to row without a fight. |
| NPC pirates in belts | **Pirates**: Hiss, Spike and the Warden. They hit your hull and shoot down drones. | Danger without other players, so an empty hour still feels like EVE. |
| Warp scramblers and webs | **The web (HEAVY)**: the target freezes. A webbed rower can't warp. | His STUN idea, in EVE's clothes. One pull, easy to read. |
| Mining drones | A **Barge** carries 2 drones (3 with Drones III). Drones mine on every pull, NEUTRAL too, while you sit on a rock. | Income that keeps going while you take it easy. Pirates and raiders can shoot them down; they're replaced free when you dock. |
| The player market | **Buy and sell orders between rowers**, prices set by them. Sell to the best bid, buy the best ask, or list your own price and wait. A small sales tax (4%, less with Trade). | Rowers who love numbers can trade at the Keep between rows; rowers who don't can sell everything in one tap. |
| Industry | **Building**: hulls and modules cost J plus refined materials. | Materials matter because people build with them, so the market has real demand. |
| Hauling | Everything you mine rides in your **hold** until you dock. A full hold sails home by itself. The **Hauler** is a big hold and nothing else. | Hauling is where risk lives: a full hold in DEEP is what a raider wants. |
| Corporations and fleets | A **fleet**: rowers who join one can't hit each other, mine 10% more within 4 tiles of each other, and the guard's webs cover the miner. Corporations are fleets with a name and a shared hangar. | The Row Club lobby already puts rowers together. A fleet is that lobby with a job: one mines, one guards. |
| Skills that train over real time | **Meters train skills.** Pick a skill; every meter you row trains it. See section 6. | EVE trains while you're away. We train while you row, which is the best fit there is: the habit is the progress. |
| Bounties | Killing a pirate pays a **bounty** in J (2, 4, or 20 for a Warden). | Combat pays a little, so a fighting fit is a real choice. |
| Outlaw flags | Webbing or striking a rower in WILD makes you an **OUTLAW for 60 s**: anyone may hit you, anywhere outside SAFE. DEEP has no flags. | Fighting in the middle ring is allowed but costs you; the rim is free. |

---

## 4. Resources, prices and where they are

Each has one neon colour, used for its crystal, its number and its trail. On the white field the same hues are darker.

| Tier | Name | Colour | Zone | Per rock | Back after empty | Opening price (J) |
|---|---|---|---|---|---|---|
| 1 | **Static** | cyan `#2EF2FF` | SAFE, 14 rocks | 8 | 45 s | 1 |
| 2 | **Volt** | lime `#B7FF2E` | WILD, 12 rocks | 6 | 70 s | 3 |
| 3 | **Ember** | orange `#FF9F1C` | outer WILD (4) and DEEP (6) | 5 | 100 s | 6 |
| 4 | **Prism** | violet `#B65CFF` | DEEP, 6 rocks | 4 | 150 s | 14 |
| gas | **Flux** | magenta `#FF2BD6` | DEEP, 5 clouds; never run out; needs a Siphon | | | 4 |
| event | **Nova** | white, pink edge | one in DEEP, first at 5 minutes, then 8 minutes after each is taken; a **Warden** guards it; Drill III; 6 pulls of work | | | 50 |

- **Mining:** a LIGHT pull on a rock chips a third of a piece (times its worth, times 1.06 per Mining level, 1.5 with LOCK). A drone adds a sixth of a piece per pull.
- **Prices move.** The opening prices are where the market starts. Every trade nudges the price; Echoes post bids for what they need and list what they mine.
- **The scale.** In the prototype (smart demo, 30 minutes) a Skiff in SAFE hauls about 300 J. A Barge with Drill III, Siphon and Plate working WILD and DEEP hauls 1,700 to 1,950 J when it comes home, much less after a loss. Every count on screen is small: a hold of 10 to 36 pieces, hull 6 to 16, prices 1 to 50.
- **Haul** is the row's number: the J value, at market price, of everything you brought home.

---

## 5. The zones: risk for reward

| Zone | Distance from the Keep | Ore | Pirates | Rowers |
|---|---|---|---|---|
| **SAFE** | under 5.2 tiles | Static | none: the police shoot them | can't web or strike anyone |
| **WILD** | 5.2 to 8.6 | Volt, some Ember | Hiss (1 hull a hit), some Spikes | may fight, but the attacker is flagged OUTLAW for 60 s |
| **DEEP** | the rim | Ember, Prism, Flux, the Nova | Spikes (2 a hit), the Warden (3) | free for all |

- Pirates hit and back off for 4 s, so a webbed pirate or a fast warp gets you out.
- A ship heads home by itself when its hull falls to 30% or its hold is full.
- The field holds 9 pirates and spawns one every 12 s below that, 60% of them in DEEP. Fewer rowers online means a little more (section 9).

---

## 6. The pilot: what carries between rows

Everything below is the pilot, kept on the server and shown at the Keep.

**Wallet and hangar.** J, refined materials, ore waiting to refine, the hulls and modules you own, and your market listings.

**Hulls:**

| Hull | Hull points | Hold | Slots | Drones | Charges | Strike | Cost | Needs |
|---|---|---|---|---|---|---|---|---|
| Skiff | 6 | 10 | 2 | 0 | 3 | 2 | free, always | |
| Barge | 8 | 18 | 3 | 2 | 3 | 2 | 60 J, 20 Static, 6 Volt | Hulls I |
| Cutter | 12 | 8 | 3 | 0 | 4 | 3 | 90 J, 10 Volt, 4 Ember | Hulls II |
| Hauler | 10 | 36 | 2 | 0 | 3 | 2 | 120 J, 12 Volt, 8 Ember, 4 Flux | Hulls III |

**Modules:** Drill II (Volt; 15 J, 8 Static), Drill III (Ember, the Nova; 45 J, 8 Volt, 2 Flux; Mining II), Drill IV (Prism; 110 J, 8 Ember, 5 Flux; Mining IV), Siphon (Flux; 25 J, 8 Static), Long web (+3 s, +0.5 range; 30 J, 6 Volt; Webs I), Plate (+4 hull; 25 J, 12 Static), Cargo rig (+6 hold; 20 J, 10 Static). You fit only while docked.

**Skills, trained by meters.** One skill trains at a time. Level n costs 1,500 × n effort meters (level V is 22,500 in all). Six skills:

| Skill | Each level |
|---|---|
| Mining | +6% yield; Drill III at II, Drill IV at IV |
| Refining | +5% refine (70% to 95%) |
| Drones | +1 drone at III |
| Webs | +1 s on webs; Long web at I; +1 charge at IV |
| Hulls | Barge at I, Cutter at II, Hauler at III |
| Trade | −0.6% sales tax |

**Effort meters, so the slower rower isn't behind.** Raw meters favour the fast: a 1:45 rower covers 14% more water in a minute than a 2:00 rower. So a skill trains on `meters × your target ÷ 2:00`. Half an hour at your own target trains the same for everyone. (A 30-minute row at 2:00 is about 7,500 m, so a first row takes Mining to III.)

**What persists, honestly.** Unlike the first draft, this is real vertical progression: a skilled pilot in a Cutter is stronger than a new one in a Skiff. That's EVE, and it's what makes an MMO sticky. The guard rails are in section 8.

---

## 7. Pirates and the WEB

His words: "You just throw stuns ... enemies ... freeze." In EVE terms that's a web or a scrambler.

| Pirate | Look | Speed | Hits | Hull | Bounty | Where |
|---|---|---|---|---|---|---|
| **Hiss** | small red triangle | 0.7 tiles/s | 1 hull | 2 | 2 J | WILD and DEEP |
| **Spike** | hot-pink star | 1.1 | 2 hull | 3 | 4 J | mostly DEEP |
| **Warden** | big red hexagon, one eye | 0.5 | 3 hull | 8 | 20 J | beside each Nova |

- **HEAVY webs**, in this order: a rival on your rock (outside SAFE), else the nearest pirate, else a rival who is an outlaw or carrying 4 or more. Range 3 tiles (3.5 with Long web).
- A webbed **pirate** freezes for 6 s (+1 a Webs level, +3 with Long web). A webbed **rower** freezes for 3 s, can't warp, then can't be webbed again for 10 s.
- **Pirates go for frozen ships first.** His example holds: a rival comes for your rock in DEEP, you web them, the Spike gets them.
- **HEAVY+ strikes**: 2 hull (3 from a Cutter), double on a webbed target. It picks a rival worth hitting, else the pirate (webbed first), else a rival's drone. So the PvE combo is HEAVY, then HEAVY+.
- A pirate that dies may drop a piece of Volt or Ember; the Warden drops three.

---

## 8. PvP that never ends a row and never punishes the slower rower

**Rules that can't be broken:**
1. **Nothing ends your row.** A wreck puts you back at the Keep in a free Skiff on the same pull. Your meters, your skill training and your haul so far all stand.
2. **The hangar and wallet are safe.** Only what you fly can be lost: the hull, its fit and its hold.
3. **SAFE is safe.** No rower can touch you there and pirates are shot on sight. A Skiff mining Static in SAFE can't lose anything.
4. **Immunity.** After a web, 10 s before the next. Pirates back off after each hit.
5. **CALM is a switch.** CALM rowers can't be webbed or struck by rowers and can't do it to others, and **DEEP is closed to them**: the rim's best ore is the price of opting out. New accounts start CALM for their first three rows.
6. **Insurance.** Half the hull's J back on every loss. The Skiff is always free.

**Fairness by pace:**
- Every band is measured against **your own target**. A 2:30 rower's HEAVY is 2:27; a 1:45 rower's is 1:42.
- **The target isn't a free choice.** It's your median 5K split over recent rows (the crawler's rule), or the planner's split. Outside CALM it can't be set more than 3 s slower than that median, so no one sandbags to make HEAVY easy.
- **A pull is worth its seconds**, so stroke rate is fair. Ship speed, mining and charges come from bands and seconds, never from meters.
- **Skills train on effort meters** (section 6), so a slow rower's pilot grows as fast a minute as a fast rower's.
- **No one sees anyone's split.** Names show a hull and, if the rower chooses, a target.

**Where the vertical gap is capped:** skills top out at V and the best hull is a few times a Skiff, not a hundred. The biggest edge a veteran has is a better fit and better judgment, and SAFE and CALM always leave a beginner a place to row.

---

## 9. When few players are online

- The universe always holds **5 ships**, filled with **Echoes**: past rows replayed stroke by stroke (their real paces, against their own targets), with a fixed fit and fixed skills, a simple brain (web what threatens, raid sometimes, go home hurt) and a place in the market (they list what they mine and post bids).
- Echoes are labelled **ECHO**, with hull and target. They can be webbed, struck and wrecked; they come back in their own hull.
- With 1 live rower: 4 Echoes, pirate cap 9. With 5 or more live: no Echoes, pirate cap 7.
- A shard holds up to 12 ships. The 13th rower opens a second one. Row Club rows put the whole club in one shard. The market and pilots are shared across shards; only the field is split.

---

## 10. A 30-minute row, minute by minute

Him, 2:00 target, 24 strokes a minute. His pilot from last week: Mining II, Hulls I, a Barge with Drill III, Siphon and Plate, 70 J in the wallet. In a fleet with one live friend in a Cutter. Two Echoes.

| Minute | What happens | Haul (J) |
|---|---|---|
| 0:00 | Docked at the Keep. He checks the market: Ember bids at 7. Skill queue: Refining. First LIGHT pull undocks him. | 0 |
| 1 | The Barge picks Volt in WILD, beside his friend. Drones out, LOCK in six pulls. | 0 |
| 2 | Hold 18/18. Sails home; 18 Volt refine to 12. | 108 |
| 3 | Back out. A Hiss: HEAVY (1:56), ice ring; HEAVY+ (1:53), it pops. +2 J bounty. | 108 |
| 4 | Further out to the Ember on the WILD edge. | 108 |
| 5 | **NOVA IN THE DEEP.** A Warden beside it. His friend goes first. | 150 |
| 6 | The friend webs the Warden; he strikes it twice (double on a webbed target). Six LIGHT pulls on the Nova. | 150 |
| 7 | Nova in the hold. The Barge turns for home by itself. A raider Echo in DEEP webs him; the friend strikes it. He gets out with one hull point left. | 150 |
| 8 | Docked. Nova sells straight to a bid at 52. Repaired. | 314 |
| 9 | Four NEUTRALs on purpose: a drink, docked. He lists his Ember at 8 and waits. | 314 |
| 10 | Back out. The Siphon on the nearest Flux cloud, drones working. | 314 |
| 11–12 | Flux and Ember. His listing fills: 9 Ember sold at 8. | 420 |
| 13 | Refining I trained (from the meters). Queue: Mining III. | 472 |
| 14 | A Spike gets him twice before he webs it: hull 4 of 12. The Barge heads home on its own. | 472 |
| 15 | Docked, repaired. He builds a Cargo rig (20 J, 10 Static from the hangar), swaps it in for the Plate. Riskier, fuller. | 536 |
| 16–18 | Two full holds of Ember and Flux. | 680 |
| 19 | A live rower in a Cutter, outlaw-flagged, catches him in WILD with 20 in the hold. Webbed. Struck: 4 hull, then 4 more. **SHIP LOST.** The hold spills; the raider scoops half. Insurance: 30 J. He's back at the Keep in a Skiff. | 680 |
| 20 | Still rowing. In the Skiff he takes his spare Drill II and mines Volt near SAFE's edge. | 704 |
| 21 | **NOVA** again. His friend takes it, splits the sale through the corp hangar. | 760 |
| 22–24 | Skiff runs. Small holds, short trips, safe. | 840 |
| 25 | He builds a second Barge (60 J, 20 Static, 6 Volt, all from the hangar) and boards it at the next dock. | 862 |
| 26–28 | Back to Ember with drones. | 978 |
| 29 | Last full hold banks. | 1036 |
| 30 | **Row over.** The ship ends docked and the hold comes home. Card: **1,036 J hauled**, 2nd of 4 by haul, 7,480 m, Refining I trained, 1 ship lost, 3 pirates killed. | **1036** |

---

## 11. What the server needs for live play

**From a phone:** one message per pull: `{ band, seconds, pace, strokeIndex }`, about one every 2.5 s per rower.

**The universe:** the server owns the field. It runs the same rules as the prototype (pure functions over a seed: `step()` is the tick, `pull()` the input) at 2 ticks a second, and sends each phone what's near its ship. The phone draws it and smooths between ticks.

**The pilot:** a persistent row per rower: wallet, hangar, ore, hulls, modules, fit, skill levels and points, queue. Every change (a dock, a build, a trade, a loss, a skill level) is a server write; the client never holds the truth.

**The market:** a table of orders `{ side, material, price, qty, owner, createdAt }`, matched on insert in a transaction (oldest ask's price), and a trade log. Echo orders come from a small job, not from players.

**What we already have to borrow:**
- **The Row Club lobby** (`api/row100k/app/club`, lobby in `RowSetting` under `row-club`): joining and the members. A shard is a lobby that never closes; a fleet is a lobby with a name.
- **RowLive** (one line per rower, written once a second by the race and Row Club): its `view` can carry `{ game: "telemetry", shard, zone, haul }` so the watch-live page shows who's out there.
- **The crawler's purity:** rules in plain TypeScript, seeds and `snapshot()`. Telemetry's rules can run on the server, and offline for Echoes.

**What's new:**
- **A home for the tick.** Vercel functions don't hold a loop or websockets. In order of effort: (1) polling with lazy ticks, the shard stored as one JSON row with a version, stepped to "now" on each request (how Row Club works; fine for one shard of up to 12 at 2 Hz); (2) one small always-on Node process with websockets (Fly.io, Railway); (3) one Durable Object per shard (Cloudflare) or PartyKit, the cleanest fit.
- **Tables:** `TelemetryPilot`, `TelemetryShard`, `TelemetryOrder`, `TelemetryTrade`, `TelemetryLoss` (who, what was lost, to whom: the kill log is half the fun of EVE and the record for support).
- **Honesty:** the phone could lie about pace. v1 trusts the PM5 link, as the boards do. A strike from a pull whose pace doesn't match the meters it adds can be dropped later. With real things to lose, this matters more than in the crawler.

---

## 12. Money: the honest options

**How EVE does it.** EVE is free to play as an **Alpha** clone, with a cap on skills and on which ships you can fly. A subscription (**Omega**) lifts the cap and trains skills faster. **PLEX** is an item bought with real money that can be traded in-game for game currency or turned into subscription time. Players who pay can, in effect, buy ships with real money, and that is EVE's oldest **pay-to-win criticism**. CCP's defence is that someone still had to earn the in-game money the buyer gets.

**Mapped to Telemetry:**
- **The ROW subscription is the Omega.** The biz plan is subscriber-first (about $5 a month, $40 a year). Free rowers fly the full universe in a Skiff and a Barge, with skills up to III. Subscribers get skills to V and the Cutter and Hauler. That's EVE's line and it's a clear reason to subscribe.
- **But it is a power gap, and we should say so.** To keep it fair: free rowers keep SAFE and CALM; the subscriber's edge is capped (level V is +30% mining over level 0, not ×10); and skills train on effort meters for everyone at the same rate. Omega's faster training is the part we do **not** copy: it would mean paying to skip rowing, which is the product.
- **No PLEX, no selling J.** Selling game currency for money is the line that turns an MMO pay-to-win, and in a fitness app it means buying what rowing is meant to earn. We recommend never doing it.
- **Cosmetics, bought directly.** Hull colours, sails, trails, a web colour inside the readable range, a corp flag. A known price for a known item.
- **A season pass** per edition (Rowvember …): free and paid tracks of cosmetics, earned by haul or meters. It rewards rowing, not spending.

**Loot boxes (paid random items): don't.**
- **Apple's App Store Review Guidelines (3.1.1)** require apps offering loot boxes or other paid random items to disclose the odds of each item before purchase. Google Play has the same rule.
- **Belgium:** the Gaming Commission ruled in 2018 that paid loot boxes are gambling. Several big games switched them off there.
- **The Netherlands:** the gambling authority said in 2018 that some loot boxes broke the law and fined EA; the highest administrative court overturned that fine in 2022. Unsettled, and lawmakers have talked about a ban.
- Others (the UK, Australia's age ratings, parts of the EU) keep looking. For a small app it's legal risk for little gain, and random paid rewards sit badly next to a fitness habit. If randomness is wanted, keep it free and show the odds anyway.

**Recommendation:** Telemetry in the subscription, with the skill and hull caps above and the same training rate for all. Direct-purchase cosmetics. A season pass once there are enough rowers. No currency sales, no loot boxes, no paid power beyond the capped subscription line.

*(Not legal advice; check the current store rules and local law before selling anything.)*

---

## 13. Open for him

- The name, TELEMETRY, and the words: Keep, SAFE / WILD / DEEP, Static, Volt, Ember, Prism, Flux, Nova, J (joules), Skiff, Barge, Cutter, Hauler, web, strike, Hiss, Spike, Warden, Echo.
- Black field or white field as the default (the prototype has both; black first).
- Whether the free line is "skills to III, Skiff and Barge", or something else, or no line at all.
- Whether losing a ship should cost more (no insurance in DEEP?) or less.
- Two-slot casting as a module, or not at all.
- Whether Telemetry replaces the crawler, sits beside it, or waits behind the kart race (BUG-JUICE.md "Order to build").
- Server: start on polling (like Row Club), or go straight to a Durable Object.

## What the prototype does and doesn't do

**Does:** the field and the Keep; SAFE, WILD and DEEP with police; four rock tiers and Flux clouds; the Nova and its Warden; three pirates with hit-and-run; webs, strikes, outlaw flags, immunity, CALM; four hulls, seven modules, fitting while docked; wrecks with insurance and a free Skiff; drones; docking, refining at your Refining level; a market of orders with the Echoes (sell to bids, buy asks, list and wait, prices moving); six skills trained by effort meters; a fleet with JUNO (no friendly fire, +10% mining, she webs pirates near you); four Echoes with their own targets, hulls and fits; LOCK, charges, four-NEUTRAL warp; a 30-minute row clock with speed-up; DEMO with a pace slider and a smart option; black and white fields; near and far cameras; the end card. Your pilot is saved in that browser (Wipe pilot resets it).

**Doesn't:** networking; a universe that outlives the page (rocks and Echoes reset each row; only your pilot persists); corporations beyond the one fleet toggle; two-slot casting; the force curve; seasons; sound. The free/subscriber line isn't modelled.

---

## Owner's first look, Dec 1: read from the seat

His words: "remember we're on the rower ... our UI options have to be a little careful and limited ... all the feedback that we talked about for the game, like the dungeon crawler game, and we got to apply it here ... some of the UI elements are going to be really difficult to see, and ... we might not be able to keep track of all those currencies at the same time."

What that means for the next pass (the crawler's lessons, mobile/DESIGN.md rounds 70-71 and 104):
- **Read from 3 to 6 feet.** Few numbers, big. On the water: the haul, the pace against the target, the time left. Nothing else always on.
- **One currency on screen while rowing.** Ore by tier, materials and J stay in the station screen (docked, between rows). Rowing shows one number: what you're carrying home.
- **No words over the field.** Names, tags and labels on rocks and ships go; colour and size carry tier and threat.
- **The four pull buttons are for the browser only.** On the erg the pull is the control; the pad becomes a one-line legend, as the crawler's walk legend is.
- **Both ways up.** Upright: the field fills the top, the three numbers sit under it. On its side: the field fills the screen, the numbers in one line along the top, as the crawler's HUD does on its side.
- **One thing happens at a time:** a cast, a hit or a warp gets the screen-wide flash and its name, as the crawler's casts do; the rest waits.
