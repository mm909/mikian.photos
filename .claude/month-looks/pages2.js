/* Looks 6 to 10, then the parts, the stats and the questions. */
const BEHIND = Math.round(MONTH_AT * GOAL) - me.m; /* behind where the month is */
const boat = (c, w = 26) => `<svg width="${w}" height="${w * 10 / 26}" viewBox="0 0 26 10" style="display:block"><path d="M1 5 C1 2.2 3.5 1 7 1 H17 L25 5 L17 9 H7 C3.5 9 1 7.8 1 5Z" fill="${c}"/></svg>`;

/* ================================================================ 6 · THE COURSE */
{
  /* One lane: the water's line, the wake, the boat at its meters, the red line where the month is, the finish. */
  const lane = (m, mine, { W = 350, top = GOAL, at = MONTH_AT * GOAL, h = 16 } = {}) => {
    const x = (v) => (Math.min(v, top) / top) * W, fx = x(GOAL), bx = Math.max(26, x(m));
    return `<div style="position:relative;height:${h}px;margin-top:5px"><i style="position:absolute;left:0;right:0;top:${h / 2}px;border-top:1px solid var(--line)"></i>
      <i style="position:absolute;left:0;top:${h / 2 - 2}px;height:4px;width:${bx - 20}px;background:${mine ? "var(--washMe)" : "var(--wash)"};border-radius:2px"></i>
      ${at !== null ? `<i style="position:absolute;left:${x(at) - 1}px;top:-9px;bottom:-9px;width:2px;background:var(--red)"></i>` : ""}
      <i style="position:absolute;left:${fx - 2}px;top:-2px;bottom:-2px;width:2px;background:var(--ink)"></i>
      <span style="position:absolute;left:${bx - 26}px;top:${h / 2 - 5}px">${boat(mine ? "var(--accent)" : "var(--ink)")}</span></div>`;
  };
  const row = (r, i, o) => `<div style="padding:8px 0 9px;border-bottom:1px solid var(--line)"><div class="row" style="column-gap:8px"><span class="tn" style="width:22px;font-family:${r.n === ME ? "SB" : "SM"};font-size:12px;color:${r.n === ME ? "var(--accent)" : "var(--gray)"}">${i + 1}</span><span class="bold" style="flex:1;font-size:14.5px"><span style="font-family:${r.n === ME ? "SB" : "SM"};font-size:11.5px;color:${r.n === ME ? "var(--accent)" : "var(--gray)"}">${p3(r.n)} · </span>${r.name}</span><span class="tn" style="font-family:SM;font-size:13px">${f(r.m)}</span></div>${lane(r.m, r.n === ME, o)}</div>`;
  const cardLane = () => {
    const W = 318, x = (v) => (v / GOAL) * W;
    return `<div style="position:relative;height:40px;margin-top:10px"><i style="position:absolute;left:0;right:0;top:25px;border-top:1px solid var(--line)"></i>
      ${ROWERS.filter((r) => r.n !== ME).map((r) => `<i style="position:absolute;left:${Math.max(0, x(r.m) - 3)}px;top:20px;width:3px;height:11px;border-radius:2px;background:var(--ink);opacity:0.55"></i>`).join("")}
      <i style="position:absolute;left:${x(MONTH_AT * GOAL) - 1}px;top:10px;height:28px;width:2px;background:var(--red)"></i><em class="mono" style="position:absolute;left:${x(MONTH_AT * GOAL)}px;top:0;transform:translateX(-50%);font-style:normal;font-size:8.5px;color:var(--red)">Dec 16</em>
      <i style="position:absolute;right:0;top:12px;height:26px;width:2px;background:var(--ink)"></i><em class="mono" style="position:absolute;right:0;top:0;font-style:normal;font-size:8.5px;color:var(--ink)">100K</em>
      <span style="position:absolute;left:${x(me.m) - 30}px;top:19px">${boat("var(--accent)", 30)}</span></div>`;
  };
  const card = `<div class="card">${topRow()}<div class="ttl">1226</div><div class="mine">${f(me.m)} / 100K</div>${cardLane()}${everyone("margin-top:10px")}</div>`;
  const marks = (at, lab, fin = 350) => `<div style="position:relative;height:20px;margin-top:14px"><span class="mono" style="position:absolute;left:0;top:0;font-size:9px">0</span>${at !== null ? `<span class="mono" style="position:absolute;left:${at}px;top:0;transform:translateX(-50%);font-size:9px;color:var(--red);font-family:SB">${lab}</span>` : ""}<span class="mono" style="position:absolute;left:${fin}px;top:0;transform:translateX(-100%);font-size:9px;color:var(--ink);font-family:SB">100K</span></div>`;
  const inside = `<div style="padding:14px 20px 0">${fig3([["Yours", f(me.m), "/ 100K"], ["Behind", f(BEHIND), "the red line"], ["A day", f(A_DAY), `for ${LEFT} days`]], "border-top:0")}
    ${marks(MONTH_AT * 350, "Dec 16")}<div style="border-top:1px solid var(--ink)">${ROWERS.slice(0, 10).map((r, i) => row(r, i, {})).join("")}</div></div>`;
  const NOV = [{ n: 96, name: "Anthony", m: 238821 }, { n: 126, name: "Kitija", m: 209012 }, { n: 1, name: "Mikian", m: 180000 }, { n: 5, name: "Abraham", m: 140000 }, { n: 80, name: "Sue", m: 109559 }, { n: 125, name: "Jack", m: 43300 }, { n: 133, name: "Gage", m: 15887 }, { n: 23, name: "AmyBOOTS", m: 15401 }, { n: 66, name: "VIRI", m: 12636 }];
  const nov = `<div style="padding:16px 20px 0">${dateline("November 2026", "Final", false)}${fig3([["Yours", "180,000"], ["Everyone", "1,009,340"], ["Past 100K", "5", "of 19"]], "border-top:0;margin-top:4px")}
    ${marks(null, "", (GOAL / 250000) * 350 + 14)}<div style="border-top:1px solid var(--ink)">${NOV.map((r, i) => row(r, i, { top: 250000, at: null })).join("")}</div></div>`;
  CARDS.push(["6", "The course", typeof card === "function" ? card() : card]);
  OUT.push(page({
    n: "Look 6", name: "The course",
    idea: "The 100K is a race course and the month is a line that moves down it, a little every day. Boats ahead of the red line are ahead of the month. Yours is 16,613 meters behind it this morning.",
    notes: note("The card", "One lane: every rower a mark, your boat in blue, the red line at Dec 16, the finish at the right.") + note("Time left", "The red line. It starts at the left on the 1st and reaches the finish on the 31st.") + note("Progress", "Your boat against the line, in meters: <b>Behind the line 16,613</b>. Ahead of it, the same figure reads Ahead.") + note("The board", "The board is the course: a lane a rower. Two boats are past the line today.") + note("Once it is over", "The lanes stretch to the leader and the finish stays marked. November at the right.") + note("Needs", "Nothing new from the site."),
    phones: [eventsTab(card), phone({ body: inside, cap: "Inside" }), phone({ title: "1126", body: nov, cap: "A month that is over" })],
  }));
}

