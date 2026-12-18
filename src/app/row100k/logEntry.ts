import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { db, rawDb } from "@/lib/db";
import { activeBlackout } from "@/lib/blackout";
import { digitCount } from "@/lib/blackoutRules";
import { sendOwnerNotification } from "@/lib/email";
import { notifyRowLogged, ownerWasPushed } from "@/lib/rowNotify";
import { rateLimit } from "@/lib/rateLimit";
import { CHALLENGE, MAX_ENTRIES_PER_DAY, MAX_ENTRIES_TOTAL, daysElapsed, defaultRowTitle, type EntryInput } from "@/lib/row100k";
import { monthFromKey, type Month } from "@/lib/rowPeriod";
import { siteSettings } from "@/lib/rowSettings";
import { ROWTEMBER_ORIGIN } from "@/lib/rowSegments";
import { boardDataRaw } from "./boardData";
import { censorFor, crossedMilestones, freshPublicRow, milestoneMail, type Censor, type RowLogged } from "./rowMail";

/* ONE ROW, SAVED. Everything that happens once a row has passed its checks:
 * the rate limit, the caps, the title it gets when none was typed, the row
 * itself, the note to the owner, the milestone note, the word to the
 * rower's followers.
 *
 * It was the second half of api/row100k/rows until 2026-11-24, and is here
 * so that TWO doors can save a row through the same rules:
 *
 *   api/row100k/rows      the form, on the site and in the app: a row typed
 *                         in or read off a monitor, WITH its two photos;
 *   api/row100k/app/erg   a row straight off a connected monitor, saved the
 *                         moment it ends with NO photos (owner, 2026-11-23:
 *                         "Strava does this thing where it's like it
 *                         automatically logs the row and then lets you add
 *                         the photos ... the intention is that every row
 *                         gets logged"). The photos go on afterwards
 *                         through the row's own edit (rows/[id] PATCH).
 *
 * WHO MAY SAVE and WHAT THE ROW IS are the caller's business: the caller
 * has the account, has run validateEntry, and has checked the photos it was
 * given. `photos` is the two keys, or none. */

export type SaveParticipant = { id: string; displayName: string; rowerNumber: number; division: string; instagram: string };

/* THE SAME ROW TWICE (owner, 2026-12-01: "it should be pretty hard for you to log the same row
 * twice, especially if it's got telemetry ... at the very least we should surface a warning").
 *
 * A row already on the rower's board on the same day, of the same meters and the same time (each
 * to within one), is taken for the same row: a rower's back-to-back pieces tonight were 330, 329,
 * 331 and 327 m, minutes apart, and never the same to the meter AND the second. The form asks
 * first (api/row100k/rows: 409 unless `anyway`); a row off the monitor is never made twice
 * (api/row100k/app/erg). */
export type TwinRow = { id: string; title: string; day: string; meters: number; seconds: number };

export async function findTwin(participantId: string, day: string, meters: number, seconds: number): Promise<TwinRow | null> {
  return db.rowEntry.findFirst({
    where: { participantId, day, meters: { gte: meters - 1, lte: meters + 1 }, seconds: { gte: seconds - 1, lte: seconds + 1 } },
    select: { id: true, title: true, day: true, meters: true, seconds: true },
    orderBy: { createdAt: "asc" },
  });
}

/* `again`: the row was already in (a second send of the same row), and this is that row. */
export type SavedRow = { ok: true; id: string; title: string; again?: boolean } | { ok: false; error: string; status: number; retryAfterSec?: number };

/* `anyway`: the rower was asked about the twin and said it is a second piece (api/row100k/rows),
 * so the check below for the same row sent twice at once is skipped. */
