import type { LobbyList } from "./Lobbies";
import { rankJoinable, useLobbyList } from "./RaceCards";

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
export function useRaces(): { races: Race[] | null; /* Every race the races page lists: on the water and to come. */ count: number | null; off: boolean; reload: () => void } {
  /* The last list at once, the site asked behind it (RaceCards.tsx useLobbyList, 12-17). */
  const { list, off, reload } = useLobbyList();
  const seen = new Set<string>();
  const every = list ? [...list.invites, ...list.mine, ...list.open].filter((l) => !seen.has(l.id) && (seen.add(l.id), true)) : null;
  const races = every ? rankJoinable(every.filter((l) => !(l.locked && l.mine === null))) : null;
  return { races, count: every ? every.filter((l) => l.state !== "done").length : null, off: off && !list, reload: () => void reload() };
}
