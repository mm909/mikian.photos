import { NextResponse } from "next/server";
import { resolveViewer } from "@/lib/row100kViewer";
import { hours, race2ClosedTo, signupOpen, RACE2 } from "@/app/row100k/raceday2";
import { boardFives, boardOf, listEntries } from "@/app/row100k/raceday2Data";

/* WHO'S RACING (raceday2Data boardOf): GET, open to everyone, signed in or not. The race, each
 * kind's places, the public names in each kind, and the seats taken of the sixty. The site's
 * /raceday2/racers and the app's board both read it. Gated with the race (race2ClosedTo). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const viewer = await resolveViewer();
  if (race2ClosedTo(viewer.isAdmin)) return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
  try {
    const rows = await listEntries();
    const b = boardOf(rows);
    /* Each racer's best 5K beside their name (raceday2Data boardFives); the board still answers
       without them. */
    const fives = await boardFives(rows).catch((err) => {
      console.error("raceday2 board: best 5Ks not read", err);
      return null;
    });
    return NextResponse.json(
      { ok: true, race: { when: RACE2.when, venue: RACE2.venue, hours: hours(), meters: RACE2.meters }, open: signupOpen(), ...b, fives },
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60" } },
    );
  } catch (err) {
    console.error("raceday2 board: read failed", err);
    return NextResponse.json({ ok: false, error: "That could not be read just now." }, { status: 503 });
  }
}
