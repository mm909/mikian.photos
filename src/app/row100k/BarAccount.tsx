"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn, signOut } from "next-auth/react";
import { fmtRowerNumber } from "@/lib/row100k";

/* Top-right of the bar. Signed out: an OPT IN chip in the accent. Joined: a "ROWER 023"
 * chip (just "023" on a phone, where the bar is one line — owner,
 * 2026-10-01; the word is the .x span theme.ts drops) opening the account menu — profile, poster, plan, then settings
 * (owner call, 2026-09-05: settings live behind this menu, not on the
 * page), then sign out. Signed in but not joined: join link + sign out.
 * Admins also get eyebrowed groups above Sign out — ADMINISTRATION, RACE
 * DAY, DEVELOPMENT (owner call, 2026-09-08). Items are next/link so the bar
 * pill (BarNav) can carry across the hop.
 *
 * owner, 2026-09-16: the menu was cut down with the pages. Gone: Post pack
 * (the studio took it), Raffles, Shop administration, The shirt, Gallery
 * (retired), Dev stats (now Shareables), Race day (public, on the rail) and
 * the (dev) tags. New: My poster for a rower, Posters / Shareables / Look
 * under UTILITIES, Race waves under ADMINISTRATION.
 *
 * owner, 2026-09-24: "there is no reason for a Posters utility link now —
 * remove it"; Shareables is called Share stats and sits under DEVELOPMENT;
 * the Look page is retired (its route is gone). My poster stays — it was
 * briefly a Shareables page and went back (owner, 2026-09-25: "did not
 * land — revert to just the poster").
 *
 * owner, 2026-09-25: the plan is live (/row100k/plan) and sits in the rower
 * group as Plan →; UTILITIES, which held only the plan, is gone. The rower
 * items lost their "My": Profile, Poster, Plan, Settings. */

/* A group heading inside the panel: mono, grey, letterspaced. */
function Eyebrow({ children }: { children: string }) {
  return (
    <div
      className="mono"
      aria-hidden="true"
      style={{
        fontSize: 10,
        letterSpacing: ".15em",
        textTransform: "uppercase",
        color: "var(--gray)",
        padding: "12px 2px 2px",
      }}
    >
      {children}
    </div>
  );
}

