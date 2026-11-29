import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";
import { resolveViewer } from "@/lib/row100kViewer";
import { followCounts } from "@/lib/rowSocial";
import { no, yes } from "../social";

/* ROWER DETAILS, FOR AN ADMIN ONLY (owner, 2026-11-28: "I need to be able
 * to see some stats about them, like when did they join, and all of the
 * like their PII stuff, like here's their email address and here's the
 * information they filled out ... all that information that we collect. I
 * feel like I need a place that I can see it"). GET ?num=7.
 *
 * Everything the database keeps about one rower, read only: the rower row
 * (name, handle, board, birthday, height, weight, home gym, shirt size,
 * bio, joined), the account it hangs off (its email and Google name, how it
 * signs in, when it was made), the months opted into, the rows logged (how
 * many, the meters, the first and last day), the app (platforms, opens,
 * last seen, the version), push tokens by platform, the Concept2 link
 * (yes or no, never its tokens), private or not, and the follow counts.
 *
 * REFUSED TO ANYBODY BUT AN ADMIN, in every environment, development
 * included: a 403 and nothing else. The phone shows the press only to an
 * admin too (screens/Social.tsx RowerMenu), but this is the gate. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export async function GET(req: Request) {
  const viewer = await resolveViewer();
  if (!viewer.actor || !viewer.isAdmin) return no("Not for you.", 403);
  const num = Number(new URL(req.url).searchParams.get("num"));
  if (!Number.isInteger(num) || num < 0 || num > 999999) return no("No such rower.", 404);
  try {
    const p = await db.rowParticipant.findFirst({
      where: { challenge: CHALLENGE, rowerNumber: num },
      select: { id: true, userId: true, rowerNumber: true, displayName: true, instagram: true, division: true, birthday: true, heightCm: true, weightKg: true, homeGym: true, bio: true, createdAt: true },
    });
    if (!p) return no("No such rower.", 404);
    /* The shirt size on its own: the one column that came late (join route). */
    const shirt = await db.rowParticipant.findUnique({ where: { id: p.id }, select: { shirtSize: true } }).catch(() => null);

    const [account, rows, months, seenBy, lastSeen, push, c2, social, counts] = await Promise.all([
      db.photographer.findUnique({ where: { id: p.userId }, select: { email: true, name: true, createdAt: true, googleSubject: true, appleSubject: true } }),
      db.rowEntry.aggregate({ where: { participantId: p.id }, _count: { _all: true }, _sum: { meters: true, seconds: true }, _min: { day: true }, _max: { day: true } }),
      db.rowMonthOptIn.findMany({ where: { participantId: p.id }, select: { month: true, createdAt: true, cancelledAt: true, choice: true }, orderBy: { month: "asc" } }),
      db.rowAppSeen.groupBy({ by: ["platform"], where: { userId: p.userId }, _count: { _all: true }, _sum: { opens: true }, _max: { updatedAt: true } }).catch(() => []),
      db.rowAppSeen.findFirst({ where: { userId: p.userId }, orderBy: { updatedAt: "desc" }, select: { updatedAt: true, platform: true, version: true } }).catch(() => null),
      db.rowPushToken.groupBy({ by: ["platform"], where: { userId: p.userId }, _count: { _all: true } }).catch(() => []),
      db.concept2Link.findUnique({ where: { userId: p.userId }, select: { c2Name: true, status: true, connectedAt: true, lastPushAt: true } }).catch(() => null),
      db.rowSocialSetting.findUnique({ where: { participantId: p.id }, select: { isPrivate: true } }).catch(() => null),
      followCounts(p.id),
    ]);

    return yes({
      rower: {
        rowerNumber: p.rowerNumber,
        displayName: p.displayName,
        instagram: p.instagram,
        division: p.division,
        birthday: day(p.birthday),
        heightCm: p.heightCm,
        weightKg: p.weightKg,
        homeGym: p.homeGym ?? "",
        shirtSize: shirt?.shirtSize ?? "",
        bio: p.bio ?? "",
        joined: iso(p.createdAt),
        isPrivate: !!social?.isPrivate,
        followers: counts.followers,
        following: counts.following,
      },
      account: account
        ? { email: account.email, name: account.name, created: iso(account.createdAt), google: !!account.googleSubject, apple: !!account.appleSubject }
        : null,
      months: months.map((m) => ({ month: m.month, joined: iso(m.createdAt), cancelled: iso(m.cancelledAt), choice: m.choice })),
      rows: { count: rows._count._all, meters: rows._sum.meters ?? 0, seconds: rows._sum.seconds ?? 0, first: rows._min.day, last: rows._max.day },
      app: {
        platforms: seenBy.map((s) => ({ platform: s.platform, days: s._count._all, opens: s._sum.opens ?? 0, last: iso(s._max.updatedAt) })),
        lastSeen: iso(lastSeen?.updatedAt),
        lastPlatform: lastSeen?.platform ?? "",
        lastVersion: lastSeen?.version ?? "",
      },
      push: push.map((t) => ({ platform: t.platform, tokens: t._count._all })),
      concept2: c2 ? { linked: true, name: c2.c2Name, status: c2.status, connected: iso(c2.connectedAt), lastPush: iso(c2.lastPushAt) } : { linked: false },
    });
  } catch (err) {
    console.error("row app: rower details not read", err);
    return no("The details could not be read.", 500);
  }
}
