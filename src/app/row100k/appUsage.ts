import { db } from "@/lib/db";
import { ADMIN_EMAILS, CHALLENGE, nowMs, pacificDay } from "@/lib/row100k";
import { DEV_EMAIL } from "@/lib/devHide";
import { androidTesters, testerCount } from "./android/testers";

/* WHO USES THE APP (owner, 2026-11-26: "I need like a total number of
 * downloads, total number of users, total number of times used in a day.
 * Like I need usage stats there ... I need to know who's using the app
 * because I think someone has downloaded it"; and "a place inside of
 * settings that shows me the Android status, like how many people we have
 * and if they've ... downloaded the app"). SERVER ONLY, reads only; the
 * owner's alone (api/row100k/app/usage).
 *
 * Two records say an account has the app:
 *   RowPushToken  a phone that asked for notifications, from Nov 21: the
 *                 history, back to the first install;
 *   RowAppSeen    every day the app came to the front, from Nov 26.
 * A store download with no sign-in is in neither: Apple and Google keep
 * those counts in their own consoles. */

export type UsagePerson = {
  name: string;
  rowerNumber: number | null;
  platforms: string[];
  firstDay: string;
  lastDay: string;
  days: number;
  opens: number;
  /* THE LAST 28 DAYS: the days they used the app (an open, or something
   * only the app does), the opens, and those things done (a like, a
   * comment, a follow, a row logged on the app, a recording). */
  days28: number;
  opens28: number;
  acts28: number;
  /* A POWER USER (owner, 2026-11-26: "Power user should be someone who has
   * used the app 15 or more times ... in a month"): 15 or more uses (opens
   * and things done) in the last 28 days. */
  power: boolean;
  /* Where they last opened the app from ("Las Vegas, NV"), off the IP;
   * null when not known yet. `vegas`: in the Las Vegas valley. */
  place: string | null;
  vegas: boolean | null;
};
export const POWER_USES = 15;

/* THE LAS VEGAS VALLEY (owner, 2026-11-29: "how many users outside of
 * Vegas ... the active users that I have ideally are people that I don't
 * know or outside of Vegas"): the cities Vercel names for an IP in the
 * valley. Anywhere else in Nevada is outside. */
const VEGAS = new Set(["las vegas", "north las vegas", "henderson", "paradise", "spring valley", "enterprise", "summerlin", "summerlin south", "sunrise manor", "whitney", "winchester", "boulder city"]);
const inVegas = (city: string | null, region: string | null, country: string | null) => (country === "US" && region === "NV" && !!city && VEGAS.has(city.toLowerCase()));
const placeName = (city: string | null, region: string | null, country: string | null) =>
  [city, country === "US" ? region : null, country && country !== "US" ? country : null].filter(Boolean).join(", ") || null;
export type UsagePlace = { place: string; vegas: boolean; rowers: number; active28: number };
export const WEEKLY_GOAL = 100;
/* AGAINST FOUR WEEKS (owner, 2026-11-26: "You can include things like
 * likes and comments on rows as well as part of the usage stats. And I
 * probably want to compare most of these numbers to a 4-week period, like a
 * 4-week average"). Each figure today against the average day of the 28
 * before it, and the last 7 days against the average week of the 28 before
 * those. A figure counted only since some day (the app's opens, from Nov
 * 26) is averaged over the days it has; with none yet, no average. */
