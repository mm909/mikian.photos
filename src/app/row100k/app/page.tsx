import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { barProps, resolveViewer } from "@/lib/row100kViewer";
import { meterSnapshot } from "@/lib/homeStats";
import { archivo, archivoBlack, spaceMono, css } from "../theme";
import { RowBar } from "../RowBar";
import { RowFooter } from "../RowFooter";
import { CHARITIES, m2dWindow } from "../m2d";
import { appCss } from "./appCss";
import { LiveMeters } from "./LiveMeters";
import { BoardClimb } from "./BoardClimb";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ROW, the rowing app (dev)",
  description: "Connect to your monitor and watch every stroke. Every graph of every row, coaching after it, and you against everyone.",
  robots: { index: false, follow: false },
};

/* THE LANDING PAGE OF ROW, THE APP. First built 2026-11-22 (owner: "Build
 * me a marketing page ... a landing page for row"); REWRITTEN 2026-11-28
 * as a marketing page on his read of the first one: "too many words";
 * "we need more screenshots of the app in here ... we need to think
 * marketing"; "instead of saying the board, just show them an image of the
 * board and people with different meters climbing it"; the race as "actual
 * video of it working"; "lean into the analytics and tracking and
 * history"; "I literally want to show every graph that we pull"; "a
 * section here for coaching ... close to the top fold"; "comparing
 * yourself to others ... here's your graph, here's someone else's graph";
 * the top fold carries how many meters have been rowed, "ticking up", and
 * the store links.
 *
 * WHAT IS NOT ON IT, on his word the same day: no call for Android testers
 * and no /join fallback (the page goes live when the app is in the
 * stores); not "the app for the rowing machine"; no "sample row"; no
 * lanes-and-boats count; no meters-to-dollars; no disclaimers; nothing
 * that says a Concept2 monitor is needed. Standing: nothing for sale (no
 * price, no subscription, and the page never says the word for no
 * charge; it just does not mention cost), no cap on M2D, no handle or
 * address on any picture.
 *
 * THE PICTURES are the app itself (public/row100k/app-landing/), taken
 * 2026-11-28 off the app's web build in headless Chrome against the local
 * sandbox database (scripts/dev-app-db.mjs): the monitor and the race from
 * the demo row, the read of that demo row, and a sample rower's profile,
 * calendar and feed. Sample names only; the owner's own sandbox account
 * was renamed in the picture.
 *
 * THE HOOK, three ways (the first is on the page):
 *   1. Connect to your monitor. Watch every stroke.
 *   2. Every stroke, live from your monitor.
 *   3. Your monitor, read stroke by stroke.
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

const IMG = "/row100k/app-landing";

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

/* A screen of the app in a plain phone outline. */
function Phone({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  return (
    <div className="al-phone">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={780} height={1688} loading={eager ? "eager" : "lazy"} decoding="async" />
    </div>
  );
}

/* A strip of the app's own chart cards, scrolled sideways on a phone. */
function Strip({ cards }: { cards: { src: string; alt: string }[] }) {
  return (
    <div className="al-strip">
      {cards.map((c) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={c.src} src={c.src} alt={c.alt} loading="lazy" decoding="async" />
      ))}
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

export default async function AppLandingPage() {
  const viewer = await resolveViewer();
  if (process.env.NODE_ENV === "production" && !viewer.isAdmin) notFound();
  const snapshot = await meterSnapshot();
  const m2d = m2dWindow();

  return (
    <div className={`row100k ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style>{css}</style>
      <style>{appCss}</style>
      <RowBar {...barProps(viewer)} />

      <section className="al-fold">
        <div className="al-wrap al-split">
          <div>
            <h1 className="al-h">
              Connect to your monitor. <em>Watch every stroke.</em>
            </h1>
            <LiveMeters snapshot={snapshot} />
            <Stores />
          </div>
          <Phone src={`${IMG}/live.webp`} alt="ROW connected to the monitor: average pace, the finish you are on pace for, current pace, meters and time" eager />
        </div>
      </section>

      <section>
        <div className="al-wrap">
          <Head h="Every graph, every row." line="Pace, force, rate, length, work and steadiness, stroke by stroke." />
          <Strip
            cards={[
              { src: `${IMG}/pace.webp`, alt: "Pace along the piece" },
              { src: `${IMG}/force.webp`, alt: "Force curve" },
              { src: `${IMG}/steady.webp`, alt: "How steady: steady pace and same stroke scores over the spread of every stroke" },
              { src: `${IMG}/rate-length.webp`, alt: "Rate and length along the piece" },
              { src: `${IMG}/work.webp`, alt: "Work per stroke" },
              { src: `${IMG}/splits.webp`, alt: "Every 500 m split" },
            ]}
          />
        </div>
      </section>

      <section>
        <div className="al-wrap al-split">
          <div>
            <Head h="A coach after every row." line="What to change next time, by what you are after." />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="al-card" src={`${IMG}/coaching.webp`} alt="Coaching: to row more meters, try 6,000 m at 1:58.4; to hold one pace, pace the next one the same way; for a faster time, row the next one a beat higher, 31 strokes a minute" loading="lazy" decoding="async" />
        </div>
      </section>

      <section>
        <div className="al-wrap">
          <Head h="You, against everyone." line="Your graph over the field’s." />
          <Strip
            cards={[
              { src: `${IMG}/vs-force.webp`, alt: "Your force curve against everyone's" },
              { src: `${IMG}/vs-pace.webp`, alt: "Your pace through the piece against everyone's" },
              { src: `${IMG}/vs-spread.webp`, alt: "How steady you were against everyone" },
              { src: `${IMG}/vs-rate-length.webp`, alt: "Your rate and stroke length against every rower" },
              { src: `${IMG}/vs-work.webp`, alt: "Your work per stroke against everyone" },
              { src: `${IMG}/every-split.webp`, alt: "The split of every row you have rowed against everyone's" },
              { src: `${IMG}/every-5k.webp`, alt: "Your 5Ks against everyone's" },
              { src: `${IMG}/every-length.webp`, alt: "The length of every row you have rowed against everyone's" },
            ]}
          />
        </div>
      </section>

      <section>
        <div className="al-wrap al-split al-flip">
          <div>
            <Head h="Race your best." line="Your old rows and the rowers you follow, on the water with you." />
          </div>
          <div className="al-phone">
            <video src={`${IMG}/race.mp4`} poster={`${IMG}/race.webp`} autoPlay muted loop playsInline preload="metadata" aria-label="The race in ROW: your boat in the middle lane against your past rows and other rowers, the gap to each in seconds" />
          </div>
        </div>
      </section>

      <section>
        <div className="al-wrap al-split">
          <div>
            <Head h="Log a row. Keep them all." line="Every row, every month, the pace of all of them." />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="al-card al-cal" src={`${IMG}/calendar.webp`} alt="The calendar of meters per day, and every month against 100,000 m" loading="lazy" decoding="async" />
          </div>
          <Phone src={`${IMG}/history.webp`} alt="A rower's page: meters, sessions, time rowed, average split and the pace of every row" />
        </div>
      </section>

      <section>
        <div className="al-wrap">
          <Head h="Climb the month." line="Every meter counts toward 100,000." />
          <BoardClimb />
        </div>
      </section>

      <section>
        <div className="al-wrap al-split al-flip">
          <div>
            <Head h="Row with your friends." line="Follow rowers. See every row. Know when someone passes you." />
          </div>
          <Phone src={`${IMG}/feed.webp`} alt="The feed: rows from the rowers you follow, with distance, pace and time" />
        </div>
      </section>

      {m2d.over ? null : (
        <section>
          <div className="al-wrap">
            <Head h="M2D" line="Concept2’s Holiday Challenge, matched by ROWTEMBER. You pick the Las Vegas charity." />
            <p className="al-charity mono">{CHARITIES.map((c) => c.name).join(" · ")}</p>
          </div>
        </section>
      )}

      <section className="al-end">
        <div className="al-wrap">
          <h2 className="al-h al-h-end">
            Connect to your monitor. <em>Watch every stroke.</em>
          </h2>
          <Stores />
        </div>
      </section>

      <RowFooter />
    </div>
  );
}
