import { createHash } from "node:crypto";

/* A RACE'S BIG SCREEN AND STREAM OVERLAY (owner, 2026-12-13): every race (a lobby, lobbies.ts) gets
 * the TV board and the OBS/Twitch overlay race day 2 has (raceday2/live/page.tsx + Wall.tsx). The
 * TV and the streaming software are not signed in, so the address carries a key made from the
 * site's secret and the race's id; the race's host gets the address from the app. SERVER ONLY.
 *
 * The path is prefix-free ("raceday2" is a Rowtember segment, rowSegments.ts), so it works on
 * www.rowtember.com as it is; on mikianmusser.com the middleware sends it there. */
export function raceScreenKey(lobbyId: string): string {
  return createHash("sha256").update(`${process.env.NEXTAUTH_SECRET ?? "dev"}|race-screen|${lobbyId}`).digest("hex").slice(0, 20);
}

/* The site-relative address of a race's TV board, or with `overlay` its stream overlay. */
export function raceScreenPath(lobbyId: string, overlay: boolean): string {
  return `/raceday2/live?race=${encodeURIComponent(lobbyId)}&key=${raceScreenKey(lobbyId)}${overlay ? "&overlay=1" : ""}`;
}

/* A RACE'S CODE, the one format everywhere it is made or shown (owner, 2026-12-14: "it was only
   numbers ... that's totally fine"): digits, four or more, as the app's code keypad takes them.
   A race made since 2026-12-14 carries four random digits (lobbies.ts newCode); one made before
   is its number, padded to four. */
export const raceCode = (l: { num: number; code?: string | null }): string => (l.code && /^\d{4,8}$/.test(l.code) ? l.code : String(l.num).padStart(4, "0"));

/* The link a race is shared by, to follow it or (a private one) to join it: www.rowtember.com/race/CODE
   (owner, 2026-12-14: "give your friend this link that they can follow along the race with"). */
export const raceFollowPath = (code: string): string => `/race/${encodeURIComponent(code)}`;
