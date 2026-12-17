# Working rules for this repo

Owner rules that outlast any one task. Add to this list when the owner states a standing rule; quote the owner and date it, as the code comments do.

## New pages start in development

Owner, 2026-10-01: "By default, when there's a new page like that, put it in development unless I say so."

A new page under `/row100k` is not live until the owner says it is. In development means the same gate the other dev pages wear (`src/app/row100k/dev/*`, `shirts/page.tsx`):

- admin-only in production: `if (process.env.NODE_ENV === "production" && !viewer.isAdmin) notFound();` at the top of the page, open in local dev
- `robots: { index: false, follow: false }` in the metadata, and `(dev)` in the title
- linked only from the DEVELOPMENT group of the account menu (`BarAccount.tsx`), never from the rower group, the rail or the landing
- any API route that only that page writes through wears the same gate

When the owner says a page goes live, lift the gate, drop the `(dev)` tag and move the link.

## Two hosts: mikianmusser.com and rowtember.com

Owner, 2026-10-13: "remember that the base URL is mikianmusser.com, not mikian.photos"; "we separate: there's mikianmusser.com, there's also rowtember.com that hosts the Rowtember sites."

The production site is https://mikianmusser.com; Rowtember lives at https://www.rowtember.com, and the middleware sends every /row100k path on mikianmusser.com there. A Google session belongs to its host, so being signed in on one says nothing about the other. Give the owner addresses on the right host; `mikian.photos` is the repository's name, not the site's.

## Live means merged to main — never a Vercel preview

Owner, 2026-10-13: "Never send a Vercel preview. Always just make it live." Later the same day, on the Hyrox board: "let's just make it live so there's no more gated behind admin or anything like that."

When the owner says make it live, merge to `main` so it deploys to mikianmusser.com, lift the development gate, drop the `(dev)` tag and put the link where the public finds it. Do not hand him a Vercel preview URL: Google sign-in does not work on preview hosts. A new table reaches production through the build (`scripts/db-push-prod.mjs`: `prisma db push` on a production deploy only, never with `--accept-data-loss`); a change that would drop data fails that build on purpose and is the owner's to run by hand.

## Every sign-up emails the owner

Owner, 2026-10-13: "Give me an email every single time someone signs up."

A sign-up or entry route (Longhorn LMS, the Hyrox board, race day) calls `sendOwnerNotification` on every save — new and updated — and logs, never surfaces, a failed send.

## A push replaces the email

Owner, 2026-11-26: "anything that I get a notification for, like a push notification for, I no longer need an email for."

Where the owner gets a push on his phone (`notifyOwner` in `src/lib/rowNotify.ts`, which returns whether it went), he gets no email for the same thing. The email is sent only when the push could not go out, so nothing is lost. Today that is the M2D sign-up (`src/app/row100k/m2d.ts`), the M2D pledge (`src/app/row100k/m2dPledgeActions.ts`), a new rower joining (`api/row100k/join`, pushed to him since 2026-11-26: "I want to get that as a push notification instead") and a logged row whenever his phone was pushed it (`logEntry.ts`, `ownerWasPushed`). The milestone note and the other sign-ups (Longhorn LMS, Hyrox, race day) still email.

## No address on a sticker

Owner, 2026-10-14: "Never put mikianmusser.com on any stickers unless I ask for it."

A sticker or shareable card (the Hyrox cards in `src/app/hyrox/[event]/stickerPaint.ts`, the roster pages, anything painted on a canvas to be posted) carries no site address, no handle and no URL unless the owner asks for one on that card. The page's own footer is not a sticker.

## The site is cream, in the Rowtember water blue, for every edition — never dark by default

Owner, 2026-11-14, of the erg saved-session page (cream paper, ink type, the big time in the water blue): "I really like the look of this page. It's good text size and font and blue color. Let's make Rowtember and Rowvember that color. We should keep it the same. Update the graphics and logos accordingly."

The default look is `paper` and the default palette is `paper-water` (`src/lib/rowSettings.ts`, `src/lib/rowPalette.ts`): `#0077B6` on cream, `#1A90D4` where the accent sits on ink. Every edition wears it, Rowvember included — the V of the Rowvember mark, the link card, the carousel cards and the reel graphics are that blue, and a new edition does not get a colour of its own unless the owner asks. History in one sentence: the owner pulled the site off the black look on 2026-10-30 ("Why is the site dark bro. Fix that.") and it wore a fall brown from that day until 2026-11-14; the brown stays a preset he can pick on the settings page. A look or palette row saved on the settings page before 2026-11-14 is ignored (`COSMETIC_EPOCH_MS`), never deleted. Do not make ink the default again unless the owner says so; he can still pick it on the settings page.

## A month is its plain name, and "reset" never deletes

