/* RACE DAY 2 (owner, 2026-12-09): "It's going to be at the Strip Barbell.
 * It's going to be on January 30th. It's going to be at 6 to 9 p.m. First
 * wave starts at 6:15 or 6:10, one of the two. You decide the schedule
 * there, but ... waves start 40 minutes apart. It's going to be single,
 * double, single, double. There's 10 slots on each wave."
 *
 * A NEW BUILD, not race day 1 extended (owner, same day: "I don't really
 * like whatever the sign up page was before ... I think we just needed
 * something new because we can make it better"). Race day 1 (raceday.ts,
 * RowRaceSignup) is left as it is: its archive and results still read it.
 *
 * THE RACE LIVES HERE, in code — the day, the place, the four waves and
 * their times — and is client-safe, so the site's page, its form and the
 * routes the app reads all print the same words. Who took which place
 * lives in RowRaceEntry (raceday2Data.ts). Instants are real Pacific
 * (America/Los_Angeles): January is UTC-8, not the fixed UTC-7 race day 1
 * was written against.
 *
 * THE SCHEDULE, PICKED (he left it to us): the doors at 6:00, the first
 * wave at 6:10 so the room has ten minutes to settle, then every forty
 * minutes — 6:10 singles, 6:50 doubles, 7:30 singles, 8:10 doubles. The
 * last wave is off the ergs by about 8:40, inside the 9:00 close.
 *
 * A DOUBLE TAKES ONE ERG (picked; race day 1 had no doubles, and its
 * builder's note in raceday.ts said "a PAIR per lane"): two rowers who
 * signed up together share one machine, so a doubles wave is ten pairs on
 * ten ergs, twenty people. If the owner wants two ergs side by side
 * instead, ERGS_PER_PAIR = 2 and a doubles wave holds five pairs; every
 * count reads it. */

export type RaceFormat = "single" | "double";

export type Wave2 = {
  /* 1-based, as the console and the message say it. */
  n: number;
  format: RaceFormat;
  /* When the wave goes off, as an instant. */
  at: number;
};

export type Race2 = {
  slug: string;
  title: string;
  /* "Saturday, January 30" — plain month names (CLAUDE.md, 2026-11-28). */
  when: string;
  year: number;
  venue: string;
  room: string;
  venueUrl: string;
  meters: number;
  opensAt: number;
  endsAt: number;
  /* Ergs on the floor, each wave. */
  slots: number;
  waves: Wave2[];
  /* Signed on the gym's own system (Wodify), as at race day 1: the site can
   * only link it and remember the answer. */
  waiver: { url: string; host: string };
};

/* "Two rowers, one erg" (see the head of this file). */
export const ERGS_PER_PAIR = 1;

const MIN = 60_000;
/* 6:10 PM Pacific on Saturday, January 30, 2027 is 02:10Z on the 31st. */
const FIRST = Date.UTC(2027, 0, 31, 2, 10, 0);

export const RACE2: Race2 = {
  slug: "raceday-2027-01-30",
  title: "Race day",
  when: "Saturday, January 30",
  year: 2027,
  venue: "The Strip Barbell",
  room: "The Engine Room",
  venueUrl: "https://thestripbarbell.com",
  /* The distance is race day 1's (5,000 m); the owner named the night, not
   * the piece. One place to change it. */
  meters: 5000,
  opensAt: Date.UTC(2027, 0, 31, 2, 0, 0),
  endsAt: Date.UTC(2027, 0, 31, 5, 0, 0),
  slots: 10,
  waves: [
    { n: 1, format: "single", at: FIRST },
    { n: 2, format: "double", at: FIRST + 40 * MIN },
    { n: 3, format: "single", at: FIRST + 80 * MIN },
    { n: 4, format: "double", at: FIRST + 120 * MIN },
  ],
  /* The gym's waiver, the same link race day 1 sent. */
  waiver: {
    url: "https://app.wodify.com/Token/SignWaiver?WaiverToken=A9C77171C1C472FF02B1FABB64AF3CD1FC0807324BBD0D3FC47FCCD838356278",
    host: "app.wodify.com",
  },
};

