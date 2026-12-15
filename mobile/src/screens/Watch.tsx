import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { ApiError, api, peek } from "../api";
import { useLiveNow, type Watched, type WatchLine } from "../live/watch";
import { monitorScale, useLayout } from "../layout";
import { C, F, fmtInt } from "../theme";
import { Avatar, Btn, TelemetryMark, scrub, useSideHeld } from "../ui";
import { Figures, Graphs, paperInk, pieceOf, useBeats, useCurves, type Now } from "../live/OneRower";
import { LiveView, useCurveLog } from "../live/Monitor";
import { RaceModule, type RaceRacer } from "../live/RaceModule";
import { devFor } from "../arcade/gate";
import { useSession } from "../session";

/* ONE ROWER, WATCHED LIVE (owner, 2026-11-29): "Tap them and see their
 * current live stats and where they are in the game", not their exact
 * screen; on his iPad, passed around, to show people "where he's at, what
 * he's doing, what the race looks like". Phones and iPads both.
 *
 * READ FROM THREE TO SIX FEET (the standing rule for monitor pages): the
 * meters as big as the screen allows, the split, the rate, the watts, the
 * clock and the heart rate under them, and the game beside or below: the
 * race's place and the seconds to the boats either side, the crawler's
 * floor, room and health, Row Club's place. A pace page, or no game, is
 * the numbers alone. Next to no words (owner, 2026-11-28: "~10% of copy is
 * too much").
 *
 * The line is read every two seconds (api/row100k/app/live/watch). Between
 * two reads, while the rower is live, the clock and the meters run on at
 * the split they were at, for five seconds at most, so the screen moves as
 * the rower does; a read never takes them backwards. Half an hour after the
 * rower stops the screen still shows the last line, as FINISHED.
 *
 * LIVE FOR EVERYBODY (owner, 2026-12-15: "Let's get live working and live on prod ... the
 * functionality I think is there"): the piece, the finish, the graphs and the force curve on the
 * store app, not ROW Dev's alone. Its tag is the telemetry mark, LIVE TELEMETRY ("Can we make this
 * blue live button be like telemetry branded? ... at the top, it's live telemetry"). And the end
 * ("when my live view finishes, I should see the end screen that they see as well, right? It should
 * go to that end screen"): once the row is logged (the read's `row`), the watcher is taken to its
 * page, once; back here, THE ROW opens it again. Stopped and not logged, it stays FINISHED. */

/* Each (rower, row) a watcher has been taken to, so coming back here does not send them again. */
const handed = new Set<string>();

const POLL_MS = 2000;
/* Once the row is logged nothing more comes of that piece: read seldom (the watcher is on the row's
   page, this screen under it), enough to see the rower start another. */
const DONE_MS = 15_000;
const RUN_ON_S = 5;

