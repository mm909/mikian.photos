import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getEffectiveActor } from "@/lib/permissions";
import { CHALLENGE, isRow100kAdmin, nowMs, validateEntry } from "@/lib/row100k";
import { findTwin, saveRow } from "@/app/row100k/logEntry";
import { rowerZone, sentZone } from "@/lib/rowZone";
import { bearerOf } from "@/lib/appToken";
import { LAST_SITE_LOG_DAY, siteLogOpen } from "@/app/row100k/AppStrip";

export const runtime = "nodejs";

/* Log one rowing session. Requires a session AND a participant row (join
 * first). All the real rules live in validateEntry() in src/lib/row100k.ts. */
/* ASKED FIRST, before any photo goes up (the app, 2026-12-01): GET ?day=&meters=&seconds= answers
 * the row already logged that this one would be the same as, or null. */
export async function GET(req: Request) {
  const actor = await getEffectiveActor();
  if (!actor) return NextResponse.json({ ok: false, error: "Sign in with Google first." }, { status: 401 });
  const participant = await db.rowParticipant.findUnique({
    where: { challenge_userId: { challenge: CHALLENGE, userId: actor.photographerId } },
    select: { id: true },
  });
  const q = new URL(req.url).searchParams;
  const day = q.get("day") ?? "";
  const meters = Number(q.get("meters"));
  const seconds = Number(q.get("seconds"));
  if (!participant || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(meters) || !Number.isFinite(seconds)) return NextResponse.json({ ok: true, twin: null });
  const twin = await findTwin(participant.id, day, Math.round(meters), Math.round(seconds));
  return NextResponse.json({ ok: true, twin }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const actor = await getEffectiveActor();
  if (!actor) {
    return NextResponse.json(
      { ok: false, error: "Sign in with Google first." },
      { status: 401 },
    );
  }

  /* The site's last day (AppStrip.tsx SITE_LOG_END_MS): after it only the app logs. Admins still can. */
  if (!siteLogOpen() && !bearerOf(req.headers.get("authorization")) && !isRow100kAdmin(actor.email, actor.roles)) {
    return NextResponse.json(
      { ok: false, error: `Logging on the site ended ${LAST_SITE_LOG_DAY}. Log rows in the ROW app.` },
      { status: 403 },
    );
  }

  const participant = await db.rowParticipant.findUnique({
    where: { challenge_userId: { challenge: CHALLENGE, userId: actor.photographerId } },
  });
  if (!participant) {
    return NextResponse.json(
      { ok: false, error: "Join the challenge first — it takes 30 seconds." },
      { status: 400 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid JSON body" }, { status: 400 });
  }

  // Challenge admins may log early (pre-Sep test rows on their own account);
  // everyone else gets the real window. THE ROWER'S OWN DAY (owner,
  // 2026-12-09: "whenever someone submits a row, it's from their time
  // zone"): the zone their phone or browser names, kept on them, is the
  // clock "today" is read on (lib/rowDay.ts, lib/rowZone.ts).
  const zone = await rowerZone(participant, sentZone(req, body));
  const check = validateEntry(body, nowMs(), {
    admin: isRow100kAdmin(actor.email, actor.roles),
    zone,
  });
  if (!check.ok) {
    return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
  }

  // Photos: exactly two — the rower and the erg screen.
  // Keys must sit under this participant's own upload prefix — the sign
  // route only ever mints keys there, so a forged body can't attach someone
  // else's upload or point a card at an arbitrary object.
  const prefix = `row100k/${CHALLENGE}/${participant.id}/`;
  const rawPhotos = Array.isArray(body.photos) ? body.photos : [];
  const photos = rawPhotos.filter(
    (k): k is string =>
      typeof k === "string" && k.length < 200 && k.startsWith(prefix) && !k.includes(".."),
  );
  /* TWO PHOTOS OR NONE (owner, 2026-12-17: "I think that we can allow you to log without taking
   * photos now ... we leave the UI as is"): a row typed in goes in without them, as a row off the
   * monitor always has; the two go on later from the row. One photo is neither. */
  if (photos.length !== rawPhotos.length || (photos.length !== 2 && photos.length !== 0)) {
    return NextResponse.json(
      { ok: false, error: "Two photos, or none: you and the screen." },
      { status: 400 },
    );
  }

  /* ALREADY LOGGED? (owner, 2026-12-01, logEntry.ts findTwin). Said, not refused: a rower who
   * really did row the same piece twice says so (`anyway`) and it goes in. */
  if (body.anyway !== true) {
    const twin = await findTwin(participant.id, check.value.day, check.value.meters, check.value.seconds);
    if (twin) {
      return NextResponse.json(
        { ok: false, error: `This looks like a row you already logged: ${twin.title}, the same meters and time on the same day.`, twin },
        { status: 409 },
      );
    }
  }

  /* The saving itself (the rate limit, the caps, the title, the row, the
   * notes to the owner and the followers) is app/row100k/logEntry.ts since
   * 2026-11-24, shared with the door a monitor row comes in by with no
   * photos (api/row100k/app/erg). THIS door still wants its two. */
  const saved = await saveRow(participant, check.value, photos, { anyway: body.anyway === true });
  if (!saved.ok) {
    return NextResponse.json(
      { ok: false, error: saved.error },
      { status: saved.status, ...(saved.retryAfterSec ? { headers: { "Retry-After": String(saved.retryAfterSec) } } : {}) },
    );
  }

  return NextResponse.json({ ok: true, id: saved.id });
}
