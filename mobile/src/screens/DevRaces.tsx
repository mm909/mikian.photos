import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Switch, Text, View } from "react-native";
import { api } from "../api";
import { C, F } from "../theme";
import { useLoad } from "../ui";
import { clock } from "./Lobbies";
import { RaceLive } from "./RaceLive";
import { useErgNow } from "../erg/raceDayLive";
import { BACKYARD_PATH, backyardKick, openBackyard, type YardLine } from "../live/backyard";
import { choose, type Workout } from "../erg/workout";
import { metersKick } from "../live/metersEvent";

/* 8 × 30 s ON, 30 s OFF ON THE PHONE (owner, 2026-12-15, after the gym: the phone reset at each
   interval and took each rest for a stop). The demo erg rows the interval workout the picker writes
   (pm5/simIntervals.ts), at six times a clock, so the live monitor through the rests and the
   row's intervals after it can be seen again at will. It opens on the Row tab (the strip over the
   tabs leads to it); "Just its analytics" at the end is the row's page. */
const IV = { kind: "intervals", unit: "time", work: 30, rest: 30, count: 8 } satisfies Workout;
function IntervalSim() {
  const erg = useErgNow();
  const [went, setWent] = useState(false);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.ink }}>Intervals, 8 × 30 s / 30 s</Text>
        <Text style={[label(10), { marginTop: 4 }]}>{went ? "Rowing · Row tab" : "A demo erg, on this phone"}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={!erg}
        onPress={() => {
          if (!erg) return;
          if (erg.phase !== "idle") erg.discard();
          choose(IV);
          erg.startDemo(1200, 6, false, { work: IV.work, rest: IV.rest, count: IV.count });
          setWent(true);
        }}
        hitSlop={8}
        style={({ pressed }) => ({ height: 32, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: C.ink, justifyContent: "center", opacity: pressed || !erg ? 0.6 : 1 })}
      >
        <Text style={label(10, C.ink)}>Row it</Text>
      </Pressable>
    </View>
  );
}

/* THE BACKYARD ROW, REHEARSED (owner, 2026-12-17, of "a backyard rehearsal in ROW Dev with fake rowers and
   short yards, so you can test the 23rd from the couch": "We can do this"). The made-up one the host
   sheet already starts ("Try a short one"), opened at the moment worth looking at: a gun coming, a yard
   under way, the rest before a gun, the last minutes and the end after them. Two sizes: 500 m every
   3 minutes, to row every part of it with the demo rower in a quarter of an hour, and the 23rd's own
   10,000 m every hour, for the numbers the board and the stream pages will carry that day. Ten made-up
   rowers are in each; the last rehearsal is taken down as the next one opens. */
