/* December 2026 as the live site had it on Dec 16 (api/row100k/app/board, api/row100k/stats), seen as rower 001. */
const DAYS = 31, DAY = 16, LEFT = DAYS - DAY + 1, GOAL = 100000;
const ME = 1;
const ROWERS = [
  { n: 96, name: "Anthony", m: 79354, rows: 9, d: [5261, 5216, 5281, 11557, 0, 0, 10355, 10290, 10490, 10418, 10486, 0, 0, 0, 0, 0] },
  { n: 131, name: "Matthew", m: 53304, rows: 8, d: [13663, 13132, 0, 0, 0, 0, 0, 12916, 13593, 0, 0, 0, 0, 0, 0, 0] },
  { n: 80, name: "Sue", m: 48044, rows: 11, d: [2073, 10451, 2521, 7325, 1835, 3510, 8653, 8261, 3415, 0, 0, 0, 0, 0, 0, 0] },
  { n: 1, name: "Mikian", m: 35000, rows: 9, d: [1317, 545, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3138, 20000, 10000, 0] },
  { n: 133, name: "Gage", m: 18282, rows: 3, d: [0, 0, 0, 0, 0, 0, 7782, 0, 4500, 0, 0, 0, 0, 6000, 0, 0] },
  { n: 141, name: "Ben", m: 15572, rows: 1, d: [15572, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { n: 142, name: "Lorenzo", m: 15497, rows: 3, d: [5304, 5020, 0, 5173, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { n: 145, name: "alexis_145", m: 8844, rows: 2, d: [0, 4422, 4422, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { n: 143, name: "Audrey", m: 6500, rows: 3, d: [0, 2000, 0, 0, 0, 0, 0, 1000, 0, 0, 0, 0, 0, 0, 0, 3500] },
  { n: 42, name: "Brandy", m: 5048, rows: 4, d: [1008, 0, 1007, 0, 0, 0, 2015, 0, 0, 0, 0, 0, 0, 0, 1018, 0] },
  { n: 66, name: "VIRI", m: 5025, rows: 1, d: [0, 0, 0, 0, 0, 0, 0, 0, 5025, 0, 0, 0, 0, 0, 0, 0] },
  { n: 16, name: "Karla", m: 3606, rows: 3, d: [0, 0, 0, 0, 0, 0, 0, 0, 0, 2055, 0, 0, 0, 509, 1042, 0] },
  { n: 148, name: "Carolina", m: 514, rows: 1, d: [0, 0, 0, 0, 0, 0, 0, 514, 0, 0, 0, 0, 0, 0, 0, 0] },
];
const ALL = 294590, ALL_ROWS = 58;
const DAYTOT = [44198, 40786, 13231, 24055, 1835, 3510, 28805, 32981, 37023, 12473, 10486, 0, 3138, 26509, 12060, 3500];
const me = ROWERS.find((r) => r.n === ME);
const f = (n) => Math.round(n).toLocaleString("en-US");
const p3 = (n) => String(n).padStart(3, "0");
const pace = (r) => Math.round((r.m / (DAY - 1)) * DAYS); /* on pace for: the days done, carried to the month's end */
const TO_GO = GOAL - me.m, A_DAY = Math.ceil(TO_GO / LEFT), MONTH_AT = DAY / DAYS;
const ini = (name) => name.replace(/[^A-Za-z]/g, "").slice(0, 2).replace(/^(.)(.)?$/, (_, a, b) => a.toUpperCase() + (b ? b.toLowerCase() : ""));

/* ---- the app's glyphs (mobile/src/icons.tsx) ---- */
const sv = (inner, size = 24, vb = "0 0 24 24") => `<svg width="${size}" height="${size}" viewBox="${vb}" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const I = {
  plus: (c = "#15171a") => sv(`<line x1="12" y1="4.5" x2="12" y2="19.5" stroke="${c}" stroke-width="2.4"/><line x1="4.5" y1="12" x2="19.5" y2="12" stroke="${c}" stroke-width="2.4"/>`, 26),
  bell: (c = "#15171a") => sv(`<path d="M5 17.5 V11 a7 7 0 0 1 14 0 V17.5 Z" stroke="${c}" stroke-width="2"/><line x1="3.5" y1="17.5" x2="20.5" y2="17.5" stroke="${c}" stroke-width="2"/><line x1="10.5" y1="21" x2="13.5" y2="21" stroke="${c}" stroke-width="2"/>`, 28),
  past: (c = "#15171a") => sv(`<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" stroke="${c}" stroke-width="2"/><path d="M6.5 3.8v3.1h3.1" stroke="${c}" stroke-width="2"/><path d="M12 8v4.2l2.8 1.8" stroke="${c}" stroke-width="2"/>`, 26),
  feed: (c) => sv(`<path d="M3.5 11 L12 3.5 L20.5 11 V20 a1 1 0 0 1 -1 1 H14.5 V15 H9.5 V21 H4.5 a1 1 0 0 1 -1 -1 Z" stroke="${c}" stroke-width="2"/>`, 26),
  search: (c) => sv(`<circle cx="10.5" cy="10.5" r="6.5" stroke="${c}" stroke-width="2"/><line x1="15.5" y1="15.5" x2="20.5" y2="20.5" stroke="${c}" stroke-width="2"/>`, 26),
  stats: (c) => sv(`<path d="M3.5 17.5 L9 11.5 L13 15 L20.5 6.5" stroke="${c}" stroke-width="2"/><path d="M15.5 6.5 H20.5 V11.5" stroke="${c}" stroke-width="2"/>`, 26),
  profile: (c) => sv(`<circle cx="12" cy="8" r="4" stroke="${c}" stroke-width="2"/><path d="M4.5 20.5 a7.5 6.5 0 0 1 15 0" stroke="${c}" stroke-width="2"/>`, 26),
  logo: (c, w = 34) => `<svg width="${w}" height="${w * 0.6}" viewBox="6 22.3 90 54" fill="none"><path d="M12 70C13.28 44.31 20.07 28.57 29.94 28.57C41.31 28.57 59.69 70 90 70" stroke="${c}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};
const tabbar = () => `<div class="tabbar"><div class="t">${I.feed("#fff")}</div><div class="t">${I.search("#fff")}</div><div class="t on">${I.logo("#fff")}</div><div class="t">${I.stats("#fff")}</div><div class="t">${I.profile("#fff")}</div></div><div class="homeline"></div>`;

/* A phone: the head (plus, the title, the right glyph), the page, the bar. */
function phone({ title = "1226", right = "bell", body = "", cap = "", dark = false, headBg = "", headInk = "", fade = true }) {
  const ink = headInk || (dark ? "#F5F5F5" : "#15171a");
  return `<div class="slot"><div class="wrap"><div class="phone"><div class="screen${dark ? " dark" : ""}">
    <div style="background:${headBg || "transparent"};color:${ink}">
      <div class="status"><span>9:41</span><span class="sys"><span class="bat"></span></span></div>
      <div class="head"><div class="side">${I.plus(ink)}</div><div class="title">${title}</div><div class="side r">${right === "past" ? I.past(ink) : I.bell(ink)}</div></div>
    </div>
    <div class="body">${body}${fade ? '<div class="fade"></div>' : ""}</div>
    ${tabbar()}
  </div></div></div><div class="cap">${cap}</div></div>`;
}

/* ---- the events tab as ROW Dev draws it: the switch, race day 2, the month, M2D ---- */
const rd2Card = () => `<div class="card black"><div class="row sb"><span class="mono">Sat, Jan 30 · 6–9 PM</span></div><div class="ttl">Race day 2</div><div class="mine">You're in singles</div><div class="mono all">Strip Barbell · 5,000 m</div></div>`;
const m2dCard = () => `<div class="card"><div class="row sb"><span class="mono">Nov 26 – Dec 24</span><span class="mono acc">Live</span></div><div class="ttl">M<span class="acc">2</span>D</div><div class="mine">$3.60 · 90,000 m</div><div class="mono all">Everyone · $22.67</div></div>`;
const eventsTab = (monthCard, cap = "The events tab") =>
  phone({ title: "Opt in", right: "past", cap, body: `<div class="pad"><div class="seg"><div class="on">Events</div><div>Races</div></div>${rd2Card()}${monthCard}${m2dCard()}</div>`, fade: false });

/* ---- the board's own line and tier head (screens/Board.tsx) ---- */
const FIGS = 92;
function line(r, place, { extra = "", wash = true, right = null } = {}) {
  const w = Math.min(1, r.m / GOAL);
  return `<div class="line${r.n === ME ? " me" : ""}">${wash ? `<div class="w" style="width:calc((100% - ${FIGS}px) * ${w})"></div>` : ""}<div class="in"><span class="pl tn">${place}</span><span class="nm"><s>${p3(r.n)} · </s>${r.name}</span>${extra}<span class="mt tn">${right ?? f(r.m)}</span></div></div>`;
}
const tier = (t, more = "") => `<div class="tier">${t}${more ? `<span class="more">${more}</span>` : ""}</div>`;
const dateline = (l, r, sq = true) => `<div class="dateline"><span class="monob">${l}</span><span class="monob">${r}</span></div>${sq ? `<div class="squares">${Array.from({ length: DAYS }, (_, i) => `<i class="${i < DAY ? "on" : ""}"></i>`).join("")}</div>` : ""}`;
const av = (r, cls = "") => `<span class="av ${cls}${r.n === ME ? " me" : ""}">${ini(r.name)}</span>`;

/* ---- the month's peak (screens/badges.tsx PEAKS): December 2026 is the fourth, Shasta, by night ---- */
const PEAKS = {
  "0926": { sky: ["#2E3A87", "#E8A0A8"], rock: "#3B3355", water: "#26305E", sun: "#FFE3B3", sunAt: [0.8, 0.2], ridge: [[0, 0.62], [0.15, 0.5], [0.3, 0.38], [0.42, 0.24], [0.5, 0.2], [0.58, 0.26], [0.66, 0.22], [0.78, 0.36], [0.9, 0.5], [1, 0.58]] },
  "1026": { sky: ["#F08A4B", "#FDE2B8"], rock: "#5B4B6B", water: "#3D5A80", sun: "#FFF3D6", sunAt: [0.2, 0.18], ridge: [[0, 0.66], [0.18, 0.52], [0.32, 0.36], [0.42, 0.27], [0.5, 0.24], [0.6, 0.26], [0.7, 0.34], [0.84, 0.5], [1, 0.64]] },
  "1126": { sky: ["#B5562A", "#F5C98B"], rock: "#5A3A22", water: "#4A5A6A", sun: "#FFE8B0", sunAt: [0.78, 0.16], ridge: [[0, 0.6], [0.1, 0.46], [0.16, 0.52], [0.24, 0.38], [0.3, 0.44], [0.38, 0.3], [0.44, 0.36], [0.52, 0.26], [0.58, 0.34], [0.66, 0.3], [0.74, 0.42], [0.82, 0.38], [0.9, 0.5], [1, 0.56]] },
  "1226": { sky: ["#0E2A47", "#3E6E9E"], rock: "#1C2B3A", water: "#0B1E33", sun: "#F2F5F8", sunAt: [0.22, 0.2], ridge: [[0, 0.74], [0.2, 0.58], [0.34, 0.42], [0.4, 0.38], [0.44, 0.4], [0.5, 0.22], [0.56, 0.24], [0.72, 0.48], [0.88, 0.64], [1, 0.72]] },
  "0127": { sky: ["#7FB6D9", "#E6F2F8"], rock: "#3A4A5C", water: "#2D5C7A", sun: "#FFFFFF", sunAt: [0.82, 0.18], ridge: [[0, 0.62], [0.14, 0.46], [0.22, 0.52], [0.32, 0.34], [0.4, 0.42], [0.5, 0.14], [0.58, 0.38], [0.66, 0.3], [0.76, 0.48], [0.88, 0.5], [1, 0.6]] },
};
const PEAK = PEAKS["1226"];
const SUMMIT = 5; /* the ridge's highest point */
/* A point a share of the way up the ridge, from the left shore to the summit. */
function onRidge(t, W, H, lift = 0) {
  const pts = PEAK.ridge.slice(0, SUMMIT + 1).map(([u, v]) => [u * W, v * H]);
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let at = Math.max(0, Math.min(1, t)) * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (at <= seg[i] || i === seg.length - 1) { const k = seg[i] ? at / seg[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k - lift]; }
    at -= seg[i];
  }
}
function scene(W, H, { id = "s", moon = true, moonAt = null, moonXY = null, moonR = null, arc = false, shade = 0, peak = "1226", over = "", glint = true } = {}) {
  const PEAK = PEAKS[peak];
  const shore = 0.78;
  const at = (u, v) => `${(u * W).toFixed(1)},${(v * H).toFixed(1)}`;
  const ridge = (dv) => [at(0, shore), ...PEAK.ridge.map(([u, v]) => at(u, Math.min(shore, v + dv))), at(1, shore)].join(" ");
  /* The sky's arc: a dot a day, the moon on today's. */
  const ax = (t) => (0.08 + 0.84 * t) * W, ay = (t) => (0.125 - 0.07 * Math.sin(Math.PI * t)) * H;
  const mx = moonXY ? moonXY[0] * W : moonAt === null ? PEAK.sunAt[0] * W : ax(moonAt);
  const my = moonXY ? moonXY[1] * H : moonAt === null ? PEAK.sunAt[1] * H : ay(moonAt);
  const dots = arc ? Array.from({ length: DAYS }, (_, i) => { const t = (i + 1) / DAYS; return `<circle cx="${ax(t).toFixed(1)}" cy="${ay(t).toFixed(1)}" r="1.6" fill="#fff" opacity="${i < DAY ? 0.75 : 0.28}"/>`; }).join("") : "";
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PEAK.sky[0]}"/><stop offset="1" stop-color="${PEAK.sky[1]}"/></linearGradient><linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="${shade}"/><stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${shade * 1.2}"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#${id})"/>${dots}
  ${moon ? `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${moonR ?? Math.max(7, H * 0.045)}" fill="${PEAK.sun}"/>` : ""}
  <polygon points="${ridge(0)}" fill="#fff"/><polygon points="${ridge(0.09)}" fill="${PEAK.rock}"/>
  <rect x="0" y="${shore * H}" width="${W}" height="${H * (1 - shore)}" fill="${PEAK.water}"/>
  ${glint ? `<line x1="${W * 0.3}" y1="${H * 0.86}" x2="${W * 0.7}" y2="${H * 0.86}" stroke="${PEAK.sun}" stroke-opacity="0.5" stroke-width="2" stroke-linecap="round"/><line x1="${W * 0.4}" y1="${H * 0.93}" x2="${W * 0.6}" y2="${H * 0.93}" stroke="${PEAK.sun}" stroke-opacity="0.3" stroke-width="2" stroke-linecap="round"/>` : ""}
  ${shade ? `<rect width="${W}" height="${H}" fill="url(#${id}h)"/>` : ""}${over}</svg>`;
}
const skyArc = (t, W, H) => [(0.08 + 0.84 * t) * W, (0.125 - 0.07 * Math.sin(Math.PI * t)) * H];

/* A page of the sheet. */
let pageNo = 0;
function page({ n = "", name, idea = "", notes = "", phones = [], raw = "" }) {
  pageNo++;
  return `<section class="page"><div class="ph">${n ? `<span class="n">${n}</span>` : ""}<h1>${name}</h1></div>${idea ? `<p class="idea">${idea}</p>` : ""}
  ${raw || `<div class="cols"><div class="notes">${notes}</div>${phones.join("")}</div>`}
  <div class="foot"><span>The 100K month · looks · Dec 16, 2026 · drawn, not built · December's real numbers</span><span>${pageNo}</span></div></section>`;
}
const note = (h, p) => `<h3>${h}</h3><p>${p}</p>`;
