const OUT = [], CARDS = [];

/* ---- pieces more than one look uses ---- */
const topRow = (l = "December", r = `${LEFT} days left`, style = "") => `<div class="row sb"><span class="mono" style="${style}">${l}</span><span class="mono" style="${style || "color:var(--ink)"}">${r}</span></div>`;
/* The bar, and on it where the month is. */
const bar = (fill, { tick = null, ink = "var(--ink)", track = "var(--pale)", tickInk = "var(--ink)", label = "", h = 6, mt = 8 } = {}) =>
  `<div class="bar" style="background:${track};height:${h}px;margin-top:${mt}px"><i style="width:${Math.min(1, fill) * 100}%;background:${ink};height:${h}px"></i>${tick !== null ? `<b style="position:absolute;left:calc(${tick * 100}% - 1px);top:${-4}px;width:2px;height:${h + 8}px;background:${tickInk}"></b>${label ? `<em class="mono" style="position:absolute;left:${tick * 100}%;top:${h + 6}px;transform:translateX(-50%);font-style:normal;font-size:8.5px;color:${tickInk};white-space:nowrap">${label}</em>` : ""}` : ""}</div>`;
const everyone = (style = "") => `<div class="mono all" style="${style}">Everyone · ${f(ALL)} m</div>`;
const bigTotal = (size = 64) => `<div style="margin-top:22px;text-align:center"><div class="monob gray">Rowed this month</div><div class="big acc" style="font-size:${size}px;line-height:${size + 6}px;margin-top:4px">${f(ALL)}</div><div style="font-family:SM;font-size:12px;color:var(--gray)">meters</div></div>`;
const warming = () => `<div class="row" style="padding:14px 20px;column-gap:12px"><span class="mono" style="flex:1;font-size:11px"><b style="font-family:SB;font-weight:normal;color:var(--ink)">6</b> rowers warming up · <b style="font-family:SB;font-weight:normal;color:var(--ink)">29,537</b> m</span><span class="monob acc">See ▾</span></div>`;
const board = (n = 7, opt = {}) => {
  const out = [tier("December Athlete")];
  ROWERS.slice(0, n).forEach((r, i) => { if (i === 2) out.push(tier("December Participant")); out.push(line(r, i + 1, opt.line ? opt.line(r) : {})); });
  if (n >= 7) out.push(tier("Warming up"), warming());
  return out.join("");
};
const fig3 = (items, style = "") => `<div class="fig3" style="${style}">${items.map(([k, v, s]) => `<div><span class="mono">${k}</span><b>${v}</b>${s ? `<span class="mono" style="font-size:9px">${s}</span>` : ""}</div>`).join("")}</div>`;

/* ================================================================ cover */
const LOOKS = [
  ["1", "The bar", "Today's card, plus one mark: where the month is."],
  ["2", "The blue", "Race day owns black. The month owns the blue."],
  ["3", "The peak", "Each month is its mountain, the one on its badge."],
  ["4", "The calendar", "The month as its days: rowed, missed, still to come."],
  ["5", "The pace line", "A chart: you, the straight line to 100K, where you land."],
  ["6", "The course", "100K as a race course, a red line where the month is."],
  ["7", "The ladder", "10K, 50K, 100K: the next rung, not only the last."],
  ["8", "The pulse", "Who rowed last, who rowed today."],
  ["9", "The box score", "The month in numbers, yours beside everyone's."],
  ["10", "My pick", "The parts I would put together."],
];
OUT.push(page({
  name: "The 100K month, ten looks",
  raw: `<p class="lede" style="font-size:23px;line-height:31px;max-width:1480px;margin-top:10px">How a month looks on the events tab, and what its page says when you open it. Every look is the card and the page behind it, drawn with December's real numbers on the morning of Dec 16, as you: rower 001, 35,000 m, fourth of 13. Nothing here is built. Three questions are on the last page.</p>
  __CARDS__
  <p class="lede" style="font-size:21px;line-height:29px;margin-top:22px;max-width:1500px"><b style="font-family:A7;font-weight:normal;color:var(--ink)">The same in every look:</b> the month is its number, 1226. Yours reads 35,000 / 100K. No button on a card. The card's LIVE flag gives its place to the days left, since a month is always live. After the looks: eight ways to show time left, side by side; every stat the page could carry and where each comes from; then the questions.</p>`,
}));

