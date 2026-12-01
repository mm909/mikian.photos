import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";

/* EVERY METER ANYBODY HAS LOGGED, for the phone app's stats tab, where the
 * mark in the top bar rolls over into it (owner, 2026-11-21: "Row turns
 * into the total meter number on the stats page. And we should have it be
 * the all-time meter number"). One sum; a total is nobody's own number, so
 * lights out hides nothing of it (the feed's day totals follow the same
 * rule). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WEEK_S = 7 * 86_400;

export async function GET() {
  try {
    const since = new Date(Date.now() - WEEK_S * 1000);
    const [sum, week] = await Promise.all([
      db.rowEntry.aggregate({ where: { challenge: CHALLENGE }, _sum: { meters: true } }),
      db.rowEntry.aggregate({ where: { challenge: CHALLENGE, createdAt: { gte: since } }, _sum: { meters: true } }),
    ]);
    /* THE RATE IT GOES UP AT (owner, 2026-11-30, of the first screen of the
     * app's first touch: "our total lifetime meters just going up ... the
     * average rate that we think that we would be getting based off of our
     * normal volume"): the meters logged over the last seven days, a second.
     * The phone runs the total on at this rate from the moment it read it.
     * LATER, his "if ever possible ... the literal live": rowers on the
     * monitor with telemetry, their meters as they row (RowLive, with
     * ROW_LIVE_RACE on), added in place of the average while anybody is on. */
    const perSec = (week._sum.meters ?? 0) / WEEK_S;
    return NextResponse.json({ ok: true, meters: sum._sum.meters ?? 0, perSec: Math.round(perSec * 1000) / 1000 }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (err) {
    console.error("row app: failed to sum every meter", err);
    return NextResponse.json({ ok: false, error: "The total could not be read just now." }, { status: 500 });
  }
}
