import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono } from "../../theme";
import { backyardClosedTo, backyardKey, sessionOf } from "../../backyard";
import { Board } from "./Board";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Backyard row (dev) — Rowtember", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#000000" };

/* THE BACKYARD ROW'S STREAM (owner, 2026-12-17: "I want to live stream it"; "how many meters we've
 * collectively rowed, and maybe show that on a Twitch stream"). IN DEVELOPMENT: an admin's, or whoever holds
 * the address the host's app gives out (backyard.ts backyardPath, its key), because the streaming software is
 * not signed in. Linked from nowhere else.
 *
 *   /backyard/<id>?key=…            the whole screen, white on black
 *   /backyard/<id>?key=…&overlay=1  a clear ground, to lay over the video */
export default async function BackyardScreen({ params, searchParams }: { params: { id: string }; searchParams: { key?: string; overlay?: string } }) {
  const keyed = searchParams.key === backyardKey(params.id);
  if (!keyed && backyardClosedTo((await resolveViewer()).isAdmin)) notFound();
  const s = await sessionOf(params.id);
  if (!s) notFound();
  return (
    <div className={`${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <Board id={s.id} k={keyed ? (searchParams.key as string) : ""} overlay={searchParams.overlay === "1"} />
    </div>
  );
}