export type Versus = { key: string; label: string; today: number; avgDay: number | null; week: number; avgWeek: number | null };
export type AppUsage = {
  today: string;
  versus: Versus[];
  weekly: { thisWeek: number; avg4: number; goal: number; weeks: { start: string; end: string; users: number }[] };
  /* WEEKLY ACTIVE ROWERS (owner, 2026-11-30: "weekly active rowers should be
   * how many rowers submitted rows this week, and I want that against the
   * 4-week average"): the different rowers who sent in a row, on the app or
   * the site, in the last 7 days (today and the six before), and the
   * average of the four 7-day stretches before those. His own left out, as
   * everywhere here. */
  rowersWeek: { week: number; avg4: number | null; goal: number };
  powerUses: number;
  since: string | null;
  accounts: number;
  /* `phone`: on the app by what they did there, the kind of phone not yet
   * known (nothing in either record says it). */
  byPlatform: { ios: number; android: number; web: number; phone: number };
  /* The share of the meters logged that were logged on the app. */
  meterShare: { today: number | null; week: number | null; prior4: number | null };
  /* ROWS OFF A MONITOR (owner, 2026-11-26: "how many rows have telemetry
   * data versus are just logged manually"): of all rows logged, the share
   * with a recording, the last 7 days and the 4 weeks before. */
  recorded: { week: number | null; weekRows: number; prior4: number | null; prior4Rows: number };
  /* THE LIVE ERG VIEW (owner: "which panel users are spending their time
   * on"): minutes on each panel since PANELS_SINCE (until 2026-11-29, the
   * last 28 days), and the rowers. */
  panels: { panel: string; minutes: number; rowers: number }[];
  /* The moment the panels are counted from (PANELS_SINCE). */
  panelsSince: string;
  /* Phones that opened the app and have not signed in. */
  signedOut: number;
  todayUsers: number;
  todayOpens: number;
  days: { day: string; users: number; opens: number }[];
  people: UsagePerson[];
  android: { have: number; goal: number; testers: { name: string; sent: boolean; onApp: boolean }[]; installs: number };
  /* WHERE THEY ARE (owner, 2026-11-29): each account's place at its last
   * open with one, counted by place; and the count inside and outside the
   * valley, all and in the last 28 days. Known only from Nov 29. */
  where: { places: UsagePlace[]; outside: { rowers: number; active28: number }; inside: { rowers: number; active28: number }; unknown: number };
};

/* TODAY IS THE LAST 24 HOURS (owner, 2026-11-29: "Make sure the usage stats
 * is off of a 24-hour period ... when we say today, it definitely mean the
 * last 24 hours"). Every "today" here is from this hour yesterday to now,
 * not the Pacific day so far; the weeks and the 28 days stay whole days.
 * The app's opens are kept a line a day (RowAppSeen), so the rowers in it
 * are exact (the line's last open) and the opens are those days' lines
 * that had an open in the last 24 hours. */
const DAY_MS = 86_400_000;
/* THE LIVE ERG VIEW, AS OF THIS UPDATE (owner, 2026-11-29: "We can probably
 * clear the live erg view because we're changing it so much ... not wipe
 * that data ... when I'm looking at the usage data, we can kind of say like
 * as of usage as of this update"). Only the panel lines begun after this
 * moment are counted; every line before it stays in RowPanelTime, untouched.
 * A rower's Nov 29 line begun before it stays out whole. */
