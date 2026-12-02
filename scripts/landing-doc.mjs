/* ONE ROW'S STROKE RECORD, FOR THE LANDING PAGE'S ANALYTICS PICTURES (owner, 2026-12-01: "we need
 * more on the analytics after a row ... show them in a carousel ... vertical screens").
 *
 * Signed out, the app's row page has no analytics: the stroke record goes only to the row's rower or
 * an admin (api/row100k/app/row: `full`). So this reads it straight from the database, IN A READ-ONLY
 * TRANSACTION, and writes it to .landing-shots/doc-<row id>.json (git-ignored), for
 * `node scripts/landing-shots.mjs --doc=<that file> --only=...` to hand the row page in the browser.
 * The row is rower 001's own (the owner's account, cleared for any picture).
 *
 *   node --env-file=<a .env with DATABASE_URL> scripts/landing-doc.mjs --row=<row id>
 *
 * It reads the env it is run with and never writes a .env* file. */
import { PrismaClient } from "@prisma/client";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const row = /^--row=(.+)$/.exec(process.argv.slice(2).find((a) => a.startsWith("--row=")) ?? "")?.[1];
if (!row) throw new Error("--row=<row id> (landing-shots.mjs prints the one it picks)");
const db = new PrismaClient();
try {
  const t = await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
    return tx.rowTelemetry.findFirst({ where: { entryId: row }, select: { data: true, meters: true, startedAt: true } });
  });
  if (!t?.data) throw new Error(`row ${row} has no stroke record`);
  const OUT = join(resolve(import.meta.dirname, ".."), ".landing-shots");
  mkdirSync(OUT, { recursive: true });
  const file = join(OUT, `doc-${row}.json`);
  writeFileSync(file, JSON.stringify(t.data));
  console.log(`wrote ${file} (${t.meters} m, ${t.startedAt.toISOString()})`);
} finally {
  await db.$disconnect();
}
