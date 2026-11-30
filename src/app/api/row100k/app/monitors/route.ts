import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CHALLENGE_DEMO } from "@/lib/row100k";
import { ergAppDenial, ergViewer } from "@/app/erg/gate";

/* THE MONITORS YOU HAVE ROWED ON (owner, 2026-11-28: "maybe a list of
 * rowers that you've rowed on ... somewhere there being a stat of, like,
 * you've rowed on this rower for this many meters"). GET, for the stats on
 * the rower's own profile (mobile/src/screens/Profile.tsx, MonitorsRowed;
 * owner, 2026-11-29: "move monitors rowed on ... to the stats page on the
 * profile"): the caller's own recordings (RowTelemetry) grouped by the
 * monitor's name as the phone saw it ("PM5 430123456"), each with its
 * meters, how many pieces and the last time it was rowed, newest first.
 * Read only.
 *
 * ONLY WHAT THIS ACCOUNT ROWED (owner, 2026-11-29: "make sure that the
 * monitors that I rowed on are actually monitors that ... my account has
 * rowed on"). A recording saved under the account but filed against
 * another rower (the site's erg console at an event, run off the owner's
 * sign-in, files each erg's piece against the rower on it: 25 of them on
 * 2026-11-29) is that rower's row, not this account's: only a recording
 * filed against nobody or against the account's own rower counts. Never
 * the simulator's, never the demo board's.
 *
 * ONLY RECORDINGS OF LOGGED ROWS (owner, 2026-11-29: "are you sure that
 * these are monitors that I have rowed on that are connected to rows? ...
 * They need to be attached to rows ... I know that I didn't row 158 meters
 * on some monitor ... that wasn't one of my official rows."): a recording
 * counts only when it is attached to one of the rower's own logged rows
 * (RowTelemetry.entryId, a RowEntry of a participant of this account). A
 * loose console recording, filed to him or to nobody, is left out. Rower
 * 001 that day: five monitors (118,581 m, 32 pieces) before, two (45,000 m,
 * 9 pieces) after. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const viewer = await ergViewer();
  const denied = ergAppDenial(viewer);
  if (denied) return NextResponse.json({ ok: false, error: denied.error }, { status: denied.status, headers: NO_STORE });
  const userId = viewer.userId as string;
  try {
    const mine = await db.rowParticipant.findMany({ where: { userId, challenge: { not: CHALLENGE_DEMO } }, select: { id: true } });
    const entries = mine.length ? await db.rowEntry.findMany({ where: { participantId: { in: mine.map((p) => p.id) }, challenge: { not: CHALLENGE_DEMO } }, select: { id: true } }) : [];
    if (!entries.length) return NextResponse.json({ ok: true, monitors: [] }, { headers: NO_STORE });
    const groups = await db.rowTelemetry.groupBy({
      by: ["device"],
      where: {
        entryId: { in: entries.map((e) => e.id) },
        simulated: false,
        device: { not: "" },
        challenge: { not: CHALLENGE_DEMO },
      },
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
