# ROW on the App Store: the listing, ready to paste

Drafted 2026-11-22 from what the app does today (owner: "work on the listing text as well"). Every block is under Apple's limit for its field; the count is beside it. Change the words freely; the limits are the only hard edges.

Lines marked **YOURS** need something only you have.

## The listing

**Name** (30): `ROW`
If the name is taken: `ROW: Rowtember` (14).

**Subtitle** (30): `Log, race and read every row` (28)

**Promotional text** (170, can be changed any time without a review):

> Connect your rowing machine, row, and read what the piece says about you: how steady you were, where your push peaks, and where you stand against everyone else. (160)

**Keywords** (100, commas and no spaces):

```
erg,indoor,rowing,machine,ergometer,split,stroke,rate,100k,challenge,workout,log,pace,force,curve
```
(97) Left out on purpose: `concept2` and `pm5`. They are somebody else's trademarks, and Apple can reject keywords for that. They are in the description, where saying what the app works with is allowed.

**Description** (4,000):

```
ROW is where indoor rowers log their meters, read their rows, and row the 100K.

LOG EVERY ROW
Log a row by hand, or connect a Concept2 PM5 monitor over Bluetooth and let the app read the piece as you row it. Every row takes two photos: you, and the monitor. Your meters add up on your profile for the month and for all time.

ROW WITH THE MONITOR IN YOUR HAND
While you row, the app shows your average pace, your pace now, your meters and your time, and the finish you are on pace for. Set a distance on the monitor and you can race it: your own past rows and the rowers you follow start beside you, and you watch yourself pass them or get passed.

READ THE ROW AFTERWARD
A row recorded from the monitor gets a full read, in plain English and in pictures:
- How steady: two scores out of 100 that are not about speed, one for holding your split and one for repeating the same stroke.
- Pace along the piece, rate and length, the force curve of your average stroke, and the work in every stroke.
- Coaching: up to four things to do on the next row, each one worked out from this row's own numbers.

SEE WHERE YOU STAND
Swipe any chart to lay your row over everyone else's. Is your split steadier than most? Does your push peak earlier or later? Do you take more strokes, or longer ones? Each chart says where you stand and which way is better, and opens a page of questions about what that says about you and how to move it.

THE 100K
Every month, rowers opt in to row 100,000 meters. The board shows who is on pace and who has made it. Stats show the whole field: how far a typical row is, how long a 5K takes, when people row.

FOLLOW ROWERS
A feed of every row, the rowers you follow first. Like, comment, reply and tag. Share a row as a sticker for your story. Keep your account private if you would rather approve who follows you. Block, mute and report are on every rower and every row.

ROWTEMBER
ROW is the home of Rowtember, the September 100K, and of its race day.

YOUR DATA
No location. No advertising. Delete your account, and everything in it, from Settings at any time.

Works with the Concept2 PM5 monitor. Concept2 and PM5 are trademarks of Concept2, Inc.; ROW is not affiliated with Concept2.
```

**What's new** (first version): `The first version of ROW.`

**Category**: Health & Fitness. Secondary: Sports.

**Copyright**: `2026 Mikian Musser`

**URLs**
- Privacy policy: `https://www.rowtember.com/row100k/app-privacy`
- Terms (put it in the description's licence field or leave Apple's standard one): `https://www.rowtember.com/row100k/app-terms`
- Support URL: **YOURS**. Apple wants a page where a person can reach you. The terms page names `row@rowtember.com`; a short support page of its own would be better, and is a new site page.
- Marketing URL (optional): `https://www.rowtember.com`

**Screenshots**: iPhone only until the iPad build ships. With the iPad (the `ipad` branch), a 13-inch iPad set is required too; see IPAD.md. iPhone: at the 6.9 inch size: 1320 by 2868, or 1290 by 2796. Six that tell the app in order:
1. The board, mid-month.
2. The feed, a row with its photo.
3. The monitor's race page, mid-row.
4. A row's analytics: the time, the read, how steady.
5. A chart flipped to AGAINST EVERYONE.
6. A profile.
**YOURS**: taken on your phone, from the live app, so the rows and faces are real.

