import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AppState, Platform, Pressable, Text } from "react-native";
import { api, peek } from "../api";
import { C, F, isDark } from "../theme";
import { useSession } from "../session";
import { useErgNow, useRaceLive } from "../erg/raceDayLive";
import { LOBBIES_PATH, youIn, type LobbyList } from "../screens/Lobbies";
import { RaceRoom } from "../screens/RaceRoom";

/* THE RACE BAR (owner, 2026-12-16: "a bottom status bar (like the mid-row bar) when opted into a race
 * starting within ~5 min; tap → that race room"; "Race room X ... just lowers the room; keep browsing;
 * the bar brings it back"). Rides on the tab bar where the row in progress does (App.tsx `above`), and
 * gives way to it. Shown for a race this rower is in that starts within five minutes or is on the water.
 *
 *   SEVERAL RACES ("Can opt into many races; can't race two at once (2:00 and 2:30 overlap must be
 *   clear)"): the bar is the soonest; "+1" says there is another, and the room of each says which other
 *   race it overlaps (RaceRoom.tsx `clash`). A phone races the race whose room it is in at the gun: the
 *   other goes on without it, and this rower is not on its board.
 *   THIRTY SECONDS OUT the room comes back up by itself for a race this rower is in, unless another
 *   race's room is open or a row is being rowed: that is where the start and the not-connected warning
 *   are.
 *
 * The bar's room is held here at the app's root (BarRoom), so it stays up through the gun. */

const SOON_MS = 5 * 60_000;
const UP_AT_MS = 30_000;
type Race = LobbyList["mine"][number];

/* This rower is in it: joined, or its director still in (a director may opt out of racing, 12-16). */
export const inRace = (r: Race): boolean => youIn(r);

type Open = { id: string; title: string; meters?: number; startsAt?: number } | null;
let races: Race[] = [];
let open: Open = null;
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
const listen = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
let snapshot: { races: Race[]; open: Open } = { races, open };
const get = () => snapshot;
const put = (r: Race[], o: Open) => {
  races = r;
  open = o;
  snapshot = { races, open };
  tell();
};
let kicker: (() => void) | null = null;
/* A RACE OPENED FROM ANYWHERE (12-17: the + menu, the search grid, the stories): its room comes up over
   whatever is there, and closing it is back to that. */
export const openRaceRoom = (r: { id: string; title: string; meters?: number; startsAt?: number }) => put(races, { id: r.id, title: r.title, meters: r.meters, startsAt: r.startsAt });
/* Read the list again now (a room lowered, opted in or out). */
export const raceBarKick = () => kicker?.();
/* The races this rower is in, soonest first, that start within five minutes or are on the water. */
const soonOf = (rs: Race[], now: number) => rs.filter((r) => inRace(r) && r.state !== "done" && r.startsAt - now <= SOON_MS).sort((a, b) => a.startsAt - b.startsAt);

/* The read and the bar's room, held at the app's root (App.tsx). */
export function BarRoom() {
  const { me } = useSession();
  const live = useRaceLive();
  const erg = useErgNow();
  const s = useSyncExternalStore(listen, get, get);
  const up = useRef<Set<string>>(new Set());
  const [, tick] = useState(0);
  useEffect(() => {
    if (!me.signedIn) return put([], null);
    let alive = true;
    const read = () =>
      void api<LobbyList>(LOBBIES_PATH)
        .then((l) => alive && put([...(l.mine ?? [])], open))
        .catch(() => null);
    const first = peek<LobbyList>(LOBBIES_PATH);
    if (first) put([...(first.mine ?? [])], open);
    read();
    kicker = read;
    /* Every twenty seconds while one is near, else every minute; and as the app comes back. */
    let t: ReturnType<typeof setTimeout> | null = null;
    const loop = () => {
      t = setTimeout(() => {
        if (AppState.currentState === "active") read();
        loop();
      }, soonOf(races, Date.now()).length ? 20_000 : 60_000);
    };
    loop();
    const sub = AppState.addEventListener("change", (a) => (a === "active" ? read() : null));
    return () => {
      alive = false;
      kicker = null;
      if (t) clearTimeout(t);
      sub.remove();
    };
  }, [me.signedIn]);
  /* A second's clock, for the bar's countdown and the thirty seconds. */
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  /* THIRTY SECONDS OUT: the room comes up for a race this rower is in, once. */
  const now = Date.now();
  /* Not connected, a minute out (12-16c): the room's warning starts then, with the time to connect. */
  const upAt = erg?.phase === "live" ? UP_AT_MS : 60_000;
  const next = soonOf(s.races, now).find((r) => r.startsAt - now <= upAt && r.startsAt > now);
  const rowing = !!erg && erg.phase === "live" && erg.live.meters >= 1 && !erg.demo;
  if (next && !s.open && !live.watching && !rowing && !up.current.has(next.id)) {
    up.current.add(next.id);
    setTimeout(() => put(races, { id: next.id, title: next.title, meters: next.meters, startsAt: next.startsAt }), 0);
  }
  return s.open ? (
    <RaceRoom
      lobby={s.open}
      onClose={() => {
        put(races, null);
        raceBarKick();
      }}
    />
  ) : null;
}

const two = (n: number) => String(n).padStart(2, "0");
const toGo = (ms: number) => {
  const v = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(v / 60)}:${two(v % 60)}`;
};

/* The bar itself, on the tab bar (App.tsx `above`). */
export function RaceBar() {
  const s = useSyncExternalStore(listen, get, get);
  const live = useRaceLive();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const now = Date.now();
  const soon = soonOf(s.races, now);
  /* Not while a room is up: it is on the screen already. */
  if (!soon.length || s.open || live.watching) return null;
  /* The next start first (that is the one to get ready for), else the one on the water. */
  const r = soon.find((x) => x.startsAt > now) ?? soon[0];
  const on = r.startsAt <= now;
  const more = soon.length - 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Back to the race room: ${r.title}`}
      onPress={() => put(races, { id: r.id, title: r.title, meters: r.meters, startsAt: r.startsAt })}
      style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, backgroundColor: isDark() ? "rgba(56,56,56,0.94)" : "rgba(21,23,26,0.94)", borderCurve: "continuous", borderRadius: 23, paddingHorizontal: 18, minHeight: 46, marginBottom: 8, opacity: pressed ? 0.8 : 1 }, Platform.OS === "web" ? ({ backdropFilter: "blur(14px)" } as object) : null]}
    >
      <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2, color: "#FFFFFF", fontVariant: ["tabular-nums"], textTransform: "uppercase" }}>
        <Text style={{ color: on ? "#ff3b30" : C.accentLight }}>● </Text>
        {`${on ? "Live" : toGo(r.startsAt - now)} · ${r.title}${more > 0 ? ` · +${more}` : ""}`}
      </Text>
      <Text style={{ fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2, color: "#FFFFFF" }}>RACE →</Text>
    </Pressable>
  );
}
