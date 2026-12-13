import { NextResponse } from "next/server";
import { mintAppToken } from "@/lib/appToken";
import { getEffectiveActor } from "@/lib/permissions";
import { rateLimit } from "@/lib/rateLimit";

/* SIGNING IN ON THE PHONE, THROUGH THE SITE (2026-11-22; owner: "build
 * what I need to log in").
 *
 * The phone app opens this address in the phone's own sign-in sheet (the
 * system browser, with Safari's cookies). The site signs the rower in with
 * Google the way it always has, and then this route hands the APP its
 * token by sending the sheet to the app's own address:
 *
 *   rowtember://auth?token=<app token>
 *
 * So the phone needs no Google client of its own and no new secret: the
 * account is whoever the site says is signed in on this phone.
 *
 * Not signed in yet: off to the app's own sign-in page, which comes
 * straight back here. The destination is fixed in this file; nothing in
 * the request can point the token anywhere but the app.
 *
 * THE APP'S OWN SIGN-IN PAGE (owner, 2026-12-01: "a special page for us
 * specifically to log in for the app, so that we're not touching anything
 * else"): /app-sign-in (row100k/app-sign-in), the splash and one Google
 * button, in place of the site's /sign-in with its bar and footer. The
 * phone opens this same address as before, so the app needs no update. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const APP = "rowtember://auth";
const HERE = "/api/row100k/app/session/handoff";

export async function GET(req: Request) {
  const to = (location: string) => new NextResponse(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
  try {
    /* THE ROWER PICKS THE ACCOUNT, EVERY TIME (owner, 2026-12-11: "I wasn't prompted to select an
     * email. Like I just clicked log in with Google and then it logged me in ... don't auto log them
     * in to the Google account. Allow them to select which account they're going to use"). A site
     * session already in the phone's browser no longer signs the app in by itself: the first visit
     * always goes to the app's sign-in page, whose Google button asks Google for its account chooser
     * (AppSignIn.tsx), and comes back here marked `chosen` to hand over that account. */
    const chosen = new URL(req.url).searchParams.get("chosen") === "1";
    /* WHERE A SIGN-IN STOPS (2026-12-12: Google sign-in from the app came back signed out, with
       nothing to read): one line a step, never the token. */
    const hasSession = /next-auth\.session-token=/.test(req.headers.get("cookie") ?? "");
    console.info(`row app handoff: chosen=${chosen} sessionCookie=${hasSession} host=${req.headers.get("host")}`);
    if (!chosen) return to(new URL(`/app-sign-in?callbackUrl=${encodeURIComponent(`${HERE}?chosen=1`)}`, req.url).toString());
    const actor = await getEffectiveActor();
    if (!actor) {
      console.info("row app handoff: no account from the session, back to the sign-in page");
      return to(new URL(`/app-sign-in?callbackUrl=${encodeURIComponent(`${HERE}?chosen=1`)}`, req.url).toString());
    }
    console.info(`row app handoff: token for ${actor.photographerId}, off to the app`);
    const rl = await rateLimit({ key: `row-app-handoff:${actor.photographerId}`, limit: 30, windowSec: 600 }).catch(() => null);
    if (rl && !rl.ok) return to(`${APP}?error=${encodeURIComponent("Too many sign-ins. Try again in a few minutes.")}`);
    /* THE TOKEN IS NOT THE LAST THING IN THE ADDRESS (2026-12-12: Google sign-in came back signed
       out). Google's account chooser leaves a "#" on its address, a browser carries that through
       every redirect, and it landed on the end of the token ("...token=<jwt>#"), which then was
       not a token: 180 characters where 179 were sent. `&ok=1` takes the "#" instead, so every
       app already out there reads a clean token. */
    return to(`${APP}?token=${encodeURIComponent(await mintAppToken(actor.photographerId))}&ok=1`);
  } catch (err) {
    console.error("row app: sign-in hand-off failed", err);
    return to(`${APP}?error=${encodeURIComponent("Sign-in could not be completed just now.")}`);
  }
}
