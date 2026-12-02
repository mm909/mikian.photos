import { db } from "@/lib/db";
import { isRow100kAdmin } from "@/lib/row100k";

/* WHO WEARS THE BLACK CHECK (owner, 2026-11-22: "we should denote
 * somewhere here if they are a telemetry subscriber ... definitely never
 * say subscriber ... it's a black verified check mark"). The app draws it
 * after a rower's name, on their page and on their rows in the feed.
 *
 * NOBODY HAS PAID FOR ANYTHING YET: there is no checkout. Until there is,
 * the check is worn by the site's own admins and nobody else, so the owner
 * can see it where it will go. When Telemetry is on sale, this is the one
 * function to change: answer the accounts that hold it.
 *
 * Takes account ids (RowParticipant.userId) and answers the ones that wear
 * it. Never throws: a failed read is nobody. */
/* THE CHECK IS EARNED: 250,000 METERS ROWED (owner, 2026-11-30: "I think
 * check marks come from getting 250K ... if you have 250 plus, then I think
 * we get this black check mark. For now, it's 250 ... because I want other
 * people to have it. You know, we can make a different one for 500K
 * later"). Every meter a rower has logged, all months, against the line;
 * the admins-only stand-in above is gone. Other versions of the check, for
 * more meters, come later as their own lines. */
export const PLUS_METERS = 250_000;

/* THE OWNER'S ALONE (owner, 2026-12-01: "Why is Anthony verified? ... I
 * should be the only one that has that"): the check is worn by the site's
 * own owner account (isRow100kAdmin: the owner role or ADMIN_EMAILS) and
 * nobody else, whatever they have rowed. The 250K line above is kept, unused
 * here, should it come back; nothing anybody has is deleted. */
export async function plusUsers(userIds: string[]): Promise<Set<string>> {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return new Set();
  try {
    const accounts = await db.photographer.findMany({ where: { id: { in: ids } }, select: { id: true, email: true, roles: true } });
    return new Set(accounts.filter((a) => isRow100kAdmin(a.email ?? "", a.roles ?? [])).map((a) => a.id));
  } catch (err) {
    console.error("rowPlus: failed to read who wears the check", err);
    return new Set();
  }
}
