"use client";

import { useState } from "react";

/* THE BOARD'S SHAREABLES (share/raceday2Card.ts renderRace2BoardCard): the places left, the sixty
 * seats as boxes, the roster. Each opens full size to save or post; SHARE hands the picture to the
 * phone's share sheet where it can. Drawn for an admin only (racers/page.tsx; owner, 2026-12-11:
 * "I only want those to be available to me"). */
const CARDS = [
  ["row", "ROW"],
  ["rowstrip", "ROW and the Strip"],
  ["logos", "Race day 2"],
  ["optin", "Opt in"],
  ["date", "Date and time"],
  ["singles", "Singles left"],
  ["doubles", "Doubles left"],
  ["seats", "The 60 seats"],
  ["roster", "The roster"],
] as const;
const SRC = (s: string) => `/api/row100k/raceday2/board/card?style=${s}`;

export function Cards() {
  const [said, setSaid] = useState<Record<string, string>>({});
  const share = async (style: string, label: string) => {
    try {
      const blob = await (await fetch(SRC(style))).blob();
      const file = new File([blob], `race-day-2-${style}.png`, { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: `Race day 2 · ${label}` });
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setSaid((o) => ({ ...o, [style]: "Saved" }));
    } catch {
      /* closing the share sheet is not an error */
    }
  };
  return (
    <section className="r2-cards" aria-label="Shareables">
      <p className="r2-eye">Shareables</p>
      <div className="r2-cards-row">
        {CARDS.map(([s, l]) => (
          <figure key={s}>
            <a href={SRC(s)} target="_blank" rel="noopener">
              <img src={SRC(s)} alt={`Race day 2, ${l.toLowerCase()}`} loading="lazy" />
            </a>
            <button type="button" className="r2-ghost" onClick={() => void share(s, l)}>
              {said[s] ?? "Share"}
            </button>
          </figure>
        ))}
      </div>
    </section>
  );
}
