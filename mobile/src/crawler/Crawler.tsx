import { useEffect, useRef, useState, type ReactNode } from "react";
import { Image, Pressable, Text, View, type ImageSourcePropType } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { F } from "../theme";
import { DARK, FLOORS, GLOW, SHEETS, SHEET_H, SHEET_W, SPRITES } from "./atlas";
import { TS } from "./floor";
import { LAP_LINES, fmtClock, fmtM, fmtPaceW, type Crawler, type G as Game, type Mob } from "./game";
import { HUD, LOOKS, LOOK_IDS, LOOK_NAME, isPaper, lookFor, objPal, partCol, rgb, rgba, shotCol, skillCol, styleOf, tone, zonePal, type Hud, type Look, type LookPick } from "./palette";
import { clamp, lerp } from "./rng";
import { SKILL_NAME, T, ZONES, actsOn, bandPace, heavyName, type Act, type Intent, type Skill } from "./tune";
import { SPELL_NAME, pullsOf, type Pull, type Spell } from "./cast";
import type { Crawled } from "./useCrawler";
import { hudScale } from "../layout";
import { useInsets, type Insets } from "../bleed";

/* THE DOTS (owner, 2026-11-29: "1:51 gets you this, gets you a green dot, and a green dot throws a
 * shuriken"): what a pull did, the same colour in the slot, the legend and the pool at her feet.
 * Nothing is no dot (a hollow ring), the shuriken green, the shield blue. */
export function actCol(a: Act, look: Look, heavy: Skill = "ward"): string {
  const paper = isPaper(look);
  if (a === "star") return paper ? "#2f7d32" : "#5fd35a";
  if (a === "ward") return heavyCol(heavy, paper);
  return HUD[look].huddim;
}
/* THE HEAVY PULL'S COLOUR, ITS ROOM'S SKILL (tune.ts HEAVY_ROTATION, owner, 2026-11-30): the
 * shield blue as before; the others each their own, kept clear of the light pull's green and the
 * enemy's orange and red. */
function heavyCol(s: Skill, paper: boolean): string {
  switch (s) {
    case "frost":
      return paper ? "#0f8a8a" : "#5fe0e0";
    case "mend":
      return paper ? "#b0306a" : "#ff7ab0";
    case "bomb":
      return paper ? "#6a3fa0" : "#c99bff";
    case "chain":
      return paper ? "#a07800" : "#ffd84a";
    default:
      return paper ? "#0077B6" : "#4aa8ff";
  }
}
/* TWO PULLS (cast.ts): each spell its colour, kept clear of the enemy's orange and red; the strike
 * the light pull's green, the shield the heavy pull's blue. */
export function spellCol(s: Spell, look: Look): string {
  const paper = isPaper(look);
  switch (s) {
    case "strike":
      return actCol("star", look);
    case "heavy":
      return heavyCol("chain", paper);
    case "heal":
      return heavyCol("mend", paper);
    case "frost":
      return heavyCol("frost", paper);
    case "bomb":
      return heavyCol("bomb", paper);
    case "dash":
      return paper ? "#3d6b2a" : "#c8f06a";
    case "mark":
      return paper ? "#7a5230" : "#e8c49a";
    case "rest":
      return HUD[look].huddim;
    default:
      return heavyCol("ward", paper);
  }
}
/* A pull's colour in the two slots: N none, L the light green, H the heavy blue. */
const pullCol = (p: Pull, look: Look): string => (p === "L" ? actCol("star", look) : p === "H" ? actCol("ward", look) : HUD[look].huddim);
/* What the player reads for a heavy pull: HEAVY · FROST. */
const heavyLabel = (s: Skill): string => `HEAVY · ${heavyName(s).toUpperCase()}`;
/* The acting enemy's intent: a jab orange, a slam red. */
const intentCol = (k: Intent, u: Hud): string => (k === "slam" ? u.bad : u.fire);
/* A palette's colours kept to a styled look's (palette.ts tone). */
function toned<P extends Record<string, string>>(p: P, look: Look): P {
  if (!styleOf(look)) return p;
  const o: Record<string, string> = {};
  for (const k in p) o[k] = tone(look, p[k]);
  return o as P;
}

/* THE ROW CRAWLER ON THE ARCADE PAGE (owner, 2026-11-28: "we can replace [the current game] with
 * this guy"). The world is the prototype's pixel world drawn with plain views: each floor a few
 * pre-painted squares (assets/crawler, scripts/crawler-art.ts), every sprite a crop of its skin's
 * sheet, the fog one soft image round her. The HUD is v3's: the three rooms of the floor, her
 * health bar, the room's health, the last stroke's pace in whole seconds (green on target, orange
 * at bomb pace, red slow), the three combo pips (red and a shake when a slow stroke breaks them),
 * the skill they are building, and in a hallway the meters rowed, the meters to go, the average
 * pace and the projected finish, big, either side of the walk. Drawn about 30 times a second
 * while the page is in view; the rules run whichever page is up (useCrawler.ts). */

export function CrawlerPage({ crawled, width, height, active }: { crawled: Crawled; width: number; height: number; active: boolean }) {
  const [, setN] = useState(0);
  /* Off the game's page the dive is paused (useCrawler.ts); in view it runs. */
  useEffect(() => {
    crawled.setPaused(!active);
    return () => crawled.setPaused(true);
  }, [active, crawled]);
  useEffect(() => {
    if (!active) return;
    return crawled.subscribe(() => setN((n) => (n + 1) % 1e9));
  }, [active, crawled]);
  const cam = useRef({ x: 0, y: 0, floor: -1, last: 0, hudLast: 0, cine: 0, rep: 0, fireSeq: 0, fireT: -9, eta: 0 });
  const c = crawled.crawler.current;
  if (!c || !width || !height) return <View style={{ width, height, backgroundColor: "#000" }} />;
  const look = lookFor(crawled.look, c.G.fi);
  return (
    <View style={{ width, height, overflow: "hidden", backgroundColor: rgba(LOOKS[look].fog, 1) }}>
      <World c={c} look={look} width={width} height={height} cam={cam.current} />
      <HudLayer c={c} crawled={crawled} look={look} width={width} height={height} cam={cam.current} />
    </View>
  );
}

type Cam = { x: number; y: number; floor: number; last: number; hudLast: number; cine: number; rep: number; fireSeq: number; fireT: number; eta: number };
type Ctx = { cx: number; cy: number; S: number; sheet: ImageSourcePropType; out: ReactNode[] };

/* A sprite with its feet at world (x, y), as the prototype's blit. */
function spr(k: Ctx, id: string, key: string, x: number, y: number, o: { flip?: boolean; a?: number; sy?: number; clipY?: number; /* Drawn this many times its size, feet where they were. */ z?: number } = {}) {
  const r = SPRITES[key] ?? SPRITES[key.replace(/\|1$/, "|0")];
  if (!r) return;
  const [sx, sy, w, h] = r;
  const q = o.sy && o.sy !== 1 ? Math.max(0.05, o.sy) : 1;
  const hh = Math.max(1, Math.round(h * q));
  const z = o.z ?? 1;
  const left = x - (w * z) / 2;
  const top = y - (hh - 1) * z;
  let vis = hh;
  if (o.clipY != null) vis = clamp((o.clipY - top) / z, 0, hh);
  if (vis <= 0.05) return;
  const S = k.S;
  const SZ = S * z;
  /* SMOOTH (owner, 2026-11-29: "Why can't we just have a nice smooth playback?"): positions are
   * kept to the fraction and rounded once, on the screen's own pixels, not the world's (a world
   * pixel is 2 to 4 of them, so rounding there walked her in hops against the camera). */
  k.out.push(
    <View
      key={id}
      style={{
        position: "absolute",
        left: Math.round((left - k.cx) * S),
        top: Math.round((top - k.cy) * S),
        width: w * SZ,
        height: Math.round(vis * SZ),
        overflow: "hidden",
        opacity: o.a ?? 1,
        transform: o.flip ? [{ scaleX: -1 }] : undefined,
      }}
    >
      <Image source={k.sheet} fadeDuration={0} style={{ position: "absolute", left: -sx * SZ, top: -sy * SZ * q, width: SHEET_W * SZ, height: SHEET_H * SZ * q }} />
    </View>,
  );
}
function rect(k: Ctx, id: string, x: number, y: number, w: number, h: number, color: string, a = 1) {
  if (w <= 0 || h <= 0) return;
  k.out.push(<View key={id} style={{ position: "absolute", left: Math.round((x - k.cx) * k.S), top: Math.round((y - k.cy) * k.S), width: Math.max(1, Math.round(w * k.S)), height: Math.max(1, Math.round(h * k.S)), backgroundColor: color, opacity: a }} />);
}
function oval(k: Ctx, id: string, x: number, y: number, rx: number, ry: number, color: string, a = 1) {
  if (rx <= 0 || ry <= 0) return;
  k.out.push(<View key={id} style={{ position: "absolute", left: (x - rx - k.cx) * k.S, top: (y - ry - k.cy) * k.S, width: rx * 2 * k.S, height: ry * 2 * k.S, borderRadius: rx * k.S, backgroundColor: color, opacity: a }} />);
}
function ring(k: Ctx, id: string, x: number, y: number, r: number, color: string, a: number) {
  if (r <= 0.5 || a <= 0) return;
  k.out.push(<View key={id} style={{ position: "absolute", left: (x - r - k.cx) * k.S, top: (y - r * 0.6 - k.cy) * k.S, width: r * 2 * k.S, height: r * 1.2 * k.S, borderRadius: r * k.S, borderWidth: k.S, borderColor: color, opacity: clamp(a, 0, 1) }} />);
}
const shadow = (k: Ctx, id: string, x: number, y: number, r: number) => oval(k, id, x, y, r, Math.max(1, r * 0.4), "rgba(0,0,0,0.35)");

