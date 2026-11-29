"use client";

import { useEffect, useRef, useState } from "react";

/* THE BOARD, CLIMBING (owner, 2026-11-28: "instead of saying the board,
 * just show them an image of the board and people with different meters
 * climbing it. Show an animation"). Seven rowers' bars run up toward
 * 100,000 m as the section comes into view, each at its own pace, the
 * leader to the line; it rests, then climbs again. The names and figures
 * are made up for the picture. With reduced motion it is the finished
 * board, still. */
const FIELD: { name: string; meters: number }[] = [
  { name: "Nina Okafor", meters: 100_000 },
  { name: "Theo Brandt", meters: 91_240 },
  { name: "Maya Lindqvist", meters: 77_815 },
  { name: "Greta Mbeki", meters: 64_300 },
  { name: "Isaac Nakamura", meters: 52_960 },
  { name: "Rafael Ortega", meters: 38_415 },
  { name: "Jonah Avery", meters: 21_070 },
];
const GOAL = 100_000;
const CLIMB_MS = 4200;
const REST_MS = 2600;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

export function BoardClimb() {
  const box = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(1);

  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = box.current;
    if (!el) return;
    let raf = 0;
    let start = 0;
    let seen = false;
    const frame = (now: number) => {
      if (!start) start = now;
      const k = (now - start) % (CLIMB_MS + REST_MS);
      setT(Math.min(1, k / CLIMB_MS));
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !seen) {
        seen = true;
        setT(0);
        raf = requestAnimationFrame(frame);
      } else if (!e.isIntersecting && seen) {
        cancelAnimationFrame(raf);
        seen = false;
        start = 0;
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="al-board" ref={box} role="img" aria-label="The month's board: rowers' meters climbing toward 100,000">
      {FIELD.map((r, i) => {
        // Each rower starts a beat after the one above and climbs at its own pace.
        const own = Math.min(1, Math.max(0, (t * (1 + i * 0.06) - i * 0.04) / 1));
        const m = own >= 1 ? r.meters : Math.round((r.meters * ease(own)) / 10) * 10;
        const done = m >= GOAL;
        return (
          <div key={r.name} className={`al-bd-row${done ? " al-bd-done" : ""}`}>
            <span className="al-bd-place mono">{i + 1}</span>
            <span className="al-bd-name">{r.name}</span>
            <span className="al-bd-m mono">{m.toLocaleString("en-US")}</span>
            <span className="al-bd-track" aria-hidden="true">
              <span className="al-bd-bar" style={{ width: `${(m / GOAL) * 100}%` }} />
            </span>
          </div>
        );
      })}
      <div className="al-bd-goal mono" aria-hidden="true">
        <span>0</span>
        <span>100K</span>
      </div>
    </div>
  );
}
