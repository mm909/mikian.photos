import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";
import { handleOf } from "@/lib/row100kJoin";
import { resolveViewer } from "@/lib/row100kViewer";
import { no, yes } from "../social";

/* IS THIS NAME TAKEN (owner, 2026-12-09, after a tester typed a name another rower already had
 * and was given Sharry_149 without a word: "we need to give some indication as to whether or not
 * the username that they're putting in is taken or not. And then if it's taken and they click opt
 * in, then we shouldn't let them continue"). GET ?name=Sharry. The app asks as the name is typed,
 * on the first touch and on Account, and says so under the field.
 *
 * `handle` is what the name becomes on the board (lib/row100kJoin.ts handleOf: the first word,
 * letters, digits, dots and underscores); `taken` is whether another rower wears it already,
 * case aside. The rower's own name is never taken by themself. The join itself is unchanged: a
 * name that slips past this (two rowers at once) still gets _<number> there. Signed in only. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const viewer = await resolveViewer();
  if (!viewer.actor) return no("Sign in first.", 401);
  const raw = (new URL(req.url).searchParams.get("name") ?? "").slice(0, 80);
  const handle = handleOf(raw);
  if (handle.length < 2 || handle === "Rower") return yes({ handle, taken: false });
  const other = await db.rowParticipant.findFirst({
    where: { challenge: CHALLENGE, displayName: { equals: handle, mode: "insensitive" }, ...(viewer.myParticipantId ? { id: { not: viewer.myParticipantId } } : {}) },
    select: { id: true },
  });
  return yes({ handle, taken: !!other });
}
