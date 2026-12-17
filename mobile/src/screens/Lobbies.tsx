import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "../safe";
import { api, type Person } from "../api";
import { C, F } from "../theme";
import { useLoad } from "../ui";
import { Wheel } from "../pickers";
import { RaceLive } from "./RaceLive";
import { WorkoutPicker } from "./WorkoutPicker";
import { raceShort, raceWorkout, type RaceWorkout } from "../erg/raceWorkout";
import { HeatSheet, shareRace } from "./RaceDirector";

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
 *                  for the erg first (CONNECT closes this and starts looking). A rower the director
 *                  put on an erg is not asked (2026-12-14): their card says ERG N.
 *   START A RACE   a sheet: the time it starts (typed, five minutes from now to begin with), the
 *                  distance (a box filled with 5000, the usual pieces under it), a name ("5K at
 *                  6:05 PM" unless one is typed), public or private; then the race's code and SHARE
 *                  LINK (2026-12-14).
 *   NEXT UP        the race on now or soonest, first, one button (owner, 2026-12-15: "go to this main
 *                  page, click on this, and then ... the top item is going to be the race you need to
 *                  click on. You click on it, and then you need to be prompted if you don't have a
 *                  rower connected already"): JOIN puts them in and opens the race, where the PM5 is
 *                  connected (RaceLive Pm5Box); in already, RACE.
 *   REPEATING      Start a race › Repeat: every hour, N times: one item, one code (lobbies.ts series).
 *   INVITES · YOURS · OPEN NOW · PAST. The director's card: OPEN, ERGS (the heats' config sheet,
 *   RaceDirector.tsx), ADD ROWERS, SHARE. "This wasn't me" once said leaves one line and WHO CAN
 *   ADD ME, the setting (also Settings › Privacy in ROW Dev). */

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
  heat: number;
  heats: number;
  seat: { heat: number; erg: number } | null;
  sim?: boolean;
  /* The link to follow it (with its key while races are in development). */
  follow?: string;
  /* One hour of a repeating race (owner, 2026-12-15: "a 10K every hour on the hour for 5 hours"). */
  series?: { n: number; of: number; everyMin: number } | null;
  /* Race day, as a race (lobbies.ts markRaceDay, 12-16): race day's white on black. */
  raceday?: boolean;
  /* The race's piece (12-16c, erg/raceWorkout.ts): a time or intervals race; none is a distance race. */
  workout?: RaceWorkout | null;
  results?: { name: string; numStr: string; meters: number | null; seconds: number | null; me: boolean }[];
};
type List = { ok: boolean; open: LobbyOut[]; invites: LobbyOut[]; mine: LobbyOut[]; history: LobbyOut[]; invitesOff: boolean };
export const LOBBIES_PATH = "/api/row100k/app/lobbies";
const PATH = LOBBIES_PATH;
export type LobbyList = List;
/* IN IT: joined, or its director and among its rowers. THE DIRECTOR IS NOT A RACER UNLESS THEY OPT IN
   (owner, 2026-12-16, 12-16c: "He shows as 'in' all four race day waves"; race day's waves are his to
   direct, scripts/raceday-waves.mjs does not put him in them). `mine: "host"` says who directs it, not
   who rows it: every "you're in" and every OPT IN reads this. */
export const youIn = (r: { mine: LobbyOut["mine"]; joined: { me: boolean }[] }): boolean => r.mine === "joined" || (r.mine === "host" && r.joined.some((j) => j.me));

/* RACES ARE WHITE ON BLACK (owner, 2026-12-13: "for races, we want that white on black appeal"). */
const D = { paper: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", line: "#262626", pale: "#0d0d0d", accent: C.accent };
const mono = (size: number, color = D.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });
/* A PLAIN SPACE BEFORE PM: the phone's own is a narrow no-break one (U+202F) that our faces do not have, so
   it was drawn in another (owner, 2026-12-17, of the name filled in: "a weird justified text ... spaced"). */
export const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/[\u202f\u00a0]/g, " ");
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

