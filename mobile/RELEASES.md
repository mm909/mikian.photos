# ROW releases

How the app changes (owner, 2026-12-13; CLAUDE.md "Fixes now, features on Saturday").

- **FIX**: something broken for rowers. Built, pushed and published to all four channels at once.
- **FEATURE**: new or changed behaviour. Built in ROW Dev behind `devFor` (mobile/src/arcade/gate.ts) or its own flag, and listed below under **Waiting**.
- **Friday**: a PDF of every Waiting feature, with screens and what to try, sent to the owner. He tries them in ROW Dev.
- **Saturday morning**: the features he passed have their gate lifted in one commit and one publish (ota.sh, all four channels), and move to **Shipped** with the date. Anything he didn't pass stays in Waiting with his note.
- ROW Dev is also where the owner's admin tools live, permanently. The store app shows him exactly what rowers see.

## Waiting (in ROW Dev, not in the store app)

| Feature | Gate | Since | Status |
|---|---|---|---|
| Backyard row: 10,000 m every hour on the hour, hosted like a race; released as one feature, on his word only | `devFor`; site `BACKYARD_LIVE` | 12-17 | Built; no real PM5 yet |
| One + with a menu; races in search and in the stories | `devFor` | 12-17 | Built |
| OPT IN, the middle tab (events as cards, pop open, swipe back) | `devFor` in App.tsx | 12-12 | Layout redo agreed (D's big card, larger cards with a top 3, Past events page); not built |
| Race day 2 page in the app (singles/doubles pick, view your entry) | `devFor` in RaceDayEvent.tsx | 12-13 | Built |
| Race day 1 results in the app | via OPT IN | 12-12 | Built |
| Races (were lobbies): start, join, invite, password | `devFor` in RowScreen.tsx; site `LOBBIES_LIVE` | 12-12 | Built as lobbies; renamed to races 12-13; the one-flow plus sheet is not built |
| Ergs on this phone (were room ergs), up to 10 PM5s, assign racers | admin, Settings › Race day | 12-12 | Built; two real PM5s untried (Monday 12-15) |
| Set every erg to a piece (2K/5K/10K) over Bluetooth | inside Ergs on this phone | 12-13 | Built; untried on a real PM5 |
| Remote racing on race day 2, live race screen, stream overlay | site `REMOTE_LIVE`; admin | 12-12 | Built; Upstash in prod unconfirmed |
| Race director: live view, Start in 10 s, big screen, computer join | — | 12-13 | Proposed (.claude/race-director-2026-12-13.pdf) |
| Row readings: two sentences atop a row's analytics | `devFor` in Review.tsx | 12-14 | Built; ten kinds checked by scripts/reading-check.ts |
| Replay the end of a row (Developer › End of a row) | `devFor` in Settings.tsx | 12-14 | Built; admin tool, stays in ROW Dev |
| Race director 12-14: start sheet (typed distance, public/private, code + share link), random digit codes, heats on one code with the ergs config sheet, This wasn't me, follow link /race/CODE, TV + overlay links in the director's settings; dev Simulations and Ergs | `devFor`; site `LOBBIES_LIVE` | 12-14 | Built (wt-director) |
| The month: the peak card and page (sky to the top, 1226 and the day squares, stats on white), the months over as the same card on their own mountains, each month its own colours and season; presents on M2D's card, a checkered flag on race day's, heads by the month's number, cuts .25M / .5M / 1M, the split as the tag from 250K, the month's stats under its board | `devFor` in App.tsx and Events.tsx (`monthLook`) | 12-16 | In the 1.5.0 store builds (his yes to the store sheet, 12-17); reaches the 1.4.0 phones with the next production publish. The presents and flag on the other cards are still `devFor` |
| Arcade | `arcadeFor` | 11-24 | Held until January or later |

## Shipped

| Date | What |
|---|---|
| 12-18 | FIX, three from the usability audit (.claude/usability-audit-2026-12-18.pdf): Stats reads again the moment a row is logged (it kept the old total until the app was reopened); a refused row says why under the LOG ROW head, not at the foot where the keyboard is; a row logged for an earlier day says one date, the day it was rowed, on its square and on its page |
| 12-17 | Round 12-17, to all four channels ("Send it"), 8640558F: the log screen as his screenshot (next race, or your own row), races slide in, the start sheet folds, headers all ink; the race card with a head, races at once, pull to refresh, race from anywhere for everyone; the room's one menu, rowers taken out, overlap said on OPT IN; heart rate; one look for watching |
| 12-16 | FIX: the race day 2 card on the events tab says Opt in, not Sign up |
| 12-13 | FIX: Google sign-in opens the account chooser at once; no water on the sign-in; a launch with no signal no longer signs you out |
| 12-13 | FIX: the store app shows the owner exactly what rowers see (admin tools only in ROW Dev) |
