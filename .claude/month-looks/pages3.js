/* The closing pages: time left side by side, every stat, the questions. */
{
  const W = 300;
  const miniCal = () => `<div style="display:grid;grid-template-columns:repeat(7,22px);gap:4px">${Array.from({ length: 2 }, () => "<i></i>").join("")}${Array.from({ length: DAYS }, (_, i) => {
    const d = i + 1, m = me.d[i] ?? 0;
    const st = d > DAY ? "border:1px solid var(--line)" : m ? `background:var(--ink);opacity:${0.5 + 0.5 * Math.min(1, m / 10000)}` : "background:var(--pale)";
    return `<i style="height:22px;border-radius:4px;${st};${d === DAY ? "box-shadow:0 0 0 2px #fff,0 0 0 3.5px var(--ink)" : ""}"></i>`;
  }).join("")}</div>`;
  const lanes = () => [0.79, 0.35, 0.18].map((t, i) => `<div style="position:relative;height:34px"><i style="position:absolute;left:0;right:0;top:17px;border-top:1px solid var(--line)"></i><i style="position:absolute;left:0;top:15px;height:4px;width:${t * W - 20}px;background:${i === 1 ? "var(--washMe)" : "var(--wash)"};border-radius:2px"></i><i style="position:absolute;left:${MONTH_AT * W}px;top:0;bottom:0;width:2px;background:var(--red)"></i><i style="position:absolute;right:0;top:6px;bottom:6px;width:2px;background:var(--ink)"></i><span style="position:absolute;left:${t * W - 28}px;top:12px">${boat(i === 1 ? "var(--accent)" : "var(--ink)", 28)}</span></div>`).join("");
  const chart = () => `<svg width="${W}" height="130" viewBox="0 0 ${W} 130"><line x1="0" y1="126" x2="${W}" y2="126" stroke="#DBDBDB"/><line x1="0" y1="8" x2="${W}" y2="8" stroke="#15171a"/><line x1="0" y1="126" x2="${W}" y2="8" stroke="#737373" stroke-width="1.4" stroke-dasharray="5 4"/><line x1="${(15 / 31) * W}" y1="8" x2="${(15 / 31) * W}" y2="126" stroke="#15171a" opacity="0.35"/>
    <polyline points="0,126 ${(1 / 31) * W},124.4 ${(2 / 31) * W},123.8 ${(12 / 31) * W},123.8 ${(13 / 31) * W},120.1 ${(14 / 31) * W},96.5 ${(15 / 31) * W},84.7" fill="none" stroke="#0077B6" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><line x1="${(15 / 31) * W}" y1="84.7" x2="${W}" y2="${126 - 0.72333 * 118}" stroke="#0077B6" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"/><circle cx="${(15 / 31) * W}" cy="84.7" r="5" fill="#0077B6" stroke="#fff" stroke-width="2"/></svg>`;
  const P = (k, t, art, d, pick = false) => `<div class="part"><div class="row sb"><span class="k">${k}</span>${pick ? '<span class="tag pick">In my pick</span>' : ""}</div><div class="t">${t}</div><div class="art">${art}</div><div class="d">${d}</div></div>`;
  OUT.push(page({
    name: "Time left, eight ways",
    idea: "The same morning, Dec 16, said eight ways. They are pulled out of the looks so you can mix: any card can carry any of these.",
    raw: `<div class="parts">
      ${P("1", "The words", `<div class="monob" style="font-size:24px;letter-spacing:0.1em;margin-top:26px">16 days left</div><div class="mono" style="font-size:12px;margin-top:14px">Then: 2 days left · Last day</div>`, "Exact, and no room needed. Says nothing about how you stand.", true)}
      ${P("2", "The squares", `<div style="margin-top:36px">${dateline("December 2026", "Day 16 of 31")}</div>`, "On the board today. Past twenty it reads as a bar more than as days.")}
      ${P("3", "The tick", `<div style="margin-top:34px"><div class="bold" style="font-size:16px">35,000 / 100K</div>${bar(0.35, { tick: MONTH_AT, label: "Dec 16", h: 8, mt: 10 })}</div>`, "Time and progress on one line: the bar is you, the tick is the month. The least ink for the most said.", true)}
      ${P("4", "The calendar", `<div style="margin-top:6px">${miniCal()}</div>`, "Which days, not only how many.", true)}
      ${P("5", "The moon", `<div style="border-radius:12px;overflow:hidden;margin-top:4px">${scene(W, 150, { id: "pt5", arc: true, moonAt: MONTH_AT, moonR: 8, glint: false })}</div>`, "The peak's own clock. Nobody reads it without the words beside it.")}
      ${P("6", "The red line", `<div style="margin-top:14px">${lanes()}</div>`, "Time as something you race. Needs other boats to mean much, so it belongs on the board.", true)}
      ${P("7", "The chart", `<div style="margin-top:2px">${chart()}</div>`, "The month is the width. Best at showing a late start, and where it ends up.")}
      ${P("8", "The clock", `<div class="big" style="font-size:44px;line-height:48px;margin-top:22px">1 d 06 h</div><div class="mono" style="font-size:12px;margin-top:10px">Until midnight Dec 31, Pacific</div>`, "Only for the last two days, when a count of days stops being fine enough.")}
    </div>`,
  }));

  const have = '<span class="tag">Have it</span>', fresh = '<span class="tag new">New read</span>', math = '<span class="tag">Arithmetic</span>';
  const ROWS = [
    ["Yours, out of 100K", "35,000 / 100K", have, "Card, and the top of the page"],
    ["Days left", "16", have, "Card, and the top of the page"],
    ["Where the month is", "Dec 16 · 51,613", math, "The tick on the card. The red marks on the board"],
    ["A day gets there", "4,063", math, "Card, and the top of the page"],
    ["On pace for", "72,333", math, "Top of the page, yours only (question 3)"],
    ["Your days", "5 rowed · a run of 3", fresh, "The calendar, under yours. The site has the days; the app reads only 8"],
    ["Everyone's meters", "294,590", have, "Card. Second on the page, still blue"],
    ["The last row", "Audrey · 3,500 m · 9 h ago", have, "Beside everyone's meters"],
    ["Rowers and rows", "13 · 58", have, "Leave to the board: it lists them"],
    ["The next rung", "15,000 to 50K", math, "Not in my pick. The tier heads already mark the rungs"],
    ["Your place", "4th of 13", have, "Off the card (Dec 14). The board shows it"],
    ["The month's bests", "Fastest 5K · Mikian · 22:17.5", have, "Foot of the page, four lines"],
    ["When we row", "8 PM · Mondays 1.44", have, "Leave out: it is on your usage page"],
    ["Last month by this day", "not read yet", fresh, "Leave out for now"],
  ];
  OUT.push(page({
    name: "What the page could carry",
    idea: "Every figure in the looks, what it reads this morning, whether the site already gives it, and where I would put it.",
    raw: `<table class="inv"><tr><th>Stat</th><th>Dec 16, as you</th><th>From</th><th>Where I would put it</th></tr>${ROWS.map(([a, b, c, d]) => `<tr><td>${a}</td><td class="ex">${b}</td><td>${c}</td><td>${d}</td></tr>`).join("")}</table>`,
  }));

  OUT.push(page({
    name: "Three questions",
    raw: `<div style="max-width:1320px">
      <div class="q"><div class="k">1 · The card</div><p>Which face for the month: the white card with its plate (10), the full scene (3), the solid blue (2), or stay plain (1)?</p><small>My pick is the plate. Any of them can carry the tick and a day gets there.</small></div>
      <div class="q"><div class="k">2 · The top of the page</div><p>You first, or everyone first? Today the page opens on everyone's 294,590. In my pick it opens on your 35,000 / 100K and everyone's sits under it.</p><small>Looks 2, 4, 5, 7 and 10 lead with you. Looks 1, 8 and 9 lead with the field.</small></div>
      <div class="q"><div class="k">3 · On pace for</div><p>Should a rower see where they land at this rate? It is the sharpest number here. It also tells 11 of today's 13 rowers they are not making 100K.</p><small>My pick shows it to you about yourself only, and keeps it off the board. Look 5 puts it beside every name.</small></div>
      <p class="lede" style="font-size:21px;line-height:30px;margin-top:26px;max-width:1320px"><b style="font-family:A7;font-weight:normal;color:var(--ink)">Still open, no answer needed yet:</b> in the dark look a coloured card turns white on black (look 2) while a plate keeps its colours. If the month's page takes the bests and the days, the stats tab is left with all-time (your note of Dec 12). Past events could become the shelf of plates from look 3 whichever card wins. On your word the pick gets built in ROW Dev behind the Developer picker; only the calendar needs something new from the site.</p></div>`,
  }));
}
