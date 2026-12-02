import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { CHALLENGE, fmtRowerNumber } from "@/lib/row100k";
import { barProps, resolveViewer } from "@/lib/row100kViewer";
import { meterSnapshot } from "@/lib/homeStats";
import { archivo, archivoBlack, spaceMono, css } from "../theme";
import { RowBar } from "../RowBar";
import { RowFooter } from "../RowFooter";
import { WordmarkWord } from "../Mark";
import { APP_NAME } from "./appName";
import { appCss } from "./appCss";
import { Clip } from "./Clip";
import { Bib } from "./Bib";
import { Deck } from "./Deck";
import { LiveMeters } from "./LiveMeters";
import { ForceLive, PaceLive } from "./LiveCharts";
import { ForceVsCard, LengthVsCard, LifetimeCard, PacingVsCard, RateLengthCard, SameVsCard, SplitsCard, SpreadVsCard, SteadyCard, WorkCard } from "./ReadCharts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${APP_NAME}, the rowing app (dev)`,
  description: "Row together. Connect your phone to the rower: ROW records every stroke, coaches you after every row and keeps every best.",
  robots: { index: false, follow: false },
};

/* THE LANDING PAGE OF ROW, THE APP. First built 2026-11-22; rewritten
 * 2026-11-28 as a marketing page, passed over three more times that night,
 * and this FIFTH PASS on his read of the fourth (owner, 2026-11-29).
 *
 * THE STORY (memory: project_row_value_prop): "we have all your data, so
 * we can make you a better rower". Connect your phone to the rower, ROW
 * records everything, so it coaches you, keeps your bests and tracks your
 * progress; the charts, the stickers and the social side are supporting
 * benefits. Written for people who row every week or more (young men
 * mostly, some older, and CrossFitters, met in the coaching line). The
 * page is judged on downloads.
 *
 * SIXTH PASS (owner, 2026-11-29, on the fifth): the hook is ROW TOGETHER
 * ("instead of row faster being the headline, it should be row together
 * ... if you want to go fast, go alone. If you want to go far, go
 * together"); the app's icon as it looks on a phone; the fold's phones are
 * ads, as on a store page ("they should be scrolling through ads, not
 * screenshots ... like the App Store pages"), and there are more of them;
 * the rower number leaves the fold for the first ask, big and counting up
 * as it comes into view; every stroke on the record goes above the coach
 * ("Our story is we have the data so we can give you good coaching"); the
 * heads open on the rower's problem (am I getting better, how do I stack
 * up); "Check out my row" and "Made to post" are gone, the sharing is
 * SHAREABLES, offered, not pushed. Not done: posters in more colours (the
 * pictures need a local copy of the database to draw).
 *
 * THE FIFTH PASS's HOOK, three he could pick from (he was "iffy" on "Watch every
 * stroke"):
 *   1. "Row faster."                 the outcome, in two words  <- used
 *   2. "Your data. Your coach."      the mechanism, plainly
 *   3. "Every stroke, put to work."  the data, turned to use
 * The first: it is what a weekly rower wants, it is short enough to leave
 * the phones room on the smallest screen, and the lede under it carries
 * the how (connect, record, coach, keep).
 *
 * THE ORDER, for downloads:
 *   1. the fold: hook, how, the meters (blue, "a little signature"), the
 *      app's own screens to swipe, then the rower number and the stores at
 *      the foot of the first screen on every phone;
 *   2. the coach: the payoff of the data, straight after the promise;
 *   3. the data: every chart, the two drawn live first (force curve, then
 *      pace), then the read when you stop; the proof of the coach;
 *   4. the second ask, right after the proof, while it is warm: get your
 *      rower number;
 *   5. you against everyone: the deeper read for the rower still deciding;
 *   6. progress: the bests kept and the lifetime meters, always going up;
 *   7. a row's own page and the rower's page;
 *   8. made to post: stickers and posters;
 *   9. the month and the friends;
 *  10. the last ask.
 * Promise, payoff, proof, ask; then the reasons that keep a rower, then
 * the ask again.
 *
 * THE PICTURES (public/row100k/app-landing/) were made 2026-11-28 against a
 * LOCAL copy of the live database (nothing was written to live): the
 * owner's own account (rower 001, which he cleared for any picture) and the
 * public board's names. bests.webp was shot again 2026-11-30 off the app's
 * Bests screen (his fastest 5Ks, real numbers from production; owner: the
 * bests section "needs a new screenshot"). The
 * lifetime card is his own rows by day (lifeData.ts, read in a read-only
 * transaction).
 *
 * STANDING: no price, never the word for no charge, no disclaimers, no
 * handle or address on any picture, nothing about M2D (owner, 2026-11-28).
 *
 * IN DEVELOPMENT (CLAUDE.md, a new page starts there): admin-only in
 * production, a 404 for everyone else, open in local dev, no index, and
 * reached from the DEVELOPMENT group of the account menu (BarAccount.tsx,
 * App landing). It serves at www.rowtember.com/app (rowSegments.ts). When
 * he says it goes live: lift the gate, drop the (dev) tag and move the
 * link. */

