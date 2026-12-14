import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Switch, Text, View } from "react-native";
import { api } from "../api";
import { C, F } from "../theme";
import { useLoad } from "../ui";
import { clock } from "./Lobbies";

/* THE DEV APP'S RACE TOOLS, on Settings › Developer in ROW Dev (owner, 2026-12-14). An admin's.
 *
 *   SIMULATIONS  ("I need sample races to be live ... a person just rowing live ... a lobby that
 *                someone's opens ... someone to click on race day as it's going"): three switches,
 *                each turning on a made-up one that shows where a real one would, to an admin alone
 *                (src/app/row100k/devSims.ts): the feed's ROWING NOW, the plus's Races › Open now,
 *                and the race day page's LIVE NOW.
 *   ERGS         ("a list of rowers that we have data from, like how many rowers have we connected
 *                to"): every PM5 by its name, how many rows on it, the meters, when last, who. */

type Sims = { solo: boolean; lobby: { id: string; title: string; startsAt: number } | null; raceday: { wave: number; start: number } | null };
const SIMS = "/api/row100k/app/dev/sims";
const label = (size: number, color = C.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });

export function SimsPage() {
  const { data, reload } = useLoad(() => api<Sims>(SIMS), [], SIMS);
  const [busy, setBusy] = useState("");
  const [bad, setBad] = useState("");
  const flip = async (kind: "solo" | "lobby" | "raceday", on: boolean) => {
    setBusy(kind);
    setBad("");
    try {
      const at = Math.ceil((Date.now() + 4 * 60_000) / 60_000) * 60_000;
      await api(SIMS, { body: { kind, on, title: `5K at ${clock(at)}` } });
      await reload();
    } catch (e) {
      setBad(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy("");
    }
  };
  const row = (kind: "solo" | "lobby" | "raceday", title: string, where: string, on: boolean) => (
    <View key={kind} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.ink }}>{title}</Text>
        <Text style={[label(10), { marginTop: 4 }]}>{where}</Text>
      </View>
      {busy === kind ? <ActivityIndicator color={C.ink} /> : <Switch value={on} onValueChange={(v) => void flip(kind, v)} />}
    </View>
  );
  return (
    <View>
      <Text style={label(11)}>Only you see them</Text>
      {!data ? <ActivityIndicator color={C.ink} style={{ marginTop: 20 }} /> : null}
      {data ? (
        <View style={{ marginTop: 8, borderTopWidth: 1, borderColor: C.line }}>
          {row("solo", "A rower rowing now", "Feed › Rowing now", data.solo)}
          {row("lobby", "A race about to start", data.lobby ? `Row › Races › Open now · gun ${clock(data.lobby.startsAt)}` : "Row › Races › Open now", !!data.lobby)}
          {row("raceday", "Race day 2, mid-race", "Events › Race day › Live now", !!data.raceday)}
        </View>
      ) : null}
      {bad ? <Text style={[label(10, C.accent), { marginTop: 10 }]}>{bad}</Text> : null}
    </View>
  );
}

type Erg = { device: string; rows: number; meters: number; last: number; who: string[]; connects: number };
const ERGS = "/api/row100k/app/dev/ergs";
const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60_000);
  if (m < 60) return `${Math.max(1, m)} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return new Date(ms).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
};

export function ErgsPage() {
  const { data, error } = useLoad(() => api<{ count: number; withRows: number; ergs: Erg[] }>(ERGS), [], ERGS);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  return (
    <View>
      {!data && !error ? <ActivityIndicator color={C.ink} style={{ marginTop: 20 }} /> : null}
      {error ? <Text style={label(10, C.accent)}>{error}</Text> : null}
      {data ? (
        <>
          <Text style={{ fontFamily: F.black, fontSize: 64, lineHeight: 68, color: C.ink, fontVariant: ["tabular-nums"] }}>{data.count}</Text>
          <Text style={label(11)}>{`PM5s · ${data.withRows} with rows`}</Text>
          <View style={{ marginTop: 16, borderTopWidth: 1, borderColor: C.line }}>
            {data.ergs.map((e) => (
              <View key={e.device} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }}>
                <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: C.ink }}>{e.device}</Text>
                  <Text style={label(10)}>{ago(e.last)}</Text>
                </View>
                <Text style={[label(10), { marginTop: 4 }]}>{[`${e.rows} ${e.rows === 1 ? "row" : "rows"}`, e.meters ? `${Math.round(e.meters).toLocaleString("en-US")} m` : "", e.connects ? `${e.connects} connects` : ""].filter(Boolean).join(" · ")}</Text>
                {e.who.length ? <Text numberOfLines={2} style={{ fontFamily: F.sans, fontSize: 14, color: C.ink, marginTop: 4 }}>{e.who.join(", ")}</Text> : null}
              </View>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

/* WHO CAN ADD ME TO RACES, on Settings › Privacy in ROW Dev (owner, 2026-12-14: "You can control who
   can add you to races on the settings page"); kept on the site with the races (lobbies invitesOff). */
export function AddMeSetting() {
  const { data, reload } = useLoad(() => api<{ invitesOff: boolean }>("/api/row100k/app/lobbies"), [], "/api/row100k/app/lobbies");
  if (!data) return null;
  return (
    <Pressable accessibilityRole="switch" style={{ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>Others can add me to races</Text>
        <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray, marginTop: 2 }}>Off: nobody can put you in a race.</Text>
      </View>
      <Switch value={!data.invitesOff} onValueChange={(v) => void api("/api/row100k/app/lobbies", { body: { action: "invitesOff", on: !v } }).then(reload).catch(() => null)} />
    </Pressable>
  );
}
