import { NextResponse, type NextRequest } from "next/server";
import { PALETTE_COOKIE, isPaletteId } from "@/lib/rowPalette";
import { ROWTEMBER_ORIGIN, ROW_SEGMENTS, isRowtemberPath } from "@/lib/rowSegments";

/* The photo marketplace is off the air. Owner, 2026-09-25: "Make those
 * pages unreachable. No mikian.photos page should still be accessible."
 * Every request whose path is not on this list is sent to / with a 307
 * before any page code runs. The photo code stays in the tree; only the
 * door is shut. The list is the rowing products (Rowtember, the erg
 * console, the LASD26 crew call, the TSP tracker), the privacy page, the
 * API routes those products call, next-auth, and the two Vercel cron
 * paths in vercel.json. Public files (anything with an extension), Next
 * internals, favicon, robots and sitemap never reach the middleware — see
 * the matcher below. */
const ALLOWED_PREFIXES = [
  "/row100k",
  "/erg",
  "/lasd26",
  "/longhorn-lms",
  "/hyrox",
  /* The pickleball bracket (owner, 2026-11-02): live but unlinked — the
   * address is handed out, not found, and the door still has to open. */
  "/pickleball",
  "/api/pickleball",
  /* Dam to Dam (owner, 2026-11-03): the standalone Hoover→Davis 100k row —
   * the pre-race page, the donor page and the look settings
   * (src/app/dam-to-dam). Live but unlisted (owner, same day): open to
   * anyone with the link, robots off, linked only from the DEVELOPMENT
   * group of the row100k account menu. */
  "/dam-to-dam",
  /* The food relays (owner, 2026-11-10: "publish these sites live but dont
   * add the link to the header. I want to be able to share"): the Vegas
   * Glizzy Gauntlet and Ring Every Bell, the Taco Bell 100K
   * (src/app/glizzy-gauntlet, src/app/ring-every-bell). Live but unlisted,
   * the Dam to Dam way: open to anyone with the address, robots off, no
   * link in any menu. */
  "/glizzy-gauntlet",
  "/ring-every-bell",
  /* Animal Style, the In-N-Out relay, joined them the same day ("do a
   * version of this but for In and Outs"; published the same way). */
  "/animal-style",
  /* SEA to PDX, the Seattle to Portland relay (owner, 2026-11-10: "What
   * about a relay from Seattle to Portland"; asked what goes live, "All 4
   * live"). Unlisted like the three before it. */
  "/sea-to-pdx",
  "/tsp",
  /* Secret Santa (owner, 2026-11-29): the member pages (/santa/<token>,
   * the token is the key), the owner's /santa/admin (gated in the page)
   * and their API. */
  "/santa",
  "/api/santa",
  "/moab240",
  "/privacy",
  "/api/auth",
  "/api/row100k",
  "/api/erg",
  "/api/home",
  "/api/lasd26",
  /* The TSP team sites' API (/tsp/lalv, 2026-11-16): every route carries
   * its own gate (lib/tsp/guard.ts). */
  "/api/tsp",
  "/api/longhorn-lms",
  "/api/hyrox",
  "/api/cron/backfill-detection",
  "/api/cron/backup-db",
  "/api/cron/row100k-daily",
  "/api/cron/m2d-pledges",
  /* The live tracker (TRACKER_SPEC.md, 2026-10-06): the public page, the
   * crew/van/join pages and the APIs they poll and post to. The pages
   * themselves are admin-only in production while in development
   * (src/lib/tracker/gate.ts); the webhook and crew writes carry their own
   * secrets, so they have to pass the door here. */
  "/track",
  "/api/track",
  /* public/ folders, in case a request for one slips past the extension
   * rule in the matcher */
  "/assets",
  "/gpx",
];

function allowed(pathname: string): boolean {
  if (pathname === "/") return true;
  for (const p of ALLOWED_PREFIXES) {
    if (pathname === p || pathname.startsWith(p + "/")) return true;
  }
  return false;
}

/* THE PALETTE PREVIEW (owner, 2026-09-30: try the colours live). Any
 * /row100k URL carrying ?palette=<id> (rowPalette.ts) sets the preview
 * cookie for this browser and comes straight back to the same URL without
 * the query, so the page that then renders — the segment layout and the
 * landing both read the cookie (sitePalette.ts) — already wears it. Any
 * other value (?palette=off) clears the cookie and the site setting stands
 * again. A session cookie: closing the browser ends the preview. */
function paletteRedirect(req: NextRequest): NextResponse | null {
  const url = req.nextUrl;
  if (!isRowtemberPath(url.pathname) && !(url.pathname === "/" && frontAtRoot(req))) return null;
  const want = url.searchParams.get("palette");
  if (want === null) return null;
  const back = url.clone();
  back.searchParams.delete("palette");
  const res = NextResponse.redirect(back, 307);
  if (isPaletteId(want)) {
    res.cookies.set({
      name: PALETTE_COOKIE,
      value: want,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
    });
  } else {
    res.cookies.set({ name: PALETTE_COOKIE, value: "", path: "/", maxAge: 0 });
  }
  return res;
}

