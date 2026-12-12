import { db } from "@/lib/db";
import { CHALLENGE, CHALLENGE_LIVE } from "@/lib/row100k";
import { notifyOwner } from "@/lib/rowNotify";
import { sendOwnerNotification, sendPlainEmail } from "@/lib/email";
import { ARRIVE_MIN, NO_RACER, RACE2, UNSET, WAVES_BY, arriveBy, capacityOf, choicesLine, clock, fillMessage, fmtRaceSeconds, isGender, isShirt, placesIn, timeline, waveOf, wavesFor, FORMAT_LINE, FORMAT_WORD, type Gender, type Race2, type RaceFormat, type Racer, type Shirt } from "./raceday2";

/* RACE DAY 2, THE TABLE SIDE (raceday2.ts has the race). Who took which
 * place, what the page and the app's sign-up show, the owner's console,
 * the note to him on every save and the message he sends the field.
 * SERVER ONLY. */

export type Entry2 = {
  id: string;
  userId: string;
  participantId: string | null;
  format: RaceFormat;
  wave: number;
  slot: number | null;
  name: string;
  email: string;
  partnerName: string;
  partnerEmail: string;
  birthday: string;
  gender: string;
  shirt: string;
  partnerBirthday: string;
  partnerGender: string;
  partnerShirt: string;
  waiverAt: Date | null;
  partnerWaiverAt: Date | null;
  note: string;
  withdrewAt: Date | null;
  toldAt: Date | null;
  createdAt: Date;
};

const SELECT = {
  id: true,
  userId: true,
  participantId: true,
  format: true,
  wave: true,
  slot: true,
  name: true,
  email: true,
  partnerName: true,
  partnerEmail: true,
  birthday: true,
  gender: true,
  shirt: true,
  partnerBirthday: true,
  partnerGender: true,
  partnerShirt: true,
  waiverAt: true,
  partnerWaiverAt: true,
  note: true,
  withdrewAt: true,
  toldAt: true,
  createdAt: true,
} as const;

/* ONE ENTRY A KIND (owner, 2026-12-10: "whenever they come back to this
 * page, they need to be able to sign up for another race"): a rower can be
 * in the singles and in the doubles. The table keeps one row per race and
 * account, so a doubles entry is filed under its own key. Entries made
 * before this (under the race's own slug, either kind) are read as they
 * are: the `format` column says which kind a row is. */
export const keyFor = (f: RaceFormat, r: Race2 = RACE2): string => (f === "double" ? `${r.slug}/doubles` : r.slug);

export async function listEntries(r: Race2 = RACE2): Promise<Entry2[]> {
  const rows = await db.rowRaceEntry.findMany({ where: { race: { in: [r.slug, keyFor("double", r)] } }, select: SELECT, orderBy: { createdAt: "asc" } });
  return rows.map((x) => ({ ...x, format: x.format === "double" ? "double" : "single" }));
}

/* ---- what a rower sees ------------------------------------------------ */

export type WaveOpen = { n: number; format: RaceFormat; time: string; at: number; places: number; taken: number };
export type KindOpen = { format: RaceFormat; word: string; line: string; places: number; taken: number; waves: string[]; choices: string };

export type Mine2 = {
  id: string;
  format: RaceFormat;
  /* 0 until the owner sets it (raceday2.ts UNSET). */
  wave: number;
  time: string;
  /* When to be in the door (raceday2.ts arriveBy); "" until the wave is set. */
  arrive: string;
  /* The times this kind runs at, "6:10 or 7:30 PM". */
  choices: string;
  me: Racer;
  partner: Racer | null;
  waiver: boolean;
  /* True when the viewer is the PARTNER on somebody else's double: they
   * see it, they cannot change it. */
  asPartner: boolean;
  /* The name of whoever signed the pair up, for the partner's view. */
  by: string;
};

export function wavesOpen(rows: Entry2[], r: Race2 = RACE2): WaveOpen[] {
  return r.waves.map((w) => ({
    n: w.n,
    format: w.format,
    time: clock(w.at),
    at: w.at,
    places: placesIn(w, r),
    taken: rows.filter((e) => !e.withdrewAt && e.wave === w.n).length,
  }));
}

