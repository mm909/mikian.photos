/* A BRAND-NEW ROWER, AGAIN AND AGAIN (owner, 2026-11-30: "What is the best
 * way to test this over and over? w/o having to make a real account and then
 * delete it"). The LOCAL database only (`node scripts/dev-app-db.mjs
 * --new-rower`): the account first-touch@example.test is wiped of its rower,
 * its rows and its settings and made again with no rower, so the app's first
 * touch (mobile/src/screens/Intro.tsx) runs whole, the join included. Sign
 * in with it on the web build's development sign-in. Refuses any database
 * that is not on localhost. */
import { PrismaClient } from "@prisma/client";

const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  console.error("Not the local database; nothing touched.");
  process.exit(1);
}
const db = new PrismaClient();
async function main() {
  const EMAIL = "first-touch@example.test";
  const had = await db.photographer.findUnique({ where: { email: EMAIL }, select: { id: true } });
  if (had) {
    const parts = await db.rowParticipant.findMany({ where: { userId: had.id }, select: { id: true } });
    const ids = parts.map((p) => p.id);
    if (ids.length) {
      await db.rowEntry.deleteMany({ where: { participantId: { in: ids } } });
      await db.rowParticipant.deleteMany({ where: { id: { in: ids } } });
    }
    await db.photographer.delete({ where: { id: had.id } });
  }
  await db.photographer.create({ data: { email: EMAIL, name: "First Touch", roles: ["user"], isAdmin: false } });
  console.log(`${EMAIL} is a new account with no rower. Clear the app's storage (or a new browser profile) to see the first touch again.`);
  await db.$disconnect();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