## Notes for the reviewer

Paste into App Review Information. The value in angle brackets is the Developer password you set in the app (see "Before you submit"). App Store Connect also asks for a user name: write `Developer` there; the app asks for the password only.

```
SIGNING IN
The app signs in with Apple or with Google. For review there is also a demo account that opens with a password alone:
on the Profile tab, press "Developer sign-in" under the sign-in buttons, and enter
  Password: <DEVELOPER PASSWORD>
It is rower 000, "Developer", already full of a year of real rows and photos. Anything you change in it (a row logged, a like, a comment) is seen by this account alone and is put back the next day; Settings > Reset this account puts it back at once.

THE ROWING MACHINE
The app reads a Concept2 PM5 rowing machine monitor over Bluetooth. Without one:
press + (top left), then "Run a demo row" under the three steps. A simulated 5,000 m row plays in about two minutes.
One lane of its race is a rower named SAMPLE ROWER, marked LIVE: it is simulated on the phone to
show how another rower on the water at the same time looks, and is nobody's data.
Swipe sideways for the monitor's other pages. When it ends, press "See its analytics" to open the
full read of that row. A demo row is not saved or posted.
Bluetooth is used only to talk to the rowing machine. The app does not use location.

LOGGING A ROW WITHOUT A MACHINE
Press +, then "Log by hand": meters, time, and two photos from the library or the camera.

USER CONTENT
Rowers post rows with photos, descriptions and comments. On every row and every rower, the three
dots open Report, Block and Mute. Reports are mailed to us at once and acted on within 24 hours;
we can remove a photo, a row or a rower. The terms, linked on the sign-in screen, allow no abusive content.

DELETING AN ACCOUNT
Profile, the menu at the top right, Settings, Account, Delete account.

CONTACT
row@rowtember.com
```

## App Privacy (the "nutrition label")

Answer "Yes, we collect data". Nothing is used for tracking, and nothing is shared with advertisers or data brokers. Every type below is **linked to the user** and collected for **App Functionality**.

