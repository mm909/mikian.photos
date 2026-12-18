# Row app: design notes

A running record of the walk-through with the owner. Nothing here is built until he says start.
Three kinds of line: **DECIDED** (his words), **PROPOSED** (Claude's recommendation, waiting on a yes), **OPEN** (a question).

Started 2026-11-20. Rounds 2 and 3 folded in the same day.

## Where the build stands

Pass 1 was built on 2026-11-20 (uncommitted at the time of writing). How it is put together is in `README.md`.

- BUILT and checked in a browser against the live data (read only): FEED, BOARD, STATS, PROFILE (own and anybody's), the shell with four tabs and LOG A ROW, the lifetime total and tag on the profile.
- BUILT and checked with the simulator: the numbers-only monitor, upright and sideways, its four swipe pages, the 10-second milestone line (his 2:01 example gives −2.0 s for 20:00), the row surviving a trip to another screen.
- BUILT and checked against a sandbox server by script: logging a row with two photos, and the erg recording tied to it.
- NOT DONE in pass 1:
  - Google sign-in on the phone itself (the server half exists; the button needs a Google iOS client id and the first phone build).
  - The demo copy of the live database. The sandbox used for building is the old sample namespace, not a copy of prod; the copy needs a branch made in Neon.
  - Photo upload from a browser on the app's dev port (the storage bucket refuses that address). Unaffected on a phone and on the site-served web build.
  - Anything on a real phone or a real PM5.
  - Editing or deleting a logged row from the app, and the settings page (name, Instagram): still website only.
- CHANGED on the site to make this possible: the profile, board and feed pages now call shared files for their numbers (same output), sign-in accepts an app token, and six routes were added under `/api/row100k/app/`. Saving an erg recording stays admin-only in production, as the erg pages are.

### Pass 3, built 2026-11-21 (uncommitted at the time of writing)

Search, following, private accounts, block, report, the following feed and the notification centre. How each rule was built is under **Social** and **Notifications** below.

- BUILT and checked by script against a local sandbox database, 39 checks (`npm run check:social`) and 8 (`npm run check:notify`), all passing: search by name, handle and number; follow at once (public) or by request (private); accept and decline; the bell per rower; the following feed; a private page locked for a stranger and for a signed-out visitor, open for an accepted follower; a private row refused by its id; a private rower still on the board; block in both directions; report; the settings; told when a followed rower rows; one "passed you" line a day.
- BUILT and looked at in a browser at phone width: the two glyphs in the top bar (search, the bell with its count), the notification centre with a request's ACCEPT and DECLINE, search, a private profile with REQUESTED, the MORE menu, the report sheet, settings, the EVERYONE / FOLLOWING chips.
- The website's own feed and rower page read the same rule, so a private rower's rows are gone from the site too.
- NOT DONE:
  - PUSH to the phone. The server half exists (a phone registers a token at `/api/row100k/app/push`; every line is also sent through Expo's free push service, in production only). The app half needs the `expo-notifications` package and the first phone build, and cannot be tried in a browser.
  - Reports on the site's moderation page. A report is stored (`RowReport`) and mailed to the owner the moment it is made; nothing lists them on the site yet.
  - Anything on a phone.
- NEW TABLES, six, all additive: `RowSocialSetting`, `RowFollow`, `RowBlock`, `RowReport`, `RowNotification`, `RowPushToken`. They reach the live database with the production build that carries this code, and not before. Until then this branch's sandbox runs on a local database (`scripts/dev-app-db.mjs`, README).

### Round 8, 2026-11-21: his read of pass 3, and what changed the same day

All DECIDED (his words, spoken), and BUILT unless marked. Where a line here disagrees with something further down, this one is the later word.

The shape of the app:

- "I really like how Instagram's app is set up." The top bar is PLUS (log a row) on the left, ROW in the middle, the BELL on the right. "The Log a row button can be condensed into just a plus."
- The bottom is five glyphs, no words: feed, search, board, stats, profile. "If we have that blue square in the back, then have it slide, animate, across from one to the other."
- The bell's count sits inside the bell, which fills with the blue: "I don't like the square used for the number."
- On a profile the mark becomes the rower's number: "ROW turns into 001 ... a nice little animation." Built as three wheels rolling over, the middle one keeping the blue.
- On your own profile the right of the bar is the three-line menu, which opens SETTINGS; on somebody else's it is three dots (block, report). "Settings should probably just be like ... how do they have it on Instagram." Settings no longer appear in the notification list.

The board: "the board is just for seeing the 100K challenge, like rankings."

- CUT: the viewer's own metres big and blue at the top, with "X m to 100K" and "X m behind Y", and with it "N rowers passed you since you last looked" (asked for in round 7; gone on his word here; it could come back as a line in the notifications). "There's no blue large number callout on the board on the website. So let's not have it there in the app either."
- CUT: "THE NOVEMBER 100K · 51 IN" and the "# ROWER METERS" heads. Kept: the dateline with its squares ("fine for now"), the tier names ("fine for now").
- STANDING INSTRUCTION, also in the repo's `CLAUDE.md`: "please reference the website before you try to redesign a UI."

Search: "rower 01, first name, last name, meters, Instagram handle. That's it."

- No follow button on a line (the line opens the rower), no PRIVATE label, no FOLLOWS YOU, no tinted rows. The right of each line is the rower's lifetime metres (not shown for a rower lights out is hiding).

The profile: "we really just reference the website."

- CUT: the all-time line with the lifetime tag and the metres to the next ("the 250K ... at least how it's presented here, it doesn't make sense"), the PRIVATE label, the underlines on the two counts, the MORE word.
- The name is one line, shrunk to fit, cut short only if it still will not: "the name can't be on 2 lines."
- FOLLOW moved to the right of the followers / following line, small, with the bell beside it once following.
- The big number shows one faint zero in front, not a fixed seven wheels: "only show 7 digits if there's 6 digits worth of meters rowed."
- Rank on a profile stays within the rower's own division: "on your profile we can show of your gender."
- OPEN (his, musing): colouring the rower number by lifetime metres in place of the tag ("is there enough cool colors to color their rower number? Is that crazy?"); and the profile's top split Instagram's way into sessions, following, followers ("that would be something. But until then, that's fine").

Notifications and settings:

- CUT: a line every time a followed rower logs a row. "Let's just remove that top one. You can't get notified when someone logs a row. That's fine." What is left: PASSED (one a day), FOLLOW, REQUEST, ACCEPTED. The bell on a rower's page stays ("we want users to be able to turn off notifications from that").
- A follow request is one line with CONFIRM and DELETE at its right ("looks like a high school computer science student made it", of the first try).
- The stock switch is gone; the switch is drawn in the app's own shapes ("the beige background with the blue and the green dot, not good").
- DARK MODE, to look at: "does the app look terrible if it's dark mode? Let's see"; "I would like a dark mode version ... it's that matte blue is what we currently have." A switch in SETTINGS, kept on the phone, off unless switched on (cream stays the default). Ink ground, cream type, the site's on-ink blue `#1A90D4`.

The owner's tools: "give me the ability to remove posts and photos ... sometimes maybe I don't remove the row, but I remove the photo"; "I need to be able to delete a rower." Shadow banning: not now ("is this really worth it?").

- At the foot of any row, for an admin only: REMOVE PHOTO 1, REMOVE PHOTO 2, REMOVE THIS ROW, each asking once.
- In the three dots on a rower, for an admin only: DELETE THIS ROWER, which wants the rower's number typed first. It takes their whole log and cannot be undone from the app.
- Removing a row and deleting a rower are the site's existing routes; removing one photo is new (`/api/row100k/app/moderate`).

Going live: "commit what's there now to live, then work on it, then commit again and push to live." Both pushes went to main on 2026-11-21. The app itself is still in development: the web build is unlisted, and the routes only it writes through (follow, block, report, settings, notifications) answer admins only in production until he says it is live (`SOCIAL_LIVE` in `src/app/api/row100k/app/social.ts`).

### Round 9, 2026-11-21 (night): his second spoken read, and what changed

All DECIDED (his words), BUILT unless marked. Later than round 8 where they disagree.

The frame:

- The bottom bar copies Instagram's: "white on black icons, rounded bars at the bottom, a highlight that follows each of the buttons. Everything's nice and rounded." The first icons were "a little interesting ... not really sure what it's meant", so they are now the usual pictures: house, glass, podium, rising line, person.
- The roll of the mark is to be used more ("one of the coolest transitions ... how can we make that a thing in other places?"): LOG on the log screen, the rower's number on a row's page, and every meter anybody has rowed on the stats tab (with the M in the blue).
- A screen opened over a tab "should swing in from the right", and "I obviously want to swipe to go back a page".
- No spinner for a thing already seen ("why is there a loading screen, especially after we've seen it once?"): every answer is kept while the app is open and drawn at once; the tabs, settings and notifications are read ahead as the app opens.
- Switches: "like the Apple on-offs, but I don't want it to be green ... a little oval". Dark mode: "not bad ... I just don't like it a lot"; left as it is.

The feed: "I want one page that can forever scroll just like every other social media site, and I want it to consider my friends or who I'm following first, and then everyone else."

- One list, no EVERYONE / FOLLOWING buttons. BUILT as: the last seven days of the rowers I follow (and my own), newest first, then everybody else. Seven days is Claude's number.
- No day heads with their totals. Meters and figures above the photos. No arrow on the figures.
- Three dots on every row: the row, the rower's page, follow or unfollow, notifications on or off, MUTE (new: leaves their rows out of my feed and nothing else), report. For an admin, remove a photo or the row sits in the same sheet ("that doesn't belong there", of links at the foot of the row page).
- A photo opens both on black with a swipe between them, an X at the left and the three dots at the right.

Following and notifications:

- The bell for a rower is OFF until turned on ("it's off by default"), from the three dots on their page or on a row.
- "Let's make sure we're not sending any emails to anyone. Let's just do on-phone notifications for now." Nothing in the app's social layer mails a rower. A report still mails the owner.
- My own FOLLOWING list has a button to unfollow on each line.

The profile:

- Bests after the field, and only the ones rowed. The erg section stays for now and each line opens its row.
- Under the big number: "Meters · November 2026", the month being the menu. No "hours on the erg" there, no rank, no 100K club, no LOG A ROW button.
- Small photos on each line of the log.
- The two standings (average row, average pace) sit side by side.
- Charts: touch and drag reads them out; long tails are cut but never one of the rower's own rows; chart titles are plainer. The pace chart is by row, the last 20 with 50 and ALL to widen, pace labels every 10 seconds, far outliers left out and said so.
- OPEN (his): "there should be a way for us to denote the prestige of rowers."

A row's page: name and date in two tight lines, the meters and the pace as the two big numbers, stickers behind a SHARE button. The stickers open on one screen, swiped through, with COPY and SHARE. The lights-out sticker is out of every menu.

Board: WARMING UP is one line ("this many rowers warming up for this many meters"). Stats: no month-and-total stamp at the top; SEE THE WHOLE BOARD under the top fives; the two hour charts together. Search: the keyboard comes up, and with nothing typed it lists the ten with the most lifetime meters.

Logging: the time is one field as on the website; both photos picked in one visit, the frames unlabelled; "meters" spelled the American way everywhere. Default titles say the month's ordinary name, and old "Rowvember #n" titles print as "November #n" (nothing stored is changed). The monitor says ON PACE FOR m:ss and shows the split now to the second; the line that said seconds to give up for a mark is gone; the pace page has labels on both axes.

NOT DONE from this round: shareables on the stats page; the cause of stickers looking blacked out after a row (not found).

### Round 10, 2026-11-22: his third spoken read

All DECIDED (his words), BUILT unless marked.

- PROFILE PHOTOS: "I think the answer is yes, we do profile photos. Okay, set it up." A rower sets one in SETTINGS; it shows beside their name in the feed, search, people lists, notifications, a row's page and their profile. With none, their initials in the blue ("what happens when someone doesn't fill it out?"). Stored as `avatarKey` on `RowSocialSetting`; the owner can take one down from the three dots on a rower. Public like a name, private account or not.
- The feed's rows are CARDS: "there needs to be some depth ... right now it looks very flat ... each post needs to be carded."
- Sheets (the three dots) "animate up from the bottom."
- Search: the top ten wear the board's bars, the first full and the rest in proportion; the mark on that tab reads SEARCH with a blue glass after it.
- Stats: FULL RANKINGS is its own page, one table, men and women together, with the month and the record as the two words at the top ("a different view"). KDE charts on the stats tab show every row as a mark under the curve. The pace chart's foot is in meters rowed, not dates.
- A photo in a profile's log opens the viewer over every photo in the log, older ones after it.
- Row page: the "logged by hand" sentence is gone. Stickers were slow because every sticker request rebuilt the rower's whole profile; that is now done once a minute per rower, and the page fetches the stickers as it opens.
- NOT BUILT, on his own second thought: the meters rolling up beside a name in the feed ("I feel like that is not a good idea. I feel like it'll be too much. I could be wrong though").
- LEFT ALONE: the owner's remove tools ("it's definitely okay enough"), dark mode ("I am not sure what to do about dark mode there, but it looks okay").

### Round 11, 2026-11-22: his fourth spoken read

All DECIDED (his words), BUILT unless marked.

- SEARCH: the field is in the top bar with the blue glass at its left ("maybe that's where the search text box actually goes"); the keyboard waits to be asked for and goes away when the list is dragged ("the same behavior as Instagram"); clearing shows the ten at once; a RECENT section of the rowers lately opened from search, kept on the phone.
- Every screen's name in the bar is in the mark's bold face with ONE letter in the blue ("always have one item blue in it ... retain that same font"): the first O, or the middle letter.
- No spinner when switching tabs ("it looks like the data's already there"): the spinner is for a pull only.
- The three dots over a row's photos open their sheet OVER the photo ("shouldn't go back to the page"). Signed out, the sheet says to sign in to follow or report.
- SHARE: on the rower's own profile at the right of the handle line; in a row's three dots on the feed; in the sticker viewer SHARE is at the left and COPY at the right and filled ("copy should be the primary"); a press beside the sticker closes it.
- TWO NEW STICKERS, from his description of another sports app's: THE RECEIPT (a line a figure with dots between: meters, pace, time, and watts and rate off an erg, the date) and 500 M SPLITS (a bar a split, the fastest whole; erg rows only). He asked for "like 3 of them, and then we can go from there"; the third is waiting on the screenshots he said he would send.
- Feed cards: corners less round; the meters at the left with the pace and time at the right of the same line.
- Full rankings: EVERYONE / MEN / WOMEN. Stats opens on ALL TIME.
- Log by hand: meters and time side by side.
- Profile photo: the phone's own crop-and-zoom step when choosing one ("I need to be able to size it").
- LEFT ALONE: dark mode's blue ("I'm just not happy with it", no direction yet). An old erg piece that was never tied to a logged row has no page to open; the ones tied to a row open it.

### Round 12, 2026-11-22: his fifth spoken read

All DECIDED (his words), BUILT unless marked.

- The board's mark is 100K, the K in the blue.
- A sideways swipe on a tab goes to the tab beside it ("on Instagram ... I can swipe").
- On the feed, reading downward folds the top bar away and draws the bottom bar in; they come back on the way up. The top bar has no rule under it. The bottom bar floats over the page.
- Photos: opening one in the feed and swiping carries on through every row's photos; a tap at the right goes on, at the left goes back; the dots at the foot are gone and a small stamp (number, name, day, meters, title) is there instead.
- A row's page has AGAINST YOUR USUAL for every row, erg or not: this row's split and length beside the rower's averages, and its place among their rows of the same distance.
- An erg piece on a profile that no logged row is tied to opens its own read. His Sep 23 5,000 m session was tied to its row ("Rowtember #83") on the live site with `scripts/erg-link.ts`; the Sep 17 one was left, on his word.
- Stickers: the splits one carries the average split; two more, THE PACE (the split, as big as the card) and THE SHAPE OF IT (the 500 m splits as a line, erg rows only). "The two stickers that you made are pretty good ... give me two more."
- NOT BUILT: a closer copy of Instagram's bar ("right now it looks more Android-like"): needs his eye on what is off. The owner's remove tools stay as they are ("nah, it's fine"). The look, light or dark: "I need to user test."

### Round 13, 2026-11-22: his sixth read, with screenshots

All DECIDED (his words), BUILT unless marked.

- THE GOAL, in his words: "my goal for the app with UI design is to get users to want to row more. I want them to be engaged ... maybe this is something I should do daily, or at least I want to hit the 100K. So we need to make making the 100K as appealing as possible."
- A BEST on a profile opens the rower's own ranking for it: every 5K by time, every 10K, every row by length, every day by meters, all time, with a word at the top to switch ("a page that ranks my rows in order of my fastest 5Ks ... we can just rank").
- The bottom bar after Instagram's, which he sent: see-through dark, a soft capsule under the open tab instead of a blue square, the rower's own face for the profile.
- The bars step aside on every tab while it is read downward, not only the feed.
- Stickers, against the other app's that he sent: THE SHAPE OF IT is scratched ("the graph on the right needs some work. Let's scratch that one"); the splits one is thin bars with the distance before and the time after, the average and the mark under them ("it just looks a little cluttered"); THE PACE stays ("I like the middle one"); two after his references, THE STACK (each figure under its name) and THE TAGS (each figure in a capsule).
- NOT BUILT: a top bar the page shows through. It folds away as a screen is read instead; a see-through one means every screen starting under it, which is its own piece of work.
- OPEN: the long lines on the profile's log that wrap (he sent the profile, where the cause was not visible); following every rower by default ("do I actually want that? Nah, it's okay").

### Round 14, 2026-11-22: like, comment, share

All DECIDED (his words), BUILT on the sandbox unless marked.

- LIKE, COMMENT, SHARE under every row, in the feed and on the row's page ("I've officially bit the bullet. I think we want like, comment, share on the posts. And that way, that's where that share button can go"). Three marks in a line as on Instagram: the heart and the bubble each with its count, then share, which opens the stickers. The blue Share pill at the top of a row's page is gone; share is the third mark.
- REPLIES ("allow me to reply to comments. I really want it to work just like Instagram's"): the comments come up from the foot of the screen; a comment has Reply under it, replies sit indented under the comment they answer (one level; a reply to a reply is filed beside it), and the field says who is being answered. Its writer, the rower whose row it is, or an admin can remove one; anybody else can report it.
- NOTIFICATIONS for them: "liked your row", "commented on your row", "replied to your comment", each leading to the row (a comment or reply with the comments up). Two new switches in settings: likes, and comments and replies. Never for a rower's own like or comment, never across a block. On-phone only, no email.
- The keyboard goes away when a rower is opened from search ("when I ... click on someone, the keyboard stays up").
- A PACE NEEDS NO UNIT ("if we're denoting a pace, we don't need to say /500"): gone from the row stickers (receipt, pace, stack, tags), from the feed card and from the row's page.
- The splits sticker loses its title; the stat line (meters, time, average) is at the top where the title was ("we actually don't need the title 500-meter splits ... let's just put the stat line at the top").
- Later the same day, of the built row of marks: "likes and comments on the left, shares on the right" (first "evenly spaced", then "off to the left I think is fine"). Counts beside the heart and the bubble; the share mark has none.
- A COMMENT CAN BE LIKED ("allow me to like comments as well"): a small heart at the right of each, its count under it; the writer is told, under the Likes switch.
- TAGGING ("allow users to add other users": "I meant tagging someone in a comment"): an @ and the start of a name brings up to five of the roster over the field; the name is written in, shows in the blue, opens that rower, and they are told ("mentioned you in a comment", under the comments switch). A reply opens on the @name of who it answers. In the database a tag is @[rower number], so it follows a changed name.
- Comments are text only ("we just need text, I think, for comments").
- "I like this round of shareables."
- NOT BUILT: who liked a row (a tap on the count); a double tap on a photo to like; the hamburger menu holding more than settings ("settings and activity", the TSP and No Shortcuts events: "we don't need to build those things right now").

### Round 15, 2026-11-22: his read of likes and comments on the phone

All DECIDED (his words), BUILT on the sandbox unless marked.

- STANDING: "when in doubt, use the Instagram layout as the standard operating procedure."
- A swipe on the stickers no longer changes tab behind them ("I have the share menu open and I swipe ... it swipes to the search"). Anything open over the screen (photos, stickers, a sheet, comments) holds the tab swipe off.
- A tap on a photo changes it at once, no slide ("it doesn't have to scroll it").
- The handle on a profile opens that account on Instagram.
- STICKERS WITHOUT THE WAIT ("I should not be waiting for anything there ... they're only changing after a row"): one request now brings the list and every sticker drawn (it was a request a sticker, each rebuilding the rower's numbers). The viewer's own newest rows are drawn while the feed is read. Kept five minutes and let go when a row is logged.
- The comment field: an arrow in a disc in place of POST ("just an arrow that says up"); the face lines up with the field; paper under the sheet so nothing darker shows at the keyboard's corners.
- A CAPTION ("a caption whenever you post ... can we do that in a tasteful way? Maybe beneath the photos"): a field on the log form, shown under the like, comment, share marks with the name before it, as Instagram does. The rower can add or change it on the row's page. Text, 500 characters.
- FILMING A REEL ("there should be a progress bar ... preview me the film ... I clicked filming and nothing's happening"): FILM IT shows a bar, then the film plays where the still was, and SHARE IT is its own press. Filmed at 720 by 1280 from the app, which takes half the time. Given up on after ninety seconds, with a sentence. The cause on the live site was not confirmed (no access to its logs); the likely ones are the minute a film is allowed and a share sheet that a browser will not open twenty seconds after the press.
- "I really like how the best page turned out." Searching for another rower from it: dropped by him ("never mind ... you just got to go to their profile").
- NOT BUILT: reels inside the share menu, beginning with one that counts up to the row's meters ("eventually, on the shareables, I'm going to want those reels"). The count-up clip exists (METERS); reels are still the owner's only.

### Round 16, 2026-11-21: his read after the first over-the-air build

Built the same day, checked on the sandbox (`scripts/rowed-check.ts`, and at phone width in a browser). His words in quotes.

- **The tabs slide.** "I want to see the pane swipe ... it's like they exist, but they're just off the screen. On my app, it just teleports there." The tab in view and the one being dragged toward are both mounted and follow the finger (`pos` in `App.tsx`). A press on the bar still goes straight there.
- **The mark leaves as it came.** "The old item that was there kind of just leaves ... settings just kind of disappears." A word of a different length rolls up and out while the new one rolls in. And every letter has its own moment ("the ATIONS ... comes up almost as one block"): the stagger is spread over the whole word (`src/mark.tsx`).
- **The feed card.** The name is ink, his own too ("it doesn't need to be blue"). The pace is to the second ("we can just leave it at 157"). Watts, strokes and drag are off the card; a row the monitor recorded wears a small ink TELEMETRY tag beside its meters ("on the same row as that 5,000 meters"). Photos have a little round at the corners.
- **TELEMETRY is the name** for what comes off the erg ("I like the name telemetry as like a product"): the section on the profile, the bar's title, the eyebrow on the log screen.
- **Log a row.** CONNECT and LOG BY HAND side by side at the foot; the three steps and the monitors found above. The demo row is off the screen ("I don't think we need it anymore").
- **Search.** The bar is the field alone, no plus and no bell. Small type over a bar is a shade darker.
- **Profile.** Followers and following stacked, figure over word. A bio under them. A bell beside FOLLOWING asks for that rower's rows. Three tabs under the ledger: ROWS (the feed's own cards, ten at a time), STATS (pace, field, bests, telemetry), 100K (the month's calendar, and every month against 100,000). The third tab was his "maybe it's something about the 100K"; it is the one to change if he wants another.
- **Settings are a list that leads to pages**: Account (photo, bio, birthday, height, weight), Privacy (private account, muted, blocked), Notifications, Appearance (dark mode). `screens/Settings.tsx`.
- **Notifications when a row is logged**, all off until turned on: the bell on one rower, "a rower I follow logs a row", "anybody logs a row" (`notifyOn`, `notifyRowed` in `lib/rowNotify.ts`). In the app's notification centre today. On the phone's lock screen they need `expo-notifications`, which is a new build and an Apple push key: NOT built.
- **Questions behind the stats.** The bell on the stats tab is a question mark; it lists questions, each a page with one big figure, a chart and plain sentences. Two to start: how many people are rowing, when do people row (`screens/Stories.tsx`, `api/row100k/app/stories`). He called them FAQs, then "really stories".
- **Stats page**: the line of mean, deviation and percentiles under the two medians of THE FIELD is gone. This was my reading of "that like little copy, isn't doing much"; if he meant something else, put it back.
- **Comments sheet**: moved by the keyboard's own height, made shorter while the keyboard is up so the row still shows over it, paper behind the whole keyboard, and no home-bar room under the field while the keyboard covers it. Only a phone can confirm these three.
- **Stickers go round**: past the last is the first, before the first is the last.
- **Reels**: seconds left count down over the still while the site films; the phone's film is 20 frames a second (a 10 second clip in about 6 s on the sandbox, from 9); under a running month total the pace is the month's, not the row's.
- **Dark mode**: the faint leading zero on the profile is lighter. Changing the look still mounts the screens afresh; with the switch on its own short page that no longer loses a place in a long one.

Not built, with why: sharing the rankings table (he set it aside), other makes of erg (needs a machine to test against; see Questions), birthday and gender from Google (two sensitive scopes that Google must review for the whole site's sign-in), more than two photos and video (after release), push to the lock screen (above).

### Round 17, 2026-11-21: the row's page, and the store

His words in quotes. Built and checked on the sandbox the same day.

- **The bars hold still at the foot of a list.** "Wants to fight you as you scroll down, and the bottom bar ... goes large, goes small, goes large." Nothing is told to the bars within a short way of the end of a list (`useScrollDir`).
- **A row is edited from its three dots.** "I really don't like the ability to edit the caption without ... clicking those three dots and then explicitly editing it." EDIT ROW in the row's menu, on the rower's own row; no word on the page writes anything. The thing written is a DESCRIPTION ("description is probably a better word"); the column is still `caption`. Changing photos from EDIT ROW is not built.
- **Every sheet stands on the keyboard** ("the keyboard covers where you're writing"): `useKeyboardHeight` in `ui.tsx`, used by `Sheet`.
- **These are ROWS**, not activities ("these can just be called rows").
- **Stickers above the reel overlays** on a row's page, a strip of them.
- **The monitor's averages** are one line, and only where the read is not shown: the read's NUMBERS carry them ("the numbers section and the erg have really similar data. Do we need both? I don't think so"). Drag factor and strokes joined THE NUMBERS.
- **ANALYTICS**, where it said saved session. **No playback** ("I don't want to support that"); the site's page still has it.
- **Each chart is a box** with a title in the head's face and ONE sentence under it, worked out from the numbers ("box these charts up a little bit ... is there anything useful we can say ... below these charts?"). A chart with nothing to say says nothing.
- **Pace along the piece** is a moving-average line, not a bar a split. **Rate and length** are moving averages with the first and last strokes cut off ("the meters per stroke dropped a lot because it finished"). **Work per stroke** has its moving average, the straight trend as a quiet dashed rule, and the moving average of his other recordings at that distance when the phone holds any.
- **The force curve** says where its peak sits and whether it is one hump or two. No "ideal" line is drawn: there is not one curve that is right for everybody, and he said "if we can infer this ... we don't need to come up with something".
- **HOW STEADY, two scores out of 100 that are not speed.** "There should be a reward to chase for being very steady ... it doesn't matter if I'm rowing a 201 or a 230." STEADY PACE: 100 less ten for every 1% the split wandered from its own average, read five strokes at a time. SAME STROKE: 100 less three for every 1% a stroke's force curve differed in shape from the average stroke. With them, the spread of every stroke's split as columns. The constants are a first guess: tune them once real rows have been scored.
- **The foot** lost its two paragraphs and gained the monitor's name, serial and firmware.

For the store, the same day ("Do all the items to get it Apple App Store ready"):

- The app's routes answer every signed-in rower (`SOCIAL_LIVE = true`).
- DELETE ACCOUNT in Settings, Account: the rower's number typed back, and everything of theirs goes.
- A privacy policy and terms at `/row100k/app-privacy` and `/row100k/app-terms`, linked from Settings and from the sign-in screen.
- Sign in with Apple: the server takes an Apple identity (`appleToken` on the session route). The button is in the build that carries `expo-apple-authentication`.
- Left for him, because only he can: an App Store Connect listing (name, screenshots, description, age rating, the privacy questionnaire), a production build and its submission.

### Round 18, 2026-11-21 (afternoon): his spoken read of the phone build

His words in quotes. Built the same day; what was looked at in a browser on the sandbox is marked SEEN, the rest is typechecked only and wants his thumb.

- **100K tab.** A month pressed under EVERY MONTH is the month the calendar above shows ("if I click on one of those, then the calendar above it should update"). Worked out from the log already read; the page does not read again. SEEN.
- **EDIT ROW is a page, with everything on it** ("I need to be able to edit all of the things about it ... we'll allow them to edit the meters and time, even on telemetry ... add and remove photos and edit caption"; of the old sheet: "it kind of like glitches ... the keyboard is still covering the place where you type"). `screens/EditRow.tsx`: description first, at the top; meters and time; title; the two photos, each swapped from the library or the camera, or taken out (a row still saves only with two). It comes up a moment after the menu has gone. Saves through the site's own edit route. SEEN, a save included.
- **Reel overlays.** Opening a clip plays it at once: the five-second version at ten frames a second, as fifty small frames on one picture (`REEL_STRIP` in `erg/reel/serverReel.ts`, `&strip=1` on the reel route; about a tenth of a second to paint, 250 KB). It keeps playing while the site films and after. The clips are swiped through and go round, as the stickers do. The count of seconds left is beside the bar, not over the picture. SEEN moving; the swipe wants a phone.
  - His questions, answered: the film is made on the SERVER (the site paints every frame and encodes an MP4), not on the phone; the phone's film is 720 by 1280 at 20 frames a second, the site's studio 30; a film costs a few seconds of server time, which is nothing at this size.
  - THE FILM ITSELF plays on the phone once it is made ("we've already made it, so we should play it"), from build 1.2.0 on: `expo-video` went in the same evening, with the first production build, and `app.json` went to 1.2.0 with it. A 1.1.0 build keeps what it has and takes no code published after this. NOT SEEN on a phone.
- **Analytics.**
  - THE READ is under the head's figures, where the line of strokes, watts and drag was ("instead of that text ... we can have the read here"); those figures are in THE NUMBERS.
  - Cut, on his word: "as the monitor read it" on the drag; "Not about speed"; STROKES TO SETTLE and SECOND HALF; "read five strokes at a time"; the sentence explaining the score; "it does not know how fast the piece was".
  - RATE AND LENGTH wears its two lines beside their names (a blue line, a dashed grey one) in place of "rate solid, length dashed".
  - THE FORCE CURVE IS TWO CARDS: a swipe brings AGAINST EVERYONE, the rower's average stroke over the average stroke of every real recording, each as a percent of its own peak, with where each peaks ("what should it be at? Like how far away am I?"). `api/row100k/app/field`: one curve a rower, then the rowers averaged, kept half an hour. It says how many rows and rowers are in it, and says so when the field is under five rowers. NOT SEEN: the sandbox has no real recordings.
  - COACHING replaces WHAT NEXT ("a specific call to action for what to do next row, like a cue or a reminder"): at most four, numbered, each a thing to do in bold and the row's own numbers under it: pacing (with the steady score as the reason when it needs nothing: "let's support that by saying like what my consistency is"), rate against length, a warm-up when the work per stroke peaks well into the piece (his own example), where the push peaks. The rate chart's sentence ends on what to do next row. SEEN.
  - A SPLIT PRESSED in the table draws the pace, the rate and length and the work per stroke from that split's strokes alone; a blue bar over the charts says which and brings the whole piece back. SEEN.
  - The foot is packets, strokes, and the monitor.
  - NOT BUILT, his to decide: THE READ written by a language model ("is that a crazy cost? If it's not a crazy cost, then let's do it"). It is not a crazy cost (a fraction of a cent a row, written once and kept). It needs an API key of his on the server, and the privacy policy has to say a row's numbers go to a model, so it waits on his yes.
- **Profile.** Followers and following side by side, figure then word ("0 followers, 3 following, but side by side"). SEEN.
- **A finger on a chart does not change tab** ("if I'm scrubbing on the charts, then we shouldn't change pages"): `scrub` in `ui.tsx`.
- **RACE DAY 5K on THE BESTS opens every race-day result** in order of time, the rower's own line marked ("we can just show all the results from race day ... it's okay if it's a little different"). `api/row100k/app/raceday`.
- **Loading is breathing blocks, not a spinner** ("I'm still looking for those like flashing boxes"): `Skel`, `SkelPage`, `SkelCards` in `ui.tsx`; after six seconds a line says the signal may be slow, with TRY AGAIN.
- **The mark.** A word of another length leaves fast and is gone before the new one starts ("make sure the animation of the item leaving the top finishes before the animation of something new coming in ... move faster or wait. Probably a combination of both"). QUESTIONS wears its Q in the blue.
- **Three more questions** ("take that as free rein to add a couple more"): how many make the 100K, how far a typical row is, how long a 5K takes. SEEN.
- **The contact address** on the app's policy and terms is `row@rowtember.com` ("this should be just row@rowtember.com for now"). The mailbox has to exist before a store reviewer writes to it.
- LEFT AS IT IS: the TELEMETRY tag ("this is fine"), the stickers and the overlays menus ("looks pretty good").

## Follow the website's look

- DECIDED (round 6, 2026-11-20): the app's screens follow what the site already settled on. "I would strongly encourage you to review the current site for style guides and UI/UX ... I dont like the 'the 100k' header, we dont have that on the site, we also use a different ui to select what record and time frame we are looking at. Those things we have already iterated on while designing the website can come over."
- DONE the same day: board, stats, profile and feed rebuilt from the site's own pieces (`mobile/src/site.tsx`): the dateline with a square a day, word menus on a dotted rule for the month and the record, the lead figure with its holder line, tinted tables with dashed rules, the by-day calendar, the profile nameplate, odometer and ledger, the feed strips.
- Rule for new screens: look at the site's version of the thing first and bring its layout over; invent only where the site has nothing (the live monitor, the lifetime line).

## The journey of one row (round 6)

His walk-through, in his order. Each step says what the app does today and what is proposed.

1. BEFORE THE ROW: opens the app to check stats, current metres, who has passed them, how many more they need.
   - Today: FEED opens first; BOARD shows place and metres; PROFILE shows the month and all time. Nothing says who passed you or how far to the next person.
   - PROPOSED: a "your line" at the top of BOARD: place, metres this month, metres to 100K, the gap to the rower above, and who passed you since your last row.
   - OPEN: which tab the app opens on.
2. DURING: pulls out the phone, connects the erg, rows with the screen on, showing performance targets.
   - Today: connect, then the numbers-only monitor with the line to the next 10-second mark.
   - PROPOSED: the screen stays awake for the whole row; the app remembers the last monitor and offers it first.
3. RIGHT AS THEY FINISH: submits the row.
   - DECIDED: LOG and DISCARD are not on the rowing screen. "Put the log x meters and discard on a sep screen (swipeable) and or have them only pop up when the rower is either just starting or just finished, prob just finished."
   - DONE: both. While rowing the screen is numbers only. The buttons come up by themselves when the monitor says the piece is over, when the connection drops, or when the metres have stood still for six seconds. They are also always on the last swipe page.
   - The two photos sit between the finish and the animation (the server will not take a row without them). OPEN: see questions.
4. THE ANIMATION: their metres going up, and who they have passed.
5. THE SHAREABLES MENU.
6. THE ROW'S STATS: everything from this row if the erg was connected; "prob the same screen but with less stats if they didnt".
7. THEN they might share the stickers and the reel video overlays.
   - PROPOSED for 4 to 7: one page for a row. Opened fresh after logging it plays the animation at the top, then the share strip, then the stats; opened later from the feed or a profile it is the same page without the animation. Every row gets one, erg or not.

### Answers, round 7 (2026-11-20)

- DECIDED: the app opens on the BOARD.
- DECIDED: "who passed me" means since you last opened the app.
- DECIDED: the two photos stay required with the erg connected, and the photo step stays as it is: a slot opens the library, CAMERA beside it takes one. The camera is not opened for the rower.
- DECIDED: tapping a row opens that row's page ("the commentary on that row, that post row screen"), and the shareables are used from there.
- DECIDED: the stickers are the site's transparent cards. The reel overlays are videos of the numbers, made to be stitched into an edit in another app; the app does not composite onto the rower's footage.
- DECIDED: the mark on the cards is ROW ("Lets try it w/ just ROW").
- DECIDED: get the cards working whatever it takes, without adding cost if possible. Stickers first, then the reels. "The cards should be doable b/c we get them w/ strava."

### Built from round 7 (2026-11-20, uncommitted at the time of writing)

- BOARD opens first, with YOUR LINE under the dateline: place, metres, metres to 100K, the gap to the rower above, and who passed you since you last opened the app (the last board is kept on the phone and compared).
- THE ROW PAGE (`src/screens/RowPage.tsx`): after logging it opens with LOGGED (the metres count up, the month bar and the all-time bar fill from where they were, a new tag or the 100K CLUB is stamped, and the climb shows who was passed and the gap to the next rower), then the row, its photos, STICKERS, REEL OVERLAYS, the erg's averages and THE READ. Tapping a row in the feed or a profile log opens the same page without LOGGED.
- STICKERS work. The site's own card code runs on the server (`src/app/row100k/share/serverCard.ts`, `/api/row100k/app/cards` and `/card`) and answers transparent PNGs; the app shows them and hands them to the share sheet. No added service: one free package (`@napi-rs/canvas`) on the existing host. The mark on every card is now ROW, on the site's cards too, and a card that names the month says November.
- REEL OVERLAYS are built the same way: the site's reel painter run frame by frame on the server and encoded to MP4 by a free WebAssembly encoder (`src/app/erg/reel/serverReel.ts`, `/api/row100k/app/reel`). Six clips, on green, blue or black, 5, 10 or 15 seconds. A ten-second clip took about 19 seconds to film in a test off a real saved row.
- The screen stays awake while the monitor is up.
- VERIFIED 2026-11-20, later: the film route over the network, once the encoder was installed. A ten-second story clip came back as a 3.2 MB MP4 in about 20 seconds.
- NOT VERIFIED: the share sheet on a real phone; either renderer on the live host; how long a clip takes there (the route allows 60 seconds).
- Reels stay behind the erg gate: admins only in production, as the site's reel page is.

### How the site makes its shareables today (found 2026-11-20)

- Every share card, poster and reel is drawn in the BROWSER on a canvas (`src/app/row100k/share/cards.ts`, `poster/`, `erg/reel/`). Nothing on the server returns a card image or a reel video.
- A phone app has no browser canvas, so it cannot run that drawing code directly. Two ways to get the same cards without drawing them twice:
  - PROPOSED: a server route that runs the same card code and answers a PNG. The app shows the image and hands it to the phone's share sheet. One set of drawing code, usable by the site too.
  - Alternative: a hidden web view inside the app that runs the site's card code and passes the picture back.
- Reels are harder: they are recorded live in a browser tab (a canvas filmed at 30 frames a second), on a green screen for keying, and that recording does not work reliably inside an iPhone app. They are also admin-only in production today. OPEN: what the app does for reels in pass 2.
- The mark on every card comes from one place (`MARK` in `src/lib/row100k.ts`) and says ROWVEMBER in November. Under the month-names rule it should say ROW or ROWTEMBER. OPEN: which.

## Words and names

- DECIDED: "logged", never "banked". Button, banner, empty states, code names.
- DECIDED: the log button reads `LOG 5,000 M` (the live metres).
- DECIDED: months wear their normal names. The event and the app are Rowtember; the months are September, November.
  - DECIDED (round 4): the website follows. Months are spelled normally everywhere except shareables, which say ROW or ROWTEMBER. ROWVEMBER is retired as a name. Recorded in `CLAUDE.md`; the site's code has not been changed yet.
- DECIDED: the branding is ROW, and the app's icon is the ROW logo (the O in the blue; files in `public/row100k/row/`). `app.json` still says `Rowtember` as the display name; change it to `ROW` when work starts.
- DECIDED: the app is called ROW if it can be.
  - Fact to check, not yet checked: the App Store does not allow two apps with the same listing name; Google Play does. The name under the icon on the phone is a separate field and can be plain ROW either way. If "Row" is taken on the App Store the listing becomes something like "ROW: Rowtember" and the phone still says ROW. Check when the Apple developer account is open.

## Removed

- DECIDED: no daily 5k goal. Drop `dailyGoal` from the profile, the row screen and the feed.
- DECIDED: no streak. In its place, the focus is total metres rowed.
- DECIDED: no animated pace wheel on the live row. Numbers only.
- DECIDED: the feed has no header (today's metres, x of 100K bar). Just the feed.
- DECIDED: no choosing a pace or time target, for now.
- DECIDED (leaning): no likes and no comments for now. See "Social".

## One app, one build of each page

- DECIDED: nothing the website does today may be lost. Profile charts, posters, plan, settings and the rest come over, slowly if need be.
- DECIDED: build a thing once and it shows up on both. No state where the site has something the app lacks. Every page is reachable from the app.
- DECIDED: one app for everything. People download it once; other projects' pages (not only Rowtember) can be pushed into it as needed.
- DECIDED (round 3, replaces the all-shell proposal): the app should feel as native as possible and must not feel like a web page. He will say explicitly which items move into the app. He accepts the app and site being separate builds and some extra work; what he does not want is to design everything twice or be limited.
  - DECIDED (round 4): be selective. Only the pages he names are built into the app; nothing else is reachable from it. No site pages shown inside the app. The website keeps everything it has, so nothing is lost.
  - DECIDED: keep and maintain both the website and the app for now. A possible later path, not a plan yet: the website becomes a landing page and the app becomes the application.
  - What is shared so the work is not doubled: one set of server routes for the data (the site and the app read the same ones), the erg and analysis code (already copied by `npm run sync:pm5`), and one sheet of colours, type and sizes. A design decision is made once here and built in both.
  - Sign-in is native Google sign-in, exchanged with the site for the same account.

### Build order (DECIDED, round 4)

- Pass 1, in this order: profile, log a row, board, stats, feed. This is most of what the website does today.
- Pass 2: posters and shareables, the post-row screen and its animations.
- Pass 3: search, notifications.
- PROPOSED additions he did not list but the passes need:
  - Before pass 1: the demo copy of the database, sign-in, and the server routes the app reads and writes through.
  - In pass 1 with log a row: the redesigned live monitor and the photo step.
  - In pass 3 with search: follow, private, accept, block, report, the following filter on the feed. Following is useless until people can be found, so it travels with search. Block and report must exist before the App Store sees the app.
  - His to do, not code: an Apple developer account ($99 a year). Needed to put the app on his own phone against a real erg, and for notifications.
- DECIDED: other projects' pages appear only for people invited to them, switchable from settings or the profile.
  - PROPOSED: PROFILE has a YOUR PAGES list (LASD26 team, a TSP team, ...). An invite link opens the app and adds the page to that list.
- DECIDED: iPhone first.

### Site pages the app must reach (inventory, from `src/app`)

Public or rower: front, board, feed, gallery, stats, analysis, records, rower page `r/[num]` and its poster, posters, shareables, plan, settings, post (log a row), join, sign-in, race day and results, partners, raffles, shirts, blackout, erg console, erg saved sessions `erg/s/[id]`, erg sessions list, erg reel.
Owner or dev: dev stats, dev rowers, dev plan, dev posters, dev shirts, race-day results (dev), emails, moderation, signups, race admin, shirts admin, shop admin, preview, pm5 and telemetry.

## Shape of the app

- DECIDED: buttons at the bottom, LOG A ROW top right.
- DECIDED: the board stays. And the stats page must not be buried under the 100K board each month.
  - PROPOSED: four at the bottom: FEED · BOARD · STATS · PROFILE. Board and stats each get their own place, so neither sits on top of the other.
- DECIDED: a row in progress survives leaving the screen.
  - PROPOSED: the live row lives above the tabs. Leave it and a thin strip sits over the tab bar (`ROWING · 2,340 M · 9:41`); tap to return. Needs Bluetooth background mode and keep-awake.
- DECIDED: a search to find other rowers; place not settled ("probably in the top bar??").
- PROPOSED: top bar on tab roots is the ROW mark small on the left; on the right a magnifier (search rowers by name or rower number), a bell (notification centre) and LOG A ROW. Pushed pages show a back arrow and a title. Hidden on the live row.

## Live row

- DECIDED: page one is numbers only. Average pace is primary, current pace beside it, plus metres and total time.
- DECIDED: two layouts, sideways and upright. Sideways is the main one.
- DECIDED: read the set piece off the monitor (a 5k, any fixed distance) and show what they are rowing for. The parser already has it (`mobile/src/pm5/pm5.ts`, `session.ts`).
- DECIDED: no target is chosen. The app knows the distance and the pace so far, finds the milestone the rower is closest to, and says what it takes to hit it.
  - His example: 2,500 m into a 5k averaging 2:01. Elapsed is 10:05. 20:00 leaves 9:55 for 2,500 m, which is 1:59.0 per 500 m, 2.0 s faster than the average so far.
  - DECIDED: the line is the change, not the pace to hold. Under the big `2:01.0` it reads `−2.0 s FOR 20:00`.
  - The sum: needed pace = (milestone time − elapsed) ÷ metres left × 500; the line shows needed pace minus average pace.
  - DECIDED: milestones are every 10 seconds of finish time, always, at every distance.
  - PROPOSED: show the next 10 s mark faster than the projected finish. When the projection crosses a mark the line moves to the next one.
- DECIDED: other timing modes are Claude's call, or better, one catch-all "free play" monitor that always works whenever an erg is connected.
  - PROPOSED: one monitor for every mode. Average pace, current pace, metres and time always show. A set distance adds the milestone line and metres left. A set time shows the metres it is on pace for. Intervals show the current interval's numbers and count the rest down. A plain row shows the four numbers and no line.
- DECIDED: other pages swipe sideways.
  - PROPOSED pages: (2) rate, watts, heart rate, drag; (3) pace line, y axis locked to ±5 s around the average; (4) splits so far.
- DECIDED: any pace chart shows about ±5 s around where the rower is.

## After a row is logged

- DECIDED: first pass of the read is not bad. Keep it.
- DECIDED: needs a celebration: the bar filling, climbing the board, a dopamine hit.
  - PROPOSED: LOGGED screen first: metres count up, the month bar fills from before to after, the board row slides up past the names just passed ("passed 3, now 14th"), a new tag or best stamped on.
- DECIDED: needs shareables, and the video ones are the erg reels (`/erg/reel/[id]`, e.g. rowtember.com/erg/reel/latest).
  - PROPOSED: the LOGGED screen ends on the cards and the reel for that row, each with one button that saves it or hands it to Instagram.
- DECIDED: more graphs and stats, as on the erg monitor page. In the shell plan this is the site's own saved-session page (`/erg/s/[id]`), so it arrives whole.
- Split colours today (`Review.tsx:216`): green fastest, light blue slowest, ink the rest, with no legend.
  - PROPOSED: all ink, the fastest in the blue with FASTEST under it. No green.

## Photos and the feed

- DECIDED: the feed is every row so far, newest first, with no month cutoff.
- DECIDED: each entry shows name, metres, time, the photos, and the stats when the row came off an erg.
- DECIDED: photos are attached when the row is logged. Two per row at most. No video.
- DECIDED: rows can still be logged by hand. A photo is required on every row, by hand or off an erg.
  - DECIDED (round 5): exactly two photos on every row.
- DECIDED (round 5): a report function, to comply with Apple.
- DECIDED (round 5): the STATS tab is the stats page for everyone; personal stats are on the profile.
- DECIDED: an old row with no photo is left alone; the card handles a post with no photos.
- DECIDED: the feed opens on everyone, not on following.
- DECIDED: the feed can be switched to only the people I follow.
- DECIDED: photos of different shapes have to sit well.
  - PROPOSED: one photo fills a frame in its own shape, clamped between 4:5 (tall) and 1.91:1 (wide), centre-cropped past that. Two photos sit side by side, each cropped to 4:5. Tap opens the whole photo. A row with no photo is a short text card.

## Accomplishments

- DECIDED: total metres rowed is the number to lean on.
- DECIDED (to consider): a tag for lifetime metres (10K, 50K, 100K, 250K, 500K, ...) and something for hitting 100K in a month. Look not settled.
- DECIDED: he likes the ladder of lifetime-metre stamps.
  - PROPOSED: one small chip beside the name wherever a name appears (feed, board, profile), showing the highest rung reached; the ladder continues 1M, 2M, 5M. Announced on the LOGGED screen when earned.
- BENCHED (round 4): collecting months, as probably out of scope for now. Kept below for later.
- OPEN (his, unsettled): how a 100K month is marked. He wants people to want to collect months. Thoughts so far: prestige tiers that grow each time, as game profiles do (but there is no border to grow); or a gym stamp card, one stamp for every month of the year, which can then be prestiged.
  - PROPOSED, to react to: a stamp card on the profile with twelve places, January to December. Hitting 100K in a month stamps that month. The count of stamped months is the number people collect and is shown beside the name (`×7`). Filling all twelve places retires the card: it becomes one solid mark with the year on it and a fresh card starts, so the row of finished cards is the prestige. Months before the app count, from the rows already on the site.

## Social

His list, all DECIDED for the first pass unless marked:

- follow someone
- set my account private
- accept (or decline) a follow request when private
- block someone
- see only who I follow in my feed
- turn notifications on or off per person
- a notification centre
- He is unsure how much of this the first pass needs; the three he cares most about are private accounts, the feed filter, and notifications only from people he cares about.

Rules DECIDED in round 3:

- New accounts are public. Everyone starts following no one.
- A private rower still appears on the board. Their individual rows are not shown to people they have not accepted.
- A private account's page still shows: name, rower number, Instagram, total metres, hours, average split, number of sessions.
- Blocking removes someone from my feed and from my view of their profile (and mine from theirs). They stay on the board.
  - PROPOSED: private has to hold on the website too (the rower page, the feed, the gallery), or it is private in name only.
- DECIDED (round 4): anyone can see who a rower follows and who follows them.
- DECIDED: a private rower's rows are hidden from the feed and from their profile.
- DECIDED: on a public profile every chart is visible to everyone.

How it was built (2026-11-21). Each is Claude's call where his words did not settle it; say so and it changes:

- The one rule is `src/lib/rowSocial.ts` on the site. The feed, a profile, a row's page and the website's own pages all ask it.
- SEARCH and the BELL are two glyphs in the top bar, beside LOG A ROW, so the four words at the bottom stay four. Search takes a name, an Instagram handle or a rower number; with nothing typed it lists everybody in number order.
- FOLLOW is one button: FOLLOW, REQUESTED (a private rower has been asked; a press takes it back), FOLLOWING (a press stops).
- A PRIVATE page keeps the name, number, Instagram, the month's and the all-time metres, hours, average split and sessions, and shows no rows, bests, calendar or charts. A private row opened by its address answers "that row is private".
- NOBODY IS EXEMPT, admins included: an admin sees a private rower's rows by following them. (A report mails the owner what was reported, so moderating does not need it.)
- GOING PUBLIC accepts every request that was waiting. Going private keeps the followers already there.
- The FOLLOWING feed is the rowers I follow and my own rows.
- A BLOCK ends any following between the two, clears what each had been told about the other, and hides the blocker from the blocked rower's search. The blocked rower is not told; a follow they send reads as "requested" and never arrives. Unblocking does not bring a follow back.
- REPORT is on anybody else's profile (MORE) and at the foot of anybody else's row. Five reasons and an optional line. Stored, and mailed to the owner at once.
- OPEN: should the lifetime tag show beside names in search and the people lists? Left out for now: for a rower hidden by lights out it would give the month away.

Likes and comments, weighed (he asked to decide; he leans no):

- For likes: one tap, no moderation, the cheapest dopamine for the person who rowed, and something to put in the notification centre.
- Against likes: a row with zero likes looks worse than a row with no counter at all, and the crowd is small today.
- For comments: real conversation, the strongest reason to come back.
- Against comments: they need reporting, moderation and someone watching; abuse lands on the owner; quiet threads make a small community look empty.
- PROPOSED: no comments. No likes in the first pass. Leave room on the row card so likes can be added later without a redesign, and revisit once following exists and the feed is busy.

Needed whether or not there are likes:

- Fact: Apple requires any app showing other people's photos and names to offer a way to report content and to block a user. Blocking is on the list; REPORT is not and must be added (a row or a photo, sent to the owner's email, shown in the site's existing moderation page).

## Notifications

- DECIDED: one when I get passed on the board, and only when the person passing is someone I follow.
- DECIDED: frequency is at most once a day, OR whenever someone I follow rows (the two are still being weighed).
  - PROPOSED: both, as separate kinds. "Passed" is batched to one a day ("3 rowers passed you today"). "Someone you follow rowed" fires per row, only for people whose bell is on.
- PROPOSED also: follow request, request accepted, a new tag or month stamp earned. Each kind has its own switch in settings.
- DECIDED: a notification centre lists them all.
- BUILT (2026-11-21), as proposed above, both kinds, each with its own switch in SETTINGS:
  - ROWED: one line for each row by a rower I follow whose bell is on.
  - PASSED: one line a day. The first rower I follow to pass me that day makes it; later ones that day are added to the same line ("and 2 others you follow passed you"). Only on this month's board, only when both of us opted in.
  - FOLLOW, REQUEST, ACCEPTED. Requests and their answers cannot be switched off.
  - No metres in any line, so a rower hidden by lights out stays hidden; the line opens the row or the board. PASSED is not sent at all while a lights-out window is open.
  - NOT BUILT: "a new tag or month stamp earned" (the LOGGED screen already announces it to the rower).
  - The bell counts unread lines plus requests still waiting. Opening the centre marks everything read.

## Demo environment

- DECIDED: demo is a full copy of prod that can be read and written freely without changing prod.
  - PROPOSED: a branch of the live database (the host, Neon, makes a full copy in seconds that shares nothing going forward), a demo deployment of the site pointed at it, and the app switching between LIVE and DEMO from a setting only the owner sees. Refresh the copy on demand. In demo, new photos go to a separate folder and no emails or notifications go out to real people.
  - This replaces the 100 fake rowers in the `challenge` demo namespace for app work.

## Sign-in

- DECIDED: Google, the same account as rowtember.com.

## Questions waiting on the owner

See the conversation of 2026-11-20, round 2; answers get folded in above.

## Round 19 (2026-11-22): the race page, and the monitor on its side

His words, by voice. BUILT in the worktree, NOT committed, not on a phone yet (seen in the web build against the local sandbox).

- **The average keeps its tenth and stays on one line.** "The average pace number has that decimal and it doesn't fit in the box. It's two lines ... I think I'd like having the average pace decimal there." The size is cut for the face's real width and the line shrinks before it breaks (`RowScreen.tsx` Main).
- **ON PACE FOR heads the figures at the right.** It was a line under the average: "I actually want to move that just on to the right with the other stats there ... the most important stat there is probably that expected finish time." The meters to go stay under the average.
- **THE RACE is the monitor's second page** (`screens/GhostRace.tsx`, `erg/ghosts.ts`, `api/row100k/app/ghosts`). "Race yourself or different versions of your past ... race ghosts"; "even better ... racing the people that you follow ... not racing their PRs ... just a row that person had ... the closest one to this user"; "start us at the same time"; "a line art style ... thin lines"; "the boats are relatively small ... enough space between these boats ... lanes that aren't actually denoted by anything ... kind of like Frogger"; "a drone view"; "going to the right".
  - DECIDED by him: four figures and no more ("my estimated time, the time elapsed, my average pace, and the meters to go"), the finish at the top, and under the water meters to go at the left, the time in the middle, the average at the right.
  - MINE, to react to: the rower's boat holds its place 42% across and the water runs under it; a phone on its side shows about 110 m of lake, upright about 50 m; a boat is 8.2 m; the oars follow the rower's own stroke rate, a ghost's follow its recorded average; blades leave puddles; a tick every 10 m on the edges and a line every 100 m; one boat a lane where they would overlap, the nearest first, and a name only where it fits whole.
  - MINE: THE LINE under the water is his "tasteful way to be able to fit all 150 in a line": every row in the field as a tick by how far ahead or behind it is, the rower in the middle, followed rowers' ticks darker.
  - WHO IS IN THE FIELD (the route): the rower's own rows over exactly the monitor's distance (newest 200), three rows a followed rower (the ones nearest the rower's usual time), and race day's recordings for racers a recording carries. Private, blocked and lights-out rowers are left out. A row logged by hand is replayed at an even pace; a recorded one from its per-second series.
  - A set distance only. A plain row or a timed piece shows a line saying so. OPEN: what a ghost is for those.
  - NOT BUILT: the lake as a real place from above ("could we go as far as setting a scene for like a little map ... a real lake"), which he called a side idea; picking who to race; a ghost's own page from its boat.
- **A demo row by address, browser only:** `?demo=5000&speed=6` starts the simulator as the log screen opens. `node scripts/dev-app-db.mjs --ghosts` gives the local sandbox a field to race.
- **Race day's 26 recordings have no rower on them.** `scripts/raceday-telemetry-match.ts` matched all 26 to one racer each by the posted time, to the tenth (read only; `--write` assigns). NOT WRITTEN: it would also put each recording on that rower's own page, which is his call.

## Round 20 (2026-11-22, later): black and white, Strava's row, Instagram's profile

His words, by voice, with Strava and Instagram open beside the app. BUILT in the worktree, NOT committed; seen in the web build against the sandbox, whose rows have grey stand-in photos or none.

- **The app is black and white.** "We need the black and white. That's what we need to be"; "the color scheme we have to take"; "I don't really give a shit about the blue ... I think this is better. It's easier on the eyes." `theme.ts`: white page, near-black type, one grey, a hairline; the dark look is black. The blue is left on what acts or is the rower's own (follow, a like, the rower's boat, the charts). MINE: whether the board, the stats and the monitor's big average should lose their blue too was not said; they keep it for now.
- **A row in the feed is Strava's row** (`Feed.tsx` Strip): who and when at the top ("Today at 6:12 AM", "Yesterday at", then the day in full), the title, then DISTANCE, PACE, TIME as small ink figures apart from who it is, then the picture the width of the phone, three by four ("whatever the largest format Instagram uses"), then the marks and the caption. No dots ("every post is going to have two photos"); a tap swaps to the other photo ("if you tap them, it'll swap back and forth"); a long press opens it whole. No card, no rule. The rower's number is not on the row.
- **A profile is Instagram's** (`Profile.tsx`): the face with ROWS, followers, following beside it; the name with the black check; the total meters rowed in grey under it; the bio; no Instagram link; the first tab a grid of photos and nothing else (`Feed.tsx` RowGrid); the month, the meters of it, time rowed, sessions and average split moved into the stats tab. The third tab is still the 100K: OPEN ("I kind of want it to be like a trophy case, but not like a badge collector").
- **Telemetry looks like metal.** "Like Amex Platinum ... a premium metal credit card." The TELEMETRY word on a row is a brushed plate (`ui.tsx` Plate). **The black check** ("it's a black verified check mark", "never say subscriber") is `icons.tsx` VerifiedIcon after a name; who wears it is `src/lib/rowPlus.ts`, which until there is a checkout answers the site's admins only.
- **The rower's oars are the rower's stroke** ("it needs to match with the stroke that I'm pulling"): the blades go in and come out on the monitor's own word for the drive (`erg/model.ts` driving, driveS, recoveryS).
- **Which photo is first** when logging: SWAP, one press. He asked for hold and drag; with two photos it is the same move.
- NOT BUILT: cropping a photo on upload ("we also need to be considerate now of crop"); the check beside the number in the top bar (it is after the name); racing rowers who are on the water right now, and a weekly start ("could I host a race on Saturday at 8 AM"); the jitter he feels scrolling the 100K tab, and the slow first load, neither looked into.
- **To his three screenshots (the same day; all three were the DARK look of Strava and Instagram):** the feed row lost the rules between its figures and took Strava's air and its band between rows, a larger title and bolder figures; the profile has the name beside the face with the counts under it from their left edges, pictures on the tabs (grid, stats, and 100K by name), and the check after the number in the top bar (`App.tsx` checked / onPlus), not after the name. OPEN: whether the black look is the default; white still is (CLAUDE.md's "never dark by default" was said of the website on 2026-10-30).

## Round 21 (2026-11-22, 1:30 in the morning): the race as a track

His third read, by voice, of the race page and the redesign. BUILT in the worktree, NOT committed; seen running in the web build on the sandbox.

- **Five lanes, five boats** ("let's cap this animation at 5 boats. And like in 5 lanes. I really don't like the 3 boats in a lane look"). The rower in the middle, four rivals, lanes ruled off "like lanes on a track", so the name can be large ("I won't be able to see those names when I'm rowing"). On its side the names are at the left of the water (15 pt bold) and the meters ahead or behind at the right (21 pt); upright both stand in the lane over the boat.
- **Who the four are** (`erg/ghosts.ts` pickRivals, rivalCost, crossings): nearest the finish the rower is headed for; a recorded row before a hand-logged one ("we should prioritize people with telemetry data, and we should denote that it's telemetry data"), marked EVERY STROKE or EVEN PACE; rows that trade places with the rower preferred ("intertwining ... a close race"); two ahead of the finish and two behind where the field allows; at most two of the rower's own rows; never two rows of one rower.
- **The closest are beside the rower** ("if assuming A and B were on the same side, I want A to be closer to me when we're neck and neck, and B ... when they're neck and neck with me"): two rivals a side for the whole row; of each two, the one nearer over the next half minute has the inside lane; they trade only while a boat's length apart along the water.
- **A boat off the water four seconds is replaced** ("if they fall too far behind, they can get replaced ... that can kind of slide in"), by the best rival for the finish now on pace for, sliding in from its end of the lane.
- **The rest of the field is dots in the water** ("fish-sized dots"); the strip of ticks under the water is gone ("my brain likes it analytically, but I don't think that it works very well").
- **ON PACE FOR is ink**, here and on the numbers page. **The race is the first page** of a set distance ("let's have that be the main screen").
- **The metal TELEMETRY badge is out** ("I didn't mean like the typing of a Pokemon ... definitely not that"): a small grey word for now. What he means by premium is the rower's NAME taking "a metallic sheen", "undertones"; NOT DESIGNED, he moved on.
- **Cropping on upload** ("why do we not build cropping on upload?"): the two frames of the log form are three by four and a drag slides the photo under its frame (`RowScreen.tsx` CropFrame, `upload.ts` frameOf); what is in the frame is what is sent. No zoom. Type-checked only: the sandbox cannot take an upload.
- **Profile buttons**: EDIT PROFILE and SHARE side by side, 32 tall ("it's just so large").
- **The top bar is left as it was.** He asked for only ROW and the number to animate, then: "I take it back ... I like it."
- **White stays the default look** ("let's keep white mode default").
- **The 26 race day recordings were assigned** to their racers on his word (`scripts/raceday-telemetry-match.ts --write`).
- The sandbox's sample rows carry real photos now: `node scripts/dev-app-db.mjs --photos`.

## Round 22 (2026-11-22, toward 2 in the morning): passing, the best, and a sheet for the board

Rounds 19 to 21 were PUSHED to main as 5097de0 on his word ("push the update") and published over the air to the preview channel at runtime 1.2.0. What follows is BUILT in the worktree and NOT committed.

- **The race is about passing** ("let's optimize for the number of times we're passing people or getting passed ... that dynamic race feeling"). A boat off the water is out at once ("as soon as they fall off screen, they're out"). Nothing slides in ("do not have someone swoop in from the back. That looks terrible"): the lane goes to a row that is off the water and coming onto it at its own pace, one ahead that the rower is catching or one behind that is catching the rower, the soonest to be past the rower first; a boat dropped behind is answered from the front ("if we drop someone, that means we're catching up to someone else"). One row a rower, the rower's own past rows included ("not have multiple copies of the same person").
- **The rower's best is a red line** where their fastest row over the distance is now, and the water reddens within 60 m of it, from 500 m on ("when you are chasing a PR, the whole track starts glowing that red"). NOT BUILT: the zoom out and back in.
- **The board's sheet, a MOCK** (`Board.tsx` Sheet): the viewer's total big at the top; a rower is a line (place, number, name, total) over eleven boxes, the seven days gone, today, and three ahead, each with that day's meters in thousands ("like an attendance sheet ... on GitHub ... that heat map"). The viewer's own three boxes ahead step through a few distances and are kept on the phone only; declaring a plan to others ("publicly declare their rowing plan") needs a table and a route and waits on his yes to the look. The board route answers the week (`week`).
- **A look being tried is one press away for an admin**: the 100K at the top of the board swaps bars and sheet ("the secret dev trick").

## Round 23 (2026-11-22): every card against everyone, and a card's questions

His words in quotes. Built the same day; SEEN in a browser on the sandbox, at phone width; pushed to main and published over the air on his word ("Push live yes!").

- **Every card of a row's analytics is two cards** ("for as many as we're able to, let's create that second pane like we have for the force curve where it compares us against other people"). A swipe on HOW STEADY, PACE ALONG THE PIECE, RATE AND LENGTH, FORCE CURVE and WORK PER STROKE brings AGAINST EVERYONE:
  - HOW STEADY: split spread, steady pace and same stroke, each as a line with a mark a rower, the rower in the middle (EVERYONE) and this row (YOU).
  - PACE ALONG THE PIECE: this row's pacing over the field's, each against its own average split, drawn in seconds at this rower's split.
  - RATE AND LENGTH: a dot a rower, rate across and meters a stroke up, the rules crossing at the rower in the middle.
  - WORK PER STROKE: joules a stroke, and how much of it was kept from the first third to the last.
  - Each says in a sentence where the row stands and which way is better. A field under five rowers says it is small. With nobody to compare against there is one card and no swipe.
- **The second card ends on a link to that card's questions** ("either a third pane or just a link on the second pane that links to a FAQ about this metric"; "less interested in definitions and more interested in the what does mine look like compared to everyone else, and what does that mean about me ... what direction is it to be better or worse?"). The link reads WHAT THIS SAYS ABOUT YOU. The page (the bar says QUESTIONS): this row's figure big, where it stands, the pictures against everyone, then WHAT DOES THIS SAY ABOUT YOU, WHICH WAY IS BETTER, what the figure is, HOW DO YOU MOVE IT. The first of those is worked out from the row and the field; the rest are the same for everybody, with the row's own numbers put in where they help.
- **How it is put together.** `src/lib/pm5/craft.ts` (copied to the app by `npm run sync:pm5`) measures one recording; the phone runs it on the row and the server runs it on the field, so the two are the same sums. `api/row100k/app/field` answers `stats` beside `force`: ONE FIGURE A ROWER (their recordings averaged first), the newest 80 real recordings, kept half an hour. The cards are `mobile/src/screens/Field.tsx`. `npm run check:field` in `mobile/` checks the sums; `node scripts/dev-app-db.mjs --field` gives the sandbox a field to look at.
- Claude's calls, his to change: a link and not a third pane; the middle of the field is the median rower, said as "the rower in the middle"; the second card is always the whole piece, whichever split the first is showing; the field includes the rower's own rows.
- NOT SEEN: the live field. The live site's has only the real recordings saved so far, so expect the small-field sentence until more rowers record.

## Round 24 (2026-11-22): for the App Store's reviewer

His words in quotes. Built and checked on the sandbox, then pushed to main and published over the air to the preview and production channels on his word ("Yes push it live").

- **The demo row is back** ("We can bring back the demo row for now"): a quiet line under the three steps on the log screen, "No rowing machine here? Run a demo row". 2,000 m at six times a clock, about 80 seconds. A demo row is still never logged outside development, so it ends on SEE ITS ANALYTICS: the read of the piece the simulator rowed, with every card and its questions, headed "Demo row · simulated · not logged" and kept nowhere (`RowPage.tsx` DemoPage). SEEN.
- **A reviewer login** ("Add a reviewer login"): "App review sign-in" under the buttons on the sign-in screen opens a name and a password. The server takes them only when they match `APP_REVIEW_USER` and `APP_REVIEW_PASSWORD` on the host (`src/lib/appReview.ts`); with either unset it refuses everybody. One plain account, "App Review", made on the first sign-in and again if the reviewer deletes it. Ten checks against the local database passed; the form's refusal SEEN. HIS: set the two on Vercel, and take them off after the review.
- **The listing text** ("work on the listing text as well"): `STORE.md`, every field under Apple's limit, the privacy answers from the privacy page as it reads today, the age-rating answers, the notes for the reviewer, and what is his to do before submitting.
- MINE, to react to: the demo line stays on the log screen for everybody, not only the reviewer; the keywords leave out Concept2's names; the reviewer joins as a rower the ordinary way (which mails the owner like any sign-up) rather than being handed one.

## Round 25 (2026-11-22): the profile's three tabs under the finger, and a pace reel with marks

His list, from the phone, and then "Make those changes and push it."

- **The grid does not flash** ("when you tap to scroll it, it like flashes, it highlights for a little bit. We can get rid of that"): a tile dimmed while a finger was on it, and a finger on the grid is nearly always scrolling it. The dim is gone (`Feed.tsx` RowGrid). SEEN.
- **A month reads the stats and nothing else** ("why is it that when I select the time frame for the stats section on the profile, it reloads the whole page ... we just can't reload the whole page"): the page was one read keyed by its month, so a new month had nothing to show and the whole screen went to its waiting state, back on the grid. Now what was last read stays up: the head and the selector do not move, the month word changes at once with READING beside it, and the stats sit faint until the month arrives (`Profile.tsx` `held` / `turning`). A month already read is there at once. SEEN, with the read slowed by four seconds. NOT DONE: making the read itself shorter ("I still really think we don't have to have a long load screen there. But it's okay"); that is the site's profile route working out every chart for the month.
- **A swipe under the selector moves between the three tabs** ("if I'm on the Stats tab of the profile and I'm swiping left or right, then that should just swap whether I'm looking at the 100K or the grid view ... Right now ... it takes me to the rankings page"): the grid, the stats and the 100K lie side by side and the finger drags them, as the shell drags its own tabs; the short rule under the open tab travels with the finger. At either end the drag is the shell's again ("on the very far left ... and then I swipe to the right. That should take me to the stats page"), and so is a drag on the head above the selector. The tab dragged toward is laid over the page beside the one in view, so the page does not change height under the finger. SEEN in a browser, every step both ways. A mouse dragged across type in a browser selects the type and that ends the drag; a finger does not, so it is not a fault on the phone, and it was NOT checked on one.
- **The pace reel** ("let's make that pace 1, a rolling average, so it looks a little smoother. 2 ... only showing 500 meters, the most recent 500 meters at a time ... And we need some y-axis markings for the different pace values"): the line is the average of the fifteen seconds behind each tick; the sheet is 500 m wide, standing at the start until the rower is 500 m in and then traveling with them, the head at the right edge, a notch on the floor every 100 m and the two ends counted under it; up the left side a rule and its pace at every round step that fits (five at most). The dashed average of the whole piece and the big figure over it are as they were. Painted on the site (`src/app/erg/reel/paint.ts`), so the site's reel studio draws the same, and the phone gets it with the site's deploy: no app update is needed for it. SEEN as frames rendered from the sample piece on ink, green and cream; not as a film on the phone.
- MINE, to react to: fifteen seconds for the rolling average; the up-and-down scale is fixed for the whole piece (so the rules do not move) and not refitted to each 500 m.

## Round 26 (2026-11-22, afternoon): a reel overlay with nothing behind it

From his phone, with a green clip on the timeline in Edits and no way there to key it out: "if we can get the same thing, but with the transparent background, that I don't have to do this. Ideally ... we're able to copy these and paste them onto an Instagram story ... You can have it there as one of the buttons there, just copy ... Make those changes, push it live."

- **NO BACKGROUND · GIF**, under FILM IT in a clip's viewer: the site paints the same clip on no ground and sends an animated GIF (`serverReel.ts` renderReelGif, `api/row100k/app/reel?gif=1`): the story's full size, cropped to the drawing, 12.5 frames a second, the last frame held two seconds, round and round. A GIF's pixel is there or not, and the clip's hard ink outline is what makes that edge clean. The ground picked above is not read; the length is.
- **It goes to the share sheet, and COPY is there.** NOT a copy button of its own: the clipboard module in the build takes a still picture only, so a moving GIF cannot be put on the clipboard from the app's code. A button that copies in one press needs a small native piece and a new build; NOT BUILT, his to ask for.
- SEEN: frames of all six clips taken out of the GIFs and laid over six colours, on the sample piece. NOT SEEN: the button on the phone, the paste into a story, or the GIF as an overlay in Edits.

## Round 27 (2026-11-22): the race, read from the seat

His fifth read of the race page, after a demo row on the sandbox. His words in quotes. BUILT in the worktree and SEEN in a browser on the sandbox, upright and on its side; pushed with round 28, which changes several of these; NOT seen on a phone.

- **No lane is empty** ("when the rowers went off the screen, no one came to replace them"; "we need to make sure we have rowers in every lane"; "once a rower leaves, we need a rower to fill in ... and we need rowers to fill from the back if someone goes ahead of us"). Why they were: every boat leaves the start with the rower, so a row far enough away to be off the water is nearly always going farther away, and the rule waited for one coming back. Now a lane is given at once (`erg/ghosts.ts` nextBoat): first to a real row that is on the water (it was a dot) or will be within eight seconds, one ahead when a boat was dropped and one behind when a boat went up the course; failing any, to a PACE BOAT, an even pace to a round finish near the one the rower is headed for, named by that finish ("19:25 · PACE BOAT"). A boat that was already on the water comes up where it is in under a second; nothing slides in from an edge. One row a rower always now: a field of the rower's own rows is one boat and three pace boats, where it used to be four lanes of You.
- **The field is everybody** (`api/row100k/app/ghosts`, kind "field"): rows over the distance by any rower the viewer may be shown, two a rower, the sixty rowers nearest the viewer's usual time. It was the viewer's own rows, the rowers they follow and race day, so somebody who follows nobody (the App Store's reviewer) raced nobody.
- **The lanes run edge to edge and what a lane says is painted on it** ("let's extend the lanes to be the full width, and let's write their names on the lanes"; "in front of the boat, we should write their average pace ... like when you go to a high school track and they write their high school name on the track"; "I'm going to be reading this from, like 3 to 6 feet away"). The columns beside the water are gone. On a lane: the name at the left in capitals, the seconds at the right, and the boat's average split so far ahead of its bow, going with it. Upright the words are along the top of the lane; on its side they are across the middle, the small line after the name, and the name goes faint while its boat rows over it.
- **Seconds, not meters** ("I don't think I care about the number of meters behind me they are, but probably the number of seconds"): "+3.4 S" is that boat 3.4 seconds ahead, "−12 S" twelve behind; a tenth under ten seconds. Read off when that boat crossed the line the rower is on now (`ghostSeconds`).
- **The meters over the water are bigger and clear of the lanes** ("maybe those need to be a little bigger"): 16-point bold in a strip of their own above the water, with FINISH.
- **The finish the row is headed for is alone over the middle** ("I would rather that on pace 4 just be centered in the screen and have it just be the number with like an ETA next to it"): ETA, and FINISHED when it is. **The count of the field is gone** ("we don't need the 0 ahead, number of 76 behind").
- **The red is the rower getting nearer to beating their best** ("I want the track to light up red as your PB gets closer, right? Not further away ... we probably don't denote the PB till we have a reasonable prediction ... like in the first 100 meters"). Nothing before 100 m. From there the line is where their fastest row over the distance is, and the red is read off the finish this row is headed for: none at 2.5% of the best behind it, all of it on pace to beat it. It was read off the meters between the two boats either way, so it went out as the rower left their best behind. Under the water the line is named, YOUR BEST and its time, and when it is off the water, which way and how many seconds.
- **TELEMETRY, or nothing** ("I don't know what the every stroke comes from ... let's say telemetry ... the way that you denoted it on the feed ... if it's not, then we just ... don't put anything").
- **The boat on the finish line** ("Sandbox Rower 2 was like at the finish line, even though we passed them"): the clock the other boats are placed by ran on after the piece, two seconds in the demo, and a boat that close behind was put on the line. It stops on the line with the rower now. The simulator's own clock ran on too (FINISHED two seconds over the ETA); it stops at its finish (`src/lib/pm5/simulate.ts`, copied by `npm run sync:pm5`).
- **One demo** ("occasionally it brings up like this full animation, and then if I click the plus, after, then it brings me up like a worse demo"): the address `?demo=5000`, left in the sandbox's browser from an earlier look, rowed 5,000 m with seventy rows to race; the line under the steps rowed 2,000 m, which nobody in the sandbox had rowed. Both are 5,000 m at ten times a clock now, about two minutes (`STORE.md` says so to the reviewer).
- **Live, built and NOT ON** ("you should work on supporting this live. We don't have to turn it on right now ... across the world ... someone's rowing a 5K, and I'm also rowing a 5K, I should be able to see them, and they should be noted"). `erg/liveRace.ts`, `api/row100k/app/live`, the table `RowLive`. While the monitor is set to a distance the app says where its rower is every three seconds and is answered with everybody else over the same distance; each is a boat like any other, marked LIVE in the monitor's green, given a lane before anybody, and kept in it when off the water (the seconds point which way). A demo row listens and is never told to anybody. The site answers `on: false` until `ROW_LIVE_RACE=1` is set on the host, and the app then stops asking for that piece: turning it on needs no app update. SEEN on the sandbox with two sample rowers (`node scripts/dev-app-db.mjs --live --speed=10`, and `ROW_LIVE_RACE=1` in a `.env.development.local`).
  - WHAT IT IS NOT YET: a race started together. Every boat is drawn from its own start, so two rowers side by side who pull five seconds apart are level at the same second of their two rows, and across the world that is the only fair way to draw it. First across the line by the clock on the wall needs a shared start: one rower opens a race, the other joins it (a code, or from a follow), both phones count down off the server's clock, and the boats are placed by `startedAt`, which is already kept.
  - Also his to decide before it is on: who may see a rower live (today, whoever may see their rows); whether a phone that leaves the app should go on being told (it stops when iOS suspends it).
- MINE, to react to: pace boats at all (he said rowers; nothing else can fill a lane when nobody real is within a few seconds); a real row is preferred to a pace boat even when it is about to be dropped, which keeps the passing; 2.5% for the red; a past row of his own is named YOU and its day, his fastest YOUR BEST; the three figures under the water are as they were, so on its side a lane is about 36 points tall.



## Round 28 (2026-11-22): the race, his sixth read

His read of round 27 from two screenshots, and "build these changes and push them so I can get them in the app". His words in quotes. SEEN in a browser on the sandbox, upright and on its side, with a demo row to the finish and with two sample rowers live; NOT seen on a phone.

- **A real row before a pace boat** ("Rows from past recorded rows can be played there"). A lane that would have gone to a pace boat goes first to another row of somebody already racing, the rower's own past rows among them (`erg/ghosts.ts` nextBoat). One row a rower is still the rule while anybody else is near. A pace boat is left for when no real row at all is on the water; he looked at one in the screenshot and said "no, this is good".
  - WRONG, AND UNDONE THE SAME EVENING. His first row with it, a 5,000 m demo on his phone, finished with his name on four of the five lanes: "4 of these rowers are me. Fix it, push, and deploy." Nobody is in two lanes again, and NO past row of the rower's own takes a lane at all: the rower is on the page once, their best the red boat beside them, their other rows dots in the water. The four are other people, and a pace boat where there is nobody. MINE: he said four of him were wrong, not that one past row of his in another lane was; with every lane now saying a name and no date, even one reads as him twice, so there is none.
  - AND HALF OF THAT BACK, an hour on. Told that his rows had filled the lanes because few other 5,000 m rows were near his pace: "I realize this might be the case. If we cannot find any other people to put in that lane, then it's okay to duplicate." So the order is: SOMEBODY ELSE (not a past row of his own, not a second row of somebody racing); failing anybody near enough to be on the water, A DUPLICATE (either of those); failing any real row at all, a pace boat. The start line is other people only, and what they do not fill is filled the same way. A lane with his name on it now means nobody else was there to race. A duplicate also hands its lane to the first other person who comes onto the water (looked at once a second), so it holds a lane only while nobody else is there. MINE: he said when a lane may be given to a duplicate, not when it is taken back.
- **A live rower is where they are this second** ("say there are 4 people who are on their last 1,000 meters, and I'm just starting. There's no reason I would see them, because I'm not going to pass them"; "if someone is live and we're catching up to them, then show them like in someone's lane, and have that rower either drop ..."; "what I don't want to have happen is a lane be empty"). Round 27 drew a live rower from their own start and kept their lane for them off the water. Now the site says how old each rower's word is, the app works out how many seconds their clock is ahead of its own rower's (`Ghost.ahead`, `erg/liveRace.ts`), and the boat is where that rower is now: a minute's head start is a minute up the course and not on the water. A live boat is given a lane only while it is on the water (the boat farthest from the rower drops for it) and gives it up like anybody. So two rowers who pull at the same second are a race by the clock on the wall, with no countdown built: a shared start is still the next piece.
  - MINE: this is my reading of "I'm not going to pass them". The other reading keeps round 27's picture (their row replayed from its start), where he WOULD pass them.
- **The water behind a boat is green or red** ("can we tint the water behind them ... red when you're slowing down ... green ... when you're speeding up"; "the coloring ... can be based off of ... the last 100 meters or so"; "I want the number to be the average pace"). The lane from the left edge to the stern, strongest at the stern: the last 100 m against the 100 m before it, nothing within half a percent, all of it at two and a half (`trendOf`). The rower's own is read off the monitor's words; a recorded row's off its 100 m lines; a row logged by hand and a pace boat are always plain. Nothing before 200 m. The figure ahead of the bow is still the average.
  - MINE: against the 100 m before, not against the average (which would call a settled row "slowing" from the first minute on).
- **The best is a boat in the rower's own lane, when it is near** ("The text for your best 18:52 and then plus 24 seconds. That is a little hard to read, and we don't need to show my best all the time ... if I get close to it, then that boat should appear in my lane ... I can race my best self there"). A red boat in the middle lane while it is on the water, the seconds at the lane's end over YOUR BEST, and nothing of it otherwise. The red line and its strip are gone. It is never one of the four. Waiting on the finish line it shows only when the two finishes are within eight seconds.
  - The red as the best nears (round 27) is the lane ropes and the water's edges now, not the water, which is the wakes'. MINE.
- **Names, and no dates** ("Instead of saying you, let's put their name"; "the name in bold, and then on the second line, the date and telemetry"; "Let's drop the dates"). The rower's own lane and their past rows say their name; the small line is TELEMETRY or nothing (RACE DAY on a race day recording); on its side the small line is under the name when the lane is 46 points or taller, which it now is on a phone.
- **Three figures under the water, none over it** ("I kind of want to drop the ETA from the copy and just have it be the final or the expected time"; "we can move the ETA to where the current average is. That way we can make the lanes a little taller"). Meters to go, Time, Finish. The lanes have the room of the figure that was over the water and of the strip under it.
- On its side the water a boat can be on stops short of the seconds at the lane's end, so no boat rows over the figure. MINE.
- NOT DONE, his to come back to: rounding the seconds to whole ones ("maybe we can wait"); a rower rating, and an ELO for real races ("I don't need to spend time on that right now").

## Round 29 (2026-11-22, night): the race up the page, and a sample rower in the demo

"make a vertical option for when my phone is vertical. Like right now on the vertical option, the boat still goes side to side ... I actually don't mind how the vertical one looks right now, but I do want another option. Like another slide on that thing for now can be the vertical version of the race ... Also in the demo, can we show what a live rower would look like? Can we simulate a live rower, us rowing past them or us rowing with us or something like that? Again, make these changes, push, commit." SEEN in a browser on the sandbox, a demo row start to finish on the new page; NOT seen on a phone.

- **A second race page, the course up the screen** (`GhostRace.tsx` with `upright`; the page after the race in `RowScreen.tsx`, only while the phone is upright and the monitor is set to a distance; the page across the screen is as it was, and on its side the phone has that one alone). Five lanes side by side, bows up, the rower a third of the way up and the water coming down under them. About 84 m of the course is in view against 60 across the screen: some 48 m ahead of the rower and 36 behind.
  - What a lane says is still painted on it: the name UP the lane from the bottom, as on a track (it goes faint while its boat is over it), TELEMETRY or LIVE after it; the seconds across the top of the lane; the average split over the bow. The rower's best is the red boat in their own lane with its seconds and BEST across the top. The water behind a stern is the lane under it, green or red as before. The meters are in a margin down the left, and the three figures under the water are the same three.
  - A lane is 65 points wide on his phone, so the type is smaller than on the other page: 20-point seconds, 17-point names, 14-point splits and meters. MINE, and the first thing to react to from the seat.
- **One race for the two pages** (`useRace`, held by the monitor): the same four in the same lanes whichever page is looked at. The page in view moves the race on and says who has a lane, because the two have different amounts of water; the other only draws. Swiping from one to the other, a boat the narrower water has no room for is replaced on arrival.
- **A sample rower in every demo row** (`erg/liveRace.ts`): SAMPLE ROWER, marked LIVE in the green, made on the phone and told to nobody, whether or not the live race is on at the site. It pulled six seconds before the demo row and starts about 26 m up the course; the demo row is level with it a little before half way (2,100 m of 5,000) and rows through it; it is 18 m back at three quarters and closes to 6 m by the line. Made as a real one arrives (the second it crossed each 100 m line, a word twice a second, the rest carried on at its last split), so the lane it takes, its seconds and its water are what a real rower's would be. The App Store's reviewer sees it too (`STORE.md` says what it is).

## Round 30 (2026-11-22, night): a drag across does not scroll the page

"When I'm flicking back and forth between the grid view, the stats, and the 100K on the profile ... I can still scroll up and down. We probably want to make it to where if you're scrolling left or right, you can't scroll up and down. Make these changes, push it, commit."

- Why it did: a drag between tabs is taken by a responder in the app's own code, and the phone's scroller under it knows nothing of that, so it went on following the finger's up and down.
- Now whatever takes a drag across says so as it takes it and as it lets go (`ui.tsx` setSideDrag), and every page that scrolls is held still in between (`useScrollDir` hands the scroller `scrollEnabled`). Said by the profile's three tabs, which he named, and by the two other drags across that had the same fault: the shell's tabs and the edge a page is dragged back by. MINE to have done all three.
- The first 28 points of a drag are still the scroller's: that is how far a finger goes across before the drag is taken as one between tabs, so that a scroll with a little sideways in it stays a scroll.
- SEEN in a browser only as the lock going on during a drag and off at its end. A mouse does not scroll a page by dragging, so the fault itself cannot be shown there: NOT seen on a phone.

## Round 31 (2026-11-22, night): a row is never only in memory

"I just did a row on the rower, but when I left the app to do other things and came back to it ... is there a way to get that data back?"; "how do we prevent this from happening again? If I go to log a row, maybe there should be a history of all my rows that have been done on a rower." Then: "build 1 through 3, ship, and then also build 4."

- That row was not recoverable. Until this round a piece lived in the app's memory until LOG: nothing on the phone's storage, nothing on the site (the live line, `RowLive`, is not on). The phone closing the app behind him, or the monitor going back to its menu (`isNewPiece` wiped the recording), lost it. The monitor's own memory has the totals and splits; he logs that one by hand.
- 1, written as it goes: a real piece of 100 m or more is kept on the phone every fifteen seconds, as the app is left, as the monitor says it is over, and as the connection drops (`erg/useErg.ts` keep; `store.ts` Pending). A demo row is never kept.
- 3, the monitor re-arming keeps the piece: the model hands it over whole before it wipes (`erg/model.ts` onNewPiece) and the next piece is another row.
- 2, ROWED, NOT LOGGED YET, at the top of the log screen (`RowScreen.tsx` Unlogged): newest first, meters, time, split, when. A press opens the usual form with the meters and time in it and the day it was rowed; the photos go on there. DELETE asks once more in place. While a monitor is up and showing nothing, the last one is a line over it, LOG IT. Logging one, or DISCARD on the monitor, takes it off the phone; the most kept is 20.
- NOT on the website's version of this screen: he asked for it, of the app.
- 4, the app goes on reading the monitor from behind another app (`app.json`: the Bluetooth plugin's background mode, `central`). A build setting, so the version went to 1.3.0 and it needs a new build from him.
- SEEN: the types pass, and two simulated pieces fed one after the other through the model hand the first over whole (1,000 m, 117 strokes). NOT seen on a phone, and not against a real monitor: the list, the line over the monitor and the background reading are untried there.

## Round 32 (2026-11-22, night): the rower's own average ahead of their own bow

"on the racing animation, I didn't have my average pace there. I want my average pace to be in front of my boat, just like the other boats ... the same amount of boldness, but more dark, right? Because the other ones are pretty light ... full black ... the other ones are kind of like in the background."

- **The page across the screen had no average for the rower at all** (`GhostRace.tsx`): every other boat had its split ahead of its bow and the rower's own lane had only the name. It is there now, the same size and face as the others', in the full ink where theirs are half of it. On the page up the screen it was already over the bow, in the blue at nine tenths; it is the full ink there too.
- The rower's best, the red boat in the same lane, rows over the figure while it is within a few seconds ahead. Left so: the boat is a thin line and the figure reads under it. MINE.
- **RACE DAY without TELEMETRY is right where it shows** ("Are not all the race day entries telemetry?"). Read off the live recordings, 2026-11-22: of the 26 race day rows, 10 carry the second-by-second series and 16 carry the finish time alone. A lane says TELEMETRY only for the 10; the others are replayed at an even pace.
- SEEN in a browser on the sandbox: upright across, upright up the page, and on its side. NOT seen on a phone.

## Round 33 (2026-11-23): a held row, the meters after the name, FOLLOW at half, and the swipe a chart left dead

With Instagram's own held post open beside the app: "give me the ability to have a UI like this where we can hold or long press or deep press, whatever Instagram uses ... let me be able to open up a menu like that by ... pressing down on the item on that feed. And the only item we need ... swap photo ... I'd like to think we can have a share option. Like I can send this person the row ... share a link, and then the stickers. I don't know ... if stickers need to be on the profile, but sharing a link to it maybe." And of the profile: "it should just say that number meters, not meters rowed ... their name, hyphen, and then their total number lifetime. And we could probably just put an M"; "I also don't like how long this follow button is. Like it's so massive"; "if I'm on the stats part of the profile page and I ... scrubbed the pace meter graph ... then I can no longer swipe left or right between the two tabs." SEEN in a browser on the sandbox; NOT seen on a phone.

- **A photo that is held** (`ui.tsx` `HoldMenu`, `HOLD_MS` a third of a second; `Feed.tsx`): the screen goes dark, the row comes forward as a card (the face, the name, when; the photo that was showing) and a short list sits under it, a picture and a word to a line. A press off the list closes it.
  - On the feed: SWAP PHOTO (the same as a tap on the photo; it is not kept, and it does not change which photo anybody else sees first), SHARE LINK, STICKERS, VIEW PHOTO. VIEW PHOTO is MINE: holding a photo opened it whole until this round, and that would otherwise be gone.
  - On a profile's grid: SWAP PHOTO (the tile turns to the row's other photo until the page is left) and SHARE LINK. No stickers there, as he leaned.
  - What is held is the PHOTO. A row with no photo, or one the lights-out hides, has the three dots as before.
  - No buzz under the thumb as it opens: the build on his phone has nothing to make a short one with (`expo-haptics` is not in it), and the phone's own long buzz is worse than none. It comes with the next build if he wants it.
- **SHARE LINK is a line and the rower's page** (`files.ts` `shareLink`, `ROWER_URL`): "Ada Lovelace rowed 5,000 m at 1:57 /500m." and `https://www.rowtember.com/r/<number>`, handed to the phone's share sheet. NOT a link to the row: the site has no page for one row, a new page there starts in development by his rule, and the site is frozen. HIS to say whether that page gets built; the line and the address change in one place when it is.
- **The meters are after the name** (`Profile.tsx` `SocialLine`): "Ada Lovelace - 412,300 m" on the name's line, the figure in the heavier face. The grey line "412,300 meters rowed" under the face is gone.
- **FOLLOW is one of two** (`Social.tsx` `FollowButton block`): it was one bar across the page. FOLLOW (the blue until pressed, then FOLLOWING or REQUESTED in the pale) and SHARE beside it, each half the width, the bell after them once the rower is followed; the same shape as EDIT PROFILE and SHARE on the rower's own page. SHARE there hands the rower's page to the share sheet and is MINE.
- **The swipe a chart left dead** (`App.tsx`, `charts.tsx`): a finger that lands on a chart marks the touch as the chart's, so the tabs do not swipe under it, and the app took the mark off as the next touch began. But it did that on the view the five tabs are in, and a page opened over the tabs (a rower's profile from the feed or the search) is not inside that view: there the mark was never taken off, and after one touch of a chart the profile's tabs would not swipe again until the page was left. It is taken off now by the app's outermost view, on every touch, and by the chart itself as the finger lifts. Run both ways in the browser with made touches: the old code swipes, takes one tap on the pace chart and never swipes again; the new one swipes after it.

## Round 34 (2026-11-23): his read of round 33 from the phone

"I swapped photos and none of them saved ... the reason why I want to swap photos is because I want to swap which one shows up first ... it should be swap which one shows to other users. And I shouldn't be able to swap other people's photos. Just me. Also, when I hit the ... share link, nothing happened ... let's build whatever we need for the little buzz. I also want that little buzz whenever we swap screens, just like Instagram does it ... Sometimes ... if I've had the app open for a bit and I'm like flicking back and forth between a bunch of the pages, it'll go blank ... the data's still there. I just have to like move it a little bit and it'll show up ... I also want a little ding whenever I like a post ... my name whenever I'm in the comments is blue. I don't like that. Also, let's give an animation whenever I close out the comments ... there's a button down there that says more rows. I don't want that. I want that continuous loading page ... Yes, let's make a shareable link for a row, just like we can for a profile." SEEN in a browser on the sandbox unless a line says otherwise; NOT seen on a phone.

- **SWAP PHOTO is the rower's own and it is kept** (`api/row100k/app/row` POST `{ id, swap: true }`; `Feed.tsx` swapPhotos): the two photos of a row change places on the site, for everybody; the card and the grid's tile turn at once and are put back if the site refuses. Only the row's rower may, and only their own rows have the line, on the feed and on their grid. Round 33's swap turned the card for the looker alone and was the same as a tap; that is gone.
- **SHARE LINK did nothing on the phone**: the menu closed and the share sheet was asked for in the same breath, and a phone will not bring a sheet up from a screen on its way out. The sheet now comes up over the menu and the menu goes when the sheet does (`ui.tsx` HoldItem `wait`). The cause is read from the code, and SHARE on a profile, which was not in a menu, worked for him. NOT seen on a phone.
- **A row has its own page on the site**: `rowtember.com/r/<rower number>/<row id>` (`src/app/row100k/r/[num]/[entry]`), LIVE by his word and linked from nowhere. It shows a visitor what the feed would: a private rower's row says it is private and no more, a row the lights-out hides is blocks and no photos, anything else that is not there is a 404. A message draws its card from the line "Ada Lovelace rowed 5,000 m at 1:57 /500m" and the row's first photo when a stranger may see them. SHARE LINK hands that address on (`files.ts` ROW_URL). The lights-out face of the page is NOT seen: no window is open in the sandbox.
- **The little buzz** (`buzz.ts`, `expo-haptics`): as a held row comes forward, as a tab changes by press or by drag, on a like, on a swap. HIS "ding" on a like is taken to be this, a knock and not a sound: MINE to have read it so. The part of the phone that makes it is in the build from 1.3.0; on the 1.2.0 build every one of them is nothing at all.
- **The page that came up blank** (`App.tsx`, `Profile.tsx`): where a pane stands was held twice, in the app's count and in the phone's copy that ran the glide. A page drawn while they disagreed (a second drag before the first glide was over, a press on the bar mid-glide) was put a screen's width off and stayed there until a finger moved the count. Now the app runs the glide itself, the count is right before anything is drawn from it, and a glide that is cut short is finished on the spot before the next drag or press is read. The fault could NOT be made to happen in a browser, before or after: this is the cause as read from the code, and six flicks 60 ms apart and a press mid-glide leave a page in place there. If it still happens on the phone, the cause is another.
- **Comments**: the viewer's own name is ink like anybody's; the sheet goes down to the foot and the shade lifts as it closes (200 ms), and a press on a name opens that rower after it.
- **The gallery goes on as it is read** (`Feed.tsx` RowGrid `more`, counted up by the profile's own scroll): no MORE ROWS button; thirty tiles, and the next thirty as the end of the page comes near, with a spinner at the foot while there is more.
- NOT done, and HIS to say: the bar over the page going across with the page when a tab is dragged ("on Instagram, the header goes with them"). Swiping between the two photos on the feed was asked and taken back in the same breath ("let's just leave ours at tapping for now").

## Round 35 (2026-11-23): the field's curves as cards with two faces, and the FAQs

"what if we gave more room to some of these KDEs? Like gave them a little more vertical space ... on the stats page ... can we say anything cooler about them? Can we do that swiping like the cards we did with the post hoc, where this one will show everyone's, but then if I swipe, maybe it can show mine overlaid on it"; "instead of questions, let's just make it FAQs. Still the Q be the thing that is blue"; "spend some time adding some more stats in that FAQ, and like a couple of them I think is appropriate." He floated scatter plots and an advanced stats button, then said the FAQs are probably where those belong. SEEN in a browser on the sandbox; NOT seen on a phone.

- **Each curve of THE FIELD on the stats tab is a card** (`Stats.tsx` `FieldCard`; the analytics' own `Box` and `Flip`): half as tall again (180 from 120), its name in the head's face, and one sentence under it worked out from the curve. The length of every row, the split of every row, the 5k and the 10k.
- **Two faces where somebody is signed in and has rows over that measure**: everyone, then the same curve with the rower's own curve and marks over it. The dots and the line under them are the analytics cards' ("Swipe: you over everyone" / "Swipe back: everyone"). Signed out, or with no rows there, a card has the one face.
- **What is said**: on the first face the field's middle (counted by the server) and the middle half, read off the drawn curve and said as "about"; on the second the rower's average or middle, their best, and where they stand: the share of the other rowers' averages theirs beats (the server's count, as on a profile), or for a timed distance the share of the field's curve their middle is ahead of. Which way is better is said where one way is: a longer row is not a better row; a split and a time are faster to the left.
- **The rower's half is its own read** (`/api/row100k/app/standing?m=`, new, the app's): the stats answer has nobody laid over it, as the site's page has not. Same builders, same period, same hidden set, so the curve sits on the chart's grid. Only the asker's own figures are in it.
- **A finger across a curve still reads it**, so a card is turned from its name, its sentence or the line under it, not from the curve. MINE: with a taller curve that is less of the card to swipe on. A touch that lands on a two-faced card is the card's, so the tabs do not change under it (`ui.tsx` scrub). The card turning under a real finger is NOT seen: it was turned by its dots.
- **QUESTIONS is FAQS** in the bar over the page, the Q still the blue letter (`mark.tsx`, `App.tsx`).
- **Two more answers** (`Stories.tsx`, `app/stories`): DO LONGER ROWS GO SLOWER, every timed row as a field of dots, length across and split up the side, the middle split of each thousand meters as the blue line, and the seconds a 500 between the rows under 3,000 m and those of 9,000 m and over as the figure (the copy says it either way round); and HOW MANY DAYS A WEEK DO PEOPLE ROW, every rower's finished week by the days rowed in it. Counts of the field, as the other answers are; the dots leave out the rowers the board hides from whoever asks.
- NOT built: an advanced stats button. He decided the FAQs were the place. NOT tried: lights out on the new answers, a signed-out viewer, a rower with no rows.

## Round 36 (2026-11-23): the opening, and Android

"add a small splash screen for row, it should prob have the ROW title and count up to the total number of meters rowed"; "def start making an android build of the app. we will get an android phone wednesday." SEEN in a browser on the sandbox; NOT seen on a phone.

- **The opening** (`src/splash.tsx`, over the whole app in `App.tsx` Root): once a launch, ROW on the paper with its O in the blue, and under it every meter anybody has logged (the stats tab's number, `api/row100k/app/total`) rolling up from nothing over about a second, METERS ROWED under it, then the whole of it fades and the app is there. The app draws and reads ahead under it the whole time. The phone keeps the last total it saw so the count starts at once; with none (a first launch with no network) it is the mark alone. A tap lets it go; reduce motion shows the figure without the roll. It is JavaScript only, so it goes out over the air; the phone's own still screen before it (the icon) is unchanged.
- **Android** (`src/insets.tsx`): an Android phone draws the app under its status bar and its navigation bar, and react-native's SafeAreaView does nothing there, so the app is padded by the sizes the phone reports (`react-native-safe-area-context`). Required on Android only: the iPhone builds 1.2.0 and 1.3.0 do not carry the module. The fixed 28 at the top on Android is gone. Modals still keep their own 28 at the top: NOT seen on an Android phone.
- First Android builds (1.3.0): a test build that installs as a file (eas.json preview `android.buildType: "apk"`) and the Play build. The signing key was made in Expo's cloud and stays there. Push notifications on Android need a Firebase project (his to make): until then the phone asks for a token and quietly gets none.

## Round 37 (2026-11-23): the Developer account, rower 000

"We just need a single reviewer/dev account. Give them rower 000 and name Developer. Give it a copy of all my data (always just pulls data from my account 001) and make any changes that it makes to it's data reset the next day ... Or we can have a reset button for the dev account in the settings ... We also just need a password for it no username ... can we set one up w/o me being in vercel?" SEEN on the sandbox (signed in through the app's own Developer sign-in, the grid, settings, the password page; the reset by its button and by winding the day back); NOT seen on a phone or in production.

- **One account, rower 000, "Developer"** (`src/lib/devAccount.ts`), opened by a password alone: DEVELOPER SIGN-IN under the sign-in buttons (`Account.tsx`), which replaced APP REVIEW SIGN-IN and its name field. It is made the first time the password is right, or the first time the password is set.
- **The password is set in the app**, by an admin: Settings > DEVELOPER PASSWORD (`Settings.tsx` DeveloperPassword, `api/row100k/app/dev`). Only a scrypt digest is kept, in RowSetting `dev.password`; it cannot be read back. APP_REVIEW_PASSWORD on the host still opens it if ever set; APP_REVIEW_USER is gone.
- **Its data is rower 001's, copied**: every row (the photos are the same stored files, never copied and never deleted), the bio and words of the profile under the name Developer, the profile photo, the erg pieces, and who 001 follows. NOT copied: 001's likes, comments, notifications, opt-ins.
- **It goes back to 001's every day**: the first request the Developer makes on a later Pacific day wipes everything rower 000 did and copies 001 again (claimed by one conditional write so two requests cannot both copy). RESET THIS ACCOUNT in its settings does it at once (pressed twice). The wipe checks that rower 000 is the Developer's before it touches anything, and touches nothing of anybody else's.
- **Nobody else ever sees it** (`src/lib/devHide.ts`, applied to `db` in `src/lib/db.ts`): every read of rowers, rows, erg pieces and the social tables leaves rower 000 out unless it names the Developer, so the copied meters are never counted twice: not on the board, not in a total, not in the stats, the feed, a follower count, an email or a site page. Its own likes and comments are shown back to it alone, by the bearer token on the request. Its actions notify nobody (`rowNotify.ts`). A read of rower number 0 by anybody else is NO SUCH ROWER. The live race's raw SQL carries the same rule by hand.
- **Rower 0 is a real number in the app**: places that read "no rower number" as false now ask for null (`App.tsx`, `Profile.tsx`, `Social.tsx`, the feed route's `?rower=`), so 000 shows as 000.
- NOT seen: copying erg pieces and follows (the sandbox's rower 001 has none); the Developer logging a row; Apple's reviewer deleting the account (it is made again at the next sign-in).

## Round 38 (2026-11-23): the opening's zeros, its pop and its build line; the grid's own loading squares; the push's whole-second pace

- **The opening's count wears every place from the start, and one more** (owner: "Always add a 0 in front of the digits that we end with ... those ... million places should be 00"): 13,303,326 counts 000,000,000 → 013,303,326 (`splash.tsx` zeroed).
- **ROW pops in first** ("first the row pops up, kind of like it does on the top bar ... and then the numbers start going up"): a spring from 55% size; the count waits about a third of a second for it. Reduce motion: no pop.
- **A build line at the foot of the opening** ("a small secondary text for yourself and others ... where a version number would be"): `V1.3.0 · PRODUCTION · UPDATE NOV 23 10:42`, or `AS BUILT` when the phone runs the code it was installed with. Answers "did the update land?" by looking.
- **The profile grid loads as its own squares** ("it looks like it's loading like a post, but it's not loading posts"): twelve 3:4 squares, three across, in place of a feed card (`Feed.tsx` RowGrid). SEEN in the browser.
- **The row push says the pace in whole seconds, tenths dropped, never rounded** ("if it was 221.7, it just becomes 221"): `rowNotify.ts` rowedWords; the notifications list too. The row's page keeps its tenths.
- NOT seen: the pop and the roll on a phone (the browser pane was hidden, so its frames did not run); the build line's update stamp (web has no updates).

## Round 39 (2026-11-23): the splash rolls, the KDEs grow

- **ROW rolls in letter by letter** on the splash, as the bar's title does ("I want it to roll in like it does on the title ... one letter by letter"): each letter rises into its own window, 70 ms apart; the count starts as W lands. Replaced round 38's pop.
- **The foot reads FOR YOURSELF AND OTHERS** ("instead of the version number stuff"); the build line is gone.
- **The KDEs are taller** ("give more vertical space to the KDEs"): the stats tab's field cards 180 → 260, the profile's curves 120 → 200 (`Density`'s default).
- SEEN in the browser sandbox (the letters' order, the count after, the foot, the 260 cards); NOT seen on a phone at full frame rate.

## Round 40b (2026-11-23): the 100K tab's months and warming up

"On the 100K tab, I think I want to be able to change what month I'm looking at. I want to see September's and October's results as well"; "I'm also still not able to click on the warming up section and have me see those rowers." Typechecked (app and site); NOT seen in a browser and NOT seen on a phone.

- **The month, at the top of the board** (`Board.tsx` MonthPick, both looks): the month's name big between two boxed arrows, an arrow with nowhere to go greyed out, and the name itself a menu of every month there is a board for (Rowvember, October, Rowtember). Under it THIS MONTH in the blue, or FINAL. This month is the default. While another month's board is on its way the arrows stay up over the loading blocks.
- **The route takes `?m=2026-10`** (`api/row100k/app/board`): a month from Rowtember through this one; nothing is this month; anything else is a 400, never quietly this month. It answers `months` (oldest first) and `live`. The rows come from the site's own builder (`boardPageData.ts` buildBoardPage, now with an optional month; the site's /board still asks for this month only), through `boardView` with the period, so the lights-out mask and the Developer rule are the ones this month's board has.
- **September had no opt-in** (it began 2026-10-01), so its board is everyone who rowed it. October and on are the rowers opted into that month.
- **A past month is final standings**: FINAL STANDINGS where the day of the month was, every day's square filled, no OPT IN, the rungs in that month's name, and the rowers under 10K listed in full under UNDER 10K instead of the warming-up line. In the sheet: no days ahead to plan, no ringed today, the boxes are the month's last eight days.
- **WARMING UP opens** (this month only): the one line is a button with SEE ▾ at its right in the blue; pressed, it lists every rower in it (each opens that rower) and reads HIDE ▴; pressed again, it is one line again. A long list has a second HIDE at its foot. Shut again on a month change.
- NOT seen: any of it on a phone or in a browser; a past month during a live lights out; the menu's width with the longest month name.

## Round 40 (2026-11-23): stories atop the feed

"a story recap. I want anyone who has rowed in the last 24 hours to show up kind of like a story at the top of the feed. And when we click it, something similar to stories happens ... we'll just show their first photo and some text about length and time and who did it"; "there's probably a section or an area that you can click on that lets you go to that row, and then otherwise it lets you just go to the next one"; "We can build that, ship it, and we'll see how we like it." Typechecked (app and site); NOT seen in a browser and NOT seen on a phone.

- **The route** (`api/row100k/app/recap`, new; not `app/stories`, which is the FAQs): for the signed-in rower, every rower with a row logged (createdAt) in the last 24 hours, the one who logged last first and the viewer's own ahead of everybody when they rowed; each with those rows oldest first, the first photo only. Who is left out is the feed's rule: private rowers who have not accepted the viewer, both sides of a block, the muted, the Developer (lib/db.ts). A row the lights-out hides is LEFT OUT, not drawn as blocks (MINE: a story is the photo, the length and the time, and the lights-out hides all three); with the board unreadable during a window, everybody's but the viewer's own.
- **The circles** (`Recap.tsx` RecapStrip, the feed's list header): the face, or the rower number in a circle without one; the ring in the blue until every row in it has been seen on this phone, then the hairline (the seen row ids kept on the phone, `recap/seen/1`); the first name under it in the small mono, YOU for the viewer's own (MINE). Gone when nobody rowed in a day. Read again with the pull down, a row logged, an account change. A drag along circles that run past the screen does not change the tab.
- **The stories** (`Recap.tsx` RecapViewer): a page to a row, the first photo filling the screen with a dark wash at top and foot; a row with no photo is the paper with its figures big in the middle. The bars on top, one per row of that rower's; the face, name, number and how long ago under them (a tap opens the rower); an X. At the foot the meters big, TIME and PACE (whole seconds, /500m), and SEE THE ROW: a tap there opens the row. The left third goes back, the rest goes on; five seconds a page; held, it stops; a drag down closes it. Past a rower's last row is the next rower's first row not yet seen; past the last, it closes.
- NOT built: a recap for a viewer who has not joined (the route answers JOIN FIRST and the circles are not drawn); seen rings moving to the end of the row as Instagram does (the server's order stands).

## Round 40c (2026-11-23): a held square lifts off the page

"whenever we hover over or like hard press one of the posts on the gallery, I need it to like animate open ... right now it just pops open ... I want to pick it up and lift it up and make it bigger ... I want to take it, lift it off the page, show it, give it the options. Then I can swipe down and have it be removed. Also, I feel like when I press and hold it to view it, I also want to see the how long and how fast stat." Type-checked only; NOT seen in a browser and NOT seen on a phone.

- **The held menu is `lift.tsx` `LiftMenu`** (it replaced `ui.tsx` HoldMenu; `HOLD_MS` and `HoldItem` stay in ui.tsx). Both holds use it: a square of a profile's grid (`Feed.tsx` RowGrid) and a photo on the feed (`ui.tsx` PhotoSwap `onHold`, which now hands on where the photo is, `Held.from`).
- **Up**: the held square is measured on the screen (`measureInWindow`) and the card is first drawn so its photo sits exactly on the square, then springs to the middle and grows to the card's width (about a third of a second, the native driver). The page darkens as it goes; the card's paper, its shadow, who and when, and the figures come up round the photo in the last part of the way; the list rises under it. The buzz is the held row's own (`buzz.thud`, round 34).
- **How long and how fast**: DISTANCE, PACE (to the second, "/500m" small after it) and TIME under the photo, in the feed card's figure style.
- **Down**: a drag down takes the card with the finger, smaller as it goes (to 80% at 420 px), and the dark thins so the page shows. Past 110 px or a flick and the photo goes back into its square as the dark goes (280 ms); short of that it springs back. A press off the card, on the card, or the phone's back does the same. SHARE LINK goes back into the square once the share sheet is done; the other lines close at once, as before.
- **The square stays on the page underneath**; the photo lands on it and the cover goes. MINE.
- **Reduce motion**: nothing flies; the card fades up in the middle and fades away there.
- NOT done: the finger that held the square cannot drag the card without lifting first (the phone keeps that touch on the page under the cover). No blur behind (no blur module in the build). NOT checked: Android, where the square's place and the cover's may differ by the status bar if the app is ever not drawn under it.

## Round 40d (2026-11-23): fixes from the owner's long list

- **The race grades itself on passes** ("optimize the number of people that I'm passing ... people that are passing me and people that I'm passing"): an open lane goes to the boat that will cross the rower soonest (inside 90 s), and a boat that never will (same speed, not beside the rower) gives its lane to one that will cross inside a minute, one trade every six seconds (`erg/ghosts.ts` nextBoat, `GhostRace.tsx`). Rivals at the start weigh lead changes three times as much.
- **The feed's pull-to-refresh spinner wears the ink**, so it shows on the dark look.
- **A field card turns by a JS pager, not a native scroller** (`Field.tsx` Flip): a drag on a chart scrubs and never moves the card; a drag elsewhere on the card turns it and keeps the drag from the tabs. The dots stay; the "Swipe: ..." words are gone.
- **A profile's field charts are the stats tab's cards** (`Stats.tsx` FieldCards), the rower's face first and everyone a swipe away. Average row and average pace are in the ink.
- **The pace chart** is 220 tall (was 150), its key is gone, its head says how many rows, and the picked row's ring is filled grey.
- **The stats tab's time frame and stat** are two centred buttons with a caret (`WordMenu` chip).
- **Sign-in** is Apple, Google, Developer sign-in, then Terms and Privacy policy; no heading, no "by signing in you agree", no line on abusive content.
- **Search** leaves the Instagram handle off.
- **The splash's count** springs up as zeros and the M, then counts.
- SEEN in the browser sandbox: the stats buttons, scrub vs turn on a card, the board's months, the feed's circles and a story. NOT seen: any of it on a phone, the race on the water, sign-in, the lift.

## Round 41 (2026-11-23): centred, wrapped, and the month as a word

- The profile's time frame is the centred caret button the stats tab has; on the stats tab the big number and its line sit centred under the two buttons (`Lead center`).
- The pace chart rules every 5 s (labels thin to what fits).
- A field card goes round: a swipe past either face lands on the other (`Flip`, a copy at each end of the strip).
- On the stats tab, a fastest 5k / 10k or a longest row opens THAT ROW (found in the rower's log by its day); total meters and the biggest day still open the rower.
- A held photo: a tap on the photo turns to the row's other photo; a tap on the figures opens the row.
- The 100K tab's month line is the menu (dotted underline, a drop-down of every month); the arrows are gone.
- SEEN in the browser sandbox: all but the held card's taps and the record tap. NOT seen on a phone.

## Round 41b (2026-11-23): the analytics compare with densities

"if we're going to show this sort of like you against everyone on a line chart, the line chart's probably not the way to go. It's definitely like a KDE ... Show me the KDE where I lie ... if we can't show it in one chart or one page, that's okay. Just make another page ... we can keep swiping"; "joules per stroke 441 and everyone else is 446. Is that a big difference? Is that a little difference? A KDE will help me there"; "For the rate and length graph ... there's only 1 dot on there ... We have all the race day data." Typechecked (app and site); NOT seen in a browser and NOT seen on a phone.

- **The line charts are gone** (`Field.tsx` Strip, Strips, SteadyField, WorkField). Each figure against everyone is now its own curve of every rower's figure (`reviewBits.tsx` FieldDensity, a Gaussian curve with Silverman's bandwidth worked out on the phone from the field's list): the grey filled curve on the ink rule with a tick a rower under it, the rower in the middle as the dashed grey line (MIDDLE and its figure), this row as the blue line with YOU and its figure, and where one way is better the part of the field the row beats washed in the blue. Under it one plain line: "Steadier than 74% of rowers" (a share once there are ten rowers, a count before that), and at the right of its name the way that is better ("Lower is steadier", "Neither way is better").
- **How big the gap is**: the sentence under each curve gives the two figures, then the middle half of rowers and whether the gap to the middle is small, clear or big against it (under a quarter of the middle half, under three quarters, more).
- **One figure to a face, as many faces as figures** (`Pages.tsx`, new: Flip's JS pager for any number of faces, going round, the dots from `ui.tsx` Dots so a tap or a held slide picks a face). HOW STEADY: the row's card, then split spread, steady pace, same stroke, rate held. RATE AND LENGTH: the row's card, the dot a rower, strokes a minute, meters a stroke. WORK PER STROKE: the row's card, joules a stroke, kept to the end (nearer zero is better, so nothing is washed). A face is there only where the row and the field both have the figure. The curves do not scrub, so a drag anywhere on them turns the card.
- **The card's questions page** draws the same curves bare, one a face, under AGAINST EVERYONE: steady (four), rate (the dots, then two), force (where the push peaks, same stroke), work (two).
- **Kept as they were**: pace along the piece against everyone, and the force curve against everyone.
- **Why rate and length had one dot** (`api/row100k/app/field`): the field put each recording to `userId`, the account that SAVED it, and every race-day piece was saved from the console on the owner's laptop, so the whole of race day was one rower, him; and it read only the newest 80 recordings. Now a recording is the rower's who was on the erg: the Rowtember rower it was filed against, as the account behind that rower when there is one (so a rower's phone rows and race-day rows are one rower); a console piece with no rower named is its own rower (MINE: his own unnamed console pieces count that way too). It looks over the newest 4,000 recordings, measures the newest six of each rower, 320 in all, read forty at a time; the force curve against everyone is grouped the same way. Still at most once in half an hour on the live site.
- NOT seen: any of it drawn, the curves in the dark look, a field of one or two rowers, how long the field now takes to work out on the live site (320 recordings measured where it was 80).

## Round 41c (2026-11-23): numbers for faces, dots you can hold, a gutter

- **No photo, the rower's number** in every face (`ui.tsx` Avatar `num`), as the story circles had it; Settings no longer says initials stand in.
- **Dots you can touch** (`ui.tsx` Dots): a tap on a dot goes to its page; a finger held on the dots and slid along goes page to page under it. Used by the field cards and the analytics pages.
- **Air round each card face** (Flip GUTTER 14): the spring's swing shows the gap, not a clipped card; two faces never touch. More room above and below the dots.
- **Stories**: the bars start under the iPhone's camera (read off a SafeAreaView, not the safe-area module the installed builds lack); no rule under the circles; the circles read again after a photo swap. **A profile's face is ringed when that rower has a story** and opens it (`Recap.tsx` StoryRing).
- **The check rolls in after the number** in the top bar (`mark.tsx` RollIn).
- **Profile stats**: All time first; the time button back at the left; the pace chart's range is the dots plus a margin, with a line every 1, 2 or 5 s as fits. The length card's "longer is more meters in a sitting, not a better row" is gone.
- **Rankings**: time frame, record and who (Everyone, Men, Women) are three caret buttons, centred. Caret buttons are 8-point corners, not pills.
- **The tab bar's highlight** is nearly the bar's height and a little wider than its slot, as Instagram's.
- **The splash's foot**: FOR YOURSELF AND OTHERS · V1.3.0.
- SEEN in the browser: the number faces, the story ring on a profile, the bigger highlight, the gutter and dots, the copy gone. NOT seen: the analytics' new density pages (Round 41b), the story bars on an iPhone, any of it on a phone.

## Round 42 (2026-11-23): the produced row

His words, by voice: "during the row, I want users to want to use our app during the row ... I want to produce a screen that they're looking at ... for a 5K, we get to run like a 20-minute television show"; "as I'm rowing, I want that screen to change. I don't want it to just change like a screensaver ... I want it to change a little intelligently. I want it to change when things in my stroke change"; "I want my eyes to be glued to my screen while I row"; and then "I like the idea of having a director / producer ... having them have a bunch of scenes to choose from and maybe cues for when to put those scenes in."

- **One more page of the monitor, the one after the race** (`screens/Produced.tsx`; every page there was is still there). It says PRODUCED, and after it, for a few seconds, the one word for the cue it just took (HALFWAY, PASS, PACE UP, LAST 500 M). A set distance only, as the race is. MINE: one swipe (or one tap) from the race and not ahead of it until he has seen it on a phone; the race is the page he said to land on.
- **Always up** ("The stats that are always important are how many meters are left, what's my average pace, and what's my ETA ... should be there all the time"): METERS LEFT, AVERAGE, FINISH over every scene. On its side the phone has NOW and TIME beside them; upright those two are under the stage, beside the curve.
- **The stage and the curve** ("some nice like animation on the left and showing their force curve on the right"). The stroke being pulled is drawn in the blue over the grey mean of the row so far: at the right on a phone on its side, under the stage upright.
- **The director** (`erg/director.ts`, no React, no network, no clock of its own). Told where the row is four times a second, it answers with the scene and why. Held by the monitor beside the race, so it has watched the whole row whichever page was up. The scenes:
  - LANES, the race as it was, five lanes.
  - DUEL, the same race with three lanes in view, or the rower's own ("reduce the number of people we're racing against to 3 ... 2 of the edge people fall off ... keep it at 1, 3 or 5"). The lanes grow about the rower's and the edge ones leave the water; nobody loses their lane (`GhostRace.tsx`, `lanes`).
  - THE FIELD FROM FAR UP ("one animation is the zooming out of that race screen ... very faint dots of everyone's row"). The camera goes up from the race's own picture until the whole field is on the water, the lane boats small boats and the live ones green, and comes down again. THE FIRST CUT WENT UP OVER ALL 5,000 M, and everybody was one thin column of dots, because every row leaves the start with the rower. Now it frames the field, and the whole course is a bar along the foot: blue for what is rowed, a box for the stretch on screen, a tick at half way. MINE, and the thing to react to.
  - TWO FORCE CURVES, the earlier stretch grey and the later one blue, drawn across after it ("the force curve for the last 1,000 ... versus the last 1,000. Or near the end ... the first 1,000 ... this last 1,000").
- **The cues.** The start: five lanes. A surge (the last 100 m two seconds a 500 quicker than the 100 m before): the rower's lane alone. A fade: three lanes. The curve's shape changed against the stretch before: the two curves. A boat about to cross the rower, or just crossed, and not in the picture: the lanes widen to take it in ("maybe there's a 4th and 5th added again"). Half way: the field from far up. A little before the last stretch: first stretch against last. The last stretch (500 m of a 5K): five lanes and nothing else. The last strokes (100 m): three lanes if somebody is beside the rower, their own if nobody is. The finish: five. And when nothing has happened for a while (about 70 s of a 5K): five lanes come in to three; from three, up over the field and back, or the last 1,000 m's curve against the one before; then back out to five.
- **No flicker.** A scene is up six seconds of the wall before anything but the last stretch takes the screen; a cue that comes sooner waits a few seconds and is dropped if the moment has gone, but a mark along the way (half way, first against last) keeps its turn. The far shot and the curves rest between showings.
- **A 1K is not a 5K.** Everything is cut to the piece (`planOf`): the curves are compared over a fifth of it (1,000 m of a 5K, 200 m of a 1K), the last stretch is a tenth, quiet follows how long the row will take.
- **Nothing is cut.** Layers of one stage fade into each other with the phone's own animation; the lanes and the camera are eased frame by frame, as the race is drawn.
- `npx tsx scripts/director-check.ts` rows a steady 5K, a 5K with two kicks and a changed curve, a 1K, and the demo row at ten times a clock through the director and prints each timeline. A steady 5K is 23 scenes; the two kicks and the changed curve are each caught inside 150 m and 300 m.
- MINE, all of it to react to: two seconds a 500 for a surge; the six seconds; the surge showing the rower alone and the fade showing three; the words; that a pass already in the picture changes nothing but the word; how unlike two curves must be (never seen against a real rower's curve: the simulator pulls one shape all row, so in the demo only the timed compares show).

**The same day, from his list:**
- **A tap turns the page** ("Let me just tap the screen instead of swiping"): anywhere that is not a button, and from the last page back to the first. The swipe is as it was.
- **A phone that is turned keeps its page.** It used to land between two pages or on the first.
- **The others row on to the line** ("When the race finishes, let the other rowers in my lanes also finish ... not idling"). The seconds on each lane stand at what they were as the rower crossed; the boats come up to the line at their own pace and stop on it.
- **The log form**: the title comes filled in, "November #18" (the month and which row of it this is; the site's own default, `/me` now says the month's count); the labels are Title and Description; the date reads "Nov 23, 2026" and opens a calendar made in the app (no phone date wheel: that needs a new build).
- NOT DONE: "Don't let the other screens ... go horizontal." Holding every screen but the live row upright needs a piece of the phone the app does not carry (`expo-screen-orientation`), so it needs a new build from him; nothing was added.

SEEN in a browser on the sandbox (headless Chrome, a demo row start to finish at ten and at twenty times a clock, upright and on its side): every scene, the camera going up and coming down, the lanes going 5 to 3 to 1 and back, both compares, the cue words, the last stretch and the finish with the boats on the line, the tap from page to page, the page kept through a turn, the log form with its title and date, the calendar open and a day of last month taken (the title steps aside for the site to number). NOT SEEN: any of it on a phone; a real monitor's curves through the director; the tap on a phone, where it shares the page with the swipe.

## Round 43 (2026-11-23): one push a row, and the bell under "every row"

- **Two pushes for one row** came from two tokens for one phone (a phone set up again keeps getting the old token's pushes). Saving a token now drops the account's other tokens of that kind (`api/row100k/app/push`); a phone cleans itself up the next time the app opens.
- **"Every row" turns the bell on for everyone you follow** (and "every row of the rowers I follow" the same): the relation's `bell` reads on, with `bellAll` saying why (`lib/rowSocial.ts`).
- **Turning the bell off under it asks**: "Off for <name>" or "Open Settings" (Profile.tsx). Off for one rower adds them to `RowSocialSetting.quiet` (new, additive column), which the blanket settings skip (`lib/rowNotify.ts`); turning the bell back on takes them out.
- Checked on the sandbox database: plain follow, bell off; every row on, bell on and asks; left out, bell off. NOT seen on a phone.

## Round 45 (2026-11-23): 11/26, records that open their row, a policy that does not promise

- **The 100K tab's title is the month**, "11/26" with the month in the blue (mark kind "month"); a press opens the months (Board.tsx MonthSheet); the board's month is held outside the screen (`useBoardMonth`). The admin look swap is a long press now.
- **The check leaves with the number** (mark.tsx BadgeSlot): it rolls out with the old word and in after the new.
- **Stats**: median row and median split side by side; the stat chosen is remembered (for the app's life and on the phone); a card claims a sideways drag at 6 points.
- **Records name their row** (`RecordRow.entryId`, from the board's own entries): a fastest or a longest opens that row at once, on the stats tab and on rankings; rankings' three buttons fit one line (`tight`), and a fastest shows its pace under its time.
- **Bests link to everybody's**: "Everyone's fastest 10k · rankings →" under a rower's bests.
- **Privacy policy (2026-11-23)**: no promise never to sell or advertise ("today we do not ... we will change this policy before it starts"); birthday, height and weight used in aggregate; a rough location may be estimated from the IP and the machine.
- SEEN in the browser: 11/26 and its menu (October picked), medians side by side, the rankings line (desktop width). NOT seen on a phone.

## Round 46 (2026-11-23): a bar while a row is sent, and the time it was rowed

- **A bar under LOG** (owner: "we need like a animation for loading/sending or a % going up ... it's a little unclear, like how long does it have left, or is it working"). The button gives its place to a big percentage, the step it is on, and a bar (RowScreen.tsx `Sending`). The count is `Progress` from upload.ts `logRow`: 12% for cutting the two photos down, most of the rest by BYTES that have left the phone out of the bytes of both photos and their small copies (a photo is sent with a request that reports on its way up, not `fetch`), then the row's save, then the recording when there is one. A step with no count creeps along the stretch it was given, and a light band crosses the bar all the time, so it is never still and never goes back.
- **A monitor row prints the time it was ROWED** (owner: "if it's a PM5 over Bluetooth, we should set the time as the time rowed, not the time submitted"). `src/lib/rowedAt.ts`: the recording tied to the row (RowTelemetry.entryId) says when it started and how long it ran; start plus length is the clock printed on the feed, the row's page in the app and on the site, and the hour in the hours chart. NOTHING is stored and the database was not changed, so monitor rows already logged show it too. A demo, a finish after the submission, or one two months before it, is not believed. The feed's ORDER is still by submission, and on the site's feed a row rowed on another day keeps its landing day's section (the app's card says the rowed day: `FeedItem.rowed`).
- MINE: the rowed time is the FINISH (start plus length), not the start.
- NOT DONE: the recap's "2 h ago" (Recap.tsx and its route were another session's that hour) still counts from the submission. And the third ask of the same message, every monitor row logged at once with photos added after: not built, see the hand-over note.
- SEEN in a test browser on the sandbox: the bar from 2% to 94% over a throttled connection with two real photos (the storage and the save were stood in for, nothing was sent anywhere real); the feed's top row reading "Yesterday at 12:52 PM" where it read "Today at 3:11 AM". NOT seen on a phone: the byte count over a phone's own network.
- **The end buttons never flash on the first stroke** (owner, the same day: "as soon as I started rowing ... like the first stroke, it pulled up those buttons to like submit and cancel my row, and then they went away"). "The meters have stood still" was a note taken once a second, and before a row they have stood at nothing for as long as the rower took to sit down; the first stroke made the meters 1 while the note was up to a second old. It is worked out as the screen is drawn now (RowScreen.tsx Monitor), and a piece the monitor calls finished has to have been so for 1.2 s. SEEN on a demo row at clock speed (first stroke 7 s after the monitor came up: no buttons) and at a real finish (buttons about 1.5 s after). NOT seen on a monitor.

## Round 44 (2026-11-23): the row just logged, lifetime and the board

His words: "instead of the number that counts up being the 5,000 ... I want it to be ... my lifetime"; "my next thing is till like 1 million ... the progress isn't very large ... maybe we change the axes"; "saying 115 of 100K doesn't really do it for me here ... show this November stat is by the board ... my number increasing and then my position changing"; "I want to see Abraham's name here ... show the people that are ... 1 below me and 5 above me". Typechecked; NOT seen in a browser and NOT seen on a phone.

- **The row just logged** (`RowPage.tsx` Logged): the big count-up is ALL-TIME meters, rolling from before the row to after it, in the ink; the row itself is the small line under it (+5,000 m, the time, the split).
- **The next mark** (the axes changed): a bar over a round stretch sized to the row, the smallest of 5K, 10K, 25K, 50K, 100K... that is at least four times the row, so a 5K fills a fifth of 25,000 m. "To 1,250,000 · 2,000 m to go"; a row that crosses one fills its stretch to the end and says PASSED. The ends of the stretch are printed under the bar.
- **The next rung**: its thin bar starts where the rower stood at the start of the month, or at the rung below, whichever is later (never at 0): "To 2M · 755,000 m to go". New tag as before.
- **The month's 100K bar** shows only while the month is still short of 100K (or this row gets there: THE 100K CLUB). Past it, the board is the month.
- **The month as a slice of its board** (Climb, Slice): the rower's line with five above and one below, each with place, rower number, name and meters, read from `/api/row100k/app/board` (the 100K tab's rows and mask: blocks for a hidden total, the run-up's shape, no place for the hidden elite). The rower's meters count up; if the row passed anybody, the line starts under them and rises over them as each drops a place, then the window settles to five above and one below (a short climb: the line visibly rises, the window follows a beat later; a long one: the window rides with the line). Places belong to the slots. Under it: "9,000 m behind 012 · Abraham Singleton", "Level with", or "Behind 012 · Name" when the board hides that total; "Leading the board" at the top. A line opens its rower. A rower who is one of the hidden elite in a lights out does not move.
- **Against your usual**: every figure in the ink, better or not; the big meters of a row's page too.
- **Analytics**: the date, the monitor and "PM5 over Bluetooth" left the head; they open the foot now, over the monitor's serial line and the packets.
- **Coaching is for a goal**: every cue reads "For a faster time: start 1.8 s a 500 quicker." with the goal first (in the grey): For a faster time / To hold one pace / For the same speed on less effort / To not fade at the end / To not fade or burn out / For more speed from each stroke / To be more consistent; a fade says "For a faster time, or to hold one pace". The rate-and-length card's "Next row:" lines and the field pages' "How do you move it?" answers say what they are for the same way. No cue claims the heart rate: nothing here reads it.
- MINE: the step sizes (four times the row); the lifetime count in the ink, not the blue; the 100K bar kept for a month short of it; the window's lag.
- NOT seen: any of it drawn; a climb past many rowers; a row logged during a lights out; a long name in the slice. NOT changed: `pm5/analysis.ts`'s own "what next" lines (the site's copy), printed only when no cue could be made.

## Round 47 (2026-11-23): stories by the time rowed

- The stories keep a row for a day from when it was ROWED (lib/rowedAt.ts, as the feed prints it), not from when it was sent, and order and age them by that time (`api/row100k/app/recap`). Site only; no app update needed.

## Round 48 (2026-11-24): a demo row can be logged, pretend

- Owner: "if I submit the demo row, I want to run through like the post screen. Like I want to be able to fake submit a row."
- A demo row's end buttons are now the real ones: DISCARD and LOG X M, with "Just its analytics" under them (the old end). LOG opens the real form, headed "Demo row · nothing is saved · photos optional"; the photos can be left empty. Its LOG runs the progress bar through the real steps (about three seconds, "A demo: nothing is being sent.") and lands on the page a logged row lands on, headed "Demo row · nothing was saved": all-time count-up, the bars, the month's board with the demo meters added to the rower's line (it climbs over anybody it would pass), the read of the piece, DONE.
- Nothing leaves the phone: no row, no photos, no recording kept, no read of the session again, no stickers dropped. The page has no like/comment/share, no three dots, no stickers or reels.
- In development a demo row used to log for real; it is pretend there too now (log by hand for a real one).
- Seen in the sandbox (1,000 m demo at 40x): form, bar, page, board +1,000. NOT seen on a phone; a demo climb past other rowers not seen (the sandbox rower leads the board).

## Round 49 (2026-11-24): the wiki, and the arcade's first game

- THE WIKI (owner: "give me a wiki for the future planning ... just for me ... put it in the settings page"): Settings, Wiki, admins only. screens/Wiki.tsx draws wiki/pages.ts: pages in the order of the work (now, being built, next, later, background), lists, steps, quotes, and two drawings (one 250 m game as a minute; a 5K as twenty blocks). mobile/PLANS.md is the same plan as a file; mobile/ARCADE-RESEARCH.md the research.
- 159, THE FIRST GAME (arcade/): hold the pace you lock in; every 50 m a shot at the rocks; four hits win, rocks left wipe you out; a wobbly 50 m can still hit, LUCKY. Title card with the flip dots and the briefcase (5 s, or 150 m), band = 1 SD of your own stroke paces (1.5-4 s), chest after every game (one item, or three with the rainbow), 38 skins over hull, oars, rower, aura in five rarities, kept on the phone. Settings, Locker (admins) to wear them. The director's schedule: 5K at 1,000/2,000/3,000/4,000, 2K at 1,000, 1K at 250, every 1,000 m on a plain row. On the produced page it takes the stage; on the other pages it lies over them; never on the last page or once stopped. Admins only: the store build has no games.
- Pure logic, checked: scripts/arcade-check.ts (steady rower wins ~68%, wobbly ~0%; drops 60/25/10/4/1).
- Seen in the sandbox: a 1K demo at 10x (title, rocks, HIT, gauge, wipe-out, chest), the wiki and its drawings, the Locker. NOT seen on a phone or a real PM5. Open: play length (200 m, ~48 s, against his 30 s), the race boat wearing the skin, a server table for skins.

## Round 50 (2026-11-24, overnight): both photos in stories, the ratings tab

- STORIES SHOW BOTH PHOTOS (owner: "I actually do want to look through both of the rows, photos ... one right after the other"): a row with two photos is two pages back to back, the bars count pages, taps step pages; the row's figures are on both. The recap API sends `photos` (both) beside the old `photo`. A browser tap on the left third went forward (no locationX on a click); it falls back to pageX now.
- THE PROFILE'S THIRD TAB IS RATINGS (owner: "this tab I need their elo here ... average 5K pace and the standard deviation"): a bell-curve icon; the arcade's rating (own page, admins only), the 5K average pace and its spread over all 5Ks (rows within 50 m of 5,000), and a dot strip of every 5K with the average and one deviation shaded. The profile API sends `fiveK`. The meters-per-day calendar and the every-month list moved to the foot of the profile's STATS tab ("back to the stats tab"; the stats tab of the app keeps the community's calendar).
- Seen in a headless Chrome against the sandbox; NOT on a phone. Not seen: another rower's ratings tab, a rower with no 5Ks, a story row with no photo.

## Round 51 (2026-11-24): tap, not swipe

- THE ANALYTICS' CARDS TURN ON A TAP (owner: "there's 5 charts. The swiping, it doesn't feel very good. So instead, can we just tap on those and have them go through?"): Pages.tsx (the many-faced cards) and Field.tsx Flip (the two-faced cards, also on the stats tab and the profile) no longer take a sideways drag; a quick tap anywhere on the card is the next face, round and round (ui.tsx useTap: down and up inside 300 ms, moved under 8 px; a held or dragged finger reads the chart). The dots still go straight to a face.
- A ROW'S TWO PHOTOS LOOP ON A TAP (owner: "anywhere where we're opening up those 2 photos, we should be able to tap and have them loop back and forth ... I had to like tap one direction then the other direction"): the photo viewer with two photos turns to the other on a tap anywhere; a gallery of many keeps right-on, left-back.
- Seen in the sandbox: a stats card turned by a tap on its words and back by a tap on its chart. NOT on a phone; a tap on a button inside a card also turns it.

## Round 52 (2026-11-24): a row off the monitor logs itself

- THE ROW IS LOGGED THE MOMENT IT ENDS, WITH NO PHOTOS (owner, 2026-11-23: "Strava does this thing where it's like it automatically logs the row and then lets you add the photos ... the intention is that every row gets logged"; 2026-11-24, asked whether to build it: "Yes, build every single thing you need"). `src/autolog.ts` has the whole of it; the sending starts in `erg/useErg.ts`, at the root of the app, so it happens whichever screen is up. The site makes the row out of the recording alone (`api/row100k/app/erg`, `{ doc, log }`): its meters, its time and its day come off the recording, never off the phone. A row typed in BY HAND still needs its two photos before it exists.
- WHICH ROWS: 500 m or more, or a set piece rowed to its end however short. Shorter pieces wait under "Rowed, not logged yet" with LOG, as before. MINE, the 500: he was asked for the shortest row worth logging by itself and said to build it.
- WHEN: a finished set piece, about a second and a half after the monitor says so. A piece stopped short or just rowed: when the monitor moves on to another piece, ten minutes after the phone last heard from it, the next time the app opens, or at once on LOG.
- THE MONITOR'S FOOT says LOGGED with DONE and ADD PHOTOS under it; NOT SENT YET with DISCARD and TRY AGAIN when there is no signal (the row stays on the phone and sends itself, less often each time). A piece that does not log itself keeps DISCARD and LOG, and LOG now logs it there and then.
- THE FORM IS THE SAME FORM, on a row that exists: photos two or none, the title the site gave it, the words, the day. Its button reads ADD THE PHOTOS, SAVE or DONE by what it would do. DELETE THIS ROW at its foot, asked twice, is what DISCARD was.
- A ROW WITH NO PHOTOS: on the feed and on its own page the rower sees a dashed ADD THE TWO PHOTOS where the pictures would be (nobody else does); EDIT ROW opens on its photos and one visit to the library fills both. The site's feed, row page and profile grid already drew a row with no photos.
- NEVER TWICE: the site knows a recording it has made a row of (by the instant it starts) and answers with that row; a deleted row stays deleted. A piece whose connection dropped and came back is two recordings that start together: the whole one is the row, the short one is marked and left to delete.
- NEVER WHAT WAS THERE BEFORE: pieces already waiting on a phone when this arrived keep their LOG and are not sent by themselves. NEVER A DEMO: the demo row says LOGGED and sends nothing.
- THE SITE: `app/row100k/logEntry.ts` is the second half of `api/row100k/rows` moved out whole (rate limit, caps, title, the owner's note, the followers' word), so both doors save by the same rules. No change to the database.
- IN DEVELOPMENT ONLY, `?demo=600&speed=10&as=real` in a browser rows the simulator as a real piece, to drive all of this against the sandbox.
- Seen in a headless Chrome against the sandbox: a 600 m piece logged 1.5 s after its finish and two photos put on it after; DONE with no photos, and that row on the feed, its page and EDIT ROW; no signal at the finish, then TRY AGAIN; LOG pressed part way; DELETE THIS ROW; the app closed mid-row and the piece logging itself eleven minutes on; one recording sent twice makes one row; a demo sends nothing. NOT on a phone, NOT on a real monitor. Not seen: the monitor moving on to another piece, a connection that drops and comes back, the day's cap of ten refusing a row.
- KNOWN: an app closed by the phone mid-row logs what it had heard by then (the meters can be put right in EDIT ROW). Followers who asked to be told hear of every piece, a warm-up of 500 m included.

## Round 53 (2026-11-24, overnight): the arcade's world, the show, 159 as a match

- THE LOOK (owner: "think chess piece size ... Monopoly piece going around a board ... it doesn't have to be a boat ... I am a box. I am shooting circles"): arcade/Token.tsx, a small line-art box with eyes; the four skin layers are now Box (body), Shot (what it fires), Hat, Trail (aura). Ids and rarities kept, so owned items survive. BoatArt.tsx kept (the rocks game).
- HOME (arcade/Board.tsx): water, land in the corners, an island with a palm, a dashed loop the piece wanders at the rower's pace (a lap is 125 m), fish; room for four.
- THE SHOW BY THE CLOCK (arcade/show.ts, useShow.ts, screens/Show.tsx), admins only: the produced page becomes the show (on a plain row it is page 1 after the numbers). Intro 60 s, home 60 s+ with MATCH FOUND, the lobby on the next whole minute with the ready check in its last 12 s, the match, 12 s celebration, home; no match past 80%; level up at 90%, the finish line, the chest at 100%. Minutes scale with the piece (floor 0.2), real-time floors keep a 10x demo watchable. The figures always show: meters to go, this stroke, finish, average.
- 159, THE MATCH (arcade/match.ts, bots.ts): cool 3 s, aim 3 s, fire; a hit when the aim's pace is the given pace or faster in whole seconds (HIT_SLACK 0.9); damage = meters rowed in the aim; both landing cancel; health 65 m on a 5K (x target/5000, floor 0.35). Bots are other rowers' saved rows with their own median pace. Celebration: XP (match meters + 100 win / 50 draw; level 2 at 1,500, +250 a level), Elo (1200, K 32), the chest, lifetime ticking.
- Checked: scripts/arcade-check.ts, 109 checks (steady 1:59 wins 65% against level bots, wobbly 23%; no match past 80%; finale at 90/100%). Seen in the sandbox (1K demo at 4x: match, NO MORE MATCHES, final chest). NOT on a phone or a real PM5. The intro's title was cut ("ROWVEM..."): the big line now reckons a full size per letter.
- Open, for the owner: the hit rule, health, the failed ready check costing a shot, plain bots, the art. The admin's produced page no longer shows the director's scenes.

## Round 54 (2026-11-24, morning): the arcade's art, polished (Fable)

- The piece: eyes with a glint, cheeks, a smile, a blink, a worried face when the aim is off; squash and stretch on each stroke (a transform string now, the old scaleY was ignored on web); line weight scales with size.
- The rarity ladder made plain: common a flat colour, uncommon two-tone, rare a shine and a passing glint, epic a thing added (the bird hops and chirps, halo, captain's cap, viking), legendary always moving (molten lava, fireball, ball lightning, the crown's sweep, the rainbow, starfall). Ids, names, rarities unchanged.
- The board: sand, grass, shallows and surf, the path as a ring of board-game spaces, fish, a palm with coconuts, a lighthouse; its own dark mode.
- The match: muzzle puffs, streaks, hit bursts and shakes, cancel sparks, miss splashes; health bars whose lost part lingers in yellow and pulses red when low. Level up rays, a waving finish flag.
- The chest: redrawn; shakes, flashes, confetti; cards pop in and float, rarity tags, a rainbow border for a legendary; the card no longer covers the line under CHEST.
- Seen in headless Chrome only. Unsure on a phone: the frame cost (the board and up to 20 moving locker cards), Android has no card glow, the hit burst briefly covers the piece.

## Round 55 (2026-11-24, after he watched the demo): 159 single player, the island

- HIS WORDS: a PvE auto-battler as single player, pace-driven like an idle clicker; the same intro, then straight into single player, no matchmaking; he circles the island, a monster on the centre island; the target fixed at 1:59 for now; a bar always filling while he rows, faster the nearer 1:59, a throw when it is full, NO cooldown; about 3 monsters in a 1K; monster health and damage grow; boats recruited that help (one auto-throws, one makes him throw two). He wants to row it on his 5K today.
- BUILT: arcade/pve.ts (the loop, pure), arcade/Monster.tsx (line-art monsters, every fifth a crowned boss), Battle in screens/Show.tsx, the "battle" phase in arcade/show.ts (intro, then the island until 90%, then level up, finish, the one chest). The pages jump to the show as the island starts.
- NUMBERS (scripts/pve-check.ts): the bar fills in 3 s within 1.5 s of 1:59, falls off by e every 8 s past that, never under a fifth while moving. Damage 10 x 1.1 per kill, times 0.4 to 1 by how near the pace sat while the bar filled. Health 150 x 1.25 per monster, a boss x1.25. Crew: a DECKHAND at 2 KO (throws every 5 s, 40% of his power, whatever the pace), TWIN at 4, a second deckhand at 7, QUICK HANDS at 10, a third at 14. A 1K at 1:59 gets 3, a 2K 8, a 5K 15; at 2:05 a 5K gets 10, at 2:10 five.
- DEMO ROWS NO LONGER MOVE THE RATING; the rating started again at 1200 (kept under arcade/rating/2; the old one, all demo games, is left on the phone).
- THE MATCH (multiplayer) is kept, behind ShowCtx.solo = false.
- Seen in headless Chrome against the sandbox (a 1K demo at 4x: intro, the island, KOs, the chest). NOT on a phone or a real PM5.

## Round 56 (2026-11-24, afternoon): the rest of his notes on the demo

- THE MATCH GETS THE BAR (his words: "the always-filling bar, filling faster near pace, with no cooldown"): arcade/match.ts rewritten. Each piece's bar fills by the island's `nearOf` against the pace it was given (4 s of its meters); full, it throws at once: THROW 10 times 0.4 to 1 by how near the pace sat. Every throw lands (no luck, no cancels). Health 300 on a 5K. Checked (arcade-check.ts): about 1:40 a match; steady 1:59 wins 63% against bots of its level, wobbly 2%, steady 2:30 43%. The failed ready check starts the bar a throw behind.
- WHICH GAME: `arcade/mode.ts`, single player by default; the arcade tab on his own profile has SINGLE PLAYER / AGAINST ROWERS.
- ONE CHEST, AT THE END: the match's celebration has no chest and gives no items (his piece hops there instead); the one chest drops at the end of the row, and now also when a row stops short after the intro.
- THE ROW'S GAME ON ITS PAGE: `arcade/games.ts` keeps the last 30 games on the phone (XP, the XP before, KOs or matches, the items) and binds each to its row id when the monitor logs the row (or the form does). RowPage shows THE ARCADE after the stickers and reels, before the analytics: +XP, the level bar, each item with EQUIP. On the rower's own rows only, where this phone played.
- THE ARCADE TAB: his piece in a round frame, hopping; the level and its bar; CHANGE THE LOOK opens the locker; the mode switch; the rating under it.
- THE LOCKER: the piece and BOX / SHOT / HAT / TRAIL pinned at the top; the one layer's items scroll under it, four across. Gone: "x of 37 found", "Every match of the arcade ends on a chest ...", the rarity legend and the rarity words on cards (the coloured strip on each card says it).
- SMALLER: the show's figures max 36 (was 46), banners 26 (34), titles 44 (56), the board's pieces max 76 (92), the match HUD and pops about a fifth down.
- THE SPLASH VERSION IS A STAMP: `src/build.ts` holds the all-time meters taken when an update is published (`node scripts/stamp-version.mjs` in mobile/, then commit it), with a letter when two ship at the same meters. Shown from the first frame; never live.
- Seen in headless Chrome against the sandbox: a 1K demo (island, KOs, the chest, DONE, the row page's arcade with EQUIP), a 2K demo against rowers (the bar, HIT −10, YOU LOSE with DEMO, NOT RATED), the arcade tab, the locker's BOX tab. NOT on a phone or a real PM5.
- OPEN: the target stays 1:59 (harder over time? his own 5K pace?); a 2:30 rower barely hurts the first monster; more crew kinds; monsters hitting back; the games list is on the phone only (a server table so it follows him is not built).

## Round 57 (2026-11-24, evening): the sign-in page from the splash, the search's lines as Instagram's

- THE SIGN-IN PAGE (his words: "login page should probably have the same preview as our splash screen. You should have like the row app name and the total number of meters rowed. Because right now it's kind of bare ... let's put the buttons closer to the center of the screen, put some header there, do a little graphic"): `Account.tsx` SignIn. The top half is the splash's: ROW at 76 with the O in the blue, every meter logged under it in the splash's zero-padded count with the blue M and METERS ROWED (still, not rolling: the splash has just rolled it; the number is the splash's kept total, then the fresh one, `useAllTimeMeters` in `splash.tsx`), and three lines of water in the blue under that, fading downward, as the little graphic. The masthead stands on the middle of the screen; the buttons start just under it, at most 400 wide and centred, and Developer sign-in and Terms / Privacy policy are centred too. The page scrolls, so the Developer's password field is never under the keyboard. The Developer sign-in works exactly as before (same call, same spinner bar). With no total at all (first launch, no network) the mark and the water stand alone.
- THE SEARCH'S LINES (his words: "the text is a little large ... what I want to copy from this is just the text sizing and placement, and where they have like a bio or who's following them, we can just put their total number of meters rowed"; his reference, Instagram's search results): `Social.tsx` PersonLine with `sub`. A round avatar of 48 on the left; the name in Archivo semibold 15; under it, in grey Archivo 13.5, the rower's number and all-time meters ("001 · 630,000 m"). The meters column at the right is gone (the grey line says it), and so are the rules between lines, as on Instagram. Recent and Most meters both wear it; Most meters keeps the board's bars behind the lines. Followers, following and the other lists keep the old line.
- Seen in a browser at phone width (the total and the people faked on the page: the live API refuses localhost). NOT on a phone; the Apple and Google buttons only draw on a phone.

## Round 58 (2026-11-24, evening): the monitor's titles, the stuck page, the sideways view, the demo's speed, a row stopped part way

- EACH PAGE NAMES ITSELF IN THE BAR (owner: "I want the top of each one of these to show me the title of the screen ... where that live 5000 is, let's show the name of the screen that I'm looking at"). The bar is ← APP at the left, the page's name in the middle (RACE, ARCADE, RACE, UPRIGHT, PACE, RATE · WATTS · HEART, SPLIT CHART, SPLITS, END THE ROW; `TITLE` in RowScreen.tsx), and at the right DEMO, the monitor's name, WAITING before the first stroke, or DISCONNECTED in the red. "Live" and "5,000 m" left the bar (the race and PACE pages say the meters to go). The last page's own "End the row" line went, as the bar says it. The pages are now one list in order (`order`), so the dots, the titles and the page numbers cannot disagree.
- THE PAGE THAT WOULD NOT MOVE (owner: "sometimes like I scroll and the little bar at the bottom changes, but the actual screen doesn't. It just stays on like the fancy screen"). The cause: during the arcade's ready check, a match against rowers and its celebration, the show was laid over whatever page was in view, the whole screen and opaque. A swipe moved the pages and the dots under it; the show stayed on top until the match ended. FIXED: nothing is laid over the pages any more. As the ready check starts the pages go to the ARCADE page, once a match, and a swipe away from it is the rower's own. The strip also takes its page from where it comes to rest, not only from the words on the way.
- SIDEWAYS, TIDIED toward the upright one he likes: the side margins 28 (were 20), the bar a little shorter; the END THE ROW words and buttons, and the buttons that come up when a row stops, in one centred column at most 520 wide instead of the screen's width; the split chart no longer cut at its top and foot; a demo's strip and the page dots share one line, so the race keeps its lane height. MINE, not changed: the race's own sideways layout (the name across the middle of a lane, faded under a boat). It is as the rounds of the race left it; it is drawn name-over-boat only when a lane is 46 points or taller, which on a phone on its side with nothing under the pages is about where it sits.
- THE DEMO AT TWO SPEEDS, AND A SCRUBBER (owner: "can we do like a real-time demo versus sped-up demo row? ... I would like to be able to scrub the demo rows, at least for the real-time one for sure"). On the log screen: "Run a demo row" as before (ten times a clock; the App Store reviewer's path is unchanged) and under it "Or a demo row in real time". Under the pages of any demo: II (hold), 1× and 10×, then the piece as a line with a knob, the meters at its end. A finger down on the line and slid shows where it will land in the blue; the row is there when it lifts, forward or back, on the page that was in view. A landing rows the piece again from its start and straight on to that meter in one go (erg/link.ts `until`, useErg.ts `demoCtl.seek`), so the race, the arcade and the director start over from there; that is why it lands on the lift and not under the moving finger. MINE: the three speeds and the landing on the lift.
- A ROW STOPPED PART WAY, as it stands (his question: "how does progress work when we have to stop in the middle of a row ... we need to be able to still log the meters"). Nothing is lost, and it was already so:
  - The piece is written to the phone every 15 s once it passes 100 m, as the app is left, and as the connection drops (useErg.ts keep).
  - Stopped with the monitor still connected: six seconds still and DISCARD / LOG X M come up under the pages; LOG logs the meters so far at once (or, under 100 m or 8 strokes, opens the form with two photos). Pieces of 500 m or more that nobody logs send themselves once the monitor moves to another piece, or ten minutes after the connection goes, or the next time the app opens (autolog.ts).
  - The connection drops: DISCONNECTED in the bar, the meters stay on the screen, and the same LOG logs them. NEW: RECONNECT AND GO ON under the two buttons. It finds the monitor again and carries on with the piece: the monitor still has its own count, so the recording from there is the row, and the half before it stays on the phone marked as the first part of a longer row (autolog.ts, NEVER TWICE).
  - GAPS, NOT BUILT (for him to decide): (1) after a reconnect the row's recording starts where it picked up, so the analytics and charts lack the strokes before the drop, though the meters and time are whole; (2) a piece stopped part way with the monitor still connected and the app open does not log itself until he presses LOG, the monitor moves on, or the connection goes (the screen stays awake, so the buttons are in view); (3) a piece under 100 m is not kept at all.
- Seen in headless Chrome against the sandbox (admin, 5K demo at 10x), upright and on its side: every title, the arcade page, the strip, a scrub from about 2,000 m back to 652 m staying on its page. NOT on a phone or a real PM5: the reconnect, and a match against rowers going to the arcade page (that code path was read, not watched).

## Round 59 (2026-11-24, evening): the course, from his notes after the island

- HIS NOTES (relayed): one screen pays ("you only get rewards for the stuff that's on your screen ... I don't want to see that I got like Elo when I was playing the PvE game"); monsters fight back ("3 monsters worth of battles with my 1 HP bar, and then maybe the 4th one is a boss ... after I beat this section of the course, my HP gets restored ... if I die, I just restart back to the beginning"); areas sized in meters, an infinite clicker curve, many skins of one enemy then a boss; an end summary ("XP gained, item gained, number of people killed"); weapons are SKILLS that "fill up in 1 second if you're rowing at the pace that you're rowing at", some with a difficulty index (a z), up to three charging at once, rolled, upgradable; coins are the damage done, i.e. the meters, spent on boat upgrades; no hands; two modes to try (the boss course, and a Vampire Survivors swarm).
- BUILT: `arcade/pve.ts` rewritten as THE COURSE. Stages of four (three skins of one kind, then its boss: crabs, gulpers, eels, toads, the tangle). Health in meters: 250 m x 1.12 a monster, a boss x2.2; each kill in a run makes the skills x1.07. The monsters hit the HULL (500) every 3 s, 2.4 a hit (a boss 1.5x), scaled to the rower's own speed. Boss down: hull mended. Hull gone: WRECKED, back to the first monster, coins and XP kept.
- SKILLS: three slots, each rolls one of two: JAB/FLICK (1 s), THROW/SPEAR (3 s), CANNON (8 s)/ANCHOR (10 s). Each fills in its time at the rower's OWN pace (median 5K; 1:59 without one), within 1.5 s; slower falls by e every 7 s (floor 0.15); faster up to 1.3x. FLICK, SPEAR (z 1) and ANCHOR (z 1.5) aim at own - z x spread (the profile's 5K spread; 3 s without one) and hit 1 + 0.5z harder. Shares of a meter's damage: 25 / 35 / 40%.
- COINS = damage dealt (about the meters at the first monster, more as the run grows). `arcade/boat.ts`: coins and three upgrades bought on the arcade tab (THE BOAT): DAMAGE +12%, HULL +15%, QUICK -6% fill; 400/300/500 coins x1.6-1.7 a level.
- ONE SCREEN PAYS: the course adds coins at the end and never touches the rating; the intro shows coins instead of the rating in single player. A match still pays only the rating and XP.
- THE SUMMARY: a "summary" phase after the chest (held 7 s of the wall): XP, monsters down, bosses, furthest stage, coins, wrecks, the item(s). The row page's arcade block adds a line of the same. games.ts keeps coins/bosses/best/wrecks/meters.
- The match keeps the first island's bar numbers (moved into match.ts).
- TUNED (scripts/pve-check.ts): 1K at own pace 3 KO; 5K at own pace 10 KO, two bosses, no wreck; 6 s slower wrecked once; upgrades 5/5/3 take 25 minutes from 14 KO to 22.
- Seen in headless Chrome against the sandbox: a 2K demo at 10x (stage 1's boss, STAGE 2, the hull bar and the three skills, the summary), the arcade tab's upgrades. NOT on a phone or a real PM5.
- NEXT: the swarm (wiki page "swarm"): the boat roams open water steering from a chasing school of fish, speed from the rowing, skills as area attacks, pickups; a director alternating it with the course.

## Round 58b (2026-11-24, evening): the ROWING strip on the bar

- FOLLOW-UP, the same evening: the ROWING strip (the row in progress, shown off the monitor) was drawn at the foot of the page, and the tab bar floats over the foot of the page, so on his phone it sat half under the bar (owner: "This shouldn't be able to happen"). It now rides on the floating bar itself (App.tsx TabBar `above`): a dark rounded strip in the bar's own glass, 8 points over it, moving and tucking with it, on every tab. Seen in headless Chrome at phone width; NOT on a phone.

## Round 60 (2026-11-24, evening): the swarm, and the director between it and the course

- HIS WORDS: "maybe our director can do a round or two of the single boss, and then a round or two of the Vampire Survivors type of game"; the boat roams the water in free X/Y, auto-moving and pathing away from a mob of fish that follows it; skills fire on their own as area attacks; rowing speed sets how fast the boat moves; mobs drop coins or XP the boat paths over; "more things moving around, more things exploding".
- BUILT: `arcade/swarm.ts` (pure). The boat steers itself (away from fish within 30 m, weighted 1/d², toward the nearest pickup, a little wander; turns at most 2.6 rad/s); its speed is 500/pace m/s of the last four seconds. Fish at 0.97 of the rower's own pace's speed (a big slow one at 0.8, a quick one 1.08), 8 health growing 80% a minute (the big one 2.5x), up to 44, spawning 34 m out every 0.9 s down to 0.3 s. Touching (2.2 m) bites 9 hull a second each. The course's three skills, filling the same way, go off as areas: 7 m pulse round the boat, a 9 m blast on the nearest fish within 26 m, a 20 m ring. A fish leaves coins (its health) and 3 XP; drawn in from 14 m, taken at 2.5 m, sunk after 30 s. A round is 120 s of a 5K, cut to the piece (never under 45 s), or until the hull is gone (SUNK).
- THE DIRECTOR (`show.ts`): a "swarm" phase. After a course card (STAGE CLEAR or WRECKED) is held 3.5 s of the wall, a swarm round; its end held 3 s; then the course again where it was (`pve.rest` moves the monster's clock past the round). The finale at 90% and a stopped row settle a round under way. XP and coins of the rounds go in the row's totals; the summary adds FISH; the coins go in with the chest.
- THE SCREEN: Swarm in `screens/Show.tsx`: top-down water with wave marks scrolling under a centred boat, its wake, fish drawn as fish nosing at the boat and flashing when hit, the blasts as rings in the skill's colour, bursts on a kill, coins and blue XP gems bobbing; the round's clock and haul across the top; the hull and skills under (one SkillPanel shared with the course).
- TUNED (scripts/swarm-check.ts): at own pace about 68 fish, 370 coins, 80 XP a round, the hull almost whole; 13 s slower a third of the hull; 26 s slower sunk every time at about 80 s.
- Seen in headless Chrome against the sandbox: a 3K demo at 6x (the course's stage 1, the swarm round, back to stage 2). NOT on a phone or a real PM5. Frame cost on a phone unknown (up to 44 fish and their blasts in one SVG).
## Round 58c (2026-11-24, night): upright everywhere but the live row; 1.4.0

- HIS WORDS, of the feed and the profile drawn on their side: "The profile view is trying to be rendered horizontally when it shouldn't be able to be viewed horizontally." The app had turned with the phone everywhere since the first build (`app.json` orientation "default", for the monitor's sideways view).
- NOW: the app is held upright everywhere, and the phone may turn only while the monitor's live pages are the screen in front (`src/orient.ts`: Monitor says it is drawn, App.tsx says the log screen with a row on it is in front). The form after a row, the feed with a row going under the ROWING strip, every other page: upright. The app starts upright before any code runs (`expo-screen-orientation` plugin, initialOrientation PORTRAIT_UP).
- A NEW BUILD: `expo-screen-orientation` is native, so `app.json` went to 1.4.0 (owner, the same night: "Build any changes you're waiting on and always deploy over the air to my latest version. We shouldn't update the version the reviewer has"). Updates from here go to preview under 1.4.0; the reviewer's 1.3.0 build and the production channel are left alone.

## Round 58 (2026-11-24, evening): the months as dates, and stories that close after the new ones

He said of round 57's search: "much better".

- THE MONTH MENU IS DATES (his words: "If the selection box looks good with just 11/26, 10/26, 09/26, then maybe we just do that"): `Board.tsx` MonthSheet, the menu under the 100K tab's title, lists 11/26, 10/26, 09/26 and nothing else (the month's name and the edition's name are gone), each centred in a box 132 wide. VoiceOver still reads the month's name. No month totals: the box reads well without them.
- STORIES CLOSE AFTER THE LAST NEW ONE (his words: "when I finish all the new stories, go ahead and close out the stories for me"): `Recap.tsx` RecapViewer. Past a rower's last page is the next rower with a page not yet seen when the viewer opened; rowers already seen are skipped; with none left, the viewer closes. Tapping a seen circle still opens it and plays it through, then goes on to any new ones, or closes.
- Typechecked; NOT seen in a browser or on a phone.

## Round 59 (2026-11-24, evening): ABOUT in settings

His words, not able to tell whether his phone had the newest code: "Maybe if I could have the Apple version be in my settings somewhere, right? Like an about type of deal."

- ABOUT at the foot of the settings list, under Sign out (`Settings.tsx` About): VERSION, the store's version and build number ("1.4.0 (n)", from expo-application, which the build already carries through expo-notifications; read in a try, so a build without it shows the version alone); UPDATE, the stamp the splash prints (`STAMP` in `splash.tsx`) and when that update was published, or "in the build" when the phone runs the code it was built with; CHANNEL (preview on his phone). Under them, asked of expo-updates as the list opens: "Up to date.", or in the blue "A newer update is ready: close and reopen ROW, or get it now." with GET THE UPDATE, which fetches it and starts the app again on it. CHECK AGAIN after an answer or a failed check. A development build and the web build say plainly that they do not take updates.
- Typechecked; NOT seen on a phone (settings needs an account, which the local web build cannot sign in to).
## Round 58d (2026-11-24, night): the monitor after his first look at 1.4.0

- THE DEMO'S STRIP GETS OUT OF THE WAY (owner: "I also maybe need that just to disappear, like while it's running, unless I start moving the thing back and forth and maybe it pops back up again"). Three seconds after the last touch the speeds and the line fade to nothing; the page dots stay. They still take a finger where they were: one put down on the line brings them back and scrubs from there, a tap on a hidden speed only brings them back, and a plain tap on the hidden line does not move the row. Held still (II) or under a finger, they stay up. MINE: the three seconds.
- NO "/500" ON THE FIGURES (owner: say "current pace" and "average pace"). CURRENT PACE and AVERAGE PACE on the arcade's figures, the PACE page and the produced page. The split chart keeps its "/500 m" line.
- THE BEST IS A RED LINE IN THE ROWER'S LANE, NOT A BOAT (owner: "instead of being a boat being my personal pace, have it just be a line that's in my lane, a red line that I'm chasing after ... it's too hard to see with the other stuff"). Where the best's bow is, across the middle lane from rope to rope, 3 points thick, in the BEST red; when it shows and the seconds at the lane's end are as before (GhostRace.tsx `pb`). Not seen on screen yet: the sandbox's best is never near the demo's pace.
- LOG BY HAND DOES NOT STICK (owner: "if I click log by hand and then I go back and then I click the plus again, then I'm still on the manual log ... it should come back to the connect your erg screen"). Each press of the plus lets go of a form typed by hand and opens on CONNECT YOUR ERG. A form about a row already on the board (after LOG, or a kept piece) stays, as that row is waiting on its photos.
- FREE ROW OR THE ARCADE, ASKED AS THE MONITOR CONNECTS (owner: "After the rowing machine connects, ask what to do: free row, or play the arcade"). WHAT ARE YOU ROWING? with FREE ROW and PLAY THE ARCADE, and ← APP. The arcade lands on its page and stays there until the first stroke (the monitor naming its distance does not send it back to the race). A free row has no arcade; its produced page, for a set distance, is called SHOW in the bar. Owner only, as the arcade is: anybody else, and the App Store reviewer, goes straight to the monitor as before. Asked again for each new connection, not after a demo scrub.
- He liked being able to get back to the row (the ROWING strip on the bar).
- Seen in headless Chrome against the sandbox: the question, the arcade landing, the new names, the strip fading and coming back under a drag. NOT seen: the red line (see above), the plus resetting the hand form; nothing on a phone.
- THE MENU OPENS UNDER THE TITLE (his words, of the box over the 11/26 in the bar: "This is good, but it's covered a little"): the title is measured on the screen as it is pressed (`App.tsx` openMonths), and the box opens 8 below its foot, centred, the same size; never over it. Without a measure it opens at 112. Typechecked; NOT seen on a phone.
- THE FOOT OF SETTINGS (his words: "we just put it just not a link to my Instagram. We just put for yourself and others as a footer there in the settings tab"): under ABOUT, FOR YOURSELF AND OTHERS, centred, in the splash's small grey mono. Plain text: no link, no handle. Typechecked; NOT seen on a phone.

## Round 61 (2026-11-24, night): his review of the demo row, upright and on its side

- HIS WORDS (relayed from the store-art session; he watched a demo row both ways and will row it tonight): "floor 1, king crab, floor 2", a boss every 5th floor; "the boss having a pace that sets how hard your skills are ... you row this boss at 1:58 instead of 1:59 ... it can go up, it can go down, relatively random within a reasonable range", purchases making it easier; skills as three boxes along the bottom with a PERCENT, rising only at their pace and faster the more you beat it, saying how much faster to row ("I'm never rowing a 1:47 casually"); the boss visibly throwing things; less health-bar shaking, the numbers counting down; your HP as a number; no KO, coin or stray pace counters; the four figures "meters to go, finish, current pace, average pace", no "/500"; coins "just meters rowed during the game for now"; rooms sized in meters (500 to 2,500); the swarm smooth ("the timer jumps 13, 12, 12, 11"), the boat "like a boxer within their jab range", no coin counter; the chest granted on the press, a margin at the sides, "like a Counter-Strike chest ... it kind of scrolls past", a chest bought with coins; the single player / against rowers buttons and the rating hidden ("PvE first and then do PvP"); the 5K chart's hash marks instead of dots; "Rowvember presents the arcade"; what "Lifetime 5K pace" means; on its side the right column the shape of the left, the boss name big over the game, no YOU label, no lopsided borders; the summary on a demo's analytics. "Build as much as you can."
- THE COURSE (`pve.ts`, rewritten): floors, a monster each, every fifth the kind's boss. Each floor rolls a pace: own + 0..4 s, a boss own -1..+2 (EASE adds half a second a level). Skills key off it: JAB +1 s (slower), FLICK/THROW at it, SPEAR/CANNON -1, ANCHOR -2; fill 0 slower than the skill's pace, 1 on it, rising to 2x at 3 s faster; +20% damage a second harder. Rooms 500/600/750 m, the boss 1,500, a fifth more each five floors, times the show's scale; health 0.7 a meter. The hull is a clock: HULL0 lasts the time to row 3,300 m (scaled) at own pace, a boss's rocks 1.2x. Wrecked: floor 1, XP kept. Tuned: a 5K at own pace beats the first boss and is never wrecked; 2 s slower is wrecked; 4 s faster reaches 2 bosses.
- THE DIRECTOR: a swarm round after two floors, a boss or a wreck. COINS are the meters from the intro's end (`show.ts` `coins`), banked with the chest. THE REWARD is rolled the moment the piece is complete or the row stops, whatever card is up, and banked then (`useShow.ts`), and again on the way out if the monitor is left before (DONE, a demo's analytics).
- THE SWARM: steering as a boxer round the jab's 7 m reach (in when the jab is above 60%, out from anything inside 4.4 m, circling while two or more are in reach, the XP when the water is clear); drops are XP only; the skills key off the floor's pace. Tuned: about 105 fish a round at own pace.
- THE SCREEN (`Show.tsx`): the row's clock is a smooth one (carried on by the wall at the row's rate, eased to each word, never back); the swarm's camera eases after the boat. Battle: the floor, its pace and the boss's floor across the top, the monster's name big (red for a boss), its health with number and percent; rocks thrown in a high arc with a trail, a boss's red; damage numbers 20/26/34; no YOU label. Upright: the hull and three boxes (name, pace, percent, ▲ RISING 1.5x or ■ 1.4S FASTER). On its side: the HUD over the board only, the right column (`SkillColumn`) the hull then the three percents in the figures' size; both side columns edged in the hairline. HealthBar no longer shakes; its number counts down.
- THE CHEST (`Chest.tsx`): opens at 1.4 s; the reel from 1.55 s for 3.9 s, 34 tiles drawn at the chest's odds, a quartic ease to the prize (the best item); then the cards at a 20 px margin. CHEST_S 7.6; the show holds it 10 s. A chest for 2,000 coins in the locker and on the arcade tab, granted on the press.
- THE PROFILE: the mode switch and the rating are gone from the arcade tab (every row plays the course; `useShow` sets solo). THE BOAT: DAMAGE 1,500, HULL 1,200, QUICK 2,000, EASE 2,500, each x1.5-1.7 a level, and A CHEST. The 5K chart draws hash marks under the line, as `charts.tsx` does.
- THE WORDS: the intro reads "<EDITION> PRESENTS / THE ARCADE" (his wording; ROWVEMBER is still what `editionWord` says in November, though CLAUDE.md retired the name on 11-20, a call for him), "All-time meters" and "Your pace · median 5K".
- DEVELOPER, THE ARCADE (his words, the same night: "Maybe there's a section for developer in the settings and put that as one of them"): in Settings under the Developer rows, admin only, six buttons each pressed twice: level 1 (`setXp(0)`), the boat (coins and every upgrade), the skills (DAMAGE, QUICK, EASE; the skills are rolled each row), the appearance (stock), all unlocks (the locker emptied), unlock everything. The phone's arcade state only; never a row or the meters. For later, his words: rowing bests ("fastest 5K, 10K, meters") feeding XP and levels.
- ROUND FOUR, THE RUN (2026-11-25, after his real 5K): `pve.ts` rebuilt: a run is 10 floors (bosses on 5 and 10), kept on the phone in `arcade/run.ts` (floor, run, stars, unopened boxes), a STAR per run done (+10% damage); skill paces from the rower (red = median 5K, blue +1, green +2, whole seconds; EASE a second per two levels); charge by meters (8/21/42 m); damage a point a meter at full fire; rests in meters after every fight; kick-out at 250 m (`KICK_M`, show.ts) with OVERTIME on a standing boss; then `finish` is a drag race against a saved row's last stretch (`Drag`, `dragM`). The swarm is never started. The intro is 125 m for single player (`INTRO_M`). On the monitor (Show.tsx): the side figures are pace and finish only; Battle draws the board edge to edge with `FloorBadge`, `LifeBar` (centred, no number) and `SkillRing` (pace over it, fixed-width percent in it); `SoloIntro` with a training dummy; `DragRace`. RowScreen hides the page dots on the arcade while rowing. Open: two skills or three; the after-row screens and the boxes.
- THE DEVELOPER SUBMENU (2026-11-24): every developer option on one page, Settings > Developer (`developer`; the password moved to `password`), not loose rows on the list. At its top RESET MY WHOLE CHARACTER (XP, coins, boat, skills, look, unlocks), then one at a time: level, coins (new, `resetCoins`), boat (the HULL only now, `resetHull`), skills, appearance, unlocks, unlock everything; then the Developer account. The arcade's resets show for an admin only, not behind `arcadeFor`, so opening the arcade does not open them.
- AFTER HE PLAYED THE PREVIEW (2026-11-24, late): the arcade is hidden from everybody but him (`src/arcade/gate.ts`, `ARCADE_OPEN = false`, `arcadeFor(me)`: admin is his accounts), every door to it behind that one switch, the wiki left on isAdmin since it holds more than the arcade; the skill percents are a shown value that runs after the charge at 2.6 a second and laps to 100 and 0 when a skill fires (`useShown`, Show.tsx); LV n NAME over the boat on the course and in the swarm (`useTag`); monsters 0.52 of a unit (was 0.42), fish a fifth longer; ZONES in Board.tsx, a new palette every five floors (the isles, the reef, the ice, the embers, the marsh); damage numbers are `DmgPop`, an eight-copy dark outline, a pop from 1.7x, five columns, the newest five only. Open: whether the zones want more than colours (props of their own), and whether he wants five floors or ten a zone.
- AFTER HIS PHONE SCREENSHOTS (the build before this round): the hull bar was laid over the JAB row on the phone (a HealthBar with flex 1 in a fixed column; the web drew it right), so HealthBar has no flex of its own now. The kit is the same every row, JAB, SPEAR, ANCHOR (his names; SPEAR at the floor's pace, ANCHOR a second under); the sideways view no longer says THROW.
- THE MORNING PAGE: the wiki's "While you slept" rewritten for Nov 25 with all of Nov 24 across the sessions and what to try on the phone and the PM5.
- Seen in headless Chrome against the sandbox, upright and on its side, a 3K demo at 6x. NOT on a phone or a real PM5.

## Round 58e (2026-11-25): logging a row reads as writing a post

- ONE CAPTION, NO TITLE (owner, 2026-11-24: make it feel like writing an Instagram post, not filling out a form; "We just do a caption. Yeah."; drop the labels sitting outside the boxes). The form a row ends at (LogForm in RowScreen.tsx) is now: the row in one line at the head (500 m · 1:59 · 1:59.0; for a row typed in, METERS and TIME as two lines of a list with the word inside the line), the two photos (kept, with SWAP and CAMERA under them), then WRITE A CAPTION... with no box and no word over it, then DATE ROWED as one line of a list with the date and › at its right, as Instagram has its rows under the caption. The cards and their labels (Two photos, Date rowed, Title, Description) are gone.
- THE TITLE IS THE SITE'S. A row sent with no title is given "November #12" by the site (lib/row100k defaultRowTitle, logEntry.ts); a row already logged keeps its title (the PATCH leaves a title it is not sent alone). No site change.
- Seen in headless Chrome against the sandbox: the form typed by hand, and a demo row's form after ADD PHOTOS. Not seen on a phone.

## Round 62 (2026-11-25): M2D, the Concept2 Holiday Challenge in dollars

- HIS WORDS: "Let's take over that middle tab that's usually the 100K ... M2D is what we'll call it"; "the top value is dollars that everyone has generated during this time, and it can differentiate between if someone's opted in and someone's opted out ... it's grayed out because you haven't opted in"; of the profile, "replace where our current thing for game is. That will be the third column. On mine, let's give me 4 columns ... hide the game column ... for everyone else except for me"; "if they're not opted in, how do you opt in? ... Tell them it's 4 steps"; "at the header of stats, where we usually have meters ... put the dollar value there, and it doesn't start until that date"; "a goal can be, can we raise $100"; "make sure we have stickers for the dollar amounts ... that specific row, and total meters as well for everyone".
- CONCEPT2'S RULE (log.concept2.com/challenges/holiday, read 2026-11-25): Nov 26 - Dec 24; each person who rows 100,000 m gets Concept2 to give $0.02/km, $0.04 for each km past 100K; no cap stated; meters must be in the Concept2 Logbook, a charity picked there (Invictus Games Foundation, NRDC, War Child USA, Wood4Good, or let Concept2 choose); 200K earns a pin (mailing address in the Logbook profile); meters can be entered until Jan 4.
- THE FIGURES (`src/app/row100k/m2d.ts`, `api/row100k/app/m2d`): a rower's DOLLARS are that rule run on their meters in the window as if they reach 100K (MINE: so the tab is not $0 for the first week); LOCKED IN is the part promised (rowers past 100K). RAISED, the big figure, is the dollars of registered rowers only; the grey dollars of the rest are "more if everyone registers". Registered is the rower's own press (I'M REGISTERED; UNDO on their profile), kept as a RowMonthOptIn row under the key `m2d-2026` (no new table). Every press emails the owner.
- THE MIDDLE TAB is M2D (a $ glyph, the title M2D): the dollars, the goal ($100), the four steps for a rower not yet registered, then the board (meters and dollars, the board's own masking). The title's menu is M2D, then the months: the 100K boards are one press away.
- THE STATS TAB: the dollars raised are the title (the $ in the blue); the goal is the first section.
- THE PROFILE: rows, stats, M2D ($), and the game (ratings) as a fourth only where the arcade is drawn (`arcadeFor`, the owner). A rower's own M2D column: their dollars, meters since Nov 26, the road to 100K then 200K, and the steps until registered.
- STICKERS: M2D: THIS ROW (what the row added), M2D: MY TOTAL, M2D: EVERYONE, first in the deck once the window opens; no address on them.
- Seen in headless Chrome against the sandbox with the window's clock moved to Dec 5 (`M2D_NOW`, development only): the tab, the steps, registering, the stats title and goal, three columns for a rower and four for the owner, the two total stickers. NOT seen: THIS ROW (the sample rows were dated in December, a month the sandbox clock had not reached), anything on a phone.
- LATER THE SAME DAY, THE MATCH: the owner matches what Rowtember rowers raise, credited to ROWTEMBER (never a person), and no cap is printed anywhere ("I don't want to say a cap for what I'm donating"). The big figure is the TOTAL (Concept2 and the match); under it where it comes from: "From Concept2, for your meters" and "Matched by ROWTEMBER", then the match split by charity. It is also the stats title.
- THE PICK: each rower picks one of three Las Vegas charities for ROWTEMBER's match (Candlelighters, Shine A Light, Project Inclusion; `CHARITIES` in row100k/m2d.ts, stored as `RowMonthOptIn.choice`). The pick is needed before I'M REGISTERED; once in, a tap changes it, until Dec 24. A registered rower with no pick is asked for one. Concept2's own money goes to the charity picked in the Concept2 Logbook (the four in step 2), separately. The same page is on the site at rowtember.com/m2d.
- REVIEW ROUND (2026-11-25, after the page went up): a fifth step, "Log your rows on ROW too" (only those count toward the match; sending to Concept2 automatically is coming). I'M REGISTERED is the one solid button, under the pick. Each charity links to its own site. Before Nov 26 the figure reads STARTS TOMORROW. The goal is $1,000 to charity, match included. Spelled "kilometer". Once picked, only the chosen charity shows ("Your match goes to"), with a quiet CHANGE until Dec 24.
- METERS TO DOLLARS, A GRAPH (owner: "We need to explain this section better or with a graph"): `M2dGraph` replaced the TO 100K bar and the grey sentence. It's a dashed line with nothing until 100K, then $2 (certificate), $6 at 200K (pin) and $10 at 300K, with YOU as a dot. One plain line under it in real numbers, with the match doubling it. REGISTERED is a status box with Open Concept2 as its one link; Undo is small and set apart.
- THE OWNER'S PUSH: every M2D save pushes his phones the email's subject (`notifyOwner` in lib/rowNotify.ts). A tap opens the M2D tab (`onPushTap` in push.ts).
- ONE PLACE FOR THE CHARITY, THE PROFILE (owner: "Let's just have 1 spot and have it be on their profile"). The M2D tab is now the total labelled RAISED, then the goal, then the receipts: CONCEPT2, then ROWTEMBER with one line per charity, then the board. Registered is one quiet line. Sign-up still picks one charity at 100%. The rower's own M2D column on the profile shows where the match goes and CHANGE OR SPLIT: three rows with − / + in 10% steps (taking from the next row keeps the total at 100), plus all-to-one and ⅓ each, until Dec 24. A split is stored in `choice` as "candlelighters:50,shine:50", and the per-charity totals use each rower's shares. The site's /m2d shows the same order and receipts; a split made in the app shows there read-only, and Change there puts the match back on one charity.
- THE RULE, LAST WORD (owner, 2026-11-25): ROWTEMBER gives a FLAT rate on every meter from the first, 3¢/km to start, with no tier. It's stored as a setting (RowSetting `m2d.rate`), and the owner sets it from his planner with no deploy. A raise applies to every meter in the window. CONCEPT2's part is its own rule: nothing until 100K, then 2¢/4¢. Never say "match", never "Las Vegas", never ask anyone for money (owner: "I don't want to ask people for money"). The section is "Your charity": "ROWTEMBER gives 3¢ for every kilometer you row, from your first meter. Pick where it goes."
- THE TAB, FINAL (owner: "bring back whatever we had, like a total ... a receipts up there"): the total, labelled RAISED ($0.00 and "Starts Nov 26" before the window), the goal, then the receipts. CONCEPT2 › and ROWTEMBER › open the math (`M2dFaq`), with ROWTEMBER's three charities under them. Then the board. No graph, no registered box, no charity card. A rower not yet in gets one small JOIN M2D. The site's /m2d is the same, plus its sign-up, and /m2d/faq is the math.
- STATS: M2D is the first time frame in the picker, with one metric, DOLLARS RAISED: the top earner, the men's and women's five in dollars, and SEE ALL RANKINGS (Everyone · Men · Women). `M2dStatsView`.
- THE OWNER'S COST PLANNER, admin only (Settings → Developer → M2D cost planner; the site's /dev/m2d-plan): meters so far, the projection (low/likely/high from the pace once 3 days are in, from history before), what each 1¢/km costs (1¢/km = $1 per 100K m), budget → rate, rate → cost, and the rate itself.

## Round 63 (2026-11-26): the arcade after his row, round five of the course

- HIS WORDS (dictated after his daily row): "make the map fill the whole screen"; the skills' UI "is covering the path and the player a little bit, so that shouldn't happen"; the bars "still going so fast ... hard to tell how close I am to turning it on or turning it off"; "the rest felt a little long ... good for like after a boss"; "just 2 skills instead of the 3"; "I want to be able to see the title of the mob"; "we should definitely be at floor 11 ... continuously increasing the count of those floors"; "a little timeline of small circles ... or maybe even the icons of the mobs" on the rest; "when we defeat a mob, can we get like a power up ... just for this run, or at least until we die"; bosses timed "to where ... the player is going to be left with like 5% HP"; the arcade summary on old rows.
- FULL SCREEN: while the course is on, RowScreen drops its bar (← APP, the page's name, the monitor) and the page dots, and Framed drops its strip of figures; `Battle` draws pace and finish itself. The board is the whole stage; the bands (upright: figures and the floor on top, the hull and the skills at the foot; on its side: figures, floor and hull on the left, skills on the right) sit over the water and the land, and `boardOf(W, H, inset)` lays the path and the island out inside what is left, with room for the piece and its tag.
- TWO SKILLS: blue at the rower's pace +2 s (about 8 s to fill at 2:00, 33 m) and red at their pace (about 16 s, 67 m); shares 0.45 / 0.55 (`share` on SkillDef). Green JAB stays in SKILLS, out of KIT.
- THE SKILL, READ FROM THE SEAT (`SkillBar`): a wide bar filling left to right in its colour with quarter ticks and the percent big in it; the pace and ON / OFF over it; under it "0.8 S SPARE" while it fills, "1.4 S FASTER" while it does not.
- RESTS: 25 m after a normal floor (`REST_FLOOR`), the long one only after a boss. REST shows a countdown (the meters left at the rower's own pace, so it only counts down) and a bar, then the next five floors as their monsters in circles, the boss bigger in the red, each with its floor.
- FLOORS COUNT ON: run 2 starts at floor 11 (`floorOf(i, run)`); the rooms and bosses still go by the floor in the run.
- POWER-UPS (`might`, `quick` on the view): half the monsters down (never a boss) drop one, +12% damage or skills filling 10% faster, stacking; gone when the run is done or lost, and with the row. Said in the KO line; the totals beside the hull.
- BOSSES TIMED (`BOSS_LEFT` 0.05, `BOSS_SLACK` 1.03): a boss's hit is set as it comes in, off the hull left and its room at a point a meter at the rower's own pace with the power and perks. Checked with stroke noise: at their own pace about 12–15% of the hull is left; half a second slower, about 1% or lost.
- THE NAME WHOLE: `LifeBar`'s name is sized to fit its room, never cut.
- JUST ROW: checked through `createShow` with no target: intro, the course with no kick-out, the end screen as the row stops.
- OLD ROWS: a game never told its row is found by the row's day and meters (within 3%) and bound then (`useGame(rowId, near)`); the row page's arcade block shows enemies, bosses, damage, loot (boxes), the floor and the power-ups in big figures. Games from now on keep `boxes` and `perks`.
- NOT SEEN on a screen this round: the local preview would not start, so the layout was checked by type and by the pure checks only.

## Round 64 (2026-11-28): the arcade after watching the demo, round six of the course

His notes, watching the demo, and what was done:

- "there's no reason why we should have the white background on the left and the right ... it should fill the entire space": the bands over the course are clear; the map runs under all of it, and what is read stands on the water as cards (Battle in `screens/Show.tsx`). The path still keeps clear of them (`boardOf`'s inset).
- "let's experiment with removing my pace and finish from the screen and just having it be the UI elements of the game": gone from the course.
- "We can remove those" (the seconds to spare or to find under a skill) and "remove the on and off things": gone. A skill is its pace and a bar, bright while it fills, faded while it does not.
- "my health bar and the enemy's health bar can almost look like my skill bars ... a percentage number ... or like a raw number, either or": one `Meter` for all three; skills say a percent, the hull and the monster their points.
- "the floor number here needs to be up top"; "we can remove the stars": the floor badge sits top left, no stars (on the intro too). A finished run still adds its damage.
- "when we lose, we should restart the run ... from floor 1, but with our same power-ups ... don't say that you can't do it until next run": out of hull, the run goes back to its own first floor (11 on run 2) with a full hull and the items kept, after a boss's rest (`wreck` in `arcade/pve.ts`).
- "We should be getting items instead of like just raw stat bonuses ... only 2 items active at a time, and when we get a new one, it like removes the other one": six items, two slots, the oldest pushed out; half the monsters drop one, every boss does, never one held. Sharp hook (+20% damage), sail (fills 20% faster), life ring (hits on you 25% softer), light oar (skill paces a second easier), patch kit (10% hull back a knockout), and his companion: "one of the items we could get is a companion ... the pet just does 10% of our damage ... the pet also just circles around us": a puffin that circles the boat and throws a shot a tenth of each of yours. Items last the row.
- "the map changes every 5 and the types of mobs you're facing changes every 10": the map's zone still turns every five floors; a run of ten floors is one kind of monster now, eight skins and two bosses (KINDS).

Open: not yet seen on a screen; the boss at his own pace now leaves 12–30% hull, more with items.

## Round 65 (2026-11-28): the meters planner, the first utility

- HIS WORDS: "for now, let's just put it in the settings, and we'll put like a settings category for utilities, and this is one of the utilities ... a planning utility"; "I want to do 200,000 meters between this time and this time ... the holiday challenge goes from Thanksgiving to Christmas Eve, so it's not just the month"; "a calendar view of how many meters each [day]"; "allow them to put in a target pace ... the average pace per 500 meters for the entire course"; "it says 10K on Saturday, but I'm actually going to do a 5, or turn off a day altogether"; "assign meters in increments of X meters ... Or we could say split evenly."
- BUILT: Settings → UTILITIES → PLANNER (`screens/Planner.tsx`, the math in `src/planner.ts`). A goal in meters; FROM and TO (this month by default, HOLIDAY CHALLENGE a chip away: Thanksgiving, the fourth Thursday of November, to Dec 24); an optional target split; SPACING, split evenly or in steps (5,000 m when chosen; 20K over three days is 5K, 10K, 5K, the extra steps spaced through the days, and the total rounded up to a step). The calendar, Sunday first: days gone show what was rowed, days to come what to row and, with a pace, the time it takes; a press on a day to come sets a number of the rower's own (in the blue) or turns it OFF, and the open days spread again. The rows in the range count toward the goal first; with a pace, the line under it says the split the rest must average.
- WHERE THE ROWS COME FROM: a new read-only route, `GET /api/row100k/app/plan?from&to`, the rower's own meters by day (and the timed meters and seconds among them) plus Pacific today.
- KEPT ON THE PHONE (AsyncStorage `row.planner.<rower number>`): the site's plan keeps its own in the browser (row100k/plan/PlanTool.tsx), and nothing on the site stores a plan.
- IN DEVELOPMENT: the Utilities row, the page and the route answer an admin only in production, until he says it goes live.
- NOT SEEN on a phone: checked by type and by a script over the math only.

## Round 66 (2026-11-28): the live row down to pace, race, arcade and the way out

- HIS WORDS: "we don't need the rate watts and heart screen, and I also think we don't want the split chart ... the split chart and the splits I think can be removed"; "The pace screen is really good, actually ... The first page is the pace screen. Second page is the race screen"; "the race upright is just when the phone is vertical, and the race horizontal is when it's horizontal ... I don't want there to be 2 pages of the race"; "the arcade can still be the arcade, but obviously we're only showing that to us."
- BUILT (`RowScreen.tsx` Monitor): the pages are PACE, RACE, then ARCADE for him (the arcade picked) or, for anybody else on a set distance, the produced row as before, then END THE ROW last. The same on its side and upright. The one race page draws the course up the page while the phone is upright and across it on its side (`GhostRace` `upright={!wide}`); turning the phone keeps the page.
- GONE: the rate · watts · heart page, the split chart, the splits list and the second race page; their components (Big, PacePage, SplitsPage) had no other use and were deleted. The race-first-for-a-set-distance start and its jump back to the race went with them: every piece opens on the pace. The arcade still takes the pages to itself before the first stroke and as a match starts; PICK UP THE PHONE TO LOG is as it was.

## Round 67 (2026-11-28): the name and the handle on Account, no Instagram at Join, rower details, Settings regrouped, the wiki pruned

- ACCOUNT, THE NAME (owner: "on the account page. We need a section to edit your name"): NAME ON THE BOARD and INSTAGRAM · OPTIONAL at the top of Settings → Account, saved by the page's one SAVE through the site's own profile save, `POST /api/row100k/join` (name, handle and board, the board sent back as it is). 2 to 40 characters, as at Join; a blank handle is none.
- JOIN, NO INSTAGRAM (owner: "We don't need to ask for Instagram when we first sign up ... But we don't have to"): the field is gone from `Join`; the route has taken none since 2026-09-24 and stores "". The handles already given stay, and are edited on Account.
- ROWER DETAILS, ADMIN ONLY (owner: "all that information that we collect. I feel like I need a place that I can see it"): ROWER DETAILS on the three dots of somebody else's profile (shown only when the profile carries `adminId`), a sheet read from the new `GET /api/row100k/app/rower-details?num=`, which answers 403 to anybody but an admin in every environment. Rower number, name, handle, board, birthday, height, weight, home gym, shirt size, bio, joined, private or public, follow counts; the account's email, its Google name, Google/Apple sign-in, when it was made; rows and meters all time, the first and last row; the months opted in (and the M2D charity); the app's platforms, days, opens, last seen and version (RowAppSeen); push tokens by platform; the Concept2 link, yes or no, its status and dates (never its tokens). Read only.
- SETTINGS, REGROUPED (owner: "throw the Row Club concept to the analytics, the wiki ... inside of the developer settings page ... the locker can go with the arcade"): the list is Account, Privacy, Notifications, Appearance, Concept2 Logbook (admin), Utilities (admin), the policy and the terms, Developer, Sign out, About. DEVELOPER is ROW CLUB, ANALYTICS (App usage, M2D, Costs, Churn), ARCADE (Locker, then the resets), WIKI, and the Developer account. Admin-only stays admin-only; rower 000 still sees only its reset. The day the arcade opens to everybody, the Locker comes back to the list for them.
- THE WIKI, PRUNED (owner: "Some of this we never built, like free throw and the duel"): Free Throw, The Duel and Row Crawler are gone, with their links and their lines in the order of work. The planner, posters and Together pages now say what was built.
- NOT SEEN on a phone: checked by type only.

## Round 68 (2026-11-28): the row screen pass: ← APP hides, a pause page, the monitors rowed on, the time on the number pad

- ← APP HIDES (owner: "can we hide the app back if the phone has been ... not moved in a while ... if I just have this on the rower, there's no reason ... to show"): on the monitor the top bar's ← APP fades out 4 s after the last touch and takes no press while gone; any touch brings it back. Touch is the signal (expo-sensors is not in the build, and the app changes over the air). The pause page always shows it.
- THE PAUSE PAGE (owner: "the page this loads up on should be the pace, but the page before that should probably be a pause menu, like a pause, submit ... There could be a resume later function"): the pages are now PAUSE, [ROW CLUB in a club row], PACE, RACE, [ARCADE / SHOW]; the monitor opens on the second (PACE, or the club field in a club row). PAUSE is the meters and time big, then big buttons: LOG x M (or ADD PHOTOS and DONE once it logged itself), RECONNECT when the monitor dropped, RESUME LATER (what ← APP does: the row stays recording on the phone, the ROWING strip brings it back), DISCARD asked twice. END THE ROW is folded into it and gone. A tap turns pages from the last back to the second, never onto PAUSE; a swipe left is the way there. The buttons that come up under the pages when a row stops are as they were.
- MONITORS YOU HAVE ROWED ON (owner: "maybe a list of rowers that you've rowed on ... you've rowed on this rower for this many meters"): under the steps on the connect screen, each monitor by its name with its meters and the last day, newest first, off the new `GET /api/row100k/app/monitors` (RowTelemetry grouped by `device`, the caller's own, never simulated). One found while scanning is drawn in the blue, IN RANGE. Nothing shows until the site has the route.
- LOG BY HAND (owner: "Just give me a number keyboard ... If it's 3 numbers ... 1 for the minute and then 2 for the seconds ... And let's make them side by side"): meters and time side by side, both on the number pad; the time is digits filled from the right (ss, m:ss, mm:ss, h:mm:ss, six digits at most) and read through the same `parseTime` rules; two digits alone are seconds.
- NOT SEEN on a phone: checked by type only. The site route must deploy before an OTA carries this.

## Round 69 (2026-11-28): first touch, Concept2 states, the arcade row, usage off the stats, lifetime meters, the INFO tab
- HOME, NO ROWS YET (owner: "have like a little graphic there and call out for ... the button to log a row ... It does the same thing that clicking the top left button does"): `FirstRow` in Feed.tsx, a drawn erg, LOG A ROW (App.tsx `tapPlus`, the plus's own press) and "Or tap the + at the top left". Over the feed while the signed-in rower has no row; in place of an empty feed.
- CONCEPT2: not connected is a bold box, "Connect Concept2 Logbook", one line and CONNECT; connected is one line, a green dot and Connected, the Logbook's rows under it. Still an admin's only.
- DEVELOPER: the Locker and the arcade resets are behind one ARCADE row, a page of their own.
- ROWERS A DAY AND A WEEK ("a for me thing"): off the stats' FAQs, on App usage as ROWERS WHO ROWED. The month and the hours stay on the stats.
- LIFETIME METERS on the stats tab: the all-time board's top ten (`?m=all`, masked as the board masks), the viewer under them when deeper, FULL RANKINGS to all time.
- INFO, NOT THE 5K ("I don't care about their 5K page ... make that the info section"): on somebody else's profile an admin's fourth tab is INFO, the rower details inline; the three-dots line is gone. No months opted in; Last seen and Version; the handle opens Instagram; the email copies ("COPIED"); Push names the platforms with a token or says "No push token".
- NO HOME GYM, NO SHIRT SIZE ("we don't want to ask for home gym or shirt size anymore"): the app never asked; the site's sign-up and settings forms stop asking (`ASK_GYM_SHIRT`), the join sends neither, the columns keep what was given.
- NOT SEEN on a phone: checked by type only.

## Round 70 (2026-11-28): the Row Crawler is the arcade

Owner, of the dungeon-crawler prototype (`.claude/arcade-art/crawler-prototype-v3.html`): "I think this is good to go into the app for now ... we can replace [the current game] with this guy"; "we don't have to keep the other version". Owner only still (`arcade/gate.ts`). Branch `crawler-app`, not pushed, no OTA.

- THE RULES ARE PURE TYPESCRIPT in `src/crawler/`: `floor.ts` (dungeon generation, A* with a heap), `game.ts` (`createCrawler(cfg, seed)`: `step(dt, {dm, rest, ended})` every frame and `stroke(splitOfThatStroke)` every PM5 stroke; mobs, the throw rule, health, knockouts, camp in a rest), `tune.ts` (every number), `difficulty.ts`, `palette.ts`. No screen code; `scripts/crawler-check.ts` rows whole dives through them.
- THE ROW DRIVES IT (`useCrawler.ts`, held by the monitor so it plays whichever page is up): the meters since the last frame are her steps; each stroke's split is the stroke's power off the monitor as a pace (cube law), or the monitor's current pace if the power did not come; INTERVAL REST on the monitor makes camp; the piece ending ends the dive. A demo row's clock runs at the demo's speed, so a fight is as long in strokes as on a real row. A sped-up demo can outrun her walk; a room starts when she reaches its door (two seconds at most).
- DIFFICULTY: Medium = the median of the rower's logged 5Ks (profile route), else the median of the 5Ks the phone recorded (ghosts route), else 2:00; Easy +2 s, Hard −2 s. The mobs' rhythm is the mean stroke rate of their recorded 5Ks, else 24. TODO in `difficulty.ts`: an age/sex table for a rower with no 5Ks. Another distance than 5K dives fewer floors (a 2K: two) or more HP.
- THE EIGHT SKILLS (owner: "8 different spells that I can cast by changing my pace ... Shuriken can be like you rowed all 3 at the normal pace"): each of the three strokes is N (at target) or F (bomb pace, target −2 s); NNN shuriken, NNF twin stars, NFN chain spark, FNN mend, NFF frost (the room attacks half as often for 5 s), FNF ward (blocks the next blow), FFN spear (pierces), FFF bomb. A slow stroke still breaks the combo, red and a shake. The pips light green (N) or orange (F); the skill slot shows what the pattern is building, each skill its own mark and throw.
- ROOMS BEFORE THE BOSS vary 3, 4, 5, 4, 5 by floor (fixed: each floor's picture is painted at build time from its layout); the room pips show the floor's count, the boss pip a red square. A floor's fight budget is shared over its rooms; a room with a small share brings fewer mobs.
- TEN LOOKS (owner: "we need 10 looks"): Ink & candle, Stone & torch, Moss & water, Ember forge, Frost hall, Sand tomb, Violet crypt, Copper & verdigris, Ash paper, Blueprint. By default a look a floor in that order, ink first; one chip on the opening screen and the end card steps through them (or holds one look). Kept on the phone (`row.crawler.look`).
- PAPER LOOKS CAST NO SHADOW (owner: "the white on white causes some shadow issues at the top"): on ink, ash and blueprint no text in the HUD, titles or pops has a shadow.
- THE HALLWAY REPORT: seconds to the next door (or the stairs) at the last stroke's pace, that pace small under it, the average pace; on the right the meters to go and the projected finish. "Rowed" is gone, and so is the meters-left number at the top.
- DRAWING without a new native module (the app updates over the air; no Skia in the build): plain views. Each floor is painted at build time by `scripts/crawler-art.mts` (`npx tsx scripts/crawler-art.mts`, @napi-rs/canvas, sharp for indexed PNGs) into 32-tile squares at 2x, only those in view drawn; every sprite is a crop of its look's sheet (4x, 276 sprites); the dark is one soft image round her, tinted to the look's fog, and the lamps a tinted glow. About 4.2 MB of PNGs under `assets/crawler/`. Drawn about 30 times a second while the arcade page is in view.
- MULTIPLAYER LATER (not built): the floors come from fixed seeds and the run from one seed, so four crawlers made with the same seed walk the same dungeon; `snapshot()` is the small plain JSON one would send the others.
- THE OLD ARCADE (the show, the course, `arcade/show.ts`, `screens/Show.tsx`) is no longer reached from the row; its files stay until someone deletes them.
- SEEN in a desktop browser on the web build with the demo row (upright and on its side, ink and stone). NOT SEEN on a phone: the frame rate, the PNG crops on Android, a real PM5's strokes.

## Round 71 (2026-11-29): the Row Crawler, second pass (his playtest)

Owner, after a demo row, mostly upright, some on its side. Branch `crawler-2`, not pushed, no OTA. Owner only still.

- THE GARBLED DAMAGE NUMBER ("a weird number's popping up. It's like A to the 7th ... A to the 24th"): the minus sign in `game.ts` had been saved as mojibake (`âˆ’`), and Archivo Black has no U+2212 anyway. Every crawler file was cleaned of mojibake; a hit on her now pops a plain hyphen and a whole number. Every number that pops is rounded.
- DAMAGE NUMBERS ON THE MOBS ("Do we have damage numbers popping off on the mobs? ... I think probably"): every hit pops its damage in whole numbers, a throw being 10 (twin 7, splash 5, spear 15), white (ink on the paper looks), a bomb's or a pierce's hit gold and bigger, with a halo, popping big and settling. Hers and the heals are bigger too (32).
- THE SKILLS COME A FLOOR AT A TIME (his idea: "start off the user with just one skill that you can either fail, neutral, or really pass ... normal or heavy ... upgrade to have 2 skills ... that gives you 4 choices"; "I kind of want a rotation"). `tune.ts UNLOCKS`: floor 1 the throw, NORMAL (N N N, shuriken) or HEAVY (F F F, bomb); floor 2 adds mend (F N N) and frost (N F F); floor 3 twin stars (N N F) and spear (F F N); floor 4 chain spark (N F N) and ward (F N F), all eight. A pattern not yet learned casts the shuriken; a slow stroke still breaks the cast and it starts over. Each floor's lesson is a title in its first hallway, after the floor's name: YOUR THROW / NEW SKILLS, each skill's mark, name and three strokes. Hooks for his utility skills (heal yourself or the others, a lock-pick, dashes, a blizzard) are a note in `tune.ts` above UNLOCKS.
- THE CAST LOOKS LIKE WHAT WAS CAST ("the skill at the very end always looks like the shuriken"): every throw flies as its own thing (the star, the bomb, the heart, else the HUD's mark for it on a glow of its colour, with a streak); the wind-up shows it in her hand; the HUD's slot holds the skill that went for a moment after it goes, instead of falling back to the shuriken.
- READ FROM 3 TO 4 FEET ("the thing that I'm holding ... should definitely change color ... get bigger"; "I need to see some effect on the screen"): the orb in her hand grows with each lit pip and wears the colour of the skill the pips are building, with a pool of that colour under her feet; with all three lit the skill's mark rides over her head until it goes. Each cast washes the screen in its colour, a thick ring runs out from her to the edges, and the skill's name comes up big in the middle for most of a second, with a burst of its colour from her hand. The shuriken's colour is the water-blue on the paper looks, a cold white on the dark ones.
- THE WARD IS A BUBBLE ("I don't like the animation for the shield ... like a track around my body"): a soft, faintly pulsing bubble with a highlight, until it takes a blow.
- THE STAIRS: SHE WALKS TO THEM, THEN GOES DOWN ("I started going down the steps before I was at the steps ... clipping through the floor"): the going down (0.9 s, `T.descS`) starts only once she stands on the top step; a sped-up demo that outruns her is put there after two seconds.
- SMOOTH PLAYBACK ("Why can't we just have a nice smooth playback?"): the monitor's meters arrive in steps (the demo ten a second); `useCrawler.ts` pays them out every frame at the speed they have been arriving plus a share of what is owed, so she walks evenly. And the drawing rounds on the screen's pixels, not the world's: the camera and every sprite keep their fractions, so she no longer hops a world pixel (2 to 4 screen pixels) against the camera.
- THE HUD HAS NO BOX ("get rid of the shadow that's behind the whole thing ... maybe there's enough contrast there that we don't need the box"): the backing panels at the top and foot are gone; the bars and pips carry their outlines, the words a halo of the look's backdrop. FIXED SIZES ("what happens when we have 3 rooms instead of 5? ... those health bars ... get a little bigger"): the bars are a set width from the screen, never from the room count. The room pips are in the middle upright too ("we should have that in the center").
- ON ITS SIDE everything is one line at the top: health on the left, the room's health on the right, the room pips in the middle with the stroke's pace, the three pips and the skill slot under them; the foot of the screen is the world's. THE DEMO STRIP ("the demo bar is causing some issues here. I can't see the full screen"): on its side over the arcade it floats over the foot of the crawler instead of taking a line from it (RowScreen.tsx, the arcade's wiring only), and fades by itself as before.
- THE HALLWAY COUNTDOWN is just the seconds ("just say 4 seconds to the door, and adjust it with their updated ETA"): "at 2:04 now" is gone; the seconds come off the speed she is rowing now, eased so they count down and do not jump.
- `npx tsx scripts/crawler-check.ts`: at target a 5K still clears at about 4,700 to 4,800 m (2:00: 4,793) with 55 to 75% health a floor; 1 s slower never throws; bomb pace clears 300 to 600 m sooner. A new table counts each floor's casts in a mixed dive and flags a skill cast before its floor teaches it (none).
- NOT SEEN: none of this was looked at on a screen, a phone or the web build (tsc and the check script only). On a phone: the cast ring and the screen wash at 30 fps, the halo on Android, whether the floating demo strip covers anything that matters.

## Round 72 (2026-11-29): one strip of stickers, the STICKERS menu, the recommender

The owner: "when I'm looking at a row, there's like 3 whole scrolls of my finger to get through the stickers. And if I'm not gonna post anything, then I don't want that"; "whenever we hit share, we can go to a new menu"; "the order of these lists should be based off of how popular these things are ... it's a recommendation engine"; "we kind of need to condense some of our shareables"; "I don't think I like saying for your story or for your edit".

- THE ROW PAGE keeps ONE row of the normal stickers (no reels, no M2D), the recommender's first four, bigger and filling their tiles, with no titles ("The titles are for us"), then SHARE. The tiles sit on nothing on the dark look (the grey box is gone) and on black on the white look, which the white art needs (RowPage.tsx stickerGround).
- THE STICKERS MENU (screens/ShareMenu.tsx): chips Row (You, off no row) · Month · M2D · Reels · Posters; a big preview a page, swiped, small ones under it to jump, COPY (filled) and SHARE (the share sheet is where one is saved). Reels keep the length wheel; Posters is the posters page itself. Opened by the row page's SHARE and its tiles, the share mark under a row and in the feed, the profile's share, and the board, stats and M2D "Stickers ↗" links (App.tsx "monthshare"/"m2dshare" now draw the menu; MonthSharePage and M2dSharePage are kept, unused).
- ONE NAME: SHARE on the button, STICKERS on the menu and the links; no "For your story", "For your edit", "Tap to share" or "Counting up" asides on the menu or the row page; no titles under any tile or over the old viewer.
- THE RECOMMENDER (/api/row100k/app/stickers, on the existing ShareEvent table; a "view" row is an impression, and the admin's /row100k/shareables counts leave views out): the rower's own past uses first, then everyone's (uses + 20p) / (max(views, uses) + 20) over 90 days, the deck's order on a tie, one least-seen sticker third. Near-duplicates show only their best-ranked one: the three calendars of everyone's month, the month total and "The month" (the rower's and the month deck's), the receipt and the stack, this row and row + name, the two hours, the four pages of rowed today / yesterday.
- NOT SEEN: tsc only; nothing looked at on a phone or the web build.

## Round 73 (2026-11-29): the read, v2: graphs for words, grades, the rower's corner, a glossary

Owner, of a row's analytics. Branch `read-v2`, not pushed, no OTA. The stickers part of `RowPage.tsx`, Profile and the search were other sessions' and were not touched.

- HIGHLIGHTS ARE CHARTS ("we need to not have words here ... We need busy boxes and graphs ... that still tell a story"). `erg/highlights.ts highlightFacts` carries each highlight's data; `screens/readCharts.tsx HighlightTiles` draws them two to a row: the tag, the figure big in the blue, what it beat, and a small chart. MOST METERS IN A WEEK: the seven-day totals back to the first row, this one in the blue, the week it beat (or the best before, on a "most yet") as a dashed rule with its date. FASTEST AT A DISTANCE: the past paces as dots, faster up, this one the big blue dot, the one it beat dashed. LONGEST ROW: the past lengths as bars. A NEGATIVE SPLIT: the two halves, the line climbing. `highlightsOf` still gives the lines (a screen reader, the check).
- THE ROWER TYPE IS A QUADRANT ("I need to be shown this on like a quadrant ... how rare is that? Is that good? Is that bad?"). Rate across, meters a stroke up, every rower a dot, the rules crossing at the field's middle rate and length, the four corners named LONG & LOW, LONG & HIGH, SHORT & HIGH, SHORT & LOW, the rower's corner washed blue. Under it the share of rowers in that corner big (rare under 20%, common over 35%) and one line on what the corner means (`erg/grades.ts CORNERS`). The rower's usual stroke over three rows or more; this row's when there are fewer, and the head says which.
- GRADES ("Give me a ranking ... a grade for my pace and stroke steadiness"). HOW STEADY leads with two letters, big: PACE STEADINESS off the split spread, STROKE CONSISTENCY off the same-stroke score, each against every rower's. The percentile is the share beaten (a tie half); A the top fifth, B, C, D, F the bottom fifth (`gradeOf`). Under five rowers there is no grade and the old score shows. The score out of a hundred stays small under the letter.
- COPY ("What does ... 'when it bites' mean?"). The cue is now "hold 24 strokes a minute, and when it gets hard push harder with the legs instead of rating up", and its why "You rated up 24 to 27 as your stroke shortened 10.40 m to 9.70 m: the same speed for more effort." The words under rate and length say what happened and whether it was good for each pair of moves (rated up and shortened: a bad trade; rated down and lengthened: a good sign; both up: a strong finish; and so on). PACES ARE WHOLE SECONDS, floored, in the head, THE NUMBERS, the pace chart's axis (tenths only when its ticks are under a second apart), its sentence and the spread's "around"; the splits table, a split against the average, and what a cue says was rowed keep their tenths. A TIME OVER 2,000 m HAS NO DECIMAL ("5K times no decimal"); a 2K keeps its tenth. The site's fallback sentences (`pm5/analysis.ts`, a copy of the site's file) were left as the site has them.
- THE GLOSSARY ("if they click on it once, then we don't highlight it ever again. They can turn it off"). `src/glossary.ts`: 21 words, each said plainly (catch, drive, finish, recovery, split, rate, rating up, stroke length, watts, work per stroke, drag factor, damper, force curve, peak, split spread, negative split, steady state, drive to recovery, moving average, the rower in the middle, grade), what this phone has seen and the switch, kept on the phone (`glossary/1`). `src/term.tsx`: a `GlossScope` a page (the read, a figure's sheet, a card's questions); `Glossed` finds the words in a sentence and `Term` marks one; the first of each word on the page, unseen, is underlined, a tap opens its line in a sheet and marks it seen for good. Box sentences, the coaching and the questions pages are glossed. The copies at the ends of a card's strip (Flip, Pages) claim nothing (`GlossMute`). SETTINGS, GLOSSARY: the switch HIGHLIGHT TERMS (turning it back on underlines every word again) and every word with its line.
- A NUMBER IS A PRESS ("I do wish that I could click on [the numbers] and then be given like an FAQ page about them"). Average split (in THE NUMBERS and the head), rate, meters a stroke and watts open `NumberSheet`: the figure big, its glossary line, everybody's as the KDE curve (`FieldDensity`) with this row on it and where it stands, and one tip. The field's rate and length are measured; its splits and watts are worked out from each rower's rate times length, and the sheet says so.
- EVERY RECORDED ROW ("a graph that's all my telemetry data ... the highest, the lowest, intra row"). On the read, not Stats (another session's today), the viewer's own row only: the latest twenty recordings on the phone, each a band from its fastest stretch to its slowest (the moving average, the first and last strokes left off), the average a tick across it, faster up, this row in the blue, the rower's middle average dashed.
- CHECKED: `npx tsc --noEmit -p .` clean; `npm run check:coach` all ok, with new checks for the facts' chart data, the grades, the corner and the rate copy ("bites" gone; "the same speed for more effort"). The web build bundles and boots.
- NOT SEEN: none of the new pictures was looked at on a phone or with data (the web build had no sandbox behind it here). On a phone: the highlight tiles at 360 points, the quadrant's corner names against dots, whether a tap on an underlined word inside a card that turns on a tap also turns the card, the dotted underline (Android draws it solid), and the range chart's load time with twenty recordings.

## Round 74 (2026-11-29): achievements on every row

His voice note: "Let's lean into the achievements ... collecting X number of sub 25Ks ... Fastest, obviously ... I like how on Strava, like you get those achievements whenever you go on a run"; then "start building achievements on every row".

- **On the row page,** under the description: ACHIEVEMENTS and a count, one line each with a round plate. A row that earned none shows nothing.
- **What a row can earn,** always against the rower's own rows before it, never anyone else's (`src/lib/rowAchievements.ts`):
  - **Best:** fastest, 2nd or 3rd fastest at 1K, 2K, 5K, 6K, 10K, half or marathon. The plate is gold, silver or bronze, as on Strava.
  - **Collections:** one more 5K under 25:00 (or 2K under 8:00, 10K under 50:00 ...). Only the fastest band is shown, with the count in a chip ("your 7th 5K under 25:00"). The 10th, 25th, 50th and 100th get an ink chip.
  - **Longest row:** the longest yet, by more than 50 m.
  - **Milestones:** a profile milestone this row made true.
- **Nothing is stored.** It is reckoned from the rows as they stand (GET `/api/row100k/app/achievements?num&entry`, the profile's own privacy rules), so an edit can move it.
- **Open:** a count on the feed card (Strava's trophy number); collections on the profile's Milestones tab; which time bands he wants.

## Round 74 (2026-11-29): the iPad

- HIS WORDS: "We could also look for iPad support ... make sure it just looks good ... it needs to be iPad friendly too, because ... someone could put their iPad there [on the rower], especially if they like the game."
- BUILT (on the `ipad` branch, not pushed):
  - `supportsTablet: true` in app.json, which needs a new build.
  - `src/layout.ts`: the app's column is 680 on a big screen, centred, and the tab bar keeps a phone's size.
  - Explore and a profile's grid are four across on an iPad.
  - Sheets and calendars are cards in the middle of an iPad's screen.
  - The monitor's pages and the crawler's HUD read up to about 1.9 and 1.7 times bigger.
  - On an upright iPad the race runs up the page.
  - An iPad turns everywhere; a phone is held upright as before.
  - A phone draws exactly what it drew.
- How to ship it, and the App Store's iPad screenshots: `IPAD.md`.

## Round 75 (2026-11-29): the arcade is a duel, a turn a pull

His voice notes: "a game of rock, paper, scissors ... like For Honor"; "every pull is a turn"; "We need to just have them have 1 bubble"; "the very first skill we learn is how to prevent damage"; "During the demo or during our testing, have every 2,500 meters ... add a skill"; "I want the enemies to telegraph their attack ... charge up on my pull."

- **Every catch is a turn** (`turn` in `arcade/pve.ts`, whenever the monitor counts strokes). The pull is read by the pace:
  - **Miss:** slower than your pace. Nothing happens.
  - **Normal:** at your pace. The basic attack, the pull's meters in damage.
  - **Fast:** 2 s or more under your pace. From level 2 it is the SHIELD (the next enemy hit does nothing). From level 3, with the shield already up, it is FROST (the enemy's charge loses 2 dots). Below level 2 a fast pull is a basic attack.
- **Levels by the row's meters:** level 1 from the start, level 2 at 2,500 m, level 3 at 5,000 m. In a 5K, level 3 only comes in the last meters or past the kick-out. This is for testing, before levels are earned row to row.
- **The enemy charges on your pulls,** shown under its health bar:
  - A JAB is 1 dot. A SLAM is 3 dots and a third heavier than three jabs: the one to shield.
  - It can fail a try (MISSED), a boss less often.
  - Bosses and every other monster kind slam; the rest only jab.
  - BLOCKED or HIT shows as it lands.
- **The foot is one card in place of the two skill bars:** the one bubble (blue normal, gold fast, grey miss, pulsing on each pull), what it did, LV n, and the two paces with what they do. The shield is a gold ring round the boat.
- **Balance** (simulated rows): at your own pace you clear both bosses with about 7 to 37% hull left. 1.5 s slower loses the run. Shielding blind every 4th pull costs kills, which is the trade.
- **Open:** the third skill's input; levels earned row to row (one 5K a level); the tutorial; how it looks on a phone.

## Round 76 (2026-11-29): watching a rower live

His words, near enough: when someone is rowing live, show them as LIVE; tap them and see their live stats and where they are in the game, not their exact screen. He wants it on his iPad, passed around, to show people where he is at, what he is doing, what the race looks like. Phones and iPads both, read from three to six feet.

- **The beat** (`src/live/watch.ts` useLiveBeat, at the root beside the live race's feed): every 2 s while this phone's PM5 is rowing, the monitor's numbers (meters, seconds, split, rate, watts, heart rate) and what is in front of the rower go to POST `/api/row100k/app/live/beat`; once more with ended at the end, or when the row goes before its end was told. Never a demo row; never while the owner views as a rower.
- **What the game is doing** is said into a small store as it is drawn: the monitor names its page (RowScreen), the race its place among the boats on the water, the seconds to the boat ahead and behind and against the best (GhostRace, twice a second at most), the crawler its floor, room, health and KOs (its snapshot, read only as a beat goes). Row Club's place is worked out from the club's field.
- **The server:** RowLive gets four nullable columns (watts, pace, hr, view); nothing dropped or renamed. The beat never writes the piece or the 100 m lines the race and Row Club own, except to clear a line left from an earlier piece. GET `live/now` (who is on the water, the viewer first, then who they follow) and GET `live/watch?num=` (live, finished for half an hour after, or off). Both use the live race's privacy rules (private, blocked, lights out), now shared in `api/row100k/app/live/watching.ts`.
- **The Watch screen** (`screens/Watch.tsx`, opened over a tab, the screen's whole width): the name and a pulsing LIVE (FINISHED once stopped), METERS as big as the width allows with a bar and what is left of the piece, then split, rate, watts, time, heart, average. The game beside the numbers on an iPad on its side, under them otherwise: the race's place and gaps; the dungeon's floor, room, KOs and health; Row Club's place. A pace page is the numbers alone. Read every 2 s; between reads the clock and meters run on at the split for up to 5 s, never backwards.
- **Where LIVE shows:** ROWING NOW across the top of the feed (faces ringed, LIVE under, meters; nothing when nobody is; read every 10 s while the feed is in front); LIVE under the face on a profile, which opens the watch; a LIVE mark at the end of a line of people (asks nothing itself).
- JS only: no native build. The columns reach production with the deploy's `prisma db push`; until then the beat and the watch answer quietly and nothing shows.
- **Open:** a picture of the race itself (the lanes) on the watch; whether the strip belongs among the stories; how many rowers it holds before it pages.

## Round 77 (2026-11-29): shareables, the read's second pass, small fixes

Owner, Nov 29, by voice: "it needs to be shareables"; "we want to make sure it's the same"; "these should be minutes increments"; "I just want the changes to be saved whenever I leave the page".

- SHAREABLES is one sheet, opened the same way from everywhere (board, M2D, stats, profile, row page, feed), titled in the top bar's mark font. Chips: Row/You, Month, M2D, Reels, Posters (the profile's POSTERS button is gone). The thumbnail strip keeps the shown sticker centred.
- Under each still sticker: SHARE and GIF outlined, COPY filled. The GIF is the PNG drawn flat on a solid ink drop shadow (a GIF has one bit of alpha, so no soft shadow). On iOS, COPY hands the GIF to the share sheet: expo-clipboard's setImageAsync goes through UIImage and Edits reads it back without alpha; a native PNG copy waits for a store build.
- Count-up GIFs hold their zero 0.7 s, so an editor that skips the first frames still starts on 0.
- The read: achievement bands are whole minutes; the stroke quadrant names no corners, one line says where the rower sits, what it means and one thing to do; every figure opens a sheet; grades open the ladder of what each letter takes; How steady follows a picked 500 m split (grades step aside); the recorded-rows chart sits under How steady with the steadiest row ringed.
- The splash's meters are there from the first frame and count with the line's draw (one 1.6 s ease).
- The telemetry tag is the ROW mark and TELEMETRY in white on a black pill (white outline in dark).
- The account page saves itself (pause in typing, leaving, backgrounding); no SAVE button.
- Usage "today" is the last 24 hours; live-erg panel minutes count from Nov 29 (older rows kept, not shown).

## Round 78 (2026-11-29): the stats head, bests, the telemetry log

Owner, Nov 29: "Let's take inspiration from how we did the bests and add that into the stats at the beginning"; "the bests should be above ... the field"; "show like maybe 3 of them and then have a button that says like view log"; "Why do we have lifetime meters when we filter to just November?".

- The stats tab opens with the time-frame menu and total meters in one tile, then sessions, time rowed and avg split as tiles, in the bests' look.
- Sections run: pace, bests, field, calendar, telemetry log (newest three, then View log, its own page), monitors.
- Bests bars show every row against the best, from a baseline under the shortest; on a tie the most recent wins (also on the site's record boards, row100k.ts computeBoards). The Bests page has a rower switcher and the rankings link at its head.
- Telemetry log cards chart the split with a band one spread either side; no stroke rate or watts.
- Stats: lifetime meters only on All time; All time gets "Every day", a compact heat map with no figures, then hours by weekday and hour.
- Monitors count only the rower's own recordings (checked: 32 of the 57 under the owner's account are his).

## Round 79 (2026-11-29): badges

Owner, Nov 29: "all those buttons look the exact same ... it doesn't feel very incentivizing"; "like a poster of Pokemon ... with all those badges"; "every month should have its own like icon"; "I don't like these spikes ... I don't like the shield look"; "when you click it, this thing like flips around and it shows you the date".

- Milestones are BADGES. Six families, each its own plate: firsts a circle, rows a hexagon, meters a drop, 100K months a rounded square, streaks an octagon, performance a diamond. Clean edges, no rays or laurels.
- A rung climbs by metal (bronze, silver, gold, platinum, deep gold, black and gold at the top), inner rings, and one to three gold stars under the plate.
- Each month's 100K has its season: January Frost, February Heart, March Clover, April Rain, May Bloom, June Sun, July Fireworks, August Wave, September Harvest, October Lantern, November Maple, December Snow. Missed months stay, faint.
- Tap a badge and it turns over to the day earned, or to what it takes.
- The tab: up to three close cards (≥85%, or within 5 rows / 2 days of a live streak / 2,500 m), one line each; the earned strip, top rung of each ladder only, sideways; "X of Y"; the full collection by family, bottom rung first.
- Ladders: firsts 5K/10K/half/marathon; rows 10–500; meters 50K–1M; day streaks 3–30, week streaks 2–52; 5K, half and marathon time ladders on whole minutes; 10K day, the hour, sub-2:00 10K.

## Round 80 (2026-11-29): the wordmark

Owner, Nov 29: "I'm picking 3 ... Anywhere where we have ROW or our logo, let's replace that there." Option 3 of `.claude/arcade-art/wordmark-fonts-2.html`: ROW in Nunito 800, +0.06em, the 23% curve to its left. The letters are kept as an SVG path (`mobile/src/wordmark.tsx`, `src/lib/rowWordmark.ts`), so no font loads anywhere and the canvases draw it the same. The app's top bar (when it says ROW) and sign-in, the site's bar and footer, the app landing and every sticker's ROW stamp wear it. The tab bar's white mark, the splash (no word) and the native icon and splash are unchanged. Bar size: caps 13, mark 30 (`BAR_CAP` in `mobile/src/mark.tsx`).

## Round 81 (2026-11-29): badges without stars, peaks for the months; You · Everyone

Owner, Nov 29: "What do the stars mean? ... Let's drop the stars"; "a lot of the items here are getting clipped by their containers"; "take inspiration from things that are finite but still like unique. Like mountain ranges"; "I need shareables for my lifetime meters"; "maybe we need another control for everyone versus just you ... tastefully".

- Badges: no stars; a rung reads by metal and rings only. The four firsts are each a single gold badge. Every badge is drawn at 0.9 of its box so nothing clips.
- A month's 100K is named plainly ("November 100K") and drawn as one American peak over still water, named only on the back ("Inspired by Whitney"): Sep Denali, Oct Rainier, Nov Whitney, Dec Shasta, Jan Grand Teton, Feb Half Dome, Mar Hood, Apr Longs Peak, May Washington, Jun Pikes Peak, Jul Mitchell, Aug Mauna Kea.
- SHAREABLES: "You · Everyone", two words under the chips, on Month and M2D only. "All time" (every meter the rower has logged) is the month total's twin. The month total and calendar both show (the recommender no longer folds one into the other). Days left count today (Pacific).

## Round 82 (2026-11-29): stories — live first, then you

Owner, Nov 29: "Whenever there's a live rower, that live rower should show up in the stories. First of all, where's mine?"; "If I'm swiping left on the stories, then I'm pulling over the search tab."

- The feed's stories run: rowers live now (ringed, LIVE, opens Watch), then you (your story, or your face with a + to log a row), then everyone else. The ROWING NOW line is folded into the strip.
- The strip always takes its own sideways drag (`sideways` in `ui.tsx`), however few circles it holds.
- The search page's month card reads the month and "N DAYS LEFT", counting today (Pacific), with no rower count.

## Round 83 (2026-11-29): the sheet's title rolls in; bigger stories

Owner, Nov 29: "it doesn't animate when it pops up, but before it used to"; "We can make the user's ... stories a little bit bigger. Like Instagram".

- A sheet's title is the bar's mark and rolls in as the sheet opens (`Mark enter`), the same from every way in. It had stopped when SHAREABLES became one sheet: a mark only rolled when its word changed, and a fresh sheet never changes its word.
- Story circles: face 68 in a ring 76 on a phone (about four and a half across), ring 92 on an iPad.

## Round 84 (2026-11-29): River Race

Owner, Nov 29: "I did see a screenshot of the race. Let's make sure that's in ... That's in the app, so I can test that."

- The race prototype (`.claude/arcade-art/race-prototype.html`) is a page, RIVER RACE, after RACE on a set-distance row, owner only (`arcadeFor(me)`), from the demo buttons or a PM5. `mobile/src/screens/RiverRace.tsx`.
- It reads the race's rivals and never changes them, so both pages show the same four boats; it keeps its own estimate of the rower to draw at 30 fps. The river winds through the crawler's ten zones (500 m each, named as they come). The hero rows a scull whose oars follow the drive and recovery; his best is a red line.
- Gaps in whole seconds, only inside 10 s; farther boats show a name; a close boat off screen is an edge chip. A pass throws stars and a buzz. Place, time and metres to go across the top; current pace big at the bottom. Looks: Stone (default), Moss, Ink. No Plain/Game switch: the RACE page is the plain view.

## Round 85 (2026-11-29): planner steppers, erg pictures, the full stamp, weekly rowers first

Owner, Nov 29: "What are these weird iPhone looking on the planner?"; "Can you provide images on these directions for connect your erg?"; "We definitely want our logo there on the shareable"; "Where's my ... weekly active users".

- Planner steppers are the chip's square with the app's chevron (`ChevronIcon`), never Unicode arrows (iOS draws its own).
- Connect-your-erg steps each carry a small line drawing (`mobile/src/ergSteps.tsx`): ink, accent on the thing to look at; a general monitor, no maker's marks.
- A sticker's stamp is the full lockup, curve then ROW, in the stamp's letter colour; never the word alone.
- App usage opens with weekly active rowers (the last 4 whole weeks, Monday to Sunday) and a bar toward 100; App usage is the first admin row in settings.

## Round 86 (2026-11-29): chips not underlines; the Bests head

Owner, Nov 29: "I really don't like having these links be just like text with an underline on it ... unless it's an external link"; "here's how you can go to everyone's ranking, here's what we're ranking, and here's who's being ranked"; "the keyboard is covering whatever I'm typing in".

- Internal links are `LinkChip` pills (mono capitals; → another page, ▾ a choice, nothing for an action in place; blue for the one that matters on its line). Only links that leave the app keep the underline (Terms, Privacy, Concept2).
- Figure pairs sit in `FigTiles` (field, medians, 5K pace/spread), the stats head's look.
- The Bests head is one tile: who (avatar, name ▾, "Your bests"), EVERYONE → on the right (not on Race day), a hairline, then the best in large capitals ▾ and its count.
- The rower picker is a page with its field at the top and Cancel, not a dimmed sheet.

## Round 87 (2026-11-29): badges as ladders that climb in place; small fixes

Owner, Nov 29: "label them with the month numbers ... September would be 0926"; "let's remove the tapping details"; "Let's put 5K under 20 as like a 2 minutes per 500 meter ... I want to make them even intervals"; "maybe if it replaced it and I didn't see all of them"; "we don't need the Instagram Plus button on the Stories"; "less round"; "They need to be attached to rows"; "It could be a gift box."

- A month's 100K is named MMYY ("0926"); the peak stays on the plate, unnamed. Badges have no tap action for now.
- Pace ladders at 5K, 10K, half and marathon: 2:30, 2:20, 2:10, 2:00 /500 (2:00 is the top for now). 10K day and the hour stay.
- In the collection a ladder is one badge that climbs in place, "Next: …" under it; firsts, months and singles stand alone.
- Stories: no self-circle without a story (the bar's + logs). TELEMETRY tag corner 5. The telemetry log card chart is 84 tall and starts at 50 m. Monitors count only recordings attached to the rower's logged rows (rower 001: 5 → 2). The M2D tab is a gift box.

## Round 88 (2026-11-29): the header goes with the page

Owner, Nov 29: "let's stop the text coming in and out ... let's make the header go with the page"; "when we're loading up the row icon ... it just needs to animate when we go to this page"; "Whenever I swap between stats and profile, there's always a bit of a jump".

- Each of the five tabs has its own header (title and buttons) that slides with its page; nothing rolls between tabs. Opened pages keep the shared bar and its rolling title, handing back to the tab's header once the title has rolled home.
- The feed's ROW draws in (the curve, then R-O-W) each time you arrive on the feed, after the splash on open (`RowLockupIn`).
- Every tab stays built once opened; the rest are built in the background one at a time after launch, never mid-drag; tabs redraw only when what they show changes; the slide runs on the native thread.
- Profile tabs out of sight aren't redrawn; a switch keeps the page height and lands with the selector just above the new tab.

## Round 89 (2026-11-29): the crawler, one slot; shareables round 3

Owner, Nov 29, playing the crawler on his side: "Just one bubble ... one turn per action"; "nothing, a shuriken, or a shield"; "only one enemy is choosing actions"; "We want to reset the whole run"; "We're not explaining this in text, we're just showing"; "make sure that the actual game fills up the full space"; "if I am not on the game view, my game should effectively be paused". On shareables: "it looks a lot better when there's a drop shadow"; "the numbers on the poster are a little off-centered"; "put it to the right of full rankings"; "the top here is a little squished"; "remove the one that has 16 rowers rowing together".

- Crawler: one slot, one pull. By whole-second pace: slower than target does nothing, at target throws a shuriken, 2 s under raises a shield (two pulls, blocks every hit). The shield joins from floor 2. One big circle under the hero's bar shows the last action in its colour (hollow, green, blue).
- One enemy acts per fight (the boss, or from floor 2 the biggest close mob): its jab or slam charges a dot per pull and lands after your action, shown over its head and mirrored under the room bar. Floor 1 only jabs.
- "FLOOR n" shows on the walk only; the walk carries a no-words legend (pace, dot, what it does), the newest band ringed. A knockout resets the run to floor 1, first skills, full health.
- On its side the game runs edge to edge (`src/bleed.ts`), HUD inside the safe area; the walk's shade sits at the bottom only; no rowed time in the HUD; off its page the game is paused.
- Five looks, each its own art style: Ink & candle, Stone & torch, Pocket, 1-bit, Blueprint. The profile's game tab shows the crawler.
- Shareables: one soft shadow under every sticker, stamp included; long poster figures centred; Shareables sits right of Full rankings on stats; the sheet starts below the phone's top inset plus 16; stickers ordered by hand-set tiers (`PRIORITY` in `stickers.ts`), then usage; the "N rowers together" calendar is retired.

## Round 90 (2026-11-29): River Race, round 2

Owner, Nov 29: "instead have this be different sections of the map that I like roll through"; "the title of River Race and demo can come off ... the map needs to be extended"; "the shadow ... is taking up too much of the screen"; "we can hide their names and just use the distance to them".

- The looks are stretches of the river in order (Stone, Moss, Ink, again), one per 500 m zone, blended over 60 m at each seam. No look chip.
- Full page: the monitor's bar and page dots hide here as over the arcade; a demo's speed strip floats and fades. Numbers and labels carry a tight 3 px outline, no dark bands.
- Close boats show only their seconds (inside 10 s); an off-screen close boat is an edge chip with an arrow. No names, YOU, place, best line or pass banner; a pass is stars, a flash and a buzz. The finish card leads with the time.
- Out of view it draws nothing and keeps the rower's place; swiping back puts the boat where it belongs.

## Round 91 (2026-11-29): resume later holds a demo; the show retires; three erg steps

Owner, Nov 29: "on the demo row, when I clicked resume later, it still rowing"; "For now, we retire the show"; "Think like 1, 2, 3 instructions".

- Resume later (and ← APP) sets a demo row's speed to 0; the strip reads PAUSED; reopening lands on Pause, held, and 1× or 10× starts it again. A real PM5 keeps recording, as before.
- The produced "show" page is gone from everyone's row (code kept; `prodOn` carries the dated comment). The owner's game keeps its slot.
- Connect your erg is three steps, one bold line and one picture each (~100 px): press Connect on the monitor; tap Connect, then your monitor; set a workout and row.

## Round 92 (2026-11-29): the crawler's pace, picked before the row
Owner, Nov 29: "While we're still developing the game, I need to be able to choose the difficulty ... It needs to be like 2 minutes ... 157, 155 is crazy. It's too fast. So I need to be able to select it."

- Connect your erg, under the demo buttons (owner and reviewer only): GAME PACE · A NORMAL HIT, four chips: Mine, 2:00, 2:05, 2:10. Kept on the phone (`src/crawler/pace.ts`).
- Mine is what it was: the median logged 5K split, else 2:00. A set pace stands in for the median, so a normal hit asks for that split, the shield 2 s under it, and HP and damage scale off it as they do off a median. It applies to a demo row and a real one, and is read when the dive starts.

## Round 93 (2026-11-29): 3 s bands; the game pace is a scale
Owner, Nov 29: "Let's go to 3 seconds now for the bands"; "I want the pace picker to be a scale ... I need to be able to put in like 159, 201".

- The crawler's bands are 3 s: a normal hit is the target and the two seconds under it, the shield 3 s under the target or faster (`tune.ts` bombBy 3). crawler-check still clears a 5K at target.
- GAME PACE is a scale from 1:35 to 2:45, set to the second: drag or tap the track, or − and + a second at a time; Mine is the rower's own median 5K (`src/crawler/PacePicker.tsx`). Plain views, no native slider, so no rebuild.
- The demo buttons and the scale show while the log looks for monitors as it opens; a demo row stops the looking first.
- Round 93, second push: she is drawn 1.4 times her sheet, feet where they were (`HERO_Z` in `src/crawler/Crawler.tsx`; owner: "maybe my character is a little bigger so I can see it a little easier"). Her shadow, the ward bubble, the thrown star in her hand and the camp z's grow with her; the world, the mobs and the hit numbers do not.

## Round 94 (2026-11-29): longer halls, faster running; the shield's turns shown
Owner, Nov 29, after a playtest ("really fun to play"): "the hallways should be longer and we should be kind of running for more time ... think fast paced. Even though we're on a turn cycle"; "It's not super clear that it lasts 2 turns".

- Halls: a floor's cells are 58 by 44 tiles (were 36 by 27) and each room sits near its cell's middle, so a hall averages about 790 px (was about 510, shortest 290). A hall takes 76 m of rowing (was 64): she runs about 30% faster, for about 20% longer. The floors are repainted (`scripts/crawler-art.mts`; 375 chunks, the unused ones removed).
- The meters for it come from the rooms between bosses (`roomFit` 0.64, was 0.82); the bosses keep their HP, so a boss can still be burnt down without the shield. crawler-check: holding the target clears a 5K at 4,720 m at 2:00 (4,693 at 1:45, 4,768 at 2:30); shielding every slam clears at 4,856.
- The shield's turns left: a dot a pull it is still up, over her bubble and under the action slot, as the enemy's charge shows its dots.
- Not changed: every pull is one turn, the first boss is pure damage, the shield comes after it and is optional.

## Round 95 (2026-11-29): static headers; game options; what you have done on this erg
Owner, Nov 29: "on the homepage the row pops in every time. We don't want that. Same thing with notifications. That one rolls in. When we go to log, that one rolls in ... we just want to go with static headers"; "Right now we have game pace, normal hit. What we probably should do is have a game options"; "We need to update our looking for monitors little text"; "when we find that monitor ... You have this many sessions on this erg and this many meters on this erg"; "up top where we say telemetry. Let's make that in the nice box like we have it ... on the homepage"; "in the middle here, instead of having the Christmas icon or the gift icon, we want to leave our app icon there. Just on the bar here ... We can leave it as a box in the player profile."

- Headers are static everywhere. One switch (`MARKS_STILL` in `src/mark.tsx`) holds every bar title still: no wheels, no word rolling out, no check rolling in, no ROW drawn in on the feed, no roll on the Shareables sheet's title. The shared bar no longer waits for a mark to roll home. This replaces round 88's draw-in and the rolling mark; the rolling code is kept behind the switch. Pages still slide in from the right, and tab heads still move with their page.
- Connect your erg, owner and reviewer only: one GAME OPTIONS section holding the demo rows and "Game pace" (the scale), with a slot for what the game adds next.
- While looking: "Looking for your monitor", and under it, until one is found, "Not showing? Press Connect on the PM5, and close ErgData."
- A found monitor's line, and the "Connected" line on the free row / arcade choice, carry "N sessions · M m on this erg". Off the site's own data: recordings are saved under the monitor's name as the phone sees it, and `/api/row100k/app/monitors` already groups the rower's logged rows by it (the profile's Monitors rowed on reads the same). Nothing shows for a monitor never rowed on, or one named only "PM5".
- The eyebrow "Telemetry · Concept2 PM5" on that page is the TELEMETRY box the feed's rows wear (`TelemetryMark`).
- The bar's middle tab is the ROW mark again (`RowTabIcon`); the gift box stays on the profile's M2D tab.

## Round 96 · The game on a controller, the victory lap, rarer slams, the last boss's slam (2026-11-29)

Owner, 2026-11-29: "can we build that into executable and let me play it with a controller? ... the goal would be I can play test the game on my computer and see is it fun to play? ... And then I can take to the rower where the turns are the actual polls"; "We should allow me to choose no option, neutral, and then the shield."

- **Playtest** (`src/crawler/Playtest.tsx`): the crawler with no rower. Turns come on the beat of a stroke rate as pulls do; each turn takes the action picked, and the pick stays until another is pressed, as a held pace does, so hit → shield → hit is the same work it is on the erg. Controller: A hit, B shield, X nothing, LB/RB hall speed, Start pause, Back restart; keys 2/3/1, Space, R, [ ]. Halls can run 1–8×, fights 0.5–2×, the stroke rate 18–32. Seven numbers can be turned while it plays (jab, slam, last-boss slam ×, big-mob hits ×, boss health, room health ×, shield turns) and are put back when it closes; the panel lists what he changed so he can say it. On a computer: the app's web build at `/row100k/app/index.html?playtest` (no sign-in); in the app: GAME OPTIONS on the log, "Play without rowing", where the buttons can also be set to hold.
- **The victory lap** (proposed in round 94, "builds everything that you have proposed here. The ending lap"): the last boss down with meters still to row, she runs laps of its room under DUNGEON CLEARED, the meters left counting down and the early-clear bonus (the meters left when the boss fell) beside them; the summary comes a line at a time, paced to the time left, all at once under four seconds. The row's end is the win: confetti, and the end card says how many meters were to spare. No overtime, no longer dungeon. Dive again stays on the lap when 1,000 m or more are left.
- **Rarer slams** ("make that like large skill be maybe a little more infrequent ... it felt like it was like alternating"): a boss jab, jab, jab, slam (was jab, jab, slam), a big mob jab, jab, slam (was jab, slam).
- **The last boss makes you shield** ("especially on the last boss, it needs to be required that you use it. Not like if you don't, then you're going to die forever"): jab, jab, slam, the slam 1.5× as hard. Never shielding ends it on about 12 HP at 2:00 (7 at 2:30); shielding ends it near 70. At 1.75× a 2:30 rower who never shields is knocked out, which resets the run, so 1.5 it is.
- Open: better names for the three actions (he: "We should probably get better names for that"); more skills ("do we only have shield? ... we can do so much more with this game tab").

## Round 97 · The analytics read plainer: grades off the score, a calendar week, the drag to row at (2026-11-30)

Owner, 2026-11-30, going through his stats and a saved row's analytics. Website frozen; one app route gained a field.

- **Sub-20 5K** ("I think I want this 5K under 20 minutes to be like sub [20 5K] is probably the title ... the icon needs to be something different. Like it's just a boring stack of stuff"): a row's "under" achievement and a pace badge read "Sub-20 5K" (`subName` in `badges.tsx`: a whole minute loses its ":00", any other time is kept). The achievement's three bars are a stopwatch (`Achievements.tsx` Trophy). The badge art is as it was.
- **Everything under ANALYTICS** ("remove the title here of highlights and rower type ... analytics has a line after distance and average splits. We can just remove that line ... we can still label the chart as rower type"): no HIGHLIGHTS or ROWER TYPE heads, no rule under the head's figures; the quadrant is a card titled Rower type, as the other charts are.
- **Rower type, the type and the tip**: "You take fewer, longer strokes than most rowers. To go faster, add 2 strokes a minute and keep the length." The sentence between them is gone from all four corners (`erg/grades.ts`).
- **Meters in a week is a calendar** ("like a calendar ... the amount rowed each day and then the total for that week ... this is your highest week ... Probably just like the last 4"): four weeks of seven days ending on the row's day, the week's total at the right, the highest of the four in the blue, HIGHEST EVER when it is the most yet. The tile takes the full width. It still shows only when the week is a highlight.
- **Drag factor** ("We should probably recommend a drag factor for users ... where we're showing them their all-time meters"): one line under the stats head on the rower's own page: their usual drag (the middle of their real recordings', which the PM5 reports and the site keeps in `RowTelemetry.dragFactor`), "Aim for 110 to 130" (Concept2's damper 3 to 5), and one reason. Their fastest rows' drag is added only with five recordings at one distance rowed at drags eight apart or more. `telemetry-log` sends `drag`; until the site deploys the line does not show. No weight is on record, so the range is not moved for lighter or heavier rowers.
- **The telemetry card's line** ("a little bigger, like a little taller ... just want to show the pace, throughout the whole row"): 124 tall (was 84), the line alone; the spread wash and the dashed average are off it. The row's own pace-along-the-piece chart is 236 tall (was 190) and keeps its labelled average.
- **An info press does not turn the card** ("When I click on the pace steadiness like info, the graph changes"): a card that turns on a tap watched every touch, a button's included. A grade, the card's questions line and an underlined word now claim their touch (`noTap`, `skipTap` in `ui.tsx`).
- **The letter is the score's** ("if I get an A, that means I'm a 92, or like a 90 or above. If I'm a C, that means I'm in the 70s"): A 90+, B 80 to 89, C 70 to 79, D 60 to 69, F under 60, off the score out of 100 shown beside it (`letterOf`). The letter was a fifth of the field each; where the row stands among rowers stays as "beats 74%". The sheet's ladder is those scores, and for pace the split spread each is at the row's own split.
- **The dot on EVERY RECORDED ROW** ("That's my steadiest? But my spread is so much smaller on this last one"): it marked the smallest split spread (the deviation of every stroke's split) on a chart that draws the fastest-to-slowest band, so the two could disagree. It now marks the narrowest band, filled, and the legend reads "● STEADIEST".
- **Against everyone, the pacing**: left margin 28 (was 40).
- **The halves in words**: the questions page is headed "Second half 0.3 s faster than the first" (or slower, or "Even halves" inside 0.3 s), not a signed number; the words under it lead with the halves, and the first and last sixth are named as such. The sign was right: the two lines measured different things.
- **Work per stroke, said plainly** ("It ran 8% lower. What does that mean? ... Is that good? Is that bad?"): "Your strokes were 8% lighter than in your other rows at this distance. Not worse: a higher rate carried the split." The legend is the three lines beside their names. The dotted blue is the rower's own other rows at this distance, not other rowers'.
- Not built: cramp detection (he decided against it).

## Round 98 · Settings by who sees what, Game tuning, light and heavy, a press is a turn, the usage page (2026-11-30)

Owner, 2026-11-30: "in the settings page, I do kind of want separated the stuff that the normal people have and what I have ... privacy policy, terms of use, about can be grouped up together, and then sign out can be at the bottom"; "we need like a tuning page for the arcade. It can be inside of my settings ... I'm really caring about tuning like the casting times ... the pacing that things happen at"; "We're just going to call it light and heavy ... I need to be able to say light strokes happen between 2 minutes and 1:58, and heavy strokes happen between this and this"; of the Playtest: "Let's hold actions unless I'm pressing it. And every time I press it, allow that to be a turn. So if I press very fast, that's okay."

- **Settings, four groups**: every rower's rows (Account, Privacy, Notifications, Appearance, Glossary); OWNER · ONLY YOU (App usage, Concept2 Logbook, Utilities, Game tuning, Developer), each row behind the gate it had, so rower 000 sees a DEVELOPER heading with Developer alone; Privacy policy, Terms of use, About; Sign out, last.
- **Light and heavy** replace the shuriken's and the shield's names wherever a player reads them (`SKILL_NAME`, the Playtest, the end card, the victory lap's lines); Nothing stays. The keys stay "star" and "ward".
- **Pace bands** (`T.band` in `src/crawler/tune.ts`): light and heavy are each a range of whole seconds, slow end to fast end, kept as seconds from the game's pace, so a new game pace moves them. A pull in neither does nothing; a heavy pull on floor 1 is a light one; where they overlap, heavy wins. Defaults are what it was: light the target to 2 s under, heavy 3 s to 60 s under. `bombBy` is gone. crawler-check's table is unchanged.
- **Game tuning** (Settings, the owner's; `src/crawler/GameTuning.tsx`, stored by `src/crawler/tuning.ts`): the game pace, then − / value / + for each band's ends (shown as paces at the game pace, "Light 2:00 – 1:58"), a jab's and a slam's casting pulls, their damage, the last boss's slam ×, big-mob hits ×, shield turns, boss health and room health ×. A value pressed is typed ("1:58" or "158" for a pace). A changed one is blue with "was …" under it; Reset to defaults. Kept on the phone, loaded as the app starts and before a dive, and played by real rows and the Playtest alike. The Playtest's knobs are these same rows now: what is turned there stays.
- **A press is a turn** (Playtest): each press of Light, Heavy or Nothing is one pull at once, at a pace inside that band; spamming is fine; between presses the enemy does not charge. The beat, the sticky pick, the hold switch and the stroke-rate chips are gone. Halls still walk with time at the target pace. The lit button is the last pressed. Replaces round 96's "turns come on the beat".
- **App usage**, his words item by item: the headline is the rowers who sent in a row in the "Last 7 days" beside "Average, last 4 weeks" (the four 7-day stretches before; `rowersWeek` in `src/app/row100k/appUsage.ts`, his own rows left out); no "a week, the last 4" phrasing anywhere; Accounts is two numbers, iPhone and Android; Where they are is "Active, last 28 days", outside Vegas and in Vegas, the places under it, no text; Last 24 hours sits below the 14-day chart; "Who, by use" is Most active rowers, last on the page, each line opening that rower's profile. The explaining paragraphs are gone.
- Open: the walk's legend shows each band's slow end only, so a heavy band with a near fast end does not show where it stops. With "Mine" picked, Game tuning shows the bands at 2:00.

## Round 99 · The pack is ticked, the testers count is set, month arrows at the calendar, a first row badge, bigger badges (2026-11-30)

Owner, 2026-11-30. Website frozen; the badge reckoning gained a badge and a field, and one admin route is new.

- **The testers count** ("gave me my own shareables here. That 10 out of 12 needs to be editable"): the only "10 of 12" in the app was his Android testers picture under MINE, a file with 10/12 painted in. It has a − and a + on each number now; the site draws the same picture with them (`api/row100k/app/owner-pic`, an admin's) and the pair is kept on the phone. Until the site deploys the file stands in and only 10 of 12 can be shared.
- **The pack picker** ("when I go to download this pack ... give me a section here where I can select which ones it's going to take, and that those are just the default"): Download post-row pack (the row's three dots, and MINE) opens every shareable of the row with a tick each, the logo, the row and the month total ticked and first; the button takes only the ticked ("Download 3"). Nothing is remembered: the next pack opens on the three (`PackPicker.tsx`).
- **Month arrows at the calendar** ("the controls can be like closer to the calendar rather than having to scroll down ... what does this look like when we have like 10 months here? ... we don't rely on showing the 100K months here. Instead, we rely for that to show in their achievements"): the calendar's head is ‹ month, its meters ›, stepping through the months with rows. The EVERY MONTH list of bars against 100,000 is gone from stats; a month's 100K is its badge, and a month not made says its meters under the badge.
- **First row** ("on this first, we also need first row"): first of the firsts, earned on the first logged row, the ROW force curve over FIRST. It is also a milestone on that row's page.
- **Bigger, and the time is the badge** ("the icon on this badge is so small, like it's really hard to read. We need to be simpler than this ... the badges need to be bigger"): four across at about 80 (was 66), the earned strip 88, the close cards 68. A time badge is SUB, the time big, the distance under it (SUB / 20 / 5K; 23:20 keeps its seconds; the half and the marathon show hours and minutes), with no inner rings; its rung is its metal. The rest of the art waits for his pick of the five directions.

## Round 100 · The month card on his photos, Arcade off the row screen, Developer, the field's switch, skinny logs, Copy copies, no GIFs, no 6K, Perfect attendance (2026-11-30)

Owner, 2026-11-30 ("Don't hold off on making changes, especially if you feel like you have enough direction"). Website frozen; the badge and achievement reckoning (`src/lib/rowBadges.ts`, `rowAchievements.ts`) changed, so the site deploys before the update.

- **The month card** ("I don't think I like the blue background ... I liked it better when they were white"; "photos that we should use ... as backgrounds to the search where we have November ... some of them have that white border"): one of his ten photos (`assets/months/m01–m10.jpg`, white borders cropped) fills the card, one a day; a white panel in the middle holds the month, days left, the meters in the M2D dollars' type (F.black 64, the accent blue), and rowers and meters today, all centred.
- **The explore grid** ("the images look a little like their quality is a little bad ... same aspect ratio that they do on the profile"): tiles 3:4 like the profile's; the thumb shows first and the full photo lays over it.
- **The game is Arcade** ("for now we can call it just arcade"). The row screen keeps what a rower needs; GAME OPTIONS, the demo rows and Play without rowing moved to one Arcade screen behind an "Arcade" row (`src/crawler/ArcadeOptions.tsx`), with a Game tuning row in it. **Log by hand works while looking** ("they shouldn't have to do stop looking and then log by hand").
- **Settings**: OWNER · ONLY YOU is DEVELOPER ("let's rename that to developer"); Arcade and Game tuning sit together in it ("game tuning, arcade should be grouped up together").
- **Profile stats**: the average split with tenths ("This is one place where I want the decimal"); all-time meters blue; drag factor off the top (kept above the telemetry log); the biggest-day bars only rowed days, the last 40, a floor of height so short days read.
- **The field's switch** ("select the average row and then see the length of every row ... clicking on pace ... the splits of every row. And something similar with the 5K and 10K"; and on stats): the two figure tiles are the switch, one curve under them; the same on the 5K/10K cards and the Stats page.
- **The telemetry log, skinny** ("we drop the graph and the plus or minus ... and we just have these ones"): one line a piece, Day, Meters, Time, /500, Drag.
- **Shareables**: Copy puts the picture on the clipboard, no sheet ("it should just copy it to my clipboard. If I want to save it, then I'll hit the share"). The GIF option is gone: the sticker GIF was one still frame by design, so it never animated. Posters keep one Share (Save opened the same sheet).
- **No 6K** ("we don't want to measure 6Ks"): out of the achievement distances and bands, and the highlights' names.
- **Perfect attendance** ("One achievement we should have is definitely perfect attendance"): a streaks badge, a row every day of a calendar month, earned the first time, dated the month's last day; a ticked calendar with ALL.
- Sheet or FAQ (his thought, kept as the rule going forward): a word with ranges, good and bad (drag factor) gets the sheet from the bottom; a bigger topic (how many rowers rowed this week) gets the FAQ.
- Open: the 1K at the foot of his telemetry log is most likely a recording never tied to a logged row (`RowTelemetry.entryId` null, from the site's /erg save or a demo), so it opens the saved session with no photos; whether to hide unlinked pieces is his call. Badges: round 3 (rings for firsts, plates for times and months, hexagons for climbs) waits on his yes. Row Club dev page and year-long charts: his, later.

## Round 101 · A telemetry line has a row behind it (2026-11-30)

Owner, 2026-11-30: "rows that aren't attached to a log, they should be hidden from, at least from my view ... there's probably a utility for us to view all telemetry logs ... if I'm looking at my profile and I'm looking at a telemetry row, it better have a thing associated with it."

- The profile's telemetry log and its View log page list only recordings tied to a logged row (`entryId`), for every rower; the count beside it counts those. The drag line still reads every real recording.
- Settings > Developer > All telemetry (the owner's) lists his recordings, the untied ones too; a press opens the row, or the saved session when there is none.

## Round 102 · The first touch (2026-11-30)

Owner, 2026-11-30: "lets make a whole intro first touch onboarding like sign up and showing them how to log and what the 100k challange is and maybe a page for M2D when its live"; "should also just introduce/touch on analytics and the live view ... instead of a walk through of them touching the literal buttons we can do it through text screenshots".

- **The intro** (`src/screens/Intro.tsx`), over the whole app, one screen at a time with NEXT at the foot and SKIP at the head: ROW (what it is), two ways to log (PM5 or by hand, the + at the top), the race while you row (a picture), coached after every row (a picture of the coaching card), the month's 100,000, M2D while the Holiday Challenge is on (the site's M2D window), sign in, your rower (the join), then YOU ARE ROWER ### with LOG YOUR FIRST ROW or LOOK AROUND. Pictures are the landing page's own (`assets/intro/`).
- **Who sees it**: once a phone, an account that is not yet a rower (signed out, or signed in without joining). A rower who has joined never does. SKIP goes on to the sign-in or the join; LOOK AROUND FIRST on the sign-in leaves for the app. Done is kept on the phone (`row.intro.done`).
- **Replay first touch** (Settings, Developer, an admin's): every screen, sign-in and join included, nothing sent; the join's JOIN steps on, SIGN OUT is not drawn.
- **A new rower, again and again, locally**: `node scripts/dev-app-db.mjs --new-rower` makes first-touch@example.test again with no rower (local database only; refuses any other).
- **WAU beside WAR** on App usage: Weekly active rowers (rowed) is the headline; "Opened the app, last 7 days" is the line under it.
- Checked in the web build as a new rower (every screen); not seen on a phone.

## Round 103 · The force curve: its band, the ideal, and yours on stats (2026-11-30)

Owner, 2026-11-30: "the stroke consistency doesn idk what we do there. Can we show our force curve and its deviation? then maybe examples of rows that are more consistent??"; "tell me if its better or worse? ... can we show a ideal force curve somewhere?"; "a section on the user stat page for the force curve. Compare it to the optimal show our variations?" Website frozen; one app route is new (`api/row100k/app/force`), and one pure file (`src/lib/pm5/shape.ts`, copied by `sync:pm5`).

- **Stroke consistency's sheet is its curve**: the row's average stroke (each to its own peak) with a band of ± one standard deviation along the drive, "strokes ± 8.7% of peak", then MORE CONSISTENT: the same stroke at the score each letter up takes (B 80+ ± 6.7%, A 90+ ± 3.3%), read off the score's own formula (Same stroke = 100 − 300 × that figure). The letter ladder is gone from this sheet; the pace's keeps its own.
- **Better or worse**: the force curve card's last line says whether this stroke is closer to the ideal than the dashed one, and why ("the dip is gone", "peak 6 points closer to 40%").
- **Ideal force curve**, a new card after the force curve: this row's shape over the ideal (grey), the best before dashed, the verdict and one thing to change ("Peak earlier: push with the legs first."). The ideal is a reference shape, not a measurement: one smooth hump peaking at 40% (the 35–45% coaching window), no dip, no flat top (`shape.ts` says where it comes from).
- **FAQ**: "What should my force curve look like?", the ideal drawn and four lines.
- **Stats**: Force curve after the calendar: the latest ten recorded rows' average stroke, its band, each row's own line as a faint thread, the ideal behind, one line on how they differ. Until the site deploys it does not show.
- Not seen in the web build: the sandbox site refuses the app's `x-row-client` header across origins (middleware CORS), so only the route was called directly and the type checks run.

## Round 104 · Row Crawler: the heavy pull changes every room, an experiment (2026-11-30)

Owner, 2026-11-30: "maybe let's just experiment with my skill changing in every room. So I'm getting shield every single time. Just give me a different one. I know we were specifically testing shield, and I think it works really well."

- **The heavy pull is the room's skill** (`src/crawler/tune.ts` HEAVY_ROTATION, `game.ts` heavy()): once the shield is taught (floor 2 on), each room, bosses included, gives the heavy pull the next of shield, frost, mend, bomb, chain spark, counted from the first room that knows heavy, so a run always meets the same skill in the same room. Floor 1 still has no heavy (a heavy pull is a light one). The last boss keeps the shield, so its slam's tuning holds. The light pull is the shuriken everywhere, as before.
- **What they do, one pull each**: the shield as before (up two pulls, blocks every blow, no damage); the others are the parked round-70 spells at half their three-pull numbers (`HEAVY_SHARE`): frost half a throw and the room attacks half as often for 5 s; mend half a throw and 3 health; bomb half a throw and a quarter on every other mob; chain spark half a throw and a quarter on two more. The spear and the twin stars are left out (the spear's red reads as the enemy's slam).
- **Said, and shown**: every hallway to a room announces it (HEAVY, the skill's mark and name in its colour); the fight's slot is named under it ("HEAVY · FROST"); the slot, the pool at her feet and the cast's screen-wide wash take the skill's colour (shield blue, frost teal, mend pink, bomb purple, chain gold); the walk's legend draws the room's mark and colour on its heavy line, still with no words.
- **The check** (`scripts/crawler-check.ts`, a new "heavy" column): a rower who never pulls heavy is unchanged (the last boss ends on 12 to 14 HP at 2:00, 6 to 7 at 2:30); one who pulls heavy before every slam ends the last boss on 72 to 74 as before, but floor 2's boss (its heavy is the chain spark) now costs him about 25 more health (floor 2 ends on ~45 at 2:00, ~20 at 30 spm). Heavy blind every fourth pull now clears the 5K at 2:00 and 1:45 (the bomb and the chain do damage the shield did not); at 2:30 it is still short at the last boss.
- To end the experiment: HEAVY_ROTATION = ["ward"]. Behind the crawler's admin gate as before. Not seen on a phone.

## Round 105 · A tester's first touch on Android (2026-12-09)

Owner, 2026-12-09, from a tester's notes and screen recording on an Android phone.

- **The splash plays once.** The first touch's first screen is the splash's picture, so it opened as a second splash. The splash now waits (up to 6 s) while the shell reads whether the phone still owes the first touch (`holdSplash`), the first touch opens under it already drawn and counted (`DrawnMark` settled), and the splash fades onto it. The splash's count wears the faded leading zeros the first touch does, so nothing changes in the hand-over.
- **OPT IN lands the board at once, and the number coming back does not run it again.** The opt in answered with the rower's number while OPT IN was busy, and that started the run from the top; it looked like a reset, and she pressed again.
- **Clear of Android's bars.** The first touch was laid over the app outside its padding, so on Android its back arrow sat under the clock and OPT IN under the back and home bar, and LET'S ROW was cut off with the keyboard up. It wears the app's padding (`src/insets.tsx`) now.
- **A taken name says so.** `api/row100k/app/name` answers what a name becomes on the board and whether another rower wears it (`src/nameCheck.ts`). On the first touch the line under the bar reads `SHARRY IS TAKEN · TRY ANOTHER` and LET'S ROW is held; on Account the name is checked again just before it would go and is not sent if taken (it used to come back as Sharry_149 without a word).
- **The tick on Account.** Once anything changes, a ✓ in the bar's right-hand place saves and goes back, as Instagram's edit profile (`src/headCheck.ts`). The page still saves itself on the way out (round of 2026-11-29).
- **The details sit low**, where the thumb is: the board, birthday, height, weight and Instagram stand on DONE.
- **The sign-in counts once**: the second total under the water is gone.
- Not done: choosing a different Google account than the phone's own on Android.

## Round 106 · The stats pass (2026-12-09)

Owner, 2026-12-09, going through the stats tab of a profile.

- **Sessions first**: the head opens on SESSIONS, not METERS.
- **All time is marked by the month**: the meters-climbing chart, all time, has a faint line at each month's 1st and the month's name at its foot.
- **SPLIT SPREAD and RATE HELD open a sheet**: each row's spread as a bar by its day with the average dashed, its grade the same way under it. A sheet from the foot, so the page does not move (the reason nothing opened since 12-02).
- **The force curve names its peaks** (YOUR PEAK 42%, IDEAL 40%) on the picture; the sentence under it is gone, and what to aim for is the FAQ's.
- **The 5K and 10K tiles are always there**: with no row of the distance (within 50 m) a dash, and a press opens the bests page as the others do. Nothing is worked out from a longer row.
- **The calendar goes from September 2026 to this month** on anybody's page, rowed or not.
- **A first finger down lets go of a stuck scroll hold** (a page swiped away under the finger took its lift with it). Not reproduced; a guard.
- **App usage**: an account with no use in 28 days is off Most active rowers.
- Still open from the same notes: badges as milestones that climb (one per stat); rows filed on the Las Vegas day for a rower abroad.

## Round 107 · A row lands on the rower's own day (2026-12-09)

Owner, 2026-12-09, of a rower in the UK whose early rows landed on the day before: "make sure their month is their month ... it should be their time zone that's in effect. So if she does it before 8 a.m. in the UK, it should land on their day, not the previous day." And: "We should let the month boundaries change. That's totally fine."

- The app sends the phone's time zone on every request (`x-row-tz`, `src/api.ts`); the site keeps the last one on the rower (`RowParticipant.timeZone`, nullable). A row typed in or saved off the monitor is filed under the day it is where the rower is, in that day's month (`src/lib/rowDay.ts`, `src/lib/rowZone.ts`).
- The app's own today (the log form, recorded rows, the month's meters and the "December #1" title, the planner) is the phone's day (`localToday` in `src/pacific.ts`). Pacific stands in when the phone names no zone, and the Pacific day is still accepted, so an older build is never refused. Rows already saved keep their day.
- Still on Pacific until the owner says otherwise: the boards' turn of the month, the late-logging grace, blackouts, the crons and their mails, the feed's clocks and grouping, race day.

## Round 108 · Milestones, one per stat (2026-12-09)

Owner, 2026-12-09: "have a single medal per stat ... the streak stat, we have one for 14-day and another for 2-week. That's the same. Why?"; "these sort of like first 5Ks, first whatever, that can just be the first tier in this milestone"; "let's call these instead of badges ... milestones ... They can still look like they do."

- Under MILESTONES: Rows (first row, then 10 to 500), Meters, Streak (days; the week streak is gone), the 5K, 10K, half and marathon (the first one rowed, then sub-2:30 to sub-2:00 a 500 m, each showing the rower's best), 10K day and The hour. Each shows its highest tier, the day reached and the next.
- The months stay one a month: the 100K months, and perfect attendance, now per month ("Perfect November").
- The tab and the count say Milestones ("X of Y Milestones"). The code keeps the word badge, and every tier is still answered as a badge, so an older app still draws the list.
- Open: one-minute steps (his "sub 22, then sub 21, then sub 20") instead of even pace steps; a streak past 30 days; whether the Earned strip stays.

## Round 109 · The planner: a tap turns a day off; dates side by side; a book of plans (2026-12-09)

Owner, 2026-12-09, using it: "tapping it turns it on and off"; "the to and the from date is like on 2 different lines. This probably could be side by side"; "What if I have a couple of different plans?"

- A tap on a day to come turns it OFF or back on, and the meters spread again over the days left on; a hold opens its number. The calendar's heading says "Tap: off or on · Hold: meters".
- One "The goal" heading: meters and pace side by side, the date chips (Month, Holiday Challenge, 7 days, Own dates), FROM and TO side by side, the spacing on one line. A chip sets the dates; Own dates brings the arrows.
- Up to eight plans, one at work, a chip each named by goal and range ("200K · Holiday Challenge"), + New and a two-tap delete; kept in the same RowSetting row, the active plan on top as before.

## Round 110 · Heart rate, ready for a strap (2026-12-09)

Owner, 2026-12-09: "let's start grabbing heart rate data from the monitor, even though it'll read zeros all the time ... I just want to be ready for whenever we actually do that."

- Nothing on screen. The beats were already kept on every tick and stroke (null where the monitor says no belt), with the monitor's summary and split beats. Since today the app also listens to 0x3B and a row keeps `belt`, which strap was paired.
- The PM5 needs a Bluetooth or ANT+ chest strap, or a watch broadcasting heart rate (Garmin yes, Apple Watch no), paired on the monitor itself. Time in zone wants a max HR or zone edges per rower; the stored ticks will count once it exists.

## Round 111 · The app's landing page on the site (2026-12-09)

Owner, 2026-12-09, on desktop and then his phone: "We really want to sell the app on that first glance." The site is frozen except where he names a page; he named this one.

- The fold opens on the profile's stats tab with the bests and How steady beside it; room above and below the phones so the store buttons fit on a phone's first screen; ROW TOGETHER alone on a phone with "Every stroke recorded. A coach after every row." under it; a live dot on the meters.
- Every screenshot shows whole in its frame; analytics straight after telemetry; the rower-number ask centred, without "download the app and it is yours"; your analysis above your bests; "No more digging for your best 5K" for "Your bests, kept".
- A 100K section: 3,300 m a day, 15 minutes at 2:15, twenty 5Ks, this month's count, the board.
- Missing: a shot of the stats tab with TIME ROWED picked for the first slot.

## Round 112 · Race day 2: the sign-up and the owner's race day (2026-12-09)

Owner, 2026-12-09: "It's going to be at the Strip Barbell ... January 30th ... 6 to 9 p.m. ... waves start 40 minutes apart ... single, double, single, double. There's 10 slots on each wave"; "a special race day section" in the options menu, with the sign-up to preview, the waves, the erg order, the pairings, waivers, each rower's best 5K and "the ability to send out".

- **The night:** doors 6:00–9:00 PM; wave 1 singles 6:10, wave 2 doubles 6:50, wave 3 singles 7:30, wave 4 doubles 8:10; ten ergs a wave, 5,000 m. A double is two rowers on one erg, so a doubles wave is ten pairs (`ERGS_PER_PAIR` in the site's `raceday2.ts`). Who is where is `RowRaceEntry`; what was sent, `RowRaceMessage`.
- **The sign-up** is the site's new page (`/raceday2`) brought over: the four waves as cards with their time, SINGLES or DOUBLES and ten marks filled as places go; the form asks only what the wave needs; once in, the time big, CHANGE and WITHDRAW. In development: the console links it, nothing else does.
- **Settings → Developer → Race day** (`screens/RaceDay.tsx`): places, rowers and waivers owed; each wave as its ten ergs, a pair stacked, arrows for the order, a tick for the waiver, the best 5K on the right; MORE moves or takes out a line.
- **The message** to every wave or one fills in per rower; PREVIEW shows it and the head count, and only then SEND TO N (a push to each phone with the app, the email to every address). Every sign-up, change and withdrawal pushes the owner, by email only when the push cannot go.

## Round 113 · Race day 2, made over: white on black, a page at a time (2026-12-10)

Asked: a premium sign-up "white on black", working "like we're signing up for an app ... from one page to the next page", the same on the site and in the app; rowers no longer pick a wave ("I want to assign people waves", about five women and five men to a singles wave, doubles mixed); doubles share one erg and both partners are there; the card to share reads RACE DAY 2 on one line, OPTED IN, singles or doubles, first names only, with the ROW and Strip Barbell marks ("I want a shareable without them [irises] for sure"; the iris stays as a second choice).

Built: the sign-up covers the whole screen, black whatever the app's look (`RaceDaySignup` in `screens/RaceDay.tsx`, the site's `raceday2/RaceFlow.tsx` in the same words): the night and OPT IN; singles or doubles side by side; about you (name, email, birthday typed MM/DD/YYYY, Women or Men, shirt XS to 5XL scrolled sideways); your partner for doubles; the night (the two times your wave may be, the timeline, twenty minutes early) and CONFIRM; OPTED IN and the card, Plain or Iris, shared as the file the site draws. Back with an entry, the first page is the entry: share, change, back out, race the other kind too. The console gained the entries with no wave yet, PLAN per kind (on a second press), "No wave yet" on a placed entry, and the shirt counts.

Open: whether the date stays on the card; the race day 1 photos he mentioned for the page.

## Round 114 · Race day 2, round two, and live (2026-12-10)

Asked, on the screenshots: singles or doubles picked on the first page, then OPT IN ("why don't we just have them select singles or doubles there and then click opt-in?"), each with its places left out of twenty; the waves at 6:15, 6:55, 7:35 and 8:15, in the door fifteen minutes before; the waiver after CONFIRM, as a link ("we'll hunt them down for the waiver afterwards"); no directions, no "you both need to be there"; OPT OUT, not back out; squarer buttons; the card without the date, OPTED IN and the names bigger and bolder, and an iris of its own for every rower ("They shouldn't look the same"). Then: "merge it, publish it live".

Built: all of it, on the site and in the app; the iris is drawn from a made-up 5,000 seeded by the rower's name. Live: RACE2_LIVE is on, the site's bar carries RACE DAY 2, and the app has Race day 2 at the top of Settings for every rower.

Open: an animation of race day 1's boats and times when OPT IN is pressed (owner: "let's maybe get the flow first").


## Round 115 · Race day 2, round three (2026-12-10)

Asked, going through it on the live site: the two cards swiped left and right, with COPY (to the clipboard) and SHARE; the logos above RACE DAY 2 and close to it ("there's a lot of space between my name and where the logos are"); "Start times sent out by" the 23rd instead of "your wave is one of these"; on the entry page the venue and hours under the date, the rower's own iris beside RACE DAY 2, and the waiver link at the bottom; the partner page's line cut to "5,000 meters on one erg, split any way you like"; a refresh keeps the half-filled form (on the site); racers 18 by race day, said as such ("it just said add your birthday. I did add a birthday, but it wasn't right").

Built: all of it, site and app. The iris beside the heading is the site's `/card?style=mark`.

Open: the animation of race day 1 (held: "let's hold off on that until we get the flow going").

## Round 116 · Race day 2, round four, the first ad, and the console (2026-12-10)

Asked, on his iPhone: SHARE on the left and COPY on the right; COPIED said in the button for a couple of seconds and nowhere else ("I don't like text jittering ... I like single screen pages"); no "Post it. Bring somebody."; no waiver on the card page, it goes on the page DONE leads to; three cards, the plain one in the middle and first, the iris on the right, the logos and RACE DAY 2 alone on the left; the cards centred on the phone (they sat right, the second far right); the card reads "MIKIAN OPTED IN" / "MIKIAN & JACOB OPTED IN", then SINGLES or DOUBLES; no "Hyrox style"; the birthday picked on a calendar, not typed; the two names on the doubles confirm page; an ad for race day 2 in the home feed, "the very top, and then ... every 5 or every 10". And: the Race day console under Developer crashed every time; a sign-up's push should open it.

Built: all of it, site and app. The birthday is the app's month, day and year wheels (`BirthdaySheet` in `pickers.tsx`), under a line in the sign-up's own look. The ad (`RaceDayAd`) is black, the sign-up's look, over the first row and again every 8 rows while the rower is not in; once in, the top one reads YOU'RE IN and opens their entry. Two names too long for one line go on two ("MIKIAN & JACOB" / "OPTED IN"). The crash: the phone kept the console's answer from December 9, from before the no-wave lists, and drew it first; the console now reads every list with a default and is wrapped so a fault shows on the page, not as a closed app. A race day push opens the console.

Open: whether the ad's cadence of 8 is right.

## Round 117 · Before the freeze: search's race day, the sign-up, a graph to scrub (2026-12-11)

Asked, the day Apple approved 1.0: the search page gets the race day callout the home feed has, with the places left; the first touch's empty top gets the logo and the meters rowed; on the sign-up, birthday and board (gender) are needed, Instagram, height and weight are not, and height and weight sit side by side; the profile's all-time meters graph can be scrubbed for the meters and the date at any point. Then a code freeze: no new features before 1.1.

Built: `RaceDayAd` heads the search page (`Explore.tsx`) and, while sign-up is open, shows Singles and Doubles with "N of 20 left" (on the home feed too). The About-you screen (`Details` in `Intro.tsx`) draws the splash's mark and count in the room over the fields; DONE waits for the board and the birthday; height and weight share a row. `MetersClimb` takes a finger: a rule at the day, the meters to it and its date (with the year on all time) over it; a sideways drag holds the graph, an up-and-down one scrolls the page.

Open: whether the sign-in page wants the count under its mark too.

## Round 118 · Race day for everyone, signed in or not (2026-12-11)

Asked, the evening the race day 2 video goes out: people not logged in still see the race day prompts, and only OPT IN (or log in) asks them to sign in; the app opens on the profile, the page they sign in on; a race day 2 banner at the top of the profile that they can close for good (the feed's ad is not closable; they scroll past it); the site's race day link starts with "download the app (iPhone only for now) or sign up online"; the app's Google sign-in page stripped to what signing in needs, in the app's look.

Built: OPT IN signed out opens a "Sign in to opt in" page inside the sign-up (`RaceDay.tsx`, step `signin`, the app's own `SignIn` on a white card); once signed in, the race is read again as theirs and the form opens on the kind they picked (or their entry, if they already hold it). The app's first tab is the profile (`App.tsx`). `RaceDayBanner` sits at the top of their own profile, and over the sign-in when signed out: RACE DAY 2, the date and the places left, OPT IN; the × keeps it closed on that phone (`row.raceday2.banner.closed`); not shown once they are in or while sign-up is closed. On the site, `/raceday2` opens on SIGN UP IN THE APP (the App Store) or SIGN UP ONLINE for a visitor with no entry (`RaceFlow.tsx` `Gate`). `/app-sign-in` was already the ROW lockup, the meters and one Google button with no links; it is now white, as the app is.

Open: the "who's racing" board (singles, doubles, places left) from the ad's top right; its shareables (places left, the 60 places as boxes filling, a roster).

## Round 119 · Who's racing (2026-12-11)
Asked: "a page where everyone can see who's signed up for Race Day 2 (singles, doubles, spots left), reachable from the Race Day ad and the Race Day page in the search highlights, in the app and on the site. Put a link to the shareables (spots left, the 60 slots as filling dots, the roster) on that board."

Built: one public read, `GET /api/row100k/raceday2/board` (open to everyone, signed in or not; names are the first name and the last initial, `raceday2Data.ts` `publicName`), and its three cards as PNGs, `.../board/card?style=left|seats|roster` (`renderRace2BoardCard`: places left; the sixty seats as boxes filling, twenty singles and twenty doubles pairs; the roster). On the site, `/raceday2/racers`, linked from the gate, the race page and the entry page. In the app, `RaceBoard` in `RaceDay.tsx`, in the sign-up's black: the places left of each kind, the seats, the two lists, SHAREABLES (the three cards swiped, SHARE and COPY, as the entry's are) and OPT IN for someone not in yet. It opens from WHO'S RACING at the top right of the feed's ad and beside the button on search's race day page. Signed with ROW, no address on the cards.

## Round 12-14 · The row and right after it

Read on the 12-14 PDF (the ten drawn row readings, the after-row page, the log form). Everything new is in ROW Dev only (`devFor`).

**The row reading.** Owner: "overall, the sentences that we built here are pretty good. I think we can go. Are they in the dev app? ... I don't see them in the dev app. So let's put them in the dev app." Two sentences under Time · Distance · Average split at the top of a row's analytics, above the charts (`Review.tsx`), worked out on the phone from the recording by `erg/reading.ts` `readingOf`: against the rower's last ten rows and their rows at the same distance, it picks what stands out most of a best (or the month's fastest), a fade, a late push, steadiness, longer or shorter strokes, a rushed slide, heart-rate drift (only with a strap), force fading, a shorter quicker row, or a short easy row that says the week instead. A number in every sentence, a meter mark where something changed, no praise and no advice; a row logged by hand has no recording and gets none. It is on the rower's own rows and on anyone's they open (their `history` and usual stroke from the row route), never on the feed card. `scripts/reading-check.ts` (`npx tsx scripts/reading-check.ts`) rows ten made-up recordings (`erg/synthRow.ts`), one shaped like each approved example, through the real analysis and checks each comes out as its kind with the rules kept.

**Rower type, the last chart.** Owner: "rower type can go close to the bottom here ... if it's not super interesting that it's 41, it's like an even split. So let's just move this rower type down below work per stroke. Let's have it be the last chart there." The quadrant now follows Work per stroke, just before the splits table. (For everyone: it is a move, not a feature.)

**The board move, not a figure.** Owner: "1 bar, the total writes, places jumped. Well, we don't want to say 3 places ... I don't want to say +3 or ... 3 places like that in that big thing, but I instead want to indicate it probably on the table, right? Like I want to see on the table that it goes up. Ideally, we literally see my bar like moving up the table." The big "▲ 3 places" and the "Passed 3" in the board's head are gone. The rower's own line wears a blue edge and starts its climb once the month's bar has filled (1.8 s), easing in and out over a third of a second or more for each line it passes; the place in the head says where the row found them until the line lands, then the new place. The one bar stays. (For everyone, like the bar: the after-row page is not behind a gate.)

**Log by hand.** Owner: "when I click log by hand, the meters label is covering the placeholder text 5,000 there." The word over each box (Meters, Time) has a line of its own and the box a fixed height for the 28-point figure, so iOS no longer draws the placeholder up into the word. The caption and the date row were checked and have no such fault.

**Replay the end of a row.** Owner: "I also need a way in the dev to simulate the end of a row ... I just finished my 5K. What do the screens look like at the end? I need that utility in the dev environment ... This is supposed to be this dopamine loop, and I need to be able to play through that dopamine loop a lot." Settings › Developer › END OF A ROW, under Replay first touch: A usual 5K, A new 5K best, Passes three, First row ever. Each makes a finished 5K on the phone (`erg/replay.ts`: a recording, the rows behind it, a board around the rower) and opens the page a logged row lands on as a demo row, so the count-up, the one bar, the board climb and the reading all run as after a real row. Nothing is sent and nothing is kept; Done goes back to the menu, ready to press again.

Open: whether the reading leaves ROW Dev on Saturday with the rest; whether Passes three should use the real board (it is made up, so the climb always has three to pass).

## Round 12-14 · Races: workouts to the PM5, every stroke, watching a racer

Asked, reading the 12-13 review: remote racing goes live for race day 2 within about two weeks.

**The workout picker** ("when we say just row, let's give them the option of like free row ... Or we can do 5K, 10K, 1 hour, 30 minutes ... set time, set distance, and then custom time, custom distance ... preset on whatever you put it at last time ... what if I wanted to row for 15 minutes and 30 seconds? ... 30 on, 30 off ... can we set that up in the app that you can just send it to the erg"). What are you rowing? now carries FREE · DISTANCE · TIME · INTERVALS (`screens/WorkoutPicker.tsx`): each opens on the last one picked on that phone, else 5,000 m, 20:00, 30 s on / 30 s off × 8; three quick picks and a box (meters, m:ss); intervals by time or meters, on / off / rounds, rounds left empty for open. ROW writes it to the PM5 (`erg/workout.ts` sendWorkout → `pm5/csafe.ts`), then the monitor screen. The frames are Concept2's own CSAFE examples (PM CSAFE Communication Definition rev 0.25) rebuilt byte for byte: just row, fixed distance, fixed time, fixed time and distance intervals; a set number of rounds goes as variable intervals (fixed intervals on a PM5 never end), several frames when it passes the 120-byte frame. UNTRIED ON A REAL PM5. A monitor that refuses says so and offers ROW ANYWAY. In ROW Dev, admin.

**What was rowed, on every row** ("we should be able to keep track of whether these meters came from a just rowing session ... a 5K piece or a 20-minute piece or ... 30-second on, 30-second off intervals. We don't have to necessarily display any of that right now, but we should be able to ID it"). Each recording carries `piece` ("free", "dist:5000", "time:930", "int:t30r30x8", "cal:100", "var") and `pieceFrom` (app or monitor): the picker's when the monitor is on it, else read off the PM5's own workout type, so a piece set by hand is named too. The site keeps it as `RowTelemetry.workout` (new nullable column); older rows are read off the saved workout type. Nothing shows it yet.

**Every stroke** ("can we do it more than every 100 meters? ... Can we not just have every packet? ... at least every pole"; "we're sending force curve. Come on ... How much bigger? Can we just send it all?"). The 100 m trail is gone; the racing phone keeps a stroke log (`erg/trail.ts`: meters, time, pace, rate, watts, heart, stroke length, drive and recovery times, peak force, the whole force curve) and sends what the race does not have yet, as each stroke ends, no more than a line a second. The site keeps strokes apart from the wave's line (Redis list a boat and piece, else the new `RowRaceStroke` table), so the snapshot everyone reads each second stays small; a watcher asks only for strokes after the last one held. Measured off the simulator through the app's reader: 146 bytes a stroke (49 without the curve), 83 KB a 5K, 2.5 MB a 30-rower race, ~83 MB a 1,000-boat wave, gone after three hours. Every packet adds nothing a chart can draw: the stroke is what the monitor counts in.

**Watching a racer** ("we should see who they're racing by ... the closest person that they're in front of and the closest person that they're behind ... the expected time they're going to finish ... relative to my personal best ... my current speed ... I want someone to look at the screen and be rooting for this person ... seeing them go fast and seeing them pass other people"; "if we don't get heart rate data, let's not show that heart rate thing"). The racer's page leads with FINISH ON and against their best at the distance (green under it), then pace, rate, and heart only with a strap; the nearest boat ahead and behind, meters and seconds; PASSED and the name, big, for four seconds with a tap on the phone; charts from every stroke (force curve, pace, rate, watts, stroke length, drive and recovery, peak force, heart with a strap). On the list a boat that moves up wears ▲ UP for four seconds. A race's line carries the rower's best at its distance (`bestAt`).

**The race head** ("this initial race screen isn't bad ... before it starts. We probably would want to show something different when the race actually starts ... what's the most important while the race is going"). Before the gun, as it was. During: the race clock, the leader and their meters to go, and the rower's own place, meters to go and finish. After: the winner and the time, and the rower's place.

**No I'm racing button** ("We don't need the I'm ready button"). In the race with the PM5 on is racing.

**The director's Set all** opens the picker on Distance (a race is a distance) at the race's meters; the pick goes the same way the chips did.

Open: the CSAFE writes on a real PM5 (variable intervals over several frames especially); whether a force curve can arrive after the next stroke's count on a real monitor (it would land one stroke late); Upstash commands per race (about three a line: ~54K for 30 rowers over a 5K).

## Round 12-14 · The race director (2026-12-14)

All of it in ROW Dev (`devFor`), the site's half behind `LOBBIES_LIVE=false` (admin-only in production).

- **Start a race.** Owner: "for the distance, we probably want more like an autofill ... but then letting us input something there ... with just like a text box"; "Maybe we just do public, private, and private you have a code, and public is just public ... you can either say, hey, here's the code, or you can like text them a link to click on." The sheet (`Lobbies.tsx` `OpenSheet`): the time, the distance as a box filled with 5000 and 1K 2K 5K 6K 10K under it to fill it (any 100 m to 50 km is taken), the name filled in, PUBLIC / PRIVATE. Started, it turns into the race's code, big, and SHARE LINK (the phone's share sheet).
- **Codes.** Owner: "it was only numbers ... that's totally fine ... but ... I saw one of the codes that was numbers and letters." The letters were only in the 12-13 proposal's drawing ("4F7K"). Now one maker, `raceScreen.ts raceCode`, used by the app's lists, the race screen, the TV board, the overlay and the follow page: digits only, as the code keypad takes them. A new race gets four random digits no race on the water holds (`lobbies.ts newCode`; was its row number, so the next race's code was the last plus one); a race from before keeps its number as its code. `byCode` opens either.
- **Assigned is credited.** Owner: "the easiest way is for me just to assign them, and then after the fact, users can say that this wasn't them. By default, we say that it was ... I still want them to get those meters." Putting a rower on an erg puts them in the race (`lobbies.ts creditIn`, a push the first time); their card says ERG N, and no CONNECT MY ERG (owner: "If you've been assigned to a rower, then you shouldn't get the opportunity to connect to a rower"); the race screen hides its PM5 box for them. THIS WASN'T ME takes them out, off every erg, the meters with them, and only then shows one line, "You're out of that race. WHO CAN ADD ME" (owner: "only if they ever click like this isn't me, then we can say cool, you've been removed ... You can control who can add you to races on the settings page"); the switch moved off the foot of Races to Settings › Privacy.
- **Every PM5 we connect to** (owner: "We need to keep track of rowers that we are connected to"): its name goes to `api/row100k/app/ergs` once a connection, from the rower's own erg (`useErg.ts`) and the director's ergs on one phone (`roomErgs.ts`), kept in `RowErgSeen`.
- **Heats, one room, one code.** Owner: "race day is multiple races ... back to back to back ... this race lobby ... could reset ... the viewers of the race are always just viewing whatever the current live status is ... ideally we assign them to rowers before, and then we're able to just like load up that like config sheet ... we'll need the ability to change who's on which rower on race day." ERGS (the director's card, and the race screen) is the config sheet: HEAT 1 · HEAT 2 · +, erg 1 to 10 and who is on it (the race's rowers first, anyone on ROW by name or number), SWAP trades two ergs, LOAD HEAT N puts that heat on the water with its gun three minutes off and its rowers on this phone's ergs (`roomErgs.ts loadHeat`); for the heat on, GUN IN 30 S / GUN IN 2 MIN. Each heat is its own race in the live store (`lobbies.ts heatKey`), so the code, the follow link and the TV board stay the same and always show the heat on; a heat's results stay (HEAT N on the race screen opens the earlier heats' boards). Tables `RowLobbyHeat`, `RowLobbySeat`, columns `RowLobby.code`, `RowLobby.heat`.
- **Share.** Owner: "really one share option, which is give your friend this link that they can follow along the race with ... Then there's the 2 links ... if you're going to be displaying this on like a computer ... And then there's the stream overlay link"; "definitely in the settings menu for sure for the race director, and all the race directors can have this." SHARE (everyone, the race screen and each card) sends `www.rowtember.com/race/CODE`, a new page (`src/app/row100k/race/[code]`, dev-gated): the race on a phone, the heat on, OPEN IN ROW and GET ROW. The director's SETTINGS holds the TV link, the stream overlay link and the follow link, each COPY and OPEN.
- **Less text on the director's front.** Owner: "I think there's too much text." The director's card is OPEN, ERGS, ADD ROWERS, SHARE; its meta one line (time · distance · private · code). On the race screen the director's box is "Director" and SET ALL (left for wt-race's workout picker); the paragraph and the two link chips are gone (to SETTINGS).
- **Simulations** (Settings › Developer › Simulations). Owner: "I need sample races to be live ... I want to see that there's a person just rowing live and what that would look like if I clicked on them ... a lobby that someone's opens ... someone to click on race day as it's going." Three switches, each a made-up one shown where a real one is, to an admin alone, with no rower behind it (`src/app/row100k/devSims.ts`): Sam Sim on a 5K first on the feed's ROWING NOW, tapped the LIVE watch screen; a public race by "Sim director" four minutes off, filling as its field connects, under Races › Open now; race day 2's wave 2 eight minutes in, LIVE NOW on the race day page, each boat tapped for its charts.
- **Ergs** (Settings › Developer › Ergs). Owner: "a list of rowers that we have data from, like how many rowers have we connected to." The count, then each PM5 by name: rows, meters, last seen, who rowed on it, from the recordings kept and the connections said.

Open: the app does not yet open `rowtember://race/CODE` (the follow page's OPEN IN ROW) to the race; a guest with no ROW account cannot be put on an erg; the events tab's race day card does not say LIVE while a wave is on.

## Round 12-14 · The events tab and the room's TV

Asked, on the 12-13 PDF: "I don't like labeling the 100K here. I like just calling it with the number. The like 1026, 1126, 0926 ... And I don't like labeling 1st of 26 on this page. I also don't like saying like 100K done"; "when we click into an event, then we have like a little arrow that goes to the left on the center item where it says like M2D. Let's remove that"; on race day 2, "there's ... a bounce ... up at the top where it connects with the header, there's some white lines that appear"; "We don't need to have the buttons that say opt-in or spectate on this page. We just need them to have the info for what's happening, and then they can click into it and have those options to join it ... there isn't really an option to spectate. You just start by looking at it ... the only action that I need to have is if I'm going to be joining the event"; "There's too many buttons here ... because this is going to be a list."

Built (`screens/Events.tsx`, `screens/EventRace.tsx`, App.tsx): a month is its number on the card, in the past list and in the title ("1226"); race day 1 in the past list carries the rower's time and no place; no "100K done". No arrow by the title (the title, the tab and a swipe still go back). While a white-on-black page is open (race day 1, race day 2, a race) the whole ground under the head is black: the app's, the tab's, the pop's and the head's, so a bounce or a half-tucked head shows black. The races rowers start are on the tab as info only: when (LIVE · 4 MIN IN, IN 12 MIN, TODAY · 6:06 PM), the name, the distance, how many are in and whether you are; a press opens the race, which is the watching: the clock to the gun or the race clock, the field (their best 5K before the gun, the water and the gaps while it is rowed, the times once home), read every two seconds while the race is near. One button: OPT IN, or once in, RACE (the race screen).

Asked: "I think we need more layouts here ... What else might live here on this page? ... Maybe on this page could also live current races that are about to happen, right? Like, say there's a race that's going to happen in 30 minutes." Four, picked under Settings › Developer › Events layout (kept on the phone): 1 CARDS (the default: this month, M2D, race day 2, then the races); 2 SOON (a strip of what is live and what starts in the next half hour, the minutes big, then the month and M2D as lines, race day 2, and later races); 3 UP NEXT (the live race, or the next, as one big black block, then everything by when it happens or ends); 4 TIMELINE (one line down the page: now, the minutes to each race, the day M2D ends, the day the month ends, race day 2). In development, as the tab is.

Asked, of the TV: "I liked the initial pass we had at the TV screen on last race day. So let's start with that mock-up first, and then let's adjust it to our current style ... give me 5 different takes ... Focus on one view for the TV screen in the main room." `/raceday2/live?look=1..6` (and `?race=…&key=…&look=N` for any race; `Looks.tsx`), each one view, nothing under about 2.4% of the screen's height: 1 TOWER (race day 1's timing tower, erg/RaceBoardTv.tsx look B, in today's black and white: place, name, metres, the pace, the expected finish as the big number and the order, the leader's row lit); 2 WATER (ten lanes the width of the screen, each boat carrying its rower); 3 LEADER (the leader's name as the picture, the chaser under it, the field down the right); 4 GAPS (each boat set behind the leader by its seconds); 5 GRID (a tile an erg); 6 COURSE (the whole distance as one line, every boat a mark on it, the standings under it). No look, the board as it was. Gated as the board is.

Open: which layout; which TV look; whether the race page's RACE should ask for the erg itself rather than open the race screen.

## Round 12-15 · New bests

Asked (12-15): "I like the ending screens, like whenever we're done with a row ... we need to call out Bests a little more. It needs to be a little more obvious. It needs to feel cool when you get a new best pace, right? Or it just needs to be noted a little better. Right now, I think it's like in the analytics, like text, but instead, like we should have an indicator, that you rode your fastest pace or things like that." In ROW Dev only (`devFor`).

**A stamp, not a sentence.** When a row just logged sets a best, a NEW BEST box lands at the head of the page it lands on, right under the row's own line (+meters, time, split) and above the month bar (`screens/NewBest.tsx`, placed by `Logged` in `RowPage.tsx`). The blue NEW BEST chip and what it is (5K); the time, big; under it the gain in ink and what it beat ("7.0 s faster  was 19:29.7"). Any other best the same row set is one line under a rule in the same box (METERS IN A WEEK 20,000 m +5,000 m). It arrives 0.7 s after the page, a little large and tilted, and settles like a stamp; the blue rule along its top draws across; on a phone, one success tap. No praise, no exclamation marks. No best, nothing drawn.

**Read off the highlights, nothing new.** The bests are the highlights the analytics already draw as charts (`erg/highlights.ts` `highlightFacts`), kept only where they are the best of all the rower's rows ("yet"): fastest at this distance, most meters in a week, longest row (`bestsOf`). A row's fastest 500 or its watts are not kept for the rows behind it, so they have nothing to be measured against and are not called; that would need the site to send them in `history`.

**Replays.** Settings › Developer › END OF A ROW: A new 5K best (one best) and, new, Two new bests (a 10K nine seconds under the best 10K, and the biggest week). A usual 5K, Passes three and First row ever show no stamp.

Open: whether the stamp should also show when the row is opened later from the feed (now only right after logging); whether the fastest 500 and most watts should become bests (the site would send them per row).

## Round 12-15 · Watching one rower

Asked, of Settings › Developer › Simulations › A rower live: "I like the live rower view. I think that's probably ready to go live. But I would also like to see like graphs being drawn live ... this view can be reused for just anyone that is viewing someone who's rowing. Like we don't have to design like a new UI every time ... I think this first one is great ... except I need like an expected finish time as well ... maybe it should say like 5K, 10K intervals, free row ... it doesn't have to be big ... I need some graphs. I need a little bit more of this heartbeats type of deal."

**One screen** (`live/OneRower.tsx`). Every place a viewer watches one person row draws it: the rower off the feed's ROWING NOW (`screens/Watch.tsx`, which the sim opens) and the racer tapped in a race (`RaceLive.tsx` RacerSheet). Same figures, same graphs; only what sits around them differs (the game's place on the one; the finish against their best and the boats either side on the other). The race sheet stays white on black, the watch screen ink on white.

**The piece, small** ("it doesn't have to be big"): a boxed tag beside METERS: 5K, 10K, 2K, 5,500 M, 30 MIN, 15:30, 8 × 500 M, 8 × 30 S, 100 CAL, FREE ROW. Read off the recording's id (`erg/workout.ts` pieceKey), which the beat now carries (`Live.piece` in `erg/model.ts`, `view.piece` on `live/beat`); a phone before 12-15 sends only the monitor's distance or time, which stand in. A race's piece is its distance.

**Expected finish** ("if we know what they're doing, then we can estimate when they're going to finish"): under the bar, beside what is left, FINISH ≈ 18:24 for a distance (the clock now, plus the meters left at their average pace so far), METERS ≈ 5,212 for a time. None for a free row, intervals (the rests are not in the pace), the first 50 m or 10 s, or a finished piece. In a race the sheet keeps the board's own projection (the pace now), so the finish agrees with the order and with "vs best".

**The graphs** ("graphs being drawn live ... heartbeats"): under the figures, split (faster up), watts and rate, and heart only with a strap; each a smoothed line with a faint fill, its figure now at the right, the newest point at the line's end in the accent with a ring that blips each time a point lands. The last three minutes run across like a heart monitor (filling from the left until there are three); once a row passes three minutes, 3 MIN · ALL switches to the whole piece. Then the force curve, the latest in the accent over the five before it, fainter the older. The race sheet keeps stroke length, drive · recovery and peak force over the race under them.

**No new reads** (the 12-14 cost work): the graphs are drawn from what each screen already reads, kept on the phone as it comes. The watch screen: the line it reads every two seconds (a point a read; kept for the app's life per rower, so looking away and back keeps them; a viewer who opens mid-row sees from when they opened). The race sheet: every stroke it already pulls every five seconds; a phone before 12-14 its 100 m trail; none, the figures as read. The force curve on the watch screen rides on the beat the rower's phone already sends every two seconds (32 points at most, about a hundred bytes; `view.curve`).

**The sim** drives all of it: Sam Sim rows a 5K (`dist:5000`), so the tag says 5K and FINISH ≈ shows, with a made-up force curve each stroke, peak moving with the watts.

In ROW Dev (`devFor`): the store app's watch screen is as it was (no tag, no finish, no graphs) until the owner says it goes live. The race sheet was already ROW Dev's.

Open: whether the watch screen goes live (owner: "probably ready to go live") — one line, `plain={!dev}` and `dev ? <Graphs …>` in Watch.tsx; whether the finish should lean on the pace now rather than the average (the race sheet does, the watch screen does not); a real PM5's force curve on the watch screen is untried (the sim's is made up).

## Round 12-15 · End of a row goes live

Owner (12-15, by voice): "end of a row screen, climbs plus replaces, log by handle covers the box, work per stroke, hide stray outlier. Yeah, I think all these three can go live on the post row screen." And: "Any changes that I say here about a specific feature can just get made and then sent to prod." So this round is for the store app: the NEW BEST stamp and the row's reading leave ROW Dev, and log by hand is the new page for everyone. The board climb, the log form's label fix, work per stroke and the stray-dot fix were already for everyone. The "Replay the end of a row" buttons (Settings › Developer › END OF A ROW) stay in ROW Dev.

**NEW BEST, quiet.** "I don't like the banging in on the animation of the new best. I don't like that. I do like the call out of new best though ... we should keep it there." The stamp (`screens/NewBest.tsx`) no longer lands large and tilted, and the phone no longer taps: it is on the page with everything else. The blue rule along its top ("For some reason, the blue bar at the top stops like 90% or 95% of the way there on this card") is now a plain bar inside the box's border, the whole width, not a width drawn out to 100%.

**A best opens its list.** "If I click on the new best 5K, it should take me to my list of 5Ks rowed, right? Like that records page." The stamp, and each line under it, is a press that opens the rower's BESTS page (`Profile.tsx` BestsScreen, the one the profile's bests open) at that best: Fastest 5k, Fastest 10k, Longest row or Biggest day. A small › beside each says so. (`RowPage.tsx` onBest; App.tsx pushes `bests`.)

**Only the bests the records page keeps.** "New best meters in a week. We're not tracking meters in a week. Like, we don't have a leaderboard for that. So let's keep it with just biggest day, longest row, 5K, 10K." `erg/highlights.ts` bestsOf now reads those four, the way the bests page reads them, so the stamp and the list it opens agree: a 5K or 10K within 50 m of the distance, by pace, against every one before; the longest row; the biggest day (this row's day with every row on it, against every day before). Longest and biggest day need three rows before, so a new rower's first rows are not all bests; a day of one row that is also the longest row says it once, as the longest. Meters in a week, and a fastest 2K, 1K or half, are no longer called (the week's chart in the analytics is unchanged). The Two new bests replay is now a 10K best and, with a 5K that morning, the biggest day.

**The reading, a TELEMETRY box.** "should be a little more like telemetry ID'd. Like the product ultimately is to sell telemetry ... in textbooks, how there's little boxes that are different colored and called out for specific things ... let's just make sure that this section gets its own, becomes more of a section and less of just text that's flat on the page ... the most that it would be is putting that logo and name telemetry there, kind of like how we have it on the home page." The two sentences under Time · Distance · Average split sit in a grey panel with an ink rule down its left and the TELEMETRY mark at its head, the same mark a row wears in the feed (`ui.tsx` TelemetryMark). The box is its own piece (`src/TelemetryBox.tsx`) for the next screens that say something only the recording can. No upsell in it. For everyone on any row whose recording the phone has: the rower's own rows (and an admin's view of anyone's), as before; a row logged by hand has no recording and no box.

**Log by hand is the page after a real row.** "the log by hand screen should look very similar to the post row screen. Like these UIs should look pretty much identical ... The one that we get post or real row just looks a little better than the one that's currently on the log by hand." LOG BY HAND now opens EDIT ROW, headed LOG ROW with LOG in the blue pill (`EditRow.tsx` byHand; `RowScreen.tsx` form "manual"): the two photos first in their dashed places, the description box, METERS and TIME side by side in the big figures (the time typed as digits on the number pad, 1940 is 19:40, as the old form took it), the title filled in as the site would name it (December #10), and DATE ROWED with the same calendar. LOG sends it as the old form did (`upload.ts` logRow: the same-row-twice question first, the bar across the top as it goes, kept on the phone with no signal) and lands on the same page a row off the monitor lands on. No TELEMETRY mark: nothing was recorded. The old form stays for a piece off the monitor that has not logged itself, and for a demo row.

Checked on the web build against the local sandbox: the stamp, the press to the bests page, the reading box, the log-by-hand page empty and filled, the calendar. Not checked: LOG all the way through (the local sandbox has no photo storage, so it stops at "Photo storage isn't configured on this server", as the old form would there), and a phone's keyboard over the time field.

Open: whether the stamp should also show when the row is opened later from the feed (still only right after logging).

## Round 12-15 · Events tab goes live

Asked (12-15): "Events tab. Yeah, let's make sure those pushes go to store app"; "on the events page, let's go with the first one. The cards for now. I don't think I really like it, but it's going to be the best option so far"; "Opt-in, spectate buttons are gone, and the white lines and bounce are fixed. So I don't think the bounce isn't fixed. Though this it still bounces a little bit, and we get the white lines. So that's still happening"; "Race day console shows an entries note to admins only. Yeah, definitely only show it to admin only"; "Profile shows a dash instead of X. Yep."

**On the store app.** The middle tab is the events tab for every rower (App.tsx: the `devFor` gate is gone, its bar label reads Events). OPT IN at the top; the month on the water (1226), Meters to dollars and race day 2 as cards; PAST EVENTS (the other months, race day 1). What the tab was before, M2D and a month's board under the title's menu, is a card here: the month card opens the board, the M2D card opens M2D with its FAQ, an old month is under PAST EVENTS. An M2D push, search's M2D line, a PASSED push and the notifications' board line open the card they mean. The title's month menu, the admin's look flip on the board and the M2D/100K switch went with the old tab.

**Still the dev app's (`devFor`).** The races rowers start (lobbies: the RACES list and a race's page) are drawn for the owner in ROW Dev alone, and no other phone asks the site for them. Race day 2's remote entry, the race screen buttons in the console and Simulations are untouched and stay gated. Race day 2's own page (RaceDayEvent.tsx) is as it was; on a store phone its THE NIGHT list is empty, because the site closes the waves read to anybody but an admin until remote opens.

**Cards, only.** Soon, Up next and Timeline (12-14) were tried and dropped, with the picker under Settings › Developer (git has them).

**The bounce.** The list told the head to tuck at 40 points down on every scroll event: on a list a little taller than the screen the head went, the page grew by its 54 points, the scroll was pulled back under 40 and the head came back, over and over. The list and PAST now tell it as every page does (ui.tsx `useScrollDir`: 80 points down, held near the end). An event opened or closed brings the head back.

**The white lines.** An event popped open as the whole page sprung from 94% past 100% and back while it faded in: at its edges, and under the head that had already gone black, the white list underneath showed as lines, and the overshoot was the bounce. Now the page's ground covers the list whole and at once (black for race day, the head's colour from the first frame), its ground runs on under the home line as a pushed page's does, and only what is on it grows in from 98% and stops without going past. Checked at 2x and 3x on the web build: no light pixel at the edges or at the head's foot. The bell on the black head is white (it was ink on black).

**Admins only, confirmed.** The entry's note (e1f1089c) is in the race day console, which is Settings › Race day, drawn for an admin alone and read from `raceday2/admin`, which answers nobody else. The profile's Board line shows a dash for X (Social.tsx), as asked on 12-14.

## Round 12-15 · One race day page

Asked (12-15): "there's 2 different race days viewing screens ... one that I can access when I click the events page and then the event. And there's another that I access by clicking see your entry. And these 2 should be the same page. Also, one of them doesn't have the iris and the other does. We want to show the iris. Also, the iris just kind of like pops in ... we should make sure that loads on time"; "I think I like that the events version of this a little more ... there's not a change or opt out button on this events ... let's try and have one single screen for viewing the entry. This is like the home page for viewing the entry of race day. And on here, we want to include the race from anywhere at a certain time, but we don't want that to go live yet"; and "when I click see my entry, I just get singles and doubles, no call for the race day" (the remote option gone from the home card's door in ROW Dev).

**One page** (`screens/RaceDayEvent.tsx`, the events version as the base). Top down: the date; RACE DAY 2 with the rower's iris on the right; the venue, hours and meters on one line; WATCH THE RACE while a wave is on the water (and the stream, once set); THE NIGHT, the four waves with done, live, the days to the next, or YOURS on the rower's own wave; YOUR ENTRY, each entry as a card with SHARE, CHANGE and OPT OUT (a second press, YES, OPT OUT), and OPT IN TO the other kind with the places left; not in yet, singles or doubles and OPT IN in its place; RACE FROM ANYWHERE (the remote sign-up, with their waves under it once in); then the gym's waiver and SEE WHO'S RACING, as the old entry page had them. Black and white; blue only on the arrow that opens the remote sign-up and on LIVE.

**Both doors open it.** The events tab's race day 2 card draws it in place; the feed ad's SEE YOUR ENTRY opens it over the screen with × at the top left (`RaceDayPageModal`). The ad's OPT IN with a kind picked still goes straight to that kind's form. CHANGE, SHARE, a new opt-in and its sign-in open the sign-up on that step (`RaceDaySignup` `edit` / `share` / `start` with `fromPage`), and anything that would have gone back to the sign-up's own first page closes it back to this one.

**The iris on time.** It was fetched when the page drew, so it came in after. Now it is fetched once per kind and name and kept for the app's life (`loadIris` in `RaceDay.tsx`), started by `useRaceDay` as soon as the race is read (the feed's ad, the events tab), so the page finds it ready on its first frame. Someone not in gets the plain iris the site draws with no name.

**Gate.** ROW Dev only (`devFor`). The events tab is already ROW Dev's; the ad's door is one line in `RaceDayAd` (`onePage`). The store app's SEE YOUR ENTRY still opens the sign-up's own entry page, and Race from anywhere stays out of it.

Open: whether the search page's race day, the profile banner and Settings' Race day 2 should open this page too (they still open the sign-up); whether the plain iris is right for someone not yet in.

## Round 12-15 · Live races and sims

The owner's order (12-15): "get live working, then get race lobbies working, like the live races working. Like I'm setting up a race in 5 minutes, you can join me." All of it in ROW Dev (`devFor`); the site's half behind `LOBBIES_LIVE=false` as before.

**A repeating race** ("I'm going to be rowing a 10K every hour on the hour for 5 hours. And I want people to be able to join me every hour on the hour ... do we set up 5 races beforehand? I feel like that's a little confusing ... We need to make it simple"). Start a race › REPEAT: ONCE or EVERY HOUR, then 2× 3× 4× 5× 6× 8× and the hours it makes (10:30 AM · 11:30 AM · …). One press makes that many races, an hour apart, all under ONE code (`lobbies.ts` series: same director, same code; no new column). Picked over one race with repeats because a rower opts in to the hour they row and nothing carries over: each hour is its own race with its own field, results and live store, as any race is. Shown as one everywhere: the lists keep only the hour on now or next (the next takes over 15 minutes before its gun, `seriesNow`), the meta says "2 of 5 · hourly", the code and the follow link open the hour on now, and the TV board and the overlay of any hour show the hour on now (`seriesNowOf`). The director's CANCEL THE REST takes the hours still to come.

**Where rowers find it: + › Races, NEXT UP** ("go to this main page, click on this, and then ... the top item is going to be the race you need to click on"). The Races page (under the plus, the ROW TOGETHER card on the connect page) now opens on one white card: LIVE or NEXT · IN 35 MIN, how many are in, the name, the meta, and one button: JOIN (not in), RACE (in), OPEN (theirs). It is the live race first, else the soonest; it is not repeated in the lists under it. The events tab lists the same races (same list from the site, series already collapsed) but keeps its own card.

**Joining connects the PM5 there** ("You click on it, and then you need to be prompted if you don't have a rower connected already ... So if our rower is connected, then rock on. We can indicate that, but otherwise, when we go to join one of these races, we can connect our rower"). JOIN puts them in and opens the race. Its PM5 box (`RaceLive.tsx` Pm5Box) is CONNECT YOUR PM5; pressed, the monitors found are listed right there to tap ("Press Connect on the PM5." while none), then CONNECTING, then the monitor's name with a dot and the race's distance: green and the meters when the PM5 is set to it, else red and SET IT TO 10,000 M, which writes the distance to the PM5 (the 12-14 CSAFE write, untried on a real PM5). In the race with the PM5 on is racing, as before. "Connect my erg" on the cards is gone: RACE opens the race, which connects. The app's erg state reaches the race through `erg/raceDayLive.ts` (found, pick, name).

**The workout picker** (What are you rowing?, `RowScreen.tsx`): shows only once a PM5 is connected from the plus, before the monitor screen. A race joined from NEXT UP does not pass through it: the race connects the PM5 and sets the race's distance itself. From the plus the old way (connect, then RACE under the picker) the picker shows and RACE skips it.

**Sims look like production** ("I don't want to have the simulate button down here ... in the simulations, we should say simulate a race that has 300 racers in it in the middle of it ... And then I can kick that off and go look at that specifically. But I really want to try and keep the UI that I'm looking at really similar to the UI that's going to be seen in production"). The race screen's SIMULATE chips (Waiting, Racing, Finished, 30/300/1000, 10x) are gone, and the race day console's simulated overlay with them (its TV (dev) and Stream overlay (dev) now open the real pages). Settings › Developer › Simulations has a fourth switch first: A RACE, 300 RACERS, MID-RACE — a real public race by "Sim director", 10K, its gun eight minutes back, with OPEN beside the switch. It is NEXT UP under + › Races for the owner (an admin's alone, as the other sims). The site makes its 300 up off its gun (`devSims.ts` simFieldOf, `raceday2Live.ts` simSnapshot) for every reader, so the race screen, a racer's one-rower view, the TV board, the overlay and the follow page are the production screens reading a race. Its boats are all "from home" (no ROOM marks; that is race day's).

**TV, overlay and follow show the sim** ("when I go to settings and then click the TV link, it still says boats come onto the water as the rowers connect ... the stream overlay, probably says the same thing ... when I click the follow link for this race, it cannot be found"). Why: the old sim lived on the phone (its reads asked the site for a made-up field), so the TV and the overlay read the real, empty race; and the follow page was the owner's alone in production while a phone's browser is not signed in, so his own link said not found. Now: the sim is the site's, so every page reads it; Race settings (TV, overlay, follow links) shows to an admin on any race, the sims too; the follow link carries `?key=` while races are in development (`raceScreen.ts` followKey, made from the code), so whoever has the link sees the race; SHARE sends the same link. Race day 2's simulated wave (the switch below it) reaches the TV board and the overlay opened by the overlay's key, and the board with no wave named shows the simulated wave, only while the switch is under two hours old. A race with no room says "300 on the water", not "0 in the room".

**Spectating** ("when I click on a race to spectate, I should be able to see all the people who are racing and their times and stuff like that. But then if I click on them, then I should see that live telemetry view that we're building"). Each line on the water: place, name, and under it the meters, the split now, the average and the finish at the pace now (4,463 M · 1:46 · 1:37 AVG · ON 33:54), then the boat, the gap to the leader at the right; ALL 300 BOATS opens the rest. A line tapped is the one-rower view (`live/OneRower.tsx`, used, not changed here) in the race's sheet.

**Cost.** The made-up races are computed on the site from the gun: no Upstash command is read or written for them (0 a second, whatever the watchers). Each watching phone reads the race every 2 s (about 5 Postgres reads, the field size held 10 s), each TV or follow page every 1–2 s (2–3). A repeating race adds one Postgres read to each TV read. Real races are as 12-14 measured.

Open: a real PM5 through the in-race connect (the web build has no Bluetooth: CONNECT shows the browser's error); whether the follow link's key should stay once races go live (it drops by itself when `LOBBIES_LIVE` is true); whether EVERY HOUR should also offer other gaps (the site takes any, 15 min to a day).

## Round 12-15 · Live telemetry goes live

Asked (12-15): "Let's get live working and live on prod. We can push the ability to see someone rowing live on prod ... There are some changes we obviously want to make to this screen, but the functionality I think is there ... right now I think we have the ability to go live, so we should do that." And, of the brief on going to the store app: "Any changes that I say here about a specific feature can just get made and then sent to prod."

**On the store app.** The watch screen (`screens/Watch.tsx`) no longer asks `devFor`: every rower who taps someone under ROWING NOW sees the piece tag, FINISH ≈ (still from the average pace so far), the graphs and the force curve. The race's racer sheet draws the same `live/OneRower.tsx` and stays ROW Dev's with races. The sim (Settings › Developer › Simulations) stays ROW Dev's.

**LIVE TELEMETRY** ("Can we make this blue live button be like telemetry branded? Or maybe at the top, it's live telemetry ... we want to have that telemetry branding a little bit"): the blue LIVE tag at the head of the watch screen is now the telemetry mark itself (`ui.tsx` TelemetryMark, the white ROW curve on black, the feed's and the row page's), reading LIVE TELEMETRY with a white dot pulsing between the mark and the word; FINISHED, still, when the line stops. Black, because it does nothing when pressed; blue stays on what acts (the bar through the piece, the newest point, THE ROW). The feed's ROWING NOW faces keep their blue ring and LIVE: they are buttons.

**Bigger, scrubbable graphs** ("these graphs deserve to be a little bit bigger. I think they should be scrubbable. I think bigger and scrubbable in general are better"): split 110, watts 90, rate and heart 76, force curve 150 (were 64, 52, 44, 44, 110). A finger rested on any graph and drawn across puts a dotted hairline through all four at the same moment, a dot on each line, the clock of that moment over them, and each graph's figure then in place of its figure now; the finger up, they are live again. A mouse reads at once. Once the hairline is up the touch is the graph's and the page holds still under it; a finger that moves at once still scrolls the page (the charts' own `useTouch`, `charts.tsx`).

**The end screen** ("when my live view finishes, I should see the end screen that they see as well, right? It should go to that end screen"): once the line is no longer live, the watch read (`api/row100k/app/live/watch`) also says `row`, the row the piece was logged as — found by the recording's start beside the line's (the erg route keeps the recording with its row), else a row made since the piece began with its meters. The rower's phone logs a set piece a second or two after the end (`autolog.ts`), so the watcher lands on that row's page (`RowPage`, opened as from the feed) a beat later, once; back on the watch screen, a blue THE ROW opens it again, and the screen reads every fifteen seconds instead of two. A rower who stops without logging stays FINISHED, the last figures standing, until the half hour is up. Additive: an older app never reads `row`.

**The sim shows it all.** Sam Sim now starts fifteen minutes into the 5K (about four from the finish), finishes, rests a minute FINISHED (off ROWING NOW), then rows again; finished, the watch read hands the admin his own newest row as a stand-in, so the hand-off can be seen.

**No new reads.** The graphs are still the lines the screen already reads; the row is looked up only once a line is no longer live, a find kept, a miss asked again ten seconds on at most.

Open: the hand-off lands on the row's page as the feed opens it, not the rower's own after-the-row page (that one is drawn on the rower's phone from the recording and the new bests: a watcher has neither); whether the head's word LIVE should also read LIVE TELEMETRY (left as is, the tag says it); a real PM5's force curve on the watch screen is still untried.

## Round 12-15 · Drag factor

Asked (12-15): "can we have a chart for my drag factor, especially if it changes? If my drag factor stays the same, then that's okay ... We should note what their drag factor is for a given row ... But if it changes, then we should show a graph of that. Like it can be underneath the work per stroke, but above rower type probably. And we probably only need to do that if it changes. We don't want to see just a solid line."

**Where the drag comes from.** Every recording already carries it: the PM5 sends its drag factor on every status tick (0x0031) and the document keeps it on each sample (`samples[].drag`), beside the row's average (`totals.dragFactor`). Nothing new is recorded and nothing in the schema changed.

**Stated, always.** The row's drag factor was already in THE NUMBERS ("Drag factor · the damper", pressable to its sheet), and on the profile's stats (DragLine, the drag factor page). Left as it was.

**The chart, only when it moved** (`erg/dragAlong.ts`, `Review.tsx` DragAlong). Ticks of 0 (before the first stroke) are left out; the rest is a running median and a short mean over it, the first and last 3% cut where the reading settles and where the flywheel spins down. It is drawn when that line spans **3 or more**: a damper nobody touched reads within a point or two of itself and the median holds it there, and one notch of the damper moves it about ten, so three is past the wobble and well under a notch. A steady row gets no card ("We don't want to see just a solid line"). Between Work per stroke and Rower type, in its own box like its neighbours: one ink line by the meter, the row's average dashed, the low and the high at the top right. Never drawn less than ten drag tall, so a three-point move is not a cliff. A finger across it reads the drag at that meter (the hairline and dot of the other charts); a split pressed in the table narrows it to that split, and the card stays.

**In ROW Dev only** (`devFor`).

## Round 12-15 · Profile tab on the stats

Asked (12-15): "if I'm on the user profile, but I'm looking at the stats tab and I click the user profile on the navigation bar again, it should probably go to the gallery."

The second press of the profile tab already moved a count every tab hears (`ui.tsx` ScrollTop: the page to its top). The profile now hears it too (`Profile.tsx`): on your own profile with Stats showing, the page goes to its top and slides to the gallery. On the gallery, or any other sub-tab, it is the top as before. No change to `App.tsx`. In ROW Dev only (`devFor`).

## Round 12-15 · Events tab, second pass

The cards layout went to the store app on 12-15; this pass is ROW Dev's alone (`devFor` in `screens/Events.tsx`), so the store app's tab stays as published.

**M2D.** "Instead of meters to dollars, let's show this as M2D. And let's highlight that 2 with that color, or with that blue color." The card reads M2D, the 2 in the accent blue (`Title`), on the tab and on Past events once it is over.

**Yours out of 100K, everyone's named.** "we don't need to say U 250. We don't need to say like U 80K ... I understand what the difference here is because we're showing like the total versus what you've done. How do we call that out? ... there's nowhere where it says out of 100K." A month's card: the rower's line is 59,174 / 100K over the bar, and the total under it reads EVERYONE · 2,034,298 M (the rowers' count dropped). M2D: the rower's own $2.37 · 59,174 m, then EVERYONE · $581.31. No "You:" anywhere. Past events' months read the same (yours on the right, everyone's under the name).

**Race day 1 white on black.** "on the past events, let's color race day 1 with that white on black instead of the black on white." Its line under Past events is a black band with white type.

**Races first.** "races go above these ones, at least race day 2 for sure ... when race day 2 goes live, I think we want to be able to click it ... this event page shows it as like happening now type of deal, or about to happen ... where we have live in 7 minutes." The order is race day 2, the races rowers start (already ROW Dev's), the month, M2D, then Past events. Race day 2 is on top always, not only while live, as he said "at least race day 2 for sure". Its card says LIVE IN 7 MIN in the hour before the first wave and LIVE from the first wave to the close, in bold blue at the top right; the Sign up line drops while it does. The times are read off the race's own timeline (Las Vegas wall clock, `rd2Clock`), no new read and no site change; the tab already ticks every 30 s in ROW Dev.

Open: whether race day 2 should sit above the month all the time or only once it is near (built: all the time); whether the month card should keep the rowers' count next to everyone's meters.

## Round 12-15 · Race day waves are lobbies

Asked (12-15, by voice): "I know that race day is happening. I open up the app. I can find race day. I can see that ... a wave of singles is starting in 35 minutes. I'm able to opt in. I'm able to join the room. I'm able to race the other people there in the room ... We should treat race day 2, wave 1 singles as its own race lobby, right? So if I click on this, then it should bring me to whatever the race lobby would be." All of it in ROW Dev (`devFor`); the site's half behind `REMOTE_LIVE=false` (admin-only in production) as before.

**Not "wave 0".** "I don't like saying you're in wave 0. We should probably say you're in singles, you're in doubles, you're in for singles and doubles, you're in remote." The events tab's race day card read `You're in · wave ${entry.wave}`, and an entry has no wave until the owner sets the waves, so it said wave 0. Now: You're in singles, You're in doubles, You're in singles and doubles, You're in remote (the remote read is ROW Dev's), with the start time once the one entry has its wave (`Events.tsx`). The console's withdrawn list no longer says "wave 0" either (`RaceDay.tsx` Gone).

**The entry above the night.** "I feel like your entry should come above the night." The race day page (`RaceDayEvent.tsx`) is now: the head, LIVE NOW, YOUR ENTRY (or singles / doubles and OPT IN), RACE FROM ANYWHERE, THE NIGHT, the waiver and SEE WHO'S RACING. A wave on the water says LIVE on its own line, not only the first one.

**A wave is a lobby.** Each wave on THE NIGHT, and WATCH THE RACE, opens the race screen rowers' races use (`RaceLive.tsx`), on that one wave: no wave picker; RACE DAY 2 · 5,000 M, SINGLES big, Wave 1 · 6:15 PM; the gun counted down; the field waiting with their best 5K. Not in it: OPT IN. For the test wave that is one tap; with a remote entry of the same kind it adds the wave to it; otherwise it opens the remote sign-up with that wave picked. In the room for that kind with no wave yet: "You're in singles", no button. In: YOU'RE IN · REMOTE (or IN THE ROOM, or TEST) with OPT OUT before the gun, and the PM5 box under it (CONNECT YOUR PM5, the monitors found tapped right there, then the race's distance), as a race's.

**Add erg** ("we're going to have one phone connecting all of the [ergs] ... I think we can just add ergs. And if you don't add an erg or change anything by default, you're going to be rowing on this erg. But if I add an erg and I want to remove whoever's on there or change whoever's on there, then I should be able to do that"). Under the PM5 box, + ADD ERG opens the room's ergs sheet (`RoomErgs.tsx`, the 12-12 ten slots of `erg/roomErgs.ts`) locked to this wave and already sending to it: pair a PM5 on each erg, then who is on it — the wave's entries first, typed, anyone on ROW by name or number (the director's search), or the name as typed for someone with no account; NOBODY takes them off. Back on the lobby each erg with someone on it is a line (erg, name, its PM5) and the count of PM5s. The phone's own PM5 is still its rower's; an added erg is anyone's. The race takes another rower's word only from an admin's phone (`as`: `e:` a room entry, new `n:` a rower number, `t:` a typed name; `raceday2Live.ts asWho`), so ADD ERG shows to an admin.

**Spectating on a phone** ("the other spectator screen that we need to build is this sort of race spectate screen ... I'm focusing just on the phone ... we can like deprecate the Twitch and TV screens for now"). Once the gun goes the race screen draws the race as `RaceSpectate.tsx`: the piece as one line with every boat a tick, the leader a dot with its name over it, yours blue; then the field in order, PLACE, NAME, METERS, SPLIT, GAP (seconds behind the leader, m:ss past a minute, the time once home), ▲ on a boat that just moved up, yours pinned under the leaders; a line tapped is the one-rower view (`live/OneRower.tsx`, used, not changed). The race clock and the leader's meters to go stay in the head. Before the gun the waiting list is as it was. The same for a race a rower started. The TV board and the stream overlay are left as they were.

**A test wave** ("How do we test the remote racing? ... I signed up ... we're going to allow anyone to join it at that time"). Settings › Developer › Simulations › RACE DAY WAVE IN 5 MINUTES: a wave of its own, its gun five minutes from the switch (on the minute), singles, 5,000 m, listed last on THE NIGHT as Test · Singles and LIVE NOW, OPEN beside the switch. Opt in, connect the PM5 (or add ergs), race it; six made-up rowers race it too, so one phone is a race. Kept from the real night: it is wave 9, a number the night never uses, so its lines sit under their own key in the live store; who opted in lives in the dev switch (one `RowSetting` row, `devSims.ts TestWave`), never in `RowRaceEntry` or `RowRaceRemote`; the site lists it and answers it to an admin alone (`raceday2/remote`, `raceday2/live`: anyone else gets "No such wave", the overlay key included); an earlier test's lines stay in the store and off the board by their hour, nothing deleted. Switched off, it is gone from the page.

Checked on the web build against the local sandbox: the card's wording, the page order, the test wave's lobby before the gun, OPT IN, + ADD ERG with practice monitors, a rower found by the search and a typed name on ergs 1 and 2, their lines reaching the wave, the gun, the spectate list, a racer tapped into OneRower with its strokes. Not checked: a real PM5 (the web build has no Bluetooth), the remote sign-up opened from a wave's OPT IN all the way through, several phones on the test wave.

Open: whether a non-admin race director should get ADD ERG (the site would need to know who directs a wave); whether the phone's own PM5 should also be handed to someone else from the lobby (now: add it as an erg); the TV and overlay do not read the test wave.

## Round 12-15 · Spectating one rower, five looks

Asked (12-15, by voice), of the watch screen that went live that morning: "Give me like 5 different looks for how this page should look ... this single rower spectate page ... the idea is that we can reuse this page for whenever you click on a rower that's racing or doing a specific event. Like anytime we're spectating a single rower live, we would go to one of these pages."

**Five looks, all working, all ROW Dev's** (`live/Looks.tsx`, picked under Settings › Developer › Spectate look, kept on the phone, `live/look.ts`). Both doors draw them: the watch screen (`Watch.tsx`, the feed's ROWING NOW) and the racer tapped in a race (`RaceLive.tsx` RacerSheet, through `OneRower`). The store app draws today's page as it was, whatever is picked (`useSpectate`: `devFor` false is look 1 as before 12-15, none of what follows).

1. **Stacked.** Today's: the figures, then split, watts, rate, heart and the force curve down the page.
2. **Tap a stat** ("Should I instead have this where I click on a stat and then it gives me that chart to scrub through? ... is there a view where we select these and then we get the graph?"): the meters, time and average, then the figures as tiles three across, each with its line small; the tile tapped goes black and its chart opens big under them. Scrubbing the chart moves every tile's figure to that moment.
3. **One chart:** the meters, time and finish a thin strip; a switch (SPLIT · WATTS · RATE · HEART · CURVE) over one big chart, 300 tall; the other figures under it.
4. **Race:** for a racer, the place big (5th / 300), the finish ≈ and vs best beside it, the boats ahead and behind with the gap in meters and seconds, a thick bar through the piece; alone (the watch screen with no race), the finish big and what is left. Then split, rate and watts, and the graphs as small cards; one tapped opens big.
5. **Monitor:** the PM5's own face in ruled cells (time, meters; the split big, s/m; average, watts, heart, finish), the force curve large under it, the pace graph last. Turned on its side (or an iPad), the face and the curve side by side.

**The ROW mark for a head** ("I don't like that we have live as the header, and then we also have live telemetry right there ... Maybe it's just the row logo ... because I think I like where the live telemetry is"): in ROW Dev the watch screen's head is the ROW mark (the curve and ROW, as the home tabs), not LIVE (`App.tsx`, one line). The LIVE TELEMETRY tag stays where it is. The racer sheet keeps its own head (← Race · ● Live).

**LAST 500 M · ALL** ("We give the option of showing all versus 3 minutes ... I would say all versus 500 meters"; "I don't know what the x-axis, the range here is ... I feel like it should be the last 500 on this page, but we should be able to click on it and have us view it for the whole [piece]"): in ROW Dev the graphs run on meters, not the clock: the last 500 m by default (filling from the left until there are 500), ALL for the whole of what is held. The meters at either end are written under the graphs (7,004 m … 7,504 m).

**The running average** ("I feel like I want to see like their running average on these charts"): a dashed line on every graph, and AVG beside the figure. For the split it is the piece's own average at each point (its time over its meters, the monitor's AVG /500m); for watts, rate and heart the mean of every point held so far.

**The force curve, scrubbed** ("I can't scrub the force curve, and I want to be able to scrub the force curve"): the curves are kept with the moment each came (240 at most, kept for the app's life like the graphs' points). Under the curve a bar for each stroke, as tall as its peak. A finger across the curve or the bars picks a stroke: its curve in the blue over the faint others, its peak big, and STROKE 651 · 23:11 · 6,814 M (the stroke number where the race has it; the watch screen has the clock and meters). Scrubbing any graph picks the stroke of that moment too, and scrubbing the curve puts the hairline through the graphs; the finger up, all of it is live again.

**Kept stable:** `OneRower`'s props are as they were; two optional ones were added (`race`, `curveLog`) that the racer sheet now passes. Nothing new is read from the server.

Open: which look (or which parts of which) goes to the store app; whether a stat tile should stay open on finger-up or go back to the latest; the watch screen's force curve is one a read (every two seconds), not every stroke, so its stroke numbers are not shown there.


## Round 12-15 · Spectating, version 1: the monitor

Asked (12-15, by voice), after the five looks: "for version 1, we will go with the monitor ... Let's try and unify as much as possible the look between the race and a single rower ... the way we have it on the single row is good ... we should use that as the main item." "Let's go through another round of dev for this, with the intention of the next round sending it to live."

**One view, every door** (`live/Monitor.tsx` `LiveView`): the feed's ROWING NOW and a profile (`Watch.tsx`) and a racer pressed in a race (`RaceLive.tsx` RacerSheet) draw the same screen, in the app's own colours (the racer sheet was black; now it is the watch screen's). A race only adds the race module under it. The five looks, their picker (Settings › Developer › Spectate look) and `live/look.ts` are gone. ROW Dev's alone (`devFor`); the store app draws today's live view, untouched (`OneRower` as it was).

**TELEMETRY at the top** ("I don't like how we have the row logo twice, but I like having live indicated there, and I like having the telemetry name there as well. So maybe we just, instead of having row up there, we put telemetry up there at the top, and we can keep live down here ... on the page"): the bar's head is the telemetry mark (the white-on-black pill, the ROW curve once), not the ROW wordmark (`App.tsx`, one line); the racer sheet's head is the same pill with ← RACE.

**LIVE and the clock, on the page** ("the time ... maybe that can be on live, like where we have that flashing live ... time's going to be universal across all of these rowers. So maybe we put that ... not on the monitor"): beside the rower's name, the dot pulsing and LIVE over the elapsed time, big. FINISHED, still, once over.

**Upright only** ("I don't want this horizontal view ... Vertical view is fine ... This is going to be for spectators on the phone"): one column, no side-by-side; on an iPad the same column, centred, 620 wide at most.

**The monitor.** Two headliners ("the 2 major headliners for me are how far am I and what's my expected finish time"): METERS ROWED and EXPECTED FINISH (the clock for a distance; the meters for a time, "7,412 m"; FINISHED IN once a distance is over). Then the piece's bar, then the boxes in ruled cells: PACE /500M, AVG /500M, PEAK FORCE, HEART (with a strap). The time is not a box.

**A box pressed opens its graph** ("if we click on one of these boxes, the monitor can expand and show us that graph ... if we deselect it, then it hides it"; "time isn't really clickable"; "my instantaneous pace and my average should probably show the same chart"): the box goes black, the monitor grows under the boxes with its graph (scrubbable, the running average dashed, LAST 500 M · ALL as last round); pressed again it folds. Pace and the average open the same graph. PEAK FORCE opens the force curve ("Okay, we have another item here for peak force"), scrubbed stroke by stroke with the bar of peaks under it, as built last round. A small ▸ in a box's corner says it opens. No small buttons ("I didn't like these small buttons"): LAST 500 M · ALL is now a strip a finger tall.

**MORE STATS, the monitor's second page** ("watts and strokes per minute are more understandable than stroke length and drive/recovery ... maybe there's a second page of this monitor ... some of these stats change to the more in-depth stats, and then we can click on those and see the graph"): a strip along the monitor's foot, MONITOR | MORE STATS, each half the monitor's width, or a swipe across the boxes. The second page: WATTS and STROKES /MIN; then STROKE LENGTH and DRIVE · RECOVERY (a race has them, every stroke; the watch screen's reads do not, so those two boxes are not drawn there); then WORK /STROKE (joules: the watts over the time a stroke takes) and METERS /STROKE. Each opens its graph the same way (drive and recovery as two lines). Drag factor is not in a live read, so it is not here.

**The piece's bar** ("we don't need both meters to go and meters already rowed ... meters currently rowed is the right stat to have, and then indicating how big of a piece this is"; "what does this look like when someone says just row, and they're going to row for 2,500 meters, but they're not going to set it"): a distance fills by the meters, a time by the clock, the piece's size at its end (5K, 30 MIN); nothing "to go". A free row (or intervals, whose whole length the piece does not carry) has no end, so none is made up: a block a kilometer, the one being rowed filling, a new block each kilometer (5K blocks past 10K), so the bar grows with them, FREE ROW at its end.

**The race module** (`live/RaceModule.tsx`; "I don't like the boxes ... one box for the person who's in front of you and one box for the person who's behind you ... maybe we show the people who are 2 people ahead of me and 2 people behind me ... 1 row per rower ... their name, their current meters ... the overall place ... in a box ... this race module"; "if I click on one of those rowers, then I should just go to that rower's version of this"; "I need to see boats being like drawn across the screen ... It can be like a 500 before and the 500 meters after"): under the monitor, in a box: PLACE 6th / 300 big (and the finish against their best, small); then five lines, two ahead, this rower, two behind (more on one side at an end of the field), each the place, name, meters and the gap in meters (+14 M, −7 M); under each, its boat on a strip a kilometer long, 500 m behind to 500 m ahead of this rower, this rower's boat blue in the middle. A boat further off sits at the strip's end, faint, with » or «. A line pressed opens that racer here, in this view. It replaces last round's ahead and behind boxes. Data in, nothing read, so the race flow (the racer's own screen, the lobby) can use it: props `racers` ({ id, name, meters, place, pace?, done?, time? }), `focus`, `onOpen?`, `you?`, `of?`, `note?`, `ink?`, `k?`.

On the watch screen the rower's own game (a ghost race) is the race module too, from what the phone sends: the place, and the boats either side placed by their seconds at the rower's speed, unnamed and not pressable. A crawl or Row Club stays under the monitor as it was.

**Dark mode** (the owner's phone): the monitor's rules, the boxes and the race module's box are the ink itself (white on black in the dark look), 2 px, so every border shows; the open box is the ink, its type the page.

For the screenshots, the dev solo sim can be a free row (`POST /api/row100k/app/dev/sims { kind: "solo", on: true, piece: "free" }`, admin only; no switch on the Simulations page).

Open: the follow link on the site is not this view (the site is not touched); a lobby race reached from a profile (not the race screen) shows the game's race, not the lobby's field, because the watch read does not say which race a rower is in.

## Round 12-15 · The race flow

Asked (12-15, by voice, after the live view): "we need to take a few seconds and consider what the race flow is ... there are several screens that look almost the same, that have almost the same functionality, that we should try to reduce for just the purpose of being able to debug / test them ... let's simulate a race about to start." All of it ROW Dev's (`devFor`; the races were already the dev app's alone); the site's half behind `LOBBIES_LIVE=false` as before.

**One screen for a race: the race room** (`screens/RaceRoom.tsx`). "I don't want to go to this race button. I just kind of want to opt in and have this screen be the only screen that we care about." A race tapped on the events tab, under + › Races (NEXT UP and every card now say OPEN), by its code, or from Settings › Developer › Simulations opens the same full-screen room; the events tab's race page and its RACE button are gone in ROW Dev (`EventRace.tsx`, `onClose` from `App.tsx`), and the race day waves keep their screen (`RaceLive.tsx` RaceWave). Full screen, so nothing floats over the tab bar ("this opt-in button that's above my navigation here, and then I've got a bunch of text behind it"): the buttons sit in a foot of their own under the list.

**Who's in** ("I get to see people who are in here ... their times for their 5Ks. If I click on them ... take me to like their profile ... if I opt in, I'm assuming that my name gets put on here"). RACERS · BEST 1K: each name with their best at the race's distance on ROW (the site's `bestAt`, so a 1K race shows 1K bests, not 5K), a green dot when their PM5 is talking to the race; YOU first once in. A name tapped is their profile (← RACE back).

**Connect, then opt in** ("instead of opt-in on this race, it would be the first button is connect your rower and then opt-in ... you can't join a race after it starts ... you have to be opted in with your rower connected by the time the race starts"). No PM5: CONNECT YOUR ROWER, the monitors found tapped right there. Connected: the PM5's name and the distance it is set to, then OPT IN, which puts them in and writes the distance to the PM5 (the 12-14 write-back, `erg/workout.ts`); a PM5 on another piece says so in red with SET IT TO 1,000 M. Opting in closes 30 seconds before the gun, on the site too (`lobbies.ts OPT_CLOSE_MS`: "Opting in has closed"; a code after that opens the race to watch). In ROW Dev a quiet DEMO ROWER link puts the app's demo row on the line, held until the gun (the web build has no Bluetooth).

**The race room** ("now the app needs to go into, oh, this person is no longer browsing the app. This person is sitting in a race room lobby"). Opted in: the screen stays on (expo-keep-awake), the phone may turn ("they're going to set it up on their rower. And so probably horizontally"; `orient.ts turnFree`, the modals allow landscape), × asks twice (TAP AGAIN TO LEAVE). On its side the lobby is two columns: the race and the buttons, the list.

**The start** ("there's a countdown ... at 15 seconds, maybe the UI starts disappearing ... a clear like red 1, 2, 3 go"). STARTS 4:09 PM and the time to it, big. Fifteen seconds out, for whoever is in, the room fades to the seconds alone (the race and the PM5 small above and below); 3, 2, 1 and GO in red over everything, a tap on the phone with each.

**Racing is the monitor** ("that screen is probably just the current screen that we already have ... I like what we currently have, and I don't necessarily want to super change it ... let's have it as a second screen ... that's the race version of it"). At GO the room draws the plus's own monitor (`RowScreen.tsx RaceMonitor`: the same pages, the pause page, the pace page, the demo bar), with three changes: the race is the page after the pace (where the ghost race is on a plain row), the place is on every page's bar (7TH / 13), and ← APP is ← RACE, the field. The race page (`RaceRoom.tsx Placement`, marked `RACE MODULE — swap for live/RaceModule after merge`): PLACE · OF 13, 7th big, the meters to go, then the leader, the two boats ahead and the two behind with the gap in meters and seconds, YOU in ink; a line tapped is that rower's full view (the 12-14 RacerSheet, which keeps the force curve, drive and recovery, peak force, stroke length). The rower's own place is worked out from their PM5 on the phone, fresher than the race's word. The plus's monitor stands aside meanwhile (`raceDayLive.ts roomMonitor`), so there is one; the row logs itself as any row.

**Sharing** ("I need to be able to share this race ... the links for spectating on different devices ... maybe we get rid of this notification bell and ... have this be like a general info"). SHARE in the room's own header, before and after opting in: FOLLOW ON A PHONE (share, copy), TV WALL and STREAM OVERLAY (copy, open), and the code. The TV and overlay links now go to anyone who may see the race, not the director alone. The app-wide bell is the events agent's.

**Watching** ("once we're in the race, then that view is going to change to a spectator's view of the race ... who's changing position and how close they are to finishing, what's the expected finish time, and who the leader is, how many people are there. I want to see people who are speeding up and slowing down ... PB is probably something that we would click on"). Not in it: the same room before the gun, then RACE CLOCK, LEADER and their meters to go, "13 racing · 0 home · limit 10:00", the course line, and the field (`RaceSpectate.tsx`): the place with ▲2 / ▼1 for six seconds after a move, the name with a bar as far as the boat is down the course and the meters and split under it, the finish at the pace now with ↑ (rowing 2 s/500 m faster than their own average) or ↓, the gap to the leader. Their best is on the tap (RacerSheet). The racer who taps ← RACE sees this too, with YOUR MONITOR at the foot.

**When a race ends** ("Is it when every single person completes it? ... what if someone disconnects? ... There's probably some cutoff times ... it's either we go until every single person is completed, or we hit a time limit, or everyone is completed except for people who have disconnected"). The site judges it on every read of the race and writes it once (`lobbies.ts judge`, `closeIfOver`): ALL (every racer who opted in is home), CONNECTED (everyone still connected is home; a boat silent a minute is off the water and DNF with its meters), TIME (the limit), EMPTY (nobody on the water ten minutes after the gun). THE LIMIT, picked: a 3:00/500 m pace over the distance, never under ten minutes (2K 12:00, 5K 30:00, 10K 1:00:00), said as LIMIT on the watch view and on the results; a race stays on the water its limit and five minutes (`openForMs`, at least the old hour). RESULTS: places with the time, DNF under them with their meters, and why it ended in one line; a race with results is done at once on the lists (PAST).

**Stored for race history.** No schema change: the result is one `RowSetting` row a race, `challenge "lobby"`, key `result.<lobbyId>` (`result.<lobbyId>.<heat>` past heat 1), the value JSON `{ at, why, cap, board: [{ k, name, place, t, m, status }] }` (`k` is `l:<participantId>` for a rower on ROW; `place` null and `status "dnf"` for DNF). The member's own meters and seconds stay on `RowLobbyMember` as before. Read it with `lobbies.ts resultsOf(ids)` / `mineIn(result, participantId)`; the races list (`GET /api/row100k/app/lobbies`) now carries on every race `end: { at, why, cap }` and `result: { place, of, status, t, m }` (the reader's own), and `history` is the races with results; `?id=` also carries `board`.

**A race in 2 minutes** (Settings › Developer › Simulations, the old A RACE ABOUT TO START): 1K, 2K or 5K, its gun two minutes off on the minute, twelve made-up rowers joining over its last minutes, OPEN beside it; anyone may opt in and race it with a PM5 (the site takes real lines beside the made-up ones, `lobbies/live simBoard`), and it ends and is placed as a real race. The 300-racer sim stays made up.

Checked on the web build against the local sandbox (two sandbox accounts as second phones posting PM5 lines, one going quiet at 450 m): the lobby, the demo rower, opting in, the share sheet, the quiet fifteen seconds, the red 2 and GO, the monitor's pace and race pages upright and on their side, light and dark, the field, the race ending (CONNECTED, the quiet one DNF) and the results. Not checked: a real PM5 through CONNECT YOUR ROWER in the room and its write-back (no Bluetooth on the web), the room's keep-awake and landscape on a phone, two real phones in one race, the profile opened from the lobby on a phone.

Open: whether the 15-second quiet should also come for watchers; whether the limit should be per race (the director's) rather than one rule; the Rowing-anyway path when a PM5 refuses the distance (now: red, SET IT again, or row it as set).

## Round 12-15 · Events and races

ROW Dev's alone (`devFor`): the store app's events tab is as published. Two pickers under Settings › Developer › Events tab (`screens/eventsLook.ts`, `EventsLookPicker.tsx`), kept on the phone. Code: `screens/Events.tsx`, `screens/RaceCards.tsx`; the site's read is `api/row100k/app/lobbies/races` (new, read only).

**Dark mode keeps the edges.** "I have my phone in dark mode, and on this dark mode, the borders or we were supposed to color these races like a special color ... on dark mode, they don't really stand out. In fact, they lose their borders." The special cards (races, race day 2, race day 1 on Past) were black with a black edge on a black page. In the dark look they stay black and gain a white edge, LIVE becomes a white pill; the plain cards (the month, M2D) sit on a lifted grey (#141414) with a grey edge, so the two kinds still read apart. Light is as it was (`skin` in RaceCards.tsx).

**Events and races apart.** "We definitely need a separate section for races versus events ... Maybe there's an events and then a races tab or something. I don't quite know yet, but we should dev a couple UIs." Events are what you opt into for a stretch (race day 2, the month, M2D); races are the ones you join (on now, soon, the hourly). Three ways:
1. **Switch** (the default): EVENTS | RACES at the top, a dot on RACES while one is on or within half an hour. It opens on Races when one is, else Events, then stays where the rower left it for the app's life.
2. **Sections**: one page, RACES first ("races go above these ones"), then EVENTS; History › and Past › on the headings; the bell stays.
3. **Strip**: the races slide sideways above the events.

**Past gets a home.** "this like kind of like rogue past events option ... doesn't have a home ... Maybe we can get rid of this notification bell and change and put something there." In Switch and Strip the bell's place on this tab's head is a clock turned back (PAST): on the Races side it opens the race history, on the Events side (and in Strip) Past events. The bell is still on every other tab's head (the feed's first), so notifications are one tap away; Sections keeps the bell and puts Past and History on its headings. The old PAST EVENTS line at the bottom is gone in ROW Dev.

**The race card, four ways.** "give me a couple different ways that this card here could look ... our goal here is to get users to say, look, there's a race happening at this time. Let me click on it"; "I see 10 in, but I need to maybe 10 rowers"; "Organized by, we don't need to care." Every look has the name, when (IN 2 MIN · 3:52 PM / LIVE · 4 MIN IN), the distance and N rowers; none names who started it.
1. **Ticket**: today's card, words fixed: when on top, the name big, "10K · 10 rowers"; live, the leader under.
2. **Clock**: the gun's time big at the left (3:52 PM, IN 2 MIN under it), the name and "10K · 10 ROWERS" at the right, like a departures board.
3. **Faces**: the distance big beside the name, up to five faces of who's in with "10 rowers", and "Fastest in · Marisol 15:42" (their best at the distance), or once live "Leader · Nia · 2,634 m".
4. **Countdown**: a clock, big, down to the gun (2:14, ticking each second), then up from it once live, the leader under it.

**Race history.** "there probably needs to be a screen where we can see the races that I've participated in, and also just all the races that have happened or are happening ... I would like to see races that I've competed in ... that's why I want to see my places in races." YOURS: every race the rower was in (90 days), the place big on the right ("3rd of 10") and their time; in and never rowed is a dash. ALL RACES: on now first (LIVE, who leads), then the last two weeks' (the winner and their time, "YOU 3RD" when the rower was in); a done race nobody rowed is left off. A tap opens the race. Places are not stored: they are read off each racer's kept result (RowLobbyMember meters/seconds, written by lobbies/live as they finish), finished first by time, then the rest by meters (the order lobbiesOut already uses); a race on the water reads the live store's order; the simulator's races their made-up field. "Of 10" counts everyone in the race. No schema change. ELO: not in scope, as he said.

Open: which split and which card (built default: Switch and Ticket); whether the switch should open on Races when one is live (built: yes); heats: a race of several heats reads its results off the members, not per heat (the seats keep per-heat results; RACEFLOW is changing how results are kept).


## Round 12-15 · The connected screen, the end of a row, the arcade switch

All in ROW Dev (devFor) but the picker's fixes and Row Club's hiding.

- **Two looks for the connected screen** ("give him a COUPLE of options for this screen ... a pre-rowing lobby"): Settings › Developer › Connected screen. 1 Question (today's, refined; RACE opens the list), 2 Lobby (ROW block, RACE block with the list). Connected.tsx, lobbyLook.ts.
- **The bar** ("Top right: a connection status icon ... Disconnect moves up there. Top left: back button; swipe right to go back"): ← and a swipe right go where the plus was pressed; the dot (green, red when lost) opens the monitor's name, its tally, Disconnect.
- **Races to join** ("ONLY races you can still join ... a 5K starting in 6 min with 300 rowers beats one starting in 1 min with 2 rowers"): RaceCards.tsx rankJoinable, score = log2(rowers + 2) / (minutes to the gun + 5). A row: the distance in meters big and when; the title, rowers, faces. A press opens the race room (RaceRoom.tsx), held by RowScreen.
- **The picker** ("TIME uses the text keyboard → fix"; "different sizes → same size"): every box on the number pad, a time's digits placed from the right as the log form takes them; the picks and the box one size (52), the box the fourth pick.
- **The end of a row** ("Do NOT show Log/Discard on the monitor when the rower stops ... swipe over to an end screen ... total meters, total time, Log or Discard. No stats there"; "'Resume later' ... drop it"; "Going back to the lobby mid-row: ask Log or Discard, never lose the row"): the pause page is END; no buttons come up over the monitor at a rest; the app turns to END when the PM5 says finished; ← BACK asks Log or discard. Discard keeps the PM5 (useErg drop: the piece and its kept copy dropped, the PM5 told to stop, its old figures not taken up again). The race room's monitor is as it was.
- **Arcade switch** ("hides EVERYTHING arcade ... Turn it off in dev"): Settings › Developer › Arcade, off; arcadeFor reads it.
- **Row Club hidden** ("deprecated; races replace it. Hide it"): club.ts CLUB_HIDDEN, both apps; the code stays.
- **Live race cards** ("say LIVE ... '10,000 M · Leader Mikian at 4,000 M' ... Never the start time once live"): every card look draws a live race that way; joinable races sort first on the Events tab.

## Round 12-15 · Intervals

The gym, 8 × 30 s written from the picker: "On a rest, the phone showed Log/Discard and 'not logged'; at each new interval the phone RESET meters and time (the PM5 did not)." "Fix: when we know it's intervals (we wrote it, or read it from the PM5), keep one workout, track work vs rest, never auto-discard on a new interval."

**Why it happened.** On an interval workout the PM5's status (0x31) counts each interval from nothing — clock and meters start again with every work — and stands still through the rest. The phone read it as it reads a 5K: meters back to 0 each interval, and six seconds of meters not moving in a rest read as a row that had stopped (LOG / DISCARD). The saved row was worse: its ticks ran backwards at each interval, the document's ordering check took them for a stray head and dropped them, and the totals were the last interval's.

**Built.** `erg/model.ts` keeps an interval workout as one piece: the work added up across intervals (what the monitor shows as METERS and TIME is the work so far, standing still through each rest), strokes numbered on, a re-arm in the middle of the workout not a new piece, the live monitor's stop check off in a rest. Each interval's work and rest are recorded; the saved row carries them (`TelemetryDoc.intervals`, JSON, no schema change; old rows unchanged). **Totals are the work only**, the way Concept2's logbook adds intervals up; the rest is beside each interval. The row's page lists each interval as a WORK row (meters, time, pace) and a REST row (time), with Work and Rest totals over the table; the monitor's splits of an interval workout are its intervals and are not printed twice. `Live.interval` = `{ index, of, phase: "work" | "rest", restLeft }` for the indicator.

"An indicator on the live monitor for which interval and work/rest → DEV first, and a PDF of how it would look." Not drawn in the app yet: shots/1215e-intervals has the live monitor with "3 / 8 · WORK" and "REST 0:22 · NEXT 4 / 8" laid over it.

"Write-back of interval meters and interval time each needed TWO tries before it took → fix." An interval workout is the stop and then several frames; they went a quarter second apart with nothing waited for, while the monitor was still closing the piece the stop ended. Now each frame waits for the monitor's answer (CSAFE out, 0x0022; a second at most), a chunk write the monitor refuses goes again once, the stop gets 0.7 s, and the workout type is read back off the status: a monitor on another kind of workout is sent the whole workout once more. Unproven on a real PM5 until the next gym session.

Replay: Settings › Developer › Simulations › Intervals, 8 × 30 s / 30 s (a demo erg at six times a clock).

## Round 12-15 · Race day wave, the gym test

His test of Settings › Developer › Simulations › race day wave in 5 minutes (test singles), ROW Dev alone. Code: `screens/RoomErgs.tsx`, `erg/roomErgs.ts`, `screens/RaceLive.tsx` (RaceWave), `screens/RaceDayEvent.tsx`; `RaceRoom.tsx` only exports `Beat`.

**Rowers only.** "Filter out SkiErgs from pairing." A PM5 says what it sits on in the name it advertises ("PM5 530724321 Row", "… Ski", "… Bike"); `isRowErg` leaves a Ski or Bike out of ADD ERG's pair list and the racer's own connect list in the wave. A name with no word in it (older firmware) stays in.

**Say what it means.** '"2 ergs with racers, 38 s" copy is unclear' (he read 38 sent as 38 cents); "Practice monitors on the empty ergs" likewise. Now SHOW ON THE RACE with "2 racers live" (or OFF) under it, no counter; FAKE ROWERS ON EMPTY ERGS, and REMOVE FAKE ROWERS once they are on, their lines say Fake 1, Fake 2.

**Any workout to every erg.** "Send ANY workout to the ergs (same picker as the connected screen: distance/time/intervals)." SEND A WORKOUT (with how many ergs) opens the connected screen's `WorkoutPicker`, every kind; SEND writes it to each paired PM5 (fake rowers left out) and says "5,000 m · on 3 of 3 ergs" or which erg refused.

**The ergs are the director's.** "The erg assignment list is admin-only; spectators never see who's on which erg." The wave shows its ergs and + ADD ERG to an admin alone (as before) and `RoomErgs` itself draws nothing for anyone else; the site never sends ergs in a wave's snapshot.

**The race room's start.** "Wave countdown differs from the race room's → use the race room's (quiet 15 s, red 3-2-1 GO)." Fifteen seconds out the wave fades to the seconds alone for whoever is in it; 3, 2, 1, GO in red for everyone (`RaceRoom.tsx Beat`); the ten big white seconds are gone.

**Watch the race follows the wave.** '"Watch the race" on race day 2 should follow the current wave (wave 1, 2, 3...).' `currentWave`: a wave started less than 25 minutes ago, else the next from ten minutes before its gun, else the last started up to 40 minutes on (waves go 40 minutes apart). The card names it; the screen opened from it moves on to the next wave by itself. The night's list marks that one wave LIVE.

**The same field and the same loop.** "Spectator leaderboard there needs work (same race module/field as the race room)." Before the gun the race room's list (a green dot when their PM5 is talking to the race, the name, best 5K); after it RaceSpectate as before. A racer: CONNECT YOUR ROWER at the foot, then OPT IN, which writes the wave's 5K to the PM5 (as the race room); once the gun goes, the monitor they row with and the race module as its page, ← RACE the field, YOUR MONITOR back.

Checked on the web build against the sandbox: ADD ERG with the new words, fake rowers, a racer typed onto erg 1, the workout picker and its answer with no real PM5, the director's wave before and during the race, a spectator's (admin flag forced off for that one screenshot, not in the code), the quiet fifteen seconds, WATCH THE RACE on the test wave. Not checked: a real PM5 (pairing, the Ski/Bike filter, the workout write, the monitor during a wave; no Bluetooth on the web), the follow onto a second wave (only the test wave is near on the sandbox; the rule was checked with made-up times).

## Round 12-15 · The race room after the gym

The owner raced "A race in 2 minutes" on a real PM5 in the gym.

**Dead after the gun.** "IN THE RACE: the racer's monitor shows no race context except a tiny '13th of 13' top left; can't swipe to the race page; NO BUTTONS CLICKABLE (had to kill the app)." Every Modal in the app counts itself (ui.tsx useModalHold) and its first view stops the touch (holdTouches), so the app's own swipes behind it (the tabs, the edge a page is dragged back by, App.tsx) never see a finger on it. The race room did neither: a sideways drag on the monitor's pages was offered to those swipes too, one of which never lets a touch go. The room now holds its touches like every other Modal (the room, the share, the profile). It draws itself once a second after the gun, not five times. Not yet seen on a phone.

**The race on the monitor.** "Needs place big + field (ahead/behind) visible on the monitor." The race module, compact, over the pace upright (the place, "6TH / 14", what is left, OPT OUT; the one ahead and the one behind: "if it fits") and beside it on its side. The page after the pace is the whole field, with the rower's own average and current pace over it ("carry some of my own numbers too ... so I don't have to flip"). A tap turns the page both ways. The old placement page is gone.

**Opt out.** "An explicit Opt out → then 'log or discard?'. Log truncates at when they stopped rowing, not when they pressed." OPT OUT in the module's corner (and the pause page's LOG and DISCARD mid-race): LOG n M, DISCARD, KEEP RACING. LOG sends the recording cut where the meters stopped (RaceRoom.tsx cutAtStop), then the room is a watcher's.

**Early start.** "Not a DQ; note it on results ('started 2 s early')." The phone reads its PM5's clock at the gun and says it with each line; the results carry STARTED 2 S EARLY under the name. The meters and time stand.

**The lobby.** "Distance label too small; say '1,000 M' not '1K', larger." "Show a code only on a private lobby." "Tap people in the lobby → their profile." A made-up rower of a simulation has no profile and opens their racer view.

**The race module.** "Not ±500 m; fit so the 2 ahead and 2 behind are on screen (auto zoom)." The strip is as long as the furthest of them and a tenth more, never under 50 m, easing to a new length.

**Watching one rower.** "Drop the progress bar (elapsed + expected finish is enough)." "LAST 500 M / ALL selector: keep the ability, find a better UI than the selector." One word over the graph, LAST 500 M or ALL, and a tap on it or on the graph turns it.


## Round 12-15 · Connect: mid-piece, the connected screen, the connect page (12-16)

The owner tested ROW Dev on his phone, 12-16. Live for every rower (his "All this stuff can go live so far. The telemetry stuff ..."): the connected screen, the connect page, joining mid-piece, the swipe. ROW Dev's alone: the five other looks, the dummies, the arcade.

**Joining a piece already under way** ("Connecting to a rower with the app should not reset anything that's happening currently, like don't interrupt a run or a piece ... if I join halfway through a 5K, even though we'll only have half of the data, that's okay. We can still trust it"). What reset it: the connected screen came up on every connection, and its Row wrote the workout (`sendWorkout`: a stop, then the new workout), so a PM5 mid-5K was stopped and set again. Now a monitor whose first general status (0x31) says it is in a piece (rowing, a countdown, or working or resting between intervals; three seconds or ten meters in) goes straight to the monitor and nothing is written to it; the connected screen waits up to 2.5 s for that first word, saying Connecting meanwhile, so it does not flash up first. A rower who starts pulling while the connected screen is up goes to the monitor the same way. `erg/model.ts` keeps `Live.joined` (the monitor's clock and meters when the phone came in).

What is recorded, and what is not:
- **Meters and time are the monitor's own**, from the start of the piece (0x31's distance and elapsed time, and its end-of-workout summary). A 5K joined at 2,400 m logs 5,000 m and the whole time, and logs itself at the finish like any set piece (it is all of its meters).
- **The telemetry is from the moment the phone came in**: strokes, ticks, force curves, heart rate. The document says where it starts (`notes.headTrimmedFromS`, the note the web console already leaves when it drops the head of a long piece) and when the row began (`startedAt` = the moment heard less the monitor's clock). The row's analytics print the note that is already there for it ("Strokes and ticks start at 9:22.5: the head of the piece was dropped"); its words are not changed this round (Review.tsx is the end-of-row round's).
- **An interval workout joined part way** counts the interval under way in full (the PM5 counts each interval from zero) and every one after it. The intervals rowed before the phone came in are not known to it and are not in the totals; the PM5's general status carries no total of them that the app trusts yet. Its strokes are numbered as the monitor numbers them.
- Nothing is sent to the PM5, so the piece is whatever the monitor was set to; the recording names it from the monitor (`pieceFrom: "monitor"`).
Checked: a simulated 5K joined at 2,403 m / 9:22 through `createLive` gave 5,000 m, 19:30.5, `headTrimmedFromS` 562, and the site's own validator (`src/lib/pm5/session.ts validateTelemetryDoc`) took it. ROW Dev: PM5 DUMMY · 5K UNDER WAY, second in the list of monitors, is a PM5 2,400 m into a 5K when the phone comes in. Not checked on a real PM5.

**The connected screen goes live** ("I like the not question version better. However ... I like the way that we call out the race better on the 'what are you rowing' one"; "we make those changes, and then we can probably just push the connected screen live"). Look 1 is the Lobby with the Question look's black RACE bar (RACE, how many to join, ›), for every rower; the store app's old screen (What are you rowing, Race, Disconnect, ← APP) is gone with its gate, and so is the Question look. The races come from the site: where races are not open to a rower yet the site says nothing and no race bar is drawn.
- **The logo, not ROW in black** ("It should be like our logo plus the blue"): the head is the ROW lockup (`wordmark.tsx`, the blue curve and ROW).
- **The TELEMETRY badge** ("I don't like how round this pill is ... showing the PM5 ID number up there as well ... a flashing green button or lights ... TELEMETRY with the ROW logo and then the PM5 ID"): the telemetry mark's black chip (a 6 corner, not a pill), the white curve, TELEMETRY over the monitor's number ("PM5 430123456"; the name when it has none), and a green light that breathes while the PM5 talks, red and still (LOST) once it has gone. `screens/TelemetryBadge.tsx`.
- **What it opens slides up** ("I don't like how the menu kind of appears. Maybe it can slide in, or slide up"): the dim fades in and the sheet rises from the foot (`SlideSheet`), a drag down takes it away; TELEMETRY · LIVE, the monitor's number big, its tally on this erg, Disconnect (the sheet goes down first), Close; Reconnect once lost. The connect page's ? uses the same sheet.
- **Telemetry branding, with restraint** ("these pages should maybe be a little bit telemetry branded, including when we're connecting to ergs"): the badge on the connected screen; the telemetry card on the connect page; Connect your rower in the blue with "CONCEPT2 PM5 · TELEMETRY" under it; Connecting and Looking for your PM5 in the blue edge. Nothing else.

**Five more looks** ("give me 5 different ones. But this doesn't stop us from deploying what we have"), Settings › Developer › Connected screen, ROW Dev's; every rower else has look 1 whatever the phone kept. All six have back, the badge, the picker with Row, the race callout and the arcade where there is one.
1. Lobby: the logo, the picker, the RACE bar (live).
2. Panel: the PM5's own screen drawn up top on its grey: its number and light, what its clock and meters say this second, the drag; a press opens the sheet.
3. Two doors: ROW and RACE side by side (the race door says how many to join); the door picked opens under them, the picker or the races.
4. Race first: the next race big at the top (meters, when, faces, rowers, All n ›, Start a race), "Or your own row" and the picker under it.
5. Night: white on black, the logo's curve in the light blue; the picker on a white card.
6. Badge: the badge big in the middle of the page, the picker and the race bar on a grey panel under it.

**Swipe to close** ("When I click my log button (the plus) and it opens up my connected screen, and I try to swipe left to close it, it just kind of pops out and disappears. It doesn't swipe"). Why it popped: the log under the plus was a layer shown or hidden at once (App.tsx `display`), and the connected screen's swipe waited for the finger to lift past 80 pt and then hid it. Now the log is `LogLayer` (`src/logSwipe.tsx`): it slides in from the right as every page opened over a tab does, and a drag across the connect page or the connected screen moves it with the finger; past a third or flicked it goes, short of that it springs back. Not on the monitor (its pages turn sideways under the same finger). App.tsx's change is the wrapper alone.

**The connect page** ("I think it's time to retire this connect to your erg screen ... put that connect your erg in an info, like a Q&A box up on the top right hand corner. And instead we focus this screen on the two choices"; "The goal of this screen is saying, yo, you have meters to log. Are you going to be literally rowing ... Or are you going to be logging it by hand?"). Live for everyone; a disconnect lands here and looks again at once. `screens/ConnectPage.tsx`.
- **The telemetry card** ("an ad for telemetry ... how many people are currently rowing ... the next race ... But what if there's not a race coming up?"): white on black, the curve and TELEMETRY, ROWING NOW big (everyone on a PM5 this minute, the feed's ROWING NOW, `useLiveNow`; a green light by it when anyone is), then the next race to join (meters, when, how many in; a press opens the races to browse) or, with no race, **the rower's own month** ("You, December · 59,174 m · 10 rows"), real and theirs. The ? at its corner slides up how to connect a PM5: the three steps and their pictures.
- **The two choices**: CONNECT YOUR ROWER in the blue, LOG BY HAND under it. While the phone looks the first becomes the list (Tap your PM5, the monitors with their tallies, STOP; "Not showing? Press Connect on the PM5, and close ErgData." while none). Rows not logged and the arcade's door follow.
- **Races before a PM5** ("connect your erg, and then you can opt into a race"; "Ultimately I would like to be able to browse the races without having to connect my rower"): the next race opens the races without a PM5; on this page the only button is Connect your rower, never Opt in. (The race page itself is the races round's.)
- "I don't think this is where we select our workout": it is not; the workout is picked once connected.

**Arcade switch** ("the button to hide or show the arcade is not horizontally aligned with the text"): one line, Arcade and the switch centred on each other; the Shown / Hidden line under the word is gone (the switch says it), and the switch is no longer inside a press of its own row.

Checked on the web build against the sandbox (shots/1216-connect, 23 figures): the connect page light and dark, the ? sheet, looking with the two dummies, the connected screen in all six looks, the badge's sheet, a disconnect landing on the connect page, joining the mid-5K dummy straight onto the monitor at 2,414 m, the swipe under a finger (touch events) and its close, Settings › Developer, and a non-admin rower (no dummies, look 1 whatever was picked, no arcade). Not checked: a real PM5 (Bluetooth, its first status, joining a real piece, the light going red on a real drop), the swipe on a phone, the races bar for a non-admin in production (the site's `LOBBIES_LIVE` decides; until it is on there, no race bar and no next race are drawn).

## Round 12-15 · The racer's screen, and one rower in a race (12-16)

The owner raced from ROW Dev on his phone and said what the racer's own pages should be. live/RacerPages.tsx draws them; RaceRoom.tsx hands them to the monitor (RowScreen.tsx RaceMonitor `pace` and `page`).

**No opt out on the pace page.** "We don't want an opt-out button on this pace screen." "We definitely don't need the opt-out button." It is the way back now: "if we hit back ... or on that exit page." ← BACK (the bar's top left, was ← RACE) asks OPT OUT: LOG n M, DISCARD, KEEP RACING; the pause page's LOG and DISCARD ask the same, and its RESUME LATER is gone in a race. Home, ← BACK is the field and the results as before.

**Seconds, never meters.** "Instead of meters ahead or behind, show SECONDS ahead or behind." "The only number I care about is how many seconds ahead of me are they." "I don't need to know how many meters they're at." One number a boat. How it is worked out (live/raceGap.ts): the meters between the two boats at this rower's speed, their own over the last ten seconds (their average pace before there are ten seconds). One speed for every boat keeps the seconds in the order of the places; the first cut, how long ago each boat passed this rower's meters, put the leader behind second place whenever a faster boat had come through, and read as a mistake. A boat home: this rower's finish at that speed against their time; both home, the two times. The other boats' meters come a read at a time, so the number shown follows the worked-out one over about two seconds rather than jumping at each read.

**The place once.** "We have #5, #3 and then +5 m and +3 m ... We're showing that number twice." "We show 13 of 13, but we also have the places on the left." "We don't even need the total number of people in the lobby. We just want to know what place I'm at." PACE: the place is said once, big, on the rower's own line (white on black), the boats ahead above it and behind below it, a name and the seconds each; no count of the field, no meters to go ("I don't need to show the meters to go ... we're going to be viewing the screen from very far away"). RACE: the places down the left are the only places; no heading.

**As many as read.** "If 5 can't fit on the screen, then just the first person above me, first person below me." "The number of people we include on this chart is restricted to how effectively we can communicate who is ahead or behind by how many seconds." The seconds are 32 pt, the names 21 pt; the page counts what fits under its own figures, at least one either side, four at most. The race page shows the whole field when it fits, else the leader, a break, and the lines around this rower.

**Sideways.** "I just don't like the horizontal view of the pace ... it's cut off ... cramped and crowded." On its side PACE is two halves: the boats left, the average pace and four figures (on pace for, current pace, meters, time) right. "Sideways race looks way better ... if we show the race information vertically in a table, we probably don't need the race information on the right-hand side in this monitor looking thing": RACE on its side is the paces left and the table right, nothing else. "The title and the distance ... is metadata ... not the primary information": one small line under the paces.

**One rower, in a race.** "After the race ended ... I can no longer select the 7th place or the 6th place or the 9th place user on that race module anymore": the race room opened the racer view without the press that switches to another racer; every door to it from the room passes it now. "I should be able to swipe to go back to the race": the view follows a finger to the right and goes past a third of the way (live/SwipeBack.tsx), the race showing under it; not while a graph is scrubbed, and the monitor's own MONITOR / MORE STATS swipe only takes a swipe it can turn. "If I open up the peak force graph, then hit more stats and go back to monitor, it can just close the peak force graph": turning the monitor's page closes any graph and lets go of the moment scrubbed.

**Live.** "All this stuff can go live so far. The telemetry stuff, the race stuff." Watching one rower is the monitor (version 1) for everybody now, from the feed (Watch.tsx) and from a race (RaceLive.tsx RacerSheet), with TELEMETRY at the head of the screen (App.tsx); the store app's older figures-and-graphs view is no longer drawn.

## Round 12-16 · Races

Asked (12-16, by voice, sections 6, 8 and 12 of the message). Code: `screens/Races.tsx` (new), `screens/RaceCards.tsx`, `screens/RaceRoom.tsx`, `screens/RaceSpectate.tsx`, `screens/RaceDirector.tsx` (RaceSettings), `screens/RoomErgs.tsx`, `screens/Lobbies.tsx` (OpenSheet), `screens/RaceLive.tsx` (RaceWave), `screens/Events.tsx`; the site's `row100k/lobbies.ts` and `api/row100k/app/lobbies*`.

**The races page.** "I need a place where I can browse races that are going to happen, and find and start and have an option to start a race. We're already making sure this is going to be a PAGE, not a little module that flies up." A page of the plus (RowScreen holds it, and the race room over it), opened from the connect page's RACES and the connected screen's race callout (`onRaces`); ← and a swipe right go back. On it: RACES with + START at the right ("start a race (button top right or at the bottom)"); HAVE A CODE? ("Codes stay ... you're shared a code"): the code opens the race and asks the rower to it (lobbies `code { peek }`), they opt in in the room; the races you can still opt into, best first (rankJoinable, as 12-15), those whose opting in has just closed, then ON THE WATER. No past races ("I probably don't care about my past races ... on this section"). Empty: "No races right now.", START A RACE, and with no PM5 on CONNECT YOUR ROWER in the telemetry mark ("some sort of telemetry branded connect to your rower button"). Browsing needs no PM5 ("Ultimately I would like to be able to browse the races without having to connect my rower").

**Connect, then opt in.** "Connect your erg, and then you can opt into a race ... the button is connect your erg, not opt in." A card's button: CONNECT YOUR ROWER (black, the ROW curve: telemetry's) before a PM5 is on, which opens the race room where the PM5 is connected; OPT IN (blue) once one is, which opens the room and opts in as it opens, the race's distance written to the PM5. "You don't have to connect your rower to make a race, but you do have to connect a rower to opt in": START needs nothing.

**One race card.** "We should probably have them unified so we don't have to design two different UIs." The events tab's Races, the races page and the connected screen draw `RaceCard`. Before the gun, the 12-15 order: the distance big and when ("In 6 min", the clock today, the day after); then the title, the rowers, their faces, You're in. "We probably can just have like race day in that font ... use it sparingly": a race is the plain card (white, a grey edge; #141414 in the dark look), a race made as race day is black; the telemetry mark appears only on LIVE and on CONNECT YOUR ROWER. Looks 2–4 stay in ROW Dev's picker.

**The live card.** "The leader is at this many meters ... what I'm seeing right now is the distance as the main item"; "it's not updating unless I have it open. It's just kind of failing a little bit." LIVE in the telemetry mark, LEADER · NIA, then 4,000 M big and "of 10,000 m" beside it, then the title and rowers. Why it failed: the card's leader was read every 30 s and drawn as read, so a live race stood still between reads (and the big figure was the race's distance). Now the cards' read (`lobbies/races`) carries the leader's pace, is read every 5 s while any race in the list is on the water, and each live card ticks each second, the leader carried on at their pace from their last word (`leaderNow`, never past the finish). Checked: 2,897 → 2,911 → 2,944 m over ten seconds with the list alone open.

**Joining.** "The values kind of defaulted at a 5K and then got filled in at 1K": the room drew `meters ?? 5000` until the race was read. Now the card hands the room its distance and start, and nothing is drawn until it is known. "We should probably say the race is about to start, opting in has closed": the room and the site say "The race is about to start. Opting in has closed."

**Share.** "Simplify the screen to make it clear that most people are going to be clicking share follow on a phone ... What it's linking to right now is fine": SEND THE FOLLOW LINK, big; COPY THE LINK under it; the code on a private race; TV wall · Stream overlay folded under one line. The link is the same.

**Start times.** "Put in races in non just 5-minute increments ... It's fine if it defaults to a rounded 5 number, but if I want to start something in the next 1 minute, then let me do that." The minute wheel has all sixty; IN 1 MIN is the first pick; the first start is the next five-minute mark at least five minutes off. The start sheet is in the app's colours now, not white on black. Once started: the code, SEND THE FOLLOW LINK, OPEN THE RACE.

**The race's settings, off the watching screen.** "The managing of who's on what rower and connecting the 10 rowers ... should be on a separate screen from what I'm looking at ... I want to see exactly what the users are seeing." The director's bar (Ergs, Settings, Heat chips) is gone from the room; SETTINGS in the room's head (its director's alone) opens the race's page: CHANGE (time, name), ADD ROWERS, SCREENS (TV wall, overlay), CANCEL THE RACE; in ROW Dev also ERGS ON THIS PHONE and HEATS. "When I get there, I go into the settings menu and connect erg 1, erg 2, erg 3, and assign: I'm on erg 1, this person erg 2, this person erg 3. These 2 people are joining us remotely": ERGS ON THIS PHONE is race day's own ten ergs (`RoomErgs`, `erg/roomErgs.ts`), locked to the race and sending to it: pair a PM5 on each, who is on it (the race's rowers, or anyone on ROW, put in the race as they are picked: lobbies `add`, then the erg), SEND A WORKOUT to every paired erg. Remote rowers join as ever. A typed name with no account is race day's alone (the race takes a rower's number). Race day's waves: + ADD ERG moved off the wave's screen to SETTINGS in its head (an admin's).

**What a watcher reads first.** "Test singles is not the most important thing. Same with test wave and what time we started. The most important thing is who is leading and how far ahead are they, and what's their expected finish time." After the gun, the room and race day's waves draw `LeaderHead` over the field: LEADER and the name big; AHEAD OF (second's name) in seconds at second's pace, the meters under it; FINISH, the leader's time at the pace they row now, the meters to go under it. The title, distance and start are one small line over it ("Race day 2 · Test singles · 5,000 m · Started 11:21 AM"); the race clock and how many are racing one small line under it.

**Race day as a race (ROW Dev).** "I want to make race day not the super special exception inside the code ... Ideally a race day wave is me beforehand saying: on this day at this time there's going to be a race, it's going to be called race day, it's a 5K ... people can join remotely ... when it gets close to time, I'll connect 10 rowers." Start a race has a RACE DAY switch (ROW Dev, an admin's): the race is an ordinary race (a lobby: code, opt in, room, settings, results), named "Race day" unless typed, marked as race day by one `RowSetting` row (`challenge "lobby"`, key `kind.<lobbyId>`, no schema change) and drawn in race day's black on every card. Its ergs are the race's settings above. UNIFIED: a race day made this way is a race in every part. STILL SPECIAL: race day 2's own night (its sign-up `RowRaceEntry`/`RowRaceRemote`, the waves by number in the live store, `RaceDayEvent.tsx`, `RaceWave`, the TV wall) is as it was; nothing of it was moved or deleted, so the January 30 sign-ups keep working. Moving the night itself onto races is the next step, once he has made one in the room.

**Live (12-16).** "All this stuff can go live so far. The telemetry stuff, the race stuff, and I think even the events page stuff can go live." The races page, the race card, joining and starting races, the race room, the spectator view and the events tab (Events | Races, the Switch, the plain card) are every signed-in rower's; the site's `LOBBIES_LIVE` is true (the follow link loses its key, the race page its "(dev)"). Still ROW Dev's: ERGS ON THIS PHONE and HEATS in a race's settings, the RACE DAY switch, race day's remote and wave screens, the simulations, the events tab's pickers.

Checked on the web build against the local sandbox (admin and a non-admin account): the page, START with IN 1 MIN, a race started and opened, SETTINGS and the race's ergs with fake rowers, SHARE, the demo rower as a PM5 and OPT IN from a card, the live cards moving on their own, the closed line, the empty page, the 300-racer race and a test wave watched, dark mode, a non-admin's tab, page and settings. Not checked: a real PM5 (no Bluetooth on the web), several ergs on one phone in the room, two phones, iOS modals (the room over the page).

Open: whether the race room itself should leave white on black too; whether a race on the water with nobody rowing should stay on the lists.

## Round 12-15 · The end of a row, and intervals as a timeline (12-16, ENDROW)

Owner, 12-16, testing ROW Dev on his phone. All of it LIVE for everyone; the look pickers stay in ROW Dev.

**The sheet ← BACK brings up.** "The log / discard / keep rowing confirmation menu needs another pass. The UI doesn't look very good ... You can pick a new one and then give me maybe a couple different options." Three looks, Settings › Developer › End of a row (`screens/EndRow.tsx` EndSheet, `screens/endLook.ts`): 1 Sheet (the pick, everybody's): slides up from the foot with a handle, LOG OR DISCARD? small, the meters at stake big with the time beside them, LOG n M the one blue thing, DISCARD in red (the app's one red: it throws a row away), KEEP ROWING the quiet word under them; a tap off the sheet keeps rowing too, and the sheet goes back down before the monitor is the monitor again. On its side it is a card in the middle (layout.ts sheetLook). 2 Card: in the middle, Discard and Log side by side. 3 Black: a TELEMETRY panel, white on black, slides up over the monitor. Each holds its touches like every other Modal (ui.tsx useModalHold, holdTouches).

**The END page.** "The UI for when the row is done as well is also a little ugly." Still meters and time and nothing else (12-15: "No stats there"). Three looks, the same picker (EndRow.tsx EndPage): 1 Plain (the pick): the meters as big as the page takes them with a small m, the time under in grey, centred; the buttons at the foot under the thumb, LOG first, DISCARD in red under it (asked twice: the second press is red-filled SURE? DISCARD); logged, it says Logged and ADD PHOTOS / DONE. 2 Ticket: the meters and time on a black TELEMETRY card, Discard and Log side by side. 3 Board: two lines like the monitor's figures, the word left and the number right. On its side the figures and the buttons sit side by side. The race room keeps its own pause page.

**Live.** The END page, ← BACK's sheet and no Resume later were ROW Dev's (12-15, `lobby` on the Monitor gated by devFor). The gate is gone (RowScreen.tsx, the Monitor's `lobby`): for everybody ← BACK asks Log or discard of a row with meters, Discard keeps the PM5 and goes back to what-are-you-rowing (the connected screen in ROW Dev, the picker in the store app until the connected screen is live), and the monitor turns to END when the PM5 says the piece is finished. No buttons come up over the monitor when the rower stops, for anybody.

**Intervals: a timeline.** "I see 'interval 3 · rest', mockup '3 of 8 work'. We can show like a timeline, a horizontal timeline of the interval ... label it with colours, work, rest ... show how close they are." Over the pace page of an interval workout (`screens/Intervals.tsx` IntervalBar): WORK 3/8 (or REST 3/8) big on the left in the phase's colour, the time left in this one big on the right (the meters to go on a work set in meters), and under them one strip of the whole workout: each work a tall block in the accent, each rest a low grey block, each as long as it lasts; what is done solid, what is to come faint, the one being rowed filling as it goes and standing taller. Work and rest differ in height as well as colour, so the dark look (accent white) still tells them apart. A key under it (WORK, REST) upright; on its side the strip runs the width over the figures and the key goes. A workout set at the PM5 with no count shows the intervals so far and an open end; its work comes off the monitor's status and its rest off the first rest the monitor counts down. On the same page AVERAGE PACE says WORK PACE and TIME says WORK TIME; METERS is the work and the rests'.

**Rest meters.** "They might be rowing some meters during the rest periods as well ... make sure we check it ... Total can count the rest meters as well." The PM5 says a rest's meters on additional status (0x32, rest distance) as they are pulled; 0x31's meters stand at the work's through a rest, and the summary (0x39) is the work alone, with the rests' total on 0x3A. `erg/model.ts` keeps each rest's meters (and, should a monitor run that count on across rests, takes the first it says in a rest off what follows, so none is counted twice); `Live.meters` is the work and the rests', `Live.workM` the work's. The saved row: `totals.meters` = work + rest meters, time and pace the work's (`pm5/session.ts`, both copies; the rest's time stays beside each interval). The 12-15 rule was totals = work only. The simulator (`pm5/simIntervals.ts`) now paddles about ten meters in the rests of intervals 2, 5 and 7: 8 × 30 s / 30 s comes to 1,122 m of work and 27 m of rest, 1,149 m logged, and the PM5's own 0x3A total rest distance says 27.

**The row's page.** "Is there a nicer looking way we can present this interval?" The table is gone for an interval row (`IntervalsCard`): WORK (meters, time, pace), REST (time, meters), TOTAL over it; the same strip, done; then a line an interval: its number, its work as a blue bar as long as it was fast (the slowest half the width, the fastest all of it, marked FASTEST with its pace in blue), the pace big at the right, and under it the work's meters and time and the rest after it with any meters pulled in it.

Checked on the web build against the sandbox with Settings › Developer › Simulations › Intervals (8 × 30 s / 30 s): the strip through work and rest, upright and on its side, light and dark; the three sheets and the three END pages; the row's page; a non-admin's END page and sheet (look 1). Not checked: a real PM5 (no Bluetooth on the web) — whether a real PM5 counts rest meters per rest or on across rests, and whether it sends them on 0x32 at all, is unproven until the gym; the spectate monitor (live/Monitor.tsx) does not carry the interval to watchers yet.

## Round 12-16 · The month's looks (drawn, nothing built)

Asked (12-16): "I want looks for how the 100K page can look ... on the events tab, like what's that branding look like, and also on the inside ... what stats are we showing ... it can be more than just the leaderboard, it can be stats, or it could be the last person who rowed ... how do we show progress throughout the month? How do we show how much time is left in the month? ... So have fun."

PROPOSED, as a sheet of drawings: `.claude/month-looks/` (index.html, drawn in the app's faces and colours with December's numbers as the site had them on Dec 16, seen as rower 001), printed to `.claude/100k-month-looks-2026-12-16.pdf`. Ten looks, each the month's card on the events tab and the page behind it:
1. **The bar**: today's card, plus a tick on the bar at the day the month has reached.
2. **The blue**: race day owns black, the month owns the blue (in the dark look, white on black).
3. **The peak**: the month's own mountain (`badges.tsx` PEAKS) behind 1226, the ridge as the 100K, everyone a dot on it, the moon crossing the sky a day at a time; Past events as a shelf of plates.
4. **The calendar**: the month's days on the card; inside, meters in each box, what each day left needs, a You | Everyone switch, a day tapped for who rowed.
5. **The pace line**: a chart of you against even days to 100K, ON PACE FOR big, and a second column on the board.
6. **The course**: a lane a rower, a red line where the month is, the finish at 100K.
7. **The ladder**: 10K, 50K, 100K marked on the bar, the next rung named.
8. **The pulse**: the last rower on the card; inside, today, the latest rows, this week against last.
9. **The box score**: you beside everyone, the month's bests, when we row, the four months.
10. **My pick**: a white card with the month's plate, the bar with its tick, days left and what a day needs; inside, you first, the days, everyone and the last rower, the board with red marks where the month is, the bests at the foot.

Then eight ways to show time left side by side, and every stat with where it comes from. All but the whole month's days for one rower (the calendar) are figures the site already gives; the app reads 8 days of them today. In every look the card's LIVE flag gives its place to the days left.

Open, his: which face for the card; whether the page leads with the rower or with everyone; whether ON PACE FOR is shown at all, and to whom (it tells most of a month's rowers they will not make 100K). Also open: a coloured card in the dark look; what the stats tab keeps if the month's page takes the bests (PLANS 9); Past events as the shelf of plates.

## Round 12-16b · The month, three looks built (ROW Dev)

He read the ten drawn looks (12-16) and said, look by look:

DECIDED
- **Figure numbers.** "We should have figure numbers on all of these ... so that way I can reference the figure instead of describing them." Every screen in a review sheet carries one (Fig. 2.1), from now on.
- **Kept:** the blue ("I like the blue ... the blue header looks pretty cool ... looks unique"), the peak ("I like the peak as well ... connected to something outside of rowing"), my pick's card ("I like my pick and the peak in blue"). Best head of the page: "number 1 ... the blue, and then number 2, the peak."
- **Dropped:** the bar and any mark for the day ("I don't like the bar"; "I don't want a marker for where I should be"), the pace line, the course ("inside or out"), the ladder's rung bar on the card, the pulse, the box score, the calendar at the top of the page, the You | Everyone switch, someone climbing the peak, the moon, the red line, the chart as ways to say time left.
- **The card says four things:** 1226 (no "December": "that 1226 is kind of like ... the event name"), yours out of 100K, everyone's, days left in words ("The words are probably good").
- **Never on this page:** meters to go ("I don't want to show like 65,000 left"; of the ladder, "I can infer that"), on pace for ("No, they shouldn't see where they land at this rate"). "We want to really try to not duplicate information on this screen."
- **The page:** "Definitely you first." The head (yours, then everyone's, rowers, rows), then the board, then "a bunch of stats for the month ... We can reuse a significant amount of these modules."
- **The cuts over 100K come back:** "we don't separate out the 250K or 500, and we should bring those back ... one at 250K and one at 500K, and then the next one would be at 1 million." And the tiers' colours: "in the old version ... they had a little bit different colors ... we should try to bring that back over."
- **From 250K a rower is their split:** "at 250K, I think you should get ID'd based off of the average split ... it's like a premium look ... the average split of all of your meters." (The site's rule was from 500K, `PACE_TAG_FROM`; the app's board now says it from 250K.)
- **How a round goes** (his words on process): ten drawn, his comments, three built, his comments, one final, his fixes, live. "It doesn't always have to be those numbers ... use your best judgment for how to present me items." Each round's sheet ends with where it stands on the way to the store app.

BUILT, in ROW Dev only (`screens/MonthLooks.tsx`; Settings › Developer › Events tab › The month, and a 1 2 3 strip at the foot of the month's page; the store app draws the card and board as published):
1. **Blue.** The card is the flat blue, white type. The page opens on a blue block: days left, 35,000 / 100K big, then EVERYONE, ROWERS, ROWS.
2. **Peak.** The same, on the month's own mountain (`badges.tsx` peakOf: December is Shasta) drawn in the one blue over still water, a moon, nobody on it.
3. **Card.** The month as a playing card (his trophies: race day's black card, race day 2's red): ace to queen, January to December, white on the blue, the ROW mark as the pip; the king left for the year. On the plain white card at the right; big at the left of the page's head, the rower's meters in the blue beside it.
Under all three: the board with its heads in the tiers' inks (10K ink, 50K green, 100K the blue, .25M and 1M gold), the cuts LIGHTS OUT (500K), .25M and 1M over the 100K club, the split before the name from 250K (gold on black, white on ink, black on gold); then THE MONTH'S BESTS (fastest 5K and 10K, longest row, biggest day), THE DAYS and THE HOURS, the stats tab's own pieces off the stats tab's own read. In the dark look the blue is white with black type, the peak is black and white.
The site: `boardPageData.ts` adds `pace` to a board row from 250,000 m (never on a hidden row); /board does not draw it.
Also fixed: a kept ROW Dev look (`eventsLook.ts` kept) could miss its first read off the phone, so the app's shell wore the default until the look was picked again; it reads as an outside store now.

Checked on the web build against a read-only stand-in that answers with the live site's own public board and stats, the viewer marked as rower 001: the three cards and pages light and dark, December and September (Sue 2:57 and Mikian 1:59 under LIGHTS OUT, four under .25M), the whole page to its foot, a kept look after a reload. Not checked: a phone; a rower who is signed out or hidden (the head then leads with everyone's); a month with a rower past 1M (none yet).

OPEN, his: which of the three (or which card with which head); from 250K, whether the board orders by split or keeps meters with the split as the tag (built: meters); a theme for each of next year's twelve months (the peaks are that already; the cards would be another).

## Round 12-16c · The month, the final build (ROW Dev)

He read the three built looks (figures 39 to 51) and chose.

DECIDED
- **The peak.** "I think I like the peak. I think we gotta go with the peak ... not having it be flat is good." The card: "I think can land eventually, but it's not landing now, and that's okay. We don't need to force it." The blue and the card are out of the app (git has all three at abb6b98a).
- **The head is round 1's blue head (Fig. 5), on the peak.** "The blue extended the whole way up the top, and then the stats for everyone, rowers and sessions, were not in the blue. And we still had the December 2026. We could remove the December 2026 and make that 12/26, but we had the dots up above." "I need that blue to stretch through the entire top."
- **Heads wear the month's number, and no green.** "I don't like the green December athlete ... let's not do December athlete ... 12/26 participant, 12/26 athlete."
- **The cuts by number:** "let's default to 0.25m, 0.5m, and then 1m ... I don't have any lore for what those should be." Written .25M, .5M, 1M, as the site wrote .25M.
- **Meters order the board, always:** "No, I think we still order them all by total meters rowed." The split stays the tag from 250K.
- **The month's stats under the board: yes.** "The same sort of stats that we have ... on that stat page."
- **It all goes live together:** "the cuts and colors on the board can go. We'll ship all these with round 4."
- **Race day 2's card says Opt in**, not Sign up (a FIX, every channel).
- **Figures are numbered once, across every sheet** (`.claude/FIGURES.md`): "we have two figure 1-1s ... let's make sure we don't have those ever happen again"; "I want to be able to look at old screenshots like this and say figure 24 and know what figure 24 was supposed to be."

BUILT (`screens/MonthLooks.tsx`, one look; App.tsx `topBg`):
- The page: the app's own head takes the peak's sky while the month is open (as race day's goes black), white on it. In the sky: 12/26 and the days left on a white rule, a square a day with the days gone filled, the rower's meters big, "of 100,000 meters" (past 100K just "meters"; nobody signed in, everyone's and "meters, everyone"); the month's mountain and its moon; a strip of water. Then on white: EVERYONE, ROWERS, ROWS, ruled apart. A pull down shows more sky.
- The board: 12/26 ATHLETE and 12/26 PARTICIPANT in ink, THE 100K CLUB in the blue, .25M and 1M in gold, .5M in ink; the split tag from 250K; meters order it.
- The card on the events tab: unchanged from round 2's peak (Fig. 42).
- Settings › Developer › Events tab › The month now exists (round 2's note said it did; the picker section had not landed): New, or As it is. The same two at the page's foot.
- A past month: FINAL where the days left were, every square filled.

Checked on the web build against the read-only stand-in (the live site's public board and stats, the viewer as rower 001): the events tab, December's page and September's, light and dark, the whole page to its foot, the store app's page beside it (figures 52 to 60). Not checked: a phone (the top strip over the head on a real notch, the pull down), a signed-out rower.

ADDED THE SAME NIGHT (he was testing ROW Dev; said in the main ROW session and passed here)
- **Every month a mountain.** "The events are now for the like 12/26, they're now mountains. Also, I want the other events, the other like 11/26, 10/26, and 09/26 — I want those to also be redone as mountains, different ones, and we should have the intention that we select the mountain for this to be modeled after." Built: on the events tab's past side a month that is over wears the same card as the live one (its number, FINAL, his meters, everyone's) over its own peak. The peak is the one its 100K badge already wears (`badges.tsx` PEAKS, his own idea of 11-29, fixed for good): 0926 Denali, 1026 Rainier, 1126 Whitney, 1226 Shasta, then Grand Teton, Half Dome, Hood, Longs Peak, Mount Washington, Pikes Peak, Mount Mitchell, Mauna Kea. One blue for all; the ridge tells them apart. Past 100K the card says his meters alone ("180,000 m"), as the page's head does. The ridges were not redrawn: they are the live badges' own.
- **No slash on the page.** "When we do 12/26, we don't want that slash there. We just want the numbers, so no slash on this page." The rule over the squares says 1226, the heads 1226 ATHLETE and 1226 PARTICIPANT. The app's own head already said 1226, so the page says it twice, 90 points apart: asked.
- Figures 139 to 144 (`.claude/100k-month-looks-round3b-2026-12-16.pdf`). Checked on the web build, light and dark; not on a phone.

HE READ FIGURES 139 TO 144 (12-16, late) AND ANSWERED
- **Every month its own colours and its own season.** "For 0926, 1026, and 1126, they're all blue. They're all blue in like the same mountain. Like the mountain that I'm looking at for 1226, I need that specific to December. And then I need like a different color scheme, a different vibe ... Maybe the October one is ... more of like a fall color with some trees, with some leaves falling ... Maybe this one gets changed, instead of a moon, maybe it's a sleigh comes through, or a Christmas tree, or, whatever, right? We want it themed to that month." This lifts "one blue for every month" for the app's month art (the site's rule in CLAUDE.md stands for the site). Built (`screens/EventArt.tsx`, `MonthScene`): September the last of summer in the Rowtember blue (gold sun, green pines); October fall (burnt orange, turning trees, leaves coming down); November dusk (plum to rose, bare trees, geese going south); December a winter night (navy, the moon, stars, snow, a lit tree among the pines; no sleigh drawn). January to August have a light each and no season drawn yet. The app's head over a month's page takes that month's sky. The dark look stays black and white, the season in grays.
- **The names on the board:** "I like Rowtember participants, 1226 athletes, the 100k club, 0.25M, 0.5M, 1M." Built as ROWTEMBER PARTICIPANTS and 1226 ATHLETES (he said both in the plural this time; the singular was his word the round before).
- **The head says ROWTEMBER, the rule keeps 1226.** "If one gets replaced, it's the top, and that gets replaced to Rowtember ... Let's try it."
- **"I like the 16 days left."** Settled.
- **M2D gets art:** "something Christmassy ... something with presents ... There should be some sort of graphic there." Three presents at the foot of its card (`Presents`), the tall one in the blue of its 2.
- **Race day:** "the theme is like checkered flag plus ... that white on black." A checkered flag on the black card (`CheckeredFlag`), race day 2 and race day 1.
- **When it goes live:** "these new month challenge cards can go live once we again go through them and add art for the old ones." So: one more look from him at the four months, then the gate lifts.
- Figures 158 to 166, in the review feed (`.claude/review/`). Checked on the web build, light and dark; not on a phone.

OPEN, his: the four months' art (go, or what to change); whether January to August wait for their month or get drawn now.

## Round 12-16b · PM5 proof

He read the round's sheet and said, of the verification code a PM5 shows after a piece: "As long as we have the PM5 serial number. Let's see if we can read the verification code over Bluetooth. If we can, let's grab that."

FOUND
- **The 16-digit verification code is not sent.** Neither of Concept2's documents has it: not the PM Bluetooth Smart Interface Definition (rev 1.30), not the PM CSAFE Communication Definition (rev 0.25). Nothing the app does can read it off the monitor.
- **What is sent, and the app did not keep until now:** the serial off the information service (0x0012, 9 ASCII digits; until now the serial came from the monitor's Bluetooth name, "PM5 430343693 Row"); the firmware (0x0014; saved as null until now); the **logged workout** (0x003F: an 8-byte hash of the piece as the monitor logged it, where it sits in the monitor's own log, its size, the erg model); the **"Workout Verified" flag** (0x003C byte 6, upper nibble; the parser was there, but the app only read 0x003C off the multiplexed 0x0080, which it never listens to); and the **verification state** (0x003E byte 1). 0x003E and 0x003F are in the CSAFE document's Bluetooth tables only, "Valid for PM5 V172 – V199.99 … V403 – V449.99": a monitor on older firmware has neither.

BUILT (no screen changes; for everybody with the next publish, not behind devFor: it only saves what the monitor sends)
- **On connect** the phone reads the serial and the firmware (`erg/ble.native.ts` in the background, `erg/ble.ts` before it returns) and the erg's reader keeps them (`erg/model.ts` ErgIdent: kept through a discard, forgotten when another monitor connects). The serial the monitor said beats the one in its name; a monitor that will not say falls back to the name, as before.
- **Three more subscriptions**, 0x003C, 0x003E, 0x003F, last in `erg/link.ts` LISTEN; each one a monitor refuses changes nothing (the links skip a refusal, as they do the belt's), and the connection never fails for them.
- **Parsers** beside the others, in both copies (`mobile/src/pm5/pm5.ts`, `src/lib/pm5/pm5.ts`), with the byte layouts and the document's pages in the comments: `parseAdditionalStatus3`, `parseLoggedWorkout` (the hash as 16 hex digits, most significant first: the order the CSAFE command 0x72 hands it back in), `parseInfoString`; and both on the multiplexed 0x0080 too.
- **Saved with every row the phone logs**, inside the recording the app already sends (`/api/row100k/app/erg`, RowTelemetry.data): `device.serial`, `device.firmware`, and a new `proof` (`pm5/session.ts` TelemetryProof: serialFrom monitor|name, hash, logAddress, logSize, ergModel, verified, verifyState), checked field by field by both copies of the validator. **No schema change**: no column, no table.
- **A row that ends waits for the hash.** From a monitor that has sent 0x003E or 0x003F, the row waits for this piece's 0x003F as it already waits for the summary, at most the same 8 seconds (`erg/useErg.ts` finished, `model.proofDue`). A monitor that never sends them is not waited for.
- `mobile/scripts/proof-check.ts` (`npx tsx scripts/proof-check.ts` in mobile/): made-up bytes through each parser, a piece through the reader into the saved document, and both validators (39 checks).

NOT VERIFIED: everything above needs a real PM5. THE GYM TEST
1. Connect the phone (the build with this) to a PM5, set a short piece on the monitor (500 m), row it to the end and let it log itself. Note the monitor's firmware (Menu › More Options › Utilities › Product ID) and the verification code it shows for the piece.
2. I read the row's recording (GET `/api/row100k/app/erg?id=<recording>`); nothing on screen shows it. It should have: `device.serial` the 9 digits on the monitor and in its name, `proof.serialFrom` "monitor"; `device.firmware` a version; `proof.hash` 16 hex digits; `proof.logAddress`, `proof.logSize`, `proof.ergModel`; `proof.verified` and `proof.verifyState` numbers.
3. **The hash against the code on the screen.** If the 16-digit code is the hash written out (in either byte order), the code is ours after all. If not, the hash still ties the row to that monitor's own log, and the code stays out of reach.
4. No hash: if the firmware is outside the ranges above, update the monitor (Concept2 Utility) and row again; if it is inside and still nothing, that firmware does not send 0x003F.
5. The row logs within a few seconds of the end, as before (at most 8 seconds more, only while it waits for a hash).
6. On an Android phone: the force curve and the heart rate still come through (some older phones have 15 notification slots; the new three are last so they are the ones lost, not the rowing figures).
7. A second, older PM5 if one is there: connects, rows and logs as before, with no hash.

OPEN, his: whether the hash or the verified flag should ever show anywhere (a mark on a row, the board); whether a row with no proof should count any differently (built: no difference).

## Round 12-16b · The log screen, one screen (LOG)

He reviewed round 12-16's PDF (Fig 1–11, the connect page and the connected screen) and asked for one screen: "one screen: connect, then workout, then race"; "combine Fig 1–3 with Fig 4". Live screens, changed in place (no new gate); ROW Dev gets it first. `screens/ConnectPage.tsx` is the whole of it now; `Connected.tsx` keeps only ROW Dev's looks 2–4.

**One screen, top to bottom.** The telemetry card; the connect section (Connect your rower → the list → Connecting → the PM5 and the workout); the races' door; Log by hand (until a PM5 is connected). Once a PM5 is connected the app's bar and tabs go (as before, `App.tsx monitor`) and the page has its own ← and the connected mark; nothing else moves.

**The telemetry card.** "'Connect your rower' telemetry card: liked. '0 rowing now / 1 rowing now': fine." Kept: the curve, TELEMETRY, the ?, ROWING NOW big. "The 'December · your meters · your rows' card: why is it there? Stats page already has it. Drop it." Gone, and with it the next race (it moved to the races' door). "Don't put the ROW logo+name right next to the telemetry ROW logo+name — one is enough; this screen indexes on telemetry": the big ROW lockup of the old connected screen is gone; once connected the card's head drops its curve too, so the one ROW mark is the connected mark's.

**Connect, right here.** "Tapping Connect searches RIGHT THERE — not a 'Got it' diagram. The found-PM5 list module ('tap your PM5') sits inline on this screen. If nothing is found: 'No PM5 found — follow the steps above' and the instructions show." The blue button becomes the list in place (ROW Dev's two dummies first). After 8 s with no real PM5 the heading says No PM5 found and the three steps open under it with their pictures (step 1 "On the PM5, press Connect. Close ErgData.", 2 "Tap your PM5 when it shows here.", 3 "Set a workout and row."); it keeps looking, so a PM5 that wakes late still appears. In ROW Dev the dummies stay listed over "No PM5 found". The same steps show under a Bluetooth error. The ? still slides up the steps.

**One connect call.** "NEVER more than one 'connect your rower' call." Here the blue button is the only one; "CONCEPT2 PM5" under it (· TELEMETRY dropped: the card says it). The races page's own Connect buttons are the races round's.

**The PM5's state, as soon as connected.** "Show the erg's state as soon as connected: workout already set? meters being rowed? status." A strip, ON YOUR PM5, reads the monitor's general status (0x31, `erg.said()`) every time it speaks: the workout it is set to in words (`erg/workout.ts pieceWords`: Just row, 5,000 m, 20 min, 30 s intervals) and where it is: Ready, Piece over (with the meters rowed), Rowing, or Listening until its first word. A PM5 already in a piece never shows this: it is joined where it is, nothing written (12-16's mid-row join, unchanged; checked again with PM5 DUMMY · 5K UNDER WAY).

**Send to rower, read back, then Row.** "'Row' → explicit 'Send to rower' (or 'Set rower'); then READ BACK that it's set; then 'Row'." The button says SEND TO ROWER; it writes the workout (`sendWorkout`, which already re-sends once if the PM5 says another kind) and then reads what the PM5 says after the write: the strip turns ✓ Set, "✓ Set on your PM5" sits over the button, and the button is ROW, which opens the monitor. A PM5 already waiting on the very workout picked is Set from the start (ROW straight away). If it says something else: "Your PM5 says 2,000 m. Set it on the monitor.", SEND AGAIN, and a quiet ROW ANYWAY. If it says nothing after the write: "Sent. Your PM5 didn't answer." and ROW (the rower sees his monitor). Changing the pick after a send goes back to SEND TO ROWER. A demo row is not written to (DEMO in the strip). The dummy rower answers as a PM5 would (it says it is set to whatever was last sent to it, `useErg.ts`), so the whole of it can be walked through in ROW Dev.

**The picker, a design pass.** "Picker UI 'a little programmer-y' — needs a design pass." What read as code: kinds in capital typewriter letters, "30/30 ×8", "20:00" for twenty minutes, square boxes, a row of ON / OFF / ROUNDS fields. Now: the kinds are a rounded switch in plain type (Free, Distance, Time, Intervals); the workout big in plain words ("20 min", "1 hr", "8 × 30 s" over "30 s rest"); three picks and Other as rounded tiles, Other opening its own box under them with the number pad; intervals as three lines, Work (Time | Meters), Rest, Rounds, each a − and a + round its number (the number can still be typed; Rounds at 0 says Open). The race director's Set all and the ergs-on-this-phone sheet use the same picker and get the same look.

**The races' one door.** "The 'Next race' callout: liked. That section becomes THE way to the race browser: 'N races open' / the next one. (Fig 4's race button takes this place.) Fix 'in 3 minutes 9 in'." One black bar under the connect section, before and after connecting: RACES · 8 open ›, and under a rule "NEXT 5,000 m · starts in 3 min · 9 rowers" (over an hour: "starts at 2:30 PM"; another day: "Tue 2:30 PM"). It opens the races page (`RowScreen` racesOpen, unchanged; the page is the races round's). The old "in 3 min · 9 in" ran the count of rowers into the clock; the wording fix went in its own commit first.

**The connected mark.** "Connected indicator (top right): too big. Drop the word TELEMETRY; white-on-black logo + PM5 serial + a flashing light (green or white). Must still be where you disconnect." A 32-pt black chip: the white curve, the PM5's number ("PM5 430123456"), a light that flashes (on, off; green, white in the dark look, red and still once lost). A press slides up the same sheet with Disconnect; its chip lost the word TELEMETRY too.

**Looks.** "Fig 10 (big off-centre ROW logo): no. Fig 11 (large TELEMETRY PM5 W): no." Looks 5 Night and 6 Badge are gone from Settings › Developer › Connected screen; a phone that kept them is on look 1. He picked look 1; look 1 is now this one screen ("One screen" in the picker). 2 Panel, 3 Two doors and 4 Race first stay for ROW Dev, drawn with the new mark, strip and picker.

Checked on the web build against the sandbox (shots/1216b-log, 20 figures): the log page light and dark, the ? sheet, looking with the dummies, No PM5 found (admin with dummies, and a rower with none), connected on the dummy (Just row already Set), Distance 5K → Send to rower → Sending → ✓ Set → Row → the monitor at 5,000 m to go, the mark's sheet, intervals, Time › Other, the mid-5K dummy joined at 2,417 m, the races' door opening the races page, Settings › Developer's four looks. Not checked: a real PM5 (Bluetooth, its status on connect, the read-back of a real write, the light on a real drop); the "Not set" and "No answer" branches (the dummy always answers yes; they are read in code only).

## Round 12-16b · Races: the events tab, the races page, starting a race, race day's waves

Asked (the owner's review of the 12-16 PDF, the evening of 12-16, section B's browse / create / events-tab notes and section D; Fig 24–46 of that PDF). Code: `screens/Events.tsx`, `screens/eventsLook.ts` (usePast), `screens/RaceCards.tsx`, `screens/Races.tsx`, `screens/Lobbies.tsx` (OpenSheet), `screens/RaceDayEvent.tsx`, `App.tsx` (the head's clock and the ←), `screens/Connected.tsx` (one line: Start opens the room); the site's `row100k/lobbies.ts` (waveLobbiesOf), `api/row100k/raceday2/remote`, `api/row100k/app/lobbies` and `lobbies/races`; `scripts/raceday-waves.mjs`. Live code, as the brief says: the screens changed in place, no new gate.

**Pull to refresh** ("a new race only popped in after waiting"). The events tab pulls: every read it makes again at once (the races, the boards, M2D, race day), the cards' faces and leaders too.

**Make a race from the tab** ("A make-a-race CTA (at least when empty)"). On the Races side with nothing on: "No races on." and START A RACE, big and blue. With races: a quiet outlined + START A RACE at the foot of the list, under what is on, so a rower looking for a race to join reads the races first (my call; he asked for it at least when empty). Either one opens the start sheet, and the race made opens its room.

**Now or past, one page** ("History: past events and races in the SAME card format as current. History button toggles the same page between now and past (not a separate page). Today it opens a separate page and the history button turns into the bell — no way back"). The clock at the head's right turns the tab to PAST (the head's word) and, filled black, is the way back to OPT IN. The Switch stays: Events past are the event cards (the months over, race day 1 black, M2D once over); Races past are the race card itself, its day where the countdown was, race day's black kept, and a line at its foot: the rower's place and time ("3rd of 10 7:42.1"), else the winner ("1st · Yuri · 6:45"). Read from the races route's history (the rower's 90 days and everyone's 14), only what is over; what is on the water stays on the now side. The separate History and Past pages are no longer opened from the tab.

**The races page, one ←** ("two back arrows (app top + races) → one; back on Races goes to the log screen"). With no PM5 on, the app's head (← LOG) is over the page; its ← now closes the races page first (`Races.tsx racesBack`, asked by `App.tsx back`) and the page draws no ← of its own: RACES and + START. With a PM5 on, the app's head is down (the monitor's screen), so the page keeps its own ←. A swipe right still goes back.

**No connect on the browser** ("NEVER more than one 'connect your rower' call; the race browser has none"). The cards carry OPT IN once a PM5 is on and no button before it (the card opens the room, where the PM5 is connected); the empty page is "No races right now." and START A RACE.

**Filters** ("Browser filters later: length; starts within 5 / 30 min"). One row of chips under the code: In 5 min, In 30 min, then each length a listed race has (1K, 2K, 5K …); one of each at a time, pressed again to let go; a window leaves out the races on the water. "None of those" when nothing is left.

**Start a race** ("Create: NO repeat. Drop the 'in 1 / 5 / 15 min' chips — just a date-time. Drop 'today 11:14 a.m. · in 1 minute' at the bottom; show 'starts in X' somewhere. Keep distance + suggested distances. Public/private: good. Remove the race-day flag"). The sheet: START A RACE; "Starts in 8 min", big, once, where STARTS AT was (it moves with the clock; "That time has passed" in blue when it has); the wheels (day, hour, any minute, AM/PM; the first start the next five-minute mark at least five minutes off); distance and its picks; name; who can join. No repeat, no quick chips, no line under the wheels, no race-day switch (gone from the lobbies route too). A start the site refuses says the site's own words ("That's 10 races today. You can start another tomorrow.").

**Straight into the room** ("Skip Fig 27 (code + follow link page after Start): Start goes straight to the race room (Fig 28)"). START THE RACE closes the sheet and opens the race's room, from the races page, the events tab and the connected screen; the code and the follow link are the room's share (ROOM's part).

**Race day's waves are races** ("Make race day lobby 1, waves 1, 2, 3, 4 with their start times as normal races (public, joinable remotely). Link each wave to its race in the back end; no special race-day flag in create. Same flow a normal person uses"). `scripts/raceday-waves.mjs` reads race day 2 from `row100k/raceday2.ts` (RACE2: the four waves, 5,000 m) and makes each wave an ordinary public race ahead of the night — "Race day 2 · Wave 1 · Singles", its gun the wave's — with its heat line as every race, race day's black card (`kind.<id>`), and the link both ways in the lobbies' settings (`wave.<slug>.<n>` → the race, `waveof.<id>` → the wave; no schema change). Idempotent: a linked race is kept, mended only before its gun; a cancelled one is made again; nothing deleted. The director is the race's host, not a racer in all four (the card's "You're in" now means in it). The race day page (ROW Dev) opens a linked wave, and LIVE NOW, as the race's room; an unlinked wave opens as before. Run on the sandbox only; production is his (`node --env-file=<env> scripts/raceday-waves.mjs`, then `--write`). The waves found, for him to check: 1 Singles 6:15 PM, 2 Doubles 6:55 PM, 3 Singles 7:35 PM, 4 Doubles 8:15 PM, Saturday, January 30, 2027 (Las Vegas), 5,000 m each. A race six weeks off read "Sat 6:15 PM"; a race a week off or more now shows its date ("Jan 30 6:15 PM").

Checked on the web build against the local sandbox (admin and a non-admin): the tab now and past both sides, the clock there and back, the empty Races side, START A RACE from the tab into the room, the races page's one ← back to the log screen, the chips, the start sheet light and dark, Start into the room, the ten-a-day refusal's words, the night's four waves and wave 1 opening as a race room, the script made then run again (kept). Not checked: the pull itself (a web build draws no pull to refresh; the code is RefreshControl as on Stats), a phone, a real PM5.

Open: the race room says "You're in · Director" for a director who is not in it (race day's waves; ROOM's screen); whether the sign-ups (RowRaceEntry / RowRaceRemote) should put their rowers into the wave's race (now: the night's list and the races are apart; anyone opts into a wave's race in its room).

## Round 12-16b · The race room

He read the race figures of round 12-16 (Fig 24–46) and said, of the room (Fig 28–33):

BUGS, each its own commit, first
- **Share froze the phone.** "Share → 'Send the follow link' → close the sheet → whole screen frozen, nothing tappable, must kill the app. Reproducible every time." The room's share sheet was a see-through Modal over the room's full-screen Modal, and SEND THE FOLLOW LINK put iOS's own share sheet over both (React Native presents it from the topmost controller). When ours went while iOS's was still up or on its way down, React Native's dismiss (`RCTModalHostViewComponentView dismissViewController`, which calls `dismissViewControllerAnimated` on our sheet's controller) took the controller above it down instead, as UIKit does, and marked ours gone: an empty, see-through, full-screen view left over the app, taking every touch. Found by reading React Native 0.88's iOS modal and share code; not seen on a phone. The big button now copies; nothing native comes up over the room's sheets. (`Fix:` commit.)
- **A race nobody is in stayed live.** "In a live race, ← Back → Discard → landed on a live view 'nobody on the water yet · 0 racing'. A race whose rowers all left should go away (not listed live / ended)." The site ended a race only when someone came home, at the time limit, or ten minutes after the gun with no boat at all; a discarded row's quiet boat kept it live, and the director could not leave their own race. Now (`lobbies.ts judge`) a race with nobody in it is over at once, `why: "left"` (EVERYONE LEFT on its results); the lists judge a live race with nobody in it as they read it; the director may leave; the history calls a race the site has ended done. (`Fix:` commit.)

THE ROOM (`RaceRoom.tsx`)
- **The order.** "1 the clock (starts in), 2 distance, 3 title, 4 who's in." STARTS IN and the time to the gun, biggest; the distance; the name; RACERS · BEST with N IN. The clock time only when the name does not already say it. "5,000 m shown twice ... once": the foot no longer repeats the distance (only a wrong one on the PM5).
- **His name, not You.** "His name, not 'You'." Every row a little in from the edge ("More padding left/right on the table"); every row, his own too, opens the profile the app opens everywhere ("Tap any row (incl. himself) → profile").
- **Connected, said.** "Where does 'rower connected' show?"; "Disconnect the rower also reachable here." The foot: a green dot, the PM5's name, CONNECTED · SET (or not set, or set to the wrong distance and SET IT TO …), and DISCONNECT.
- **× lowers.** "'Tap again to leave' reads like opting out. X just lowers the room; keep browsing; the bar brings it back. Opt out = its own explicit button." × closes the room and the rower stays in; OPT OUT is a button at the foot (a director may opt out of racing too and still direct). A racer on the water looking at the field gets their monitor back from ×: the room is where their PM5 races.
- **The race bar** (`live/RaceBar.tsx`, on the tab bar where the row in progress rides; it gives way to that one). "A bottom status bar (like the mid-row bar) when opted into a race starting within ~5 min; tap → that race room." The next start first, with the time to it; a race on the water says LIVE; +1 when there is another. Thirty seconds out the room comes back up by itself (not over another race's room or a row being rowed).
- **Two races at once.** "Can opt into many races; can't race two at once (2:00 and 2:30 overlap must be clear)." A race this rower is in that would still be on the water (at 2:30 /500 m) when this one starts, or the other way round: OVERLAPS YOUR 3:48 PM RACE (LUNCH 5K). YOU CAN ROW ONE., in the room, above OPT IN or OPT OUT. The phone races the race whose room it is in at the gun; the other goes on without it, and the rower is not on its board.
- **Thirty seconds.** "Bigger warning at 30 s if not connected: 'not connected by the start = you don't race'. The 15 s countdown: good." NOT CONNECTED in red, NOT CONNECTED AT THE START = NOT RACING, CONNECT YOUR ROWER under it; for a rower not connected the foot stays up through the fifteen seconds (the warning and CONNECT, nothing else) with the seconds above it.
- **Share.** "Most people copy a link to send. Simplify to copying the follow link (watch online or get the app); the code can live in share. No TV/stream on the share menu (keep them in settings)." One button, COPY THE FOLLOW LINK; the race's code by the word SHARE.
- **Buttons, not links.** "Cancel the race: a button, not a text link. Prefer buttons over text links generally." CANCEL THE RACE, OPT OUT, DISCONNECT, DEMO ROWER are buttons.

THE ERGS ON THIS PHONE (`RoomErgs.tsx RaceErgs`, `erg/roomErgs.ts keepSet`; ROW Dev, admin, as before)
- "One flow, erg by erg: 'N ergs with nobody on them / add an erg' → add erg → assign a rower → the race's workout is sent to that erg automatically → read back at ~30 s and ~15 s before the start and re-set (reset) if needed." ADD AN ERG: the next free erg, the PM5s in reach to tap, then straight on to WHO ROWS ON IT. Each erg a card: its number, its PM5, CONNECTED, the rower (CHANGE), and the race's piece as the monitor reads it back: SET · 2,000 M, SENDING, NOT SET · SENDING AGAIN. Sent as soon as an erg has a monitor and a rower; sent again ten seconds on while the monitor does not say it; read again at thirty and at fifteen seconds and sent again if it is not set; nothing sent in the last five seconds or after the gun. It runs with the screen closed.
- Dropped: "show on the race" ("a connected erg always shows"), HEATS, "remove fake rowers", a second opt-in button. A fake PM5 for trying it on a laptop is an entry in the list of monitors (ROW Dev), not a link.

NOT CHECKED (no phone, no PM5 here): the freeze's cause on an iPhone (read, not reproduced); a real PM5 reading back a distance sent to it (`model.ts targetM` off its general status), and several real PM5s on one phone; the room coming up by itself at thirty seconds on a phone in the background.

## Round 12-16b · The end of a row, and watching a race (END)

Owner, 12-16 evening, reviewing the round's PDF (Fig 34–41, 70–88). The screens are live; the look pickers stay in ROW Dev.

**The bug: Discard in a race.** "In a live race, ← Back → Discard → landed on a live view 'nobody on the water yet · 0 racing'." Discard dropped the row and then left the race room open as a watcher's. Now a race's Discard does what a discarded row does: the piece dropped with the PM5 kept (`erg.drop`; a web demo lets go as before), the rower out of the race, the room shut, the races page under it shut, the log screen in front (`src/toLog.ts`: RaceRoom says it, App.tsx opens the log, RowScreen.tsx drops its races page and room). Its own `Fix:` commit. Log is as it was (the row logged, then the race to watch). That a race whose rowers all left stops being listed live is the server's (ROOM).

**The END page: look 2 for everybody.** "End look 2. Simplify to LOG / DISCARD — drop 'Just its analytics'. Fig 76 in look 2, keep Add photos / Done after logging." One look now (`screens/EndRow.tsx` EndPage; the picker and `endLook.ts` are gone): the row on the black TELEMETRY card, METERS and TIME; under the thumb DISCARD | LOG side by side, LOG blue and a little wider, DISCARD red and asked twice (the second press is the red-filled SURE?). Logged, the card wears a green ✓ LOGGED in its corner and the two become DONE | ADD PHOTOS (Fig 76's, on the ticket). Logging, Not sent yet and Not logged are said under the card. "Just its analytics" is gone from the END page (a demo's Log is a pretend log, and DONE goes to its page as a real row's does). On its side the card is left and the buttons right.

**← BACK's sheet.** "← Back: Fig 77 (modal at the bottom)"; "← Back sheet should animate (slide), not pop. Drop 'Keep racing' (tap outside closes)." One look (EndSheet): from the foot, LOG OR DISCARD?, the meters at stake big with the time, LOG n M blue, DISCARD red. No Keep rowing and no Keep racing: a tap off the sheet slides it back down, and that is the way back to the monitor. It slides up over 300 ms (an ease-out) while the shade fades in, and slides down the same way. The race's OPT OUT (RaceRoom.tsx, which was a plain view that popped, with three buttons) is this sheet now, headed OPT OUT · LOG OR DISCARD?. On its side it is a card in the middle (layout.ts sheetLook).

**Watching a race: the words become a graphic.** "Top text block (race clock 28:02, 300 racing, home, limit an hour; race day 2 · test singles · 5,000 m · started · 0 in the room · 6 remote): cut; what stays becomes a graphic, not text. No big 'N s ahead of this person' — the list shows it." The spectate screen (RaceSpectate.tsx, drawn by the race room and race day's waves) opens on one graphic over the field: a stopwatch and the race clock at the left, a rowers glyph and how many are on the water at the right (a chequered flag and how many are home once anyone is), then the course: 0 to the finish post, a tick a boat (home boats in ink), the leader a ringed dot with their name over it, the rower's own boat blue, the distance under the post. Gone: the title · distance · started line, LEADER big, AHEAD OF n s, FINISH, the race clock line, the limit, in the room / remote. The field below is as it was (place, ▲▼, name, how far down, finish ↑↓, gap): the seconds ahead are its GAP. The rower's own line shows their name in blue, not YOU ("His name, not 'You'", said of the room). After the finish the results are as they were.

**A race on the water, three looks** (Fig 34: "needs iterations"). Wherever a race card is drawn live (RaceCards.tsx RaceCard → LiveRaces.tsx LiveCardBody: the races page, the events tab, the connected screen), Settings › Developer › Live races (`liveLook.ts`): 1 Course (the pick, everybody's): LIVE in the telemetry mark and the race's name on one line; the course under it, the leader's dot where they are with "XENA · 4,240 m" over it (their time once home); under the line at the left who is in (three faces, the rowers glyph and the count), the distance at the right under the finish post. No "LEADER ·" line, no "· 300 rowers" words. 2 Meters: the leader's meters big over the race's distance, a bar under them, the name and the leader's first name, the count. 3 Ticker: one short line a race — a red live dot, the name and the distance, a small bar, the leader's meters — so eight live races fit a screen.

**The races page, three looks** (Fig 41: "needs a better live interface; maybe tabs Live / Upcoming"). The page's list (Races.tsx → LiveRaces.tsx RaceList), the same picker: 1 Tabs (the pick, everybody's): LIVE · n | UPCOMING · n, one or the other, a red dot on LIVE when anything is on the water; the page opens on UPCOMING when there is a race to opt into (it is what the page is for), else on LIVE. 2 Strip: the live races across the top as a swipe, the upcoming under. 3 One list: as it was, the upcoming then ON THE WATER. The page's head, its code box and its START are RACES'.

Checked on the web build against the local sandbox (the 300-rower simulation and sim races of 12): the race Discard landing on the log screen (Fig 01–02), the three list looks and the three card looks, light and dark, the watching screen, the END page upright and sideways, Sure?, logged, the sheet upright and sideways, light and dark. Not checked: a real PM5 (on the web the race's demo rower lets go on Discard; a PM5 or the dummy stays connected and lands on the connected screen); the sheet's slide on a phone (the web shows the end of it).

## Round 12-16c · M2D's tab, its own art (Fig. 156, built)

Owner, 12-16 night, of the ten drawn looks (Fig. 145–157): "I like figure 156 ... as the M2D item. However, it needs to be M2D like artworkified ... we need to give M2D like its own artwork there"; "we don't necessarily need to show the Concept2 in 10,000 meters, but I do like showing my contribution in meters but above the totals ... we can probably put this in the color ... Meters, dollars, time ... is our 3 stats"; "I like that when we scroll down, we see where it goes"; "logos for Shine a Light, Candlelighters, and Project Inclusion instead of those icons"; "pick a style to go live with, and then show me ... 5 different styles later on."

- **The head** (`screens/M2D.tsx` M2dHead, App.tsx `topBg` → `m2dTop`): M2D's pine green to the top of the app, snow falling, the three presents of its events card piled on a drift (M2dScene; the same presents as EventArt.tsx). Nov 26 – Dec 24 and the days left over a square a day; the rower's meters big, dollars and time beside each other. Signed out: everyone's meters, dollars and rowers.
- **Time** is new on the site's M2D view (`row100k/m2d.ts` `me.seconds`, `me.rows`, the rower's own rows in the window). An older site sends none: the cell says "–".
- **Then on white**, as before: the total, the receipt, the board, joining. Under the board, **where it goes**: the three, each its own logo (`assets/charities/`, taken from each charity's site with his yes), name and line, a tap opening its site; "Yours: …" opens the rower's profile, where the split is changed. No dollars by charity (11-27).
- **His read of it, 12-17** (Fig. 300–302: keep it, "any changes should be super minor"; built as Fig. 304–306, ROW Dev first): "There's like some gaps between the presents and the snow": each pile's foot now goes under the lowest snow along its own width, at any phone's width (M2dScene `pile`). "Let's take the M2D FAQ button out just because there's the M2D FAQ up at the top": the chip under the charities is gone; the ? opens the FAQ.
- **Not drawn**: five more styles of M2D's art; he did not ask for them again on 12-17.

## Round 12-16c · The log screen, one card (LOG)

He tested ROW Dev 12-16b on his phone and read Fig 61–81 of its PDF, the night of 12-16. The screen is live; it changed in place (no gate). The looks for him to pick are ROW Dev's, under Settings › Developer › Connected screen; look 1 of each is everyone's. Code: `screens/ConnectPage.tsx`, `screens/connectSteps.tsx` (new), `screens/logLooks.ts` (new), `screens/WorkoutPicker.tsx`, `screens/LobbyLookPicker.tsx`, `screens/TelemetryBadge.tsx` (ErgSheet), `screens/RowScreen.tsx`, `screens/Connected.tsx` (dayWord), one line of `screens/Settings.tsx`.

BUGS, each its own `Fix:` commit, first
- **A change after a send.** "Change the workout after it's set (e.g. intervals rest) → no new SEND TO ROWER, and ON YOUR PM5 shows the new value though the PM5 doesn't have it." An interval workout's status (0x31) carries one interval's work, not its rest or rounds, so a changed rest still matched the PM5 ("already set") and the strip showed the pick. Intervals are now never "set from the start", every change goes back to SEND TO ROWER, and ON YOUR PM5 is the PM5's own words, or the workout it last took from this phone while it still says so (37e7f65f).
- **Leaving the +.** "Leaving the + (tap Home) flips the screen to the big blue Connect button before it goes ... Keep looking for Bluetooth until the whole screen has closed." The look stopped the moment the log was told to hide; it now stops 320 ms later, once the 200 ms slide is over (6814e169).
- **Every + opens the log.** "Every tap on + opens the main log page (today: + › Races › Home › + reopens Races)." Each opening puts the races page and the arcade's page away (6089859a).
- **Set, once.** "'Set on your PM5' appears twice (Fig 68)". The line over the button is gone; ✓ Set is the reading's word. Only a PM5 that did not take it still gets words over the button (b749946f).
- **The date.** "Races door says 'Saturday 6:15 PM' for Jan 30: show the date when it isn't this week." Six days or more off: "Jan 30 6:15 PM", as the race cards say it; the connected screen's looks 2–4 too (5838d943).

ONE CARD THAT IS TELEMETRY
- "Order: TELEMETRY, RACES, CONNECT YOUR ROWER, LOG BY HAND. Better: fold the connect + the PM5 reading INTO the telemetry module"; Fig 117, the next race attached to the telemetry card, "is the direction". The black card holds, under rules: TELEMETRY (the curve, the ?, ROWING NOW big); RACES · N open › and NEXT 2,000 m · starts at 6:56 PM · 1 rower (the races page's one door); YOUR PM5. Under the card: Log by hand, or, connected, the picker and SEND TO ROWER / ROW.
- YOUR PM5 is, in turn: the blue Connect your rower (the screen's only call to connect: "never two calls"), the PM5s found in its place (STOP a small outlined button), Connecting, then the PM5's number and its breathing light, ON YOUR PM5 big (what the PM5 says: Just row, 5,000 m, 8 × 30 s over "30 s rest") with its word (Ready, Sending, ✓ Set, No answer, Not set, Rowing, Piece over).
- How to connect, drawn in ink, sits on a white inset inside the black card.
- **Disconnect** ("needs a place; current sheet UI not liked; feel free to redo"): a DISCONNECT button on the PM5's own line in the card; no sheet. The mark top right is gone from this screen (the card has the number and the light); RECONNECT beside it once the link is lost. The mark stays on ROW Dev's looks 2–4, whose sheet is redone: the light, CONNECTED, the number big, what was rowed on it, one quiet Disconnect (Reconnect, blue, over it once lost); no Close (a tap above it or a drag down).

THE ? ("after I press the ? on this modal, that's where I should see the PM5 searching ... I clicked, I was confused, I'm looking for it, so here's the instructions"). The sheet draws how to connect in the look picked and, under it, the phone looking: Tap your PM5 and the PM5s found; a tap connects and the sheet goes down. On a phone not looking, opening it starts the look; connected, it says the PM5's number and Connected. It lists; it does not add a second Connect button.

HOW TO CONNECT, FIVE LOOKS ("give me the 5 different ways we can present these ... maybe just 'here's what your monitor looks like, here's the button to press'"): 1 The monitor (everyone's: the PM5's face drawn big, its menu with CONNECT lit, the key beside it ringed; "On your PM5, press Connect." under it); 2 One line; 3 Three steps (the old 1-2-3 with small pictures); 4 Photo (the grey case, the greenish screen, round keys, the key ringed in blue); 5 Two pictures (the monitor, "1 Press Connect" › the phone with PM5 in its list, "2 Tap it here"). As before: the screen is a sketch of the menu, no maker's logo, no Bluetooth rune.

NO PM5 FOUND GROWS IN ("fine to show after a while, but it should GROW in (animate), not pop; a couple of versions"): after 8 s with no real PM5 its height opens from nothing while it fades in (1 Grow, everyone's, 420 ms); 2 Slide also comes down from under the list; 3 One by one brings the heading, then the steps.

THE PICKER ("Time/Meters for interval work → one control, somewhere better; Work as clean as Rest and Rounds"): a line of its own at the top of the intervals box, Work in [Time | Meters], in the grammar of the lines under it; Work is then a word and its − number +, as Rest and Rounds are.

WORKOUT OR RACE ("Maybe a 'workout or race' pre-select — give me a couple options to look at in dev; the current version is good enough to go live"): 1 As it is (everyone's); 2 Switch, WORKOUT | RACE over the picker, Race listing the next three open races as the race cards draw them (OPT IN, the room) and All races; 3 Two doors, WORKOUT and RACE tiles, nothing under them until one is picked.

FIG 76 IN THE PDF ("show screenshots of the connected-screen looks (Panel, Two doors, Race first)"): shot this round, unchanged but for the redone sheet.

Checked on the web build against the local sandbox (shots/1216c-log): every state of the card, light and dark, admin and a rower; the five how-to looks in the ? sheet and under No PM5 found; the three grow looks mid-animation and in; the three workout-or-race looks; a 5K and an 8 × 30 s sent and set, then the rest changed (SEND TO ROWER again, the reading unchanged); Disconnect; the connected looks 2–4 and their sheet; the Settings page; leaving the + mid-look; + › Races › Home › +. Not checked: a real PM5 (its read-back, a real link lost), the ? starting a look on a phone (the web has no scan list), the slide out on a phone.

## Round 12-16c · The race room

He tested ROW Dev 12-16b on his phone and read Fig 101–115.

BUGS, each its own commit, first
- **Races he opted out of, still listed live.** "In ROW Dev he sees 2 races he opted out of still listed live." The 12-16b fix ended a race only when nobody was in it at all. A race whose other rowers had opted in and never connected waited ten minutes after the gun for them (`judge`: no boats → `empty` at ten minutes), and one whose boats had all gone quiet with nobody home waited for its time limit; the lists judged neither, and the races page's past/live read never judged at all. Now (`lobbies.ts judge`) twenty seconds after the gun the racers are the ones the race has heard from (connected by the start or you don't race), a race whose every boat has been quiet two minutes with nobody home is over (`left`), and the lists and the history judge every live race as they read it. (`Fix:` 73db9601.)
- **The director "in" all four waves.** "He shows as 'in' all four race day waves ... The director is not a racer unless they opt in." The waves are his to direct (`scripts/raceday-waves.mjs` puts no one in them), but the races page, the connected screen's race list and the event page read `mine === "host"` as in, so there was no OPT IN for him and the card read as his. One test now, `Lobbies.tsx youIn`: joined, or the director among the rowers. (`Fix:` 863a820b.)
- **A long name pushed Done off.** "Settings with a long race name (Race day 2 · Wave 1 · Singles): the UI shifts, Done is off screen." The add sheet's head ("ADD TO RACE DAY 2 · WAVE 1 · SINGLES" and DONE in one row) had no room to wrap; the name wraps now, two lines. The race's settings page wraps its name too (Fig 12). (`Fix:` 8800b5ff.)

THE ROOM (`RaceRoom.tsx`)
- **A pushed screen.** "A race opens sliding in from the RIGHT and closes with a swipe (like a pushed screen), not from the bottom." `live/SwipeBack.tsx` slides it in, follows a finger to the right, and × slides it out the same way. From the events tab the page under it is bare (`App.tsx EventPop bare`), so the list shows as it goes.
- **No search on entering.** "Entering a room not connected: don't start searching for the PM5." The + screen under the room may be looking for PM5s; the room does not show a look it did not start. CONNECT starts one.
- **Opt in first.** "OPT IN WITHOUT A ROWER CONNECTED must work (race day: opt in now, show up and connect later; a row at night). Connected by the start or you don't race." OPT IN is the big button whether or not a PM5 is on; CONNECT YOUR ROWER under it. Connected later, the race's piece goes to the PM5 by itself once.
- **The lockout: fifteen seconds.** "A lockout before the gun (5–15 s, enough to send the workout and read it back): not connected by then → automatically opted out → spectator." Fifteen: the room goes quiet at fifteen already, so everyone still in then is connected; and the piece has ten seconds to be sent and read back before the last five, when the ergs send nothing (`erg/roomErgs.ts keepSet`). One constant on the site (`lobbies.ts LOCKOUT_MS`), said to the phone as `lockoutAt`. Fig 113's state (counting down, not connected) no longer happens: they are out.
- **The warning: a minute.** "Not-connected warning: when (1 min out?). Show the countdown timer in red in the not-connected box. Two actions: CONNECT or OPT OUT." Sixty seconds before the gun, not connected: NOT CONNECTED and the seconds to the lockout in red, CONNECT and OPT OUT. The race bar brings the room up at a minute for a rower not connected (thirty seconds connected, as before).
- **Out, on the site too.** "Remote opt-in who never connects → dropped at the lockout." `lobbies.ts dropAtLockout`: the first read of the race at or after the lockout (anyone's: a watcher, the lists, the room) takes out every racer the race has not heard from in the last twenty seconds, and keeps who and when (`dropped.<id>`). Their room says NOT CONNECTED IN TIME. YOU'RE WATCHING.
- **One race at a time.** "Overlap: DON'T allow the opt-in. Say: you're already in <race> at 3:50 · 5K — a banner that opens that race, where you can opt out. Only one race at a time." In place of OPT IN: YOU'RE IN, the race, its time and distance, ›. Pressed, that race's room (× back). The site refuses the join (`lobbies.ts clashFor`, the room's rule: still on the water at 2:30 /500 m).

ADD ERGS OR ROWERS (`RoomErgs.tsx RaceErgs`, `RaceDirector.tsx RaceSettings`)
- **One entry, every rower.** "Settings: ONE entry 'Add ergs or rowers' ... add ergs (can add 5 with nobody on them); a rower needs a free erg; remote rowers invite themselves with the code (share)"; "Any user may add ergs to their phone for a race (not only admins)". SETTINGS is in the room's head for its director and for anyone in the race; ADD ROWERS and ERGS ON THIS PHONE (ROW Dev) are one entry. ROW Dev's fake PM5 stays the admin's.
- **One card per erg, fewer buttons.** "One card per erg (erg + rower), fewer buttons: remove the rower → 'Assign a rower'. Clear count (N ergs, M free)." The erg, its PM5, CONNECTED, DISCONNECT; under it the rower and the piece as the monitor reads it back, REMOVE; or ASSIGN A ROWER. An erg is added with nobody on it.
- **Whose phone.** "See which rowers are on my phone vs someone else's." The picker says where each rower rows now (own phone, or erg N on someone's phone); the screen lists OWN PHONE (connected or not) and OTHER PHONES; the room's list tags ERG 1 · THIS PHONE or ERG 1 · MIKIAN MUSSER'S PHONE. Remote rowers: the code, and COPY THE FOLLOW LINK.
- **Remote to in person, kept.** "A rower opted in REMOTELY can be put on an erg in person: move them from remote to in person, and keep track of it." The site keeps one book a race (`lobbies.ts ergsOf`, setting `ergs.<id>`): who is on which erg of whose phone, `from: "remote"` (they had opted in themselves) or `"added"`, when, and every on and off since. While they are on an erg, that phone races for them; their own phone is told so and does not.
- **Buttons, not addresses.** "TV link, stream overlay, follow link: no URLs shown, just buttons." LINKS on the settings page: COPY (and OPEN for the TV wall and the overlay). CANCEL THE RACE is red.

NOT CHECKED (no phone, no PM5 here): the slide and swipe on a phone (seen in the web build only); the piece sent by itself after a late connect, on a real PM5; two phones with ergs in one race at once (checked on the site by calls, not two screens).

## Round 12-16c · Watching a race, and the end of a row upright (WATCH)

Owner, 12-16 night, testing ROW Dev 12-16b on his phone and reading the 12-16b sheet (Fig 114, 124–138). The screens are live; the look picker stays in ROW Dev.

**The block over the field.** "Fig 125's view is the one. A highlight block up top in the little compartment boxes used on other screens: the leader, their meters, their expected finish; the race clock; the number racing. No footnote metadata (race clock / racing / home / limit as small text) — give each a place." The boxes are the monitor's (live/Monitor.tsx): a rounded edge, 2 pt rules, a small grey label over a big black figure. RaceSpectate.tsx `Highlight`, over the course and the field, wherever a race is watched after the gun (the race room, the director's view of it, race day's waves): LEADER (their name, a ringed dot beside the label as the leader is on the course; blue when it is the phone's own rower), METERS (the leader's), EXPECTED FINISH (the leader's, at their average so far, as the monitor reckons it), RACE CLOCK, RACING, HOME. Once the leader is home: WINNER and FINISHED IN. The stopwatch / rowers / flag line over the course is gone into the boxes, and so is the name over the leader's dot (the block says who). Race day's waves had an older head of their own on the water (RACE CLOCK big, LEADER, n m to go, You · 3rd of 12): gone too; the block is the head. Their finished wave keeps its WINNER head and podium, and the block is not drawn over it.

Three ways in Settings › Developer › Watching a race (`watchLook.ts`): 1 Leader first (the pick, everybody's): the leader across the top, METERS | EXPECTED FINISH, then RACE CLOCK | RACING | HOME. 2 Clock first: RACE CLOCK big with RACING and HOME beside it, then the leader, then METERS | EXPECTED FINISH. 3 Six boxes: LEADER | METERS | FINISH over RACE CLOCK | RACING | HOME, all one size, the shortest, so the field starts highest.

**Many racers.** "Must work with many racers." Checked with 12 (the race in 2 minutes), 50 and 300 (the big race simulation, which now takes 50 or 300: Settings › Developer › Simulations). The field opens on the first ten (and your own line pinned under them when you are further down); ALL n then opens fifty lines at a time, NEXT 50 · 51–100 beside LEADERS ONLY, so 300 lines are never drawn at once on a phone. Three-figure places fit their column.

**Each rower's pace: their average.** "Each rower's pace in the list: average pace (instantaneous is OK)." Under each name: "2,952 m · 1:35 avg" (whole seconds, as splits are everywhere). The FINISH column is where they finish at that average (as the block's and the monitor's), and its ↑ / ↓ still says whether they are rowing faster or slower than it right now.

**The END page and ← BACK's sheet, upright.** "END/back sheet sideways (Fig 131, 132): don't show; force portrait for the back sheet and END." On a phone the app is held upright while the END page is the page in front (RowScreen.tsx) and while ← BACK's sheet is up (EndRow.tsx EndSheet; the race's OPT OUT is the same sheet): orient.ts `holdUpright`, which wins over the monitor's and the race room's leave to turn. Leave the END page for the pace and the phone turns again. The sideways layouts are an iPad's alone now (an iPad turns everywhere, 11-29). Everything else about END is as it was.

Checked on the web build against the local sandbox: the three looks with 12, 50 and 300 on the water, the field's foot, ALL with NEXT 50 to the 300th, dark, the picker light and dark. Not checked: the hold upright (the web has no orientation lock; it needs a phone); race day's wave screen with the block (the same component, checked by type only: the race day page's live wave could not be reached on the web build in the time).

## Round 12-16c · Races: the races page, the cards, start and a code, races more than a distance, race day 2

The owner, 12-16 night, testing ROW Dev 12-16b on his phone and reading Fig 82–100 and 116–123 (sections R and RD of his notes). Code: `screens/Races.tsx` (the page, its head, `useRaceDoor`), `screens/LiveRaces.tsx` (RaceList, the strip, `groupsOf`, the live card in the strip), `screens/RaceCards.tsx` (the card before the gun, the past card), `screens/liveLook.ts` (four pickers), `screens/Lobbies.tsx` (OpenSheet), `screens/Events.tsx` (the Races side, the + beside the switch, race day 2's card), `screens/RaceDayEvent.tsx`, `screens/RaceLive.tsx` (RemoteSignup), `erg/raceWorkout.ts` (new), `App.tsx` (the head while the races page is up); the site's `api/row100k/app/lobbies` and `lobbies/races`, `row100k/lobbies.ts`, `prisma/schema.prisma` (RowLobby.workout). Live screens changed in place; the pickers are ROW Dev's.

BUGS, each its own `Fix:` commit, first
- **Race day's races did not show on the races page.** "Race day races should show on the races page (he didn't see them)." On the sandbox they did (the four waves at the foot), so what failed on production cannot be seen from here. What could hide them: the site's list of open races was the soonest fifty and no more, so a race six weeks off fell off it once fifty sooner ones were listed, for anyone not its director. Now the site reads the soonest fifty and beside them the next thirty starting a day or more out (never the simulator's). And the page no longer buries them: upcoming is grouped by when, and January 30 has a rule of its own (below).
- **Start a race only two weeks ahead.** "Start a race: why only 2 weeks ahead? Allow any date." Any day up to a year ahead, site and day wheel. The year is a guard against a wheel spun too far, not a rule for rowers (the ten-a-day limit is the guard on cost). The days on the wheel are made by the calendar, so a day past a change of the clocks is still that day; a day in another year carries its two digits ("Thu, Dec 16 ’27").

THE RACES PAGE (`Races.tsx`, `LiveRaces.tsx RaceList`)
- **The head.** "Races page head: RACES at the top (not ← LOG), START top right." With the races page up, the app's own head reads RACES, ← on the left (back to the log screen, as before), + START blue on the right (`useRacesHead`). With a PM5 on, the app's head is down and the page draws the same head itself.
- **Live, a strip.** "He picked Fig 122 (look 2 STRIP): a carousel of live races up top (cards can be taller), upcoming below. Don't put LIVE on every live card (Fig 121) — the section says it. Liked the course bar filling (Fig 119)." Strip is look 1 now (Tabs is 2, One list 3; the picker's key moved on, so his phone starts on 1). The strip's head says LIVE · n with the red dot; the cards in it have no LIVE mark, and are taller: LEADING, the leader's meters big with their name, the course filling under them, faces and the count, the distance at the post.
- **No chips; time as rules.** "No 1K/2K/5K pills, no In 5 / In 30 chips. Time as horizontal dividers (starting in 5 min / 30 min / later), maybe collapsible." Upcoming is grouped under rules: STARTING IN 5 MIN, IN 30 MIN, LATER TODAY, then a rule a day (TOMORROW, a weekday this week, SAT, JAN 30 further off). Each rule says how many and folds on a press (− / +). Within five and thirty minutes the best first (rankJoinable, as before); after that by the clock.
- **The same screen as the tab.** "The races page and the events tab's races side = the same cards, nearly identical screens." The events tab's Races side draws the same RaceList (the strip, the rules, the cards).

THE CARDS (`RaceCards.tsx`)
- **The piece leads.** "Show the main metric (meters or time; intervals?)." The big figure is the race's piece as a rower says it: 5,000 m, 20 min, 8 × 500 m with "1 min rest" under it (`erg/raceWorkout.ts raceWords`).
- **Before the gun, who is in it.** "Cards need more MEAT and to tell races apart (all read '2,000 m, 2,000 m, 5,000 m'): ... upcoming could show the fastest in the field (top 3, or fastest man and woman)." The site (`lobbies/races ?ids=`) now reads, of who is in, the three best at the race's distance on ROW and the fastest man and woman (the rower's division). Three looks in Settings › Developer › Races: 1 FIELD (everybody's): FASTEST IN · BEST 2K, three rows, place, face, name, time; 2 MAN AND WOMAN: two halves, FASTEST MAN, FASTEST WOMAN; 3 SLIM: the 12-16b card and one line, "Fastest in · Nia 6:38". A race by the clock has no best at a distance to read, so its card shows faces. Race day's cards keep the black.
- **Past looks past.** "Upcoming vs past must look different ... past shows results." A race over sits on the tint, no edge: the day, the piece and the field small, RESULTS at the right; the name; the first three, the winner big, their times (meters where the race is won on meters); YOU and the rower's place under a rule. Race day keeps its black.
- **Past races nobody finished.** (Owner, the same night: "I can probably drop past races where no one rowed. Like if no one completed it, then we can probably drop it.") The site's past lists (the races route's history, the lobbies route's history) leave out any race over with nobody home: emptied, everyone left, nobody finished. Nothing is deleted. Its own commit.

START AND A CODE, AS ONE (`Races.tsx useRaceDoor`)
"Start / join / code: combine into one UI ('what if I never have a code? It's UI I don't need'). Search a code from the events tab's races side. Maybe a + beside the tab title. Options in dev." The page has no code box any more. START (the page's head) and a + beside the events tab's EVENTS | RACES switch (on its Races side) open the door; three looks in ROW Dev: 1 ONE SHEET (everybody's): one sheet, START A RACE | ENTER A CODE at its top, the code one tap in, a big field and OPEN THE RACE; 2 MENU: two choices under the head, each its own sheet; 3 CODE AT THE FOOT: + starts a race at once, a quiet "Have a code?" under the list opens into the field. A code opens the race (the rower asked to it); opting in is in the room, as before.

RACES MORE THAN A DISTANCE (owner, the same night, passed on: "when I'm starting a race, I feel like this menu should be something similar to the menu that I have on this main telemetry page. Like whenever I'm logging a row, I should be able to put in my time, my distance, my interval, because race can be something more than just distance. It can be time.")
- **The sheet.** Start a race uses the log screen's own WorkoutPicker (Distance | Time | Intervals; Free left out), its props only (LOG restyles it). The order: when (the wheels), the piece, then name and who can join over START THE RACE. The name it offers follows the piece ("20 min at 5:50 PM").
- **The data.** `RowLobby.workout Json?` (additive): `{ kind: "time", seconds }` or `{ kind: "intervals", unit, work, rest, count }`; null is a distance race of `meters`, as every race before. On a time or intervals race `meters` holds what a 2:00/500 m rower covers in it, so the time limit (3:00/500 m over it) and the time on the water come out a little over the piece. The site checks it (`lobbies.ts raceWorkoutIn`: a time 1 min to 4 h, work 10 s–1 h or 100 m–10 km, rest to 30 min, 1–30 rounds) and hands it back on every race (`workout`).
- **Who wins.** A distance race: first home. A time race: the most meters when the time is up (the PM5 ends the piece; `boardOf` ranks the boats home by meters). Intervals: work by the clock is ranked as a time race (most meters over the rounds); work by the meter as a distance race (first through the last round). My choice; his call if he wants otherwise.
- **One helper.** `mobile/src/erg/raceWorkout.ts`: `raceWorkout(race)` turns a race into the Workout to send (erg/workout.ts sendWorkout), `raceWords`, `raceUnder`, `raceShort`, `wonOnMeters`, `raceSeconds`. The cards use it; a live card of a race by the clock runs its course on the race clock.

RACE DAY 2
- **Remote, either wave or both.** "REMOTE can join either wave or both: checkboxes, not a radio; then opt in." Each wave of the kind is a box (✓), OPT IN saves the ones ticked (the site took a list already). The time once when it is the rower's own clock, else Vegas and theirs. In person is as it was (a wave given later). Still ROW Dev's (race from anywhere).
- **The iris and M2D.** "Race day 2 card/page: add a white-and-black IRIS on the right (room for it); show M2D meters rowed for everyone and the dollars." The iris is the one the site draws (`/api/row100k/raceday2/card?style=mark`, white on black, RaceDay.tsx Mark); no static iris file exists in public/ or the app's assets, and none was needed. The events tab's race day 2 card has it on the right, and under a rule M2D with everyone's meters and dollars (the M2D route's totals: meters, total). The race day page (it had the iris) has M2D · ROWED · RAISED under its venue line.

Checked on the web build against the local sandbox (admin and a non-admin account; other agents were testing races in the same sandbox, so their races and the race bar of their Evening 2K show up): the head, the strip, the rules folding, the time and intervals races, January 30's rule, the one sheet's three pieces and its code side, a 20 min race started from the sheet (stored with its workout, its room opened), the three door looks, the three card looks, the three list looks, the events tab's same list and +, race day 2's card and page, the remote ticks, past results, dark. Not checked: a real PM5 being sent a time or intervals race (see below), a phone.

LEFT FOR THE ROOM (ROOM's files, wt-race): the race room still says a time race as its `meters` ("5,000 M" for a 20 min race) and sets the racer's PM5 with `setPiece(meters)` (RaceRoom.tsx, the two `s.setPiece(meters)` calls); `erg/roomErgs.ts` arms and keeps the ergs on a director's phone with `{ kind: "distance", meters }`. Each should take `raceWorkout(lobby)` and `sendWorkout`, and read the PM5 back with `monitorMatches`. The racer's results for a time race show their meters (RaceRoom's board).

## Round 12-17 · The log screen, start a race, the heads

- **One screen.** "I like the race first version of the connected screen, and if we can get rid of the first log screen, like if we can combine those two screens, then great." A PM5 coming on no longer changes the page: the app's head (LOG) and bar stay (`settingUp.ts`), the black card stays and gains the next race, big, and the PM5's part turns into what the PM5 says, with the workout under it. The monitor takes the whole glass when the row starts.
- **Race, or your own row.** The first cut had ROWING NOW and RACES as two numbers, Browse races, the PM5 in a card of its own and a ? beside Connect your rower. He sent the old race first look back: "I like this version of the connect screen better ... I don't like showing number of rowers or number of races, and I also don't like the help icon being off to the right of the connect your rower button ... have only a single screen and then have it be close to the screenshot". So: the next race big on the black card, All races at its corner, Start a race; OR YOUR OWN ROW; Connect your rower the full width, Log by hand. A PM5 on: the same page, what it says and the workout in that place, its badge at the head's right (Disconnect in its sheet). No counts anywhere on it, and no ?.
- **Nothing pops.** The race's room is kept empty until it is in, no spinner.
- **The races fly in** from the right over the log (`logSwipe.tsx` SlideOver), and a drag from the left edge takes them away. + always opens on the log: the races are put away as the log goes.
- **How to connect is the monitor** (Fig 179), under No PM5 found, which now comes after 6 seconds. He had not seen it on his phone: should its height never be measured, it is simply there.
- **Looks gone:** connected screen 2, 3, 4; how to connect 2 to 5; No PM5 found 2, 3; workout or race 2, 3. Settings › Developer › Connected screen with them.
- **Start a race.** The time is one line that opens the wheels and closes ("you click on it, it opens, you pick a time, and then it closes"). The name filled in is drawn as text, not the box's placeholder, which the phone spaced out; a time's narrow no-break space before PM is a plain one. Nothing under Public and Private. The code stays in the sheet.
- **Heads are all ink.** "I think we should stop coloring the letters inside of our header ... Let's not color that C. In fact, like let's do that all the places. Let's take it out." Words, rower numbers, months, meters.
- **About a step smaller** throughout: "our UI just looks a little large".

## Round 12-17 · Races

The owner, 12-17, on the races page, the events tab and race day. Code: `screens/RaceCards.tsx` (the card, its placeholder, `useLobbyList`, `useRaceExtras`), `screens/LiveRaces.tsx` (the list), `screens/Races.tsx`, `screens/Events.tsx`, `screens/EventArt.tsx`, `screens/RaceDay.tsx`, `raceday2/remote`.

- **One race card, with a head.** "Too flat, the information is harder to parse because it's so flat ... some sort of detail or depth." The card is lifted off the page (a soft shadow in light, the lifted gray and its edge in dark) and has a solid band across the top: the piece big at the left, when at the right. The band is the state: gray, later; the blue (white in dark), within half an hour; black with the red dot, on the water. Then the name, who is in, and the fastest man and fastest woman on a panel of their own (Fig 227, his pick). Race day's card stays black. A race over has no band and no shadow: the piece and the day, the winner on a panel, the next two, then YOU.
- **No OPT IN while browsing.** "Never more than one of the same call to action on a page." A card opens its race; opting in is in there. One he is in says ✓ You're in. Race day 2's card lost its "Opt in ›" too.
- **At once.** Races "take a visible moment" and the circle "just pops in, pops out, doesn't look good". Every races screen opens on the last list (memory, then the phone's store) and asks the site behind it; the cards' faces and bests are kept by race and asked for while the log screen is up. The first time ever, three cards in the card's own shape, then a 180 ms fade; no circle. A first read that fails says "The races did not load", never "No races right now". The site's list, cards and past ask the database together now, not one after another.
- **Pull to refresh** on the races page and both sides of the events tab, now and past.
- **By time.** Live across the top (Fig 231), then the soonest first, in the races page's groups, the same on both screens.
- **START** is one line in a box its own width (it broke, "STAR" over "T").
- **Race from anywhere is live**, everyone's, on race day 2's page before and after an entry. A wave whose gun has gone reads Gone and cannot be picked, and the site refuses it. Opting in to a wave there opts in to that wave's race, and leaving it leaves it. The web's race wall stays the owner's.
- **No M2D on race day.** "Those are separate events."
- **The checkered flag** "is a little squished": its checks were 11 by 9, now 10 by 10. Everyone's.

Gone: the races page's Tabs and One list, the card's other looks, the menu and code-at-the-foot doors, the live card's Meters and Ticker, the events tab's Sections and Strip, their pickers and `liveLook.ts` (git has them).

## Round 12-17 · The room (2026-12-17)

The owner's review of 12-17, the race room's notes (O), watching (W), heart rate (H) and results (R10). For everybody: no gate, no look to pick.

- **The list and OPT IN read one truth (O5).** Race day 2's first wave had him in its list while OPT IN was offered. Two causes: the room's actions found a rower by number alone, so a number kept in two boards could put the other board's rower on an erg; and coming off an erg never took the rower out of the race. Now a number is always this month's rower, off an erg is out of the race (unless they opted in themselves), and a race left in that state heals as it is read, before its gun (`lobbies.ts` putOut, healLeftIn, strangersIn).
- **The director takes a rower out (O5b).** A × on each racer's line, the director's and an admin's, with a confirm; the site checks who asks. They may opt in again.
- **An overlap is said on OPT IN, not before (O1).** The site's own refusal opens a sheet: you can't join, you're in X; Look at that race, Opt out of it. The banner over the room is gone.
- **NOT CONNECTED and the seconds, on one line (O2)**, at 320 wide too. No "out in".
- **One menu (O3, O4).** Three bars at the top right: the follow link, the wall screen, the stream overlay, add ergs, settings, each only for who may use it. The telemetry mark is in the head while a PM5 is on; YOU'RE IN is gone from there.
- **The ergs page (O6)** lists the ergs on this phone alone, and says who is free when one is given.
- **Watching (W1).** The first look: the leader, their meters, their expected finish, the race clock. The other two looks and their picker are deleted, with the racing and home counts and the course line. The average and the expected finish read seconds fast (meters run on between beats, the clock not); both are off the same moment now.
- **Results (R10)** are laid out as race day 1's: the day, the name large, the podium, then everyone with the time and the pace.
- **Heart rate (H1).** Shown wherever the live numbers are, when there is one, and nothing at all when there is none (255, or a 0): the pace page and the race page upright and on their side, the race's two pages, watching one rower, and a line along a recorded row (`erg/heartAlong.ts`). `mobile/scripts/heart-check.ts` checks the bytes against Concept2's layout and rows a whole simulated piece with a strap and without.

## Round 12-17b · Backyard row, one +, races in search (ROW Dev)

Owner, 2026-12-17: "rowing 10,000 meters on the hour every hour for as long as you can"; "I need the case where people can hop in and hop out whenever"; "track like how many meters people have rowed like during this session". And: "this backyard row is like its own feature ... Not release anything in production that relates to the backyard row."

- **The words.** A yard is one 10K. A good yard is one home inside its hour. "Come and go" (the default): start in any hour, leave, come back; every yard stands alone, so 3, 4 and 5 PM is three good yards. "Last standing": everybody from yard 1, out on a late start (a minute's grace) or a yard not home by the next gun.
- **The page** is the race's black, light look or dark: the time left biggest, then your yards as squares (green good, red missed, white edge the one on, filling), ROWED TOGETHER, everybody with their own little squares.
- **Nobody presses anything at the gun.** The PM5 gets the piece in the rest, the monitor opens at the gun, the row logs itself, the page is back for the rest. Joining mid-yard starts at once.
- **Streams**: two pages opened by their link, no sign-in (a key in the address): full screen, 1920 × 1080, twelve rowers; over video, a bar at the foot and six rowers top right on nothing, for OBS's browser source. No address on them.
- **Meters are checked**: a beat past 8 m a second since the gun is another row's and is refused.
- **The +** is one menu: Workout and Race as two tiles (one lane, three lanes), the rest lines. The tile's ink is `onAccent`: the accent is white in the dark look.
- **Races in search**: near and big takes more room (on now, 6 slots; inside the hour 4 or 3; later 2 or 1), never two blocks without a row of photos or two between them. No races, the grid is as it was.
- **On now in the stories**: a black circle, the piece, RACE or YARD, a red ring, LIVE.

## Round 12-17b · Watching a racer (everyone)

- Full-screen pages are a Modal of their own on Android, so the safe area read there is nought and heads sat under the camera hole: `safe.tsx` gives them the app's own insets. A new full-screen page takes its SafeAreaView from there.
- FIND A RACER over the list past ten boats; a racer keeps their place in the race while the list is cut down.
- Share on a racer's telemetry sends `/race/CODE?racer=…`, the race's page opened on them: their figures, the last stroke's curve, the boats either side. No heart rate on a page anyone with the link can open.

## Round 12-17c · Backyard Row, everyone's meters (ROW Dev)

Owner, 2026-12-17: "I need it to be super easy for people to join and see their meters live, like see their name on the screen. I need the friction removed as much as possible ... an event where people can just join ... their meters count towards a total for the room, but their individual effort is logged, and there's a live leaderboard"; "Any meters that you submit counts, regardless if you're going to the event and clicking on it." Not the yards format above: that one is joined by code and is left as it was.

- **Nobody joins.** While it is open (from its start until an admin ends it, a day at the most) every row logged counts, by hand or from a PM5, and a row being rowed live adds its meters as they come; the logged row then takes the live one's place, never both. An event is a line in the site's `row100k/metersEvent.ts` EVENTS; the first is Wednesday 12-23, 2:00 pm Pacific.
- **Three things on the page**, his: the total, who is rowing now, the board (ten, and your own line under it when you are outside them). One button, Row now, is the app's own +. Before: the time it starts, on this phone's clock. After: FINAL, the total and the board.
- **The ground** (`backyardScene.ts`, the same file on the site): a flat blue sky, two clouds, one green hill; grays in the dark look. Nothing white sits behind the white figures or words: the clouds keep to the sides and under the knots.
- **The string counter** (`stringDigits.ts`, `StringCounter.tsx`): each figure is one string hung from a line with a knot at its end ("I'm pulling down the knot and the string forms the number"). A figure that changes lets its string run out and fall, and the new one is drawn down off the line, its knot leading; figures that stay do not move. One change every five seconds at the most, the ones first, 90 ms a place, so it never chatters. The same numerals on the site's overlay.
- **The stream overlay** (`/row100k/meters/backyard-row?key=…`, the address under Admin on the page): 1920 × 1080 on nothing, the badge top left, the leaderboard right, ROWING NOW at the foot. No address on it.
- **Read at the live strip's pace** (five seconds) while open, half a minute otherwise, not at all while the app is away.
- **The rehearsal**: Settings › Developer › Simulations › Backyard Row, everyone's meters: opens in a minute, 40 minutes in, 5 hours in, over, and Put it back. Ten made-up rowers, the admin's phone alone, a key of its own for the overlay, gone by itself after two hours and never in front of the real one once that is open.