/* Each kind's places across the night, and how many are taken. */
export function kindsOpen(rows: Entry2[], r: Race2 = RACE2): Record<RaceFormat, KindOpen> {
  const one = (f: RaceFormat): KindOpen => ({
    format: f,
    word: FORMAT_WORD[f],
    line: FORMAT_LINE[f],
    places: capacityOf(f, r),
    taken: rows.filter((e) => !e.withdrewAt && e.format === f).length,
    waves: wavesFor(f, r).map((w) => clock(w.at)),
    choices: choicesLine(f, r),
  });
  return { single: one("single"), double: one("double") };
}

const racerOf = (name: string, email: string, birthday: string, gender: string, shirt: string): Racer => ({
  name,
  email,
  birthday,
  gender: isGender(gender) ? gender : "",
  shirt: isShirt(shirt) ? shirt : "",
});

function mineLine(e: Entry2, asPartner: boolean): Mine2 {
  const w = e.wave === UNSET ? null : waveOf(e.wave);
  const rower = racerOf(e.name, e.email, e.birthday, e.gender, e.shirt);
  const partner = e.format === "double" ? racerOf(e.partnerName, e.partnerEmail, e.partnerBirthday, e.partnerGender, e.partnerShirt) : null;
  return {
    id: e.id,
    format: e.format,
    wave: w ? w.n : UNSET,
    time: w ? clock(w.at) : "",
    arrive: w ? arriveBy(w) : "",
    choices: choicesLine(e.format),
    me: asPartner && partner ? partner : rower,
    partner: asPartner ? rower : partner,
    waiver: (asPartner ? e.partnerWaiverAt : e.waiverAt) !== null,
    asPartner,
    by: e.name,
  };
}

/* Every live entry the viewer is in: their own singles and doubles, and a
 * double somebody else put them on by their address. */
export function minesOf(rows: Entry2[], userId: string | null, email: string | null): Mine2[] {
  const out: Mine2[] = [];
  const live = rows.filter((e) => !e.withdrewAt);
  if (userId) for (const e of live) if (e.userId === userId) out.push(mineLine(e, false));
  const mail = (email ?? "").trim().toLowerCase();
  if (mail) for (const e of live) if (e.format === "double" && e.userId !== userId && e.partnerEmail.toLowerCase() === mail && !out.some((m) => m.format === "double")) out.push(mineLine(e, true));
  return out.sort((a, b) => (a.format === b.format ? 0 : a.format === "single" ? -1 : 1));
}

/* WHAT THE FORM STARTS WITH (owner, 2026-12-10: "if they're signed in
 * already, we should autofill some of that information"): their last
 * entry here, else their rower's profile (the name as written, the
 * birthday, the division, the shirt size) and the account's address. */
export async function prefillFor(o: { userId: string | null; email: string | null; participantId: string | null; name: string }, rows: Entry2[]): Promise<Racer> {
  if (!o.userId) return NO_RACER;
  const last = [...rows].reverse().find((e) => e.userId === o.userId);
  if (last) return racerOf(last.name, last.email || (o.email ?? ""), last.birthday, last.gender, last.shirt);
  let p: { fullName: string | null; displayName: string; birthday: Date | null; division: string; shirtSize: string | null } | null = null;
  if (o.participantId) {
    try {
      p = await db.rowParticipant.findUnique({ where: { id: o.participantId }, select: { fullName: true, displayName: true, birthday: true, division: true, shirtSize: true } });
    } catch (err) {
      console.error("raceday2: profile read failed (the form starts empty)", err);
    }
  }
  const gender: Gender | "" = p && (p.division === "F" || p.division === "M") ? p.division : "";
  const shirt: Shirt | "" = p?.shirtSize && isShirt(p.shirtSize) ? p.shirtSize : "";
  return {
    name: (p?.fullName || p?.displayName || o.name || "").trim(),
    email: o.email ?? "",
    birthday: p?.birthday ? p.birthday.toISOString().slice(0, 10) : "",
    gender,
    shirt,
  };
}

/* EVERYTHING THE PAGE AND THE APP DRAW FROM, one shape for both (the
 * site's page reads it on the server, the route answers it). */
