import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { isTokenShape } from "@/lib/santa";
import { PAPER, css, fraunces } from "../theme";
import { MemberView } from "./MemberView";

/* /santa/<token> — one Secret Santa member's page (owner, 2026-11-29). No
 * sign-in: the long random token in their email link is the key, and a
 * bad one is a 404. Shows who they have and that person's list, their own
 * list to fill in, and everyone's lists. Never who has whom beyond their
 * own. Robots off. */

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: PAPER };

export const metadata: Metadata = {
  title: "Secret Santa",
  description: "Who you have, and everyone’s lists.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SantaMemberPage({ params }: { params: { token: string } }) {
  const token = params.token;
  if (!isTokenShape(token)) notFound();

  const me = await db.santaMember.findUnique({
    where: { token },
    include: {
      group: { include: { members: { orderBy: { createdAt: "asc" }, select: { id: true, name: true, wants: true } } } },
    },
  });
  if (!me) notFound();

  const drawn = me.group.drawnAt != null;
  const giftee = drawn && me.giftToId ? me.group.members.find((m) => m.id === me.giftToId) ?? null : null;

  return (
    <main className={`santa ${fraunces.variable}`}>
      <style>{css}</style>
      <div className="santa-wrap">
        <MemberView
          token={token}
          groupName={me.group.name}
          myName={me.name}
          myWants={me.wants}
          giftee={giftee ? { name: giftee.name, wants: giftee.wants } : null}
          people={me.group.members.map((m) => ({
            id: m.id,
            name: m.name,
            wants: m.wants,
            isMe: m.id === me.id,
            isGiftee: giftee?.id === m.id,
          }))}
        />
      </div>
    </main>
  );
}
