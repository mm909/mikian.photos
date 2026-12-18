/* BLACK AND WHITE (owner, 2026-11-22, with Instagram and Strava open
 * beside the app: "we need the black and white. That's what we need to
 * be"; "the color scheme we have to take"; "I don't really give a shit
 * about the blue ... we're kind of going over something that's pretty
 * blue heavy to not blue ... I think this is better. It's easier on the
 * eyes"). A white page, near-black type, one grey for what is secondary
 * and a hairline for what divides. Until that day the ground was the
 * website's cream (#F4F3EE) with the water blue on every figure
 * (2026-11-14: "good text size and font and blue color"). The blue stays
 * as the accent for the few things that act or are the rower's own (the
 * button that follows, a like, the rower's boat on the race page, the
 * charts), and is off the figures of a row. */
const LIGHT = {
  paper: "#FFFFFF",
  card: "#FFFFFF",
  ink: "#15171a",
  soft: "#3b3e42",
  gray: "#737373",
  line: "#DBDBDB",
  accent: "#0077B6",
  accentLight: "#4FB3EA",
  pale: "#EFEFEF",
  good: "#2f7d4f",
  /* The quiet ground behind a table or a chosen line. */
  tint: "#F5F5F5",
  /* The board's wash behind a row: the field's, and the viewer's own. */
  wash: "rgba(21,23,26,0.09)",
  washMe: "rgba(0,119,182,0.3)",
  /* Type and icons drawn ON an accent fill (a filled button, a chip). */
  onAccent: "#FFFFFF",
};

/* THE DARK LOOK (owner, 2026-11-21: "does the app look terrible if it's
 * dark mode? Let's see what it looks like"; "I would like a dark mode
 * version ... it's that matte blue is what we currently have"). The site's
 * ink look turned over: ink for the ground, cream for the type, and the
 * blue the site uses where the accent sits on ink (#1A90D4, CLAUDE.md).
 * Never the default: cream is (CLAUDE.md, "never dark by default"). A rower
 * turns it on in SETTINGS, on that phone only.
 * MONOCHROME (owner, 2026-11-29: "What if we went monochrome in dark mode?
 * Let's do that. Go monochrome in dark mode."): no blue and no green in the
 * dark look; the accent is white, so what sits on it is black (onAccent). */
const DARK: typeof LIGHT = {
  paper: "#000000",
  card: "#000000",
  ink: "#F5F5F5",
  soft: "#d0d0d0",
  gray: "#A8A8A8",
  line: "#262626",
  accent: "#FFFFFF",
  accentLight: "#BDBDBD",
  pale: "#1c1c1c",
  good: "#BDBDBD",
  tint: "#121212",
  wash: "rgba(244,243,238,0.08)",
  washMe: "rgba(255,255,255,0.22)",
  onAccent: "#000000",
};

/* The colours in use. ONE object, changed in place by setLook, so every
 * style that reads it while drawing follows the look; the few styles built
 * once when a file loads register with onLook and are built again. The
 * app's root is mounted afresh after a change (App.tsx). */
export const C = { ...LIGHT };
let dark = false;
const hooks: (() => void)[] = [];
export const isDark = () => dark;
export function onLook(f: () => void): void {
  hooks.push(f);
}
export function setLook(toDark: boolean): void {
  dark = toDark;
  Object.assign(C, toDark ? DARK : LIGHT);
  for (const f of hooks) f();
}

/* The site's three faces: Archivo Black for figures and heads, Archivo for
 * reading, Space Mono for the small capitals. Loaded in App.tsx. A custom
 * face carries its own weight, so styles name a face and never a weight. */
export const F = {
  black: "ArchivoBlack_400Regular",
  bold: "Archivo_700Bold",
  semi: "Archivo_600SemiBold",
  sans: "Archivo_400Regular",
  mono: "SpaceMono_400Regular",
  monoBold: "SpaceMono_700Bold",
};

export const fmtInt = (v: number): string => Math.round(v).toLocaleString("en-US");

