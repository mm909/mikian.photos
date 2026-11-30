"use client";

import { useState } from "react";
import { daysElapsed } from "@/lib/row100k";
import { ShareDialog } from "./ShareMenu";
import type { ShareData } from "./share/cards";

/* One share button + its dialog, restricted to a set of community cards —
 * the stats page drops one of these under each shareable chart, the main
 * page one under the board. The personal fields are stand-ins: every card
 * the `only` list allows draws from `community` alone. The day count the
 * calendar and curve cards stop at is filled in here, once, so no caller
 * has to remember it; a caller that already knows (a server page reading
 * the same clock) may pass `days` and it is kept. */

/* "rowtember-community-month", the month calendar with N ROWERS TOGETHER
 * under it, is RETIRED from every picker (owner, 2026-11-29: "Let's just
 * remove the one that has 16 rowers rowing together and keep the other
 * one"). The card stays in cards.ts CARDS under its id, so the counts
 * logged against it still read; nothing offers it, and the id is not
 * reused. */
export const COMMUNITY_CARD_IDS = [
  "rowtember-community-total",
  // Everyone's meters today. This list is the `only` filter for every
  // community picker on the site, so a card missing from it is a card no
  // page can open, however available it says it is (review, 2026-09-06).
  "rowtember-community-today",
  "rowtember-community-curve",
  "rowtember-community-daily",
  "rowtember-community-hours",
  "rowtember-community-hours-tall",
];

export type CommunityShare = NonNullable<ShareData["community"]>;

export function StatsShare({
  community,
  prefer,
  only = COMMUNITY_CARD_IDS,
  label = "SHARE A CARD",
}: {
  community: CommunityShare;
  prefer: string;
  /* Card ids the picker may show; defaults to the chart cards. */
  only?: string[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  const days = community.days ?? daysElapsed();
  const data: ShareData = {
    displayName: "EVERYONE",
    rowerNumber: 0,
    instagram: "",
    meters: community.meters,
    sessions: community.sessions,
    byDay: community.byDay,
    days,
    // The month the byDay is keyed under (cards.ts ShareData.month): the
    // stats page over a past month hands it in; absent means this month.
    month: community.month,
    community: { ...community, days },
  };

  return (
    <div className="ms-actions">
      <button type="button" className="quiet-btn" onClick={() => setOpen(true)}>
        {label}
      </button>
      <ShareDialog
        data={data}
        open={open}
        onClose={() => setOpen(false)}
        preferredCardId={prefer}
        only={only}
      />
    </div>
  );
}
