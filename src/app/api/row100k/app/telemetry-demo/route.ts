import { NextResponse } from "next/server";
import { resolveViewer } from "@/lib/row100kViewer";
import { PROTOTYPE_HTML } from "./prototypeHtml";
import { ticketOk } from "./ticket";

/* THE TELEMETRY DEMO, IN THE APP (owner, 2026-12-01: "Get the telemetry
 * demo in the app ... I need to see it demoed horizontally as well as
 * vertically"). The one-file prototype (.claude/arcade-art/
 * telemetry-prototype.html, packed by scripts/telemetry-demo-pack.mjs),
 * served as a page the app opens in the phone's browser sheet, which turns
 * with the phone.
 *
 * IN DEVELOPMENT (CLAUDE.md): an admin's only in production, by the site's
 * own sign-in or by the app's ten-minute pass (?k=, ./ticket.ts); open in
 * local development; never indexed. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEAD = { "Cache-Control": "no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" };

export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") {
    const k = new URL(req.url).searchParams.get("k");
    if (!ticketOk(k)) {
      const v = await resolveViewer().catch(() => null);
      if (!v?.actor || !v.isAdmin) return NextResponse.json({ ok: false, error: "Not here." }, { status: 404, headers: HEAD });
    }
  }
  return new NextResponse(PROTOTYPE_HTML, { headers: { ...HEAD, "Content-Type": "text/html; charset=utf-8" } });
}