/* ================================================================ 1 · THE BAR */
{
  const card = (o = {}) => `<div class="card">${topRow(o.l ?? "December", o.r ?? `${LEFT} days left`)}<div class="ttl">${o.t ?? "1226"}</div><div class="mine">${o.mine ?? `${f(me.m)} / 100K`}</div>${bar(o.fill ?? me.m / GOAL, { tick: o.tick === undefined ? MONTH_AT : o.tick, label: o.label ?? "Dec 16" })}<div class="mono all" style="margin-top:20px">${o.all ?? `Everyone · ${f(ALL)} m`}</div></div>`;
  const inside = `<div style="padding:16px 20px 0">${dateline("December 2026", `Day ${DAY} of ${DAYS}`)}${bigTotal()}
    <div style="margin-top:22px;padding:14px 0 16px;border-top:1px solid var(--line)"><div class="row sb"><span class="eyebrow">Yours</span><span class="eyebrow" style="color:var(--ink)">${LEFT} days left</span></div>
    <div class="big" style="font-size:34px;line-height:38px;margin-top:4px">${f(me.m)} <span style="font-size:20px;color:var(--gray)">/ 100K</span></div>${bar(me.m / GOAL, { tick: MONTH_AT, h: 8, mt: 10 })}
    <div style="font-size:13.5px;color:var(--gray);margin-top:12px">${f(TO_GO)} to go · ${f(A_DAY)} a day gets there</div></div></div>${board(7)}`;
  const cap = (t) => `<div class="mono" style="margin:0 4px 6px;font-size:9.5px">${t}</div>`;
  const through = `<div class="pad" style="padding-top:8px">
    ${cap("Dec 1, morning")}${card({ r: "31 days left", mine: "0 / 100K", fill: 0, tick: 1 / 31, label: "Dec 1", all: "Everyone · 5,261 m" })}
    ${cap("A rower past 100K, Dec 27")}${card({ r: "5 days left", mine: "104,200 / 100K", fill: 1, tick: 27 / 31, label: "Dec 27", all: "Everyone · 611,900 m" })}
    ${cap("The last day")}${card({ r: "Last day", mine: "81,400 / 100K", fill: 0.814, tick: 1, label: "", all: "Everyone · 702,300 m" })}</div>`;
  CARDS.push(["1", "The bar", typeof card === "function" ? card() : card]);
  OUT.push(page({
    n: "Look 1", name: "The bar",
    idea: "The least change. Today's card and today's board, with one new mark: a tick on your bar at the day the month has reached. Left of the tick, you are behind the month. Past it, you are ahead.",
    notes: note("The card", "<b>16 days left</b> where LIVE was. The tick sits at Dec 16, a little past half. Your bar stops at 35%.") + note("Time left", "The words on the card. Inside, the 31 squares the board already has.") + note("Progress", "Your bar against the tick, then <b>65,000 to go · 4,063 a day</b>.") + note("The page", "Everyone's total big and blue as now, your line under it, then the board as it is.") + note("Needs", "Nothing new from the site."),
    phones: [eventsTab(card()), phone({ body: inside, cap: "Inside" }), phone({ title: "Opt in", right: "past", body: through, cap: "The card through the month", fade: false })],
  }));
}

