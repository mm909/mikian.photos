import type { Metadata } from "next";
import { appOnly } from "../GetTheApp";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type CSSProperties } from "react";
import { barProps, resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono, css } from "../theme";
import { RowBar } from "../RowBar";
import { RowFooter } from "../RowFooter";
import { nowMs } from "@/lib/row100k";
import { currentRace, hoursLine, raceOpenFor, raceOver, racePhase, waveTime } from "../raceday";
import { raceWithSettings } from "../racedaySettings";
import { listRacers } from "../racedayData";
import { postingWindow, resultBoard } from "../raceResults";
import { ArchiveFoot, ArchiveHead } from "../raceresults/ArchiveHead";
import { RaceResults } from "../raceresults/RaceResults";
import { rrCss } from "../raceresults/rrCss";
import { FIELD_SHOWS_AT, Field } from "./Field";
import { RaceShare, type RaceFacts } from "./RaceShare";
import { raceFactsOf } from "../shareables/waveShare";
import { rdCss } from "./rdCss";
import { SignupPanel, type OwnTiming } from "./SignupPanel";

/* THE RESULTS BOARD, and when this page starts pointing at it: a day
 * before the doors. Earlier it is an empty grid. */
const RESULTS_HREF = "/raceday/results";
const DAY_MS = 24 * 3_600_000;

export const dynamic = "force-dynamic";

/* THE PAGE IS PUBLIC NOW (owner, 2026-09-12: "make the race day sign up
 * page live"), so the noindex came off with the gate. It was there for the
 * two days the page was admin-only and would have quietly outlived the
 * reason for it — a page nobody can find is not live.
 *
 * AND IT HAS A CARD. The ads say mikianmusser.com and the rail carries a
 * stranger from the root to here, but the other way a person arrives is a
 * link somebody pastes, and until now that previewed as a bare URL. The
 * image is the story ad's own masthead band — the same RACE DAY, the same
 * date, the same photograph — cut to 1200 by 630 and saved as a file,
 * because an OG image is fetched by a crawler that will not run a canvas.
 * Re-cut it from the studio when the picture changes; it is a snapshot,
 * not a render.
 *
 * TWO TITLES (2026-10-01): once the race is run the page is the archive
 * and a pasted link should say RESULTS, not invite anybody to a race that
 * has happened. Read off the code clock alone (racePhase), no settings
 * read, so metadata costs nothing; the hour between a posted sheet and the
 * six-hour rule is the one case this lags the page, and it only lags on a
 * link preview. */
const OG = { url: "/row100k/raceday/og.jpg", width: 1200, height: 630 };

export function generateMetadata(): Metadata {
  if (racePhase(currentRace()) === "raced") {
    return {
      title: "Race day results — Rowtember 2026",
      description: "The 5,000 m results from race day. Sunday, Sep 27. The Strip Barbell, The Engine Room.",
      openGraph: { title: "Race day results — Rowtember 2026", description: "The 5,000 m results from race day.", images: [OG] },
      twitter: { card: "summary_large_image", title: "Race day results — Rowtember 2026", description: "The 5,000 m results from race day.", images: [OG.url] },
    };
  }
  return {
    title: "Race day — Rowtember 2026",
    description: "A timed 5,000 m trial at The Strip Barbell, Las Vegas. Sunday, Sep 27, 6–9 PM. Race it or come and watch.",
    openGraph: {
      title: "Race day — Rowtember 2026",
      description: "A timed 5,000 m trial. Sunday, Sep 27, 6–9 PM. The Strip Barbell, The Engine Room.",
      images: [OG],
    },
    twitter: {
      card: "summary_large_image",
      title: "Race day — Rowtember 2026",
      description: "A timed 5,000 m trial. Sunday, Sep 27, 6–9 PM. The Strip Barbell, The Engine Room.",
      images: [OG.url],
    },
  };
}

