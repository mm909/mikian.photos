/* THE APP LANDING (page.tsx), one sheet, prefix .al-. The bar, the footer
 * and the section rhythm ride on theme.ts. Every colour of the page is one
 * of the theme variables, so the page follows the look and the palette;
 * the app cards are white, as they are in the app.
 *
 * FIFTH PASS (owner, 2026-11-29): fewer centred blocks, more like a real
 * product page. Section heads and every card are left-aligned; the fold is
 * centred on a phone and two columns on a wide screen; the fold is
 * measured to the screen so the stores sit at its foot on every phone.
 *
 * Rendered as the text child of a style tag, so no double quotes, no
 * apostrophes, no angle brackets and no ampersands anywhere in this
 * string, comments included (see the note in theme.ts). Child combinators
 * are out for the same reason; every selector is a descendant one. */
export const appCss = `
.row100k .al-wrap{max-width:1080px;margin:0 auto;padding:0 20px}

/* No bar on this page (owner, 2026-12-01: as if the site is retired), so
 * the fold is the whole first screen. Nothing on it selects as text when
 * pressed and held: the pictures are pictures. */
.row100k.al-page{--al-bar:52px}
/* THE BAR (owner, 2026-12-01: we do need that top bar): the icon and ROW at the left, the way to
 * the stores at the right, white over the page as it scrolls. */
.row100k .al-bar{position:sticky;top:0;z-index:20;height:var(--al-bar);background:var(--paper,#fff);border-bottom:1px solid #E6E6E6}
.row100k .al-bar-in{height:100%;display:flex;align-items:center;justify-content:space-between}
.row100k .al-brand-bar{gap:9px}
.row100k .al-brand-bar .al-icon{width:30px;height:30px;box-shadow:0 1px 4px rgba(0,0,0,.14)}
.row100k .al-brand-bar .al-name{height:13px}
.row100k .al-bar-get{padding:8px 13px;border-radius:999px;background:var(--ink);color:var(--paper,#fff);font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;text-decoration:none}
.row100k .al-phone,.row100k .al-story,.row100k .al-posters,.row100k .al-coach,.row100k .al-deck-item{-webkit-user-select:none;user-select:none}

/* ------------------------------------------------------------ THE FOLD
 * A phone: the mark and the name, the hook, the lede and the meters, then
 * the phones, then the rower number and the stores. The section is the
 * height of the screen under the bar (svh: the screen with the browser s
 * bars showing), never under 540px; the words and the stores take what
 * they need and the deck takes the rest, the phones sized to its height
 * (.al-deck-fit). A wide screen: the words and the stores on the left, the
 * phones on the right. */
/* ROOM AROUND THE PHONES ON A PHONE (owner, 2026-12-09, on his phone: the screenshot should be a
 * little bit smaller because I want the App Store in place ... no real margin or buffer between
 * the screenshots and the download buttons ... not a bunch of room between the meters rowed and
 * the top): more air over the words, between the count and the phones, and between the phones
 * and the stores. The phones take what is left, so they come out a little smaller. */
.row100k section.al-fold{padding:20px 0 16px;height:max(540px,calc(100svh - var(--al-bar)))}
.row100k .al-fold-in{height:100%;display:flex;flex-direction:column}
.row100k .al-fold-words{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px}
.row100k .al-brand{display:flex;align-items:center;gap:10px}
.row100k .al-name{display:block;height:15px;width:auto;color:var(--ink)}
/* The head is the line (owner, 2026-12-01: If you want to row far, row
 * together), the lede gone but for the PM5 in small mono. */
.row100k .al-h{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(30px,8.6vw,56px);line-height:.95;letter-spacing:-.025em;text-transform:uppercase;text-wrap:balance;color:var(--ink);max-width:12em}
/* ROW TOGETHER, BIG; THE HALF BEFORE IT SMALL, ABOVE (owner, 2026-12-01). */
.row100k .al-h-pre{display:block;margin-bottom:6px;font-family:var(--row-archivo),sans-serif;font-weight:700;font-size:clamp(16px,4.6vw,22px);line-height:1.2;letter-spacing:0;text-transform:none;color:var(--gray)}
.row100k .al-fold .al-deck-fit{flex:1 1 0;min-height:200px;margin-top:16px}
/* TO THE EDGE OF A PHONE (owner, 2026-12-01: let it go all the way to the
 * edge, just like our tables do): the fold s phones run out past the
 * page gutter to the screen s edge. */
@media(max-width:899px){.row100k .al-fold .al-deck-fit{margin-left:-20px;margin-right:-20px;width:auto}}
.row100k .al-fold-cta{display:flex;flex-direction:column;align-items:center;gap:10px;padding-top:10px}
/* THE LINE UNDER THE HEAD (owner, 2026-12-09: sell the app on that first glance), and on a phone
 * the half line over ROW TOGETHER steps aside so the head is one strong line (owner, the same day:
 * it looks really good on the desktop, it looks less good here). */
.row100k .al-lede{max-width:24em;font-size:clamp(15px,4.2vw,19px);line-height:1.35;color:var(--ink-soft);text-wrap:balance}
@media(max-width:899px){.row100k .al-h-pre{display:none}}
.row100k .al-fold-cta .al-brand{gap:8px}
.row100k .al-fold-cta .al-icon{width:30px;height:30px;box-shadow:0 2px 6px rgba(0,0,0,.14)}
.row100k .al-fold-cta .al-name{height:12px}
@media (max-height:700px) and (max-width:899px){
  .row100k .al-fold-words{gap:4px}
  .row100k .al-fold-cta{gap:6px}
  .row100k .al-fold-cta .al-icon{width:26px;height:26px}
}
@media(min-width:900px){
  .row100k section.al-fold{padding:28px 0;height:clamp(600px,calc(100svh - var(--al-bar)),720px)}
  .row100k .al-fold-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);grid-template-rows:1fr auto auto 1fr;column-gap:40px}
  /* DESKTOP, ONE PASS (owner, 2026-12-01: on desktop looks pretty bad ... the format here is
     just really, it just does not work): the words stand in the middle of their column beside the
     phones, not sunk to its foot, and the head is sized to its column so TOGETHER. no longer
     runs in under the phones. */
  .row100k .al-fold-words{grid-column:1;grid-row:2;align-items:flex-start;text-align:left;gap:16px}
  .row100k .al-fold .al-deck-fit{grid-column:2;grid-row:1 / span 4;margin-top:0;min-height:0}
  .row100k .al-fold-cta{grid-column:1;grid-row:3;flex-direction:row;align-items:center;gap:18px;padding:30px 0 8px}
  .row100k .al-fold-cta .al-stores{justify-content:flex-start}
  .row100k .al-fold-cta .al-icon{width:52px;height:52px}
  .row100k .al-fold-cta .al-brand{flex-direction:column;gap:6px}
  .row100k .al-fold-cta .al-name{height:11px}
  .row100k .al-h{font-size:clamp(44px,4.4vw,60px)}
}

/* The count: the wheels of the mikianmusser.com counter (Home.tsx), in the
 * blue (owner, 2026-11-29: a little signature), under its label. Digit
 * cells .68em, commas .34em. */
.row100k .al-count{display:flex;flex-direction:column;align-items:center;gap:3px;margin-top:4px}
.row100k .al-od .od{--od-cw:.68em;--od-sw:.34em;display:flex;align-items:flex-start;font-family:var(--row-archivo-black),sans-serif;font-size:clamp(28px,8vw,48px);line-height:1;color:var(--water);font-variant-numeric:tabular-nums}
.row100k .al-od .od .cell{position:relative;flex:none;width:var(--od-cw);height:1em;overflow:hidden}
.row100k .al-od .od .strip{display:block;width:100%}
.row100k .al-od .od .g{display:block;height:1em;line-height:1;text-align:center}
.row100k .al-od .od .sep{flex:none;width:var(--od-sw);height:1em;line-height:1;text-align:center}
.row100k .al-od .od .lead{opacity:.25}
.row100k .al-unit{display:inline-flex;align-items:center;gap:7px;font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gray)}
/* LIVE (owner, 2026-12-09: a better live counter): the label over the wheels wears the pulsing
 * dot of the live charts once the wheels are moving. */
.row100k .al-live-dot{width:7px;height:7px;border-radius:50%;background:var(--water);animation:al-pulse 1.6s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.row100k .al-live-dot{animation:none}}
@media(min-width:900px){.row100k .al-count{align-items:flex-start}}

/* THE STORES: two dark slabs in the site type. Without an address each is
 * dimmed and does nothing. */
.row100k .al-stores{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.row100k .al-store{display:inline-flex;flex-direction:column;justify-content:center;min-width:156px;padding:8px 16px 9px;border-radius:10px;background:var(--ink);color:var(--paper);text-decoration:none;text-align:left;transition:background 160ms ease}
.row100k .al-store small{font-family:var(--row-mono),monospace;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;opacity:.8}
.row100k .al-store b{margin-top:2px;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:19px;line-height:1.05;letter-spacing:-.01em}
.row100k a.al-store:hover,.row100k a.al-store:focus-visible{background:var(--water)}
.row100k .al-store-off{opacity:.38;cursor:default}

/* THE ICON (sixth pass): the app icon as a home screen shows it; with
 * the word ROW it is the lockup, low in the fold and at the end (owner,
 * 2026-12-01: not all the way up at the top). */
.row100k .al-icon{display:block;width:44px;height:44px;border-radius:22.5%;box-shadow:0 4px 12px rgba(0,0,0,.16)}
.row100k .al-brand-end{margin-bottom:18px;gap:12px}
.row100k .al-brand-end .al-icon{width:64px;height:64px}
.row100k .al-brand-end .al-name{height:18px}

/* THE NEXT ROWER NUMBER, BIG (Bib.tsx): it counts up as it comes into view. */
.row100k .al-bib{display:flex;flex-direction:column;align-items:flex-start;gap:2px}
.row100k .al-bib-label{font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gray)}
.row100k .al-bib-n{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(72px,22vw,132px);line-height:.95;letter-spacing:-.02em;color:var(--water);font-variant-numeric:tabular-nums}
.row100k .al-bib-line{font-size:15px;color:var(--ink-soft)}

/* ------------------------------------------------------------ THE PHONE
 * A thin dark frame around a screen of the app. */
.row100k .al-phone{width:var(--ph-w,min(300px,76vw));padding:7px;border-radius:40px;background:var(--ink);box-shadow:0 14px 32px rgba(0,0,0,.14)}
/* THE SCREEN UNDER A STATUS STRIP (owner, 2026-12-01: some screenshots cut
 * off the app s plus and bell at the top): the frame s round corner sat on
 * the app s top bar. The screen now starts under a strip of white, as under
 * a phone s status bar, and its foot runs off the bottom of the glass. */
/* THE WHOLE SCREEN SHOWS (owner, 2026-12-09: some of the numbers down at the bottom are getting a
 * little cut off by the phone that we place it in): the glass was the shot s own shape with the
 * status strip on top, so the strip pushed the shot s foot (an axis, a row of figures) out of the
 * frame. The glass is now the shot plus the strip plus a little under it, 390 by 844 plus 9 and 5
 * percent of the width, so every shot shows whole, clear of the round corners. */
.row100k .al-scr{position:relative;width:100%;aspect-ratio:390/899;padding-top:9%;padding-bottom:5%;border-radius:33px;overflow:hidden;background:#fff}
.row100k .al-scr-img{display:block;width:100%;height:auto;-webkit-user-drag:none}
.row100k .al-clip{position:relative;width:100%;aspect-ratio:390/844;overflow:hidden;background:#fff}
.row100k .al-clip img,.row100k .al-clip video{position:absolute;inset:0;width:100%;height:100%;border-radius:0;transition:opacity 200ms ease}

/* ------------------------------------------------------------ THE DECK
 * Deck.tsx: slides on one row that snaps a slide to the middle, the ones
 * beside it peeking at each side; dots under them with room above, and
 * little under them before the next section. Every slide in a row is as
 * tall as the tallest. */
.row100k .al-deck{position:relative;width:100%;min-width:0}
.row100k .al-deck-row{display:flex;align-items:stretch;gap:14px;overflow-x:auto;overflow-y:hidden;touch-action:pan-x pan-y;scroll-snap-type:x mandatory;scrollbar-width:none;padding:6px calc(50% - var(--slide-w) / 2) 26px;outline:none;overscroll-behavior-x:contain}
.row100k .al-deck-row::-webkit-scrollbar{display:none}
.row100k .al-deck-item{flex:none;width:var(--slide-w);scroll-snap-align:center;display:flex;justify-content:center}
.row100k .al-deck-phone{--slide-w:var(--ph-w,min(300px,76vw))}
.row100k .al-deck-card{--slide-w:min(360px,86vw)}
.row100k .al-deck-story{--slide-w:min(260px,62vw)}
.row100k .al-dots{display:flex;justify-content:center;gap:8px;padding:0}
.row100k .al-dots button{width:8px;height:8px;padding:0;border:0;border-radius:0;background:var(--line);cursor:pointer}
.row100k .al-dots button.on{width:22px;background:var(--water)}

/* THE FITTED DECK (the fold): a size container, so the phones are sized to
 * the height it is given (cqh) and never wider than most of its width
 * (cqw). A phone is its screen (390 by 844) in a 7px frame. */
.row100k .al-deck-fit{container-type:size}
.row100k .al-deck-fit .al-deck-row{height:100cqh;padding-top:4px;padding-bottom:18px;--slide-w:min(320px,72cqw,calc((100cqh - 36px) * .4338 + 14px));gap:12px}
.row100k .al-deck-fit .al-deck-item{align-items:flex-start}
.row100k .al-deck-fit .al-phone{width:var(--slide-w);box-shadow:0 8px 14px rgba(0,0,0,.12)}
@media(min-width:900px){
  .row100k .al-deck-fit .al-deck-row{--slide-w:min(320px,46cqw,calc((100cqh - 36px) * .4338 + 14px))}
  .row100k .al-deck-fit{-webkit-mask-image:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent);mask-image:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent)}
}

/* --------------------------------------------------------- THE CHARTS
 * LiveCharts.tsx and ReadCharts.tsx: one white card a chart, left-aligned
 * (owner, 2026-11-29: no centred text inside cards): the title with a tag
 * in its top right corner, one line of why, the chart, the caption at the
 * bottom. Nothing boxed inside the card. */
.row100k .al-chart{width:100%;height:100%;display:flex;flex-direction:column;align-items:stretch;text-align:left;padding:18px 18px 16px;border:1px solid #DBDBDB;border-radius:14px;background:#fff;color:#15171a}
.row100k .al-chart-top{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.row100k .al-chart-title{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:21px;line-height:1.1;letter-spacing:-.01em}
.row100k .al-tag{flex:none;display:inline-flex;align-items:center;gap:6px;font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;color:#8a8d91;white-space:nowrap}
.row100k .al-tag-live{color:#0077B6}
.row100k .al-tag-live i{width:7px;height:7px;border-radius:50%;background:#0077B6;animation:al-pulse 1.6s ease-in-out infinite}
@keyframes al-pulse{50%{opacity:.25}}
@media (prefers-reduced-motion:reduce){.row100k .al-tag-live i{animation:none}}
.row100k .al-chart-head{margin-top:6px;font-size:15px;line-height:1.35;color:#4a4d52}
.row100k .al-chart-body{width:100%;margin-top:12px;flex:1;display:flex;flex-direction:column;justify-content:flex-start}
.row100k .al-chart svg{display:block;width:100%;height:auto}
.row100k .al-chart-foot{margin-top:14px;padding-top:12px;border-top:1px solid #EDEDED;font-size:13.5px;line-height:1.45;color:#3b3e42}
.row100k .al-chart-foot b{color:#15171a}
.row100k .al-chart .al-ax{font-family:var(--row-mono),monospace;font-size:9.5px;letter-spacing:.06em;fill:#8a8d91}
.row100k .al-chart .al-val{font-family:var(--row-mono),monospace;font-size:11px;font-weight:700;letter-spacing:.04em;fill:#15171a}
.row100k .al-chart .al-blue{fill:#0077B6}
.row100k .al-vs .al-chart-head{font-family:var(--row-archivo-black),sans-serif;font-size:18px;line-height:1.15;color:#15171a}
.row100k .al-scale{margin-top:6px;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#8a8d91}
.row100k .al-key{display:inline-block;width:14px;height:3px;margin:0 4px 2px 0;vertical-align:middle}
.row100k .al-key-all{margin-left:8px}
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

/* ------------------------------------------------- A SECTION HEAD
 * Left-aligned in the page column: a small label, a few words in the
 * display face, one line under them. */
.row100k .al-head{max-width:40em;margin:0 0 20px}
.row100k .al-eyebrow{margin-bottom:10px;font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--water)}
.row100k .al-head h2{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(30px,7.6vw,52px);line-height:.95;letter-spacing:-.02em;text-transform:uppercase;text-wrap:balance;color:var(--ink)}
.row100k .al-line{margin-top:10px;max-width:34em;font-size:17px;line-height:1.45;color:var(--ink-soft);text-wrap:pretty}
.row100k .al-sub{margin-top:44px}

/* Words beside a picture on a wide screen, over it on a phone. */
.row100k .al-split{display:grid;grid-template-columns:minmax(0,1fr);gap:4px}
@media(min-width:900px){.row100k .al-split{grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:48px;align-items:center}}
.row100k .al-coach{width:100%;max-width:460px;padding:16px;border:1px solid #DBDBDB;border-radius:14px;background:#fff}
.row100k .al-coach img{display:block;width:100%;height:auto}

/* A head over one phone (or one card); two of them side by side on a wide
 * screen. */
.row100k .al-show{display:flex;flex-direction:column;align-items:stretch}
.row100k .al-show-media{display:flex;justify-content:center}
.row100k .al-show-media .al-chart{max-width:420px;height:auto}
.row100k .al-pair2{display:grid;grid-template-columns:minmax(0,1fr);gap:56px}
@media(min-width:820px){.row100k .al-pair2{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px;align-items:start}.row100k .al-show-media{justify-content:flex-start}.row100k .al-pair2 .al-head h2{font-size:clamp(30px,3.8vw,42px)}.row100k .al-pair2 .al-head{min-height:9.5em}}

/* ------------------------------------------------------- THE ASK
 * The rower number and the stores, after the proof and at the end, ruled
 * top and bottom like the rest of the site. */
.row100k section.al-ask{margin-top:44px;padding:30px 0 28px;border-top:2px solid var(--ink);border-bottom:2px solid var(--ink)}
.row100k .al-ask-in{display:grid;grid-template-columns:minmax(0,1fr);gap:18px}
.row100k .al-ask-h{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(30px,8vw,52px);line-height:.95;letter-spacing:-.02em;text-transform:uppercase;color:var(--ink)}
.row100k .al-ask-cta{display:flex;flex-direction:column;align-items:flex-start;gap:10px}
.row100k .al-ask .al-stores{justify-content:flex-start}
.row100k section.al-ask-end{margin:56px 0 0;border-bottom:0;padding-bottom:40px}
.row100k .al-ask-end .al-ask-h{font-size:clamp(40px,12vw,80px)}
/* CENTRED IN ITS PANEL (owner, 2026-12-09, of Get your rower number: off centered ... it s just at
 * the bottom of this little container ... it should at least be vertically justified in the
 * center). */
@media(min-width:900px){.row100k .al-ask-in{grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:40px}}

/* ------------------------------------------------------- SHAREABLES
 * A sticker as posted: a story frame. The posters, two side by side. */
.row100k .al-story{width:100%;aspect-ratio:9/16;border-radius:18px;overflow:hidden;background:var(--ink);box-shadow:0 14px 34px rgba(0,0,0,.16)}
.row100k .al-story img{display:block;width:100%;height:100%;object-fit:cover}
.row100k .al-posters{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;max-width:640px}
.row100k .al-posters img{display:block;width:100%;height:auto;box-shadow:0 10px 30px rgba(0,0,0,.14)}
/* A poster is a picture to hold or open, never text to select (owner,
 * 2026-12-01): the phone s own picture menu on a long press, a tap opens it. */
.row100k .al-posters a{display:block;-webkit-touch-callout:default}
.row100k .al-story img,.row100k .al-scr-img,.row100k .al-coach img{-webkit-user-drag:none}

/* ------------------------------------------------------- TELEMETRY
 * White on black, as the app wears its TELEMETRY mark (mobile/src/ui.tsx
 * TelemetryMark): the ROW curve and the word in white mono on black, a
 * five corner. The section is a black band the width of the screen. */
.row100k section.al-tele{margin-top:8px;padding:48px 0 44px;background:#000;color:#fff}
.row100k .al-tele-mark{display:inline-flex;align-items:center;gap:8px;padding:6px 11px;border:1px solid #fff;border-radius:5px;font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#fff}
.row100k .al-tele-mark svg{display:block;width:22px;height:auto;overflow:visible}
.row100k .al-tele-h{margin-top:20px;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(34px,9vw,64px);line-height:.95;letter-spacing:-.02em;text-transform:uppercase;color:#fff}
.row100k .al-tele-line{margin-top:14px;max-width:30em;font-size:17px;line-height:1.45;color:#d6d6d6}
.row100k .al-tele-count{margin-top:22px;padding-top:16px;border-top:1px solid #333;display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
.row100k .al-tele-count b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(30px,8vw,44px);line-height:1;color:#fff;font-variant-numeric:tabular-nums}
.row100k .al-tele-count span{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#8a8d91}

/* The phones of a deck outside the fold: the screen s width on a phone,
 * so the ones beside it peek in from the edges, as the cards do. */
.row100k .al-deck-phone .al-phone{width:var(--slide-w)}


/* ------------------------------------------------------- THE 100K
 * page.tsx HundredK (owner, 2026-12-09: we really want to hammer this like 100K every single
 * month): the goal, three figures of what it takes, who has done it, and the board beside it. */
.row100k .al-100k-figs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:4px 0 18px;max-width:560px}
.row100k .al-100k-figs div{padding:14px 12px 12px;border:1px solid #DBDBDB;border-radius:14px;background:#fff}
.row100k .al-100k-figs b{display:block;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(19px,5.4vw,25px);line-height:1.05;letter-spacing:-.01em;color:var(--water);white-space:nowrap}
.row100k .al-100k-figs span{display:block;margin-top:6px;font-size:9.5px;font-weight:700;letter-spacing:.12em;line-height:1.35;text-transform:uppercase;color:var(--gray)}
.row100k .al-100k-now{max-width:34em;margin-top:8px;font-size:17px;line-height:1.45;color:var(--ink-soft)}
.row100k .al-100k-now b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;color:var(--ink)}
.row100k section.al-100k .al-show-media{margin-top:22px}
/* THE TOP TEN, in place of the board's screenshot (owner, 2026-12-11). */
.row100k .al-top{width:100%;max-width:440px;margin:0 auto;border:1px solid #DBDBDB;border-radius:18px;background:#fff;padding:16px 18px 10px}
.row100k .al-top-h{display:flex;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:2px solid var(--ink);font-size:10.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--gray)}
.row100k .al-top ol{list-style:none;margin:0;padding:0}
.row100k .al-top li{display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #EDEDED}
.row100k .al-top li:last-child{border-bottom:0}
.row100k .al-top-n{font-size:12px;font-weight:700;color:var(--gray);font-variant-numeric:tabular-nums}
.row100k .al-top-name{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:700;font-size:16px;color:var(--ink)}
.row100k .al-top-m{font-family:var(--row-archivo-black),sans-serif;font-size:16px;color:var(--ink);font-variant-numeric:tabular-nums;white-space:nowrap}
.row100k .al-top-m.club{color:var(--water)}
.row100k .al-top-bar{grid-column:2/4;display:block;height:6px;margin-top:-4px;border-radius:3px;background:#EDEDED;overflow:hidden}
.row100k .al-top-bar i{display:block;height:100%;border-radius:3px;background:var(--ink)}
.row100k .al-top-bar i.club{background:var(--water)}
@media(min-width:900px){.row100k section.al-100k .al-show-media{margin-top:0;justify-content:center}}
`;
