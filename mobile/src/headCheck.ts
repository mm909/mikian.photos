/* THE CHECK MARK AT THE TOP RIGHT (owner, 2026-12-09, after a tester could not tell whether her
 * edits had saved: "when I go to edit profile and I change it ... there is like a little check
 * box, like a little check mark that appears there [on Instagram] ... whenever we make a change, we
 * hit that little arrow or that check mark appears"). A page that edits (Settings, Account) puts
 * one up here once something has changed; the shell draws it in the bar's right-hand place
 * (App.tsx) and a press saves and goes back. The page still saves itself on the way out, as it
 * has since 2026-11-29, so nothing is lost by leaving with the arrow. */
import { useSyncExternalStore } from "react";

/* `press` saves what is there and says whether it all went. */
export type HeadCheck = { busy: boolean; press: () => Promise<boolean> } | null;

let current: HeadCheck = null;
const subs = new Set<() => void>();

export function setHeadCheck(c: HeadCheck): void {
  current = c;
  subs.forEach((f) => f());
}

export function useHeadCheck(): HeadCheck {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => current,
    () => current,
  );
}
