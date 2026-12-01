import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { SHIP_MAX, nextShip, type Tier } from "./bugjuice";

/* BUG JUICE'S HANGAR: the juice banked and the ship it bought (BUG-JUICE.md section 3: "Juice
 * upgrades the ship ... One run is one row; the upgrades carry over to your next row"). Kept on
 * the phone, as the boat's coins and the locker are (boat.ts, locker.ts). A row's haul goes in when
 * the row ends (`bank`); the ship is upgraded between rows, never while rowing. */

export type Hangar = { juice: number; ship: Tier; rows: number; best: number; total: number };

const KEY = "arcade/bugjuice/1";
let cache: Hangar | null = null;
const subs = new Set<(h: Hangar) => void>();
const blank = (): Hangar => ({ juice: 0, ship: 1, rows: 0, best: 0, total: 0 });

export async function loadHangar(): Promise<Hangar> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : null;
    const n = (x: unknown) => (Number.isFinite(Number(x)) && Number(x) > 0 ? Math.floor(Number(x)) : 0);
    cache = v ? { juice: n(v.juice), ship: Math.min(SHIP_MAX, Math.max(1, n(v.ship))) as Tier, rows: n(v.rows), best: n(v.best), total: n(v.total) } : blank();
  } catch {
    cache = blank();
  }
  return cache;
}

let chain: Promise<unknown> = Promise.resolve();
function change(f: (h: Hangar) => Hangar): Promise<Hangar> {
  const job = async () => {
    const next = f(await loadHangar());
    cache = next;
    subs.forEach((s) => s(next));
    await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => null);
    return next;
  };
  const p = chain.then(job, job);
  chain = p.catch(() => null);
  return p;
}

/* A row's haul, banked once, as the row ends. */
export const bank = (haul: number) =>
  change((h) => {
    const n = Math.max(0, Math.round(haul));
    return { ...h, juice: h.juice + n, rows: h.rows + 1, best: Math.max(h.best, n), total: h.total + n };
  });

/* The next ship, if the juice is there. */
export const upgradeShip = () =>
  change((h) => {
    const nx = nextShip(h.ship);
    if (!nx || h.juice < nx.cost) return h;
    return { ...h, juice: h.juice - nx.cost, ship: nx.tier };
  });

/* The owner's reset, for the playtest: back to a tier-1 ship and no juice. */
export const resetHangar = () => change(() => blank());

export function useHangar(): Hangar {
  const [h, setH] = useState<Hangar>(cache ?? blank());
  useEffect(() => {
    let on = true;
    loadHangar().then((v) => on && setH(v));
    const f = (v: Hangar) => on && setH(v);
    subs.add(f);
    return () => {
      on = false;
      subs.delete(f);
    };
  }, []);
  return h;
}
