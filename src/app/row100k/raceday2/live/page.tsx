import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono } from "../../theme";
import { RACE2 } from "../../raceday2";
import { remoteClosedTo } from "../../raceday2Live";
import { Wall } from "./Wall";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Race day 2 live (dev) — Rowtember", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#000000" };

/* THE ROOM'S SCREEN (owner, 2026-12-11: "a much better race screen ... the fastest person at the
 * very top ... a boat going across the screen ... white on black"): the wave on the TV in the
 * Engine Room and anywhere else, every boat in the room and from home on one water, read from
 * api/row100k/raceday2/live every second. ?wave=N picks the wave (the one on the water by default);
 * the owner may add &sim=300 for a made-up field. IN DEVELOPMENT: the owner's alone. */
export default async function LivePage({ searchParams }: { searchParams: { wave?: string; sim?: string; speed?: string } }) {
  const viewer = await resolveViewer();
  if (remoteClosedTo(viewer.isAdmin)) notFound();
  const now = Date.now();
  const onWater = RACE2.waves.find((w) => now >= w.at - 15 * 60_000 && now <= w.at + 40 * 60_000) ?? RACE2.waves.find((w) => w.at > now) ?? RACE2.waves[0];
  const wave = RACE2.waves.some((w) => String(w.n) === searchParams.wave) ? Number(searchParams.wave) : onWater.n;
  const sim = (viewer.isAdmin || process.env.NODE_ENV !== "production") && searchParams.sim ? Math.max(1, Math.min(2000, Number(searchParams.sim) || 0)) : 0;
  const speed = Math.max(1, Math.min(60, Number(searchParams.speed) || 1));
  return (
    <div className={`${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <Wall wave={wave} sim={sim} speed={speed} />
    </div>
  );
}
