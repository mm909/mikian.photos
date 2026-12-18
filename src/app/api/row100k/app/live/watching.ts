import { activeBlackout } from "@/lib/blackout";
import { hiddenRowers } from "@/lib/rowSocial";

/* WHAT THE LIVE ROUTES BESIDE THIS FILE SHARE (2026-11-29): who a viewer
 * may not be shown, and what a phone may say about the page in front of
 * its rower. Not a route.
 *
 * WATCHING A ROWER LIVE (owner, 2026-11-29): "when someone is rowing live,
 * show them as LIVE. Tap them and see their current live stats and where
 * they are in the game", not their exact screen; on his iPad, passed
 * around, to show people where he is at and what the race looks like.
 * live/beat keeps the line, live/now says who is on the water, live/watch
 * reads one rower's line. */

/* Who a viewer may not be shown, by the feed's rules (lib/rowSocial.ts
 * hiddenRowers: a private rower who has not accepted the viewer, anybody
 * across a block), and whether the lights are out. Kept a minute: the
 * answer is asked for every few seconds and does not change that fast. */
const hides = new Map<string, { at: number; ids: Set<string>; dark: boolean }>();
export async function hiddenFrom(viewerId: string): Promise<{ ids: Set<string>; dark: boolean }> {
  const got = hides.get(viewerId);
  if (got && Date.now() - got.at < 60_000) return got;
  const [ids, blackout] = await Promise.all([hiddenRowers(viewerId), activeBlackout()]);
  const next = { at: Date.now(), ids: new Set(ids), dark: blackout.active };
  if (hides.size > 500) hides.clear();
  hides.set(viewerId, next);
  return next;
}

/* A line spoke this recently and has not ended: the rower is on the water. Twelve seconds, six
 * beats (owner, 2026-12-17: "the delay being very long between stopping a row or disconnecting and
 * the live race still showing"; it was twenty). */
export const LIVE_S = 12;
/* A line is shown, as FINISHED, this long after it last spoke. */
export const SHOWN_S = 30 * 60;

export const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const int = (v: unknown, lo: number, hi: number): number | null => {
  const n = num(v, lo, hi);
  return n === null ? null : Math.round(n);
};
const tenth = (v: unknown, lo: number, hi: number): number | null => {
  const n = num(v, lo, hi);
  return n === null ? null : Math.round(n * 10) / 10;
};

/* The pages of the phone's monitor (mobile/src/screens/RowScreen.tsx). */
const PAGES = new Set(["pause", "club", "pace", "race", "show"]);

export type View = {
  page: string | null;
  /* What the monitor is set to: a distance, a time, or neither (0, 0). */
  pieceM: number;
  pieceS: number;
  /* What is being rowed, the recording's id (mobile/src/erg/workout.ts pieceKey: "dist:5000",
   * "time:1200", "int:t30r30x8", "free"), and the last stroke's force curve, pounds, 32 points at
   * most: for the watcher's piece, finish and curve (owner, 2026-12-15). Absent from older phones. */
  piece?: string;
  curve?: number[];
  /* The race page: the rower's place among the boats on the water, and the
   * seconds to the boat just ahead and just behind (null: none). `pb` is
   * the seconds the rower is up (+) or down on their best, when it races. */
  race: { place: number; of: number; ahead: number | null; behind: number | null; pb: number | null } | null;
  /* The crawler (mobile/src/crawler/game.ts snapshot). */
  crawl: { floor: number; room: number; rooms: number; hp: number; ko: number; mode: string } | null;
  /* Row Club: the rower's place in the field, by meters. */
  club: { place: number; of: number } | null;
};

/* What a phone said, cut to the shape above: nothing it did not say, no
 * figure outside its range, and small. */
export function viewOf(raw: unknown): View {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const page = typeof o.page === "string" && PAGES.has(o.page) ? o.page : null;
  const r = o.race && typeof o.race === "object" ? (o.race as Record<string, unknown>) : null;
  const c = o.crawl && typeof o.crawl === "object" ? (o.crawl as Record<string, unknown>) : null;
  const k = o.club && typeof o.club === "object" ? (o.club as Record<string, unknown>) : null;
  const rOf = r ? int(r.of, 1, 99) : null;
  const rPlace = r ? int(r.place, 1, 99) : null;
  const cFloor = c ? int(c.floor, 0, 99) : null;
  const kOf = k ? int(k.of, 1, 999) : null;
  const kPlace = k ? int(k.place, 1, 999) : null;
  return {
    page,
    pieceM: int(o.pieceM, 0, 100_000) ?? 0,
    pieceS: int(o.pieceS, 0, 86_400) ?? 0,
    ...(typeof o.piece === "string" && /^[a-z0-9:]{1,40}$/.test(o.piece) ? { piece: o.piece } : {}),
    ...(Array.isArray(o.curve) && o.curve.length > 2 && o.curve.length <= 64 && o.curve.every((x) => typeof x === "number" && x >= 0 && x <= 2000) ? { curve: (o.curve as number[]).map((x) => Math.round(x)) } : {}),
    race: r && rOf !== null && rPlace !== null && rPlace <= rOf ? { place: rPlace, of: rOf, ahead: tenth(r.ahead, 0, 3600), behind: tenth(r.behind, 0, 3600), pb: tenth(r.pb, -3600, 3600) } : null,
    crawl:
      c && cFloor !== null
        ? { floor: cFloor, room: int(c.room, 0, 999) ?? 0, rooms: int(c.rooms, 0, 999) ?? 0, hp: int(c.hp, 0, 1000) ?? 0, ko: int(c.ko, 0, 9999) ?? 0, mode: typeof c.mode === "string" && /^[a-z]{1,12}$/.test(c.mode) ? c.mode : "" }
        : null,
    club: k && kOf !== null && kPlace !== null && kPlace <= kOf ? { place: kPlace, of: kOf } : null,
  };
}
