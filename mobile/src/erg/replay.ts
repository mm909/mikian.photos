import type { BoardRow, Me } from "../api";
import { addDays } from "../planner";
import type { Fresh } from "../screens/RowPage";
import type { Faked } from "../screens/RowScreen";
import type { TelemetryDoc } from "../pm5/session";
import type { HistRow } from "./highlights";
import { flat, ramp, step, synthDoc } from "./synthRow";

/* THE END OF A ROW, AGAIN (owner, 2026-12-14: "I also need a way in the dev to simulate the end of
 * a row ... I just finished my 5K. What do the screens look like at the end? ... This is supposed to
 * be this dopamine loop, and I need to be able to play through that dopamine loop a lot").
 *
 * A finished row made up on the phone, with the board and the rows behind it, handed to the same
 * page a logged row lands on (RowPage.tsx, as a demo row: Faked), so the logged animation, the one
 * bar, the board move and the reading all run as they do after a real row. Nothing is sent and
 * nothing is kept: the page draws it from what is here, and Done drops it. */

export type ReplayKind = "usual" | "best" | "bests" | "pass3" | "first";
export const REPLAYS: { kind: ReplayKind; label: string; sub: string }[] = [
  { kind: "usual", label: "A usual 5K", sub: "Your pace, one place up the board." },
  { kind: "best", label: "A new 5K best", sub: "Seven seconds under your best 5K." },
  /* Two bests at once (owner, 2026-12-15: "It needs to feel cool when you get a new best pace"):
     the fastest 10K and, with a 5K rowed earlier the same day, the biggest day (12-15: only the
     bests the records page keeps), for the NEW BEST stamp's second line. */
  { kind: "bests", label: "Two new bests", sub: "A 10K nine seconds under your best, and your biggest day." },
  { kind: "pass3", label: "Passes three", sub: "A 5K that climbs three places." },
  { kind: "first", label: "First row ever", sub: "Nothing before it: no rows, no meters." },
];

const NAMES = ["Abe L.", "Jordan K.", "Amy R.", "Sam T.", "Priya N.", "Luis M.", "Kate W.", "Dev P.", "Noor H.", "Ben C.", "Rosa F.", "Tom G.", "Ivy S.", "Max D."];

/* The month board around the rower: `pass` lines between what they had and what they will have,
 * five over those, two under. The rower's line holds the meters before the row; the page adds
 * the row (RowPage.tsx withMeters), as it does for a demo row. */
function boardOf(me: { num: number; name: string }, before: number, meters: number, pass: number): BoardRow[] {
  const rows: BoardRow[] = [];
  let n = 0;
  const other = (m: number): BoardRow => ({ rowerNumber: 101 + n * 7, name: NAMES[n++ % NAMES.length], meters: Math.round(m / 10) * 10, unranked: false, me: false });
  const after = before + meters;
  for (let i = 5; i >= 1; i--) rows.push(other(after + 900 + i * 2_400));
  for (let i = pass; i >= 1; i--) rows.push(other(before + (meters * i) / (pass + 1)));
  rows.push({ rowerNumber: me.num, name: me.name, meters: before, unranked: false, me: true });
  for (let i = 1; i <= 2; i++) rows.push(other(Math.max(0, before - i * 1_700)));
  return rows;
}

/* Their 5Ks before this one, a few days apart. */
function fives(today: string, seconds: number[], from = 2): HistRow[] {
  return seconds.map((s, i) => ({ id: `replay-h${i}`, day: addDays(today, -(from + (seconds.length - 1 - i) * 3)), m: 5000, s, at: i }));
}

export function replayOf(kind: ReplayKind, me: Me, today: string, now = Date.now()): { fresh: Fresh; doc: TelemetryDoc; fake: Faked } {
  const who = { num: me.me?.rowerNumber ?? 1, name: me.me?.displayName || me.name || "You" };
  const monthWord = me.month?.label.split(" ")[0] ?? "This month";
  const goal = me.month?.goal ?? 100_000;
  const life = me.totals?.meters ?? 0;
  const startedAt = new Date(now - 21 * 60_000).toISOString();

  let doc: TelemetryDoc;
  let history: HistRow[];
  let monthBefore: number;
  let lifeBefore: number;
  let pass: number;
  let meters = 5000;
  if (kind === "bests") {
    meters = 10_000;
    doc = synthDoc({ meters, pace: flat(118), spm: flat(25), wobble: 0.3, seed: 45, startedAt });
    const s = doc.totals.tenths / 10;
    const five = s / 2 + 30;
    /* Days back, meters, seconds: the 10Ks slower than this one, and a 5K this morning, so the
       day comes to 15,000 m against 10,000 the most before. */
    const past: [number, number, number][] = [[27, 10_000, s + 21], [23, 5000, five], [18, 10_000, s + 9], [13, 5000, five + 4], [8, 10_000, s + 14], [3, 5000, five - 2], [1, 5000, five + 1], [0, 5000, five + 3]];
    history = past.map(([d, m, sec], i) => ({ id: `replay-h${i}`, day: addDays(today, -d), m, s: sec, at: i }));
    monthBefore = 64_000;
    lifeBefore = Math.max(life, monthBefore + 240_000);
    pass = 2;
  } else if (kind === "first") {
    /* With a strap, so the reading has something of its own to say with nothing to compare. */
    doc = synthDoc({ meters: 5000, pace: flat(128), spm: flat(23), hr: ramp(138, 176, 0.05, 1), seed: 41, startedAt });
    history = [];
    monthBefore = 0;
    lifeBefore = 0;
    pass = 2;
  } else if (kind === "best") {
    doc = synthDoc({ meters: 5000, pace: flat(116.2), spm: step(26, 31, 0.82), seed: 42, startedAt });
    const s = doc.totals.tenths / 10;
    history = fives(today, [s + 7, s + 19, s + 12, s + 15, s + 24]);
    monthBefore = 58_400;
    lifeBefore = Math.max(life, monthBefore + 240_000);
    pass = 1;
  } else if (kind === "pass3") {
    doc = synthDoc({ meters: 5000, pace: flat(120.4), spm: flat(24), wobble: 0.3, seed: 43, startedAt });
    const s = doc.totals.tenths / 10;
    history = fives(today, [s - 6, s + 4, s - 2, s + 3, s - 9]);
    monthBefore = 71_200;
    lifeBefore = Math.max(life, monthBefore + 240_000);
    pass = 3;
  } else {
    doc = synthDoc({ meters: 5000, pace: step(121, 115, 0.64), spm: step(25, 28, 0.64), seed: 44, startedAt });
    const s = doc.totals.tenths / 10;
    history = fives(today, [s - 4, s + 6, s + 2, s - 3, s + 5, s + 1]);
    monthBefore = 42_300;
    lifeBefore = Math.max(life, monthBefore + 240_000);
    pass = 1;
  }
  const seconds = doc.totals.tenths / 10;
  history = [...history, { id: "demo", day: today, m: meters, s: seconds, at: now }];
  return {
    fresh: { meters, monthBefore, lifeBefore, inMonth: true, goal, monthWord },
    doc,
    fake: { title: "", caption: "", seconds, photos: [], day: today, board: boardOf(who, monthBefore, meters, pass), history },
  };
}