/* RETIRED 12-16: the races page (Races.tsx) took its place; the director's buttons went to the race's own
   settings (RaceDirector.tsx RaceSettings). Kept, unused, for what it did. */
export function LobbiesScreen({ connected, onConnect, onClose }: { /* A monitor is connected: JOIN and RACE go. */ connected: boolean; /* CONNECT, from the ask: closes this and looks for the erg. */ onConnect: () => void; onClose: () => void }) {
  const { data, reload } = useLoad(() => api<List>(PATH), [], PATH);
  const [making, setMaking] = useState(false);
  const [moving, setMoving] = useState<LobbyOut | null>(null);
  const [race, setRace] = useState<LobbyOut | null>(null);
  const [inviteTo, setInviteTo] = useState<LobbyOut | null>(null);
  const [ergsOf, setErgsOf] = useState<string | null>(null);
  const [past, setPast] = useState<string | null>(null);
  const [needErg, setNeedErg] = useState(false);
  /* "This wasn't me" said: the one line after, and the setting it points to. */
  const [out, setOut] = useState(false);
  const [addMe, setAddMe] = useState(false);
  const [bad, setBad] = useState("");
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => {
      tick((n) => n + 1);
      void reload();
    }, 30_000);
    return () => clearInterval(t);
  }, [reload]);
  /* NEXT UP: live first, then the soonest; not one behind a password (its card asks for it). */
  const next = data ? [...data.invites, ...data.mine, ...data.open].filter((l) => l.state !== "done" && !(l.locked && l.mine === null)).sort((a, b) => (a.state === "live") !== (b.state === "live") ? (a.state === "live" ? -1 : 1) : a.startsAt - b.startsAt)[0] ?? null : null;
  const notNext = (l: LobbyOut) => l.id !== next?.id;
  const act = async (body: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
    setBad("");
    try {
      const r = await api<Record<string, unknown>>(PATH, { body });
      await reload();
      return r;
    } catch (e) {
      setBad(e instanceof Error ? e.message : "That didn't work.");
      return null;
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: D.paper }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
        {race ? (
          <RaceLive
            lobby={{ id: race.id, title: race.title, sim: race.sim }}
            onClose={() => {
              setRace(null);
              void reload();
            }}
          />
        ) : null}
        {inviteTo ? <InviteSheet lobby={inviteTo} onClose={() => setInviteTo(null)} onSent={() => void reload()} /> : null}
        {ergsOf ? <HeatSheet lobbyId={ergsOf} onClose={() => (setErgsOf(null), void reload())} /> : null}
        {past ? <PastSheet id={past} onClose={() => setPast(null)} /> : null}
        {addMe && data ? <AddMeSheet on={!data.invitesOff} onChange={(v) => void act({ action: "invitesOff", on: !v })} onClose={() => setAddMe(false)} /> : null}
        {making ? <OpenSheet onClose={() => setMaking(false)} onOpen={(b) => act({ action: "open", ...b })} /> : null}
        {moving ? <OpenSheet move={moving} onClose={() => setMoving(null)} onOpen={(b) => act({ action: "edit", id: moving.id, startsAt: b.startsAt, title: b.title })} /> : null}

        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ fontFamily: F.black, fontSize: 40, color: D.ink, textTransform: "uppercase" }}>Races</Text>
          <Small label="Done" onPress={onClose} />
        </View>
        {next ? (
          <NextUp
            l={next}
            /* THE RACE ROOM IS WHERE YOU OPT IN (RaceRoom.tsx, 12-15): opening the race is the press. */
            onGo={async () => setRace(next)}
          />
        ) : null}
        <Big label="Start a race" onPress={() => setMaking(true)} quiet={!!next} />
        <CodeJoin onJoin={async (code) => !!(await act({ action: "code", code }))} />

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
        {/* THIS WASN'T ME, SAID (owner, 2026-12-14: "only if they ever click like this isn't me, then
            we can say cool, you've been removed ... You can control who can add you to races on the
            settings page"). */}
        {out ? (
          <View style={{ marginTop: 14, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: D.line, backgroundColor: D.pale, flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 15, color: D.ink }}>You're out of that race.</Text>
            <Pressable accessibilityRole="link" onPress={() => setAddMe(true)} hitSlop={8}>
              <Text style={[mono(10, D.accent), { textDecorationLine: "underline" }]}>Who can add me</Text>
            </Pressable>
            <Pressable accessibilityLabel="Close" onPress={() => setOut(false)} hitSlop={10}>
              <Text style={{ fontSize: 18, color: D.gray }}>×</Text>
            </Pressable>
          </View>
        ) : null}
        {bad ? <Text style={[mono(11, D.accent), { marginTop: 10 }]}>{bad}</Text> : null}
        {!data ? <ActivityIndicator color={D.ink} style={{ marginTop: 30 }} /> : null}

        {data?.invites.filter(notNext).length ? <Head t="Invites" /> : null}
        {data?.invites.filter(notNext).map((l) => (
          <Card key={l.id} l={l}>
            <Row>
              <Small label="Open" fill onPress={() => setRace(l)} />
              <Small label="No thanks" onPress={() => void act({ action: "decline", id: l.id })} />
            </Row>
          </Card>
        ))}

        {data?.mine.filter(notNext).length ? <Head t="Yours" /> : null}
        {data?.mine.filter(notNext).map((l) => (
          <Card key={l.id} l={l}>
            {l.mine === "host" ? (
              /* THE DIRECTOR'S FRONT (owner, 2026-12-14: "I think there's too much text"): the race,
                 its ergs, the share; the rest is on the race screen's Settings. */
              <Row>
                <Small label={l.state === "live" ? "Open · live" : "Open"} fill onPress={() => setRace(l)} />
                <Small label="Ergs" onPress={() => setErgsOf(l.id)} />
                <Small label="Add rowers" onPress={() => setInviteTo(l)} />
                <Small label="Share" onPress={() => void shareRaceOf(l)} />
                {l.state === "waiting" ? <Small label="Change" onPress={() => setMoving(l)} /> : null}
              </Row>
            ) : (
              <Row>
                {/* ON AN ERG ALREADY (owner, 2026-12-14: "If you've been assigned to a rower, then you
                    shouldn't get the opportunity to connect to a rower"): the race, no erg to connect. */}
                {/* The race connects the PM5 itself (12-15, RaceLive Pm5Box): RACE either way. */}
                {l.seat ? <Small label={`Erg ${l.seat.erg}${l.heats > 1 ? ` · heat ${l.seat.heat}` : ""}`} fill onPress={() => setRace(l)} /> : <Small label={l.state === "live" ? "Open · live" : "Open"} fill onPress={() => setRace(l)} />}
                <Small label="Share" onPress={() => void shareRaceOf(l)} />
              </Row>
            )}
            {l.mine === "host" ? (
              <TwoTap label={l.series ? "Cancel the rest" : "Cancel the race"} onSure={() => void act({ action: "cancel", id: l.id, all: !!l.series })} />
            ) : l.addedBy ? (
              <TwoTap label={`${l.addedBy} added you · This wasn't me`} onSure={() => void act({ action: "notme", id: l.id }).then((r) => r && setOut(true))} />
            ) : l.state === "waiting" ? (
              <TwoTap label="Leave" onSure={() => void act({ action: "leave", id: l.id })} />
            ) : null}
          </Card>
        ))}

        {data ? <Head t="Open now" /> : null}
        {data && !data.open.filter(notNext).length ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: D.gray }}>None right now.</Text> : null}
        {data?.open.filter(notNext).map((l) => (
          <Card key={l.id} l={l}>
            {l.locked ? (
              <LockedJoin onJoin={async (password) => !!(await act({ action: "join", id: l.id, password }))} onWatch={() => setRace(l)} />
            ) : (
              <Row>
                <Small label={l.state === "live" ? "Open · live" : "Open"} fill onPress={() => setRace(l)} />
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
      </ScrollView>
    </SafeAreaView>
  );
}

/* SHARE: the race's follow link (owner, 2026-12-14: "you can either say, hey, here's the code, or you
   can like text them a link to click on"), by the phone's share sheet. */
async function shareRaceOf(l: LobbyOut): Promise<void> {
  if (l.follow || l.code) await shareRace(l.title, l.follow ?? `/race/${l.code}`);
}

/* The meta line of a race: when, the distance, private, its code (theirs), the director (not theirs),
   and a repeating race's hour ("2 of 5 · hourly"). */
const metaOf = (l: LobbyOut) => [sameDay(l.startsAt, Date.now()) ? "" : dayWord(l.startsAt), clock(l.startsAt), dist(l.meters), l.series ? `${l.series.n} of ${l.series.of} · ${l.series.everyMin === 60 ? "hourly" : `every ${l.series.everyMin} min`}` : "", l.private ? "Private" : "", l.mine && l.code ? l.code : "", l.mine ? "" : l.host.name].filter(Boolean).join(" · ");

/* NEXT UP: the one race to press, at the top. */
function NextUp({ l, onGo }: { l: LobbyOut; onGo: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const live = l.state === "live";
  const label = busy ? "One moment" : l.seat ? `Open · erg ${l.seat.erg}` : "Open";
  return (
    <View style={{ marginTop: 14, padding: 16, borderRadius: 16, backgroundColor: D.ink }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <Text style={mono(10, live ? D.accent : "#555")}>{live ? "Live" : `Next · ${until(l.startsAt)}`}</Text>
        <Text style={mono(10, "#555")}>{`${l.joined.length} in`}</Text>
      </View>
      <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 26, color: D.paper, textTransform: "uppercase", marginTop: 6 }}>{l.title}</Text>
      <Text numberOfLines={1} style={[mono(10, "#555"), { marginTop: 4 }]}>{metaOf(l)}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => {
          setBusy(true);
          void onGo().finally(() => setBusy(false));
        }}
        style={({ pressed }) => ({ marginTop: 14, height: 52, borderRadius: 12, backgroundColor: D.paper, alignItems: "center", justifyContent: "center", opacity: pressed || busy ? 0.8 : 1 })}
      >
        <Text style={{ fontFamily: F.black, fontSize: 18, color: D.ink, textTransform: "uppercase" }}>{label}</Text>
      </Pressable>
    </View>
  );
}

/* HAVE A CODE: digits, as every race's code is (owner, 2026-12-14: "it was only numbers ... that's
   totally fine"), then in. */
function CodeJoin({ onJoin }: { onJoin: (code: string) => Promise<boolean> }) {
  const [code, setCode] = useState("");
  return (
    <View style={{ flexDirection: "row", gap: 8, marginTop: 10, alignItems: "center" }}>
      <TextInput value={code} onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))} placeholder="Have a code?" placeholderTextColor={D.gray} keyboardType="number-pad" inputMode="numeric" maxLength={6} style={{ flex: 1, height: 44, borderRadius: 10, borderWidth: 1, borderColor: D.line, paddingHorizontal: 12, fontFamily: F.bold, fontSize: 17, color: D.ink, letterSpacing: 2 }} />
      <Small label="Join" fill onPress={() => void (code.length >= 4 ? onJoin(code).then((ok) => ok && setCode("")) : null)} />
    </View>
  );
}

