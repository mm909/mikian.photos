import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { WANTS_MAX, isTokenShape } from "@/lib/santa";

/* /api/santa/wants — a Secret Santa member saves their list (owner,
 * 2026-11-29: "a free form text box of entering things or items that you
 * care about"). No sign-in: the token from their email link is the key.
 * The page saves as they type (debounced) and on blur, so the limits are
 * loose — enough for a long typing session, not for a script. Not a
 * sign-up, so no owner email on save. */

export const runtime = "nodejs";

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  const ip = await rateLimit({ key: `santa-wants-ip:${clientIp(req)}`, limit: 600, windowSec: 3600 });
  if (!ip.ok) return bad("Slow down a moment — try again shortly.", 429);

  let body: Record<string, unknown> = {};
  try {
    const b = (await req.json()) as unknown;
    if (b && typeof b === "object") body = b as Record<string, unknown>;
  } catch {
    return bad("invalid JSON body");
  }
  const token = typeof body.token === "string" ? body.token : "";
  if (!isTokenShape(token)) return bad("Not found", 404);
  if (typeof body.wants !== "string") return bad("wants must be text");
  const wants = body.wants.replace(/\r\n/g, "\n").slice(0, WANTS_MAX);

  const per = await rateLimit({ key: `santa-wants:${token}`, limit: 300, windowSec: 3600 });
  if (!per.ok) return bad("Slow down a moment — try again shortly.", 429);

  try {
    const m = await db.santaMember.findUnique({ where: { token }, select: { id: true } });
    if (!m) return bad("Not found", 404);
    const saved = await db.santaMember.update({
      where: { id: m.id },
      data: { wants, wantsUpdatedAt: new Date() },
      select: { wantsUpdatedAt: true },
    });
    return NextResponse.json({ ok: true, savedAt: saved.wantsUpdatedAt?.toISOString() ?? null });
  } catch (err) {
    console.error("santa wants save failed", err);
    return bad("Couldn't save — try again.", 500);
  }
}
