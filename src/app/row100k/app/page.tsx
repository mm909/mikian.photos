import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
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
import { ForceVsCard, LengthVsCard, PacingVsCard, RateLengthCard, SameVsCard, SplitsCard, SpreadVsCard, SteadyCard, WorkCard } from "./ReadCharts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${APP_NAME}, the rowing app (dev)`,
  description: "Connect your rower and watch every stroke. Your row read back the moment you stop, next to every rower on record.",
  robots: { index: false, follow: false },
};

/* THE LANDING PAGE OF ROW, THE APP. First built 2026-11-22; rewritten
 * 2026-11-28 as a marketing page (few words, the app itself), a third
 * pass the same night, and this FOURTH PASS on his read of the third:
 *
 *   - the hook is "Watch every stroke." with a smaller line about
 *     connecting the rower; the 23% force curve (the ROW mark, the app's
 *     own src/logo.tsx path) heads the fold and is the one blue thing in
 *     it; the meters rowed are big and ink under "Meters rowed"; the app's
 *     name is APP_NAME (appName.ts), so a rename is one line;
 *   - every word on the page is centred ("the direction we're going here
 *     is probably centered");
 *   - the phones in the fold open on the race with the show to its left
 *     and pace to its right, all three clips of the app's own monitor with
 *     its bar hidden (Clip.tsx: never a black box); the page that ends the
 *     row is gone;
 *   - every chart is drawn here off real numbers (LiveCharts.tsx,
 *     ReadCharts.tsx, readData.ts): a real title, one line of why it is
 *     worth a look, drawn in when it comes into view, nothing cut off;
 *     the pace along the piece is the whole 5,000 m in five seconds;
 *   - "against everyone" is now how everyone else rows: each card says
 *     where the row stands and what to work on;
 *   - the bests are every best, not the 5K; the shareables are the real
 *     stickers and posters, drawn by the site's own engines.
 *
 * THE PICTURES (public/row100k/app-landing/) were made 2026-11-28 against a
 * LOCAL copy of the live database (read from live, written only to a local
 * Postgres; nothing was written to live). The owner's own account (rower
 * 001, Mikian: his name, his photo and his rows, which he cleared for any
 * picture) and the public board's names. The clips are the app's
 * simulator at a clock's own speed (the race from about 800 m, where the
 * field is on the water; pace from about 2,500 m) and the show at three
 * times; the boats on the race are other rowers' recorded rows and his
 * own best. The stickers and posters are drawn by share/serverCard.ts and
 * poster/serverPoster.ts with his rows. The feed is rows that are already
 * public on the board.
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

function Head({ h, line }: { h: ReactNode; line?: string }) {
  return (
    <div className="al-head">
      <h2>{h}</h2>
      {line ? <p>{line}</p> : null}
    </div>
  );
}

/* A few words over one phone, centred. Two of them sit side by side on a
 * wide screen (Pair). */