/* WHO CAN ADD ME TO RACES, the setting the line after "This wasn't me" opens (also in Settings ›
   Privacy, in ROW Dev). */
function AddMeSheet({ on, onChange, onClose }: { on: boolean; onChange: (v: boolean) => void; onClose: () => void }) {
  const [v, setV] = useState(on);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} />
      <View style={{ backgroundColor: "#0b0b0b", borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: D.line, padding: 22, paddingBottom: 44 }}>
        <Text style={mono(10)}>Settings · Privacy</Text>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 12 }}>
          <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: D.ink }}>Others can add me to races</Text>
          <Switch value={v} onValueChange={(x) => (setV(x), onChange(x))} />
        </View>
      </View>
    </Modal>
  );
}

function Card({ l, children }: { l: LobbyOut; children: React.ReactNode }) {
  const who = l.joined.map((j) => (j.me ? "you" : j.name.split(" ")[0]));
  return (
    <View style={{ marginTop: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: D.line, backgroundColor: D.pale }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.black, fontSize: 18, color: D.ink, textTransform: "uppercase" }}>{l.title}</Text>
        <Text style={mono(10, l.state === "live" ? D.accent : D.gray)}>{l.state === "live" ? "Live" : until(l.startsAt)}</Text>
      </View>
      <Text numberOfLines={1} style={[mono(10), { marginTop: 4 }]}>{metaOf(l)}</Text>
      {who.length ? <Text numberOfLines={1} style={{ fontFamily: F.sans, fontSize: 14, color: D.ink, marginTop: 6 }}>{`${who.length} in · ${who.join(", ")}`}</Text> : null}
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
      <Small label="Open" onPress={onWatch} />
    </View>
  );
}

