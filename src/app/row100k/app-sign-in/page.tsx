import type { Metadata, Viewport } from "next";
import { db } from "@/lib/db";
import { CHALLENGE } from "@/lib/row100k";
import { archivo, archivoBlack, spaceMono } from "../theme";
import { AppSignIn } from "./AppSignIn";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in · ROW",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#F4F3EE" };

/* THE PHONE APP'S GOOGLE SIGN-IN (owner, 2026-12-01: "let's have it take it
 * to a special page for us specifically to log in for the app, so that
 * we're not touching anything else ... It really should just have stuff
 * like our splash screen ... Just the row, the total number of meters ...
 * I don't want to mention M2D. I definitely don't want to give them any
 * other links to anything").
 *
 * The ROW app opens /api/row100k/app/session/handoff in the phone's
 * sign-in sheet; signed out, that route sends the sheet here (it used to
 * send it to the site's /sign-in, bar, banner, footer and all). This page
 * is the splash: the ROW lockup, every meter rowed counting up from zeros,
 * METERS ROWED, and one Sign in with Google, which comes back to the
 * hand-off, which gives the app its token. No bar, no footer, no link.
 *
 * Served at www.rowtember.com/app-sign-in (rowSegments.ts). Reached only
 * from the hand-off, so it is not in any menu. Not behind the development
 * gate: every rower signing in with Google from the app lands here, so it
 * has to answer for everyone. */

const HANDOFF = "/api/row100k/app/session/handoff";
const WEEK_S = 7 * 86_400;

/* Only a same-site path may be the destination; anything else is the
 * hand-off, which is the only thing this page is for. */
function safeCallback(raw: string | string[] | undefined): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || !v.startsWith("/") || v.startsWith("//")) return HANDOFF;
  return v;
}

/* The same sum api/row100k/app/total gives the app, and its rate (the last
 * seven days, a second). Null when the database does not answer: the page
 * is then the lockup and the button. */
async function allTime(): Promise<{ meters: number; perSec: number } | null> {
  try {
    const since = new Date(Date.now() - WEEK_S * 1000);
    const [sum, week] = await Promise.all([
      db.rowEntry.aggregate({ where: { challenge: CHALLENGE }, _sum: { meters: true } }),
      db.rowEntry.aggregate({ where: { challenge: CHALLENGE, createdAt: { gte: since } }, _sum: { meters: true } }),
    ]);
    return { meters: sum._sum.meters ?? 0, perSec: (week._sum.meters ?? 0) / WEEK_S };
  } catch (err) {
    console.error("app sign-in: no total", err);
    return null;
  }
}

export default async function AppSignInPage({ searchParams }: { searchParams: { error?: string | string[]; callbackUrl?: string | string[] } }) {
  const callbackUrl = safeCallback(searchParams.callbackUrl);
  const failed = Boolean(Array.isArray(searchParams.error) ? searchParams.error[0] : searchParams.error);
  const total = await allTime();
  return (
    <div className={`${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <AppSignIn total={total?.meters ?? null} perSec={total?.perSec ?? 0} callbackUrl={callbackUrl} failed={failed} />
    </div>
  );
}
