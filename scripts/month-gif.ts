/* THE MONTH'S COUNT-UP AS A GIF, from the command line (owner, 2026-11-28:
 * "can the ones you give me be a GIF that's the meters rolling up").
 *
 *   npx tsx scripts/month-gif.ts --env <path to .env.local> [--month 2026-11]
 *     [--ground clear|green|blue|black|ink|cream] [--clip m|m-rowers|calendar]
 *     [--len 1..30] [--out file.gif]
 *
 * Run from the repository root (the faces are read off
 * src/app/row100k/share/fonts). The month total is the board's, read as the
 * public reads it (src/app/row100k/monthStats.ts): while the blackout hides
 * anyone's meters there is none, and the script says so and stops. The
 * painting is the app's month reel (monthShare.ts) and the GIF the reels'
 * (erg/reel/serverReel.ts paintedGif); on `clear` it is cropped to the
 * drawing, on a ground it is the whole story frame. READ ONLY: nothing is
 * written to the database. No address on it. */
import { writeFileSync } from "node:fs";
import path from "node:path";
import type { BgId } from "../src/app/erg/reel/paint";

function arg(name: string): string | undefined {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0) return process.argv[at + 1];
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq ? eq.slice(name.length + 3) : undefined;
}

async function main() {
  const env = arg("env");
  if (!env) throw new Error("Pass --env <path to .env.local>.");
  process.loadEnvFile(path.resolve(env));

  /* The board's reads go through next/cache's unstable_cache, which outside
   * a Next server wants what the server gives it: Node's AsyncLocalStorage
   * on the global (without it the blackout lookup fails, and fails OPEN),
   * and a cache to talk to. One that never keeps anything: every read goes
   * to the database. */
  (globalThis as { AsyncLocalStorage?: unknown }).AsyncLocalStorage = (await import("node:async_hooks")).AsyncLocalStorage;
  (globalThis as { __incrementalCache?: unknown }).__incrementalCache = {
    isOnDemandRevalidate: false,
    fetchCacheKey: async (k: string) => k,
    get: async () => null,
    set: async () => {},
  };

  /* Imported only now, so the database client is made with the env loaded. */
  const { REEL_GROUNDS, REEL_LENGTH_SAY, paintedGif, reelLength } = await import("../src/app/erg/reel/serverReel");
  const { MONTH_CLIPS, monthStats, shareMonth } = await import("../src/app/row100k/monthStats");
  const { calendarOf, monthPainter } = await import("../src/app/row100k/monthShare");
  const { db } = await import("../src/lib/db");

  try {
    const month = shareMonth(arg("month"));
    if (!month) throw new Error(`No board for the month ${arg("month")}: a month from 2026-09 through this one.`);
    const ground = arg("ground") ?? "clear";
    if (ground !== "clear" && !(REEL_GROUNDS as readonly string[]).includes(ground)) throw new Error(`--ground is one of clear, ${REEL_GROUNDS.join(", ")}.`);
    const clip = arg("clip") ?? "m";
    if (!(MONTH_CLIPS as readonly string[]).includes(clip)) throw new Error(`--clip is one of ${MONTH_CLIPS.join(", ")}.`);
    const len = reelLength(arg("len"));
    if (len === null) throw new Error(`--len: ${REEL_LENGTH_SAY}`);

    const stats = await monthStats(month);
    if (stats.meters === null) throw new Error(`${stats.title}: the meters are hidden during the blackout, so there is no total to count.`);
    const cal = calendarOf(stats);
    if (clip === "calendar" && !cal) throw new Error(`${stats.title}: the days are hidden during the blackout.`);
    const paint = monthPainter({ clip: clip as (typeof MONTH_CLIPS)[number], meters: stats.meters, rowers: stats.rowers, title: stats.title, cal });
    const gif = await paintedGif(paint, len, ground as BgId);
    const out = path.resolve(arg("out") ?? `month-${month.key}-${clip}-${ground}-${len}s.gif`);
    writeFileSync(out, gif);
    console.log(`${stats.title}: ${stats.meters.toLocaleString("en-US")} m, ${stats.rowers} rowers -> ${out} (${Math.round(gif.length / 1024)} KB)`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
