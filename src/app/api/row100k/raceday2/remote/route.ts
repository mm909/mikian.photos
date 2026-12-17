import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { resolveViewer } from "@/lib/row100kViewer";
import { RACE2, clock, isGender, signupOpen } from "@/app/row100k/raceday2";
import { listRemote, remoteClosedTo, remoteWaves, tellOwnerRemote } from "@/app/row100k/raceday2Live";
import { waveLobbiesOf, wavesHidden } from "@/app/row100k/lobbies";
import { TEST_WAVE, simState, testWaveOn } from "@/app/row100k/devSims";

/* RACE DAY 2, RACE FROM ANYWHERE (raceday2Live.ts). Live for every signed-in rower (12-17).
 *
 * GET   { ok, open, waves: [{ n, format, at, time, full, past }], mine: { name, email, gender, waves } | null }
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

/* The account's name (the rower's full name, else their display name, else the account's) and
 * address: who a remote racer races as. */
async function accountOf(userId: string): Promise<{ name: string; email: string }> {
  const [u, p] = await Promise.all([
    db.photographer.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
    db.rowParticipant.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { fullName: true, displayName: true } }),
  ]);
  return { name: (p?.fullName || p?.displayName || u?.name || "Rower").trim(), email: (u?.email ?? "").toLowerCase() };
}

/* THE WAVE'S RACE KNOWS (12-17, with race from anywhere live): each wave is an ordinary race (lobbies.ts
 * waveLobbiesOf), so opting in to a wave here is opting in to its race, and leaving it here leaves it there.
 * Only the waves this save changed, and only ones still to come; a race that cannot be told never fails the
 * save (the race's own room has OPT IN). */
async function tellWaves(participantId: string | null, was: number[], now: number[]): Promise<void> {
  if (!participantId) return;
  try {
    const races = await waveLobbiesOf(RACE2.slug);
    for (const w of RACE2.waves) {
      const lobbyId = races.get(w.n);
      if (!lobbyId || Date.now() > w.at - 30_000 || was.includes(w.n) === now.includes(w.n)) continue;
      const key = { lobbyId_participantId: { lobbyId, participantId } };
      if (now.includes(w.n)) await db.rowLobbyMember.upsert({ where: key, create: { lobbyId, participantId, joinedAt: new Date() }, update: { joinedAt: new Date(), declinedAt: null } });
      else await db.rowLobbyMember.updateMany({ where: { lobbyId, participantId }, data: { joinedAt: null } });
    }
  } catch (err) {
    console.error("raceday2 remote: the wave's race was not told", err);
  }
}

async function answer(userId: string | null, isAdmin = false) {
  const rows = await listRemote();
  /* THE DEV APP'S RACE DAY (row100k/devSims.ts): for an admin, the simulated wave is on the water. */
  const sims = isAdmin ? await simState() : {};
  const sim = sims.wave;
  /* THE TEST WAVE (devSims.ts TestWave): listed to an admin alone, after the night's four, `test`. */
  const test = isAdmin && testWaveOn(sims.test) ? sims.test : undefined;
  const mine = userId ? rows.find((x) => x.userId === userId && !x.withdrewAt) ?? null : null;
  /* 12-16b: a wave made a race (lobbies.ts waveLobbiesOf, scripts/raceday-waves.mjs) carries its race's id. */
  /* Hidden till closer to the night (lobbies.ts wavesHidden): no wave opens its race yet. */
  const races = wavesHidden(isAdmin) ? new Map<number, string>() : await waveLobbiesOf(RACE2.slug).catch(() => new Map<number, string>());
  return NextResponse.json(
    {
      ok: true,
      open: signupOpen(),
      meters: RACE2.meters,
      waves: [
        ...remoteWaves(rows).map(({ remote: _r, ...w }) => ({ ...(sim && w.n === sim.n ? { ...w, at: sim.start } : w), ...(races.has(w.n) ? { lobby: races.get(w.n) } : {}) })),
        ...(test ? [{ n: TEST_WAVE, format: test.format, at: test.start, time: clock(test.start), full: false, test: true }] : []),
      ],
      ...(test ? { testIn: !!userId && test.in.includes(userId) } : {}),
      mine: mine ? { kind: mine.kind, name: mine.name, email: mine.email, gender: mine.gender, partnerName: mine.partnerName, partnerEmail: mine.partnerEmail, partnerGender: mine.partnerGender, team: mine.team, waves: mine.waves } : null,
      /* Who they race as: the account, not typed (12-14). */
      me: userId ? await accountOf(userId) : null,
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
      await tellWaves(viewer.myParticipantId, own.waves, []);
      await tellOwnerRemote("withdrew", own);
      return await answer(actor.photographerId, viewer.isAdmin);
    }
    if (body.action !== "enter") return no("Say enter or withdraw.");
    /* NAME AND EMAIL ARE THE ACCOUNT'S (owner, 2026-12-14: "the name and email should actually be
     * auto filled (they dont need to and cant change it b/c to opt in they need an account"). A
     * double gives its team name and Men's, Women's or Mixed; no partner's details. */
    const acct = await accountOf(actor.photographerId);
    const name = acct.name;
    const email = acct.email;
    const kind = body.kind === "double" ? "double" : "single";
    const gender = str(body.gender, 2);
    if (kind === "single" ? !isGender(gender) : !["F", "M", "X"].includes(gender)) return no(kind === "single" ? "Pick women or men." : "Pick men's, women's or mixed.");
    const team = kind === "double" ? str(body.team, 40) : "";
    if (kind === "double" && team.length < 2) return no("Give your team a name.");
    const partnerName = "";
    const partnerEmail = "";
    const partnerGender = "";
    const picked = [...new Set((Array.isArray(body.waves) ? body.waves : []).map(Number))].filter((n) => RACE2.waves.some((w) => w.n === n && w.format === kind)).sort();
    if (!picked.length) return no("Pick a wave.");
    /* The soft cap: a wave they are not already in that is full refuses them. */
    const had = own && !own.withdrewAt ? own.waves : [];
    const full = remoteWaves(rows.filter((x) => x.id !== own?.id)).filter((w) => w.full && picked.includes(w.n) && !had.includes(w.n));
    if (full[0]?.past) return no(`Wave ${full[0].n} has gone. Pick another.`, 409);
    if (full.length) return no(`Wave ${full[0].n} is full. Pick another.`, 409);
    const data = { participantId: viewer.myParticipantId, kind, name, email, gender, partnerName, partnerEmail, partnerGender, team, waves: picked, withdrewAt: null };
    await db.rowRaceRemote.upsert({ where: { race_userId: { race: RACE2.slug, userId: actor.photographerId } }, create: { race: RACE2.slug, userId: actor.photographerId, ...data }, update: data });
    await tellWaves(viewer.myParticipantId, had, picked);
    await tellOwnerRemote(own && !own.withdrewAt ? "changed" : "new", { name, email, waves: picked, team });
    return await answer(actor.photographerId, viewer.isAdmin);
  } catch (err) {
    console.error("raceday2 remote: save failed", err);
    return no("That didn't save. Try again.", 503);
  }
}
