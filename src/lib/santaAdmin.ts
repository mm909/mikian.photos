import { db } from "./db";
import { memberLink } from "./santa";

/* What the Secret Santa admin page shows. Deliberately NOT who has whom —
 * the owner is in the draw too (owner, 2026-11-29); the pairs come only
 * from the "reveal pairs" action, on a click. */

export type AdminMember = {
  id: string;
  name: string;
  email: string;
  link: string;
  hasWants: boolean;
  wantsUpdatedAt: string | null;
  emailedAt: string | null;
};

export type AdminGroup = {
  id: string;
  name: string;
  createdAt: string;
  drawnAt: string | null;
  /** Any email gone out: the draw is final from here. */
  sent: boolean;
  members: AdminMember[];
};

export type AdminState = {
  groups: { id: string; name: string; createdAt: string; count: number }[];
  group: AdminGroup | null;
};

export async function loadAdminState(groupId?: string | null): Promise<AdminState> {
  const groups = await db.santaGroup.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, createdAt: true, _count: { select: { members: true } } },
  });
  const pick = (groupId && groups.find((g) => g.id === groupId)?.id) || groups[0]?.id;
  let group: AdminGroup | null = null;
  if (pick) {
    const g = await db.santaGroup.findUnique({
      where: { id: pick },
      include: {
        members: {
          orderBy: { createdAt: "asc" },
          select: { id: true, name: true, email: true, token: true, wants: true, wantsUpdatedAt: true, emailedAt: true },
        },
      },
    });
    if (g) {
      group = {
        id: g.id,
        name: g.name,
        createdAt: g.createdAt.toISOString(),
        drawnAt: g.drawnAt?.toISOString() ?? null,
        sent: g.members.some((m) => m.emailedAt),
        members: g.members.map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          link: memberLink(m.token),
          hasWants: m.wants.trim().length > 0,
          wantsUpdatedAt: m.wantsUpdatedAt?.toISOString() ?? null,
          emailedAt: m.emailedAt?.toISOString() ?? null,
        })),
      };
    }
  }
  return {
    groups: groups.map((g) => ({ id: g.id, name: g.name, createdAt: g.createdAt.toISOString(), count: g._count.members })),
    group,
  };
}
