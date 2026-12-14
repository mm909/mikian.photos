import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono } from "../../theme";
import { APP_STORE_URL } from "../../GetTheApp";
import { SIM_HOST, byCode, lobbiesClosedTo } from "../../lobbies";
import { raceCode, raceScreenKey } from "../../raceScreen";
import { Follow } from "./Follow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Race (dev) — ROW", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#000000" };

/* A RACE, TO FOLLOW (owner, 2026-12-14: "there should be ... really one share option, which is give
 * your friend this link that they can follow along the race with ... watch the whole race"; "if you
 * have a code, you could also just invite them ... with the link"): www.rowtember.com/race/CODE, the
 * link the app's Share sends. The race as it goes, on a phone (the heat on the water now), its code,
 * and OPEN IN ROW for the force curves and heart rate and to join. IN DEVELOPMENT: the owner's alone
 * in production until races go live (lobbies.ts LOBBIES_LIVE). */
export default async function RacePage({ params }: { params: { code: string } }) {
  const viewer = await resolveViewer();
  if (lobbiesClosedTo(viewer.isAdmin)) notFound();
  const id = await byCode(decodeURIComponent(params.code));
  const l = id ? await db.rowLobby.findUnique({ where: { id }, select: { id: true, num: true, code: true, title: true, cancelledAt: true, hostId: true } }) : null;
  if (!l || l.cancelledAt || (l.hostId === SIM_HOST && !viewer.isAdmin)) notFound();
  const code = raceCode(l);
  return (
    <div className={`${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <Follow race={{ id: l.id, key: raceScreenKey(l.id), code }} title={l.title} open={`rowtember://race/${code}`} store={APP_STORE_URL} />
    </div>
  );
}