function Show({ h, line, src, alt }: { h: string; line: string; src: string; alt: string }) {
  return (
    <div className="al-show">
      <Head h={h} line={line} />
      <Phone src={src} alt={alt} />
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
  const snapshot = await meterSnapshot();

  return (
    <div className={`row100k ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style>{css}</style>
      <style>{appCss}</style>
      <RowBar {...barProps(viewer)} banners={false} />

      <section className="al-fold">
        <div className="al-wrap al-fold-words">
          <div className="al-brand">
            <Mark />
            <span className="al-name">{APP_NAME}</span>
          </div>
          <h1 className="al-h">Watch every stroke.</h1>
          <p className="al-lede">Connect your rower, and {APP_NAME} draws each stroke as you pull it.</p>
          <LiveMeters snapshot={snapshot} />
          {/* THE DOWNLOAD BUTTONS ABOVE THE FOLD on every screen (owner,
              2026-11-29: "above the fold, download buttons ... if we need to
              resize my previews, that's fine ... Our CTA needs to be there"). */}
          <Stores />
        </div>
        <Deck kind="phone" start={1} label={`${APP_NAME} during a row: the show, the race and pace`}>
          <Phone src={`${IMG}/live-show.webp`} clip={`${IMG}/live-show.mp4`} alt="The show, live: meters left, average pace and finish over the race, the camera moving between the boats and the field" />
          <Phone src={`${IMG}/live-race.webp`} clip={`${IMG}/live-race.mp4`} alt="The race, live: your boat in the middle lane against other rowers' recorded rows, the gap to each in seconds" eager />
          <Phone src={`${IMG}/live-pace.webp`} clip={`${IMG}/live-pace.mp4`} alt="Pace, live: average pace, the finish it is on pace for, current pace, meters and time, counting as the row goes" />
        </Deck>
        <div className="al-fold-stores">
          <Stores />
        </div>
      </section>

      <section>
        <div className="al-wrap">
          <Head h="Drawn as you row." line="Pace and force, stroke by stroke." />
          <div className="al-pair">
            <PaceLive />
            <ForceLive />
          </div>
        </div>
      </section>

      <section>
        <div className="al-wrap">
          <Head h="Then, the read." line="Your row, charted the moment you stop." />
        </div>
        <Deck kind="card" label="The read of one row, chart by chart">
          <SteadyCard />
          <RateLengthCard />
          <WorkCard />
          <SplitsCard />
        </Deck>
      </section>

      <section>
        <div className="al-wrap">
          <Head h="See how everyone else rows." line="Your row next to every rower on record, and what to work on next." />
        </div>
        <Deck kind="card" label="One row next to every rower on record">
          <SpreadVsCard />
          <SameVsCard />
          <ForceVsCard />
          <PacingVsCard />
          <LengthVsCard />
        </Deck>
      </section>

      <section>
        <div className="al-wrap al-show">
          <Head h="A coach after every row." line="What to change next time." />
          <div className="al-coach">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${IMG}/coaching.webp`} alt="Coaching by what you are after: a longer row, a faster time, the same speed on less effort, and what is working" loading="lazy" decoding="async" />
          </div>
        </div>
      </section>

      <Pair>
        <Show h="Your bests, kept." line="Every personal best, tracked and ranked." src={`${IMG}/bests.webp`} alt="Your bests: fastest 5k, fastest 10k, longest row and biggest day, each with its place" />
        <Show h="Ranked for life." line="Every meter you have ever rowed." src={`${IMG}/rankings.webp`} alt="Rankings, all time, total meters" />
      </Pair>

      <Pair>
        <Show h="Every row, its own page." line="The photos, the numbers, the read." src={`${IMG}/row.webp`} alt="A row's page: 5,000 m at 1:55.6, the two photos, and the row against your usual" />
        <Show h="Your page." line="Your photo, your rows, your numbers." src={`${IMG}/profile.webp`} alt="A rower's profile: the photo, rows, followers, and a photo from every row" />
      </Pair>

      <section>
        <div className="al-wrap">
          <Head h="Made to post." line="Stickers for your story, drawn from your own rows." />
        </div>
        <Deck kind="story" start={1} label="Stickers from one rower's rows, on a story">
          <Story src={`${IMG}/stk-row.webp`} alt="This row: 5,000 m, 19:16.4 and the split, on a story" />
          <Story src={`${IMG}/stk-month.webp`} alt="The month: the meters rowed this month, on a story" />
          <Story src={`${IMG}/stk-splits.webp`} alt="The splits: every 500 m of the row, on a story" />
          <Story src={`${IMG}/stk-tags.webp`} alt="The tags: the row's figures as tags, on a story" />
          <Story src={`${IMG}/stk-stack.webp`} alt="The stack: the row's figures stacked, on a story" />
          <Story src={`${IMG}/stk-receipt.webp`} alt="The receipt: the row printed as a receipt, on a story" />
          <Story src={`${IMG}/stk-total.webp`} alt="The month total, on a story" />
        </Deck>
        <div className="al-wrap al-sub">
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
        <Show h="Climb the month." line="Every meter counts toward 100,000." src={`${IMG}/board.webp`} alt="The September board on the 15th: meters rowed this month and the 100K club" />
        <Show h="Row with your friends." line="Follow rowers. See their rows and their photos." src={`${IMG}/feed.webp`} alt="The feed: rows with their distance, pace, time and photo" />
      </Pair>

      {C2_LIVE ? (
        <section>
          <div className="al-wrap">
            <Head h="Straight to your Logbook." line="Every row goes to your Concept2 Logbook by itself." />
          </div>
        </section>
      ) : null}

      <section className="al-end">
        <div className="al-wrap al-fold-words">
          <Mark />
          <h2 className="al-h al-h-end">Watch every stroke.</h2>
          <Stores />
        </div>
      </section>

      <RowFooter />
    </div>
  );
}
