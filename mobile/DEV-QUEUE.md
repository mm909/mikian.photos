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
| Workout picker and write-back: ungated in code 12-15 (dec15-writeback), reaches the store app at the next production publish | WorkoutPicker.tsx, RowScreen.tsx, erg/workout.ts | His gym re-test 12-15, then publish |
| Intervals as one workout (no reset at a new interval, no LOG/DISCARD in a rest, WORK / REST rows on the row's page, totals = work), write-back waits for the PM5's answer and reads the type back; Settings › Developer › Simulations › Intervals 8 × 30 s / 30 s; the interval indicator on the live monitor is drawn only (shots/1215e-intervals) | erg/model.ts, erg/workout.ts, erg/ble*.ts, pm5/simIntervals.ts, Review.tsx (dec15-intervals) | His gym re-test on a real PM5; his pick on the indicator |
| Race day 2 remote (race from anywhere at a set time, team, double) | RaceDay.tsx, RaceDayEvent.tsx | Step 4 |
| Race day waves are lobbies (a wave opens the race screen: Opt in, your PM5, + Add erg; the phone spectate list; test wave in 5 min) | RaceLive.tsx, RaceSpectate.tsx, RoomErgs.tsx, Settings › Developer › Simulations | Step 4, a real PM5 on the test wave |
| Race day wave, gym-test fixes (12-15e): rowers only in PM5 pairing (no SkiErg/BikeErg); SHOW ON THE RACE · N racers live and FAKE ROWERS ON EMPTY ERGS; SEND A WORKOUT (any workout, the picker) to every paired erg; ergs admin-only; the race room's countdown (quiet 15 s, red 3-2-1 GO); the race room's list before the gun, connect then opt in at the foot, opt in writes the 5K; the racer's monitor with the race module; WATCH THE RACE follows the wave on the water | RoomErgs.tsx, erg/roomErgs.ts, RaceLive.tsx RaceWave, RaceDayEvent.tsx | His gym re-test with a real PM5 and a SkiErg in reach (dec15-wave) |
| One race day page (events tab, See your entry, search, Settings all open it in ROW Dev; iris preloaded; summary, Change, Opt out) | RaceDayEvent.tsx | Race day iteration |
| Several ergs on one phone for a race (a race's Settings › Ergs on this phone: pair, who's on each, a workout to all) and Heats | RaceDirector.tsx RaceSettings, RoomErgs.tsx `race`, erg/roomErgs.ts | His test in the room with real PM5s (12-16, dec16-races) |
| Race day as a race (Start a race › RACE DAY: an ordinary race named Race day, drawn black; race day 2's own night unchanged) | Lobbies.tsx OpenSheet `raceday`, lobbies.ts markRaceDay | His test in the room; then moving the night onto races (12-16, dec16-races) |
| The racer's monitor in a race, a real PM5 end to end (connect in the room, write-back, the gun, opt out); dead touches after the gun fixed blind 12-15e | RaceRoom.tsx, RowScreen.tsx RaceMonitor | Live with the races 12-16; a real PM5 and two phones still to see it |
| Simulations (a rower live, a race mid-race with 300, race day mid-race) | Settings › Developer › Simulations | Dev tool: stays |
| Connect test (several PM5s at once; 5 worked 12-15, 10 untested) | Settings › Developer › Connect test | Dev tool: stays |
| Ergs (every PM5 we have data from) | Settings › Developer › Ergs | Dev tool: stays |
| Replay the end of a row | Settings › Developer | Dev tool: stays |

| Spectating one rower, version 1: the monitor (TELEMETRY head, LIVE and the clock on the page, METERS ROWED · EXPECTED FINISH, boxes open their graph, MORE STATS, the piece bar, the race module); the racer sheet is the same view; the store app keeps today's view | live/Monitor.tsx, live/RaceModule.tsx; Watch.tsx, RaceLive.tsx RacerSheet | His look, then live (12-15: "the next round sending it to live") |

| Spectating one rower, five looks (ROW header, LAST 500 M · ALL, running average, force curve scrubbed); the store app keeps look 1 as it was | Settings › Developer › Spectate look; live/Looks.tsx | The owner picks a look |
| The connected screen, two looks (Question / Lobby): back ← and swipe right, the PM5 dot top right (Disconnect in it), races you can still opt into ranked by rowers in and time to the gun, Start a race; the row's end is a page (End: meters, time, Log, Discard), no buttons over the monitor at a rest, no Resume later, ← BACK asks Log or discard; Discard keeps the PM5 connected | Settings › Developer › Connected screen; Connected.tsx, RowScreen.tsx Monitor `lobby`, useErg.ts drop | The owner picks a look; a real PM5 for Discard-keeps-connected (12-15, dec15-lobby) |
| Arcade, hidden by its switch (off) | Settings › Developer › Arcade; arcadeFor | January or later |

## Gone live
- 12-15 (published, production updates 524e1824 and 4c05e3f1): the end of a row (climbs past places, NEW BEST without the slam and on a row opened later too, a tap opens the bests, the reading in a TELEMETRY box, log by hand looks like the end of a real row, work per stroke drops the stray stroke); watching one rower live (LIVE TELEMETRY, bigger scrubbable graphs, the watcher lands on the row's page at the end); the events tab (cards; its race day card opens the sign-up on the store app until race day's next round); Board shows a dash, not X; the race day console's entry note to admins only.
- 12-16 (dec16-races, not yet published): the races page (+ › Races, the connected screen's race callout: open races, a code, + START, Connect your rower / Opt in on each card, empty: Start a race and Connect your rower); one race card everywhere (plain, race day black, LIVE in the telemetry mark with the leader's meters big, carried on each second); starting a race at any minute without a PM5 (Repeat every hour with it); the race room (opt in with a PM5, the closed line, the share made simple, the race's Settings off the watching screen); the spectator view (leader, ahead by, finish first); the events tab with Events | Races (the Switch) and the plain card; Settings › Privacy › Others can add me to races; the site's LOBBIES_LIVE true.