export type Race2State = {
  race: {
    slug: string;
    title: string;
    when: string;
    year: number;
    venue: string;
    room: string;
    venueUrl: string;
    hours: string;
    meters: number;
    waiver: string;
    wavesBy: string;
    arriveMin: number;
    timeline: ReturnType<typeof timeline>;
  };
  open: boolean;
  kinds: Record<RaceFormat, KindOpen>;
  mine: Mine2[];
  signedIn: boolean;
  prefill: Racer;
};

export async function race2State(v: { userId: string | null; email: string | null; participantId: string | null; name: string }, open: boolean, hours: string, r: Race2 = RACE2): Promise<Race2State> {
  const rows = await listEntries(r);
  return {
    race: {
      slug: r.slug,
      title: r.title,
      when: r.when,
      year: r.year,
      venue: r.venue,
      room: r.room,
      venueUrl: r.venueUrl,
      hours,
      meters: r.meters,
      waiver: r.waiver.url,
      wavesBy: WAVES_BY,
      arriveMin: ARRIVE_MIN,
      timeline: timeline(r),
    },
    open,
    kinds: kindsOpen(rows, r),
    mine: minesOf(rows, v.userId, v.email),
    signedIn: v.userId !== null,
    prefill: await prefillFor(v, rows),
  };
}

/* ---- best 5K ----------------------------------------------------------- */

/* THE BEST 5K (owner, 2026-12-09: "if they've rowed a 5K before, I want to
 * see what their best 5K time is"): the fastest logged row within 50 m of
 * 5,000 (the stats page's rule), or their race day 1 time if that is
 * faster. Seconds, or nothing. */
export async function bestFives(participantIds: string[]): Promise<Map<string, number>> {
  const ids = [...new Set(participantIds.filter(Boolean))];
  const out = new Map<string, number>();
  if (ids.length === 0) return out;
  const [rows, raced] = await Promise.all([
    db.rowEntry.groupBy({ by: ["participantId"], where: { challenge: CHALLENGE, participantId: { in: ids }, meters: { gte: 4950, lte: 5050 }, seconds: { gt: 0 } }, _min: { seconds: true } }),
    db.rowRaceSignup.findMany({ where: { participantId: { in: ids }, tenths: { not: null }, status: "finished" }, select: { participantId: true, tenths: true } }),
  ]);
  for (const r of rows) if (r._min.seconds) out.set(r.participantId, r._min.seconds);
  for (const r of raced) {
    const s = (r.tenths as number) / 10;
    const had = out.get(r.participantId);
    if (had === undefined || s < had) out.set(r.participantId, s);
  }
  return out;
}

/* A partner is a name and maybe an address; the address finds their
 * account, and the account their rower. */
async function participantsByEmail(emails: string[]): Promise<Map<string, { participantId: string; userId: string }>> {
  const list = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  const out = new Map<string, { participantId: string; userId: string }>();
  if (list.length === 0) return out;
  const accounts = await db.photographer.findMany({ where: { email: { in: list, mode: "insensitive" } }, select: { id: true, email: true } });
  if (accounts.length === 0) return out;
  const parts = await db.rowParticipant.findMany({ where: { challenge: CHALLENGE, userId: { in: accounts.map((a) => a.id) } }, select: { id: true, userId: true } });
  const pidOf = new Map(parts.map((p) => [p.userId, p.id]));
  for (const a of accounts) {
    const pid = pidOf.get(a.id);
    out.set(a.email.toLowerCase(), { participantId: pid ?? "", userId: a.id });
  }
  return out;
}

/* THE BEST 5Ks ON WHO'S RACING (owner, 2026-12-11: "if we have a best 5K for that person in our
 * data, then we should show their best 5K on the who's racing section"). Beside each name of the
 * board, in the board's own order (boardOf): the console's rule (bestFives), as a clock, or null
 * when the rower has no 5K on ROW. A doubles partner is found by their address, as the console
 * finds them. */
