/* THE ROOM'S TV, SIX LOOKS (owner, 2026-12-14: "I liked the initial pass we had at the TV screen on
 * last race day. So let's start with that mock-up first, and then let's adjust it to our current
 * style ... The first look should be the same look that we had last time. And then give me 5
 * different takes on what that TV room screen should look like ... Focus on one view for the TV
 * screen in the main room [not one that flips between views]"). ?look=1..6 on /raceday2/live (Wall.tsx
 * hands the race here); no look, the board as it was. Each is ONE view, read from across the room:
 * nothing smaller than about 2.4% of the screen's height, the leader and the clock far bigger.
 *
 *   1 TOWER    race day 1's timing tower (erg/RaceBoardTv.tsx look B, 2026-09-22) in today's black
 *              and white: place, name, metres, the pace, and the expected finish as the big number,
 *              the leader's row lit.
 *   2 WATER    ten lanes the width of the screen, each boat carrying its rower's name.
 *   3 LEADER   the leader as the picture; the rest of the field down the right.
 *   4 GAPS     the pack, close up: each boat set behind the leader by its seconds.
 *   5 GRID     one tile an erg, as the room stands: metres big, the pace, a bar.
 *   6 COURSE   the whole 5,000 m as one line, every boat a mark on it, the standings under it.
 *
 * No address, handle or link on any of them (CLAUDE.md, the stickers rule). */
"use client";

export type LookBoat = { k: string; name: string; room: boolean; early?: boolean; x: number; t: number; pace: number; spm: number; ended: boolean };
export type LookProps = { look: number; boats: LookBoat[]; meters: number; title: string; eyebrow: string; toGun: number; raceS: number; room: number; remote: number; hasSnap: boolean };

export const LOOKS = [1, 2, 3, 4, 5, 6];
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};
const tenth = (s: number) => {
  const v = Math.max(0, Math.round(s * 10) / 10);
  const m = Math.floor(v / 60);
  return `${m}:${(v - m * 60).toFixed(1).padStart(4, "0")}`;
};
const km = (m: number) => Math.round(m).toLocaleString("en-US");