/* RACE DAY (owner, 2026-09-10): a timed 5,000 m trial at The Strip Barbell
 * on the last Sunday of Rowtember. Free — a rower registers, the owner puts
 * them in a wave, and an email tells them which one.
 *
 * THE PAGE IS THE FLYER (owner, 2026-09-11, looking at the story ad: "I
 * really like the flyer — the first flyer, with RACE DAY that are on top of
 * each other. Let us see if that can be the UI that we show when we are
 * signing up"). The stub of facts this page used to open with is gone; the
 * bill is here instead, in the order the ad sets it: a thick rule, the
 * promoter line with the day flush right, RACE over DAY jammed to the
 * measure, a hairline, the piece, the first wave, the bracketed strip
 * between two rules, THE HOUSE — and then, exactly where the ad prints its
 * OPT IN slab, THE ACT. The canvas source is poster/raceday.ts; this is
 * that composition translated into HTML and CSS, not imported from it, and
 * the two are kept honest by reading the same RaceDef.
 *
 * NOTHING HERE IS TYPED THAT THE RACE ALREADY KNOWS. The hours come from
 * hoursLine(race) and the first wave from waveTime(race, 1), so the console
 * moving a time moves the bill — there is no sentence for it to disagree
 * with. And the race itself comes from resolvedRace(), not currentRace():
 * the bill has to be the race AS IT STANDS, overrides and all, or the owner
 * moving the first wave in /row100k/race-admin would mail every rower one
 * time while this page went on printing another.
 *
 * WHAT CAME OFF (owner, 2026-09-11, the same message): no ROWED IN WAVES OF
 * EIGHT, no NEW THIS SEPTEMBER, no MEN AND WOMEN SCORED APART, no SIGN UP BY
 * SAT SEP 26, and no registration-closes line anywhere. Names are taken
 * through race night (raceday.signupClosesAt; owner, 2026-09-25: "Let
 * people sign up all the way through the night"), so there is no deadline
 * to announce. Later the same day, the THE HOUSE label over the venue mark went
 * too ("Remove the house on race day ads") — off the ads and off this page
 * in one pass, because the mark is the credit and naming it twice was the
 * only sentence that block ever spent on itself.
 *
 * IT IS STILL A PAGE. The act is not a picture of a button: sign in, opt in
 * as a racer, sign up as a spectator, the confirmation with the wave once
 * one is assigned, opting out and the waiver ask all live inside the slab
 * at the foot of the bill (SignupPanel). THE RACERS follow underneath, one
 * board table, and only once FIELD_SHOWS_AT names are in it.
 *
 * MONOCHROME (owner, 2026-09-11: "on the race day sign up, let us stick
 * with monochromatic — just black and whites, whites on black"). Everything
 * between the bar and the footer sits on the ink ground of .rd-dark, the
 * water blue is off this surface entirely, and rdCss.ts carries the grey
 * ladder with the contrast it was chosen on.
 *
 * HIDDEN FOR NOW (owner: "this should be hidden in development for now").
 * raceOpenFor is the one switch: open in local dev so the page can be
 * driven signed out, admin-only in production until the owner opens it.
 *
 * BLACKOUT: the field prints TIMES, never meters. A fastest 5k is public
 * even for one of the elite while a window is open (the elite rule hides
 * their meters, not their clock), so this page reads the same to everybody
 * and nothing on it has to be masked. */

/* ARCHIVO BLACK, measured off the face the page actually loads — the
 * next/font build, ctx.measureText at 1000 px in the dev browser — as a
 * share of the em. It is here because the bill FITS each display line
 * flush to the measure: a four-letter word and a three-letter word that
 * span the same column cannot be one size, and that stepped block is the
 * whole look. The canvas ad measures the face to do it (paint.fitSize); a
 * server-rendered page has no measuring context, so it does the same
 * arithmetic from these numbers and hands the answer to CSS as --k. */
const ADV: Record<string, number> = {
  A: 0.778, B: 0.778, C: 0.778, D: 0.778, E: 0.722, F: 0.667, G: 0.833,
  H: 0.833, I: 0.389, J: 0.667, K: 0.833, L: 0.667, M: 0.944, N: 0.833,
  O: 0.833, P: 0.722, Q: 0.833, R: 0.778, S: 0.722, T: 0.722, U: 0.833,
  V: 0.778, W: 1, X: 0.778, Y: 0.778, Z: 0.722,
  " ": 0.333, ",": 0.333, ".": 0.333, "–": 0.5,
};
/* Every digit is one width in this face, which is what lets a bracket of
 * numbers line up at all. */
const DIGIT = 0.667;
/* And every pair it kerns — all 98 of them, off the same measurement. The
 * first cut of this carried only the pairs worth more than .03 em and RACE
 * came out nine pixels short of the rule above it while DAY, whose two
 * pairs were both in the short list, sat flush: on a headline the whole
 * point of which is two lines ending on the same edge, a missing .018 is
 * not a rounding error, it is the design. */
