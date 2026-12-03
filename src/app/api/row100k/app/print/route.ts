import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { pacificDay } from "@/lib/row100k";
import { rateLimit } from "@/lib/rateLimit";
import { validateTelemetryDoc } from "@/lib/pm5/session";
import { ergAppDenial, ergViewer } from "@/app/erg/gate";
import { printable, renderPrintPng, type PrintStyle } from "@/app/row100k/share/printPoster";
import { renderRangePng } from "@/app/row100k/share/rangePoster";

/* THE ROW AS A PRINT, AS A PNG (owner, 2026-12-03: "We should surface this
 * in the app as a shareable for a row ... Let's try both"). GET ?id=<PM5
 * recording>&ground=cream|clear&style=print|splits|bands|iris|ring|range|rise (owner,
 * same day, of the splits version and the flywheel: "We should provide both
 * options until we find one that works best"; the flywheel is the IRIS now,
 * "that's what we should call it", and `flywheel` still answers to it;
 * `ring` is the iris alone, a 1080 square sticker; `range` is
 * share/rangePoster.ts, &v=1..4 its variant, and `rise` the iris coming up
 * over it), and &poster=1 for the poster
 * form, which carries the rower's name ("On the posters version, we can put
 * [the name] ... On the shareable, we can leave that out").
 * share/printPoster.ts drawn from the recording. The rower's own, or
 * anybody's for an admin, the gate the recording itself has (api/row100k/app/erg GET). Nothing is written. */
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
    const sq = q.get("style");
    const style: PrintStyle | "range" | "rise" =
      sq === "splits" || sq === "bands" || sq === "iris" || sq === "ring" || sq === "range" || sq === "rise" ? sq : sq === "flywheel" ? "iris" : "print";
    const poster = q.get("poster") === "1";
    if (!/^[a-z0-9]{1,40}$/i.test(id)) return no("No such row.", 404);
    const rl = await rateLimit({ key: `row-app-print:${viewer.userId}`, limit: 120, windowSec: 3600 });
    if (!rl.ok) return no("Too many prints at once. Try again in a bit.", 429);
    const t = await db.rowTelemetry.findFirst({ where: { id }, select: { userId: true, startedAt: true, meters: true, tenths: true, dragFactor: true, data: true } });
    if (!t || (!viewer.isAdmin && t.userId !== viewer.userId)) return no("No such row.", 404);
    const doc = validateTelemetryDoc(t.data);
    if (typeof doc === "string") return no("That recording could not be read.", 500);
    if (!printable(doc)) return no("This row has too few force curves for a print.", 404);
    /* The name is the recording owner's, not the viewer's: an admin drawing
     * somebody's poster gets that rower's name on it. */
    const owner = poster && t.userId ? await db.photographer.findUnique({ where: { id: t.userId }, select: { name: true } }) : null;
    const row = { meters: t.meters, tenths: t.tenths, day: pacificDay(t.startedAt.getTime()), doc, drag: t.dragFactor };
    const name = owner?.name?.trim() || undefined;
    const png =
      style === "range" || style === "rise"
        ? renderRangePng(row, { ground, name, v: Number(q.get("v")) || 1, rise: style === "rise" })
        : renderPrintPng(row, { style, ground, name });
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="row-${style}-${id.slice(-6)}${ground === "clear" ? "-clear" : ""}${poster ? "-poster" : ""}.png"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("row app: failed to draw a print", err);
    return no("That print could not be drawn just now.", 500);
  }
}
