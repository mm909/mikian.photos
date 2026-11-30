import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { mono } from "../site";
import { C, F } from "../theme";
import { CrawlerPage } from "./Crawler";
import { diveCfg } from "./difficulty";
import { createCrawler, type Crawler } from "./game";
import { gamePaceNow, loadGamePace } from "./pace";
import type { LookPick } from "./palette";
import { INTENT, SKILL_NAME, T, type Act } from "./tune";
import type { Crawled } from "./useCrawler";

/* THE CRAWLER WITHOUT A ROWER (owner, 2026-11-29: "can we build that into executable and let me
 * play it with a controller? ... The goal would be I can play test the game on my computer and see
 * is it fun to play? ... I can say is this possible and fun playing on controller? And then I can
 * take to the rower where the turns are the actual polls"; "We should allow me to choose no option,
 * neutral, and then the shield").
 *
 * The same rules and drawing as the row (game.ts, Crawler.tsx). The turns come on the beat of a
 * stroke rate, as a rower's pulls do, and each turn takes the action picked: the pick STAYS until
 * another is pressed, as a pace held on the erg does, so going from a hit to the shield and back
 * is the same work it is on the rower. The meters come at the pace of the pick, so a hallway is as
 * long as it is on a 2:00 row; the halls can be sped up, the fights keep their own speed.
 *
 *   controller  A hit · B shield · X nothing · LB/RB hall speed · Start pause · Back restart
 *   keyboard    2 or S hit · 3 or D shield · 1 or A nothing · [ ] hall speed · Space pause · R restart
 *
 * The numbers below the game turn the rules while it plays (tune.ts T and INTENT, put back as
 * they were when the page closes), so he can say "slam 18 felt right". Damage is live; health and
 * the shield's turns take effect on a restart.
 *
 * On the web: the app's build at /row100k/app/?playtest (App.tsx); in the app: GAME OPTIONS on
 * the log, "Play without rowing". */

type Knob = { k: string; label: string; get: () => number; set: (v: number) => void; step: number; min: number; max: number; fmt?: (v: number) => string; restart?: boolean };

const HALL_SPEEDS = [1, 2, 4, 8];
const FIGHT_SPEEDS = [0.5, 0.75, 1, 1.5, 2];
const NAME: Record<Act, string> = { none: "Nothing", star: SKILL_NAME.star, ward: SKILL_NAME.ward };
const KEY: Record<Act, string> = { none: "X · 1", star: "A · 2", ward: "B · 3" };

