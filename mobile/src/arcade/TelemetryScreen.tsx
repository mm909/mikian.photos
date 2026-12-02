import { useEffect, useRef, useState, type ReactNode } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, G, Line, Polygon, Rect, Text as SvgText } from "react-native-svg";
import { gamePaceNow, loadGamePace } from "../crawler/pace";
import { loadTuning } from "../crawler/tuning";
import { turnFree } from "../orient";
import { closeTelemetry, useTelemetryOpen } from "../telemetryDemo";
import { F, fmtClock } from "../theme";
import { Catch } from "./Catch";
import { FIELD_R, KIND, KINDS, LEVEL_MAX, PULLS, PULL_NAME, createTelemetry, paceOfPull, type Crystal, type Kind, type Levels, type Pull, type Ship, type Telemetry } from "./telemetry";
import { UPS, UP_NAME, bankHaul, buyUp, canBuy, nextCost, resetTeleHangar, useTeleHangar } from "./teleHangar";

/* TELEMETRY ON THE SCREEN (owner, 2026-12-01, by voice): "too much stuff on the screen ... too many
 * things to keep track of"; the phone sits on the rower, so it is read from 2 to 4 feet; the map
 * covers the whole screen, no black edges. So:
 *  - the field runs to every edge, both ways up: the ground is drawn under the whole window and the
 *    camera rides with your ship. No panel beside it.
 *  - over it, a few big things only: Close, the time left, the two crystals you carry, and the last
 *    pull's name, big, in its colour, for a moment.
 *  - the ships are big, and the others stay near yours, so you see your ship against theirs. Yours
 *    shows its upgrades: a longer flame for speed, a prong for each drill, a violet ring for the
 *    Prism drill. No words over the field.
 *  - the hangar (the upgrades, kept on the phone: teleHangar.ts) is the card before and after a run.
 *
 * In development, the owner's alone: opened from the Arcade's Telemetry rows (Settings.tsx,
 * crawler/ArcadeOptions.tsx), both admin-only, through openTelemetry (../telemetryDemo.ts). No rower
 * yet: a press of a chip at the foot is one pull (keys 0–3 or A S D F on a computer). */

const GROUND = "#07090d";
const GRID = "#151c26";
const WHITE = "#F2F4F8";
const DIM = "#8a93a6";
const FLAME = "#FFB020";
const PULL_COLOR: Record<Pull, string> = { neutral: "#8a93a6", light: "#F2F4F8", heavy: "#FFC21F", super: "#FF3B6B" };
const PULL_KEYS: Record<Pull, string[]> = { neutral: ["0", "a"], light: ["1", "s"], heavy: ["2", "d"], super: ["3", "f"] };
/* A playtest run: five minutes on the clock. */
const ROW_S = 5 * 60;
const AUTO_SPM = 24;

/* World to screen: the plane turned 45° and squashed by half. */
type Cam = { k: number; ox: number; oy: number };
const isoU = (x: number, y: number) => x - y;
const isoV = (x: number, y: number) => (x + y) / 2;
const sx = (c: Cam, x: number, y: number) => c.ox + isoU(x, y) * c.k;
const sy = (c: Cam, x: number, y: number) => c.oy + isoV(x, y) * c.k;

/* The camera rides with your ship, close in: about thirteen world units across the short side on
 * its side and nine and a half upright, so the ships are big. The ground has no edge, so nothing
 * outside it ever shows. */
function camFor(w: number, h: number, me: Ship, prev: Cam | null): Cam {
  const k = Math.min(w, h) / (w > h ? 13 : 9.5);
  const ox = w / 2 - isoU(me.x, me.y) * k;
  const oy = h * 0.52 - isoV(me.x, me.y) * k;
  if (!prev || Math.abs(prev.k - k) > 0.01) return { k, ox, oy };
  return { k, ox: prev.ox + (ox - prev.ox) * 0.12, oy: prev.oy + (oy - prev.oy) * 0.12 };
}

