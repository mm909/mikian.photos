/* The M2D tab: today's, and ten looks. Each is a function of the scroll, so a look can be drawn twice. */
const total = (size = 64, mt = 22, sub = true, ink = "var(--accent)", subInk = "var(--ink)") =>
  `<div style="margin-top:${mt}px;text-align:center"><div class="big tn" style="font-size:${size}px;line-height:${size + 6}px;color:${ink}">${usd(T.total)}</div>${sub ? `<div class="monob" style="margin-top:4px;color:${subInk}">Raised <span style="font-family:SM;color:${subInk === "var(--ink)" ? "var(--gray)" : subInk};opacity:${subInk === "var(--ink)" ? 1 : 0.7}">· ${f(T.meters)} m rowed</span></div>` : ""}</div>`;
const boardHead = (mt = 36) => `<div style="margin-top:${mt}px">${head("The board", chip("Shareables"))}</div>`;
const faq = () => `<div style="margin:14px 20px 0">${chip("M2D FAQ", "quiet")}</div>`;

/* Snow, the same every time it is drawn. */
function snow(W, H, n = 46, seed = 7) {
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: n }, () => `<circle cx="${(r() * W).toFixed(1)}" cy="${(44 + r() * (H - 44)).toFixed(1)}" r="${(0.8 + r() * 1.8).toFixed(1)}" fill="#fff" opacity="${(0.35 + r() * 0.5).toFixed(2)}"/>`).join("");
}
/* December's mountain, Shasta by night (badges.tsx PEAKS 1226), as the month's card draws it. */
const RIDGE = [[0, 0.74], [0.2, 0.58], [0.34, 0.42], [0.4, 0.38], [0.44, 0.4], [0.5, 0.22], [0.56, 0.24], [0.72, 0.48], [0.88, 0.64], [1, 0.72]];
function night(W, H, inner = "", { ridgeTop = 0.55 } = {}) {
  const pt = ([u, v], dv = 0) => `${(u * W).toFixed(1)},${(ridgeTop * H + v * (1 - ridgeTop) * H * 0.9 + dv).toFixed(1)}`;
  const shore = H;
  const ridge = (dv) => [`0,${shore}`, ...RIDGE.map((p) => pt(p, dv)), `${W},${shore}`].join(" ");
  return `<div style="position:relative;width:${W}px;height:${H}px"><svg width="${W}" height="${H}" style="position:absolute;inset:0"><defs><linearGradient id="ng" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E2A47"/><stop offset="1" stop-color="#3E6E9E"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#ng)"/>${snow(W, H * 0.8)}<polygon points="${ridge(0)}" fill="#fff"/><polygon points="${ridge(9)}" fill="#1C2B3A"/></svg><div style="position:relative">${inner}</div></div>`;
}

const LOOK = {};

/* ---- TODAY: as the store app has it (M2D.tsx M2dScreen) ---- */
LOOK.today = (top = 0) => phone({ top, body: `<div style="padding:16px 20px 0">${dateline()}${total()}${receipt()}</div>${boardHead()}${board()}${faq()}<div style="height:140px"></div>` });

/* ---- 1 · THE TILL: the whole tab one receipt, the sum first ---- */
{
  const zig = (flip) => `<div style="height:10px;background:linear-gradient(${flip ? "-45deg" : "135deg"},transparent 6px,#fff 0) 0 0/14px 10px,linear-gradient(${flip ? "45deg" : "-135deg"},transparent 6px,#fff 0) 0 0/14px 10px;${flip ? "" : ""}"></div>`;
  const tl = (l, r, s = "", big = false) => `<div class="row sb" style="align-items:baseline;padding:5px 0"><span style="font-family:${big ? "SB" : "SM"};font-size:${big ? 15 : 12.5}px;letter-spacing:0.06em;text-transform:uppercase">${l}${s ? `<br><span style="font-size:10.5px;color:var(--gray)">${s}</span>` : ""}</span><span class="tn" style="font-family:SB;font-size:${big ? 15 : 12.5}px">${r}</span></div>`;
  const dash = `<div style="border-top:1.5px dashed #9a9a96;margin:9px 0"></div>`;
  LOOK.till = (top = 0) => phone({
    top, screenBg: "#ECEBE7", headBg: "#ECEBE7",
    body: `<div style="margin:10px 22px 0;filter:drop-shadow(0 2px 3px rgba(0,0,0,0.12))">${zig(false)}<div style="background:#fff;padding:14px 20px 18px">
      <div style="text-align:center"><div class="blk" style="font-size:30px;line-height:30px">M<span class="acc">2</span>D</div><div style="font-family:SM;font-size:11px;letter-spacing:0.14em;margin-top:6px;text-transform:uppercase">Meters to dollars</div><div style="font-family:SM;font-size:10.5px;letter-spacing:0.1em;color:var(--gray);text-transform:uppercase;margin-top:2px">Nov 26 – Dec 24 · Day ${T.day} of ${T.days}</div></div>
      ${dash}<div style="text-align:center;padding:4px 0 2px"><div style="font-family:SM;font-size:10.5px;letter-spacing:0.14em;text-transform:uppercase">Raised so far</div><div class="big tn acc" style="font-size:52px;line-height:58px">${usd(T.total)}</div></div>${dash}
      ${tl("Concept2", usd(T.c2), "from 100K · 2¢, then 4¢/km")}${tl("ROWTEMBER match", usd(T.rt), "every meter · 4¢/km")}${dash}
      ${ROWS.slice(0, 12).map((r) => tl(`${p3(r.n)} ${r.name}`, usd(r.d), `${f(r.m)} m`)).join("")}
      ${tl(`+ ${ROWS.length - 12} more`, usd(ROWS.slice(12).reduce((a, r) => a + r.d, 0)))}${dash}
      ${tl("Total", usd(T.total), "", true)}${tl(`${f(T.meters)} m`, `${T.registered} rowers`)}
      <div style="text-align:center;font-family:SM;font-size:11px;letter-spacing:0.14em;margin-top:12px">THANK YOU</div></div>${zig(true)}</div><div style="height:140px"></div>`,
  });
}

