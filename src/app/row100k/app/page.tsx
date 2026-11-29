import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { barProps, resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono, css } from "../theme";
import { RowBar } from "../RowBar";
import { RowFooter } from "../RowFooter";
import { CHARITIES, m2dWindow } from "../m2d";
import { appCss } from "./appCss";
import { ForceFigure, PaceFigure, RaceFigure, SAMPLE, SteadyFigure } from "./figures";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ROW, the rowing app (dev)",
  description: "Connect to the monitor and watch the row live, race your past rows and the rowers you follow, and every row logs itself. The board for the month, a feed, stickers, reels and posters.",
  robots: { index: false, follow: false },
};

/* THE LANDING PAGE OF ROW, THE APP (owner, 2026-11-22: "Build me a
 * marketing page ... a landing page for row"; "that row landing page should
 * just be the advertisement for the app ... and as part of that, we do our
 * premium products"). Brought up to date 2026-11-28 (owner: "the page that
 * sells it, that says, hey, these are all the cool features, and here's the
 * link to download it ... update it with the things we've changed now"):
 * THE RACE, the row that logs itself, the read, following and PASSED,
 * stickers, reels and posters, the monthly editions and M2D, read off
 * mobile/DESIGN.md rounds 19 to 64.
 *
 * NOT ON THE PAGE, on purpose: the arcade (owner only, ARCADE_OPEN), Row
 * Club (in development), sending rows to the Concept2 Logbook (waiting on
 * Concept2's keys), live racing against someone rowing now (built, not on).
 *
 * WHERE THE LINE IS, in his words of 11-22: "what we would give out for
 * free is everything, all the way, including the connecting to your rower
 * ... with Bluetooth and seeing that live ... you could still get the
 * basic stats afterwards. But if you wanted ... the more in-depth stats,
 * those fancy charts ... compare yourself" is the subscription: "they're
 * getting that analysis". GETS and ALSO below ARE that line as the page
 * prints it. He had not settled it, and on 11-28 nothing in the app is
 * behind a subscription (there is no checkout), so change GETS, ALSO and
 * PRICE when he does. The read moved to GETS on 11-28: it is in every
 * rower's app today.
 *
 * The page never says the word the brand rules ban for the rower tier
 * (memory, 2026-09-30); it says what every rower gets. It says "rowing
 * machine" and "monitor", never the short word. No cap on M2D anywhere
 * (memory, 2026-11-25). The figures are one made-up row (figures.tsx) and
 * say SAMPLE wherever a number of it is printed.
 *
 * IN DEVELOPMENT (CLAUDE.md, a new page starts there): admin-only in
 * production, a 404 for everyone else, open in local dev, no index, and
 * reached from the DEVELOPMENT group of the account menu (BarAccount.tsx,
 * App landing). It serves at www.rowtember.com/app (rowSegments.ts). When
 * he says it goes live: lift the gate, drop the (dev) tag and move the
 * link. */

/* THE STORE ADDRESSES. iPhone is in App Store review and Android in a
 * closed test (2026-11-28), so both are null. Put each one in the day its
 * store approves it; a platform with an address gets its own button, and
 * with neither the slab is the site's own door (/join). */
const APP_STORE_URL: string | null = null;
const PLAY_URL: string | null = null;

/* What the subscription costs, as printed (owner, 2026-11-22: "we can make
 * it $4.99 sounds about right"). Nothing is on sale yet: there is no
 * checkout behind this figure. */
const PRICE = "$4.99";
void PRICE;

