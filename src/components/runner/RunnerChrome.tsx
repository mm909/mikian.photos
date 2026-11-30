"use client";

import { usePathname, useRouter } from "next/navigation";
import { Nav } from "./Nav";
import { Toast } from "./Toast";
import { useRunner } from "./RunnerProvider";
import { isRowtemberPath } from "@/lib/rowSegments";

export function RunnerChrome({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { event, activeEventId, toast } = useRunner();

  // Bare (no nav chrome): the sign-in screen (nothing to navigate to yet),
  // the immersive TSP map + stats views (full-screen; they carry their own
  // floating menu), and the LASD26 crew-call one-pager (self-contained
  // standalone design). /tsp/manage keeps the nav. /rowtember is a rewrite
  // onto /row100k (next.config.mjs) and usePathname reports the address as
  // typed, so the alias has to be listed on its own or the marketplace nav
  // would stack on top of the Rowtember bar.
  const bare =
    pathname === "/" ||
    pathname === "/photographer/sign-in" ||
    /* The TSP team sites (owner, 2026-11-16): their own bar, the LASD26
     * team site's, src/app/tsp/lalv. */
    pathname === "/tsp" ||
    pathname.startsWith("/tsp/") ||
    pathname === "/lasd26" ||
    pathname.startsWith("/lasd26/") ||
    /* Rowtember: /row100k/…, and the same pages at the addresses without
     * the prefix on rowtember.com (/stats, /r/95 — src/lib/rowSegments.ts),
     * which usePathname reports as typed. */
    isRowtemberPath(pathname) ||
    pathname === "/rowtember" ||
    pathname.startsWith("/rowtember/") ||
    /* The erg telemetry product (owner, 2026-09-17: it and Rowtember should
     * be disjoint). It carries its own bar, and the marketplace nav sitting
     * over it offered a rower on a gym laptop links to Rowtember and the
     * crew call, which is the opposite of the point. */
    pathname === "/erg" ||
    pathname.startsWith("/erg/") ||
    /* The live tracker (/track/<slug> and its crew, van and join pages):
     * mobile-first dark pages with their own header, no marketplace nav. */
    pathname === "/track" ||
    pathname.startsWith("/track/") ||
    /* The Hyrox board (owner, 2026-10-13: not the marketplace header —
     * "the header should be really similar to the Rowtember and LASD
     * headers"): its own bar, src/app/hyrox. */
    pathname === "/hyrox" ||
    pathname.startsWith("/hyrox/") ||
    /* The pickleball bracket (owner, 2026-11-02): its own bar, the hyrox
     * way — live but unlinked, so no marketplace nav over it either. */
    pathname === "/pickleball" ||
    pathname.startsWith("/pickleball/") ||
    /* Dam to Dam (owner, 2026-11-03: "how does this header still exist,
     * remove it"): the standalone row carries its own bar
     * (src/app/dam-to-dam), no marketplace nav over it. */
    pathname === "/dam-to-dam" ||
    pathname.startsWith("/dam-to-dam/") ||
    /* The food relays (2026-11-10): the Vegas Glizzy Gauntlet, Ring
     * Every Bell and Animal Style carry their own bar (src/components/foodrelay), and the
     * owner asked for no link in any header. */
    pathname === "/glizzy-gauntlet" ||
    pathname.startsWith("/glizzy-gauntlet/") ||
    pathname === "/ring-every-bell" ||
    pathname.startsWith("/ring-every-bell/") ||
    pathname === "/animal-style" ||
    pathname.startsWith("/animal-style/") ||
    /* SEA to PDX (2026-11-10), the fourth page in that kit. */
    pathname === "/sea-to-pdx" ||
    pathname.startsWith("/sea-to-pdx/") ||
    /* Secret Santa (2026-11-29): a family page, no site nav over it. */
    pathname === "/santa" ||
    pathname.startsWith("/santa/");

  return (
    <>
      {!bare && (
        <Nav
          onLogo={() => router.push("/")}
          eventName={event?.name}
          activeEventId={activeEventId}
        />
      )}
      {children}
      {/* The full-screen photo experience now lives inside the runner flow
          (StepAll's JustifiedPhotoGrid + PhotoViewer); the old two-pane
          shopping Lightbox has been retired. */}
      <Toast text={toast} />
    </>
  );
}