export async function saveRow(participant: SaveParticipant, input: EntryInput, photos: string[], opts: { anyway?: boolean } = {}): Promise<SavedRow> {
  const limit = await rateLimit({
    key: `row100k-log:${participant.id}`,
    limit: 40,
    windowSec: 3600,
  });
  if (!limit.ok) {
    return { ok: false, error: "Too many logs at once — try again in a bit.", status: 429, retryAfterSec: Math.max(1, limit.retryAfterSec) };
  }

  // Count-then-create is racy under concurrency, but the 40/hr rate limit
  // above bounds any overshoot to one window — these caps are anti-absurdity
  // guards on an honor-system board, not hard invariants. The meters BEFORE
  // this row ride along for the milestone note below (rowMail.ts): a
  // milestone is a line crossed, so it needs the total on both sides.
  // THE MONTH OF THE ROW bounds all of it (rollover review, 2026-09-28):
  // the boards are monthly, so the entry cap, the default title's number
  // and the milestone line are this row's month's, not all time's — a Sep
  // 30 row filed on Oct 1 counts among September's.
  const rowMonth = monthFromKey(input.day.slice(0, 7)) as Month;
  const inMonth = { participantId: participant.id, day: { gte: rowMonth.firstDay, lte: rowMonth.lastDay } };
  const [dayCount, totalCount, before] = await Promise.all([
    db.rowEntry.count({ where: { participantId: participant.id, day: input.day } }),
    db.rowEntry.count({ where: inMonth }),
    db.rowEntry.aggregate({ where: inMonth, _sum: { meters: true } }),
  ]);
  const prevTotal = before._sum.meters ?? 0;
  if (dayCount >= MAX_ENTRIES_PER_DAY) {
    return { ok: false, error: `That's already ${MAX_ENTRIES_PER_DAY} sessions on that day — the max.`, status: 400 };
  }
  if (totalCount >= MAX_ENTRIES_TOTAL) {
    return { ok: false, error: "You've hit the entry cap for the month.", status: 400 };
  }

  // No title typed → "Rowtember #7" ("October #7" outside September),
  // numbered by how many rows they'll have in the row's month.
  const value = input.title ? input : { ...input, title: defaultRowTitle(totalCount + 1, rowMonth) };

  /* The ROW app says so on every request (mobile/src/api.ts). */
  let via = "web";
  try {
    if (headers().get("x-row-client") === "app") via = "app";
  } catch {
    via = "";
  }
  /* THE SAME ROW, SENT TWICE AT ONCE (owner, 2026-12-18: "I the same notif twice ... when I
   * clicked on the story for abe it had 2 enteries"). Both doors look for a twin before they
   * get here, but two requests in flight together both look before either has saved, and both
   * saved, each with its push. So the look is made again here, under a lock held per rower
   * until the row is in: the second request waits, finds the first one's row, and gets that
   * row back, with no second row and no second push. Only a twin saved within the time the
   * piece itself takes (two minutes at least) counts: a real second piece cannot end sooner
   * after the first than it takes to row it, so a rower who truly rows the same piece again
   * and says so (`anyway`) still gets it in. */
  const windowMs = Math.max(120_000, value.seconds * 1000);
  const made = await rawDb.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`row100k-save:${participant.id}`}))::text`;
    const twin = opts.anyway ? null : await tx.rowEntry.findFirst({
      where: {
        participantId: participant.id,
        day: value.day,
        meters: { gte: value.meters - 1, lte: value.meters + 1 },
        seconds: { gte: value.seconds - 1, lte: value.seconds + 1 },
        createdAt: { gte: new Date(Date.now() - windowMs) },
      },
      select: { id: true, title: true },
      orderBy: { createdAt: "asc" },
    });
    if (twin) return { twin };
    const entry = await tx.rowEntry.create({
      data: { challenge: CHALLENGE, participantId: participant.id, ...value, photos, via },
    });
    return { entry };
  });
  if (made.twin) return { ok: true, id: made.twin.id, title: made.twin.title, again: true };
  const entry = made.entry;
  revalidateTag("row100k-boards");

  /* The rower's followers first (lib/rowNotify.ts), so the owner's email
   * below knows whether his phone was already told. Awaited, and it cannot
   * throw. */
  const told = await notifyRowLogged({ id: participant.id, displayName: participant.displayName }, { id: entry.id, day: entry.day, meters: entry.meters, seconds: entry.seconds });
  /* PUSH, NOT EMAIL (owner, 2026-11-26: "if I'm getting a notification when
   * someone rows, I don't need that notification through email"). The
   * milestone note is not pushed, so it still emails. */
  const pushedOwner = await ownerWasPushed(told);

  /* Heads-up to the owner on every logged row (owner call, launch day), and
   * a second note when the row crossed a milestone (owner, 2026-09-16). The
   * wording lives in rowMail.ts. Awaited so serverless can't kill it
   * mid-send, but never allowed to fail the log — sendOwnerNotification
   * swallows transport errors itself, and a thrown surprise here is caught
   * and logged. */
  try {
    const totals = await db.rowEntry.aggregate({
      where: inMonth,
      _sum: { meters: true },
      _count: true,
    });
    const totalNow = totals._sum.meters ?? prevTotal + value.meters;
    const logged: RowLogged = {
      name: participant.displayName,
      rowerNumber: participant.rowerNumber,
      meters: value.meters,
      seconds: value.seconds,
      day: value.day,
      title: value.title,
      total: totalNow,
      sessions: totals._count,
      profileUrl: `${ROWTEMBER_ORIGIN}/r/${participant.rowerNumber}`,
    };
    // Same inbox as the signup emails (OWNER_EMAIL / mikian.photos@gmail.com)
    // unless explicitly rerouted — both notes go to the same place.
    const notifyTo = process.env.ROW100K_NOTIFY_EMAIL || undefined;

    // The owner is a rower himself, so his inbox is censored like the feed
    // (owner, 2026-09-16): while a window or its run-up is on, the PUBLIC
    // board says whether this rower is hidden. The tag revalidated above
    // lands only after this handler returns, so the cached board is still
    // the one from BEFORE this insert — freshPublicRow lays this row over
    // it and masks the result, so the row that lifts a rower into the
    // elite is judged elite (review, 2026-09-16). A board that cannot be
    // read while a window or run-up is on hides everything (fail closed) —
    // a hiccup must not print an elite rower's numbers. Outside a window
    // the mail is what it always was.
    const blackout = await activeBlackout();
    let censor: Censor = { kind: "none" };
    if (blackout.active || (blackout.hideLow ?? 0) > 0) {
      try {
        const [raw, settings] = await Promise.all([boardDataRaw(), siteSettings()]);
        const row = freshPublicRow(
          raw,
          {
            participantId: participant.id,
            name: participant.displayName,
            division: participant.division,
            rowerNumber: participant.rowerNumber,
            instagram: participant.instagram,
          },
          logged,
          blackout,
          settings.blackout,
        );
        censor = censorFor(row, totalNow, blackout);
      } catch (err) {
        console.error("row100k: board unreadable during a blackout — censoring the row-logged note", err);
        censor = { kind: "full", digits: digitCount(totalNow), why: "unknown" };
      }
    }
    /* NO ROW EMAIL (owner, 2026-12-14, of a row's email: "I don't need these emails anymore. I just
     * need the push notifications where applicable"). A row reaches him by push only (rowNotify.ts);
     * the milestone note below is off too. */
    void pushedOwner;

    // The milestone note: censored JUST FOR THE ELITE (owner, 2026-09-16,
    // second telling: "make emails censored just for the elite"). A rower
    // the board hides or rounds gets no milestone note while that lasts,
    // and neither does anybody when the board could not say (both leave
    // `censor` set); everyone else's rung is public on the board already,
    // so their note goes out window or no window. It prints every real
    // number, which is the point of it.
    // NO MILESTONE EMAIL EITHER (owner, 2026-12-14: "Stop those emails as well"). Kept here, unsent,
    // so it can come back with one line.
    void [crossedMilestones, milestoneMail, daysElapsed, sendOwnerNotification, notifyTo, logged, censor, prevTotal];
  } catch (err) {
    console.error("row100k: row-logged notification failed", err);
  }

  return { ok: true, id: entry.id, title: value.title };
}
