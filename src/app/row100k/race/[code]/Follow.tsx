"use client";

import { useEffect, useState } from "react";
import type { RaceRef } from "../../raceday2/live/Wall";

/* THE FOLLOW-ALONG PAGE, on a phone (page.tsx): the race read every two seconds from its screen
 * (api/row100k/races/screen), the heat on the water now. The clock, then a line a boat: place,
 * name, meters, and the gap or the time once home. White on black, as races are.
 *
 * ONE RACER (owner, 2026-12-17: "a share button, and that shares this specific screen where we're looking at
 * their telemetry, like an individual racer's telemetry"): ?racer= opens the page on them, in the app's own
 * boxes (RaceLive.tsx RacerSheet): meters, expected finish, pace, average, rate, watts, the force curve of
 * their last stroke, and their place with the boats either side. A line pressed opens that racer. */
type Boat = { k: string; name: string; room: boolean; m: number; t: number; pace: number; spm?: number; ended: boolean; age: number };
type Snap = { ok: boolean; title: string; startsAt: number; now: number; meters: number; boats: Boat[]; heat?: number };

const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};
const carried = (b: Boat, since: number, meters: number) => (b.ended || b.pace <= 0 || b.m <= 0 ? b.m : Math.min(meters, b.m + (500 / b.pace) * Math.min(5, since + b.age)));

const css = `
.rf{min-height:100vh;background:#000;color:#f5f5f5;font-family:var(--row-archivo),sans-serif;padding:20px 16px 60px;max-width:640px;margin:0 auto}
.rf-eye{font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#8c8c8c}
.rf-h{font-family:var(--row-archivo-black),sans-serif;font-size:30px;line-height:1.05;text-transform:uppercase;margin-top:8px}
.rf-code{font-family:var(--row-mono),monospace;font-size:13px;letter-spacing:.22em;margin-top:6px;text-transform:uppercase}
.rf-btns{display:flex;gap:8px;margin-top:16px}
.rf-b{flex:1;height:46px;border-radius:12px;border:1px solid #f5f5f5;display:flex;align-items:center;justify-content:center;font-family:var(--row-archivo-black),sans-serif;font-size:14px;text-transform:uppercase;color:#f5f5f5;text-decoration:none}
.rf-b.fill{background:#f5f5f5;color:#000}
.rf-clock{display:flex;justify-content:space-between;align-items:flex-end;margin-top:22px;padding-bottom:10px;border-bottom:1px solid #262626}
.rf-t{font-family:var(--row-archivo-black),sans-serif;font-size:44px;line-height:1;font-variant-numeric:tabular-nums}
.rf-l{display:grid;grid-template-columns:28px 1fr 70px;gap:8px;align-items:center;min-height:48px;border-bottom:1px solid #1a1a1a}
.rf-p{font-family:var(--row-mono),monospace;font-size:12px;color:#8c8c8c}
.rf-n{font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rf-track{position:relative;height:6px;margin-top:6px;background:#1a1a1a;border-radius:3px}
.rf-hull{position:absolute;top:0;height:6px;width:18px;border-radius:2px 6px 6px 2px;background:#f5f5f5}
.rf-hull.room{background:#2b9ad6}
.rf-g{font-family:var(--row-mono),monospace;font-size:12px;text-align:right;font-variant-numeric:tabular-nums;color:#8c8c8c}
.rf-g.home{color:#f5f5f5}
.rf-x{background:none;border:0;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer}
button.rf-l{width:100%;background:none;border:0;border-bottom:1px solid #1a1a1a;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer}
button.rf-l.on .rf-n{font-family:var(--row-archivo-black),sans-serif;text-transform:uppercase}
button.rf-l.on .rf-hull{background:#2b9ad6}
.rf-top{display:flex;justify-content:space-between;align-items:center;min-height:34px}
.rf-tag{font-family:var(--row-archivo-black),sans-serif;font-size:13px;letter-spacing:.14em;background:#f5f5f5;color:#000;border-radius:8px;padding:7px 12px}
.rf-who{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-top:18px}
.rf-who b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:28px;line-height:1.05;overflow-wrap:anywhere}
.rf-box{margin-top:14px;border:2px solid #f5f5f5;border-radius:14px;overflow:hidden;display:grid;grid-template-columns:1fr 1fr;gap:2px;background:#f5f5f5}
.rf-c{background:#000;padding:10px 12px 9px;min-width:0}
.rf-c.w{grid-column:1/-1}
.rf-c i{display:block;font-style:normal;font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8c8c8c}
.rf-c b{display:block;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(30px,10vw,46px);line-height:1.1;font-variant-numeric:tabular-nums}
.rf-c.s b{font-size:clamp(24px,8vw,34px)}
.rf-c svg{display:block;width:100%;height:110px;margin-top:6px}
.rf-near{margin-top:22px}
.rf-none{color:#8c8c8c;padding:24px 0;font-size:15px}
`;

