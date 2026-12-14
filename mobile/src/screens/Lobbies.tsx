import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Share, Pressable, SafeAreaView, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { api, type Person } from "../api";
import { C, F } from "../theme";
import { useLoad } from "../ui";
import { RaceLive } from "./RaceLive";

/* LOBBIES, UNDER THE PLUS (owner, 2026-12-12: "I open a lobby, make it public, and say, like, 6:15
 * is when I'm gonna start it ... people can then on their screen ... see that a row is starting at
 * 6:15 ... join it ... invite a specific rower ... change the time ... make the lobby private";
 * then, the same day: "this lobby really needs to be in ... when I click this plus button ... the
 * first page we're just connecting to the rower ... then there probably is a button for ... row
 * together ... that can open up this lobby menu ... I want users to be able to see that there's
 * lobbies before they connect to a rower ... if we click to a lobby, we still have to connect").
 * Opened from the connect page and the connected page (RowScreen.tsx); the site keeps them
 * (api/row100k/app/lobbies, row100k/lobbies.ts). IN DEVELOPMENT: the owner's alone.
 *
 *   LOOKING IS FREE, ROWING NEEDS THE ERG  every lobby shows without a monitor; JOIN and RACE ask
 *                  for the erg first (CONNECT closes this and starts looking).
 *   OPEN A LOBBY   a sheet: the time it starts (typed, five minutes from now to begin with), the
 *                  distance, a name ("5K at 6:05 PM" unless one is typed), public or private, and a
 *                  private one's password.
 *   INVITES · YOURS · OPEN NOW · PAST, and invites off at the foot. */

type LobbyOut = {
  id: string;
  title: string;
  startsAt: number;
  meters: number;
  private: boolean;
  locked?: boolean;
  host: { name: string; numStr: string };
  mine: "host" | "joined" | "invited" | null;
  code?: string;
  addedBy?: string | null;
  joined: { name: string; numStr: string; me: boolean }[];
  invited: number;
  state: "waiting" | "live" | "done";
  results?: { name: string; numStr: string; meters: number | null; seconds: number | null; me: boolean }[];
};
type List = { ok: boolean; open: LobbyOut[]; invites: LobbyOut[]; mine: LobbyOut[]; history: LobbyOut[]; invitesOff: boolean };
export const LOBBIES_PATH = "/api/row100k/app/lobbies";
const PATH = LOBBIES_PATH;
export type LobbyList = List;

/* RACES ARE WHITE ON BLACK (owner, 2026-12-13: "for races, we want that white on black appeal"). */
const D = { paper: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", line: "#262626", pale: "#0d0d0d", accent: C.accent };
const mono = (size: number, color = D.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
export const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const day = (ms: number) => new Date(ms).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
const until = (ms: number) => {
  const m = Math.round((ms - Date.now()) / 60_000);
  if (m <= 0) return "now";
  if (m < 60) return `in ${m} min`;
  return `in ${Math.floor(m / 60)} h ${m % 60} min`;
};
export const dist = (m: number) => (m % 1000 === 0 ? `${m / 1000}K` : `${m} m`);
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};
const METERS = [1000, 2000, 5000, 6000, 10000];

/* A TYPED START TIME: "615", "6:15", "18:30", "6:15p". No AM or PM said: whichever 6:15 comes next.
   The day is today, or tomorrow once today's has gone. */
export function timeOf(text: string, now = Date.now()): number | null {
  const s = text.trim().toLowerCase();
  const m = /^(\d{1,2}):?(\d{2})?\s*(a|am|p|pm)?$/.exec(s.replace(/\s+/g, " "));
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h > 23 || min > 59) return null;
  const half = m[3]?.[0];
  const hours: number[] = half ? (h > 12 || h === 0 ? [] : [half === "p" ? (h % 12) + 12 : h % 12]) : h > 12 || h === 0 ? [h] : [h % 12, (h % 12) + 12];
  let best: number | null = null;
  for (const hh of hours) {
    for (const plus of [0, 1]) {
      const d = new Date(now);
      d.setDate(d.getDate() + plus);
      d.setHours(hh, min, 0, 0);
      const at = d.getTime();
      if (at >= now - 60_000 && (best === null || at < best)) best = at;
    }
  }
  return best;
}
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
const dayWord = (at: number) => (sameDay(at, Date.now()) ? "Today" : sameDay(at, Date.now() + 86_400_000) ? "Tomorrow" : day(at));

