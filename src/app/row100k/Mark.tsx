import { MARK } from "@/lib/row100k";

/* THE WORDMARK as type. One word in Archivo Black caps wherever the site
 * signs itself — the bar, the footer, the share dialog: ROWTEMBER, the
 * organisation's name, in every month (row100k.ts MARK). It names no
 * month (owner, 2026-11-28: "we're not calling it Rowvember, it's
 * November"), so the ROWVEMBER device — the V in the accent — is gone
 * from the site; its SVG files stay under public/row100k/rowvember,
 * unused. Server component. */
export function Mark() {
  return <>{MARK}</>;
}

/* THE LOGO (owner, 2026-11-14: "let's change our logo to ROW with the O in
 * the Rowtember color"). Three letters, the O in the accent (.mk-v, the
 * same rule that coloured the V). It signs the bar and the footer in every
 * month. The files under
 * public/row100k/row draw it for anything outside the site, from
 * scripts/row-logo.html. Server component. */
export function Logo() {
  return (
    <span className="mk-logo" aria-label="Row">
      R<span className="mk-v">O</span>W
    </span>
  );
}
