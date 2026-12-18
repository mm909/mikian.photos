/* THE ROWTEMBER ADDRESSES WITHOUT /row100k (owner, 2026-10-01): the first
 * path segments that belong to Rowtember — the folders under
 * src/app/row100k that hold a page. The middleware serves /<segment>/… from
 * /row100k/<segment>/… and sends them from the old host to rowtember.com;
 * the root layout (RunnerChrome) leaves the photo site's nav off them. Add
 * a new page folder here when one is made. None of them is also a
 * top-level route of this app. Plain module: the edge middleware and a
 * client component both import it. */
export const ROW_SEGMENTS: ReadonlySet<string> = new Set([
  "analysis",
  "android",
  "app",
  "app-privacy",
  "app-sign-in",
  "app-terms",
  /* The backyard row's stream board (2026-12-17), in development: backyard/[id]/page.tsx. */
  "backyard",
  "blackout",
  "board",
  "dev",
  "emails",
  "feed",
  "gallery",
  "join",
  "m2d",
  /* The meters event's stream overlay (2026-12-17), in development: meters/[event]/page.tsx. */
  "meters",
  "moderation",
  "partners",
  "plan",
  "pm5",
  "post",
  "posters",
  "preview",
  "r",
  /* A race to follow (2026-12-14), in development: race/[code]/page.tsx. */
  "race",
  "race-admin",
  "raceday",
  /* Race day 2 (2026-12-09), in development: raceday2/page.tsx. */
  "raceday2",
  "raffles",
  "records",
  "settings",
  "shareables",
  "shirt",
  "shirts",
  "shop-admin",
  "sign-in",
  "signups",
  "stats",
]);

/* Where Rowtember lives (owner, 2026-10-01: "no more hosting will get
 * done on mikianmusser.com for Rowtember"). Mail links, the old host's
 * redirects and anything that must print an absolute address use this. */
export const ROWTEMBER_ORIGIN = "https://www.rowtember.com";

/* A path that is a Rowtember page: /row100k and under it, or one of the
 * segments above. */
export function isRowtemberPath(pathname: string): boolean {
  if (pathname === "/row100k" || pathname.startsWith("/row100k/")) return true;
  return ROW_SEGMENTS.has(pathname.split("/")[1] ?? "");
}