/* ================================================================ 7 · THE LADDER */
{
  const RUNGS = [[0.1, "10K"], [0.5, "50K"], [1, "100K"]];
  const rungBar = (m, { h = 8 } = {}) => `<div style="position:relative;margin-top:10px;height:${h + 18}px"><div class="bar" style="margin-top:0;height:${h}px"><i style="width:${Math.min(1, m / GOAL) * 100}%;height:${h}px"></i></div>
    ${RUNGS.map(([t, lab]) => `<b style="position:absolute;left:calc(${t * 100}% - ${t === 1 ? 2 : 1}px);top:-3px;width:2px;height:${h + 6}px;background:${m >= t * GOAL ? "#fff" : "var(--ink)"}"></b><em class="mono" style="position:absolute;left:${t * 100}%;top:${h + 6}px;transform:translateX(${t === 1 ? "-100%" : "-50%"});font-style:normal;font-size:8.5px;color:${m >= t * GOAL ? "var(--gray)" : "var(--ink)"};font-family:${m >= t * GOAL ? "SM" : "SB"}">${lab}</em>`).join("")}</div>`;
  const next = (m) => RUNGS.find(([t]) => m < t * GOAL);
  const toNext = (m) => { const n = next(m); return n ? `${f(n[0] * GOAL - m)} to ${n[1]}` : ""; };
  const card = (o = {}) => { const m = o.m ?? me.m; return `<div class="card">${topRow("December", o.r ?? `${LEFT} days left`)}<div class="ttl">1226</div><div class="mine">${f(m)} / 100K</div>${rungBar(m)}<div class="row sb" style="margin-top:10px"><span class="mono" style="color:var(--ink);font-family:SB">${toNext(m) || "The 100K Club"}</span><span class="mono">Everyone · ${o.all ?? f(ALL)} m</span></div></div>`; };
  const rung = (lab) => `<div class="row" style="margin:18px 20px 0;column-gap:8px"><span style="font-family:SB;font-size:11px;letter-spacing:0.1em;background:var(--ink);color:#fff;padding:2px 7px;border-radius:5px">${lab}</span><i style="flex:1;border-top:2px solid var(--ink)"></i></div>`;
  const band = (t, count) => `<div class="row sb" style="margin:10px 20px 2px"><span class="blk" style="font-size:16px">${t}</span><span class="mono">${count}</span></div>`;
  const ln = (r, i) => line(r, i + 1, { wash: false, extra: `<span class="mono" style="font-size:10px;color:${r.n === ME ? "var(--accent)" : "var(--gray)"};font-family:${r.n === ME ? "SB" : "SM"}">${toNext(r.m)}</span>` });
  const inside = `<div style="padding:14px 20px 0">${fig3([["Yours", f(me.m), "/ 100K"], ["Next rung", "50K", `${f(50000 - me.m)} to go`], ["A day", f(Math.ceil((50000 - me.m) / LEFT)), "gets you to 50K"]], "border-top:0")}</div>
    ${rung("100K")}${band("The 100K Club", "Nobody yet · 5 in November")}
    ${rung("50K")}${band("December Athlete", "2 rowers")}${ROWERS.slice(0, 2).map(ln).join("")}
    ${rung("10K")}${band("December Participant", "5 rowers")}${ROWERS.slice(2, 7).map((r, i) => ln(r, i + 2)).join("")}
    ${band("Warming up", "6 rowers")}`;
  const cap = (t) => `<div class="mono" style="margin:0 4px 6px;font-size:9.5px">${t}</div>`;
  const states = `<div class="pad" style="padding-top:8px">${cap("Under the first rung · Karla today")}${card({ m: 3606 })}${cap("Past 50K · Matthew today")}${card({ m: 53304 })}${cap("Past 100K · made-up, Dec 27")}${card({ m: 104200, r: "5 days left", all: "611,900" })}</div>`;
  CARDS.push(["7", "The ladder", typeof card === "function" ? card() : card]);
  OUT.push(page({
    n: "Look 7", name: "The ladder",
    idea: "Most rowers will not row 100K this month: five did in November, nobody has yet in December. The board already has three rungs. Put them on the card, so every rower has a next one that is close.",
    notes: note("The card", "The bar has three marks: 10K, 50K, 100K. Under it, the next one: <b>15,000 to 50K</b>.") + note("Time left", "Words on the card. On the page, a day is worked out to the next rung, not to 100K: 938, not 4,063.") + note("Progress", "Rungs passed turn quiet, the next one is bold.") + note("The board", "The tier heads become rungs, and each rower carries what is left to the next. Sue is 1,956 from 50K.") + note("Needs", "Nothing new from the site."),
    phones: [eventsTab(card()), phone({ body: inside, cap: "Inside" }), phone({ title: "Opt in", right: "past", body: states, cap: "The card at each rung", fade: false })],
  }));
}

