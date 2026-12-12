import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, SafeAreaView, ScrollView, StatusBar, Text, TextInput, View, useWindowDimensions } from "react-native";
import { api } from "../api";
import { F } from "../theme";
import { useLoad } from "../ui";
import { Wordmark } from "../wordmark";
import { useSession } from "../session";
import { carried, setRacing, setSim, setWatching, setWave, useRaceLive, type LiveBoat } from "../erg/raceDayLive";

/* RACE DAY 2, THE RACE SCREEN AND THE REMOTE SIGN-UP (owner, 2026-12-11: "a much better race
 * screen ... like those really big time trials ... the boats that just show the fastest person
 * at the very top ... a boat going across the screen ... white on black ... we'll denote like
 * who's in the room still"). IN DEVELOPMENT: the owner's alone until he says it is live.
 *
 *   THE WATER  a lane a boat, the leader on top, each boat across the lane as far as its meters,
 *              the finish at the right. Room boats are blue and say ROOM; the rest are white. On
 *              the right of each, how far behind the leader in seconds, or the time once home. A
 *              boat across the line stops on it. The rower's own boat is always on the screen:
 *              under the leaders when it is not among them.
 *   THE CLOCK  the gun counted down, then the race's own clock.
 *   RACING     the rower's PM5 on, they say "I'm racing", and the phone tells the race where they
 *              are every two seconds (erg/raceDayLive.ts) while they row.
 *   SIM        the owner's made-up field of 30, 300 or 1,000, gun ten seconds off, at 1x or 10x. */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", card: "#0d0d0d", room: "#2b9ad6", warn: "#ff8a80" };
const kmono = (size: number, color = K.gray, track = 0.14) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
const LEAD = 10;

type RemoteWave = { n: number; format: "single" | "double"; at: number; time: string; full: boolean };
type RemoteState = { ok: boolean; open: boolean; meters: number; waves: RemoteWave[]; mine: { kind: string; name: string; email: string; gender: string; partnerName: string; partnerEmail: string; waves: number[] } | null };
const REMOTE = "/api/row100k/raceday2/remote";