/* 1247.3 s -> "20:47.3" */
export function fmtClock(seconds: number, tenths = true): string {
  const t = Math.max(0, Math.floor(seconds * 10 + 1e-6));
  const h = Math.floor(t / 36000);
  const m = Math.floor((t % 36000) / 600);
  const s = Math.floor((t % 600) / 10);
  const body = `${h ? String(m).padStart(2, "0") : m}:${String(s).padStart(2, "0")}${tenths ? `.${t % 10}` : ""}`;
  return h ? `${h}:${body}` : body;
}

/* "1:57.3" -> "1:57", rounded: a split where the tenths are noise (owner,
 * 2026-11-21, of the feed: "we do not need the decimal points. We can just
 * leave it at 157"). Anything that is not a clock is handed back as it is. */
/* THE LINE UNDER A ROW'S NAME: the day it was rowed, and the clock only when the clock is that
 * day's. A row logged by hand for another day has the hour it was TYPED IN, which is not an hour it
 * was rowed (the usability audit, 2026-12-18, Fig. 529: "Dec 17 · 1:15 AM" for a row typed in on
 * the 18th). `day` is the day rowed and `dayKey` the day of the clock, both "2026-12-17". */
export function rowedLine(r: { rowedStr: string; clockStr: string; day?: string; dayKey?: string }): string {
  return r.day && r.dayKey && r.day !== r.dayKey ? r.rowedStr : `${r.rowedStr} · ${r.clockStr}`;
}

export function wholeSplit(s: string): string {
  const m = /^(\d+):(\d{2})\.(\d)$/.exec(s);
  if (!m) return s;
  const t = Math.round(Number(m[1]) * 60 + Number(m[2]) + Number(m[3]) / 10);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

export const fmtPace = (pace: number): string => (pace > 0 && pace < 600 ? fmtClock(pace) : "-:--.-");

/* Local calendar day, "YYYY-MM-DD". */
export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* The challenge's day, "YYYY-MM-DD", on the Pacific clock the site keeps
 * (lib/row100k pacificDay), wherever the phone is. A phone without the
 * time zones falls back to its own day. */
let pacificFmt: Intl.DateTimeFormat | null | undefined;
export function pacificDayKey(d = new Date()): string {
  if (pacificFmt === undefined) {
    try {
      pacificFmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" });
    } catch {
      pacificFmt = null;
    }
  }
  if (!pacificFmt) return dayKey(d);
  const p = Object.fromEntries(pacificFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return p.year && p.month && p.day ? `${p.year}-${p.month}-${p.day}` : dayKey(d);
}

/* DAYS LEFT IN A MONTH, TODAY COUNTED (owner, 2026-11-29: "when we say
 * November 2026, 1 day left, there's 2 days. There's today and
 * tomorrow"): on November 29, 2. Pacific. Null for a month that is not
 * the one being rowed. */
export function daysLeftIn(monthKey: string, d = new Date()): number | null {
  const today = pacificDayKey(d);
  if (today.slice(0, 7) !== monthKey) return null;
  const [y, m] = monthKey.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return days - Number(today.slice(8, 10)) + 1;
}

/* 5398 s -> "1 h 29 m"; under an hour, "29 m". */
export function fmtHours(seconds: number): string {
  const m = Math.round(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} m` : `${m} m`;
}

/* THE LIFETIME TAG (owner, 2026-11-20: "showing their meters tag (10k, 50,
 * 100, 250, 500 etc)"; "I like the ladder of lifetime meter stamps"): the
 * highest rung a rower's all-time meters have reached, or null under the
 * first. */
export const LADDER: { meters: number; tag: string }[] = [
  { meters: 10_000, tag: "10K" },
  { meters: 50_000, tag: "50K" },
  { meters: 100_000, tag: "100K" },
  { meters: 250_000, tag: "250K" },
  { meters: 500_000, tag: "500K" },
  { meters: 1_000_000, tag: "1M" },
  { meters: 2_000_000, tag: "2M" },
  { meters: 5_000_000, tag: "5M" },
];
export function lifetimeTag(meters: number): { tag: string; next: { meters: number; tag: string } | null } | null {
  let at = -1;
  for (let i = 0; i < LADDER.length; i++) if (meters >= LADDER[i].meters) at = i;
  const next = LADDER[at + 1] ?? null;
  return at < 0 ? (next ? { tag: "", next } : null) : { tag: LADDER[at].tag, next };
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