Owner, 2026-11-28: "we're not calling it Rowvember, it's November ... Everywhere it needs to be September and November instead of Rowtember and Rowvember."

Every month reads as its plain name — September, November, NOVEMBER 2026, November Participant — on the site, the posters, the stickers and reels, and in the app (`monthName` in `src/lib/rowPeriod.ts`; the edition table that made September "Rowtember" and November "Rowvember" is gone). Rowtember stays the organisation's name: the domain rowtember.com, "matched by ROWTEMBER", the sender names, the Instagram account, the ROWTEMBER wordmark (`MARK` in `src/lib/row100k.ts`), and file, route and challenge keys. The Rowvember logo files remain in `public/row100k/rowvember/`, the link card `public/row100k/og-rowvember.png` (drawn by `scripts/og-rowvember.html`, rendered by `scripts/og-render.mjs`) and the Rowvember carousel cover in `public/row100k/title/`; none of them is used for a month's name.

Owner, 2026-10-30: "When I say reset I mean make sure we are prepared for next month. I obviously don't want any data deleted." Getting ready for a month means code and assets — never a delete, a truncate or a `--clear` against the live database.

## Months wear their normal names; only shareables say ROW or ROWTEMBER

Owner, 2026-11-20: "Lets also move to just normal month names, the event/app is rowtember but the months can be just september, november."; "Month names can revert to the normal month spelling, except for shareables, they should be ROW or ROWTEMBER."

This replaces the naming half of the edition rule above: a month is September or November on the site and in the app, and ROWVEMBER is retired as a name. A shareable (a card, a poster, a reel) is signed ROW or ROWTEMBER; of the two, the owner picked ROW the same day ("Lets try it w/ just ROW"), and the share cards carry it (`MARK` in `src/app/row100k/share/cards.ts`). The "reset never deletes" half of that rule stands. The code dropped the Rowvember nameplate and mark on 2026-11-28 (the rule above).

## The phone app follows the website, and is open to every rower

Owner, 2026-11-20, of the phone app in `mobile/`: "I would strongly encourage you to review the current site for style guides and UI/UX ... those things we have already iterated on while designing the website can come over." And 2026-11-21, after an app screen grew a big blue callout the site's board does not have: "please reference the website before you try to redesign a UI."

Before building or changing an app screen, open the site's version of it and bring that over; add nothing the site's page does not have unless he asks. For the app's own frame (the bars, where a button lives) his reference is Instagram: "I really like how Instagram's app is set up" (plus top left, the mark in the middle, the bell top right, glyphs at the bottom). His decisions are kept in `mobile/DESIGN.md`; read it first and add to it.

