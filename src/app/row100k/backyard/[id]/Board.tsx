"use client";

import { useEffect, useRef, useState } from "react";

/* The backyard row's stream board (page.tsx). Laid out for 1920 × 1080 and drawn to whatever it is given:
 * every size is in `--u`, a hundredth of the width of the biggest 16:9 box that fits. Read every two seconds;
 * the clock and the meters run on between reads. No address, no handle on it. */

type Mark = "good" | "missed" | "now" | "next" | "none";
type Rower = { k: string; name: string; num: string; m: number; home: number | null; pace: number; spm: number; on: boolean; age: number; good: number; total: number; marks: Mark[]; out: boolean; left: boolean };
type View = { title: string; startsAt: number; everyMin: number; meters: number; yards: number; strict: boolean; now: number; together: number; goodYards: number; onWater: number; rowers: Rower[] };

const two = (n: number) => String(n).padStart(2, "0");
const clock = (s: number) => {
  const v = Math.max(0, Math.ceil(s));
  return v >= 3600 ? `${Math.floor(v / 3600)}:${two(Math.floor((v % 3600) / 60))}:${two(v % 60)}` : `${Math.floor(v / 60)}:${two(v % 60)}`;
};
const int = (n: number) => Math.round(n).toLocaleString("en-US");
const TURN_MS = 12_000;

