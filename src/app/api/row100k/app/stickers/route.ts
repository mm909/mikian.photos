import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { resolveViewer } from "@/lib/row100kViewer";
import { CARDS, rowBibCard, rowLifetimeCard } from "@/app/row100k/share/cards";
import { MONTH_CARD_IDS } from "@/app/row100k/monthStats";

/* THE STICKER RECOMMENDER (owner, 2026-11-29: "the order of these lists
 * should be based off of how popular these things are ... it's a
 * recommendation engine ... our goal is for every single time someone
 * sees it, they click it, copy it, download it ... we can do whatever we
 * need to experiment").
 *
 * Two halves, both on the ShareEvent table the share counter already
 * writes (api/row100k/share-event), so nothing new is pushed:
 *
 *   POST { seen: [ids], rowerNumber? }  an IMPRESSION: each sticker the
 *       app put in front of a rower, written as action "view". A use is
 *       still the share counter's share / copy / download.
 *   GET ?ids=a,b,c  the same ids, best first, for the app's share menu
 *       and the row page's one strip.
 *
 * THE ORDER, plainly:
 *   1. The viewer's own uses first: a sticker this rower has shared,
 *      copied or saved before, most-used first (all time).
 *   2. Then everyone's use rate, smoothed:
 *        score = (uses + A * p) / (max(views, uses) + A)
 *      over the last WINDOW_DAYS, A = PRIOR pseudo-views, p = the rate of
 *      these candidates together (uses / views, held to 2%..50%, 10% with
 *      no views yet). A sticker nobody has seen sits at p; a hundred views
 *      and twenty uses is ~0.19. max(views, uses) keeps the uses from
 *      before impressions were logged from reading as a rate over 100%.
 *   3. Ties keep the deck's own order, which is the site's.
 *   4. TWINS (owner: "we kind of need to condense some of our shareables
 *      ... so many options"): of each set of near-duplicates below, only
 *      the best-ranked is shown; the rest are `hidden`, never deleted.
 *   5. ONE EXPLORATION SLOT, third: the least-seen sticker of the rest
 *      (hidden twins included, ties broken at random), so a sticker that
 *      has never been shown gets shown and a twin can earn its place back.
 *
 * Public like the share counter (the app sends its session when it has
 * one, which is what makes "your own" yours), rate limited per IP. An
 * analytics failure never breaks sharing: a failed read answers the deck's
 * own order, a failed write logs and answers 200. */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const CARD_IDS = new Set<string>([...CARDS.map((c) => c.id), rowBibCard.id, rowLifetimeCard.id, ...MONTH_CARD_IDS]);
const USES = ["share", "copy", "download"];
const WINDOW_DAYS = 90;
const PRIOR = 20;
const EXPLORE_AT = 2;
const MAX_IDS = 80;

/* NEAR-DUPLICATES, the best guess first (the one shown before there is
 * data). The prune list of the 11-29 pass: the three calendars of
 * everyone's month; the receipt against the stack; this row against this
 * row with the name; the two community-hours; the four pages of rowed
 * today / yesterday. The month TOTALS are no longer twinned with the month
 * calendars (owner, 2026-11-29: "I need shareables for just the meters for
 * just this month ... my meters for just this month"): the meters alone,
 * mine (rowtember-total) and everyone's (month-m), are always offered. */
const TWINS: string[][] = [
  ["month-calendar", "month-calendar-card"],
  ["rowtember-receipt", "rowtember-stack"],
  ["rowtember-row", "rowtember-row-full"],
  ["rowtember-community-hours", "rowtember-community-hours-tall"],
  ["rowtember-daily-today-1", "rowtember-daily-today-2", "rowtember-daily-yesterday-1", "rowtember-daily-yesterday-2"],
];
const TWIN_OF = new Map<string, number>();
TWINS.forEach((g, i) => g.forEach((id) => TWIN_OF.set(id, i)));

/* Everyone's counts, one read for every card, kept a minute. */
type Counts = Map<string, { views: number; uses: number }>;
let kept: { at: number; counts: Counts } | null = null;
async function everyone(): Promise<Counts> {
  if (kept && Date.now() - kept.at < 60_000) return kept.counts;
  const rows = await db.shareEvent.groupBy({
    by: ["cardId", "action"],
    where: { challenge: CHALLENGE, createdAt: { gte: new Date(Date.now() - WINDOW_DAYS * 86_400_000) } },
    _count: { _all: true },
  });
  const counts: Counts = new Map();
  for (const r of rows) {
    const c = counts.get(r.cardId) ?? { views: 0, uses: 0 };
    if (r.action === "view") c.views += r._count._all;
    else if (USES.includes(r.action)) c.uses += r._count._all;
    counts.set(r.cardId, c);
  }
  kept = { at: Date.now(), counts };
  return counts;
}

async function mine(rowerNumber: number): Promise<Map<string, number>> {
  const rows = await db.shareEvent.groupBy({
    by: ["cardId"],
    where: { challenge: CHALLENGE, sharerRowerNumber: rowerNumber, action: { in: USES } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.cardId, r._count._all]));
}

