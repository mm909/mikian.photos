import { Platform } from "react-native";
import { TABLET } from "./layout";

/* UPRIGHT, EXCEPT THE LIVE ROW (owner, 2026-11-24, of the feed and the
 * profile drawn on their side: "The profile view is trying to be rendered
 * horizontally when it shouldn't be able to be viewed horizontally"). The
 * app is held upright everywhere; the phone may turn only while the
 * monitor's live pages are the screen in front (Monitor in RowScreen.tsx,
 * and `monitor` in App.tsx). The form that follows a row, the feed with a
 * row still going under the ROWING strip, every other page: upright.
 *
 * Since 1.4.0 (expo-screen-orientation is native code, so it came with a
 * build; app.json also starts the app upright before any of this runs). A
 * build without the module, or the web, has nothing to lock and is left as
 * it is. */

type Lock = { lockAsync(o: number): Promise<void>; unlockAsync(): Promise<void>; OrientationLock: { PORTRAIT_UP: number } };
let mod: Lock | null = null;
if (Platform.OS !== "web") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require("expo-screen-orientation") as Lock;
  } catch {
    mod = null;
  }
}

let mounted = 0;
/* Free to turn while something asks for it (the Telemetry demo, 2026-12-01:
 * "I need to see it demoed horizontally as well as vertically"). */
let loose = 0;
/* HELD UPRIGHT while something asks for it, whatever else lets the phone turn (owner, 2026-12-16
 * night, of the END page and ← BACK's sheet drawn on their side: "don't show; force portrait for
 * the back sheet and END"). */
let upright = 0;
let shown = false;
let last: boolean | null = null;
let queued = false;

/* Said once the changes of one moment are in (a scrubbed demo draws its
 * monitor again: off, then on, in the same instant). */
function apply() {
  if (queued) return;
  queued = true;
  setTimeout(() => {
    queued = false;
    /* AN IPAD TURNS EVERYWHERE (2026-11-29, the iPad pass). An iPad app is
     * expected to work whichever way the iPad stands (it sits in a keyboard
     * case on its side, or on the rower either way), and iPadOS only lets an
     * app hold one way up when the app gives up Split View and Slide Over
     * (UIRequiresFullScreen). The rest of the app is a centred column on an
     * iPad (src/layout.ts), which reads the same either way up, so nothing
     * is held: what the phone's lock is for (a profile drawn on its side,
     * 2026-11-24) does not happen on a screen this big. */
    const free = TABLET || (upright === 0 && ((mounted > 0 && shown) || loose > 0));
    if (free === last || !mod) return;
    last = free;
    (free ? mod.unlockAsync() : mod.lockAsync(mod.OrientationLock.PORTRAIT_UP)).catch(() => null);
  }, 0);
}

/* The monitor's live pages are drawn (each one says so while it lives). */
export function monitorMounted(): () => void {
  mounted++;
  apply();
  return () => {
    mounted = Math.max(0, mounted - 1);
    apply();
  };
}

/* The log screen with a row on it is the screen in front (App.tsx). */
export function monitorShown(on: boolean): void {
  shown = on;
  apply();
}


/* The phone is held upright until the returned function is called (a phone only: an iPad turns
 * everywhere, above). */
export function holdUpright(): () => void {
  upright++;
  apply();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    upright = Math.max(0, upright - 1);
    apply();
  };
}

/* The phone may turn until the returned function is called. */
export function turnFree(): () => void {
  loose++;
  apply();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    loose = Math.max(0, loose - 1);
    apply();
  };
}
