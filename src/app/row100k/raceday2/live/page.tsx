import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono } from "../../theme";
import { RACE2 } from "../../raceday2";
import { overlayKey, remoteClosedTo } from "../../raceday2Live";
import { raceCode, raceScreenKey } from "../../raceScreen";
import { Wall } from "./Wall";
import { simState } from "../../devSims";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Race day 2 live (dev) — Rowtember", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#000000" };

/* THE ROOM'S SCREEN (owner, 2026-12-11: "a much better race screen ... the fastest person at the
 * very top ... a boat going across the screen ... white on black"): the wave on the TV in the
 * Engine Room and anywhere else, every boat in the room and from home on one water, read from
 * api/row100k/raceday2/live every second. ?wave=N picks the wave (the one on the water by default);
 * the owner may add &sim=300 for a made-up field. IN DEVELOPMENT: the owner's alone. */
/* ?overlay=1 is the stream's: the board alone on a clear ground, for the streaming software to lay
 * over the video (owner, 2026-12-12). The software is not signed in, so it carries &key= (the
 * race screen gives the owner the whole address). */
/* ?race=<lobby id>&key=<raceScreenKey> (owner, 2026-12-13): the same screen and overlay for any
 * race (a lobby, lobbies.ts), read from api/row100k/races/screen. The key is the door: whoever has
 * the address (the race's host, from the app) sees it, signed in or not; the owner needs none.
 * &sim=N previews it with a made-up field. */
export default async function LivePage({ searchParams }: { searchParams: { wave?: string; race?: string; sim?: string; speed?: string; overlay?: string; key?: string; look?: string } }) {
  const viewer = await resolveViewer();
  const speed = Math.max(1, Math.min(60, Number(searchParams.speed) || 1));
  const overlay = searchParams.overlay === "1";
  /* ?look=1..6: the room's TV in one of six looks (Looks.tsx, owner 2026-12-14); none, the board. */
  const look = [1, 2, 3, 4, 5, 6].includes(Number(searchParams.look)) ? Number(searchParams.look) : 0;
  const fonts = `${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`;
  if (searchParams.race) {
    const id = searchParams.race;
    if (searchParams.key !== raceScreenKey(id) && !viewer.isAdmin) notFound();
    const l = await db.rowLobby.findUnique({ where: { id }, select: { id: true, num: true, cancelledAt: true, code: true } });
    if (!l || l.cancelledAt) notFound();
    const sim = searchParams.sim ? Math.max(1, Math.min(2000, Number(searchParams.sim) || 0)) : 0;
    return (
      <div className={fonts}>
        <Wall wave={0} race={{ id: l.id, key: raceScreenKey(l.id), code: raceCode(l) }} sim={sim} speed={speed} overlay={overlay} look={look} />
      </div>
    );
  }
  const keyed = searchParams.key === overlayKey();
  if (remoteClosedTo(viewer.isAdmin) && !keyed) notFound();
  const now = Date.now();
  const onWater = RACE2.waves.find((w) => now >= w.at - 15 * 60_000 && now <= w.at + 40 * 60_000) ?? RACE2.waves.find((w) => w.at > now) ?? RACE2.waves[0];
  /* The dev app's simulated wave, when no wave is named (devSims.ts; the route shows it to the key). */
  const simWave = !searchParams.wave && (viewer.isAdmin || keyed) ? (await simState()).wave : undefined;
  const wave = RACE2.waves.some((w) => String(w.n) === searchParams.wave) ? Number(searchParams.wave) : simWave && Date.now() - simWave.start < 2 * 3600_000 ? simWave.n : onWater.n;
  const sim = (viewer.isAdmin || keyed || process.env.NODE_ENV !== "production") && searchParams.sim ? Math.max(1, Math.min(2000, Number(searchParams.sim) || 0)) : 0;
  return (
    <div className={fonts}>
      <Wall wave={wave} sim={sim} speed={speed} overlay={overlay} keyParam={keyed ? searchParams.key ?? "" : ""} look={look} />
    </div>
  );
}