export function BarAccount({
  signedIn,
  rowerNumber,
  admin,
  raceOver,
  more,
  defaultOpen,
}: {
  signedIn: boolean;
  rowerNumber: number | null;
  /** Row100k admin — shows the ADMINISTRATION / RACE DAY / DEVELOPMENT groups. */
  admin?: boolean;
  /** The race has been run (raceday.ts raceOver, resolved by RowBar off the
   * code clock): the first RACE DAY line is the archive, not a sign-up. */
  raceOver?: boolean;
  /** The rail words a narrow screen cannot hold (barItems.ts overflowItems:
   * RACE DAY while a race is announced or just run, FEED and PARTNERS in
   * September).
   * They head the menu under 900px (theme.ts .acct-more) and are not
   * displayed above it, where the rail carries them. */
  more?: { href: string; label: string }[];
  /** Dev preview only — render with the menu already open. */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen ?? false);
  const close = () => setOpen(false);

  if (!signedIn) {
    return (
      /* Signed out, the chip is the ask itself (owner, 2026-10-01: "an OPT
       * IN button in the top right where the profile would be when not
       * logged in"): the accent block, the same door as before. */
      <button
        type="button"
        className="acct-chip opt"
        onClick={() => signIn("google", { callbackUrl: "/join" })}
      >
        Opt in
      </button>
    );
  }

  return (
    <div className="acct">
      <button
        type="button"
        className="acct-chip"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={rowerNumber !== null ? `Rower ${fmtRowerNumber(rowerNumber)}, account menu` : "Account menu"}
        onClick={() => setOpen((v) => !v)}
      >
        {rowerNumber !== null ? (
          <>
            <span className="x">Rower </span>
            {fmtRowerNumber(rowerNumber)} ▾
          </>
        ) : (
          "Account ▾"
        )}
      </button>
      {open && (
        <>
          <div className="acct-overlay" onClick={close} aria-hidden="true" />
          <div className="acct-panel" role="menu">
            {more && more.length > 0 && (
              <div className="acct-more">
                {more.map((it) => (
                  <Link key={it.href} className="acct-item" href={it.href} onClick={close}>
                    {it.label.charAt(0) + it.label.slice(1).toLowerCase()} →
                  </Link>
                ))}
              </div>
            )}
            {rowerNumber !== null ? (
              <>
                <Link className="acct-item" href={`/r/${rowerNumber}`} onClick={close}>
                  Profile →
                </Link>
                {/* POSTER, back (owner, 2026-09-25: "The shareables page
                 * did not land — revert to just the poster"): the studio
                 * with this rower as the subject (posters/page.tsx ?r=N). */}
                <Link className="acct-item" href={`/posters?r=${rowerNumber}`} onClick={close}>
                  Poster →
                </Link>
                {/* THE PLAN, live (owner, 2026-09-25): plan/page.tsx. */}
                <Link className="acct-item" href="/plan" onClick={close}>
                  Plan →
                </Link>
                <Link className="acct-item" href="/settings" onClick={close}>
                  Settings →
                </Link>
              </>
            ) : (
              <Link className="acct-item" href="/join" onClick={close}>
                Join the challenge →
              </Link>
            )}
            {admin && (
              <>
                {/* Eyebrowed groups (owner call, 2026-09-08): the things an
                 * admin runs, race day, and the surfaces still in the shop.
                 * UTILITIES went with the plan (live, 2026-09-25). The item
                 * above each eyebrow already draws the dashed divider
                 * (border-bottom). */}
                <Eyebrow>Administration</Eyebrow>
                <Link className="acct-item" href="/blackout" onClick={close}>
                  Lights out →
                </Link>
                {/* Signups + moderation, one table (rowers/RowersTable.tsx);
                 * the CSV downloads live there too. */}
                <Link className="acct-item" href="/signups" onClick={close}>
                  Rowers →
                </Link>
                {/* Every mail the site sends, as it arrives (owner,
                 * 2026-09-27) — the wave note first (emails/page.tsx). */}
                <Link className="acct-item" href="/emails" onClick={close}>
                  Emails →
                </Link>
                {/* The shirt pre-orders, with the CSV (shirts/admin/page.tsx). */}
                <Link className="acct-item" href="/shirts/admin" onClick={close}>
                  Shirt pre-orders →
                </Link>
                {/* THE SIGN-UP PAGE as a new account gets it (join/page.tsx,
                 * live since 2026-10-01): an admin is a rower already, so the
                 * link is the preview, with an OPT IN that saves nothing. */}
                <Link className="acct-item" href="/join?preview=1" onClick={close}>
                  Sign-up page →
                </Link>

                {/* RACE DAY, ITS OWN GROUP (owner, 2026-09-21: "I need all my
                 * race day menus under a special race day section in the
                 * menu, and let us keep these items clean"). In the order of
                 * the night: the page people sign up on, the console that
                 * puts them in waves and times them, the ergs, the live
                 * board while they are racing, the results, and the wall. */}
                <Eyebrow>Race day</Eyebrow>
                {/* THE ARCHIVE once the race is run (owner, 2026-10-01: no
                  * menu may push a sign-up for a race that has happened; a
                  * plain Race day link to the archive is fine). */}
                <Link className="acct-item" href="/raceday" onClick={close}>
                  {raceOver ? "Race day →" : "Sign-up page →"}
                </Link>
                <Link className="acct-item" href="/raceday/print" onClick={close}>
                  Print flyers →
                </Link>
                <Link className="acct-item" href="/race-admin" onClick={close}>
                  Waves and timing →
                </Link>
                <Link className="acct-item" href="/erg" onClick={close}>
                  Ergs →
                </Link>
                <Link className="acct-item" href="/erg?board=1" onClick={close}>
                  Race board →
                </Link>
                <Link className="acct-item" href="/raceday/results" onClick={close}>
                  Results →
                </Link>
                <Link className="acct-item" href="/raceday/results?cast=1" onClick={close}>
                  The wall →
                </Link>

                <Eyebrow>Development</Eyebrow>
                {/* REEL GRAPHICS for the newest saved row (owner, 2026-11-13:
                 * clips and a thumbnail overlay for the daily reel; "I don't
                 * see the link in my profile menu on my phone"). In
                 * development behind the /erg door. */}
                <Link className="acct-item" href="/erg/reel/latest" onClick={close}>
                  Reel graphics →
                </Link>
                {/* THE TSP TEAM SITES (owner, 2026-11-16: "a new page … probably
                 * at /TSP … for our teams to use during TSP"). In development
                 * (CLAUDE.md): admin-only in production, this is its one door. */}
                <Link className="acct-item" href="/tsp/lalv" onClick={close}>
                  TSP team sites →
                </Link>
                {/* The phone app's web build (owner, 2026-11-20: "whats the
                 * quickest way to view a preview of the app on my phone";
                 * "I am not on the same wifi as the computer"). A static
                 * file, so a plain anchor: the demo row, no Bluetooth. Made
                 * by `npm run export:web` in mobile/. */}
                <a className="acct-item" href="/row100k/app/index.html" onClick={close}>
                  App preview →
                </a>
                {/* The app's sales page (owner, 2026-11-22, brought up to
                 * date 11-28: "the page that sells it"). In development
                 * (CLAUDE.md): admin-only in production, this is its one
                 * door until he says it goes live (src/app/row100k/app). */}
                <Link className="acct-item" href="/app" onClick={close}>
                  App landing →
                </Link>
                {/* The results board on sample data (owner, 2026-09-11:
                 * "push the sample race day board with sample data so I can
                 * take a look at it"). Mid-race, finished, and the frame a
                 * TV in the gym would show. */}
                <Link className="acct-item" href="/dev/raceday-results" onClick={close}>
                  Race results (sample) →
                </Link>
                {/* Who has signed up to test the Android app (2026-11-25). */}
                <Link className="acct-item" href="/android/list" onClick={close}>
                  Android testers →
                </Link>
                {/* What M2D will cost, and ROWTEMBER's rate (2026-11-25). */}
                <Link className="acct-item" href="/dev/m2d-plan" onClick={close}>
                  M2D cost planner →
                </Link>
                {/* M2D pledges: the giver's page and the owner's approval
                 * list (2026-11-26), in development. */}
                <Link className="acct-item" href="/dev/m2d-pledges" onClick={close}>
                  M2D pledges →
                </Link>
                <Link className="acct-item" href="/m2d/pledge" onClick={close}>
                  M2D pledge page →
                </Link>
                {/* The numbers live here rather than on the bar for now
                 * (owner call, 2026-09-05): not ready to be a public tab. */}
                <Link className="acct-item" href="/analysis" onClick={close}>
                  The numbers →
                </Link>
                {/* The share cards: on/off switches and the recent shares
                 * (owner, 2026-09-24: call it Share stats, under
                 * development). */}
                <Link className="acct-item" href="/shareables" onClick={close}>
                  Share stats →
                </Link>
                {/* RACE DAY 2 (owner, 2026-12-09: "Build a landing page for
                 * people to sign up for race day 2"), January 30 at The Strip
                 * Barbell. In development (CLAUDE.md): admin-only in
                 * production, this is its one door until he says it goes
                 * live (raceday2.ts RACE2_LIVE). */}
                <Link className="acct-item" href="/raceday2" onClick={close}>
                  Race day 2 sign-up →
                </Link>
                {/* THE SHIRTS, as pre-orders (shirts/page.tsx) — in development,
                 * not live (owner, 2026-10-01: "The shirts page should not be
                 * live. Put it in development still"). It sat in the rower
                 * group for a day; the page 404s for non-admins in
                 * production until the owner says it goes live. */}
                <Link className="acct-item" href="/shirts" onClick={close}>
                  Shirts →
                </Link>
                {/* THE LIVE TRACKER (TRACKER_SPEC.md, 2026-10-06): where the
                 * LASD26 runners are, for friends and family. In development
                 * — the /track pages 404 for non-admins in production
                 * (src/lib/tracker/gate.ts) until the owner says live. */}
                <Link className="acct-item" href="/track/lasd26" onClick={close}>
                  Live tracker →
                </Link>
                <Link className="acct-item" href="/track/lasd26/join" onClick={close}>
                  Tracker: runner setup →
                </Link>
                {/* LONGHORN LMS (owner, 2026-10-12): the page where runners of
                 * the Longhorn Last Person Standing say they are running and
                 * want photos (src/app/longhorn-lms). Owner-only in
                 * production until reviewed; the owner reads the list from
                 * the account control on the page itself. */}
                <Link className="acct-item" href="/longhorn-lms" onClick={close}>
                  Longhorn LMS →
                </Link>
                {/* THE HYROX BOARD, THE DEV COPY (owner, 2026-10-15: "make
                 * these changes live but under a /dev path"): the board
                 * with the record from hyresult, admin-only in production,
                 * on mikianmusser.com (src/app/hyrox/dev). The public board
                 * stays at /hyrox/las-vegas-2027 until he says this one
                 * replaces it. */}
                <Link className="acct-item" href="https://mikianmusser.com/hyrox/dev/las-vegas-2027" onClick={close}>
                  Hyrox board (dev) →
                </Link>
                {/* DAM TO DAM (owner, 2026-11-03): the standalone solo row,
                 * Hoover Dam → Davis Dam, 100,000 m — pre-race page, donor
                 * page and look settings (src/app/dam-to-dam). Fully
                 * standalone, so it lives on mikianmusser.com (absolute URL:
                 * this menu renders on rowtember.com). LIVE BUT UNLISTED
                 * (owner, same day: "open this to everyone but keep it
                 * unlisted"): no gate, robots off, and this menu line stays
                 * the only link anywhere. */}
                <Link className="acct-item" href="https://mikianmusser.com/dam-to-dam" onClick={close}>
                  Dam to Dam →
                </Link>
              </>
            )}
            <button
              type="button"
              className="acct-item danger"
              onClick={() => signOut({ callbackUrl: "/" })}
            >
              Sign out
            </button>
          </div>
        </>
      )}
    </div>
  );
}