/* A crystal: two shards, the taller one in front. */
function shard(x: number, y: number, w: number, h: number) {
  return `${x},${y - h} ${x + w / 2},${y - h * 0.55} ${x + w * 0.32},${y} ${x - w * 0.32},${y} ${x - w / 2},${y - h * 0.55}`;
}
function CrystalArt({ c, cam, g, t }: { c: Crystal; cam: Cam; g: Telemetry; t: number }) {
  const k = cam.k;
  const x = sx(cam, c.x, c.y);
  const y = sy(cam, c.x, c.y);
  const def = KIND[c.kind];
  if (c.amt <= 0) {
    const p = 1 - Math.max(0, c.regrowT) / def.regrow;
    return <Ellipse cx={x} cy={y} rx={k * 0.5 * (0.3 + 0.7 * p)} ry={k * 0.25 * (0.3 + 0.7 * p)} stroke={def.color} strokeWidth={3} fill="none" opacity={0.35} />;
  }
  const mine = g.canMine(g.S.me, c);
  const f = 0.6 + (0.4 * c.amt) / def.amt;
  const h = k * (1.3 + def.tier * 0.35) * f;
  const w = k * (0.75 + def.tier * 0.1);
  const col = c.hurtT > 0 ? "#FFFFFF" : def.color;
  const al = mine ? 1 : 0.3;
  const glow = 0.14 + 0.05 * Math.sin(t * 2 + c.ph);
  return (
    <G opacity={al}>
      <Ellipse cx={x} cy={y} rx={w * 1.2} ry={w * 0.6} fill={def.color} opacity={glow} />
      <Polygon points={shard(x - w * 0.45, y + 2, w * 0.7, h * 0.6)} fill={def.color} opacity={0.55} stroke={def.color} strokeWidth={2} />
      <Polygon points={shard(x + w * 0.1, y, w, h)} fill={col} opacity={0.85} stroke={def.color} strokeWidth={2.5} />
      <Line x1={x + w * 0.1} y1={y - h} x2={x + w * 0.1} y2={y} stroke="#FFFFFF" strokeWidth={1.5} opacity={0.5} />
    </G>
  );
}

/* A SHIP, big. What it carries shows on it: a longer flame for each engine level, a prong for each
 * drill, a violet ring for the Prism drill. Yours is the brightest, with a white halo. */