export function Board({ id, k, overlay }: { id: string; k: string; overlay: boolean }) {
  const [v, setV] = useState<View | null>(null);
  const [, tick] = useState(0);
  const skew = useRef(0);
  const got = useRef(0);
  useEffect(() => {
    let on = true;
    const read = async () => {
      const sent = Date.now();
      try {
        const r = await fetch(`/api/row100k/backyard/screen?id=${encodeURIComponent(id)}${k ? `&key=${encodeURIComponent(k)}` : ""}`, { cache: "no-store" });
        if (!r.ok || !on) return;
        const d = (await r.json()) as View;
        skew.current = d.now - (sent + Date.now()) / 2;
        got.current = Date.now();
        setV(d);
      } catch {
        /* the last one stays up */
      }
    };
    void read();
    const a = setInterval(read, 2000);
    const b = setInterval(() => tick((n) => n + 1), 250);
    return () => {
      on = false;
      clearInterval(a);
      clearInterval(b);
    };
  }, [id, k]);

  const css = (
    <style>{`
      html, body { background: ${overlay ? "transparent" : "#000"} !important; margin: 0; overflow: hidden; }
      .by { --u: min(1vw, 1.7778vh); position: fixed; inset: 0; color: #fff; font-family: var(--row-archivo), Arial, sans-serif; background: ${overlay ? "transparent" : "#000"}; z-index: 50; }
      .by * { box-sizing: border-box; }
      .by .in { position: absolute; left: 50%; top: 50%; width: calc(var(--u) * 100); height: calc(var(--u) * 56.25); transform: translate(-50%, -50%); }
      .by .b { font-family: var(--row-archivo-black), Arial, sans-serif; font-variant-numeric: tabular-nums; line-height: 1; }
      .by .m { font-family: var(--row-mono), monospace; font-weight: 700; text-transform: uppercase; letter-spacing: .12em; color: #a8a8a8; }
      .by .card { background: rgba(0,0,0,.82); border-radius: calc(var(--u) * 1); }
      .by .sq { display: inline-block; border-radius: calc(var(--u) * .28); border: calc(var(--u) * .12) solid #4a4a4a; }
      .by .good { background: #7CE38B; border-color: #7CE38B; }
      .by .missed { background: #ff3b30; border-color: #ff3b30; }
      .by .now { border-color: #fff; }
    `}</style>
  );
  if (!v) return <div className="by">{css}</div>;

  const now = Date.now() + skew.current;
  const every = v.everyMin * 60_000;
  const raw = Math.floor((now - v.startsAt) / every) + 1;
  const waiting = now < v.startsAt;
  const over = raw > v.yards;
  const n = Math.max(1, Math.min(v.yards, raw));
  const left = waiting ? (v.startsAt - now) / 1000 : over ? 0 : (v.startsAt + n * every - now) / 1000;
  const since = (Date.now() - got.current) / 1000;
  const carried = (r: Rower) => (r.on && r.pace > 0 && r.home === null ? Math.min(v.meters, r.m + (500 / r.pace) * Math.min(5, r.age + since)) : r.m);
  const ahead = v.rowers.reduce((a, r) => a + (carried(r) - r.m), 0);
  const all = v.rowers.filter((r) => !r.left);
  const per = overlay ? 6 : 12;
  const pages = Math.max(1, Math.ceil(all.length / per));
  const page = Math.floor(Date.now() / TURN_MS) % pages;
  const shown = all.slice(page * per, page * per + per);
  const head = waiting ? "Starts in" : over ? "Finished" : `Yard ${n} of ${v.yards}`;
  const big = over ? `${v.goodYards}` : clock(left);
  const u = (x: number) => `calc(var(--u) * ${x})`;
  const dots = (
    <div style={{ display: "flex", gap: u(0.5), flexWrap: "wrap" }}>
      {Array.from({ length: v.yards }, (_, i) => (
        <span key={i} className={`sq ${waiting || i + 1 > n ? "" : !over && i + 1 === n ? "now" : "done"}`} style={{ width: u(v.yards > 12 ? 1.4 : 2.6), height: u(1), background: !waiting && (over || i + 1 < n) ? "#fff" : undefined, borderColor: !waiting && (over || i + 1 < n) ? "#fff" : undefined }} />
      ))}
    </div>
  );
  /* The whole screen holds twelve, lower as they come; past that it turns. */
  const tall = overlay ? 3.1 : Math.min(5, 47 / Math.max(1, shown.length) - 0.4);
  const row = (r: Rower, i: number) => {
    const m = carried(r);
    const right = r.out ? "Out" : r.home !== null ? clock(r.home) : !waiting && !over ? (r.m > 0 ? `${int(m)} m` : "Resting") : `${int(r.total)} m`;
    const share = r.out || waiting || over ? 0 : r.home !== null ? 1 : m / v.meters;
    return (
      <div key={r.k} style={{ position: "relative", height: u(tall), display: "flex", alignItems: "center", gap: u(1), padding: `0 ${u(1)}`, borderRadius: u(0.6), overflow: "hidden", background: overlay ? undefined : "#101010", opacity: r.out ? 0.45 : 1, marginTop: i ? u(overlay ? 0.25 : 0.4) : 0 }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${share * 100}%`, background: r.home !== null ? (overlay ? "rgba(124,227,139,.22)" : "#1d3a22") : overlay ? "rgba(255,255,255,.16)" : "#2c2c2c", transition: "width .3s linear" }} />
        <span style={{ position: "relative", flex: 1, fontWeight: 800, fontSize: u(overlay ? 1.35 : 2.1), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name}</span>
        <span style={{ position: "relative", display: "flex", gap: u(0.3) }}>
          {r.marks.slice(-(overlay ? 8 : 12)).map((x, j) => (
            <i key={j} className={`sq ${x}`} style={{ width: u(overlay ? 0.75 : 1.3), height: u(overlay ? 0.75 : 1.3) }} />
          ))}
        </span>
        {overlay ? null : <span className="m" style={{ position: "relative", width: u(8), textAlign: "right", fontSize: u(1.25), letterSpacing: 0 }}>{r.on && r.pace > 0 && r.home === null ? clock(Math.round(r.pace)) : ""}</span>}
        <span className="b" style={{ position: "relative", width: u(overlay ? 7 : 11.5), textAlign: "right", fontSize: u(overlay ? 1.35 : 2.2), color: r.home !== null ? "#7CE38B" : "#fff" }}>{right}</span>
      </div>
    );
  };
  const together = `${int(v.together + ahead)} m`;

  if (overlay)
    return (
      <div className="by">
        {css}
        <div className="in">
          <div className="card" style={{ position: "absolute", right: u(2), top: u(2), width: u(29), padding: u(1) }}>
            <div className="m" style={{ fontSize: u(0.95), display: "flex", justifyContent: "space-between", padding: `0 ${u(1)} ${u(0.6)}` }}>
              <span>Rowers</span>
              <span>{waiting || over ? all.length : `${v.onWater} rowing`}</span>
            </div>
            {shown.map(row)}
          </div>
          <div className="card" style={{ position: "absolute", left: u(2), right: u(2), bottom: u(2), height: u(8.6), padding: `0 ${u(2.4)}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div className="b" style={{ fontSize: u(2.1), textTransform: "uppercase", maxWidth: u(34), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{v.title}</div>
              <div style={{ marginTop: u(1) }}>{dots}</div>
            </div>
            <div style={{ textAlign: "center" }}>
              <div className="m" style={{ fontSize: u(1.05) }}>{over ? "Good yards" : head}</div>
              <div className="b" style={{ fontSize: u(4.6), marginTop: u(0.4) }}>{big}</div>
            </div>
            <div style={{ textAlign: "right", minWidth: u(24) }}>
              <div className="m" style={{ fontSize: u(1.05) }}>Rowed together</div>
              <div className="b" style={{ fontSize: u(3.4), marginTop: u(0.7) }}>{together}</div>
            </div>
          </div>
        </div>
      </div>
    );

  return (
    <div className="by">
      {css}
      <div className="in" style={{ padding: u(3), display: "flex", gap: u(4) }}>
        <div style={{ width: u(37), display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <div className="b" style={{ fontSize: u(3.4), lineHeight: 1.05, textTransform: "uppercase" }}>{v.title}</div>
            <div className="m" style={{ fontSize: u(1.2), marginTop: u(1) }}>{`${int(v.meters)} m every ${v.everyMin === 60 ? "hour" : `${v.everyMin} min`}`}</div>
          </div>
          <div>
            <div className="m" style={{ fontSize: u(1.6), color: waiting || over ? undefined : "#fff" }}>{over ? "Finished · good yards" : head}</div>
            <div className="b" style={{ fontSize: u(big.length > 6 ? 8.6 : 12), marginTop: u(0.8), whiteSpace: "nowrap" }}>{big}</div>
            <div style={{ marginTop: u(1.6) }}>{dots}</div>
          </div>
          <div>
            <div className="m" style={{ fontSize: u(1.6) }}>Rowed together</div>
            <div className="b" style={{ fontSize: u(together.length > 9 ? 5 : 6), marginTop: u(0.8), whiteSpace: "nowrap" }}>{together}</div>
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="m" style={{ fontSize: u(1.2), display: "flex", justifyContent: "space-between", marginBottom: u(1) }}>
            <span>{pages > 1 ? `Rowers · ${page + 1} of ${pages}` : "Rowers"}</span>
            <span>{waiting || over ? `${all.length} in` : `${v.onWater} rowing · ${all.length} in`}</span>
          </div>
          {shown.map(row)}
        </div>
      </div>
    </div>
  );
}
