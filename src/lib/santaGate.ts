import { getEffectiveActor, isAdmin } from "./permissions";

/* Who may run the Secret Santa admin (/santa/admin and /api/santa/admin):
 * the owner, signed in with Google, in production; anyone on a local dev
 * server — the same gate the development pages wear (CLAUDE.md). */
export async function santaAdminAllowed(): Promise<boolean> {
  if (process.env.NODE_ENV !== "production") return true;
  const actor = await getEffectiveActor();
  return Boolean(actor && isAdmin(actor));
}
