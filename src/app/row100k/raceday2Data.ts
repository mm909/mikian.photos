import { db } from "@/lib/db";
import { CHALLENGE, CHALLENGE_LIVE } from "@/lib/row100k";
import { notifyOwner } from "@/lib/rowNotify";
import { sendOwnerNotification, sendPlainEmail } from "@/lib/email";
import { RACE2, arriveBy, clock, fillMessage, fmtRaceSeconds, placesIn, waveOf, FORMAT_WORD, type Race2, type RaceFormat } from "./raceday2";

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
  waiverAt: true,
  partnerWaiverAt: true,
  note: true,
  withdrewAt: true,
  toldAt: true,
  createdAt: true,
} as const;

export async function listEntries(r: Race2 = RACE2): Promise<Entry2[]> {
  const rows = await db.rowRaceEntry.findMany({ where: { race: r.slug }, select: SELECT, orderBy: { createdAt: "asc" } });
  return rows.map((x) => ({ ...x, format: x.format === "double" ? "double" : "single" }));
}

/* ---- what a rower sees ------------------------------------------------ */

export type WaveOpen = { n: number; format: RaceFormat; time: string; at: number; places: number; taken: number };

export type Mine2 = {
  id: string;
  wave: number;
  format: RaceFormat;
  time: string;
  /* When to be in the door (raceday2.ts arriveBy). */
  arrive: string;
  name: string;
  partnerName: string;
  partnerEmail: string;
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

export function mineOf(rows: Entry2[], userId: string | null, email: string | null): Mine2 | null {
  const time = (n: number) => {
    const w = waveOf(n);
    return w ? clock(w.at) : "";
  };
  const arrive = (n: number) => {
    const w = waveOf(n);
    return w ? arriveBy(w) : "";
  };
  if (userId) {
    const own = rows.find((e) => e.userId === userId && !e.withdrewAt);
    if (own) return { id: own.id, wave: own.wave, format: own.format, time: time(own.wave), arrive: arrive(own.wave), name: own.name, partnerName: own.partnerName, partnerEmail: own.partnerEmail, waiver: own.waiverAt !== null, asPartner: false, by: own.name };
  }
  const mail = (email ?? "").trim().toLowerCase();
  if (mail) {
    const theirs = rows.find((e) => !e.withdrewAt && e.format === "double" && e.partnerEmail.toLowerCase() === mail);
    if (theirs) return { id: theirs.id, wave: theirs.wave, format: "double", time: time(theirs.wave), arrive: arrive(theirs.wave), name: theirs.partnerName, partnerName: theirs.name, partnerEmail: theirs.email, waiver: theirs.partnerWaiverAt !== null, asPartner: true, by: theirs.name };
  }
  return null;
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

/* ---- the owner's console ---------------------------------------------- */

export type Person2 = { name: string; email: string; waiver: boolean; best5k: string | null; rowerNumber: number | null };
export type Line2 = { id: string; slot: number | null; rower: Person2; partner: Person2 | null; note: string; told: boolean; createdAt: number };
export type Wave2Board = WaveOpen & { lines: Line2[] };

export async function adminBoard(r: Race2 = RACE2): Promise<{ waves: Wave2Board[]; withdrawn: (Line2 & { wave: number })[]; messages: { id: string; wave: number | null; body: string; pushed: number; emailed: number; at: number }[] }> {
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
      slot: e.slot,
      rower: { name: e.name, email: e.email, waiver: e.waiverAt !== null, best5k: five(e.participantId), rowerNumber: e.participantId ? (numOf.get(e.participantId) ?? null) : null },
      partner: e.format === "double" ? { name: e.partnerName, email: e.partnerEmail, waiver: e.partnerWaiverAt !== null, best5k: five(pp?.participantId), rowerNumber: pp?.participantId ? (numOf.get(pp.participantId) ?? null) : null } : null,
      note: e.note,
      told: e.toldAt !== null,
      createdAt: e.createdAt.getTime(),
    };
  };
  /* In the owner's order: the erg he set, then the order they signed up. */
  const order = (a: Entry2, b: Entry2) => (a.slot ?? 99) - (b.slot ?? 99) || a.createdAt.getTime() - b.createdAt.getTime();
  const live = rows.filter((e) => !e.withdrewAt);
  const waves = wavesOpen(rows, r).map((w) => ({ ...w, lines: live.filter((e) => e.wave === w.n).sort(order).map(line) }));
  const withdrawn = rows.filter((e) => e.withdrewAt).map((e) => ({ ...line(e), wave: e.wave }));
  return { waves, withdrawn, messages: messages.map((m) => ({ id: m.id, wave: m.wave, body: m.body, pushed: m.pushed, emailed: m.emailed, at: m.createdAt.getTime() })) };
}

