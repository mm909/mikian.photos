import { db } from "@/lib/db";
import { cleanZone } from "@/lib/rowDay";

/* THE ROWER'S ZONE, REMEMBERED (owner, 2026-12-09: "it should be their time
 * zone that's in effect"; lib/rowDay.ts has the whole of it).
 *
 * The phone says its zone on every request (`x-row-tz`, mobile/src/api.ts);
 * the site's log form puts it in the body (`tz`). The one sent wins, and is
 * kept on the rower (RowParticipant.timeZone) so a request that names none
 * (an older build, a retry) still files the row on their day. None sent
 * and none kept: null, and the caller reads Pacific. */

/* The zone a request names, or null. */
export function sentZone(req: Request, body?: Record<string, unknown> | null): string | null {
  return cleanZone(req.headers.get("x-row-tz")) ?? cleanZone(body?.tz);
}

/* The zone to file this rower's row in: the one sent (kept, when it is new),
 * else the one kept. A failed write is logged and never stops the row. */
export async function rowerZone(participant: { id: string; timeZone?: string | null }, sent: string | null): Promise<string | null> {
  const kept = cleanZone(participant.timeZone ?? null);
  if (sent && sent !== participant.timeZone) {
    try {
      await db.rowParticipant.update({ where: { id: participant.id }, data: { timeZone: sent } });
    } catch (err) {
      console.error("row100k: the rower's time zone was not kept", err);
    }
  }
  return sent ?? kept;
}

/* The zone of the signed-in rower for a read (their own "today"): the one
 * the request names, else the one kept. Never writes. */
export function readZone(req: Request, participant: { timeZone?: string | null } | null | undefined, body?: Record<string, unknown> | null): string | null {
  return sentZone(req, body) ?? cleanZone(participant?.timeZone ?? null);
}
