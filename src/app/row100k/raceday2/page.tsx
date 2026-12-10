import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { resolveViewer } from "@/lib/row100kViewer";
import { archivo, archivoBlack, spaceMono } from "../theme";
import { NO_RACER, RACE2, WAVES_BY, ARRIVE_MIN, hours, race2ClosedTo, signupOpen, timeline } from "../raceday2";
import { kindsOpen, race2State, type Race2State } from "../raceday2Data";
import { RaceFlow } from "./RaceFlow";
import { r2Css } from "./r2Css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Race day 2, January 30 (dev) — Rowtember",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#000000" };

/* RACE DAY 2, THE SITE'S PAGE. Made over on 2026-12-10 (owner: "we need
 * to design a little bit more of a premium experience"; "let's go with
 * this sort of white on black aesthetic"; "it should function kind of like
 * we're signing up for an app ... from one page to the next page to the
 * next page"; "most people are going to be setting up on their phones").
 * Black, the whole screen, no site bar: the night on the first page with
 * one button, then singles or doubles, then who is racing, then the night
 * in detail, then the shareable (RaceFlow.tsx). The app's sign-up
 * (mobile/src/screens/RaceDay.tsx) is the same five pages.
 *
 * IN DEVELOPMENT (CLAUDE.md, a new page): admin-only in production
 * (race2ClosedTo), (dev) in the title, no index, linked only from the
 * DEVELOPMENT group of the account menu. The routes it reads and writes
 * through wear the same gate. Going live is RACE2_LIVE in raceday2.ts. */
export default async function RaceDay2Page({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const viewer = await resolveViewer();
  if (race2ClosedTo(viewer.isAdmin)) notFound();
  const q = searchParams;

  const v = {
    userId: viewer.actor?.photographerId ?? null,
    email: viewer.actor?.email ?? null,
    participantId: viewer.myParticipantId,
    name: viewer.me?.displayName ?? viewer.actor?.name ?? "",
  };
  let state: Race2State;
  try {
    state = await race2State(v, signupOpen(), hours());
  } catch (err) {
    console.error("raceday2: failed to read the entries (table pushed?)", err);
    state = {
      race: { slug: RACE2.slug, title: RACE2.title, when: RACE2.when, year: RACE2.year, venue: RACE2.venue, room: RACE2.room, venueUrl: RACE2.venueUrl, hours: hours(), meters: RACE2.meters, waiver: RACE2.waiver.url, wavesBy: WAVES_BY, arriveMin: ARRIVE_MIN, timeline: timeline() },
      open: signupOpen(),
      kinds: kindsOpen([]),
      mine: [],
      signedIn: v.userId !== null,
      prefill: { ...NO_RACER, name: v.name, email: v.email ?? "" },
    };
  }
  /* Back from signing in after OPT IN: straight on to singles or doubles. */
  const go = q.step === "format" && state.signedIn ? "format" : null;

  return (
    <div className={`r2x ${archivo.variable} ${archivoBlack.variable} ${spaceMono.variable}`}>
      <style dangerouslySetInnerHTML={{ __html: r2Css }} />
      <RaceFlow initial={state} start={go} />
    </div>
  );
}