/* THE SKILL'S OWN THING, in her hand or in the air (owner, 2026-11-29: "the skill at the very end
 * always looks like the shuriken"): the star, the bomb and the heart are their sprites; the others
 * are the HUD's mark for them, `size` world pixels across, centred on (x, y), on a glow of their
 * colour. */
function skillItem(k: Ctx, id: string, skill: Skill, x: number, y: number, look: Look, t: number, size = 11) {
  const col = skillCol(skill, look);
  if (skill === "star") {
    oval(k, id + "g", x, y, size * 0.5, size * 0.5, col, 0.35);
    spr(k, id, `o|star|${Math.floor(t * 20) % 2}`, x, y + 4);
    return;
  }
  if (skill === "bomb") {
    oval(k, id + "g", x, y, size * 0.55, size * 0.55, col, 0.35);
    spr(k, id, `o|bomb|${Math.floor(t * 12) % 2}`, x, y + 5);
    return;
  }
  if (skill === "mend") {
    oval(k, id + "g", x, y, size * 0.55, size * 0.55, col, 0.4);
    spr(k, id, "o|heart|0", x, y + 4);
    return;
  }
  oval(k, id + "g", x, y, size * 0.62, size * 0.62, col, 0.4);
  const S = k.S,
    px = size * S;
  k.out.push(
    <View key={id} style={{ position: "absolute", left: Math.round((x - k.cx) * S - px / 2), top: Math.round((y - k.cy) * S - px / 2), width: px, height: px }}>
      <SkillIcon kind={skill} u={HUD[look]} col={col} />
    </View>,
  );
}

