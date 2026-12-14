import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { resolveViewer } from "@/lib/row100kViewer";
import { RACE2, isEmail, isGender, signupOpen } from "@/app/row100k/raceday2";
import { listRemote, remoteClosedTo, remoteWaves, tellOwnerRemote } from "@/app/row100k/raceday2Live";
import { simState } from "@/app/row100k/devSims";

/* RACE DAY 2, REMOTE (raceday2Live.ts). In development: the owner's alone in production.
 *
 * GET   { ok, open, waves: [{ n, format, at, time, full }], mine: { name, email, gender, waves } | null }
 * POST  { action: "enter", kind, name, email, gender, partner?: { name, email, gender }, waves: [1..4] }
 *       one or more waves of that kind (singles rows the singles waves, a double the doubles
 *       waves, the two of them on one erg at home); a second save changes them
 *       { action: "withdraw" }
 * Every save tells the owner (CLAUDE.md). A wave past the soft cap takes no one new and says
 * only that it is full; the number is never shown. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const no = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

async function answer(userId: string | null, isAdmin = false) {
  const rows = await listRemote();
  /* THE DEV APP'S RACE DAY (row100k/devSims.ts): for an admin, the simulated wave is on the water. */
  const sim = isAdmin ? (await simState()).wave : undefined;
  const mine = userId ? rows.find((x) => x.userId === userId && !x.withdrewAt) ?? null : null;
  return NextResponse.json(
    {
      ok: true,
      open: signupOpen(),
      meters: RACE2.meters,
      waves: remoteWaves(rows).map(({ remote: _r, ...w }) => (sim && w.n === sim.n ? { ...w, at: sim.start } : w)),
      mine: mine ? { kind: mine.kind, name: mine.name, email: mine.email, gender: mine.gender, partnerName: mine.partnerName, partnerEmail: mine.partnerEmail, partnerGender: mine.partnerGender, waves: mine.waves } : null,
    },
    { headers: NO_STORE },
  );
}

export async function GET() {
  const viewer = await resolveViewer();
  if (remoteClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  try {
    return await answer(viewer.actor?.photographerId ?? null, viewer.isAdmin);
  } catch (err) {
    console.error("raceday2 remote: read failed (table pushed?)", err);
    return no("That could not be read just now.", 503);
  }
}

export async function POST(req: Request) {
  const viewer = await resolveViewer();
  if (remoteClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const actor = viewer.actor;
  if (!actor) return no("Sign in first.", 401);
  if (!signupOpen()) return no("Sign-up for race day 2 is closed.", 409);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.");
  const rl = await rateLimit({ key: `raceday2-remote:${actor.photographerId}`, limit: 30, windowSec: 3600 });
  if (!rl.ok) return no("Too many changes at once. Try again in a bit.", 429);
  try {
    const rows = await listRemote();
    const own = rows.find((x) => x.userId === actor.photographerId) ?? null;
    if (body.action === "withdraw") {
      if (!own || own.withdrewAt) return no("You are not racing remote.", 409);
      await db.rowRaceRemote.update({ where: { id: own.id }, data: { withdrewAt: new Date() } });
      await tellOwnerRemote("withdrew", own);
      return await answer(actor.photographerId);
    }
    if (body.action !== "enter") return no("Say enter or withdraw.");
    const name = str(body.name, 60);
    const email = str(body.email, 120).toLowerCase();
    const gender = str(body.gender, 2);
    if (name.split(" ").length < 2) return no("Your first and last name.");
    if (!isEmail(email)) return no("That email doesn't look right.");
    if (!isGender(gender)) return no("Pick women or men.");
    const kind = body.kind === "double" ? "double" : "single";
    const po = (body.partner && typeof body.partner === "object" ? body.partner : {}) as Record<string, unknown>;
    const partnerName = kind === "double" ? str(po.name, 60) : "";
    const partnerEmail = kind === "double" ? str(po.email, 120).toLowerCase() : "";
    if (kind === "double" && partnerName.split(" ").length < 2) return no("Your partner's first and last name.");
    if (kind === "double" && !isEmail(partnerEmail)) return no("Your partner's email doesn't look right.");
    if (kind === "double" && partnerEmail === email) return no("Your partner's email is your own.");
    /* The partner's division too (owner, 2026-12-12: "We only have a spot to fill in the gender of yourself"). */
    const partnerGender = kind === "double" ? str(po.gender, 2) : "";
    if (kind === "double" && !isGender(partnerGender)) return no("Pick women or men for your partner.");
    const picked = [...new Set((Array.isArray(body.waves) ? body.waves : []).map(Number))].filter((n) => RACE2.waves.some((w) => w.n === n && w.format === kind)).sort();
    if (!picked.length) return no("Pick a wave.");
    /* The soft cap: a wave they are not already in that is full refuses them. */
    const had = own && !own.withdrewAt ? own.waves : [];
    const full = remoteWaves(rows.filter((x) => x.id !== own?.id)).filter((w) => w.full && picked.includes(w.n) && !had.includes(w.n));
    if (full.length) return no(`Wave ${full[0].n} is full. Pick another.`, 409);
    const data = { participantId: viewer.myParticipantId, kind, name, email, gender, partnerName, partnerEmail, partnerGender, waves: picked, withdrewAt: null };
    await db.rowRaceRemote.upsert({ where: { race_userId: { race: RACE2.slug, userId: actor.photographerId } }, create: { race: RACE2.slug, userId: actor.photographerId, ...data }, update: data });
    await tellOwnerRemote(own && !own.withdrewAt ? "changed" : "new", { name, email, waves: picked, partnerName });
    return await answer(actor.photographerId);
  } catch (err) {
    console.error("raceday2 remote: save failed", err);
    return no("That didn't save. Try again.", 503);
  }
}
