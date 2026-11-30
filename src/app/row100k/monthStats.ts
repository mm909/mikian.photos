import { MONTH, daysElapsed, nowMs, type TotalRow } from "@/lib/row100k";
import { FIRST_MONTH_KEY, monthFromKey, monthName, type Month } from "@/lib/rowPeriod";
import { boardView } from "./boardData";

/* THE MONTH'S OWN NUMBERS, for the month shareables (owner, 2026-11-28: "I
 * need stickers and shareables for total meters rowed in a given month,
 * like for November ... the month November 2026 with everyone's meters ...
 * on a shareable sticker ... some shareables for the month stats ... can
 * the ones you give me be a GIF that's the meters rolling up").
 *
 * The month total is the board's (board/boardPageData.ts reads it through
 * monthMetersOf below, so the two never disagree): every meter rowed that
 * month by everyone on the board's read, and NONE while the blackout hides
 * anybody's meters, since the total less the open rows would print the
 * hidden ones. The shareables read the board as THE PUBLIC sees it, with
 * nobody's own row let through: whatever they print is going to be posted.
 * SERVER ONLY. */

/* Every meter on the board, or null while any row is hidden. */
export function monthMetersOf(total: TotalRow[]): number | null {
  return total.some((r) => r.masked || r.hideLow) ? null : total.reduce((n, r) => n + (r.meters > 0 ? r.meters : 0), 0);
}
/* Everyone with meters that month, a hidden rower counted too: the board
 * lists them, blocks and all. */
export const monthRowersOf = (total: TotalRow[]): number => total.filter((r) => r.meters > 0 || r.masked).length;

/* THE NEXT ROUND NUMBER, when it is near: the next million within 200,000,
 * else the next hundred thousand within 25,000. 902,113 m is 97,887 m to
 * 1,000,000. Null when neither is close: "M m to" a far-off number is not
 * a sticker anybody posts. */
export function milestoneOf(meters: number): { target: number; toGo: number } | null {
  const million = (Math.floor(meters / 1_000_000) + 1) * 1_000_000;
  if (million - meters <= 200_000) return { target: million, toGo: million - meters };
  const hundred = (Math.floor(meters / 100_000) + 1) * 100_000;
  if (hundred - meters <= 25_000) return { target: hundred, toGo: hundred - meters };
  return null;
}

export type MonthStats = {
  key: string;
  /* "November 2026" */
  label: string;
  year: number;
  /* The month's plain name in capitals: "NOVEMBER", "OCTOBER". */
  word: string;
  /* "NOVEMBER 2026" */
  title: string;
  days: number;
  /* The day of the month it is; a past month's last. */
  day: number;
  live: boolean;
  /* Null while the blackout hides anyone's meters. */
  meters: number | null;
  rowers: number;
  /* This month only, and only with a total to count from. */
  milestone: { target: number; toGo: number } | null;
  /* Weekday of the 1st, 0 = Sunday. */
  firstDow: number;
  /* Everyone's meters on each day of the month (the calendar sticker), the
   * same rows the total counts; null with the total, while the blackout
   * hides anyone, since the days would add up to the hidden meters. */
  dayMeters: number[] | null;
};

/* The board's running total per day (computeBoards' daily: everyone's
 * meters, day by day, cumulative) back into each day's own meters. */
export function dayMetersOf(daily: { day: string; cum: number }[], month: Month): number[] {
  const out = new Array<number>(month.days).fill(0);
  let prev = 0;
  for (const d of daily) {
    const i = Number(d.day.slice(8, 10)) - 1;
    if (d.day.slice(0, 7) === month.key && i >= 0 && i < month.days) out[i] += Math.max(0, d.cum - prev);
    prev = d.cum;
  }
  return out;
}

/* A month from Rowtember through this one, as the board route takes it;
 * nothing is this month. Anything else is null, never swapped for this
 * month, so a shareable never prints one month under another's name. */
export function shareMonth(raw: string | null | undefined): Month | null {
  const m = raw ? monthFromKey(raw.trim()) : MONTH;
  return m && m.key >= FIRST_MONTH_KEY && m.key <= MONTH.key ? m : null;
}

export async function monthStats(month: Month): Promise<MonthStats> {
  const live = month.key === MONTH.key;
  const { boards } = await boardView({ period: month });
  const meters = monthMetersOf(boards.total);
  const word = monthName(month).toUpperCase();
  return {
    key: month.key,
    label: month.label,
    year: month.year,
    word,
    title: `${word} ${month.year}`,
    days: month.days,
    day: live ? daysElapsed(nowMs()) : month.days,
    live,
    meters,
    rowers: monthRowersOf(boards.total),
    milestone: live && meters !== null ? milestoneOf(meters) : null,
    firstDow: month.firstDow,
    dayMeters: meters === null ? null : dayMetersOf(boards.daily, month),
  };
}

/* Read once a minute per month, per server instance: a tray asks for a
 * deck, two stills and two strips at once. */
const kept = new Map<string, { at: number; read: Promise<MonthStats> }>();
export function monthStatsKept(month: Month): Promise<MonthStats> {
  const hit = kept.get(month.key);
  if (hit && Date.now() - hit.at < 60_000) return hit.read;
  const read = monthStats(month);
  kept.set(month.key, { at: Date.now(), read });
  read.catch(() => kept.delete(month.key));
  return read;
}

/* The sticker ids and the count-up clips, here (no canvas) so the share
 * counter (api/row100k/share-event) can know the ids without drawing.
 * "month-grid-rowers" is retired (2026-11-29, monthShare.ts) and kept here
 * only so its id stays known and is never reused. */
export const MONTH_CARD_IDS = ["month-m", "month-m-solo", "month-rowers", "month-to-go", "month-day", "month-calendar", "month-calendar-card", "month-grid", "month-grid-rowers"] as const;
export const MONTH_CLIPS = ["m", "m-rowers", "calendar"] as const;
export type MonthClip = (typeof MONTH_CLIPS)[number];
