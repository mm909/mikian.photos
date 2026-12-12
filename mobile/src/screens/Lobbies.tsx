import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, SafeAreaView, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { api, type Person } from "../api";
import { C, F } from "../theme";
import { useLoad } from "../ui";
import { RaceLive } from "./RaceLive";

/* LOBBIES, ON THE MIDDLE TAB (owner, 2026-12-12: "I open a lobby, make it public, and say, like,
 * 6:15 is when I'm gonna start it ... people can then on their screen ... see that a row is
 * starting at 6:15 in like 10 minutes ... join it ... I want to be able to invite a specific rower
 * ... an invite comes, that's not a bad place for it to live [the events page] ... I should be able
 * to delete the event, and ... change the time ... make the lobby private ... not allowing invites";
 * and his history: "let me go find my row team's practice from Wednesday ... and look at how we all
 * did"). The site keeps them (api/row100k/app/lobbies, row100k/lobbies.ts). IN DEVELOPMENT: the
 * owner's alone, reached from the tab's menu (Board.tsx MonthSheet).
 *
 *   OPEN A LOBBY   a name, when (in 10, 20, 30 or 60 minutes, nudged five minutes either way), the
 *                  distance, public or private.
 *   INVITES        lobbies someone asked you to: JOIN or NO THANKS. They go when the row starts or
 *                  the lobby is cancelled.
 *   YOURS          lobbies you host or joined: RACE (the race screen); the host moves it, invites,
 *                  cancels.
 *   OPEN NOW       public lobbies anyone can join.
 *   PAST           the ones you rowed, each with everyone's result.
 *   Invites off, at the foot. */

type LobbyOut = {
  id: string;
  title: string;
  startsAt: number;
  meters: number;
  private: boolean;
  host: { name: string; numStr: string };
  mine: "host" | "joined" | "invited" | null;
  joined: { name: string; numStr: string; me: boolean }[];
  invited: number;
  state: "waiting" | "live" | "done";
  results?: { name: string; numStr: string; meters: number | null; seconds: number | null; me: boolean }[];
};
type List = { ok: boolean; open: LobbyOut[]; invites: LobbyOut[]; mine: LobbyOut[]; history: LobbyOut[]; invitesOff: boolean };
const PATH = "/api/row100k/app/lobbies";

const mono = (size: number, color = C.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const day = (ms: number) => new Date(ms).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
const until = (ms: number) => {
  const m = Math.round((ms - Date.now()) / 60_000);
  if (m <= 0) return "now";
  if (m < 60) return `in ${m} min`;
  return `in ${Math.floor(m / 60)} h ${m % 60} min`;
};
const dist = (m: number) => (m % 1000 === 0 ? `${m / 1000}K` : `${m} m`);
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

export function LobbiesScreen() {
  const { data, reload } = useLoad(() => api<List>(PATH), [], PATH);
  const [making, setMaking] = useState(false);
  const [race, setRace] = useState<LobbyOut | null>(null);
  const [inviteTo, setInviteTo] = useState<LobbyOut | null>(null);
  const [past, setPast] = useState<string | null>(null);
  const [bad, setBad] = useState("");
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => {
      tick((n) => n + 1);
      void reload();
    }, 30_000);
    return () => clearInterval(t);
  }, [reload]);
  const act = async (body: Record<string, unknown>) => {
    setBad("");
    try {
      await api(PATH, { body });
      await reload();
    } catch (e) {
      setBad(e instanceof Error ? e.message : "That didn't work.");
    }
  };
  if (!data) return <ActivityIndicator color={C.ink} style={{ marginTop: 40 }} />;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.paper }} contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
      {race ? (
        <RaceLive
          lobby={{ id: race.id, title: race.title }}
          onClose={() => {
            setRace(null);
            void reload();
          }}
        />
      ) : null}
      {inviteTo ? <InviteSheet lobby={inviteTo} onClose={() => setInviteTo(null)} onSent={() => void reload()} /> : null}
      {past ? <PastSheet id={past} onClose={() => setPast(null)} /> : null}

      <Text style={mono(11)}>Row together</Text>
      <Text style={{ fontFamily: F.black, fontSize: 40, color: C.ink, textTransform: "uppercase", marginTop: 6 }}>Lobbies</Text>
      {making ? (
        <OpenForm
          onCancel={() => setMaking(false)}
          onOpen={async (b) => {
            await act({ action: "open", ...b });
            setMaking(false);
          }}
        />
      ) : (
        <Big label="Open a lobby" onPress={() => setMaking(true)} />
      )}
      {bad ? <Text style={[mono(11, C.accent), { marginTop: 10 }]}>{bad}</Text> : null}

      {data.invites.length ? <Head t="Invites" /> : null}
      {data.invites.map((l) => (
        <Card key={l.id} l={l}>
          <Row>
            <Small label="Join" fill onPress={() => void act({ action: "join", id: l.id })} />
            <Small label="No thanks" onPress={() => void act({ action: "decline", id: l.id })} />
          </Row>
        </Card>
      ))}

      {data.mine.length ? <Head t="Yours" /> : null}
      {data.mine.map((l) => (
        <Card key={l.id} l={l}>
          <Row>
            <Small label={l.state === "live" ? "Race · live" : "Race"} fill onPress={() => setRace(l)} />
            <Small label="Invite" onPress={() => setInviteTo(l)} />
            {l.mine === "host" && l.state === "waiting" ? (
              <>
                <Small label="−5 min" onPress={() => void act({ action: "edit", id: l.id, startsAt: l.startsAt - 5 * 60_000 })} />
                <Small label="+5 min" onPress={() => void act({ action: "edit", id: l.id, startsAt: l.startsAt + 5 * 60_000 })} />
              </>
            ) : null}
          </Row>
          {l.mine === "host" ? <TwoTap label="Cancel the lobby" onSure={() => void act({ action: "cancel", id: l.id })} /> : l.state === "waiting" ? <TwoTap label="Leave" onSure={() => void act({ action: "leave", id: l.id })} /> : null}
        </Card>
      ))}

      <Head t="Open now" />
      {data.open.length ? (
        data.open.map((l) => (
          <Card key={l.id} l={l}>
            <Row>
              <Small label="Join" fill onPress={() => void act({ action: "join", id: l.id })} />
              <Small label="Watch" onPress={() => setRace(l)} />
            </Row>
          </Card>
        ))
      ) : (
        <Text style={{ fontFamily: F.sans, fontSize: 15, color: C.gray }}>No open lobbies right now. Open one.</Text>
      )}

      {data.history.length ? <Head t="Past" /> : null}
      {data.history.map((l) => (
        <Pressable key={l.id} onPress={() => setPast(l.id)} style={({ pressed }) => ({ paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontFamily: F.bold, fontSize: 16, color: C.ink }}>{l.title}</Text>
          <Text style={[mono(10), { marginTop: 3 }]}>{`${day(l.startsAt)} · ${clock(l.startsAt)} · ${dist(l.meters)} · ${l.joined.length} rowed ›`}</Text>
        </Pressable>
      ))}

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 30, paddingTop: 16, borderTopWidth: 1, borderColor: C.line }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>Lobby invites</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 13, color: C.gray }}>Off: nobody can invite you. You can still join open ones.</Text>
        </View>
        <Switch value={!data.invitesOff} onValueChange={(v) => void act({ action: "invitesOff", on: !v })} />
      </View>
    </ScrollView>
  );
}