/* ================================================================ 2 · THE BLUE */
{
  const w = "color:rgba(255,255,255,0.78)";
  const card = `<div class="card" style="background:var(--accent);border-color:var(--accent);color:#fff">${topRow("December", `${LEFT} days left`, w)}
    <div class="blk" style="font-size:52px;line-height:50px;margin-top:8px;letter-spacing:-0.5px">1226</div><div class="mine" style="margin-top:10px">${f(me.m)} / 100K</div>
    ${bar(me.m / GOAL, { tick: MONTH_AT, ink: "#fff", track: "rgba(255,255,255,0.28)", tickInk: "#fff" })}<div class="mono all" style="${w};margin-top:12px">Everyone · ${f(ALL)} m</div></div>`;
  const hero = `<div style="background:var(--accent);color:#fff;padding:6px 20px 24px">
    <div class="dateline" style="border-color:#fff"><span class="monob" style="color:#fff">December 2026</span><span class="monob" style="color:#fff">Day ${DAY} of ${DAYS}</span></div>
    <div class="squares">${Array.from({ length: DAYS }, (_, i) => `<i style="border-color:${i < DAY ? "#fff" : "rgba(255,255,255,0.45)"};background:${i < DAY ? "#fff" : "transparent"}"></i>`).join("")}</div>
    <div class="big" style="font-size:66px;line-height:68px;margin-top:20px">${f(me.m)}</div><div class="monob" style="color:rgba(255,255,255,0.8);margin-top:2px">of 100,000 meters</div>
    ${bar(me.m / GOAL, { tick: MONTH_AT, ink: "#fff", track: "rgba(255,255,255,0.28)", tickInk: "#fff", h: 8, mt: 14 })}
    <div style="font-family:A6;font-size:15px;margin-top:14px">${f(TO_GO)} to go · ${f(A_DAY)} a day gets there</div></div>
    <div style="padding:0 20px">${fig3([["Everyone", f(ALL)], ["Rowers", "13"], ["Rows", "58"]], "border-top:0")}</div>${board(7)}`;
  /* The dark look is monochrome (theme.ts): the blue becomes white. */
  const dk = (bg, edge, ink, gray, inner) => `<div class="card" style="background:${bg};border:${edge};color:${ink}">${inner(gray)}</div>`;
  const dark = `<div class="pad"><div class="seg" style="border-color:#3a3a3a"><div class="on" style="background:#F5F5F5;color:#000">Events</div><div style="color:#A8A8A8">Races</div></div>
    ${dk("#000", "1.5px solid #F5F5F5", "#F5F5F5", "#9A9A9A", (g) => `<div class="row sb"><span class="mono" style="color:${g}">Sat, Jan 30 · 6–9 PM</span></div><div class="ttl">Race day 2</div><div class="mine">You're in singles</div><div class="mono all" style="color:${g}">Strip Barbell · 5,000 m</div>`)}
    ${dk("#F5F5F5", "1px solid #F5F5F5", "#000", "#555", (g) => `${topRow("December", `${LEFT} days left`, `color:${g}`)}<div class="blk" style="font-size:52px;line-height:50px;margin-top:8px;letter-spacing:-0.5px">1226</div><div class="mine" style="margin-top:10px">${f(me.m)} / 100K</div>${bar(me.m / GOAL, { tick: MONTH_AT, ink: "#000", track: "rgba(0,0,0,0.16)", tickInk: "#000" })}<div class="mono all" style="color:${g};margin-top:12px">Everyone · ${f(ALL)} m</div>`)}
    ${dk("#141414", "1px solid #3a3a3a", "#F5F5F5", "#A8A8A8", (g) => `<div class="row sb"><span class="mono" style="color:${g}">Nov 26 – Dec 24</span><span class="mono" style="color:#fff">Live</span></div><div class="ttl">M2D</div><div class="mine">$3.60 · 90,000 m</div><div class="mono all" style="color:${g}">Everyone · $22.67</div>`)}</div>`;
  CARDS.push(["2", "The blue", typeof card === "function" ? card() : card]);
  OUT.push(page({
    n: "Look 2", name: "The blue",
    idea: "A colour for each kind of event. Race day is white on black. A month is white on the water blue, its number large. Everything else stays a white card. You know what a card is before you read it.",
    notes: note("The card", "The whole card is the blue, 1226 at twice today's size. It is the loudest thing on the tab without being a button.") + note("The page", "The blue runs up through the head, as black does on race day. The block is yours: your meters, the tick, what a day needs. Everyone's numbers and the board sit on white under it.") + note("Catch", "The dark look has no blue (your call, Nov 29). There the month is a white card on black, shown at the right.") + note("Needs", "Nothing new from the site."),
    phones: [eventsTab(card), phone({ body: hero, cap: "Inside", headBg: "var(--accent)", headInk: "#fff" }), `<div class="slot"><div class="wrap"><div class="phone"><div class="screen dark"><div class="status"><span>9:41</span><span class="sys"><span class="bat"></span></span></div><div class="head"><div class="side">${I.plus("#F5F5F5")}</div><div class="title">Opt in</div><div class="side r">${I.past("#F5F5F5")}</div></div><div class="body">${dark}</div><div class="tabbar" style="background:#1c1c1c">${`<div class="t">${I.feed("#fff")}</div><div class="t">${I.search("#fff")}</div><div class="t on">${I.logo("#fff")}</div><div class="t">${I.stats("#fff")}</div><div class="t">${I.profile("#fff")}</div>`}</div><div class="homeline"></div></div></div></div><div class="cap">The dark look</div></div>`],
  }));
}

/* ================================================================ 3 · THE PEAK */
{
  const route = (W, H, { dots = false, labels = false, lift = 3 } = {}) => {
    const pts = Array.from({ length: 41 }, (_, i) => onRidge(i / 40, W, H, lift).map((v) => v.toFixed(1)).join(",")).join(" ");
    const [sx, sy] = onRidge(1, W, H, lift);
    const camp = (t, lab) => { const [x, y] = onRidge(t, W, H, lift); return `<circle cx="${x}" cy="${y}" r="3.4" fill="none" stroke="#fff" stroke-width="1.6"/>${labels ? `<text x="${t < 0.2 ? x + 4 : x - 9}" y="${t < 0.2 ? y - 14 : y - 9}" text-anchor="${t < 0.2 ? "start" : "end"}" font-family="SB" font-size="10" letter-spacing="1.2" fill="#fff" opacity="0.9">${lab}</text>` : ""}`; };
    const field = dots ? ROWERS.filter((r) => r.n !== ME).map((r) => { const [x, y] = onRidge(r.m / GOAL, W, H, lift); return `<circle cx="${x}" cy="${y}" r="4.2" fill="#fff" opacity="0.92" stroke="#0E2A47" stroke-width="1"/>`; }).join("") : "";
    const [ax, ay] = onRidge(ROWERS[0].m / GOAL, W, H, lift);
    const [x, y] = onRidge(me.m / GOAL, W, H, lift);
    return `<polyline points="${pts}" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="2 5" stroke-linecap="round" opacity="0.85"/>${camp(0.1, "10K")}${camp(0.5, "50K")}
      <line x1="${sx}" y1="${sy}" x2="${sx}" y2="${sy - (labels ? 24 : 14)}" stroke="#fff" stroke-width="1.8"/><path d="M${sx} ${sy - (labels ? 24 : 14)} l${labels ? 15 : 9} ${labels ? 5 : 3} l-${labels ? 15 : 9} ${labels ? 5 : 3} z" fill="#fff"/>${labels ? `<text x="${sx + 20}" y="${sy - 12}" font-family="SB" font-size="10" letter-spacing="1.2" fill="#fff">100K</text>` : ""}
      ${field}${labels ? `<text x="${ax - 9}" y="${ay - 8}" text-anchor="end" font-family="SB" font-size="10" letter-spacing="1.2" fill="#fff" opacity="0.9">ANTHONY</text>` : ""}
      <circle cx="${x}" cy="${y}" r="${labels ? 8 : 6.5}" fill="var(--accent)" stroke="#fff" stroke-width="2.4"/>${labels ? `<text x="${x - 13}" y="${y - 9}" text-anchor="end" font-family="SB" font-size="11" letter-spacing="1.3" fill="#fff">YOU</text>` : ""}`;
  };
  const w = "color:rgba(255,255,255,0.82)";
  const CW = 350, CH = 182;
  const card = `<div class="card" style="padding:0;height:${CH}px;border:0;color:#fff"><div style="position:absolute;inset:0">${scene(CW, CH, { id: "c3", shade: 0.34, glint: false, moonXY: [0.87, 0.4], moonR: 7, over: route(CW, CH) })}</div>
    <div style="position:absolute;inset:0;padding:16px;display:flex;flex-direction:column">${topRow("December", `${LEFT} days left`, w)}<div class="ttl" style="font-size:30px;line-height:30px;margin-top:6px">1226</div>
    <div style="margin-top:auto" class="row sb"><span class="bold" style="font-size:16px">${f(me.m)} / 100K</span><span class="mono" style="${w}">Everyone · ${f(ALL)} m</span></div></div></div>`;
  const SW = 390, SH = 352;
  const inside = `<div style="position:relative;height:${SH}px;color:#fff">${scene(SW, SH, { id: "h3", arc: true, moonAt: MONTH_AT, moonR: 10, glint: false, over: route(SW, SH, { dots: true, labels: true, lift: 4 }) })}
    <div class="mono" style="position:absolute;left:${skyArc(MONTH_AT, SW, SH)[0] + 16}px;top:${skyArc(MONTH_AT, SW, SH)[1] + 6}px;color:#fff;font-size:9.5px">Dec 16</div>
    <div style="position:absolute;left:20px;right:20px;bottom:14px"><div class="row sb" style="align-items:flex-end"><div><div class="big" style="font-size:32px;line-height:34px">${f(me.m)} <span style="font-size:18px;opacity:0.75">/ 100K</span></div></div><div class="mono" style="color:#fff;text-align:right;line-height:15px">${f(TO_GO)} to the top<br>${f(A_DAY)} a day</div></div></div></div>
    <div style="padding:0 20px">${fig3([["Everyone", f(ALL)], ["Rowers", "13"], ["Days left", String(LEFT)]], "border-top:0")}</div>${board(6)}`;
  const plate = (k, made, size = 62) => `<div style="width:${size}px;height:${size}px;border-radius:14px;overflow:hidden;flex:none;${made ? "box-shadow:0 0 0 3px #C9A227,0 0 0 4px #8a6d12" : "opacity:0.42;filter:saturate(0.5)"}">${scene(size, size, { id: "p" + k, peak: k })}</div>`;
  const pastRow = (k, all, mine, made) => `<div class="row" style="padding:13px 0;border-bottom:1px solid var(--line);column-gap:14px">${plate(k, made)}<div style="flex:1"><div class="blk" style="font-size:20px">${k}</div><div class="mono" style="margin-top:3px">Everyone · ${all} m</div></div><span class="bold" style="font-size:15px">${mine}</span><span class="bold gray" style="font-size:18px;margin-left:4px">›</span></div>`;
  const shelf = `<div class="pad" style="padding-top:8px">
    <div class="row" style="padding:13px 0;border-bottom:1px solid var(--line);column-gap:14px">${plate("0127", false)}<div style="flex:1"><div class="blk" style="font-size:20px;color:var(--gray)">0127</div><div class="mono" style="margin-top:3px">Opens Jan 1</div></div></div>
    ${pastRow("1126", "1,009,340", "180,000", true)}${pastRow("1026", "172,218", "15,000", false)}
    <div class="row" style="background:#000;color:#F5F5F5;border-radius:12px;padding:14px;margin:8px 0;column-gap:10px"><div style="flex:1"><div class="blk" style="font-size:18px">Race day 1</div><div class="mono" style="margin-top:3px;color:#8C8C8C">26 rowers · 5,000 m</div></div><span class="bold" style="font-size:18px;color:#8C8C8C">›</span></div>
    ${pastRow("0926", "7,160,660", "500,000", true)}
    <div style="font-size:13px;line-height:19px;color:var(--gray);margin-top:16px">A gold edge: you made the 100K that month, and its plate is on your profile.</div></div>`;
  CARDS.push(["3", "The peak", typeof card === "function" ? card() : card]);
  OUT.push(page({
    n: "Look 3", name: "The peak",
    idea: "Every month already has a mountain: the one on its 100K badge. December is a snow peak at night. Put it on the card. The ridge is the 100K, left shore to summit, and your dot climbs it.",
    notes: note("The card", "The month's own scene behind 1226, your blue dot on the ridge. No two months look alike: November is orange rock, January a pale morning.") + note("Time left", "The moon crosses the sky as the month goes: 31 small dots, the moon on today's.") + note("Progress", "Everyone is a dot on the climb. 10K and 50K are camps, the flag is 100K. You see who is above you at a glance.") + note("Past events", "A shelf of scenes. Gold edge where you made it, dim where you did not.") + note("Needs", "Nothing new from the site. The peaks are in the app."),
    phones: [eventsTab(card), phone({ body: inside, cap: "Inside", headBg: "#0E2A47", headInk: "#fff" }), phone({ title: "Past", body: shelf, cap: "Past events, as a shelf", fade: false })],
  }));
}