/* THE START SHEET IN THE APP'S OWN COLOURS (owner, 2026-12-16: "We probably can't have everything in
   this white on black"): ink on the page, blue on what acts. */
const lightD = () => ({ paper: C.paper, ink: C.ink, gray: C.gray, line: C.line, pale: C.pale, accent: C.accent });

/* Day, hour, minute, AM/PM. A year ahead at most, as the site takes (owner, 2026-12-16 night: "why only 2
   weeks ahead? Allow any date"). The days are built by the calendar (a day each, not 24 hours each), so a
   day past a change of the clocks is still that day.
   ANY MINUTE (owner, 2026-12-16: "we should be able to put in races in non just 5-minute increments ...
   It's fine if it defaults to a rounded 5 number, but if I want to start something in the next 1 minute,
   then let me do that"): the minute wheel has all sixty.
   ONE PICKER (owner's review, 2026-12-16 evening: "Drop the 'in 1 / 5 / 15 min' chips — just a
   date-time"): the quick picks are gone; the wheels are the one way to say when. */
const DAYS_AHEAD = 366;
/* "Sat, Jan 30", and the year's two digits once it is another year ("Thu, Dec 16 ’27"). */
const wheelDay = (t: number, year: number) => {
  const d = new Date(t);
  const w = d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  return d.getFullYear() === year ? w : `${w} ’${String(d.getFullYear()).slice(2)}`;
};
function StartWheels({ at, onAt }: { at: number; onAt: (ms: number) => void }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i).getTime());
  const d = new Date(at);
  const dayIx = Math.max(0, Math.min(DAYS_AHEAD - 1, Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - today.getTime()) / 86_400_000)));
  const h12 = d.getHours() % 12 === 0 ? 12 : d.getHours() % 12;
  const pm = d.getHours() >= 12;
  const minIx = d.getMinutes();
  const put = (di: number, hh: number, mi: number, p: boolean) => {
    const t = new Date(days[di]);
    t.setHours((hh % 12) + (p ? 12 : 0), mi, 0, 0);
    onAt(t.getTime());
  };
  return (
    <View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        <Wheel label="Start, day" items={days.map((t, i) => (i === 0 ? "Today" : i === 1 ? "Tomorrow" : wheelDay(t, today.getFullYear())))} index={dayIx} onIndex={(i) => put(i, h12, minIx, pm)} flex={1.7} />
        <Wheel label="Start, hour" items={Array.from({ length: 12 }, (_, i) => String(i + 1))} index={h12 - 1} onIndex={(i) => put(dayIx, i + 1, minIx, pm)} flex={0.7} />
        <Wheel label="Start, minute" items={Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"))} index={minIx} onIndex={(i) => put(dayIx, h12, i, pm)} flex={0.7} />
        <Wheel label="Start, AM or PM" items={["AM", "PM"]} index={pm ? 1 : 0} onIndex={(i) => put(dayIx, h12, minIx, i === 1)} flex={0.7} />
      </View>
    </View>
  );
}

