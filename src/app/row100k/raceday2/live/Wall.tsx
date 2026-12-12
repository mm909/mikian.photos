"use client";

import { useEffect, useRef, useState } from "react";

/* The room's screen (page.tsx). Ten lanes of leaders, the leader on top, then the rest as a list
 * in columns. Room boats blue and marked ROOM; from home, white. Sized to be read across a room
 * (memory: monitor pages are read from 3 to 6 feet). */
type Boat = { k: string; name: string; room: boolean; m: number; t: number; spm: number; pace: number; ended: boolean; age: number; early?: boolean };
type Snap = { ok: boolean; wave: number; title: string; startsAt: number; now: number; meters: number; boats: Boat[]; room: number; remote: number; sim: boolean };

const LEAD = 10;
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};
const at = (b: Boat, since: number, meters: number) => (b.ended || b.pace <= 0 || b.m <= 0 ? b.m : Math.min(meters, b.m + (500 / b.pace) * Math.min(5, since + b.age)));

const css = `
.r2w{position:fixed;inset:0;background:#000;color:#f5f5f5;font-family:var(--row-archivo),sans-serif;display:flex;flex-direction:column;padding:2.2vw 3vw;overflow:hidden}
.r2w-top{display:flex;align-items:flex-end;justify-content:space-between;gap:2vw;border-bottom:1px solid #262626;padding-bottom:1.2vw}
.r2w-eye{font-family:var(--row-mono),monospace;font-size:1.1vw;letter-spacing:.18em;text-transform:uppercase;color:#8c8c8c}
.r2w-h{font-family:var(--row-archivo-black),sans-serif;font-size:3.6vw;line-height:1;text-transform:uppercase;margin-top:.5vw}
.r2w-clock{font-family:var(--row-archivo-black),sans-serif;font-size:5.4vw;line-height:1;font-variant-numeric:tabular-nums;text-align:right}
.r2w-n{font-family:var(--row-mono),monospace;font-size:1.1vw;letter-spacing:.14em;text-transform:uppercase;text-align:right;margin-top:.4vw}
.r2w-n b{color:#2b9ad6;font-weight:700}
.r2w-lanes{margin-top:1vw}
.r2w-l{display:grid;grid-template-columns:3vw 16vw 1fr 9vw;align-items:center;height:5.4vh;border-bottom:1px solid #1a1a1a;gap:1vw}
.r2w-p{font-family:var(--row-mono),monospace;font-size:1.3vw;color:#8c8c8c}
.r2w-name{font-weight:800;font-size:1.5vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r2w-name i{font-style:normal;font-family:var(--row-mono),monospace;font-size:.8vw;letter-spacing:.14em;color:#2b9ad6;margin-left:.6vw}
.r2w-track{position:relative;height:2.6vh}
.r2w-track:before{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:#262626}
.r2w-track:after{content:"";position:absolute;right:0;top:0;bottom:0;width:3px;background:#5c5c5c}
.r2w-boat{position:absolute;top:50%;width:3.2vw;height:.9vh;margin-top:-.45vh;border-radius:.2vw 1vw 1vw .2vw;background:#f5f5f5;transition:left .9s linear}
.r2w-boat.room{background:#2b9ad6}
.r2w-boat.done{opacity:.55}
.r2w-gap{font-family:var(--row-mono),monospace;font-size:1.4vw;text-align:right;font-variant-numeric:tabular-nums;color:#8c8c8c}
.r2w-gap.done{color:#f5f5f5}
.r2w-rest{margin-top:1.4vw;columns:4;column-gap:2vw;font-family:var(--row-mono),monospace;font-size:1vw;color:#8c8c8c;flex:1;overflow:hidden}
.r2w-rest div{display:flex;justify-content:space-between;gap:1vw;break-inside:avoid;padding:.15vw 0}
.r2w-rest div span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r2w-rest .room{color:#2b9ad6}
.r2w-empty{margin-top:4vw;font-size:2vw;color:#8c8c8c}
`;

/* THE STREAM'S OVERLAY: the clock and the top eight in a black panel on the left, the rest of the
 * picture clear for the video under it. Laid out for a 1920 x 1080 browser source. */
const ocss = `
html,body{background:transparent!important}
.r2o{position:fixed;left:40px;top:40px;width:560px;font-family:var(--row-archivo),sans-serif;color:#f5f5f5}
.r2o-box{background:rgba(0,0,0,.82);border-radius:14px;padding:18px 20px}
.r2o-top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #333;padding-bottom:10px;margin-bottom:6px}
.r2o-eye{font-family:var(--row-mono),monospace;font-size:13px;letter-spacing:.16em;text-transform:uppercase;color:#9a9a9a}
.r2o-h{font-family:var(--row-archivo-black),sans-serif;font-size:26px;text-transform:uppercase;line-height:1.1}
.r2o-clock{font-family:var(--row-archivo-black),sans-serif;font-size:40px;font-variant-numeric:tabular-nums;line-height:1}
.r2o-l{display:grid;grid-template-columns:30px 1fr 110px;align-items:center;height:40px;border-bottom:1px solid #1f1f1f;font-size:20px}
.r2o-l:last-child{border-bottom:0}
.r2o-p{font-family:var(--row-mono),monospace;color:#9a9a9a;font-size:17px}
.r2o-n{font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r2o-n i{font-style:normal;font-family:var(--row-mono),monospace;font-size:12px;letter-spacing:.14em;color:#2b9ad6;margin-left:8px}
.r2o-g{font-family:var(--row-mono),monospace;text-align:right;font-variant-numeric:tabular-nums;color:#cfcfcf}
.r2o-foot{font-family:var(--row-mono),monospace;font-size:13px;letter-spacing:.14em;text-transform:uppercase;margin-top:8px}
.r2o-foot b{color:#2b9ad6}
`;