export type BoardFives = { singles: (string | null)[]; doubles: [string | null, string | null][] };
export async function boardFives(rows: Entry2[]): Promise<BoardFives> {
  const live = rows.filter((e) => !e.withdrewAt);
  const partners = await participantsByEmail(live.filter((e) => e.format === "double").map((e) => e.partnerEmail));
  const pidOfPartner = (e: Entry2) => (e.partnerEmail ? partners.get(e.partnerEmail.toLowerCase())?.participantId : undefined) || undefined;
  const fives = await bestFives([...live.map((e) => e.participantId ?? ""), ...live.map((e) => pidOfPartner(e) ?? "")]);
  const five = (pid: string | null | undefined) => {
    const s = pid ? fives.get(pid) : undefined;
    return s === undefined ? null : fmtRaceSeconds(s);
  };
  return {
    singles: live.filter((e) => e.format === "single").map((e) => five(e.participantId)),
    doubles: live.filter((e) => e.format === "double").map((e) => [five(e.participantId), five(pidOfPartner(e))] as [string | null, string | null]),
  };
}

/* ---- the owner's console ---------------------------------------------- */

export type Person2 = { name: string; email: string; waiver: boolean; best5k: string | null; rowerNumber: number | null; gender: string; shirt: string; birthday: string };
export type Line2 = { id: string; format: RaceFormat; slot: number | null; rower: Person2; partner: Person2 | null; note: string; told: boolean; createdAt: number };
export type Wave2Board = WaveOpen & { lines: Line2[] };
/* The entries of a kind with no wave yet (owner, 2026-12-10: "I want to
 * assign people waves"), in the order they signed up. */
export type Pool2 = { format: RaceFormat; places: number; lines: Line2[] };

export async function adminBoard(r: Race2 = RACE2): Promise<{ waves: Wave2Board[]; pools: Pool2[]; shirts: Record<string, number>; withdrawn: (Line2 & { wave: number })[]; messages: { id: string; wave: number | null; body: string; pushed: number; emailed: number; at: number }[] }> {
  const rows = await listEntries(r);
  const partners = await participantsByEmail(rows.map((e) => e.partnerEmail));
  const pids = [...rows.map((e) => e.participantId ?? ""), ...[...partners.values()].map((p) => p.participantId)];
  const [fives, numbers, messages] = await Promise.all([
    bestFives(pids),
    db.rowParticipant.findMany({ where: { id: { in: pids.filter(Boolean) } }, select: { id: true, rowerNumber: true } }),
    db.rowRaceMessage.findMany({ where: { race: r.slug }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, wave: true, body: true, pushed: true, emailed: true, createdAt: true } }),
  ]);
  const numOf = new Map(numbers.map((p) => [p.id, p.rowerNumber]));
  const five = (pid: string | null | undefined) => {
    const s = pid ? fives.get(pid) : undefined;
    return s === undefined ? null : fmtRaceSeconds(s);
  };
  const line = (e: Entry2): Line2 => {
    const pp = e.partnerEmail ? partners.get(e.partnerEmail.toLowerCase()) : undefined;
    return {
      id: e.id,
      format: e.format,
      slot: e.slot,
      rower: { name: e.name, email: e.email, waiver: e.waiverAt !== null, best5k: five(e.participantId), rowerNumber: e.participantId ? (numOf.get(e.participantId) ?? null) : null, gender: e.gender, shirt: e.shirt, birthday: e.birthday },
      partner: e.format === "double" ? { name: e.partnerName, email: e.partnerEmail, waiver: e.partnerWaiverAt !== null, best5k: five(pp?.participantId), rowerNumber: pp?.participantId ? (numOf.get(pp.participantId) ?? null) : null, gender: e.partnerGender, shirt: e.partnerShirt, birthday: e.partnerBirthday } : null,
      note: e.note,
      told: e.toldAt !== null,
      createdAt: e.createdAt.getTime(),
    };
  };
  /* In the owner's order: the erg he set, then the order they signed up. */
  const order = (a: Entry2, b: Entry2) => (a.slot ?? 99) - (b.slot ?? 99) || a.createdAt.getTime() - b.createdAt.getTime();
  const live = rows.filter((e) => !e.withdrewAt);
  const waves = wavesOpen(rows, r).map((w) => ({ ...w, lines: live.filter((e) => e.wave === w.n).sort(order).map(line) }));
  const byAge = (a: Entry2, b: Entry2) => a.createdAt.getTime() - b.createdAt.getTime();
  const pools = (["single", "double"] as RaceFormat[]).map((f) => ({ format: f, places: capacityOf(f, r), lines: live.filter((e) => e.format === f && e.wave === UNSET).sort(byAge).map(line) }));
  /* The shirts to order, every rower and partner on the night. */
  const shirts: Record<string, number> = {};
  for (const e of live) for (const s of e.format === "double" ? [e.shirt, e.partnerShirt] : [e.shirt]) shirts[s || "?"] = (shirts[s || "?"] ?? 0) + 1;
  const withdrawn = rows.filter((e) => e.withdrewAt).map((e) => ({ ...line(e), wave: e.wave }));
  return { waves, pools, shirts, withdrawn, messages: messages.map((m) => ({ id: m.id, wave: m.wave, body: m.body, pushed: m.pushed, emailed: m.emailed, at: m.createdAt.getTime() })) };
}

