/* The phone and the app's pieces, as the month's sheet draws them (../month-looks/base.js), for the M2D tab:
 * the head is + · M2D · ? (App.tsx), the middle tab is on. */
const sv = (inner, size = 24) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const I = {
  plus: (c) => sv(`<line x1="12" y1="4.5" x2="12" y2="19.5" stroke="${c}" stroke-width="2.4"/><line x1="4.5" y1="12" x2="19.5" y2="12" stroke="${c}" stroke-width="2.4"/>`, 26),
  q: (c) => sv(`<circle cx="12" cy="12" r="9" stroke="${c}" stroke-width="2"/><path d="M9.4 9.6 a2.7 2.7 0 1 1 4.1 2.3 c-.9 .6 -1.5 1.1 -1.5 2.2" stroke="${c}" stroke-width="2"/><circle cx="12" cy="17.1" r="1.15" fill="${c}"/>`, 26),
  feed: (c) => sv(`<path d="M3.5 11 L12 3.5 L20.5 11 V20 a1 1 0 0 1 -1 1 H14.5 V15 H9.5 V21 H4.5 a1 1 0 0 1 -1 -1 Z" stroke="${c}" stroke-width="2"/>`, 26),
  search: (c) => sv(`<circle cx="10.5" cy="10.5" r="6.5" stroke="${c}" stroke-width="2"/><line x1="15.5" y1="15.5" x2="20.5" y2="20.5" stroke="${c}" stroke-width="2"/>`, 26),
  stats: (c) => sv(`<path d="M3.5 17.5 L9 11.5 L13 15 L20.5 6.5" stroke="${c}" stroke-width="2"/><path d="M15.5 6.5 H20.5 V11.5" stroke="${c}" stroke-width="2"/>`, 26),
  profile: (c) => sv(`<circle cx="12" cy="8" r="4" stroke="${c}" stroke-width="2"/><path d="M4.5 20.5 a7.5 6.5 0 0 1 15 0" stroke="${c}" stroke-width="2"/>`, 26),
  logo: (c, w = 34) => `<svg width="${w}" height="${w * 0.6}" viewBox="6 22.3 90 54" fill="none"><path d="M12 70C13.28 44.31 20.07 28.57 29.94 28.57C41.31 28.57 59.69 70 90 70" stroke="${c}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};
const tabbar = () => `<div class="tabbar"><div class="t">${I.feed("#fff")}</div><div class="t">${I.search("#fff")}</div><div class="t on">${I.logo("#fff")}</div><div class="t">${I.stats("#fff")}</div><div class="t">${I.profile("#fff")}</div></div><div class="homeline"></div>`;

/* A phone on the M2D tab. `top` is how far the page is scrolled (px). */
function phone({ body = "", cap = "", key = "", headBg = "", headInk = "#15171a", top = 0, fade = true, screenBg = "" }) {
  return `<div class="slot"><div class="wrap"><div class="phone"><div class="screen" style="${screenBg ? `background:${screenBg}` : ""}">
    <div style="position:relative;z-index:2;background:${headBg || "var(--paper)"};color:${headInk}">
      <div class="status"><span>9:41</span><span class="sys"><span class="bat"></span></span></div>
      <div class="head"><div class="side">${I.plus(headInk)}</div><div class="title">M2D</div><div class="side r">${I.q(headInk)}</div></div>
    </div>
    <div class="body"><div style="margin-top:${-top}px">${body}</div>${fade ? '<div class="fade"></div>' : ""}</div>
    ${tabbar()}
  </div></div></div><div class="cap"${key ? ` data-fig="${key}"` : ""}>${cap}</div></div>`;
}

/* ---- the tab's pieces as M2D.tsx draws them today ---- */
const dateline = (l = "Concept2 Holiday Challenge", r = `Day ${T.day} of ${T.days}`, ink = "var(--ink)", off = "var(--line)") =>
  `<div class="dateline" style="border-color:${ink}"><span class="monob" style="color:${ink}">${l}</span><span class="monob" style="color:${ink}">${r}</span></div><div class="squares">${Array.from({ length: T.days }, (_, i) => `<i style="${i < T.day ? `background:${ink};border-color:${ink}` : `border-color:${off}`}"></i>`).join("")}</div>`;
/* A receipt line: who, the rate in grey under it, the dollars. */
const item = (who, rate, d, { strong = false, more = false } = {}) =>
  `<div class="row sb" style="align-items:flex-start;padding:10px 0;${strong ? "" : "border-bottom:1px solid var(--line)"}"><div style="flex:1"><div style="font-family:${strong ? "AB" : "A7"};font-size:${strong ? 16 : 14}px;text-transform:uppercase">${who}${more ? '<span class="gray"> ›</span>' : ""}</div>${rate ? `<div class="mono" style="font-size:9.5px;margin-top:3px;line-height:14px;letter-spacing:0.08em">${rate}</div>` : ""}</div><div class="tn" style="font-family:${strong ? "AB" : "SB"};font-size:${strong ? 18 : 14}px;color:var(--accent)">${d}</div></div>`;
const receipt = (mt = 34) =>
  `<div style="margin-top:${mt}px;border-top:2px solid var(--ink)">${item("Concept2", "2¢/km once a rower passes 100K, 4¢ after", usd(T.c2), { more: true })}${item("ROWTEMBER", "Matches Concept2's 4¢/km, from your first meter", usd(T.rt), { more: true })}<div style="border-top:2px solid var(--ink);margin-top:4px">${item("Total", "", usd(T.total), { strong: true })}</div></div>`;
const chip = (t, tone = "accent") => `<span style="font-family:SB;font-size:10px;letter-spacing:0.12em;text-transform:uppercase;padding:5px 9px;border-radius:8px;${tone === "accent" ? "background:var(--accent);color:#fff" : "border:1px solid var(--line);color:var(--ink)"}">${t}</span>`;
const head = (t, right = "") => `<div class="row" style="margin:0 20px;padding:${right ? 0 : 0}px 0 9px;border-bottom:1px solid var(--ink)"><span class="blk" style="flex:1;font-size:17px;line-height:18px">${t}</span>${right}</div>`;
/* A board line, the bar washed in to 100K, meters and dollars. */
function line(r, place, { big = false, wash = true } = {}) {
  const w = Math.min(1, r.m / 100000);
  const mine = r.n === ME;
  return `<div class="line${mine ? " me" : ""}">${wash ? `<div class="w" style="width:calc((100% - 150px) * ${w})"></div>` : ""}<div class="in"><span class="pl tn" style="width:26px">${place}</span><span class="nm"><s>${p3(r.n)} · </s>${r.name}</span><span class="tn" style="width:72px;text-align:right;font-family:SM;font-size:13px">${f(r.m)}</span><span class="tn" style="width:${big ? 70 : 62}px;text-align:right;font-family:${big ? "AB" : "SB"};font-size:${big ? 17 : 13}px;color:var(--accent)">${usd(r.d)}</span></div></div>`;
}
const board = (n = 19, opt = {}) => ROWS.slice(0, n).map((r, i) => line(r, i + 1, opt)).join("");

/* A page of the sheet. Phones in a row, each with its words under it. */
let pageNo = 0;
function page({ n = "", name, lede = "", raw = "", phones = [] }) {
  pageNo++;
  const row = phones.length ? `<div style="display:flex;gap:40px;margin-top:16px;align-items:flex-start">${phones.map(([p, d]) => `<div style="width:337px">${p}<p class="say">${d}</p></div>`).join("")}</div>` : "";
  return `<section class="page"><div class="ph">${n ? `<span class="n">${n}</span>` : ""}<h1>${name}</h1></div>${lede ? `<p class="idea">${lede}</p>` : ""}${raw}${row}
  <div class="foot"><span>M2D · ten looks · Dec 16, 2026 · drawn, not built · the live figures of Dec 16</span><span>${pageNo}</span></div></section>`;
}
