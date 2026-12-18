import { pacificShiftMs } from "@/lib/blackoutRules";
import { fmtDay } from "@/lib/row100k";

/* What the feed renders (Strips.tsx, the shared PageHead.tsx) and the pure helpers
 * that build it. No db, no server-only imports: page.tsx computes
 * everything on the server and the strips — a client component, for the
 * lightbox — only lay it out. Every number in here is either an aggregate
 * (a day's total, today's headline) or a FeedItem string the page already
 * blanked for a masked rower, so no hidden figure reaches the browser. */

/* One photo's display URLs: the public CDN full image plus its grid-sized
 * thumb (null only for shapes that carry none — the server always sends one
 * today, and a thumb that 404s swaps to the full frame in Thumb).
 * Structurally compatible with PhotoMedia in photoUrls.ts; declared here so
 * the client module never imports from the server-only one. */
export type FeedPhoto = {
  full: string;
  thumb: string | null;
};

/* One row of the feed, as a strip prints it. */
export type FeedItem = {
  id: string;
  /* the exact UTC instant the row landed, as an ISO string, for the title
   * attribute on the clock */
  absIso: string;
  /* "2026-09-05" — the Pacific day the row LANDED (createdAt shifted the
   * repo's seven hours): the day-section key. The challenge `day` the
   * rower picked can be earlier (a row logged the next morning); grouping
   * by the landing day keeps every stamp under a head that agrees with it. */
  dayKey: string;
  /* "SEP 5" */
  dayStr: string;
  /* "3:54 PM" */
  clockStr: string;
  /* Set only for a row off a monitor that was ROWED ON ANOTHER DAY than it
   * landed (rowed at 11 pm and sent after midnight, or kept on the phone
   * and logged the next day): the day and the clock it was rowed
   * (lib/rowedAt.ts). The three fields above then stay the landing's, so
   * the day sections of the site's feed hold together; the phone app, which
   * says the day on every card, prints this one. */
  rowed?: { dayKey: string; dayStr: string; clockStr: string };
  /* "DEC 17": the day the rower said it was rowed, set only when that is not
   * the day it landed (a row logged by hand the morning after). The phone
   * app prints it on a row's square, so the square and the row's own page
   * say one date (the usability audit, 2026-12-18, Fig. 528-529). The
   * sections and the order stay the landing's. */
  dayRowed?: string;
  rowerNumber: number;
  /* "023" */
  numStr: string;
  name: string;
  metersStr: string;
  durationStr: string;
  splitStr: string;
  /* session title, may be "" — printed on its own line above the number
   * and the name (omitted when empty) */
  title: string;
  /* resolved photo media, rower photo first — stable public CDN URLs for
   * real keys, inline SVG data URIs for demo color squares; empty when the
   * row has no photos, photos can't be served on this deploy, or the rower
   * is hidden (a hidden rower's photos never leave the server — the strip
   * draws THE ELITE mark on their footprint instead) */
  photos: FeedPhoto[];
  /* Blackout (blackoutRules.ts): the row is hidden — metersStr and
   * durationStr are "", `digits` says how many blocks to draw in the
   * meters slot, and splitStr is REAL: the pace is the one number of
   * theirs that stays public (owner, 2026-09-08: "show the pace but not
   * the time"). No time of theirs is in this object, not even its shape. */
  masked?: boolean;
  digits?: number;
  /* WHY it is hidden: true when the rower is one of THE ELITE while a
   * window is open (the board said so) — the strip wears THE ELITE mark.
   * A masked row WITHOUT it was hidden by the fail-closed rule (the board
   * was unreadable while a window was open, so the feed could not tell who
   * is elite and hid everyone): the strip draws a bare ink block on the
   * same footprint, no word and no link, because calling those rowers
   * elite would be a wrong public statement. */
  elite?: boolean;
};

/* Where THE ELITE mark (and the partners card) sends a reader: the elite
 * block of the board (Boards.tsx id=elite). The board renders for everyone
 * since 2026-09-16 (owner: no opt-in to see the board or the stats), so
 * the signed-out detour to the front page's list is gone. */
