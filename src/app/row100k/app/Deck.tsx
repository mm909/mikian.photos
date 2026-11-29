"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";

/* A ROW OF SLIDES THAT SWIPES (owner, 2026-11-28, of the race: "This is
 * beautiful ... we want to do the exact same thing for the front"; of the
 * chart cards: "the main card centered with the ones beside it barely
 * peeking, or just dots"). One slide in the middle, its neighbours a sliver
 * at each side, a dot for each under them; a dot is a press to that slide.
 * On a wide screen the slides that fit sit side by side and the row still
 * scrolls. `kind` sizes the slides (appCss.ts .al-deck-phone / -card).
 *
 * `start` is the slide it opens on (owner, fourth pass, of the phones in
 * the fold: "I want to see screens on both left and right of the one
 * that's originally selected ... race at the start"). Without it a row of
 * cards opens on its second on a wide screen, so one sits each side. */
export function Deck({ kind, label, start, children }: { kind: "phone" | "card" | "story"; label: string; start?: number; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const items = Children.toArray(children);
  const [on, setOn] = useState(start ?? 0);
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const read = () => {
      const kids = [...el.children] as HTMLElement[];
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = 0;
      let gap = Infinity;
      kids.forEach((k, i) => {
        const d = Math.abs(k.offsetLeft + k.offsetWidth / 2 - mid);
        if (d < gap) {
          gap = d;
          best = i;
        }
      });
      setOn(best);
    };
    const first = start ?? (kind === "card" && window.innerWidth >= 900 && el.children.length > 2 ? 1 : 0);
    if (first > 0 && el.children.length > first) {
      const k = el.children[first] as HTMLElement;
      el.scrollLeft = k.offsetLeft + k.offsetWidth / 2 - el.clientWidth / 2;
    }
    read();
    el.addEventListener("scroll", read, { passive: true });
    return () => el.removeEventListener("scroll", read);
  }, [kind, start]);
  const go = (i: number) => {
    const el = row.current;
    const k = el?.children[i] as HTMLElement | undefined;
    if (!el || !k) return;
    el.scrollTo({ left: k.offsetLeft + k.offsetWidth / 2 - el.clientWidth / 2, behavior: "smooth" });
  };
  return (
    <div className={`al-deck al-deck-${kind}`}>
      <div className="al-deck-row" ref={row} role="region" aria-label={label} tabIndex={0}>
        {items.map((c, i) => (
          <div className="al-deck-item" key={i}>
            {c}
          </div>
        ))}
      </div>
      {items.length > 1 ? (
        <div className="al-dots">
          {items.map((_, i) => (
            <button key={i} type="button" className={i === on ? "on" : ""} aria-label={`Slide ${i + 1} of ${items.length}`} aria-current={i === on} onClick={() => go(i)} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
