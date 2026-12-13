import type { NextAuthOptions } from "next-auth";
import Google from "next-auth/providers/google";
import { db } from "./db";
import {
  ALL_ROLES,
  OWNER_IMPLIED_ROLES,
  isOwnerEmail,
  normalizeRoles,
  type Role,
} from "./permissions";

/**
 * NextAuth config — Google OAuth, JWT sessions.
 *
 * On first sign-in we make sure a Photographer row exists for this Google
 * identity. Resolution order:
 *   1. Existing row whose `googleSubject` matches the OAuth subject.
 *   2. Existing row whose `email` matches (claims a pre-seeded row — the
 *      seed creates a few placeholder photographers; this lets us link a
 *      real Google login to that row instead of creating a duplicate).
 *   3. Brand-new row.
 *
 * Roles are assigned on first signIn:
 *   - email is one of the owner's accounts (isOwnerEmail — OWNER_EMAIL plus
 *     the always-admin list) → ["user","photographer","owner"]
 *   - otherwise: keep existing roles if any, else default to ["user"]
 *
 * No DB adapter for sessions (JWT strategy) — keeps things simple.
 * Session/JWT carry `photographerId`, `roles`, and (legacy) `isAdmin`.
 */
/* THE ACCOUNT A GOOGLE IDENTITY SIGNS IN AS, made or refreshed. One function
 * for the site's sign-in (the signIn callback below) and the phone app's
 * (api/row100k/app/session, 2026-11-20), so an account made on one is the
 * same account on the other. Returns the account id. */
export async function upsertGoogleAccount(g: { sub: string; email: string; name: string }): Promise<string> {
  const email = g.email.toLowerCase().trim();
  const displayName = g.name || email.split("@")[0];
  const ownerAccount = isOwnerEmail(email);

  // 1. Look up by googleSubject first (stable across email changes)
  let existing = await db.photographer.findUnique({
    where: { googleSubject: g.sub },
    select: { id: true, roles: true, email: true },
  });

  // 2. Fall back to email match (claims pre-seeded rows)
  if (!existing) {
    existing = await db.photographer.findUnique({
      where: { email },
      select: { id: true, roles: true, email: true },
    });
  }

  // Compute roles: owner-by-email gets the full set; otherwise inherit
  // any existing roles, or default to ["user"] for net-new users.
  const baseRoles: Role[] = ownerAccount
    ? OWNER_IMPLIED_ROLES
    : existing
      ? normalizeRoles(existing.roles)
      : ["user"];
  // Always ensure the "user" baseline is present so signed-in accounts can
  // buy photos.
  const roles: Role[] = baseRoles.includes("user")
    ? baseRoles
    : (["user", ...baseRoles] as Role[]);
  const isAdmin = roles.includes("owner");
  const data = { googleSubject: g.sub, email, name: displayName, roles, isAdmin };

  if (existing) {
    await db.photographer.update({ where: { id: existing.id }, data });
    return existing.id;
  }
  const made = await db.photographer.create({ data, select: { id: true } });
  return made.id;
}

/* THE ACCOUNT AN APPLE IDENTITY SIGNS IN AS (the phone app's Sign in with
 * Apple, 2026-11-21: Apple asks for it beside any other sign-in). Found by
 * Apple's own id for the person; failing that by the email Apple vouches
 * for, which joins it to an account that Google made; failing that it is a
 * new one. An Apple account is never made an owner by its email alone: a
 * relay address proves nothing about who somebody is. */
export async function upsertAppleAccount(a: { sub: string; email: string; name: string }): Promise<string> {
  const email = a.email.toLowerCase().trim();
  const bySub = await db.photographer.findFirst({ where: { appleSubject: a.sub }, select: { id: true } });
  if (bySub) return bySub.id;
  const byEmail = await db.photographer.findUnique({ where: { email }, select: { id: true } });
  if (byEmail) {
    await db.photographer.update({ where: { id: byEmail.id }, data: { appleSubject: a.sub } });
    return byEmail.id;
  }
  const made = await db.photographer.create({ data: { appleSubject: a.sub, email, name: a.name || email.split("@")[0], roles: ["user"], isAdmin: false }, select: { id: true } });
  return made.id;
}

/* THE ACCOUNT AN EMAIL CODE SIGNS IN AS (lib/emailCode.ts, 2026-12-12): the one that already has
 * the address, made by Google, Apple or an earlier code; failing that a new one. Never an owner by
 * the email alone. */
export async function upsertEmailAccount(raw: string): Promise<string> {
  const email = raw.toLowerCase().trim();
  const byEmail = await db.photographer.findUnique({ where: { email }, select: { id: true } });
  if (byEmail) return byEmail.id;
  const made = await db.photographer.create({ data: { email, name: email.split("@")[0], roles: ["user"], isAdmin: false }, select: { id: true } });
  return made.id;
}

export const authOptions: NextAuthOptions = {
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ user, account }) {
      if (!user.email || !account?.providerAccountId) return false;
      const email = user.email.toLowerCase().trim();

      // v2.1: the whole-site gate is gone — any Google account can sign in.
      // Per-event access modes (src/lib/eventAccess.ts) are the only visibility
      // control now.
      await upsertGoogleAccount({
        sub: account.providerAccountId,
        email,
        name: user.name ?? user.email.split("@")[0],
      });
      return true;
    },
    async jwt({ token, account, user }) {
      // First sign-in: stash the Google subject so we can look up the row below
      if (account?.providerAccountId) {
        token.googleSubject = account.providerAccountId;
      }
      // Hydrate photographerId + roles from DB when missing on the token.
      // Re-hydrate every time so role updates from /admin/users land
      // without forcing the user to sign out.
      if (token.googleSubject) {
        const pg = await db.photographer.findUnique({
          where: { googleSubject: token.googleSubject as string },
          select: { id: true, isAdmin: true, roles: true },
        });
        if (pg) {
          token.photographerId = pg.id;
          token.isAdmin = pg.isAdmin;
          token.roles = normalizeRoles(pg.roles);
        }
      }
      if (user?.email) token.email = user.email;
      return token;
    },
    async session({ session, token }) {
      session.photographerId = (token.photographerId as string | undefined) ?? null;
      session.isAdmin = Boolean(token.isAdmin);
      session.roles = Array.isArray(token.roles)
        ? (token.roles as string[]).filter((r): r is Role =>
            (ALL_ROLES as readonly string[]).includes(r)
          )
        : ["user"];
      return session;
    },
  },
  // Rowtember owns sign-in now (owner, 2026-09-25: a failed or cancelled
  // Google sign-in "strands the stranger on a race-photo page ... It looks
  // like the wrong website"). Both the sign-in and the error page are
  // /row100k/sign-in, which prints ?error= as one quiet line.
  pages: {
    signIn: "/sign-in",
    error: "/sign-in",
  },
};