export function LobbiesScreen({ connected, onConnect, onClose }: { /* A monitor is connected: JOIN and RACE go. */ connected: boolean; /* CONNECT, from the ask: closes this and looks for the erg. */ onConnect: () => void; onClose: () => void }) {
  const { data, reload } = useLoad(() => api<List>(PATH), [], PATH);
  const [making, setMaking] = useState(false);
  const [moving, setMoving] = useState<LobbyOut | null>(null);
  const [race, setRace] = useState<LobbyOut | null>(null);
  const [inviteTo, setInviteTo] = useState<LobbyOut | null>(null);
  const [past, setPast] = useState<string | null>(null);
  const [needErg, setNeedErg] = useState(false);
  const [bad, setBad] = useState("");
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => {
      tick((n) => n + 1);
      void reload();
    }, 30_000);
    return () => clearInterval(t);
  }, [reload]);
  const act = async (body: Record<string, unknown>): Promise<boolean> => {
    setBad("");
    try {
      await api(PATH, { body });
      await reload();
      return true;
    } catch (e) {
      setBad(e instanceof Error ? e.message : "That didn't work.");
      return false;
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: D.paper }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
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
        {making ? <OpenSheet onClose={() => setMaking(false)} onOpen={(b) => act({ action: "open", ...b })} /> : null}
        {moving ? <OpenSheet move={moving} onClose={() => setMoving(null)} onOpen={(b) => act({ action: "edit", id: moving.id, startsAt: b.startsAt, title: b.title })} /> : null}

        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={mono(11)}>Row together</Text>
          <Small label="Done" onPress={onClose} />
        </View>
        <Text style={{ fontFamily: F.black, fontSize: 40, color: D.ink, textTransform: "uppercase", marginTop: 4 }}>Races</Text>
        <Big label="Start a race" onPress={() => setMaking(true)} />
        <CodeJoin onJoin={async (code) => act({ action: "code", code })} />

        {needErg && !connected ? (
          <View style={{ marginTop: 14, padding: 14, borderRadius: 14, backgroundColor: D.ink }}>
            <Text style={{ fontFamily: F.bold, fontSize: 16, color: D.paper }}>Connect your erg to race.</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              <Pressable accessibilityRole="button" onPress={onConnect} style={({ pressed }) => ({ height: 36, paddingHorizontal: 14, borderRadius: 9, backgroundColor: D.paper, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
                <Text style={mono(11, D.ink)}>Connect</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => setNeedErg(false)} style={{ height: 36, paddingHorizontal: 8, justifyContent: "center" }}>
                <Text style={mono(11, D.pale)}>Not now</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        {bad ? <Text style={[mono(11, D.accent), { marginTop: 10 }]}>{bad}</Text> : null}
        {!data ? <ActivityIndicator color={D.ink} style={{ marginTop: 30 }} /> : null}

        {data?.invites.length ? <Head t="Invites" /> : null}
        {data?.invites.map((l) => (
          <Card key={l.id} l={l}>
            <Row>
              <Small label="Opt in" fill onPress={() => void act({ action: "join", id: l.id })} />
              <Small label="Spectate" onPress={() => setRace(l)} />
              <Small label="No thanks" onPress={() => void act({ action: "decline", id: l.id })} />
            </Row>
          </Card>
        ))}

        {data?.mine.length ? <Head t="Yours" /> : null}
        {data?.mine.map((l) => (
          <Card key={l.id} l={l}>
            {l.addedBy ? <Text style={[mono(10, D.gray), { marginTop: 6 }]}>{`${l.addedBy} put you in this race`}</Text> : null}
            <Row>
              {/* OPTED IN: the erg next, then the race (owner, 2026-12-13: "I like the opt in and
                  connect my erg and watch only ... instead of watch only ... spectate"). */}
              {connected ? <Small label={l.state === "live" ? "Race · live" : "Race"} fill onPress={() => setRace(l)} /> : <Small label="Connect my erg" fill onPress={onConnect} />}
              {connected ? null : <Small label="Spectate" onPress={() => setRace(l)} />}
              {l.mine === "host" ? <Small label="Add rowers" onPress={() => setInviteTo(l)} /> : null}
              <Small label="Share" onPress={() => void shareRace(l)} />
              {l.mine === "host" && l.state === "waiting" ? <Small label="Change" onPress={() => setMoving(l)} /> : null}
            </Row>
            {l.mine === "host" ? <TwoTap label="Cancel the race" onSure={() => void act({ action: "cancel", id: l.id })} /> : l.addedBy ? <TwoTap label="This wasn't me" onSure={() => void act({ action: "notme", id: l.id })} /> : l.state === "waiting" ? <TwoTap label="Leave" onSure={() => void act({ action: "leave", id: l.id })} /> : null}
          </Card>
        ))}

        {data ? <Head t="Open now" /> : null}
        {data && !data.open.length ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: D.gray }}>No races open right now. Start one.</Text> : null}
        {data?.open.map((l) => (
          <Card key={l.id} l={l}>
            {l.locked ? (
              <LockedJoin onJoin={(password) => act({ action: "join", id: l.id, password })} onWatch={() => setRace(l)} />
            ) : (
              <Row>
                <Small label="Opt in" fill onPress={() => void act({ action: "join", id: l.id })} />
                <Small label="Spectate" onPress={() => setRace(l)} />
              </Row>
            )}
          </Card>
        ))}

        {data?.history.length ? <Head t="Past" /> : null}
        {data?.history.map((l) => (
          <Pressable key={l.id} onPress={() => setPast(l.id)} style={({ pressed }) => ({ paddingVertical: 12, borderBottomWidth: 1, borderColor: D.line, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.bold, fontSize: 16, color: D.ink }}>{l.title}</Text>
            <Text style={[mono(10), { marginTop: 3 }]}>{`${day(l.startsAt)} · ${clock(l.startsAt)} · ${dist(l.meters)} · ${l.joined.length} rowed ›`}</Text>
          </Pressable>
        ))}

        {data ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 30, paddingTop: 16, borderTopWidth: 1, borderColor: D.line }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 15, color: D.ink }}>Others can add me to races</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 13, color: D.gray }}>Off: nobody can add or invite you.</Text>
            </View>
            <Switch value={!data.invitesOff} onValueChange={(v) => void act({ action: "invitesOff", on: !v })} />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

