import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono } from "../../theme";
import { backyardClosedTo } from "../../backyard";
import { EVENTS, metersKey } from "../../metersEvent";
import { Overlay } from "./Overlay";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Backyard Row overlay (dev) — Rowtember", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#000000" };

/* THE METERS EVENT'S STREAM OVERLAY (owner, 2026-12-17: "Our Twitch overlay ... only needs to show the
 * total number of meters rowed, the leaderboard ... I can't imagine there will be more than 10"; and who
 * is rowing now). A clear ground, 1920 × 1080, to lay over the camera in OBS.
 *
 * IN DEVELOPMENT: an admin's, or whoever holds the address the admin's app gives out (metersEvent.ts
 * metersPath, its key), because the streaming software is not signed in. The key opens this page and
 * the one read behind it, and nothing else. Linked from nowhere.
 *
 *   /meters/backyard-row?key=…   (the rehearsal has a key of its own, and shows the rehearsal) */
export default async function MetersOverlay({ params, searchParams }: { params: { event: string }; searchParams: { key?: string } }) {
  const def = EVENTS.find((e) => e.key === params.event);
  if (!def) notFound();
  const key = typeof searchParams.key === "string" ? searchParams.key : "";
  const keyed = !!key && (key === metersKey(def.key) || key === metersKey(def.key, true));
  if (!keyed && backyardClosedTo((await resolveViewer()).isAdmin)) notFound();
  return (
    <div className={`${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <Overlay event={def.key} name={def.name} k={keyed ? key : ""} />
    </div>
  );
}