export function WatchScreen({ num, onRower, onRow }: { num: number; onRower: (n: number) => void; /* The row the piece became, opened (App.tsx openRow). */ onRow?: (id: string) => void }) {
  const path = `/api/row100k/app/live/watch?num=${num}`;
  const [got, setGot] = useState<Watched | null>(() => peek<Watched>(path));
  const [gone, setGone] = useState("");
  const readAt = useRef(Date.now());
  const done = useRef(false);
  useEffect(() => {
    let alive = true;
    let busy = false;
    let lastAsk = 0;
    const read = async () => {
      if (busy || (done.current && Date.now() - lastAsk < DONE_MS)) return;
      lastAsk = Date.now();
      busy = true;
      try {
        const r = await api<Watched>(path);
        if (!alive) return;
        readAt.current = Date.now();
        setGot(r);
        setGone("");
      } catch (e) {
        if (alive && e instanceof ApiError && (e.status === 404 || e.status === 401 || e.status === 403)) setGone(e.message);
      } finally {
        busy = false;
      }
    };
    read();
    const t = setInterval(read, POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [path]);

  const live = got?.status === "live";
  /* THE END OF THE ROW: logged, the watcher goes to it, once. */
  const rowId = !live && got?.row ? got.row : null;
  done.current = !!rowId;
  useEffect(() => {
    if (!rowId || !onRow) return;
    const key = `${num}:${rowId}`;
    if (handed.has(key)) return;
    handed.add(key);
    onRow(rowId);
  }, [rowId, num]);
  const held = useSideHeld();
  /* A frame four times a second while live, for the clock run on. */
  const [, tick] = useState(0);
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [live]);

  const { width, height, wide } = useLayout();
  const k = monitorScale(width, height);
  const side = wide && width > height;
  const shown = useRunOn(got?.line ?? null, live, readAt.current);
  /* The graphs: each line as it is read, kept on the phone (no read more than the screen makes). */
  const ln = got?.line ?? null;
  const beats = useBeats(`watch:${num}`, ln && live ? { t: ln.t, m: ln.m, pace: ln.pace, spm: ln.spm, watts: ln.watts ?? 0, hr: ln.hr ?? 0 } : null);
  const curves = useCurves(`watch:${num}`, ln?.view.curve);
  /* ROW Dev: the monitor (live/Monitor.tsx, version 1, 12-15), the curves kept with their moment for scrubbing. */
  const dev = devFor(useSession().me);
  const curveLog = useCurveLog(`watch:${num}`, ln?.view.curve, ln?.t, ln?.m);

  if (gone) return <Note text={gone} />;
  if (!got) return <Note text="" />;
  const { person, line } = got;

  const who = (
    <Pressable accessibilityRole="link" accessibilityLabel={`${person.name}'s profile`} onPress={() => onRower(person.rowerNumber)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12 * k, flex: 1, opacity: pressed ? 0.6 : 1 })}>
      <Avatar uri={person.avatar} name={person.name} num={person.numStr} size={Math.round(44 * k)} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 20 * k, color: C.ink }}>
          {person.name}
        </Text>
        <Text style={{ fontFamily: F.mono, fontSize: 12 * k, color: C.gray, letterSpacing: 1.2 }}>{person.numStr}</Text>
      </View>
    </Pressable>
  );
  /* ROW Dev: TELEMETRY is the bar's head (App.tsx) and LIVE sits by the clock on the page, so no tag here. */
  const head = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 * k, paddingHorizontal: 18 * k, paddingTop: 10 * k, paddingBottom: 4 * k }}>
      {who}
      {got.status === "off" || dev ? null : <LiveTelemetry live={live} k={k} />}
    </View>
  );
  const toRow = rowId && onRow ? <Btn label="The row" onPress={() => onRow(rowId)} style={{ marginHorizontal: 18 * k, marginTop: 8 * k, marginBottom: 6 * k }} /> : null;

  if (!line || !shown) {
    return (
      <View style={{ flex: 1, backgroundColor: C.paper }}>
        {head}
        {toRow}
        <Note text="Not rowing right now." />
      </View>
    );
  }

  const v = line.view;
  const hasGame = !!(v.race || v.crawl || v.club);
  /* How wide the figures have: the whole screen, or on its side with a
   * game, the left of it. Every figure is sized to its room (a browser
   * does not shrink type to fit as a phone does). */
  const room = side && hasGame ? (width * 1.35) / 2.35 : width;
  /* Three across on an iPad either way up, so on its side the whole of it
   * is above the tab bar. */
  const cols = width >= 700 ? 3 : 2;
  /* The figures, the piece and the finish, and under it all the graphs (live/OneRower.tsx, the one
   * screen for watching anyone row; live for everybody 12-15). */
  const now: Now = { t: shown.t, m: shown.m, pace: line.pace, avgPace: line.avgPace, spm: line.spm, watts: line.watts, hr: line.hr, ended: !live };
  const numbers = (
    <View style={{ flex: side && hasGame ? 1.35 : undefined }}>
      <Figures now={now} piece={pieceOf(v.piece, v.pieceM, v.pieceS)} ink={paperInk()} k={k} room={room} cols={cols} />
    </View>
  );
  const game = hasGame ? <Game line={line} k={k} side={side} /> : null;
  if (dev) {
    /* VERSION 1, THE MONITOR (owner, 2026-12-15: "for version 1, we will go with the monitor"): the one
       view for every door (live/Monitor.tsx LiveView), upright only. The game's race is the race
       module: its boats either side are the game's own, said by the seconds the phone sends (no
       names, nothing to open), placed at the rower's speed. A crawl or Row Club stays under it. */
    const r = v.race;
    const speed = line.pace > 0 ? 500 / line.pace : 0;
    const racers: RaceRacer[] | null = r
      ? [
          ...(r.ahead !== null ? [{ id: "ghost:ahead", name: "Boat ahead", meters: now.m + r.ahead * speed, place: r.place - 1 }] : []),
          { id: "me", name: person.name, meters: now.m, place: r.place },
          ...(r.behind !== null ? [{ id: "ghost:behind", name: "Boat behind", meters: Math.max(0, now.m - r.behind * speed), place: r.place + 1 }] : []),
        ]
      : null;
    const other = v.crawl || v.club ? <Game line={{ ...line, view: { ...v, race: null } }} k={k} side={false} /> : null;
    return (
      <ScrollView style={{ flex: 1, backgroundColor: C.paper }} contentContainerStyle={{ paddingBottom: 120 }} scrollEnabled={!held}>
        {toRow}
        <LiveView
          who={who}
          live={live}
          now={now}
          piece={pieceOf(v.piece, v.pieceM, v.pieceS)}
          beats={beats}
          recs={curveLog}
          ink={paperInk()}
          k={k}
          width={width}
          race={racers ? <RaceModule racers={racers} focus="me" of={r!.of} note={r!.pb === null ? undefined : `${r!.pb >= 0 ? "+" : "−"}${secs(Math.abs(r!.pb))} s vs best`} k={k} /> : null}
          extra={other}
        />
      </ScrollView>
    );
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.paper }} contentContainerStyle={{ paddingBottom: 120 }} scrollEnabled={!held}>
      {head}
      {toRow}
      {side && game ? (
        <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
          {numbers}
          <View style={{ flex: 1, paddingRight: 18 * k, paddingTop: 12 * k }}>{game}</View>
        </View>
      ) : (
        <>
          {numbers}
          {game ? <View style={{ paddingHorizontal: 18 * k, paddingTop: 8 * k }}>{game}</View> : null}
        </>
      )}
      <Graphs beats={beats} curves={curves} ink={paperInk()} k={k} w={Math.min(width, 900)} />
    </ScrollView>
  );
}