/* ---- 2 · THE CONVERTER: meters in, dollars out ---- */
{
  const tiles = (s, bg) => `<div class="row" style="justify-content:center;gap:4px">${[...s].map((c) => (/[0-9]/.test(c) ? `<span class="tn" style="width:34px;height:48px;border-radius:7px;background:${bg};color:#fff;font-family:AB;font-size:30px;display:inline-flex;align-items:center;justify-content:center;position:relative">${c}<i style="position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(0,0,0,0.35)"></i></span>` : `<span style="font-family:AB;font-size:30px;color:${bg};width:${c === "$" ? 24 : 10}px;text-align:center">${c}</span>`)).join("")}</div>`;
  LOOK.converter = (top = 0) => phone({
    top,
    body: `<div style="padding:16px 20px 0">${dateline()}
      <div style="margin-top:26px">${tiles(f(T.meters), "#15171a")}<div class="mono" style="text-align:center;margin-top:7px">Meters</div></div>
      <div style="text-align:center;font-family:AB;font-size:26px;margin:8px 0 6px" class="acc">↓</div>
      <div>${tiles(usd(T.total), "#0077B6")}<div class="mono acc" style="text-align:center;margin-top:7px">Dollars</div></div>
      <div class="row" style="margin-top:24px;border-top:2px solid var(--ink)">${[["Every km", "4¢", "ROWTEMBER"], ["Past 100K", "+4¢", "Concept2"]].map(([k, v, s], i) => `<div style="flex:1;padding:10px 0 0 ${i ? 14 : 0}px;${i ? "border-left:1px solid var(--line)" : ""}"><div class="mono">${k}</div><div class="big" style="font-size:24px;line-height:28px;margin-top:2px">${v}</div><div class="mono" style="font-size:9px">${s}</div></div>`).join("")}</div></div>
      ${boardHead(30)}${board()}<div style="height:140px"></div>`,
  });
}

/* ---- 3 · THE THREE: the charities up top ---- */
{
  const card = (c) => `<div class="row" style="gap:12px;padding:12px 0;border-bottom:1px solid var(--line);align-items:flex-start"><span style="width:44px;height:44px;flex:none;border-radius:10px;background:var(--accent);color:#fff;font-family:AB;font-size:17px;display:inline-flex;align-items:center;justify-content:center">${c.ini}</span><div style="flex:1"><div class="blk" style="font-size:15px">${c.name}</div><div style="font-size:13px;line-height:18px;color:var(--gray);margin-top:2px">${c.what}</div></div></div>`;
  LOOK.three = (top = 0) => phone({
    top,
    body: `<div style="padding:16px 20px 0">${dateline()}${total(56, 18)}
      <div class="row sb" style="margin-top:26px;padding-bottom:8px;border-bottom:2px solid var(--ink)"><span class="blk" style="font-size:17px">Where it goes</span><span class="mono" style="color:var(--ink)">Las Vegas</span></div>
      ${CHARITIES.map(card).join("")}<div class="mono" style="margin-top:10px;font-size:9.5px">Yours: split across the three ›</div></div>
      ${boardHead(30)}${board()}<div style="height:140px"></div>`,
  });
}