function World({ c, look, width, height, cam }: { c: Crawler; look: Look; width: number; height: number; cam: Cam }) {
  const G = c.G;
  const fl = G.floor;
  const h = G.hero;
  const S = Math.max(1, Math.round(Math.min(width, height) / 200));
  const W = Math.ceil(width / S),
    H = Math.ceil(height / S);
  const L = LOOKS[look];
  const O = toned(objPal(look), look);
  const P = toned(zonePal(fl.zi, look), look);
  const t = G.t;
  /* The camera leads her a little and catches up; a new floor or a wake at camp snaps it. */
  const now = Date.now() / 1000;
  const rdt = Math.min(0.1, now - (cam.last || now));
  cam.last = now;
  const tx = h.x + h.vx * 0.35,
    ty = h.y - 8 + h.vy * 0.35;
  if (cam.floor !== G.fi || Math.hypot(tx - cam.x, ty - cam.y) > 220) {
    cam.x = tx;
    cam.y = ty;
    cam.floor = G.fi;
  } else {
    const kk = 1 - Math.exp(-rdt * 4);
    cam.x += (tx - cam.x) * kk;
    cam.y += (ty - cam.y) * kk;
  }
  const shx = G.shake > 0 ? Math.round((Math.random() - 0.5) * G.shake * 2) : 0,
    shy = G.shake > 0 ? Math.round((Math.random() - 0.5) * G.shake * 2) : 0;
  const cx = cam.x - W / 2 + shx,
    cy = cam.y - H * 0.55 + shy;
  const k: Ctx = { cx, cy, S, sheet: SHEETS[look], out: [] };

  /* the floor, the squares in view */
  const chunks = FLOORS[look][Math.min(G.fi, FLOORS[look].length - 1)] ?? [];
  for (const ch of chunks) {
    if (ch.x + ch.w < cx || ch.y + ch.h < cy || ch.x > cx + W || ch.y > cy + H) continue;
    k.out.push(<Image key={`f${ch.x}-${ch.y}`} source={ch.src} fadeDuration={0} style={{ position: "absolute", left: Math.round((ch.x - cx) * S), top: Math.round((ch.y - cy) * S), width: ch.w * S, height: ch.h * S }} />);
  }
  const inView = (x: number, y: number, m = 40) => x > cx - m && x < cx + W + m && y > cy - m && y < cy + H + m;
  /* doors, shutting behind her */
  for (const d of fl.doors.values()) {
    if (d.closed < 0.02 || !fl.seen[d.y * fl.mw + d.x]) continue;
    const X = d.x * TS,
      Y = d.y * TS;
    if (!inView(X, Y)) continue;
    const hh = Math.round(16 * d.closed);
    if (d.o === "h") {
      rect(k, `d${d.i}a`, X, Y, TS, hh, P.k);
      for (let i = 1; i < TS; i += 4) rect(k, `d${d.i}b${i}`, X + i, Y, 2, hh, O.M);
      if (hh > 6) rect(k, `d${d.i}c`, X, Y + 5, TS, 2, O.M);
    } else {
      rect(k, `d${d.i}a`, X + 5, Y, 6, hh, P.k);
      rect(k, `d${d.i}b`, X + 6, Y, 4, hh, O.M);
      rect(k, `d${d.i}c`, X + 6, Y, 1, hh, O.m);
    }
  }
  /* the stairs down, once the boss is down */
  const st = fl.stairs;
  if (st.open) {
    const X = st.x * TS,
      Y = st.y * TS;
    rect(k, "st", X, Y, TS, TS, P.k);
    for (let q = 0; q < 4; q++) rect(k, `st${q}`, X + 1 + q, Y + 1 + q * 4, TS - 2 - q * 2, 3, q % 2 ? P.fd : P.fa);
    if (Math.floor(t * 3) % 2) rect(k, "stb", X + 7, Y - 4, 2, 2, L.route);
  }
  /* torches */
  const lights: [number, number, number, number][] = [];
  for (const r of fl.rooms)
    for (const tc of r.torches) {
      if (!fl.seen[tc.ty * fl.mw + tc.tx]) continue;
      const X = tc.tx * TS + 8,
        Y = tc.ty * TS + 10;
      if (!inView(X, Y)) continue;
      rect(k, `tb${tc.tx}-${tc.ty}`, X - 2, Y, 4, 3, P.k);
      rect(k, `tw${tc.tx}-${tc.ty}`, X - 1, Y, 2, 4, O.w);
      if (tc.lit > 0.05) {
        spr(k, `tf${tc.tx}-${tc.ty}`, `o|flame|${Math.floor(t * 9 + tc.ph) % 3}`, X, Y + 1, { a: tc.lit });
        lights.push([X, Y, (56 + 6 * Math.sin(t * 11 + tc.ph)) * tc.lit, 0.9]);
      }
    }
  /* where a mob is coming in: a hole, a ripple, a falling shadow */
  G.mobs.forEach((m, i) => {
    if (m.state !== "enter" || m.t < 0) return;
    const x = Math.round(m.x),
      y = Math.round(m.y),
      q = m.t;
    if (m.type === "rat") {
      const r = q < 0.5 ? (q / 0.5) * 6 : q < 0.95 ? 6 : 0;
      oval(k, `en${i}`, x, y, r, r * 0.45, P.k);
    } else if (m.type === "eel") {
      const r = Math.min(1, q / 0.5);
      oval(k, `en${i}`, x, y, 7 * r, 3.2 * r, P.water);
      const rr = ((q * 1.4) % 1) * 12;
      ring(k, `enr${i}`, x, y, rr, P.waterHi, 1 - rr / 12);
    } else if (m.type === "crab" || m.type === "boss") {
      const big = m.type === "boss",
        T2 = big ? 2.0 : 1.2,
        f = clamp((q - (big ? 0.6 : 0)) / (T2 - (big ? 0.6 : 0)), 0, 1);
      if (q < T2 + 0.1) oval(k, `en${i}`, x, y, (big ? 16 : 7) * f, (big ? 6 : 3) * f, "rgba(0,0,0,0.45)");
    } else if (m.type === "wisp") {
      const r = q < 0.7 ? (q / 0.7) * 9 : q < 1.3 ? 9 : 0;
      oval(k, `en${i}`, x, y - 6, r * 0.7, r, P.k);
    }
  });
  /* everything that stands, back to front */
  const list: { y: number; d: () => void }[] = [];
  list.push({ y: h.y, d: () => drawHero(k, c, look) });
  G.mobs.forEach((m, i) => list.push({ y: m.y, d: () => drawMob(k, G, m, i) }));
  G.orbs.forEach((o, i) =>
    list.push({
      y: o.y,
      d: () => {
        shadow(k, `os${i}`, o.x, o.y, 3);
        spr(k, `o${i}`, "o|heart|0", o.x, o.y - o.z + 1 - Math.round(Math.sin(o.t * 8)));
      },
    }),
  );
  if (G.chest) {
    const ch = G.chest;
    list.push({
      y: ch.y,
      d: () => {
        shadow(k, "chs", ch.x, ch.y, 8);
        const b = ch.t < 0.3 ? Math.sin((ch.t / 0.3) * Math.PI) * 8 : 0;
        spr(k, "ch", `o|chest|${ch.open ? 1 : 0}`, ch.x, ch.y - b);
      },
    });
  }
  const fire = fl.fire;
  if (inView(fire.x, fire.y)) list.push({ y: fire.y, d: () => spr(k, "fire", `o|fire|${Math.floor(t * 8) % 3}`, fire.x, fire.y + 2) });
  lights.push([fire.x, fire.y - 4, 70, 1]);
  if (G.camp) {
    const cp = G.camp;
    const a = cp.out ? 1 - cp.out / 0.6 : Math.min(1, cp.t * 3);
    list.push({ y: cp.y, d: () => spr(k, "camp", `o|fire|${Math.floor(t * 8) % 3}`, cp.x, cp.y + 2, { a }) });
    lights.push([cp.x, cp.y - 4, 74 * a, 1]);
  }
  list.sort((a, b) => a.y - b.y).forEach((o) => o.d());
  /* throws and shots */
  G.shots.forEach((s, i) => {
    if (s.kind === "star") {
      if (s.delay > 0) return;
      const col = skillCol(s.skill, look);
      /* a streak behind it, the way it flies, in its colour */
      const [m] = s.asg[0];
      const dx = m.x - s.x,
        dy = m.y - 6 - s.y,
        d = Math.hypot(dx, dy) || 1;
      for (let q = 1; q <= (s.skill === "spear" ? 6 : 3); q++) rect(k, `sp${i}-${q}`, s.x - (dx / d) * q * 3 - 1, s.y - (dy / d) * q * 3 - 1, 3, 3, col, 0.8 - q * 0.12);
      skillItem(k, `s${i}`, s.skill, s.x, s.y, look, t, 13);
    } else if (s.kind === "bomb") {
      if (s.delay > 0) return;
      shadow(k, `ss${i}`, lerp(s.sx, s.tx ?? s.sx, s.t / s.dur), lerp(s.sy + 8, s.ty ?? s.sy, s.t / s.dur), 3);
      skillItem(k, `s${i}`, "bomb", s.x, s.y, look, t, 13);
    } else if (s.kind === "foe") {
      const col = shotCol(s.type, look),
        sp = Math.hypot(s.vx, s.vy) || 1;
      shadow(k, `ss${i}`, s.x, s.y + 8, 2);
      for (let q = 3; q >= 1; q--) rect(k, `st${i}-${q}`, s.x - (s.vx / sp) * q * 3 - 2, s.y - (s.vy / sp) * q * 3 - 2, 4, 4, col, 0.45 / q);
      rect(k, `sk${i}`, s.x - 3, s.y - 3, 6, 6, L.k);
      rect(k, `sc${i}`, s.x - 2, s.y - 2, 4, 4, col);
      rect(k, `sw${i}`, s.x - 1, s.y - 1, 2, 1, "#ffffff");
    }
    lights.push([s.x, s.y, s.kind === "foe" ? 16 : 22, 0.8]);
  });
  /* the chain spark's arcs */
  G.zaps.forEach((z, i) => {
    const n = Math.max(2, Math.round(Math.hypot(z.x2 - z.x1, z.y2 - z.y1) / 5));
    for (let q = 0; q <= n; q++) {
      const u = q / n;
      const j = q % 2 ? 2 : -2;
      rect(k, `z${i}-${q}`, lerp(z.x1, z.x2, u) + j * 0.5, lerp(z.y1, z.y2, u) + j, 2, 2, skillCol("chain", look), 1 - z.t / 0.35);
    }
  });
  if (G.boom) {
    const b = G.boom,
      r = 4 + b.t * 300;
    ring(k, "bm1", b.x, b.y, r, O.y, 1 - b.t * 1.8);
    ring(k, "bm2", b.x, b.y, r * 0.7, O.F, 1 - b.t * 1.8);
    lights.push([b.x, b.y, 120 * (1 - b.t * 1.8), 1]);
  }
  /* sparks, the newest sixty */
  const parts = G.parts.length > 60 ? G.parts.slice(G.parts.length - 60) : G.parts;
  parts.forEach((p, i) => rect(k, `p${i}`, p.x, p.y, p.s, p.s, partCol(p.c, look, fl.zi), clamp(1 - p.t / p.life, 0, 1)));

  /* THE DARK: the room she fights in lights up; the halls stay dim but for her own light. */
  const cur = G.inRoom || (G.mode !== "travel" ? G.room : null);
  const hereLit = cur && G.inRoom === cur ? lerp(0.72, 0.14, cur.lit) : 0.7;
  const fk = 0.92 + 0.08 * Math.sin(t * 13) * Math.sin(t * 7.3);
  const R = (G.mode === "ko" ? 44 : 68) * fk * 1.15;
  const fog = rgba(L.fog, 1);
  const hx = (h.x - cx) * S,
    hy = (h.y - 8 - cy) * S,
    rs = R * S;
  const dark: ReactNode = (
    <View key="dark" pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height, opacity: hereLit }}>
      <Image source={DARK} fadeDuration={0} tintColor={fog} style={{ position: "absolute", left: hx - rs, top: hy - rs, width: rs * 2, height: rs * 2, tintColor: fog }} />
      <View style={{ position: "absolute", left: 0, top: 0, width, height: Math.max(0, hy - rs), backgroundColor: fog }} />
      <View style={{ position: "absolute", left: 0, top: hy + rs, width, height: Math.max(0, height - hy - rs), backgroundColor: fog }} />
      <View style={{ position: "absolute", left: 0, top: hy - rs, width: Math.max(0, hx - rs), height: rs * 2, backgroundColor: fog }} />
      <View style={{ position: "absolute", left: hx + rs, top: hy - rs, width: Math.max(0, width - hx - rs), height: rs * 2, backgroundColor: fog }} />
    </View>
  );
  k.out.push(dark);
  /* the lamps' glow over the dark */
  const glowCol = rgba(L.light, 1);
  lights.forEach(([x, y, r, a], i) => {
    if (r < 10 || !inView(x, y, r)) return;
    k.out.push(<Image key={`g${i}`} source={GLOW} fadeDuration={0} tintColor={glowCol} style={{ position: "absolute", left: (x - r - cx) * S, top: (y - r - cy) * S, width: r * 2 * S, height: r * 2 * S, opacity: (look === "ink" ? 0.18 : 0.22) * a, tintColor: glowCol }} />);
  });
  /* over the dark: the way ahead in a hall, the mobs' health, the warning before a strike */
  c.route(150, 9).forEach((d, i) => rect(k, `r${i}`, d.x - 1, d.y - 1, 2, 2, L.route, d.k));
  G.mobs.forEach((m, i) => {
    if (m.state === "enter" || m.state === "dead") return;
    const boss = m.type === "boss",
      n = Math.ceil(m.max),
      sw = boss ? 4 : 5,
      w = n * sw + (n - 1),
      x = Math.round(m.x - w / 2),
      y = Math.round(m.y) - (boss ? 36 : m.type === "wisp" ? 23 : 20);
    rect(k, `hb${i}`, x - 1, y - 1, w + 2, 4, L.k);
    for (let j = 0; j < n; j++) {
      const fh = clamp(m.hp - j, 0, 1),
        fp = clamp(m.hp - m.pend - j, 0, 1),
        X = x + j * (sw + 1);
      rect(k, `hb${i}-${j}a`, X, y, sw, 2, "#4a1a14");
      if (fh > 0) rect(k, `hb${i}-${j}b`, X, y, Math.ceil(sw * fh), 2, "#ffffff");
      if (fp > 0) rect(k, `hb${i}-${j}c`, X, y, Math.ceil(sw * fp), 2, look === "ink" ? "#c0392b" : "#ff5a3c");
    }
    if (m.state === "tele" && !m.acts) {
      const ex = Math.round(m.x),
        ey = y - 9;
      rect(k, `tl${i}a`, ex - 2, ey - 1, 4, 9, L.k);
      rect(k, `tl${i}b`, ex - 1, ey, 2, 4, O.r);
      rect(k, `tl${i}c`, ex - 1, ey + 5, 2, 2, O.r);
    }
    /* THE INTENT OVER ITS HEAD (owner, 2026-11-29: "I also need to see the enemy's action ...
     * above the enemy's head. But it does need to be big enough"): a jab or a slam, its charge as
     * dots under it, swelling and red-ringed on the pull before it lands. */
    if (m.acts && m.intent && G.mode === "fight") {
      const it = m.intent,
        u = HUD[look],
        col = intentCol(it.kind, u),
        last = it.ch >= it.need - 1,
        big = it.kind === "slam";
      const sz = (big ? 26 : 20) * (last ? 1 + 0.12 * Math.sin(t * 12) : 1);
      const cx = m.x,
        cy = y - 6 - sz / 2 - 6;
      const px = sz * S;
      k.out.push(
        <View key={`in${i}`} style={{ position: "absolute", left: Math.round((cx - k.cx) * S - px / 2), top: Math.round((cy - k.cy) * S - px / 2), width: px, height: px, borderRadius: px / 2, backgroundColor: u.hud, borderWidth: Math.max(2, S * (last ? 2 : 1)), borderColor: col, padding: px * 0.14 }}>
          <IntentIcon kind={it.kind} col={col} />
        </View>,
      );
      const dw = 4,
        gap = 2,
        tw = it.need * dw + (it.need - 1) * gap;
      for (let q = 0; q < it.need; q++) rect(k, `ic${i}-${q}`, cx - tw / 2 + q * (dw + gap), cy + sz / 2 + 2, dw, 3, q < it.ch ? col : L.k, 1);
    }
  });
  /* the whole screen: a white flash, the red of a hit, the fade between floors */
  if (G.flash > 0) k.out.push(<View key="flash" style={{ position: "absolute", left: 0, top: 0, width, height, backgroundColor: "#ffffff", opacity: Math.min(1, G.flash * 1.2) }} />);
  if (G.hurtV > 0) k.out.push(<View key="hurt" style={{ position: "absolute", left: 0, top: 0, width, height, borderWidth: 4 * S, borderColor: "rgb(220,30,20)", opacity: Math.min(1, G.hurtV * 2) }} />);
  const fa = Math.max(G.fade, G.fadeOut);
  if (fa > 0) k.out.push(<View key="fade" style={{ position: "absolute", left: 0, top: 0, width, height, backgroundColor: L.k, opacity: clamp(fa, 0, 1) }} />);
  /* THE CAST, ACROSS THE WHOLE SCREEN (owner, 2026-11-29: "I see what skill we're casting down
   * at the bottom, but ... I need to see some effect on the screen"): a wash of the skill's colour,
   * a thick ring that runs out from her to the edges, and the skill's name, big, for a moment. */
  /* A pull a cast now (one pull, one action): the shuriken shows in the slot and its own flight;
   * the screen-wide wash, ring and name are kept for the shield, which is rarer and saves her. */
  /* Since 2026-11-30 the heavy pull's skill changes every room (tune.ts HEAVY_ROTATION): the
   * wash, the ring and the name are every heavy cast's, in its colour. */
  /* TWO PULLS (cast.ts): the spell the second pull cast, its name big in its colour, the strike
   * too; the wash and the ring for the others. One cast at a time: the newest replaces it. */
  const two = c.twoPull();
  /* the spell's name is up twice as long as a one-pull cast's (owner, 2026-12-01: "It needs to be
   * shown to me for a little longer"); the wash and the ring keep their pace */
  const NAME_S = two ? 1.8 : 0.9;
  const tc = two && G.two.cast && G.t - G.two.cast.t < NAME_S ? G.two.cast : null;
  const fx = two ? (tc ? { t: G.t - tc.t, n: tc.n } : null) : G.castFx && G.castFx.skill !== "star" ? G.castFx : null;
  if (fx && fx.t < NAME_S) {
    const fc = tc ? spellCol(tc.spell, look) : actCol("ward", look, G.castFx?.skill);
    const fname = tc ? SPELL_NAME[tc.spell].toUpperCase() : heavyLabel(G.castFx?.skill ?? "ward");
    const plain = !!tc && tc.spell === "strike";
    const u = fx.t;
    const R2 = 24 + (u / 0.6) * Math.max(width, height) * 0.9;
    if (!plain && u < 0.35) k.out.push(<View key="cfw" pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height, backgroundColor: fc, opacity: 0.22 * (1 - u / 0.35) }} />);
    if (!plain && u < 0.6)
      k.out.push(
        <View key={`cfr${fx.n}`} pointerEvents="none" style={{ position: "absolute", left: hx - R2, top: hy - 4 * S - R2, width: R2 * 2, height: R2 * 2, borderRadius: R2, borderWidth: Math.max(6, 5 * S), borderColor: fc, opacity: 0.85 * (1 - u / 0.6) }} />,
      );
    const ta = clamp(Math.min(u / 0.08, (NAME_S - u) / 0.25), 0, 1);
    k.out.push(
      <Text key="cfn" pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: height * 0.4, textAlign: "center", fontFamily: F.black, fontSize: Math.min(56, width * 0.12), letterSpacing: 2, color: fc, opacity: ta, textShadowColor: isPaper(look) ? "#fffaf0" : "#000000", textShadowRadius: 8, transform: [{ scale: 1 + 0.25 * clamp(1 - u / 0.15, 0, 1) }] }}>
        {fname}
      </Text>,
    );
  }
  /* the numbers that float up, and the sleepers' z */
  const toS = (x: number, y: number) => [(x - cx) * S, (y - cy) * S];
  G.pops.forEach((p, i) => {
    const a = clamp(1 - (p.t / p.dur) ** 2, 0, 1),
      [x, y] = toS(p.x, p.y - p.t * 16);
    const paperL = isPaper(look);
    const col =
      p.col === "hurt" ? (paperL ? "#c0392b" : "#ff6a4a") : p.col === "heal" ? (paperL ? "#2f7d32" : "#8be05a") : p.col === "big" ? (paperL ? "#d9822b" : "#ffd36b") : paperL ? "#1c1a17" : "#ffffff";
    /* a hit's number pops big and settles */
    const sc = p.col === "dmg" || p.col === "big" ? 1 + 0.5 * clamp(1 - p.t / 0.15, 0, 1) : 1;
    k.out.push(
      <Text key={`pop${i}`} style={{ position: "absolute", left: x - 60, top: y - p.size * 0.6, width: 120, textAlign: "center", fontFamily: F.black, fontSize: p.size, color: col, opacity: a, textShadowColor: L.pop, textShadowRadius: 4, textShadowOffset: { width: 0, height: paperL ? 0 : 1 }, transform: [{ scale: sc }] }}>
        {p.txt}
      </Text>,
    );
  });
  const zs: [number, number, number][] = [];
  if (c.heroPose().pose === "sit" && G.rest) zs.push([h.x + 5 * HERO_Z, h.y - 22 * HERO_Z, 0]);
  if (G.rest && c.fighting()) for (const m of G.mobs) if (m.state !== "dead" && m.state !== "enter") zs.push([m.x + 4, m.y - (m.type === "boss" ? 36 : 20), m.anim]);
  zs.forEach(([x0, y0, ph], i) => {
    const q = (t * 0.7 + ph) % 1,
      [x, y] = toS(x0 + q * 4, y0 - q * 10);
    k.out.push(
      <Text key={`z${i}`} style={{ position: "absolute", left: x - 10, top: y - 12, width: 20, textAlign: "center", fontFamily: F.black, fontSize: 20, color: isPaper(look) ? HUD[look].hudk : "#ffffff", opacity: 1 - q, textShadowColor: L.pop, textShadowRadius: isPaper(look) ? 0 : 3 }}>
        z
      </Text>,
    );
  });
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height }}>
      {k.out}
    </View>
  );
}

