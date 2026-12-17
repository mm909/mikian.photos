import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { api } from "../api";
import { C, F } from "../theme";
import { useLoad, useScrollDir } from "../ui";
import { dayOf, distOf, hhmm, raceLive, type Race } from "./Events";
import { LOBBIES_PATH, youIn } from "./Lobbies";
import { RaceLive } from "./RaceLive";

/* A RACE, OPENED FROM THE EVENTS TAB (owner, 2026-12-14: "they can click into it and have those
 * options to join it ... there isn't really an option to spectate. You just start by looking at it
 * ... the only action that I need to have is if I'm going to be joining the event"). Opening it is
 * watching: the field before the gun, the water while it is rowed, the times once home, read every
 * two seconds while the race is near. One button: OPT IN, or once in, RACE (the race screen,
 * RaceLive.tsx, where the erg is asked for). White on black, as races are (owner, 2026-12-13). */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", line: "#262626", card: "#0d0d0d" };
const kmono = (size: number, color = K.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
type Boat = { k: string; name: string; room: boolean; m: number; t: number; pace: number; ended: boolean; best?: string | null };
type Snap = { ok: boolean; startsAt: number; now: number; meters: number; boats: Boat[]; me?: string };
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

/* ONE SCREEN FOR A RACE (owner, 2026-12-15: "I don't want to have to click ... this race button. I just
   kind of want to opt in and have this screen be the only screen that we care about"): with `onClose`
   (App.tsx), a race tapped on the events tab opens the race room (RaceRoom.tsx) at once, full screen,
   and closing it closes the race. Without it, the page below, as on 12-14. */
export function EventRace({ id, onScrollDir, onClose }: { id: string; onScrollDir?: (down: boolean) => void; onClose?: () => void }) {
  if (onClose) return <EventRoom id={id} onClose={onClose} />;
  return <EventRacePage id={id} onScrollDir={onScrollDir} />;
}

function EventRoom({ id, onClose }: { id: string; onClose: () => void }) {
  const path = `${LOBBIES_PATH}?id=${encodeURIComponent(id)}`;
  const { data, error } = useLoad(() => api<{ lobby: Race }>(path), [id], path);
  const r = data?.lobby ?? null;
  if (error && !r)
    return (
      <View style={{ flex: 1, backgroundColor: K.bg, padding: 22 }}>
        <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray }}>{error}</Text>
      </View>
    );
  /* THE ROOM AT ONCE (12-16c: "slide in from the RIGHT"): it slides in as the page does, and reads the
     race itself; not a black page with a spinner first. */
  return (
    <View style={{ flex: 1 }}>
      <RaceLive lobby={{ id, title: r?.title ?? "", meters: r?.meters, startsAt: r?.startsAt }} onClose={onClose} />
    </View>
  );
}

