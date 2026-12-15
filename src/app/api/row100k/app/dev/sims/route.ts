import { db } from "@/lib/db";
import { LOBBY_SEL, SIM_HOST, newCode } from "@/app/row100k/lobbies";
import { SIM_RACE_FIELD, forgetSimField, putSimState, simState } from "@/app/row100k/devSims";
import { asRower, no, yes } from "../../social";

/* THE DEV APP'S SIMULATIONS, SWITCHED (row100k/devSims.ts has the why). An admin's alone.
 *
 * GET                                       { solo, lobby, raceday, race }: which are on
 * POST { kind: "solo" | "lobby" | "raceday" | "race", on, title? }
 *   solo     a made-up rower fifteen minutes into a 5K, four from its finish (so the end of a
 *            row is seen soon after it is switched on, 12-15), rowing on a loop
 *   lobby    a public race by "Sim director", its gun four minutes off (title from the phone,
 *            "5K at 6:05 PM", the phone knowing the hour); off cancels it
 *   raceday  race day 2's wave 2, eight minutes in
 *   race     a public 10K by "Sim director", 300 on the water, eight minutes in (owner, 2026-12-15:
 *            "simulate a race that has 300 racers in it in the middle of it"); off cancels it */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function view() {
  const s = await simState();
  const l = s.lobby ? await db.rowLobby.findUnique({ where: { id: s.lobby }, select: LOBBY_SEL }) : null;
  const lobbyOn = !!l && !l.cancelledAt && Date.now() < l.startsAt.getTime() + 60 * 60_000;
  const r = s.race ? await db.rowLobby.findUnique({ where: { id: s.race }, select: LOBBY_SEL }) : null;
  const raceOn = !!r && !r.cancelledAt && Date.now() < r.startsAt.getTime() + 60 * 60_000;
  return { race: raceOn ? { id: r!.id, title: r!.title, startsAt: r!.startsAt.getTime(), field: SIM_RACE_FIELD } : null, solo: !!s.solo, lobby: lobbyOn ? { id: l!.id, title: l!.title, startsAt: l!.startsAt.getTime() } : null, raceday: s.wave ? { wave: s.wave.n, start: s.wave.start } : null };
}

export async function GET() {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  if (!got.viewer.isAdmin) return no("Not found.", 404);
  return yes(await view());
}

export async function POST(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  if (!got.viewer.isAdmin) return no("Not found.", 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.", 400);
  const on = body.on === true;
  const s = await simState();
  if (body.kind === "solo") s.solo = on ? { start: Date.now() - 15 * 60_000 } : undefined;
  else if (body.kind === "raceday") s.wave = on ? { n: 2, start: Date.now() - 8 * 60_000 } : undefined;
  else if (body.kind === "lobby") {
    if (s.lobby) await db.rowLobby.updateMany({ where: { id: s.lobby, hostId: SIM_HOST }, data: { cancelledAt: new Date() } });
    s.lobby = undefined;
    if (on) {
      const startsAt = new Date(Math.ceil((Date.now() + 4 * 60_000) / 60_000) * 60_000);
      const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 40) : "5K";
      const l = await db.rowLobby.create({ data: { hostId: SIM_HOST, title, startsAt, meters: 5000, private: false, code: await newCode() } });
      await db.rowLobbyHeat.create({ data: { lobbyId: l.id, n: 1, meters: 5000, startsAt } });
      s.lobby = l.id;
    }
  } else if (body.kind === "race") {
    if (s.race) await db.rowLobby.updateMany({ where: { id: s.race, hostId: SIM_HOST }, data: { cancelledAt: new Date() } });
    s.race = undefined;
    if (on) {
      /* Eight minutes in, as the race screen's old RACING button was; a 10K, so it is still going
         half an hour later. */
      const startsAt = new Date(Date.now() - 8 * 60_000);
      const l = await db.rowLobby.create({ data: { hostId: SIM_HOST, title: "10K · Sim", startsAt, meters: 10_000, private: false, code: await newCode() } });
      await db.rowLobbyHeat.create({ data: { lobbyId: l.id, n: 1, meters: 10_000, startsAt } });
      s.race = l.id;
    }
  } else return no("Say solo, lobby, raceday or race.", 400);
  await putSimState(s);
  forgetSimField();
  return yes(await view());
}