/* HER SIZE ON SCREEN (owner, 2026-11-29: "maybe my character is a little bigger so I can see it a
 * little easier"): drawn 1.4 times the sheet, feet where they were; the bubble, the shadow and what
 * she holds grow with her. The world, the mobs and the hit numbers keep their size. */
const HERO_Z = 1.4;
function drawHero(k: Ctx, c: Crawler, look: Look) {
  const G = c.G,
    h = G.hero;
  const { pose, f, dir } = c.heroPose();
  const flash = h.hurtT > 0.2 && (pose === "hurt" || pose === "roll") ? 1 : 0;
  const key = `h|${dir === "l" ? "r" : dir}|${pose}|${f}|${flash}`;
  if (h.sink > 0.001) {
    spr(k, "hero", key, h.x, h.y + 1 + h.sink * 18 * HERO_Z, { a: 1 - h.sink * 0.5, clipY: h.y + 1, flip: dir === "l", z: HERO_Z });
    return;
  }
  /* WHAT THE PULL DID, READ FROM THE SEAT: a pool of its dot's colour spreads under her feet and
   * fades (owner, 2026-11-29: "It's hard to tell by just looking at my character ...", round 71). */
  const a = G.act,
    age = a ? G.t - a.t : 9;
  if (a && a.kind !== "none" && age < 0.9 && c.fighting()) {
    const q = 1 - age / 0.9;
    oval(k, "pool", h.x, h.y, 8 + (1 - q) * 8, (8 + (1 - q) * 8) * 0.38, actCol(a.kind, look, a.skill), 0.45 * q);
  }
  shadow(k, "heros", h.x, h.y, 5 * HERO_Z);
  spr(k, "hero", key, h.x, h.y + 1, { flip: dir === "l", z: HERO_Z });
  /* A WARD: a soft bubble round her until it takes a blow (owner, 2026-11-29: "I don't like the
   * animation for the shield ... like a track around my body"). */
  if (G.ward > 0) {
    const wc = actCol("ward", look),
      br = (13 + Math.sin(G.t * 3) * 0.8) * HERO_Z;
    oval(k, "wardg", h.x, h.y - 8 * HERO_Z, br + 2, br + 2, wc, 0.1);
    oval(k, "ward", h.x, h.y - 8 * HERO_Z, br, br, wc, 0.16);
    oval(k, "wardh", h.x - br * 0.4, h.y - 8 * HERO_Z - br * 0.45, br * 0.28, br * 0.18, "#ffffff", 0.45);
    /* ITS TURNS LEFT, over the bubble (owner, 2026-11-29: "It's not super clear that it lasts 2
     * turns ... I had to learn that"): a dot a pull it is still up, the spent ones hollow. */
    const py = h.y - 8 * HERO_Z - br - 5;
    for (let q = 0; q < T.shieldPulls; q++) {
      const px = h.x + (q - (T.shieldPulls - 1) / 2) * 7;
      oval(k, `wardp${q}`, px, py, 2.6, 2.6, q < G.ward ? wc : "rgba(0,0,0,0.25)", q < G.ward ? 1 : 0.6);
    }
  }
  if (pose === "wind") skillItem(k, "herowind", "star", h.x + (dir === "l" ? 3 : dir === "r" ? -3 : 5) * HERO_Z, h.y - 21 * HERO_Z, look, G.t, 12 * HERO_Z);
}

