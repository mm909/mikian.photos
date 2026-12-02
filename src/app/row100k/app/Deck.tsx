"use client";

import { Children, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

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
 * cards or phones opens on its second on a wide screen, so one sits each side.
 *
 * `dots={false}` leaves the dots off (owner, 2026-11-29, of the fold:
 * "people are going to be swiping it"; the slides peeking at each side
 * say so). `fit` sizes the phones to the height the deck is given
 * (appCss.ts .al-deck-fit: the fold measures the screen).
 *
 * A TAP TURNS IT, as the app's search cards do (owner, 2026-12-01: tapping
 * the left or the right of a card goes to the one before or after, as well
 * as the swipe): a tap on the left half of the slide in the middle goes
 * back one, on its right half on one, and a tap on a slide at the side
 * brings that slide to the middle. A press on a link or a button inside a
 * slide is left alone. The arrow keys do the same when the row has focus. */
export function Deck({ kind, label, start, dots = true, fit = false, children }: { kind: "phone" | "card" | "story"; label: string; start?: number; dots?: boolean; fit?: boolean; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const items = Children.toArray(children);
  const [on, setOn] = useState(start ?? 0);
  const onRef = useRef(on);
  onRef.current = on;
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
    const first = start ?? (kind !== "story" && window.innerWidth >= 900 && el.children.length > 2 ? 1 : 0);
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
  const tap = (i: number) => (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a,button,input,select,textarea")) return;
    if (i !== onRef.current) return go(i);
    const r = e.currentTarget.getBoundingClientRect();
    go(e.clientX < r.left + r.width / 2 ? i - 1 : i + 1);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      go(onRef.current + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
  return (
    <div className={`al-deck al-deck-${kind}${fit ? " al-deck-fit" : ""}${dots ? "" : " al-deck-nodots"}`}>
      <div className="al-deck-row" ref={row} role="region" aria-label={label} tabIndex={0} onKeyDown={key}>
        {items.map((c, i) => (
          <div className="al-deck-item" key={i} onClick={tap(i)}>
            {c}
          </div>
        ))}
      </div>
      {dots && items.length > 1 ? (
        <div className="al-dots">
          {items.map((_, i) => (
            <button key={i} type="button" className={i === on ? "on" : ""} aria-label={`Slide ${i + 1} of ${items.length}`} aria-current={i === on} onClick={() => go(i)} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
