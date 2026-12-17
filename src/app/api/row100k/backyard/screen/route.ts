import { NextResponse } from "next/server";
import { resolveViewer } from "@/lib/row100kViewer";
import { backyardClosedTo, backyardKey, sessionOf, viewOf } from "@/app/row100k/backyard";

/* THE BACKYARD ROW'S STREAM BOARD, read every two seconds (row100k/backyard/[id]). The key is the door
 * (backyard.ts backyardKey); an admin needs none. No heart rate, no participant ids. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const id = q.get("id") ?? "";
  if (q.get("key") !== backyardKey(id) && backyardClosedTo((await resolveViewer()).isAdmin)) return NextResponse.json({ ok: false }, { status: 404, headers: NO_STORE });
  const s = await sessionOf(id);
  if (!s) return NextResponse.json({ ok: false }, { status: 404, headers: NO_STORE });
  const { hostId: _h, rowers, ...v } = await viewOf(s);
  return NextResponse.json({ ok: true, ...v, rowers: rowers.map(({ k: _k, ...r }, i) => ({ ...r, k: `${r.num || "x"}-${r.name}-${r.num ? "" : i}` })) }, { headers: NO_STORE });
}
