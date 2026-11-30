import { MARK } from "@/lib/row100k";
import { lockup, MARK_BOX, MARK_PATH, WORD_CAP, WORD_OVER, WORD_PATH, WORD_W } from "@/lib/rowWordmark";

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

/* THE LOGO: the ROW wordmark (owner, 2026-11-29: "I'm picking 3 ... Anywhere
 * where we have ROW or our logo, let's replace that there"), the 23% force
 * curve in the accent (.mk-v, the rule that coloured the O before it) and
 * ROW in Nunito 800 at +0.06em in the type's colour (lib/rowWordmark.ts).
 * Set at the board's bar size; theme.ts .mk-logo sizes it off the font, so
 * the bar and the footer keep their measures. Until that day it was the
 * three letters in Archivo Black with the O in the accent (2026-11-14).
 * Server component. */
export function Logo() {
  const l = lockup(13);
  return (
    <span className="mk-logo">
      <svg viewBox={`0 0 ${l.width.toFixed(2)} ${l.height.toFixed(2)}`} role="img" aria-label="Row">
        <svg x={l.mark.x} y={l.mark.y.toFixed(2)} width={l.mark.w.toFixed(2)} height={l.mark.h.toFixed(2)} viewBox={`${MARK_BOX.x} ${MARK_BOX.y} ${MARK_BOX.w} ${MARK_BOX.h}`}>
          <path className="mk-v" d={MARK_PATH} fill="none" stroke="currentColor" strokeWidth={l.mark.stroke} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <path d={WORD_PATH} fill="currentColor" transform={`translate(${l.word.x.toFixed(2)} ${l.word.y.toFixed(2)}) scale(${l.word.s.toFixed(6)})`} />
      </svg>
    </span>
  );
}

/* THE WORD ALONE, beside the app's icon on its landing (the icon is the
 * mark already): ROW in the wordmark's letters, sized by the caller's CSS
 * through the class (its box is the caps and a hair over each way). */
export function WordmarkWord({ className }: { className?: string }) {
  const pad = WORD_OVER;
  return (
    <svg className={className} viewBox={`0 ${-pad} ${WORD_W} ${WORD_CAP + 2 * pad}`} role="img" aria-label="Row">
      <path d={WORD_PATH} fill="currentColor" />
    </svg>
  );
}
