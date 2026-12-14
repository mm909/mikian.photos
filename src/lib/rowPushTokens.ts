import { db } from "@/lib/db";

/* WHICH APP GETS THE PUSH (owner, 2026-12-14, of a row's push arriving in ROW Dev: "Why did I get
 * this notif from the dev app not the prod?"). ROW Dev and the store app are two apps on one phone,
 * each with its own token; the dev app saves its token with "-dev" on its platform ("ios-dev").
 * Each app keeps its own token, and a push goes to the store app's: ROW Dev hears only an account
 * that has no store app. */
export const isDevPlatform = (platform: string) => platform.endsWith("-dev");

export async function pushTokensFor(userIds: string[]): Promise<{ userId: string; token: string }[]> {
  if (!userIds.length) return [];
  const rows = await db.rowPushToken.findMany({ where: { userId: { in: userIds } }, select: { userId: true, token: true, platform: true } });
  const hasStore = new Set(rows.filter((r) => !isDevPlatform(r.platform)).map((r) => r.userId));
  return rows.filter((r) => !isDevPlatform(r.platform) || !hasStore.has(r.userId)).map(({ userId, token }) => ({ userId, token }));
}
