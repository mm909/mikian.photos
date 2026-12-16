import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

/* THE END OF A ROW, A FEW WAYS (owner, 2026-12-16: "The log / discard / keep rowing confirmation
 * menu needs another pass. The UI doesn't look very good. And ... the UI for when the row is done as
 * well is also a little ugly ... You can pick a new one and then give me maybe a couple different
 * options"). Two pickers under Settings › Developer › End of a row (ROW Dev's alone), kept on the
 * phone: the END page (EndRow.tsx EndPage) and the ← BACK sheet (EndSheet). Look 1 of each is the
 * pick, and the one everybody else sees. */
export type EndLook = 1 | 2 | 3;
export const END_LOOKS: { n: EndLook; name: string; sub: string }[] = [
  { n: 1, name: "Plain", sub: "Meters and time big in the middle; Log under the thumb, Discard under it" },
  { n: 2, name: "Ticket", sub: "Meters and time on a black TELEMETRY card; Discard and Log side by side" },
  { n: 3, name: "Board", sub: "Meters and time as two lines of the monitor; Log, then Discard" },
];
export const SHEET_LOOKS: { n: EndLook; name: string; sub: string }[] = [
  { n: 1, name: "Sheet", sub: "Slides up from the foot: the meters, Log, Discard, Keep rowing" },
  { n: 2, name: "Card", sub: "A card in the middle: Discard and Log side by side, Keep rowing under" },
  { n: 3, name: "Black", sub: "A black TELEMETRY panel slides up over the monitor" },
];

const store = (key: string) => {
  let v: EndLook = 1;
  let loaded = false;
  const subs = new Set<(x: EndLook) => void>();
  const load = async () => {
    if (loaded) return v;
    loaded = true;
    try {
      const raw = await AsyncStorage.getItem(key);
      if (raw === "1" || raw === "2" || raw === "3") v = Number(raw) as EndLook;
    } catch {
      /* the first */
    }
    subs.forEach((f) => f(v));
    return v;
  };
  const set = (x: EndLook) => {
    v = x;
    loaded = true;
    subs.forEach((f) => f(x));
    void AsyncStorage.setItem(key, String(x)).catch(() => null);
  };
  const use = (): EndLook => {
    const [s, setS] = useState<EndLook>(v);
    useEffect(() => {
      let on = true;
      void load().then((x) => on && setS(x));
      const f = (x: EndLook) => on && setS(x);
      subs.add(f);
      return () => {
        on = false;
        subs.delete(f);
      };
    }, []);
    return s;
  };
  return { set, use };
};

const endPage = store("dev/endLook/1");
const endSheet = store("dev/endSheetLook/1");
export const setEndLook = endPage.set;
export const setSheetLook = endSheet.set;
/* `dev`: the picked look in ROW Dev; anybody else gets look 1. */
export function useEndLook(dev: boolean): EndLook {
  const v = endPage.use();
  return dev ? v : 1;
}
export function useSheetLook(dev: boolean): EndLook {
  const v = endSheet.use();
  return dev ? v : 1;
}

/* Development in a browser: the screenshots switch the looks from outside. */
if (typeof __DEV__ !== "undefined" && __DEV__ && typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__endLook = (n: EndLook) => setEndLook(n);
  (window as unknown as Record<string, unknown>).__sheetLook = (n: EndLook) => setSheetLook(n);
}
