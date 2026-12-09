/* IS THIS NAME TAKEN, AS IT IS TYPED (owner, 2026-12-09: "we need to give some indication as to
 * whether or not the username that they're putting in is taken or not. And then if it's taken
 * and they click opt in, then we shouldn't let them continue"). The site answers
 * (api/row100k/app/name): what the name becomes on the board and whether another rower wears it.
 * Asked a moment after the typing stops. `taken` holds the save back; a check that fails (no
 * network, an older site) holds nothing back, and the join still settles a clash itself. */
import { useEffect, useState } from "react";
import { api } from "./api";

export type NameCheck = { state: "idle" | "checking" | "free" | "taken"; handle: string };

export function useNameCheck(name: string, own: string | null | undefined, off = false): NameCheck {
  const [check, setCheck] = useState<NameCheck>({ state: "idle", handle: "" });
  useEffect(() => {
    const v = name.trim();
    if (off || v.length < 2 || (own && v.toLowerCase() === own.trim().toLowerCase())) {
      setCheck({ state: "idle", handle: "" });
      return;
    }
    let live = true;
    setCheck((c) => ({ state: "checking", handle: c.handle }));
    const t = setTimeout(() => {
      api<{ handle: string; taken: boolean }>(`/api/row100k/app/name?name=${encodeURIComponent(v)}`).then(
        (r) => {
          if (live) setCheck({ state: r.taken ? "taken" : "free", handle: r.handle });
        },
        () => {
          if (live) setCheck({ state: "idle", handle: "" });
        },
      );
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [name, own, off]);
  return check;
}
