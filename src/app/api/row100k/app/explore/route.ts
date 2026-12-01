import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { activeBlackout } from "@/lib/blackout";
import { CHALLENGE, fmtRowerNumber, fmtSplit, nowMs, pacificDay } from "@/lib/row100k";
import { monthName, monthOf } from "@/lib/rowPeriod";
import { maskedIds, previewBlackout, resolveViewer, viewOpts, type Viewer } from "@/lib/row100kViewer";
import { avatarsFor, hiddenRowers, mutedIds } from "@/lib/rowSocial";
import { boardView } from "@/app/row100k/boardData";
import { resolvePhotoMedia } from "@/app/row100k/photoUrls";
import { DAY_MS, pacificDayStartMs } from "@/app/row100k/feed/view";

/* THE EXPLORE PAGE, for the search tab of the phone app (owner,
 * 2026-11-29: "this is definitely our free ad space ... What would it look
 * like if we copied Instagram's search page ... the bottom is just the
 * profile pics that everyone has, and it can just be the ones with the
 * most likes for that week"; "where [Instagram] has this big video here,
 * we can put ... a stat about meters rowed in that month ... or the last
 * person who submitted a row. It's like a card for them").
 *
 * GET answers three things:
 *
 *   latest     the last row anybody logged that this viewer may see: the
 *              rower's face, name and number, that row's meters and pace
 *              and its first photo, and the rower's all-time meters.
 *   community  this month's meters and rowers, and today's rows and rowers.
 *              A total is nobody's own number, so lights out hides nothing
 *              of it (the feed's day totals and api/app/total do the same).
 *   tiles      the grid: one picture per rower, ranked (below).
 *
 * WHO IS LEFT OUT, exactly as the feed leaves them out (feedData.ts): a
 * private rower who has not accepted the viewer and anybody on either side
 * of a block (hiddenRowers), the rowers the viewer muted, and every rower
 * lights out hides from this viewer (maskedIds over boardView). A board
 * that cannot be read while a window is open hides everybody but the
 * viewer, as the feed's fail-closed rule does. A masked rower is left out
 * altogether rather than drawn as a block: where they sit in a ranking
 * would say something about their rows.
 *
 * THE RANKING (a first pass, meant to be replaced once the taps logged by
 * POST below say what people open). For each rower with a row in the last
 * 30 days, over their rows of the LAST 7 DAYS:
 *
 *   score = likes + 2 x comments + 6 x 2^(-hours since their newest row / 36)
 *
 * likes and comments counted only from OTHER rowers (a rower's own like or
 * reply is not engagement), deleted comments not at all. The recency term
 * is worth six likes for a row just logged and halves every 36 hours, so a
 * rower who rowed today with no likes yet still shows, and a quiet week
 * sinks. Ties go to the newer row.
 *
 * EXPLORATION: one slot in six (the 6th, 12th, ...) is a rower drawn from
 * the bottom half of the ranking, shuffled by a seed of the viewer and the
 * Pacific day (the same grid all day, a different one tomorrow), so a new
 * or quiet rower gets seen and the log has something to learn from beyond
 * the top. Each tile says which it was (`pick`).
 *
 * The viewer's own rows are not in the grid (Instagram leaves you out of
 * your own explore page); the latest card may be the viewer's.
 *
 * POST { shown: string[], tapped?: string, at?: number } LOGS what the grid
 * showed and what was tapped, one console line per call, no table and no
 * write (see POST). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const HOUR_MS = 3_600_000;
const WINDOW_DAYS = 7;
const POOL_DAYS = 30;
const TILES = 48;
const EXPLORE_EVERY = 6;
const HALF_LIFE_H = 36;
const RECENCY = 6;

type Photo = { full: string; thumb: string | null };
type Tile = { key: string; kind: "row" | "rower"; entryId: string | null; rowerNumber: number; numStr: string; name: string; photo: Photo; pick: "rank" | "explore" | "more" };

/* A small seeded shuffle: the same viewer sees the same grid all day. */
function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Whom this viewer may not be shown, and whether lights out hides
 * everybody but them (the feed's fail-closed rule). */
async function leftOut(viewer: Viewer): Promise<{ hide: Set<string>; hideAll: boolean }> {
  const me = viewer.myParticipantId;
  const [hidden, muted] = await Promise.all([hiddenRowers(me), me ? mutedIds(me) : Promise.resolve([] as string[])]);
  const hide = new Set([...hidden, ...muted]);
  try {
    for (const id of maskedIds((await boardView(viewOpts(viewer))).boards)) hide.add(id);
    return { hide, hideAll: false };
  } catch (err) {
    console.error("row app explore: board unreadable for the blackout", err);
    const b = previewBlackout(viewer, await activeBlackout());
    return { hide, hideAll: b.active && !(viewer.isAdmin && !viewer.preview) };
  }
}

/* MORE, AS FAR AS THE THUMB GOES (owner, 2026-11-30: "Let the search page
 * free scroll keep adding entries if we keep scrolling"): GET ?more=1
 * (&before=<iso>~<id> after the first page) answers `tiles` and `next`:
 * every row with a photo this viewer may see, newest first, MORE_PAGE at a
 * time, the viewer's own left out, the same rowers left out as the grid.
 * The app adds them under the ranked grid and drops a row it already shows. */
const MORE_PAGE = 30;
async function more(viewer: Viewer, before: string | null): Promise<NextResponse> {
  const me = viewer.myParticipantId;
  const { hide, hideAll } = await leftOut(viewer);
  if (hideAll) return NextResponse.json({ ok: true, tiles: [], next: null }, { headers: NO_STORE });
  const notIn = me ? [...hide, me] : [...hide];
  const [iso, id] = (before ?? "").split("~");
  const at = iso ? new Date(iso) : null;
  const where = {
    challenge: CHALLENGE,
    NOT: { photos: { isEmpty: true } },
    ...(notIn.length ? { participantId: { notIn } } : {}),
    ...(at && !Number.isNaN(at.getTime()) && id ? { OR: [{ createdAt: { lt: at } }, { createdAt: at, id: { lt: id } }] } : {}),
  };
  const rows = await db.rowEntry.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MORE_PAGE,
    select: { id: true, photos: true, createdAt: true, participant: { select: { rowerNumber: true, displayName: true } } },
  });
  const media = await Promise.all(rows.map((r) => resolvePhotoMedia([r.photos[0]]).then((m) => m[0])));
  const tiles: Tile[] = rows.flatMap((r, i): Tile[] => {
    const m = media[i];
    if (!m) return [];
    return [{ key: `row:${r.id}`, kind: "row", entryId: r.id, rowerNumber: r.participant.rowerNumber, numStr: fmtRowerNumber(r.participant.rowerNumber), name: r.participant.displayName, photo: { full: m.full, thumb: m.thumb || null }, pick: "more" }];
  });
  const tail = rows[rows.length - 1];
  return NextResponse.json({ ok: true, tiles, next: rows.length === MORE_PAGE && tail ? `${tail.createdAt.toISOString()}~${tail.id}` : null }, { headers: NO_STORE });
}

