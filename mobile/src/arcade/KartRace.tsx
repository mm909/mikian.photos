import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { api } from "../api";
import { buzz } from "../buzz";
import { gamePaceNow, loadGamePace } from "../crawler/pace";
import { paceFor, type Act } from "../crawler/tune";
import { loadTuning } from "../crawler/tuning";
import { turnFree } from "../orient";
import { ghostMeters, paceBoat, pickRivals, type Ghost, type Ghosts } from "../erg/ghosts";
import type { Erg } from "../erg/useErg";
import { paceDigits } from "../screens/Intro";
import { useRace, type Race } from "../screens/GhostRace";
import { C, F, fmtClock } from "../theme";
import { ITEM_NAME, createKart, gasOf, kartDist, kartOver, kartPull, kartStep, meOf, metersOf, ordinal, placeOf, pullOf, type Item, type Kart, type Tone } from "./kart";

/* THE KART RACE, DRAWN (owner, 2026-11-30: make the race screen play like Mario Kart; LIGHT
 * accelerates, NEUTRAL slows you down, HEAVY uses the item you hold, one item an autopilot). The
 * rules are kart.ts; the look is the intro's advert of it (screens/Intro.tsx KartAd): dark water,
 * lanes, every boat wearing its pace in two digits, neon item boxes, and the three pulls under it
 * as LIGHT Go · NEUTRAL Coast · HEAVY Throw it.
 *
 * READ FROM 3 TO 6 FEET (owner, 2026-11-28): two figures over the water, the place and the meters
 * to go; the slot between them; one event at a time across the middle. Upright the course runs up
 * the page, on its side across it.
 *
 * IN DEVELOPMENT, THE OWNER'S ALONE: the race screen is a kart race for an admin only, over a
 * piece of 1K to 2K (GhostRace.tsx); and "Kart race" beside "Play without rowing" (an admin's
 * only, crawler/ArcadeOptions.tsx) plays it with no rower, a press a pull (KartPlaytest). */

const BG = "#0B0D12";
const NEON = "#39FF88";
const ORANGE = "#FF8A1F";
const LANES = 5;
const MID = 2;
/* the ghosts' lanes, the nearest finish first: beside the rower, then out */
const RIVAL_LANES = [1, 3, 0, 4];
export const ITEM_COLOR: Record<Item, string> = { autopilot: "#2EE6FF", wake: ORANGE, shield: "#B388FF", boost: "#FFD23F" };
const TONE: Record<Tone, string> = { go: NEON, bad: "#FF2D55", item: "#FFFFFF", done: "#FFD23F" };
const PULL_COLOR: Record<"light" | "neutral" | "heavy", string> = { light: NEON, neutral: "#FFFFFF", heavy: ORANGE };
const EVENT_S = 2.2;

/* Thirty frames a second while `on`. */
function useFrames(on: boolean) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!on) return;
    let raf = 0,
      last = 0;
    const loop = (ts: number) => {
      raf = requestAnimationFrame(loop);
      if (ts - last >= 32) {
        last = ts;
        setN((v) => (v + 1) % 1e9);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on]);
}

/* The four the rower races: the rows that finish nearest `near` (erg/ghosts.ts pickRivals), and
 * pace boats round it where the field is short. */
function rivalsFor(ghosts: Ghost[], near: number): Ghost[] {
  const out = pickRivals(ghosts, 0, near, 4);
  for (const d of [-4, 4, -8, 8]) {
    if (out.length >= 4) break;
    const s = Math.round(near + d);
    if (!out.some((g) => g.id === `pace:${s}`)) out.push(paceBoat(s));
  }
  return out.sort((a, b) => Math.abs(a.seconds - near) - Math.abs(b.seconds - near));
}

/* ---- the picture -------------------------------------------------------- */

