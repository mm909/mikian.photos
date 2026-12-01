import { NextResponse } from "next/server";
import { resolveViewer } from "@/lib/row100kViewer";
import { newTicket } from "../telemetry-demo/ticket";

/* An admin's app asks for a ten-minute pass to the Telemetry demo
 * (../telemetry-demo). Anybody else is told there is nothing here. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function POST() {
  const v = await resolveViewer();
  if (!v.actor || !v.isAdmin) return NextResponse.json({ ok: false, error: "Not here." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ ok: true, path: `/api/row100k/app/telemetry-demo?k=${encodeURIComponent(newTicket())}` }, { headers: NO_STORE });
}