/* SHARE: the race and its code, for a text (owner, 2026-12-13: "share a link ... to send to someone
   to join the lobby if they don't have that code"). The code is the way in from the app. */
async function shareRace(l: LobbyOut): Promise<void> {
  const when = `${sameDay(l.startsAt, Date.now()) ? "" : `${dayWord(l.startsAt)} `}${clock(l.startsAt)}`;
  await Share.share({ message: `${l.title}, ${dist(l.meters)} at ${when}. Race me on ROW: code ${l.code ?? ""}. Get ROW at rowtember.com` }).catch(() => null);
}

/* HAVE A CODE: the four figures, then in. */
function CodeJoin({ onJoin }: { onJoin: (code: string) => Promise<boolean> }) {
  const [code, setCode] = useState("");
  return (
    <View style={{ flexDirection: "row", gap: 8, marginTop: 10, alignItems: "center" }}>
      <TextInput value={code} onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))} placeholder="Have a code?" placeholderTextColor={D.gray} keyboardType="number-pad" style={{ flex: 1, height: 44, borderRadius: 10, borderWidth: 1, borderColor: D.line, paddingHorizontal: 12, fontFamily: F.bold, fontSize: 17, color: D.ink, letterSpacing: 2 }} />
      <Small label="Join" fill onPress={() => void (code ? onJoin(code).then((ok) => ok && setCode("")) : null)} />
    </View>
  );
}

function Card({ l, children }: { l: LobbyOut; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: D.line, backgroundColor: D.pale }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.black, fontSize: 18, color: D.ink, textTransform: "uppercase" }}>{l.title}</Text>
        <Text style={mono(10, l.state === "live" ? D.accent : D.gray)}>{l.state === "live" ? "Live" : until(l.startsAt)}</Text>
      </View>
      <Text style={[mono(10), { marginTop: 4 }]}>{`${sameDay(l.startsAt, Date.now()) ? "" : `${dayWord(l.startsAt)} · `}${clock(l.startsAt)} · ${dist(l.meters)} · ${l.private ? "Invite only" : "Anyone"}${l.code && l.mine ? ` · code ${l.code}` : ""} · director ${l.host.name}`}</Text>
      <Text style={{ fontFamily: F.sans, fontSize: 14, color: D.ink, marginTop: 8 }} numberOfLines={2}>
        {l.joined.length ? `${l.joined.length} in: ${l.joined.map((j) => (j.me ? "you" : j.name)).join(", ")}` : "Nobody yet."}
        {l.invited ? ` · ${l.invited} invited` : ""}
      </Text>
      {children}
    </View>
  );
}

