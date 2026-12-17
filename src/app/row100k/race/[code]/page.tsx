import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono } from "../../theme";
import { APP_STORE_URL } from "../../GetTheApp";
import { SIM_HOST, byCode, lobbiesClosedTo } from "../../lobbies";
import { followKey, raceCode, raceScreenKey } from "../../raceScreen";
import { Follow } from "./Follow";

export const dynamic = "force-dynamic";
/* Live with the races (12-16); a race's page is a passing thing, so it stays out of search. */
export const metadata: Metadata = { title: "Race — ROW", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#000000" };

/* A RACE, TO FOLLOW (owner, 2026-12-14: "there should be ... really one share option, which is give
 * your friend this link that they can follow along the race with ... watch the whole race"; "if you
 * have a code, you could also just invite them ... with the link"): www.rowtember.com/race/CODE, the
 * link the app's Share sends. The race as it goes, on a phone (the heat on the water now), its code,
 * and OPEN IN ROW for the force curves and heart rate and to join. IN DEVELOPMENT: the owner's alone
 * in production until races go live (lobbies.ts LOBBIES_LIVE). */
/* THE LINK'S KEY (owner, 2026-12-15: "when I click the follow link for this race, it cannot be
 * found"): a phone's browser is not signed in, so the owner's own link was not found. While races
 * are in development the link carries ?key= (raceScreen.ts followKey), and the key opens it as the
 * TV board's does; without it, the owner alone. A repeating race's code opens the hour on now. */
export default async function RacePage({ params, searchParams }: { params: { code: string }; searchParams: { key?: string; racer?: string } }) {
  const viewer = await resolveViewer();
  const code = decodeURIComponent(params.code).replace(/\D/g, "");
  const keyed = !!searchParams.key && code.length >= 4 && searchParams.key === followKey(code);
  if (lobbiesClosedTo(viewer.isAdmin) && !keyed) notFound();
  const id = await byCode(code);
  const l = id ? await db.rowLobby.findUnique({ where: { id }, select: { id: true, num: true, code: true, title: true, cancelledAt: true, hostId: true } }) : null;
  if (!l || l.cancelledAt || (l.hostId === SIM_HOST && !viewer.isAdmin && !keyed)) notFound();
  return (
    <div className={`${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <Follow race={{ id: l.id, key: raceScreenKey(l.id), code: raceCode(l) }} title={l.title} open={`rowtember://race/${raceCode(l)}`} store={APP_STORE_URL} racer={/^[a-z0-9:]{1,40}$/i.test(searchParams.racer ?? "") ? searchParams.racer : undefined} />
    </div>
  );
}
