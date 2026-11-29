# ROW on the iPad

Owner, 2026-11-29: "We could also look for iPad support ... make sure it just looks good ... I have an iPad so I can test it ... it needs to be iPad friendly too, because ... someone could put their iPad there [on the rower], especially if they like the game."

Built 2026-11-29 on the `ipad` branch. Not pushed, no build made, nothing sent over the air.

## What changed

- `app.json`: `ios.supportsTablet: true`, `ios.requireFullScreen: false`. The version stays **1.4.0** (see "The version" below).
- `src/layout.ts`: the one place for the iPad's numbers. Every rule is the phone's own number until the screen is tablet-sized (600 points or more on its short side). A phone looks the same as before.
  - **The column.** The app was a 560-point column, centred. It is now `MAX_W` 680 on a big screen, centred, with the paper either side: the feed, the profile, settings, the forms, every page opened over a tab (`App.tsx` paneW, `Profile.tsx`, `RowPage.tsx`, `ShareMenu.tsx`, `EditRow.tsx`, `RowClub.tsx`).
  - **The bars.** The top bar sits in the column. The floating tab bar keeps a phone's size, 460 at its widest, in the middle of the column.
  - **Grids gain columns.** Explore is three across on a phone and four on an iPad (`gridCols`). A profile's grid of rows is three on a phone and four on an iPad, shown 32 at a time so the last line fills. The Locker was already five across past 560.
  - **Sheets are cards.** On an iPad the short-choice sheet (`Social.tsx` Sheet: the three dots, report and the rest), the comments, and the two calendars (Posters, the log form's day) are a card in the middle of the screen with every corner round. On a phone they come up from the foot as before.
- **While the monitor holds the screen** the app's column is let go, so the monitor fills an iPad. The arcade-or-free-row picker and the log form after a piece keep to the column.
- **The live row** (`RowScreen.tsx` Monitor and Main, `GhostRace.tsx`). Every word and figure on the pause, pace and race pages is a phone's times `k` (`monitorScale`). `k` is 1 on a phone, about 1.7 on an iPad mini and 1.9 on the bigger iPads. The figures still shrink to fit their line, never break it. The race's boats and course grow by the same `k`. On an upright iPad the course runs up the page, as it does on an upright phone. Before, any page 520 or wider ran across.
- **The crawler** (`src/crawler/Crawler.tsx`). The world was already drawn at a whole-number scale of the screen, about one pixel of art to five points on an iPad, so it stays crisp. The HUD (health, the room, the pips, the hallway report, the titles, the end card) is a phone's times `hudScale`: 1 on a phone, up to 1.7 on an iPad.
- **Turning** (`src/orient.ts`). On a phone, nothing changed: the app stays upright except the monitor. **An iPad turns everywhere.** Here is why:
  - iPadOS lets an app hold one way up only if it gives up Split View and Slide Over (`UIRequiresFullScreen`).
  - Apple deprecated that switch in iOS 27. Expo's own config plugin now says it "no longer opts an app out of resizing".
  - An iPad app that supports multitasking must list all four orientations, or App Store Connect refuses the build (ITMS-90474). With `supportsTablet: true` and `requireFullScreen: false`, Expo's prebuild writes all four into `UISupportedInterfaceOrientations~ipad` by itself.
  - The column reads the same either way up, so nothing is lost by letting it turn. The app checks once whether it is on a tablet (`TABLET` in layout.ts: `Platform.isPad` on iOS, a short side of 600 or more on Android). On a tablet it unlocks once at launch, which also clears the upright start the `expo-screen-orientation` plugin gives it. After that it never locks.

## Native build or over the air

| Change | How it reaches the iPad |
| --- | --- |
| `supportsTablet`, `requireFullScreen`, the iPad's four orientations | **A new native build only** (they are Info.plist keys: `UIDeviceFamily` gains 2) |
| layout.ts, the column, the bars, grids, cards, the monitor's and the crawler's scale, the iPad unlocked | JavaScript: over the air, or in that build |

Until the new build is installed, the iPad runs the iPhone app in iPhone mode. In that mode `Platform.isPad` is false and the screen is an iPhone's size, so the JavaScript in this branch draws exactly what a phone draws there. **It is safe to send over the air to 1.4.0 before the iPad build exists.** It changes nothing on any phone, and nothing on an iPad in iPhone mode. The web build does change: on a desktop browser the column is 680 and Explore is four across.

## The version

- Runtime policy is `appVersion`, so a build's runtime is its version, 1.4.0.
- The iPad change adds no native module, only Info.plist keys. So a new 1.4.0 build with `supportsTablet` runs the same JavaScript as the 1.4.0 phone builds, and updates sent to 1.4.0 keep reaching all of them. **No version change is needed for the runtime.**
- EAS keeps the build number (`appVersionSource: remote`, `autoIncrement` on production), so a new build under 1.4.0 gets a new build number by itself.
- App Store: a store version has to be higher than the last approved one. 1.3.0 is the reviewer's, so 1.4.0 can be the store version that brings the iPad. If 1.4.0 itself is ever approved as a phone-only store version, the iPad store version becomes 1.4.1. 1.4.1 would also be a new runtime, so updates would then go to 1.4.1 builds separately.
- **Once a store version with iPad support is released, a later version cannot drop the iPad.** Apple does not allow removing a device family from an app on the store.

## Shipping it

1. **Register the iPad for internal builds.** The `preview` profile is internal (ad hoc) distribution, which only installs on registered devices.
   - Run `eas device:create`, pick the website method, and open the link on the iPad. It installs a profile that sends the iPad's UDID to EAS.
   - Run `eas device:list` to check that the iPad is there.
2. **Build.** Run `eas build -p ios --profile preview`. EAS asks to put the newly registered iPad on the ad hoc provisioning profile; say yes. Install from the build page's QR code on the iPad.
   - Or skip registration and go by TestFlight: `eas build -p ios --profile production`, then `eas submit -p ios`. TestFlight installs on any iPad signed in with a tester's Apple ID. Note that the production profile is on the `production` channel.
3. **Look at it**, upright and on its side:
   - the feed, a profile, Explore, a row's page, settings
   - the three dots (a card now)
   - comments
   - the log form's calendar
   - a demo row on the monitor: pause, pace, race and the crawler
   - Split View, with the app at a third and at half of the screen: a narrow window is a phone's layout
4. **The store version**, once the current review is done. The new version needs iPad screenshots (below) before it can be submitted. Then submit it from App Store Connect as usual.

## App Store iPad screenshots

- **Required:** once the build supports the iPad, App Store Connect requires one set for the **13-inch iPad display**. The smaller iPad sizes are made from it. Without it the version cannot be submitted.
- **Sizes accepted for 13-inch**, in pixels, portrait or landscape:
  - 2064 × 2752 or 2752 × 2064 (iPad Pro 13-inch, M4)
  - 2048 × 2732 or 2732 × 2048 (iPad Pro 12.9-inch)
- **1 to 10 screenshots**, PNG or JPEG, RGB, flattened with no transparency. The same set serves every language unless one is given per language.
- **The 1024 × 1366 point window** used for the checks below is a 12.9-inch iPad. At 2× it is exactly 2048 × 2732, so a screenshot from the iPad simulator at that size, or from the owner's iPad if it is a 12.9-inch or 13-inch, can be uploaded as it is. A smaller iPad's screenshots are the wrong size and would need re-framing.
- **App previews** (video) are optional.
- **Which six**, the same story as the iPhone set in STORE.md: the board, the feed, the monitor's race page mid-row (on its side, as it would be propped on the rower), a row's analytics, a chart against everyone, a profile. The race page and the crawler are the iPad's best pictures.
- **YOURS:** taken from the live app on the iPad, so the rows and faces are real.

## Checked, and not

- `npx tsc --noEmit -p .` clean.
- **Looked at on the web build** in headless Chrome at 1024 × 1366 and 1366 × 1024, with no server. Every `/api` call was answered inside the browser: a pretend signed-in admin for `/me`, "offline" for the rest. Nothing reached the live site or any database. Screenshots are in `.claude/ipad/` in the main repository.
  - The shell: the 680 column, the top bar, and the tab bar at 460 in the middle.
  - The mode picker before a row.
  - The demo row, free and arcade, upright and on its side: pause, pace, race, the crawler.
- **NOT seen with data**, because there was no server: the feed, profile, Explore, row page, settings, the sheets and calendars. These are reasoned from the code, not looked at.
- **NOT seen on an iPad.** These depend on iPadOS and can only be checked there:
  - the orientation unlock
  - Split View and Slide Over
  - the Modal cards over a real keyboard
  - a hardware keyboard on the comments card
  - the crawler's HUD over its world
- Left as they were:
  - The stories viewer (`Recap.tsx`) and the photo viewer fill the whole screen, as Instagram's do on an iPad.
  - The lifted card (`lift.tsx`) was already capped at 440.
