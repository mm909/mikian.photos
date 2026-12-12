import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono } from "../../theme";
import { RACE2, hours, race2ClosedTo, signupOpen } from "../../raceday2";
import { boardFives, boardOf, listEntries, minesOf, type Board2, type BoardFives } from "../../raceday2Data";
import { r2Css } from "../r2Css";
import { RowLogo } from "../RaceFlow";
import { Cards } from "./Cards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Who's racing · Race day 2 — Rowtember",
  description: "Who is racing at race day 2, and how many places are left.",
};
export const viewport: Viewport = { themeColor: "#000000" };

/* WHO'S RACING (owner, 2026-12-11: "a page that shows here are the single racers, here are the
 * double racers. Here's how many spots are left ... And there we also want ... a link for
 * shareables"). The race day page's own black, open to everyone: the places left in each kind,
 * the sixty seats as boxes, the names (first name and last initial, raceday2Data boardOf), and the
 * three cards to share (Cards.tsx). Served at www.rowtember.com/raceday2/racers; the race day page
 * and the app's race day ad link here. Gated with the race (race2ClosedTo). */
export default async function RacersPage() {
  const viewer = await resolveViewer();
  if (race2ClosedTo(viewer.isAdmin)) notFound();
  let b: Board2 | null = null;
  let fives: BoardFives | null = null;
  /* IN, OR NOT YET (owner, 2026-12-11: "make sure that we can't see who's racing until we opt in"):
     the list is for those with an entry (theirs or as a partner) and the owner. */
  let inn = viewer.isAdmin;
  try {
    const rows = await listEntries();
    inn ||= minesOf(rows, viewer.actor?.photographerId ?? null, viewer.actor?.email ?? null).length > 0;
    if (!inn) return <OptInFirst />;
    b = boardOf(rows);
    /* Each racer's best 5K beside their name (owner, 2026-12-11), where ROW has one. */
    fives = await boardFives(rows).catch(() => null);
  } catch (err) {
    console.error("raceday2 racers: read failed", err);
  }
  const open = signupOpen();
  const left = (f: "single" | "double") => (b ? Math.max(0, b.kinds[f].places - b.kinds[f].taken) : 0);
  return (
    <div className={`r2x ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style dangerouslySetInnerHTML={{ __html: r2Css }} />
      <div className="r2-app">
        <header className="r2-bar">
          <a className="r2-back" href="/raceday2" aria-label="Back to race day 2">
            ←
          </a>
          <RowLogo />
          <span className="r2-back" aria-hidden />
        </header>
        <main className="r2-page">
          <div className="r2-head">
            <p className="r2-eye">
              {RACE2.when} · {hours()}
            </p>
            <h1 className="r2-h2">Who&rsquo;s racing</h1>
          </div>
          {!b ? (
            <p className="r2-fine">The racers could not be read just now. Try again in a minute.</p>
          ) : (
            <>
              <div className="r2-pair">
                {(["single", "double"] as const).map((f) => (
                  <div key={f} className="r2-left">
                    <b>{left(f) > 0 ? left(f) : "Full"}</b>
                    <span>{left(f) > 0 ? `${f === "double" ? "Doubles" : "Singles"} left of ${b!.kinds[f].places}` : f === "double" ? "Doubles" : "Singles"}</span>
                  </div>
                ))}
              </div>
              <p className="r2-eye r2-seats-h">
                {b.seats.taken} of {b.seats.places} seats taken
              </p>
              <div className="r2-seats" aria-hidden>
                {Array.from({ length: b.kinds.single.places }, (_, i) => (
                  <i key={`s${i}`} className={i < b!.singles.length ? "on" : ""} />
                ))}
              </div>
              <div className="r2-seats two" aria-hidden>
                {Array.from({ length: b.kinds.double.places }, (_, i) => (
                  <span key={`d${i}`}>
                    <i className={i < b!.doubles.length ? "on" : ""} />
                    <i className={i < b!.doubles.length ? "on" : ""} />
                  </span>
                ))}
              </div>
              <section className="r2-roster">
                <p className="r2-eye">Singles · {b.singles.length}</p>
                {b.singles.length ? (
                  <ol>
                    {b.singles.map((n, i) => (
                      <li key={i}>
                        {n}
                        {fives?.singles[i] ? <span className="r2-five">{fives.singles[i]}</span> : null}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="r2-fine">Nobody yet.</p>
                )}
                <p className="r2-eye">Doubles · {b.doubles.length}</p>
                {b.doubles.length ? (
                  <ol>
                    {b.doubles.map(([x, y], i) => (
                      <li key={i}>
                        {x} &amp; {y}
                        {fives?.doubles[i]?.[0] || fives?.doubles[i]?.[1] ? <span className="r2-five">{[fives.doubles[i][0], fives.doubles[i][1]].map((t) => t ?? "–").join(" · ")}</span> : null}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="r2-fine">Nobody yet.</p>
                )}
              </section>
              {/* The shareables are the owner's alone (owner, 2026-12-11). */}
              {viewer.isAdmin ? <Cards /> : null}
            </>
          )}
          <div className="r2-bottom">{open ? <a className="r2-big r2-store" href="/raceday2">Opt in</a> : <p className="r2-fine center">Sign-up is closed.</p>}</div>
        </main>
      </div>
    </div>
  );
}

function OptInFirst() {
  return (
    <div className={`r2x ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style dangerouslySetInnerHTML={{ __html: r2Css }} />
      <div className="r2-app">
        <header className="r2-bar">
          <a className="r2-back" href="/raceday2" aria-label="Back to race day 2">
            ←
          </a>
          <RowLogo />
          <span className="r2-back" aria-hidden />
        </header>
        <main className="r2-page">
          <div className="r2-head">
            <p className="r2-eye">
              {RACE2.when} · {hours()}
            </p>
            <h1 className="r2-h2">Who&rsquo;s racing</h1>
          </div>
          <p className="r2-fine">Opt in to see who&rsquo;s racing.</p>
          <a className="r2-whos" href="/raceday2">
            Opt in
          </a>
        </main>
      </div>
    </div>
  );
}
