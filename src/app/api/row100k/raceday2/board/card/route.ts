import { rateLimit } from "@/lib/rateLimit";
import { resolveViewer } from "@/lib/row100kViewer";
import { race2ClosedTo } from "@/app/row100k/raceday2";
import { boardOf, listEntries } from "@/app/row100k/raceday2Data";
import { renderRace2BoardCard, type Race2BoardStyle } from "@/app/row100k/share/raceday2Card";

/* THE BOARD'S CARDS AS PNGs (share/raceday2Card.ts renderRace2BoardCard): GET ?style=logos|left|seats|roster.
 * The same for everyone, so it is cached for a minute. Gated with the race. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: Request) {
  const viewer = await resolveViewer();
  if (race2ClosedTo(viewer.isAdmin)) return new Response("Not found.", { status: 404 });
  const q = new URL(req.url).searchParams.get("style");
  const style: Race2BoardStyle = q === "logos" ? "logos" : q === "seats" ? "seats" : q === "roster" ? "roster" : "left";
  const who = viewer.actor?.photographerId ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  const rl = await rateLimit({ key: `raceday2-board-card:${who}`, limit: 120, windowSec: 3600 });
  if (!rl.ok) return new Response("Too many at once. Try again in a bit.", { status: 429 });
  try {
    const b = boardOf(await listEntries());
    const png = await renderRace2BoardCard({ style, singles: b.singles, doubles: b.doubles, places: { single: b.kinds.single.places, double: b.kinds.double.places } });
    return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=60", "Content-Disposition": `inline; filename="race-day-2-${style}.png"` } });
  } catch (err) {
    console.error("raceday2 board card: failed", err);
    return new Response("The card did not draw.", { status: 500 });
  }
}
