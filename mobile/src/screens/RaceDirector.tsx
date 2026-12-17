import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from "react-native";
import { SITE, api, type Person } from "../api";
import { copyLink, shareLink } from "../files";
import { F } from "../theme";
import { useLoad } from "../ui";
import { loadHeat, useRoom } from "../erg/roomErgs";
import { raceWords, type RaceWorkout } from "../erg/raceWorkout";
import { OpenSheet, type LobbyList } from "./Lobbies";
import { RoomErgs } from "./RoomErgs";

/* THE RACE DIRECTOR'S, AND THE SHARE (owner, 2026-12-14). Drawn on the race screen (RaceLive.tsx,
 * one marked line: RaceBar) and from the races list (Lobbies.tsx). White on black, as races are.
 *
 *   SHARE       for anyone in or watching (owner: "really one share option, which is give your
 *               friend this link that they can follow along the race with"): the follow link,
 *               www.rowtember.com/race/CODE, by the phone's share sheet.
 *   ERGS        the director's config sheet (owner: "assign them to rowers before, and then we're
 *               able to just like load up that like config sheet ... change who's on which rower on
 *               race day, because like what if someone doesn't show up, or what if people want to
 *               sit next to each other"): heat by heat, erg 1 to 10, who is on it; SWAP trades two
 *               ergs; LOAD HEAT puts the heat on the water (same code, link and TV board) and its
 *               rowers on this phone's ergs (erg/roomErgs.ts). Assigned is credited (lobbies.ts
 *               creditIn); the rower can say "This wasn't me".
 *   SETTINGS    the director's menu (owner: "definitely in the settings menu for sure for the race
 *               director, and all the race directors can have this"): the TV board's link and the
 *               stream overlay's, each to copy or open, and the follow link.
 *   EARLIER     each heat that has rowed, its board (owner: "can see past heats' results"). */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", room: "#2b9ad6", warn: "#ff8a80", red: "#ff3b30" };
const kmono = (size: number, color = K.gray, track = 0.14) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
const PATH = "/api/row100k/app/lobbies";
export const ERGS = 10;
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

/* What the race's live read carries for this file (api/row100k/app/lobbies/live). */
export type RaceExtra = { code?: string; heat?: number; heats?: number; seated?: { erg: number; /* On an erg on someone's phone (12-16c): whose. */ by?: string } | null; follow?: string; director?: boolean; screen?: { tv: string; overlay: string } };
type Seat = { erg: number; rowerNumber: number; name: string; me: boolean; meters: number | null; seconds: number | null };
type Heat = { n: number; meters: number; startsAt: number | null; seats: Seat[] };
type One = { lobby: { id: string; title: string; meters: number; heat: number; joined: { name: string; numStr: string; me: boolean }[]; mine: string | null; code?: string }; heats: Heat[]; follow: string; screen?: { tv: string; overlay: string } };

export const followUrl = (path: string) => `${SITE}${path}`;
export async function shareRace(title: string, follow: string): Promise<void> {
  /* The link alone (owner, 2026-12-11: "let's not have the text. Let's just have the link"). */
  void title;
  await shareLink("", followUrl(follow)).catch(() => null);
}

/* ---- the race's settings, its director's ---------------------------------- */

/* THE RACE'S OWN SETTINGS (owner, 2026-12-16: "The managing of who's on what rower and connecting the 10
 * rowers ... should be on a separate screen from what I'm looking at ... I want to see exactly what the
 * users are seeing"; "When I get there, I go into the settings menu and connect erg 1, erg 2, erg 3, and
 * assign: I'm on erg 1, this person erg 2, this person erg 3. These 2 people are joining us remotely. The
 * race starts at that set time"). Reached from SETTINGS in the race room's head.
 *
 * 12-16c (owner, 2026-12-16, of Fig 105-110):
 *   CHANGE              the time (any minute) and the name, before the gun; the director's.
 *   ADD ERGS OR ROWERS  "ONE menu 'Add ergs or rowers'", open to every rower in the race, not only the
 *                       director or an admin ("Any user may add ergs to their phone for a race"): the ergs
 *                       on this phone, a rower on each (RoomErgs.tsx RaceErgs). Remote rowers join with
 *                       the code (the share); no separate ADD ROWERS.
 *   LINKS               "TV link, stream overlay link, follow link: no URLs shown, just buttons": each a
 *                       COPY (and OPEN for the two screens).
 *   CANCEL THE RACE     "CANCEL THE RACE: red". Two taps; the director's. No HEATS (12-16b). */