| Apple's type | What it is in ROW |
| --- | --- |
| Contact Info: Name | The name from Apple or Google, and the rower's display name |
| Contact Info: Email Address | From Apple or Google (Apple's can be a relay address) |
| User Content: Photos or Videos | The two photos on a row, the profile photo |
| User Content: Other User Content | Row titles and descriptions, comments, the bio |
| Health & Fitness: Fitness | Every row: meters, time, pace, and the monitor's telemetry (rate, power, force curves, heart rate when a strap is paired) |
| Health & Fitness: Health | Height and weight, if the rower enters them (seen only by them) |
| Identifiers: User ID | The account's id |
| Identifiers: Device ID | The push token, if notifications are allowed |
| Usage Data: Product Interaction | Follows, likes, blocks, mutes, reports |
| Other Data | Birthday, if entered |

Not collected: location, contacts, browsing or search history, purchases, financial info, diagnostics from an analytics kit, advertising data.

This matches the privacy page as it reads today. If the page changes, change this with it.

## Age rating

Apple works the rating out from a questionnaire; answer what is true of the app:
- User-generated content: **yes** (rows, photos, comments), with report, block and removal.
- People writing to each other: public comments and replies under rows, **no private messages**.
- Advertising: none. Gambling, contests with money: none. Unrestricted web access: none.
- Violence, sexual content, profanity, drugs, horror, medical treatment: none from us. Fitness tracking only.

Expect something above the lowest rating because of the user content. The privacy page already says ROW is not directed at children under 13.

## Other questions App Store Connect asks

- Export compliance: the app uses only standard HTTPS. `ITSAppUsesNonExemptEncryption` is already `false` in `app.json`, so the question should not come up.
- Sign in with Apple: yes, offered beside Google.
- Advertising identifier: not used.
- Price: no charge to download. When the subscription is sold in the iPhone app it has to be an Apple in-app purchase, set up here with its own review.

## Before you submit

1. **Set the Developer password in the app**: signed in as yourself (an admin), Settings > Developer password, 8 characters or more. Only its digest is kept; nobody, you included, can read it back, so a forgotten one is set again. No host settings needed. Until one is set the Developer sign-in refuses everybody.
2. **The mailbox** `row@rowtember.com` has to receive mail: the policy, the terms and these notes all name it.
3. **The store build must carry today's code.** It takes updates from the `production` channel: `npx eas-cli@latest update --channel production --environment production --platform ios --non-interactive --message "<what changed>"` from `mobile/`, or a fresh `build --profile production`.
4. **Upload**: `npx eas-cli@latest submit --platform ios`, then try the build in TestFlight before pressing Submit for Review.
5. After the review: nothing to clean up. The Developer account puts itself back the next day, and nobody else ever saw it.

## Version 1.1, which goes to Apple as 1.5.0 (prepared 2026-12-11; nothing built or sent to Apple)

Asked, the day Apple approved the first version (build 8, app version 1.4.0): new store screenshots and a banner that match the app page on the site, and 1.1 ready; ask before building or submitting, since that is a new review.

**Screenshots**: `store/1.1/iphone-01-together.png` to `iphone-08-friends.png`, 1290 by 2796 (Apple's 6.9 inch size, which it scales down for the smaller phones). They are the site's app page (`src/app/row100k/app`): its heads and lines, its type (Archivo Black, Archivo, Space Mono), the water blue, its phone frames and its screenshots (`public/row100k/app-landing/`), the telemetry and race pages white on black as the page's telemetry band is. In order: Row together (the stats tab), Every stroke, live (the PM5 pace), See all the work you have done (how steady), A coach after every row (the numbers and coaching), No more digging for your best 5K (the bests), Race yourself and others (the race), Row 100K in a month (the board), Row with your friends (the feed). No address or handle on any of them. Drawn by `store/shots.html`, rendered by `node store/render.mjs`; change the words there and render again.

**No "no advertising"** (owner, 2026-12-11: "The App Store description says 'no ads', but ROW is going to run ads. Take that out of the 1.5.0 store text ... It goes to Apple with the 1.5.0 version, together with the new screenshots, not before"). The one place it was said is the description's YOUR DATA line, "No location. No advertising."; the promotional text, the keywords and the screenshots never said it. The live listing above stays as Apple has it until 1.5.0 goes in.

**Promotional text**: unchanged from the listing above. **Keywords**: unchanged.

**Description** (4,000), for 1.5.0: the listing's above with the YOUR DATA line cut to `No location. Delete your account, and everything in it, from Settings at any time.` Whole, to paste:

```
ROW is where indoor rowers log their meters, read their rows, and row the 100K.

LOG EVERY ROW
Log a row by hand, or connect a Concept2 PM5 monitor over Bluetooth and let the app read the piece as you row it. Every row takes two photos: you, and the monitor. Your meters add up on your profile for the month and for all time.

ROW WITH THE MONITOR IN YOUR HAND
While you row, the app shows your average pace, your pace now, your meters and your time, and the finish you are on pace for. Set a distance on the monitor and you can race it: your own past rows and the rowers you follow start beside you, and you watch yourself pass them or get passed.

READ THE ROW AFTERWARD
A row recorded from the monitor gets a full read, in plain English and in pictures:
- How steady: two scores out of 100 that are not about speed, one for holding your split and one for repeating the same stroke.
- Pace along the piece, rate and length, the force curve of your average stroke, and the work in every stroke.
- Coaching: up to four things to do on the next row, each one worked out from this row's own numbers.

SEE WHERE YOU STAND
Swipe any chart to lay your row over everyone else's. Is your split steadier than most? Does your push peak earlier or later? Do you take more strokes, or longer ones? Each chart says where you stand and which way is better, and opens a page of questions about what that says about you and how to move it.

THE 100K
Every month, rowers opt in to row 100,000 meters. The board shows who is on pace and who has made it. Stats show the whole field: how far a typical row is, how long a 5K takes, when people row.

FOLLOW ROWERS
A feed of every row, the rowers you follow first. Like, comment, reply and tag. Share a row as a sticker for your story. Keep your account private if you would rather approve who follows you. Block, mute and report are on every rower and every row.

ROWTEMBER
ROW is the home of Rowtember, the September 100K, and of its race day.

YOUR DATA
No location. Delete your account, and everything in it, from Settings at any time.

Works with the Concept2 PM5 monitor. Concept2 and PM5 are trademarks of Concept2, Inc.; ROW is not affiliated with Concept2.
```

**Banner**: `store/1.1/banner.png`, 1920 by 1080 (an in-app event card or any wide spot), and `store/1.1/feature.png`, 1024 by 500 (Google Play's feature graphic). The fold of the site's page: ROW TOGETHER and three phones.

**What's new** (4,000): 
```
The race day 2 sign-up, in the app: singles or doubles, the places left, and a card to share.
Search opens on race day while sign-up is open.
Scrub the all-time meters graph on your profile to see your meters on any day.
A shorter sign-up: your board and birthday, with height and weight side by side.
```

**The icon** (owner, 2026-12-11, of the two side by side on his home screen: "the dev app icon looks so much more crispy ... Let's just make sure it's included in the 1.5 update"). Build 8's iPhone icon came from `assets/ROW.icon` (an Icon Composer file, which iOS draws in its own style; the curve came out thin). ROW Dev's is a flat picture, `assets/icon-dev.png`. `app.json` `ios.icon` is now `assets/icon.png`, the same flat mark without the DEV band, so the 1.5.0 build has ROW Dev's icon. An icon is part of the build: it changes on phones only with 1.5.0, never over the air. `ROW.icon` is kept in the repo, unused.

**2026-12-17: the runtime no longer follows the version.** `app.json` is `version` 1.5.0 with `runtimeVersion` fixed at `"1.4.0"`: 1.5.0 changed no native code (the icon only), so one publish still reaches the 1.4.0 and 1.5.0 store apps, the Android app and ROW Dev. Raise `runtimeVersion` only with a build that changes native code. The paragraph below is how it was before.

**The version number.** Apple's next version must be higher than the one it has, and build 8 went in as 1.4.0, so the next one cannot be 1.1.0; it can be 1.5.0. Raising `version` in `app.json` also changes the runtime the over-the-air updates are stamped for (`runtimeVersion` follows the app version), so build 8 would stop taking updates published after it. Raise it in the commit that goes with the build, after the last update meant for build 8 is published, never before.

## Builds, versions and updates: what needs Apple (2026-12-11)

- **Version** (`version` in `app.json`, now 1.4.0): the number the App Store shows. It is also the app's *runtime version*: an over-the-air update reaches only installed builds of the same version.
- **Build number** (8, 10, …): EAS counts every build it makes. Build 8 is the App Store app (production channel). Build 10 is the owner's test build (preview channel). Both are version 1.4.0.
- **Over the air, no Apple review**: any change to the JavaScript, the screens and the images they load. Publish to `production` and every store install gets it on its next two opens. Everything in this repo so far is that kind of change.
- **Needs a new build, and for the store app a new App Store review**: a native module added, removed or upgraded, a permission, the icon, anything else in `app.json`, an Expo SDK bump. Raise `version` in the same commit, so the old builds do not take code they cannot run.

**ROW Dev**: a build of the `preview` (or `development`) profile is ROW Dev (`app.config.js`, `APP_VARIANT=dev`): its own bundle id (`com.rowtember.app.dev`), the name ROW Dev and an icon with a DEV band, so it installs next to the store app. It listens on `preview`. The flow: publish to `preview`, try it in ROW Dev, then publish the same commit to `production`.

```
# once, to make ROW Dev (then install it from the link EAS prints)
npx eas-cli@latest build --profile preview --platform ios
# every change: try it
npx eas-cli@latest update --channel preview --environment preview --platform ios --non-interactive --message "<subject>"
# then ship it to the store app
npx eas-cli@latest update --channel production --environment production --platform ios --non-interactive --message "<subject>"
```
The first ROW Dev build asks EAS to register the new bundle id with Apple and make its signing and push credentials; that needs no App Store review. Internal distribution means the phone has to be registered with EAS (`eas device:create`), as it was for build 10.
