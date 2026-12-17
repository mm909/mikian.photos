import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Modal, Platform, Pressable, ScrollView, StatusBar, Text, TextInput, View, useWindowDimensions } from "react-native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { SITE, api } from "../api";
import { setRoomMonitor, useErgNow, useRaceLive } from "../erg/raceDayLive";
import { copyLink } from "../files";
import { BACKYARD_PATH, backyardKick, openBackyard, openBackyardSheet, useBackyard, useBackyardList, yardNow, type YardLine, type YardMark, type YardPage, type YardRower, type YardView } from "../live/backyard";
import { SwipeBack } from "../live/SwipeBack";
import { turnFree } from "../orient";
import { SafeAreaView } from "../safe";
import { C, F, fmtInt, isDark } from "../theme";
import { holdTouches, useModalHold } from "../ui";
import { Seg, When, clock, dist } from "./Lobbies";
import { Beat } from "./RaceRoom";
import { Chip, Line, RoomSheet } from "./RoomSheet";
import { RaceMonitor } from "./RowScreen";

/* THE BACKYARD ROW (owner, 2026-12-17: "rowing 10,000 meters on the hour every hour for as long as you can";
 * "what does the viewer see?"; "track like how many meters people have rowed like during this session").
 * ROW DEV'S ALONE until it is whole and he says so (live/backyard.ts).
 *
 *   THE PAGE      white on black, as a race's room. First the clock (the start, the yard's end, or the rest
 *                 left), then this rower's yards, what everyone has rowed together, and the rowers.
 *   ROWING        the app's own monitor (RowScreen.tsx RaceMonitor), the yard and what is left of the hour on
 *                 its bar, the rowers a swipe away. The PM5 is set to the yard by itself before every gun;
 *                 home, the row logs itself as any 10K does, and the page is back with the rest on it.
 *   BackyardRoot  at the app's root: the page, the sheet that hosts one, and the word to the site every three
 *                 seconds while this rower is in one, whatever screen they are on. */

const K = { bg: "#000000", ink: "#F5F5F5", gray: "#8C8C8C", dim: "#5c5c5c", line: "#262626", red: "#ff3b30", green: "#7CE38B", warn: "#ff8a80" };
const mono = (size: number, color = K.gray, track = 0.14) => ({ fontFamily: F.mono, fontSize: size, letterSpacing: size * track, color, textTransform: "uppercase" as const });
const ORIENT = ["portrait", "landscape-left", "landscape-right"] as ("portrait" | "landscape-left" | "landscape-right")[];
const two = (n: number) => String(n).padStart(2, "0");
const toGo = (s: number) => {
  const v = Math.max(0, Math.ceil(s));
  if (v >= 86_400) return `${Math.floor(v / 86_400)} d ${Math.floor((v % 86_400) / 3600)} h`;
  return v >= 3600 ? `${Math.floor(v / 3600)}:${two(Math.floor((v % 3600) / 60))}:${two(v % 60)}` : `${Math.floor(v / 60)}:${two(v % 60)}`;
};
const took = (s: number) => toGo(Math.round(s));
const everyWords = (m: number) => (m === 60 ? "hour" : m % 60 === 0 ? `${m / 60} hours` : `${m} min`);

/* ---------------------------------------------------------------- at the root */

const SAY_MS = 3000;
/* The piece goes to the PM5 this long before the gun, and not in the last five seconds. */
const SET_S = 90;
/* A piece begun this long before a yard's gun is that yard's. */
const EARLY_S = 60;

export function BackyardRoot() {
  const on = useBackyardList();
  const st = useBackyard();
  /* The page open, else the one this rower is in, on or about to start. */
  const mine = st.list.find((y) => y.mine && (y.state === "on" || (y.state === "waiting" && y.startsAt - Date.now() < 10 * 60_000)));
  const id = st.open ?? mine?.id ?? null;
  return on ? (
    <>
      {id ? <Session key={id} id={id} open={st.open === id} /> : null}
      {st.sheet ? <HostSheet list={st.list} /> : null}
    </>
  ) : null;
}