/* WHAT EVERY ROWER GETS. THE RACE and M2D have sections of their own. */
const GETS: { label: string; text: string }[] = [
  {
    label: "The live screen",
    text: "Connect to a Concept2 PM5 over Bluetooth. Current pace, average pace, stroke rate and meters as you row, and the finish you are on pace for.",
  },
  {
    label: "It logs itself",
    text: "Row with the monitor connected and the row is logged the moment it ends, at the time you rowed it, every 500 m split with it. Add your two photos after.",
  },
  {
    label: "The read",
    text: "After the row, the piece in sentences and one thing to work on next time: a split to hold, a rate, the legs.",
  },
  {
    label: "The board",
    text: "Opt in to the month and every meter counts toward 100,000. Rowtember in September, Rowvember in November, a new board every month.",
  },
  {
    label: "Friends",
    text: "Follow rowers and see their rows in the feed and in stories. Like, comment, and hear about it when someone passes you on the board.",
  },
  {
    label: "Stickers and reels",
    text: "A sticker of every row, and the numbers as a reel to lay over your own video. Share or copy them from the row.",
  },
  {
    label: "Posters",
    text: "Your month, or every month, as a poster of the days you rowed. Sized for a story, a post, a square and print.",
  },
];

/* WHAT THE SUBSCRIPTION ADDS, past the three figures. */
const ALSO: { label: string; text: string }[] = [
  { label: "Rate and length", text: "Stroke rate and the length of the stroke, along the whole row." },
  { label: "Work per stroke", text: "What each stroke was worth, from the first to the last." },
];

function Slab() {
  const stores = [
    APP_STORE_URL ? { href: APP_STORE_URL, label: "Get ROW on the App Store" } : null,
    PLAY_URL ? { href: PLAY_URL, label: "Get ROW on Google Play" } : null,
  ].filter((s): s is { href: string; label: string } => s !== null);
  if (stores.length === 0) {
    return (
      <Link className="al-cta" href="/join">
        Become a rower <span className="arr">→</span>
      </Link>
    );
  }
  return (
    <div className="al-ctas">
      {stores.map((s) => (
        <a key={s.href} className="al-cta" href={s.href}>
          {s.label} <span className="arr">→</span>
        </a>
      ))}
    </div>
  );
}

/* The line under the slab while a store is still to come. */
function StoreNote() {
  if (APP_STORE_URL && PLAY_URL) return null;
  const waiting = [APP_STORE_URL ? null : "the App Store", PLAY_URL ? null : "Google Play"].filter(Boolean).join(" and ");
  return (
    <p className="al-note mono">
      ROW is on its way to {waiting}. Your number, your rows and your page are the same on the site and in the app.
      {PLAY_URL ? null : (
        <>
          {" "}
          On Android? <Link href="/android">Test it early</Link>.
        </>
      )}
    </p>
  );
}

