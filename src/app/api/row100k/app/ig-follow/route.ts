import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";
import { resolveViewer } from "@/lib/row100kViewer";

/* INSTAGRAM TO FOLLOW, the owner's alone (owner, 2026-12-01: "a page for this user has signed up
 * for Rowtember, but ... we are not following them on the Rowtember page"). GET: every rower with
 * an Instagram handle that @rowtember has not been marked as following (RowIgFollowed), newest
 * rower first. POST { participantId, followed }: marks or unmarks one. Instagram itself is never
 * asked: it does not say whom an account follows. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

export async function GET() {
  const v = await resolveViewer();
  if (!v.actor || !v.isAdmin) return no("Not here.", 404);
  const [rows, done] = await Promise.all([
    db.rowParticipant.findMany({ where: { challenge: CHALLENGE, instagram: { not: "" } }, orderBy: { rowerNumber: "desc" }, select: { id: true, rowerNumber: true, displayName: true, instagram: true } }),
    db.rowIgFollowed.findMany({ select: { participantId: true, handle: true } }),
  ]);
  const had = new Map(done.map((d) => [d.participantId, d.handle.toLowerCase()]));
  const toFollow = rows.filter((r) => had.get(r.id) !== r.instagram.toLowerCase()).map((r) => ({ id: r.id, rowerNumber: r.rowerNumber, name: r.displayName, instagram: r.instagram }));
  return NextResponse.json({ ok: true, toFollow, followed: rows.length - toFollow.length }, { headers: NO_STORE });
}

export async function POST(req: Request) {
  const v = await resolveViewer();
  if (!v.actor || !v.isAdmin) return no("Not here.", 404);
  const body = (await req.json().catch(() => ({}))) as { participantId?: unknown; followed?: unknown };
  if (typeof body.participantId !== "string") return no("Which rower?", 400);
  const p = await db.rowParticipant.findUnique({ where: { id: body.participantId }, select: { id: true, instagram: true } });
  if (!p) return no("No such rower.", 404);
  if (body.followed === false) await db.rowIgFollowed.deleteMany({ where: { participantId: p.id } });
  else await db.rowIgFollowed.upsert({ where: { participantId: p.id }, create: { participantId: p.id, handle: p.instagram }, update: { handle: p.instagram } });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
