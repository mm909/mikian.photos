import { NextResponse } from "next/server";
import { resolveViewer } from "@/lib/row100kViewer";
import { badgesOf, closeBadges, nextBadge, type BadgeRow } from "@/lib/rowBadges";
import { buildProfile } from "@/app/row100k/r/[num]/profileData";

/* A ROWER'S BADGES for the phone app's profile (owner, 2026-11-29: "we
 * need a badge system ... another tab on their profile"). GET ?num=7; with
 * no num, the viewer's own. Answers every badge (lib/rowBadges.ts), `close`
 * (the keys of up to three within reach, closest first) and `next` (the
 * one furthest along, for an app that has not taken the update). Read only: every badge is reckoned from the
 * rows already kept (lib/rowBadges.ts), nothing is written.
 *
 * WHO SEES WHAT is the profile's own rule (profileData.ts buildProfile,
 * over all months): a masked rower (one of the hidden elite in a window),
 * a private page the viewer has not been let into, and a block either way
 * answer `badges: null` and nothing that a row would give away. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams;
    let num = Number(q.get("num"));
    if (!q.get("num")) {
      const viewer = await resolveViewer();
      if (!viewer.me) return no(viewer.actor ? "Join first." : "Sign in first.", viewer.actor ? 404 : 401);
      num = viewer.me.rowerNumber;
    }
    if (!Number.isInteger(num) || num < 0 || num > 999999) return no("No such rower.", 404);
    const built = await buildProfile(num, "all");
    if (!built) return no("No such rower.", 404);
    const { view: v, rel } = built;
    if (v.masked || rel.access !== "open") return NextResponse.json({ ok: true, badges: null, next: null, close: [] }, { headers: NO_STORE });

    const rows: BadgeRow[] = v.logRows
      .filter((r) => !r.masked && typeof r.meters === "number")
      .map((r) => ({ id: r.id, day: r.day, meters: r.meters ?? 0, seconds: r.seconds ?? 0 }));
    const badges = badgesOf({ rows });
    const next = nextBadge(badges);
    const close = closeBadges(badges).map((b) => b.key);
    return NextResponse.json({ ok: true, badges, next: next?.key ?? null, close }, { headers: NO_STORE });
  } catch (err) {
    console.error("row app: failed to reckon the badges", err);
    return no("The badges could not be read just now.", 500);
  }
}