/* ================================================================ 8 · THE PULSE */
{
  const LATEST = [[ROWERS[8], "3,500 m", "14:21 · 2:03.0", "9 h"], [ROWERS[11], "1,042 m", "5:01 · 2:24.4", "9 h"], [ROWERS[3], "10,000 m", "44:35 · 2:13.8", "11 h"], [ROWERS[9], "1,018 m", "4:40 · 2:17.5", "1 d"]];
  const last = (r, m, ago) => `<div class="row" style="column-gap:9px">${av(r, "sm").replace("av sm", "av").replace('class="av', 'style="width:26px;height:26px;font-size:10.5px" class="av')}<span class="bold" style="flex:1;font-size:14px">${r.name} <span style="font-family:A4;color:var(--soft)">· ${m}</span></span><span class="mono">${ago} ago</span></div>`;
  const card = `<div class="card">${topRow()}<div class="ttl">1226</div><div class="mine">${f(me.m)} / 100K</div>${bar(me.m / GOAL, { tick: MONTH_AT })}<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)">${last(ROWERS[8], "3,500 m", "9 h")}</div></div>`;
  const days = (H = 76) => { const top = Math.max(...DAYTOT); return `<div class="row" style="align-items:flex-end;gap:3px;height:${H}px;margin-top:14px">${Array.from({ length: DAYS }, (_, i) => { const m = DAYTOT[i]; return `<i style="flex:1;height:${i >= DAY ? 2 : Math.max(2, (m / top) * H)}px;background:${i === DAY - 1 ? "var(--accent)" : i >= DAY ? "var(--line)" : "var(--ink)"};border-radius:1.5px"></i>`; }).join("")}</div><div class="row sb" style="margin-top:5px"><span class="mono" style="font-size:9px">Dec 1</span><span class="mono" style="font-size:9px">Everyone, by day</span><span class="mono" style="font-size:9px">31</span></div>`; };
  const feedRow = ([r, m, s, ago]) => `<div class="row" style="padding:10px 20px;border-bottom:1px solid var(--line);column-gap:11px;margin:0">${av(r)}<div style="flex:1"><div class="bold" style="font-size:15px">${r.name} <span style="font-family:A4;color:var(--soft)">· ${m}</span></div><div class="mono" style="margin-top:2px">${s}</div></div><span class="mono">${ago}</span></div>`;
  const inside = `<div style="padding:16px 20px 0"><div class="row sb"><span class="eyebrow">Today · Wed, Dec 16</span><span class="eyebrow" style="color:var(--ink)">${LEFT} days left</span></div>
    <div class="row" style="align-items:baseline;column-gap:10px;margin-top:4px"><span class="big" style="font-size:52px;line-height:56px">3,500</span><span class="mono" style="font-size:11px">m · 1 rower so far</span></div>${days()}</div>
    ${tier("Latest")}${LATEST.map(feedRow).join("")}${tier("This week", "Dec 15–21")}<div style="padding:0 20px">${fig3([["Meters", "15,560"], ["Rowers", "4"], ["Last week", "122,610"]], "border-top:0")}</div>`;
  const wk = (r, m) => `<div class="line${r.n === ME ? " me" : ""}"><div class="in"><span class="nm"><s>${p3(r.n)} · </s>${r.name}</span><span class="mt tn">${m}</span></div></div>`;
  const R = (n) => ROWERS.find((r) => r.n === n);
  const scrolled = `${tier("This week", "Dec 15–21 · 15,560 m").replace('padding: 26px', "").replace('class="tier"', 'class="tier" style="padding-top:14px"')}${wk(R(1), "10,000")}${wk(R(143), "3,500")}${wk(R(16), "1,042")}${wk(R(42), "1,018")}
    ${tier("Last week", "Dec 8–14 · 122,610 m")}${wk(R(96), "41,684")}${wk(R(131), "26,509")}${wk(R(1), "23,138")}${wk(R(80), "11,676")}${wk(R(133), "10,500")}
    <div style="padding:0 20px">${bigTotal(52)}</div>`;
  CARDS.push(["8", "The pulse", typeof card === "function" ? card() : card]);
  OUT.push(page({
    n: "Look 8", name: "The pulse",
    idea: "The month is other people rowing. The card ends with the last rower to log: who, how far, how long ago. The page opens on today, not on the standings, so it has something new on every visit.",
    notes: note("The card", "Your line and the tick as in look 1, then <b>Audrey · 3,500 m · 9 h ago</b>. It changes many times a day.") + note("Time left", "Words on the card. On the page, a bar a day: 16 drawn, today's in blue, 15 still flat.") + note("Progress", "Yours on the card. The page is about the field: today, the latest rows, this week against last.") + note("The board", "Still there, under the weeks.") + note("Catch", "The feed tab already lists rows. This is the same list, kept to the month and to four lines.") + note("Needs", "Nothing new: the feed and the stats reads."),
    phones: [eventsTab(card), phone({ body: inside, cap: "Inside" }), phone({ body: scrolled, cap: "Inside, lower" })],
  }));
}

