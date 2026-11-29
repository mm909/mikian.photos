/* THE APP LANDING (page.tsx), one sheet, prefix .al-. The bar, the footer,
 * the section rhythm and .sec-head ride on theme.ts. Every colour is one
 * of the theme variables, so the page follows the look and the palette.
 *
 * Rendered as the text child of a style tag, so no double quotes, no
 * apostrophes, no angle brackets and no ampersands anywhere in this
 * string, comments included (see the note in theme.ts). Child combinators
 * are out for the same reason; every selector is a descendant one. */
export const appCss = `
/* ------------------------------------------------------------ THE FOLD
 * A dateline over a 2px rule, the headline, one sentence, the slab. */
.row100k .al-fold{padding-top:26px;padding-bottom:8px}
.row100k .al-date{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding-bottom:8px;border-bottom:2px solid var(--ink);font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--ink);white-space:nowrap}
.row100k .al-h{margin-top:22px;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(46px,14vw,92px);line-height:.9;letter-spacing:-.02em;text-transform:uppercase;text-wrap:balance;color:var(--ink)}
.row100k .al-h em{font-style:normal;color:var(--water)}
.row100k .al-lede{margin-top:20px;max-width:34em;font-size:18px;line-height:1.5;color:var(--ink-soft)}
.row100k .al-cta{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:24px;background:var(--water);color:var(--on-water);font-family:var(--row-mono),monospace;font-size:clamp(16px,4.6vw,20px);font-weight:700;line-height:1;letter-spacing:.16em;text-transform:uppercase;padding:22px 20px 21px;text-decoration:none;transition:background 160ms ease}
.row100k .al-cta .arr{font-weight:400;letter-spacing:0}
.row100k .al-cta:hover,.row100k .al-cta:focus-visible{background:var(--water-hover)}
.row100k .al-cta:focus-visible{outline-offset:4px}
.row100k .al-note{margin-top:12px;max-width:46em;font-size:11px;line-height:1.7;letter-spacing:.12em;text-transform:uppercase;color:var(--gray)}
@media(min-width:640px){
  .row100k .al-fold{padding-top:40px}
  .row100k .al-cta{display:inline-flex;min-width:360px}
}

/* ------------------------------------------------- THE LIVE SCREEN STRIP
 * Three readouts side by side: a mono cap label over a tabular figure. */
.row100k .al-live{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-top:2px solid var(--ink);border-bottom:1px solid var(--line)}
.row100k .al-live div{min-width:0;padding:12px 12px 13px 0;border-right:1px dashed var(--line)}
.row100k .al-live div + div{padding-left:12px}
.row100k .al-live div:last-child{border-right:none;padding-right:0}
.row100k .al-live dt{font-size:11px;font-weight:700;line-height:16px;letter-spacing:.16em;text-transform:uppercase;color:var(--gray)}
.row100k .al-live dd{margin-top:6px;font-family:var(--row-archivo-black),sans-serif;font-size:clamp(30px,9vw,56px);line-height:1;letter-spacing:-.01em;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--ink)}
.row100k .al-live div:first-child dd{color:var(--water)}
.row100k .al-cap{margin-top:8px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--gray)}

/* ------------------------------------------------ WHAT EVERY ROWER GETS
 * A list of label and sentence, one column on a phone and two from 640px,
 * a dashed hairline under each. */
.row100k .al-gets{display:grid;grid-template-columns:minmax(0,1fr);margin-top:14px}
.row100k .al-gets div{padding:15px 0 16px;border-bottom:1px dashed var(--line)}
.row100k .al-gets dt{font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--water)}
.row100k .al-gets dd{margin-top:6px;font-size:16px;line-height:1.5;color:var(--ink)}
@media(min-width:640px){
  .row100k .al-gets{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:36px}
}

/* ------------------------------------------------------------ TELEMETRY
 * The lead, then each figure beside its words: stacked on a phone, the
 * figure at the left from 640px. */
.row100k .al-lead{max-width:36em;font-size:18px;line-height:1.5;color:var(--ink-soft)}
.row100k .al-fig{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;padding:24px 0;border-bottom:1px dashed var(--line)}
.row100k .al-plot{border:1px solid var(--line);padding:10px 8px 6px}
.row100k .al-svg{display:block;width:100%;height:auto}
.row100k .al-fig h3{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:24px;line-height:1.05;letter-spacing:-.01em;text-transform:uppercase;color:var(--ink)}
.row100k .al-fig p{margin-top:8px;font-size:16px;line-height:1.5;color:var(--ink-soft)}
.row100k .al-fig .al-find{margin-top:12px;font-size:11px;line-height:1.7;letter-spacing:.12em;text-transform:uppercase;color:var(--ink)}
@media(min-width:640px){
  .row100k .al-fig{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:30px;align-items:center}
}
.row100k .al-ax{stroke:var(--ink);stroke-width:1;fill:none}
.row100k .al-grid{stroke:var(--line);stroke-width:1;fill:none}
.row100k .al-tk{font-family:var(--row-mono),monospace;font-size:8.5px;letter-spacing:.08em;fill:var(--gray)}
.row100k .al-lab{font-family:var(--row-mono),monospace;font-size:8.5px;font-weight:700;letter-spacing:.08em;fill:var(--ink)}
.row100k .al-lab-you{fill:var(--water)}
.row100k .al-lab-all{fill:var(--gray)}
.row100k .al-you{stroke:var(--water);stroke-width:2.5;fill:none;stroke-linejoin:round;stroke-linecap:round}
.row100k .al-all{stroke:var(--gray);stroke-width:1.5;fill:none;stroke-dasharray:4 3}
.row100k .al-avg{stroke:var(--ink);stroke-width:1;fill:none;stroke-dasharray:2 3}
.row100k .al-pin{stroke:var(--water);stroke-width:1;fill:none;stroke-dasharray:2 3}
.row100k .al-band{fill:var(--water);opacity:.26;stroke:none}
.row100k .al-lane{stroke:var(--line);stroke-width:1;fill:none}
.row100k .al-boat{fill:var(--ink);stroke:none}
.row100k .al-boat-you{fill:var(--water)}

/* ------------------------------------------------------------ THE RACE
 * The race figure beside its words, as a telemetry figure is; under it a
 * row of short lines. M2D below it is the same list. */
.row100k .al-race .al-fig{border-bottom:none;padding-bottom:8px}
.row100k .al-charity{margin-top:14px;font-size:11px;line-height:1.7;letter-spacing:.12em;text-transform:uppercase;color:var(--ink)}
.row100k .al-note a,.row100k .al-foot a{color:inherit;text-decoration:underline;text-underline-offset:3px}
.row100k .al-ctas{display:flex;flex-wrap:wrap;gap:0 12px}
.row100k .al-ctas .al-cta{flex:1 1 100%}
@media(min-width:640px){
  .row100k .al-ctas .al-cta{flex:0 0 auto}
}

/* THE PRICE: the figure in the display face, the term in mono beside it. */
.row100k .al-price{display:flex;align-items:baseline;gap:12px;margin-top:28px;padding-top:16px;border-top:2px solid var(--ink)}
.row100k .al-price b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(46px,13vw,76px);line-height:1;letter-spacing:-.02em;color:var(--ink)}
.row100k .al-price span{font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gray)}
.row100k .al-keep{margin-top:10px;max-width:36em;font-size:16px;line-height:1.5;color:var(--ink-soft)}

/* The explaining copy sits at the foot, under a quiet rule. */
.row100k .al-foot{margin-top:30px;padding-top:14px;border-top:1px solid var(--line);max-width:44em;font-size:13px;line-height:1.65;color:var(--gray)}
.row100k .al-end{padding-bottom:36px}
`;
