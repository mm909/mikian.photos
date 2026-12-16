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
| Drag factor chart on a row's analytics, only when the drag moved (range 3+); profile tab pressed on Stats goes to the gallery | Review.tsx DragAlong, erg/dragAlong.ts; Profile.tsx | His look (12-15, dec15-drag) |
| Live races / lobbies (Race under the plus, codes, start-time wheels, heats, director sheet) | RowScreen.tsx `lobbies`, RaceLive.tsx | Step 2: join flow, the hourly race, spectate list → one-rower view (12-15 round, dec15-races) |
| The hourly race (10K every hour × 5) | RaceLive.tsx, lobbies.ts | Step 2 |
| Workout picker and write-back: ungated in code 12-15 (dec15-writeback), reaches the store app at the next production publish | WorkoutPicker.tsx, RowScreen.tsx, erg/workout.ts | His gym re-test 12-15, then publish |
| Intervals as one workout (no reset at a new interval, no LOG/DISCARD in a rest, WORK / REST rows on the row's page, totals = work), write-back waits for the PM5's answer and reads the type back; Settings › Developer › Simulations › Intervals 8 × 30 s / 30 s; the interval indicator on the live monitor is drawn only (shots/1215e-intervals) | erg/model.ts, erg/workout.ts, erg/ble*.ts, pm5/simIntervals.ts, Review.tsx (dec15-intervals) | His gym re-test on a real PM5; his pick on the indicator |
| Race day 2 remote (race from anywhere at a set time, team, double) | RaceDay.tsx, RaceDayEvent.tsx | Step 4 |
| Race day waves are lobbies (a wave opens the race screen: Opt in, your PM5, + Add erg; the phone spectate list; test wave in 5 min) | RaceLive.tsx, RaceSpectate.tsx, RoomErgs.tsx, Settings › Developer › Simulations | Step 4, a real PM5 on the test wave |
| Race day wave, gym-test fixes (12-15e): rowers only in PM5 pairing (no SkiErg/BikeErg); SHOW ON THE RACE · N racers live and FAKE ROWERS ON EMPTY ERGS; SEND A WORKOUT (any workout, the picker) to every paired erg; ergs admin-only; the race room's countdown (quiet 15 s, red 3-2-1 GO); the race room's list before the gun, connect then opt in at the foot, opt in writes the 5K; the racer's monitor with the race module; WATCH THE RACE follows the wave on the water | RoomErgs.tsx, erg/roomErgs.ts, RaceLive.tsx RaceWave, RaceDayEvent.tsx | His gym re-test with a real PM5 and a SkiErg in reach (dec15-wave) |
| One race day page (events tab, See your entry, search, Settings all open it in ROW Dev; iris preloaded; summary, Change, Opt out) | RaceDayEvent.tsx | Race day iteration |
| Race screen, TV wall, stream overlay, follow link with a simulated race | RaceLive.tsx, lobbies.ts | Step 2 |
| Simulations (a rower live, a race mid-race with 300, race day mid-race) | Settings › Developer › Simulations | Dev tool: stays |
| Connect test (several PM5s at once; 5 worked 12-15, 10 untested) | Settings › Developer › Connect test | Dev tool: stays |
| Ergs (every PM5 we have data from) | Settings › Developer › Ergs | Dev tool: stays |
| Replay the end of a row | Settings › Developer | Dev tool: stays |
| Add me (races, director) | Settings | Step 2 |
| Events tab second pass (M2D with the blue 2, yours / 100K and EVERYONE, race day 1 white on black in Past, race day 2 and races on top with LIVE / Live in N min) | Events.tsx | His look |


| The race room: one screen a race (connect, opt in, closes 30 s out, the quiet 15 s, red 3-2-1-GO, the monitor with the race on it: place big and the boats either side over the pace, the field with your own paces the page after; OPT OUT then log to the last stroke or discard; an early start noted on the results, not a DQ; the field for watchers, share (code on a private race only), results; a race ends on all home / connected home / limit) and a race in 2 minutes | RaceRoom.tsx, live/RaceModule.tsx, RaceSpectate.tsx, RowScreen.tsx RaceMonitor; lobbies.ts judge | A real PM5 and two phones; dead touches after the gun fixed blind (12-15e, dec15-racein) |
| Spectating one rower, five looks (ROW header, LAST 500 M · ALL, running average, force curve scrubbed); the store app keeps look 1 as it was | Settings › Developer › Spectate look; live/Looks.tsx | The owner picks a look |
| Events tab: Events and Races apart (Switch / Sections / Strip), Past in the bell's place, race card four looks, race history with places, dark-mode card edges | Settings › Developer › Events tab; Events.tsx, RaceCards.tsx, lobbies/races | The owner picks a split and a card (12-15, dec15-events3) |
| The connected screen's five other looks (2 Panel, 3 Two doors, 4 Race first, 5 Night, 6 Badge); look 1 Lobby is live | Settings › Developer › Connected screen; Connected.tsx, lobbyLook.ts | The owner picks a look (12-16, dec16-connect) |
| The monitor's ← BACK to the connected screen and the END page (the Monitor `lobby` prop), Discard keeping the PM5 | RowScreen.tsx Monitor `lobby`, useErg.ts drop | The END page round (dec16-endrow); a real PM5 for Discard-keeps-connected |
| PM5 DUMMY and PM5 DUMMY · 5K UNDER WAY (a PM5 already 2,400 m into a 5K, for joining mid-piece) first in the list of monitors | erg/useErg.ts DUMMY, DUMMY_MID | Dev tool: stays |
| Arcade, hidden by its switch (off) | Settings › Developer › Arcade; arcadeFor | January or later |

## Gone live
- 12-16 (dec16-connect): the connected screen for every rower (the Lobby look, the logo with the blue, the RACE bar, the TELEMETRY badge with the PM5's number and its light, its sheet sliding up); the connect page (the telemetry card: rowing now, the next race or your month; Connect your rower; Log by hand; how to connect behind the ?); joining a PM5 mid-piece (no write, no reset, counted from the monitor's own meters); the plus's log slides and swipes away under the finger. The old store-app "What are you rowing" screen is gone.
- 12-15 (published, production updates 524e1824 and 4c05e3f1): the end of a row (climbs past places, NEW BEST without the slam and on a row opened later too, a tap opens the bests, the reading in a TELEMETRY box, log by hand looks like the end of a real row, work per stroke drops the stray stroke); watching one rower live (LIVE TELEMETRY, bigger scrubbable graphs, the watcher lands on the row's page at the end); the events tab (cards; its race day card opens the sign-up on the store app until race day's next round); Board shows a dash, not X; the race day console's entry note to admins only.
- 12-16 (dec16-racer, with the next publish): watching one rower live is the monitor (version 1) for everybody, from the feed and from a race, TELEMETRY at its head (Watch.tsx, RaceLive.tsx RacerSheet, App.tsx); in a race it swipes right back to the race, lets you switch to any racer after the gun and after the finish, and turning MONITOR / MORE STATS closes the open graph. The racer's own pages in the race room (live/RacerPages.tsx): PACE with the place once and the boats either side in seconds, no OPT OUT on it (← BACK asks it); RACE with the field in seconds; both redrawn on their side. They go out with the race room (RACES' gates).
