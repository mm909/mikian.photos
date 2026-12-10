import { rateLimit } from "@/lib/rateLimit";
import { resolveViewer } from "@/lib/row100kViewer";
import { RACE2, race2ClosedTo } from "@/app/row100k/raceday2";
import { listEntries, minesOf } from "@/app/row100k/raceday2Data";
import { renderRace2Card, renderRace2Iris } from "@/app/row100k/share/raceday2Card";

/* RACE DAY 2, THE SHAREABLE AS A PNG (share/raceday2Card.ts): GET
 * ?style=logos|plain|iris&format=single|double, or ?style=mark for the viewer's
 * own iris alone, square (the page that shows their entry). The names on it are the viewer's
 * own entry in that kind (theirs and their partner's for a double); with no
 * entry, the card carries none. The site's last page and the app's both
 * show and share this one picture. Gated with the page (race2ClosedTo). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: Request) {
  const viewer = await resolveViewer();
  if (race2ClosedTo(viewer.isAdmin)) return new Response("Not found.", { status: 404 });
  const q = new URL(req.url).searchParams;
  const style = q.get("style") === "iris" ? "iris" : q.get("style") === "logos" ? "logos" : "plain";
  const mark = q.get("style") === "mark";
  const format = q.get("format") === "double" ? "double" : "single";
  const who = viewer.actor?.photographerId ?? "anon";
  const rl = await rateLimit({ key: `raceday2-card:${who}`, limit: 120, windowSec: 3600 });
  if (!rl.ok) return new Response("Too many at once. Try again in a bit.", { status: 429 });
  let names: string[] = [];
  try {
    const mine = minesOf(await listEntries(), viewer.actor?.photographerId ?? null, viewer.actor?.email ?? null).find((m) => m.format === format);
    if (mine) names = [mine.me.name, ...(mine.partner ? [mine.partner.name] : [])];
  } catch (err) {
    console.error("raceday2 card: entries not read (the card goes without names)", err);
  }
  if (mark) {
    const png = renderRace2Iris(names[0] ?? "");
    return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600" } });
  }
  try {
    const png = await renderRace2Card({ style, format, names, meters: RACE2.meters });
    return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store", "Content-Disposition": `inline; filename="race-day-2-${format === "double" ? "doubles" : "singles"}-${style}.png"` } });
  } catch (err) {
    console.error("raceday2 card: render failed", err);
    return new Response("The card did not draw.", { status: 500 });
  }
}
