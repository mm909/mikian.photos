/* RACE DAY 2's page (page.tsx, RaceFlow.tsx), WHITE ON BLACK (owner,
 * 2026-12-10: "let's go with this sort of white on black aesthetic"; "a
 * premium experience"). Its own ground, not the site's cream: the whole
 * screen is black, the type white, one grey for what is secondary and a
 * hairline for what divides; the one colour is the ROW curve's blue. Laid
 * out for a phone first ("most people are going to be setting up on their
 * phones"), a column no wider than a phone on a laptop, each page sliding
 * in from the side it is going to. */
export const r2Css = `
html,body{background:#000}
.r2x{--k:#000;--w:#F5F5F5;--g:#8C8C8C;--g2:#5c5c5c;--l:#262626;--card:#0d0d0d;min-height:100vh;min-height:100dvh;background:var(--k);color:var(--w);font-family:var(--row-archivo),system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.r2x *{box-sizing:border-box}
.r2-h1,.r2-h2,.r2-meta,.r2-wave-big,.r2-entry-kind,.r2-entry-time{color:var(--w)}
.r2-app{max-width:460px;margin:0 auto;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;padding:0 22px calc(28px + env(safe-area-inset-bottom))}
.r2-bar{display:flex;align-items:center;justify-content:space-between;height:60px;padding-top:env(safe-area-inset-top)}
.r2-back{width:44px;height:44px;display:flex;align-items:center;justify-content:center;font-size:22px;color:var(--w);background:none;border:0;cursor:pointer;text-decoration:none;margin-left:-10px}
.r2-logo{height:22px;width:auto;display:block}
.r2-prog{display:flex;gap:6px;margin:4px 0 6px}
.r2-prog i{flex:1;height:3px;border-radius:2px;background:var(--l);transition:background .3s}
.r2-prog i.on{background:var(--w)}
.r2-page{flex:1;display:flex;flex-direction:column;animation:r2in .38s cubic-bezier(.2,.8,.2,1) both}
.r2-page.bwd{animation-name:r2back}
@keyframes r2in{from{opacity:0;transform:translateX(44px)}to{opacity:1;transform:none}}
@keyframes r2back{from{opacity:0;transform:translateX(-44px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.r2-page{animation:none}}
.r2-eye{font-family:var(--row-mono),monospace;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--g);margin:0}
.r2-hero{padding:34px 0 26px}
.r2-hero.small{padding:20px 0 18px}
.r2-h1{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(78px,26vw,124px);line-height:.84;letter-spacing:-.035em;text-transform:uppercase;margin:16px 0 0}
.r2-hero.small .r2-h1{font-size:clamp(54px,17vw,80px)}
.r2-meta{font-family:var(--row-mono),monospace;font-size:14px;letter-spacing:.12em;text-transform:uppercase;margin:20px 0 0}
.r2-venue{display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;padding:22px 0;border-top:1px solid var(--l);border-bottom:1px solid var(--l)}
.r2-venue img{width:62%;max-width:240px;height:auto;display:block}
.r2-venue span{font-family:var(--row-mono),monospace;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--g)}
.r2-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:22px 0 0}
.r2-pair>button{border:1px solid var(--l);border-radius:14px;padding:16px 14px 14px;display:flex;flex-direction:column;align-items:flex-start;gap:6px;background:var(--card);color:var(--w);font:inherit;text-align:left;cursor:pointer;transition:border-color .15s,background .15s,color .15s}
.r2-pair>button:hover:not(:disabled){border-color:var(--w)}
.r2-pair>button.on{background:var(--w);border-color:var(--w);color:var(--k)}
.r2-pair>button.on span,.r2-pair>button.on i{color:#3a3a3a}
.r2-pair>button.on em{background:var(--k);color:var(--w)}
.r2-pair>button:disabled{opacity:.45;cursor:default}
.r2-pair i{font-style:normal;font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--g);margin-top:6px}
.r2-pair b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:19px;text-transform:uppercase;display:flex;align-items:center;gap:8px}
.r2-pair span{color:var(--g);font-size:15px}
.r2-pair em,.r2-new{font-style:normal;font-family:var(--row-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;background:var(--w);color:var(--k);border-radius:999px;padding:3px 7px 2px}
.r2-bottom{margin-top:auto;padding-top:28px;display:flex;flex-direction:column;gap:12px}
.r2-big{width:100%;height:60px;border-radius:14px;border:0;background:var(--w);color:var(--k);font-family:var(--row-archivo-black),sans-serif;font-size:19px;letter-spacing:.02em;text-transform:uppercase;cursor:pointer;transition:transform .12s,opacity .12s}
.r2-big:active{transform:scale(.985)}
.r2-big:disabled{opacity:.4;cursor:default}
.r2-link{background:none;border:0;color:var(--w);font-family:var(--row-mono),monospace;font-size:13px;letter-spacing:.14em;text-transform:uppercase;padding:12px;cursor:pointer}
.r2-fine{font-size:14px;line-height:1.45;color:var(--g);margin:14px 0 0}
.r2-fine.center{text-align:center;margin:4px 0 0}
.r2-head{padding:22px 0 22px}
.r2-h2{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(36px,10.5vw,48px);line-height:.98;letter-spacing:-.02em;text-transform:uppercase;margin:12px 0 0}
.r2-sub{color:var(--g);font-size:16px;line-height:1.45;margin:12px 0 0}
.r2-kinds{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.r2-kind{position:relative;text-align:left;display:flex;flex-direction:column;gap:10px;padding:18px 14px 16px;min-height:220px;border:1px solid var(--l);border-radius:18px;background:var(--card);color:var(--w);font:inherit;cursor:pointer;transition:border-color .15s,background .15s}
.r2-kind:hover:not(:disabled),.r2-kind.on{border-color:var(--w)}
.r2-kind:disabled{opacity:.45;cursor:default}
.r2-kind-top{display:flex;flex-direction:column;align-items:flex-start;gap:8px}
.r2-kind-word{font-family:var(--row-archivo-black),sans-serif;font-size:clamp(20px,6vw,26px);text-transform:uppercase;line-height:1}
.r2-kind-line{font-size:15px;line-height:1.4;color:#d6d6d6}
.r2-kind-meta{display:flex;flex-direction:column;gap:5px;margin-top:auto;padding-top:10px;line-height:1.35;font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--g)}
.r2-form{display:flex;flex-direction:column}
.r2-form label,.r2-label{font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--g);margin:18px 0 8px}
.r2-form label:first-child{margin-top:0}
.r2-form input{font:inherit;font-size:18px;color:var(--w);background:transparent;border:0;border-bottom:1px solid var(--l);border-radius:0;padding:8px 0 12px;outline:none;color-scheme:dark;width:100%;-webkit-appearance:none;appearance:none;min-height:46px}
.r2-form input::placeholder{color:var(--g2)}
.r2-form input:focus{border-bottom-color:var(--w)}
.r2-seg{display:flex;gap:6px;flex-wrap:wrap}
.r2-seg button{flex:1;min-width:44px;height:46px;border:1px solid var(--l);border-radius:12px;background:transparent;color:var(--w);font-family:var(--row-archivo),sans-serif;font-weight:700;font-size:15px;cursor:pointer;transition:background .12s,color .12s,border-color .12s}
.r2-seg.scroll{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -22px;padding:0 22px;scroll-padding:0 22px;-webkit-overflow-scrolling:touch}
.r2-seg.scroll::-webkit-scrollbar{display:none}
.r2-seg.scroll button{flex:0 0 58px}
.r2-seg button.on{background:var(--w);color:var(--k);border-color:var(--w)}
.r2-seg.small{justify-content:center;margin-top:14px}
.r2-seg.small button{flex:0 0 auto;padding:0 20px;height:38px;border-radius:10px;font-family:var(--row-mono),monospace;font-weight:400;font-size:12px;letter-spacing:.12em;text-transform:uppercase}
.r2-wavebox{border:1px solid var(--l);border-radius:18px;padding:20px;background:var(--card)}
.r2-wave-big{font-family:var(--row-archivo-black),sans-serif;font-size:clamp(30px,9vw,40px);line-height:1;margin:10px 0 0}
.r2-wave-sub{color:#cfcfcf;font-size:15px;line-height:1.45;margin:10px 0 0}
.r2-time{list-style:none;margin:22px 0 0;padding:0;position:relative}
.r2-time:before{content:"";position:absolute;left:83px;top:10px;bottom:10px;width:1px;background:var(--l)}
.r2-time li{display:flex;align-items:center;gap:14px;padding:7px 0;color:var(--g)}
.r2-time li.on{color:var(--w)}
.r2-time li.off{color:var(--g2)}
.r2-time-at{width:64px;text-align:right;font-family:var(--row-mono),monospace;font-size:13px;letter-spacing:.04em}
.r2-time-dot{width:9px;height:9px;border-radius:50%;background:var(--k);border:1.5px solid currentColor;position:relative;z-index:1}
.r2-time li.on .r2-time-dot{background:var(--w)}
.r2-time-what{font-size:15px;font-weight:700}
.r2-facts{list-style:none;margin:22px 0 0;padding:0;border-top:1px solid var(--l)}
.r2-facts li{padding:14px 0;border-bottom:1px solid var(--l);font-size:15px;line-height:1.45;color:#cfcfcf}
.r2-facts b{color:var(--w)}
.r2-facts a,.r2-tick a,.r2-entry a{color:var(--w);text-underline-offset:3px}
.r2-tick{display:flex;align-items:center;gap:12px;margin:20px 0 0;font-size:15px;cursor:pointer}
.r2-tick input{width:22px;height:22px;accent-color:#F5F5F5;margin:0;flex:none}
.r2-cards{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;margin:0 -22px}
.r2-cards::-webkit-scrollbar{display:none}
.r2-cards>.r2-card{flex:0 0 100%;scroll-snap-align:center;display:flex;justify-content:center;padding:0 22px}
.r2-team{margin:0 0 14px}
.r2-team-names{font-family:var(--row-archivo-black),sans-serif;font-size:clamp(24px,7vw,30px);line-height:1.1;text-transform:uppercase;color:var(--w);margin:8px 0 0}
.r2-card img{width:min(100%,300px,max(190px,calc((100dvh - 400px) * 9 / 16)));aspect-ratio:9/16;border-radius:16px;border:1px solid var(--l);background:#000;object-fit:contain;display:block}
.r2-dots{display:flex;justify-content:center;gap:8px;margin-top:14px}
.r2-dots button{width:8px;height:8px;padding:0;border-radius:50%;border:0;background:var(--g2);cursor:pointer}
.r2-dots button.on{background:var(--w)}
.r2-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.r2-gate{display:flex;flex-direction:column;gap:10px}
.r2-gate .r2-fine{margin:0 0 6px}
.r2-store{display:flex;align-items:center;justify-content:center;text-decoration:none}
.r2-big.ghost{background:transparent;color:var(--w);border:1px solid var(--w)}
.r2-avail{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:18px 0 0}
.r2-avail-k{border:1px solid var(--l);border-radius:14px;padding:12px 14px 14px}
.r2-avail-k p{margin:0;font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--g)}
.r2-avail-k b{display:flex;align-items:baseline;gap:6px;margin-top:4px;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:30px;line-height:1}
.r2-avail-k b i{font-style:normal;font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.1em;color:var(--g)}
.r2-sq{display:flex;flex-wrap:wrap;gap:4px;margin-top:10px}
.r2-sq em{width:8px;height:8px;border-radius:1px;background:var(--w)}
.r2-sq em.t{background:#333}
.r2-stores{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.r2-st{height:60px;border-radius:14px;background:var(--w);color:var(--k);display:flex;flex-direction:column;justify-content:center;padding:0 16px;text-decoration:none}
.r2-st small{font-family:var(--row-mono),monospace;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;opacity:.75}
.r2-st b{margin-top:2px;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:18px;line-height:1.05}
.r2-st.off{background:#1f1f1f;color:#5a5a5a;cursor:default}
.r2-eye.sub{margin-top:8px;color:#bdbdbd}
.r2-hero-row{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
.r2-hero-iris{width:min(34vw,140px);height:auto;flex:none;margin-bottom:-4px}

.r2-entry{border:1px solid var(--l);border-radius:18px;padding:20px;margin:0 0 12px;background:var(--card)}
.r2-entry-kind{font-family:var(--row-archivo-black),sans-serif;font-size:28px;text-transform:uppercase;margin:10px 0 0;line-height:1}
.r2-entry-time{font-family:var(--row-archivo-black),sans-serif;font-size:clamp(28px,8.5vw,36px);margin:14px 0 0;line-height:1.05;letter-spacing:.01em}
.r2-entry-line{font-size:15px;line-height:1.45;color:#cfcfcf;margin:8px 0 0}
.r2-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.r2-ghost{height:40px;padding:0 16px;border-radius:10px;border:1px solid var(--l);background:transparent;color:var(--w);font-family:var(--row-mono),monospace;font-size:12px;letter-spacing:.12em;text-transform:uppercase;cursor:pointer}
.r2-ghost:hover:not(:disabled){border-color:var(--w)}
.r2-ghost.warn{background:var(--w);color:var(--k);border-color:var(--w)}
.r2-also{display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%;text-align:left;padding:18px 20px;border:1px dashed #3a3a3a;border-radius:18px;background:transparent;color:var(--w);font:inherit;cursor:pointer;margin:0 0 18px;font-size:22px}
.r2-also>span:first-child{display:flex;flex-direction:column;gap:4px}
.r2-also b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:20px;text-transform:uppercase}
.r2-also span span{font-size:14px;color:var(--g)}
.r2-waiver{display:inline-block;margin-top:16px;color:var(--w);font-family:var(--row-mono),monospace;font-size:12px;letter-spacing:.12em;text-transform:uppercase;text-underline-offset:4px}
.r2-waiver.center{align-self:center;margin-top:4px;padding:8px 0;line-height:1.6}
.r2-err{font-family:var(--row-mono),monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#ff8a80;margin:14px 0 0;text-align:center}
/* Who's racing (racers/page.tsx). */
.r2-left{flex:1;border:1px solid var(--l);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:6px}
.r2-left b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:44px;line-height:1;color:var(--w)}
.r2-left span{font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--g)}
.r2-seats-h{margin-top:26px}
.r2-seats{display:grid;grid-template-columns:repeat(10,1fr);gap:6px;margin-top:12px}
.r2-seats i{display:block;aspect-ratio:1;border:1.5px solid #5c5c5c}
.r2-seats i.on{background:var(--w);border-color:var(--w)}
.r2-seats.two{grid-template-columns:repeat(5,1fr);gap:6px 12px;margin-top:16px}
.r2-seats.two span{display:grid;grid-template-columns:1fr 1fr;gap:2px}
.r2-roster{margin-top:30px;display:flex;flex-direction:column;gap:10px}
.r2-roster ol{margin:0 0 14px;padding:0;list-style:none;display:flex;flex-direction:column;gap:2px}
.r2-roster li{font-family:var(--row-archivo-black),sans-serif;font-size:20px;line-height:1.35;text-transform:uppercase;color:var(--w)}
.r2-five{margin-left:10px;font-family:var(--row-mono),monospace;font-size:13px;letter-spacing:.06em;color:#8C8C8C;white-space:nowrap}
.r2-cards{margin-top:20px}
.r2-cards-row{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px}
.r2-cards figure{margin:0;display:flex;flex-direction:column;gap:8px}
.r2-cards img{display:block;width:100%;height:auto;border-radius:10px;border:1px solid var(--l);background:#000}
.r2-cards .r2-ghost{width:100%;padding:0}
.r2-whos{display:block;text-align:center;margin-top:16px;color:var(--w);font-family:var(--row-mono),monospace;font-size:12px;letter-spacing:.14em;text-transform:uppercase;text-underline-offset:4px}
`;
