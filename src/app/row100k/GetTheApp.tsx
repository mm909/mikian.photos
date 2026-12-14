import { cache } from "react";
import { barProps, resolveViewer } from "@/lib/row100kViewer";
import { LAST_SITE_LOG_DAY } from "./AppStrip";
import { RowBar } from "./RowBar";
import { RowFooter } from "./RowFooter";
import { SignInWord } from "./SignInWord";
import { archivo, archivoBlack, spaceMono, css } from "./theme";

/* THE SITE POINTS AT THE APP (owner, 2026-12-13: "the main page needs to be very simplified, and
 * it's like get the app or like log meters online ... we can hide the stats ... we just want them to
 * still be able to log their meters, but we want to really encourage them to download the app ...
 * we don't want them to be able to like browse stuff or other people ... you want to do that? Then
 * do it in the app"). Two things live here:
 *   GetTheApp — the block the front page leads with: the App Store, Android's test page, and for a
 *     stranger the way to log on the site, with the last day it can.
 *   appOnly() — the gate the browsing pages wear (board, rankings, stats, feed, partners, the race
 *     archive, the gallery, someone else's page or row). Anyone but an admin gets InTheApp, the same
 *     block with a way back, instead of the page. A rower's own page and rows stay theirs.
 * Lift the gate by deleting the appOnly() line at the top of a page. No address in any of it. */

export const APP_STORE_URL = "https://apps.apple.com/app/id6838906689";

const gaCss = `
.row100k .ga{padding:44px 0 8px}
.row100k .ga-h{font-family:var(--row-archivo-black),sans-serif;font-size:clamp(40px,8vw,84px);line-height:.95;letter-spacing:-.01em;text-transform:uppercase;margin:0}
.row100k .ga-t{font-size:17px;line-height:1.5;margin:16px 0 0;max-width:34em;color:var(--ink-soft)}
.row100k .ga-go{display:flex;flex-wrap:wrap;align-items:center;gap:14px 22px;margin-top:26px}
.row100k .ga-store{display:inline-flex;flex-direction:column;justify-content:center;background:var(--ink);color:var(--paper);text-decoration:none;padding:10px 22px 11px;border:2px solid var(--ink);line-height:1.1;min-width:200px}
.row100k .ga-store small{font-size:12px;letter-spacing:.02em}
.row100k .ga-store b{font-family:var(--row-archivo-black),sans-serif;font-size:26px;font-weight:400}
.row100k .ga-store:hover,.row100k .ga-store:focus-visible{background:transparent;color:var(--ink)}
.row100k .ga-and{font-family:var(--row-mono),monospace;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink);text-decoration:underline;text-decoration-color:var(--water);text-decoration-thickness:2px;text-underline-offset:4px}
.row100k .ga-site{margin-top:40px;padding-top:22px;border-top:2px solid var(--ink)}
.row100k .ga-k{font-family:var(--row-mono),monospace;font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;margin:0 0 14px}
.row100k .ga-end{font-size:14px;line-height:1.5;margin:14px 0 0;color:var(--ink-soft)}
.row100k .ga-back{display:inline-block;margin-top:34px;font-family:var(--row-mono),monospace;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink)}
`;

/* The block. `signedOut` adds the way to log on the site; a signed-in rower logs from the page
 * around it, so they get only the last day. */
export function GetTheApp({ signedOut, heading = "Get the ROW app" }: { signedOut: boolean; heading?: string }) {
  return (
    <>
      <style>{gaCss}</style>
      <section className="ga">
        <h1 className="ga-h">{heading}</h1>
        <p className="ga-t">The board, the stats and every rower are in the app now.</p>
        <div className="ga-go">
          <a className="ga-store" href={APP_STORE_URL}>
            <small>Download on the</small>
            <b>App Store</b>
          </a>
          <a className="ga-and" href="/android">
            On Android? Test it early →
          </a>
        </div>
      </section>
      {signedOut ? (
        <section className="ga-site">
          <p className="ga-k">Or log meters on the site</p>
          <SignInWord />
          <p className="ga-end">{`Logging on the site ends ${LAST_SITE_LOG_DAY}.`}</p>
        </section>
      ) : (
        <p className="ga-end">{`Logging on the site ends ${LAST_SITE_LOG_DAY}.`}</p>
      )}
    </>
  );
}

const viewerOnce = cache(resolveViewer);

/* The gate. Null lets the page render: an admin, or the rower whose page it is (`own`, a rower
 * number). Anything else is the InTheApp page to return in its place. */
export async function appOnly(own?: number): Promise<JSX.Element | null> {
  const viewer = await viewerOnce();
  if (viewer.isAdmin) return null;
  if (own != null && viewer.me?.rowerNumber === own) return null;
  const mine = viewer.me?.rowerNumber ?? null;
  return (
    <div className={`row100k ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style>{css}</style>
      <RowBar {...barProps(viewer)} banners={false} />
      <main className="wrap front">
        <GetTheApp signedOut={!viewer.actor} heading="This is in the ROW app" />
        <a className="ga-back" href={mine != null ? `/r/${mine}` : "/"}>
          {mine != null ? "← Your page" : "← Home"}
        </a>
      </main>
      <RowFooter front />
    </div>
  );
}
