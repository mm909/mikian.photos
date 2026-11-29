/* THE APP LANDING (page.tsx), one sheet, prefix .al-. The bar, the footer
 * and the section rhythm ride on theme.ts. Every colour is one of the
 * theme variables, so the page follows the look and the palette.
 *
 * Rendered as the text child of a style tag, so no double quotes, no
 * apostrophes, no angle brackets and no ampersands anywhere in this
 * string, comments included (see the note in theme.ts). Child combinators
 * are out for the same reason; every selector is a descendant one. */
export const appCss = `
/* A wider column than the site pages: a phone beside its words. */
.row100k .al-wrap{max-width:1040px;margin:0 auto;padding:0 20px}
.row100k .al-split{display:grid;grid-template-columns:minmax(0,1fr);gap:28px;align-items:center}
@media(min-width:820px){
  .row100k .al-split{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:56px}
  .row100k .al-flip .al-phone{order:-1}
}

/* ------------------------------------------------------------ THE FOLD */
.row100k section.al-fold{padding:28px 0 12px}
.row100k .al-h{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(40px,10.5vw,78px);line-height:.92;letter-spacing:-.02em;text-transform:uppercase;text-wrap:balance;color:var(--ink)}
.row100k .al-h em{font-style:normal;color:var(--water)}
.row100k .al-unit{margin-top:8px;font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gray)}

/* The count: the wheels of the mikianmusser.com counter (Home.tsx), sized
 * for this column, the rowers beside them. Digit cells .68em, commas .34em:
 * eight digits and two commas are 6.12em, so 13.4vw fits a 375px phone. */
.row100k .al-count{display:flex;flex-wrap:wrap;align-items:flex-end;gap:14px 28px;margin-top:28px;padding-top:14px;border-top:2px solid var(--ink)}
.row100k .al-od .od{--od-cw:.68em;--od-sw:.34em;display:flex;align-items:flex-start;font-family:var(--row-archivo-black),sans-serif;font-size:clamp(34px,13.4vw,72px);line-height:1;color:var(--water);font-variant-numeric:tabular-nums}
.row100k .al-od .od .cell{position:relative;flex:none;width:var(--od-cw);height:1em;overflow:hidden}
.row100k .al-od .od .strip{display:block;width:100%}
.row100k .al-od .od .g{display:block;height:1em;line-height:1;text-align:center}
.row100k .al-od .od .sep{flex:none;width:var(--od-sw);height:1em;line-height:1;text-align:center}
.row100k .al-od .od .lead{opacity:.25}
.row100k .al-rowers b{display:block;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(26px,7vw,36px);line-height:1;color:var(--ink);font-variant-numeric:tabular-nums}

/* THE STORES: two dark slabs in the site type, the small line over the
 * store name. Without an address each is dimmed and does nothing. */
.row100k .al-stores{display:flex;flex-wrap:wrap;gap:10px;margin-top:26px}
.row100k .al-store{display:inline-flex;flex-direction:column;justify-content:center;min-width:170px;padding:9px 18px 10px;border-radius:10px;background:var(--ink);color:var(--paper);text-decoration:none;transition:background 160ms ease}
.row100k .al-store small{font-family:var(--row-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.8}
.row100k .al-store b{margin-top:2px;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:21px;line-height:1.05;letter-spacing:-.01em}
.row100k a.al-store:hover,.row100k a.al-store:focus-visible{background:var(--water)}
.row100k .al-store-off{opacity:.38;cursor:default}

/* ------------------------------------------------------------ THE PHONE
 * A plain outline around a screen of the app. */
.row100k .al-phone{justify-self:center;width:min(300px,78vw);padding:9px;border:2px solid var(--ink);border-radius:46px;background:var(--ink)}
.row100k .al-phone img,.row100k .al-phone video{display:block;width:100%;height:auto;aspect-ratio:390/844;border-radius:37px;background:#fff;object-fit:cover}

/* ------------------------------------------------- A SECTION HEAD
 * A few words in the display face, one line under them. */
.row100k .al-head{max-width:34em;margin-bottom:22px}
.row100k .al-head h2{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(32px,7.6vw,54px);line-height:.95;letter-spacing:-.02em;text-transform:uppercase;text-wrap:balance;color:var(--ink)}
.row100k .al-head p{margin-top:12px;font-size:18px;line-height:1.45;color:var(--ink-soft)}
.row100k .al-split .al-head{margin-bottom:0}

/* THE CARDS: the app's own chart cards in a row that scrolls sideways,
 * snapping a card at a time. */
.row100k .al-strip{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 20px 14px;margin:0 -20px;scrollbar-width:thin;align-items:flex-start}
.row100k .al-strip img{flex:none;width:min(320px,78vw);height:auto;scroll-snap-align:start;border-radius:14px;box-shadow:0 1px 0 var(--line),0 8px 24px rgba(0,0,0,.08);background:#fff}
.row100k .al-card{display:block;width:100%;max-width:460px;height:auto;justify-self:center;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.08);background:#fff}
.row100k .al-cal{margin-top:24px;max-width:420px}

/* ------------------------------------------------------------ THE BOARD
 * Seven bars running to 100K (BoardClimb.tsx). */
.row100k .al-board{border-top:2px solid var(--ink);max-width:760px}
.row100k .al-bd-row{display:grid;grid-template-columns:28px minmax(0,1fr) auto;column-gap:10px;align-items:baseline;padding:12px 0 10px;border-bottom:1px dashed var(--line)}
.row100k .al-bd-place{font-size:12px;color:var(--gray)}
.row100k .al-bd-name{font-weight:700;font-size:16px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row100k .al-bd-m{font-size:14px;font-variant-numeric:tabular-nums;color:var(--ink)}
.row100k .al-bd-track{grid-column:2 / 4;margin-top:8px;height:8px;background:var(--water-pale)}
.row100k .al-bd-bar{display:block;height:100%;background:var(--water)}
.row100k .al-bd-done .al-bd-m{color:var(--water);font-weight:700}
.row100k .al-bd-goal{display:flex;justify-content:space-between;margin-left:38px;padding-top:6px;font-size:11px;letter-spacing:.14em;color:var(--gray)}

/* ------------------------------------------------------------ M2D */
.row100k .al-charity{font-size:12px;line-height:1.8;letter-spacing:.12em;text-transform:uppercase;color:var(--ink)}

/* ------------------------------------------------------------ THE END */
.row100k section.al-end{padding:64px 0 48px}
.row100k .al-h-end{font-size:clamp(32px,8vw,60px)}
`;