const KERN: Record<string, number> = {
  AC: -0.018, AG: -0.018, AO: -0.018, AQ: -0.019, AT: -0.069, AU: -0.034,
  AV: -0.055, AW: 0.008, AY: -0.085, BA: -0.017, BU: -0.026, "B,": 0.025,
  "B.": 0.016, "C,": 0.025, "C.": 0.017, DA: -0.043, DV: -0.034, DW: 0.017,
  DY: -0.034, "D,": -0.01, "D.": -0.017, FA: -0.094, "F,": -0.146,
  "F.": -0.153, "G,": 0.016, "G.": 0.01, JA: -0.026, "J,": -0.018,
  "J.": -0.026, KC: -0.034, KG: -0.034, KO: -0.034, LC: -0.017, LG: -0.017,
  LO: -0.017, LT: -0.051, LU: -0.026, LV: -0.051, LW: -0.017, LY: -0.077,
  NA: -0.01, OA: -0.034, OT: -0.026, OV: -0.043, OW: -0.017, OX: -0.052,
  OY: -0.068, "O,": -0.017, "O.": -0.026, PA: -0.085, "P,": -0.18,
  "P.": -0.188, QA: 0.017, QT: -0.018, QV: -0.043, QY: -0.051, "Q,": 0.033,
  "Q.": 0.017, RC: -0.018, RG: -0.018, RO: -0.017, RQ: -0.02, RT: -0.009,
  RU: -0.017, RV: -0.017, RY: -0.043, TA: -0.068, TC: -0.034, TG: -0.034,
  TO: -0.034, TQ: -0.034, "T,": -0.146, "T.": -0.153, UA: -0.034,
  "U,": -0.026, "U.": -0.034, VA: -0.057, VC: -0.034, VG: -0.034,
  VO: -0.034, VQ: -0.034, "V,": -0.12, "V.": -0.128, WC: -0.017,
  WG: -0.017, WO: -0.017, "W,": -0.043, "W.": -0.052, XC: -0.034,
  XG: -0.034, XO: -0.034, YA: -0.094, YC: -0.06, YG: -0.06, YO: -0.06,
  YS: -0.043, "Y,": -0.162, "Y.": -0.17,
};
/* The bill sets display type at -.02em, the way the ad does. */
const TRACK = 0.02;

/* How many ems of column a line asks for: hand CSS measure / fitK(line)
 * and the ink lands on the measure. The tracking is counted on the GAPS
 * and not the glyphs — CSS adds letter-spacing after the last character
 * too, so the box comes out one step narrower than the ink, and it is the
 * ink that has to reach the edge. */
function fitK(text: string): number {
  const s = text.toUpperCase();
  let em = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    em += ch >= "0" && ch <= "9" ? DIGIT : (ADV[ch] ?? ADV.A);
    if (i > 0) em += KERN[s[i - 1] + ch] ?? 0;
  }
  return Math.max(0.5, em - Math.max(0, s.length - 1) * TRACK);
}

/* --k on the element, calc(100cqw / var(--k)) in the stylesheet. */
const fit = (text: string): CSSProperties => ({ "--k": fitK(text).toFixed(3) }) as CSSProperties;
/* --kb: the three bracket values share ONE size, the largest at which the
 * longest of them fits a cell, because a bracket of unequal numbers reads
 * as three separate things. */
const fitAll = (texts: string[]): CSSProperties =>
  ({ "--kb": Math.max(...texts.map(fitK)).toFixed(3) }) as CSSProperties;

const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAY_WORD = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

