import { useSyncExternalStore } from "react";

/* TELEMETRY, IN THE APP (owner, 2026-12-01, by voice: "In the app, never out to a website"). Until
 * that day this opened the prototype page the site serves an admin (src/app/api/row100k/app/
 * telemetry-demo) in the phone's browser sheet. Now it opens the game as the app's own screen
 * (arcade/TelemetryScreen.tsx), over everything, free to turn while it is up; TelemetryHost, at the
 * app's root, draws it while it is open. Reached from the Arcade: its row in Settings and its
 * button on the connect page, both the owner's alone. */

let open = false;
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
const sub = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export async function openTelemetry(): Promise<void> {
  if (open) return;
  open = true;
  tell();
}

export function closeTelemetry(): void {
  if (!open) return;
  open = false;
  tell();
}

export const useTelemetryOpen = (): boolean => useSyncExternalStore(sub, () => open, () => open);
