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

/* A race's four-digit code, as the app shows it. */
export const raceCode = (num: number): string => String(num).padStart(4, "0");
