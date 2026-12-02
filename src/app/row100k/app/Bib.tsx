"use client";

import { useEffect, useRef, useState } from "react";
import { fmtRowerNumber } from "@/lib/row100k";

/* THE NEXT ROWER NUMBER, BIG (owner, 2026-11-29: "the bib number needs to
 * be a little bit bigger here ... It doesn't need to look like a bib ...
 * that's the number, right? And we want that number to kind of tick up
 * maybe when we scroll by it ... It scrolls up to 128 being the current
 * number"). It counts up from 001 to the next number the first time it
 * comes into view, eased, and holds there. Sized in appCss.ts (.al-bib). */
export function Bib({ next }: { next: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(next);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = box.current;
    if (!el) return;
    setN(1);
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        let t0 = 0;
        const ms = 1400;
        const frame = (t: number) => {
          if (!t0) t0 = t;
          const v = Math.min(1, (t - t0) / ms);
          setN(Math.max(1, Math.round(next * (1 - (1 - v) ** 3))));
          if (v < 1) raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [next]);
  return (
    <div ref={box} className="al-bib">
      <span className="al-bib-label mono">Next rower number</span>
      <b className="al-bib-n">#{fmtRowerNumber(n)}</b>
      {/* No join on the app's page (owner, 2026-12-01: nothing to opt in to here, just download). */}
      <span className="al-bib-line">Download the app and it is yours.</span>
    </div>
  );
}
