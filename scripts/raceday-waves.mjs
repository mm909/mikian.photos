/* RACE DAY'S WAVES, MADE AS ORDINARY RACES (owner's review of the 12-16 PDF, 2026-12-16 evening:
 * "Make race day lobby 1, waves 1, 2, 3, 4 with their start times as normal races (public, joinable
 * remotely). Link each wave to its race in the back end; no special race-day flag in create. Same flow
 * a normal person uses.")
 *
 *   node scripts/raceday-waves.mjs --local                 the sandbox (port 5433): what it would do
 *   node scripts/raceday-waves.mjs --local --write         the sandbox: make or mend the races
 *   node --env-file=<env file> scripts/raceday-waves.mjs   the database its DATABASE_URL names: a look
 *   node --env-file=<env file> scripts/raceday-waves.mjs --write
 *                                                          production, by the owner's hand only
 *   --host=<email>   whose races they are (the director); default mikianmusser@gmail.com
 *
 * WHAT IT MAKES, from race day 2 as the code has it (src/app/row100k/raceday2.ts RACE2, read here, so
 * the waves and times live in one place): one public race (a RowLobby) a wave, its gun the wave's
 * time, race day's 5,000 m, named "Race day 2 · Wave 1 · Singles"; its heat line as every race has
 * (RowLobbyHeat 1); and three settings under the lobbies' own space (RowSetting challenge "lobby", as
 * lobbies.ts reads them): kind.<id> = "raceday" (race day's black card), wave.<slug>.<n> = <id> and
 * waveof.<id> = "<slug>.<n>" (lobbies.ts waveLobbiesOf: the race day page opens the wave's race).
 *
 * IDEMPOTENT: a wave already linked to a race that is not cancelled is kept, and mended (name, time,
 * distance, public) only before its gun; run it twice and the second run writes nothing. A wave linked
 * to a cancelled race gets a new one. Nothing is deleted, nothing truncated (CLAUDE.md: "reset" never
 * deletes). The director is the race's host, not one of its racers (a race a rower starts puts them in
 * it; the owner does not row four waves). The sign-ups (RowRaceEntry, RowRaceRemote) are not touched:
 * who is in which wave is still the night's own list; the races are where anyone races it, in the room
 * or from home. */
import { randomInt } from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import { tsImport } from "tsx/esm/api";

const args = process.argv.slice(2);
const write = args.includes("--write");
const local = args.includes("--local");
const hostEmail = (args.find((a) => a.startsWith("--host="))?.slice(7) ?? "mikianmusser@gmail.com").trim().toLowerCase();

const here = path.dirname(fileURLToPath(import.meta.url));
/* The sandbox's database (scripts/dev-app-db.mjs LOCAL_DB), and its sample namespace of rowers. */
const LOCAL_DB = "postgresql://postgres:postgres@localhost:5433/rowapp?schema=public";
const url = local ? LOCAL_DB : process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? "";
if (!url) {
  console.error("No DATABASE_URL. Use --local for the sandbox, or node --env-file=<file> for another database.");
  process.exit(1);
}
/* The rower namespace: the sandbox's site runs on the demo one (scripts/dev-app-sandbox.mjs). */
const CHALLENGE = local ? "row100k-sep-2026-demo" : "row100k-sep-2026";
const SPACE = "lobby";
const OPEN_AFTER_MS = 60 * 60_000;

const { RACE2, FORMAT_WORD, clock } = await tsImport(pathToFileURL(path.join(here, "../src/app/row100k/raceday2.ts")).href, import.meta.url);
const db = new PrismaClient({ datasources: { db: { url } } });

const where = (() => {
  try {
    const u = new URL(url);
    return `${u.hostname}${u.port ? `:${u.port}` : ""}${u.pathname}`;
  } catch {
    return "(unreadable address)";
  }
})();
console.log(`${write ? "WRITING to" : "Looking at (nothing written; --write to write)"} ${where}`);

