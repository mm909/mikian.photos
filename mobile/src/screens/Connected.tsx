import { useEffect, useState } from "react";
import { api } from "../api";
import { LOBBIES_PATH, type LobbyList } from "./Lobbies";
import { rankJoinable } from "./RaceCards";

/* THE RACES FOR THE LOG SCREEN (ConnectPage.tsx). The connected screen that was drawn here, its looks
 * with it (Panel, Two doors, Race first), went on 2026-12-17: the log screen is the one screen, before
 * and after a PM5 is on. */

type Race = LobbyList["open"][number];
/* "Sat" within the week, else the date: "Jan 30" (12-16c BUG: "The races door says 'Saturday 6:15 PM'
   for a race on Jan 30: show the date when it isn't within the week"). Six days, as the race cards
   (RaceCards.tsx), so a weekday never means next week's. */
export function dayWord(at: number, now = Date.now()): string {
  return at - now >= 6 * 86_400_000 ? new Date(at).toLocaleDateString([], { month: "short", day: "numeric" }) : new Date(at).toLocaleDateString([], { weekday: "short" });
}

/* THE RACES YOU CAN STILL OPT INTO (owner, 2026-12-15: "ONLY races you can still join (not started, opt-in
   not closed). No live ones there"): yours, your invites and the open ones, best first (RaceCards.tsx
   rankJoinable: how many are in against how long to the gun). `off`: the site would not say (races not
   open to this rower yet): no race callout is drawn at all. */
export function useRaces(): { races: Race[] | null; off: boolean; reload: () => void } {
  const [list, setList] = useState<LobbyList | null>(null);
  const [off, setOff] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    let on = true;
    api<LobbyList>(LOBBIES_PATH)
      .then((l) => {
        if (!on) return;
        setOff(false);
        setList(l);
      })
      .catch(() => {
        if (!on) return;
        setList((x) => {
          if (!x) setOff(true);
          return x;
        });
      });
    const t = setTimeout(() => setN((x) => x + 1), 30_000);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [n]);
  const seen = new Set<string>();
  const races = list ? rankJoinable([...list.invites, ...list.mine, ...list.open].filter((l) => !(l.locked && l.mine === null) && !seen.has(l.id) && (seen.add(l.id), true))) : null;
  return { races, off, reload: () => setN((x) => x + 1) };
}
