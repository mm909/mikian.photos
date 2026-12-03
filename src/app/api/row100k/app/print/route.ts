import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { pacificDay } from "@/lib/row100k";
import { rateLimit } from "@/lib/rateLimit";
import { validateTelemetryDoc } from "@/lib/pm5/session";
import { ergAppDenial, ergViewer } from "@/app/erg/gate";
import { printable, renderPrintPng } from "@/app/row100k/share/printPoster";

/* THE ROW AS A PRINT, AS A PNG (owner, 2026-12-03: "We should surface this
 * in the app as a shareable for a row ... Let's try both"). GET ?id=<PM5
 * recording>&ground=cream|clear: share/printPoster.ts drawn from the
 * recording. The rower's own, or anybody's for an admin, the gate the
 * recording itself has (api/row100k/app/erg GET). Nothing is written. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const viewer = await ergViewer();
  const denied = ergAppDenial(viewer);
  if (denied) return no(denied.error, denied.status);
  try {
    const q = new URL(req.url).searchParams;
    const id = q.get("id") ?? "";
    const ground = q.get("ground") === "clear" ? "clear" : "cream";
    if (!/^[a-z0-9]{1,40}$/i.test(id)) return no("No such row.", 404);
    const rl = await rateLimit({ key: `row-app-print:${viewer.userId}`, limit: 120, windowSec: 3600 });
    if (!rl.ok) return no("Too many prints at once. Try again in a bit.", 429);
    const t = await db.rowTelemetry.findFirst({ where: { id }, select: { userId: true, startedAt: true, meters: true, tenths: true, data: true } });
    if (!t || (!viewer.isAdmin && t.userId !== viewer.userId)) return no("No such row.", 404);
    const doc = validateTelemetryDoc(t.data);
    if (typeof doc === "string") return no("That recording could not be read.", 500);
    if (!printable(doc)) return no("This row has too few force curves for a print.", 404);
    const png = renderPrintPng({ meters: t.meters, tenths: t.tenths, day: pacificDay(t.startedAt.getTime()), doc }, ground);
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="row-print-${id.slice(-6)}${ground === "clear" ? "-clear" : ""}.png"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("row app: failed to draw a print", err);
    return no("That print could not be drawn just now.", 500);
  }
}
