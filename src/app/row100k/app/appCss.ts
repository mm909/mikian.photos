/* THE APP LANDING (page.tsx), one sheet, prefix .al-. The bar, the footer
 * and the section rhythm ride on theme.ts. Every colour of the page is one
 * of the theme variables, so the page follows the look and the palette;
 * the app cards are white, as they are in the app.
 *
 * Rendered as the text child of a style tag, so no double quotes, no
 * apostrophes, no angle brackets and no ampersands anywhere in this
 * string, comments included (see the note in theme.ts). Child combinators
 * are out for the same reason; every selector is a descendant one. */
export const appCss = `
.row100k .al-wrap{max-width:1080px;margin:0 auto;padding:0 20px}
.row100k .al-split{display:grid;grid-template-columns:minmax(0,1fr);gap:24px;align-items:center}
@media(min-width:820px){
  .row100k .al-split{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px}
  .row100k .al-flip .al-shot{order:-1}
}

/* No M2D on this page (owner, 2026-11-28), the bar s own link to it included. */
.row100k .bar a[href$=m2d]{display:none}

/* ------------------------------------------------------------ THE FOLD
 * On a phone the whole of the app is above the fold: a short head, the
 * count, the phone (sized off the small viewport height), then the stores.
 * On a wide screen the words sit left of the phone. */
.row100k section.al-fold{padding:14px 0 8px}
.row100k .al-fold-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;justify-items:center;text-align:center}
.row100k .al-h{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(27px,7.6vw,64px);line-height:.95;letter-spacing:-.02em;text-transform:uppercase;text-wrap:balance;color:var(--ink)}
.row100k .al-h em{font-style:normal;color:var(--water)}
.row100k .al-fold-words{display:flex;flex-direction:column;align-items:center;gap:10px}
@media(min-width:900px){
  .row100k section.al-fold{padding:44px 0 20px}
  .row100k .al-fold-grid{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:40px;align-items:center;text-align:left;justify-items:stretch}
  .row100k .al-fold-words{align-items:flex-start;gap:22px}
  .row100k .al-fold-words .al-stores{justify-content:flex-start}
}
.row100k .al-unit{font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gray)}

/* The count: the wheels of the mikianmusser.com counter (Home.tsx). Digit
 * cells .68em, commas .34em: eight digits and two commas are 6.12em. */
.row100k .al-count{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;justify-content:inherit}
.row100k .al-od .od{--od-cw:.68em;--od-sw:.34em;display:flex;align-items:flex-start;font-family:var(--row-archivo-black),sans-serif;font-size:clamp(26px,7vw,58px);line-height:1;color:var(--water);font-variant-numeric:tabular-nums}
.row100k .al-od .od .cell{position:relative;flex:none;width:var(--od-cw);height:1em;overflow:hidden}
.row100k .al-od .od .strip{display:block;width:100%}
.row100k .al-od .od .g{display:block;height:1em;line-height:1;text-align:center}
.row100k .al-od .od .sep{flex:none;width:var(--od-sw);height:1em;line-height:1;text-align:center}
.row100k .al-od .od .lead{opacity:.25}

/* THE STORES: two dark slabs in the site type, centred. Without an
 * address each is dimmed and does nothing. */
.row100k .al-stores{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.row100k .al-store{display:inline-flex;flex-direction:column;justify-content:center;min-width:164px;padding:9px 18px 10px;border-radius:10px;background:var(--ink);color:var(--paper);text-decoration:none;text-align:left;transition:background 160ms ease}
.row100k .al-store small{font-family:var(--row-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.8}
.row100k .al-store b{margin-top:2px;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:20px;line-height:1.05;letter-spacing:-.01em}
.row100k a.al-store:hover,.row100k a.al-store:focus-visible{background:var(--water)}
.row100k .al-store-off{opacity:.38;cursor:default}
.row100k .al-fold-stores{margin-top:6px}
@media(min-width:900px){.row100k .al-fold-stores{display:none}}
@media(max-width:899px){.row100k .al-fold-words .al-stores{display:none}}

/* ------------------------------------------------------------ THE PHONE
 * A thin dark frame around a screen of the app. The fold phone is cut to
 * the small viewport height so all of it shows on a phone. */
.row100k .al-phone{width:var(--ph-w,min(300px,76vw));padding:7px;border-radius:40px;background:var(--ink);box-shadow:0 18px 40px rgba(0,0,0,.14)}
.row100k .al-phone img,.row100k .al-phone video{display:block;width:100%;height:auto;aspect-ratio:390/844;border-radius:33px;background:#fff;object-fit:cover}
.row100k .al-fold .al-deck-phone{--ph-w:min(300px,72vw,calc((100svh - 250px) * .4621 + 14px))}
@media(min-width:900px){.row100k .al-fold .al-deck-phone{--ph-w:min(320px,calc((100svh - 190px) * .4621 + 14px))}}
.row100k .al-shot{justify-self:center}
.row100k .al-cap{margin-top:10px;text-align:center;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--gray)}

/* ------------------------------------------------------------ THE DECK
 * Deck.tsx: slides on one row that snaps a slide to the middle, the ones
 * beside it a sliver at each side; dots under them. */
.row100k .al-deck{position:relative;width:100%;min-width:0}
.row100k .al-deck-row{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding:6px calc(50% - var(--slide-w) / 2) 18px;outline:none;overscroll-behavior-x:contain}
.row100k .al-deck-row::-webkit-scrollbar{display:none}
.row100k .al-deck-item{flex:none;width:var(--slide-w);scroll-snap-align:center;display:flex;justify-content:center}
.row100k .al-deck-phone{--slide-w:var(--ph-w,min(300px,76vw))}
.row100k .al-deck-card{--slide-w:min(360px,82vw)}
.row100k .al-dots{display:flex;justify-content:center;gap:8px}
.row100k .al-dots button{width:8px;height:8px;padding:0;border:0;border-radius:0;background:var(--line);cursor:pointer}
.row100k .al-dots button.on{width:22px;background:var(--water)}
.row100k .al-wide{justify-self:stretch;width:calc(100% + 40px);margin:0 -20px}
@media(min-width:900px){.row100k .al-wide{width:100%;margin:0}}

/* ------------------------------------------------------- THE APP CARDS
 * Every card the same box: white, the hairline border, the radius, one
 * height (the picture inside is laid on it, never clipped by it). */
.row100k .al-box{width:100%;height:var(--box-h,440px);display:flex;align-items:center;justify-content:center;padding:14px;border:1px solid #DBDBDB;border-radius:14px;background:#fff}
.row100k .al-box img{display:block;max-width:100%;max-height:100%;width:auto;height:auto}
.row100k .al-deck-card .al-box{--box-h:calc(var(--slide-w) * 1.27)}
.row100k .al-coach{width:100%;max-width:440px}
.row100k .al-coach .al-box{--box-h:auto}
.row100k .al-tall{--box-h:auto}

/* The two cards drawn live (LiveCharts.tsx), in the app card. */
.row100k .al-chart{width:100%;padding:16px 14px 10px;border:1px solid #DBDBDB;border-radius:14px;background:#fff;color:#15171a}
.row100k .al-chart-top{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:6px}
.row100k .al-chart-top b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:21px;line-height:1.1;letter-spacing:-.01em}
.row100k .al-chart-top span{font-size:10px;letter-spacing:.16em;color:#0077B6}
.row100k .al-chart svg{display:block;width:100%;height:auto}
.row100k .al-chart .al-ax{font-family:var(--row-mono),monospace;font-size:9.5px;letter-spacing:.06em;fill:#8a8d91}
.row100k .al-chart .al-val{font-family:var(--row-mono),monospace;font-size:11px;font-weight:700;letter-spacing:.04em;fill:#15171a}
.row100k .al-pair{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;max-width:760px;margin:0 auto}
@media(min-width:720px){.row100k .al-pair{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}

/* ------------------------------------------------- A SECTION HEAD
 * A few words in the display face, one line under them. */
.row100k .al-head{max-width:34em;margin-bottom:22px}
.row100k .al-head h2{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(30px,7.4vw,52px);line-height:.95;letter-spacing:-.02em;text-transform:uppercase;text-wrap:balance;color:var(--ink)}
.row100k .al-head p{margin-top:10px;font-size:18px;line-height:1.45;color:var(--ink-soft)}
.row100k .al-mid{text-align:center;margin-left:auto;margin-right:auto}
.row100k .al-split .al-head{margin-bottom:0}
.row100k .al-sub{margin:44px 0 18px}

/* A wide picture (the board, the posters) in a plain frame. */
.row100k .al-pic{display:block;width:100%;max-width:520px;height:auto;margin:0 auto;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.12)}

/* ------------------------------------------------------------ THE END */
.row100k section.al-end{padding:64px 0 48px;text-align:center}
.row100k .al-h-end{font-size:clamp(30px,8vw,60px);margin-bottom:26px}
`;
