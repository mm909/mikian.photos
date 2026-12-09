import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { parseDisplayName } from "@/lib/row100k";
import { resolveViewer, type Viewer } from "@/lib/row100kViewer";
import { FORMAT_LINE, FORMAT_WORD, RACE2, hours, race2ClosedTo, signupOpen, waveOf } from "@/app/row100k/raceday2";
import { listEntries, mineOf, tellOwner, wavesOpen } from "@/app/row100k/raceday2Data";

/* RACE DAY 2, THE SIGN-UP (owner, 2026-12-09: "Build a landing page for
 * people to sign up for race day 2, sign up for singles, sign up for
 * doubles. We need it in the app and on the site"; "They're going to be
 * able to select the time frame, so they'll know when"). ONE ROUTE for
 * both: the site's page signs in with its cookie, the app with its bearer,
 * and resolveViewer reads either.
 *
 * GET   the race, the four waves with their places left, and the viewer's
 *       own place (or the double they are the partner on).
 * POST  { action: "enter", wave, name, partnerName?, partnerEmail?, waiver? }
 *       takes a place, or moves the viewer's own to another wave;
 *       { action: "withdraw" } gives it up (a stamp, never a delete).
 *
 * A wave holds ten places (raceday2.ts placesIn): a double is one place.
 * The count is read and the row written in one transaction, so two rowers
 * pressing for the last place cannot both have it. Every save tells the
 * owner (raceday2Data tellOwner). In development, like the page. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

async function state(viewer: Viewer) {
  const rows = await listEntries();
  return {
    race: {
      slug: RACE2.slug,
      title: RACE2.title,
      when: RACE2.when,
      year: RACE2.year,
      venue: RACE2.venue,
      room: RACE2.room,
      hours: hours(),
      meters: RACE2.meters,
      waiver: RACE2.waiver.url,
      formats: { single: { word: FORMAT_WORD.single, line: FORMAT_LINE.single }, double: { word: FORMAT_WORD.double, line: FORMAT_LINE.double } },
    },
    open: signupOpen(),
    waves: wavesOpen(rows),
    mine: mineOf(rows, viewer.actor?.photographerId ?? null, viewer.actor?.email ?? null),
    signedIn: viewer.actor !== null,
    name: viewer.me?.displayName ?? viewer.actor?.name ?? "",
  };
}

export async function GET() {
  const viewer = await resolveViewer();
  if (race2ClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  try {
    return NextResponse.json({ ok: true, ...(await state(viewer)) }, { headers: NO_STORE });
  } catch (err) {
    console.error("raceday2: read failed (table pushed?)", err);
    return no("That could not be read just now.", 503);
  }
}

const parseEmail = (v: unknown): string | null => {
  if (v === undefined || v === null || v === "") return "";
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase().slice(0, 120);
  if (!s) return "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
};

class Full extends Error {}

export async function POST(req: Request) {
  const viewer = await resolveViewer();
  if (race2ClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const actor = viewer.actor;
  if (!actor) return no("Sign in first.", 401);
  if (!signupOpen()) return no("Sign-up for race day is closed.", 409);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.");
  const limit = await rateLimit({ key: `raceday2:${actor.photographerId}`, limit: 30, windowSec: 3600 });
  if (!limit.ok) return no("Too many changes at once. Try again in a bit.", 429);

  try {
    const rows = await listEntries();
    const own = rows.find((e) => e.userId === actor.photographerId) ?? null;
    const mine = mineOf(rows, actor.photographerId, actor.email);

    if (body.action === "withdraw") {
      if (!own || own.withdrewAt) return no(mine?.asPartner ? `${mine.by} signed the two of you up; they can take it out.` : "You are not signed up.", 409);
      await db.rowRaceEntry.update({ where: { id: own.id }, data: { withdrewAt: new Date(), slot: null } });
      await tellOwner("withdrew", own);
      return NextResponse.json({ ok: true, ...(await state(viewer)) }, { headers: NO_STORE });
    }

    if (body.action !== "enter") return no("Say enter or withdraw.");
    if (mine?.asPartner) return no(`${mine.by} has you down on their double already.`, 409);
    const w = waveOf(Number(body.wave));
    if (!w) return no("Pick a wave.");
    const name = parseDisplayName(body.name);
    if (!name) return no("Add your name (at least 2 characters).");
    let partnerName = "";
    let partnerEmail = "";
    if (w.format === "double") {
      const pn = parseDisplayName(body.partnerName);
      if (!pn) return no("A double is two: add your partner's name.");
      const pe = parseEmail(body.partnerEmail);
      if (pe === null) return no("That address for your partner does not look right.");
      if (pe && pe === actor.email.toLowerCase()) return no("Your partner's address is your own.");
      partnerName = pn;
      partnerEmail = pe;
    }
    const waiver = body.waiver === true;
    const live = own && !own.withdrewAt ? own : null;
    const what: "new" | "changed" = live ? "changed" : "new";

    await db.$transaction(async (tx) => {
      /* The place is only taken if the wave has one: counted inside the
       * transaction, the viewer's own place in that wave not counted twice. */
      const taken = await tx.rowRaceEntry.count({ where: { race: RACE2.slug, wave: w.n, withdrewAt: null, NOT: { userId: actor.photographerId } } });
      const places = wavesOpen([]).find((x) => x.n === w.n)?.places ?? 0;
      if (taken >= places) throw new Full();
      const data = {
        participantId: viewer.myParticipantId,
        format: w.format,
        wave: w.n,
        name,
        email: actor.email,
        partnerName,
        partnerEmail,
        withdrewAt: null,
        /* A new wave is a new erg: the owner's order is for the wave it was set in. */
        ...(own && own.wave !== w.n ? { slot: null } : {}),
        /* The rower's say-so stamps; it never un-stamps one already ticked. */
        ...(waiver ? { waiverAt: new Date() } : {}),
        /* A new partner has not signed; the same one keeps their tick. */
        ...(own && own.partnerEmail !== partnerEmail && own.partnerName !== partnerName ? { partnerWaiverAt: null } : {}),
      };
      await tx.rowRaceEntry.upsert({
        where: { race_userId: { race: RACE2.slug, userId: actor.photographerId } },
        update: data,
        create: { race: RACE2.slug, userId: actor.photographerId, ...data, waiverAt: waiver ? new Date() : null },
      });
    });
    /* A re-press of the same place is not news. */
    const same = live && live.wave === w.n && live.name === name && live.partnerName === partnerName && live.partnerEmail === partnerEmail;
    if (!same) await tellOwner(what, { name, email: actor.email, wave: w.n, format: w.format, partnerName });
    return NextResponse.json({ ok: true, ...(await state(viewer)) }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof Full) return no("That wave is full. Pick another.", 409);
    console.error("raceday2: save failed (table pushed?)", err);
    return no("That did not save. Try again.", 503);
  }
}
