/* THE APP LANDING (page.tsx), one sheet, prefix .al-. The bar, the footer
 * and the section rhythm ride on theme.ts. Every colour of the page is one
 * of the theme variables, so the page follows the look and the palette;
 * the app cards are white, as they are in the app.
 *
 * EVERY WORD CENTRED (owner, 2026-11-28, fourth pass: "sometimes my text
 * here is left justified, sometimes it is centered ... the direction we
 * are going here is probably centered"): the heads, the lines under them,
 * the cards and the fold.
 *
 * Rendered as the text child of a style tag, so no double quotes, no
 * apostrophes, no angle brackets and no ampersands anywhere in this
 * string, comments included (see the note in theme.ts). Child combinators
 * are out for the same reason; every selector is a descendant one. */
export const appCss = `
.row100k .al-wrap{max-width:1080px;margin:0 auto;padding:0 20px}

/* No M2D on this page (owner, 2026-11-28), the bar s own link to it included. */
.row100k .bar a[href$=m2d]{display:none}

/* ------------------------------------------------------------ THE FOLD
 * The mark and the name, the hook, one line, the meters rowed, then the
 * phones. On a phone the stores come after the phones so a whole phone is
 * on the first screen. */
.row100k section.al-fold{padding:14px 0 6px}
.row100k .al-fold-words{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px}
.row100k .al-brand{display:flex;align-items:center;gap:10px}
.row100k .al-mark{display:block;width:46px;height:auto;overflow:visible}
.row100k .al-mark path{stroke:var(--water);stroke-dasharray:1 2;stroke-dashoffset:1;animation:al-draw 1.1s cubic-bezier(.3,.6,.3,1) .15s forwards}
@keyframes al-draw{to{stroke-dashoffset:0}}
@media (prefers-reduced-motion:reduce){.row100k .al-mark path{animation:none;stroke-dashoffset:0}}
.row100k .al-name{font-family:var(--row-archivo-black),sans-serif;font-size:22px;line-height:1;letter-spacing:.02em;color:var(--ink)}
.row100k .al-h{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(38px,10.5vw,64px);line-height:.95;letter-spacing:-.02em;text-transform:uppercase;text-wrap:balance;color:var(--ink)}
.row100k .al-lede{max-width:26em;font-size:clamp(15px,4vw,19px);line-height:1.4;color:var(--ink-soft);text-wrap:balance}
@media(min-width:900px){
  .row100k section.al-fold{padding:28px 0 16px}
  .row100k .al-fold-words{gap:14px}
  .row100k .al-mark{width:64px}
  .row100k .al-name{font-size:28px}
}

/* The count: the wheels of the mikianmusser.com counter (Home.tsx), big
 * and ink under its label (the hook is the words; the number is the
 * number). Digit cells .68em, commas .34em. */
.row100k .al-count{display:flex;flex-direction:column;align-items:center;gap:4px;margin-top:4px}
.row100k .al-od .od{--od-cw:.68em;--od-sw:.34em;display:flex;align-items:flex-start;font-family:var(--row-archivo-black),sans-serif;font-size:clamp(30px,8.4vw,52px);line-height:1;color:var(--ink);font-variant-numeric:tabular-nums}
.row100k .al-od .od .cell{position:relative;flex:none;width:var(--od-cw);height:1em;overflow:hidden}
.row100k .al-od .od .strip{display:block;width:100%}
.row100k .al-od .od .g{display:block;height:1em;line-height:1;text-align:center}
.row100k .al-od .od .sep{flex:none;width:var(--od-sw);height:1em;line-height:1;text-align:center}
.row100k .al-od .od .lead{opacity:.2}
.row100k .al-unit{font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gray)}

/* THE STORES: two dark slabs in the site type, centred. Without an
 * address each is dimmed and does nothing. In the fold they sit under the
 * words on a wide screen and under the phones on a phone. */
.row100k .al-stores{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:6px}
.row100k .al-store{display:inline-flex;flex-direction:column;justify-content:center;min-width:164px;padding:9px 18px 10px;border-radius:10px;background:var(--ink);color:var(--paper);text-decoration:none;text-align:left;transition:background 160ms ease}
.row100k .al-store small{font-family:var(--row-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.8}
.row100k .al-store b{margin-top:2px;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:20px;line-height:1.05;letter-spacing:-.01em}
.row100k a.al-store:hover,.row100k a.al-store:focus-visible{background:var(--water)}
.row100k .al-store-off{opacity:.38;cursor:default}
.row100k .al-fold .al-fold-words .al-stores{display:none}
.row100k .al-fold-stores{margin-top:4px}
@media(min-width:900px){
  .row100k .al-fold .al-fold-words .al-stores{display:flex}
  .row100k .al-fold-stores{display:none}
}

/* ------------------------------------------------------------ THE PHONE
 * A thin dark frame around a screen of the app. The fold phones are cut
 * to the small viewport height so a whole one shows on a phone. */
.row100k .al-phone{width:var(--ph-w,min(300px,76vw));padding:7px;border-radius:40px;background:var(--ink);box-shadow:0 18px 40px rgba(0,0,0,.14)}
.row100k .al-phone img,.row100k .al-phone video{display:block;width:100%;height:auto;aspect-ratio:390/844;border-radius:33px;background:#fff;object-fit:cover}
.row100k .al-clip{position:relative;width:100%;aspect-ratio:390/844;border-radius:33px;overflow:hidden;background:#fff}
.row100k .al-clip img,.row100k .al-clip video{position:absolute;inset:0;width:100%;height:100%;border-radius:0;transition:opacity 200ms ease}
.row100k .al-fold .al-deck-phone{--ph-w:min(290px,64vw,calc((100svh - 330px) * .4621 + 14px));margin-top:14px}
@media(min-width:900px){.row100k .al-fold .al-deck-phone{--ph-w:min(300px,calc((100svh - 160px) * .4621 + 14px));margin-top:20px}}

/* ------------------------------------------------------------ THE DECK
 * Deck.tsx: slides on one row that snaps a slide to the middle, the ones
 * beside it peeking at each side; dots under them, with room under the
 * dots. Every slide in a row is as tall as the tallest. */
.row100k .al-deck{position:relative;width:100%;min-width:0;padding-bottom:14px}
.row100k .al-deck-row{display:flex;align-items:stretch;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding:6px calc(50% - var(--slide-w) / 2) 20px;outline:none;overscroll-behavior-x:contain}
.row100k .al-deck-row::-webkit-scrollbar{display:none}
.row100k .al-deck-item{flex:none;width:var(--slide-w);scroll-snap-align:center;display:flex;justify-content:center}
.row100k .al-deck-phone{--slide-w:var(--ph-w,min(300px,76vw))}
.row100k .al-deck-card{--slide-w:min(360px,84vw)}
.row100k .al-deck-story{--slide-w:min(260px,62vw)}
.row100k .al-dots{display:flex;justify-content:center;gap:8px;padding:2px 0 6px}
.row100k .al-dots button{width:8px;height:8px;padding:0;border:0;border-radius:0;background:var(--line);cursor:pointer}
.row100k .al-dots button.on{width:22px;background:var(--water)}

/* --------------------------------------------------------- THE CHARTS
 * LiveCharts.tsx and ReadCharts.tsx: one white card a chart, the hairline
 * border, the title, one line of why, the chart, a line under it. Nothing
 * boxed inside the card. */
.row100k .al-chart{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;text-align:center;padding:18px 16px 16px;border:1px solid #DBDBDB;border-radius:14px;background:#fff;color:#15171a}
.row100k .al-chart-title{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:21px;line-height:1.1;letter-spacing:-.01em}
.row100k .al-chart-head{margin-top:6px;max-width:22em;font-size:15px;line-height:1.35;color:#4a4d52;text-wrap:balance}
.row100k .al-chart-body{width:100%;margin-top:12px;flex:1;display:flex;flex-direction:column;justify-content:center}
.row100k .al-chart svg{display:block;width:100%;height:auto}
.row100k .al-chart-foot{margin-top:12px;max-width:24em;font-size:13px;line-height:1.4;color:#4a4d52;text-wrap:balance}
.row100k .al-chart-foot b{color:#15171a}
.row100k .al-chart .al-ax{font-family:var(--row-mono),monospace;font-size:9.5px;letter-spacing:.06em;fill:#8a8d91}
.row100k .al-chart .al-val{font-family:var(--row-mono),monospace;font-size:11px;font-weight:700;letter-spacing:.04em;fill:#15171a}
.row100k .al-chart .al-blue{fill:#0077B6}
.row100k .al-vs .al-chart-head{font-family:var(--row-archivo-black),sans-serif;font-size:18px;line-height:1.15;color:#15171a}
.row100k .al-scale{margin-top:6px;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#8a8d91}
.row100k .al-key{display:inline-block;width:14px;height:3px;margin:0 4px 2px 8px;vertical-align:middle}
.row100k .al-key-you{background:#0077B6}
.row100k .al-key-all{background:#8a8d91}

/* How steady: three figures over the bars. */
.row100k .al-figs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:10px}
.row100k .al-figs span{display:block;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;color:#8a8d91}
.row100k .al-figs b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:30px;line-height:1.1;color:#0077B6}
.row100k .al-figs small{margin-left:2px;font-size:11px;color:#8a8d91}

/* The splits, laid to the card so the watts are never off its edge. */
.row100k .al-splits{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums}
.row100k .al-splits th{padding:0 4px 6px;font-size:9.5px;font-weight:400;letter-spacing:.12em;text-transform:uppercase;color:#8a8d91;text-align:right;border-bottom:1.5px solid #15171a}
.row100k .al-splits th:first-child,.row100k .al-splits td:first-child{text-align:left}
.row100k .al-splits td{padding:6px 4px;text-align:right;border-bottom:1px solid #EDEDED;color:#15171a}
.row100k .al-splits tr.al-fast td{color:#0077B6;font-weight:700}
.row100k .al-splits td.al-watts{position:relative;width:40%}
.row100k .al-splits td.al-watts i{position:absolute;left:4px;top:50%;height:8px;margin-top:-4px;background:#E4E5E7;transition:width 600ms ease}
.row100k .al-splits tr.al-fast td.al-watts i{background:#CFE3F0}
.row100k .al-splits td.al-watts span{position:relative}

/* The two live cards side by side on a wide screen. */
.row100k .al-pair{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;max-width:760px;margin:0 auto}
@media(min-width:720px){.row100k .al-pair{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}

/* ------------------------------------------------- A SECTION HEAD
 * A few words in the display face, one line under them, centred. */
.row100k .al-head{max-width:34em;margin:0 auto 22px;text-align:center}
.row100k .al-head h2{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(30px,7.4vw,52px);line-height:.95;letter-spacing:-.02em;text-transform:uppercase;text-wrap:balance;color:var(--ink)}
.row100k .al-head p{margin-top:10px;font-size:18px;line-height:1.45;color:var(--ink-soft);text-wrap:balance}
.row100k .al-sub{margin-top:40px}

/* A head over one phone, centred; two of them side by side on a wide
 * screen. */
.row100k .al-show{display:flex;flex-direction:column;align-items:center}
.row100k .al-pair2{display:grid;grid-template-columns:minmax(0,1fr);gap:56px}
@media(min-width:820px){.row100k .al-pair2{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px;align-items:start}}
.row100k .al-coach{width:100%;max-width:440px;padding:14px;border:1px solid #DBDBDB;border-radius:14px;background:#fff}
.row100k .al-coach img{display:block;width:100%;height:auto}

/* ------------------------------------------------------- SHAREABLES
 * A sticker as posted: a story frame. The posters, two side by side. */
.row100k .al-story{width:100%;aspect-ratio:9/16;border-radius:18px;overflow:hidden;background:var(--ink);box-shadow:0 14px 34px rgba(0,0,0,.16)}
.row100k .al-story img{display:block;width:100%;height:100%;object-fit:cover}
.row100k .al-posters{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;max-width:640px;margin:0 auto}
.row100k .al-posters img{display:block;width:100%;height:auto;box-shadow:0 10px 30px rgba(0,0,0,.14)}

/* ------------------------------------------------------------ THE END */
.row100k section.al-end{padding:64px 0 48px}
.row100k .al-h-end{font-size:clamp(34px,9vw,64px);margin:6px 0 16px}
.row100k .al-end .al-mark{width:56px}
.row100k .al-end .al-stores{display:flex}
`;