export default async function RaceDayPage() {
  /* In the app now (GetTheApp.tsx appOnly, owner 2026-12-13). */
  const gate = await appOnly();
  if (gate) return gate;
  const viewer = await resolveViewer();
  // Hidden until the owner opens it: dev for everyone, production for an
  // admin. The same gate the shirt shop wears.
  if (!raceOpenFor(viewer.isAdmin)) notFound();

  // THE RACE AS IT STANDS, not as it shipped: the settings console writes
  // RowRaceSettings and this reads it, so a door or a first wave moved at
  // 4 PM is on the bill at 4 PM. racedaySettings fails open — a settings
  // table that cannot be read costs the overrides, never the page.
  // The same single read also carries finalAt — whether the sheet is
  // posted — which the POST YOUR TIME rail needs (owner, 2026-09-16).
  const { race, view } = await raceWithSettings();
  const phase = racePhase(race);

  /* THE ARCHIVE (owner, 2026-10-01: "once the race is over, race day is the
   * archive, not the sign-up page"). Race run or sheet posted (raceday.ts
   * raceOver), this address draws the finished board under one ruled
   * header — the name, the day, the place and the piece on a line — then
   * the results, the waves and the winners, and the sponsor s mark alone
   * and centred at the foot (raceresults/RaceResults.tsx). No bill, no act,
   * no sign-up panel, no POST YOUR TIME rail, nothing about the viewer: the
   * one personal control on it is SHARE YOUR TIME at the end of the
   * RESULTS line, and the viewer id goes in only so that control can open
   * on their own time and nobody else s. The results address keeps
   * answering with the same sheet. */
  if (raceOver(race, view.finalAt)) {
    const board = await resultBoard(race, { youParticipantId: viewer.myParticipantId, final: true });
    return (
      <div className={`row100k chrome-ink ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
        <style>{css}</style>
        <style>{rrCss}</style>
        <RowBar active="raceday" {...barProps(viewer)} />
        <RaceResults
          board={board}
          head={<ArchiveHead race={race} />}
          foot={<ArchiveFoot race={race} />}
        />
        <RowFooter />
      </div>
    );
  }

  const racers = await listRacers(race);
  // A withdrawal keeps its row so the wave console can see the hole it
  // leaves; the FIELD is only the names still in.
  const live = racers.filter((r) => r.withdrewAt === null);
  // THE FIELD IS THE START LIST, so it is RACERS (owner, 2026-09-11: a
  // spectator gets no wave and no erg). The people coming to watch are a
  // number beside it — they are in the room, they are not in the race.
  const field = live.filter((r) => r.role === "racer");
  const watching = live.length - field.length;
  const mine = viewer.myParticipantId
    ? (racers.find((r) => r.participantId === viewer.myParticipantId) ?? null)
    : null;

  /* THE VIEWER S OWN TIME (owner, 2026-09-16: review how racers submit
   * times during race day). Computed here because the rules are server
   * only (raceResults.ts): they may post while the window is open — an hour
   * before the doors to a day after — and the sheet is not posted. The
   * panel prints what is stored and asks the route for the rest. */
  const now = nowMs();
  const final = view.finalAt !== null;
  const myLive = mine && mine.withdrewAt === null && mine.role === "racer" && mine.wave !== null ? mine : null;
  const timing: OwnTiming = {
    canPost: myLive !== null && !final && postingWindow(race, now).open,
    final,
    tenths: myLive?.tenths ?? null,
    resultsHref: RESULTS_HREF,
    resultsOpen: now >= race.opensAt - DAY_MS,
  };

  // Noon UTC on race day, so the square never slides either way whatever
  // zone the browser is standing in.
  const day = new Date(`${race.day}T12:00:00Z`);
  const date = `${MON[day.getUTCMonth()]} ${day.getUTCDate()}`;
  const stamp = `${DOW[day.getUTCDay()]} ${date}`;
  // THE TOWN IS OFF THE FLYER (owner, 2026-09-11: "remove Las Vegas
  // whenever we are saying the strip barbell engine room — we just keep it
  // at the strip barbell engine room"). A `city` was split out of
  // race.venueLine here and set under the room in the house block, and
  // ridden into the share card's where line; both are gone, so nothing on
  // this page derives a town any more.
  // "6:00 – 9:00 PM" → "6 – 9 PM". Derived, never typed: a window at
  // display weight is read, not set by a timer, and the minutes are noise
  // at that size — but moving the doors in the console still moves this.
  const hours = hoursLine(race).replace(/:00/g, "");
  // RACE over DAY. Two words on a title of two, one line on a title of one,
  // and each of them fitted to the column on its own.
  const head = race.title.toUpperCase().split(/\s+/).filter(Boolean);
  // Written once because the bracket cell and the sticker both say it, and a
  // free race that costs money on one of them is the worst kind of typo.
  const price = "FREE";
  const cells = [
    { v: date, s: DAY_WORD[day.getUTCDay()] },
    { v: hours, s: `WAVES EVERY ${race.waveMinutes} MIN` },
    { v: price, s: "RACER OR SPECTATOR" },
  ];

  /* THE SHAREABLES (owner, 2026-09-11: "There should be a shareable for
   * whenever you sign up for race day ... And just a shareable with the
   * event name and logo"). The facts are built off the same values the
   * bill prints — stamp, hoursLine, the room, the house's own mark — and
   * handed down display-ready: share/cards.ts reads no clock and formats no
   * day, because two surfaces that formatted the same evening their own way
   * would disagree the first time a door moved in the console. Since
   * 2026-09-16 the derivation is raceFactsOf (shareables/waveShare.ts),
   * which the front page and the profile also use for MY WAVE, so the bill
   * and every card read one source. Its `when` has TWO CELLS, NOT THREE:
   * it ended in `price` until the owner read the sticker on his phone ("on
   * the share race day, let us remove free"); the bracket above keeps it.
   * The viewer's own half (`mine`) is not in here; the panel adds it,
   * because it knows about an opt-in the moment it happens and this
   * render does not. */
  const raceFacts: RaceFacts = raceFactsOf(race);

  // The bill wears a stamp once it is over, and nothing while it is open:
  // the day is already the biggest thing on the page.
  const headNote = phase === "closed" ? "REGISTRATION CLOSED" : phase === "raced" ? "RACED" : null;

  return (
    /* chrome-ink (theme.ts) takes the bar, the strip under it and the footer
     * to black with the page (owner, 2026-09-12: make the header and footer
     * black and white on the race day sign up page). The bill used to be an
     * ink slab between two cream strips; now the black runs the whole height
     * and .rd-dark only has to paint the part between them. The results board
     * wears the same class — it is one block of rules, not two. */
    <div
      className={`row100k chrome-ink ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}
    >
      <style>{css}</style>
      <style>{rdCss}</style>
      {/* The rail marks this page: RACE DAY is a nav key now, and it rides
        * the same raceOpenFor switch the page does, so the chip and the page
        * appear for the same people on the same day. */}
      <RowBar active="raceday" {...barProps(viewer)} />

      <div className="rd-dark">
        <section>
          <div className="wrap">
            {/* THE DEV NOTE IS GONE. It said IN DEVELOPMENT, ADMIN ONLY
              * UNTIL THE RACE OPENS, which was true for the two days the
              * page was admin-only and became a lie the moment the owner
              * opened it (2026-09-12). It is the second note this block has
              * outlived — the first said NOT LINKED FROM THE BAR YET — and
              * that is the lesson worth keeping: a note about the state of
              * the build does not belong on the page a stranger reads, and
              * the page is now the first thing a stranger sees of the race.
              * Nothing replaces it. The bill speaks for itself. */}
            <div className="rd-bill">
              <div className="rd-rule" />
              {/* The space between the two halves is written, not left to
               * JSX: the spans are flush ends of one flex line, and without
               * it the masthead reads back as ROWTEMBER 2026SUN SEP 27 to a
               * screen reader and to find-in-page. A whitespace-only child
               * of a flex box is not rendered, so nothing moves. */}
              <p className="rd-mast">
                <span>Rowtember {day.getUTCFullYear()}</span>{" "}
                <span>{stamp}</span>
              </p>
              {headNote && <p className="rd-stamp">{headNote}</p>}

              {/* THE HEADLINE IS TWO WORDS, however it is stacked. The fitted
               * spans are blocks with no text between them, so the biggest
               * thing on the page used to read back as one word — RACEDAY —
               * to a screen reader, and find-in-page for "race day" missed
               * it. The title goes on the element as the name; the space
               * between the blocks collapses away, so the picture is
               * untouched and the text is a sentence again. */}
              <h1 className="rd-head" aria-label={race.title}>
                {head.map((line, i) => (
                  <Fragment key={line}>
                    {i > 0 ? " " : null}
                    <span style={fit(line)}>{line}</span>
                  </Fragment>
                ))}
              </h1>
              <div className="rd-hair" />

              <p className="rd-piece" style={fit(race.sub)}>
                {race.sub}
              </p>
              {/* The one time the owner asked for out loud — "maybe we could
               * just say first wave starts at six thirty" — and the only
               * thing about the format a rower has to know before they put a
               * name in. Read off the race, never typed. */}
              <p className="rd-first">First wave {waveTime(race, 1)}</p>

              <ul className="rd-brk" style={fitAll(cells.map((c) => c.v))}>
                {cells.map((c) => (
                  <li key={c.v}>
                    <b>{c.v}</b>
                    <span>{c.s}</span>
                  </li>
                ))}
              </ul>

              {/* THE HOUSE, quietly: their mark, their room and the waiver
               * that is signed on their system — and no label over
               * it (owner, 2026-09-11: "Remove the house on race day ads").
               * The ads dropped the eyebrow the same day, and the page is the
               * flyer now, so a label here and none there would split them.
               *
               * NO TOWN either, by the same rule and the same evening: LAS
               * VEGAS sat under THE ENGINE ROOM here and in the ad's house
               * block, and "we just keep it at the strip barbell engine
               * room". This side of the block is a right-aligned stack of
               * blocks, so the waiver simply moves up under the room —
               * nothing reserved the line, so there is no hole to close. */}
              <div className="rd-house">
                <div className="rd-houseRow">
                  <div className="rd-marks">
                    {race.venueMark ? (
                      <a
                        className="rd-marklink"
                        href={race.venueUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <img
                          className="rd-mark"
                          src={race.venueMark.src}
                          alt={race.venueMark.alt}
                          width={1000}
                          height={Math.round(1000 / race.venueMark.ratio)}
                        />
                      </a>
                    ) : (
                      <p className="rd-room">
                        <b>{race.venue}</b>
                      </p>
                    )}
                    {/* THE SPONSOR OF THE ROOM, as a mark beside the house's
                      * (owner, 2026-09-21: "put their logo on the flyer instead
                      * of the copy"). A rule between the two, so they read as
                      * two houses and not one lockup. Null in production until
                      * they accept (SPONSOR_SHOWN in raceday.ts). */}
                    {race.sponsor && (
                      <a
                        className="rd-marklink rd-sponsorlink"
                        href={race.sponsor.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <img
                          className="rd-mark rd-mark-sponsor"
                          src={race.sponsor.mark.src}
                          alt={race.sponsor.mark.alt}
                          width={1000}
                          height={Math.round(1000 / race.sponsor.mark.ratio)}
                        />
                      </a>
                    )}
                  </div>
                  <p className="rd-room">
                    <b>{race.room}</b>
                    {race.waiver && (
                      <a href={race.waiver.url} target="_blank" rel="noopener noreferrer">
                        Waiver · {race.waiver.host}
                      </a>
                    )}
                  </p>
                </div>
              </div>

              {/* THE ACT, where the ad prints OPT IN. */}
              <SignupPanel
                race={race}
                signedIn={viewer.actor !== null}
                viewerName={viewer.actor?.name ?? ""}
                joined={viewer.myParticipantId !== null}
                open={phase === "open"}
                mine={mine}
                share={raceFacts}
                timing={timing}
              />

              {/* THE TEAR-OFF STRIP, and the reason it is HERE: the bill is
               * the last thing anybody reads before they decide, and the one
               * thing a visitor who is NOT ready to sign in can still do with
               * this page is hand it to somebody who is. So the event card
               * closes the sheet the way a strip closes a bill on a wall —
               * under the act, quiet, and reachable signed out, which costs
               * nothing: the payload carries no `role`, so the picker holds
               * exactly the one card that claims nothing about the viewer
               * (share/cards.ts gates the rower's own card on `mine`).
               *
               * IT COMES OFF FOR SOMEBODY ALREADY IN THE FIELD, because for
               * them it is the only thing on the sheet printed twice: their
               * own block holds the same event card as the second chip in its
               * picker. The server read is what decides, so opting in or out
               * takes the strip away and gives it back on the refresh the
               * panel already asks for. */}
              {!(mine && mine.withdrewAt === null) && (
                <div className="rd-tear">
                  <span className="mono">Tell somebody</span>
                  <RaceShare facts={raceFacts} label="Share race day" btn="quiet-btn" />
                </div>
              )}
              {/* THE RESULTS, at the foot of the bill for everybody (owner,
                * 2026-09-22: "include a link to race day results on the race
                * day page at the bottom"). Before the night it is the empty
                * grid of waves to come, which is the honest picture. */}
              <div className="rd-tear">
                <span className="mono">On the night</span>
                <Link className="rd-wlink" href={RESULTS_HREF}>
                  Race day results →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* The start list, once it is one (Field.FIELD_SHOWS_AT) — ADMIN
          * ONLY since 2026-09-23 (owner: "remove the racers list on the
          * race day page, you can make it viewable by admin only"). The
          * field is still read for the viewer's own row and the counts. */}
        {viewer.isAdmin && field.length >= FIELD_SHOWS_AT && (
          <section>
            <div className="wrap">
              <div className="sec-head">
                <h2>The racers</h2>
                <span className="mono">
                  {field.length} IN THE FIELD
                  {watching > 0 ? ` · ${watching} WATCHING` : ""}
                  {/* The board, once race day is within a day — the same
                    * rule the act above uses for its own link. */}
                  {timing.resultsOpen && (
                    <>
                      {" · "}
                      <a href={RESULTS_HREF}>SEE THE RESULTS →</a>
                    </>
                  )}
                </span>
              </div>

              <Field race={race} field={field} />
            </div>
          </section>
        )}
      </div>

      <RowFooter />
    </div>
  );
}