function drawMob(k: Ctx, G: Game, m: Mob, i: number) {
  const z = G.floor.zi;
  const pose = m.state === "tele" ? "tele" : m.state === "move" ? "move" : "idle";
  const f = pose === "move" ? Math.floor(m.anim * 7) % 2 : Math.floor(m.anim * 2.5) % 2;
  const flash = m.hurtT > 0 ? 1 : 0;
  const boss = m.type === "boss",
    flip = !boss && m.type !== "crab" && m.face < 0;
  const key = (p: string, fr: number, fl: number) => (boss ? `B|${z}|${p}|${fr}|${fl}` : `m|${z}|${m.type}|${p}|${fr}|${fl}`);
  const x = m.x,
    y = m.y,
    id = `m${i}`;
  if (m.state === "dead") {
    const q = clamp(m.deadT / 0.45, 0, 1);
    if (q >= 1) return;
    shadow(k, id + "s", x, y, boss ? 14 : 5);
    spr(k, id, key("idle", 0, q < 0.3 ? 1 : 0), x, y + 1, { flip, a: 1 - q, sy: 1 - q * 0.8 });
    return;
  }
  if (m.state === "enter") {
    if (m.t < 0) return;
    const q = m.t;
    if (m.type === "rat") {
      if (q < 0.5) return;
      const p = clamp((q - 0.5) / 0.4, 0, 1);
      spr(k, id, key("idle", 0, 0), x, y + 1 + Math.round((1 - p) * 18), { flip, clipY: y + 1 });
      return;
    }
    if (m.type === "eel") {
      if (q < 0.6) return;
      const p = clamp((q - 0.6) / 0.7, 0, 1);
      spr(k, id, key("idle", 0, 0), x, y + 1 + Math.round((1 - p) * 18), { flip, clipY: y + 1 });
      return;
    }
    if (m.type === "wisp") {
      if (q < 0.7) return;
      const p = clamp((q - 0.7) / 0.6, 0, 1);
      spr(k, id, key("idle", f, p < 0.5 ? 1 : 0), x, y + 1, { flip, a: p });
      return;
    }
    if (m.type === "crab") {
      const T2 = 1.2;
      if (q < T2) {
        spr(k, id, key("idle", 0, 0), x, y - (1 - (q / T2) ** 2) * 150);
        return;
      }
      shadow(k, id + "s", x, y, 7);
      spr(k, id, key("idle", 0, 0), x, y + 1, { sy: q < 1.4 ? 0.75 + ((q - T2) / 0.2) * 0.25 : 1 });
      return;
    }
    if (boss) {
      const T2 = 2.0;
      if (q < T2) {
        if (q < 0.6) return;
        spr(k, id, key("idle", 0, 0), x, y - (1 - ((q - 0.6) / (T2 - 0.6)) ** 2) * 190);
        return;
      }
      shadow(k, id + "s", x, y, 15);
      spr(k, id, key(q > 2.2 ? "attack" : "idle", 0, 0), x, y + 1, { sy: q < 2.2 ? 0.7 + ((q - T2) / 0.2) * 0.3 : 1 });
      if (q > 2.2) ring(k, id + "r", x, y - 6, (q - 2.2) * 120, "#ffffff", 1 - (q - 2.2) / 0.5);
      return;
    }
  }
  shadow(k, id + "s", x, y, boss ? 15 : 5);
  const p = G.rest ? "idle" : pose;
  const bob = m.type === "wisp" ? Math.round(Math.sin(m.anim * 4) * 1.5) - 3 : 0;
  const jx = m.state === "tele" && Math.floor(m.anim * 30) % 2 ? 1 : 0;
  spr(k, id, key(p, f, flash), x + jx, y + 1 + bob, { flip });
  /* frost: the room's mobs rimed over while it lasts */
  if (G.slowT > 0) oval(k, id + "f", x, y - (boss ? 12 : 6), boss ? 14 : 7, boss ? 12 : 6, "#bfefff", 0.3 * Math.min(1, G.slowT));
}

/* ---------- HUD ---------- */
function Heart({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path fill={color} d="M8 14.5 1.6 8.2A3.9 3.9 0 0 1 8 3.4a3.9 3.9 0 0 1 6.4 4.8Z" />
    </Svg>
  );
}
function Skull({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path fill={color} d="M8 1.5c-3.6 0-6 2.4-6 5.6 0 2 1 3.4 2.4 4.1V14h7.2v-2.8C13 10.5 14 9.1 14 7.1c0-3.2-2.4-5.6-6-5.6Zm-2.6 5.2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm5.2 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z" />
    </Svg>
  );
}
/* THE SKILL SLOT: the skill the three pips are building, each its own mark. */
function SkillIcon({ kind, u, col }: { kind: Skill; u: Hud; col: string }) {
  const star = "M12 1.5l2.6 7.4 7.9.2-6.3 4.8 2.3 7.6L12 17l-6.5 4.5 2.3-7.6L1.5 9.1l7.9-.2Z";
  switch (kind) {
    case "bomb":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Circle cx={10.5} cy={14} r={7.5} fill={u.hudk} />
          <Circle cx={8} cy={11.5} r={2} fill={u.track} />
          <Path d="M15.5 8.5 18 6" stroke={u.hudk} strokeWidth={2.2} fill="none" />
          <Path d="M19.5 1.5l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9Z" fill={u.fire} />
        </Svg>
      );
    case "twin":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Path d={star} fill={u.hudk} transform="translate(-1 3) scale(0.62)" />
          <Path d={star} fill={col} transform="translate(9.5 -0.5) scale(0.62)" />
        </Svg>
      );
    case "chain":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Path d="M14 1 4 13.5h6.5L8 23l11-13h-6.8Z" fill={col} stroke={u.hudk} strokeWidth={1.2} strokeLinejoin="round" />
        </Svg>
      );
    case "mend":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Path d="M12 21.5 2.4 12.3A5.8 5.8 0 0 1 12 5.1a5.8 5.8 0 0 1 9.6 7.2Z" fill={u.hudk} />
          <Path d="M12 9v7M8.5 12.5h7" stroke={col} strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      );
    case "frost":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5" stroke={col} strokeWidth={2.2} strokeLinecap="round" fill="none" />
          <Circle cx={12} cy={12} r={2.4} fill={u.hudk} />
        </Svg>
      );
    case "ward":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Path d="M12 1.8 3.5 5v6.2c0 5.2 3.6 9.3 8.5 11 4.9-1.7 8.5-5.8 8.5-11V5Z" fill={u.hudk} />
          <Path d="M12 5.5 7 7.4v4c0 3.3 2.1 5.9 5 7.1Z" fill={col} />
        </Svg>
      );
    case "spear":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Path d="M3 21 17 7" stroke={u.hudk} strokeWidth={2.6} strokeLinecap="round" />
          <Path d="M22.5 1.5 14 4.6l5.4 5.4Z" fill={col} stroke={u.hudk} strokeWidth={1} strokeLinejoin="round" />
        </Svg>
      );
    default:
      return (
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Path d={star} fill={u.hudk} />
          <Circle cx={12} cy={12} r={2.4} fill={u.track} />
        </Svg>
      );
  }
}
function Bar({ u, fill, trail, trailColor, color, shakeX, glow, width }: { u: Hud; fill: number; trail: number; trailColor: string; color: string; shakeX?: number; glow?: string; width: number }) {
  return (
    <View style={{ width, height: 20, backgroundColor: u.track, borderWidth: 2, borderColor: glow ?? u.line, borderRadius: 4, overflow: "hidden", transform: shakeX ? [{ translateX: shakeX }] : undefined }}>
      <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${clamp(trail, 0, 1) * 100}%`, backgroundColor: trailColor }} />
      <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${clamp(fill, 0, 1) * 100}%`, backgroundColor: color }} />
    </View>
  );
}