/* ================================================================ 4 · THE CALENDAR */
{
  const OFF = 2; /* Dec 1, 2026 is a Tuesday; weeks start on Sunday */
  const short = (m) => (m >= 10000 ? String(Math.round(m / 1000)) : m >= 1000 ? String(Math.round(m / 100) / 10) : m > 0 ? "<1" : "");
  const mini = (cell = 17, gap = 3) => `<div style="display:grid;grid-template-columns:repeat(7,${cell}px);gap:${gap}px">${Array.from({ length: OFF }, () => "<i></i>").join("")}${Array.from({ length: DAYS }, (_, i) => {
    const d = i + 1, m = me.d[i] ?? 0;
    const st = d > DAY ? "border:1px solid var(--line)" : m ? `background:var(--ink);opacity:${0.5 + 0.5 * Math.min(1, m / 10000)}` : "background:var(--pale)";
    return `<i style="height:${cell}px;border-radius:3px;${st};${d === DAY ? "box-shadow:0 0 0 2px #fff,0 0 0 3.5px var(--ink)" : ""}"></i>`;
  }).join("")}</div>`;
  const card = `<div class="card"><div class="row" style="align-items:flex-start"><div style="flex:1">${`<span class="mono">December</span>`}<div class="ttl">1226</div><div class="mine" style="margin-top:14px">${f(me.m)} / 100K</div><div class="mono all" style="color:var(--ink)">${LEFT} days left</div></div>${mini()}</div></div>`;
  const grid = (mode, pick = 0) => `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:5px">${["S", "M", "T", "W", "T", "F", "S"].map((l) => `<span class="mono" style="text-align:center;font-size:9.5px">${l}</span>`).join("")}</div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${Array.from({ length: OFF }, () => "<i></i>").join("")}${Array.from({ length: DAYS }, (_, i) => {
      const d = i + 1, m = mode === "me" ? (me.d[i] ?? 0) : (DAYTOT[i] ?? 0), top = mode === "me" ? 10000 : 40000;
      const future = d > DAY, today = d === DAY, on = m > 0 && !future;
      const bg = future ? "transparent" : on ? `rgba(21,23,26,${(0.5 + 0.5 * Math.min(1, m / top)).toFixed(2)})` : "var(--pale)";
      const edge = future ? "1px dashed #c4c4c4" : "0";
      const ring = today ? "box-shadow:0 0 0 2px #fff,0 0 0 4px var(--ink);" : d === pick ? "box-shadow:0 0 0 2px #fff,0 0 0 4px var(--accent);" : "";
      const fig = future ? (mode === "me" ? `<b style="font-family:SM;font-weight:normal;font-size:11px;color:#a0a0a0">${(A_DAY / 1000).toFixed(1)}</b>` : "") : on ? `<b style="font-family:AB;font-weight:normal;font-size:15px;color:#fff">${short(m)}</b>` : "";
      return `<div style="height:46px;border-radius:6px;background:${bg};border:${edge};${ring}position:relative;display:flex;align-items:flex-end;justify-content:center;padding-bottom:6px"><span style="position:absolute;left:5px;top:3px;font-family:SM;font-size:8.5px;color:${on ? "rgba(255,255,255,0.8)" : "#9a9a9a"}">${d}</span>${fig}</div>`;
    }).join("")}</div>`;
  const sw = (on) => `<div class="seg" style="margin:16px 0 14px"><div class="${on === 0 ? "on" : ""}">You</div><div class="${on === 1 ? "on" : ""}">Everyone</div></div>`;
  const inside = `<div style="padding:14px 20px 0">${fig3([["Yours", f(me.m), "/ 100K"], ["To go", f(TO_GO)], ["A day", f(A_DAY), `for ${LEFT} days`]], "border-top:0")}${sw(0)}${grid("me")}
    <div style="font-size:13px;line-height:19px;color:var(--gray);margin-top:12px">Thousands of meters on the days you rowed. The grey 4.1s are what each day left needs.</div>
    ${fig3([["Days rowed", "5", "of 15"], ["Best run", "3 days", "Dec 13–15"], ["Biggest day", "20,000", "Dec 14"]], "margin-top:14px")}</div>${tier("December Athlete")}${line(ROWERS[0], 1)}`;
  const dayRows = [[ROWERS[3], "20,000", "2 rows"], [ROWERS[4], "6,000", "1 row"], [ROWERS[11], "509", "1 row"]];
  const all = `<div style="padding:14px 20px 0">${fig3([["Everyone", f(ALL)], ["Rowers", "13"], ["Rows", "58"]], "border-top:0")}${sw(1)}${grid("all", 14)}</div>
    <div class="tier" style="padding-top:20px">Mon, Dec 14<span class="more">26,509 m · 3 rowers</span></div>
    ${dayRows.map(([r, m, s]) => `<div class="line${r.n === ME ? " me" : ""}"><div class="in"><span class="nm"><s>${p3(r.n)} · </s>${r.name}</span><span class="mono" style="font-size:10px">${s}</span><span class="mt tn">${m}</span></div></div>`).join("")}`;
  CARDS.push(["4", "The calendar", typeof card === "function" ? card() : card]);
  OUT.push(page({
    n: "Look 4", name: "The calendar",
    idea: "The month is its days. The card carries a small calendar: dark where you rowed, pale where you did not, outlined for the days still open. The page is the same calendar at full size, with meters in the boxes.",
    notes: note("The card", "The grid does the talking: three dark days in a row, a long pale gap before them, half the boxes still open.") + note("Time left", "The outlined boxes. On the page each one carries what it needs: 4.1 thousand a day.") + note("Progress", "Yours / 100K, to go, a day. Under the grid: days rowed, best run of days, biggest day.") + note("Everyone", "The switch refills the same grid with the whole field. Tap a day for who rowed it.") + note("Needs", "Your meters by day for the whole month. The site has them; the app reads only the last 8 days today."),
    phones: [eventsTab(card), phone({ body: inside, cap: "Inside · you" }), phone({ body: all, cap: "Inside · everyone, Dec 14 tapped", fade: false })],
  }));
}

/* ================================================================ 5 · THE PACE LINE */
{
  const cum = (r) => { let s = 0; return r.d.map((v) => (s += v)); };
  function chart(W, H, { big = false } = {}) {
    const pl = big ? 34 : 0, pr = big ? 8 : 0, pt = big ? 12 : 4, pb = big ? 22 : 2, top = big ? 110000 : 100000;
    const x = (d) => pl + (d / DAYS) * (W - pl - pr), y = (m) => H - pb - (Math.min(m, top) / top) * (H - pt - pb);
    const path = (r) => [`${x(0)},${y(0)}`, ...cum(r).slice(0, DAY - 1).map((c, i) => `${x(i + 1).toFixed(1)},${y(c).toFixed(1)}`)].join(" ");
    const grid = big ? [10000, 50000, 100000].map((m) => `<line x1="${pl}" x2="${W - pr}" y1="${y(m)}" y2="${y(m)}" stroke="${m === 100000 ? "#15171a" : "#DBDBDB"}" stroke-width="1"/><text x="${pl - 6}" y="${y(m) + 3.5}" text-anchor="end" font-family="SM" font-size="9.5" fill="#737373">${m / 1000}K</text>`).join("") + [1, 8, 15, 22, 29].map((d) => `<text x="${x(d)}" y="${H - 6}" text-anchor="middle" font-family="SM" font-size="9.5" fill="#737373">${d}</text>`).join("") : `<line x1="0" x2="${W}" y1="${y(100000)}" y2="${y(100000)}" stroke="#DBDBDB"/>`;
    const field = big ? ROWERS.filter((r) => r.n !== ME).map((r, i) => `<polyline points="${path(r)}" fill="none" stroke="${i === 0 ? "#737373" : "#cfcfcf"}" stroke-width="${i === 0 ? 1.8 : 1.2}" stroke-linejoin="round"/>`).join("") : "";
    const lead = ROWERS[0];
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block">${grid}
      <line x1="${x(0)}" y1="${y(0)}" x2="${x(DAYS)}" y2="${y(100000)}" stroke="#737373" stroke-width="1.4" stroke-dasharray="5 4"/>
      <line x1="${x(DAY - 1)}" x2="${x(DAY - 1)}" y1="${pt}" y2="${H - pb}" stroke="#15171a" stroke-width="1" opacity="${big ? 0.35 : 0.2}"/>${field}
      ${big ? `<text x="${x(DAY - 1) + 5}" y="${y(lead.m) - 5}" font-family="SB" font-size="9.5" letter-spacing="1" fill="#737373">ANTHONY</text><text x="${x(DAY - 1) + 4}" y="${pt + 8}" font-family="SM" font-size="9.5" fill="#737373">DEC 16</text>` : ""}
      <line x1="${x(DAY - 1)}" y1="${y(me.m)}" x2="${x(DAYS)}" y2="${y(pace(me))}" stroke="#0077B6" stroke-width="${big ? 2 : 1.6}" stroke-dasharray="1 5" stroke-linecap="round"/>
      <polyline points="${path(me)}" fill="none" stroke="#0077B6" stroke-width="${big ? 3 : 2.4}" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${x(DAY - 1)}" cy="${y(me.m)}" r="${big ? 5 : 4}" fill="#0077B6" stroke="#fff" stroke-width="2"/>
      ${big ? `<circle cx="${x(DAYS) - 1}" cy="${y(pace(me))}" r="3.5" fill="#fff" stroke="#0077B6" stroke-width="2"/><text x="${x(DAYS) - 2}" y="${y(pace(me)) - 10}" text-anchor="end" font-family="SB" font-size="10" letter-spacing="1" fill="#0077B6">${f(pace(me))}</text>` : ""}</svg>`;
  }
  const card = `<div class="card">${topRow()}<div class="row" style="align-items:flex-end;column-gap:14px;margin-top:6px"><div style="flex:none"><div class="ttl" style="margin-top:0">1226</div><div class="mine">${f(me.m)} / 100K</div></div><div style="flex:1;border-bottom:1px solid var(--line)">${chart(170, 62)}</div></div>
    <div class="row sb" style="margin-top:10px"><span class="mono" style="color:var(--ink)">On pace for ${f(pace(me))}</span><span class="mono">Everyone · ${f(ALL)} m</span></div></div>`;
  const inside = `<div style="padding:14px 20px 0"><div class="row sb" style="align-items:flex-end"><div><div class="eyebrow">On pace for</div><div class="big" style="font-size:48px;line-height:52px">${f(pace(me))}</div></div><div class="mono" style="text-align:right;line-height:15px;padding-bottom:8px">${f(GOAL - pace(me))} short<br>of 100K</div></div>
    <div style="margin-top:10px">${chart(350, 250, { big: true })}</div>
    <div class="row" style="column-gap:14px;margin-top:8px"><span class="mono row" style="column-gap:5px"><i style="width:14px;height:3px;background:var(--accent);display:inline-block"></i>You</span><span class="mono row" style="column-gap:5px"><i style="width:14px;border-top:2px dashed var(--gray);display:inline-block"></i>Even days to 100K</span><span class="mono row" style="column-gap:5px"><i style="width:14px;height:2px;background:#cfcfcf;display:inline-block"></i>The field</span></div>
    ${fig3([["Yours", f(me.m), "/ 100K"], ["To go", f(TO_GO)], ["A day", f(A_DAY), `for ${LEFT} days`]], "margin-top:14px")}</div>
    <div class="tier">The board<span class="more">Now · on pace for</span></div>__ROWS__`;
  const cut = `<div class="line"><div class="in" style="min-height:0;padding:7px 0 6px;border-bottom:1px solid var(--ink);border-top:1px solid var(--ink);margin-top:-1px"><span class="monob" style="flex:1">The 100K line</span><span class="mono">2 on pace to make it</span></div></div>`;
  const rows = ROWERS.map((r, i) => (i === 2 ? cut : "") + line(r, i + 1, { wash: false, extra: `<span class="mono tn" style="font-size:11px">${f(r.m)}</span>`, right: `<b style="font-family:${pace(r) >= GOAL || r.n === ME ? "SB" : "SM"};font-weight:normal;color:${r.n === ME ? "var(--accent)" : "var(--ink)"}">${f(pace(r))}</b>` })).join("");
  const scrolled = `<div class="tier" style="padding-top:14px">The board<span class="more">Now · on pace for</span></div>${rows}`;
  CARDS.push(["5", "The pace line", typeof card === "function" ? card() : card]);
  OUT.push(page({
    n: "Look 5", name: "The pace line",
    idea: "One chart. The dashed line is even days to 100K. The blue line is you. Carry your days so far to the end of the month and you get the number that matters most on Dec 16: where you land.",
    notes: note("The card", "Your line under the dashed one, and <b>On pace for 72,333</b>. One glance says behind, and by about how much.") + note("Time left", "The chart's width is the month. The hairline is today; everything right of it is still open.") + note("Progress", "On pace for, big. Then to go and a day.") + note("The board", "A second column: where each rower lands at this rate. A rule across the board at 100K. Sue is 709 short of it.") + note("Needs", "Each rower's meters by day. The stats read has them. On pace for is simple arithmetic and it jumps early in a month, so it would wait until day 5 or so."),
    phones: [eventsTab(card), phone({ body: inside.replace("__ROWS__", rows), cap: "Inside" }), phone({ body: scrolled, cap: "Inside, the board" })],
  }));
}