/* ================================================================ 9 · THE BOX SCORE */
{
  const cell = (k, v) => `<div style="flex:1"><span class="mono">${k}</span><div class="big" style="font-size:19px;line-height:22px;margin-top:3px">${v}</div></div>`;
  const card = `<div class="card">${`<span class="mono">December</span>`}<div class="ttl">1226</div><div class="row" style="margin-top:12px;column-gap:10px">${cell("Yours", f(me.m))}${cell("Everyone", f(ALL))}<div style="flex:none;width:78px"><span class="mono">Days left</span><div class="big" style="font-size:19px;line-height:22px;margin-top:3px">${LEFT}</div></div></div>${bar(me.m / GOAL, { tick: MONTH_AT, mt: 12 })}</div>`;
  const ROWS = [["Meters", f(me.m), f(ALL)], ["Rows", "9", "58"], ["Days rowed", "5", "15"], ["Average row", "3,889", "5,079"], ["Average pace", "2:16", "2:31"], ["Time rowed", "2 h 39 m", "24 h 45 m"], ["Longest row", "10,000", "15,572"], ["Biggest day", "20,000", "44,198"], ["Fastest 5K", "22:17.5", "22:17.5"]];
  const tr = ([k, a, b], i) => `<div class="row" style="padding:10px 0 9px;border-bottom:1px solid var(--line)"><span class="bold" style="flex:1;font-size:14.5px">${k}</span><span class="tn" style="width:92px;text-align:right;font-family:SB;font-size:13px;color:var(--accent)">${a}</span><span class="tn" style="width:98px;text-align:right;font-family:SM;font-size:13px">${b}</span></div>`;
  const inside = `<div style="padding:16px 20px 0">${dateline("December 2026", `Day ${DAY} of ${DAYS}`)}
    <div class="row" style="margin-top:18px;padding-bottom:7px;border-bottom:1px solid var(--ink)"><span style="flex:1"></span><span class="monob acc" style="width:92px;text-align:right;color:var(--accent)">You</span><span class="monob" style="width:98px;text-align:right">Everyone</span></div>${ROWS.map(tr).join("")}</div>
    ${tier("The month's bests")}__BESTS__`;
  const best = (k, r, v) => `<div class="line${r.n === ME ? " me" : ""}"><div class="in"><span class="mono" style="width:104px;font-size:10px">${k}</span><span class="nm"><s>${p3(r.n)} · </s>${r.name}</span><span class="mt tn">${v}</span></div></div>`;
  const R = (n) => ROWERS.find((r) => r.n === n);
  const HOURS = [0, 1, 0, 0, 0, 2, 1, 5, 5, 0, 0, 2, 1, 1, 7, 0, 9, 1, 4, 5, 10, 0, 2, 2];
  const WD = [["M", 1.44], ["T", 1.19], ["W", 1.19], ["T", 0.85], ["F", 0.85], ["S", 0.74], ["S", 0.74]];
  const MONTHS4 = [["0926", 7160660], ["1026", 172218], ["1126", 1009340], ["1226", ALL]];
  const bests = `${best("Most meters", R(96), "79,354")}${best("Fastest 5K", R(1), "22:17.5")}${best("Fastest 10K", R(1), "44:35.0")}${best("Longest row", R(141), "15,572")}${best("Biggest day", R(1), "20,000")}${best("Most rows", R(80), "11")}`;
  const scrolled = `${tier("When we row", "Busiest · 8 PM").replace('class="tier"', 'class="tier" style="padding-top:14px"')}<div style="padding:14px 20px 0"><div class="row" style="align-items:flex-end;gap:3px;height:54px">${HOURS.map((c) => `<i style="flex:1;height:${Math.max(2, c * 5.4)}px;background:${c === 10 ? "var(--accent)" : c ? "var(--ink)" : "var(--line)"};border-radius:1.5px"></i>`).join("")}</div><div class="row sb" style="margin-top:5px">${["12 AM", "6 AM", "Noon", "6 PM", "11 PM"].map((t) => `<span class="mono" style="font-size:9px">${t}</span>`).join("")}</div>
    <div class="row" style="gap:5px;margin-top:16px">${WD.map(([d, v]) => `<div style="flex:1;border-radius:6px;padding:6px 0 7px;text-align:center;background:rgba(21,23,26,${(0.06 + 0.5 * (v - 0.7)).toFixed(2)})"><div class="mono" style="font-size:9px;color:var(--soft)">${d}</div><div class="tn" style="font-family:SB;font-size:11.5px;margin-top:2px">${v.toFixed(2)}</div></div>`).join("")}</div><div class="mono" style="font-size:9px;margin-top:7px">Rows by weekday against an average day · 8 weeks</div></div>
    ${tier("The field")}<div style="padding:0 20px">${fig3([["Rowers", "13", "19 in November"], ["Median row", "4,422"], ["Median pace", "2:24.7"]], "border-top:0")}</div>
    ${tier("The months")}<div style="padding:6px 20px 0">${MONTHS4.map(([k, m]) => `<div class="row" style="padding:9px 0;border-bottom:1px solid var(--line);column-gap:10px"><span class="blk" style="width:50px;font-size:14px">${k}</span><div style="flex:1"><i style="display:block;height:8px;border-radius:2px;width:${Math.max(1.5, (m / 7160660) * 100)}%;background:${k === "1226" ? "var(--accent)" : "var(--ink)"}"></i></div><span class="tn" style="font-family:SM;font-size:12.5px">${f(m)}</span></div>`).join("")}</div>`;
  CARDS.push(["9", "The box score", typeof card === "function" ? card() : card]);
  OUT.push(page({
    n: "Look 9", name: "The box score",
    idea: "No picture at all. The month is a sheet of numbers, as a box score is: yours in one column, everyone's in the next. This look is mostly here to answer what stats there are. Every figure below is one the site can already give.",
    notes: note("The card", "Three figures: yours, everyone's, days left. The bar and its tick under them.") + note("Time left", "A number, twice: on the card and in the dateline.") + note("Progress", "Nine lines, you against the field.") + note("Lower", "The month's bests with who holds each. When we row, by hour and by weekday. The four months side by side.") + note("Catch", "It is the stats tab. If this is the month's page, the stats tab keeps all-time only (your note of Dec 12).") + note("Needs", "Nothing new. My average pace and time rowed here are arithmetic, not read."),
    phones: [eventsTab(card), phone({ body: inside.replace("__BESTS__", bests), cap: "Inside" }), phone({ body: scrolled, cap: "Inside, lower" })],
  }));
}