/* THE STORE ADDRESSES. iPhone is in App Store review and Android in a
 * closed test (2026-11-28), so both are null and both buttons show, dimmed
 * and dead. Put each one in the day its store approves it. */
const APP_STORE_URL: string | null = null;
const PLAY_URL: string | null = null;

/* THE CONCEPT2 LOGBOOK, WRITTEN BACK TO. Not live on ROW yet; its section
 * stays off the page until it is. Turn this on the day it is. */
const C2_LIVE = false;

const IMG = "/row100k/app-landing";

/* THE NEXT ROWER NUMBER (owner, 2026-11-29: "get your rower number" by the
 * store buttons; a rower gets one when they join, row100kJoin.ts: the
 * highest so far plus one). A read only; null when the database does not
 * answer, and the line then says it without the number. */
async function nextRowerNumber(): Promise<number | null> {
  try {
    const max = await db.rowParticipant.aggregate({ where: { challenge: CHALLENGE }, _max: { rowerNumber: true } });
    return (max._max.rowerNumber ?? 0) + 1;
  } catch (err) {
    console.error("app landing: no rower number", err);
    return null;
  }
}

/* THE APP'S ICON, as it sits on a phone (owner, 2026-11-29: "the icon of
 * our app should be on this page here, like, and look like the icon"):
 * mobile/assets/icon.png, rounded as a home screen rounds it. */
function AppIcon({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`al-icon ${className}`} src={`${IMG}/icon.png`} alt="" width={1024} height={1024} decoding="async" />;
}

/* AN AD, as a store page shows one: a few words over a screen of the app,
 * the phone running off the foot of the frame. */
function Ad({ h, children }: { h: string; children: ReactNode }) {
  return (
    <div className="al-ad">
      <p className="al-ad-h">{h}</p>
      <div className="al-ad-phone">{children}</div>
    </div>
  );
}

/* Store-style buttons in the site's own type (not the stores' badge art). */
function Stores() {
  const stores = [
    { href: APP_STORE_URL, small: "Download on the", big: "App Store" },
    { href: PLAY_URL, small: "Get it on", big: "Google Play" },
  ];
  return (
    <div className="al-stores">
      {stores.map((s) =>
        s.href ? (
          <a key={s.big} className="al-store" href={s.href}>
            <small>{s.small}</small>
            <b>{s.big}</b>
          </a>
        ) : (
          <span key={s.big} className="al-store al-store-off" aria-disabled="true">
            <small>{s.small}</small>
            <b>{s.big}</b>
          </span>
        ),
      )}
    </div>
  );
}

/* THE OPT-IN LINE by the stores: every rower gets a number when they join,
 * and the next one is waiting. */
function RowerNo({ next }: { next: number | null }) {
  return next ? (
    <p className="al-num">
      <b className="mono">#{fmtRowerNumber(next)}</b>
      <span>is the next rower number. Join and it is yours.</span>
    </p>
  ) : (
    <p className="al-num">
      <span>Every rower gets a number. Join and get yours.</span>
    </p>
  );
}

/* A screen of the app in a thin dark frame: a still, or a clip over its
 * still. */
function Phone({ src, alt, clip, eager = false }: { src: string; alt: string; clip?: string; eager?: boolean }) {
  return (
    <div className="al-phone">
      {clip ? (
        <Clip src={clip} poster={src} alt={alt} eager={eager} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} width={780} height={1688} loading={eager ? "eager" : "lazy"} decoding="async" />
      )}
    </div>
  );
}

/* A section head, left-aligned like a product page: a small label over a
 * few words in the display face, one line under them. */
function Head({ eyebrow, h, line }: { eyebrow?: string; h: ReactNode; line?: ReactNode }) {
  return (
    <div className="al-head">
      {eyebrow ? <p className="al-eyebrow mono">{eyebrow}</p> : null}
      <h2>{h}</h2>
      {line ? <p className="al-line">{line}</p> : null}
    </div>
  );
}

/* A head over one phone; two of them sit side by side on a wide screen
 * (Pair). */
function Show({ eyebrow, h, line, children }: { eyebrow?: string; h: string; line: string; children: ReactNode }) {
  return (
    <div className="al-show">
      <Head eyebrow={eyebrow} h={h} line={line} />
      <div className="al-show-media">{children}</div>
    </div>
  );
}
function Pair({ children }: { children: ReactNode }) {
  return (
    <section>
      <div className="al-wrap al-pair2">{children}</div>
    </section>
  );
}

