import { useEffect, useState } from "react";

/* A PM5 IS ON AND THE WORKOUT IS BEING PICKED (RowScreen.tsx says so): the log screen is still the log
   screen, under the app's own head and bar (App.tsx); the monitor takes the glass when the row starts. */
let v = false;
const subs = new Set<(x: boolean) => void>();
export function setSettingUp(x: boolean): void {
  if (x === v) return;
  v = x;
  subs.forEach((f) => f(x));
}
export function useSettingUp(): boolean {
  const [s, setS] = useState(v);
  useEffect(() => {
    subs.add(setS);
    setS(v);
    return () => {
      subs.delete(setS);
    };
  }, []);
  return s;
}

/* THE PM5'S BADGE in the app's head (App.tsx), pressed: the log screen slides up its sheet (Disconnect). */
let badge: (() => void) | null = null;
export const pressPm5Badge = (): void => badge?.();
export function onPm5Badge(f: () => void): () => void {
  badge = f;
  return () => {
    if (badge === f) badge = null;
  };
}