/* ================================================================ 10 · MY PICK */
{
  const OFF = 2;
  const short = (m) => (m >= 10000 ? String(Math.round(m / 1000)) : m >= 1000 ? String(Math.round(m / 100) / 10) : m > 0 ? "<1" : "");
  const plate = (size, made) => `<div style="width:${size}px;height:${size}px;border-radius:${size * 0.22}px;overflow:hidden;flex:none;${made ? "box-shadow:0 0 0 3px #C9A227" : ""}">${scene(size, size, { id: "pk" + size, glint: size > 70 })}</div>`;
  const card = `<div class="card"><div class="row" style="align-items:flex-start;column-gap:14px"><div style="flex:1">${`<span class="mono">December</span>`}<div class="ttl">1226</div><div class="mine" style="margin-top:12px">${f(me.m)} / 100K</div></div>${plate(78)}</div>
    ${bar(me.m / GOAL, { tick: MONTH_AT, mt: 10 })}<div class="row sb" style="margin-top:12px"><span class="mono" style="color:var(--ink)">${LEFT} days left · ${f(A_DAY)} a day</span></div>${everyone("margin-top:6px")}</div>`;
  const strip = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin-top:14px">${Array.from({ length: OFF }, () => "<i></i>").join("")}${Array.from({ length: DAYS }, (_, i) => {
    const d = i + 1, m = me.d[i] ?? 0, future = d > DAY, on = m > 0 && !future;
    return `<div style="height:26px;border-radius:5px;background:${future ? "transparent" : on ? `rgba(21,23,26,${(0.5 + 0.5 * Math.min(1, m / 10000)).toFixed(2)})` : "var(--pale)"};border:${future ? "1px dashed #c4c4c4" : "0"};${d === DAY ? "box-shadow:0 0 0 2px #fff,0 0 0 3.5px var(--ink);" : ""}display:flex;align-items:center;justify-content:center;font-family:AB;font-size:11.5px;color:#fff">${on ? short(m) : ""}</div>`;
  }).join("")}</div>`;
  const inside = `<div style="padding:16px 20px 0">${dateline("December 2026", `Day ${DAY} of ${DAYS}`, false)}
    <div class="row sb" style="align-items:flex-end;margin-top:14px"><div><div class="eyebrow">Yours</div><div class="big" style="font-size:40px;line-height:44px;margin-top:2px">${f(me.m)} <span style="font-size:20px;color:var(--gray)">/ 100K</span></div></div>${plate(54)}</div>
    ${bar(me.m / GOAL, { tick: MONTH_AT, h: 8, mt: 10 })}${fig3([["To go", f(TO_GO)], ["A day", f(A_DAY), `for ${LEFT} days`], ["On pace for", f(pace(me))]], "margin-top:16px")}${strip}
    <div class="row sb" style="margin-top:16px;padding:12px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)"><div><span class="mono">Everyone</span><div class="big acc" style="font-size:24px;line-height:28px">${f(ALL)}</div></div><div style="text-align:right"><span class="mono">Latest · 9 h ago</span><div class="bold" style="font-size:14.5px;margin-top:4px">Audrey <span style="font-family:A4;color:var(--soft)">· 3,500 m</span></div></div></div></div>
    <div class="tier" style="padding-top:18px">December Athlete__LAB__</div>__GROUP__`;
  /* The board as it is, and down it a red line where the month is. */
  const group = (rows, from) => rows.map((r, i) => `<div style="position:relative">${line(r, from + i)}<i style="position:absolute;left:${(390 - FIGS) * MONTH_AT - 1}px;top:-5px;height:9px;width:2px;background:var(--red)"></i><i style="position:absolute;left:${(390 - FIGS) * MONTH_AT - 1}px;bottom:-4px;height:9px;width:2px;background:var(--red)"></i></div>`).join("");
  const redLab = `<span class="more" style="color:var(--red);font-family:SB">▏Dec 16</span>`;
  const best = (k, r, v) => `<div class="line${r.n === ME ? " me" : ""}"><div class="in"><span class="mono" style="width:104px;font-size:10px">${k}</span><span class="nm"><s>${p3(r.n)} · </s>${r.name}</span><span class="mt tn">${v}</span></div></div>`;
  const R = (n) => ROWERS.find((r) => r.n === n);
  const scrolled = `<div class="tier" style="padding-top:14px">December Athlete${redLab}</div>${group(ROWERS.slice(0, 2), 1)}${tier("December Participant")}${group(ROWERS.slice(2, 7), 3)}${tier("Warming up")}${warming()}
    ${tier("The month's bests").replace('class="tier"', 'class="tier" style="padding-top:12px"')}${best("Fastest 5K", R(1), "22:17.5")}${best("Longest row", R(141), "15,572")}${best("Biggest day", R(1), "20,000")}${best("Most rows", R(80), "11")}`;
  CARDS.push(["10", "My pick", typeof card === "function" ? card() : card]);
  OUT.push(page({
    n: "Look 10", name: "My pick",
    idea: "A white card with the month's plate on it, your bar with the tick, and what a day needs. Inside, in this order: you, the days, everyone and the last rower, the board with the month marked down it, the bests at the foot.",
    notes: note("Why the plate", "It gives every month its own face without a new colour rule, and it is the thing you earn. Gold edge once you pass 100K.") + note("Why a day", "It is the one figure a rower can act on this morning. 4,063 is a 20-minute row.") + note("You first", "Today the page opens on everyone's total. Here yours leads and everyone's sits under it, still blue.") + note("The red marks", "The board as it is, plus a red mark down it where the month is. A bar that stops short of it is behind the month.") + note("Left out", "Your place on the card (your word, Dec 14). When we row (that is the usage page). On pace for on the board: see question 3."),
    phones: [eventsTab(card), phone({ body: inside.replace("__LAB__", redLab).replace("__GROUP__", group(ROWERS.slice(0, 2), 1)), cap: "Inside" }), phone({ body: scrolled, cap: "Inside, lower" })],
  }));
}