export function Follow({ race, title, open, store, racer }: { race: RaceRef; title: string; open: string; store: string; /* The racer the link is for: their boat, with or without its "l:". */ racer?: string }) {
  const [who, setWho] = useState(racer ?? "");
  const [snap, setSnap] = useState<Snap | null>(null);
  const [got, setGot] = useState(0);
  const [skew, setSkew] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => {
    let alive = true;
    const read = async () => {
      const sent = Date.now();
      try {
        const r = (await (await fetch(`/api/row100k/races/screen?id=${encodeURIComponent(race.id)}&key=${race.key}`, { cache: "no-store" })).json()) as Snap;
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
    const t = setInterval(read, 2000);
    const f = setInterval(() => tick((n) => n + 1), 250);
    return () => {
      alive = false;
      clearInterval(t);
      clearInterval(f);
    };
  }, [race.id, race.key]);
  const meters = snap?.meters ?? 5000;
  const since = (Date.now() - got) / 1000;
  const toGun = snap ? (snap.startsAt - (Date.now() + skew)) / 1000 : 0;
  const boats = (snap?.boats ?? []).map((b) => ({ ...b, at: carried(b, since, meters) })).sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.at - a.at));
  const lead = boats[0];
  const gap = (b: (typeof boats)[number]) => {
    if (b.ended) return whole(b.t);
    if (b.at <= 0) return "";
    if (b === lead) return "Leads";
    const v = lead && lead.pace > 0 ? 500 / lead.pace : 4;
    return `+${Math.max(0, ((lead?.at ?? 0) - b.at) / v).toFixed(1)}`;
  };
  const line = (b: (typeof boats)[number], i: number, on = false) => (
    <button type="button" className={`rf-l${on ? " on" : ""}`} key={b.k} onClick={() => (setWho(b.k), window.scrollTo(0, 0))}>
      <div className="rf-p">{i + 1}</div>
      <div>
        <div className="rf-n">{b.name}</div>
        <div className="rf-track">
          <div className={`rf-hull${b.room ? " room" : ""}`} style={{ left: `calc(${Math.min(1, b.at / meters) * 100}% - ${Math.min(1, b.at / meters) * 18}px)` }} />
        </div>
      </div>
      <div className={`rf-g${b.ended ? " home" : ""}`}>{gap(b)}</div>
    </button>
  );
  const btns = (
    <div className="rf-btns">
      <a className="rf-b fill" href={open}>Open in ROW</a>
      <a className="rf-b" href={store}>Get ROW</a>
    </div>
  );
  if (who) {
    const i = boats.findIndex((b) => b.k === who || b.k === `l:${who}` || b.k === who.replace(/^dev:/, "sim:"));
    const b = boats[i];
    const from = Math.max(0, Math.min(i - 2, boats.length - 5));
    return (
      <main className="rf">
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <div className="rf-top">
          <button type="button" className="rf-x rf-eye" style={{ color: "#f5f5f5" }} onClick={() => setWho("")}>← Race</button>
          <span className="rf-tag">TELEMETRY</span>
        </div>
        {b ? (
          <>
            <Racer b={b} race={race} meters={meters} />
            <div className="rf-near">
              <div className="rf-clock" style={{ marginTop: 0 }}>
                <div>
                  <div className="rf-eye">Place</div>
                  <div className="rf-t">
                    {i + 1}
                    <span className="rf-p" style={{ fontSize: 18 }}>{` / ${boats.length}`}</span>
                  </div>
                </div>
                <div className="rf-eye">{snap?.title ?? title}</div>
              </div>
              {boats.slice(from, from + 5).map((x, j) => line(x, from + j, x.k === b.k))}
            </div>
          </>
        ) : (
          <div className="rf-none">{!snap ? "" : toGun > 0 ? `The race starts in ${whole(toGun)}.` : "Not on the water."}</div>
        )}
        {btns}
      </main>
    );
  }
  return (
    <main className="rf">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="rf-eye">{`Race${snap?.heat && snap.heat > 1 ? ` · heat ${snap.heat}` : ""} · ${meters.toLocaleString("en-US")} m`}</div>
      <div className="rf-h">{snap?.title ?? title}</div>
      <div className="rf-code">{`Code ${race.code}`}</div>
      {btns}
      <div className="rf-clock">
        <div>
          <div className="rf-eye">{!snap ? "" : toGun > 0 ? "Gun in" : "Race clock"}</div>
          <div className="rf-t">{!snap ? "—" : toGun > 0 ? whole(toGun) : whole((Date.now() + skew - snap.startsAt) / 1000)}</div>
        </div>
        <div className="rf-eye">{`${boats.length} on the water`}</div>
      </div>
      {snap && !boats.length ? <div className="rf-none">Nobody on the water yet.</div> : null}
      {boats.map((b, i) => line(b, i))}
    </main>
  );
}

