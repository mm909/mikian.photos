import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";
import { resolveViewer } from "@/lib/row100kViewer";
import { RACE2, waveOf } from "@/app/row100k/raceday2";
import { TEST_WAVE, asDev, lineAsDev, simK, simState, testWaveOn } from "@/app/row100k/devSims";
import { asWho, testSnapshot, simLine, trailOf, boatFull, boatLine, pidOf, putStrokes, strokesOf, liveBackend, overlayKey, putLine, racerFor, remoteCap, remoteClosedTo, simSnapshot, snapshot, waveWindow } from "@/app/row100k/raceday2Live";

/* RACE DAY 2, LIVE (raceday2Live.ts). In development: the owner's alone in production.
 *
 * GET  ?wave=N                    the wave as everyone sees it: the gun, the boats in order
 *      ?wave=N&k=KEY[&from=S]      one boat in full (watts, heart rate, the last force curve) and
 *                                  its strokes from stroke S on (every stroke, 12-14)
 *      &key=OVERLAY                the stream's overlay, which is not signed in (overlayKey)
 *      ?wave=N&sim=200&start=MS&speed=K   the owner's made-up field of 200, gun at MS
 * POST { wave, m, t, spm, pace, ended, pid, strokes }   from the phone on a racer's PM5, a stroke
 *                                          at a time (no more than one a second)
 *                                          while their wave is on the water; answered with
 *                                          the snapshot, so one call does both
 * A racer is anyone with a room entry in that wave or a remote entry that picked it; the owner
 * may say where he is in any wave at any hour (testing). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const no = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });
const num = (v: unknown, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
};

export async function GET(req: Request) {
  const viewer = await resolveViewer();
  const q = new URL(req.url).searchParams;
  if (remoteClosedTo(viewer.isAdmin) && q.get("key") !== overlayKey()) return no("Not found.", 404);
  const n = Number(q.get("wave"));
  /* THE TEST WAVE (devSims.ts TestWave): an admin's alone, never the overlay's key nor anyone else's. */
  if (n === TEST_WAVE) {
    const t = viewer.isAdmin ? (await simState()).test : undefined;
    if (!testWaveOn(t)) return no("No such wave.", 404);
    const k = q.get("k");
    if (k?.startsWith("dev:")) {
      const line = lineAsDev(simLine(n, simK(k), t.start, 1, RACE2.meters, num(q.get("from") ?? 0, 0, 20_000)));
      return line ? NextResponse.json({ ok: true, line, now: Date.now() }, { headers: NO_STORE }) : no("Not on the water.", 404);
    }
    try {
      if (k) {
        const line = await boatFull(n, k, num(q.get("from") ?? 0, 0, 20_000), undefined, q.get("strokes") !== "0");
        return line ? NextResponse.json({ ok: true, line, now: Date.now() }, { headers: NO_STORE }) : no("Not on the water.", 404);
      }
      return NextResponse.json({ ok: true, ...(await testSnapshot(n, t)), test: true }, { headers: NO_STORE });
    } catch (err) {
      console.error("raceday2 live: test wave read failed", err);
      return no("The race could not be read just now.", 503);
    }
  }
  if (!waveOf(n)) return no("No such wave.", 404);
  /* A made-up field: the owner, local dev, or the overlay's key (its preview from the app, 2026-12-12). */
  if (q.get("sim") && q.get("k") && (viewer.isAdmin || process.env.NODE_ENV !== "production")) {
    const line = simLine(n, q.get("k") ?? "", Number(q.get("start")) || Date.now(), num(q.get("speed") ?? 1, 1, 60), RACE2.meters, num(q.get("from") ?? 0, 0, 20_000));
    return line ? NextResponse.json({ ok: true, line, now: Date.now() }, { headers: NO_STORE }) : no("Not on the water.", 404);
  }
  if (q.get("sim") && (viewer.isAdmin || process.env.NODE_ENV !== "production" || q.get("key") === overlayKey())) {
    const snap = simSnapshot(n, Math.round(num(q.get("sim"), 1, 2000)), Number(q.get("start")) || Date.now() + 10_000, num(q.get("speed") ?? 1, 1, 60));
    return NextResponse.json({ ok: true, ...snap, backend: liveBackend(), cap: remoteCap() }, { headers: NO_STORE });
  }
  /* THE DEV APP'S RACE DAY (row100k/devSims.ts): the simulated wave, made up off its gun, for an admin,
     and for the TV board and the stream overlay opened by the key (owner, 2026-12-15: "when I go to
     settings and then click the TV link, it still says boats come onto the water ... the stream
     overlay, probably says the same thing"). The key's only while the switch is less than two hours
     old, so a switch left on never reaches the real night's screens. */
  const keyed = q.get("key") === overlayKey();
  const sw = (viewer.isAdmin || keyed) && !q.get("sim") ? (await simState()).wave : undefined;
  const devSim = sw && (viewer.isAdmin || Date.now() - sw.start < 2 * 3600_000) ? sw : undefined;
  if (devSim && devSim.n === n) {
    const k = q.get("k");
    if (k) {
      const line = lineAsDev(simLine(n, simK(k), devSim.start, 1, RACE2.meters));
      return line ? NextResponse.json({ ok: true, line, now: Date.now() }, { headers: NO_STORE }) : no("Not on the water.", 404);
    }
    const snap = simSnapshot(n, 300, devSim.start, 1);
    return NextResponse.json({ ok: true, ...(snap ? asDev(snap) : {}), sim: false, backend: liveBackend(), cap: remoteCap() }, { headers: NO_STORE });
  }
  try {
    const k = q.get("k");
    if (k) {
      const line = await boatFull(n, k, num(q.get("from") ?? 0, 0, 20_000), undefined, q.get("strokes") !== "0");
      return line ? NextResponse.json({ ok: true, line, now: Date.now() }, { headers: NO_STORE }) : no("Not on the water.", 404);
    }
    const snap = await snapshot(n);
    return NextResponse.json({ ok: true, ...snap, ...(viewer.isAdmin ? { backend: liveBackend(), cap: remoteCap(), overlay: `/raceday2/live?overlay=1&wave=${n}&key=${overlayKey()}` } : {}) }, { headers: NO_STORE });
  } catch (err) {
    console.error("raceday2 live: read failed", err);
    return no("The race could not be read just now.", 503);
  }
}

