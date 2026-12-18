"use client";

import { useEffect, useState } from "react";
import { BACKYARD, cloudPath, foldPath, hillPath } from "@/lib/backyardScene";
import { StringCounter } from "./StringCounter";

/* The meters event's stream overlay (page.tsx). Laid out for 1920 × 1080 and drawn to whatever it is
 * given: every size is in `--u`, a hundredth of the width of the biggest 16:9 box that fits. Three
 * things and no more: the total (the string counter, on the event's sky), the leaderboard, and who is
 * rowing now. The camera shows through the rest. Read every five seconds, the counter's own beat. No
 * address, no handle on it. */

/* All the keyed answer carries (api/row100k/app/meters-event): what is drawn here and nothing else. */
type Line = { place: number; name: string; meters: number; rowing: boolean };
type Now = { name: string; m: number };
type View = { state: "before" | "open" | "over"; startsAt: number; total: number; rowing: Now[]; board: Line[] };

const int = (n: number) => Math.round(n).toLocaleString("en-US");
const READ_MS = 5000;
/* The sky's box, in its own units (the badge is 34 by 15.5 of the screen's). */
const SW = 680;
const SH = 310;
const NOW_MOST = 8;

export function Overlay({ event, name, k }: { event: string; name: string; k: string }) {
  const [v, setV] = useState<View | null>(null);
  useEffect(() => {
    let on = true;
    const read = async () => {
      try {
        const r = await fetch(`/api/row100k/app/meters-event?event=${encodeURIComponent(event)}${k ? `&key=${encodeURIComponent(k)}` : ""}`, { cache: "no-store" });
        if (!r.ok || !on) return;
        setV((await r.json()) as View);
      } catch {
        /* the last one stays up */
      }
    };
    void read();
    const a = setInterval(read, READ_MS);
    return () => {
      on = false;
      clearInterval(a);
    };
  }, [event, k]);

  const css = (
    <style>{`
      html, body { background: transparent !important; margin: 0; overflow: hidden; }
      .mev { --u: min(1vw, 1.7778vh); position: fixed; inset: 0; color: #fff; font-family: var(--row-archivo), Arial, sans-serif; background: transparent; z-index: 50; }
      .mev * { box-sizing: border-box; }
      .mev .in { position: absolute; left: 50%; top: 50%; width: calc(var(--u) * 100); height: calc(var(--u) * 56.25); transform: translate(-50%, -50%); }
      .mev .b { font-family: var(--row-archivo-black), Arial, sans-serif; font-variant-numeric: tabular-nums; line-height: 1; }
      .mev .m { font-family: var(--row-mono), monospace; font-weight: 700; text-transform: uppercase; letter-spacing: .14em; }
      .mev .card { background: rgba(0,0,0,.82); border-radius: calc(var(--u) * 1); }
      .mev .badge { position: absolute; left: calc(var(--u) * 3); top: calc(var(--u) * 3); width: calc(var(--u) * 34); height: calc(var(--u) * 15.5); border-radius: calc(var(--u) * 1.2); overflow: hidden; box-shadow: 0 calc(var(--u) * .3) calc(var(--u) * 1.4) rgba(0,0,0,.35); }
      .mev .badge .sky { position: absolute; inset: 0; width: 100%; height: 100%; }
      .mev .badge .t { position: absolute; left: calc(var(--u) * 1.8); top: calc(var(--u) * 1.5); font-size: calc(var(--u) * 1.9); letter-spacing: .02em; text-transform: uppercase; }
      .mev .badge .s { position: absolute; right: calc(var(--u) * 1.8); top: calc(var(--u) * 1.72); font-size: calc(var(--u) * 1.15); display: flex; align-items: center; gap: calc(var(--u) * .55); }
      .mev .badge .n { position: absolute; left: calc(var(--u) * 1.3); right: calc(var(--u) * 1.3); top: calc(var(--u) * 4.5); height: calc(var(--u) * 8.4); display: flex; align-items: center; filter: drop-shadow(0 calc(var(--u) * .12) calc(var(--u) * .2) rgba(8,48,120,.4)); }
      .mev .badge .u { position: absolute; right: calc(var(--u) * 1.8); bottom: calc(var(--u) * 1.05); font-size: calc(var(--u) * 1.15); color: #fff; }
      .mev .dot { display: inline-block; width: calc(var(--u) * .9); height: calc(var(--u) * .9); border-radius: 50%; background: #9fe870; flex: none; }
      .mev .badge .live { animation: mevPulse 2s ease-in-out infinite; }
      @keyframes mevPulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
      .mev .lead { position: absolute; right: calc(var(--u) * 3); top: calc(var(--u) * 3); width: calc(var(--u) * 30); padding: calc(var(--u) * 1.3) calc(var(--u) * 1.5) calc(var(--u) * .8); }
      .mev .h { font-size: calc(var(--u) * 1.15); color: #b4b4b4; }
      .mev .row { display: flex; align-items: center; gap: calc(var(--u) * .9); height: calc(var(--u) * 3.5); border-top: calc(var(--u) * .08) solid rgba(255,255,255,.16); }
      .mev .row:first-of-type { border-top: 0; }
      .mev .pl { width: calc(var(--u) * 1.9); font-size: calc(var(--u) * 1.5); color: #b4b4b4; }
      .mev .nm { flex: 1; min-width: 0; font-weight: 700; font-size: calc(var(--u) * 1.75); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .mev .mt { font-size: calc(var(--u) * 1.9); }
      .mev .now { position: absolute; left: calc(var(--u) * 3); bottom: calc(var(--u) * 3); max-width: calc(var(--u) * 63); display: flex; flex-wrap: wrap; align-items: center; gap: calc(var(--u) * .7); }
      .mev .chip { display: flex; align-items: center; gap: calc(var(--u) * .7); height: calc(var(--u) * 3.3); padding: 0 calc(var(--u) * 1.2); border-radius: calc(var(--u) * 1.65); background: rgba(0,0,0,.82); font-weight: 700; font-size: calc(var(--u) * 1.55); white-space: nowrap; }
      .mev .chip .b { font-size: calc(var(--u) * 1.6); }
      .mev .chip.hd { background: #fff; color: #000; font-size: calc(var(--u) * 1.15); height: calc(var(--u) * 2.5); }
      .mev .hdrow { flex-basis: 100%; display: flex; }
    `}</style>
  );
  if (!v) return <div className="mev">{css}</div>;

  const at = new Date(v.startsAt);
  const starts = `${at.toLocaleDateString("en-US", { weekday: "short" })} ${at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  const more = Math.max(0, v.rowing.length - NOW_MOST);
  return (
    <div className="mev">
      {css}
      <div className="in">
        <div className="badge">
          <svg className="sky" viewBox={`0 0 ${SW} ${SH}`} preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id="mevSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={BACKYARD.sky[0]} />
                <stop offset="0.55" stopColor={BACKYARD.sky[1]} />
                <stop offset="1" stopColor={BACKYARD.sky[2]} />
              </linearGradient>
              <linearGradient id="mevHill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={BACKYARD.hill[0]} />
                <stop offset="1" stopColor={BACKYARD.hill[1]} />
              </linearGradient>
            </defs>
            <rect width={SW} height={SH} fill="url(#mevSky)" />
            {/* The clouds keep clear of the words and of the figures: one drifting in over the top edge,
                between the name and LIVE, one at the right where a total of six figures stops short. */}
            <path d={cloudPath(SW * 0.7, -14, 100)} fill={BACKYARD.cloud} opacity={BACKYARD.cloudOpacity} />
            <path d={cloudPath(SW * 0.83, SH * 0.36, 124)} fill={BACKYARD.cloud} opacity={BACKYARD.cloudOpacity} />
            <path d={hillPath(SW, SH, 0.74)} fill="url(#mevHill)" />
            <path d={foldPath(SW, SH, 0.74)} fill={BACKYARD.fold} opacity={0.55} />
          </svg>
          <div className="t b">{name}</div>
          <div className="s m">
            {v.state === "open" ? (
              <>
                <span className="dot live" />
                LIVE
              </>
            ) : v.state === "over" ? (
              "FINAL"
            ) : (
              starts
            )}
          </div>
          <div className="n">
            <StringCounter value={v.total} color={BACKYARD.string} height="100%" />
          </div>
          <div className="u m">METERS</div>
        </div>

        {v.board.length > 0 ? (
          <div className="lead card">
            <div className="h m" style={{ marginBottom: "calc(var(--u) * .5)" }}>
              LEADERBOARD
            </div>
            {v.board.map((l) => (
              <div className="row" key={l.place}>
                <span className="pl m">{l.place}</span>
                <span className="nm">{l.name}</span>
                {l.rowing ? <span className="dot live" /> : null}
                <span className="mt b">{int(l.meters)}</span>
              </div>
            ))}
          </div>
        ) : null}

        {v.state === "open" && v.rowing.length > 0 ? (
          <div className="now">
            <div className="hdrow">
              <span className="chip hd m">ROWING NOW</span>
            </div>
            {v.rowing.slice(0, NOW_MOST).map((r, i) => (
              <span className="chip" key={i}>
                <span className="dot live" />
                {r.name}
                <span className="b">{int(r.m)}</span>
              </span>
            ))}
            {more > 0 ? <span className="chip m" style={{ fontSize: "calc(var(--u) * 1.15)" }}>+{more}</span> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
