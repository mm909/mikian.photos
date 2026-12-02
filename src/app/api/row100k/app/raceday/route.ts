import { db } from "@/lib/db";
import { CHALLENGE, fmtDay } from "@/lib/row100k";
import { pacificDayKey } from "@/lib/rowPeriod";
import { listRacers } from "@/app/row100k/racedayData";
import { resolvedRace } from "@/app/row100k/racedaySettings";
import { fmtRaceTime } from "@/app/row100k/raceresults/types";
import { no, yes } from "../social";

/* RACE DAY, EVERY RESULT, for the phone app (owner, 2026-11-21: "when we
 * click on the race day 5K for the best, we can just show all the results
 * from race day. It can be, it's okay if it's a little different than all
 * the other ones"). The finished racers in order of time, both brackets,
 * with each one's place in their own bracket.
 *
 * A race time is public and was never masked (the site's results page is
 * open to everybody), so this route is too. Whole seconds, floored, as on
 * every race surface (raceresults/types.ts fmtRaceTime). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const race = await resolvedRace();
    const done = (await listRacers(race))
      .filter((r) => r.role === "racer" && !r.withdrewAt && r.status === "finished" && r.tenths !== null)
      .sort((a, b) => (a.tenths as number) - (b.tenths as number));
    /* THE ROW OF IT (owner, 2026-12-01: "when I click my name, it just goes to my profile, not the
     * 5K I did on that race day. It should take me to the 5K"). A result is not tied to a row, so
     * each racer's row of about 5K logged on the race's day, the one nearest the race time, is
     * taken; a racer who logged none has no row and the line goes to the profile as before. Who may
     * see the row is the row page's own call, as everywhere. */
    const day = pacificDayKey(race.firstWaveAt);
    const logged = done.length
      ? await db.rowEntry.findMany({
          where: { challenge: CHALLENGE, participantId: { in: done.map((r) => r.participantId) }, day, meters: { gte: 4900, lte: 5100 } },
          select: { id: true, participantId: true, seconds: true },
        })
      : [];
    const rowOf = (r: (typeof done)[number]): string | null => {
      const t = (r.tenths as number) / 10;
      let best: { id: string; d: number } | null = null;
      for (const e of logged) if (e.participantId === r.participantId && (!best || Math.abs(e.seconds - t) < best.d)) best = { id: e.id, d: Math.abs(e.seconds - t) };
      return best?.id ?? null;
    };
    const seen = new Map<string, number>();
    const results = done.map((r, i) => {
      const inBracket = (seen.get(r.division) ?? 0) + 1;
      seen.set(r.division, inBracket);
      return {
        place: i + 1,
        rowerNumber: r.rowerNumber,
        name: r.name,
        division: r.division,
        bracket: race.brackets.find((b) => b.key === r.division)?.label ?? "",
        bracketPlace: inBracket,
        time: fmtRaceTime((r.tenths as number) / 10),
        wave: r.wave,
        rowId: rowOf(r),
      };
    });
    return yes({ title: race.title, dayStr: fmtDay(day), results });
  } catch (err) {
    console.error("row app: failed to read the race day results", err);
    return no("That could not be read just now.", 500);
  }
}
