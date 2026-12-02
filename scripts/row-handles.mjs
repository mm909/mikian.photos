// NAMES ARE HANDLES, ONCE, FOR EVERY ROWER ALREADY ON (owner, 2026-12-01: "let's just show
// their first name ... if two people have the first name, then we'll append their rower number
// ... Keep the history of what it was so that we have the possibility of reverting back").
// The same rule as lib/row100kJoin.ts handleOf / uniqueHandle, in rower-number order so the
// earliest rower keeps a shared first name.
//
//   node --env-file=.env.local scripts/row-handles.mjs            the list, nothing written
//   node --env-file=.env.local scripts/row-handles.mjs --apply    fullName = the name as it was
//                                                                 (only where empty), name = handle
//   node --env-file=.env.local scripts/row-handles.mjs --revert   name = fullName, where kept
//   node --env-file=.env.local scripts/row-handles.mjs --tidy [--write]  zero-pad, capital first
//
// Nothing is deleted. A rower who already has a fullName keeps it (a second --apply cannot lose
// the original).
import { PrismaClient } from "@prisma/client";

const CHALLENGE = "row100k-sep-2026";
const apply = process.argv.includes("--apply");
const revert = process.argv.includes("--revert");
const db = new PrismaClient();

function handleOf(name) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  const clean = first.replace(/[^\p{L}\p{N}._]/gu, "").slice(0, 30);
  return clean.length >= 2 ? clean : clean ? `${clean}_` : "Rower";
}

const rows = await db.rowParticipant.findMany({ where: { challenge: CHALLENGE }, orderBy: { rowerNumber: "asc" }, select: { id: true, rowerNumber: true, displayName: true, fullName: true } });

if (revert) {
  let n = 0;
  for (const r of rows) {
    if (!r.fullName || r.fullName === r.displayName) continue;
    await db.rowParticipant.update({ where: { id: r.id }, data: { displayName: r.fullName }, select: { id: true } });
    n++;
  }
  console.log(`reverted ${n} names`);
  await db.$disconnect();
  process.exit(0);
}

/* --tidy (owner, 2026-12-01): the number zero-padded (David_088), and, this once, the first
 * letter of every handle a capital ("auto capitalize the first letter of their name. On just this
 * one pass"). Run after --apply; fullName is untouched. */
if (process.argv.includes("--tidy")) {
  let n = 0;
  for (const r of rows) {
    let v = r.displayName.replace(/_(\d+)$/, (_, d) => `_${d.padStart(3, "0")}`);
    v = v.charAt(0).toLocaleUpperCase() + v.slice(1);
    if (v === r.displayName) continue;
    console.log(`${String(r.rowerNumber).padStart(3, "0")}  ${r.displayName}  ->  ${v}`);
    if (process.argv.includes("--write")) await db.rowParticipant.update({ where: { id: r.id }, data: { displayName: v }, select: { id: true } });
    n++;
  }
  console.log(`${n} tidied${process.argv.includes("--write") ? "" : " (dry run: add --write)"}`);
  await db.$disconnect();
  process.exit(0);
}

const taken = new Set();
const plan = [];
for (const r of rows) {
  const written = r.fullName ?? r.displayName;
  const base = handleOf(written);
  const handle = taken.has(base.toLowerCase()) ? `${base}_${String(r.rowerNumber).padStart(3, "0")}` : base;
  taken.add(handle.toLowerCase());
  taken.add(base.toLowerCase());
  plan.push({ ...r, written, handle });
}
const changes = plan.filter((p) => p.handle !== p.displayName);
for (const p of changes) console.log(`${String(p.rowerNumber).padStart(3, "0")}  ${p.displayName}  ->  ${p.handle}`);
console.log(`${changes.length} of ${rows.length} names change; ${plan.filter((p) => /_\d+$/.test(p.handle)).length} wear a number`);

if (apply) {
  for (const p of changes) {
    await db.rowParticipant.update({ where: { id: p.id }, data: { displayName: p.handle, ...(p.fullName ? {} : { fullName: p.displayName }) }, select: { id: true } });
  }
  console.log(`applied ${changes.length}`);
}
await db.$disconnect();