function rank(ids: string[], counts: Counts, own: Map<string, number>, rand: () => number = Math.random) {
  let views = 0;
  let uses = 0;
  for (const id of ids) {
    const c = counts.get(id);
    if (c) {
      views += c.views;
      uses += c.uses;
    }
  }
  const p = views > 0 ? Math.min(0.5, Math.max(0.02, uses / Math.max(views, uses))) : 0.1;
  const score = (id: string) => {
    const c = counts.get(id) ?? { views: 0, uses: 0 };
    return (c.uses + PRIOR * p) / (Math.max(c.views, c.uses) + PRIOR);
  };
  const at = new Map(ids.map((id, i) => [id, i]));
  const sorted = [...ids].sort((a, b) => (own.get(b) ?? 0) - (own.get(a) ?? 0) || score(b) - score(a) || at.get(a)! - at.get(b)!);
  /* A twin set with no data at all keeps its first-listed member. */
  const lead = new Map<number, string>();
  for (const g of TWINS.keys()) {
    const here = TWINS[g].filter((id) => at.has(id));
    if (!here.length) continue;
    const quiet = here.every((id) => !own.get(id) && !counts.get(id)?.views && !counts.get(id)?.uses);
    lead.set(g, quiet ? here[0] : sorted.find((id) => TWIN_OF.get(id) === g)!);
  }
  const shown: string[] = [];
  const hidden: string[] = [];
  for (const id of sorted) {
    const g = TWIN_OF.get(id);
    (g === undefined || lead.get(g) === id ? shown : hidden).push(id);
  }
  let explore: string | null = null;
  if (shown.length > EXPLORE_AT) {
    const rest = [...shown.slice(EXPLORE_AT), ...hidden];
    const fewest = Math.min(...rest.map((id) => counts.get(id)?.views ?? 0));
    const least = rest.filter((id) => (counts.get(id)?.views ?? 0) === fewest);
    explore = least[Math.floor(rand() * least.length)] ?? null;
    if (explore) {
      const from = shown.indexOf(explore);
      if (from >= 0) shown.splice(from, 1);
      else hidden.splice(hidden.indexOf(explore), 1);
      shown.splice(EXPLORE_AT, 0, explore);
    }
  }
  return { order: shown, hidden, explore, p };
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("ids") ?? "";
  const ids = [...new Set(raw.split(",").map((s) => s.trim()).filter((s) => CARD_IDS.has(s)))].slice(0, MAX_IDS);
  if (!ids.length) return NextResponse.json({ ok: true, order: [], hidden: [], explore: null }, { headers: NO_STORE });
  const limit = await rateLimit({ key: `row100k-sticker-rank:ip:${clientIp(req)}`, limit: 600, windowSec: 3600 });
  if (!limit.ok) return NextResponse.json({ ok: true, order: ids, hidden: [], explore: null }, { headers: NO_STORE });
  try {
    const viewer = await resolveViewer();
    const n = viewer.me?.rowerNumber ?? null;
    const [counts, own] = await Promise.all([everyone(), n ? mine(n).catch(() => new Map<string, number>()) : Promise.resolve(new Map<string, number>())]);
    const r = rank(ids, counts, own);
    /* YOURS, most-used first (owner, 2026-11-29: "I download the same
     * shareables every time ... those should rise to the top, and for me
     * ... at first it's the user preferences, and then it defaults to
     * everyone's"): the app puts these ahead of its own best guess. */
    const yours = r.order.filter((id) => (own.get(id) ?? 0) > 0);
    return NextResponse.json({ ok: true, order: r.order, hidden: r.hidden, explore: r.explore, mine: yours }, { headers: NO_STORE });
  } catch (err) {
    console.error("row app: the sticker order could not be read", err);
    return NextResponse.json({ ok: true, order: ids, hidden: [], explore: null }, { headers: NO_STORE });
  }
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON body" }, { status: 400 });
  }
  const seen = Array.isArray(body.seen) ? [...new Set(body.seen.filter((s): s is string => typeof s === "string" && CARD_IDS.has(s)))].slice(0, 24) : [];
  if (!seen.length) return NextResponse.json({ ok: true });
  let rowerNumber: number | null = null;
  if (typeof body.rowerNumber === "number" && Number.isInteger(body.rowerNumber) && body.rowerNumber >= 0 && body.rowerNumber <= 9999) rowerNumber = body.rowerNumber;
  const limit = await rateLimit({ key: `row100k-sticker-view:ip:${clientIp(req)}`, limit: 300, windowSec: 3600 });
  if (!limit.ok) return NextResponse.json({ ok: true });
  try {
    const viewer = await resolveViewer();
    const sharerRowerNumber = viewer.me?.rowerNumber ?? null;
    await db.shareEvent.createMany({ data: seen.map((cardId) => ({ challenge: CHALLENGE, cardId, action: "view", rowerNumber, sharerRowerNumber })) });
  } catch (err) {
    console.error("row app: sticker impressions could not be written", err);
  }
  return NextResponse.json({ ok: true });
}
