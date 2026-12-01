import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { mono } from "../site";
import { C, F } from "../theme";
import { CrawlerPage } from "./Crawler";
import { diveCfg } from "./difficulty";
import { createCrawler, type Crawler } from "./game";
import { gamePaceNow, loadGamePace } from "./pace";
import type { LookPick } from "./palette";
import { TuningRows, tuningSaid } from "./GameTuning";
import { SKILL_NAME, paceFor, type Act } from "./tune";
import { loadTuning, useTuning } from "./tuning";
import { SPELL_NAME, pullsOf } from "./cast";
import type { Crawled } from "./useCrawler";

/* THE CRAWLER WITHOUT A ROWER (owner, 2026-11-29: "can we build that into executable and let me
 * play it with a controller? ... The goal would be I can play test the game on my computer and see
 * is it fun to play? ... I can say is this possible and fun playing on controller? And then I can
 * take to the rower where the turns are the actual polls"; "We should allow me to choose no option,
 * neutral, and then the shield").
 *
 * The same rules and drawing as the row (game.ts, Crawler.tsx).
 *
 * A PRESS IS A TURN (owner, 2026-11-30: "Let's hold actions unless I'm pressing it. And every
 * time I press it, allow that to be a turn. So if I press very fast, that's okay. Like if I'm
 * spamming to like turn, I think that's okay"). Each press of Light, Heavy or Nothing (a button,
 * a key, the controller) is one pull, at once, at a pace inside that action's band (tune.ts
 * paceFor). Between presses nothing is pulled, so the enemy's intent does not charge. Until then
 * the turns came on the beat of a stroke rate and the pick stayed; the beat, the sticky pick, the
 * hold switch and the stroke-rate chips are gone. The meters come with time at the target pace,
 * so a hallway is as long as it is on a row at target; the halls can be sped up, the fights keep
 * their own speed. The button lit is the last one pressed.
 *
 *   controller  A light · B heavy · X nothing · LB/RB hall speed · Start pause · Back restart
 *   keyboard    2 or S light · 3 or D heavy · 1 or A nothing · [ ] hall speed · Space pause · R restart
 *
 * The numbers below the game are the stored tuning (tuning.ts, the rows of Settings → Game
 * tuning; owner, 2026-11-30): turned here they stay, for a real row too, until reset. Damage,
 * casting and the bands are live; health takes effect on a restart.
 *
 * TWO PULLS (owner, 2026-11-30, mobile/BUG-JUICE.md section 4): the Casting switch at the top of
 * those rows turns two-slot casting on (cast.ts). A press is still one pull: Nothing, Light and
 * Heavy are N, L and H, and two presses cast; the panel lists the spells the room knows.
 *
 * On the web: the app's build at /row100k/app/?playtest (App.tsx); in the app: Arcade on
 * the log, "Play without rowing". */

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
  /* the last action pressed, lit; none before the first press */
  const [pick, setPick] = useState<Act | null>(null);
  const [hall, setHall] = useState(2);
  const [fight, setFight] = useState(1);
  const [stop, setStop] = useState(false);
  const [, setN] = useState(0);
  const sp = useRef({ hall: 2, fight: 1, stop: false });
  sp.current = { hall, fight, stop };
  /* A PRESS: one pull, now, at the action's pace. Nothing while paused. */
  const act = (a: Act) => {
    setPick(a);
    const c = crawler.current;
    if (!c || sp.current.stop || paused.current) return;
    c.stroke(paceFor(a, c.target()));
  };

  const tuned = useTuning();

  const fresh = () => {
    const picked = gamePaceNow();
    crawler.current = createCrawler(diveCfg({ median: typeof picked === "number" ? picked : 120, spm: 24, distance: 5000 }));
  };
  const restart = () => {
    fresh();
    setPick(null);
  };

  useEffect(() => {
    Promise.all([loadGamePace(), loadTuning()])
      .catch(() => null)
      .then(() => fresh());
    let raf = 0,
      last = Date.now(),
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
        if (edge(0) || edge(12)) act("star");
        if (edge(1) || edge(15)) act("ward");
        if (edge(2) || edge(13)) act("none");
        if (edge(9) || edge(3)) setStop((s) => !s);
        if (edge(8)) restart();
        if (edge(4)) setHall((h) => HALL_SPEEDS[Math.max(0, HALL_SPEEDS.indexOf(h) - 1)]);
        if (edge(5)) setHall((h) => HALL_SPEEDS[Math.min(HALL_SPEEDS.length - 1, HALL_SPEEDS.indexOf(h) + 1)]);
      }
      if (!c || sp.current.stop || paused.current) return;
      /* the meters come with time, at the target pace; the pulls only from presses (act) */
      const pace = c.target();
      const inFight = c.fighting() || c.G.mode === "ko";
      const speed = inFight ? sp.current.fight : sp.current.hall;
      let left = rdt * speed;
      const n = Math.max(1, Math.ceil(left / (1 / 30)));
      const each = left / n;
      for (let i = 0; i < n; i++) {
        c.step(each, { dm: (500 / pace) * each, rest: false, ended: false });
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
      /* a key held down is one press, not a stream of them */
      if (e.repeat) return;
      if (k === "2" || k === "s") act("star");
      else if (k === "3" || k === "d") act("ward");
      else if (k === "1" || k === "a") act("none");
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

  const wide = width >= 900;
  const panelW = wide ? 340 : width;
  const gameW = wide ? width - panelW : width;
  const gameH = wide ? height : Math.round(Math.min(height * 0.62, width * 1.6));
  const c = crawler.current;
  const G = c?.G;
  const tg0 = c ? c.target() : 120;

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
        onPressIn={() => act(a)}
        style={{ flex: 1, alignItems: "center", paddingVertical: 14, borderRadius: 10, borderWidth: 3, borderColor: on ? col : C.line, backgroundColor: on ? col : "transparent" }}
      >
        <Text style={{ fontFamily: F.black, fontSize: 18, color: on ? "#fff" : C.ink }}>{NAME[a]}</Text>
        {Platform.OS === "web" ? <Text style={mono(10, false, on ? "#fff" : C.gray, 0.1)}>{KEY[a]}</Text> : null}
      </Pressable>
    );
  };

  const panel = (
    <ScrollView keyboardShouldPersistTaps="handled" style={{ width: panelW, backgroundColor: C.paper }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, flex: 1 }}>Playtest</Text>
        {onClose ? chip("Close", false, onClose) : null}
      </View>
      <Text style={mono(10, true, C.gray, 0.12)}>A PRESS, A TURN</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>{(["none", "star", "ward"] as Act[]).map(actBtn)}</View>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {chip(stop ? "Resume" : "Pause", stop, () => setStop(!stop), "pause")}
        {chip("Restart", false, restart, "restart")}
      </View>
      {G ? (
        <Text style={mono(11, false, C.ink, 0.05)}>
          {`${G.mode.toUpperCase()} · floor ${G.fi + 1} · ${Math.round(G.meters)} m · HP ${Math.round(G.hp)} · KO ${G.koN} · heavy ${G.casts.ward} · blocked ${G.blocks}`}
        </Text>
      ) : null}
      {/* TWO PULLS (cast.ts; Settings → Game tuning, Casting, or the switch below): the spells this
       * room knows, as their two presses, so the pairs can be tried without a rower. Nothing,
       * Light and Heavy are N, L and H. */}
      {c && G && c.twoPull() ? (
        <Text style={mono(11, false, C.ink, 0.05)}>
          {`TWO PULLS · ${c
            .known()
            .filter((s) => s !== "rest")
            .map((s) => `${pullsOf(s).replace(" ", "")} ${SPELL_NAME[s]}`)
            .join(" · ")}`}
        </Text>
      ) : null}
      <Text style={mono(10, true, C.gray, 0.12)}>HALL SPEED</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>{HALL_SPEEDS.map((s) => chip(`${s}×`, hall === s, () => setHall(s), `h${s}`))}</View>
      <Text style={mono(10, true, C.gray, 0.12)}>FIGHT SPEED</Text>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>{FIGHT_SPEEDS.map((s) => chip(`${s}×`, fight === s, () => setFight(s), `f${s}`))}</View>
      <View style={{ height: 6 }} />
      <TuningRows target={tg0} />
      {tuningSaid(tuned, tg0) ? <Text style={mono(11, false, C.ink, 0.05)}>{`Changed: ${tuningSaid(tuned, tg0)}`}</Text> : null}
      {Platform.OS === "web" ? (
        <Text style={mono(10, false, C.gray, 0.05)}>{"Controller: A light · B heavy · X nothing · LB/RB hall speed · Start pause · Back restart.\nKeys: 2/S light · 3/D heavy · 1/A nothing · [ ] hall speed · Space pause · R restart."}</Text>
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