const css = `
.tvl{position:fixed;inset:0;background:#000;color:#f5f5f5;font-family:var(--row-archivo),sans-serif;overflow:hidden;display:flex;flex-direction:column;padding:3.4vh 3vw}
.tvl *{box-sizing:border-box;min-width:0}
.tvl .mono{font-family:var(--row-mono),monospace;text-transform:uppercase;letter-spacing:.16em}
.tvl .blk{font-family:var(--row-archivo-black),sans-serif;font-variant-numeric:tabular-nums}
.tvl .room{color:#2b9ad6}
.tvl-head{display:flex;align-items:flex-end;justify-content:space-between;gap:2vw;padding-bottom:1.8vh;border-bottom:.4vh solid #f5f5f5}
.tvl-eye{font-size:2.2vh;color:#8c8c8c}
.tvl-h{font-size:6.4vh;line-height:1;text-transform:uppercase;margin-top:.8vh;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tvl-clock{font-size:11vh;line-height:.9;text-align:right}
.tvl-n{font-size:2vh;text-align:right;margin-top:.8vh;color:#8c8c8c}
.tvl-n b{color:#2b9ad6;font-weight:400}
.tvl-empty{margin:auto;text-align:center}
.tvl-empty .blk{font-size:16vh;line-height:1}
.tvl-empty .mono{font-size:2.6vh;color:#8c8c8c;margin-top:2vh}

/* 1 TOWER */
.t1{flex:1;display:flex;flex-direction:column;margin-top:1.4vh;min-height:0}
.t1 .hd{display:grid;grid-template-columns:7vw minmax(0,1fr) 12vw 11vw 21vw 12vw;gap:0 1.6vw;font-size:1.8vh;color:#8c8c8c;padding:.6vh 1vw}
.t1 .hd span:nth-child(n+3){text-align:right}
.t1 .r{flex:1;display:grid;grid-template-columns:7vw minmax(0,1fr) 12vw 11vw 21vw 12vw;gap:0 1.6vw;align-items:center;border-bottom:1px solid #262626;padding:0 1vw;max-height:9.4vh}
.t1 .r.lead{background:#f5f5f5;color:#000;border-bottom-color:#f5f5f5}
.t1 .r.lead .dim{color:rgba(0,0,0,.55)}
.t1 .p{font-size:6.4vh;line-height:1}
.t1 .nm{font-size:4.6vh;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t1 .nm i{font-style:normal;font-size:1.8vh;margin-left:1vw;vertical-align:middle}
.t1 .v{font-size:3.6vh;text-align:right;line-height:1}
.t1 .big{font-size:6.4vh;text-align:right;line-height:1}
.t1 .dim{color:#8c8c8c}
.t1 .r.done .big{color:#f5f5f5}
.t1 .r.lead.done .big{color:#000}

/* 2 WATER */
.t2{flex:1;display:flex;flex-direction:column;margin-top:1vh;min-height:0;position:relative}
.t2 .marks{position:relative;height:3.6vh;margin-left:2vw;margin-right:2vw}
.t2 .marks span{position:absolute;transform:translateX(-50%);font-size:1.8vh;color:#5c5c5c;bottom:0}
.t2 .lane{flex:1;position:relative;border-bottom:1px solid #1c1c1c;margin:0 2vw}
.t2 .lane:before{content:"";position:absolute;left:0;right:0;top:50%;border-top:1px dashed #262626}
.t2 .fin{position:absolute;top:3.6vh;bottom:0;right:2vw;width:.5vw;background:repeating-linear-gradient(#f5f5f5 0 1.2vh,#000 1.2vh 2.4vh)}
.t2 .boat{position:absolute;top:50%;transform:translate(-100%,-50%);display:flex;align-items:center;gap:1vw;transition:left .9s linear;white-space:nowrap}
.t2 .hull{width:7vw;height:3.4vh;border-radius:.4vh 2.6vh 2.6vh .4vh;background:#f5f5f5;order:2}
.t2 .hull.room{background:#2b9ad6}
.t2 .who{font-size:4vh;line-height:1;text-align:right}
.t2 .who b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;color:#8c8c8c;margin-right:.8vw}
.t2 .who em{display:block;font-style:normal;font-size:2.2vh;color:#8c8c8c;margin-top:.4vh}
.t2 .done .hull{opacity:.5}

/* 3 LEADER */
.t3{flex:1;display:grid;grid-template-columns:58fr 42fr;gap:3vw;margin-top:3vh;min-height:0}
.t3 .hero{display:flex;flex-direction:column;justify-content:space-between;min-height:0}
.t3 .pos{font-size:3vh;color:#8c8c8c}
.t3 .who{font-size:15vh;line-height:.9;text-transform:uppercase;margin-top:1vh;word-break:break-word}
.t3 .chase{font-size:6vh;line-height:1;color:#8c8c8c;margin-top:3vh}
.t3 .kv{display:grid;grid-template-columns:repeat(3,1fr);gap:2vw;border-top:1px solid #262626;padding-top:2vh}
.t3 .kv span{display:block;font-size:2vh;color:#8c8c8c}
.t3 .kv b{display:block;font-size:8vh;line-height:1;font-weight:400;margin-top:1vh}
.t3 .bar{height:2vh;background:#1a1a1a;margin-top:3vh;position:relative}
.t3 .bar i{position:absolute;left:0;top:0;bottom:0;background:#f5f5f5}
.t3 ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;min-height:0}
.t3 li{flex:1;display:grid;grid-template-columns:5vw minmax(0,1fr) auto;align-items:center;border-bottom:1px solid #262626;max-height:9.6vh}
.t3 li .p{font-size:4vh;color:#8c8c8c}
.t3 li .nm{font-size:4.2vh;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t3 li .g{font-size:4.2vh;text-align:right}

/* 4 GAPS */
.t4{flex:1;display:flex;flex-direction:column;margin-top:2vh;min-height:0}
.t4 .scale{display:flex;justify-content:space-between;font-size:1.8vh;color:#5c5c5c;margin-left:24vw;padding-bottom:.8vh;border-bottom:1px solid #262626}
.t4 .r{flex:1;display:grid;grid-template-columns:4vw 20vw minmax(0,1fr);align-items:center;max-height:9vh;border-bottom:1px solid #141414}
.t4 .p{font-size:4vh;color:#8c8c8c}
.t4 .nm{font-size:4vh;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t4 .trk{position:relative;height:100%}
.t4 .seg{position:absolute;top:28%;bottom:28%;right:0;background:#262626}
.t4 .dot{position:absolute;top:50%;width:2.4vh;height:2.4vh;border-radius:50%;background:#f5f5f5;transform:translate(-50%,-50%);transition:left .9s linear}
.t4 .dot.room{background:#2b9ad6}
.t4 .gap{position:absolute;top:50%;transform:translate(-100%,-50%);padding-right:2vw;font-size:4.6vh;white-space:nowrap;transition:left .9s linear}
.t4 .lead .gap{color:#f5f5f5}

/* 5 GRID */
.t5{flex:1;display:grid;grid-template-columns:repeat(5,1fr);grid-template-rows:repeat(2,1fr);gap:1.4vw;margin-top:2.4vh;min-height:0}
.t5 .tile{border:1px solid #262626;border-radius:1.4vh;padding:2vh 1.4vw;display:flex;flex-direction:column;position:relative;overflow:hidden}
.t5 .tile.lead{background:#f5f5f5;color:#000;border-color:#f5f5f5}
.t5 .tile.lead .dim{color:rgba(0,0,0,.55)}
.t5 .top{display:flex;justify-content:space-between;align-items:baseline}
.t5 .p{font-size:7vh;line-height:1}
.t5 .nm{font-size:3.6vh;line-height:1.05;margin-top:1vh;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t5 .m{font-size:6.6vh;line-height:1;margin-top:auto}
.t5 .u{font-size:1.8vh}
.t5 .pc{font-size:2.6vh;margin-top:1vh}
.t5 .dim{color:#8c8c8c}
.t5 .fill{position:absolute;left:0;bottom:0;height:1vh;background:#f5f5f5}
.t5 .tile.lead .fill{background:#000}
.t5 .fill.room{background:#2b9ad6}

/* 6 COURSE */
.t6{flex:1;display:flex;flex-direction:column;min-height:0}
.t6 .course{position:relative;height:50vh;margin:2vh 2vw 0}
.t6 .line{position:absolute;left:0;right:0;top:50%;height:.6vh;background:#262626;margin-top:-.3vh}
.t6 .done{position:absolute;left:0;top:50%;height:.6vh;background:#f5f5f5;margin-top:-.3vh}
.t6 .km{position:absolute;top:50%;width:.3vw;height:3vh;margin-top:-1.5vh;background:#5c5c5c}
.t6 .kml{position:absolute;top:calc(50% + 2.4vh);transform:translateX(-50%);font-size:1.8vh;color:#5c5c5c}
.t6 .mk{position:absolute;top:50%;width:2.2vh;height:2.2vh;margin:-1.1vh 0 0 -1.1vh;border-radius:50%;background:#f5f5f5;transition:left .9s linear}
.t6 .mk.room{background:#2b9ad6}
.t6 .tag{position:absolute;transform:translateX(-50%);white-space:nowrap;font-size:3.4vh;line-height:1;transition:left .9s linear;text-align:center}
.t6 .tag b{font-family:var(--row-archivo-black),sans-serif;font-weight:400}
.t6 .tag:after{content:"";position:absolute;left:50%;width:1px;background:#5c5c5c}
.t6 .tag.up{bottom:calc(50% + 1.8vh)}
.t6 .tag.dn{top:calc(50% + 1.8vh)}
.t6 .tbl{display:grid;grid-template-columns:repeat(5,1fr);grid-auto-rows:1fr;gap:0 2vw;flex:1;margin-top:2vh;border-top:1px solid #262626;padding-top:1vh}
.t6 .c{display:flex;align-items:baseline;gap:.8vw;font-size:3vh;border-bottom:1px solid #141414;padding:.6vh 0}
.t6 .c .p{color:#8c8c8c;width:2.2vw}
.t6 .c .nm{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t6 .c .g{color:#8c8c8c;font-family:var(--row-archivo-black),sans-serif}
`;

