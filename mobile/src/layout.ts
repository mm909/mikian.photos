import { Dimensions, Platform, useWindowDimensions, type ViewStyle } from "react-native";

/* THE IPAD (owner, 2026-11-29: "We could also look for iPad support ... make
 * sure it just looks good ... it needs to be iPad friendly too, because ...
 * someone could put their iPad there [on the rower], especially if they like
 * the game"). One place for how wide the app's column is and how much bigger
 * the monitor reads on a big screen, so every screen asks the same thing.
 *
 * A phone is under 600 points on its short side (the biggest iPhone is 440
 * wide); an iPad is 744 and up (the mini), 1024 on a 13-inch. Nothing here
 * changes what a phone draws: every rule below is the phone's own number
 * until the screen is tablet-sized. */

/* The column the app was drawn in before the iPad: still what a sheet, a
 * card or a phone-shaped piece keeps to. */
export const PHONE_W = 560;
/* THE APP'S COLUMN ON A BIG SCREEN: the feed, the profile, settings and the
 * forms, centred, the paper either side (Instagram's iPad feed is about as
 * wide). A wider line of type is harder to read, and a photo wider than
 * this is taller than the screen on its side. */
export const MAX_W = 680;
/* A sheet or a short choice on a big screen: a card in the middle, not a
 * slab across the foot. */
export const SHEET_W = 520;

/* A screen this wide on its short side is a tablet's (a phone's is not). */
export const TABLET_MIN = 600;

/* Whether this device is a tablet, as it opens: an iPad says so itself; on
 * Android (and the web) the screen's short side does. The screen, not the
 * window: an iPad app in a narrow Split View is still on an iPad. */
export const TABLET: boolean = (() => {
  if (Platform.OS === "ios") return !!(Platform as { isPad?: boolean }).isPad;
  const s = Dimensions.get("screen");
  return Math.min(s.width, s.height) >= TABLET_MIN;
})();

/* The column for a window this wide. */
export function colW(winW: number): number {
  return Math.min(winW, MAX_W);
}

/* Whether the window is a big screen's, for the layout: wide enough to be
 * worth a centred column, a card for a sheet, more columns in a grid. A
 * phone on its side (under 600 tall) is not. */
export function isWide(w: number, h: number): boolean {
  return Math.min(w, h) >= TABLET_MIN && w >= 700;
}

/* The window, as the layout reads it. */
export function useLayout(): { width: number; height: number; wide: boolean; col: number } {
  const win = useWindowDimensions();
  return { width: win.width, height: win.height, wide: isWide(win.width, win.height), col: colW(win.width) };
}

export function useWide(): boolean {
  return useLayout().wide;
}

/* HOW MUCH BIGGER THE MONITOR READS (owner's standing rule for monitor
 * pages: they are read from three to six feet). A phone is 1. A tablet's
 * figures grow with its short side, an iPad mini about 1.7 times a phone's
 * and a 13-inch held to 1.9, so a split fills the bigger glass without the
 * pages being laid out anew. */
export function monitorScale(w: number, h: number): number {
  const s = Math.min(w, h);
  if (s < TABLET_MIN) return 1;
  return Math.max(1, Math.min(1.9, s / 430));
}

/* The crawler's HUD: the same idea, held a little lower, as the world
 * behind it is already drawn at the screen's own whole-number scale. */
export function hudScale(w: number, h: number): number {
  const s = Math.min(w, h);
  if (s < TABLET_MIN) return 1;
  return Math.max(1, Math.min(1.7, s / 440));
}

/* Columns for a grid of squares in a column this wide: three on a phone, as
 * Instagram's, and a fourth and fifth as the column widens, so a square
 * stays about a phone's third of the screen and the grid gains columns
 * rather than stretching. */
export function gridCols(w: number, min = 3): number {
  if (w >= 1000) return Math.max(min, 5);
  if (w >= 640) return Math.max(min, 4);
  return min;
}

/* A SHEET ON A BIG SCREEN. On a phone: up from the foot, the screen's width
 * (to PHONE_W), its top corners round. On a tablet: a card in the middle of
 * the screen, every corner round, SHEET_W wide. `frame` is the view that
 * holds it; `card` is laid over the sheet's own style; `rise` is how far it
 * comes up from as it opens (a card rises a little, a sheet from the foot). */
export function sheetLook(wide: boolean, width = SHEET_W): { frame: ViewStyle; card: ViewStyle; rise: number } {
  if (!wide) return { frame: { flex: 1, justifyContent: "flex-end" }, card: {}, rise: 420 };
  return {
    frame: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24 },
    card: { maxWidth: width, borderRadius: 18, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, overflow: "hidden" },
    rise: 40,
  };
}