/* ---- 4 · THE CALENDAR: 29 days, each the dollars its meters made ---- */
{
  const lead = 3; /* Nov 26 is a Thursday: Mon, Tue, Wed empty */
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(`<div></div>`);
  for (let i = 0; i < T.days; i++) {
    const { d } = dayDate(i);
    const done = i < T.day - 1, today = i === T.day - 1, last = i === T.days - 1;
    const dol = i < DAILY.length ? (DAILY[i] * T.rate) / 100000 : 0;
    const bg = done ? (dol ? "var(--accent)" : "var(--pale)") : "transparent";
    const ink = done && dol ? "#fff" : "var(--ink)";
    cells.push(`<div style="height:52px;border-radius:8px;background:${bg};${today ? "box-shadow:inset 0 0 0 2px var(--accent);" : done ? "" : "box-shadow:inset 0 0 0 1px var(--line);"}padding:5px 5px 0;color:${ink}"><div style="font-family:${today ? "SB" : "SM"};font-size:10px;opacity:${done ? 0.85 : 1}">${d}</div>${done || today ? `<div class="tn" style="font-family:SB;font-size:${dol >= 1 ? 11.5 : 11}px;margin-top:9px;${today ? "color:var(--accent)" : ""}">${dol ? usd(dol).replace(".00", "") : "–"}</div>` : last ? `<div style="font-size:15px;margin-top:6px;color:var(--accent)">★</div>` : ""}</div>`);
  }
  LOOK.calendar = (top = 0) => phone({
    top,
    body: `<div style="padding:16px 20px 0">
      <div class="row sb" style="align-items:flex-end"><div><div class="big acc tn" style="font-size:46px;line-height:50px">${usd(T.total)}</div><div class="monob">Raised</div></div><div style="text-align:right"><div class="big tn" style="font-size:46px;line-height:50px">${T.left}</div><div class="monob">Days left</div></div></div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:20px">${["M", "T", "W", "T", "F", "S", "S"].map((d) => `<div class="mono" style="text-align:center;font-size:9.5px">${d}</div>`).join("")}${cells.join("")}</div>
      <div class="row sb" style="margin-top:8px"><span class="mono" style="font-size:9px">Nov 26</span><span class="mono" style="font-size:9px">Dec 24</span></div></div>
      ${boardHead(26)}${board()}<div style="height:140px"></div>`,
  });
}

/* ---- 5 · THE MATCH: the two givers side by side ---- */
LOOK.match = (top = 0) => phone({
  top,
  body: `<div style="padding:16px 20px 0">${dateline()}
    <div class="row" style="margin-top:26px;align-items:stretch">
      <div style="flex:1"><div class="monob">Concept2</div><div class="big tn" style="font-size:36px;line-height:42px;margin-top:4px">${usd(T.c2)}</div><div class="mono" style="font-size:9.5px">From 100K</div></div>
      <div class="big acc" style="font-size:30px;padding:24px 10px 0">+</div>
      <div style="flex:1;text-align:right"><div class="monob">ROWTEMBER</div><div class="big tn acc" style="font-size:36px;line-height:42px;margin-top:4px">${usd(T.rt)}</div><div class="mono" style="font-size:9.5px">Every meter</div></div></div>
    <div class="row" style="height:12px;border-radius:6px;overflow:hidden;margin-top:16px"><i style="width:${(T.c2 / T.total) * 100}%;height:12px;background:var(--ink)"></i><i style="flex:1;height:12px;background:var(--accent)"></i></div>
    <div style="margin-top:22px;padding-top:14px;border-top:2px solid var(--ink);text-align:center"><div class="monob">Together</div><div class="big tn" style="font-size:60px;line-height:66px">${usd(T.total)}</div><div class="mono">${f(T.meters)} m · ${T.registered} rowers</div></div></div>
    ${boardHead(30)}${board()}<div style="height:140px"></div>`,
});

/* ---- 6 · YOU FIRST: your dollars, then everyone's ---- */
LOOK.you = (top = 0) => phone({
  top,
  body: `<div style="padding:16px 20px 0">${dateline()}
    <div style="margin-top:22px"><div class="monob">Your meters raised</div><div class="big acc tn" style="font-size:64px;line-height:70px">${usd(me.d)}</div>
    <div class="row sb" style="margin-top:10px"><span style="font-family:A7;font-size:15px">${f(me.m)} m</span><span class="mono" style="color:var(--ink)">100K</span></div>
    <div class="bar" style="height:8px;margin-top:6px"><i style="width:${me.m / 1000}%;height:8px;background:var(--accent)"></i></div>
    <div style="font-size:14px;color:var(--gray);margin-top:10px">${f(100000 - me.m)} m more and Concept2 gives for yours too.</div>
    <div class="row sb" style="margin-top:14px"><span class="mono" style="color:var(--ink)">Split across the three</span><span class="mono acc">Change ›</span></div></div>
    <div class="row sb" style="margin-top:26px;padding:12px 0;border-top:2px solid var(--ink);border-bottom:1px solid var(--line);align-items:baseline"><span class="monob">Everyone</span><span><span class="big acc tn" style="font-size:26px">${usd(T.total)}</span></span></div></div>
    ${boardHead(26)}${board()}<div style="height:140px"></div>`,
});