export function TvLook(p: LookProps) {
  const { boats, meters, raceS, toGun } = p;
  const lead = boats[0];
  /* Where a boat finishes at its pace now; its time once in. */
  const proj = (b: LookBoat): number | null => (b.ended ? b.t : b.pace > 0 && b.x > 0 ? raceS + (meters - b.x) / (500 / b.pace) : null);
  /* Seconds behind the leader, at the leader's speed. */
  const behind = (b: LookBoat): number => {
    if (!lead || b === lead) return 0;
    if (lead.ended && b.ended) return b.t - lead.t;
    const pb = proj(b);
    if (lead.ended && pb !== null) return pb - lead.t;
    return (lead.x - b.x) / (lead.pace > 0 ? 500 / lead.pace : 4);
  };
  const plus = (s: number) => (s < 60 ? `+${Math.max(0, s).toFixed(1)}` : `+${whole(s)}`);
  const gapWord = (b: LookBoat) => (b === lead ? (b.ended ? "WINS" : b.x > 0 ? "LEADS" : "") : b.x <= 0 && !b.ended ? "" : plus(behind(b)));
  const pre = toGun > 0;
  const top = boats.slice(0, 10);
  const head = (
    <div className="tvl-head">
      <div style={{ minWidth: 0 }}>
        <div className="tvl-eye mono">{p.eyebrow}</div>
        <div className="tvl-h blk">{p.title}</div>
      </div>
      <div>
        <div className="tvl-eye mono" style={{ textAlign: "right" }}>{!p.hasSnap ? "" : pre ? "Gun in" : "Race clock"}</div>
        <div className="tvl-clock blk">{!p.hasSnap ? "—" : pre ? whole(toGun) : whole(raceS)}</div>
        <div className="tvl-n mono">
          <b>{p.room} in the room</b> · {p.remote} from anywhere
        </div>
      </div>
    </div>
  );
  let body: JSX.Element;
  if (!boats.length) {
    body = (
      <div className="tvl-empty">
        <div className="blk">{pre ? whole(toGun) : "—"}</div>
        <div className="mono">{pre ? "The boats come onto the water as their rowers connect" : "No one on the water"}</div>
      </div>
    );
  } else if (p.look === 1) {
    /* Race day 1's order: the expected finish, to the second (erg/RaceBoard.tsx laneRows); home
       first, by their times. */
    const byFinish = [...boats].sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : (proj(a) ?? 1e9) - (proj(b) ?? 1e9) || b.x - a.x)).slice(0, 10);
    const first = byFinish[0];
    const gap1 = (b: LookBoat) => {
      if (b === first) return b.ended ? "WINS" : b.x > 0 ? "FIRST" : "";
      const fa = proj(first);
      const fb = proj(b);
      return fa !== null && fb !== null ? plus(fb - fa) : "";
    };
    body = (
      <div className="t1">
        <div className="hd mono">
          <span>Pos</span>
          <span>Rower</span>
          <span>Metres</span>
          <span>/500 m</span>
          <span>{lead?.ended ? "Time" : "Finish on"}</span>
          <span>Gap</span>
        </div>
        {byFinish.map((b, i) => {
          const f = proj(b);
          return (
            <div className={`r${i === 0 && b.x > 0 ? " lead" : ""}${b.ended ? " done" : ""}`} key={b.k}>
              <span className="p blk">{i + 1}</span>
              <span className="nm blk">
                {b.name}
                {b.room ? <i className="mono room">Room</i> : null}
              </span>
              <span className="v blk">{km(b.x)}</span>
              <span className="v blk dim">{b.ended ? "—" : b.pace > 0 ? whole(b.pace) : "—"}</span>
              <span className="big blk">{f !== null ? (b.ended ? tenth(f) : whole(f)) : "—"}</span>
              <span className="v blk dim">{gap1(b)}</span>
            </div>
          );
        })}
      </div>
    );
  } else if (p.look === 2) {
    const ks = [1000, 2000, 3000, 4000].filter((k) => k < meters);
    body = (
      <div className="t2">
        <div className="marks mono">
          {ks.map((k) => (
            <span key={k} style={{ left: `${(k / meters) * 100}%` }}>{`${k / 1000}K`}</span>
          ))}
        </div>
        {top.map((b, i) => {
          const f = Math.max(0, Math.min(1, b.x / meters));
          return (
            <div className={`lane${b.ended ? " done" : ""}`} key={b.k}>
              <div className="boat" style={{ left: `calc(${f * 100}% + ${(1 - f) * 0}vw)`, ...(f < 0.32 ? { transform: "translate(-7vw,-50%)", flexDirection: "row-reverse" } : {}) }}>
                <span className="who blk" style={f < 0.32 ? { textAlign: "left" } : undefined}>
                  <b>{i + 1}</b>
                  {b.name}
                  <em className="mono">{b.ended ? tenth(b.t) : b === lead ? "Leads" : gapWord(b)}</em>
                </span>
                <span className={`hull${b.room ? " room" : ""}`} style={f < 0.32 ? { order: 0 } : undefined} />
              </div>
            </div>
          );
        })}
        <div className="fin" />
      </div>
    );
  } else if (p.look === 3) {
    const f = lead ? proj(lead) : null;
    body = (
      <div className="t3">
        <div className="hero">
          <div>
            <div className="pos mono">{pre ? "Gun in" : lead?.ended ? "Wins" : "Leads"}{!pre && lead?.room ? <span className="room"> · in the room</span> : null}</div>
            <div className="who blk">{pre ? whole(toGun) : lead?.name ?? ""}</div>
            {boats[1] && !pre ? <div className="chase blk">{`${boats[1].name} ${boats[1].ended ? tenth(boats[1].t) : gapWord(boats[1])}`}</div> : null}
          </div>
          <div>
            <div className="kv">
              <div>
                <span className="mono">Metres</span>
                <b className="blk">{km(lead?.x ?? 0)}</b>
              </div>
              <div>
                <span className="mono">/500 m</span>
                <b className="blk">{lead && !lead.ended && lead.pace > 0 ? whole(lead.pace) : "—"}</b>
              </div>
              <div>
                <span className="mono">{lead?.ended ? "Time" : "Finish on"}</span>
                <b className="blk">{f !== null ? (lead?.ended ? tenth(f) : whole(f)) : "—"}</b>
              </div>
            </div>
            <div className="bar">
              <i style={{ width: `${Math.min(100, ((lead?.x ?? 0) / meters) * 100)}%` }} />
            </div>
          </div>
        </div>
        <ol>
          {boats.slice(pre ? 0 : 1, 10).map((b, i) => (
            <li key={b.k}>
              <span className="p blk">{i + (pre ? 1 : 2)}</span>
              <span className="nm blk">{b.name}</span>
              <span className="g blk">{b.ended ? tenth(b.t) : gapWord(b)}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  } else if (p.look === 4) {
    /* The scale: the last of the ten's seconds behind, rounded up to the next 5. */
    const gaps = top.map((b) => behind(b));
    const span = Math.max(5, Math.ceil(Math.max(...gaps, 0) / 5) * 5);
    const ticks = [span, (span * 3) / 4, span / 2, span / 4, 0];
    body = (
      <div className="t4">
        <div className="scale mono">
          {ticks.map((t) => (
            <span key={t}>{t === 0 ? "Leader" : `${Math.round(t)} s`}</span>
          ))}
        </div>
        {top.map((b, i) => {
          const at = 100 - (Math.min(span, gaps[i]) / span) * 100;
          return (
            <div className={`r${i === 0 ? " lead" : ""}`} key={b.k}>
              <span className="p blk">{i + 1}</span>
              <span className="nm blk">{b.name}</span>
              <span className="trk">
                <span className="seg" style={{ left: `${at}%` }} />
                <span className={`gap blk${i === 0 ? "" : " dim"}`} style={{ left: `${at}%`, color: i === 0 ? "#f5f5f5" : "#8c8c8c" }}>{b.ended && i === 0 ? tenth(b.t) : i === 0 ? (b.x > 0 ? `${km(b.x)} m` : "") : b.x > 0 || b.ended ? plus(gaps[i]) : ""}</span>
                <span className={`dot${b.room ? " room" : ""}`} style={{ left: `${at}%` }} />
              </span>
            </div>
          );
        })}
      </div>
    );
  } else if (p.look === 5) {
    body = (
      <div className="t5">
        {top.map((b, i) => (
          <div className={`tile${i === 0 && b.x > 0 ? " lead" : ""}`} key={b.k}>
            <div className="top">
              <span className="p blk">{i + 1}</span>
              <span className={`mono ${b.room ? "room" : "dim"}`} style={{ fontSize: "1.8vh" }}>{b.room ? "Room" : "Remote"}</span>
            </div>
            <div className="nm blk">{b.name}</div>
            <div className="m blk">{b.ended ? tenth(b.t) : km(b.x)}</div>
            <div className="pc mono dim">{b.ended ? "Home" : `${b.pace > 0 ? whole(b.pace) : "—"} /500`}</div>
            <div className="pc mono dim" style={{ marginTop: ".4vh" }}>{b.ended ? "" : gapWord(b) || "—"}</div>
            <span className={`fill${b.room ? " room" : ""}`} style={{ width: `${Math.min(100, (b.x / meters) * 100)}%` }} />
          </div>
        ))}
      </div>
    );
  } else {
    const ks = Array.from({ length: Math.floor(meters / 1000) + 1 }, (_, i) => i * 1000);
    body = (
      <div className="t6">
        <div className="course">
          <div className="line" />
          <div className="done" style={{ width: `${Math.min(100, ((lead?.x ?? 0) / meters) * 100)}%` }} />
          {ks.map((k) => (
            <span key={k}>
              <span className="km" style={{ left: `${(k / meters) * 100}%` }} />
            </span>
          ))}
          {top.map((b, i) => {
            const f = Math.min(1, b.x / meters) * 100;
            const up = i % 2 === 0;
            const tier = Math.floor(i / 2);
            return (
              <span key={b.k}>
                <span className={`mk${b.room ? " room" : ""}`} style={{ left: `${f}%` }} />
                <span className={`tag ${up ? "up" : "dn"}`} style={{ left: `${Math.max(3, Math.min(97, f))}%`, [up ? "marginBottom" : "marginTop"]: `${tier * 4.4}vh` }}>
                  <b>{i + 1}</b> {b.name}
                </span>
              </span>
            );
          })}
        </div>
        <div className="tbl">
          {top.map((b, i) => (
            <div className="c" key={b.k}>
              <span className="p blk">{i + 1}</span>
              <span className="nm blk">{b.name}</span>
              <span className="g">{b.ended ? tenth(b.t) : gapWord(b)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="tvl">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {head}
      {body}
    </div>
  );
}
