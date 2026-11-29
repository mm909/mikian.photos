"use client";

import type { MeterSnapshot } from "@/lib/homeStats";
import { Odometer } from "@/components/home/Home";
import { useLiveMeters } from "@/components/home/useLiveMeters";

/* THE FOLD'S NUMBER: the meters rowed, all time, ticking (owner,
 * 2026-11-28: "showing that number ticking up"; on the second pass, "show
 * only the meters rowed", so the rower count is gone). The same snapshot
 * and wheels as the mikianmusser.com counter (lib/homeStats.ts
 * meterSnapshot, components/home/useLiveMeters.ts, Home.tsx Odometer):
 * first paint from the server, then it ticks and polls /api/home/meters.
 * Sized in appCss.ts (.al-od). */
export function LiveMeters({ snapshot }: { snapshot: MeterSnapshot }) {
  const m = useLiveMeters(snapshot);
  return (
    <div className="al-count">
      <div className="al-od">
        <Odometer meters={m.meters} tempo={m.tempoMs} digits={8} />
      </div>
      <p className="al-unit mono">Meters rowed</p>
    </div>
  );
}