function Session({ id, open }: { id: string; open: boolean }) {
  const erg = useErgNow();
  const { setPiece } = useRaceLive();
  const [page, setPage] = useState<YardPage | null>(null);
  const [gone, setGone] = useState("");
  const skew = useRef(0);
  const [, tick] = useState(0);
  const have = (p: YardPage, sent: number) => {
    skew.current = p.view.now - (sent + Date.now()) / 2;
    setPage(p);
    setGone("");
  };
  const read = async () => {
    const sent = Date.now();
    try {
      have(await api<YardPage>(`${BACKYARD_PATH}?id=${id}`), sent);
    } catch (e) {
      setGone(e instanceof Error ? e.message : "No connection.");
    }
  };
  const act = async (body: Record<string, unknown>): Promise<string> => {
    const sent = Date.now();
    try {
      const r = await api<Partial<YardPage>>(BACKYARD_PATH, { body: { id, ...body } });
      if (r.view) have(r as YardPage, sent);
      backyardKick();
      return "";
    } catch (e) {
      return e instanceof Error ? e.message : "That didn't work.";
    }
  };

  const v = page?.view ?? null;
  const me = v?.rowers.find((r) => r.k === page?.me) ?? null;
  const at = v ? yardNow(v, Date.now() + skew.current) : null;
  const inIt = !!me && !me.left && !me.out;
  const ergOn = erg?.phase === "live";

  /* EVERY SECOND: the piece to the PM5 before a gun, and this rower's word to the site. All of it off refs, so
     one clock does it whatever is drawn. */
  const now = useRef({ v, me, inIt, erg, setPiece });
  now.current = { v, me, inIt, erg, setPiece };
  const setFor = useRef("");
  const said = useRef(0);
  const asked = useRef(0);
  const lastM = useRef(0);
  /* The yard the piece on the monitor is, once it has been seen moving within it. */
  const mineN = useRef(0);
  const [doneN, setDoneN] = useState(0);
  const busy = useRef(false);
  useEffect(() => {
    const step = async () => {
      tick((x) => x + 1);
      if (busy.current) return;
      busy.current = true;
      try {
        const c = now.current;
        if (c.v && c.inIt && c.erg && c.erg.phase === "live") {
          const y = yardNow(c.v, Date.now() + skew.current);
          const e = c.erg;
          const l = e.live;
          const onYard = y.state === "on" && c.me?.marks[y.n - 1] !== "good";
          /* THE PIECE. Before a gun, the yard to come (not over a yard still being rowed); in a yard with
             nothing rowed yet (they came in late), this one. */
          const coming = y.state === "waiting" ? 1 : y.state === "on" && y.n < c.v.yards ? y.n + 1 : 0;
          const rowingThis = onYard && mineN.current === y.n && !l.ended;
          const want = coming && y.left <= SET_S && y.left > 5 && !rowingThis ? coming : onYard && mineN.current !== y.n && (l.meters < 1 || l.ended) ? y.n : 0;
          const key = `${want}|${e.name}`;
          if (want && setFor.current !== key) {
            setFor.current = key;
            if (l.meters >= 1) await e.next();
            lastM.current = 0;
            if (!e.demo) await c.setPiece?.({ kind: "distance", meters: c.v.meters }).catch(() => void (setFor.current = ""));
          }
          /* A demo rower (the web build, a phone with no PM5) pulls at the gun, in the short made-up one only. */
          if (e.demo && c.v.sim && onYard && mineN.current !== y.n && (l.meters < 1 || l.ended || !e.dummy)) {
            if (e.dummy) e.rowDummy({ kind: "distance", meters: c.v.meters });
            else e.startDemo(c.v.meters, 1);
            mineN.current = y.n;
            lastM.current = 0;
            return;
          }
          /* THE WORD: the meters of a piece begun for this yard, never one left on the monitor from the last. */
          if (onYard) {
            if (l.meters >= 1 && l.meters > lastM.current && l.elapsedS <= y.since + EARLY_S) mineN.current = y.n;
            const home = l.ended && l.meters >= c.v.meters - 1;
            if (mineN.current === y.n && l.meters >= 1 && (!e.demo || c.v.sim) && (home || Date.now() - said.current >= SAY_MS)) {
              const sent = Date.now();
              said.current = sent;
              asked.current = sent;
              have(await api<YardPage>(BACKYARD_PATH, { body: { action: "beat", id, n: y.n, m: home ? c.v.meters : l.meters, pace: l.pace, spm: l.spm } }), sent);
            }
          }
          lastM.current = l.meters;
        }
        /* Everyone else's, every three seconds (slower with the page down). */
        if (Date.now() - asked.current >= (open ? SAY_MS : 15_000)) {
          asked.current = Date.now();
          await read();
        }
      } catch {
        /* the next one says it */
      } finally {
        busy.current = false;
      }
    };
    void step();
    const t = setInterval(() => void step(), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, open]);

  if (!open) return null;
  return <Page page={page} at={at} me={me} inIt={inIt} ergOn={ergOn} gone={gone} act={act} rowing={!!at && at.state === "on" && mineN.current === at.n && doneN !== at.n} onDone={() => at && setDoneN(at.n)} />;
}

/* ---------------------------------------------------------------- the page */

type At = ReturnType<typeof yardNow>;
type Act = (b: Record<string, unknown>) => Promise<string>;
function Page({ page, at, me, inIt, ergOn, gone, act, rowing, onDone }: { page: YardPage | null; at: At | null; me: YardRower | null; inIt: boolean; ergOn: boolean; gone: string; act: Act; /* On the water in this yard, its result not yet put away. */ rowing: boolean; onDone: () => void }) {
  const v = page?.view ?? null;
  const erg = useErgNow();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const [menu, setMenu] = useState(false);
  /* The yard whose monitor was put away with ← BACK; the next yard opens on the monitor again. */
  const [look, setLook] = useState(0);
  const out = useRef<(() => void) | null>(null);
  useModalHold();
  useEffect(() => {
    void activateKeepAwakeAsync("backyard").catch(() => null);
    const free = turnFree();
    return () => {
      void deactivateKeepAwake("backyard").catch(() => null);
      free();
    };
  }, []);
  const monitor = rowing && inIt && ergOn && !!erg && !!at && look !== at.n;
  useEffect(() => {
    setRoomMonitor(monitor);
    return () => {
      setRoomMonitor(false);
    };
  }, [monitor]);
  const close = () => openBackyard(null);
  const gun = !!at && !!v && (at.state === "waiting" || (at.state === "on" && at.n < v.yards));
  const beat = at && gun && at.left <= 3 ? Math.ceil(at.left) : at?.state === "on" && at.since < 1.5 ? 0 : null;
  const entered = useRef(false);
  const enter = !entered.current;
  entered.current = true;

  if (monitor && v && at)
    return (
      <Modal visible animationType="none" presentationStyle="fullScreen" supportedOrientations={ORIENT} onRequestClose={() => setLook(at.n)}>
        <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: C.paper }}>
          <RaceMonitor
            erg={erg!}
            badge={`Yard ${at.n} · ${toGo(at.left)}`}
            onBack={() => setLook(at.n)}
            onDone={onDone}
            page={
              <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: 30 }}>
                <Together v={v} ink={C.ink} gray={C.gray} />
                <Rowers v={v} at={at} me={page?.me ?? ""} ink={C.ink} gray={C.gray} line={C.line} />
              </ScrollView>
            }
          />
          {beat === 0 ? <Beat beat={0} /> : null}
        </SafeAreaView>
      </Modal>
    );

  const clockWords = !at || !v ? " " : at.state === "waiting" ? `Starts in · ${clock(v.startsAt)}` : at.state === "over" ? "Finished" : me?.marks[at.n - 1] === "good" ? (at.n < v.yards ? `Rest · yard ${at.n + 1} in` : "Last yard ends in") : `Yard ${at.n} of ${v.yards} · time left`;
  const top = (
    <>
      <Text style={mono(11)}>{clockWords}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 76, lineHeight: 84, color: K.ink, fontVariant: ["tabular-nums"] }}>{!at || !v ? " " : at.state === "over" ? `${v.goodYards} yards` : toGo(at.left)}</Text>
      {v ? (
        <View style={{ marginTop: 2 }}>
          <Text numberOfLines={2} style={{ fontFamily: F.black, fontSize: 24, lineHeight: 28, color: K.ink, textTransform: "uppercase" }}>{v.title}</Text>
          <Text style={[mono(11, K.gray, 0.08), { marginTop: 4 }]}>{`${fmtInt(v.meters)} m every ${everyWords(v.everyMin)} · ${v.strict ? "Last standing" : "Come and go"}`}</Text>
        </View>
      ) : null}
      {v && at ? <MyYards v={v} at={at} me={me} inIt={inIt} /> : null}
      {v ? <Together v={v} ink={K.ink} gray={K.gray} /> : null}
    </>
  );
  const field = v && at ? <Rowers v={v} at={at} me={page?.me ?? ""} ink={K.ink} gray={K.gray} line={K.line} /> : gone ? <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.gray, marginTop: 24 }}>{gone}</Text> : <ActivityIndicator color={K.ink} style={{ marginTop: 40 }} />;
  const foot = v && at && at.state !== "over" ? <Foot v={v} at={at} me={me} inIt={inIt} rowing={rowing} act={act} onMonitor={() => setLook(0)} /> : null;

  return (
    <Modal visible transparent animationType="none" supportedOrientations={ORIENT} onRequestClose={() => (menu ? setMenu(false) : (out.current ?? close)())}>
      <StatusBar barStyle="light-content" />
      <SwipeBack enter={enter} goRef={out} onGone={close} bg={K.bg}>
        <SafeAreaView {...holdTouches} style={{ flex: 1, backgroundColor: K.bg }}>
          <View style={{ height: 50, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => (out.current ?? close)()} hitSlop={10} style={{ minWidth: 44, height: 44, justifyContent: "center", paddingHorizontal: 6 }}>
              <Text style={{ fontSize: 24, color: K.ink }}>×</Text>
            </Pressable>
            <Text style={mono(10, at?.state === "on" ? K.red : K.gray, 0.2)}>{at?.state === "on" ? "● Live" : at?.state === "over" ? "Finished" : "Backyard row"}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Its menu" onPress={() => setMenu(true)} hitSlop={8} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "flex-end", justifyContent: "center", paddingRight: 6, gap: 5, opacity: pressed ? 0.6 : 1 })}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={{ width: 22, height: 2.5, borderRadius: 1.5, backgroundColor: K.ink }} />
              ))}
            </Pressable>
          </View>
          {wide ? (
            <View style={{ flex: 1, flexDirection: "row", gap: 24, paddingHorizontal: 24 }}>
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }}>
                {top}
                <View style={{ marginTop: 16 }}>{foot}</View>
              </ScrollView>
              <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ paddingBottom: 16 }}>{field}</ScrollView>
            </View>
          ) : (
            <>
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, width: "100%", maxWidth: 760, alignSelf: "center" }}>
                {top}
                {field}
              </ScrollView>
              {foot ? <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderColor: K.line }}>{foot}</View> : null}
            </>
          )}
          {beat !== null && inIt ? <Beat beat={beat} /> : null}
        </SafeAreaView>
        {menu && page ? <Menu page={page} act={act} onClose={() => setMenu(false)} /> : null}
      </SwipeBack>
    </Modal>
  );
}