export async function GET(req: Request) {
  try {
    const viewer = await resolveViewer();
    const q = new URL(req.url).searchParams;
    if (q.get("more")) return await more(viewer, q.get("before"));
    const me = viewer.myParticipantId;
    const now = nowMs();
    const { hide, hideAll } = await leftOut(viewer);
    const notIn = [...hide];
    /* Whose rows may be shown at all: nobody's but the viewer's own while
     * the fail-closed rule holds. */
    const whose = hideAll ? (me ? { participantId: me } : { participantId: "__nobody__" }) : notIn.length ? { participantId: { notIn } } : {};

    /* ---- the community card: totals are everybody's -------------------- */
    const month = monthOf(now);
    const todayStart = pacificDayStartMs(pacificDay(now));
    const [monthSum, monthRowers, today] = await Promise.all([
      db.rowEntry.aggregate({ where: { challenge: CHALLENGE, day: { gte: month.firstDay, lte: month.lastDay } }, _sum: { meters: true } }),
      db.rowEntry.groupBy({ by: ["participantId"], where: { challenge: CHALLENGE, day: { gte: month.firstDay, lte: month.lastDay } } }),
      db.rowEntry.findMany({ where: { challenge: CHALLENGE, createdAt: { gte: new Date(todayStart), lt: new Date(todayStart + DAY_MS) } }, select: { participantId: true, meters: true } }),
    ]);
    const community = {
      month: monthName(month),
      monthKey: month.key,
      monthMeters: monthSum._sum.meters ?? 0,
      monthRowers: monthRowers.length,
      todayMeters: today.reduce((s, r) => s + r.meters, 0),
      todayRows: today.length,
      todayRowers: new Set(today.map((r) => r.participantId)).size,
    };

    /* ---- the latest row this viewer may see ----------------------------- */
    let latest: null | { entryId: string; rowerNumber: number; numStr: string; name: string; avatar: string | null; photo: Photo | null; meters: number; seconds: number; splitStr: string; totalMeters: number; absIso: string } = null;
    const last = await db.rowEntry.findFirst({
      where: { challenge: CHALLENGE, ...whose },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, participantId: true, meters: true, seconds: true, photos: true, createdAt: true, participant: { select: { rowerNumber: true, displayName: true } } },
    });
    if (last) {
      const [total, faces, media] = await Promise.all([
        db.rowEntry.aggregate({ where: { challenge: CHALLENGE, participantId: last.participantId }, _sum: { meters: true } }),
        avatarsFor([last.participantId]),
        last.photos.length ? resolvePhotoMedia(last.photos.slice(0, 1)) : Promise.resolve([]),
      ]);
      latest = {
        entryId: last.id,
        rowerNumber: last.participant.rowerNumber,
        numStr: fmtRowerNumber(last.participant.rowerNumber),
        name: last.participant.displayName,
        avatar: faces.get(last.participantId) ?? null,
        photo: media[0] ? { full: media[0].full, thumb: media[0].thumb || null } : null,
        meters: last.meters,
        seconds: last.seconds,
        splitStr: fmtSplit(last.meters, last.seconds),
        totalMeters: total._sum.meters ?? 0,
        absIso: last.createdAt.toISOString(),
      };
    }

    /* ---- the grid ------------------------------------------------------- */
    let tiles: Tile[] = [];
    if (!hideAll) {
      const since = new Date(now - WINDOW_DAYS * DAY_MS);
      const pool = await db.rowEntry.findMany({
        where: { challenge: CHALLENGE, createdAt: { gte: new Date(now - POOL_DAYS * DAY_MS) }, participantId: { notIn: me ? [...notIn, me] : notIn } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 3000,
        select: { id: true, participantId: true, photos: true, createdAt: true, participant: { select: { rowerNumber: true, displayName: true } } },
      });
      const week = pool.filter((e) => e.createdAt >= since).map((e) => e.id);
      const ownerOf = new Map(pool.map((e) => [e.id, e.participantId]));
      const [likes, comments] = week.length
        ? await Promise.all([
            db.rowLike.findMany({ where: { entryId: { in: week } }, select: { entryId: true, participantId: true } }),
            db.rowComment.findMany({ where: { entryId: { in: week }, deletedAt: null }, select: { entryId: true, participantId: true } }),
          ])
        : [[], []];

      type Cand = { id: string; rowerNumber: number; name: string; newest: number; eng: number; rowKey: string | null; rowId: string | null; score: number };
      const by = new Map<string, Cand>();
      for (const e of pool) {
        let c = by.get(e.participantId);
        if (!c) by.set(e.participantId, (c = { id: e.participantId, rowerNumber: e.participant.rowerNumber, name: e.participant.displayName, newest: e.createdAt.getTime(), eng: 0, rowKey: null, rowId: null, score: 0 }));
        /* The newest row with a photo is the rower's picture (photos[0] is
         * the rower, [1] the erg screen). */
        if (!c.rowKey && e.photos[0]) {
          c.rowKey = e.photos[0];
          c.rowId = e.id;
        }
      }
      for (const l of likes) {
        const o = ownerOf.get(l.entryId);
        if (o && o !== l.participantId) by.get(o)!.eng += 1;
      }
      for (const k of comments) {
        const o = ownerOf.get(k.entryId);
        if (o && o !== k.participantId) by.get(o)!.eng += 2;
      }
      const faces = await avatarsFor([...by.keys()]);
      const cands = [...by.values()].filter((c) => c.rowKey || faces.has(c.id));
      for (const c of cands) c.score = c.eng + RECENCY * Math.pow(2, -(now - c.newest) / HOUR_MS / HALF_LIFE_H);
      cands.sort((a, b) => b.score - a.score || b.newest - a.newest);

      /* Ranked, with one slot in six drawn from the bottom half. */
      const rand = seeded(`${me ?? "anon"}:${pacificDay(now)}`);
      const split = Math.max(Math.ceil(cands.length / 2), Math.min(cands.length, 12));
      const top = cands.slice(0, split);
      const rest = cands.slice(split);
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
      }
      const order: { c: Cand; pick: "rank" | "explore" }[] = [];
      while (order.length < TILES && (top.length || rest.length)) {
        const explore = (order.length + 1) % EXPLORE_EVERY === 0 && rest.length > 0;
        if (explore || !top.length) order.push({ c: rest.shift()!, pick: explore ? "explore" : "rank" });
        else order.push({ c: top.shift()!, pick: "rank" });
      }

      /* One key at a time: resolvePhotoMedia drops a key it cannot serve,
       * so a batch would not line up with the tiles. */
      const media = await Promise.all(order.map((o) => (o.c.rowKey ? resolvePhotoMedia([o.c.rowKey]).then((m) => m[0]) : Promise.resolve(undefined))));
      tiles = order.flatMap(({ c, pick }, i): Tile[] => {
        const m = media[i];
        const face = faces.get(c.id);
        const base = { rowerNumber: c.rowerNumber, numStr: fmtRowerNumber(c.rowerNumber), name: c.name, pick };
        if (m && c.rowId) return [{ ...base, key: `row:${c.rowId}`, kind: "row", entryId: c.rowId, photo: { full: m.full, thumb: m.thumb || null } }];
        if (face) return [{ ...base, key: `rower:${c.rowerNumber}`, kind: "rower", entryId: null, photo: { full: face, thumb: null } }];
        return [];
      });
    }

    return NextResponse.json({ ok: true, latest, community, tiles }, { headers: NO_STORE });
  } catch (err) {
    console.error("row app: failed to build the explore page", err);
    return NextResponse.json({ ok: false, error: "Explore could not be read just now." }, { status: 500, headers: NO_STORE });
  }
}

/* WHAT THE GRID SHOWED AND WHAT WAS TAPPED, for a later ranking to learn
 * from. Deliberately not a table: one structured line in the server log
 * (Vercel keeps it), searchable by "row explore event". Nothing is
 * written to the database, and a bad body is simply not logged. The rower
 * is named by their rower number only; a signed-out phone is "anon".
 * Never fails the app. */
const KEY = /^(row:[a-z0-9]{1,40}|rower:\d{1,6})$/i;
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { shown?: unknown; tapped?: unknown; at?: unknown } | null;
    const shown = Array.isArray(body?.shown) ? body.shown.filter((k): k is string => typeof k === "string" && KEY.test(k)).slice(0, TILES) : [];
    const tapped = typeof body?.tapped === "string" && KEY.test(body.tapped) ? body.tapped : null;
    const at = typeof body?.at === "number" && Number.isInteger(body.at) && body.at >= 0 && body.at < TILES ? body.at : null;
    if (shown.length || tapped) {
      const viewer = await resolveViewer();
      console.info("row explore event", JSON.stringify({ who: viewer.me?.rowerNumber ?? "anon", day: pacificDay(nowMs()), shown, tapped, at }));
    }
  } catch (err) {
    console.error("row app explore: an event was not logged", err);
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