/* ---- telling the owner ------------------------------------------------- */

/* EVERY SAVE TELLS HIM (CLAUDE.md: "Give me an email every single time
 * someone signs up"; "anything that I get a notification for, like a push
 * notification for, I no longer need an email for"): a push to his phone,
 * and the email only when the push could not go. After the write, under a
 * clock, never thrown: a sign-up can not be lost to the note about it.
 * Never from the demo namespace. */
export async function tellOwner(what: "new" | "changed" | "withdrew", e: { name: string; email: string; wave: number; format: RaceFormat; partnerName: string }, r: Race2 = RACE2): Promise<void> {
  if (CHALLENGE !== CHALLENGE_LIVE) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const rows = await listEntries(r);
    const w = waveOf(e.wave, r);
    const open = wavesOpen(rows, r).find((x) => x.n === e.wave);
    const who = e.format === "double" && e.partnerName ? `${e.name} and ${e.partnerName}` : e.name;
    const verb = what === "new" ? "signed up for" : what === "changed" ? "changed to" : "withdrew from";
    const line = `${who} ${verb} race day wave ${e.wave} (${FORMAT_WORD[e.format].toLowerCase()}, ${w ? clock(w.at) : ""}). ${open ? `${open.taken} of ${open.places} taken.` : ""}`.trim();
    const capped = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), 4000);
    });
    const pushed = await Promise.race([notifyOwner(line, { kind: "raceday" }), capped]);
    if (pushed) return;
    const total = rows.filter((x) => !x.withdrewAt).length;
    const sent = await sendOwnerNotification(`Race day: ${who} ${what === "withdrew" ? "withdrew" : what === "new" ? "signed up" : "changed waves"}`, `${line}\n\n${total} places taken across the night.\nAddress: ${e.email || "none given"}`, e.email || undefined);
    if (!sent.ok) console.error(`raceday2: owner note not sent — ${sent.error}`);
  } catch (err) {
    console.error("raceday2: owner note blew up (the save stands)", err);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/* ---- the message to the field ----------------------------------------- */

export type Recipient = { entryId: string; name: string; email: string; userId: string | null; wave: number; slot: number | null };

/* Everybody a message to `wave` (or every wave) reaches: each rower who
 * signed up, and each partner — with their own account when their address
 * has one, so a phone with the app gets it as a push. */
export async function recipients(wave: number | null, r: Race2 = RACE2): Promise<Recipient[]> {
  const rows = (await listEntries(r)).filter((e) => !e.withdrewAt && (wave === null || e.wave === wave));
  const partners = await participantsByEmail(rows.map((e) => e.partnerEmail));
  const out: Recipient[] = [];
  for (const e of rows) {
    out.push({ entryId: e.id, name: e.name, email: e.email, userId: e.userId, wave: e.wave, slot: e.slot });
    if (e.format === "double" && e.partnerName) {
      const acct = e.partnerEmail ? partners.get(e.partnerEmail.toLowerCase()) : undefined;
      out.push({ entryId: e.id, name: e.partnerName, email: e.partnerEmail, userId: acct?.userId ?? null, wave: e.wave, slot: e.slot });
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
  const pushes = list.flatMap((p) => tokens.filter((t) => t.userId === p.userId).map((t) => ({ to: t.token, title: "Race day", body: fillMessage(o.text, p, r), data: { kind: "raceday" }, sound: "default" })));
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
      const sent = await sendPlainEmail(p.email, `Race day: wave ${p.wave}${w ? ` at ${clock(w.at)}` : ""}`, fillMessage(o.text, p, r), undefined, { bccOwner: false }).catch((err) => ({ ok: false as const, error: String(err) }));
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
