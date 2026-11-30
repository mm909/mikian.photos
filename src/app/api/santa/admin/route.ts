import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sendPlainEmail } from "@/lib/email";
import {
  GROUP_NAME_MAX,
  cleanEmail,
  cleanName,
  derange,
  isEmail,
  memberLink,
  newToken,
  parsePeople,
  santaEmail,
} from "@/lib/santa";
import { loadAdminState } from "@/lib/santaAdmin";
import { santaAdminAllowed } from "@/lib/santaGate";

/* /api/santa/admin — every Secret Santa owner action, one POST with an
 * `action` (owner, 2026-11-29). Owner-only in production (santaGate.ts).
 * Each answer carries the fresh admin state, which never says who has
 * whom; only `pairs` does, on the owner's click.
 *
 * The draw is open until the first email goes out: re-draw at will, add
 * and remove people (which clears the draw). After that, only a name or
 * address fix and a resend. Emails go to the members only — the owner is
 * NOT BCC-ed, or his inbox would hold every pair. */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const str = (v: unknown) => (typeof v === "string" ? v : "");
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function groupOf(groupId: string) {
  return db.santaGroup.findUnique({
    where: { id: groupId },
    include: { members: { orderBy: { createdAt: "asc" } } },
  });
}

async function memberWithGroup(memberId: string) {
  return db.santaMember.findUnique({
    where: { id: memberId },
    include: { group: { include: { members: { select: { emailedAt: true } } } } },
  });
}

/** Clear a draw (people were added or removed before anything was sent). */
async function clearDraw(groupId: string) {
  await db.$transaction([
    db.santaMember.updateMany({ where: { groupId }, data: { giftToId: null } }),
    db.santaGroup.update({ where: { id: groupId }, data: { drawnAt: null } }),
  ]);
}

async function sendOne(m: { id: string; name: string; email: string; token: string; giftToId: string | null }, groupName: string, names: Map<string, string>) {
  const giftTo = m.giftToId ? names.get(m.giftToId) : undefined;
  if (!giftTo) return { id: m.id, name: m.name, ok: false as const, error: "no one drawn" };
  const mail = santaEmail({ name: m.name, giftTo, groupName, link: memberLink(m.token) });
  const res = await sendPlainEmail(m.email, mail.subject, mail.text, mail.html, { bccOwner: false });
  if (!res.ok) {
    console.error(`santa: send to member ${m.id} failed:`, res.error);
    return { id: m.id, name: m.name, ok: false as const, error: res.error };
  }
  await db.santaMember.update({ where: { id: m.id }, data: { emailedAt: new Date() } });
  return { id: m.id, name: m.name, ok: true as const };
}

