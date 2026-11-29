import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";
import { asRower, no, yes } from "../../social";
import { num, viewOf } from "../watching";

/* THE PHONE SAYS WHERE ITS ROWER IS, for whoever is watching them (owner,
 * 2026-11-29: "when someone is rowing live, show them as LIVE. Tap them and
 * see their current live stats and where they are in the game"). Every two
 * seconds while the phone's PM5 is rowing, and once more with ended: true
 * at the end (mobile/src/live/watch.ts useLiveBeat). A demo row is never
 * sent, and nor is anything while the owner views the app as a rower.
 *
 * POST { t, m, spm, pace, watts, hr, ended, view }: the seconds on the
 * monitor, the meters, the rate, the split this stroke (seconds a 500 m),
 * the watts, the heart rate (null without a belt), and the page in front of
 * the rower with the game's summary (../watching.ts viewOf).
 *
 * THE ONE LINE THIS ROWER HAS IN RowLive, shared with the live race
 * (../route.ts) and Row Club (../../club/position): those two own `meters`
 * (the piece) and `marks` (the 100 m lines), and this never writes them,
 * except to clear a line left over from an earlier piece (spoken a minute
 * ago or more, or a monitor whose clock has gone back): that piece is over,
 * and its distance and lines must not race anybody as this one's. A new
 * line is made with meters 0, which neither of the two answers.
 *
 * A beat under a second after the last one from the same rower is answered
 * and dropped: one instance's memory, which is all it needs to be. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const last = new Map<string, number>();

export async function POST(req: Request) {
  try {
    const got = await asRower();
    if ("denied" in got) return got.denied;
    const { me } = got;
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const t = num(body?.t, 0, 86_400);
    const m = num(body?.m, 0, 100_000);
    if (t === null || m === null) return no("That is not a row.", 400);
    if (body?.demo === true) return yes({ kept: false });
    const ended = body?.ended === true;
    const now = Date.now();
    const prev = last.get(me.id) ?? 0;
    if (!ended && now - prev < 1000) return yes({ kept: false });
    if (last.size > 5000) last.clear();
    last.set(me.id, now);

    const spm = Math.round(num(body?.spm, 0, 99) ?? 0);
    const paceRaw = num(body?.pace, 0, 3600);
    const pace = paceRaw && paceRaw > 0 ? Math.round(paceRaw * 10) / 10 : null;
    const wattsRaw = num(body?.watts, 0, 3000);
    const watts = wattsRaw === null ? null : Math.round(wattsRaw);
    const hrRaw = num(body?.hr, 20, 250);
    const hr = hrRaw === null ? null : Math.round(hrRaw);
    const view = JSON.stringify(viewOf(body?.view));
    const startedAt = new Date(now - t * 1000);

    await db.$executeRaw`INSERT INTO "RowLive" ("participantId", "challenge", "meters", "elapsed", "distance", "spm", "marks", "ended", "startedAt", "updatedAt", "watts", "pace", "hr", "view")
      VALUES (${me.id}, ${CHALLENGE}, 0, ${t}, ${m}, ${spm}, '[]'::jsonb, ${ended}, ${startedAt}, NOW(), ${watts}, ${pace}, ${hr}, ${view}::jsonb)
      ON CONFLICT ("participantId") DO UPDATE SET
        "meters" = CASE WHEN "RowLive"."updatedAt" < NOW() - interval '60 seconds' OR EXCLUDED."elapsed" < "RowLive"."elapsed" - 5 THEN 0 ELSE "RowLive"."meters" END,
        "marks" = CASE WHEN "RowLive"."updatedAt" < NOW() - interval '60 seconds' OR EXCLUDED."elapsed" < "RowLive"."elapsed" - 5 THEN '[]'::jsonb ELSE "RowLive"."marks" END,
        "challenge" = EXCLUDED."challenge", "elapsed" = EXCLUDED."elapsed", "distance" = EXCLUDED."distance", "spm" = EXCLUDED."spm", "ended" = EXCLUDED."ended", "startedAt" = EXCLUDED."startedAt", "updatedAt" = NOW(),
        "watts" = EXCLUDED."watts", "pace" = EXCLUDED."pace", "hr" = EXCLUDED."hr", "view" = EXCLUDED."view"`;
    return yes({ kept: true });
  } catch (err) {
    /* The table or its new columns are not there yet: the row goes on, and
     * nobody can watch it. */
    console.error("row app live beat: failed", err);
    return yes({ kept: false });
  }
}
