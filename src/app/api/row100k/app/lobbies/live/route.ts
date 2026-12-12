import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { LOBBY_BASE, OPEN_AFTER_MS, lobbiesClosedTo, mayView } from "@/app/row100k/lobbies";
import { boatLine, putLine, simSnapshot, snapOf } from "@/app/row100k/raceday2Live";
import { asRower, no } from "../../social";

/* A LOBBY'S RACE, LIVE: race day's live store (raceday2Live.ts) under LOBBY_BASE + the lobby's
 * number, read and written as a wave's is. GET ?id= (and &k= for one boat, &sim= for the owner's
 * made-up field); POST { id, m, t, spm, pace, ended, watts, hr, curve } from a member's PM5 every
 * two seconds. A member's result is kept on their membership when they finish. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const num = (v: unknown, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
};
const SEL = { id: true, num: true, hostId: true, title: true, startsAt: true, meters: true, private: true, passHash: true, cancelledAt: true } as const;

export async function GET(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (lobbiesClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const q = new URL(req.url).searchParams;
  const l = await db.rowLobby.findUnique({ where: { id: q.get("id") ?? "" }, select: SEL });
  if (!l || l.cancelledAt || !(await mayView(l, me.id))) return no("That lobby is gone.", 404);
  const n = LOBBY_BASE + l.num;
  if (q.get("sim") && viewer.isAdmin) {
    const snap = simSnapshot(n, Math.round(num(q.get("sim"), 1, 2000)), Number(q.get("start")) || Date.now() + 10_000, num(q.get("speed") ?? 1, 1, 60), undefined, { title: l.title, meters: l.meters });
    return NextResponse.json({ ok: true, ...snap }, { headers: NO_STORE });
  }
  const k = q.get("k");
  if (k) {
    const line = await boatLine(n, k);
    return line ? NextResponse.json({ ok: true, line, now: Date.now() }, { headers: NO_STORE }) : no("Not on the water.", 404);
  }
  const snap = await snapOf(n, { format: "single", title: l.title, startsAt: l.startsAt.getTime(), meters: l.meters });
  return NextResponse.json({ ok: true, ...snap, me: `l:${me.id}` }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const { viewer, me } = got;
  if (lobbiesClosedTo(viewer.isAdmin)) return no("Not found.", 404);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("Send JSON.", 400);
  const l = await db.rowLobby.findUnique({ where: { id: String(body.id ?? "") }, select: SEL });
  if (!l || l.cancelledAt) return no("That lobby is gone.", 404);
  const at = l.startsAt.getTime();
  if (Date.now() < at - 20 * 60_000 || Date.now() > at + OPEN_AFTER_MS) return no("That lobby is not on the water.", 409);
  const m = await db.rowLobbyMember.findFirst({ where: { lobbyId: l.id, participantId: me.id, joinedAt: { not: null } } });
  if (!m) return no("Join it first.", 403);
  const rl = await rateLimit({ key: `lobby-live:${me.id}`, limit: 90, windowSec: 60 });
  if (!rl.ok) return no("Slow down.", 429);
  const n = LOBBY_BASE + l.num;
  const meters = num(body.m, 0, l.meters);
  const t = num(body.t, 0, 4 * 3600);
  const ended = body.ended === true || meters >= l.meters;
  await putLine(n, {
    k: `l:${me.id}`,
    name: me.displayName,
    room: false,
    m: meters,
    t,
    spm: Math.round(num(body.spm, 0, 80)),
    pace: num(body.pace, 0, 600),
    ended,
    at: Date.now(),
    watts: Math.round(num(body.watts, 0, 2000)),
    hr: body.hr == null ? null : Math.round(num(body.hr, 0, 250)),
    curve: Array.isArray(body.curve) ? (body.curve as unknown[]).slice(0, 48).map((x) => Math.round(num(x, 0, 2000))) : [],
  });
  /* The result, kept for the rower's history once they are home. */
  if (ended && m.seconds === null) await db.rowLobbyMember.update({ where: { lobbyId_participantId: { lobbyId: l.id, participantId: me.id } }, data: { meters: Math.round(meters), seconds: t, finishedAt: new Date() } });
  const snap = await snapOf(n, { format: "single", title: l.title, startsAt: at, meters: l.meters });
  return NextResponse.json({ ok: true, me: `l:${me.id}`, kept: true, ...snap }, { headers: NO_STORE });
}