export async function POST(req: Request) {
  if (!(await santaAdminAllowed())) return bad("Not found", 404);

  let body: Record<string, unknown> = {};
  try {
    const b = (await req.json()) as unknown;
    if (b && typeof b === "object") body = b as Record<string, unknown>;
  } catch {
    return bad("invalid JSON body");
  }
  const action = str(body.action);

  try {
    switch (action) {
      case "state": {
        return NextResponse.json({ ok: true, state: await loadAdminState(str(body.groupId)) });
      }

      case "create": {
        const name = str(body.name).replace(/\s+/g, " ").trim().slice(0, GROUP_NAME_MAX);
        if (!name) return bad("Give the group a name.");
        const { people, errors } = parsePeople(str(body.lines));
        if (errors.length) return bad(errors.join("\n"));
        if (people.length < 2) return bad("Add at least two people.");
        const g = await db.santaGroup.create({
          data: { name, members: { create: people.map((p) => ({ ...p, token: newToken() })) } },
        });
        return NextResponse.json({ ok: true, state: await loadAdminState(g.id) });
      }

      case "add": {
        const g = await groupOf(str(body.groupId));
        if (!g) return bad("No such group.", 404);
        if (g.members.some((m) => m.emailedAt)) return bad("The emails are out — the list is final.");
        const { people, errors } = parsePeople(str(body.lines));
        if (errors.length) return bad(errors.join("\n"));
        if (!people.length) return bad("Nobody to add.");
        const have = new Set(g.members.map((m) => m.email));
        const dupe = people.find((p) => have.has(p.email));
        if (dupe) return bad(`${dupe.email} is already in the group.`);
        await db.santaMember.createMany({ data: people.map((p) => ({ ...p, groupId: g.id, token: newToken() })) });
        if (g.drawnAt) await clearDraw(g.id);
        return NextResponse.json({ ok: true, state: await loadAdminState(g.id) });
      }

      case "edit": {
        const m = await memberWithGroup(str(body.memberId));
        if (!m) return bad("No such person.", 404);
        const name = cleanName(body.name);
        const email = cleanEmail(body.email);
        if (!name) return bad("A name, please.");
        if (!isEmail(email)) return bad("That email doesn't look right.");
        if (email !== m.email) {
          const clash = await db.santaMember.findFirst({ where: { groupId: m.groupId, email, NOT: { id: m.id } } });
          if (clash) return bad(`${email} is already in the group.`);
        }
        /* A new address has not had the email: it shows as unsent, so the
         * owner sees to resend it. */
        await db.santaMember.update({
          where: { id: m.id },
          data: { name, email, ...(email !== m.email ? { emailedAt: null } : {}) },
        });
        return NextResponse.json({ ok: true, state: await loadAdminState(m.groupId) });
      }

      case "remove": {
        const m = await memberWithGroup(str(body.memberId));
        if (!m) return bad("No such person.", 404);
        if (m.group.members.some((x) => x.emailedAt)) return bad("The emails are out — the list is final.");
        await db.santaMember.delete({ where: { id: m.id } });
        if (m.group.drawnAt) await clearDraw(m.groupId);
        return NextResponse.json({ ok: true, state: await loadAdminState(m.groupId) });
      }

      case "deleteGroup": {
        const g = await groupOf(str(body.groupId));
        if (!g) return bad("No such group.", 404);
        if (g.members.some((m) => m.emailedAt)) return bad("The emails are out — this group stays.");
        await db.santaGroup.delete({ where: { id: g.id } });
        return NextResponse.json({ ok: true, state: await loadAdminState(null) });
      }

      case "draw": {
        const g = await groupOf(str(body.groupId));
        if (!g) return bad("No such group.", 404);
        if (g.members.some((m) => m.emailedAt)) return bad("The emails are out — the draw is final.");
        if (g.members.length < 2) return bad("A draw needs at least two people.");
        const ids = g.members.map((m) => m.id);
        const to = derange(ids);
        await db.$transaction([
          ...ids.map((id, i) => db.santaMember.update({ where: { id }, data: { giftToId: to[i] } })),
          db.santaGroup.update({ where: { id: g.id }, data: { drawnAt: new Date() } }),
        ]);
        return NextResponse.json({ ok: true, state: await loadAdminState(g.id) });
      }

      case "pairs": {
        const g = await groupOf(str(body.groupId));
        if (!g) return bad("No such group.", 404);
        const names = new Map(g.members.map((m) => [m.id, m.name]));
        const pairs = g.members.map((m) => ({ from: m.name, to: m.giftToId ? names.get(m.giftToId) ?? "?" : "—" }));
        return NextResponse.json({ ok: true, pairs });
      }

      case "send": {
        const g = await groupOf(str(body.groupId));
        if (!g) return bad("No such group.", 404);
        if (!g.drawnAt || g.members.some((m) => !m.giftToId)) return bad("Draw names first.");
        const names = new Map(g.members.map((m) => [m.id, m.name]));
        const results = [];
        for (const m of g.members.filter((x) => !x.emailedAt)) {
          results.push(await sendOne(m, g.name, names));
          /* Resend allows a couple of sends a second. */
          await pause(600);
        }
        return NextResponse.json({ ok: true, results, state: await loadAdminState(g.id) });
      }

      case "resend": {
        const m = await db.santaMember.findUnique({ where: { id: str(body.memberId) }, include: { group: { include: { members: true } } } });
        if (!m) return bad("No such person.", 404);
        if (!m.group.drawnAt) return bad("Draw names first.");
        const names = new Map(m.group.members.map((x) => [x.id, x.name]));
        const r = await sendOne(m, m.group.name, names);
        return NextResponse.json({ ok: true, results: [r], state: await loadAdminState(m.groupId) });
      }

      default:
        return bad("unknown action");
    }
  } catch (err) {
    console.error(`santa admin ${action} failed`, err);
    return bad("Something went wrong — try again.", 500);
  }
}