/* ---- 7 · THE NIGHT: December's mountain, snowing, the sum over it ---- */
LOOK.night = (top = 0) => phone({
  top, headBg: "#0E2A47", headInk: "#fff",
  body: `${night(390, 300, `<div style="padding:10px 20px 0">${dateline("Concept2 Holiday Challenge", `Day ${T.day} of ${T.days}`, "#fff", "rgba(255,255,255,0.3)")}${total(64, 26, true, "#fff", "#fff")}</div>`)}
    <div style="padding:0 20px">${receipt(14)}</div>${boardHead(30)}${board()}<div style="height:140px"></div>`,
});

/* ---- 8 · THE BOARD FIRST: the people, their dollars big ---- */
LOOK.boardfirst = (top = 0) => phone({
  top,
  body: `<div style="padding:16px 20px 0"><div class="row sb" style="align-items:flex-end;padding-bottom:12px;border-bottom:2px solid var(--ink)"><div><div class="big acc tn" style="font-size:40px;line-height:44px">${usd(T.total)}</div><div class="monob">Raised</div></div><div style="text-align:right" class="mono"><span style="color:var(--ink)">${f(T.meters)} m</span><br>${T.registered} rowers<br>Day ${T.day} of ${T.days}</div></div></div>
    <div style="margin-top:6px">${ROWS.map((r, i) => line(r, i + 1, { big: true })).join("")}</div>
    <div style="padding:0 20px">${receipt(26)}</div><div style="height:140px"></div>`,
});

/* ---- 9 · THE COUNTDOWN: the days left, big ---- */
LOOK.countdown = (top = 0) => phone({
  top,
  body: `<div style="padding:16px 20px 0;text-align:center"><div class="big tn" style="font-size:150px;line-height:140px;margin-top:6px">${T.left}</div><div class="monob" style="font-size:13px">Days left</div>
    <div class="squares" style="margin-top:16px">${Array.from({ length: T.days }, (_, i) => `<i class="${i < T.day ? "on" : ""}"></i>`).join("")}</div>
    <div class="big acc tn" style="font-size:44px;line-height:50px;margin-top:22px">${usd(T.total)}</div><div class="monob">Raised so far</div>
    <div style="font-size:14px;color:var(--gray);margin-top:10px">Every km until Dec 24 is 4¢ more.</div></div>
    ${boardHead(28)}${board()}<div style="height:140px"></div>`,
});

/* ---- 10 · MY PICK: the night, you, the receipt, the board, where it goes ---- */
{
  const ch = (c) => `<div class="row" style="gap:10px;padding:10px 0;border-bottom:1px solid var(--line)"><span style="width:34px;height:34px;flex:none;border-radius:8px;background:var(--accent);color:#fff;font-family:AB;font-size:14px;display:inline-flex;align-items:center;justify-content:center">${c.ini}</span><div style="flex:1"><div class="bold" style="font-size:14.5px">${c.name}</div><div style="font-size:12px;color:var(--gray)">${c.what}</div></div></div>`;
  LOOK.pick = (top = 0) => phone({
    top, headBg: "#0E2A47", headInk: "#fff",
    body: `${night(390, 300, `<div style="padding:10px 20px 0">${dateline("Concept2 Holiday Challenge", `${T.left} days left`, "#fff", "rgba(255,255,255,0.3)")}${total(64, 26, true, "#fff", "#fff")}</div>`)}
      <div style="padding:0 20px">
      <div class="row sb" style="padding:14px 0 12px;border-bottom:1px solid var(--line);align-items:center"><div><div class="mono">You</div><div style="font-family:A7;font-size:15px;margin-top:2px">${f(me.m)} m · <span class="acc">${usd(me.d)}</span></div></div><div style="width:150px"><div class="bar" style="height:6px;margin-top:0"><i style="width:${me.m / 1000}%;height:6px;background:var(--accent)"></i></div><div class="mono" style="font-size:9px;margin-top:5px;text-align:right;white-space:nowrap">Concept2 in ${f(100000 - me.m)} m</div></div></div>
      ${receipt(18)}</div>${boardHead(30)}${board()}
      <div style="padding:0 20px"><div class="row sb" style="margin-top:30px;padding-bottom:8px;border-bottom:2px solid var(--ink)"><span class="blk" style="font-size:17px">Where it goes</span><span class="mono acc">Yours: split ›</span></div>${CHARITIES.map(ch).join("")}</div>${faq()}<div style="height:140px"></div>`,
  });
}