const MIN = 60_000;
type YardSim = { label: string; /* How long ago it began (less than nothing: still to come). */ back: number };
const YARD_SIMS: { head: string; everyMin: number; meters: number; yards: number; at: YardSim[] }[] = [
  { head: "500 m every 3 min", everyMin: 3, meters: 500, yards: 4, at: [{ label: "Gun in 40 s", back: -40_000 }, { label: "Mid-yard 2", back: 3 * MIN + 45_000 }, { label: "Resting, gun in 30 s", back: 2 * MIN + 30_000 }, { label: "Last yard, 1 min left", back: 11 * MIN }] },
  { head: "10,000 m every hour, the 23rd", everyMin: 60, meters: 10_000, yards: 5, at: [{ label: "Yard 3, 33 min in", back: 153 * MIN }, { label: "Resting, gun in 2 min", back: 178 * MIN }, { label: "Last 2 minutes", back: 298 * MIN }] },
];
function BackyardSims() {
  const [busy, setBusy] = useState("");
  const [bad, setBad] = useState("");
  const go = async (g: (typeof YARD_SIMS)[number], a: YardSim) => {
    setBusy(g.head + a.label);
    setBad("");
    try {
      const had = await api<{ list: YardLine[] }>(BACKYARD_PATH);
      for (const y of had.list) if (y.sim && y.host) await api(BACKYARD_PATH, { body: { action: "cancel", id: y.id } }).catch(() => null);
      const r = await api<{ id: string }>(BACKYARD_PATH, { body: { action: "open", title: "Backyard row · Sim", startsAt: Date.now() - a.back, everyMin: g.everyMin, meters: g.meters, yards: g.yards, strict: false, sim: true } });
      backyardKick();
      openBackyard(r.id);
    } catch (e) {
      setBad(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy("");
    }
  };
  return (
    <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line }}>
      <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.ink }}>Backyard row, rehearsed</Text>
      <Text style={[label(10), { marginTop: 4 }]}>Ten made-up rowers · opens its page</Text>
      {YARD_SIMS.map((g) => (
        <View key={g.head} style={{ marginTop: 12 }}>
          <Text style={label(10, C.ink)}>{g.head}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
            {g.at.map((a) => (
              <Pressable key={a.label} accessibilityRole="button" accessibilityLabel={`${g.head}. ${a.label}`} disabled={!!busy} onPress={() => void go(g, a)} hitSlop={4} style={({ pressed }) => ({ height: 36, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: C.ink, justifyContent: "center", opacity: pressed || (busy && busy !== g.head + a.label) ? 0.5 : 1 })}>
                {busy === g.head + a.label ? <ActivityIndicator color={C.ink} /> : <Text style={label(10, C.ink)}>{a.label}</Text>}
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      {bad ? <Text style={[label(10, C.accent), { marginTop: 10 }]}>{bad}</Text> : null}
    </View>
  );
}

/* BACKYARD ROW, THE METERS EVENT, REHEARSED (owner, 2026-12-17: "an event where people can just join ...
   their meters count towards a total for the room ... and there's a live leaderboard"). The event opened
   now on a window of its own, with ten made-up rowers logging rows and rowing live beside whoever really
   is (row it yourself and you are on it), so the total, ROWING NOW and the board all move: on the events
   tab's card, its page, and the stream overlay the page's admin lines give the address of. Four moments,
   and PUT IT BACK. Only this phone's admin sees it; nothing is written but the switch (the site's
   devSims.ts), and it lapses by itself two hours on. */
const METERS_SIMS: { when: "soon" | "open" | "long" | "over"; label: string }[] = [
  { when: "soon", label: "Opens in 1 min" },
  { when: "open", label: "40 min in" },
  { when: "long", label: "5 hours in" },
  { when: "over", label: "Over" },
];
function MetersSims({ on, reload }: { on: { state: string; start: number } | null; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState("");
  const [bad, setBad] = useState("");
  const go = async (key: string, body: Record<string, unknown>) => {
    setBusy(key);
    setBad("");
    try {
      await api(SIMS, { body: { kind: "meters", ...body } });
      await Promise.all([reload(), metersKick()]);
    } catch (e) {
      setBad(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy("");
    }
  };
  const chip = (key: string, words: string, body: Record<string, unknown>, fill = false) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={`Backyard Row. ${words}`} disabled={!!busy} onPress={() => void go(key, body)} hitSlop={4} style={({ pressed }) => ({ height: 36, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: C.ink, backgroundColor: fill ? C.ink : "transparent", justifyContent: "center", opacity: pressed || (busy && busy !== key) ? 0.5 : 1 })}>
      {busy === key ? <ActivityIndicator color={fill ? C.paper : C.ink} /> : <Text style={label(10, fill ? C.paper : C.ink)}>{words}</Text>}
    </Pressable>
  );
  return (
    <View style={{ paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line }}>
      <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.ink }}>Backyard Row, everyone's meters</Text>
      <Text style={[label(10), { marginTop: 4 }]}>{on ? `On · ${on.state === "before" ? `opens ${clock(on.start)}` : on.state} · Events tab` : "Ten made-up rowers · Events tab"}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
        {METERS_SIMS.map((m) => chip(m.when, m.label, { on: true, when: m.when }))}
        {on ? chip("off", "Put it back", { on: false }, true) : null}
      </View>
      {bad ? <Text style={[label(10, C.accent), { marginTop: 10 }]}>{bad}</Text> : null}
    </View>
  );
}

/* THE DEV APP'S RACE TOOLS, on Settings › Developer in ROW Dev (owner, 2026-12-14). An admin's.
 *
 *   SIMULATIONS  ("I need sample races to be live ... a person just rowing live ... a lobby that
 *                someone's opens ... someone to click on race day as it's going"): three switches,
 *                each turning on a made-up one that shows where a real one would, to an admin alone
 *                (src/app/row100k/devSims.ts): the feed's ROWING NOW, the plus's Races › Open now,
 *                and the race day page's LIVE NOW. 12-15, a fourth: A RACE, 300 RACERS, MID-RACE (owner:
 *                "simulate a race that has 300 racers in it in the middle of it ... And then I can
 *                kick that off and go look at that specifically"): a 10K eight minutes in, first under
 *                + › Races as NEXT UP, opened here too; its TV, overlay and follow links are on the
 *                race screen's Settings, and read it as they would a real race.
 *   ERGS         ("a list of rowers that we have data from, like how many rowers have we connected
 *                to"): every PM5 by its name, how many rows on it, the meters, when last, who. */

type Sims = { meters?: { state: string; start: number } | null; testwave?: { wave: number; start: number; format: string; in: number; mine: boolean } | null; race?: { id: string; title: string; startsAt: number; field: number } | null; solo: boolean; lobby: { id: string; title: string; startsAt: number; meters?: number } | null; raceday: { wave: number; start: number } | null };
const SIMS = "/api/row100k/app/dev/sims";
const label = (size: number, color = C.gray) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * 0.12, color, textTransform: "uppercase" as const });

export function SimsPage() {
  const { data, reload } = useLoad(() => api<Sims>(SIMS), [], SIMS);
  const [busy, setBusy] = useState("");
  const [bad, setBad] = useState("");
  const [open, setOpen] = useState<{ id: string; title: string } | null>(null);
  const [wave, setWave] = useState<number | null>(null);
  /* THE RACE IN 2 MINUTES' DISTANCE (owner, 2026-12-15: "let's simulate a race about to start"): a 1K
     is home in four minutes, for the whole flow to the results in one go. */
  const [simM, setSimM] = useState(1000);
  /* THE BIG RACE'S FIELD (12-16c: the watching screen "must read well with many racers (12, 50, 300)"):
     50 or 300; the race in 2 minutes is the 12. */
  const [field, setField] = useState(300);
  const flip = async (kind: "solo" | "lobby" | "raceday" | "race" | "testwave", on: boolean) => {
    setBusy(kind);
    setBad("");
    try {
      const at = Math.ceil((Date.now() + 2 * 60_000) / 60_000) * 60_000;
      await api(SIMS, { body: { kind, on, meters: simM, field, title: `${simM / 1000}K at ${clock(at)}` } });
      await reload();
    } catch (e) {
      setBad(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy("");
    }
  };
  const row = (kind: "solo" | "lobby" | "raceday" | "race" | "testwave", title: string, where: string, on: boolean, go?: () => void) => (
    <View key={kind} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.ink }}>{title}</Text>
        <Text style={[label(10), { marginTop: 4 }]}>{where}</Text>
      </View>
      {go && on && busy !== kind ? (
        <Pressable accessibilityRole="button" onPress={go} hitSlop={8} style={({ pressed }) => ({ height: 32, paddingHorizontal: 12, marginRight: 10, borderRadius: 8, borderWidth: 1, borderColor: C.ink, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Text style={label(10, C.ink)}>Open</Text>
        </Pressable>
      ) : null}
      {busy === kind ? <ActivityIndicator color={C.ink} /> : <Switch value={on} onValueChange={(v) => void flip(kind, v)} />}
    </View>
  );
  return (
    <View>
      <Text style={label(11)}>Only you see them</Text>
      {!data ? <ActivityIndicator color={C.ink} style={{ marginTop: 20 }} /> : null}
      {data ? (
        <View style={{ marginTop: 8, borderTopWidth: 1, borderColor: C.line }}>
          {/* RACE DAY WAVE IN 5 MINUTES (owner, 2026-12-15: "How do we test the remote racing?"): a wave of
              its own on the race day page, an admin's alone (devSims.ts TestWave), opted into and
              raced from the phone with its PM5, the ergs added on it, and six made-up rowers. */}
          {row("testwave", "Race day wave in 5 minutes", data.testwave ? `Opt in › Race day 2 › Test · gun ${clock(data.testwave.start)}${data.testwave.mine ? " · you're in" : ""}` : "Opt in › Race day 2 › The night", !!data.testwave, data.testwave ? () => setWave(data.testwave!.wave) : undefined)}
          {row("race", `A race, ${data.race?.field ?? field} racers, mid-race`, "+ › Races › Next up", !!data.race, data.race ? () => setOpen({ id: data.race!.id, title: data.race!.title }) : undefined)}
          {!data.race ? (
            <View style={{ flexDirection: "row", gap: 6, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
              {[50, 300].map((n) => (
                <Pressable key={n} accessibilityRole="button" onPress={() => setField(n)} style={{ flex: 1, height: 32, borderRadius: 8, borderWidth: 1, borderColor: C.ink, backgroundColor: field === n ? C.ink : "transparent", alignItems: "center", justifyContent: "center" }}>
                  <Text style={label(10, field === n ? C.paper : C.ink)}>{`${n} racers`}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {row("solo", "A rower rowing now", "Feed › Rowing now", data.solo)}
          {/* A RACE IN 2 MINUTES, TO OPT IN TO (owner, 2026-12-15): twelve made-up rowers and you, its
              gun two minutes off; OPEN is its race room, as + › Races and the events tab open it. */}
          {row("lobby", "A race in 2 minutes", data.lobby ? `Opt in, race it · gun ${clock(data.lobby.startsAt)} · ${(data.lobby.meters ?? 5000) / 1000}K` : "Opt in, race it · events tab and + › Races", !!data.lobby, data.lobby ? () => setOpen({ id: data.lobby!.id, title: data.lobby!.title }) : undefined)}
          {!data.lobby ? (
            <View style={{ flexDirection: "row", gap: 6, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}>
              {[1000, 2000, 5000].map((m) => (
                <Pressable key={m} accessibilityRole="button" onPress={() => setSimM(m)} style={{ flex: 1, height: 32, borderRadius: 8, borderWidth: 1, borderColor: C.ink, backgroundColor: simM === m ? C.ink : "transparent", alignItems: "center", justifyContent: "center" }}>
                  <Text style={label(10, simM === m ? C.paper : C.ink)}>{`${m / 1000}K`}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {row("raceday", "Race day 2, mid-race", "Opt in › Race day 2 › Live now", !!data.raceday)}
          <BackyardSims />
          <MetersSims on={data.meters ?? null} reload={reload} />
          <IntervalSim />
        </View>
      ) : null}
      {bad ? <Text style={[label(10, C.accent), { marginTop: 10 }]}>{bad}</Text> : null}
      {open ? <RaceLive lobby={{ ...open, sim: true }} onClose={() => (setOpen(null), void reload())} /> : null}
      {wave !== null ? <RaceLive wave={wave} onClose={() => { setWave(null); void reload(); }} /> : null}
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
