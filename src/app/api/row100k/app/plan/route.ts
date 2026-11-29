import { db } from "@/lib/db";
import { CHALLENGE, nowMs, pacificDay } from "@/lib/row100k";
import { asRower, no, yes } from "../social";

/* THE PLANNER'S ROWS, for the phone app's Planner (Settings → Utilities;
 * mobile/src/screens/Planner.tsx). Owner, 2026-11-28: "I want to do
 * 200,000 meters between this time and this time ... the holiday challenge
 * goes from Thanksgiving to Christmas Eve, so it's not just the month."
 *
 * GET ?from=YYYY-MM-DD&to=YYYY-MM-DD: the signed-in rower's own meters,
 * summed by day, with the seconds and meters of the timed rows among them,
 * for the days in that range (at most 400 of them), and the day it is in
 * Pacific time, so the phone knows which days have passed. Read only; the plan itself is kept on the phone.
 *
 * IN DEVELOPMENT (CLAUDE.md: new pages start in development): the Planner
 * is an admin's only, so in production this answers an admin and nobody
 * else, the gate the page wears. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 400;

export async function GET(req: Request) {
  const who = await asRower();
  if ("denied" in who) return who.denied;
  if (process.env.NODE_ENV === "production" && !who.viewer.isAdmin) return no("Not open yet.", 404);
  const url = new URL(req.url);
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  if (!DAY.test(from) || !DAY.test(to) || to < from) return no("A range of days, from and to.", 400);
  const span = (Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000;
  if (!Number.isFinite(span) || span > MAX_DAYS) return no("At most 400 days.", 400);
  try {
    const where = { challenge: CHALLENGE, participantId: who.me.id, day: { gte: from, lte: to } };
    /* The timed meters apart (`tm`), so an untimed row does not pull the
     * average split the planner works out of `s`. */
    const [all, timed] = await Promise.all([
      db.rowEntry.groupBy({ by: ["day"], where, _sum: { meters: true } }),
      db.rowEntry.groupBy({ by: ["day"], where: { ...where, seconds: { gt: 0 } }, _sum: { meters: true, seconds: true } }),
    ]);
    const days: Record<string, { m: number; s: number; tm: number }> = {};
    for (const r of all) days[r.day] = { m: r._sum.meters ?? 0, s: 0, tm: 0 };
    for (const r of timed) {
      const d = (days[r.day] ??= { m: 0, s: 0, tm: 0 });
      d.s = r._sum.seconds ?? 0;
      d.tm = r._sum.meters ?? 0;
    }
    return yes({ today: pacificDay(nowMs()), days });
  } catch (err) {
    console.error("row app: the planner's rows could not be read", err);
    return no("Your rows could not be read just now.", 500);
  }
}