export default async function AppLandingPage() {
  const viewer = await resolveViewer();
  if (process.env.NODE_ENV === "production" && !viewer.isAdmin) notFound();
  const m2d = m2dWindow();

  return (
    <div className={`row100k ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style>{css}</style>
      <style>{appCss}</style>
      <RowBar {...barProps(viewer)} />

      <div className="wrap al-fold">
        <div className="al-date mono">
          <span>ROW</span>
          <span>The rowing app · iPhone and Android</span>
        </div>
        <h1 className="al-h">
          The app for the <em>rowing machine</em>
        </h1>
        <p className="al-lede">Connect to the monitor and watch the row as you pull it. Race your past rows and the rowers you follow. Every row logs itself, and the month&rsquo;s board shows where you stand.</p>
        <Slab />
        <StoreNote />
      </div>

      <section>
        <div className="wrap">
          <div className="sec-head">
            <h2>Every rower gets</h2>
            <span className="mono">THE APP</span>
          </div>
          <dl className="al-live">
            <div>
              <dt className="mono">Split</dt>
              <dd>{SAMPLE.live.split}</dd>
            </div>
            <div>
              <dt className="mono">Rate</dt>
              <dd>{SAMPLE.live.rate}</dd>
            </div>
            <div>
              <dt className="mono">Meters</dt>
              <dd>{SAMPLE.live.meters}</dd>
            </div>
          </dl>
          <p className="al-cap mono">The live screen, connected to the monitor · sample row</p>
          <dl className="al-gets">
            {GETS.map((g) => (
              <div key={g.label}>
                <dt className="mono">{g.label}</dt>
                <dd>{g.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="al-race">
        <div className="wrap">
          <div className="sec-head">
            <h2>The race</h2>
            <span className="mono">EVERY ROWER</span>
          </div>
          <div className="al-fig">
            <div className="al-plot">
              <RaceFigure />
            </div>
            <div>
              <h3>Five lanes, five boats</h3>
              <p>
                Set a distance on the monitor and race it. You row in the middle lane against your own past rows, the rowers you follow and the rowers nearest your time. Each lane carries a name, a pace and
                how many seconds ahead or behind.
              </p>
              <p>A boat left behind is replaced by the next one, so every lane is a race. When your best is close, it rows in your lane, and the water turns red as you close on it.</p>
            </div>
          </div>
          <p className="al-cap mono">The race at 3,200 m · sample row</p>
        </div>
      </section>

      {m2d.over ? null : (
        <section>
          <div className="wrap">
            <div className="sec-head">
              <h2>M2D</h2>
              <span className="mono">METERS TO DOLLARS · NOV 26 &ndash; DEC 24</span>
            </div>
            <p className="al-lead">
              Concept2&rsquo;s Holiday Challenge turns meters into dollars for charity, and ROWTEMBER matches it. Every meter you log on ROW through December 24 is matched, and you pick the Las Vegas charity
              your share goes to.
            </p>
            <p className="al-charity mono">{CHARITIES.map((c) => c.name).join(" · ")}</p>
          </div>
        </section>
      )}

      <section>
        <div className="wrap">
          <div className="sec-head">
            <h2>Telemetry</h2>
            <span className="mono">EVERY ROWER</span>
          </div>
          <p className="al-lead">
            Connected to the monitor, ROW records every stroke of the piece. Telemetry is the read of that recording: where the row went well, where it came apart, and how your stroke compares with
            everyone else&rsquo;s.
          </p>

          <div className="al-fig">
            <div className="al-plot">
              <PaceFigure />
            </div>
            <div>
              <h3>Pace along the piece</h3>
              <p>The split at every point of the row, against your average. The start, the sag in the middle, and what was left for the finish.</p>
              <p className="al-find mono">{SAMPLE.paceFinding}</p>
            </div>
          </div>

          <div className="al-fig">
            <div className="al-plot">
              <ForceFigure />
            </div>
            <div>
              <h3>Force curve, against everyone</h3>
              <p>Your average stroke laid over the average stroke of every rower with a recording. Where you put the force on, and where the field does.</p>
              <p className="al-find mono">{SAMPLE.forceFinding}</p>
            </div>
          </div>

          <div className="al-fig">
            <div className="al-plot">
              <SteadyFigure />
            </div>
            <div>
              <h3>How steady</h3>
              <p>Every stroke of the row by its split. A narrow hill is a row held on pace; a wide one wandered.</p>
              <p className="al-find mono">{SAMPLE.steadyFinding}</p>
            </div>
          </div>

          <dl className="al-gets">
            {ALSO.map((g) => (
              <div key={g.label}>
                <dt className="mono">{g.label}</dt>
                <dd>{g.text}</dd>
              </div>
            ))}
          </dl>
          <p className="al-cap mono">
            Figures: a sample row · {SAMPLE.meters.toLocaleString("en-US")} m · {SAMPLE.time} · {SAMPLE.avg}
          </p>

          {/* NOTHING FOR SALE AT LAUNCH (owner, 2026-11-28: "Telemetry is
              gonna be free on launch for sure. We're not gonna try to sell
              anything until we have 100 weekly active users ... So we just
              want them to download it"). The price and the line about the
              subscription are gone; PRICE stays above, unused, for later. */}
        </div>
      </section>

      <section className="al-end">
        <div className="wrap">
          <Slab />
          <p className="al-foot">
            Logging a row works with any rowing machine: you enter the meters and the time and add the two photos. The live screen, the race and Telemetry need a Concept2 monitor with Bluetooth (the PM5),
            because the app reads the strokes from the monitor itself.
          </p>
        </div>
      </section>

      <RowFooter />
    </div>
  );
}