export function Playtest({ onClose }: { onClose?: () => void }) {
  const { width, height } = useWindowDimensions();
  const crawler = useRef<Crawler | null>(null);
  const listeners = useRef(new Set<() => void>());
  const paused = useRef(false);
  const [look, setLook] = useState<LookPick>("auto");
  const [pick, setPickState] = useState<Act>("star");
  const pickRef = useRef<Act>("star");
  const [hold, setHoldState] = useState(false);
  const [hall, setHall] = useState(2);
  const [fight, setFight] = useState(1);
  const [spm, setSpm] = useState(24);
  const [stop, setStop] = useState(false);
  const [, setN] = useState(0);
  const sp = useRef({ hall: 2, fight: 1, spm: 24, stop: false });
  sp.current = { hall, fight, spm, stop };
  const setPick = (a: Act) => {
    pickRef.current = a;
    setPickState(a);
  };

  /* The rules' numbers as they were, put back when the page closes. */
  const saved = useMemo(() => ({ jab: INTENT.jab.hit, slam: INTENT.slam.hit, lastSlam: INTENT.lastSlam, boss: T.boss, roomFit: T.roomFit, shield: T.shieldPulls, mob: INTENT.mob }), []);
  useEffect(
    () => () => {
      INTENT.jab.hit = saved.jab;
      INTENT.slam.hit = saved.slam;
      INTENT.lastSlam = saved.lastSlam;
      INTENT.mob = saved.mob;
      T.boss = saved.boss;
      T.roomFit = saved.roomFit;
      T.shieldPulls = saved.shield;
    },
    [saved],
  );

  const fresh = () => {
    const picked = gamePaceNow();
    crawler.current = createCrawler(diveCfg({ median: typeof picked === "number" ? picked : 120, spm: sp.current.spm, distance: 5000 }));
  };
  const restart = () => {
    fresh();
    setPick("star");
  };

  useEffect(() => {
    loadGamePace()
      .catch(() => null)
      .then(() => fresh());
    let raf = 0,
      last = Date.now(),
      beat = 0,
      drawn = 0;
    const btn: boolean[] = [];
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const c = crawler.current;
      const wall = Date.now();
      const rdt = Math.min(0.25, (wall - last) / 1000);
      last = wall;
      /* the controller, polled: a press on the edge */
      const pads = Platform.OS === "web" && typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = Array.from(pads ?? []).find((p) => p && p.connected);
      if (pad) {
        const down = (i: number) => !!pad.buttons[i]?.pressed;
        const edge = (i: number) => {
          const d = down(i),
            was = btn[i];
          btn[i] = d;
          return d && !was;
        };
        if (edge(0) || edge(12)) setPick("star");
        if (edge(1) || edge(15)) setPick("ward");
        if (edge(2) || edge(13)) setPick("none");
        if (edge(9) || edge(3)) setStop((s) => !s);
        if (edge(8)) restart();
        if (edge(4)) setHall((h) => HALL_SPEEDS[Math.max(0, HALL_SPEEDS.indexOf(h) - 1)]);
        if (edge(5)) setHall((h) => HALL_SPEEDS[Math.min(HALL_SPEEDS.length - 1, HALL_SPEEDS.indexOf(h) + 1)]);
      }
      if (!c || sp.current.stop || paused.current) return;
      const tg = c.target();
      const a = pickRef.current;
      const pace = a === "none" ? tg + 3 : a === "ward" ? tg - T.bombBy : tg;
      const inFight = c.fighting() || c.G.mode === "ko";
      const speed = inFight ? sp.current.fight : sp.current.hall;
      let left = rdt * speed;
      const n = Math.max(1, Math.ceil(left / (1 / 30)));
      const each = left / n;
      const per = 60 / sp.current.spm;
      for (let i = 0; i < n; i++) {
        c.step(each, { dm: (500 / pace) * each, rest: false, ended: false });
        beat += each;
        if (beat >= per) {
          beat -= per;
          c.stroke(pace);
        }
        left -= each;
      }
      if (wall - drawn >= 30) {
        drawn = wall;
        for (const fn of listeners.current) fn();
        setN((k) => (k + 1) % 1e9);
      }
    };
    raf = requestAnimationFrame(frame);
    /* the keyboard, on the web */
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "2" || k === "s") setPick("star");
      else if (k === "3" || k === "d") setPick("ward");
      else if (k === "1" || k === "a") setPick("none");
      else if (k === " ") {
        e.preventDefault();
        setStop((s) => !s);
      } else if (k === "r") restart();
      else if (k === "[") setHall((h) => HALL_SPEEDS[Math.max(0, HALL_SPEEDS.indexOf(h) - 1)]);
      else if (k === "]") setHall((h) => HALL_SPEEDS[Math.min(HALL_SPEEDS.length - 1, HALL_SPEEDS.indexOf(h) + 1)]);
    };
    if (Platform.OS === "web" && typeof window !== "undefined") window.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(raf);
      if (Platform.OS === "web" && typeof window !== "undefined") window.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* A hold, for the phone: press and the pick is that action until let go, then a hit again. */
  const setHold = (v: boolean) => setHoldState(v);

  const crawled: Crawled = useMemo(
    () => ({
      crawler,
      subscribe: (fn) => {
        listeners.current.add(fn);
        return () => {
          listeners.current.delete(fn);
        };
      },
      look,
      setLook: (l: LookPick) => setLook(l),
      again: restart,
      setPaused: (p: boolean) => {
        paused.current = p;
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [look],
  );

  const knobs: Knob[] = [
    { k: "jab", label: "Jab damage", get: () => INTENT.jab.hit, set: (v) => (INTENT.jab.hit = v), step: 1, min: 0, max: 20 },
    { k: "slam", label: "Slam damage", get: () => INTENT.slam.hit, set: (v) => (INTENT.slam.hit = v), step: 1, min: 0, max: 50 },
    { k: "last", label: "Last boss slam ×", get: () => INTENT.lastSlam, set: (v) => (INTENT.lastSlam = v), step: 0.25, min: 1, max: 4, fmt: (v) => v.toFixed(2) },
    { k: "mob", label: "Big mob hits ×", get: () => INTENT.mob, set: (v) => (INTENT.mob = v), step: 0.1, min: 0, max: 2, fmt: (v) => v.toFixed(1) },
    { k: "boss", label: "Boss health", get: () => T.boss, set: (v) => (T.boss = v), step: 1, min: 1, max: 20, restart: true },
    { k: "room", label: "Room health ×", get: () => T.roomFit, set: (v) => (T.roomFit = v), step: 0.05, min: 0.2, max: 2, fmt: (v) => v.toFixed(2), restart: true },
    { k: "shield", label: "Shield turns", get: () => T.shieldPulls, set: (v) => (T.shieldPulls = v), step: 1, min: 1, max: 5 },
  ];
  const changed = knobs.filter((k) => Math.abs(k.get() - (saved as Record<string, number>)[k.k === "last" ? "lastSlam" : k.k === "room" ? "roomFit" : k.k] ) > 1e-9);

  const wide = width >= 900;
  const panelW = wide ? 340 : width;
  const gameW = wide ? width - panelW : width;
  const gameH = wide ? height : Math.round(Math.min(height * 0.62, width * 1.6));
  const c = crawler.current;
  const G = c?.G;

  const chip = (label: string, on: boolean, press: () => void, key?: string) => (
    <Pressable key={key ?? label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={press} style={{ paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 2, borderColor: C.ink, backgroundColor: on ? C.ink : "transparent" }}>
      <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? C.paper : C.ink }}>{label}</Text>
    </Pressable>
  );
  const actBtn = (a: Act) => {
    const on = pick === a;
    const col = a === "star" ? "#2f7d32" : a === "ward" ? "#0077B6" : C.gray;
    return (
      <Pressable
        key={a}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        onPress={() => !hold && setPick(a)}
        onPressIn={() => hold && setPick(a)}
        onPressOut={() => hold && setPick("star")}
        style={{ flex: 1, alignItems: "center", paddingVertical: 14, borderRadius: 10, borderWidth: 3, borderColor: on ? col : C.line, backgroundColor: on ? col : "transparent" }}
      >
        <Text style={{ fontFamily: F.black, fontSize: 18, color: on ? "#fff" : C.ink }}>{NAME[a]}</Text>
        {Platform.OS === "web" ? <Text style={mono(10, false, on ? "#fff" : C.gray, 0.1)}>{KEY[a]}</Text> : null}
      </Pressable>
    );
  };

  const panel = (
    <ScrollView style={{ width: panelW, backgroundColor: C.paper }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, flex: 1 }}>Playtest</Text>
        {onClose ? chip("Close", false, onClose) : null}
      </View>
      <Text style={mono(10, true, C.gray, 0.12)}>EACH TURN</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>{(["none", "star", "ward"] as Act[]).map(actBtn)}</View>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {chip(hold ? "Hold to act" : "Tap to switch", hold, () => setHold(!hold), "hold")}
        {chip(stop ? "Resume" : "Pause", stop, () => setStop(!stop), "pause")}
        {chip("Restart", false, restart, "restart")}
      </View>
      {G ? (
        <Text style={mono(11, false, C.ink, 0.05)}>
          {`${G.mode.toUpperCase()} · floor ${G.fi + 1} · ${Math.round(G.meters)} m · HP ${Math.round(G.hp)} · KO ${G.koN} · shields ${G.casts.ward} · blocked ${G.blocks}`}
        </Text>
      ) : null}
      <Text style={mono(10, true, C.gray, 0.12)}>HALL SPEED</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>{HALL_SPEEDS.map((s) => chip(`${s}×`, hall === s, () => setHall(s), `h${s}`))}</View>
      <Text style={mono(10, true, C.gray, 0.12)}>FIGHT SPEED</Text>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>{FIGHT_SPEEDS.map((s) => chip(`${s}×`, fight === s, () => setFight(s), `f${s}`))}</View>
      <Text style={mono(10, true, C.gray, 0.12)}>{`STROKE RATE · A TURN EVERY ${(60 / spm).toFixed(1)} S`}</Text>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>{[18, 20, 24, 28, 32].map((s) => chip(`${s}`, spm === s, () => setSpm(s), `s${s}`))}</View>
      <Text style={mono(10, true, C.gray, 0.12)}>THE NUMBERS</Text>
      {knobs.map((k) => {
        const v = k.get();
        const nudge = (d: number) => {
          k.set(Math.min(k.max, Math.max(k.min, Math.round((v + d) * 100) / 100)));
          setN((x) => x + 1);
        };
        return (
          <View key={k.k} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink, flex: 1 }}>
              {k.label}
              {k.restart ? <Text style={{ color: C.gray, fontSize: 12 }}> · on restart</Text> : null}
            </Text>
            {chip("−", false, () => nudge(-k.step), `${k.k}-`)}
            <Text style={{ fontFamily: F.black, fontSize: 18, color: C.ink, minWidth: 48, textAlign: "center" }}>{k.fmt ? k.fmt(v) : String(v)}</Text>
            {chip("+", false, () => nudge(k.step), `${k.k}+`)}
          </View>
        );
      })}
      {changed.length ? <Text style={mono(11, false, C.ink, 0.05)}>{`Changed: ${changed.map((k) => `${k.label} ${k.fmt ? k.fmt(k.get()) : k.get()}`).join(" · ")}`}</Text> : null}
      {Platform.OS === "web" ? (
        <Text style={mono(10, false, C.gray, 0.05)}>{"Controller: A hit · B shield · X nothing · LB/RB hall speed · Start pause · Back restart.\nKeys: 2/S hit · 3/D shield · 1/A nothing · [ ] hall speed · Space pause · R restart."}</Text>
      ) : null}
    </ScrollView>
  );

  return (
    <View style={{ flex: 1, flexDirection: wide ? "row" : "column", backgroundColor: "#000" }}>
      <CrawlerPage crawled={crawled} width={gameW} height={gameH} active />
      {panel}
    </View>
  );
}