/* A lobby with a password: the password, then JOIN. */
function LockedJoin({ onJoin, onWatch }: { onJoin: (password: string) => Promise<boolean>; onWatch: () => void }) {
  const [pw, setPw] = useState("");
  return (
    <View style={{ flexDirection: "row", gap: 8, marginTop: 10, alignItems: "center" }}>
      <TextInput value={pw} onChangeText={(v) => setPw(v.slice(0, 40))} placeholder="Password" placeholderTextColor={D.gray} autoCapitalize="none" autoCorrect={false} autoComplete="off" style={{ flex: 1, height: 36, borderRadius: 9, borderWidth: 1, borderColor: D.line, backgroundColor: D.paper, paddingHorizontal: 10, fontFamily: F.sans, fontSize: 15, color: D.ink }} />
      <Small label="Join" fill onPress={() => void (pw.trim() ? onJoin(pw.trim()) : null)} />
      <Small label="Spectate" onPress={onWatch} />
    </View>
  );
}

/* OPEN A LOBBY, or move one (owner, 2026-12-12: "I don't like all these buttons here ... we need
   like a way to input the time ... what time we want to start it at, and we default that to be like
   5 minutes from now ... the title should be ... 5K at this time ... if we do private, we should
   have maybe a spot for a password"). Five minutes ahead until the field learns how far ahead
   rowers really open them. */
