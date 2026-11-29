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
import { APP_NAME } from "./appName";
import { appCss } from "./appCss";
import { Clip } from "./Clip";
import { Deck } from "./Deck";
import { LiveMeters } from "./LiveMeters";
import { ForceLive, PaceLive } from "./LiveCharts";
import { ForceVsCard, LengthVsCard, LifetimeCard, PacingVsCard, RateLengthCard, SameVsCard, SplitsCard, SpreadVsCard, SteadyCard, WorkCard } from "./ReadCharts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${APP_NAME}, the rowing app (dev)`,
  description: "Connect your phone to the rower. ROW records every stroke, coaches you after every row, keeps every best and tracks how far you have come.",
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
 * THE HOOK, three he can pick from (he was "iffy" on "Watch every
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
 * public board's names. bests.webp was re-lettered 2026-11-29 (the race-day
 * row reads "Race day · 09/26" with its time, no wave, lane or place). The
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

/* THE MARK: the 23% force curve (mobile/src/logo.tsx LOGO_PATH), drawn in
 * left to right as the app's splash draws it. */
function Mark({ className = "" }: { className?: string }) {
  return (
    <svg className={`al-mark ${className}`} viewBox="6 22.3 90 54" role="img" aria-label={APP_NAME}>
      <path d="M12 70C13.28 44.31 20.07 28.57 29.94 28.57C41.31 28.57 59.69 70 90 70" pathLength={1} fill="none" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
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
function Ask({ next, h, line, end = false }: { next: number | null; h: string; line: string; end?: boolean }) {
  return (
    <section className={`al-ask${end ? " al-ask-end" : ""}`}>
      <div className="al-wrap al-ask-in">
        <div>
          {end ? <Mark /> : null}
          <h2 className="al-ask-h">{h}</h2>
          <p className="al-line">{line}</p>
        </div>
        <div className="al-ask-cta">
          <RowerNo next={next} />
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
              <Mark />
              <span className="al-name">{APP_NAME}</span>
            </div>
            <h1 className="al-h">Row faster.</h1>
            <p className="al-lede">Connect your phone to the rower. {APP_NAME} records every stroke, coaches you after every row and keeps every best.</p>
            <LiveMeters snapshot={snapshot} />
          </div>
          <Deck kind="phone" fit dots={false} start={1} label={`${APP_NAME}, screen by screen: during a row, after it, and your bests`}>
            <Phone src={`${IMG}/live-show.webp`} clip={`${IMG}/live-show.mp4`} alt="The show, live: meters left, average pace and finish over the race, the camera moving between the boats and the field" />
            <Phone src={`${IMG}/live-race.webp`} clip={`${IMG}/live-race.mp4`} alt="The race, live: your boat in the middle lane against other rowers' recorded rows, the gap to each in seconds" eager />
            <Phone src={`${IMG}/live-pace.webp`} clip={`${IMG}/live-pace.mp4`} alt="Pace, live: average pace, the finish it is on pace for, current pace, meters and time, counting as the row goes" />
            <Phone src={`${IMG}/row.webp`} alt="A row's page: 5,000 m, the two photos, and the row against your usual" />
            <Phone src={`${IMG}/bests.webp`} alt="Your bests: fastest 5k, fastest 10k, longest row, biggest day and race day" />
            <Phone src={`${IMG}/profile.webp`} alt="A rower's page: the number, the photo, lifetime meters and a photo from every row" />
          </Deck>
          <div className="al-fold-cta">
            <RowerNo next={next} />
            <Stores />
          </div>
        </div>
      </section>

      <section>
        <div className="al-wrap al-split">
          <Head
            eyebrow="Coaching"
            h="A coach after every row."
            line={<>Chasing a 2K, a longer piece or a faster row in the WOD, {APP_NAME} reads the whole row and tells you what to change next time.</>}
          />
          <div className="al-coach">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${IMG}/coaching.webp`} alt="Coaching by what you are after: a longer row, a faster time, the same speed on less effort, and what is working" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>

      <section>
        <div className="al-wrap">
          <Head eyebrow="Your data" h="Every stroke, on the record." line="Your phone reads the rower stroke by stroke and draws it as you row. Stop, and the whole row is charted." />
        </div>
        <Deck kind="card" label="Every stroke of one row, charted: live, then after">
          <ForceLive />
          <PaceLive />
          <RateLengthCard />
          <WorkCard />
          <SteadyCard />
          <SplitsCard />
        </Deck>
      </section>

      <Ask next={next} h="Get your rower number." line={`Connect your rower, row, and ${APP_NAME} reads it back the moment you stop.`} />

      <section>
        <div className="al-wrap">
          <Head eyebrow="Vs everyone" h="See where you stand." line="Every row next to every rower on record: what you do better than most, and what sets you apart." />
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
        <Show eyebrow="Progress" h="Your bests, kept." line="Every personal best and the day you set it, race day included.">
          <Phone src={`${IMG}/bests.webp`} alt="Your bests: fastest 5k, fastest 10k, longest row, biggest day and race day, each with its time" />
        </Show>
        <Show eyebrow="Progress" h="Tracked forever. Always going up." line="Every meter you have ever rowed, added up. It only climbs.">
          <LifetimeCard />
        </Show>
      </Pair>

      <Pair>
        <Show eyebrow="Your rows" h="Check out my row." line="Every row gets a page to send: the photos, the numbers, and how it went against your usual.">
          <Phone src={`${IMG}/row.webp`} alt="A row's page: 5,000 m, the two photos, and the row against your usual" />
        </Show>
        <Show eyebrow="Your rows" h="Your number, your page." line="Your photo, your rows and every meter, under your rower number.">
          <Phone src={`${IMG}/profile.webp`} alt="A rower's page: the number, the photo, rows, followers, and a photo from every row" />
        </Show>
      </Pair>

      <section>
        <div className="al-wrap">
          <Head eyebrow="Sharing" h="Made to post." line="Stickers for your story, drawn from your own rows." />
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

      <Ask end next={next} h="Row faster." line={`Connect your phone to the rower and let ${APP_NAME} coach you.`} />

      <RowFooter />
    </div>
  );
}
