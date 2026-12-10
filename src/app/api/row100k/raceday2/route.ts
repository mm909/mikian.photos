import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { resolveViewer, type Viewer } from "@/lib/row100kViewer";
import { RACE2, UNSET, capacityOf, hours, parseBirthday, race2ClosedTo, racerProblem, signupOpen, type RaceFormat, type Racer } from "@/app/row100k/raceday2";
import { keyFor, listEntries, minesOf, race2State, tellOwner } from "@/app/row100k/raceday2Data";

/* RACE DAY 2, THE SIGN-UP (owner, 2026-12-09: "Build a landing page for
 * people to sign up for race day 2, sign up for singles, sign up for
 * doubles. We need it in the app and on the site"). ONE ROUTE for both:
 * the site's page signs in with its cookie, the app with its bearer, and
 * resolveViewer reads either.
 *
 * Since 2026-12-10 a rower picks SINGLES or DOUBLES, not a wave (owner:
 * "I don't want waves to be half filled"; "I want to assign people
 * waves"): the entry is made with no wave and the owner sets the waves
 * from the console. A rower can be in both kinds ("they need to be able to
 * sign up for another race"), and back out of either.
 *
 * GET   the race, each kind's places, the viewer's entries, and what the
 *       form starts with (raceday2Data race2State).
 * POST  { action: "enter", format, me: Racer, partner?: Racer, waiver? }
 *       takes a place in that kind, or changes the viewer's own entry in it;
 *       { action: "withdraw", format } gives it up (a stamp, never a delete).
 *
 * A kind holds twenty places (raceday2.ts capacityOf); a pair is one. The
 * count is read and the row written in one transaction, so two rowers
 * pressing for the last place cannot both have it. Every save tells the
 * owner (raceday2Data tellOwner). In development, like the page. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

const viewerArgs = (v: Viewer) => ({
  userId: v.actor?.photographerId ?? null,
  email: v.actor?.email ?? null,
  participantId: v.myParticipantId,
  name: v.me?.displayName ?? v.actor?.name ?? "",
});

const answer = async (v: Viewer) => NextResponse.json({ ok: true, ...(await race2State(viewerArgs(v), signupOpen(), hours())) }, { headers: NO_STORE });

export async function GET() {
  const viewer = await resolveViewer();
  if (race2ClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  try {
    return await answer(viewer);
  } catch (err) {
    console.error("raceday2: read failed (table pushed?)", err);
    return no("That could not be read just now.", 503);
  }
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/* A racer as sent, cleaned; the form's own words when something is off. */
function racerIn(v: unknown, who: "you" | "partner"): Racer | string {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const p: Racer = {
    name: str(o.name, 60),
    email: str(o.email, 120).toLowerCase(),
    birthday: parseBirthday(o.birthday) ?? "",
    gender: (str(o.gender, 2) as Racer["gender"]) || "",
    shirt: (str(o.shirt, 4) as Racer["shirt"]) || "",
  };
  return racerProblem(p, who) ?? p;
}

class Full extends Error {}

export async function POST(req: Request) {
  const viewer = await resolveViewer();
  if (race2ClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const actor = viewer.actor;
  if (!actor) return no("Sign in first.", 401);
  if (!signupOpen()) return no("Sign-up for race day 2 is closed.", 409);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.");
  const format: RaceFormat | null = body.format === "single" || body.format === "double" ? body.format : null;
  if (!format) return no("Singles or doubles?");
  const limit = await rateLimit({ key: `raceday2:${actor.photographerId}`, limit: 30, windowSec: 3600 });
  if (!limit.ok) return no("Too many changes at once. Try again in a bit.", 429);

  try {
    const rows = await listEntries();
    const own = rows.find((e) => e.userId === actor.photographerId && e.format === format) ?? null;
    const theirs = minesOf(rows, actor.photographerId, actor.email).find((m) => m.format === format && m.asPartner) ?? null;

    if (body.action === "withdraw") {
      if (!own || own.withdrewAt) return no(theirs ? `${theirs.by} signed the two of you up; they can take it out.` : "You are not in that one.", 409);
      await db.rowRaceEntry.update({ where: { id: own.id }, data: { withdrewAt: new Date(), slot: null } });
      await tellOwner("withdrew", own);
      return await answer(viewer);
    }

    if (body.action !== "enter") return no("Say enter or withdraw.");
    if (theirs && !own) return no(`${theirs.by} has you down on their double already.`, 409);
    const me = racerIn(body.me, "you");
    if (typeof me === "string") return no(me);
    let partner: Racer | null = null;
    if (format === "double") {
      const p = racerIn(body.partner, "partner");
      if (typeof p === "string") return no(p);
      if (p.email === me.email || p.email === actor.email.toLowerCase()) return no("Your partner's email is your own.");
      partner = p;
    }
    const waiver = body.waiver === true;
    const live = own && !own.withdrewAt ? own : null;
    const what: "new" | "changed" = live ? "changed" : "new";

    const data = {
      participantId: viewer.myParticipantId,
      format,
      name: me.name,
      email: me.email,
      birthday: me.birthday,
      gender: me.gender,
      shirt: me.shirt,
      partnerName: partner?.name ?? "",
      partnerEmail: partner?.email ?? "",
      partnerBirthday: partner?.birthday ?? "",
      partnerGender: partner?.gender ?? "",
      partnerShirt: partner?.shirt ?? "",
      withdrewAt: null,
      /* The rower's say-so stamps; it never un-stamps one already ticked. */
      ...(waiver ? { waiverAt: new Date() } : {}),
      /* A new partner has not signed; the same one keeps their tick. */
      ...(own && own.partnerEmail !== (partner?.email ?? "") ? { partnerWaiverAt: null } : {}),
    };

    await db.$transaction(async (tx) => {
      /* The place is only taken if the kind has one: counted inside the
       * transaction, the viewer's own entry not counted twice. */
      const taken = await tx.rowRaceEntry.count({
        where: { race: { in: [RACE2.slug, keyFor("double")] }, format, withdrewAt: null, ...(own ? { NOT: { id: own.id } } : {}) },
      });
      if (taken >= capacityOf(format)) throw new Full();
      if (own) {
        /* Back in after backing out: to the pool, the owner sets the wave again. */
        await tx.rowRaceEntry.update({ where: { id: own.id }, data: { ...data, ...(own.withdrewAt ? { wave: UNSET, slot: null } : {}) } });
      } else {
        await tx.rowRaceEntry.create({ data: { race: keyFor(format), userId: actor.photographerId, wave: UNSET, ...data, waiverAt: waiver ? new Date() : null } });
      }
    });
    /* A re-press of the same entry is not news. */
    const same = live && live.name === me.name && live.partnerName === (partner?.name ?? "") && live.partnerEmail === (partner?.email ?? "");
    if (!same) await tellOwner(what, { name: me.name, email: me.email, format, partnerName: partner?.name ?? "" });
    return await answer(viewer);
  } catch (err) {
    if (err instanceof Full) return no(format === "double" ? "Doubles is full." : "Singles is full.", 409);
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return no("You already have an entry from before. Back out of it first, or ask Mikian.", 409);
    console.error("raceday2: save failed (table pushed?)", err);
    return no("That did not save. Try again.", 503);
  }
}