/* ---- telling the owner ------------------------------------------------- */

/* EVERY SAVE TELLS HIM (CLAUDE.md: "Give me an email every single time
 * someone signs up"; "anything that I get a notification for, like a push
 * notification for, I no longer need an email for"): a push to his phone,
 * and the email only when the push could not go. After the write, under a
 * clock, never thrown: a sign-up can not be lost to the note about it.
 * Never from the demo namespace. */
export async function tellOwner(what: "new" | "changed" | "withdrew", e: { name: string; email: string; format: RaceFormat; partnerName: string }, r: Race2 = RACE2): Promise<void> {
  if (CHALLENGE !== CHALLENGE_LIVE) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const rows = await listEntries(r);
    const k = kindsOpen(rows, r)[e.format];
    const who = e.format === "double" && e.partnerName ? `${e.name} and ${e.partnerName}` : e.name;
    const verb = what === "new" ? "signed up for" : what === "changed" ? "changed their entry in" : "backed out of";
    const line = `${who} ${verb} race day 2 ${FORMAT_WORD[e.format].toLowerCase()}. ${k.taken} of ${k.places} ${e.format === "double" ? "pairs" : "places"} taken.`;
    const capped = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), 4000);
    });
    const pushed = await Promise.race([notifyOwner(line, { kind: "raceday" }), capped]);
    if (pushed) return;
    const total = rows.filter((x) => !x.withdrewAt).length;
    const sent = await sendOwnerNotification(`Race day 2: ${who} ${what === "withdrew" ? "backed out" : what === "new" ? "signed up" : "changed their entry"}`, `${line}\n\n${total} entries across the night.\nAddress: ${e.email || "none given"}`, e.email || undefined);
    if (!sent.ok) console.error(`raceday2: owner note not sent — ${sent.error}`);
  } catch (err) {
    console.error("raceday2: owner note blew up (the save stands)", err);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/* ---- the message to the field ----------------------------------------- */

export type Recipient = { entryId: string; name: string; email: string; userId: string | null; wave: number; slot: number | null; format: RaceFormat };

/* Everybody a message to `wave` (or every wave) reaches: each rower who
 * signed up, and each partner — with their own account when their address
 * has one, so a phone with the app gets it as a push. */
export async function recipients(wave: number | null, r: Race2 = RACE2): Promise<Recipient[]> {
  const rows = (await listEntries(r)).filter((e) => !e.withdrewAt && (wave === null || e.wave === wave));
  const partners = await participantsByEmail(rows.map((e) => e.partnerEmail));
  const out: Recipient[] = [];
  for (const e of rows) {
    out.push({ entryId: e.id, name: e.name, email: e.email, userId: e.userId, wave: e.wave, slot: e.slot, format: e.format });
    if (e.format === "double" && e.partnerName) {
      const acct = e.partnerEmail ? partners.get(e.partnerEmail.toLowerCase()) : undefined;
      out.push({ entryId: e.id, name: e.partnerName, email: e.partnerEmail, userId: acct?.userId ?? null, wave: e.wave, slot: e.slot, format: e.format });
    }
  }
  return out;
}

/* SENT ONLY ON THE OWNER'S CONFIRM (the console asks twice and says to
 * how many). A push to every phone the person has the app on, and the
 * email to every address — both, so a rower without the app is not missed
 * and one with it has the words in their mail on the night. From a dev
 * server nothing leaves: it answers what WOULD have gone. */
export async function sendToField(o: { text: string; wave: number | null; by: string }, r: Race2 = RACE2): Promise<{ people: number; pushed: number; emailed: number; dryRun: boolean }> {
  const list = await recipients(o.wave, r);
  const live = process.env.NODE_ENV === "production" && CHALLENGE === CHALLENGE_LIVE;
  const userIds = [...new Set(list.map((p) => p.userId).filter((x): x is string => !!x))];
  const tokens = userIds.length ? await db.rowPushToken.findMany({ where: { userId: { in: userIds } }, select: { userId: true, token: true } }) : [];
  const pushes = list.flatMap((p) => tokens.filter((t) => t.userId === p.userId).map((t) => ({ to: t.token, title: "Race day 2", body: fillMessage(o.text, p, r), data: { kind: "raceday" }, sound: "default" })));
  const mails = list.filter((p) => /.+@.+\..+/.test(p.email));
  let pushed = 0;
  let emailed = 0;
  if (live) {
    for (let i = 0; i < pushes.length; i += 100) {
      try {
        const res = await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(pushes.slice(i, i + 100)) });
        if (res.ok) pushed += pushes.slice(i, i + 100).length;
        else console.error(`raceday2: push service answered ${res.status}`);
      } catch (err) {
        console.error("raceday2: push failed", err);
      }
    }
    for (const p of mails) {
      const w = waveOf(p.wave, r);
      const sent = await sendPlainEmail(p.email, w ? `Race day 2: wave ${w.n} at ${clock(w.at)}` : "Race day 2", fillMessage(o.text, p, r), undefined, { bccOwner: false }).catch((err) => ({ ok: false as const, error: String(err) }));
      if (sent.ok) emailed++;
      else console.error(`raceday2: mail to ${p.email} not sent — ${sent.error}`);
    }
    await db.rowRaceEntry.updateMany({ where: { id: { in: [...new Set(list.map((p) => p.entryId))] } }, data: { toldAt: new Date() } });
    await db.rowRaceMessage.create({ data: { race: r.slug, wave: o.wave, body: o.text, pushed, emailed, sentBy: o.by } });
  } else {
    pushed = pushes.length;
    emailed = mails.length;
    console.info(`[raceday2] (dry run) ${pushes.length} pushes, ${mails.length} emails`);
  }
  return { people: list.length, pushed, emailed, dryRun: !live };
}