function ShipArt({ s, cam, g, t, top }: { s: Ship; cam: Cam; g: Telemetry; t: number; top: boolean }) {
  const k = cam.k;
  const x = sx(cam, s.x, s.y);
  const y = sy(cam, s.x, s.y);
  const lv = s.lv;
  const L = k * (s.me ? 0.95 : 0.85) * (1 + 0.06 * (lv.engine - 1) + 0.08 * (lv.drills - 1) + 0.08 * lv.deep);
  /* the way it faces, on the screen */
  const du = Math.cos(s.head) - Math.sin(s.head);
  const dv = (Math.cos(s.head) + Math.sin(s.head)) / 2;
  const a = Math.atan2(dv, du);
  const lift = L * 0.45 + Math.sin(t * 2.5 + s.id) * L * 0.06;
  const cx = x;
  const cy = y - lift;
  /* a point `f` along the hull and `q` across it, squashed for the iso look */
  const P = (f: number, q: number) => {
    const px = cx + (Math.cos(a) * f - Math.sin(a) * q) * L;
    const py = cy + (Math.sin(a) * f + Math.cos(a) * q) * L * 0.6;
    return `${px.toFixed(1)},${py.toFixed(1)}`;
  };
  const hull = [P(1.35, 0), P(0.3, 0.55), P(-1, 0.5), P(-0.75, 0), P(-1, -0.5), P(0.3, -0.55)].join(" ");
  const sail = s.me ? "#FF3DA5" : WHITE;
  /* the flame: its length is the engine, its strength how fast the ship goes now */
  const top0 = 2.4 + 0.6 * (lv.engine - 1);
  const go = Math.min(1, s.v / top0);
  const fl = (0.35 + 0.22 * lv.engine) * (0.35 + 0.65 * go) * (0.85 + 0.15 * Math.sin(t * 30 + s.id));
  const flame = s.drills.length || s.v < 0.05 ? null : [P(-0.85, 0.28), P(-0.85 - fl * 1.6, 0), P(-0.85, -0.28)].join(" ");
  /* the prongs at the nose, one per drill */
  const prongs: ReactNode[] = [];
  for (let i = 0; i < lv.drills; i++) {
    const q = lv.drills === 1 ? 0 : -0.35 + (0.7 * i) / (lv.drills - 1);
    const [x1, y1] = P(1.0, q).split(",").map(Number);
    const [x2, y2] = P(1.55, q * 1.3).split(",").map(Number);
    prongs.push(<Line key={`p${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={WHITE} strokeWidth={Math.max(3, L * 0.12)} strokeLinecap="round" />);
  }
  /* the drills at work: a beam to each crystal it is in */
  const beams: ReactNode[] = [];
  s.drills.forEach((id, i) => {
    const c = g.S.crystals.find((q) => q.id === id);
    if (!c) return;
    const tx = sx(cam, c.x, c.y);
    const ty = sy(cam, c.x, c.y) - k * 0.6;
    const col = KIND[c.kind].color;
    const hot = s.biteT > 0;
    beams.push(
      <G key={`b${id}`}>
        <Line x1={cx} y1={cy} x2={tx} y2={ty} stroke={col} strokeWidth={hot ? Math.max(5, L * 0.2) : 3} opacity={hot ? 0.95 : 0.5} strokeDasharray={hot ? undefined : "8 8"} strokeDashoffset={-t * 40 + i * 5} strokeLinecap="round" />
        {hot ? <Circle cx={tx} cy={ty} r={k * 0.35 * (0.6 + s.biteT)} fill={col} opacity={0.5} /> : null}
      </G>,
    );
  });
  return (
    <G opacity={top ? 1 : 0.92}>
      {beams}
      <Ellipse cx={x} cy={y} rx={L * 1.1} ry={L * 0.45} fill="#000" opacity={0.55} />
      {s.me ? <Circle cx={cx} cy={cy} r={L * 2.1} fill="#FFFFFF" opacity={0.07} /> : null}
      {lv.deep ? <Ellipse cx={cx} cy={cy} rx={L * 1.7} ry={L * 1.05} stroke={KIND.prism.color} strokeWidth={Math.max(3, L * 0.09)} fill="none" opacity={0.85} /> : null}
      {flame ? <Polygon points={flame} fill={FLAME} opacity={0.9} /> : null}
      {prongs}
      <Polygon points={hull} fill={s.hull} stroke={s.me ? "#FFFFFF" : "#0b0d12"} strokeWidth={Math.max(2, L * 0.07)} strokeLinejoin="round" />
      <Polygon points={`${cx - L * 0.05},${cy - L * 1.35} ${cx + L * 0.55},${cy - L * 0.12} ${cx - L * 0.5},${cy - L * 0.12}`} fill={sail} stroke={s.me ? "#FFFFFF" : "#0b0d12"} strokeWidth={2} strokeLinejoin="round" />
    </G>
  );
}

/* THE FIELD, edge to edge: the ground and its grid under the whole window, the fields' glow, the
 * crystals and the ships, nearest last, and the "+1"s of what you just mined. */
function Field({ g, width, height, cam }: { g: Telemetry; width: number; height: number; cam: { current: Cam | null } }) {
  const S = g.S;
  const c = camFor(width, height, S.me, cam.current);
  cam.current = c;
  const t = S.t;
  /* the world under the window's corners, for the grid */
  const wx = (X: number, Y: number) => {
    const u = (X - c.ox) / c.k;
    const v = (Y - c.oy) / c.k;
    return { x: v + u / 2, y: v - u / 2 };
  };
  const corners = [wx(0, 0), wx(width, 0), wx(0, height), wx(width, height)];
  const x0 = Math.floor(Math.min(...corners.map((p) => p.x)) / 2) * 2 - 2;
  const x1 = Math.ceil(Math.max(...corners.map((p) => p.x)) / 2) * 2 + 2;
  const y0 = Math.floor(Math.min(...corners.map((p) => p.y)) / 2) * 2 - 2;
  const y1 = Math.ceil(Math.max(...corners.map((p) => p.y)) / 2) * 2 + 2;
  const grid: ReactNode[] = [];
  for (let i = x0; i <= x1; i += 2) grid.push(<Line key={`a${i}`} x1={sx(c, i, y0)} y1={sy(c, i, y0)} x2={sx(c, i, y1)} y2={sy(c, i, y1)} stroke={GRID} strokeWidth={1.5} />);
  for (let j = y0; j <= y1; j += 2) grid.push(<Line key={`b${j}`} x1={sx(c, x0, j)} y1={sy(c, x0, j)} x2={sx(c, x1, j)} y2={sy(c, x1, j)} stroke={GRID} strokeWidth={1.5} />);
  const seen = (x: number, y: number, pad: number) => {
    const X = sx(c, x, y);
    const Y = sy(c, x, y);
    return X > -pad && X < width + pad && Y > -pad && Y < height + pad;
  };

  /* each field glows in its crystal's colour: the areas read from across the room */
  const pads: ReactNode[] = [];
  for (const f of S.fields) {
    const r = FIELD_R[f.kind] + 1;
    if (!seen(f.x, f.y, r * c.k * 2)) continue;
    const X = sx(c, f.x, f.y);
    const Y = sy(c, f.x, f.y);
    const locked = !g.canMine(S.me, { kind: f.kind } as Crystal);
    pads.push(
      <G key={`f${f.id}`}>
        <Ellipse cx={X} cy={Y} rx={r * c.k * 1.414} ry={r * c.k * 0.707} fill={KIND[f.kind].color} opacity={0.07} />
        <Ellipse cx={X} cy={Y} rx={r * c.k * 1.414} ry={r * c.k * 0.707} stroke={KIND[f.kind].color} strokeWidth={2} fill="none" opacity={0.25} strokeDasharray="14 12" />
        {locked ? (
          <SvgText x={X} y={Y - c.k * 2.2} fill={KIND[f.kind].color} opacity={0.75} fontSize={c.k * 1.6} fontFamily={F.black} textAnchor="middle">
            II
          </SvgText>
        ) : null}
      </G>,
    );
  }
  /* home: a flat pad where the ships start */
  const home = (
    <G>
      <Ellipse cx={sx(c, 0, 0)} cy={sy(c, 0, 0)} rx={c.k * 2.4} ry={c.k * 1.2} fill="#1a2230" stroke="#2c384a" strokeWidth={3} />
      <Ellipse cx={sx(c, 0, 0)} cy={sy(c, 0, 0)} rx={c.k * 1.2} ry={c.k * 0.6} fill="none" stroke="#3a4a60" strokeWidth={2} />
    </G>
  );

  type Thing = { d: number; node: ReactNode };
  const things: Thing[] = [];
  for (const q of S.crystals) if (seen(q.x, q.y, c.k * 3)) things.push({ d: q.x + q.y, node: <CrystalArt key={`c${q.id}`} c={q} cam={c} g={g} t={t} /> });
  for (const s of S.ships) if (seen(s.x, s.y, c.k * 4)) things.push({ d: s.x + s.y + (s.me ? 0.02 : 0.01), node: <ShipArt key={`s${s.id}`} s={s} cam={c} g={g} t={t} top={s.me} /> });
  things.sort((a, b) => a.d - b.d);

  const pops = S.pops.map((p) => {
    const age = (t - p.t) / 1.4;
    return (
      <SvgText key={`p${p.id}`} x={sx(c, p.x, p.y)} y={sy(c, p.x, p.y) - c.k * (2.2 + age * 1.6)} fill={KIND[p.kind].color} opacity={1 - age} fontSize={Math.max(30, c.k * 1.2)} fontFamily={F.black} textAnchor="middle" stroke="#000" strokeWidth={1}>
        +1
      </SvgText>
    );
  });

  return (
    <Svg width={width} height={height}>
      <Rect x={0} y={0} width={width} height={height} fill={GROUND} />
      {grid}
      {pads}
      {home}
      {things.map((x) => x.node)}
      {pops}
    </Svg>
  );
}

/* A crystal's mark beside a number. */
function Gem({ kind, size }: { kind: Kind; size: number }) {
  const s = size;
  return (
    <Svg width={s} height={s}>
      <Polygon points={`${s / 2},2 ${s - 3},${s * 0.42} ${s / 2},${s - 2} 3,${s * 0.42}`} fill={KIND[kind].color} stroke="#FFFFFF" strokeWidth={1.5} />
    </Svg>
  );
}

function Count({ kind, n, size }: { kind: Kind; n: number; size: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", columnGap: 10 }}>
      <Gem kind={kind} size={size * 0.8} />
      <Text style={{ fontFamily: F.black, fontSize: size, color: WHITE, fontVariant: ["tabular-nums"], textShadowColor: "#000", textShadowRadius: 6 }}>{n}</Text>
    </View>
  );
}

const big = (label: string, onPress: () => void, color = WHITE, fill = false, disabled = false) => (
  <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{ minHeight: 60, paddingHorizontal: 22, borderRadius: 14, borderWidth: 3, borderColor: color, backgroundColor: fill ? color : "transparent", alignItems: "center", justifyContent: "center", opacity: disabled ? 0.35 : 1 }}>
    <Text style={{ fontFamily: F.black, fontSize: 24, color: fill ? GROUND : color }}>{label}</Text>
  </Pressable>
);

function Play({ onClose }: { onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const ins = useSafeAreaInsets();
  const hangar = useTeleHangar();
  const game = useRef<Telemetry | null>(null);
  const cam = useRef<Cam | null>(null);
  /* hangar: the card before a run; run: rowing; over: the card after it */
  const [phase, setPhase] = useState<"hangar" | "run" | "over">("hangar");
  const [auto, setAuto] = useState(false);
  const [, setN] = useState(0);
  const sp = useRef({ phase: "hangar" as "hangar" | "run" | "over", auto: false, nextAuto: 0, banked: true, pressed: null as { p: Pull; at: number } | null });
  sp.current.phase = phase;
  sp.current.auto = auto;

  /* upright or on its side, while it is up (orient.ts) */
  useEffect(() => turnFree(), []);

  const bankNow = () => {
    const g = game.current;
    if (!g || sp.current.banked) return;
    sp.current.banked = true;
    void bankHaul(g.S.me.haul);
  };

  const start = async () => {
    await Promise.all([loadGamePace(), loadTuning()]).catch(() => null);
    const picked = gamePaceNow();
    const h = hangar;
    game.current = createTelemetry({ seed: (Date.now() & 0xffffff) + 1, lv: h.lv as Levels, target: typeof picked === "number" ? picked : 120 });
    cam.current = null;
    sp.current.banked = false;
    sp.current.nextAuto = 0;
    setPhase("run");
  };

  const press = (p: Pull) => {
    const g = game.current;
    sp.current.pressed = { p, at: Date.now() };
    if (!g || sp.current.phase !== "run") return;
    g.stroke(paceOfPull(p, g.cfg.target));
  };
  const pressRef = useRef(press);
  pressRef.current = press;

  /* what is carried comes home however the run ends: on the clock, or with Close */
  const close = () => {
    bankNow();
    onClose();
  };
  useEffect(() => () => bankNow(), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let raf = 0,
      last = Date.now(),
      drawn = 0;
    const btn: boolean[] = [];
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const wall = Date.now();
      const rdt = Math.min(0.25, (wall - last) / 1000);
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
        if (edge(2)) pressRef.current("neutral");
        if (edge(0)) pressRef.current("light");
        if (edge(1)) pressRef.current("heavy");
        if (edge(3)) pressRef.current("super");
      }
      const g = game.current;
      if (g && sp.current.phase === "run") {
        let left = rdt;
        const n = Math.max(1, Math.ceil(left / (1 / 30)));
        const each = left / n;
        for (let i = 0; i < n; i++) {
          if (sp.current.auto && g.S.t >= sp.current.nextAuto) {
            sp.current.nextAuto = g.S.t + 60 / AUTO_SPM;
            const r = Math.random();
            g.pull(r < 0.6 ? "light" : r < 0.85 ? "heavy" : r < 0.93 ? "super" : "neutral");
          }
          g.step(each);
          left -= each;
        }
        if (g.S.t >= ROW_S) {
          bankNow();
          setPhase("over");
        }
      }
      if (wall - drawn >= 33) {
        drawn = wall;
        setN((v) => (v + 1) % 1e9);
      }
    };
    raf = requestAnimationFrame(frame);
    const key = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      for (const p of PULLS) if (PULL_KEYS[p].includes(k)) pressRef.current(p);
    };
    if (Platform.OS === "web" && typeof window !== "undefined") window.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(raf);
      if (Platform.OS === "web" && typeof window !== "undefined") window.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const g = game.current;
  const S = g?.S;
  const side = width > height;
  /* on its side the four chips run in one line; upright, two by two, so each name fits big */
  const chipH = side ? 70 : 64 * 2 + 10;
  const countSize = side ? 40 : 48;
  /* the last pull's name, big, for a moment */
  const lastAge = S?.last ? S.t - S.last.t : 99;
  const word = S?.last && lastAge < 0.9 ? S.last : null;
  const pressed = sp.current.pressed && Date.now() - sp.current.pressed.at < 180 ? sp.current.pressed.p : null;

  const chips = (
    <View style={{ position: "absolute", left: ins.left + 10, right: ins.right + 10, bottom: ins.bottom + 10, height: chipH, flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 10 }}>
      {PULLS.map((p) => {
        const on = pressed === p;
        const col = PULL_COLOR[p];
        return (
          <Pressable key={p} accessibilityRole="button" accessibilityLabel={PULL_NAME[p]} onPressIn={() => press(p)} style={{ flexGrow: 1, flexBasis: side ? 0 : "45%", height: side ? chipH : 64, borderRadius: 16, borderWidth: 4, borderColor: col, backgroundColor: on ? col : "rgba(7,9,13,0.72)", alignItems: "center", justifyContent: "center" }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 24, color: on ? GROUND : col }}>
              {PULL_NAME[p]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const topBar = (
    <View style={{ position: "absolute", left: ins.left + 12, right: ins.right + 12, top: ins.top + 10, flexDirection: "row", alignItems: "flex-start" }}>
      {big("Close", close)}
      <View style={{ flex: 1, alignItems: "center" }}>
        {S && phase === "run" ? <Text style={{ fontFamily: F.black, fontSize: side ? 40 : 44, color: WHITE, fontVariant: ["tabular-nums"], textShadowColor: "#000", textShadowRadius: 6 }}>{fmtClock(Math.max(0, ROW_S - S.t), false)}</Text> : null}
      </View>
      {phase === "run" ? big("Auto", () => setAuto((v) => !v), WHITE, auto) : <View style={{ width: 60 }} />}
    </View>
  );

  const haul = S && phase === "run" ? (
    <View pointerEvents="none" style={{ position: "absolute", left: ins.left + 16, top: ins.top + 84, rowGap: 4 }}>
      <Count kind="static" n={S.me.haul.static} size={countSize} />
      {S.me.lv.deep || S.me.haul.prism ? <Count kind="prism" n={S.me.haul.prism} size={countSize} /> : null}
    </View>
  ) : null;

  const shout = word ? (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: height * (side ? 0.24 : 0.28), alignItems: "center", opacity: Math.min(1, 2.4 * (1 - lastAge / 0.9)) }}>
      <Text style={{ fontFamily: F.black, fontSize: side ? 64 : 58, color: PULL_COLOR[word.pull], textShadowColor: "#000", textShadowRadius: 10 }}>{PULL_NAME[word.pull]}</Text>
    </View>
  ) : null;

  /* THE HANGAR: before a run and after it. What you brought home, what is banked, and the three
   * upgrades, each a big button with its price. */
  const card =
    phase !== "run" ? (
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(4,5,8,0.82)" }}>
        <ScrollView contentContainerStyle={{ paddingTop: ins.top + 86, paddingBottom: ins.bottom + 24, paddingLeft: ins.left + 20, paddingRight: ins.right + 20, alignItems: "center", rowGap: 16 }}>
          {phase === "over" && S ? (
            <>
              <Text style={{ fontFamily: F.black, fontSize: 26, color: DIM }}>Home with</Text>
              <View style={{ flexDirection: "row", columnGap: 28 }}>
                <Count kind="static" n={S.me.haul.static} size={56} />
                <Count kind="prism" n={S.me.haul.prism} size={56} />
              </View>
            </>
          ) : null}
          <Pressable onLongPress={() => void resetTeleHangar()} delayLongPress={1500}>
            <Text style={{ fontFamily: F.black, fontSize: 26, color: DIM, marginTop: phase === "over" ? 10 : 0 }}>Banked</Text>
          </Pressable>
          <View style={{ flexDirection: "row", columnGap: 28 }}>
            <Count kind="static" n={hangar.static} size={44} />
            <Count kind="prism" n={hangar.prism} size={44} />
          </View>
          <View style={{ width: "100%", maxWidth: 560, rowGap: 12, marginTop: 6 }}>
            {UPS.map((u) => {
              const cost = nextCost(hangar, u);
              const ok = canBuy(hangar, u);
              const lvShown = u === "deep" ? (hangar.lv.deep ? "ON" : "OFF") : `${hangar.lv[u]}/${LEVEL_MAX[u]}`;
              return (
                <Pressable key={u} accessibilityRole="button" disabled={!ok} onPress={() => void buyUp(u)} style={{ minHeight: 72, flexDirection: "row", alignItems: "center", paddingHorizontal: 18, borderRadius: 16, borderWidth: 3, borderColor: ok ? WHITE : "#2a3240", backgroundColor: ok ? "rgba(255,255,255,0.08)" : "transparent" }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: F.black, fontSize: 24, color: WHITE }}>{UP_NAME[u]}</Text>
                    <Text style={{ fontFamily: F.bold, fontSize: 18, color: DIM }}>{lvShown}</Text>
                  </View>
                  {cost ? (
                    <View style={{ alignItems: "flex-end", rowGap: 2, opacity: ok ? 1 : 0.5 }}>
                      {KINDS.filter((kd) => cost[kd] > 0).map((kd) => (
                        <Count key={kd} kind={kd} n={cost[kd]} size={26} />
                      ))}
                    </View>
                  ) : (
                    <Text style={{ fontFamily: F.black, fontSize: 22, color: DIM }}>MAX</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
          <View style={{ marginTop: 8 }}>{big(phase === "over" ? "Row again" : "Go", () => void start(), WHITE, true)}</View>
        </ScrollView>
      </View>
    ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: GROUND }}>
      {g ? <Field g={g} width={width} height={height} cam={cam} /> : <IdleField width={width} height={height} />}
      {haul}
      {shout}
      {phase === "run" ? chips : null}
      {card}
      {topBar}
    </View>
  );
}

/* Before the first run: the ground alone, so the card sits on the map. */
function IdleField({ width, height }: { width: number; height: number }) {
  const lines: ReactNode[] = [];
  const step = Math.min(width, height) / 6.5;
  for (let i = -Math.ceil(width / step) - 4; i < Math.ceil((width + height) / step) + 4; i++) {
    lines.push(<Line key={`a${i}`} x1={i * step} y1={0} x2={i * step + height * 2} y2={height} stroke={GRID} strokeWidth={1.5} />);
    lines.push(<Line key={`b${i}`} x1={i * step} y1={0} x2={i * step - height * 2} y2={height} stroke={GRID} strokeWidth={1.5} />);
  }
  return (
    <Svg width={width} height={height}>
      <Rect x={0} y={0} width={width} height={height} fill={GROUND} />
      {lines}
    </Svg>
  );
}

/* THE SCREEN. Its own safe-area provider: a Modal's content is outside the app's on an iPhone. */
export function TelemetryScreen({ onClose }: { onClose: () => void }) {
  return (
    <SafeAreaProvider>
      <Play onClose={onClose} />
    </SafeAreaProvider>
  );
}

/* Telemetry over the whole app, both ways up, while openTelemetry has it open (../telemetryDemo.ts).
 * Mounted once, at the app's root (App.tsx). */
export function TelemetryHost() {
  const open = useTelemetryOpen();
  return (
    <Modal visible={open} animationType="none" supportedOrientations={["portrait", "landscape-left", "landscape-right"]} onRequestClose={closeTelemetry}>
      {open ? (
        <Catch name="Telemetry" onClose={closeTelemetry}>
          <TelemetryScreen onClose={closeTelemetry} />
        </Catch>
      ) : null}
    </Modal>
  );
}