/* Names are taken until an hour after the doors shut, as at race day 1
 * (owner, 2026-09-25: "Let people sign up all the way through the
 * night"). */
export const SIGNUP_CLOSES_AT = RACE2.endsAt + 3_600_000;

export function signupOpen(at: number = Date.now()): boolean {
  return at < SIGNUP_CLOSES_AT;
}

/* How many places one wave holds: ten singles, or ten / ERGS_PER_PAIR
 * pairs. */
export function placesIn(w: Wave2, r: Race2 = RACE2): number {
  return w.format === "double" ? Math.floor(r.slots / ERGS_PER_PAIR) : r.slots;
}

export function waveOf(n: unknown, r: Race2 = RACE2): Wave2 | null {
  return r.waves.find((w) => w.n === n) ?? null;
}

const CLOCK = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" });

/* "6:10 PM", on the Las Vegas wall clock. */
export function clock(ms: number): string {
  return CLOCK.format(new Date(ms));
}

/* "6:00 – 9:00 PM". */
export function hours(r: Race2 = RACE2): string {
  const a = clock(r.opensAt);
  const b = clock(r.endsAt);
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} – ${b}` : `${a} – ${b}`;
}

export const FORMAT_WORD: Record<RaceFormat, string> = { single: "Singles", double: "Doubles" };

/* What each kind of wave is, in a line. */
export const FORMAT_LINE: Record<RaceFormat, string> = {
  single: "One rower, one erg.",
  double: ERGS_PER_PAIR === 1 ? "Two rowers, one erg." : "Two rowers, an erg each.",
};

/* When to be in the door: twenty minutes before the wave, and never
 * before the doors open (the first wave's rowers are told 6:00). */
export function arriveBy(w: Wave2, r: Race2 = RACE2): string {
  return clock(Math.max(r.opensAt, w.at - 20 * MIN));
}

/* "18:52" from 1132.4 s. Whole seconds, floored, as every race surface. */
export function fmtRaceSeconds(s: number): string {
  const t = Math.floor(s);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
}

/* THE MESSAGE (owner, 2026-12-09: "the ability to send out"). The owner
 * writes it in the console; these words fill in per entry, so one text
 * tells each rower their own wave. The default is a draft for him to
 * change, not something sent on its own. */
export const MESSAGE_FIELDS = ["{name}", "{wave}", "{time}", "{arrive}", "{format}", "{erg}"] as const;

export const DEFAULT_MESSAGE =
  "Race day is Saturday, January 30 at The Strip Barbell. You are in wave {wave} ({format}), off at {time}. Be in the door by {arrive}.";

export function fillMessage(text: string, e: { name: string; wave: number; slot: number | null }, r: Race2 = RACE2): string {
  const w = waveOf(e.wave, r);
  const first = e.name.trim().split(/\s+/)[0] ?? "";
  return text
    .replaceAll("{name}", first)
    .replaceAll("{wave}", String(e.wave))
    .replaceAll("{time}", w ? clock(w.at) : "")
    .replaceAll("{arrive}", w ? arriveBy(w, r) : "")
    .replaceAll("{format}", w ? FORMAT_WORD[w.format].toLowerCase() : "")
    .replaceAll("{erg}", e.slot ? String(e.slot) : "to be set");
}

/* IN DEVELOPMENT (CLAUDE.md: "By default, when there's a new page like
 * that, put it in development unless I say so"). The site's page, the
 * app's sign-up and the route they both write through answer an admin and
 * nobody else in production; open on a laptop. When the owner says race
 * day 2 goes live this turns true, the page drops its (dev) tag and its
 * noindex, and the links move where rowers find them. */
export const RACE2_LIVE = false;

export function race2ClosedTo(isAdmin: boolean): boolean {
  return !RACE2_LIVE && process.env.NODE_ENV === "production" && !isAdmin;
}