export const PANELS_SINCE = "2026-11-29T23:40:00Z";

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export async function appUsage(): Promise<AppUsage> {
  const today = pacificDay(nowMs());
  const cut24 = nowMs() - DAY_MS;
  const since28 = addDays(today, -27);
  /* NONE OF THE OWNER'S OWN (owner, 2026-11-26: "this usage page should
   * exclude any of my usage"): his accounts and the Developer sign-in are
   * left out of every figure here. */
  const ownAccounts = await db.photographer.findMany({ where: { email: { in: [...ADMIN_EMAILS, DEV_EMAIL] } }, select: { id: true } });
  const notMe = new Set(ownAccounts.map((a) => a.id));
  const notMePids = new Set(
    (await db.rowParticipant.findMany({ where: { userId: { in: [...notMe] } }, select: { id: true } })).map((p) => p.id),
  );
  const [seenAll, pushAll, testers] = await Promise.all([
    db.rowAppSeen.findMany({ select: { userId: true, day: true, platform: true, opens: true, updatedAt: true, city: true, region: true, country: true } }),
    db.rowPushToken.findMany({ select: { userId: true, platform: true, createdAt: true, updatedAt: true } }),
    androidTesters(),
  ]);
  /* A phone not signed in is "device:<id>" (app/seen): counted apart. */
  const signedOut = new Set(seenAll.filter((s) => s.userId.startsWith("device:")).map((s) => s.userId)).size;
  const seen = seenAll.filter((s) => !notMe.has(s.userId) && !s.userId.startsWith("device:"));
  const push = pushAll.filter((t) => !notMe.has(t.userId));
  type P = { platforms: Set<string>; first: string; last: string; days: Set<string>; opens: number; active: Set<string>; opens28: number; acts28: number };
  const by = new Map<string, P>();
  const get = (id: string) => {
    let p = by.get(id);
    if (!p) by.set(id, (p = { platforms: new Set(), first: "9999", last: "", days: new Set(), opens: 0, active: new Set(), opens28: 0, acts28: 0 }));
    return p;
  };
  for (const t of push) {
    const p = get(t.userId);
    p.platforms.add(t.platform.replace(/-dev$/, ""));
    const d0 = pacificDay(t.createdAt.getTime());
    const d1 = pacificDay(t.updatedAt.getTime());
    if (d0 < p.first) p.first = d0;
    if (d1 > p.last) p.last = d1;
  }
  for (const s of seen) {
    const p = get(s.userId);
    p.platforms.add(s.platform);
    p.days.add(s.day);
    p.opens += s.opens;
    if (s.day < p.first) p.first = s.day;
    if (s.day > p.last) p.last = s.day;
  }
  /* WHAT ONLY THE APP DOES (owner, 2026-11-26: "How does the app usage
   * only show me ... when we know that Abe has downloaded and used it
   * because of the like and comment?"): a like, a comment, a follow, a
   * recording off a monitor, a row logged on the app. Anyone who did one is
   * on the app, the kind of phone unknown until it opens and is counted. */
  const [likesAll, commentsAll, followsAll, recordings, appRows] = await Promise.all([
    db.rowLike.findMany({ where: { challenge: CHALLENGE }, select: { participantId: true, createdAt: true } }),
    db.rowComment.findMany({ where: { challenge: CHALLENGE }, select: { participantId: true, createdAt: true } }),
    db.rowFollow.findMany({ select: { followerId: true, createdAt: true } }),
    db.rowTelemetry.findMany({ where: { simulated: false, userId: { not: null } }, select: { userId: true, startedAt: true } }),
    db.rowEntry.findMany({ where: { challenge: CHALLENGE, via: "app" }, select: { participantId: true, createdAt: true } }),
  ]);
  const acts: { pid?: string; uid?: string; at: Date }[] = [
    ...likesAll.map((x) => ({ pid: x.participantId, at: x.createdAt })),
    ...commentsAll.map((x) => ({ pid: x.participantId, at: x.createdAt })),
    ...followsAll.map((x) => ({ pid: x.followerId, at: x.createdAt })),
    ...appRows.map((x) => ({ pid: x.participantId, at: x.createdAt })),
    ...recordings.map((x) => ({ uid: x.userId as string, at: x.startedAt })),
  ];
  const pidUser = new Map(
    (await db.rowParticipant.findMany({ where: { id: { in: [...new Set(acts.map((a) => a.pid).filter((x): x is string => !!x))] } }, select: { id: true, userId: true } })).map((p) => [p.id, p.userId]),
  );
  for (const a of acts) {
    const uid = a.uid ?? (a.pid ? pidUser.get(a.pid) : undefined);
    if (!uid || notMe.has(uid)) continue;
    const p = get(uid);
    const d = pacificDay(a.at.getTime());
    if (d < p.first) p.first = d;
    if (d > p.last) p.last = d;
    p.active.add(d);
    if (d >= since28) p.acts28++;
  }
  for (const s of seen) {
    const p = by.get(s.userId);
    if (!p) continue;
    p.active.add(s.day);
    if (s.day >= since28) p.opens28 += s.opens;
  }
  for (const p of by.values()) if (p.platforms.size === 0) p.platforms.add("phone");

  /* WEEKLY APP USERS (owner, 2026-11-26: "I want 100 average weekly users
   * across 4 weeks, I think is the goal to hit"): the rowers who used the
   * app on some day of each 7-day stretch, the one ending today and the
   * four before it, and the average of those four. */
  const weeks: { start: string; end: string; users: number }[] = [];
  for (let w = 0; w < 5; w++) {
    const end = addDays(today, -7 * w);
    const start = addDays(end, -6);
    let users = 0;
    for (const p of by.values()) if ([...p.active].some((d) => d >= start && d <= end)) users++;
    weeks.push({ start, end, users });
  }
  const weekly = { thisWeek: weeks[0].users, avg4: Math.round((weeks.slice(1).reduce((a, w) => a + w.users, 0) / 4) * 10) / 10, goal: WEEKLY_GOAL, weeks: weeks.reverse() };
  const ids = [...by.keys()];
  const [accounts, rowers] = await Promise.all([
    db.photographer.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } }),
    db.rowParticipant.findMany({ where: { challenge: CHALLENGE, userId: { in: ids } }, select: { userId: true, rowerNumber: true, displayName: true } }),
  ]);
  const acct = new Map(accounts.map((a) => [a.id, a]));
  const rower = new Map(rowers.map((r) => [r.userId, r]));

  /* Each account's place: the latest open that had one. */
  const at = new Map<string, { t: number; city: string | null; region: string | null; country: string | null }>();
  for (const s of seen) {
    if (!s.city && !s.country) continue;
    const t = s.updatedAt.getTime();
    const had = at.get(s.userId);
    if (!had || t > had.t) at.set(s.userId, { t, city: s.city, region: s.region, country: s.country });
  }
  const people: UsagePerson[] = ids
    .map((id) => {
      const p = by.get(id)!;
      const r = rower.get(id);
      const w = at.get(id);
      return {
        place: w ? placeName(w.city, w.region, w.country) : null,
        vegas: w ? inVegas(w.city, w.region, w.country) : null,
        name: r?.displayName ?? acct.get(id)?.name ?? "An account",
        rowerNumber: r?.rowerNumber ?? null,
        platforms: [...p.platforms].sort(),
        firstDay: p.first,
        lastDay: p.last,
        days: p.days.size,
        opens: p.opens,
        days28: [...p.active].filter((d) => d >= since28).length,
        opens28: p.opens28,
        acts28: p.acts28,
        power: p.opens28 + p.acts28 >= POWER_USES,
      };
    })
    /* RANKED BY USE (owner, 2026-11-26: "rank each user for how much
     * they're using the app ... who are the super users"): the days they
     * used it in the last 28, then the uses, then the most recent. */
    .sort((a, b) => b.days28 - a.days28 || b.opens28 + b.acts28 - (a.opens28 + a.acts28) || (a.lastDay < b.lastDay ? 1 : a.lastDay > b.lastDay ? -1 : 0));

  const byPlatform = { ios: 0, android: 0, web: 0, phone: 0 };
  for (const p of by.values()) for (const k of p.platforms) if (k === "ios" || k === "android" || k === "web" || k === "phone") byPlatform[k]++;

  const days: AppUsage["days"] = [];
  for (let i = 13; i >= 0; i--) {
    const day = addDays(today, -i);
    const on = seen.filter((s) => s.day === day);
    days.push({ day, users: new Set(on.map((s) => s.userId)).size, opens: on.reduce((a, s) => a + s.opens, 0) });
  }
  /* The last 24 hours: a day line with an open since this hour yesterday. */
  const seen24 = seen.filter((s) => s.updatedAt.getTime() >= cut24);
  const t = { users: new Set(seen24.map((s) => s.userId)).size, opens: seen24.reduce((a, s) => a + s.opens, 0) };

  /* THE FOUR-WEEK COMPARISONS. Days are Pacific. */
  const from = addDays(today, -34);
  const fromAt = new Date(Date.parse(`${from}T00:00:00-08:00`));
  const [likesRaw, commentsRaw, loggedRaw] = await Promise.all([
    db.rowLike.findMany({ where: { challenge: CHALLENGE, createdAt: { gte: fromAt } }, select: { createdAt: true, participantId: true } }),
    db.rowComment.findMany({ where: { challenge: CHALLENGE, deletedAt: null, createdAt: { gte: fromAt } }, select: { createdAt: true, participantId: true } }),
    db.rowEntry.findMany({ where: { challenge: CHALLENGE, createdAt: { gte: fromAt } }, select: { id: true, createdAt: true, participantId: true, via: true, caption: true, meters: true } }),
  ]);
  const likes = likesRaw.filter((x) => !notMePids.has(x.participantId));
  const comments = commentsRaw.filter((x) => !notMePids.has(x.participantId));
  const allLogged = loggedRaw.filter((x) => !notMePids.has(x.participantId));
  /* ON THE APP, NOT THE SITE (owner, 2026-11-26: "this usage needs to be
   * usage of ... the Row app, not Rowtember in general"). A row says where
   * it was logged since Nov 26 (RowEntry.via); before that, a row with a
   * recording off a monitor or a caption (both the app's alone) was the
   * app's, and a plain typed one is counted as the site's. */
  const recorded = new Set(
    (await db.rowTelemetry.findMany({ where: { entryId: { in: allLogged.map((r) => r.id) } }, select: { entryId: true } })).map((t) => t.entryId as string),
  );
  const onApp = (r: (typeof allLogged)[number]) => r.via === "app" || (r.via === "" && (recorded.has(r.id) || !!r.caption));
  const logged = allLogged.filter(onApp);
  const shareOf = (a: string, b: string, last24 = false) => {
    const inside = allLogged.filter((r) => (last24 ? r.createdAt.getTime() >= cut24 : within(pacificDay(r.createdAt.getTime()), a, b)));
    const all = inside.reduce((m, r) => m + r.meters, 0);
    return all > 0 ? Math.round((inside.filter(onApp).reduce((m, r) => m + r.meters, 0) / all) * 100) : null;
  };
  /* `at`: when it happened (an open: the day line's last), for the last 24 hours. */
  type Ev = { day: string; who: string; n: number; at: number };
  const ev = (xs: { createdAt: Date; participantId: string }[]): Ev[] => xs.map((x) => ({ day: pacificDay(x.createdAt.getTime()), who: x.participantId, n: 1, at: x.createdAt.getTime() }));
  const seenEv: Ev[] = seen.filter((s) => s.day >= from).map((s) => ({ day: s.day, who: s.userId, n: s.opens, at: s.updatedAt.getTime() }));
  const weekStart = addDays(today, -6);
  const priorDay0 = addDays(today, -28);
  const priorWeek0 = addDays(today, -34);
  const within = (d: string, a: string, b: string) => d >= a && d <= b;
  const tracked = (since: string | null, a: string, b: string) => {
    if (!since) return 0;
    const s = since > a ? since : a;
    return s > b ? 0 : Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${s}T12:00:00Z`)) / 86_400_000) + 1;
  };
  const one = (key: string, label: string, xs: Ev[], how: "count" | "people", since: string | null): Versus => {
    const sum = (a: string, b: string) => {
      const inside = xs.filter((x) => within(x.day, a, b));
      return how === "people" ? new Set(inside.map((x) => x.who)).size : inside.reduce((m, x) => m + x.n, 0);
    };
    /* Distinct people a day, averaged: each day counted on its own. */
    const perDay = (a: string, b: string) => {
      let total = 0;
      for (let d = a; d <= b; d = addDays(d, 1)) total += sum(d, d);
      return total;
    };
    const dayN = tracked(since, priorDay0, addDays(today, -1));
    const weekDays = tracked(since, priorWeek0, addDays(today, -7));
    const weekTotal = how === "people" ? (() => {
      /* Distinct people in each of the four weeks, then their mean. */
      let tot = 0;
      let n = 0;
      for (let w = 0; w < 4; w++) {
        const b = addDays(today, -7 - 7 * w);
        const a = addDays(b, -6);
        const days = tracked(since, a, b);
        /* Only whole weeks: people do not add up by the day. */
        if (days < 7) continue;
        tot += sum(a, b);
        n++;
      }
      return n ? tot / n : null;
    })() : weekDays ? (sum(priorWeek0, addDays(today, -7)) / weekDays) * 7 : null;
    const r1 = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);
    const in24 = xs.filter((x) => x.at >= cut24);
    return {
      key,
      label,
      /* The last 24 hours, against the average whole day of the 28 before today. */
      today: how === "people" ? new Set(in24.map((x) => x.who)).size : in24.reduce((m, x) => m + x.n, 0),
      avgDay: dayN ? r1(perDay(addDays(today, -dayN), addDays(today, -1)) / dayN) : null,
      week: sum(weekStart, today),
      avgWeek: r1(weekTotal),
    };
  };
  const appSince = seen.length ? seen.map((s) => s.day).sort()[0] : null;
  const versus: Versus[] = [
    one("users", "Rowers in the app", seenEv, "people", appSince),
    one("opens", "Times opened", seenEv, "count", appSince),
    one("rows", "Rows logged on the app", ev(logged), "count", "2000-01-01"),
    one("rowers", "Rowers who logged on the app", ev(logged), "people", "2000-01-01"),
    one("likes", "Likes", ev(likes), "count", "2000-01-01"),
    one("comments", "Comments", ev(comments), "count", "2000-01-01"),
  ];

  const sent = one("sent", "Rowers who sent in a row", ev(allLogged), "people", "2000-01-01");
  const rowersWeek = { week: sent.week, avg4: sent.avgWeek, goal: WEEKLY_GOAL };

  /* An Android tester is on the app when the account with their email has
   * an Android phone in either record. */
  const androidIds = new Set([...by.entries()].filter(([, p]) => p.platforms.has("android")).map(([id]) => id));
  const testerAccounts = await db.photographer.findMany({ where: { email: { in: testers.map((x) => x.email.trim().toLowerCase()) } }, select: { id: true, email: true } });
  const idOf = new Map(testerAccounts.map((a) => [a.email.toLowerCase(), a.id]));
  /* BY NAME WHEN THE EMAIL IS ANOTHER (owner, 2026-11-26: "Abe's account
   * ... just shows as invited on the testers page"): Abe gave the list one
   * Gmail and signs in to the app with another. A tester whose email is no
   * account here is matched to the one rower with the same name, if just
   * one has it. */
  const named = await db.rowParticipant.findMany({
    where: { challenge: CHALLENGE, displayName: { in: testers.map((x) => x.name.trim()).filter(Boolean), mode: "insensitive" } },
    select: { userId: true, displayName: true },
  });
  const byName = new Map<string, string | null>();
  for (const r of named) {
    const k = r.displayName.trim().toLowerCase();
    byName.set(k, byName.has(k) ? null : r.userId);
  }
  const list = testers.map((x) => {
    /* The email's account first; when that one is not on the app (Abe's
     * tester Gmail is an account of its own, from the site), the rower of
     * the same name. */
    const byMail = idOf.get(x.email.trim().toLowerCase());
    const id = byMail && by.has(byMail) ? byMail : (byName.get(x.name.trim().toLowerCase()) ?? byMail ?? undefined);
    /* On an Android by its record, or on the app by what they did there
     * with no iPhone known: a closed tester's phone is an Android. */
    const p = id ? by.get(id) : undefined;
    return { name: x.name || x.email.split("@")[0], sent: !!x.sent, onApp: !!p && (p.platforms.has("android") || (p.platforms.has("phone") && !p.platforms.has("ios"))) };
  });
  const seenDays = seen.map((s) => s.day).sort();
  const meterShare = { today: shareOf(today, today, true),week: shareOf(weekStart, today), prior4: shareOf(priorWeek0, addDays(today, -7)) };
  const recShare = (a: string, b: string) => {
    const inside = allLogged.filter((r) => within(pacificDay(r.createdAt.getTime()), a, b));
    return { n: inside.length, pct: inside.length ? Math.round((inside.filter((r) => recorded.has(r.id)).length / inside.length) * 100) : null };
  };
  const rw = recShare(weekStart, today);
  const rp = recShare(priorWeek0, addDays(today, -7));
  const panelRows = (await db.rowPanelTime.findMany({ where: { createdAt: { gte: new Date(PANELS_SINCE) } }, select: { userId: true, panel: true, seconds: true } })).filter((p) => !notMe.has(p.userId));
  const pm = new Map<string, { s: number; who: Set<string> }>();
  for (const p of panelRows) {
    const e = pm.get(p.panel) ?? { s: 0, who: new Set<string>() };
    e.s += p.seconds;
    e.who.add(p.userId);
    pm.set(p.panel, e);
  }
  const panels = [...pm.entries()].map(([panel, e]) => ({ panel, minutes: Math.round(e.s / 6) / 10, rowers: e.who.size })).sort((a, b) => b.minutes - a.minutes);
  const placed = new Map<string, UsagePlace>();
  const outside = { rowers: 0, active28: 0 };
  const inside = { rowers: 0, active28: 0 };
  let unknown = 0;
  for (const p of people) {
    if (!p.place) {
      unknown++;
      continue;
    }
    const e = placed.get(p.place) ?? { place: p.place, vegas: !!p.vegas, rowers: 0, active28: 0 };
    e.rowers++;
    const side = p.vegas ? inside : outside;
    side.rowers++;
    if (p.days28 > 0) {
      e.active28++;
      side.active28++;
    }
    placed.set(p.place, e);
  }
  const where = { places: [...placed.values()].sort((a, b) => b.rowers - a.rowers || a.place.localeCompare(b.place)), outside, inside, unknown };
  return {
    where,
    today,
    weekly,
    rowersWeek,
    powerUses: POWER_USES,
    versus,
    meterShare,
    recorded: { week: rw.pct, weekRows: rw.n, prior4: rp.pct, prior4Rows: rp.n },
    panels,
    panelsSince: PANELS_SINCE,
    signedOut,
    since: seenDays[0] ?? null,
    accounts: by.size,
    byPlatform,
    todayUsers: t.users,
    todayOpens: t.opens,
    days,
    people,
    android: { ...testerCount(testers.length), testers: list.sort((a, b) => Number(b.onApp) - Number(a.onApp) || a.name.localeCompare(b.name)), installs: androidIds.size },
  };
}