/* START A RACE, or move one (owner, 2026-12-12: "a way to input the time ... default that to be like
   5 minutes from now ... the title should be ... 5K at this time"; 2026-12-14: "for the distance, we
   probably want more like an autofill, something that's autofilled, but then letting us input
   something there ... with just like a text box"; "Maybe we just do public, private, and private you
   have a code, and public is just public").
   NO PM5 NEEDED TO START ONE (owner, 2026-12-16: "You don't have to connect your rower to make a race,
   but you do have to connect a rower to opt in ... I am going to the gym at 2:00 and I want to set up a
   race for 2:00"). The first start is the next five-minute mark at least five minutes off.
   12-17: the time is one line that opens the wheels (When, above); nothing under Public and Private.
   12-16b, the owner's review of the PDF (2026-12-16 evening): "Create: NO repeat. Drop the 'in 1 / 5 / 15
   min' chips — just a date-time. Drop 'today 11:14 a.m. · in 1 minute' at the bottom; show 'starts in X'
   somewhere. Keep distance + suggested distances. Public/private: good. Remove the race-day flag." And "Skip
   Fig 27 (code + follow link page after Start): Start goes straight to the race room." So: the wheels; the
   label over them is the one "Starts in 4 min"; distance and its picks; name; who can join; START THE
   RACE, which closes the sheet and opens the race's room (`onMade`), where its code and link are shared.
   Nothing here is race day's: race day's waves are ordinary races made ahead (scripts/raceday-waves.mjs). */
