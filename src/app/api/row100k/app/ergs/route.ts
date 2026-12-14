import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { asRower, no, yes } from "../social";

/* A PM5 THIS PHONE CONNECTED TO (owner, 2026-12-14: "We need to keep track of rowers that we are
 * connected to"). POST { device }: the monitor's name as the phone saw it ("PM5 430123456"), said
 * once a connection, from the rower's own row (erg/useErg.ts) and from the director's ergs on one
 * phone (erg/roomErgs.ts). Kept in RowErgSeen: first and last seen, how many times, who last.
 * The simulator's and a demo's monitors are never said. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const got = await asRower();
  if ("denied" in got) return got.denied;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const device = typeof body?.device === "string" ? body.device.trim().replace(/\s+/g, " ").slice(0, 60) : "";
  if (!device || /simulat|practice|demo/i.test(device)) return no("Say which monitor.", 400);
  const rl = await rateLimit({ key: `ergs-seen:${got.me.id}`, limit: 120, windowSec: 3600 });
  if (!rl.ok) return yes({ kept: false });
  await db.rowErgSeen.upsert({ where: { device }, create: { device, lastBy: got.me.id }, update: { lastAt: new Date(), connects: { increment: 1 }, lastBy: got.me.id } });
  return yes({ kept: true });
}