export function eliteListHref(): string {
  return "/board#elite";
}

/* A whole day's total — every row that landed that Pacific day, not just
 * the ones on this page, and EVERY rower's meters, THE ELITE's included.
 * The owner's rule (restated 2026-09-05): a blacked-out rower's
 * meters still count inside every total and aggregate; only where THEIR
 * OWN number would be displayed is it blocked out, and a day's total is
 * nobody's own number — even on a day with a single elite row (the
 * owner's call). Nothing is subtracted and no hidden count is printed
 * next to the sum. */
export type DayTotal = { meters: number; rows: number };

export type FeedDayGroup = { dayKey: string; dayStr: string; items: FeedItem[] };

/* The one big blue number: what landed today (Pacific), page-independent.
 * Same rule as DayTotal: everyone's meters; `rows` and `rowers` count
 * everyone too. */
export type FeedHeadline = {
  /* "SEP 5" */
  dayStr: string;
  meters: number;
  rows: number;
  /* distinct rowers */
  rowers: number;
};

/* The three parts of a stamp, on the real Pacific clock (blackoutRules
 * pacificShiftMs; owner, 2026-11-29: "Amy's row came in at 12:38 a.m. on
 * November 29th, but it's still 11:51 here": a fixed UTC-7 ran an hour
 * ahead from November) — read back as UTC fields so the server's own zone
 * never leaks in. createdAt is REAL time even when the demo clock (nowMs)
 * is shifted into September. */
export function stampParts(createdAt: Date): { dayKey: string; dayStr: string; clockStr: string } {
  const p = new Date(createdAt.getTime() - pacificShiftMs(createdAt.getTime()));
  const dayKey = p.toISOString().slice(0, 10);
  const h24 = p.getUTCHours();
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  const min = String(p.getUTCMinutes()).padStart(2, "0");
  return {
    dayKey,
    dayStr: fmtDay(dayKey).toUpperCase(),
    clockStr: `${h}:${min} ${h24 < 12 ? "AM" : "PM"}`,
  };
}

/* THE STAMP OF A ROW (owner, 2026-11-23: "if it's a PM5 over Bluetooth, we
 * should set the time as the time rowed, not the time submitted"). `landed`
 * is when the row was submitted; `rowed` is when its monitor says it
 * finished, when it has a monitor behind it (lib/rowedAt.ts). Rowed and
 * landed on the same day, which is nearly every row: the clock printed is
 * the rowed one. On different days: the landing stamp is kept (it is what
 * the feed is ordered and sectioned by) and the rowed one rides beside it
 * as `rowed`. */
export function rowStamp(landed: Date, rowed?: Date | null): { dayKey: string; dayStr: string; clockStr: string; rowed?: { dayKey: string; dayStr: string; clockStr: string } } {
  const l = stampParts(landed);
  if (!rowed) return l;
  const r = stampParts(rowed);
  return r.dayKey === l.dayKey ? { ...l, clockStr: r.clockStr } : { ...l, rowed: r };
}

/* Midnight Pacific of a "YYYY-MM-DD" day as a UTC instant — the lower edge
 * of a createdAt range; add a day for the upper. */
export const DAY_MS = 86_400_000;
export function pacificDayStartMs(dayKey: string): number {
  const utcMidnight = Date.parse(`${dayKey}T00:00:00Z`);
  /* The shift at noon that day: midnight is never a changeover hour. */
  return utcMidnight + pacificShiftMs(utcMidnight + 12 * 3_600_000);
}

/* Rows into day sections, page order kept (newest first; the server sorts
 * on createdAt, so a day's rows are contiguous and a day appears once). */
export function groupByDay(items: FeedItem[]): FeedDayGroup[] {
  const groups: FeedDayGroup[] = [];
  for (const it of items) {
    const last = groups[groups.length - 1];
    if (last && last.dayKey === it.dayKey) last.items.push(it);
    else groups.push({ dayKey: it.dayKey, dayStr: it.dayStr, items: [it] });
  }
  return groups;
}