/* THE ENEMY'S INTENT: a jab is a claw's single slash, a slam a fist coming down with its shock. */
export function IntentIcon({ kind, col }: { kind: Intent; col: string }) {
  if (kind === "slam")
    return (
      <Svg width="100%" height="100%" viewBox="0 0 24 24">
        <Path d="M7 2.5h10v8.5H7Z" fill={col} />
        <Path d="M9 11v4h6v-4" fill={col} />
        <Path d="M2 21.5h20M4.5 18l-2-2M19.5 18l2-2M12 17.5v-1" stroke={col} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      </Svg>
    );
  return (
    <Svg width="100%" height="100%" viewBox="0 0 24 24">
      <Path d="M5 19 17.5 6.5" stroke={col} strokeWidth={3.2} strokeLinecap="round" />
      <Path d="M20.5 3.5 13 5.4l5.6 5.6Z" fill={col} />
    </Svg>
  );
}
/* NOTHING: a ring with a bar through it (a pull slower than target). */
function NoneIcon({ col }: { col: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={8} stroke={col} strokeWidth={2.4} fill="none" />
      <Path d="M6.5 17.5 17.5 6.5" stroke={col} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}
/* What a pull does, as a mark: nothing, the shuriken, the shield. */
export function ActIcon({ kind, u, col, skill }: { kind: Act; u: Hud; col: string; skill?: Skill }) {
  if (kind === "none") return <NoneIcon col={col} />;
  return <SkillIcon kind={kind === "ward" && skill ? skill : kind} u={u} col={col} />;
}
/* A two-pull spell's mark (cast.ts): the skills' marks where one fits, a dash's chevrons and a
 * mark's crosshair of their own. */
export function SpellIcon({ spell, u, col }: { spell: Spell; u: Hud; col: string }) {
  if (spell === "dash")
    return (
      <Svg width="100%" height="100%" viewBox="0 0 24 24">
        <Path d="M3 4.5 10.5 12 3 19.5M12 4.5 19.5 12 12 19.5" stroke={col} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    );
  if (spell === "mark")
    return (
      <Svg width="100%" height="100%" viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={7.5} stroke={col} strokeWidth={2.6} fill="none" />
        <Path d="M12 1.5v6M12 16.5v6M1.5 12h6M16.5 12h6" stroke={col} strokeWidth={2.6} strokeLinecap="round" />
      </Svg>
    );
  if (spell === "rest") return <NoneIcon col={col} />;
  const sk: Skill = spell === "strike" ? "star" : spell === "heavy" ? "chain" : spell === "shield" ? "ward" : spell === "heal" ? "mend" : spell;
  return <SkillIcon kind={sk} u={u} col={col} />;
}
/* A big round slot: the ring and fill in `col`, a mark inside. */
function Slot({ d, ring, fill, children, scale = 1, glow }: { d: number; ring: string; fill: string; children: ReactNode; scale?: number; glow?: string }) {
  return (
    <View style={{ width: d, height: d, borderRadius: d / 2, borderWidth: Math.max(3, d * 0.06), borderColor: ring, backgroundColor: fill, alignItems: "center", justifyContent: "center", padding: d * 0.16, transform: [{ scale }], shadowColor: glow, shadowOpacity: glow ? 0.9 : 0, shadowRadius: glow ? 12 : 0 }}>
      {children}
    </View>
  );
}

/* THE HUD HAS NO BOX (owner, 2026-11-29, round 71): every piece carries its own contrast; the bars
 * are a set width whatever the floor's room count; the room pips sit in the middle.
 * ROUND 83 (owner, 2026-11-29, playing it on his phone on its side):
 *  - ONE ACTION SLOT, MUCH BIGGER ("Just one bubble"; "the circles that show what the skill is
 *    going to be need to be bigger"): under her health bar, what her last pull did, in its dot's
 *    colour, pulsing on each pull. The three pips, the slot square and the pace are gone ("I don't
 *    think that we need to show what I rode").
 *  - THE ENEMY'S INTENT, ALWAYS SHOWN: the same size under the room's bar, the acting enemy's jab
 *    or slam and its charge (and over its head in the world).
 *  - THE FLOOR on the walk, over the room pips ("as we're walking to it, we can show it"), not in
 *    a fight.
 *  - THE WALK TEACHES WITH NO WORDS ("1:51 gets you this, gets you a green dot, and a green dot
 *    throws a shuriken"): a legend of the bands, pace → dot → what it does, the newest lit.
 *  - INSIDE THE SAFE AREA (src/bleed.ts): the world runs edge to edge, the HUD keeps clear of the
 *    notch and the home bar.
 *  - NO SHADE OVER THE BARS ("there's some drop shadow when we're going from room to room ...
 *    half clipping the health bars"): the walk's letterbox is at the foot only. */
function HudLayer({ c, crawled, look, width, height, cam }: { c: Crawler; crawled: Crawled; look: Look; width: number; height: number; cam: Cam }) {
  const G = c.G;
  const u = HUD[look];
  const ins: Insets = useInsets();
  const land = width > height;
  const narrow = width < 380;
  /* ON AN IPAD THE HUD READS BIGGER (src/layout.ts hudScale; 1 on a phone). */
  const z = hudScale(width, height);
  const tg = c.target();
  const now = Date.now() / 1000;
  const rdt = Math.min(0.1, Math.max(0, now - (cam.hudLast || now)));
  cam.hudLast = now;
  const dist = c.cfg.distance;
  const paper = isPaper(look);
  const halo = { textShadowColor: paper ? "rgba(244,239,228,0.95)" : "rgba(0,0,0,0.9)", textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 } };
  /* the safe area, and a margin inside it */
  const padL = ins.left + (land ? 14 : 12),
    padR = ins.right + (land ? 14 : 12),
    padT = Math.max(ins.top, land ? 8 : 10),
    padB = ins.bottom + 14;
  const innerW = width - ins.left - ins.right;
  const barW = land ? clamp(innerW * 0.22, 140, 230 * z) : Math.floor((Math.min(innerW, 560 * z) - 24 - 14 - 2 * 27 * z) / 2);
  /* health */
  const low = G.hp > 0 && G.hp <= 25;
  const hitShake = G.hero.hurtT > 0.15 ? (Math.floor(G.t * 40) % 2 ? 3 : -3) : 0;
  const hpBox = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
      <Heart color={u.hp} size={20 * z} />
      <Bar u={u} width={barW} fill={G.hp / T.hpMax} trail={G.hpTrail / T.hpMax} trailColor={u.hptrail} color={u.hp} shakeX={hitShake} glow={low && Math.floor(G.t * 2) % 2 ? u.hp : undefined} />
    </View>
  );
  /* the room's health: what is left, and what is already on its way to it */
  const inFight = c.fighting() || G.mode === "ko";
  let rhp = 0,
    rpd = 0;
  if (inFight)
    for (const m of G.mobs) {
      if (m.state === "dead") continue;
      rhp += m.hp;
      rpd += Math.max(0, m.hp - m.pend);
    }
  const roomBox = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7, opacity: inFight ? 1 : 0.3 }}>
      <Bar u={u} width={barW} fill={inFight ? rpd / G.roomMax : 0} trail={inFight ? rhp / G.roomMax : 0} trailColor={rgba(rgb(u.hudk.length === 7 ? u.hudk : "#ffffff"), 0.35)} color={u.room} />
      <Skull color={u.room} size={20 * z} />
    </View>
  );
  /* the walk: the bars' letterbox at the foot, the report, the legend */
  const cineOn = G.mode === "travel" && !G.rest;
  cam.cine += ((cineOn ? 1 : 0) - cam.cine) * Math.min(1, rdt * 4);
  const rep = cineOn && G.stateT > 0.9 && !(G.leg && G.leg.toStairs && G.leg.m / G.leg.meters > 0.8);
  /* in slowly on the walk, out quickly at the door so the fight starts clean */
  cam.rep += ((rep ? 1 : 0) - cam.rep) * Math.min(1, rdt * (rep ? 3 : 9));
  /* the floor's rooms, 3 to 5, and the boss last (square), in the middle; over them on the walk,
   * the floor */
  const fr = c.floorRooms();
  const kRoom = fr.k;
  const pulse = 1 + 0.3 * (0.5 + 0.5 * Math.sin(G.t * Math.PI * 2.5));
  const dive = (
    <View style={{ alignItems: "center", gap: 4 }}>
      <Text style={{ fontFamily: F.black, fontSize: 16 * z, letterSpacing: 4, color: u.title, opacity: cam.cine, height: cam.cine > 0.02 ? undefined : 0, ...halo }}>{`FLOOR ${G.fi + 1}`}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
        {Array.from({ length: fr.n + 1 }, (_, i) => {
          const boss = i === fr.n;
          return (
            <View
              key={i}
              style={{
                width: (boss ? 20 : 15) * z,
                height: (boss ? 20 : 15) * z,
                borderRadius: (boss ? 4 : 8) * z,
                borderWidth: 3,
                marginLeft: boss ? 4 : 0,
                borderColor: i < kRoom ? u.ok : i === kRoom ? (boss ? u.bad : u.hudk) : boss ? u.bad : u.huddim,
                backgroundColor: i < kRoom ? u.ok : u.track,
                transform: i === kRoom && G.mode !== "win" ? [{ scale: pulse }] : undefined,
              }}
            />
          );
        })}
      </View>
    </View>
  );
  /* THE ONE ACTION SLOT: what her last pull did, in a fight; it pulses as each pull lands. */
  const slotD = Math.round(clamp(Math.min(width, height) * (land ? 0.21 : 0.2), 66, 170));
  const a = G.act;
  const aAge = a ? G.t - a.t : 9;
  const aPing = a ? 1 + 0.16 * clamp(1 - aAge / 0.35, 0, 1) : 1;
  const fightOn = c.fighting() && !G.rest;
  const aKind: Act = a ? a.kind : "none";
  const aCol = actCol(aKind, look, a?.skill);
  const shieldUp = G.ward > 0;
  /* the room's heavy pull, named under the slot once heavy is taught (tune.ts HEAVY_ROTATION) */
  const hvy = c.heavy();
  const hvyOn = actsOn(G.fi).includes("ward");
  const hvyCol = actCol("ward", look, hvy);
  const slot1 = fightOn ? (
    <View style={{ alignItems: "center", gap: 6 }}>
      <Slot d={slotD} ring={shieldUp ? actCol("ward", look) : a ? aCol : u.huddim} fill={a && aKind !== "none" ? aCol : u.track} scale={aPing} glow={shieldUp ? actCol("ward", look) : undefined}>
        {a ? <ActIcon kind={aKind} skill={a.skill} u={u} col={aKind === "none" ? u.huddim : u.track} /> : null}
      </Slot>
      {hvyOn ? <Text style={{ fontFamily: F.black, fontSize: 13 * z, letterSpacing: 1.5, color: hvyCol, ...halo }}>{heavyLabel(hvy)}</Text> : null}
      {/* The shield's turns left, as the enemy's charge shows its dots: one a pull it is still up. */}
      {shieldUp ? (
        <View style={{ flexDirection: "row", gap: 6 }}>
          {Array.from({ length: T.shieldPulls }, (_, q) => (
            <View key={q} style={{ width: 14 * z, height: 14 * z, borderRadius: 7 * z, borderWidth: 2, borderColor: actCol("ward", look), backgroundColor: q < G.ward ? actCol("ward", look) : u.track }} />
          ))}
        </View>
      ) : null}
    </View>
  ) : null;
  /* THE TWO SLOTS (two pulls, cast.ts; owner, 2026-11-30, mobile/BUG-JUICE.md section 4: "The HUD
   * shows two empty slots that fill left to right; the second pull casts and both clear"). Read
   * from the seat (3 to 6 feet), so two big slots: an empty one a dim ring, a pull its colour and
   * its letter (N, L, H). For a moment after a cast the pair stays lit, ringed in the spell's
   * colour, then both clear; the spell's name goes up big in the middle of the screen (World).
   * Under them only what is waiting on her: the shield's turns, a dash ready, a mark. */
  const two = c.twoPull();
  const tw = G.two;
  const castAge = tw.cast ? G.t - tw.cast.t : 9;
  const showPair = !tw.slots.length && tw.cast && castAge < 0.45 ? tw.cast : null;
  const held: (Pull | null)[] = showPair ? showPair.pair : [tw.slots[0] ?? null, null];
  const d2 = Math.round(slotD * 0.86);
  const ringOf = (p: Pull | null) => (showPair ? spellCol(showPair.spell, look) : p ? pullCol(p, look) : u.huddim);
  const waiting: { k: string; col: string }[] = [];
  if (two && tw.dash > 0) waiting.push({ k: "DASH", col: spellCol("dash", look) });
  if (two && tw.mark) waiting.push({ k: "×2", col: spellCol("mark", look) });
  const slots2 = fightOn ? (
    <View style={{ alignItems: "center", gap: 6 }}>
      <View style={{ flexDirection: "row", gap: Math.round(d2 * 0.14) }}>
        {held.map((p, q) => (
          <Slot key={q} d={d2} ring={ringOf(p)} fill={p && p !== "N" ? pullCol(p, look) : u.track} scale={showPair ? 1 + 0.12 * clamp(1 - castAge / 0.3, 0, 1) : p && q === 0 && aAge < 0.35 ? aPing : 1} glow={showPair ? spellCol(showPair.spell, look) : undefined}>
            {p ? <Text style={{ fontFamily: F.black, fontSize: d2 * 0.5, lineHeight: d2 * 0.62, color: p === "N" ? u.huddim : u.track }}>{p}</Text> : null}
          </Slot>
        ))}
      </View>
      {shieldUp ? (
        <View style={{ flexDirection: "row", gap: 6 }}>
          {Array.from({ length: T.shieldPulls }, (_, q) => (
            <View key={q} style={{ width: 14 * z, height: 14 * z, borderRadius: 7 * z, borderWidth: 2, borderColor: actCol("ward", look), backgroundColor: q < G.ward ? actCol("ward", look) : u.track }} />
          ))}
        </View>
      ) : null}
      {waiting.length ? (
        <View style={{ flexDirection: "row", gap: 12 }}>
          {waiting.map((w) => (
            <Text key={w.k} style={{ fontFamily: F.black, fontSize: 18 * z, letterSpacing: 1.5, color: w.col, ...halo }}>
              {w.k}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  ) : null;
  const slot = two ? slots2 : slot1;
  /* THE ENEMY'S INTENT, mirrored in the HUD: the acting enemy's jab or slam and its charge */
  const foe = G.foe;
  const it = fightOn && G.mode === "fight" && foe && foe.state !== "dead" ? foe.intent : null;
  const iLast = it ? it.ch >= it.need - 1 : false;
  const iCol = it ? intentCol(it.kind, u) : u.huddim;
  const intent = it ? (
    <View style={{ alignItems: "center", gap: 6 }}>
      <Slot d={slotD} ring={iCol} fill={u.hud} scale={iLast ? 1 + 0.08 * Math.sin(G.t * 12) : 1}>
        <IntentIcon kind={it.kind} col={iCol} />
      </Slot>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {Array.from({ length: it.need }, (_, q) => (
          <View key={q} style={{ width: 14 * z, height: 14 * z, borderRadius: 7 * z, borderWidth: 2, borderColor: iCol, backgroundColor: q < it.ch ? iCol : u.track }} />
        ))}
      </View>
    </View>
  ) : null;
  /* THE WALK'S LEGEND: each band this floor knows, slowest first: its pace (whole seconds), its
   * dot, what it does; the newest band lit and pulsing. No words. */
  /* two pulls: the bands as the three pulls, the heavy one once a spell takes it, each its letter */
  const acts: Act[] = two ? (c.known().some((s) => pullsOf(s).includes("H")) ? ["none", "star", "ward"] : ["none", "star"]) : actsOn(G.fi);
  const newest = acts[acts.length - 1];
  const lp = (land ? 30 : narrow ? 26 : 30) * z;
  const dotD = Math.round(lp * 0.95);
  const fresh = G.meters < 1 && G.strokes === 0;
  /* the legend steps aside while a title (the floor, a knockout) has the middle */
  const tUp = G.ttl ? clamp(Math.min(G.ttl.t / 0.6, (G.ttl.dur - G.ttl.t) / 0.6), 0, 1) : 0;
  const legendOn = Math.max(cam.rep, fresh && G.mode === "travel" ? 1 : 0) * (1 - tUp);
  const legend = (
    <View style={{ gap: 10 * z }}>
      {acts.map((k2) => {
        const col = actCol(k2, look, hvy);
        const lit = k2 === newest;
        const pz = lit ? 1 + 0.06 * Math.sin(G.t * 5) : 1;
        return (
          <View key={k2} style={{ flexDirection: "row", alignItems: "center", gap: 12 * z, paddingVertical: 4 * z, paddingHorizontal: 10 * z, borderRadius: 12 * z, borderWidth: 3, borderColor: lit ? col : "transparent", backgroundColor: lit ? u.hud : "transparent", transform: [{ scale: pz }] }}>
            <Text style={{ fontFamily: F.black, fontSize: lp, minWidth: lp * 2.3, color: u.title, fontVariant: ["tabular-nums"], ...halo }}>{fmtPaceW(bandPace(k2, tg))}</Text>
            <View style={{ width: dotD, height: dotD, borderRadius: dotD / 2, borderWidth: 3, borderColor: k2 === "none" ? u.huddim : col, backgroundColor: k2 === "none" ? "transparent" : col }} />
            <Text style={{ fontFamily: F.black, fontSize: lp * 0.8, color: u.title, opacity: 0.8, ...halo }}>›</Text>
            {two ? (
              <Text style={{ fontFamily: F.black, fontSize: lp, minWidth: lp * 1.35, color: k2 === "none" ? u.title : col, ...halo }}>{k2 === "none" ? "N" : k2 === "star" ? "L" : "H"}</Text>
            ) : (
              <View style={{ width: lp * 1.35, height: lp * 1.35 }}>
                <ActIcon kind={k2} skill={hvy} u={u} col={k2 === "none" ? u.huddim : col} />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
  /* THE HALLWAY REPORT: seconds to the door, the meters to go, the projected finish (round 70/71) */
  const spd = G.rowT > 1 && G.meters > 1 ? G.meters / G.rowT : 500 / tg;
  const sh = paper ? 0 : 1;
  const stat = (big: string, small: string, size = 1) => (
    <View style={{ alignItems: "flex-end" }}>
      <Text style={{ fontFamily: F.black, fontSize: (land ? 30 : narrow ? 24 : 28) * size * z, color: u.title, fontVariant: ["tabular-nums"], textShadowColor: u.glow, textShadowRadius: 12 * sh, textShadowOffset: { width: 0, height: 2 * sh } }}>{big}</Text>
      <Text style={{ fontFamily: F.black, fontSize: 13 * z, letterSpacing: 2, color: u.title, opacity: 0.75, marginTop: 2, textShadowColor: u.glow, textShadowRadius: 10 * sh }}>{small.toUpperCase()}</Text>
    </View>
  );
  const leg = c.legLeft();
  const ls = G.ls;
  const nowSpd = ls && ls.p > 0 ? 500 / ls.p : spd;
  cam.eta = cam.eta ? cam.eta + (nowSpd - cam.eta) * Math.min(1, rdt * 1.5) : nowSpd;
  const arrive = leg ? Math.max(0, Math.ceil(leg.m / Math.max(0.5, cam.eta))) : 0;
  const topY = land ? height * 0.26 : height * 0.2;
  const report =
    legendOn > 0.02 || cam.rep > 0.02 ? (
      <>
        <View pointerEvents="none" style={{ position: "absolute", left: padL + (land ? width * 0.02 : 0), top: land ? topY : undefined, bottom: land ? undefined : padB + height * 0.12, opacity: legendOn, transform: [{ translateY: (1 - legendOn) * 10 }] }}>{legend}</View>
        {cam.rep > 0.02 ? (
          <View pointerEvents="none" style={{ position: "absolute", right: padR + (land ? width * 0.02 : 0), top: land ? topY : undefined, bottom: land ? undefined : padB + height * 0.12, gap: 10, opacity: cam.rep, transform: [{ translateY: (1 - cam.rep) * 10 }] }}>
            {stat(`${arrive} s`, leg?.stairs ? "to the stairs" : "to the door")}
            {stat(`${fmtM(dist - G.meters)} m`, "to go", 0.8)}
            {stat(fmtClock(G.rowT + (dist - G.meters) / spd), "finish", 0.8)}
          </View>
        ) : null}
      </>
    ) : null;
  /* titles: the floor, the boss, a knockout */
  const tt = G.ttl;
  const tOn = tt ? clamp(Math.min(tt.t / 0.6, (tt.dur - tt.t) / 0.6), 0, 1) : 0;
  const tCol = tt && (tt.cls === "boss" || tt.cls === "ko") ? u.bad : u.title;
  /* a NEW SKILLS title (the room's heavy pull, game.ts announceHeavy): its mark over the name,
   * the name in its colour */
  const tSk = tt && tt.cls === "skill" && tt.sk && tt.sk.length ? tt.sk[0] : null;
  /* two pulls: NEW SPELL, its mark, its name in its colour and its two pulls big under it */
  const tSp = tt && tt.cls === "skill" && tt.sp ? tt.sp : null;
  const tSkCol = tSp ? spellCol(tSp, look) : tSk ? actCol("ward", look, tSk) : u.title;
  const title =
    tt && tOn > 0 ? (
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: height * (land ? 0.27 : 0.31), alignItems: "center", paddingHorizontal: 16, opacity: tOn, transform: [{ translateY: (1 - tOn) * 12 }] }}>
        {tSk || tSp ? (
          <View style={{ width: 54 * z, height: 54 * z, borderRadius: 27 * z, backgroundColor: tSkCol, padding: 9 * z, marginBottom: 8 }}>
            {tSp ? <SpellIcon spell={tSp} u={u} col={u.track} /> : tSk ? <SkillIcon kind={tSk} u={u} col={u.track} /> : null}
          </View>
        ) : null}
        <Text style={{ fontFamily: F.black, fontSize: 18 * z, letterSpacing: 5, color: tCol, textShadowColor: u.glow, textShadowRadius: 14 * sh }}>{tt.k}</Text>
        {tt.n ? <Text style={{ fontFamily: F.black, fontSize: (land ? 34 : narrow ? 30 : 38) * z, color: tSk || tSp ? tSkCol : u.title, textAlign: "center", marginTop: 8, marginBottom: 6, textShadowColor: u.glow, textShadowRadius: 14 * sh }}>{tt.n}</Text> : null}
        {tt.s ? <Text style={{ fontFamily: F.black, fontSize: (tSp ? 34 : 21) * z, letterSpacing: tSp ? 6 : 0, color: u.title, opacity: 0.95, textShadowColor: u.glow, textShadowRadius: 14 * sh }}>{tt.s}</Text> : null}
        {tt.d ? <Text style={{ fontFamily: F.bold, fontSize: (land ? 22 : 24) * z, color: u.title, textAlign: "center", marginTop: 10, textShadowColor: u.glow, textShadowRadius: 14 * sh }}>{tt.d}</Text> : null}
      </View>
    ) : null;
  /* the letterbox: the foot only, so nothing shades the bars at the top */
  const lb = height * 0.1;
  const bars = <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: lb + ins.bottom, backgroundColor: u.cine, transform: [{ translateY: (lb + ins.bottom) * (1 - cam.cine) }] }} />;
  /* the top: health and her slot on the left, the room's health and the enemy's intent on the
   * right, the dive in the middle; upright the slots sit at the foot */
  const top = (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, paddingLeft: padL, paddingRight: padR, paddingTop: padT }}>
      {land ? (
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
          <View style={{ gap: 12, alignItems: "flex-start" }}>
            {hpBox}
            {slot ? <View style={{ marginLeft: 20 * z }}>{slot}</View> : null}
          </View>
          {dive}
          <View style={{ gap: 12, alignItems: "flex-end" }}>
            {roomBox}
            {intent ? <View style={{ marginRight: 20 * z }}>{intent}</View> : null}
          </View>
        </View>
      ) : (
        <View style={{ gap: 10, alignItems: "center" }}>
          <View style={{ flexDirection: "row", gap: 14 }}>
            {hpBox}
            {roomBox}
          </View>
          {dive}
        </View>
      )}
    </View>
  );
  const foot =
    land || (!slot && !intent) ? null : (
      <View pointerEvents="none" style={{ position: "absolute", left: padL, right: padR, bottom: padB + 10, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
        <View>{slot}</View>
        <View>{intent}</View>
      </View>
    );
  /* the end */
  const end = (G.mode === "win" || G.mode === "over") && G.stateT > 1.2;
  /* THE LOOK: one chip, each press the next look (or a look a floor) */
  const picks: LookPick[] = ["auto", ...LOOK_IDS];
  const pick = crawled.look;
  const chips = (
    <Pressable accessibilityRole="button" accessibilityLabel={`Look: ${LOOK_NAME[pick]}. Press for the next.`} onPress={() => crawled.setLook(picks[(picks.indexOf(pick) + 1) % picks.length])} hitSlop={8} style={{ paddingVertical: 8, paddingHorizontal: 14, borderWidth: 2, borderColor: u.hudk, backgroundColor: u.hud, borderRadius: 6 }}>
      <Text style={{ fontFamily: F.bold, fontSize: 14 * z, color: u.hudk }}>{`Look: ${LOOK_NAME[pick]}  ›`}</Text>
    </Pressable>
  );
  /* THE VICTORY LAP (game.ts Lap): the clear, the meters left counting down to the row's end, the
   * early-clear bonus, and the summary a line at a time as the lap paces them. */
  let lapCard: ReactNode = null;
  const L = G.lap;
  if (L && (G.mode === "lap" || (G.mode === "win" && G.stateT <= 1.2))) {
    const leftM = Math.max(0, Math.ceil(dist - G.meters));
    const av = G.meters > 0 ? G.rowT / (G.meters / 500) : 0;
    const lines = [
      `${T.floors} floors · ${T.floors} bosses down`,
      `${G.strokes} pulls`,
      `${G.casts.star || G.stars} light`,
      G.casts.ward ? `${G.casts.ward} heavy · ${G.blocks} blows blocked` : "No heavy pulls",
      `${fmtPaceW(av)} /500 average`,
      G.koN ? `Knocked out ${G.koN} time${G.koN > 1 ? "s" : ""}` : "Never knocked out",
    ].slice(0, Math.min(LAP_LINES, L.shown));
    lapCard = (
      <View pointerEvents="box-none" style={{ position: "absolute", left: padL, right: padR, top: padT + 64 * z, alignItems: "center" }}>
        <Text style={[{ fontFamily: F.black, fontSize: 30 * z, letterSpacing: 1, color: u.title }, halo]}>DUNGEON CLEARED</Text>
        <Text style={[{ fontFamily: F.black, fontSize: 64 * z, color: u.hudk, fontVariant: ["tabular-nums"], marginTop: 2 }, halo]}>{fmtM(leftM)} m</Text>
        <Text style={[{ fontFamily: F.bold, fontSize: 16 * z, color: u.hudk, opacity: 0.85 }, halo]}>to go · victory lap</Text>
        <Text style={[{ fontFamily: F.black, fontSize: 20 * z, color: u.good, marginTop: 8 }, halo]}>{`Early clear +${fmtM(L.bonus)} m`}</Text>
        <View style={{ marginTop: 10, alignItems: "center", gap: 3 }}>
          {lines.map((t) => (
            <Text key={t} style={[{ fontFamily: F.bold, fontSize: 17 * z, color: u.hudk }, halo]}>
              {t}
            </Text>
          ))}
        </View>
        {G.mode === "lap" && leftM >= 1000 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Dive again" onPress={crawled.again} style={{ marginTop: 14, paddingVertical: 10, paddingHorizontal: 18, borderWidth: 2, borderColor: u.hudk, borderRadius: 8, backgroundColor: u.hud }}>
            <Text style={{ fontFamily: F.black, fontSize: 18 * z, color: u.hudk }}>Dive again · {fmtM(leftM)} m</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }
  let card: ReactNode = null;
  if (end) {
    const won = G.mode === "win";
    const av = G.meters > 0 ? G.rowT / (G.meters / 500) : 0;
    const at = G.rooms[Math.min(G.idx, G.rooms.length - 1)];
    const leftM = (c.cfg.distance - G.meters) | 0;
    card = (
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: paper ? "rgba(244,239,228,0.6)" : "rgba(0,0,0,0.5)" }}>
        <View style={{ backgroundColor: u.hud, borderColor: u.line, borderWidth: 2, borderRadius: 12, paddingVertical: 20, paddingHorizontal: 26, maxWidth: "86%", alignItems: "center" }}>
          <Text style={{ fontFamily: F.black, fontSize: 34 * z, color: u.hudk, marginBottom: 10 }}>{won ? "Dive clear" : "Row over"}</Text>
          <Text style={{ fontFamily: F.bold, fontSize: 19 * z, color: u.hudk, marginVertical: 4, fontVariant: ["tabular-nums"] }}>{won ? `${fmtM(G.meters)} m · ${fmtPaceW(av)} /500` : `Floor ${at.floor + 1} · room ${Math.min(G.idx + 1, G.rooms.length)} of ${G.rooms.length}`}</Text>
          {won && G.result?.early ? <Text style={{ fontFamily: F.black, fontSize: 19 * z, color: u.good, marginVertical: 4 }}>{`Cleared with ${fmtM(G.result.early)} m to spare`}</Text> : null}
          <Text style={{ fontFamily: F.bold, fontSize: 19 * z, color: u.hudk, marginVertical: 4 }}>{G.koN ? `Knocked out ${G.koN} time${G.koN > 1 ? "s" : ""}` : "Never knocked out"}</Text>
          <Text style={{ fontFamily: F.bold, fontSize: 17 * z, color: u.huddim, marginVertical: 4 }}>{two
              ? (Object.entries(G.two.spells) as [Spell, number][]).filter(([k2, n]) => n > 0 && k2 !== "rest").sort((a2, b) => b[1] - a2[1]).slice(0, 4).map(([k2, n]) => `${n} ${SPELL_NAME[k2].toLowerCase()}`).join(" · ") || "No spells cast"
              : (Object.entries(G.casts) as [Skill, number][]).filter(([, n]) => n > 0).sort((a2, b) => b[1] - a2[1]).slice(0, 4).map(([k2, n]) => `${n} ${(k2 === "star" ? SKILL_NAME.star : heavyName(k2)).toLowerCase()}`).join(" · ") || "No skills cast"}</Text>
          {won && leftM >= 1000 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Dive again" onPress={crawled.again} style={{ marginTop: 14, paddingVertical: 10, paddingHorizontal: 18, borderWidth: 2, borderColor: u.hudk, borderRadius: 8 }}>
              <Text style={{ fontFamily: F.black, fontSize: 18 * z, color: u.hudk }}>Dive again · {fmtM(leftM)} m</Text>
            </Pressable>
          ) : null}
          <View style={{ marginTop: 14 }}>{chips}</View>
        </View>
      </View>
    );
  }
  return (
    <>
      {bars}
      {report}
      {title}
      {top}
      {foot}
      {lapCard}
      {fresh && !end ? <View style={{ position: "absolute", left: padL, right: padR, bottom: lb + padB, alignItems: "center" }}>{chips}</View> : null}
      {card}
    </>
  );
}

/* For the wiki and the end of a row: the floor names, in order. */
export const floorNames = (): string[] => ZONES.slice(0, T.floors).map((z) => z.n);
