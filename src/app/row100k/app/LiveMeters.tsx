"use client";

import type { MeterSnapshot } from "@/lib/homeStats";
import { Odometer } from "@/components/home/Home";
import { useLiveMeters } from "@/components/home/useLiveMeters";

/* THE FOLD'S NUMBER (owner, 2026-11-28: "the biggest numbers are number of
 * users and number of meters rowed ... showing that number ticking up").
 * The same all-time snapshot and the same wheels as the mikianmusser.com
 * counter (lib/homeStats.ts meterSnapshot, components/home/useLiveMeters.ts,
 * Home.tsx Odometer): first paint from the server, then it ticks and
 * polls /api/home/meters. The wheels are sized in appCss.ts (.al-od). */
export function LiveMeters({ snapshot }: { snapshot: MeterSnapshot }) {
  const m = useLiveMeters(snapshot);
  return (
    <div className="al-count">
      <div className="al-od">
        <Odometer meters={m.meters} tempo={m.tempoMs} digits={8} />
        <p className="al-unit mono">Meters rowed</p>
      </div>
      <div className="al-rowers">
        <b>{m.rowers.toLocaleString("en-US")}</b>
        <p className="al-unit mono">Rowers</p>
      </div>
    </div>
  );
}
