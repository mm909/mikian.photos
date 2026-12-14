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
 * THE SCHEDULE: the doors at 6:00, then a wave every forty minutes from
 * 6:15 — 6:15 singles, 6:55 doubles, 7:35 singles, 8:15 doubles — and
 * rowers in the door fifteen minutes before theirs (owner, 2026-12-10:
 * "Should we do 6:15 and we say show up 15 minutes before your race? ...
 * That means we start at 8:15, and that gives us 45 minutes to do the
 * last wave"; it was 6:10 and twenty minutes before that day).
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
/* 6:15 PM Pacific on Saturday, January 30, 2027 is 02:15Z on the 31st. */
const FIRST = Date.UTC(2027, 0, 31, 2, 15, 0);

export const RACE2: Race2 = {
  slug: "raceday-2027-01-30",
  title: "Race day 2",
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

/* What each kind is, in a line (owner, 2026-12-10: "single, just you.
 * Doubles, split with a partner any way you want"; later that day: "we
 * can remove Hyrox style"). */
export const FORMAT_LINE: Record<RaceFormat, string> = {
  single: "Just you. All 5,000 meters.",
  double: "Two of you, one erg. Split the 5,000 any way you like.",
};

/* ---- the sign-up, from 2026-12-10 --------------------------------------
 * A ROWER PICKS SINGLES OR DOUBLES, NEVER A WAVE (owner, 2026-12-10: "I
 * don't let them pick earlier in the day, later in the day, because I
 * don't want waves to be half filled"; "I want to assign people waves").
 * An entry is made with wave 0, UNSET; the owner sets the waves from the
 * console once the field is in (planWaves below), and the page promises
 * the time by WAVES_BY. Until then a rower is told the two times their
 * kind can run at. */
export const UNSET = 0;

export function wavesFor(f: RaceFormat, r: Race2 = RACE2): Wave2[] {
  return r.waves.filter((w) => w.format === f);
}

/* How many places a kind holds across the night: twenty singles, and
 * twenty pairs (a pair is one place on one erg). */
export function capacityOf(f: RaceFormat, r: Race2 = RACE2): number {
  return wavesFor(f, r).reduce((t, w) => t + placesIn(w, r), 0);
}

/* "6:15 or 7:35 PM". */
export function choicesLine(f: RaceFormat, r: Race2 = RACE2): string {
  const t = wavesFor(f, r).map((w) => clock(w.at));
  if (t.length < 2) return t[0] ?? "";
  const pm = t.every((x) => x.endsWith(" PM"));
  return pm ? `${t.slice(0, -1).map((x) => x.slice(0, -3)).join(", ")} or ${t[t.length - 1]}` : `${t.slice(0, -1).join(", ")} or ${t[t.length - 1]}`;
}

/* The promise (owner, 2026-12-10: "should we say like you'll get it a week
 * before? Like it gets guaranteed, you'll get it at least a week
 * before"): a week before the night. */
export const WAVES_BY = "Saturday, January 23";

/* Owner, 2026-12-10: "we'll say arrive 15 minutes early" (it was twenty
 * earlier that day). */
export const ARRIVE_MIN = 15;

/* The night, top to bottom, for the page's timeline. */
export function timeline(r: Race2 = RACE2): { at: string; what: string; format: RaceFormat | null; n: number | null }[] {
  return [
    { at: clock(r.opensAt), what: "Doors", format: null, n: null },
    ...r.waves.map((w) => ({ at: clock(w.at), what: `Wave ${w.n} · ${FORMAT_WORD[w.format]}`, format: w.format, n: w.n })),
    { at: clock(r.endsAt), what: "Close", format: null, n: null },
  ];
}

/* WHO IS RACING (owner, 2026-12-10: "I want their name and their email
 * ... their birthday, and their gender ... Do we ask for their shirt
 * size? Why not?"). The same five for a partner. Gender is the board's own
 * two divisions (owner, same day: "It's just men's or women's. However,
 * we have the board for the gender there. Let's do that"), the letter
 * RowParticipant.division keeps, so a rower's profile fills it in; the
 * owner balances the singles waves by it ("ideally we have something like
 * 5 women and 5 men in each heat"). */
export const GENDERS = [
  { v: "F", label: "Women" },
  { v: "M", label: "Men" },
] as const;
export type Gender = (typeof GENDERS)[number]["v"];
/* XS to 5XL, scrolled sideways on a phone (owner, same day: "allow us to
 * scroll past a 3XL ... allow us to have bigger shirt sizes there"). */
export const SHIRTS = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"] as const;
export type Shirt = (typeof SHIRTS)[number];

export type Racer = { name: string; email: string; birthday: string; gender: Gender | ""; shirt: Shirt | "" };
export const NO_RACER: Racer = { name: "", email: "", birthday: "", gender: "", shirt: "" };

export const isGender = (v: unknown): v is Gender => typeof v === "string" && GENDERS.some((g) => g.v === v);
export const isShirt = (v: unknown): v is Shirt => typeof v === "string" && (SHIRTS as readonly string[]).includes(v);
export const isEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/* "1994-03-07", a real day, between 1920 and fourteen years before the
 * night. Anything else is null. */
export function parseBirthday(v: unknown, r: Race2 = RACE2): string | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  if (y < 1920 || t > Date.now()) return null;
  return v.trim();
}

/* Every racer is 18 by the night (owner, 2026-12-10: "Let's make it 18.
 * You got to be 18"). */
export const MIN_AGE = 18;

export function oldEnough(birthday: string, r: Race2 = RACE2): boolean {
  const [y, mo, d] = birthday.split("-").map(Number);
  const night = new Date(r.opensAt - 8 * 3_600_000);
  const age = night.getUTCFullYear() - y - (night.getUTCMonth() + 1 < mo || (night.getUTCMonth() + 1 === mo && night.getUTCDate() < d) ? 1 : 0);
  return age >= MIN_AGE;
}

/* What is missing from a racer, as the form says it; null when whole. */
export function racerProblem(p: Racer, who: "you" | "partner"): string | null {
  const your = who === "you" ? "your" : "your partner's";
  if (p.name.trim().length < 2) return `Add ${your} name.`;
  if (!isEmail(p.email.trim())) return `Add ${your} email.`;
  const day = parseBirthday(p.birthday);
  if (!day) return p.birthday.trim() ? `That birthday doesn't look right.` : `Add ${your} birthday.`;
  if (!oldEnough(day)) return who === "you" ? `Racers must be ${MIN_AGE} by race day.` : `Your partner must be ${MIN_AGE} by race day.`;
  if (!isGender(p.gender)) return who === "you" ? "Pick women or men." : "Pick women or men for your partner.";
  if (!isShirt(p.shirt)) return `Pick ${your} shirt size.`;
  return null;
}

/* SETTING THE WAVES (owner, 2026-12-10: "I don't want waves to be half
 * filled"; "ideally we have something like 5 women and 5 men in each heat,
 * like on the singles, and doubles, just gonna be very mixed"). FILL,
 * THEN BALANCE: a kind runs as few waves as hold it (twelve singles is two
 * waves of six; nine is one wave), the earliest first, and the rowers are
 * dealt across them in sign-up order so each wave gets its share of each
 * gender. Pure: the console's PLAN button writes what this returns. */
export function planWaves<T extends { id: string; gender: string; createdAt: number }>(f: RaceFormat, entries: T[], r: Race2 = RACE2): Map<string, number> {
  const waves = wavesFor(f, r);
  const out = new Map<string, number>();
  if (waves.length === 0 || entries.length === 0) return out;
  const per = placesIn(waves[0], r);
  const used = waves.slice(0, Math.min(waves.length, Math.max(1, Math.ceil(entries.length / per))));
  const sorted = [...entries].sort((a, b) => a.createdAt - b.createdAt);
  const count = new Map(used.map((w) => [w.n, { all: 0, by: new Map<string, number>() }]));
  /* Women first, then men, then the rest, each dealt to the wave that has
   * fewest of them (then fewest in all, then the earlier). */
  const order = [...sorted.filter((e) => e.gender === "F"), ...sorted.filter((e) => e.gender === "M"), ...sorted.filter((e) => e.gender !== "F" && e.gender !== "M")];
  for (const e of f === "double" ? sorted : order) {
    let best: Wave2 | null = null;
    for (const w of used) {
      const c = count.get(w.n)!;
      if (c.all >= per) continue;
      if (!best) {
        best = w;
        continue;
      }
      const b = count.get(best.n)!;
      const g = f === "double" ? 0 : (c.by.get(e.gender) ?? 0) - (b.by.get(e.gender) ?? 0);
      if (g < 0 || (g === 0 && c.all < b.all)) best = w;
    }
    if (!best) break;
    const c = count.get(best.n)!;
    c.all++;
    c.by.set(e.gender, (c.by.get(e.gender) ?? 0) + 1);
    out.set(e.id, best.n);
  }
  return out;
}

/* A RACER'S OWN ASK (owner, 2026-12-14, of Viri, who asked for "wave 2" by DM because she gets off
 * work at 6:30: "she meant the second wave ... let's just assign her at wave 3. We need a way to be
 * able to know that ... we just want to make sure that we remember that request"). The ask lives in
 * the entry's note, which the console shows, as "Asked: wave N" and then the why. PLAN keeps every
 * ask: it swaps the asker with a rower of the same gender already dealt to the asked wave, so the
 * waves keep their counts and their balance. */
export function askedWave(note: string): number | null {
  const m = /^asked:\s*wave\s*(\d+)/i.exec(note.trim());
  return m ? Number(m[1]) : null;
}

export function keepAsks<T extends { id: string; gender: string; note: string }>(plan: Map<string, number>, entries: T[]): Map<string, number> {
  const out = new Map(plan);
  const pinned = new Set<string>();
  for (const e of entries) {
    const want = askedWave(e.note);
    const got = out.get(e.id);
    if (want === null || got === undefined) continue;
    pinned.add(e.id);
    if (got === want) continue;
    const there = entries.filter((x) => out.get(x.id) === want && !pinned.has(x.id) && askedWave(x.note) === null);
    const other = there.find((x) => x.gender === e.gender) ?? there[0];
    if (other) out.set(other.id, got);
    out.set(e.id, want);
  }
  return out;
}

/* When to be in the door: ARRIVE_MIN before the wave, and never
 * before the doors open (the first wave's rowers are told 6:00). */
export function arriveBy(w: Wave2, r: Race2 = RACE2): string {
  return clock(Math.max(r.opensAt, w.at - ARRIVE_MIN * MIN));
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
  "Race day 2 is Saturday, January 30 at The Strip Barbell. You are in wave {wave} ({format}), off at {time}. Be in the door by {arrive}.";

export function fillMessage(text: string, e: { name: string; wave: number; slot: number | null; format?: RaceFormat }, r: Race2 = RACE2): string {
  const w = waveOf(e.wave, r);
  const f = w?.format ?? e.format ?? "single";
  const first = e.name.trim().split(/\s+/)[0] ?? "";
  return text
    .replaceAll("{name}", first)
    .replaceAll("{wave}", w ? String(w.n) : "to be set")
    .replaceAll("{time}", w ? clock(w.at) : choicesLine(f, r))
    .replaceAll("{arrive}", w ? arriveBy(w, r) : `${ARRIVE_MIN} minutes before your wave`)
    .replaceAll("{format}", FORMAT_WORD[f].toLowerCase())
    .replaceAll("{erg}", e.slot ? String(e.slot) : "to be set");
}

/* IN DEVELOPMENT (CLAUDE.md: "By default, when there's a new page like
 * that, put it in development unless I say so"). The site's page, the
 * app's sign-up and the route they both write through answer an admin and
 * nobody else in production; open on a laptop. When the owner says race
 * day 2 goes live this turns true, the page drops its (dev) tag and its
 * noindex, and the links move where rowers find them. */
/* LIVE since 2026-12-10 (owner: "make these changes, merge it, publish it
 * live"). */
export const RACE2_LIVE = true;

export function race2ClosedTo(isAdmin: boolean): boolean {
  return !RACE2_LIVE && process.env.NODE_ENV === "production" && !isAdmin;
}
