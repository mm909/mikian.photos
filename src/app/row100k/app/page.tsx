import type { Metadata } from "next";
import type { ReactNode } from "react";
import { db } from "@/lib/db";
import { CHALLENGE, GOAL_METERS, nowMs } from "@/lib/row100k";
import { monthName, monthOf } from "@/lib/rowPeriod";
import { MARK_BOX, MARK_PATH } from "@/lib/rowWordmark";
import { meterSnapshot } from "@/lib/homeStats";
import { boardData } from "../boardData";
import { archivo, archivoBlack, spaceMono, css } from "../theme";
import { RowFooter } from "../RowFooter";
import { WordmarkWord } from "../Mark";
import { APP_NAME } from "./appName";
import { appCss } from "./appCss";
import { Clip } from "./Clip";
import { Bib } from "./Bib";
import { Deck } from "./Deck";
import { LiveMeters } from "./LiveMeters";
import { LiveStrokes } from "./LiveStrokes";
import { ForceLive, PaceLive } from "./LiveCharts";
import { ForceVsCard, LengthVsCard, LifetimeCard, PacingVsCard, RateLengthCard, SameVsCard, SplitsCard, SpreadVsCard, SteadyCard, WorkCard } from "./ReadCharts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${APP_NAME}, the rowing app`,
  description: "Row together. Connect your phone to the rower: ROW records every stroke, coaches you after every row and keeps every best.",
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
 * LIVE SINCE 2026-12-11 (see the page function). It was IN DEVELOPMENT: admin-only in
 * production, a 404 for everyone else, open in local dev, no index, and
 * reached from the DEVELOPMENT group of the account menu (BarAccount.tsx,
 * App landing). It serves at www.rowtember.com/app (rowSegments.ts). When
 * he says it goes live: lift the gate, drop the (dev) tag and move the
 * link.
 *
 * SEVENTH PASS (owner, 2026-12-01, by voice), one pass over his notes:
 *  - AS IF THE SITE IS RETIRED: the landing of the app and nothing else. No
 *    bar (no Board, Rankings, Stats, Opt in, no sign-in), so nothing on the
 *    page points into the site; the site-wide bar is untouched for every
 *    other page. The footer is the brand's handles only.
 *  - THE FOLD: the head is the line he wants ("maybe the headline is ... If
 *    you want to row far, row together"), the lede gone but for the PM5
 *    ("can we say PM5 data"; Concept2's name for its monitor, said plainly,
 *    no logo), the count and the stores kept; the icon and ROW leave the very
 *    top ("a place for the row and the row app logo ... that's not all the
 *    way up at the top") for the foot, by the stores; the phones open on
 *    Know your finish, with no words over them ("Definitely keep the
 *    screenshots"), and run to the edge of a phone's screen "just like our
 *    tables do".
 *  - A TAP ON A CARD'S SIDE TURNS EVERY CAROUSEL (Deck.tsx).
 *  - THE APP'S TOP BAR SHOWS ON EVERY SCREEN: the screen sits under a status
 *    strip in its frame, so the rounded corner no longer eats the plus and
 *    the bell (appCss.ts .al-scr).
 *  - TELEMETRY, white on black as the app's TELEMETRY mark is (ui.tsx
 *    TelemetryMark): the PM5 over Bluetooth, every stroke live.
 *  - THE ANALYTICS, as phones ("we need more on the analytics after a row
 *    ... vertical screens"): a-* off rower 001's latest 5,000 m with its
 *    stroke record, p-* off his stats tab (scripts/landing-shots.mjs says
 *    how). Not on it, since signed out they cannot be shot: the rower type
 *    and a row against everyone (the field's figures are for a signed-in
 *    rower). The race clip still wants doing again; it is a recording.
 *  - The posters are pictures: no selecting, a press opens the picture
 *    ("make sure it's an image and I can hold it or I can open it"). */

/* THE STORE ADDRESSES. iPhone is in App Store review and Android in a
 * closed test (2026-11-28), so both are null and both buttons show, dimmed
 * and dead. Put each one in the day its store approves it.
 * THE APP STORE IS LIVE (owner, 2026-12-11: "now that we have our app on the App Store, let's make
 * sure we update the button ... to work"): the listing's address with no country in it, so Apple
 * opens each visitor's own store. Google Play is still a closed test. */
const APP_STORE_URL: string | null = "https://apps.apple.com/app/id6838906689";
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

/* THE STROKES ON RECORD (owner, 2026-12-01: "a count of the running total of total strokes
 * recorded through telemetry"): every real recording's strokes (demo ones left out), and how many
 * a second the last week's came in at, for the count to climb by (LiveStrokes.tsx). Null when the
 * database does not answer; the band then shows no count. */
async function strokesOnRecord(): Promise<{ total: number; perSec: number } | null> {
  try {
    const week = new Date(Date.now() - 7 * 86400e3);
    const [all, recent] = await Promise.all([
      db.rowTelemetry.aggregate({ where: { simulated: false }, _sum: { strokes: true } }),
      db.rowTelemetry.aggregate({ where: { simulated: false, startedAt: { gte: week } }, _sum: { strokes: true } }),
    ]);
    return { total: all._sum.strokes ?? 0, perSec: (recent._sum.strokes ?? 0) / (7 * 86400) };
  } catch (err) {
    console.error("app landing: no stroke count", err);
    return null;
  }
}

/* THE 100K THIS MONTH (owner, 2026-12-09: "we really want to hammer this like 100K every single
 * month"): how many rowers have rowed this month and how many are already past 100,000 m. A read
 * only, off the rows of rowers still on the list, as the board counts them; a count, never a name.
 * Null when the database does not answer; the section then shows the goal without the month. */
async function hundredKMonth(): Promise<{ month: string; rowers: number; over: number } | null> {
  try {
    const m = monthOf(nowMs());
    const [participants, sums] = await Promise.all([
      db.rowParticipant.findMany({ where: { challenge: CHALLENGE }, select: { id: true } }),
      db.rowEntry.groupBy({
        by: ["participantId"],
        where: { challenge: CHALLENGE, day: { gte: m.firstDay, lte: m.lastDay } },
        _sum: { meters: true },
      }),
    ]);
    const known = new Set(participants.map((p) => p.id));
    const mine = sums.filter((r) => known.has(r.participantId) && (r._sum.meters ?? 0) > 0);
    return { month: monthName(m), rowers: mine.length, over: mine.filter((r) => (r._sum.meters ?? 0) >= GOAL_METERS).length };
  } catch (err) {
    console.error("app landing: no 100K count", err);
    return null;
  }
}

/* THE TOP TEN OF THE MONTH (owner, 2026-12-11: "instead of showing a screenshot of what's in the
 * app for the 100K meters ... Let's just show the board. We don't have to show the full board, but
 * let's show the top 10 people"). The public board's own figures (boardData: the month, masked as
 * the board is during a blackout), the first ten by meters. Null when it can't be read; the section
 * then keeps the board's screenshot. */
type TopRow = { n: number; name: string; meters: number };
async function topTen(): Promise<TopRow[] | null> {
  try {
    const b = await boardData();
    const rows = b.total.filter((r) => r.meters > 0).slice(0, 10);
    return rows.length ? rows.map((r, i) => ({ n: i + 1, name: r.name, meters: r.meters })) : null;
  } catch (err) {
    console.error("app landing: no top ten", err);
    return null;
  }
}

function TopTen({ rows, month }: { rows: TopRow[]; month: string }) {
  return (
    <div className="al-top">
      <div className="al-top-h">
        <span>{month}</span>
        <span>Meters</span>
      </div>
      <ol>
        {rows.map((r) => (
          <li key={r.n}>
            <span className="al-top-n">{r.n}</span>
            <span className="al-top-name">{r.name}</span>
            <span className={r.meters >= GOAL_METERS ? "al-top-m club" : "al-top-m"}>{r.meters.toLocaleString("en-US")}</span>
            {/* On the way to 100K (owner, 2026-12-11: "We should have those bars ... on the chart
                for 100K, like showing on their way to 100K"): full, in the water blue, at 100K. */}
            <span className="al-top-bar" aria-hidden>
              <i className={r.meters >= GOAL_METERS ? "club" : ""} style={{ width: `${Math.min(100, (r.meters / GOAL_METERS) * 100).toFixed(1)}%` }} />
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* THE 100K, EVERY MONTH (owner, 2026-12-09: "there should be a section here around this community
 * 100K ... this is the goal ... every single month you try to row 100,000. What does that mean? It
 * means rowing this many a day ... instead of just saying climb the board ... we really want to
 * hammer this like 100K every single month"). The goal, then what it takes in plain figures (a
 * 30-day month: 3,333 m a day, said as about 3,300; that at a 2:15 split is 15 minutes; twenty
 * 5Ks), then who has done it, then the board it is kept on. */
function HundredK({ month, finished, top }: { month: { month: string; rowers: number; over: number } | null; finished: number; top: TopRow[] | null }) {
  return (
    <section className="al-100k">
      <div className="al-wrap al-split">
        <div>
          <Head eyebrow="The 100K" h="100,000 meters. Every month." line="One goal for every rower, every month. Row 100K by the last day and you are in the 100K club." />
          <div className="al-100k-figs">
            <div>
              <b>3,300 m</b>
              <span className="mono">a day</span>
            </div>
            <div>
              <b>15 min</b>
              <span className="mono">a day at a 2:15 split</span>
            </div>
            <div>
              <b>20 &times; 5K</b>
              <span className="mono">in a month</span>
            </div>
          </div>
          {month && month.rowers > 0 ? (
            <p className="al-100k-now">
              <b>{month.over.toLocaleString("en-US")}</b> of {month.rowers.toLocaleString("en-US")} rowers past 100K in {month.month} so far.
            </p>
          ) : null}
          {finished > 0 ? (
            <p className="al-100k-now">
              <b>{finished.toLocaleString("en-US")}</b> times a rower has made 100K in a month.
            </p>
          ) : null}
        </div>
        <div className="al-show-media">
          {top ? <TopTen rows={top} month={month?.month ?? monthName(monthOf(nowMs()))} /> : <Phone src={`${IMG}/board.webp`} alt="The board: meters rowed this month and the 100K club" />}
        </div>
      </div>
    </section>
  );
}

/* THE APP'S ICON, as it sits on a phone (owner, 2026-11-29: "the icon of
 * our app should be on this page here, like, and look like the icon"):
 * mobile/assets/icon.png, rounded as a home screen rounds it. */
function AppIcon({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`al-icon ${className}`} src={`${IMG}/icon.png`} alt="" width={1024} height={1024} decoding="async" />;
}

/* THE ICON AND ROW, together, low in the fold and at the end (owner,
 * 2026-12-01: "not all the way up at the top"). */
function Lockup({ className = "" }: { className?: string }) {
  return (
    <div className={`al-brand ${className}`}>
      <AppIcon />
      <WordmarkWord className="al-name" />
    </div>
  );
}

/* A BAR OF ITS OWN (owner, 2026-12-01: "we actually do need that top bar ... the row up the top
 * left and something on the right ... it looks a little silly if there's not"; of the icon by the
 * stores, "It just doesn't look good down there at the bottom. It has to go up top"): the icon and
 * ROW on the left, the way to the stores on the right. Still nothing on it points into the site. */
function Bar() {
  return (
    <header className="al-bar">
      <div className="al-wrap al-bar-in">
        <Lockup className="al-brand-bar" />
        {/* To the top, where the store buttons are (owner, 2026-12-11: "When I click Get the App, it can
            just scroll to the top of the page ... because we have the links there up at the top"). */}
        <a className="al-bar-get mono" href="#top">
          Get the app
        </a>
      </div>
    </header>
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

/* A screen of the app in a thin dark frame: a still, or a clip over its
 * still. The screen sits under a strip of white, as under a phone's status
 * bar, so the app's own top bar clears the frame's round corner (.al-scr). */
function Phone({ src, alt, clip, eager = false }: { src: string; alt: string; clip?: string; eager?: boolean }) {
  return (
    <div className="al-phone">
      <div className="al-scr">
        {clip ? (
          <Clip src={clip} poster={src} alt={alt} eager={eager} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="al-scr-img" src={src} alt={alt} width={780} height={1688} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} />
        )}
      </div>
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
function Show({ eyebrow, h, line, children }: { eyebrow?: string; h: string; line?: string; children: ReactNode }) {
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
function Ask({ next, h, line, end = false, bib = false, id }: { next: number | null; h: string; line?: string; end?: boolean; bib?: boolean; id?: string }) {
  return (
    <section id={id} className={`al-ask${end ? " al-ask-end" : ""}`}>
      <div className="al-wrap al-ask-in">
        <div>
          {end ? <Lockup className="al-brand-end" /> : null}
          <h2 className="al-ask-h">{h}</h2>
          {line ? <p className="al-line">{line}</p> : null}
        </div>
        <div className="al-ask-cta">
          {bib && next ? <Bib next={next} /> : null}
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
      <img src={src} alt={alt} width={540} height={960} loading="lazy" decoding="async" draggable={false} />
    </div>
  );
}

/* THE TELEMETRY MARK, as the app wears it (mobile/src/ui.tsx TelemetryMark):
 * the ROW curve and the word, white on black. */
function TeleMark() {
  return (
    <span className="al-tele-mark mono">
      <svg viewBox={`${MARK_BOX.x} ${MARK_BOX.y} ${MARK_BOX.w} ${MARK_BOX.h}`} aria-hidden="true">
        <path d={MARK_PATH} fill="none" stroke="currentColor" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Telemetry
    </span>
  );
}

/* LIVE (owner, 2026-12-11, the App Store button working: "Yes, make it public"): the gate is off,
 * the (dev) tag and the noindex with it, and the link is in the account menu for everyone
 * (BarAccount.tsx, Get the app). */
export default async function AppLandingPage() {
  const [snapshot, next, strokes, month, top] = await Promise.all([meterSnapshot(), nextRowerNumber(), strokesOnRecord(), hundredKMonth(), topTen()]);

  return (
    <div id="top" className={`row100k al-page ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style>{css}</style>
      <style>{appCss}</style>

      {/* THE FOLD, measured to the screen (owner, 2026-11-29: the store
          buttons "visible without scrolling" and near the foot of the
          first screen on every phone): the words take what they need, the
          stores sit at the foot, and the phones fill what is left
          (appCss.ts .al-fold, .al-deck-fit). No bar over it (2026-12-01). */}
      <Bar />

      <section className="al-fold">
        <div className="al-wrap al-fold-in">
          <div className="al-fold-words">
            {/* ROW TOGETHER IS THE BIG WORD (owner, 2026-12-01: "I want the row together to be kind of
                the big bold thing, and then if you want to row far, it can kind of be like the
                subtext ... maybe above it"). No "For the Concept2 PM5" ("it's not just for the
                Concept2 PM5 ... we don't need to say that it's just for that"). */}
            {/* THE FOLD'S WORDS, ON A PHONE (owner, 2026-12-09, on his phone: "'If you want to row
                far, row together' ... looks really good on the desktop. It looks less good here";
                "we really want to sell the app on that first glance"): ROW TOGETHER stays the big
                word, the line before it stays on a wide screen and steps aside on a phone, and one
                short line says what the app does (other wordings are in the report of that day). */}
            <h1 className="al-h">
              <span className="al-h-pre">If you want to row far,</span> row together.
            </h1>
            {/* THE LINE (owner, 2026-12-11, of five offered: "I like log it, race it, analyze it"). */}
            <p className="al-lede">Log it, race it, analyze it.</p>
            <LiveMeters snapshot={snapshot} />
          </div>
          {/* THE STATS FIRST (owner, 2026-12-09: "the first page that we should drop them onto is maybe
              the profile page with the stats tab on"; "the one that shows like the best and it's got
              their PRs. That should be up there at the top. And ... this first screen on how steady";
              "more of these analytic screenshots should be up at the top"). It opens on the stats tab
              (p-stats.webp; the shot with TIME ROWED picked in its head is still to be taken), the
              bests and How steady beside it, then the row's read, then the live screens. The pace
              stays at its left so a phone opens with a screen peeking on each side. */}
          <Deck kind="phone" fit dots={false} start={1} label={`${APP_NAME}, screen by screen: your stats, your bests, how steady, the row and the live screens`}>
            <Phone src={`${IMG}/live-pace.webp`} clip={`${IMG}/live-pace.mp4`} alt="Pace, live: average pace, the finish it is on pace for, current pace, meters and time, counting as the row goes" />
            <Phone src={`${IMG}/p-stats.webp`} alt="A rower's stats: lifetime meters, sessions, time rowed, average split and the pace of every row" eager />
            <Phone src={`${IMG}/p-bests.webp`} alt="The bests: race day, 5K, 10K, longest row and biggest day, and the rower against the field" />
            <Phone src={`${IMG}/a-steady.webp`} alt="How steady: pace steadiness and stroke consistency graded, every stroke's split in a histogram, and the pace along the piece" />
            <Phone src={`${IMG}/a-analytics.webp`} alt="A row's analytics: the time, the distance, the average split, this 5K against the ones before and the meters in a week" />
            <Phone src={`${IMG}/a-splits.webp`} alt="The splits: every 500 m with its time, pace and rate" />
            <Phone src={`${IMG}/live-race.webp`} clip={`${IMG}/live-race.mp4`} alt="The race, live: your boat in the middle lane against other rowers' recorded rows, the gap to each in seconds" />
            <Phone src={`${IMG}/feed.webp`} alt="The feed: rows with their distance, pace, time and photo" />
          </Deck>
          <div className="al-fold-cta">
            <Stores />
          </div>
        </div>
      </section>

      {/* TELEMETRY (owner, 2026-12-01: "we also need to introduce telemetry ... a little bit
          telemetry branded, like that white on black lettering"). */}
      <section className="al-tele">
        <div className="al-wrap">
          <TeleMark />
          <h2 className="al-tele-h">Every stroke, live.</h2>
          <p className="al-tele-line">Your phone connects to the PM5 over Bluetooth and records every stroke as you row.</p>
          {strokes && strokes.total > 0 ? <LiveStrokes total={strokes.total} perSec={strokes.perSec} /> : null}
        </div>
      </section>

      {/* THE ANALYTICS, AS THE APP SHOWS THEM (owner, 2026-12-01: "we need more on the analytics
          after a row ... more of our stat pages ... show them in a carousel ... horizontally ...
          vertical screens"). UP THE PAGE, STRAIGHT AFTER TELEMETRY (owner, 2026-12-09: "more of these
          analytic screenshots should be up at the top ... We're going to show this analytic stuff"):
          How steady and the bests open it. */}
      <section>
        <div className="al-wrap">
          <Head eyebrow="Analytics" h="See all the work you have done." line="Splits, pace, rate, force and how steady your stroke is. After every row, and against every row before it." />
        </div>
        <Deck kind="phone" label="A row's analytics and a rower's stats, screen by screen">
          <Phone src={`${IMG}/a-steady.webp`} alt="How steady: pace steadiness and stroke consistency graded, every stroke's split in a histogram, and the pace along the piece" />
          <Phone src={`${IMG}/p-bests.webp`} alt="The bests: race day, 5K, 10K, longest row and biggest day, and the rower against the field" />
          <Phone src={`${IMG}/p-stats.webp`} alt="A rower's stats: lifetime meters, sessions, time rowed, average split and the pace of every row" />
          <Phone src={`${IMG}/a-numbers.webp`} alt="The numbers of a row: split, rate, meters a stroke, watts, work a stroke, drive to recovery, drag and strokes, then the coaching" />
          <Phone src={`${IMG}/a-rate.webp`} alt="Rate and length along the piece, and the force curve of every stroke averaged" />
          <Phone src={`${IMG}/a-splits.webp`} alt="The splits: every 500 m with its time, pace and rate" />
          <Phone src={`${IMG}/p-steady.webp`} alt="How steady across the last ten rows, the rower's force curve against the ideal, and the telemetry log" />
          <Phone src={`${IMG}/a-analytics.webp`} alt="A row's analytics: the time, the distance, the average split, this 5K against the ones before and the meters in a week" />
        </Deck>
      </section>

      <section>
        <div className="al-wrap">
          <Head eyebrow="Your data" h="See every stroke you take." line="Are you getting better? Now you will know." />
        </div>
        <Deck kind="card" label="Every stroke of one row, charted: live, then after">
          {/* HIS ORDER (owner, 2026-12-01): force curve, how steady, rate and length, pace, work a
              stroke, splits. */}
          <ForceLive />
          <SteadyCard />
          <RateLengthCard />
          <PaceLive />
          <WorkCard />
          <SplitsCard />
        </Deck>
      </section>

      <section>
        <div className="al-wrap al-split">
          <Head eyebrow="Coaching" h="A coach after every row." line={<>{APP_NAME} is a coach. It reads the whole row and tells you what to change next time.</>} />
          {/* THREE ITEMS, NOT FIVE (owner, 2026-12-01: "just include 3 items ... For a faster time
              first, and then What's working, and then For the same speed, less effort, in that
              order"): coaching.webp is the hand-shot block cut to those three and numbered 1 to 3. */}
          <div className="al-coach">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${IMG}/coaching.webp`} alt="Coaching by what you are after: a faster time, what is working, and the same speed on less effort" loading="lazy" decoding="async" draggable={false} />
          </div>
        </div>
      </section>

      {/* No "download the app ... yours for good" (owner, 2026-12-01: "I think we just need to say,
          get your rower number"). */}
      {/* No "Download the app and it is yours" under the number either (owner, 2026-12-09: "I don't
          like the phrase"). The line says what is true of the number: they go out in order. */}
      <Ask bib next={next} h="Get your rower number." line="Numbers go out in order. The sooner you start, the lower yours." />

      <HundredK month={month} finished={snapshot.finished} top={top} />

      <section>
        <div className="al-wrap">
          <Head eyebrow="Vs everyone" h="See where you stand." line="How do you stack up? Every row against every rower on record, and what sets you apart." />
        </div>
        <Deck kind="card" label="One row next to every rower on record">
          <SpreadVsCard />
          <SameVsCard />
          <ForceVsCard />
          <PacingVsCard />
          <LengthVsCard />
        </Deck>
      </section>

      {/* YOUR ANALYSIS ABOVE YOUR BESTS (owner, 2026-12-09: "move 'your analysis the moment you
          finish' above 'your best kept'"). */}
      <Pair>
        {/* A BENEFIT, NOT A PAGE (owner, 2026-12-01: "your analysis right after the row"). */}
        <Show eyebrow="Your rows" h="Your analysis, the moment you finish." line="The photos, the numbers, and how it went against your usual.">
          <Phone src={`${IMG}/row.webp`} alt="A row's page: 5,000 m, the two photos, and the row against your usual" />
        </Show>
        <Show eyebrow="Your rows" h="Your number, your page." line="Your photo, your rows and every meter, under your rower number.">
          <Phone src={`${IMG}/profile.webp`} alt="A rower's page: the number, the photo, rows, followers, and a photo from every row" />
        </Show>
      </Pair>

      <Pair>
        {/* NO "YOUR BESTS, KEPT" (owner, 2026-12-09: "this like 'your best, kept' is not very good
            verbiage. It sounds very AI-y ... I don't know what this trailing comma sentence is"): the
            line he likes is the head now. */}
        <Show eyebrow="Progress" h="No more digging for your best 5K." line="Every best you set, with the day you set it.">
          <Phone src={`${IMG}/bests.webp`} alt="Your bests: your fastest 5Ks, ranked, each with its date, split and time" />
        </Show>
        {/* No "It only climbs" (owner, 2026-12-01). */}
        <Show eyebrow="Progress" h="Tracked forever. Always going up." line="Every meter you have ever rowed, added up.">
          <LifetimeCard />
        </Show>
      </Pair>

      <section>
        <div className="al-wrap">
          <Head eyebrow="Shareables" h="Shareables." line="Stickers for your story, drawn from your own rows." />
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
          {/* PICTURES, NOT TEXT (owner, 2026-12-01: "sometimes I'm pressing it and it's trying to
              highlight text ... make sure it's an image and I can hold it or I can open it"): each
              poster is a link to its picture, nothing on it selects, and a long press is the
              phone's own picture menu. */}
          <div className="al-posters">
            <a href={`${IMG}/poster-mine.webp`} target="_blank" rel="noopener">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${IMG}/poster-mine.webp`} alt="A rower's poster: every row of the month, day by day" loading="lazy" decoding="async" />
            </a>
            <a href={`${IMG}/poster-month.webp`} target="_blank" rel="noopener">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${IMG}/poster-month.webp`} alt="The month's poster: everyone's meters, the board and the days" loading="lazy" decoding="async" />
            </a>
          </div>
        </div>
      </section>

      {/* "Climb the month" is gone: the board went up the page into the 100K (owner, 2026-12-09:
          "instead of just saying climb the board"). */}
      <Pair>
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
      <Ask end id="get" next={next} h="Row together." line="If you want to row far, row together." />

      <RowFooter front />
    </div>
  );
}
