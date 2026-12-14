"use client";

import { useEffect, useState } from "react";
import type { RaceRef } from "../../raceday2/live/Wall";

/* THE FOLLOW-ALONG PAGE, on a phone (page.tsx): the race read every two seconds from its screen
 * (api/row100k/races/screen), the heat on the water now. The clock, then a line a boat: place,
 * name, meters, and the gap or the time once home. White on black, as races are. */
type Boat = { k: string; name: string; room: boolean; m: number; t: number; pace: number; ended: boolean; age: number };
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
.rf-none{color:#8c8c8c;padding:24px 0;font-size:15px}
`;

export function Follow({ race, title, open, store }: { race: RaceRef; title: string; open: string; store: string }) {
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
  return (
    <main className="rf">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="rf-eye">{`Race${snap?.heat && snap.heat > 1 ? ` · heat ${snap.heat}` : ""} · ${meters.toLocaleString("en-US")} m`}</div>
      <div className="rf-h">{snap?.title ?? title}</div>
      <div className="rf-code">{`Code ${race.code}`}</div>
      <div className="rf-btns">
        <a className="rf-b fill" href={open}>Open in ROW</a>
        <a className="rf-b" href={store}>Get ROW</a>
      </div>
      <div className="rf-clock">
        <div>
          <div className="rf-eye">{!snap ? "" : toGun > 0 ? "Gun in" : "Race clock"}</div>
          <div className="rf-t">{!snap ? "—" : toGun > 0 ? whole(toGun) : whole((Date.now() + skew - snap.startsAt) / 1000)}</div>
        </div>
        <div className="rf-eye">{`${boats.length} on the water`}</div>
      </div>
      {snap && !boats.length ? <div className="rf-none">Nobody on the water yet.</div> : null}
      {boats.map((b, i) => (
        <div className="rf-l" key={b.k}>
          <div className="rf-p">{i + 1}</div>
          <div>
            <div className="rf-n">{b.name}</div>
            <div className="rf-track">
              <div className={`rf-hull${b.room ? " room" : ""}`} style={{ left: `calc(${Math.min(1, b.at / meters) * 100}% - ${Math.min(1, b.at / meters) * 18}px)` }} />
            </div>
          </div>
          <div className={`rf-g${b.ended ? " home" : ""}`}>{gap(b)}</div>
        </div>
      ))}
    </main>
  );
}