const clockOf = (s: number) => {
  const v = Math.max(0, s);
  const m = Math.floor(v / 60);
  const r = v - m * 60;
  return `${m}:${r < 10 ? "0" : ""}${r.toFixed(1)}`;
};
const whole = (s: number) => {
  const v = Math.max(0, Math.round(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

export function RaceLive({ onClose, wave: first }: { onClose: () => void; wave?: number }) {
  const s = useRaceLive();
  const admin = !!useSession().me.isAdmin;
  const remote = useLoad(() => api<RemoteState>(REMOTE), [], REMOTE);
  const [all, setAll] = useState(false);
  const [, tick] = useState(0);
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (first) setWave(first);
    setWatching(true);
    return () => {
      setWatching(false);
      setRacing(false);
      setSim(null);
    };
  }, [first]);
  /* Ten frames a second, so the boats glide between the race's words. */
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(t);
  }, []);

  const snap = s.snap && s.snap.wave === s.wave ? s.snap : null;
  const speed = s.sim?.speed ?? 1;
  const since = ((Date.now() - s.got) / 1000) * speed;
  const siteNow = Date.now() + s.skew;
  const toGun = snap ? (snap.startsAt - siteNow) / 1000 : 0;
  const raceS = snap ? ((siteNow - snap.startsAt) / 1000) * speed : 0;
  const boats: (LiveBoat & { at: number })[] = (snap?.boats ?? []).map((b) => ({ ...b, at: carried(b, since, snap?.meters ?? 5000) }));
  boats.sort((a, b) => (a.ended && b.ended ? a.t - b.t : a.ended ? -1 : b.ended ? 1 : b.at - a.at));
  const leader = boats[0];
  const meIdx = snap?.me ? boats.findIndex((b) => b.k === snap.me) : -1;
  const shown = all ? boats : boats.slice(0, LEAD);
  const pinned = !all && meIdx >= LEAD ? boats[meIdx] : null;
  const mine = remote.data?.mine ?? null;
  const inWave = admin || !!mine?.waves.includes(s.wave);

  const gap = (b: LiveBoat & { at: number }): string => {
    if (b.ended) return whole(b.t);
    if (!leader || b === leader || b.at <= 0) return b.at > 0 ? "LEADS" : "";
    if (leader.ended) return `+${Math.round((snap?.meters ?? 5000) - b.at)} M`;
    /* At the leader's speed, so the gaps only grow down the list. */
    const v = leader.pace > 0 ? 500 / leader.pace : 4;
    return `+${Math.max(0, (leader.at - b.at) / v).toFixed(1)}`;
  };

  const lane = (b: LiveBoat & { at: number }, i: number) => {
    const me = b.k === snap?.me;
    const trackW = width - 44 - 26 - 64 - 16;
    const x = Math.max(0, Math.min(1, b.at / (snap?.meters ?? 5000))) * (trackW - 22);
    const tint = b.room ? K.room : K.ink;
    return (
      <View key={b.k} style={{ height: 46, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: K.line, backgroundColor: me ? "#111a22" : "transparent" }}>
        <Text style={[kmono(11, me ? K.ink : K.gray, 0.04), { width: 26 }]}>{i + 1}</Text>
        <View style={{ width: trackW }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text numberOfLines={1} style={{ fontFamily: me ? F.black : F.bold, fontSize: 13, color: K.ink, flexShrink: 1, textTransform: me ? "uppercase" : "none" }}>{me ? "You" : b.name}</Text>
            {b.room ? <Text style={kmono(8.5, K.room, 0.14)}>Room</Text> : null}
          </View>
          <View style={{ height: 14, justifyContent: "center", marginTop: 3 }}>
            <View style={{ position: "absolute", left: 0, right: 0, height: 1, backgroundColor: K.line }} />
            <View style={{ position: "absolute", right: 0, width: 2, height: 14, backgroundColor: K.dim }} />
            {/* The hull, its bow to the right; oars while it is rowing. */}
            <View style={{ position: "absolute", left: x, width: 22, height: 6, borderTopRightRadius: 6, borderBottomRightRadius: 6, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, backgroundColor: tint, opacity: b.ended ? 0.55 : 1 }} />
            {!b.ended && b.at > 0 ? <View style={{ position: "absolute", left: x + 9, width: 2, height: 14, backgroundColor: tint, opacity: 0.7 }} /> : null}
          </View>
        </View>
        <Text style={[kmono(11, b.ended ? K.ink : K.gray, 0.02), { width: 64, textAlign: "right", fontVariant: ["tabular-nums"] }]}>{gap(b)}</Text>
      </View>
    );
  };

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent={false}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22, color: K.ink }}>×</Text>
          </Pressable>
          <Wordmark cap={18} markColor="#2b9ad6" color={K.ink} />
          <View style={{ width: 44 }} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 40 }}>
          <Text style={kmono(11)}>{`Race day 2 · live${snap?.sim ? " · simulated" : ""}`}</Text>
          {/* The four waves; the one on the water, or the rower's next, is picked. */}
          <View style={{ flexDirection: "row", gap: 6, marginTop: 12 }}>
            {(remote.data?.waves ?? [1, 2, 3, 4].map((n) => ({ n, time: "", format: "single" as const, at: 0, full: false }))).map((w) => {
              const on = w.n === s.wave;
              return (
                <Pressable key={w.n} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setWave(w.n)} style={{ flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: on ? K.ink : K.line, backgroundColor: on ? K.ink : "transparent", alignItems: "center" }}>
                  <Text style={kmono(10, on ? K.bg : K.ink, 0.1)}>{`Wave ${w.n}`}</Text>
                  {w.time ? <Text style={kmono(9, on ? "#3a3a3a" : K.gray, 0.06)}>{w.time}</Text> : null}
                </Pressable>
              );
            })}
          </View>

          {/* THE CLOCK: the gun counted down, then the race's own. */}
          <View style={{ marginTop: 18, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
            <View>
              <Text style={kmono(10)}>{!snap ? "" : toGun > 0 ? "Gun in" : "Race clock"}</Text>
              <Text style={{ fontFamily: F.black, fontSize: 44, lineHeight: 48, color: K.ink, fontVariant: ["tabular-nums"] }}>{!snap ? "—" : toGun > 0 ? whole(toGun) : clockOf(raceS).replace(/\.\d$/, "")}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={kmono(10, K.room, 0.12)}>{`${snap?.room ?? 0} in the room`}</Text>
              <Text style={kmono(10, K.ink, 0.12)}>{`${snap?.remote ?? 0} remote`}</Text>
            </View>
          </View>

          {/* RACING: the PM5, and the word to the race. */}
          {inWave && !s.sim ? (
            <View style={{ marginTop: 16, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: K.line, backgroundColor: K.card, gap: 10 }}>
              {s.phase !== "live" ? (
                <>
                  <Text style={{ fontFamily: F.sans, fontSize: 14, color: K.gray }}>Connect your PM5 and set it to 5,000 m. Start rowing at the gun.</Text>
                  <Btn label={s.phase === "scanning" || s.phase === "connecting" ? "Looking for your PM5" : "Connect your PM5"} onPress={() => s.connect?.()} />
                </>
              ) : (
                <>
                  <Text style={{ fontFamily: F.sans, fontSize: 14, color: s.targetM === 5000 ? K.gray : K.warn }}>{s.targetM === 5000 ? "PM5 connected, set to 5,000 m." : "PM5 connected. Set it to 5,000 m before the gun."}</Text>
                  <Btn label={s.racing ? "Racing · tap to stop" : `I'm racing wave ${s.wave}`} ghost={s.racing} onPress={() => setRacing(!s.racing)} />
                </>
              )}
              {s.racing && snap && snap.kept === false ? <Text style={kmono(10, K.warn, 0.1)}>The race is full. Your row still counts on your monitor.</Text> : null}
            </View>
          ) : null}

          {/* THE OWNER'S MADE-UP FIELD. */}
          {admin ? (
            <View style={{ marginTop: 16, gap: 8 }}>
              <Text style={kmono(10)}>{s.sim ? `Simulating ${s.sim.count} at ${s.sim.speed}x` : `Simulate · ${snap?.backend ?? "—"} · soft cap ${snap?.cap ?? "—"}`}</Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {[30, 300, 1000].map((n) => (
                  <Chip key={n} label={String(n)} on={s.sim?.count === n} onPress={() => setSim({ count: n, start: Date.now() + 10_000, speed: s.sim?.speed ?? 1 })} />
                ))}
                <Chip label="10x" on={s.sim?.speed === 10} onPress={() => s.sim && setSim({ ...s.sim, start: Date.now() + 10_000, speed: s.sim.speed === 10 ? 1 : 10 })} />
                <Chip label="Off" on={false} onPress={() => setSim(null)} />
              </View>
            </View>
          ) : null}

          {/* THE WATER. */}
          <View style={{ marginTop: 18, borderTopWidth: 1, borderColor: K.line }}>
            {!snap ? (
              <View style={{ paddingVertical: 40, alignItems: "center", gap: 10 }}>{s.error ? <Text style={kmono(11, K.warn, 0.08)}>{s.error}</Text> : <ActivityIndicator color={K.ink} />}</View>
            ) : boats.length === 0 ? (
              <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, paddingVertical: 24 }}>{toGun > 0 ? "The boats come onto the water as their rowers connect." : "No one on the water in this wave."}</Text>
            ) : (
              <>
                {shown.map((b, i) => lane(b, i))}
                {pinned ? (
                  <>
                    <Text style={[kmono(10, K.dim), { paddingVertical: 6, textAlign: "center" }]}>···</Text>
                    {lane(pinned, meIdx)}
                  </>
                ) : null}
                {boats.length > LEAD ? (
                  <Pressable onPress={() => setAll(!all)} hitSlop={8} style={{ alignItems: "center", paddingVertical: 14 }}>
                    <Text style={[kmono(11, K.ink, 0.12), { textDecorationLine: "underline" }]}>{all ? "Leaders only" : `All ${boats.length} boats`}</Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Btn({ label, onPress, ghost }: { label: string; onPress: () => void; ghost?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 48, borderRadius: 12, backgroundColor: ghost ? "transparent" : K.ink, borderWidth: 1, borderColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 16, color: ghost ? K.ink : K.bg, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1, height: 34, borderRadius: 9, borderWidth: 1, borderColor: on ? K.ink : K.line, backgroundColor: on ? K.ink : "transparent", alignItems: "center", justifyContent: "center" }}>
      <Text style={kmono(10, on ? K.bg : K.ink, 0.08)}>{label}</Text>
    </Pressable>
  );
}

/* ---------------------------------------------------------------- remote sign-up */

/* RACE FROM ANYWHERE (owner, 2026-12-11: "a way for people to sign up for them to race online ...
 * I don't need to assign a wave time ... they can pick which one they want to go to, or both ...
 * let's have it be 5Ks"). Name, email, women or men, and the waves: one or more. */
export function RemoteSignup({ onClose }: { onClose: () => void }) {
  const { data, reload } = useLoad(() => api<RemoteState>(REMOTE), [], REMOTE);
  const [name, setName] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [gender, setGender] = useState<string | null>(null);
  const [waves, setWaves] = useState<number[] | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [pName, setPName] = useState<string | null>(null);
  const [pEmail, setPEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const [race, setRace] = useState(false);
  const mine = data?.mine ?? null;
  /* Blank for a new entry (owner, 2026-12-11: "We shouldn't be auto-filling anything"); their own
     entry, opened again, shows what they gave. */
  const n = name ?? mine?.name ?? "";
  const e = email ?? mine?.email ?? "";
  const g = gender ?? mine?.gender ?? "";
  /* Singles or doubles (owner, 2026-12-12: "you can do doubles online as well ... if you're racing
     doubles, then there's 2 of you there"): a kind rows its own waves. */
  const k = kind ?? mine?.kind ?? "single";
  const pn = pName ?? mine?.partnerName ?? "";
  const pe = pEmail ?? mine?.partnerEmail ?? "";
  const w = (waves ?? mine?.waves ?? []).filter((n) => data?.waves.find((x) => x.n === n)?.format === k);
  const send = async (body: Record<string, unknown>) => {
    setBusy(true);
    setBad("");
    try {
      await api<RemoteState>(REMOTE, { body });
      await reload();
      setName(null);
      setEmail(null);
      setGender(null);
      setWaves(null);
      setKind(null);
      setPName(null);
      setPEmail(null);
    } catch (err) {
      setBad(err instanceof Error ? err.message : "That didn't save.");
    }
    setBusy(false);
  };
  const input = { height: 50, borderRadius: 12, borderWidth: 1, borderColor: K.line, backgroundColor: K.card, color: K.ink, paddingHorizontal: 14, fontFamily: F.sans, fontSize: 16 } as const;
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent={false}>
      {race ? <RaceLive onClose={() => setRace(false)} wave={mine?.waves[0]} /> : null}
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22, color: K.ink }}>×</Text>
          </Pressable>
          <Wordmark cap={18} markColor="#2b9ad6" color={K.ink} />
          <View style={{ width: 44 }} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 40 }}>
          <Text style={[kmono(12), { marginTop: 20 }]}>Race day 2 · remote</Text>
          <Text style={{ fontFamily: F.black, fontSize: 40, lineHeight: 42, color: K.ink, textTransform: "uppercase", marginTop: 12 }}>{mine ? "You're racing remote." : "Race from anywhere."}</Text>
          <Text style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: K.gray, marginTop: 12 }}>Row a 5K on your own erg at the same time as a wave, and race the room live.</Text>
          {!data ? (
            <ActivityIndicator color={K.ink} style={{ marginTop: 30 }} />
          ) : (
            <View style={{ gap: 12, marginTop: 22 }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Chip label="Singles" on={k === "single"} onPress={() => setKind("single")} />
                <Chip label="Doubles" on={k === "double"} onPress={() => setKind("double")} />
              </View>
              <Text style={{ fontFamily: F.sans, fontSize: 14, color: K.gray }}>{k === "double" ? "Two of you on one erg, taking turns, like the room." : "Just you."}</Text>
              <Text style={kmono(11)}>Your waves</Text>
              {data.waves.filter((x) => x.format === k).map((x) => {
                const on = w.includes(x.n);
                const off = x.full && !mine?.waves.includes(x.n);
                return (
                  <Pressable key={x.n} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: off }} disabled={off} onPress={() => setWaves(on ? w.filter((v) => v !== x.n) : [...w, x.n].sort())} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14, borderRadius: 12, borderWidth: 1, borderColor: on ? K.ink : K.line, backgroundColor: on ? K.ink : K.card, opacity: off ? 0.4 : 1 }}>
                    <Text style={{ fontFamily: F.black, fontSize: 15, color: on ? K.bg : K.ink, textTransform: "uppercase" }}>{`Wave ${x.n} · ${x.time}`}</Text>
                    <Text style={kmono(10, on ? "#3a3a3a" : K.gray, 0.1)}>{off ? "Full" : `${new Date(x.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} your time`}</Text>
                  </Pressable>
                );
              })}
              <Text style={[kmono(11), { marginTop: 8 }]}>You</Text>
              <TextInput accessibilityLabel="Your name" value={n} onChangeText={(t) => setName(t.slice(0, 60))} placeholder="First and last" placeholderTextColor={K.dim} autoCorrect={false} autoComplete="off" textContentType="none" style={input} />
              <TextInput accessibilityLabel="Email" value={e} onChangeText={(t) => setEmail(t.slice(0, 120))} placeholder="you@example.com" placeholderTextColor={K.dim} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="off" style={input} />
              <View style={{ flexDirection: "row", gap: 8 }}>
                {[
                  ["F", "Women"],
                  ["M", "Men"],
                ].map(([v, l]) => (
                  <Chip key={v} label={l} on={g === v} onPress={() => setGender(v)} />
                ))}
              </View>
              {k === "double" ? (
                <>
                  <Text style={[kmono(11), { marginTop: 8 }]}>Your partner</Text>
                  <TextInput accessibilityLabel="Their name" value={pn} onChangeText={(t) => setPName(t.slice(0, 60))} placeholder="First and last" placeholderTextColor={K.dim} autoCorrect={false} autoComplete="off" textContentType="none" style={input} />
                  <TextInput accessibilityLabel="Their email" value={pe} onChangeText={(t) => setPEmail(t.slice(0, 120))} placeholder="For their wave time" placeholderTextColor={K.dim} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="off" style={input} />
                </>
              ) : null}
              {bad ? <Text style={[kmono(11, K.warn, 0.08), { textAlign: "center" }]}>{bad}</Text> : null}
              <Btn label={busy ? "Saving" : mine ? "Save changes" : "Opt in"} onPress={() => void send({ action: "enter", kind: k, name: n, email: e, gender: g, partner: { name: pn, email: pe }, waves: w })} />
              {mine ? <Btn label="See the race" ghost onPress={() => setRace(true)} /> : null}
              {mine ? (
                <Pressable onPress={() => void send({ action: "withdraw" })} hitSlop={8} style={{ alignItems: "center", paddingVertical: 10 }}>
                  <Text style={[kmono(11, K.gray, 0.1), { textDecorationLine: "underline" }]}>Withdraw</Text>
                </Pressable>
              ) : null}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