const startsIn = (at: number) => {
  const m = Math.ceil((at - Date.now()) / 60_000);
  if (m <= 1) return "In 1 min";
  if (m < 60) return `In ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `In ${h} h${m % 60 ? ` ${m % 60} min` : ""}`;
  const d = Math.round(h / 24);
  return `In ${d} day${d === 1 ? "" : "s"}`;
};
/* WHEN, FOLDED (owner, 2026-12-17: the wheels "shouldn't just be open all the time ... you click on it, it
   opens, you pick a time, and then it closes"): one line, the day and time, with how far off it is; pressed,
   the wheels open under it, and Done (or the line again) closes them. */
const whenLine = (at: number) => `${dayWord(at)}, ${clock(at)}`;
export function When({ at, onAt }: { at: number; onAt: (ms: number) => void }) {
  const D = lightD();
  const [open, setOpen] = useState(false);
  const past = at < Date.now() - 60_000;
  return (
    <View style={{ borderRadius: 12, borderWidth: 1, borderColor: open ? D.ink : D.line }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Starts ${whenLine(at)}. Change`} onPress={() => setOpen(!open)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 54, paddingHorizontal: 14, opacity: pressed ? 0.6 : 1 })}>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.black, fontSize: 18, color: D.ink, fontVariant: ["tabular-nums"] }}>{whenLine(at)}</Text>
        <Text style={{ fontFamily: F.bold, fontSize: 13, color: past ? D.accent : D.gray }}>{past ? "That time has passed" : startsIn(at)}</Text>
        <Text style={{ fontFamily: F.black, fontSize: 16, color: D.ink, transform: [{ rotate: open ? "-90deg" : "90deg" }] }}>›</Text>
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 10, paddingBottom: 10 }}>
          <StartWheels at={at} onAt={onAt} />
          <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={({ pressed }) => ({ marginTop: 8, height: 40, borderRadius: 10, backgroundColor: D.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ fontFamily: F.bold, fontSize: 14, color: D.paper }}>Done</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
export type OpenBody = { title: string; startsAt: number; meters: number; private: boolean; /* A race more than a distance (12-16c). */ workout?: RaceWorkout };
export function OpenSheet({ first: opens = "start", move, onOpen, onClose, onMade, code }: { /* Opened on its code side (the + menu). */ first?: "start" | "code"; /* Moving this one: its time and name only. */ move?: LobbyOut; onOpen: (b: OpenBody) => Promise<Record<string, unknown> | null>; onClose: () => void; /* The race made: its room opens (the sheet has closed). */ onMade?: (r: { id: string; title: string; meters: number; startsAt: number; workout?: RaceWorkout }) => void; /* ONE SHEET, START OR A CODE (12-16c, Races.tsx RaceDoor look 1): the code's side, drawn when picked. */ code?: ReactNode }) {
  const D = lightD();
  const [side, setSide] = useState<"start" | "code">(opens);
  const first = move ? move.startsAt : Math.ceil((Date.now() + 5 * 60_000) / 300_000) * 300_000;
  /* THE START, ON WHEELS (owner, 2026-12-14: "we need a better date/time picker when we are setting
     what time the race starts"): day · hour · minute · AM/PM. */
  const [at, setAt] = useState<number>(first);
  const [title, setTitle] = useState(move ? move.title : "");
  const [priv, setPriv] = useState(move?.private ?? false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  /* THE RACE'S PIECE, AS THE LOG SCREEN PICKS ONE (owner, 2026-12-16 night: "this menu should be something
     similar to the menu that I have on this main telemetry page ... my time, my distance, my interval"):
     the log screen's own WorkoutPicker, Free left out (a race is a piece), its button START THE RACE. */
  const [piece, setPiece] = useState<RaceWorkout>({ kind: "distance", meters: 5000 });
  /* "Starts in" moves with the clock. */
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  const auto = `${raceShort({ meters: 0, workout: piece })} at ${clock(at)}`;
  const input = { height: 46, borderRadius: 12, borderWidth: 1, borderColor: D.line, paddingHorizontal: 14, fontFamily: F.bold, fontSize: 16, letterSpacing: 0, textAlign: "left", color: D.ink } as const;
  const past = at < Date.now() - 60_000;
  const go = async (w: RaceWorkout) => {
    if (past) return setBad("That time has passed.");
    if (w.kind === "intervals" && !w.count) return setBad("Pick how many rounds.");
    setBusy(true);
    setBad("");
    const name = title.trim() || (move ? move.title : `${raceShort({ meters: 0, workout: w })} at ${clock(at)}`);
    const meters = w.kind === "distance" ? w.meters : move?.meters ?? 5000;
    /* The site's own words when it says no (the ten-a-day limit, a time gone by); else the plain line. */
    let r: Record<string, unknown> | null = null;
    try {
      r = await onOpen({ title: name, startsAt: at, meters, private: priv, ...(move ? {} : { workout: w }) });
    } catch (e) {
      setBusy(false);
      return setBad(e instanceof Error && e.message ? e.message : "That didn't work. Try again.");
    }
    setBusy(false);
    if (!r) return setBad("That didn't work. Try again.");
    onClose();
    /* STRAIGHT INTO THE ROOM (12-16b): no code page between; the room shares the code and link. */
    if (!move && onMade && r.id) onMade({ id: String(r.id), title: name, meters: typeof r.meters === "number" ? r.meters : meters, startsAt: at, workout: w });
  };
  const nameAndWho = (
    <>
      <Text style={[mono(10, D.gray), { marginBottom: 6 }]}>Name</Text>
      {/* THE NAME IT TAKES, DRAWN OVER THE BOX, not as the box's own placeholder (12-17: the phone spaced it
          out across the box). */}
      <View>
        <TextInput accessibilityLabel="Name" value={title} onChangeText={(v) => setTitle(v.slice(0, 40))} autoComplete="off" style={input} />
        {title ? null : (
          <View pointerEvents="none" style={{ position: "absolute", left: 15, right: 15, top: 0, bottom: 0, justifyContent: "center" }}>
            <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 16, color: D.gray }}>{move ? move.title : auto}</Text>
          </View>
        )}
      </View>
      {move ? null : (
        <>
          <Text style={[mono(10, D.gray), { marginTop: 16, marginBottom: 6 }]}>Who can join</Text>
          <Seg options={[{ v: false, label: "Public" }, { v: true, label: "Private" }]} value={priv} onPick={setPriv} />
        </>
      )}
      {bad ? <Text style={[mono(10, D.accent), { marginTop: 12 }]}>{bad}</Text> : null}
    </>
  );
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: D.paper }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontFamily: F.black, fontSize: 22, color: D.ink, textTransform: "uppercase" }}>{move ? "Change the race" : code ? "Races" : "Start a race"}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={mono(11, D.ink)}>Cancel</Text>
            </Pressable>
          </View>
          {code && !move ? (
            <View style={{ marginTop: 18 }}>
              <Seg options={[{ v: "start" as const, label: "Start a race" }, { v: "code" as const, label: "Enter a code" }]} value={side} onPick={setSide} />
            </View>
          ) : null}
          {code && !move && side === "code" ? <View style={{ marginTop: 24 }}>{code}</View> : (
          <>

          <View style={{ marginTop: 18 }}>
            <When at={at} onAt={setAt} />
          </View>

          {move ? (
            <>
              <View style={{ marginTop: 22 }}>{nameAndWho}</View>
              <Pressable accessibilityRole="button" disabled={past || busy} onPress={() => void go(raceWorkout(move))} style={({ pressed }) => ({ marginTop: 22, height: 50, borderRadius: 12, backgroundColor: D.accent, alignItems: "center", justifyContent: "center", opacity: past || busy ? 0.4 : pressed ? 0.8 : 1 })}>
                <Text style={{ fontFamily: F.black, fontSize: 16, color: C.onAccent, textTransform: "uppercase" }}>{busy ? "One moment" : "Save"}</Text>
              </Pressable>
            </>
          ) : (
            <View style={{ marginTop: 18 }}>
              <WorkoutPicker
                only={["distance", "time", "intervals"]}
                start={{ kind: "distance" }}
                cta="Start the race"
                busy={busy}
                onChange={(w) => w.kind !== "free" && setPiece(w)}
                onGo={(w) => w.kind !== "free" && void go(w)}
                note={nameAndWho}
              />
            </View>
          )}
          </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

/* One row of choices, one picked. */
export function Seg<T extends string | number | boolean>({ options, value, onPick }: { options: { v: T; label: string }[]; value: T; onPick: (v: T) => void }) {
  const D = lightD();
  return (
    <View style={{ flexDirection: "row", borderRadius: 12, borderWidth: 1, borderColor: D.ink, overflow: "hidden" }}>
      {options.map((o, i) => (
        <Pressable key={String(o.v)} accessibilityRole="button" accessibilityState={{ selected: o.v === value }} onPress={() => onPick(o.v)} style={{ flex: 1, height: 40, alignItems: "center", justifyContent: "center", backgroundColor: o.v === value ? D.ink : "transparent", borderLeftWidth: i ? 1 : 0, borderColor: D.ink }}>
          <Text style={mono(12, o.v === value ? D.paper : D.ink)}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function InviteSheet({ lobby, onClose, onSent }: { lobby: Pick<LobbyOut, "id" | "title" | "mine">; onClose: () => void; onSent: () => void }) {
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
          {/* A LONG NAME WRAPS, DONE STAYS ON THE SCREEN (owner, 2026-12-16, 12-16c: "Race day 2 · Wave 1 ·
              Singles": the name pushed Done off the side). */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <Text numberOfLines={2} style={{ flex: 1, fontFamily: F.black, fontSize: 22, color: D.ink, textTransform: "uppercase" }}>{`Add to ${lobby.title}`}</Text>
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
function Big({ label, onPress, quiet }: { label: string; onPress: () => void; /* Second to NEXT UP: an outline. */ quiet?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ marginTop: 14, height: 52, borderRadius: 12, borderWidth: 1, borderColor: D.ink, backgroundColor: quiet ? "transparent" : D.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 17, color: quiet ? D.ink : D.paper, textTransform: "uppercase" }}>{label}</Text>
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