function Card({ l, children }: { l: LobbyOut; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.pale }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.black, fontSize: 18, color: C.ink, textTransform: "uppercase" }}>{l.title}</Text>
        <Text style={mono(10, l.state === "live" ? C.accent : C.gray)}>{l.state === "live" ? "Live" : until(l.startsAt)}</Text>
      </View>
      <Text style={[mono(10), { marginTop: 4 }]}>{`${clock(l.startsAt)} · ${dist(l.meters)} · ${l.private ? "Private" : "Public"} · host ${l.host.name}`}</Text>
      <Text style={{ fontFamily: F.sans, fontSize: 14, color: C.ink, marginTop: 8 }} numberOfLines={2}>
        {l.joined.length ? `${l.joined.length} in: ${l.joined.map((j) => (j.me ? "you" : j.name)).join(", ")}` : "Nobody yet."}
        {l.invited ? ` · ${l.invited} invited` : ""}
      </Text>
      {children}
    </View>
  );
}

function OpenForm({ onOpen, onCancel }: { onOpen: (b: { title: string; startsAt: number; meters: number; private: boolean }) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState("");
  const [inMin, setInMin] = useState(20);
  const [meters, setMeters] = useState(5000);
  const [priv, setPriv] = useState(false);
  const [busy, setBusy] = useState(false);
  /* On the minute, so "6:15" reads as 6:15. */
  const at = Math.ceil((Date.now() + inMin * 60_000) / 60_000) * 60_000;
  return (
    <View style={{ marginTop: 14, padding: 14, borderRadius: 14, borderWidth: 2, borderColor: C.ink, gap: 10 }}>
      <TextInput value={title} onChangeText={(t) => setTitle(t.slice(0, 40))} placeholder={`${clock(at)} row`} placeholderTextColor={C.gray} autoComplete="off" style={{ height: 46, borderRadius: 10, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, fontFamily: F.bold, fontSize: 16, color: C.ink }} />
      <Text style={mono(10)}>{`Starts ${clock(at)} · ${until(at)}`}</Text>
      <Row>
        {[10, 20, 30, 60].map((m) => (
          <Small key={m} label={`${m} min`} fill={inMin === m} onPress={() => setInMin(m)} />
        ))}
      </Row>
      <Row>
        <Small label="−5" onPress={() => setInMin(Math.max(2, inMin - 5))} />
        <Small label="+5" onPress={() => setInMin(inMin + 5)} />
        <Small label="+1 h" onPress={() => setInMin(inMin + 60)} />
      </Row>
      <Row>
        {[2000, 5000, 10000].map((m) => (
          <Small key={m} label={dist(m)} fill={meters === m} onPress={() => setMeters(m)} />
        ))}
      </Row>
      <Row>
        <Small label="Public" fill={!priv} onPress={() => setPriv(false)} />
        <Small label="Private" fill={priv} onPress={() => setPriv(true)} />
      </Row>
      <Row>
        <Small
          label={busy ? "Opening" : "Open it"}
          fill
          onPress={async () => {
            setBusy(true);
            await onOpen({ title: title.trim() || `${clock(at)} row`, startsAt: at, meters, private: priv });
            setBusy(false);
          }}
        />
        <Small label="Not now" onPress={onCancel} />
      </Row>
    </View>
  );
}

function InviteSheet({ lobby, onClose, onSent }: { lobby: LobbyOut; onClose: () => void; onSent: () => void }) {
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<Person[]>([]);
  const [sent, setSent] = useState<number[]>([]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (!q.trim()) return setPeople([]);
      api<{ people: Person[] }>(`/api/row100k/app/people?q=${encodeURIComponent(q.trim())}`)
        .then((r) => setPeople(r.people.filter((p) => !p.me).slice(0, 20)))
        .catch(() => null);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
        <View style={{ padding: 20, gap: 10, flex: 1 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, textTransform: "uppercase" }}>{`Invite to ${lobby.title}`}</Text>
            <Small label="Done" onPress={onClose} />
          </View>
          <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Name or rower number" placeholderTextColor={C.gray} autoComplete="off" autoCorrect={false} style={{ height: 46, borderRadius: 10, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, fontFamily: F.sans, fontSize: 16, color: C.ink }} />
          <ScrollView keyboardShouldPersistTaps="handled">
            {people.map((p) => {
              const did = sent.includes(p.rowerNumber);
              return (
                <View key={p.rowerNumber} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
                  <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: C.ink }}>{p.name}</Text>
                  <Small
                    label={did ? "Invited" : "Invite"}
                    fill={!did}
                    onPress={async () => {
                      if (did) return;
                      try {
                        await api(PATH, { body: { action: "invite", id: lobby.id, rowerNumbers: [p.rowerNumber] } });
                        setSent([...sent, p.rowerNumber]);
                        onSent();
                      } catch {
                        /* the button stays INVITE */
                      }
                    }}
                  />
                </View>
              );
            })}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

/* A PAST LOBBY: everyone's result, fastest first (owner: "look at how we all did"). */
function PastSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { data } = useLoad(() => api<{ lobby: LobbyOut }>(`${PATH}?id=${encodeURIComponent(id)}`), [id], `${PATH}?id=${id}`);
  const l = data?.lobby;
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={mono(10)}>{l ? `${day(l.startsAt)} · ${clock(l.startsAt)} · ${dist(l.meters)}` : ""}</Text>
            <Small label="Done" onPress={onClose} />
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 30, color: C.ink, textTransform: "uppercase", marginTop: 6 }}>{l?.title ?? ""}</Text>
          {!l ? <ActivityIndicator color={C.ink} style={{ marginTop: 30 }} /> : null}
          {(l?.results ?? []).map((r, i) => (
            <View key={`${r.numStr}-${i}`} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line, backgroundColor: r.me ? C.pale : "transparent" }}>
              <Text style={[mono(12), { width: 30 }]}>{i + 1}</Text>
              <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: C.ink }}>{r.me ? "You" : r.name}</Text>
              <Text style={{ fontFamily: F.black, fontSize: 16, color: C.ink, fontVariant: ["tabular-nums"] }}>{r.seconds !== null ? whole(r.seconds) : r.meters ? `${r.meters} m` : "—"}</Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Head({ t }: { t: string }) {
  return <Text style={[mono(11), { marginTop: 26, marginBottom: 2 }]}>{t}</Text>;
}
function Row({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>{children}</View>;
}
function Big({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ marginTop: 14, height: 52, borderRadius: 12, backgroundColor: C.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 17, color: C.paper, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
}
function Small({ label, onPress, fill }: { label: string; onPress: () => void; fill?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 36, paddingHorizontal: 14, borderRadius: 9, borderWidth: 1, borderColor: C.ink, backgroundColor: fill ? C.ink : "transparent", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Text style={mono(11, fill ? C.paper : C.ink)}>{label}</Text>
    </Pressable>
  );
}
function TwoTap({ label, onSure }: { label: string; onSure: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  return (
    <Pressable onPress={() => (sure ? onSure() : setSure(true))} hitSlop={8} style={{ marginTop: 10, alignSelf: "flex-start" }}>
      <Text style={[mono(10, sure ? C.accent : C.gray), { textDecorationLine: "underline" }]}>{sure ? "Sure? Tap again" : label}</Text>
    </Pressable>
  );
}
