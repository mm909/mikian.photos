import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { SIM_HOST, heatKey, heatOf, seriesNowOf } from "@/app/row100k/lobbies";
import { asRace, lineAsDev, simFieldOf, simK } from "@/app/row100k/devSims";
import { boatFull, simLine, simSnapshot, snapOf } from "@/app/row100k/raceday2Live";
import { raceCode, raceScreenKey } from "@/app/row100k/raceScreen";

/* A RACE'S SCREEN, READ (raceScreen.ts): the TV board and the stream overlay of one race (a lobby),
 * which are not signed in and so carry the race's key instead.
 *
 * GET ?id=LOBBY&key=KEY                          the race as everyone sees it (the Wall's snapshot)
 *     ?id=LOBBY&key=KEY&sim=N&start=MS&speed=K   a made-up field of N, gun at MS, to preview it
 *     ?id=LOBBY&key=KEY&k=BOAT                    one racer's line: watts and the force curve of their last
 *                                                stroke (a racer's shared telemetry, race/[code]?racer=)
 * 404 when the race is gone (cancelled) or the key is wrong. Always the heat on the water now (owner,
 * 2026-12-14: "the viewers of the race are always just viewing whatever the current live status
 * is"), with `heat`; the simulator's race (lobbies.ts SIM_HOST) is made up off its gun, 12 or the
 * 300 of Settings › Developer › Simulations (devSims.ts simFieldOf), with no live store read. A
 * repeating race's board is the hour on now or next (lobbies.ts seriesNowOf), whichever hour's link
 * it was opened from. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const no = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });
const num = (v: unknown, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
};
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const id = q.get("id") ?? "";
  if (!id || !same(q.get("key") ?? "", raceScreenKey(id))) return no("Not found.", 404);
  const sel = { id: true, num: true, title: true, startsAt: true, meters: true, cancelledAt: true, code: true, heat: true, hostId: true } as const;
  const asked = await db.rowLobby.findUnique({ where: { id }, select: sel });
  if (!asked || asked.cancelledAt) return no("That race is gone.", 404);
  const nowId = await seriesNowOf(asked);
  const l = nowId === asked.id ? asked : ((await db.rowLobby.findUnique({ where: { id: nowId }, select: sel })) ?? asked);
  const heat = heatOf(l);
  const n = heatKey(l.num, heat);
  const code = raceCode(l);
  const k = (q.get("k") ?? "").slice(0, 60);
  if (k && !q.get("sim")) {
    const line = l.hostId === SIM_HOST ? lineAsDev(simLine(n, simK(k), l.startsAt.getTime(), 1, l.meters)) : await boatFull(n, k, 0, undefined, false).catch(() => null);
    if (!line) return no("Not on the water.", 404);
    /* No heart rate on a page anyone with the link can open. */
    return NextResponse.json({ ok: true, line: { k: line.k, watts: line.watts ?? null, spm: line.spm, curve: line.curve ?? [] }, now: Date.now() }, { headers: NO_STORE });
  }
  if (q.get("sim") || l.hostId === SIM_HOST) {
    const own = l.hostId === SIM_HOST && !q.get("sim");
    const snap = simSnapshot(n, own ? await simFieldOf(l.id) : Math.round(num(q.get("sim"), 1, 2000)), own ? l.startsAt.getTime() : Number(q.get("start")) || Date.now() + 10_000, own ? 1 : num(q.get("speed") ?? 1, 1, 60), undefined, { title: l.title, meters: l.meters });
    return NextResponse.json({ ok: true, ...(snap && own ? asRace(snap) : snap), sim: !own, code, heat }, { headers: NO_STORE });
  }
  try {
    const snap = await snapOf(n, { format: "single", title: l.title, startsAt: l.startsAt.getTime(), meters: l.meters });
    return NextResponse.json({ ok: true, ...snap, code, heat }, { headers: NO_STORE });
  } catch (err) {
    console.error("race screen: read failed", err);
    return no("The race could not be read just now.", 503);
  }
}