/* ROWTEMBER.COM (owner, 2026-10-01: the domain is on the project and the
 * Google redirect URI is added). On that host the front door is Rowtember
 * itself: / is served by the /row100k page — a rewrite, so the address
 * stays the bare domain — instead of the Mikian Musser landing. Every other
 * path is as it is on the old host (/row100k/…), until the paths lose
 * their prefix. */
function onRowtember(req: NextRequest): boolean {
  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  return host === "rowtember.com" || host === "www.rowtember.com";
}

/* THE ADDRESSES WITHOUT /row100k (owner, 2026-10-01: "let's remove all of
 * the row100k references in the hyperlink"). The pages still live under
 * src/app/row100k; a request whose first segment is one of theirs —
 * /stats, /r/95, /records/5k, /sign-in — is served by the page at
 * /row100k/<the same path>, a rewrite, so the address a rower sees and
 * shares carries no prefix. The list is the folders under src/app/row100k
 * that hold a page (src/lib/rowSegments.ts). */

/* The Rowtember front at /: on rowtember.com, and on a local dev server
 * running the Rowtember demo (npm run dev:row100k sets the demo flag), so
 * the wordmark's / goes where it goes in production. A plain local server
 * keeps the Mikian Musser landing at /. */
function frontAtRoot(req: NextRequest): boolean {
  if (onRowtember(req)) return true;
  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  return process.env.NEXT_PUBLIC_ROW100K_DEMO === "1" && (host === "localhost" || host === "127.0.0.1");
}

/* ONE ADDRESS PER PAGE on rowtember.com: an old /row100k/… link or
 * bookmark there is sent to the same page without the prefix, query and
 * all, so the address bar never shows it. */
function stripPrefix(req: NextRequest): NextResponse | null {
  if (!onRowtember(req)) return null;
  const { pathname, search } = req.nextUrl;
  if (pathname !== "/row100k" && !pathname.startsWith("/row100k/")) return null;
  const to = req.nextUrl.clone();
  /* The app's policy and terms were first linked as /row100k/privacy and
   * /row100k/terms (2026-11-21), and a build on a phone still links so.
   * Without the prefix those two names are the photo site's own pages, so
   * they are sent to the app's. */
  const moved: Record<string, string> = { "/row100k/privacy": "/app-privacy", "/row100k/terms": "/app-terms" };
  to.pathname = moved[pathname] ?? (pathname === "/row100k" ? "/" : pathname.slice("/row100k".length));
  to.search = search;
  return NextResponse.redirect(to, 308);
}

function rowRewrite(req: NextRequest): NextResponse | null {
  const { pathname } = req.nextUrl;
  if (pathname === "/" && frontAtRoot(req)) {
    const front = req.nextUrl.clone();
    front.pathname = "/row100k";
    return NextResponse.rewrite(front);
  }
  const first = pathname.split("/")[1] ?? "";
  if (!ROW_SEGMENTS.has(first)) return null;
  const to = req.nextUrl.clone();
  to.pathname = `/row100k${pathname}`;
  return NextResponse.rewrite(to);
}

/* NO ROWTEMBER ON THE OLD HOST (owner, 2026-10-01: "no more hosting will
 * get done on mikianmusser.com for Rowtember"). On mikianmusser.com every
 * Rowtember address — /row100k and everything under it, the addresses
 * without the prefix, and the erg console — answers with a permanent
 * redirect to the same page on www.rowtember.com, query kept, the
 * /row100k prefix dropped. Printed links and old mail keep working; a
 * rower signs in once more there (a session belongs to its host). The
 * landing at /, the crew call, the relay, the media kit and every API
 * route stay where they are. Only the two production hostnames: a preview
 * deployment and localhost serve everything, as before. */

function onOldHost(req: NextRequest): boolean {
  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  return host === "mikianmusser.com" || host === "www.mikianmusser.com";
}

/* A Rowtember address as it reads on rowtember.com, or null for a path
 * that is not Rowtember's. */
function rowtemberPath(pathname: string): string | null {
  if (pathname === "/row100k") return "/";
  if (pathname.startsWith("/row100k/")) return pathname.slice("/row100k".length);
  if (pathname === "/erg" || pathname.startsWith("/erg/")) return pathname;
  if (ROW_SEGMENTS.has(pathname.split("/")[1] ?? "")) return pathname;
  return null;
}