type Race = LobbyList["open"][number];
export function RaceSettings({ race, onChanged, onCancelled, onClose }: { race: { id: string; title: string; startsAt: number; meters: number; private: boolean; code?: string; state: string; director?: boolean; follow?: string; screen?: { tv: string; overlay: string }; /* The race's piece (12-16c). */ workout?: RaceWorkout | null }; onChanged: () => void; onCancelled: () => void; onClose: () => void }) {
  const [open, setOpen] = useState<null | "change" | "ergs">(null);
  const [sure, setSure] = useState(false);
  const [said, setSaid] = useState("");
  const [copied, setCopied] = useState("");
  const room = useRoom();
  const before = Date.now() < race.startsAt;
  const director = race.director !== false;
  /* N ergs · M free, this phone's, for this race. */
  const mine = room.race?.id === race.id ? room.slots.filter((x) => x.state !== "empty") : [];
  const free = mine.filter((x) => !x.racer).length;
  const row = (label: string, sub: string, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 64, paddingVertical: 12, borderBottomWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.black, fontSize: 18, color: K.ink, textTransform: "uppercase" }}>{label}</Text>
        {sub ? <Text style={[kmono(10, K.gray, 0.08), { marginTop: 3 }]}>{sub}</Text> : null}
      </View>
      <Text style={{ fontFamily: F.black, fontSize: 20, color: K.gray }}>›</Text>
    </Pressable>
  );
  /* A LINK IS A BUTTON (owner, 2026-12-16: "no URLs shown, just buttons"). */
  const link = (label: string, path: string | undefined, openIt: boolean) =>
    path ? (
      <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 60, borderBottomWidth: 1, borderColor: K.line }}>
        <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 17, color: K.ink }}>{label}</Text>
        <Chip label={copied === label ? "Copied" : "Copy"} fill onPress={() => void copyLink(`${SITE}${path}`).then(() => (setCopied(label), setTimeout(() => setCopied(""), 2000)))} />
        {openIt ? <Chip label="Open" onPress={() => void Linking.openURL(`${SITE}${path}`).catch(() => null)} /> : null}
      </View>
    ) : null;
  const cancel = async () => {
    if (!sure) {
      setSure(true);
      setTimeout(() => setSure(false), 4000);
      return;
    }
    try {
      await api(PATH, { body: { action: "cancel", id: race.id } });
      onCancelled();
    } catch (e) {
      setSaid(e instanceof Error ? e.message : "Not cancelled.");
    }
  };
  const when = new Date(race.startsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to the race" onPress={onClose} hitSlop={10} style={{ height: 44, justifyContent: "center", paddingHorizontal: 8 }}>
            <Text style={kmono(12, K.ink, 0.16)}>← Race</Text>
          </Pressable>
          <Text style={kmono(11, K.gray, 0.16)}>Settings</Text>
          <View style={{ width: 70 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 60 }}>
          <Text numberOfLines={2} style={{ fontFamily: F.black, fontSize: 30, lineHeight: 34, color: K.ink, textTransform: "uppercase" }}>{race.title}</Text>
          <Text style={[kmono(10, K.gray, 0.12), { marginTop: 4, marginBottom: 14 }]}>{[raceWords(race), when, race.private ? "Private" : "Public", race.code ? `Code ${race.code}` : ""].filter(Boolean).join(" · ")}</Text>
          <View style={{ borderTopWidth: 1, borderColor: K.line }}>
            {director && before ? row("Change", "The time and the name", () => setOpen("change")) : null}
            {race.state !== "done" ? row("Add ergs or rowers", mine.length ? `${mine.length} erg${mine.length === 1 ? "" : "s"} · ${free} free` : "The ergs on this phone", () => setOpen("ergs")) : null}
          </View>
          <Text style={[kmono(10, K.gray, 0.14), { marginTop: 26, marginBottom: 4 }]}>Links</Text>
          <View style={{ borderTopWidth: 1, borderColor: K.line }}>
            {link("Follow link", race.follow, false)}
            {link("TV wall", race.screen?.tv, true)}
            {link("Stream overlay", race.screen?.overlay, true)}
          </View>
          {director && race.state !== "done" ? (
            <Pressable accessibilityRole="button" onPress={() => void cancel()} style={({ pressed }) => ({ marginTop: 30, height: 54, borderRadius: 14, borderWidth: 2, borderColor: K.red, backgroundColor: sure ? K.red : "transparent", alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
              <Text style={{ fontFamily: F.black, fontSize: 16, color: sure ? "#FFFFFF" : K.red, textTransform: "uppercase" }}>{sure ? "Sure? Cancel it" : "Cancel the race"}</Text>
            </Pressable>
          ) : null}
          {said ? <Text style={[kmono(10, K.warn, 0.08), { marginTop: 10 }]}>{said}</Text> : null}
        </ScrollView>
      </SafeAreaView>
      {open === "change" ? (
        <OpenSheet
          move={{ id: race.id, title: race.title, startsAt: race.startsAt, meters: race.meters, private: race.private } as Race}
          onClose={() => setOpen(null)}
          onOpen={async (b) => {
            try {
              const r = await api<Record<string, unknown>>(PATH, { body: { action: "edit", id: race.id, startsAt: b.startsAt, title: b.title } });
              onChanged();
              return r;
            } catch (e) {
              setSaid(e instanceof Error ? e.message : "Not saved.");
              return null;
            }
          }}
        />
      ) : null}
      {open === "ergs" ? <RoomErgs race={{ id: race.id, title: race.title, meters: race.meters, startsAt: race.startsAt, code: race.code, follow: race.follow, director, workout: race.workout }} title={race.title} onClose={() => (setOpen(null), onChanged())} /> : null}
    </Modal>
  );
}

/* ---- the bar on the race screen ---------------------------------------- */

export function RaceBar({ lobby, snap }: { lobby: { id: string; title: string }; snap: RaceExtra | null }) {
  const [open, setOpen] = useState<null | "ergs" | "next" | "settings" | "earlier">(null);
  if (!snap) return null;
  const heat = snap.heat ?? 1;
  const heats = snap.heats ?? 1;
  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10, alignItems: "center" }}>
        {snap.follow ? <Chip label="Share" fill onPress={() => void shareRace(lobby.title, snap.follow!)} /> : null}
        {snap.director ? <Chip label="Ergs" onPress={() => setOpen("ergs")} /> : null}
        {/* The links (TV, overlay, follow) for the director, and for an admin on any race: the made-up
            races too (owner, 2026-12-15: "go to settings and then click the TV link"). */}
        {snap.director || snap.screen ? <Chip label="Settings" onPress={() => setOpen("settings")} /> : null}
        {/* THE NEXT HEAT (owner: "when we reset it to 5K, we kind of go back to who's in the lobby"). */}
        {snap.director && heats > heat ? <Chip label={`Heat ${heat + 1} ›`} onPress={() => setOpen("next")} /> : null}
        {heats > 1 || heat > 1 ? <Chip label={`Heat ${heat}${heats > heat ? ` of ${heats}` : ""}`} onPress={() => setOpen(heat > 1 ? "earlier" : snap.director ? "ergs" : null)} /> : null}
        {snap.seated ? <Text style={kmono(10, K.room, 0.12)}>{`You're on erg ${snap.seated.erg}`}</Text> : null}
      </View>
      {open === "ergs" || open === "next" ? <HeatSheet lobbyId={lobby.id} first={open === "next" ? heat + 1 : undefined} onClose={() => setOpen(null)} /> : null}
      {open === "settings" ? <DirectorSettings lobbyId={lobby.id} onClose={() => setOpen(null)} /> : null}
      {open === "earlier" ? <EarlierHeats lobbyId={lobby.id} upTo={heat} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/* ---- the config sheet --------------------------------------------------- */

export function HeatSheet({ lobbyId, first, onClose }: { lobbyId: string; /* The heat shown first; the one on the water if none. */ first?: number; onClose: () => void }) {
  const key = `${PATH}?id=${lobbyId}`;
  const { data, reload } = useLoad(() => api<One>(`${PATH}?id=${encodeURIComponent(lobbyId)}`), [lobbyId], key);
  const cur = data?.lobby.heat ?? 1;
  const [shown, setShown] = useState<number | null>(first ?? null);
  const [extra, setExtra] = useState(0);
  const [picking, setPicking] = useState<number | null>(null);
  const [swap, setSwap] = useState<number | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const total = Math.max(data?.heats.length ?? 1, cur) + extra;
  const n = Math.min(shown ?? cur, total);
  const heat: Heat = data?.heats.find((h) => h.n === n) ?? { n, meters: data?.lobby.meters ?? 5000, startsAt: null, seats: [] };
  const seatOf = (erg: number) => heat.seats.find((s) => s.erg === erg) ?? null;

  const save = async (seats: { erg: number; rowerNumber: number }[]) => {
    setSaid("");
    try {
      const r = await api<{ refused: string[] }>(PATH, { body: { action: "seats", id: lobbyId, heat: n, seats } });
      if (r.refused.length) setSaid(`${r.refused.join(", ")} can't be added`);
      await reload();
    } catch (e) {
      setSaid(e instanceof Error ? e.message : "Not saved.");
    }
  };
  const asList = () => heat.seats.map((s) => ({ erg: s.erg, rowerNumber: s.rowerNumber }));
  const put = (erg: number, rowerNumber: number | null) => void save([...asList().filter((s) => s.erg !== erg && s.rowerNumber !== rowerNumber), ...(rowerNumber === null ? [] : [{ erg, rowerNumber }])]);
  const tap = (erg: number) => {
    if (!swapping) return setPicking(erg);
    if (swap === null) return setSwap(erg);
    const a = seatOf(swap);
    const b = seatOf(erg);
    const rest = asList().filter((s) => s.erg !== swap && s.erg !== erg);
    setSwap(null);
    setSwapping(false);
    void save([...rest, ...(a ? [{ erg, rowerNumber: a.rowerNumber }] : []), ...(b ? [{ erg: swap, rowerNumber: b.rowerNumber }] : [])]);
  };
  /* LOAD: the heat on the water, three minutes to its gun, and its rowers on this phone's ergs. */
  const load = async (inS: number) => {
    setBusy(true);
    setSaid("");
    try {
      if (n !== cur) await api(PATH, { body: { action: "heat", id: lobbyId, n, inS } });
      else await api(PATH, { body: { action: "gun", id: lobbyId, inS } });
      loadHeat({ id: lobbyId, title: data?.lobby.title ?? "" }, heat.seats.map((s) => ({ erg: s.erg, rowerNumber: s.rowerNumber, name: s.name })));
      setSaid(`Heat ${n} · gun in ${inS >= 60 ? `${Math.round(inS / 60)} min` : `${inS} s`}`);
      await reload();
    } catch (e) {
      setSaid(e instanceof Error ? e.message : "Not loaded.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontFamily: F.black, fontSize: 26, color: K.ink, textTransform: "uppercase" }}>Ergs</Text>
            <Chip label="Done" onPress={onClose} />
          </View>
          {!data ? <ActivityIndicator color={K.ink} style={{ marginTop: 30 }} /> : null}
          {/* The heats, the one on the water marked. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 14 }} contentContainerStyle={{ gap: 6, alignItems: "center" }}>
            {Array.from({ length: total }, (_, i) => i + 1).map((h) => (
              <Pressable key={h} onPress={() => (setShown(h), setSwap(null))} style={{ height: 34, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: h === n ? K.ink : K.line, backgroundColor: h === n ? K.ink : "transparent" }}>
                <Text style={kmono(10, h === n ? K.bg : K.ink, 0.1)}>{`Heat ${h}${h === cur ? " · on" : ""}`}</Text>
              </Pressable>
            ))}
            <Pressable onPress={() => (setExtra(extra + 1), setShown(total + 1))} style={{ height: 34, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: K.line }}>
              <Text style={kmono(10, K.ink, 0.1)}>+</Text>
            </Pressable>
          </ScrollView>

          <View style={{ marginTop: 14, borderTopWidth: 1, borderColor: K.line }}>
            {Array.from({ length: ERGS }, (_, i) => i + 1).map((erg) => {
              const s = seatOf(erg);
              const marked = swap === erg;
              return (
                <Pressable key={erg} onPress={() => tap(erg)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 48, borderBottomWidth: 1, borderColor: K.line, backgroundColor: marked ? "#111a22" : pressed ? "#161616" : "transparent" })}>
                  <Text style={{ fontFamily: F.black, fontSize: 18, color: K.ink, width: 36 }}>{erg}</Text>
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: s ? K.ink : K.dim }}>{s ? s.name : "—"}</Text>
                  {s?.seconds != null ? <Text style={kmono(11, K.ink, 0.04)}>{whole(s.seconds)}</Text> : <Text style={kmono(11, K.dim, 0.04)}>›</Text>}
                </Pressable>
              );
            })}
          </View>
          {said ? <Text style={[kmono(10, said.includes("can't") || said.startsWith("Not") ? K.warn : K.gray, 0.08), { marginTop: 10 }]}>{said}</Text> : null}

          <View style={{ flexDirection: "row", gap: 6, marginTop: 14, flexWrap: "wrap" }}>
            <Chip label={swapping ? (swap === null ? "Tap the first erg" : "Tap the second") : "Swap"} fill={swapping} onPress={() => (setSwapping(!swapping), setSwap(null))} />
          </View>
          {n === cur ? (
            <View style={{ flexDirection: "row", gap: 6, marginTop: 10 }}>
              <Big label="Gun in 30 s" disabled={busy} onPress={() => void load(30)} />
              <Big label="Gun in 2 min" ghost disabled={busy} onPress={() => void load(120)} />
            </View>
          ) : (
            <View style={{ flexDirection: "row" }}>
              <Big label={n > cur ? `Load heat ${n}` : `Row heat ${n} again`} disabled={busy} onPress={() => void load(180)} />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
      {picking !== null && data ? (
        <PickRower
          title={`Erg ${picking}`}
          race={data.lobby.joined.filter((j) => j.numStr).map((j) => ({ rowerNumber: Number(j.numStr), name: j.name }))}
          taken={new Set(heat.seats.map((s) => s.rowerNumber))}
          has={!!seatOf(picking)}
          onPick={(num) => {
            const e = picking;
            setPicking(null);
            put(e, num);
          }}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </Modal>
  );
}

/* Who goes on an erg: the race's rowers first, then anyone on ROW by name or number. */
function PickRower({ title, race, taken, has, onPick, onClose }: { title: string; race: { rowerNumber: number; name: string }[]; taken: Set<number>; has: boolean; onPick: (num: number | null) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Person[]>([]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (!q.trim()) return setFound([]);
      api<{ people: Person[] }>(`/api/row100k/app/people?q=${encodeURIComponent(q.trim())}`)
        .then((r) => setFound(r.people.slice(0, 20)))
        .catch(() => null);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  const list = q.trim() ? found.map((p) => ({ rowerNumber: p.rowerNumber, name: p.name })) : race;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} />
      <View style={{ maxHeight: "75%", backgroundColor: "#0b0b0b", borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: K.line, padding: 20, paddingBottom: 40 }}>
        <Text style={{ fontFamily: F.black, fontSize: 20, color: K.ink, textTransform: "uppercase" }}>{title}</Text>
        <TextInput value={q} onChangeText={setQ} placeholder="Name or rower number" placeholderTextColor={K.gray} autoCorrect={false} autoComplete="off" style={{ marginTop: 10, height: 44, borderRadius: 10, borderWidth: 1, borderColor: K.line, paddingHorizontal: 12, fontFamily: F.sans, fontSize: 16, color: K.ink }} />
        <ScrollView style={{ marginTop: 6 }} keyboardShouldPersistTaps="handled">
          {has ? (
            <Pressable onPress={() => onPick(null)} style={{ paddingVertical: 14, borderBottomWidth: 1, borderColor: K.line }}>
              <Text style={{ fontFamily: F.bold, fontSize: 16, color: K.gray }}>Nobody</Text>
            </Pressable>
          ) : null}
          {list
            .filter((p) => !taken.has(p.rowerNumber))
            .map((p) => (
              <Pressable key={p.rowerNumber} onPress={() => onPick(p.rowerNumber)} style={({ pressed }) => ({ paddingVertical: 14, borderBottomWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ fontFamily: F.bold, fontSize: 16, color: K.ink }}>{p.name}</Text>
              </Pressable>
            ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

/* ---- the director's settings -------------------------------------------- */

export function DirectorSettings({ lobbyId, onClose }: { lobbyId: string; onClose: () => void }) {
  const { data } = useLoad(() => api<One>(`${PATH}?id=${encodeURIComponent(lobbyId)}`), [lobbyId], `${PATH}?id=${lobbyId}`);
  const [copied, setCopied] = useState("");
  const link = (label: string, path: string | undefined) =>
    path ? (
      <View key={label} style={{ paddingVertical: 14, borderBottomWidth: 1, borderColor: K.line }}>
        {/* A button, no address shown (owner, 2026-12-16, 12-16c). */}
        <Text style={{ fontFamily: F.bold, fontSize: 16, color: K.ink }}>{label}</Text>
        <View style={{ flexDirection: "row", gap: 6, marginTop: 10 }}>
          <Chip label={copied === label ? "Copied" : "Copy"} fill onPress={() => void copyLink(`${SITE}${path}`).then(() => (setCopied(label), setTimeout(() => setCopied(""), 2000)))} />
          <Chip label="Open" onPress={() => void Linking.openURL(`${SITE}${path}`).catch(() => null)} />
        </View>
      </View>
    ) : null;
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontFamily: F.black, fontSize: 26, color: K.ink, textTransform: "uppercase" }}>Race settings</Text>
            <Chip label="Done" onPress={onClose} />
          </View>
          {data ? <Text style={[kmono(11, K.ink, 0.2), { marginTop: 6 }]}>{`${data.lobby.title} · code ${data.lobby.code ?? ""}`}</Text> : <ActivityIndicator color={K.ink} style={{ marginTop: 30 }} />}
          <View style={{ marginTop: 14, borderTopWidth: 1, borderColor: K.line }}>
            {link("TV link", data?.screen?.tv)}
            {link("Stream overlay link", data?.screen?.overlay)}
            {link("Follow link", data?.follow)}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

/* ---- the heats that have rowed ------------------------------------------ */

type Boat = { k: string; name: string; room: boolean; m: number; t: number; ended: boolean };
export function EarlierHeats({ lobbyId, upTo, onClose }: { lobbyId: string; upTo: number; onClose: () => void }) {
  const [n, setN] = useState(Math.max(1, upTo - 1));
  const { data } = useLoad(() => api<{ boats: Boat[]; meters: number }>(`${PATH}/live?id=${encodeURIComponent(lobbyId)}&heat=${n}`), [lobbyId, n], `${PATH}/live?id=${lobbyId}&heat=${n}`);
  const boats = [...(data?.boats ?? [])].sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.m - a.m));
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontFamily: F.black, fontSize: 26, color: K.ink, textTransform: "uppercase" }}>Heats</Text>
            <Chip label="Done" onPress={onClose} />
          </View>
          <View style={{ flexDirection: "row", gap: 6, marginTop: 14, flexWrap: "wrap" }}>
            {Array.from({ length: Math.max(1, upTo - 1) }, (_, i) => i + 1).map((h) => (
              <Chip key={h} label={`Heat ${h}`} fill={h === n} onPress={() => setN(h)} />
            ))}
          </View>
          <View style={{ marginTop: 14, borderTopWidth: 1, borderColor: K.line }}>
            {!data ? <ActivityIndicator color={K.ink} style={{ marginTop: 20 }} /> : null}
            {data && !boats.length ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, paddingVertical: 16 }}>Nobody rowed it.</Text> : null}
            {boats.map((b, i) => (
              <View key={b.k} style={{ flexDirection: "row", alignItems: "center", minHeight: 46, borderBottomWidth: 1, borderColor: K.line }}>
                <Text style={[kmono(11), { width: 30 }]}>{i + 1}</Text>
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: K.ink }}>{b.name}</Text>
                {b.room ? <Text style={[kmono(8.5, K.room), { marginRight: 8 }]}>Room</Text> : null}
                <Text style={kmono(12, K.ink, 0.04)}>{b.ended ? whole(b.t) : `${Math.round(b.m).toLocaleString("en-US")} m`}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Chip({ label, onPress, fill }: { label: string; onPress: () => void; fill?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 34, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1, borderColor: K.ink, backgroundColor: fill ? K.ink : "transparent", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Text style={kmono(10, fill ? K.bg : K.ink, 0.1)}>{label}</Text>
    </Pressable>
  );
}
function Big({ label, onPress, ghost, disabled }: { label: string; onPress: () => void; ghost?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => ({ flex: 1, marginTop: 10, height: 52, borderRadius: 12, borderWidth: 1, borderColor: K.ink, backgroundColor: ghost ? "transparent" : K.ink, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.4 : pressed ? 0.8 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 16, color: ghost ? K.ink : K.bg, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
}
