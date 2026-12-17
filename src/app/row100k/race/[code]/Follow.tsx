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
.rf-top{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:40px}
.rf-back{justify-self:start;font-family:var(--row-mono),monospace;font-weight:700;font-size:12px;letter-spacing:.14em;color:#f5f5f5;border:1px solid #f5f5f5!important;border-radius:6px;padding:5px 10px}
.rf-mark{display:inline-flex;align-items:center;gap:8px;border:1px solid #f5f5f5;border-radius:6px;padding:5px 12px;font-family:var(--row-mono),monospace;font-weight:700;font-size:12px;letter-spacing:.2em}
.rf-share{justify-self:end;display:flex;align-items:center;min-height:32px}
.rf-who{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-top:20px}
.rf-who b{font-weight:800;font-size:24px;line-height:1.1;overflow-wrap:anywhere}
.rf-live{font-family:var(--row-mono),monospace;font-weight:700;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#f5f5f5}
.rf-who .rf-t{font-size:40px}
.rf-box{margin-top:12px;border:2px solid #f5f5f5;border-radius:14px;overflow:hidden;display:grid;grid-template-columns:1fr 1fr;gap:2px;background:#f5f5f5}
.rf-c{background:#000;padding:12px 12px 10px;min-width:0}
.rf-c.w{grid-column:1/-1}
.rf-c i{display:block;font-style:normal;font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#cfcfcf}
.rf-c b{display:block;font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:clamp(30px,10vw,46px);line-height:1.15;font-variant-numeric:tabular-nums}
.rf-u{font-family:var(--row-mono),monospace;font-size:14px;color:#cfcfcf}
.rf-c svg{display:block;width:100%;height:110px;margin-top:6px}
.rf-tabs{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:2px;background:#f5f5f5}
.rf-tabs button{border:0;height:46px;background:#000;color:#f5f5f5;font-family:var(--row-mono),monospace;font-weight:700;font-size:12px;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}
.rf-tabs button.on{background:#f5f5f5;color:#000}
.rf-mod{margin-top:16px;border:2px solid #f5f5f5;border-radius:14px;overflow:hidden}
.rf-modh{padding:10px 14px;border-bottom:2px solid #f5f5f5}
.rf-modh i{display:block;font-style:normal;font-family:var(--row-mono),monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8c8c8c}
.rf-modh b{font-family:var(--row-archivo-black),sans-serif;font-weight:400;font-size:52px;line-height:1.1;font-variant-numeric:tabular-nums}
.rf-modh small{font-size:24px}
.rf-modh em{font-style:normal;font-family:var(--row-mono),monospace;font-size:18px;color:#8c8c8c}
.rf-ml{display:block;width:100%;background:none;border:0;border-top:1px solid #8c8c8c;padding:8px 14px;color:inherit;font:inherit;text-align:left;cursor:pointer}
.rf-ml:first-of-type{border-top:0}
.rf-ml.me{background:rgba(245,245,245,.07);cursor:default}
.rf-mr{display:flex;align-items:center;gap:8px}
.rf-mp{width:34px;font-family:var(--row-mono),monospace;font-size:12px;color:#8c8c8c;font-variant-numeric:tabular-nums}
.rf-ml.me .rf-mp{color:#f5f5f5}
.rf-mn{flex:1;min-width:0;font-weight:800;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rf-ml.me .rf-mn{font-family:var(--row-archivo-black),sans-serif;font-weight:400;text-transform:uppercase}
.rf-mm{width:64px;text-align:right;font-weight:800;font-size:15px;font-variant-numeric:tabular-nums}
.rf-mg{width:70px;text-align:right;font-family:var(--row-mono),monospace;font-size:11px;color:#8c8c8c;font-variant-numeric:tabular-nums}
.rf-w{position:relative;height:14px;margin:5px 0 0 42px}
.rf-wl{position:absolute;left:0;right:0;top:7px;height:1px;background:#8c8c8c;opacity:.6}
.rf-wc{position:absolute;left:50%;top:0;width:1.5px;height:14px;background:#8c8c8c}
.rf-wh{position:absolute;top:3.5px;width:24px;height:7px;border-radius:2px 7px 7px 2px;background:#f5f5f5}
.rf-ml.me .rf-wh{background:#2b9ad6}
.rf-mf{display:flex;justify-content:space-between;margin:2px 14px 8px 56px;font-family:var(--row-mono),monospace;font-size:9.5px;letter-spacing:.05em;text-transform:uppercase;color:#8c8c8c}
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
  /* THE RACER'S OWN PAGE, AS THE APP DRAWS IT (owner, 2026-12-17, of Fig. 322 and 323: "I feel like they
     should be the same. I like how figure 322 looks better"; "the share should also have like that share
     button as well ... what if the person I shared it to wants to send it to someone?"): ← RACE, the
     TELEMETRY mark and Share across the top; the name and the clock; the monitor's six boxes, MONITOR |
     MORE STATS under them; the place box with two either side on their strips of water (the app's
     RaceModule). No heart rate on a page anyone with the link can open: strokes a minute in its box. */
  if (who) {
    const i = boats.findIndex((b) => b.k === who || b.k === `l:${who}` || b.k === who.replace(/^dev:/, "sim:"));
    const b = boats[i];
    return (
      <main className="rf">
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <div className="rf-top">
          <button type="button" className="rf-x rf-back" onClick={() => setWho("")}>← RACE</button>
          <span className="rf-mark">
            <svg viewBox="4 21 94 57" width="20" height="12" aria-hidden><path d="M12 70C13.28 44.31 20.07 28.57 29.94 28.57C41.31 28.57 59.69 70 90 70" fill="none" stroke="#fff" strokeWidth="15.5" strokeLinecap="round" /></svg>
            TELEMETRY
          </span>
          <ShareBtn label={b ? `Share ${b.name}'s telemetry` : "Share"} title={b ? `${b.name} · ${snap?.title ?? title}` : snap?.title ?? title} />
        </div>
        {b ? (
          <>
            <Racer b={b} race={race} meters={meters} />
            <Near boats={boats} i={i} onOpen={(k) => (setWho(k), window.scrollTo(0, 0))} />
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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div className="rf-h">{snap?.title ?? title}</div>
        <ShareBtn label="Share this race" title={snap?.title ?? title} />
      </div>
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

/* Share: the phone's own sheet where there is one, else the address copied. */
function ShareBtn({ label, title }: { label: string; title: string }) {
  const [said, setSaid] = useState(false);
  const go = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) return void (await navigator.share({ title, url }));
    } catch {
      return;
    }
    await navigator.clipboard?.writeText(url).catch(() => null);
    setSaid(true);
    setTimeout(() => setSaid(false), 1800);
  };
  return (
    <button type="button" className="rf-x rf-share" aria-label={label} onClick={() => void go()}>
      {said ? <span className="rf-eye" style={{ color: "#f5f5f5" }}>Link copied</span> : (
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden fill="none" stroke="#f5f5f5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15 V3.5 M7.5 8 L12 3.5 L16.5 8" />
          <path d="M5 12 V19 a1.5 1.5 0 0 0 1.5 1.5 H17.5 a1.5 1.5 0 0 0 1.5 -1.5 V12" />
        </svg>
      )}
    </button>
  );
}

const ordOf = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");

/* THE PLACE BOX (mobile/src/live/RaceModule.tsx): the place big, then the two ahead, this racer, the two
   behind, each on a strip of water as long as the furthest of them needs, this racer in its middle. */
function Near({ boats, i, onOpen }: { boats: (Boat & { at: number })[]; i: number; onOpen: (k: string) => void }) {
  const me = boats[i];
  const from = Math.max(0, Math.min(i - 2, boats.length - 5));
  const lines = boats.slice(from, from + 5);
  const far = Math.max(0, ...lines.map((r) => Math.abs(r.at - me.at)));
  const half = Math.max(25, Math.ceil((far * 1.15) / 25) * 25);
  const gap = (r: Boat & { at: number }) => {
    if (r.k === me.k) return "";
    if (r.ended) return whole(r.t);
    const d = Math.round(r.at - me.at);
    return d === 0 ? "level" : `${d > 0 ? "+" : "−"}${Math.abs(d).toLocaleString("en-US")} m`;
  };
  return (
    <div className="rf-mod">
      <div className="rf-modh">
        <i>Place</i>
        <b>
          {i + 1}
          <small>{ordOf(i + 1)}</small>
          <em>{` / ${boats.length}`}</em>
        </b>
      </div>
      {lines.map((r) => {
        const mine = r.k === me.k;
        const d = r.at - me.at;
        const u = (Math.max(-half, Math.min(half, d)) + half) / (half * 2);
        return (
          <button type="button" key={r.k} className={`rf-ml${mine ? " me" : ""}`} disabled={mine} onClick={() => onOpen(r.k)}>
            <div className="rf-mr">
              <span className="rf-mp">{boats.indexOf(r) + 1}</span>
              <span className="rf-mn">{r.name}</span>
              <span className="rf-mm">{Math.floor(r.at).toLocaleString("en-US")}</span>
              <span className="rf-mg">{gap(r)}</span>
            </div>
            <div className="rf-w">
              <div className="rf-wl" />
              <div className="rf-wc" />
              <div className="rf-wh" style={{ left: `calc(${u * 100}% - ${u * 24}px)`, opacity: Math.abs(d) > half ? 0.3 : 1 }} />
            </div>
          </button>
        );
      })}
      <div className="rf-mf">
        <span>{`${half.toLocaleString("en-US")} m behind`}</span>
        <span>{`${half.toLocaleString("en-US")} m ahead`}</span>
      </div>
    </div>
  );
}

/* One racer's figures as the app's monitor draws them, and under MORE STATS the force curve of their
   last stroke and their watts (the line, read every two and a half seconds while they row). */
function Racer({ b, race, meters }: { b: Boat & { at: number }; race: RaceRef; meters: number }) {
  const [got, setGot] = useState<{ watts: number | null; curve: number[] } | null>(null);
  const [more, setMore] = useState(false);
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
  const curve = got?.curve ?? [];
  const peak = Math.max(0, ...curve);
  const cells: [string, string, string][] = more
    ? [
        ["Watts", got?.watts ? String(got.watts) : "—", ""],
        ["Strokes /min", b.spm ? String(Math.round(b.spm)) : "—", ""],
      ]
    : [
        ["Meters rowed", Math.round(b.at).toLocaleString("en-US"), ""],
        [b.ended ? "Finished in" : "Expected finish", b.ended ? whole(b.t) : avg ? whole((meters / 500) * avg) : "—", ""],
        ["Pace /500m", b.pace > 0 ? whole(b.pace) : "—", ""],
        ["Avg /500m", avg ? whole(avg) : "—", ""],
        ["Peak force", peak > 0 ? String(Math.round(peak)) : "—", "lbf"],
        ["Strokes /min", b.spm ? String(Math.round(b.spm)) : "—", ""],
      ];
  return (
    <>
      <div className="rf-who">
        <b>{b.name}</b>
        <div style={{ textAlign: "right" }}>
          <div className="rf-live">{b.ended ? "Finished" : "● Live"}</div>
          <div className="rf-t">{whole(t)}</div>
        </div>
      </div>
      <div className="rf-box">
        {cells.map(([k, v, unit]) => (
          <div className="rf-c" key={k}>
            <i>{k}</i>
            <b>
              {v}
              {unit && v !== "—" ? <span className="rf-u">{` ${unit}`}</span> : null}
            </b>
          </div>
        ))}
        {more ? (
          <div className="rf-c w">
            <i>Force curve · last stroke</i>
            {curve.length > 2 && peak > 0 ? (
              <svg viewBox="0 0 300 110" preserveAspectRatio="none" aria-hidden>
                <polyline points={curve.map((v, j) => `${((j / (curve.length - 1)) * 300).toFixed(1)},${(106 - (v / peak) * 100).toFixed(1)}`).join(" ")} fill="none" stroke="#f5f5f5" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
            ) : (
              <b>—</b>
            )}
          </div>
        ) : null}
        <div className="rf-tabs">
          <button type="button" className={more ? "" : "on"} onClick={() => setMore(false)}>{more ? "○" : "●"} Monitor</button>
          <button type="button" className={more ? "on" : ""} onClick={() => setMore(true)}>{more ? "●" : "○"} More stats</button>
        </div>
      </div>
    </>
  );
}