function toRowtember(req: NextRequest): NextResponse | null {
  if (!onOldHost(req)) return null;
  const { pathname, search, searchParams } = req.nextUrl;
  const path = rowtemberPath(pathname);
  if (path === null) return null;
  /* The one sign-in page serves both hosts (src/lib/auth.ts pages.signIn):
   * asked for on the way to a page that stays here — the relay console,
   * the crew call — it must sign in HERE, so it is left alone. */
  if (path === "/sign-in") {
    const cb = searchParams.get("callbackUrl") ?? "";
    let cbPath = cb;
    try {
      cbPath = new URL(cb, req.url).pathname;
    } catch {
      cbPath = "";
    }
    if (cbPath && cbPath !== "/" && rowtemberPath(cbPath) === null) return null;
  }
  return NextResponse.redirect(`${ROWTEMBER_ORIGIN}${path}${search}`, 308);
}

/* THE PHONE APP ON A LAPTOP (2026-11-20). In development the app's web
 * build runs on its own port (Expo, :8090) and calls this server's
 * /api/row100k and /api/erg routes with a bearer token, which a browser
 * only allows across ports if the server says so. Development only: a
 * production build answers no such header. The phone itself is not a
 * browser and needs none, and the web build on the site is same-origin. */
function devAppCors(req: NextRequest): NextResponse | null {
  if (process.env.NODE_ENV === "production") return null;
  const origin = req.headers.get("origin") ?? "";
  const p = req.nextUrl.pathname;
  /* This machine, or a phone on the same home network looking at it. */
  if (!/^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+):\d+$/.test(origin)) return null;
  if (!p.startsWith("/api/row100k/") && !p.startsWith("/api/erg/")) return null;
  const res = req.method === "OPTIONS" ? new NextResponse(null, { status: 204 }) : NextResponse.next();
  res.headers.set("Access-Control-Allow-Origin", origin);
  /* The app's own headers too (x-row-client, x-row-tz, x-row-view): whatever the preflight asks. */
  res.headers.set("Access-Control-Allow-Headers", req.headers.get("access-control-request-headers") ?? "authorization, content-type");
  res.headers.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  res.headers.set("Vary", "Origin");
  return res;
}

export function middleware(req: NextRequest) {
  const cors = devAppCors(req);
  if (cors) return cors;
  /* NOTHING IS SAVED WHILE VIEWING AS A ROWER (owner, 2026-11-26: "me
   * interacting with any data needs to ... not make any permanent changes
   * ... this account can't write any rows to a database"): the ROW app
   * stops these itself (mobile/src/api.ts); this is the site's half. Only
   * the count of the app's opens goes through. */
  if (req.headers.get("x-row-view") === "rower" && req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS" && !req.nextUrl.pathname.endsWith("/api/row100k/app/seen")) {
    return NextResponse.json({ ok: false, error: "Viewing as a rower: nothing is saved." }, { status: 403 });
  }
  /* TODO(santa domain): the owner wants Secret Santa on its own domain
   * (2026-11-29), not set up yet. When it is: add the host to the Vercel
   * project, then here, on that host, rewrite / → /santa and /<token> →
   * /santa/<token> (leave /api/santa alone), and set SANTA_BASE_URL to the
   * domain and SANTA_PATH_PREFIX to "" (src/lib/santa.ts) so the emailed
   * links read https://<domain>/<token>. Links already sent keep working
   * on mikianmusser.com/santa/<token>. */
  /* A ROWTEMBER ADDRESS TYPED WITH CAPITALS (2026-12-11, from the owner's Instagram bio link): a
   * first segment that is a Rowtember page in lower case (/RaceDay2, /Board) goes to that page in
   * lower case, its query kept, instead of falling to the home page. Only the first segment: what
   * follows (a token, a number) is left as it is. */
  {
    const p = req.nextUrl.pathname;
    const seg = p.split("/")[1] ?? "";
    const low = seg.toLowerCase();
    if (seg !== low && (ROW_SEGMENTS.has(low) || low === "row100k")) {
      const to = req.nextUrl.clone();
      to.pathname = `/${low}${p.slice(1 + seg.length)}`;
      return NextResponse.redirect(to, 308);
    }
  }
  const moved = toRowtember(req) ?? stripPrefix(req);
  if (moved) return moved;
  const row = rowRewrite(req);
  if (row) return paletteRedirect(req) ?? row;
  if (allowed(req.nextUrl.pathname)) return paletteRedirect(req) ?? NextResponse.next();
  return NextResponse.redirect(new URL("/", req.url), 307);
}

export const config = {
  /* Everything except Next internals, the favicon, robots, sitemap and any
   * path with a file extension (the public/ assets: /row100k/*.png,
   * /lasd26/*.jpg, /assets/*.svg, /gpx/*.gpx). */
  matcher: ["/((?!_next/|favicon\\.ico|robots\\.txt|sitemap\\.xml|.*\\..*).*)"],
};
