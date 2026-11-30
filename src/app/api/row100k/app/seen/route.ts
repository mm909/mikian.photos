import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { nowMs, pacificDay } from "@/lib/row100k";
import { resolveViewer } from "@/lib/row100kViewer";

/* THE APP CAME TO THE FRONT (owner, 2026-11-26: "I need to know who's
 * using the app"). POST { platform, version } from the phone each time it
 * opens or comes back to the front; one line per account, day and
 * platform, counted up (RowAppSeen). Signed-in only; a signed-out open is
 * not counted. Never fails the app: an error is logged and answered ok. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/* EVERY PHONE (owner, 2026-11-26: "Let's make sure we know about all
 * phones"): a phone that has not signed in is counted by the id it keeps
 * for itself, as "device:<id>". */
const DEVICE = /^[a-z0-9]{8,40}$/;

export async function POST(req: Request) {
  const viewer = await resolveViewer();
  const body = (await req.json().catch(() => null)) as { platform?: unknown; version?: unknown; device?: unknown } | null;
  const device = typeof body?.device === "string" && DEVICE.test(body.device) ? body.device : null;
  if (!viewer.actor && !device) return NextResponse.json({ ok: true, counted: false }, { headers: NO_STORE });
  try {
    const platform = body?.platform === "android" ? "android" : body?.platform === "web" ? "web" : "ios";
    const version = typeof body?.version === "string" ? body.version.slice(0, 40) : "";
    const day = pacificDay(nowMs());
    const userId = viewer.actor ? viewer.actor.photographerId : `device:${device}`;
    const place = placeOf(req);
    await db.rowAppSeen.upsert({
      where: { userId_day_platform: { userId, day, platform } },
      create: { userId, day, platform, version, ...place },
      update: { opens: { increment: 1 }, version, ...place },
    });
  } catch (err) {
    console.error("row app: an open was not counted", err);
  }
  return NextResponse.json({ ok: true, counted: true }, { headers: NO_STORE });
}

/* WHERE THE PHONE IS (owner, 2026-11-29: "I need to know where users are
 * from ... based off their IP ... I don't need live location data"): the
 * city, region and country Vercel reads off the request's IP. Nothing is
 * asked of the phone and no IP is kept. Off Vercel (local) there is none. */
function placeOf(req: Request): { city?: string; region?: string; country?: string } {
  const h = (k: string) => {
    const v = req.headers.get(k);
    if (!v) return undefined;
    try {
      return decodeURIComponent(v).slice(0, 80);
    } catch {
      return v.slice(0, 80);
    }
  };
  const place = { city: h("x-vercel-ip-city"), region: h("x-vercel-ip-country-region"), country: h("x-vercel-ip-country") };
  return Object.fromEntries(Object.entries(place).filter(([, v]) => v)) as typeof place;
}
