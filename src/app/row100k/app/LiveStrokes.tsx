"use client";

import { useEffect, useState } from "react";

/* EVERY STROKE, COUNTED (owner, 2026-12-01, of the telemetry band: "Every stroke live, and then we
 * have a count of the running total of total strokes recorded through telemetry ... maybe counting
 * up at the rate that we expect it to be counting up at"). The strokes on record in every real
 * recording (page.tsx strokesOnRecord), climbing from the moment the page was drawn at the rate the
 * last week's recordings came in, and never more than an hour of that ahead of the count read. */
export function LiveStrokes({ total, perSec }: { total: number; perSec: number }) {
  const [n, setN] = useState(total);
  useEffect(() => {
    if (!(perSec > 0)) return;
    const from = Date.now();
    const every = Math.max(80, Math.min(4000, 1000 / perSec));
    const t = setInterval(() => {
      const ahead = Math.min(perSec * 3600, (perSec * (Date.now() - from)) / 1000);
      setN(Math.floor(total + ahead));
    }, every);
    return () => clearInterval(t);
  }, [total, perSec]);
  return (
    <p className="al-tele-count">
      <b>{n.toLocaleString("en-US")}</b>
      <span className="mono">strokes recorded</span>
    </p>
  );
}