export function Wall({ wave, sim, speed, overlay = false, keyParam = "" }: { wave: number; sim: number; speed: number; overlay?: boolean; keyParam?: string }) {
  const [snap, setSnap] = useState<Snap | null>(null);
  const [got, setGot] = useState(0);
  const [skew, setSkew] = useState(0);
  const [, tick] = useState(0);
  const start = useRef(Date.now() + 10_000);
  useEffect(() => {
    let alive = true;
    const read = async () => {
      const sent = Date.now();
      try {
        const q = (sim ? `&sim=${sim}&start=${start.current}&speed=${speed}` : "") + (keyParam ? `&key=${keyParam}` : "");
        const r = (await (await fetch(`/api/row100k/raceday2/live?wave=${wave}${q}`, { cache: "no-store" })).json()) as Snap;
        if (!alive || !r.ok) return;
        const now = Date.now();
        setSkew(r.now - (sent + now) / 2);
        setGot(now);
        setSnap(r);
      } catch {
        /* the next read tries again */
      }
    };
    void read();
    const t = setInterval(read, 1000);
    const f = setInterval(() => tick((n) => n + 1), 250);
    return () => {
      alive = false;
      clearInterval(t);
      clearInterval(f);
    };
  }, [wave, sim, speed, keyParam]);
  const meters = snap?.meters ?? 5000;
  const since = ((Date.now() - got) / 1000) * speed;
  const siteNow = Date.now() + skew;
  const toGun = snap ? (snap.startsAt - siteNow) / 1000 : 0;
  const raceS = snap ? ((siteNow - snap.startsAt) / 1000) * speed : 0;
  const boats = (snap?.boats ?? []).map((b) => ({ ...b, x: at(b, since, meters) }));
  boats.sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.x - a.x));
  const lead = boats[0];
  const gap = (b: (typeof boats)[number]) => {
    if (b.ended) return whole(b.t);
    if (!lead || b === lead) return b.x > 0 ? "LEADS" : "";
    if (lead.ended) return `${Math.round(meters - b.x)} M`;
    /* At the leader's speed, so the gaps only grow down the list. */
    return `+${((lead.x - b.x) / (lead.pace > 0 ? 500 / lead.pace : 4)).toFixed(1)}`;
  };
  if (overlay)
    return (
      <div className="r2o">
        <style dangerouslySetInnerHTML={{ __html: ocss }} />
        <div className="r2o-box">
          <div className="r2o-top">
            <div>
              <div className="r2o-eye">Race day 2 · live</div>
              <div className="r2o-h">{snap?.title ?? `Wave ${wave}`}</div>
            </div>
            <div className="r2o-clock">{!snap ? "—" : toGun > 0 ? whole(toGun) : whole(raceS)}</div>
          </div>
          {boats.slice(0, 8).map((b, i) => (
            <div className="r2o-l" key={b.k}>
              <span className="r2o-p">{i + 1}</span>
              <span className="r2o-n">
                {b.name}
                {b.room ? <i>ROOM</i> : null}
              </span>
              <span className="r2o-g">{gap(b)}</span>
            </div>
          ))}
          <div className="r2o-foot">
            <b>{snap?.room ?? 0} in the room</b> · {snap?.remote ?? 0} from anywhere
          </div>
        </div>
      </div>
    );
  return (
    <div className="r2w">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="r2w-top">
        <div>
          <div className="r2w-eye">Race day 2 · live{snap?.sim ? " · simulated" : ""} · 5,000 m</div>
          <div className="r2w-h">{snap?.title ?? `Wave ${wave}`}</div>
        </div>
        <div>
          <div className="r2w-eye" style={{ textAlign: "right" }}>{!snap ? "" : toGun > 0 ? "Gun in" : "Race clock"}</div>
          <div className="r2w-clock">{!snap ? "—" : toGun > 0 ? whole(toGun) : whole(raceS)}</div>
          <div className="r2w-n">
            <b>{snap?.room ?? 0} in the room</b> · {snap?.remote ?? 0} from anywhere
          </div>
        </div>
      </div>
      {boats.length === 0 ? (
        <div className="r2w-empty">{toGun > 0 ? "The boats come onto the water as their rowers connect." : "No one on the water in this wave."}</div>
      ) : (
        <>
          <div className="r2w-lanes">
            {boats.slice(0, LEAD).map((b, i) => (
              <div className="r2w-l" key={b.k}>
                <span className="r2w-p">{i + 1}</span>
                <span className="r2w-name">
                  {b.name}
                  {b.room ? <i>ROOM</i> : null}
                  {b.early ? <i style={{ color: "#ff8a80" }}>EARLY</i> : null}
                </span>
                <span className="r2w-track">
                  <span className={`r2w-boat${b.room ? " room" : ""}${b.ended ? " done" : ""}`} style={{ left: `calc(${Math.min(1, b.x / meters) * 100}% - ${Math.min(1, b.x / meters) * 3.2}vw)` }} />
                </span>
                <span className={`r2w-gap${b.ended ? " done" : ""}`}>{gap(b)}</span>
              </div>
            ))}
          </div>
          {boats.length > LEAD ? (
            <div className="r2w-rest">
              {boats.slice(LEAD, 400).map((b, i) => (
                <div key={b.k} className={b.room ? "room" : ""}>
                  <span>
                    {i + LEAD + 1}. {b.name}
                  </span>
                  <span>{b.ended ? whole(b.t) : `${Math.round(b.x)} m`}</span>
                </div>
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