/* THIS ROWER'S YARDS: one box each. Good is filled green, missed struck red, the one on fills as it is rowed. */
function MyYards({ v, at, me, inIt }: { v: YardView; at: At; me: YardRower | null; inIt: boolean }) {
  const marks: YardMark[] = me?.marks ?? Array.from({ length: v.yards }, (_, i) => (at.state === "waiting" || (at.state === "on" && i + 1 >= at.n) ? "next" : "none"));
  return (
    <View style={{ marginTop: 18 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {marks.map((m, i) => (
          <View
            key={i}
            accessible
            accessibilityLabel={`Yard ${i + 1}, ${m === "good" ? "good" : m === "missed" ? "missed" : m === "now" ? "on now" : m === "next" ? "to come" : "not rowed"}`}
            style={{ flexGrow: 1, flexBasis: 40, maxWidth: 96, height: 46, borderRadius: 9, overflow: "hidden", borderWidth: 1.5, borderColor: m === "good" ? K.green : m === "missed" ? K.red : m === "now" ? K.ink : K.line, backgroundColor: m === "good" ? K.green : "transparent", alignItems: "center", justifyContent: "center" }}
          >
            {m === "now" && me ? <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.min(100, (me.m / v.meters) * 100)}%`, backgroundColor: "#3a3a3a" }} /> : null}
            <Text style={{ fontFamily: F.black, fontSize: 17, color: m === "good" ? "#000" : m === "missed" ? K.red : m === "now" ? K.ink : K.dim, textDecorationLine: m === "missed" ? "line-through" : "none" }}>{i + 1}</Text>
          </View>
        ))}
      </View>
      {me && me.total ? <Text style={[mono(11, K.ink, 0.06), { marginTop: 8 }]}>{`${me.good} good ${me.good === 1 ? "yard" : "yards"} · ${fmtInt(me.total)} m`}</Text> : null}
      {me?.out ? <Text style={[mono(11, K.warn, 0.08), { marginTop: 8 }]}>You're out</Text> : me?.left && !inIt ? <Text style={[mono(11, K.gray, 0.08), { marginTop: 8 }]}>You're sitting out</Text> : null}
    </View>
  );
}

/* WHAT EVERYONE HAS ROWED, TOGETHER (owner: "how many meters we've collectively rowed"). */
function Together({ v, ink, gray }: { v: YardView; ink: string; gray: string }) {
  return (
    <View style={{ marginTop: 20 }}>
      <Text style={mono(11, gray)}>Rowed together</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 46, lineHeight: 52, color: ink, fontVariant: ["tabular-nums"] }}>{`${fmtInt(v.together)} m`}</Text>
    </View>
  );
}

/* THE ROWERS: home first, then by meters. Their yards as small squares; at the right this yard's meters, or
   the time they came home in. */
function Rowers({ v, at, me, ink, gray, line }: { v: YardView; at: At; me: string; ink: string; gray: string; line: string }) {
  const n = v.rowers.filter((r) => !r.left).length;
  const lit = ink === K.ink || isDark();
  const good = lit ? K.green : "#1f8a3b";
  const bad = lit ? K.red : "#c62828";
  return (
    <View style={{ marginTop: 18 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
        <Text style={mono(11, gray)}>Rowers</Text>
        <Text style={mono(11, ink, 0.1)}>{v.onWater ? `${v.onWater} rowing · ${n} in` : `${n} in`}</Text>
      </View>
      <View style={{ borderTopWidth: 1, borderColor: line }}>
        {v.rowers.map((r) => {
          const off = r.out || r.left;
          const m = r.on ? Math.min(v.meters, r.m + (r.pace > 0 ? (500 / r.pace) * Math.min(5, r.age) : 0)) : r.m;
          return (
            <View key={r.k} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 54, borderBottomWidth: 1, borderColor: line, opacity: off ? 0.5 : 1 }}>
              <View style={{ flex: 1, paddingVertical: 8 }}>
                <Text numberOfLines={1} style={{ fontFamily: r.k === me ? F.black : F.bold, fontSize: 16, color: ink }}>{r.name}</Text>
                <View style={{ flexDirection: "row", gap: 3, marginTop: 5, flexWrap: "wrap" }}>
                  {r.marks.map((x, i) => (
                    <View key={i} style={{ width: 15, height: 7, borderRadius: 2, borderWidth: x === "good" || x === "missed" ? 0 : 1, borderColor: x === "now" ? ink : line, backgroundColor: x === "good" ? good : x === "missed" ? bad : "transparent" }} />
                  ))}
                </View>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ fontFamily: F.black, fontSize: 18, color: ink, fontVariant: ["tabular-nums"] }}>{r.out ? "Out" : r.left ? "Left" : r.home !== null ? took(r.home) : at.state === "on" ? (r.m > 0 ? `${fmtInt(Math.round(m))} m` : "Resting") : `${fmtInt(r.total)} m`}</Text>
                <Text style={[mono(10, gray, 0.06), { marginTop: 1 }]}>{r.home !== null && !off ? "home" : r.on && r.pace > 0 ? `${took(r.pace)} · ${r.spm} spm` : `${r.good} good`}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* THE FOOT, one thing to do at a time: join; connect; the monitor. */
function Foot({ v, at, me, inIt, rowing, act, onMonitor }: { v: YardView; at: At; me: YardRower | null; inIt: boolean; rowing: boolean; act: Act; onMonitor: () => void }) {
  const erg = useErgNow();
  const s = useRaceLive();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  const [asked, setAsked] = useState(false);
  const on = erg?.phase === "live";
  const go = async (action: string) => {
    setBusy(true);
    setSaid(await act({ action }));
    setBusy(false);
  };
  const line = said ? <Text style={[mono(10, K.warn, 0.06), { marginTop: 10 }]}>{said}</Text> : null;
  if (!inIt) {
    if (me?.out || (v.strict && at.state === "on")) return <Text style={[mono(11, K.gray, 0.1), { textAlign: "center", paddingVertical: 6 }]}>You're watching</Text>;
    return (
      <View>
        <Big label={busy ? "One moment" : me?.left ? "Come back in" : at.state === "on" ? `Join at yard ${at.n}` : "Join"} onPress={() => void go("join")} />
        {line}
      </View>
    );
  }
  const looking = asked && s.phase === "scanning";
  return (
    <View style={{ gap: 10 }}>
      {rowing && on ? (
        <Big label="Monitor" onPress={onMonitor} />
      ) : on ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: K.green }} />
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: K.ink }}>{erg?.demo ? "Demo rower" : erg?.name || "PM5"}</Text>
          <Text style={mono(10, K.green, 0.1)}>Connected</Text>
        </View>
      ) : looking || s.phase === "connecting" ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 30 }}>
            <ActivityIndicator color={K.ink} />
            <Text style={{ fontFamily: F.sans, fontSize: 15, color: K.ink }}>{s.phase === "connecting" ? "Connecting" : s.found.length ? "Tap your PM5" : "Press Connect on the PM5"}</Text>
          </View>
          {s.phase === "scanning"
            ? s.found.map((d) => (
                <Pressable key={d.id} accessibilityRole="button" onPress={() => s.pick?.(d)} style={({ pressed }) => ({ paddingVertical: 12, borderTopWidth: 1, borderColor: K.line, opacity: pressed ? 0.6 : 1 })}>
                  <Text style={{ fontFamily: F.bold, fontSize: 17, color: K.ink }}>{d.name}</Text>
                </Pressable>
              ))
            : null}
        </>
      ) : (
        <Big
          label="Connect your rower"
          onPress={() => {
            setAsked(true);
            if (s.phase !== "scanning" && s.phase !== "connecting") s.connect?.();
          }}
        />
      )}
      {s.error2 ? <Text style={mono(10, K.warn, 0.06)}>{s.error2}</Text> : null}
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 28 }}>
        {!on && v.sim && erg ? <Small label="Demo rower" onPress={() => (setAsked(false), erg.startDemo(v.meters, 0))} /> : null}
        {rowing ? null : <Small label={busy ? "One moment" : v.strict ? "Drop out" : "Sit out"} onPress={() => void go("leave")} />}
      </View>
      {line}
    </View>
  );
}

/* THE MENU: the code, the stream's two addresses, and the host's: how many yards, and cancel. */
function Menu({ page, act, onClose }: { page: YardPage; act: Act; onClose: () => void }) {
  const v = page.view;
  const [copied, setCopied] = useState("");
  const [sure, setSure] = useState(false);
  const [said, setSaid] = useState("");
  const link = (label: string, path: string) => (
    <Line
      label={label}
      right={
        <>
          <Chip label={copied === label ? "Copied" : "Copy"} fill onPress={() => void copyLink(`${SITE}${path}`).then(() => setCopied(label))} />
          <Chip label="Open" onPress={() => void Linking.openURL(`${SITE}${path}`).catch(() => null)} />
        </>
      }
    />
  );
  return (
    <RoomSheet onClose={onClose}>
      {(close) => (
        <>
          <Text style={[mono(11, K.ink, 0.2), { marginBottom: 4 }]}>{`Code ${v.code}`}</Text>
          {link("Stream, full screen", page.screen.tv)}
          {link("Stream, over video", page.screen.overlay)}
          {page.host && v.state !== "over" ? (
            <Line
              label="Yards"
              right={
                <>
                  <Chip label="−" onPress={() => void act({ action: "edit", yards: v.yards - 1 }).then(setSaid)} />
                  <Text style={{ width: 34, textAlign: "center", fontFamily: F.black, fontSize: 18, color: K.ink }}>{v.yards}</Text>
                  <Chip label="+" onPress={() => void act({ action: "edit", yards: v.yards + 1 }).then(setSaid)} />
                </>
              }
            />
          ) : null}
          {page.host ? (
            <Line
              label={sure ? "Sure? Cancel it" : "Cancel it"}
              color={K.red}
              onPress={() => {
                if (!sure) return setSure(true);
                void act({ action: "cancel" }).then((bad) => (bad ? setSaid(bad) : close(() => openBackyard(null))));
              }}
            />
          ) : null}
          {said ? <Text style={[mono(10, K.warn, 0.06), { marginTop: 10 }]}>{said}</Text> : null}
        </>
      )}
    </RoomSheet>
  );
}

function Big({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 50, borderRadius: 12, backgroundColor: K.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
      <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: 16, color: K.bg, textTransform: "uppercase" }}>{label}</Text>
    </Pressable>
  );
}
function Small({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => ({ height: 34, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text style={mono(11, K.gray, 0.12)}>{label}</Text>
    </Pressable>
  );
}

/* ---------------------------------------------------------------- the card and the bar */

const whenOf = (ms: number) => `${new Date(ms).toDateString() === new Date().toDateString() ? "Today" : new Date(ms).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })} · ${clock(ms)}`;

/* ONE OF THEM, AS A CARD: black, as race day's. The events tab's races side and the sheet below. */
export function BackyardCard({ y, width }: { y: YardLine; width?: number }) {
  const at = yardNow(y, Date.now());
  const on = at.state === "on";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${y.title}, backyard row`} onPress={() => openBackyard(y.id)} style={({ pressed }) => ({ width, borderRadius: 16, backgroundColor: "#000", borderWidth: isDark() ? 1.5 : 0, borderColor: K.ink, padding: 16, marginBottom: 14, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={mono(10, on ? K.red : K.gray, 0.16)}>{on ? "● Live" : "Backyard row"}</Text>
        <Text style={mono(10, K.ink, 0.1)}>{at.state === "over" ? "Finished" : on ? `Yard ${at.n} of ${y.yards}` : whenOf(y.startsAt)}</Text>
      </View>
      <Text numberOfLines={2} style={{ fontFamily: F.black, fontSize: 24, lineHeight: 28, color: K.ink, marginTop: 6 }}>{y.title}</Text>
      <Text style={{ fontFamily: F.bold, fontSize: 14, color: K.ink, marginTop: 4 }}>{y.together ? `${fmtInt(y.together)} m together` : `${dist(y.meters)} every ${everyWords(y.everyMin)}, ${y.yards} times`}</Text>
      <Text style={[mono(10, K.gray, 0.08), { marginTop: 6 }]}>{`${y.rowers} ${y.rowers === 1 ? "rower" : "rowers"}${y.mine ? ` · ✓ You're in${y.good ? ` · ${y.good} good` : ""}` : ""}`}</Text>
    </Pressable>
  );
}

/* THE BAR, over the tab bar, while this rower is in one: where the hour is; a press is its page. */
export function BackyardBar() {
  const st = useBackyard();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const y = st.list.find((x) => x.mine && x.state !== "over" && (x.state === "on" || x.startsAt - Date.now() < 10 * 60_000));
  if (!y || st.open) return null;
  const at = yardNow(y, Date.now());
  if (at.state === "over") return null;
  const words = { fontFamily: F.monoBold, fontSize: 12, letterSpacing: 2, color: "#FFFFFF", textTransform: "uppercase" as const, fontVariant: ["tabular-nums" as const] };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Back to ${y.title}`} onPress={() => openBackyard(y.id)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, backgroundColor: isDark() ? "rgba(56,56,56,0.94)" : "rgba(21,23,26,0.94)", borderRadius: 23, paddingHorizontal: 18, height: 46, marginBottom: 8, opacity: pressed ? 0.85 : 1 })}>
      <Text numberOfLines={1} style={[words, { flexShrink: 1 }]}>
        <Text style={{ color: at.state === "on" ? K.red : C.accentLight }}>● </Text>
        {at.state === "on" ? `Yard ${at.n} of ${y.yards} · ${toGo(at.left)}` : `Yard 1 in ${toGo(at.left)}`}
      </Text>
      <Text style={words}>OPEN →</Text>
    </Pressable>
  );
}

/* ---------------------------------------------------------------- hosting one */

const YARDS_MAX = 24;
const HOUR = 3_600_000;
/* HOSTING ONE is as starting a race is (owner): when it starts, how many, who may come and go, its name.
   The ones on or to come are over it. */
function HostSheet({ list }: { list: YardLine[] }) {
  const [at, setAt] = useState(() => Math.ceil((Date.now() + 5 * 60_000) / HOUR) * HOUR);
  const [yards, setYards] = useState(5);
  const [strict, setStrict] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const near = list.filter((y) => y.state !== "over");
  const close = () => openBackyardSheet(false);
  const go = async (sim: boolean) => {
    if (!sim && at < Date.now() - 60_000) return setBad("That time has passed.");
    setBusy(true);
    setBad("");
    try {
      const b = sim ? { title: "Backyard row · Sim", startsAt: Date.now() + 40_000, everyMin: 3, meters: 500, yards: 4, strict, sim: true } : { title: title.trim() || "Backyard row", startsAt: at, everyMin: 60, meters: 10_000, yards, strict };
      const r = await api<{ id: string }>(BACKYARD_PATH, { body: { action: "open", ...b } });
      backyardKick();
      close();
      /* The sheet gone first: one Modal going while another comes is a race iOS can lose. */
      setTimeout(() => openBackyard(r.id), Platform.OS === "web" ? 50 : 500);
    } catch (e) {
      setBad(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  };
  const lab = { fontFamily: F.mono, fontSize: 11, letterSpacing: 1.4, color: C.gray, textTransform: "uppercase" as const };
  const step = (label: string, by: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={by > 0 ? "One more yard" : "One yard fewer"} onPress={() => setYards((n) => Math.max(1, Math.min(YARDS_MAX, n + by)))} hitSlop={4} style={({ pressed }) => ({ width: 50, height: 46, borderRadius: 12, borderWidth: 1, borderColor: C.ink, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ fontFamily: F.black, fontSize: 22, lineHeight: 26, color: C.ink }}>{label}</Text>
    </Pressable>
  );
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
            <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, textTransform: "uppercase" }}>Backyard row</Text>
            <Pressable onPress={close} hitSlop={10}>
              <Text style={[lab, { color: C.ink }]}>Cancel</Text>
            </Pressable>
          </View>
          {near.map((y) => (
            <BackyardCard key={y.id} y={y} />
          ))}
          {near.length ? <Text style={{ fontFamily: F.black, fontSize: 19, color: C.ink, marginTop: 10, marginBottom: 12 }}>Host one</Text> : null}
          <Text style={{ fontFamily: F.black, fontSize: 28, lineHeight: 33, color: C.ink }}>10,000 m every hour</Text>
          <View style={{ marginTop: 16 }}>
            <When at={at} onAt={setAt} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 }}>
            {step("−", -1)}
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={{ fontFamily: F.black, fontSize: 24, color: C.ink, fontVariant: ["tabular-nums"] }}>{`${yards} ${yards === 1 ? "yard" : "yards"}`}</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.gray }}>{`${fmtInt(yards * 10_000)} m · ends ${clock(at + yards * HOUR)}`}</Text>
            </View>
            {step("+", 1)}
          </View>
          <Text style={[lab, { marginTop: 20, marginBottom: 6 }]}>Rules</Text>
          <Seg options={[{ v: false, label: "Come and go" }, { v: true, label: "Last standing" }]} value={strict} onPick={setStrict} />
          <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: C.ink, marginTop: 8 }}>{strict ? "Everyone starts at yard 1. Miss a start or the hour and you're out." : "Join any hour, rest any hour. Every 10K inside its hour is a good yard."}</Text>
          <Text style={[lab, { marginTop: 18, marginBottom: 6 }]}>Name</Text>
          <TextInput accessibilityLabel="Name" value={title} onChangeText={(t) => setTitle(t.slice(0, 40))} autoComplete="off" placeholder="Backyard row" placeholderTextColor={C.gray} style={{ height: 46, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, fontFamily: F.bold, fontSize: 16, color: C.ink }} />
          {bad ? <Text style={[lab, { color: C.accent, marginTop: 12 }]}>{bad}</Text> : null}
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => void go(false)} style={({ pressed }) => ({ marginTop: 20, height: 50, borderRadius: 12, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", opacity: busy ? 0.5 : pressed ? 0.8 : 1 })}>
            <Text style={{ fontFamily: F.black, fontSize: 16, color: C.onAccent, textTransform: "uppercase" }}>{busy ? "One moment" : "Host it"}</Text>
          </Pressable>
          {/* ROW DEV'S, TO TRY IT NOW: four yards of 500 m, one every three minutes, ten made-up rowers. */}
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => void go(true)} hitSlop={6} style={({ pressed }) => ({ marginTop: 16, alignItems: "center", opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink, textDecorationLine: "underline" }}>Try a short one: 500 m every 3 min</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
