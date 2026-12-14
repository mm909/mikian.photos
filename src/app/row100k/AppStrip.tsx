/* THE APP, AND THE SITE'S LAST DAY OF LOGGING (owner, 2026-12-11: "we can soft launch the app ...
 * I definitely don't want to remove any functionality ... but I do want to have a call out for hey,
 * now you can use the app, especially if you have an iPhone ... iPhone now and then Android later
 * ... a banner saying that logging meters online will be deprecated January 31st ... that'll be the
 * last day to log online, and then after that ... you'll have to use the app"). One water-blue strip
 * under the bar on every Rowtember page that shows strips, above any other; no ×, since it is a
 * notice and not an ad. Nothing on the site changes yet: it only says what is coming. Links to the
 * app's page (/app), which carries the App Store button. No address in it. */

export const LAST_SITE_LOG_DAY = "January 31";

/* LOGGING ON THE SITE ENDS (owner, 2026-12-14: "Yes, let's confirm we're turning it off on February
 * 1st"). From midnight Pacific on Feb 1, 2027 the site's own log form is gone and the rows route
 * refuses a browser session; the app (a bearer token on the same route) logs as before. */
export const SITE_LOG_END_MS = Date.UTC(2027, 1, 1, 8, 0, 0);

export function siteLogOpen(now: number = Date.now()): boolean {
  return now < SITE_LOG_END_MS;
}

const asCss = `
.row100k .asb{background:var(--water);color:#fff}
.row100k .asb-in{display:flex;align-items:center;gap:14px;padding:10px 20px;max-width:1040px;margin:0 auto}
.row100k .asb-k{font-family:var(--row-archivo-black),sans-serif;font-size:15px;letter-spacing:.02em;white-space:nowrap;flex:none}
.row100k .asb-t{font-size:13px;line-height:1.45;flex:1 1 auto;min-width:0}
.row100k .asb-t b{font-weight:800}
.row100k .asb-cta{flex:none;font-family:var(--row-mono),monospace;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--water);background:#fff;border:2px solid #fff;padding:6px 12px;text-decoration:none;white-space:nowrap;line-height:16px}
.row100k .asb-cta:hover,.row100k .asb-cta:focus-visible{background:transparent;color:#fff}
@media (max-width:640px){
  .row100k .asb-in{flex-wrap:wrap;gap:8px 12px;padding:10px 16px 12px}
  .row100k .asb-t{order:2;flex-basis:100%}
  .row100k .asb-cta{order:1;margin-left:auto}
}
`;

export function AppStrip() {
  return (
    <div className="asb" role="region" aria-label="The ROW app">
      <style>{asCss}</style>
      <div className="asb-in">
        <span className="asb-k">ROW is on the App Store</span>
        {/* Plain about the end (owner, 2026-12-11: "make it clear that the logging on the site is
            getting deprecated. Like you will no longer be able to log on the site after January 31st"). */}
        <span className="asb-t">
          <b>{siteLogOpen() ? `Logging on the site ends ${LAST_SITE_LOG_DAY}.` : `Logging on the site ended ${LAST_SITE_LOG_DAY}.`}</b>
          {siteLogOpen() ? ` After that you can only log rows in the app.` : ` Log rows in the app.`}
        </span>
        <a className="asb-cta" href="/app">
          Get the app →
        </a>
      </div>
    </div>
  );
}
