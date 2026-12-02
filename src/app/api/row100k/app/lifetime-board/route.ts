import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CHALLENGE, nowMs } from "@/lib/row100k";
import { allTime } from "@/lib/rowPeriod";
import { resolveViewer, viewOpts } from "@/lib/row100kViewer";
import { boardView } from "@/app/row100k/boardData";

/* THE LIFETIME BOARD, FOR THE FIRST TOUCH (owner, 2026-12-01: "I want to show like the whole
 * lifetime leaderboard, starting from the top, scrolling all the way to the bottom and placing
 * them where they're at"). Every rower's all-time meters, highest first, as numbers and meters
 * only (no names), masked as the board masks them for whoever asks (boardView); a row the board
 * hides is left out. And `next`, the rower number the next new rower will be given (the join's
 * max + 1, lib/row100kJoin.ts), so the first touch can show it before OPT IN; the join's own
 * number is the real one. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const TAKE = 200;

export async function GET() {
  try {
    const viewer = await resolveViewer();
    const [view, max] = await Promise.all([
      boardView({ ...viewOpts(viewer), period: allTime(nowMs()) }),
      db.rowParticipant.aggregate({ where: { challenge: CHALLENGE }, _max: { rowerNumber: true } }),
    ]);
    const rows = view.boards.total
      .filter((r) => !r.masked && !r.hideLow && r.meters > 0)
      .slice(0, TAKE)
      .map((r) => ({ num: r.rowerNumber, m: r.meters, me: !!viewer.myParticipantId && r.participantId === viewer.myParticipantId }));
    return NextResponse.json({ ok: true, rows, next: (max._max.rowerNumber ?? 0) + 1 }, { headers: NO_STORE });
  } catch (err) {
    console.error("row app: failed to read the lifetime board", err);
    return NextResponse.json({ ok: false, error: "The board could not be read just now." }, { status: 500, headers: NO_STORE });
  }
}