/* ---- who's racing ------------------------------------------------------ */

/* WHO'S RACING, FOR EVERYONE (owner, 2026-12-11: "We need a place to show who's racing and how
 * many slots are taken ... here are the single racers, here are the double racers. Here's how
 * many spots are left"; "a kind of like a roster, right, for who's coming"). Public, so a name
 * is the first name and the initial of the last (Mikian M.); no email, birthday, shirt or wave.
 * In the order they opted in. A doubles team is its two names. */
export type Board2 = { singles: string[]; doubles: [string, string][]; seats: { places: number; taken: number }; kinds: Record<RaceFormat, KindOpen> };

export function publicName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  const first = parts[0][0].toUpperCase() + parts[0].slice(1);
  return parts.length > 1 ? `${first} ${parts[parts.length - 1][0].toUpperCase()}.` : first;
}

export function boardOf(rows: Entry2[], r: Race2 = RACE2): Board2 {
  const live = rows.filter((e) => !e.withdrewAt);
  const kinds = kindsOpen(rows, r);
  const singles = live.filter((e) => e.format === "single").map((e) => publicName(e.name) || "Rower");
  const doubles = live.filter((e) => e.format === "double").map((e) => [publicName(e.name) || "Rower", publicName(e.partnerName) || "Partner"] as [string, string]);
  /* Seats, not places: a doubles place is two rowers (owner: "60 total slots ... 20 of them are
     going to be solos and 40 of them are going to be doubles"). */
  const places = kinds.single.places + kinds.double.places * 2;
  const taken = Math.min(kinds.single.taken, kinds.single.places) + Math.min(kinds.double.taken, kinds.double.places) * 2;
  return { singles, doubles, seats: { places, taken }, kinds };
}