/* The clock and the meters as they are now: the last read, run on at its
 * split while live, never back past what was shown. */
function useRunOn(line: WatchLine | null, live: boolean, readAt: number): { t: number; m: number } | null {
  const last = useRef<{ t: number; m: number } | null>(null);
  if (!line) {
    last.current = null;
    return null;
  }
  let t = line.t;
  let m = line.m;
  if (live) {
    const dt = Math.min(RUN_ON_S, Math.max(0, line.age + (Date.now() - readAt) / 1000));
    t += dt;
    if (line.pace > 0) m += (500 / line.pace) * dt;
  }
  const was = last.current;
  /* A new piece starts again from nothing; within one, onward only. */
  if (was && !(line.t < was.t - 10 || line.m < was.m - 50)) {
    t = Math.max(t, was.t);
    m = Math.max(m, was.m);
  }
  last.current = { t, m };
  return { t, m };
}

const label = (k: number) => ({ fontFamily: F.monoBold, fontSize: 12 * k, letterSpacing: 2, color: C.gray });
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "TH" : n % 10 === 1 ? "ST" : n % 10 === 2 ? "ND" : n % 10 === 3 ? "RD" : "TH"}`;
const secs = (s: number) => (s >= 9.95 ? String(Math.round(s)) : s.toFixed(1));

/* WHERE THEY ARE IN THE GAME: whichever the phone said it is playing. */
function Game({ line, k, side }: { line: WatchLine; k: number; side: boolean }): ReactNode {
  const v = line.view;
  const big = { fontFamily: F.black, fontSize: 64 * k, lineHeight: 70 * k, color: C.ink, fontVariant: ["tabular-nums" as const] };
  const box = { borderTopWidth: 2, borderColor: C.ink, paddingTop: 12 * k, marginTop: side ? 0 : 8 * k };
  if (v.race && (v.page === "race" || !v.crawl)) {
    const r = v.race;
    return (
      <View style={box}>
        <Text style={label(k)}>RACE</Text>
        <Text style={big}>
          {ord(r.place)}
          <Text style={{ fontFamily: F.mono, fontSize: 18 * k, color: C.gray }}> / {r.of}</Text>
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 8 * k }}>
          <Pair k={k} name="AHEAD" value={r.ahead === null ? "--" : `−${secs(r.ahead)} S`} />
          <Pair k={k} name="BEHIND" value={r.behind === null ? "--" : `+${secs(r.behind)} S`} />
          {r.pb !== null ? <Pair k={k} name="PB" value={`${r.pb >= 0 ? "+" : "−"}${secs(Math.abs(r.pb))} S`} /> : null}
        </View>
      </View>
    );
  }
  if (v.crawl) {
    const c = v.crawl;
    const hp = Math.max(0, Math.min(100, c.hp));
    return (
      <View style={box}>
        <Text style={label(k)}>DUNGEON</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          <Pair k={k} name="FLOOR" value={String(c.floor + 1)} big />
          <Pair k={k} name="ROOM" value={c.rooms > 0 ? `${Math.min(c.room + 1, c.rooms)}/${c.rooms}` : String(c.room + 1)} big />
          <Pair k={k} name="KOS" value={fmtInt(c.ko)} big />
        </View>
        <Text style={[label(k), { marginTop: 10 * k }]}>HEALTH {hp}</Text>
        <View style={{ height: 14 * k, borderRadius: 7 * k, backgroundColor: C.pale, overflow: "hidden", marginTop: 6 * k }}>
          <View style={{ width: `${hp}%`, height: "100%", backgroundColor: C.ink }} />
        </View>
      </View>
    );
  }
  if (v.club) {
    return (
      <View style={box}>
        <Text style={label(k)}>ROW CLUB</Text>
        <Text style={big}>
          {ord(v.club.place)}
          <Text style={{ fontFamily: F.mono, fontSize: 18 * k, color: C.gray }}> / {v.club.of}</Text>
        </Text>
      </View>
    );
  }
  return null;
}

function Pair({ name, value, k, big }: { name: string; value: string; k: number; big?: boolean }) {
  return (
    <View style={{ minWidth: 120 * k, paddingRight: 18 * k, paddingVertical: 6 * k }}>
      <Text style={label(k)}>{name}</Text>
      <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: (big ? 44 : 30) * k, lineHeight: (big ? 50 : 36) * k, color: C.ink, fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
    </View>
  );
}

function Note({ text }: { text: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.paper, padding: 28, alignItems: "center" }}>
      {text ? <Text style={{ fontFamily: F.sans, fontSize: 16, color: C.gray, textAlign: "center" }}>{text}</Text> : null}
    </View>
  );
}

/* THE WATCH SCREEN'S TAG: the telemetry mark (ui.tsx TelemetryMark), LIVE TELEMETRY with a white dot
 * pulsing; FINISHED, still. Black, not the blue: it does nothing when pressed. */
function LiveTelemetry({ live, k }: { live: boolean; k: number }) {
  const pulse = usePulse(live);
  const d = 6 * k;
  return <TelemetryMark k={k} word={live ? "LIVE TELEMETRY" : "FINISHED"} lead={live ? <Animated.View style={{ width: d, height: d, borderRadius: d, backgroundColor: "#FFFFFF", opacity: pulse }} /> : null} />;
}

function usePulse(live: boolean): Animated.Value {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!live) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [live, pulse]);
  return pulse;
}

/* LIVE, its dot pulsing; or FINISHED, still. The accent and what sits on
 * it, so the dark look stays monochrome. */
export function LiveTag({ live = true, k = 1, small }: { live?: boolean; k?: number; small?: boolean }) {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!live) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [live, pulse]);
  const size = (small ? 9 : 12) * k;
  return (
    <View accessibilityLabel={live ? "Live" : "Finished"} style={{ flexDirection: "row", alignItems: "center", gap: 5 * k, backgroundColor: live ? C.accent : C.pale, borderRadius: 4 * k, paddingHorizontal: (small ? 5 : 9) * k, paddingVertical: (small ? 1.5 : 4) * k }}>
      {live ? <Animated.View style={{ width: size * 0.62, height: size * 0.62, borderRadius: size, backgroundColor: C.onAccent, opacity: pulse }} /> : null}
      <Text style={{ fontFamily: F.monoBold, fontSize: size, letterSpacing: 1.4, color: live ? C.onAccent : C.gray }}>{live ? "LIVE" : "FINISHED"}</Text>
    </View>
  );
}

/* ROWING NOW, across the top of the feed: everybody on the water this
 * minute, their face with LIVE under it and their meters. Nothing at all
 * when nobody is. A press opens them, watched. */
export function RowingNow({ on, onWatch }: { on: boolean; onWatch: (num: number) => void }) {
  const rowers = useLiveNow(on);
  const [wide, setWide] = useState({ view: 0, content: 0 });
  if (!rowers.length) return null;
  const FACE = 60;
  const overflow = wide.content > wide.view + 1;
  return (
    <View style={{ paddingTop: 10 }}>
      <Text style={{ fontFamily: F.monoBold, fontSize: 10, letterSpacing: 2, color: C.gray, paddingHorizontal: 14 }}>ROWING NOW</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setWide((w) => ({ ...w, view: e.nativeEvent.layout.width }))}
        onContentSizeChange={(cw) => setWide((w) => ({ ...w, content: cw }))}
        onTouchStart={() => {
          if (overflow) scrub.on = true;
        }}
        onTouchEnd={() => {
          scrub.on = false;
        }}
        onTouchCancel={() => {
          scrub.on = false;
        }}
        contentContainerStyle={{ paddingHorizontal: 10, paddingTop: 8, paddingBottom: 8, gap: 6 }}
      >
        {rowers.map((r) => (
          <Pressable key={r.rowerNumber} accessibilityRole="button" accessibilityLabel={`${r.me ? "You" : r.name}, rowing now, ${fmtInt(r.m)} meters. Watch live.`} onPress={() => onWatch(r.rowerNumber)} style={({ pressed }) => ({ width: FACE + 16, alignItems: "center", opacity: pressed ? 0.6 : 1 })}>
            <View style={{ width: FACE + 8, height: FACE + 8, borderRadius: (FACE + 8) / 2, borderWidth: 2.5, borderColor: C.accent, alignItems: "center", justifyContent: "center" }}>
              <Avatar uri={r.avatar} name={r.name} num={r.numStr} size={FACE} />
            </View>
            <View style={{ marginTop: -9 }}>
              <LiveTag small />
            </View>
            <Text numberOfLines={1} style={{ fontFamily: F.monoBold, fontSize: 10, color: C.ink, marginTop: 4, fontVariant: ["tabular-nums"] }}>
              {fmtInt(r.m)} M
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