Owner, 2026-11-21, of "open the app's routes to non-admins; they are admin-only in production now": "Do this". So since that day the routes the app writes through answer any signed-in rower in production (`SOCIAL_LIVE = true` in `src/app/api/row100k/app/social.ts`; the app's own erg and reel routes wear `ergAppDenial` in `src/app/erg/gate.ts`). The site's `/erg` pages and the site's own erg routes are still admin-only. The app's web build (`public/row100k/app/`, rebuilt by `npm run export:web` in `mobile/`) is still unlisted: nothing on the site links to it, and it is not in a store. "Push it live" from him, of the app, means merge to main and publish the update (below).

A rower can delete their own account from the app (`api/row100k/app/account`, Apple asks for it). That is the rower's own request about their own data, not a reset; the rule that a reset never deletes stands. The app's privacy policy and terms are public pages (`/row100k/app-privacy`, `/row100k/app-terms`; on rowtember.com they are `/app-privacy` and `/app-terms`) because a store listing links to them; they say what the code does, so change the two together.

### Since 2026-11-22 the app has its own look, and the website is frozen

Owner, 2026-11-22, with Strava and Instagram open beside the app: "we need the black and white. That's what we need to be"; "I need you to rebuild a lot of this Instagram UI ... we have to make it exactly like Instagram"; of a row in the feed, of Strava's: "we really want to build almost the same exact UI here." And: "let's keep white mode default."

So the app no longer copies the site's cream and blue: it is a white page with near-black type (`mobile/src/theme.ts`), a row in the feed is laid out as Strava lays one out, and a profile as Instagram does. White is the default look; the black one is the switch in settings. `mobile/DESIGN.md` (rounds 20 and 21) has what was decided and what is still open.

The same day, asked whether to push a new website page: "let's not update the website ... in most of these conversations, especially when we're talking about the app, we're freezing the website code and just working on the app code ... in most cases." Work goes into `mobile/` and the routes it reads; site pages are left as they are unless he names one.

### His installed build takes new code over the air; say when it needs a rebuild

Owner, 2026-11-21, asked whether every change needs `eas build` again: "lets do this and make sure to tell me if i need to re run".

The installed app fetches new code as it opens (`expo-updates`, `mobile/src/ota.ts`; the build's channel is its profile's name in `mobile/eas.json`, his phone wears `preview`). After a push that changes the app, stamp the splash's version first (`node scripts/stamp-version.mjs` in `mobile/`, and commit `src/build.ts` with the change; owner, 2026-11-24: the version is "a snapshot of the all-time meters taken when an update is published"), then publish it from `mobile/`: `npx eas-cli@latest update --channel preview --environment preview --platform ios --non-interactive --message "<the commit's subject>"`. That reaches only a build of the same runtime version, which is the `version` in `mobile/app.json`.

A change the bundle cannot carry needs a new build from him: a native module added, removed or upgraded (anything in `package.json` with native code), a plugin, permission, icon, scheme or anything else in `app.json`, an Expo SDK bump. When a batch has one, raise `version` in `app.json` in the same commit, so the old build does not take code it cannot run, and tell him in the closing message, in so many words, that he must run `npx eas-cli@latest build --profile preview --platform ios` and install the result. When a batch has none, say that no rebuild is needed.

## The logo is ROW, the O in the blue

Owner, 2026-11-14: "let's change our logo to row with the o in the Rowtemeber color."

Owner, 2026-11-29, of the wordmark round (`.claude/arcade-art/wordmark-fonts-2.html`, option 3): "If I had to pick one today ... I'm picking 3 ... Anywhere where we have ROW or our logo, let's replace that there."

The site signs itself with the ROW lockup: the 23% force curve in the accent, then ROW in Nunito 800 at +0.06em, kept as one SVG path (`src/lib/rowWordmark.ts`, `mobile/src/wordmark.tsx`; `Logo` in `src/app/row100k/Mark.tsx`): the bar and the footer, in every month. The ROWTEMBER wordmark (`Mark`, `MARK`) names the organisation, never a month; since 2026-11-28 the front nameplate is the plain month. The logo files live in `public/row100k/row/` (drawn by `scripts/row-logo.html`); the phone app in `mobile/` wears the same mark and icon.

## The store app is every rower's app; ROW Dev is the owner's

Owner, 2026-12-13: "I like the idea of seeing the production app as exactly as the user has it ... I don't get any special features ... the dev can be where I do the dev stuff ... the dev is going to have to be able to read and write from prod."

On the production channel the app sends `x-row-view: plain` (`mobile/src/api.ts`) and the site answers the owner as a rower (`src/lib/row100kViewer.ts`): no admin page, button, tab or tool is drawn, and his rows save as ever. Admin tools and unfinished features live in ROW Dev (the preview channel), which reads and writes the same live database. A new admin tool goes behind `isAdmin` or `devFor`, never shown on production.

## Fixes now, features on Saturday

Owner, 2026-12-13: "differentiate them into bug fixes that need to go live right now, and then features that can go live with the next update ... weekly on Saturday morning."

Each thing he asks for is sorted out loud as a FIX (goes to every channel at once) or a FEATURE (built behind `devFor` and written into `mobile/RELEASES.md`). On Friday he gets a PDF of the week's features to try in ROW Dev; Saturday morning the ones he passes have their gate lifted, in one publish, and move to the Shipped section of `mobile/RELEASES.md`.

## Review is slides in a PDF; he decides between two or three options

Owner, 2026-12-17: "I don't think I want the review server ... we'll stick with this sort of PDF, the low tech way ... I don't want to be working on the tool I'm using to dev here"; "next time let's move to PDF but on slides ... It should be in a PDF because I don't have PowerPoint on my computer, but it should be slides so that way I can use the arrow keys to go through". And 2026-12-16: "I just need to be a decision maker ... giving me 2 or 3 options that I just choose from"; "being told when, hey, this feature, these screens are going live, is good."

What he is to review goes to him as one PDF of landscape slides, one question or one idea a slide with its screens on it, so each arrow press is the next thing. Figures carry their number from the one register (`.claude/FIGURES.md`), each question is a choice of two or three with the one you would pick, and a screen whose feature is live says so. The scrolling feed (`.claude/review/`) was tried for a day and dropped: add nothing to it and build no other review tool.

## In the app, each month wears its own colours and season

Owner, 2026-12-16, of the app's month cards, all four then in one blue: "I need like a different color scheme, a different vibe ... We want it themed to that month." And of the mountains: "we should have the intention that we select the mountain for this to be modeled after."

In the phone app a month's card and page are drawn on that month's own peak (`peakOf` in `mobile/src/badges.tsx`) in that month's own colours and season (`monthPal`, `MonthScene` in `mobile/src/screens/EventArt.tsx`): September the end of summer in the water blue, October fall, November dusk, December a winter night. This is the owner asking for a colour per month, for the app's month art only; the site's cream and water blue, the logo and the shareables are unchanged. The app's dark look stays black and white.
