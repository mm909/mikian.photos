import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { barProps, resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono, css } from "../theme";
import { RowBar } from "../RowBar";
import { RowFooter } from "../RowFooter";
import { FORMAT_LINE, FORMAT_WORD, RACE2, hours, race2ClosedTo, signupOpen } from "../raceday2";
import { listEntries, mineOf, wavesOpen, type Mine2, type WaveOpen } from "../raceday2Data";
import { Race2Signup } from "./Race2Signup";
import { r2Css } from "./r2Css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Race day, January 30 (dev) — Rowtember",
  robots: { index: false, follow: false },
};

/* RACE DAY 2, THE SITE'S PAGE (owner, 2026-12-09: "Build a landing page for
 * people to sign up for race day 2, sign up for singles, sign up for
 * doubles. We need it in the app and on the site"). New, not race day 1's
 * page made over (owner: "I don't really like whatever the sign up page
 * was before"): cream and the water blue like the rest of the site
 * (CLAUDE.md), the night in three lines, then the four waves as the thing
 * to press — each its time, singles or doubles, and its ten places.
 *
 * IN DEVELOPMENT (CLAUDE.md, a new page): admin-only in production
 * (race2ClosedTo), (dev) in the title, no index, linked only from the
 * DEVELOPMENT group of the account menu. The route it writes through
 * wears the same gate. Going live is RACE2_LIVE in raceday2.ts. */
export default async function RaceDay2Page() {
  const viewer = await resolveViewer();
  if (race2ClosedTo(viewer.isAdmin)) notFound();

  let waves: WaveOpen[] = wavesOpen([]);
  let mine: Mine2 | null = null;
  try {
    const rows = await listEntries();
    waves = wavesOpen(rows);
    mine = mineOf(rows, viewer.actor?.photographerId ?? null, viewer.actor?.email ?? null);
  } catch (err) {
    console.error("raceday2: failed to read the entries (table pushed?)", err);
  }

  return (
    <div className={`row100k ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style>{css}</style>
      <style>{r2Css}</style>
      <RowBar {...barProps(viewer)} />

      <section>
        <div className="wrap">
          <header className="r2-head">
            <p className="mono r2-eye">Race day · {fmtMeters(RACE2.meters)}</p>
            <h1>January 30</h1>
            <p className="r2-sub">
              {RACE2.when.split(",")[0]}, {hours()}
              <br />
              <a href={RACE2.venueUrl} target="_blank" rel="noreferrer">
                {RACE2.venue}
              </a>
              , {RACE2.room}
            </p>
          </header>

          <div className="sec-head">
            <h2>Pick a wave</h2>
            <span className="mono">Ten ergs a wave</span>
          </div>
          <Race2Signup
            waves={waves}
            mine={mine}
            open={signupOpen()}
            signedIn={viewer.actor !== null}
            name={viewer.me?.displayName ?? viewer.actor?.name ?? ""}
            formats={{ single: { word: FORMAT_WORD.single, line: FORMAT_LINE.single }, double: { word: FORMAT_WORD.double, line: FORMAT_LINE.double } }}
            waiverUrl={RACE2.waiver.url}
          />
        </div>
      </section>

      <RowFooter />
    </div>
  );
}

/* "5,000 m". */
function fmtMeters(m: number): string {
  return `${m.toLocaleString("en-US")} m`;
}
