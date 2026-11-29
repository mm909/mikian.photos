import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { barProps, resolveViewer } from "@/lib/row100kViewer";
import { meterSnapshot } from "@/lib/homeStats";
import { archivo, archivoBlack, spaceMono, css } from "../theme";
import { RowBar } from "../RowBar";
import { RowFooter } from "../RowFooter";
import { appCss } from "./appCss";
import { LiveMeters } from "./LiveMeters";
import { Deck } from "./Deck";
import { ForceLive, PaceLive } from "./LiveCharts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ROW, the rowing app (dev)",
  description: "Connect to your rower and watch every stroke. Every graph of every row, a coach after it, and you against everyone.",
  robots: { index: false, follow: false },
};

/* THE LANDING PAGE OF ROW, THE APP. First built 2026-11-22; rewritten
 * 2026-11-28 as a marketing page (few words, the app itself); THIRD PASS
 * the same night on his read of the second:
 *
 *   - the hook says rower, not monitor; the fold carries the meters rowed
 *     alone (no rower count), the store buttons centred, and the whole of
 *     a phone above the fold on a phone ("Right now only half a screenshot
 *     is above the fold"): a short head, the count, the phone cut to the
 *     small viewport height;
 *   - the phone in the fold is the live row, all four of its pages, swiped
 *     like the race was ("we want to do the exact same thing for the
 *     front"): pace, the race and the produced page as clips filmed at a
 *     clock's own speed, then the page that ends the row;
 *   - LIVE and AFTER are two sections: the pace along the piece drawn to
 *     the 1,000 m mark and the force curve drawn each stroke, live, then
 *     every graph of the read, and right after it you against everyone;
 *   - every chart card in one box of one height, the middle one centred
 *     with the next ones a sliver at the sides, nothing clipping a border,
 *     the splits with their watts;
 *   - every number real ("Anyone where we're showing stats, I want to
 *     show real data"), M2D nowhere on the page, and new sections: bests,
 *     lifetime rankings, a row's page, shareables, a profile with its
 *     photo, the September board at the 15th, a feed with pictures, and
 *     the Concept2 Logbook behind C2_LIVE.
 *
 * THE PICTURES (public/row100k/app-landing/) were taken 2026-11-28 off the
 * app's web build in headless Chrome, against a LOCAL copy of the live
 * database (read from live, written only to a local Postgres; nothing was
 * written to live). They are the owner's own account (rower 001, Mikian:
 * his name, his photo and his rows, which he cleared for any picture) and
 * the public board's names. The rows are his 5K of Nov 27 (19:16.4) and
 * its read; the field in "against everyone" is every recording there is.
 * The live row is the app's simulator rowed at a clock's own speed from
 * about 1,000 m, the boats on the water his own past 5Ks (nobody else's).
 * The board is September 2026 as it stood on the 15th. The feed is his
 * own rows. The two live cards are drawn here (LiveCharts.tsx) off the
 * recording of the Nov 27 row (liveData.ts).
 *
 * STANDING: no price, never the word for no charge, no disclaimers, no
 * handle or address on any picture, nothing about M2D (owner, 2026-11-28:
 * "we shouldn't use M2D at all on ... the landing page for the app").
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

/* Store-style buttons in the site's own type (not the stores' badge art). */
function Stores({ className = "" }: { className?: string }) {
  const stores = [
    { href: APP_STORE_URL, small: "Download on the", big: "App Store" },
    { href: PLAY_URL, small: "Get it on", big: "Google Play" },
  ];
  return (
    <div className={`al-stores ${className}`}>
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

/* A screen of the app in a thin dark frame: a still, or a clip with its
 * first frame for a poster. */
function Phone({ src, alt, clip, eager = false }: { src: string; alt: string; clip?: string; eager?: boolean }) {
  return (
    <div className="al-phone">
      {clip ? (
        <video src={clip} poster={src} autoPlay muted loop playsInline preload={eager ? "auto" : "metadata"} aria-label={alt} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} width={780} height={1688} loading={eager ? "eager" : "lazy"} decoding="async" />
      )}
    </div>
  );
}

/* One of the app's cards in the one box every card sits in. */
function Box({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="al-box">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" decoding="async" />
    </div>
  );
}

function Head({ h, line, mid = false }: { h: ReactNode; line?: string; mid?: boolean }) {
  return (
    <div className={`al-head${mid ? " al-mid" : ""}`}>
      <h2>{h}</h2>
      {line ? <p>{line}</p> : null}
    </div>
  );
}

/* A section of words beside one phone; `flip` puts the phone first on a
 * wide screen. */
function Beside({ h, line, src, alt, flip = false }: { h: string; line: string; src: string; alt: string; flip?: boolean }) {
  return (
    <section>
      <div className={`al-wrap al-split${flip ? " al-flip" : ""}`}>
        <Head h={h} line={line} />
        <div className="al-shot">
          <Phone src={src} alt={alt} />
        </div>
      </div>
    </section>
  );
}

export default async function AppLandingPage() {
  const viewer = await resolveViewer();
  if (process.env.NODE_ENV === "production" && !viewer.isAdmin) notFound();
  const snapshot = await meterSnapshot();

  return (
    <div className={`row100k ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style>{css}</style>
      <style>{appCss}</style>
      <RowBar {...barProps(viewer)} banners={false} />

      <section className="al-fold">
        <div className="al-wrap al-fold-grid">
          <div className="al-fold-words">
            <h1 className="al-h">
              Connect to your rower. <em>Watch every stroke.</em>
            </h1>
            <LiveMeters snapshot={snapshot} />
            <Stores />
          </div>
          <div className="al-wide">
            <Deck kind="phone" label="ROW during a row: pace, the race, the produced page and the end of the row">
              <Phone src={`${IMG}/live-pace.webp`} clip={`${IMG}/live-pace.mp4`} alt="Pace, live: average pace, the finish it is on pace for, current pace, meters and time, counting as the row goes" eager />
              <Phone src={`${IMG}/live-race.webp`} clip={`${IMG}/live-race.mp4`} alt="The race, live: your boat in the middle lane against your own past 5Ks, the gap to each in seconds" />
              <Phone src={`${IMG}/live-show.webp`} clip={`${IMG}/live-show.mp4`} alt="The produced page, live: meters left, average pace and finish over the race, the force curve of each stroke under it" />
              <Phone src={`${IMG}/live-end.webp`} alt="The end of the row: discard it or log it" />
            </Deck>
          </div>
          <Stores className="al-fold-stores" />
        </div>
      </section>

      <section>
        <div className="al-wrap">
          <Head h="Drawn as you row." line="Pace and force, stroke by stroke." mid />
          <div className="al-pair">
            <PaceLive />
            <ForceLive />
          </div>
        </div>
      </section>

      <section>
        <div className="al-wrap">
          <Head h="Every graph, every row." line="After the row, all of it." mid />
          <div className="al-wide">
            <Deck kind="card" label="The read of one row, chart by chart">
              <Box src={`${IMG}/card-steady.webp`} alt="How steady: steady pace 85, same stroke 78, the spread of every stroke's split" />
              <Box src={`${IMG}/card-pace.webp`} alt="Pace along the piece" />
              <Box src={`${IMG}/card-rate.webp`} alt="Rate and length along the piece" />
              <Box src={`${IMG}/card-force.webp`} alt="Force curve, 483 strokes averaged" />
              <Box src={`${IMG}/card-work.webp`} alt="Work per stroke" />
              <Box src={`${IMG}/splits.webp`} alt="Every 500 m split: meters, time, split, rate and watts" />
            </Deck>
          </div>
          <div className="al-sub">
            <Head h="You, against everyone." line="Your graph over the field’s." mid />
          </div>
          <div className="al-wide">
            <Deck kind="card" label="One row against every rower">
              <Box src={`${IMG}/vs-force.webp`} alt="Your force curve against everyone's" />
              <Box src={`${IMG}/vs-pace.webp`} alt="Your pace through the piece against everyone's" />
              <Box src={`${IMG}/vs-spread.webp`} alt="Split spread: steadier than 67% of rowers" />
              <Box src={`${IMG}/vs-work.webp`} alt="Joules a stroke: bigger strokes than 71% of rowers" />
              <Box src={`${IMG}/vs-length.webp`} alt="Meters a stroke against every rower" />
              <Box src={`${IMG}/vs-same.webp`} alt="Same stroke against every rower" />
            </Deck>
          </div>
        </div>
      </section>

      <section>
        <div className="al-wrap al-split">
          <Head h="A coach after every row." line="What to change next time." />
          <div className="al-shot al-coach">
            <Box src={`${IMG}/coaching.webp`} alt="Coaching by what you are after: a longer row, a faster time, the same speed on less effort, and what is working" />
          </div>
        </div>
      </section>

      <Beside flip h="Your fastest 5K, kept." line="Every best, ranked." src={`${IMG}/bests.webp`} alt="Bests: your fastest 5Ks, all time, ranked" />
      <Beside h="Ranked for life." line="Every meter you have ever rowed." src={`${IMG}/rankings.webp`} alt="Rankings, all time, total meters" />
      <Beside flip h="Every row, its own page." line="The photos, the numbers, the read." src={`${IMG}/row.webp`} alt="A row's page: 5,000 m at 1:55.6, the two photos, and the row against your usual" />

      <section>
        <div className="al-wrap al-split">
          <Head h="Made to post." line="Stickers, reels and posters. For your story, your feed and your wall." />
          <div className="al-wide">
            <Deck kind="phone" label="Shareables: stickers, reel overlays and posters">
              <Phone src={`${IMG}/stickers.webp`} alt="Stickers for your story and reel overlays for your edit" />
              <Phone src={`${IMG}/posters.webp`} alt="A poster of your rows, in sizes for a story, a post and print" />
            </Deck>
          </div>
        </div>
      </section>

      <Beside flip h="Your page." line="Your photo, your rows, your numbers." src={`${IMG}/profile.webp`} alt="A rower's profile: the photo, rows, followers, and a photo from every row" />
      <Beside h="Climb the month." line="Every meter counts toward 100,000." src={`${IMG}/board.webp`} alt="The September board on the 15th: meters rowed this month and the 100K club" />
      <Beside flip h="Row with your friends." line="Follow rowers. See every row." src={`${IMG}/feed.webp`} alt="The feed: a row with its distance, pace, time and photo" />

      {C2_LIVE ? (
        <section>
          <div className="al-wrap">
            <Head h="Straight to your Logbook." line="Every row goes to your Concept2 Logbook by itself." mid />
          </div>
        </section>
      ) : null}

      <section className="al-end">
        <div className="al-wrap">
          <h2 className="al-h al-h-end">
            Connect to your rower. <em>Watch every stroke.</em>
          </h2>
          <Stores />
        </div>
      </section>

      <RowFooter />
    </div>
  );
}