export async function POST(req: Request) {
  const viewer = await resolveViewer();
  if (remoteClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const actor = viewer.actor;
  if (!actor) return no("Sign in first.", 401);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.");
  const n = Number(body.wave);
  /* The test wave takes words from an admin's phone alone (devSims.ts TestWave). */
  const test = n === TEST_WAVE && viewer.isAdmin ? (await simState()).test : undefined;
  if (n === TEST_WAVE && !testWaveOn(test)) return no("No such wave.", 404);
  const win = testWaveOn(test) ? { open: true, at: test.start } : waveWindow(n);
  if (!win) return no("No such wave.", 404);
  if (!win.open && !viewer.isAdmin) return no("That wave is not on the water.", 409);
  /* Two seconds a word; a phone that says it faster is answered, not kept. */
  const rl = await rateLimit({ key: `raceday2-live:${actor.photographerId}`, limit: typeof body.as === "string" && viewer.isAdmin ? 900 : 90, windowSec: 60 });
  if (!rl.ok) return no("Slow down.", 429);
  try {
    /* THE ROOM'S ERGS ON THE OWNER'S PHONE (owner, 2026-12-12: "I connect to all 10 of the rowers
       with just my phone ... I can still assign them to rowers"): his phone says where each room
       erg is, as the entry on it (`as`: "e:<entry id>"). */
    /* 12-15: anyone on ROW by number (n:), or a name typed in (t:), as well as a room entry (e:). */
    const as = typeof body.as === "string" && /^[ent]:/.test(body.as) && viewer.isAdmin ? body.as.slice(0, 60) : null;
    const who = as ? await asWho(n, as) : await racerFor(n, { userId: actor.photographerId, email: actor.email, isAdmin: viewer.isAdmin, name: viewer.me?.displayName ?? actor.name ?? "", participantId: viewer.myParticipantId });
    if (!who) return no("You are not in that wave.", 403);
    const put = await putLine(n, {
      ...who,
      m: num(body.m, 0, RACE2.meters),
      t: num(body.t, 0, 3 * 3600),
      spm: Math.round(num(body.spm, 0, 80)),
      pace: num(body.pace, 0, 600),
      ended: body.ended === true,
      at: Date.now(),
      watts: Math.round(num(body.watts, 0, 2000)),
      hr: body.hr == null ? null : Math.round(num(body.hr, 0, 250)),
      curve: Array.isArray(body.curve) ? (body.curve as unknown[]).slice(0, 64).map((x) => Math.round(num(x, 0, 2000))) : [],
      trail: trailOf(body.trail),
      pid: pidOf(body.pid),
    });
    if (put === "ok") await putStrokes(n, who.k, pidOf(body.pid), strokesOf(body.strokes));
    const snap = testWaveOn(test) ? await testSnapshot(n, test) : await snapshot(n);
    return NextResponse.json({ ok: true, me: who.k, kept: put === "ok", ...snap }, { headers: NO_STORE });
  } catch (err) {
    console.error("raceday2 live: write failed", err);
    return no("That didn't reach the race. Rowing on.", 503);
  }
}