/* Four random digits no race still on the water holds (lobbies.ts newCode). */
async function newCode() {
  const since = new Date(Date.now() - OPEN_AFTER_MS);
  for (let i = 0; i < 40; i++) {
    const c = String(randomInt(i < 30 ? 1000 : 10000, i < 30 ? 10000 : 100000));
    const held = await db.rowLobby.findFirst({ where: { code: c, cancelledAt: null, startsAt: { gt: since } }, select: { id: true } });
    if (!held) return c;
  }
  return String(randomInt(100000, 1000000));
}
const setting = (key) => db.rowSetting.findUnique({ where: { challenge_key: { challenge: SPACE, key } }, select: { value: true } });
const put = (key, value) => db.rowSetting.upsert({ where: { challenge_key: { challenge: SPACE, key } }, create: { challenge: SPACE, key, value, updatedBy: "raceday-waves" }, update: { value, updatedBy: "raceday-waves" } });

try {
  const user = await db.photographer.findFirst({ where: { email: { equals: hostEmail, mode: "insensitive" } }, select: { id: true } });
  const host = user ? await db.rowParticipant.findFirst({ where: { challenge: CHALLENGE, userId: user.id }, select: { id: true, displayName: true, rowerNumber: true } }) : null;
  if (!host) {
    console.error(`No rower for ${hostEmail} in ${CHALLENGE}. Pass --host=<email> of a rower.`);
    process.exit(1);
  }
  console.log(`Director: ${host.displayName} (${String(host.rowerNumber).padStart(3, "0")})\n`);

  const out = [];
  for (const w of RACE2.waves) {
    const title = `Race day 2 · Wave ${w.n} · ${FORMAT_WORD[w.format]}`;
    const startsAt = new Date(w.at);
    const meters = RACE2.meters;
    const linkKey = `wave.${RACE2.slug}.${w.n}`;
    const linked = await setting(linkKey);
    let l = linked ? await db.rowLobby.findUnique({ where: { id: linked.value }, select: { id: true, title: true, startsAt: true, meters: true, private: true, passHash: true, code: true, cancelledAt: true } }) : null;
    let did = "kept";
    if (l && !l.cancelledAt) {
      const off = l.title !== title || l.startsAt.getTime() !== w.at || l.meters !== meters || l.private || l.passHash;
      if (off && Date.now() < l.startsAt.getTime()) {
        did = "mended";
        if (write) {
          await db.rowLobby.update({ where: { id: l.id }, data: { title, startsAt, meters, private: false, passHash: null } });
          await db.rowLobbyHeat.upsert({ where: { lobbyId_n: { lobbyId: l.id, n: 1 } }, create: { lobbyId: l.id, n: 1, meters, startsAt }, update: { meters, startsAt } });
        }
      } else if (off) did = "kept (started; not changed)";
    } else {
      did = l ? "made (the linked race was cancelled)" : "made";
      if (write) {
        const code = await newCode();
        l = await db.rowLobby.create({ data: { hostId: host.id, title, startsAt, meters, private: false, code }, select: { id: true, title: true, startsAt: true, meters: true, private: true, passHash: true, code: true, cancelledAt: true } });
        await db.rowLobbyHeat.create({ data: { lobbyId: l.id, n: 1, meters, startsAt } });
      } else l = null;
    }
    /* The links, and race day's look; written again only where they differ. */
    if (write && l) {
      const want = [
        [`kind.${l.id}`, "raceday"],
        [linkKey, l.id],
        [`waveof.${l.id}`, `${RACE2.slug}.${w.n}`],
      ];
      for (const [k, v] of want) if ((await setting(k))?.value !== v) await put(k, v);
    }
    out.push({ wave: w.n, title, start: `${RACE2.when}, ${clock(w.at)} (Las Vegas)`, meters, did, id: l?.id ?? "(new)", code: l?.code ?? "(new)" });
  }
  for (const o of out) console.log(`Wave ${o.wave}  ${o.start}  ${o.meters.toLocaleString("en-US")} m  "${o.title}"  ${o.did}  id ${o.id}  code ${o.code}${o.code !== "(new)" ? `  follow /race/${o.code}` : ""}`);
} finally {
  await db.$disconnect();
}