export function KartView({ kart, width, height, paces, live, onPull }: { kart: Kart; width: number; height: number; /* each boat's average split, by id */ paces: Record<string, number>; /* boats rowing this minute, by id */ live?: Set<string>; /* the Playtest: the chips are its buttons */ onPull?: (p: "light" | "neutral" | "heavy") => void }) {
  const side = width > height;
  const hudH = side ? 70 : 96;
  const chipH = side ? 62 : 78;
  const waterH = Math.max(100, height - hudH - chipH);
  const A = side ? width : waterH; // along the course
  const Cw = side ? waterH : width; // across it
  const laneW = Cw / LANES;
  const viewM = side ? 120 : 90;
  const px = A / viewM;
  const meAt = A * 0.32;
  const me = meOf(kart);
  const myM = metersOf(kart, me);
  const at = (m: number) => meAt + (m - myM) * px;
  const P = (a: number, c: number): [number, number] => (side ? [a, c] : [c, waterH - a]);
  const pt = (a: number, c: number) => P(a, c).map((v) => v.toFixed(1)).join(" ");
  const laneC = (l: number) => (l + 0.5) * laneW;
  const lo = myM - meAt / px - 10;
  const hi = myM + (A - meAt) / px + 10;
  const L = Math.min(laneW * (side ? 1.1 : 0.75), 56);
  const digits = Math.min(side ? laneW * 0.62 : laneW * 0.44, 36);

  /* lanes: the rower's in the middle, the ghosts by their finish */
  const laneOf = new Map<string, number>([[me.id, MID]]);
  kart.boats.slice(1).forEach((b, i) => laneOf.set(b.id, RIVAL_LANES[i % RIVAL_LANES.length]));

  const water: ReactNode[] = [];
  for (let l = 0; l < LANES; l++) {
    if (l % 2) continue;
    const [x, y] = side ? [0, l * laneW] : [l * laneW, 0];
    water.push(<Rect key={`l${l}`} x={x} y={y} width={side ? A : laneW} height={side ? laneW : A} fill="rgba(255,255,255,0.05)" />);
  }
  for (let m = Math.ceil(lo / 50) * 50; m <= Math.min(hi, kart.dist); m += 50) {
    const [x1, y1] = P(at(m), 0);
    const [x2, y2] = P(at(m), Cw);
    water.push(<Line key={`t${m}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={m % 100 ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.12)"} strokeWidth={1} />);
  }
  /* the line, chequered */
  if (kart.dist >= lo && kart.dist <= hi) {
    const sq = laneW / 4;
    for (let i = 0; i < LANES * 4; i++)
      for (let r = 0; r < 2; r++) {
        if ((i + r) % 2) continue;
        const a0 = at(kart.dist) + r * sq;
        const [x, y] = P(side ? a0 : a0 + sq, i * sq);
        water.push(<Rect key={`f${i}-${r}`} x={x} y={y} width={sq} height={sq} fill="rgba(255,255,255,0.85)" />);
      }
  }
  /* the boxes: gone from a lane once its boat has rowed through */
  kart.boxes.forEach((bm, bi) => {
    if (bm < lo || bm > hi) return;
    for (let l = 0; l < LANES; l++) {
      const owner = kart.boats.find((b) => laneOf.get(b.id) === l);
      if (owner && (owner.me ? owner.box > bi : metersOf(kart, owner) >= bm)) continue;
      const [x, y] = P(at(bm), laneC(l));
      const s = Math.min(laneW * 0.32, 20);
      water.push(<Rect key={`b${bi}-${l}`} x={x - s / 2} y={y - s / 2} width={s} height={s} rx={4} fill="none" stroke={NEON} strokeWidth={3} transform={`rotate(45 ${x} ${y})`} />);
    }
  });
  /* the wakes: an orange wash across the water */
  kart.wakes.forEach((w, wi) => {
    if (w.m < lo || w.m > hi) return;
    let d = "";
    const n = LANES * 3;
    for (let i = 0; i <= n; i++) d += `${i ? "L" : "M"}${pt(at(w.m) + (i % 2 ? 6 : -6), (i / n) * Cw)} `;
    water.push(<Path key={`w${wi}`} d={d} stroke={ORANGE} strokeWidth={4} fill="none" opacity={0.85} />);
  });

  /* the boats */
  const boats = kart.boats.map((b) => {
    const m = metersOf(kart, b);
    if (m < lo - 20 || m > hi + 20) return null;
    const a = at(m);
    const c = laneC(laneOf.get(b.id) ?? MID);
    const pace = paces[b.id] ?? 0;
    const col = b.me ? C.accentLight : pace >= 120 ? ORANGE : "#FFFFFF";
    const s = L / 50;
    const d = `M${pt(a + 26 * s, c)} C${pt(a + 12 * s, c + 14 * s)} ${pt(a - 16 * s, c + 12 * s)} ${pt(a - 24 * s, c)} C${pt(a - 16 * s, c - 12 * s)} ${pt(a + 12 * s, c - 14 * s)} ${pt(a + 26 * s, c)} Z`;
    const [cx, cy] = P(a, c);
    const ring = (color: string, dash?: string) => <Circle cx={cx} cy={cy} r={L * 0.62} stroke={color} strokeWidth={3} fill="none" strokeDasharray={dash} />;
    const boosted = kart.t - b.flash < 1 && b.slow === 0;
    const [tx, ty] = side ? P(a - 26 * s - digits * 0.9, c) : P(a - 26 * s - digits * 0.95, c);
    return (
      <Fragment key={b.id}>
        {boosted ? <Line x1={P(a - 30 * s, c)[0]} y1={P(a - 30 * s, c)[1]} x2={P(a - 30 * s - 40, c)[0]} y2={P(a - 30 * s - 40, c)[1]} stroke={ITEM_COLOR.boost} strokeWidth={5} strokeLinecap="round" /> : null}
        <Path d={d} fill={col} />
        {b.auto > 0 ? ring(ITEM_COLOR.autopilot) : null}
        {b.shield ? ring(ITEM_COLOR.shield, "6 4") : null}
        {b.slow > 0 ? ring(ORANGE, "3 5") : null}
        {pace > 0 ? (
          <SvgText x={tx} y={ty + digits * 0.36} fontSize={digits} fontFamily={F.black} fill={col} textAnchor="middle">
            {paceDigits(pace)}
          </SvgText>
        ) : null}
        {live?.has(b.id) ? (
          <>
            <Rect x={cx - 20} y={cy - L * 0.62 - 20} width={40} height={16} rx={8} fill="#FF2D55" />
            <SvgText x={cx} y={cy - L * 0.62 - 8} fontSize={10} fontFamily={F.black} fill="#FFFFFF" textAnchor="middle">LIVE</SvgText>
          </>
        ) : null}
      </Fragment>
    );
  });

  const place = placeOf(kart, me.id);
  const toGo = Math.max(0, Math.ceil(kart.dist - myM));
  const ev = kart.ev && (kart.ev.tone === "done" || kart.t - kart.ev.at < EVENT_S) ? kart.ev : null;
  const gas = Math.min(1, gasOf(me));
  const slot = me.item;
  const pull: "light" | "neutral" | "heavy" | null = me.pull === "heavy+" ? "heavy" : me.pull;
  const big = side ? 44 : 52;

  const chip = (p: "light" | "neutral" | "heavy", word: string, does: string) => {
    const on = pull === p;
    const col = PULL_COLOR[p];
    const body = (
      <>
        <Text style={{ fontFamily: F.black, fontSize: side ? 18 : 20, color: on ? BG : col }}>{word}</Text>
        <Text style={{ fontFamily: F.bold, fontSize: 13, color: on ? BG : "rgba(255,255,255,0.75)", marginTop: 1 }}>{does}</Text>
      </>
    );
    const style = { flex: 1, alignItems: "center" as const, justifyContent: "center" as const, borderRadius: 14, backgroundColor: on ? col : "rgba(255,255,255,0.08)" };
    return onPull ? (
      <Pressable key={p} accessibilityRole="button" accessibilityLabel={`${word}: ${does}`} onPressIn={() => onPull(p)} style={style}>
        {body}
      </Pressable>
    ) : (
      <View key={p} style={style}>
        {body}
      </View>
    );
  };

  return (
    <View style={{ width, height, backgroundColor: BG }}>
      {/* over the water: the place, the slot, the meters to go; the gas under them */}
      <View style={{ height: hudH, flexDirection: "row", alignItems: "center", paddingHorizontal: 16 }}>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "baseline" }}>
          <Text style={{ fontFamily: F.black, fontSize: big, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{place}</Text>
          <Text style={{ fontFamily: F.black, fontSize: big * 0.4, color: "#FFFFFF" }}>{ordinal(place).slice(String(place).length)}</Text>
          <Text style={{ fontFamily: F.bold, fontSize: big * 0.32, color: "rgba(255,255,255,0.5)", marginLeft: 6 }}>{`of ${kart.boats.length}`}</Text>
        </View>
        <View style={{ width: side ? 130 : 120, height: hudH - 22, borderRadius: 12, borderWidth: 3, borderColor: slot ? ITEM_COLOR[slot] : "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: F.black, fontSize: slot === "autopilot" ? 17 : 21, color: slot ? ITEM_COLOR[slot] : "rgba(255,255,255,0.3)" }}>{slot ? ITEM_NAME[slot].toUpperCase() : "—"}</Text>
        </View>
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Text style={{ fontFamily: F.black, fontSize: big, lineHeight: big * 1.1, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{toGo}</Text>
          <Text style={{ fontFamily: F.monoBold, fontSize: 11, letterSpacing: 1.4, color: "rgba(255,255,255,0.55)", marginTop: -4 }}>M TO GO</Text>
        </View>
      </View>
      <View style={{ height: 4, marginHorizontal: 16, marginTop: -4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.1)" }}>
        <View style={{ width: `${Math.round(gas * 100)}%`, height: 4, borderRadius: 2, backgroundColor: me.auto > 0 ? ITEM_COLOR.autopilot : NEON }} />
      </View>
      <View style={{ height: waterH }}>
        <Svg width={side ? A : Cw} height={waterH}>
          {water}
          {boats}
        </Svg>
        {ev ? (
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: waterH * (side ? 0.1 : 0.16), alignItems: "center" }}>
            <Text style={{ fontFamily: F.black, fontSize: side ? 40 : 44, color: TONE[ev.tone], textAlign: "center", textShadowColor: BG, textShadowRadius: 12 }}>{ev.text.toUpperCase()}</Text>
          </View>
        ) : null}
      </View>
      {/* the three pulls, the last one lit */}
      <View style={{ height: chipH, flexDirection: "row", columnGap: 8, paddingHorizontal: 12, paddingVertical: 8 }}>
        {chip("light", "LIGHT", "Go")}
        {chip("neutral", "NEUTRAL", "Coast")}
        {chip("heavy", "HEAVY", "Throw it")}
      </View>
    </View>
  );
}

/* ---- on the race screen, off the monitor -------------------------------- */

const paceOfWatts = (w: number) => 500 * Math.cbrt(2.8 / w);
const median = (v: number[]): number => (v.length ? [...v].sort((a, b) => a - b)[v.length >> 1] : 0);

export function KartRace({ erg, width, height, active, race }: { erg: Erg; width: number; height: number; active: boolean; race?: Race }) {
  const live = erg.live;
  const dist = kartDist(live.targetM);
  const own = useRace(race ? 0 : live.targetM);
  const field: Ghosts | null = (race ?? own).field;
  const failed = (race ?? own).failed;
  const kart = useRef<Kart | null>(null);
  const rivals = useRef<Ghost[]>([]);
  const target = useRef(120);
  const said = useRef({ at: 0, t: -1, m: -1 });
  const line = useRef<{ t: number; wall: number } | null>(null);
  const stroke = useRef<{ n: number; pending: { w0: number; at: number } | null }>({ n: live.strokes, pending: null });
  useFrames(active);

  useEffect(() => {
    Promise.all([loadGamePace(), loadTuning()]).catch(() => null);
  }, []);

  /* a new kart for every piece, once the field has answered (or could not) */
  const ghosts = useMemo(() => field?.ghosts ?? [], [field]);
  const ready = !!field || failed;
  const fresh = () => {
    const mine = ghosts.filter((g) => g.kind === "me").map((g) => g.seconds);
    const usual = median(mine) || median(ghosts.map((g) => g.seconds));
    const picked = gamePaceNow();
    target.current = typeof picked === "number" ? picked : usual ? Math.round((usual / dist) * 500) : 120;
    const near = usual || (target.current * dist) / 500;
    rivals.current = rivalsFor(ghosts, near);
    kart.current = createKart({ dist, seed: Date.now() & 0xffff, me: "me", rivals: rivals.current.map((g) => ({ id: g.id, spm: g.spm })) });
    said.current = { at: 0, t: -1, m: -1 };
    line.current = null;
    stroke.current = { n: live.strokes, pending: null };
  };
  if (ready && (!kart.current || kart.current.dist !== dist || live.meters + 5 < said.current.m)) fresh();
  const k = kart.current;
  if (!k) {
    return (
      <View style={{ width, height, backgroundColor: BG, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: F.black, fontSize: 28, color: "#FFFFFF" }}>Lining up</Text>
      </View>
    );
  }

  /* the rower's clock and meters: the monitor's last word, carried on; past the line the clock
   * runs on, so the ghosts row in */
  const now = Date.now();
  const rate = erg.demoCtl ? Math.max(1, erg.demoCtl.speed) : 1;
  if (live.elapsedS !== said.current.t || live.meters !== said.current.m) said.current = { at: now, t: live.elapsedS, m: live.meters };
  const moving = live.awake && !live.ended && live.pace > 0 && live.pace < 600;
  const since = moving ? Math.min(1.5, (now - said.current.at) / 1000) * rate : 0;
  let t = Math.max(0, said.current.t) + since;
  const m = Math.min(dist, Math.max(0, said.current.m) + (moving ? (since * 500) / live.pace : 0));
  if (said.current.m > 0 && (live.ended || m >= dist - 0.01)) {
    if (!line.current) line.current = { t, wall: now };
    t = line.current.t + ((now - line.current.wall) / 1000) * rate;
  } else line.current = null;

  /* a stroke: its split, once its power has come (or a quarter second has gone) */
  const st = stroke.current;
  const fire = (w0: number) => {
    const pace = live.watts !== w0 && live.watts > 0 ? paceOfWatts(live.watts) : live.pace;
    if (pace > 60 && pace < 400) {
      const before = meOf(k).item;
      kartPull(k, pullOf(pace, target.current));
      if (before && !meOf(k).item) buzz.thud();
    }
  };
  if (live.strokes > st.n) {
    if (st.pending) fire(st.pending.w0);
    st.pending = { w0: live.watts, at: now };
    st.n = live.strokes;
  } else if (live.strokes < st.n) st.n = live.strokes;
  if (st.pending && (live.watts !== st.pending.w0 || now - st.pending.at > 250)) {
    const w0 = st.pending.w0;
    st.pending = null;
    fire(w0);
  }

  const real: Record<string, number> = { me: m };
  for (const g of rivals.current) real[g.id] = ghostMeters(g, dist, t);
  if (active || !kartOver(k)) kartStep(k, t, real);

  const paces: Record<string, number> = { me: live.avgPace > 0 ? live.avgPace : target.current };
  for (const g of rivals.current) paces[g.id] = (g.seconds / dist) * 500;
  return <KartView kart={k} width={width} height={height} paces={paces} />;
}

/* ---- with no rower ------------------------------------------------------ */

/* THE KART RACE WITHOUT A ROWER (owner, 2026-11-29, of the crawler: "let me play it with a
 * controller ... see is it fun to play"; 2026-11-30: "every time I press it, allow that to be a
 * turn"). As the crawler's Playtest (crawler/Playtest.tsx): each press of Neutral, Light or Heavy
 * (a chip, a key, the controller) is one pull, at once, at a pace inside that pull's band (tune.ts
 * paceFor), and the boat rows on at that pace until the next press; four seconds without one and
 * it stops. The ghosts are the field's rows over the distance, pace boats where it is short.
 *
 *   controller  A light · B heavy · X neutral · Start pause · Back restart
 *   keyboard    2 or S light · 3 or D heavy · 1 or A neutral · Space pause · R restart */

const DISTS = [1000, 1500, 2000];
const ACT_OF: Record<"light" | "neutral" | "heavy", Act> = { light: "star", neutral: "none", heavy: "ward" };

export function KartPlaytest({ onClose }: { onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const ins = useSafeAreaInsets();
  const [dist, setDist] = useState(1000);
  const [stop, setStop] = useState(false);
  const [field, setField] = useState<Ghost[] | null>(null);
  const kart = useRef<Kart | null>(null);
  const rivals = useRef<Ghost[]>([]);
  const clock = useRef({ t: 0, m: 0, pace: 0, last: -99 });
  const target = useRef(120);
  const sp = useRef({ stop: false });
  sp.current = { stop };
  const [, setN] = useState(0);

  /* upright or on its side, while it is up (orient.ts) */
  useEffect(() => turnFree(), []);

  useEffect(() => {
    let on = true;
    setField(null);
    Promise.all([loadGamePace(), loadTuning()])
      .catch(() => null)
      .then(() => api<Ghosts>(`/api/row100k/app/ghosts?meters=${dist}`))
      .then((r) => on && setField(r.ghosts))
      .catch(() => on && setField([]));
    return () => {
      on = false;
    };
  }, [dist]);

  const fresh = () => {
    const picked = gamePaceNow();
    target.current = typeof picked === "number" ? picked : 120;
    const near = (target.current * dist) / 500;
    rivals.current = rivalsFor((field ?? []).filter((g) => g.kind !== "live"), near);
    kart.current = createKart({ dist, seed: Date.now() & 0xffff, me: "me", rivals: rivals.current.map((g) => ({ id: g.id, spm: g.spm })) });
    clock.current = { t: 0, m: 0, pace: 0, last: -99 };
    setN((v) => v + 1);
  };
  useEffect(() => {
    if (field) fresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field]);

  /* A PRESS: one pull, now, at its band's pace. */
  const press = (p: "light" | "neutral" | "heavy") => {
    const k = kart.current;
    if (!k || sp.current.stop) return;
    const pace = paceFor(ACT_OF[p], target.current);
    clock.current.pace = pace;
    clock.current.last = clock.current.t;
    kartPull(k, pullOf(pace, target.current));
  };
  const pressRef = useRef(press);
  pressRef.current = press;
  const freshRef = useRef(fresh);
  freshRef.current = fresh;

  useEffect(() => {
    let raf = 0,
      last = Date.now();
    const btn: boolean[] = [];
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const wall = Date.now();
      const dt = Math.min(0.25, (wall - last) / 1000);
      last = wall;
      const pads = Platform.OS === "web" && typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = Array.from(pads ?? []).find((p) => p && p.connected);
      if (pad) {
        const edge = (i: number) => {
          const d = !!pad.buttons[i]?.pressed,
            was = btn[i];
          btn[i] = d;
          return d && !was;
        };
        if (edge(0) || edge(12)) pressRef.current("light");
        if (edge(1) || edge(15)) pressRef.current("heavy");
        if (edge(2) || edge(13)) pressRef.current("neutral");
        if (edge(9) || edge(3)) setStop((s) => !s);
        if (edge(8)) freshRef.current();
      }
      const k = kart.current;
      if (!k || sp.current.stop) return;
      const c = clock.current;
      const over = k.boats[0].finish !== null && c.t > (k.boats[0].finish ?? 0) + 3 && kartOver(k);
      if (over) return;
      c.t += dt;
      /* the boat rows at the last press's pace; four seconds without one and it stops */
      if (c.pace > 0 && c.t - c.last < 4) c.m = Math.min(k.dist, c.m + (dt * 500) / c.pace);
      const real: Record<string, number> = { me: c.m };
      for (const g of rivals.current) real[g.id] = ghostMeters(g, k.dist, c.t);
      kartStep(k, c.t, real);
      setN((v) => (v + 1) % 1e9);
    };
    raf = requestAnimationFrame(frame);
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "2" || k === "s") pressRef.current("light");
      else if (k === "3" || k === "d") pressRef.current("heavy");
      else if (k === "1" || k === "a") pressRef.current("neutral");
      else if (k === " ") {
        e.preventDefault();
        setStop((s) => !s);
      } else if (k === "r") freshRef.current();
    };
    if (Platform.OS === "web" && typeof window !== "undefined") window.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(raf);
      if (Platform.OS === "web" && typeof window !== "undefined") window.removeEventListener("keydown", key);
    };
  }, []);

  const chip = (label: string, on: boolean, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ minHeight: 40, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, borderWidth: 2, borderColor: "#FFFFFF", backgroundColor: on ? "#FFFFFF" : "transparent" }}>
      <Text style={{ fontFamily: F.bold, fontSize: 15, color: on ? BG : "#FFFFFF" }}>{label}</Text>
    </Pressable>
  );
  const barH = 56;
  const k = kart.current;
  const c = clock.current;
  const paces: Record<string, number> = { me: c.m > 20 ? (c.t / c.m) * 500 : target.current };
  for (const g of rivals.current) paces[g.id] = (g.seconds / dist) * 500;
  const viewH = height - ins.top - ins.bottom - barH;

  return (
    <View style={{ flex: 1, backgroundColor: BG, paddingTop: ins.top, paddingBottom: ins.bottom, paddingLeft: ins.left, paddingRight: ins.right }}>
      <View style={{ height: barH, flexDirection: "row", alignItems: "center", columnGap: 8, paddingHorizontal: 12 }}>
        {chip("Close", false, onClose)}
        <View style={{ flex: 1 }} />
        {DISTS.map((d) => chip(d === 1500 ? "1.5K" : `${d / 1000}K`, dist === d, () => setDist(d)))}
        {chip(stop ? "Go" : "Pause", stop, () => setStop((s) => !s))}
        {chip("Again", false, fresh)}
      </View>
      {k ? (
        <KartView kart={k} width={width - ins.left - ins.right} height={viewH} paces={paces} onPull={press} />
      ) : (
        <View style={{ height: viewH, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: F.black, fontSize: 28, color: "#FFFFFF" }}>Lining up</Text>
        </View>
      )}
      {k && meOf(k).finish !== null && meOf(k).finish! <= c.t ? (
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: ins.bottom + 96, alignItems: "center" }}>
          <Text style={{ fontFamily: F.black, fontSize: 30, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{fmtClock(meOf(k).finish!)}</Text>
        </View>
      ) : null}
    </View>
  );
}
