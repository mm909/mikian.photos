import { useEffect, useState } from "react";
import { Linking, Modal, Pressable, SafeAreaView, ScrollView, StatusBar, Text, View } from "react-native";
import { api } from "../api";
import { F } from "../theme";
import { useLoad, useScrollDir } from "../ui";
import { useSession } from "../session";
import { devFor } from "../arcade/gate";
import { Wordmark } from "../wordmark";
import { Big, Ghost, Kinds, Mark, RaceBoard, RaceDaySignup, Waiver, useRaceDay, type Format } from "./RaceDay";
import { RaceLive, RemoteSignup, currentWave } from "./RaceLive";
import { M2D_PATH, type M2dView } from "./M2D";

/* ONE RACE DAY PAGE (owner, 2026-12-15: "there's 2 different race days viewing screens ... one
 * that I can access when I click the events page and then the event. And there's another that I
 * access by clicking see your entry. And these 2 should be the same page"; "I think I like that the
 * events version of this a little more ... let's try and have one single screen for viewing the
 * entry. This is like the home page for viewing the entry of race day"). The events tab's race day
 * 2 and the feed ad's SEE YOUR ENTRY both open this, in ROW Dev; the store app keeps the sign-up's
 * own entry page (RaceDay.tsx Home) until the owner says. White on black, the race day look.
 *
 *   THE HEAD    the date, RACE DAY 2 and the rower's iris beside it ("We want to show the iris"),
 *               ready on the first frame (RaceDay.tsx loadIris); the venue, hours and meters.
 *   LIVE NOW    while a wave is on the water, the race screen on that wave; the stream once set.
 *   THE ENTRY   each entry with SHARE, CHANGE and OPT OUT; not in yet, singles or doubles and OPT IN.
 *   ANYWHERE    race from anywhere during a wave, ROW Dev alone ("we don't want that to go live yet").
 *   THE NIGHT   the four waves, each done, live, next or the rower's own, under the entry (12-15);
 *               a wave pressed is its own race lobby (RaceLive on that wave).
 *   Then who's racing and the gym's waiver, as the entry page had them. */

/* The stream's address on the night; empty until there is one. */
export const STREAM_URL = "";

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", soft: "#cfcfcf", line: "#262626", card: "#0d0d0d", room: "#2b9ad6" };
const kmono = (size: number, color = K.gray, track = 0.14) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
/* `lobby`: the wave is a race (12-16b, scripts/raceday-waves.mjs), its id; it opens as every race opens. */
type RemoteWave = { n: number; format: Format; at: number; time: string; full: boolean; test?: boolean; lobby?: string };
type Remote = { waves: RemoteWave[]; mine: { waves: number[] } | null; testIn?: boolean };
const REMOTE = "/api/row100k/raceday2/remote";