/* One racer's figures, and the force curve of their last stroke (the line, read every two and a half
   seconds while they row). */
function Racer({ b, race, meters }: { b: Boat & { at: number }; race: RaceRef; meters: number }) {
  const [got, setGot] = useState<{ watts: number | null; curve: number[] } | null>(null);
  useEffect(() => {
    let alive = true;
    const read = async () => {
      try {
        const r = (await (await fetch(`/api/row100k/races/screen?id=${encodeURIComponent(race.id)}&key=${race.key}&k=${encodeURIComponent(b.k)}`, { cache: "no-store" })).json()) as { ok: boolean; line?: { watts: number | null; curve: number[] } };
        if (alive && r.ok && r.line) setGot(r.line);
      } catch {
        /* the next read tries again */
      }
    };
    setGot(null);
    void read();
    if (b.ended) return () => void (alive = false);
    const t = setInterval(read, 2500);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [race.id, race.key, b.k, b.ended]);
  const avg = b.m > 20 && b.t > 0 ? (b.t / b.m) * 500 : 0;
  const t = b.ended ? b.t : b.t + (Math.max(0, b.at - b.m) / 500) * b.pace;
  const cells: [string, string, boolean][] = [
    ["Meters rowed", Math.round(b.at).toLocaleString("en-US"), false],
    [b.ended ? "Finished in" : "Expected finish", b.ended ? whole(b.t) : avg ? whole((meters / 500) * avg) : "—", false],
    ["Pace /500m", b.pace > 0 ? whole(b.pace) : "—", true],
    ["Avg /500m", avg ? whole(avg) : "—", true],
    ["Strokes /min", b.spm ? String(Math.round(b.spm)) : "—", true],
    ["Watts", got?.watts ? String(got.watts) : "—", true],
  ];
  const curve = got?.curve ?? [];
  const peak = Math.max(0, ...curve);
  return (
    <>
      <div className="rf-who">
        <b>{b.name}</b>
        <div style={{ textAlign: "right" }}>
          <div className="rf-eye" style={{ color: b.ended ? undefined : "#2b9ad6" }}>{b.ended ? "Finished" : "● Live"}</div>
          <div className="rf-t" style={{ fontSize: 34 }}>{whole(t)}</div>
        </div>
      </div>
      <div className="rf-box">
        {cells.map(([k, v, small]) => (
          <div className={`rf-c${small ? " s" : ""}`} key={k}>
            <i>{k}</i>
            <b>{v}</b>
          </div>
        ))}
        {curve.length > 2 && peak > 0 ? (
          <div className="rf-c s w">
            <i>Peak force</i>
            <b>
              {Math.round(peak)}
              <span className="rf-p" style={{ fontSize: 14 }}> lbf</span>
            </b>
            <svg viewBox="0 0 300 110" preserveAspectRatio="none" aria-hidden>
              <polyline points={curve.map((v, j) => `${((j / (curve.length - 1)) * 300).toFixed(1)},${(106 - (v / peak) * 100).toFixed(1)}`).join(" ")} fill="none" stroke="#f5f5f5" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
        ) : null}
      </div>
    </>
  );
}
