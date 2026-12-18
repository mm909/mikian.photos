import { db } from "@/lib/db";
import { LOBBY_SEL, SIM_HOST, newCode } from "@/app/row100k/lobbies";
import { SIM_RACE_FIELD, SIM_RACE_FIELDS, TEST_WAVE, forgetSimField, putSimState, simState, testWaveOn } from "@/app/row100k/devSims";
import { EVENTS, rehearsalOf, windowFor } from "@/app/row100k/metersEvent";
import { asRower, no, yes } from "../../social";

/* THE DEV APP'S SIMULATIONS, SWITCHED (row100k/devSims.ts has the why). An admin's alone.
 *
 * GET                                       { solo, lobby, raceday, race }: which are on
 * POST { kind: "solo" | "lobby" | "raceday" | "race", on, title? }
 *   solo     a made-up rower fifteen minutes into a 5K, four from its finish (so the end of a
 *            row is seen soon after it is switched on, 12-15), rowing on a loop
 *   lobby    a public race by "Sim director", its gun two minutes off on the minute (owner,
 *            2026-12-15: "let's simulate a race about to start"), `meters` 1K, 2K or 5K (5K unless
 *            said), title from the phone ("5K at 6:05 PM"); twelve made-up rowers join it over its
 *            last minutes AND the caller may opt in and race it with a PM5 (lobbies/live takes their
 *            lines beside the made-up ones; the race ends and is placed as a real one). Off cancels it
 *   raceday  race day 2's wave 2, eight minutes in
 *   race     a public 10K by "Sim director", 300 (or `field`: 50) on the water, eight minutes in (owner, 2026-12-15:
 *            "simulate a race that has 300 racers in it in the middle of it"); off cancels it
 *   testwave a race day wave of its own, its gun five minutes off (devSims.ts TestWave): an admin
 *            opts in from the race day page and races it with his PM5, the ergs on his phone and a
 *            few made-up rowers. Off takes it off the page; nothing of the night is touched
 *   meters   the Backyard Row meters event (row100k/metersEvent.ts) on a window of its own, with ten
 *            made-up rowers: `when` "soon" (opens in a minute), "open" (forty minutes in, unless said),
 *            "long" (five hours in) or "over". Off puts it back. Nothing but this switch is written
 * POST { kind: "testwave-in", on }   the caller in or out of the test wave (kept in the switch) */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function view(userId = "") {
  const s = await simState();
  const t = testWaveOn(s.test) ? s.test : null;
  const l = s.lobby ? await db.rowLobby.findUnique({ where: { id: s.lobby }, select: LOBBY_SEL }) : null;
  const lobbyOn = !!l && !l.cancelledAt && Date.now() < l.startsAt.getTime() + 60 * 60_000;
  const r = s.race ? await db.rowLobby.findUnique({ where: { id: s.race }, select: LOBBY_SEL }) : null;
  const raceOn = !!r && !r.cancelledAt && Date.now() < r.startsAt.getTime() + 60 * 60_000;
  const m = rehearsalOf(s.meters, await windowFor(EVENTS[0]));
  return { meters: m ? { state: m.state, start: m.start } : null, race: raceOn ? { id: r!.id, title: r!.title, startsAt: r!.startsAt.getTime(), field: SIM_RACE_FIELDS.includes(s.raceField ?? 0) ? s.raceField : SIM_RACE_FIELD } : null, solo: !!s.solo, lobby: lobbyOn ? { id: l!.id, title: l!.title, startsAt: l!.startsAt.getTime(), meters: l!.meters } : null, raceday: s.wave ? { wave: s.wave.n, start: s.wave.start } : null, testwave: t ? { wave: TEST_WAVE, start: t.start, format: t.format, in: t.in.length, mine: !!userId && t.in.includes(userId) } : null };
}

export async function GET() {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  if (!got.viewer.isAdmin) return no("Not found.", 404);
  return yes(await view(got.viewer.actor?.photographerId ?? ""));
}

export async function POST(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  if (!got.viewer.isAdmin) return no("Not found.", 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.", 400);
  const on = body.on === true;
  const s = await simState();
  /* `piece: "free"` (12-15): the same rower with no target set, for the watch screen's just-row bar. */
  if (body.kind === "solo") s.solo = on ? { start: Date.now() - 15 * 60_000, ...(body.piece === "free" ? { piece: "free" } : {}) } : undefined;
  else if (body.kind === "raceday") s.wave = on ? { n: 2, start: Date.now() - 8 * 60_000 } : undefined;
  else if (body.kind === "testwave") s.test = on ? { start: Math.ceil((Date.now() + 5 * 60_000) / 60_000) * 60_000, format: body.format === "double" ? "double" : "single", in: [] } : undefined;
  else if (body.kind === "meters") {
    const now = Date.now();
    const when = typeof body.when === "string" ? body.when : "open";
    s.meters = !on ? undefined : when === "soon" ? { at: now, start: now + 60_000 } : when === "long" ? { at: now, start: now - 5 * 3_600_000 } : when === "over" ? { at: now, start: now - 5 * 3_600_000, end: now - 60_000 } : { at: now, start: now - 40 * 60_000 };
  }
  else if (body.kind === "testwave-in") {
    const me = got.viewer.actor?.photographerId ?? "";
    if (!testWaveOn(s.test) || !me) return no("The test wave is off.", 409);
    s.test = { ...s.test, in: on ? [...new Set([...s.test.in, me])] : s.test.in.filter((x) => x !== me) };
  }
  else if (body.kind === "lobby") {
    if (s.lobby) await db.rowLobby.updateMany({ where: { id: s.lobby, hostId: SIM_HOST }, data: { cancelledAt: new Date() } });
    s.lobby = undefined;
    if (on) {
      const startsAt = new Date(Math.ceil((Date.now() + 2 * 60_000) / 60_000) * 60_000);
      const meters = [1000, 2000, 5000].includes(Number(body.meters)) ? Number(body.meters) : 5000;
      const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 40) : `${meters / 1000}K`;
      const l = await db.rowLobby.create({ data: { hostId: SIM_HOST, title, startsAt, meters, private: false, code: await newCode() } });
      await db.rowLobbyHeat.create({ data: { lobbyId: l.id, n: 1, meters, startsAt } });
      s.lobby = l.id;
    }
  } else if (body.kind === "race") {
    if (s.race) await db.rowLobby.updateMany({ where: { id: s.race, hostId: SIM_HOST }, data: { cancelledAt: new Date() } });
    s.race = undefined;
    s.raceField = undefined;
    if (on) {
      /* 12-16c: `field` 50 or 300 (300 unless said), the watching screen with many racers. */
      if (SIM_RACE_FIELDS.includes(Number(body.field)) && Number(body.field) !== SIM_RACE_FIELD) s.raceField = Number(body.field);
      /* Eight minutes in, as the race screen's old RACING button was; a 10K, so it is still going
         half an hour later. */
      const startsAt = new Date(Date.now() - 8 * 60_000);
      const l = await db.rowLobby.create({ data: { hostId: SIM_HOST, title: "10K · Sim", startsAt, meters: 10_000, private: false, code: await newCode() } });
      await db.rowLobbyHeat.create({ data: { lobbyId: l.id, n: 1, meters: 10_000, startsAt } });
      s.race = l.id;
    }
  } else return no("Say solo, lobby, raceday, race, testwave or meters.", 400);
  await putSimState(s);
  forgetSimField();
  return yes(await view(got.viewer.actor?.photographerId ?? ""));
}