/* The ask, with the rower number: after the proof, and at the end. */
function Ask({ next, h, line, end = false, bib = false }: { next: number | null; h: string; line: string; end?: boolean; bib?: boolean }) {
  return (
    <section className={`al-ask${end ? " al-ask-end" : ""}`}>
      <div className="al-wrap al-ask-in">
        <div>
          {end ? <AppIcon className="al-icon-end" /> : null}
          <h2 className="al-ask-h">{h}</h2>
          <p className="al-line">{line}</p>
        </div>
        <div className="al-ask-cta">
          {bib && next ? <Bib next={next} /> : end ? null : <RowerNo next={next} />}
          <Stores />
        </div>
      </div>
    </section>
  );
}

/* A sticker as it goes up: on one of his row photos, a story's shape. */
function Story({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="al-story">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={540} height={960} loading="lazy" decoding="async" />
    </div>
  );
}

export default async function AppLandingPage() {
  const viewer = await resolveViewer();
  if (process.env.NODE_ENV === "production" && !viewer.isAdmin) notFound();
  const [snapshot, next] = await Promise.all([meterSnapshot(), nextRowerNumber()]);

  return (
    <div className={`row100k ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style>{css}</style>
      <style>{appCss}</style>
      <RowBar {...barProps(viewer)} banners={false} />

      {/* THE FOLD, measured to the screen (owner, 2026-11-29: the store
          buttons "visible without scrolling" and near the foot of the
          first screen on every phone): the words take what they need, the
          stores sit at the foot, and the phones fill what is left
          (appCss.ts .al-fold, .al-deck-fit). */}
      <section className="al-fold">
        <div className="al-wrap al-fold-in">
          <div className="al-fold-words">
            <div className="al-brand">
              <AppIcon />
              <WordmarkWord className="al-name" />
            </div>
            <h1 className="al-h">Row together.</h1>
            <p className="al-lede">Connect your phone to the rower. {APP_NAME} records every stroke, coaches you after every row and keeps every best.</p>
            <LiveMeters snapshot={snapshot} />
          </div>
          <Deck kind="phone" fit dots={false} start={1} label={`${APP_NAME}, screen by screen: during a row, after it, your bests and everyone else`}>
            <Ad h="Every rower on the water with you">
              <Phone src={`${IMG}/live-show.webp`} clip={`${IMG}/live-show.mp4`} alt="The show, live: meters left, average pace and finish over the race, the camera moving between the boats and the field" />
            </Ad>
            <Ad h="Race the rows that came before">
              <Phone src={`${IMG}/live-race.webp`} clip={`${IMG}/live-race.mp4`} alt="The race, live: your boat in the middle lane against other rowers' recorded rows, the gap to each in seconds" eager />
            </Ad>
            <Ad h="Know your finish before you get there">
              <Phone src={`${IMG}/live-pace.webp`} clip={`${IMG}/live-pace.mp4`} alt="Pace, live: average pace, the finish it is on pace for, current pace, meters and time, counting as the row goes" />
            </Ad>
            <Ad h="Climb the month together">
              <Phone src={`${IMG}/board.webp`} alt="The September board on the 15th: meters rowed this month and the 100K club" />
            </Ad>
            <Ad h="See your friends row">
              <Phone src={`${IMG}/feed.webp`} alt="The feed: rows with their distance, pace, time and photo" />
            </Ad>
            <Ad h="Every best, kept">
              <Phone src={`${IMG}/bests.webp`} alt="Your bests: your fastest 5Ks, ranked, each with its date, split and time" />
            </Ad>
            <Ad h="Every row, its own page">
              <Phone src={`${IMG}/row.webp`} alt="A row page: 5,000 m, the two photos, and the row against your usual" />
            </Ad>
            <Ad h="Your number, your page">
              <Phone src={`${IMG}/profile.webp`} alt="A rower page: the number, the photo, lifetime meters and a photo from every row" />
            </Ad>
          </Deck>
          {/* The rower number is on the first ask now (owner, 2026-11-29:
              "above the fold ... the real estate is a little tight ... we
              actually have to move it ... on the next call to action"). */}
          <div className="al-fold-cta">
            <Stores />
          </div>
        </div>
      </section>

      <section>
        <div className="al-wrap">
          <Head eyebrow="Your data" h="Every stroke, on the record." line="Are you getting better? Now you will know. Your phone reads the rower stroke by stroke and draws it as you row; stop, and the whole row is charted." />
        </div>
        <Deck kind="card" label="Every stroke of one row, charted: live, then after">
          <ForceLive />
          <PaceLive />
          <SplitsCard />
          <RateLengthCard />
          <WorkCard />
          <SteadyCard />
        </Deck>
      </section>

      <section>
        <div className="al-wrap al-split">
          <Head
            eyebrow="Coaching"
            h="A coach after every row."
            line={<>Because it has every stroke, {APP_NAME} can coach you. Chasing a 2K, a longer piece or a faster row in the WOD, it reads the whole row and tells you what to change next time.</>}
          />
          {/* THREE ITEMS, NOT FIVE (owner, 2026-12-01: "just include 3 items ... For a faster time
              first, and then What's working, and then For the same speed, less effort, in that
              order"): coaching.webp is the hand-shot block cut to those three and numbered 1 to 3. */}
          <div className="al-coach">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${IMG}/coaching.webp`} alt="Coaching by what you are after: a faster time, what is working, and the same speed on less effort" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>

      <Ask bib next={next} h="Get your rower number." line="Download the app, connect your rower and row. Your number is yours for good." />

      <section>
        <div className="al-wrap">
          <Head eyebrow="Vs everyone" h="See where you stand." line="How do you stack up? Every row next to every rower on record: what you do better than most, and what sets you apart." />
        </div>
        <Deck kind="card" label="One row next to every rower on record">
          <SpreadVsCard />
          <SameVsCard />
          <ForceVsCard />
          <PacingVsCard />
          <LengthVsCard />
        </Deck>
      </section>

      <Pair>
        <Show eyebrow="Progress" h="Your bests, kept." line="No more digging for your best 5K. Every personal best and the day you set it, kept for you.">
          <Phone src={`${IMG}/bests.webp`} alt="Your bests: your fastest 5Ks, ranked, each with its date, split and time" />
        </Show>
        <Show eyebrow="Progress" h="Tracked forever. Always going up." line="Every meter you have ever rowed, added up. It only climbs.">
          <LifetimeCard />
        </Show>
      </Pair>

      <Pair>
        <Show eyebrow="Your rows" h="Every row, its own page." line="The photos, the numbers, and how it went against your usual. Send it if you want to.">
          <Phone src={`${IMG}/row.webp`} alt="A row's page: 5,000 m, the two photos, and the row against your usual" />
        </Show>
        <Show eyebrow="Your rows" h="Your number, your page." line="Your photo, your rows and every meter, under your rower number.">
          <Phone src={`${IMG}/profile.webp`} alt="A rower's page: the number, the photo, rows, followers, and a photo from every row" />
        </Show>
      </Pair>

      <section>
        <div className="al-wrap">
          <Head eyebrow="Shareables" h="Shareables." line="Stickers for your story, drawn from your own rows. There when you want them." />
        </div>
        <Deck kind="story" start={1} label="Stickers from one rower's rows, on a story">
          <Story src={`${IMG}/stk-row.webp`} alt="This row: 5,000 m, the time and the split, on a story" />
          <Story src={`${IMG}/stk-month.webp`} alt="The month: the meters rowed this month, on a story" />
          <Story src={`${IMG}/stk-splits.webp`} alt="The splits: every 500 m of the row, on a story" />
          <Story src={`${IMG}/stk-tags.webp`} alt="The tags: the row's figures as tags, on a story" />
          <Story src={`${IMG}/stk-stack.webp`} alt="The stack: the row's figures stacked, on a story" />
          <Story src={`${IMG}/stk-receipt.webp`} alt="The receipt: the row printed as a receipt, on a story" />
          <Story src={`${IMG}/stk-total.webp`} alt="The month total, on a story" />
        </Deck>
        <div className="al-wrap al-sub al-split">
          <Head h="Posters for your wall." line="Your month, or everyone's, in print sizes." />
          <div className="al-posters">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${IMG}/poster-mine.webp`} alt="A rower's poster: every row of the month, day by day" loading="lazy" decoding="async" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${IMG}/poster-month.webp`} alt="The month's poster: everyone's meters, the board and the days" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>

      <Pair>
        <Show eyebrow="Community" h="Climb the month." line="Every meter counts toward 100,000.">
          <Phone src={`${IMG}/board.webp`} alt="The September board on the 15th: meters rowed this month and the 100K club" />
        </Show>
        <Show eyebrow="Community" h="Row with your friends." line="Follow rowers. See their rows and their photos.">
          <Phone src={`${IMG}/feed.webp`} alt="The feed: rows with their distance, pace, time and photo" />
        </Show>
      </Pair>

      {C2_LIVE ? (
        <section>
          <div className="al-wrap">
            <Head h="Straight to your Logbook." line="Every row goes to your Concept2 Logbook by itself." />
          </div>
        </section>
      ) : null}

      {/* THE CLOSING LINE (owner, 2026-12-01: "remove the, if you want to go fast, go alone ... If you
          want to row far, row together"). */}
      <Ask end next={next} h="Row together." line="If you want to row far, row together." />

      <RowFooter />
    </div>
  );
}