const until = (ms: number) => {
  const m = Math.round(ms / 60_000);
  if (m < 60) return `in ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `in ${h} h ${m % 60} min`;
  return `in ${Math.round(h / 24)} days`;
};

type Open = null | { signup: { start?: Format; edit?: Format; share?: Format } } | "remote" | "board" | { wave: number; follow?: boolean } | { lobby: { id: string; title: string; meters: number; startsAt: number } };

export function RaceDayEvent({ onScrollDir }: { onScrollDir?: (down: boolean) => void } = {}) {
  /* The bar grows and shrinks with the scroll, as on every page (owner, 2026-12-13). */
  const { style: underStyle, ...dir } = useScrollDir(onScrollDir);
  return (
    <ScrollView {...dir} style={[{ flex: 1, backgroundColor: K.bg }, underStyle]} contentContainerStyle={{ padding: 22, paddingBottom: 120 }}>
      <RaceDayPage />
    </ScrollView>
  );
}

/* The same page over the whole screen, for the feed's ad (SEE YOUR ENTRY), with × to close. */
export function RaceDayPageModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1, backgroundColor: K.bg }}>
        <View style={{ height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 22, color: K.ink }}>×</Text>
          </Pressable>
          <Wordmark cap={18} markColor={K.room} color={K.ink} />
          <View style={{ width: 44 }} />
        </View>
        <ScrollView style={{ flex: 1, backgroundColor: K.bg }} contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 6, paddingBottom: 60 }}>
          <RaceDayPage />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function RaceDayPage() {
  const { s, reload } = useRaceDay();
  const remote = useLoad(() => api<Remote>(REMOTE), [], REMOTE);
  const m2d = useLoad(() => api<M2dView>(M2D_PATH), [], M2D_PATH);
  const dev = devFor(useSession().me);
  const [open, setOpen] = useState<Open>(null);
  /* THE KIND BEING LOOKED AT, not in yet (owner, 2026-12-13): the tap, else singles. */
  const [kind, setKind] = useState<Format | null>(null);
  const [leaving, setLeaving] = useState<Format | null>(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  const now = Date.now();
  const list = remote.data?.waves ?? [];
  /* A wave pressed: its race room once it is a race (12-16b), else the wave's own screen as before. */
  const openOf = (w: RemoteWave): Open => (w.lobby ? { lobby: { id: w.lobby, title: `Race day 2 · Wave ${w.n} · ${w.format === "double" ? "Doubles" : "Singles"}`, meters: s?.race.meters ?? 5000, startsAt: w.at } } : { wave: w.n });
  /* The wave on the water now (RaceLive.tsx currentWave): the one started, or the next from ten
     minutes before its gun, moving on wave by wave (owner, 2026-12-15, the gym test: '"Watch the race"
     on race day 2 should follow the current wave (wave 1, 2, 3...)'). */
  const live = currentWave(list, now);
  const next = list.find((w) => w.at > now && w !== live) ?? null;
  const mine = s?.mine ?? [];
  const myWaves = new Set(mine.map((m) => m.wave).filter((n) => n > 0));
  const remoteWaves = new Set([...(remote.data?.mine?.waves ?? []), ...(remote.data?.testIn ? list.filter((w) => w.test).map((w) => w.n) : [])]);
  const other = s ? (["single", "double"] as Format[]).find((f) => !mine.some((m) => m.format === f)) ?? null : null;
  const otherLeft = s && other ? s.kinds[other].places - s.kinds[other].taken : 0;

  const optOut = async (format: Format) => {
    setBusy(true);
    setBad("");
    try {
      await api("/api/row100k/raceday2", { body: { action: "withdraw", format } });
      setLeaving(null);
      await reload();
    } catch (e) {
      setBad(e instanceof Error ? e.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {open && typeof open === "object" && "signup" in open ? (
        <RaceDaySignup
          fromPage
          start={open.signup.start ?? null}
          edit={open.signup.edit ?? null}
          share={open.signup.share ?? null}
          onClose={() => {
            setOpen(null);
            setKind(null);
            void reload();
          }}
        />
      ) : null}
      {open === "remote" ? (
        <RemoteSignup
          onClose={() => {
            setOpen(null);
            void remote.reload();
          }}
        />
      ) : null}
      {open === "board" ? <RaceBoard onClose={() => setOpen(null)} /> : null}
      {open && typeof open === "object" && "wave" in open ? <RaceLive wave={open.wave} follow={open.follow} onClose={() => setOpen(null)} /> : null}
      {/* A WAVE THAT IS A RACE opens its race room, the one every race has (the owner's review, 2026-12-16
          evening: "Race day = ordinary races ... Same flow a normal person uses"). */}
      {open && typeof open === "object" && "lobby" in open ? <RaceLive lobby={open.lobby} onClose={() => setOpen(null)} /> : null}

      {/* THE HEAD, the iris on the right (owner, 2026-12-15: "We want to show the iris"). */}
      <Text style={kmono(11)}>{s ? s.race.when : "Race day 2"}</Text>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginTop: 10 }}>
        <Text style={{ fontFamily: F.black, fontSize: 64, lineHeight: 60, color: K.ink, textTransform: "uppercase", letterSpacing: -2, paddingTop: 6 }}>{"Race\nday 2"}</Text>
        <Mark format={mine[0]?.format ?? "single"} name={mine[0]?.me.name ?? ""} size={112} />
      </View>
      <Text style={[kmono(11, K.ink, 0.1), { marginTop: 12 }]}>{s ? `${s.race.venue} · ${s.race.hours} · ${s.race.meters.toLocaleString("en-US")} m` : ""}</Text>

      {/* M2D, EVERYONE'S (owner, 2026-12-16 night: "show M2D meters rowed for everyone and the dollars"). */}
      {m2d.data?.totals ? (
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 18, marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderColor: K.line }}>
          <Text style={[kmono(11), { marginBottom: 4 }]}>
            M<Text style={{ color: K.room }}>2</Text>D
          </Text>
          <View>
            <Text style={{ fontFamily: F.black, fontSize: 26, color: K.ink, fontVariant: ["tabular-nums"] }}>{`${Math.round(m2d.data.totals.meters).toLocaleString("en-US")} m`}</Text>
            <Text style={kmono(9)}>Rowed</Text>
          </View>
          <View>
            <Text style={{ fontFamily: F.black, fontSize: 26, color: K.ink, fontVariant: ["tabular-nums"] }}>{`$${Math.round(m2d.data.totals.total ?? m2d.data.totals.raised).toLocaleString("en-US")}`}</Text>
            <Text style={kmono(9)}>Raised</Text>
          </View>
        </View>
      ) : null}

      {/* LIVE NOW, at the top while a wave is on the water. */}
      {live ? (
        <Pressable accessibilityRole="button" onPress={() => setOpen(live.lobby ? openOf(live) : { wave: live.n, follow: true })} style={({ pressed }) => ({ marginTop: 20, padding: 16, borderRadius: 14, backgroundColor: K.ink, opacity: pressed ? 0.85 : 1 })}>
          <Text style={kmono(10, "#3a3a3a")}>{`${live.test ? "Test" : `Wave ${live.n}`} · ${now < live.at ? `gun ${until(live.at - now)}` : "live now"}`}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 22, color: K.bg, textTransform: "uppercase", marginTop: 4 }}>Watch the race ›</Text>
        </Pressable>
      ) : null}
      {STREAM_URL ? (
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(STREAM_URL)} style={{ marginTop: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: K.ink }}>
          <Text style={{ fontFamily: F.black, fontSize: 17, color: K.ink, textTransform: "uppercase" }}>Watch the stream ›</Text>
        </Pressable>
      ) : null}

      {/* THE ENTRY: theirs, with CHANGE and OPT OUT (owner, 2026-12-15: "there's not a change or opt
          out button on this events"). */}
      {s && mine.length ? (
        <View style={{ marginTop: 26 }}>
          <Text style={[kmono(11), { marginBottom: 8 }]}>Your entry</Text>
          {mine.map((m) => (
            <View key={m.id} style={{ borderWidth: 1, borderColor: K.line, borderRadius: 18, borderCurve: "continuous", backgroundColor: K.card, padding: 18, marginBottom: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
                <Text style={{ fontFamily: F.black, fontSize: 22, color: K.ink, textTransform: "uppercase" }}>{s.kinds[m.format].word}</Text>
                {m.asPartner ? <Text style={kmono(10)}>{`By ${m.by}`}</Text> : null}
              </View>
              <Text style={{ fontFamily: F.black, fontSize: 26, color: K.ink, marginTop: 8 }}>{m.wave ? m.time : m.choices}</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: K.soft, marginTop: 6 }}>
                {[m.wave ? `Wave ${m.wave}. In the door by ${m.arrive}.` : `Start times by ${s.race.wavesBy}.`, m.partner ? `With ${m.partner.name}.` : ""].filter(Boolean).join(" ")}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
                <Ghost label="Share" onPress={() => setOpen({ signup: { share: m.format } })} />
                {!m.asPartner && s.open ? (
                  <>
                    <Ghost label="Change" onPress={() => setOpen({ signup: { edit: m.format } })} />
                    {leaving === m.format ? (
                      <Ghost label={busy ? "Opting out" : "Yes, opt out"} fill disabled={busy} onPress={() => void optOut(m.format)} />
                    ) : (
                      <Ghost label="Opt out" onPress={() => setLeaving(m.format)} />
                    )}
                  </>
                ) : null}
              </View>
            </View>
          ))}
          {other && s.open && otherLeft > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => setOpen({ signup: { start: other } })} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", padding: 16, borderWidth: 1, borderStyle: "dashed", borderColor: "#3a3a3a", borderRadius: 18, opacity: pressed ? 0.7 : 1 })}>
              <Text style={{ flex: 1, fontFamily: F.black, fontSize: 17, color: K.ink, textTransform: "uppercase" }}>{`Opt in to ${s.kinds[other].word.toLowerCase()}`}</Text>
              <Text style={kmono(10, K.gray, 0.1)}>{`${otherLeft} left ›`}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : s ? (
        <>
          <Kinds s={s} pick={kind ?? "single"} setPick={setKind} />
          {s.open ? (
            <View style={{ marginTop: 10 }}>
              <Big label="Opt in" compact disabled={s.kinds[kind ?? "single"].places - s.kinds[kind ?? "single"].taken <= 0} onPress={() => setOpen({ signup: { start: kind ?? "single" } })} />
            </View>
          ) : null}
        </>
      ) : null}
      {bad ? <Text style={[kmono(11, "#ff8a80", 0.08), { marginTop: 10 }]}>{bad}</Text> : null}

      {/* RACE FROM ANYWHERE, at a wave's time (owner, 2026-12-15: "we want to include the race from
          anywhere at a certain time, but we don't want that to go live yet"): ROW Dev alone. */}
      {dev && s?.open ? (
        <Pressable accessibilityRole="button" onPress={() => setOpen("remote")} style={({ pressed }) => ({ marginTop: 14, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: K.line, backgroundColor: K.card, flexDirection: "row", alignItems: "center", opacity: pressed ? 0.7 : 1 })}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.black, fontSize: 17, color: K.ink, textTransform: "uppercase" }}>Race from anywhere</Text>
            {list.some((w) => !w.test && remoteWaves.has(w.n)) ? (
              <Text style={[kmono(10, K.gray, 0.1), { marginTop: 4 }]}>{list.filter((w) => !w.test && remoteWaves.has(w.n)).map((w) => `Wave ${w.n} · ${w.time}`).join("  ")}</Text>
            ) : null}
          </View>
          <Text style={{ fontSize: 20, color: K.room }}>›</Text>
        </Pressable>
      ) : null}

      {/* THE NIGHT: the waves, and which is theirs; under the entry (owner, 2026-12-15: "I feel like your
          entry should come above the night"). Each wave opens as its own race lobby (RaceLive, one
          wave): its gun, its field, OPT IN and the PM5 (owner: "treat race day 2, wave 1 singles as
          its own race lobby"). The dev app's test wave is listed to an admin alone, last. */}
      {list.length ? <Text style={[kmono(11), { marginTop: 26, marginBottom: 2 }]}>The night</Text> : null}
      {list.map((w) => {
        const done = now > w.at + 40 * 60_000;
        const isLive = live?.n === w.n;
        const isNext = next?.n === w.n;
        const yours = myWaves.has(w.n) || remoteWaves.has(w.n);
        return (
          <Pressable key={w.n} accessibilityRole="button" onPress={() => setOpen(openOf(w))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : done ? 0.5 : 1 })}>
            <Text style={[kmono(12, K.gray, 0.06), { width: 78 }]}>{w.time}</Text>
            <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: K.ink }}>{`${w.test ? "Test" : `Wave ${w.n}`} · ${w.format === "double" ? "Doubles" : "Singles"}`}</Text>
            <Text style={kmono(10, isLive ? K.room : yours ? K.ink : K.gray, 0.1)}>{done ? "Done" : isLive ? "Live" : yours ? "Yours" : isNext ? until(w.at - now) : ""}</Text>
          </Pressable>
        );
      })}

      {/* WHO'S RACING and the waiver, from the entry as before (owner, 2026-12-11). */}
      {mine.length ? (
        <View style={{ alignItems: "center", marginTop: 14 }}>
          {mine.some((m) => !m.waiver) && s ? <Waiver url={s.race.waiver} center /> : null}
          <Pressable accessibilityRole="link" accessibilityLabel="See who's racing" onPress={() => setOpen("board")} hitSlop={8} style={({ pressed }) => ({ paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
            <Text style={[kmono(12, K.ink, 0.12), { textDecorationLine: "underline" }]}>{"See who's racing ›"}</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  );
}