function EventRacePage({ id, onScrollDir }: { id: string; onScrollDir?: (down: boolean) => void }) {
  const path = `${LOBBIES_PATH}?id=${encodeURIComponent(id)}`;
  const { data, reload, error } = useLoad(() => api<{ lobby: Race }>(path), [id], path);
  const r = data?.lobby ?? null;
  const [snap, setSnap] = useState<Snap | null>(null);
  const [racing, setRacing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const [, tick] = useState(0);
  const near = !!r && Date.now() >= r.startsAt - 20 * 60_000 && r.state !== "done";
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!near) return;
    let alive = true;
    const read = () =>
      api<Snap>(`/api/row100k/app/lobbies/live?id=${encodeURIComponent(id)}`)
        .then((s) => alive && setSnap(s))
        .catch(() => null);
    void read();
    const t = setInterval(read, 2000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [id, near]);
  const { style: underStyle, ...dir } = useScrollDir(onScrollDir);
  if (!r)
    return (
      <View style={{ flex: 1, backgroundColor: K.bg, padding: 22 }}>
        {error ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray }}>{error}</Text> : <ActivityIndicator color={K.ink} style={{ marginTop: 40 }} />}
      </View>
    );
  const lv = raceLive(r);
  const inn = youIn(r);
  const toGun = (r.startsAt - Date.now()) / 1000;
  const raceS = (Date.now() - r.startsAt) / 1000;
  const meters = snap?.meters ?? r.meters;
  const boats = [...(snap?.boats ?? [])].sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.m - a.m));
  const lead = boats[0];
  const right = (b: Boat) => {
    if (b.ended) return whole(b.t);
    if (b.m <= 0) return b.best ? `5K ${b.best}` : "";
    if (b === lead) return `${Math.round(b.m).toLocaleString("en-US")} m`;
    return `-${Math.round(lead.m - b.m)} m`;
  };
  const best = new Map(boats.map((b) => [b.name, b.best]));
  const join = async () => {
    setBusy(true);
    setBad("");
    try {
      await api(LOBBIES_PATH, { body: { action: "join", id: r.id } });
      await reload();
    } catch (e) {
      setBad(e instanceof Error ? e.message : "That didn't work.");
    }
    setBusy(false);
  };
  const action = r.state === "done" ? null : inn ? { label: lv ? "Race · live" : "Race", go: () => setRacing(true) } : r.locked ? null : { label: "Opt in", go: () => void join() };
  return (
    <View style={{ flex: 1, backgroundColor: K.bg }}>
      {racing ? <RaceLive lobby={{ id: r.id, title: r.title }} onClose={() => setRacing(false)} /> : null}
      <ScrollView {...dir} style={[{ flex: 1, backgroundColor: K.bg }, underStyle]} contentContainerStyle={{ padding: 22, paddingBottom: 200 }}>
        <Text style={kmono(11)}>{`${dayOf(r.startsAt)} · ${hhmm(r.startsAt)} · ${distOf(r.meters)}`}</Text>
        <Text style={{ fontFamily: F.black, fontSize: 44, lineHeight: 48, color: K.ink, textTransform: "uppercase", marginTop: 10 }}>{r.title}</Text>
        <Text style={[kmono(11), { marginTop: 8 }]}>{`Director ${r.host.name}${r.private ? " · invite only" : ""}${r.code && r.mine ? ` · code ${r.code}` : ""}`}</Text>

        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: 26, paddingBottom: 14, borderBottomWidth: 1, borderColor: K.line }}>
          <View>
            <Text style={kmono(10, lv ? C.accent : K.gray)}>{r.state === "done" ? "Rowed" : lv ? "Live · race clock" : "To the gun"}</Text>
            <Text style={{ fontFamily: F.black, fontSize: 56, lineHeight: 60, color: K.ink, fontVariant: ["tabular-nums"], marginTop: 4 }}>{r.state === "done" ? "Done" : lv ? whole(raceS) : toGun > 3600 ? `${Math.floor(toGun / 3600)}h ${Math.floor((toGun % 3600) / 60)}m` : whole(toGun)}</Text>
          </View>
          <Text style={[kmono(11, K.ink), { marginBottom: 8 }]}>{`${r.joined.length} in`}</Text>
        </View>

        {lv && boats.length ? (
          boats.map((b, i) => {
            const me = b.k === snap?.me;
            return (
              <View key={b.k} style={{ minHeight: 52, paddingVertical: 8, borderBottomWidth: 1, borderColor: K.line, backgroundColor: me ? "#111a22" : "transparent" }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text style={[kmono(12, me ? K.ink : K.gray), { width: 28 }]}>{i + 1}</Text>
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: me ? F.black : F.bold, fontSize: 16, color: K.ink, textTransform: me ? "uppercase" : "none" }}>{me ? "You" : b.name}</Text>
                  <Text style={[kmono(12, b.ended ? K.ink : K.gray), { fontVariant: ["tabular-nums"] }]}>{right(b)}</Text>
                </View>
                <View style={{ height: 3, marginLeft: 28, marginTop: 6, backgroundColor: K.line }}>
                  <View style={{ width: `${Math.min(100, (b.m / meters) * 100)}%`, height: 3, backgroundColor: b.room ? "#2b9ad6" : K.ink, opacity: b.ended ? 0.55 : 1 }} />
                </View>
              </View>
            );
          })
        ) : (
          <>
            {r.joined.map((j, i) => (
              <View key={`${j.numStr}-${i}`} style={{ flexDirection: "row", alignItems: "center", height: 48, borderBottomWidth: 1, borderColor: K.line }}>
                <Text style={[kmono(12), { width: 28 }]}>{i + 1}</Text>
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: j.me ? F.black : F.bold, fontSize: 16, color: K.ink, textTransform: j.me ? "uppercase" : "none" }}>{j.me ? "You" : j.name}</Text>
                {best.get(j.name) ? <Text style={kmono(11)}>{`5K ${best.get(j.name)}`}</Text> : null}
              </View>
            ))}
            {!r.joined.length ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, marginTop: 14 }}>Nobody yet.</Text> : null}
          </>
        )}
        {bad ? <Text style={[kmono(11, "#ff8a80"), { marginTop: 12 }]}>{bad}</Text> : null}
      </ScrollView>
      {action ? (
        <View pointerEvents="box-none" style={{ position: "absolute", left: 22, right: 22, bottom: 110 }}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={action.go} style={({ pressed }) => ({ height: 56, borderRadius: 14, backgroundColor: K.ink, alignItems: "center", justifyContent: "center", opacity: busy ? 0.5 : pressed ? 0.85 : 1 })}>
            <Text style={{ fontFamily: F.black, fontSize: 18, color: K.bg, textTransform: "uppercase" }}>{busy ? "One moment" : action.label}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