function OpenSheet({ move, onOpen, onClose }: { /* Moving this one: its time and name only. */ move?: LobbyOut; onOpen: (b: { title: string; startsAt: number; meters: number; private: boolean; password?: string }) => Promise<boolean>; onClose: () => void }) {
  const first = move ? move.startsAt : Math.ceil((Date.now() + 5 * 60_000) / 60_000) * 60_000;
  const [when, setWhen] = useState(clock(first));
  const [title, setTitle] = useState(move ? move.title : "");
  const [meters, setMeters] = useState(move?.meters ?? 5000);
  const [priv, setPriv] = useState(move?.private ?? false);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const at = timeOf(when.replace(/ /g, " "));
  const auto = at ? `${dist(meters)} at ${clock(at)}` : `${dist(meters)} row`;
  const input = { height: 50, borderRadius: 12, borderWidth: 1, borderColor: D.line, paddingHorizontal: 14, fontFamily: F.bold, fontSize: 18, color: D.ink } as const;
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: D.paper }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontFamily: F.black, fontSize: 26, color: D.ink, textTransform: "uppercase" }}>{move ? "Change the race" : "Start a race"}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={mono(11, D.ink)}>Cancel</Text>
            </Pressable>
          </View>

          <Text style={[mono(10), { marginTop: 22, marginBottom: 6 }]}>Starts at</Text>
          <TextInput value={when} onChangeText={(v) => setWhen(v.slice(0, 10))} selectTextOnFocus keyboardType="numbers-and-punctuation" autoCorrect={false} autoComplete="off" style={[input, { fontFamily: F.black, fontSize: 30, height: 62 }]} />
          <Text style={[mono(10, at ? D.gray : D.accent), { marginTop: 6 }]}>{at ? `${dayWord(at)} · ${until(at)}` : "Type a time, like 6:15"}</Text>

          {move ? null : (
            <>
              <Text style={[mono(10), { marginTop: 22, marginBottom: 6 }]}>Distance</Text>
              <Seg options={METERS.map((m) => ({ v: m, label: dist(m) }))} value={meters} onPick={setMeters} />
            </>
          )}

          <Text style={[mono(10), { marginTop: 22, marginBottom: 6 }]}>Name</Text>
          <TextInput value={title} onChangeText={(v) => setTitle(v.slice(0, 40))} placeholder={auto} placeholderTextColor={D.gray} autoComplete="off" style={input} />

          {move ? null : (
            <>
              {/* ANYONE OR INVITE ONLY (owner, 2026-12-13: "anyone with code or invited only ...
                  those are basically the same thing"): an invite-only race is joined with its code,
                  or by being added. No passwords. */}
              <Text style={[mono(10), { marginTop: 22, marginBottom: 6 }]}>Who can join</Text>
              <Seg options={[{ v: false, label: "Anyone" }, { v: true, label: "Invite only" }]} value={priv} onPick={setPriv} />
              <Text style={{ fontFamily: F.sans, fontSize: 13, color: D.gray, marginTop: 6 }}>{priv ? "Who you add, and anyone you give the code." : "Listed for everyone on ROW."}</Text>
            </>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={!at || busy}
            onPress={async () => {
              if (!at) return;
              setBusy(true);
              const ok = await onOpen({ title: title.trim() || auto, startsAt: at, meters, private: priv, ...(priv && pw.trim() ? { password: pw.trim() } : {}) });
              setBusy(false);
              if (ok) onClose();
            }}
            style={({ pressed }) => ({ marginTop: 28, height: 56, borderRadius: 14, backgroundColor: D.ink, alignItems: "center", justifyContent: "center", opacity: !at || busy ? 0.4 : pressed ? 0.8 : 1 })}
          >
            <Text style={{ fontFamily: F.black, fontSize: 18, color: D.paper, textTransform: "uppercase" }}>{busy ? "One moment" : move ? "Save" : "Start the race"}</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

/* One row of choices, one picked. */
function Seg<T extends string | number | boolean>({ options, value, onPick }: { options: { v: T; label: string }[]; value: T; onPick: (v: T) => void }) {
  return (
    <View style={{ flexDirection: "row", borderRadius: 12, borderWidth: 1, borderColor: D.ink, overflow: "hidden" }}>
      {options.map((o, i) => (
        <Pressable key={String(o.v)} accessibilityRole="button" accessibilityState={{ selected: o.v === value }} onPress={() => onPick(o.v)} style={{ flex: 1, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: o.v === value ? D.ink : "transparent", borderLeftWidth: i ? 1 : 0, borderColor: D.ink }}>
          <Text style={mono(12, o.v === value ? D.paper : D.ink)}>{o.label}</Text>
        </Pressable>
      ))}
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
      <SafeAreaView style={{ flex: 1, backgroundColor: D.paper }}>
        <View style={{ padding: 20, gap: 10, flex: 1 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontFamily: F.black, fontSize: 22, color: D.ink, textTransform: "uppercase" }}>{`Add to ${lobby.title}`}</Text>
            <Small label="Done" onPress={onClose} />
          </View>
          <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Name or rower number" placeholderTextColor={D.gray} autoComplete="off" autoCorrect={false} style={{ height: 46, borderRadius: 10, borderWidth: 1, borderColor: D.line, paddingHorizontal: 12, fontFamily: F.sans, fontSize: 16, color: D.ink }} />
          <ScrollView keyboardShouldPersistTaps="handled">
            {people.map((p) => {
              const did = sent.includes(p.rowerNumber);
              return (
                <View key={p.rowerNumber} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderColor: D.line }}>
                  <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: D.ink }}>{p.name}</Text>
                  <Small
                    label={did ? "Added" : "Add"}
                    fill={!did}
                    onPress={async () => {
                      if (did) return;
                      try {
                        await api(PATH, { body: { action: lobby.mine === "host" ? "add" : "invite", id: lobby.id, rowerNumbers: [p.rowerNumber] } });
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
      <SafeAreaView style={{ flex: 1, backgroundColor: D.paper }}>
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={mono(10)}>{l ? `${day(l.startsAt)} · ${clock(l.startsAt)} · ${dist(l.meters)}` : ""}</Text>
            <Small label="Done" onPress={onClose} />
          </View>
          <Text style={{ fontFamily: F.black, fontSize: 30, color: D.ink, textTransform: "uppercase", marginTop: 6 }}>{l?.title ?? ""}</Text>
          {!l ? <ActivityIndicator color={D.ink} style={{ marginTop: 30 }} /> : null}
          {(l?.results ?? []).map((r, i) => (
            <View key={`${r.numStr}-${i}`} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderColor: D.line, backgroundColor: r.me ? D.pale : "transparent" }}>
              <Text style={[mono(12), { width: 30 }]}>{i + 1}</Text>
              <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: D.ink }}>{r.me ? "You" : r.name}</Text>
              <Text style={{ fontFamily: F.black, fontSize: 16, color: D.ink, fontVariant: ["tabular-nums"] }}>{r.seconds !== null ? whole(r.seconds) : r.meters ? `${r.meters} m` : "—"}</Text>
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
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ marginTop: 14, height: 52, borderRadius: 12, backgroundColor: D.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 17, color: D.paper, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
}
function Small({ label, onPress, fill }: { label: string; onPress: () => void; fill?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 36, paddingHorizontal: 14, borderRadius: 9, borderWidth: 1, borderColor: D.ink, backgroundColor: fill ? D.ink : "transparent", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
      <Text style={mono(11, fill ? D.paper : D.ink)}>{label}</Text>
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
      <Text style={[mono(10, sure ? D.accent : D.gray), { textDecorationLine: "underline" }]}>{sure ? "Sure? Tap again" : label}</Text>
    </Pressable>
  );
}
