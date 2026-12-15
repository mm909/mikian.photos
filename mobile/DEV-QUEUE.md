# In ROW Dev, not in the store app

Owner, 2026-12-15: "Keep track. I want to make sure we don't leave anything in dev, like we lose it."

Every feature built behind `devFor` (src/arcade/gate.ts) has a line here until it goes live. When one goes live, move it to the bottom list with the date. `bash mobile/scripts/dev-vs-live.sh` lists the commits in dev and not live.

## The order (owner, 12-15)
1. Watching one rower live → store app (12-15 round).
2. Live races you can join: "I'm setting up a race in 5 minutes, you can join me"; the 10K every hour on the hour.
3. Alongside it: the workout written to the PM5 (What are you rowing: 5K, 10K, intervals) and write-back.
4. Then race day remote.

## Still in dev
| What | Where | Waiting on |
|---|---|---|
| Live races / lobbies (Race under the plus, codes, start-time wheels, heats, director sheet) | RowScreen.tsx `lobbies`, RaceLive.tsx | Step 2: join flow, the hourly race, spectate list → one-rower view (12-15 round, dec15-races) |
| The hourly race (10K every hour × 5) | dec15-races | Step 2 |
| Workout picker, What are you rowing (shows only after a PM5 connects) | WorkoutPicker.tsx, RowScreen.tsx | Step 3 |
| Workouts written to the PM5; every recording says what was rowed | erg/workout.ts, pm5/csafe.ts | Step 3, a real-PM5 test |
| Race day 2 remote (race from anywhere at a set time, team, double) | RaceDay.tsx, RaceDayEvent.tsx | Step 4 |
| One race day page (both doors open it; iris preloaded; summary, Change, Opt out) | dec15-raceday | Race day iteration |
| Race screen, TV wall, stream overlay, follow link with a simulated race | dec15-races | Step 2 |
| Simulations (a rower live, a race mid-race with 300, race day mid-race) | Settings › Developer › Simulations | Dev tool: stays |
| Connect test (several PM5s at once; 5 worked 12-15, 10 untested) | Settings › Developer › Connect test | Dev tool: stays |
| Ergs (every PM5 we have data from) | Settings › Developer › Ergs | Dev tool: stays |
| Replay the end of a row | Settings › Developer | Dev tool: stays |
| Add me (races, director) | Settings | Step 2 |
| Arcade | arcadeFor | January or later |

## Gone live
- 12-15 (this round, publishing): the end of a row (climbs past places, NEW BEST without the slam, a tap opens the records, the reading in a TELEMETRY box, log by hand looks like the end of a real row, work per stroke drops the stray stroke); watching one rower live (LIVE TELEMETRY, bigger scrubbable graphs, the watcher lands on the row's page at the end); the events tab (cards); Board shows a dash, not X; the race day console's entry note to admins only.
