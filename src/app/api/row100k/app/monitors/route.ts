import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ergAppDenial, ergViewer } from "@/app/erg/gate";

/* THE MONITORS YOU HAVE ROWED ON (owner, 2026-11-28: "maybe a list of
 * rowers that you've rowed on ... somewhere there being a stat of, like,
 * you've rowed on this rower for this many meters"). GET, for the phone's
 * connect screen (mobile/src/screens/RowScreen.tsx, Monitors): the caller's
 * own recordings (RowTelemetry) grouped by the monitor's name as the phone
 * saw it ("PM5 430123456"), each with its meters, how many pieces and the
 * last time it was rowed, newest first. Never the simulator's. Read only. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const viewer = await ergViewer();
  const denied = ergAppDenial(viewer);
  if (denied) return NextResponse.json({ ok: false, error: denied.error }, { status: denied.status, headers: NO_STORE });
  try {
    const groups = await db.rowTelemetry.groupBy({
      by: ["device"],
      where: { userId: viewer.userId as string, simulated: false, device: { not: "" } },
      _sum: { meters: true },
      _count: { _all: true },
      _max: { startedAt: true },
      orderBy: { _max: { startedAt: "desc" } },
      take: 12,
    });
    const monitors = groups.map((g) => ({
      device: g.device,
      meters: g._sum.meters ?? 0,
      pieces: g._count._all,
      lastAt: g._max.startedAt ? g._max.startedAt.toISOString() : null,
    }));
    return NextResponse.json({ ok: true, monitors }, { headers: NO_STORE });
  } catch (err) {
    console.error("row app: monitors not read", err);
    return NextResponse.json({ ok: false, error: "Could not read your monitors." }, { status: 500, headers: NO_STORE });
  }
}
