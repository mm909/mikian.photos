import { db } from "@/lib/db";
import { CHALLENGE, nowMs } from "@/lib/row100k";
import { asRower, no, yes } from "../social";
import { dayIn } from "@/lib/rowDay";
import { sentZone } from "@/lib/rowZone";

/* THE PLANNER'S ROWS, for the phone app's Planner (Settings → Utilities;
 * mobile/src/screens/Planner.tsx). Owner, 2026-11-28: "I want to do
 * 200,000 meters between this time and this time ... the holiday challenge
 * goes from Thanksgiving to Christmas Eve, so it's not just the month."
 *
 * GET ?from=YYYY-MM-DD&to=YYYY-MM-DD: the signed-in rower's own meters,
 * summed by day, with the seconds and meters of the timed rows among them,
 * for the days in that range (at most 400 of them), and the day it is where
 * the phone is (Pacific when it names no zone), so the phone knows which days have passed. Read only.
 *
 * IN DEVELOPMENT (CLAUDE.md: new pages start in development): the Planner
 * is an admin's only, so in production this answers an admin and nobody
 * else, the gate the page wears. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 400;

/* THE PLAN ITSELF, KEPT ON THE SITE (owner, 2026-11-28: "Let's save it on
 * the site ... Is there a reason why we saved it on our phone and on the
 * site?" There was none: the site's planner kept its plan in the browser,
 * so the phone did the same). One plan a rower, a RowSetting row under its
 * own space, the JSON as the phone sends it. ?saved=1 reads it; POST
 * {plan} writes it.
 *
 * A BOOK OF PLANS (owner, 2026-12-09: "What if I have a couple of different
 * plans?"): the same one row holds them, up to eight, under `book` beside
 * the plan at work (mobile/src/planner.ts keepBook); no new table. Room for
 * eight plans with every day of a long range marked. */
const PLAN_SPACE = "row-plan";
const MAX_PLAN = 64_000;

export async function POST(req: Request) {
  const who = await asRower();
  if ("denied" in who) return who.denied;
  if (process.env.NODE_ENV === "production" && !who.viewer.isAdmin) return no("Not open yet.", 404);
  const body = (await req.json().catch(() => null)) as { plan?: unknown } | null;
  const value = body && body.plan && typeof body.plan === "object" ? JSON.stringify(body.plan) : "";
  if (!value) return no("No plan to keep.", 400);
  if (value.length > MAX_PLAN) return no("That plan is too long to keep.", 413);
  try {
    await db.rowSetting.upsert({
      where: { challenge_key: { challenge: PLAN_SPACE, key: who.me.id } },
      create: { challenge: PLAN_SPACE, key: who.me.id, value, updatedBy: who.me.id },
      update: { value, updatedBy: who.me.id },
    });
    return yes();
  } catch (err) {
    console.error("row app: the plan could not be kept", err);
    return no("The plan could not be kept just now.", 500);
  }
}

export async function GET(req: Request) {
  const who = await asRower();
  if ("denied" in who) return who.denied;
  if (process.env.NODE_ENV === "production" && !who.viewer.isAdmin) return no("Not open yet.", 404);
  const url = new URL(req.url);
  if (url.searchParams.get("saved")) {
    try {
      const row = await db.rowSetting.findUnique({ where: { challenge_key: { challenge: PLAN_SPACE, key: who.me.id } }, select: { value: true } });
      let plan: unknown = null;
      try {
        plan = row?.value ? JSON.parse(row.value) : null;
      } catch {
        plan = null;
      }
      return yes({ plan });
    } catch (err) {
      console.error("row app: the kept plan could not be read", err);
      return no("Your plan could not be read just now.", 500);
    }
  }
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
    /* The rower's own today, where the phone is (owner, 2026-12-09; lib/rowDay.ts). */
    return yes({ today: dayIn(nowMs(), sentZone(req)), days });
  } catch (err) {
    console.error("row app: the planner's rows could not be read", err);
    return no("Your rows could not be read just now.", 500);
  }
}
