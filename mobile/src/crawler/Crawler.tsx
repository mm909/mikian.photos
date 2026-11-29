import { useEffect, useRef, useState, type ReactNode } from "react";
import { Image, Pressable, Text, View, type ImageSourcePropType } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { F } from "../theme";
import { DARK, FLOORS, GLOW, SHEETS, SHEET_H, SHEET_W, SPRITES } from "./atlas";
import { TS } from "./floor";
import { fmtClock, fmtM, fmtPace, fmtPaceW, type Crawler, type G as Game, type Mob } from "./game";
import { HUD, LOOKS, LOOK_IDS, LOOK_NAME, isPaper, lookFor, objPal, partCol, rgb, rgba, shotCol, skillCol, zonePal, type Hud, type Look, type LookPick } from "./palette";
import { clamp, lerp } from "./rng";
import { PATTERN_OF, SKILL_NAME, T, ZONES, skillFor, type Skill } from "./tune";
import type { Crawled } from "./useCrawler";
import { hudScale } from "../layout";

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
function spr(k: Ctx, id: string, key: string, x: number, y: number, o: { flip?: boolean; a?: number; sy?: number; clipY?: number } = {}) {
  const r = SPRITES[key] ?? SPRITES[key.replace(/\|1$/, "|0")];
  if (!r) return;
  const [sx, sy, w, h] = r;
  const q = o.sy && o.sy !== 1 ? Math.max(0.05, o.sy) : 1;
  const hh = Math.max(1, Math.round(h * q));
  const left = x - w / 2;
  const top = y - hh + 1;
  let vis = hh;
  if (o.clipY != null) vis = clamp(o.clipY - top, 0, hh);
  if (vis <= 0.05) return;
  const S = k.S;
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
        width: w * S,
        height: Math.round(vis * S),
        overflow: "hidden",
        opacity: o.a ?? 1,
        transform: o.flip ? [{ scaleX: -1 }] : undefined,
      }}
    >
      <Image source={k.sheet} fadeDuration={0} style={{ position: "absolute", left: -sx * S, top: -sy * S * q, width: SHEET_W * S, height: SHEET_H * S * q }} />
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
/* The skill the three pips are building: the strokes so far, the rest as the last one went, and
 * only what this floor has taught (tune.ts UNLOCKS); with a throw waiting, that throw. */
export function building(G: Game): Skill {
  if (G.queue.length && !G.combo.length) return G.queue[0];
  return skillFor(Array.from({ length: 3 }, (_, i) => (G.combo[Math.min(i, G.combo.length - 1)] ? "F" : "N")).join(""), G.fi);
}

function World({ c, look, width, height, cam }: { c: Crawler; look: Look; width: number; height: number; cam: Cam }) {
  const G = c.G;
  const fl = G.floor;
  const h = G.hero;
  const S = Math.max(1, Math.round(Math.min(width, height) / 200));
  const W = Math.ceil(width / S),
    H = Math.ceil(height / S);
  const L = LOOKS[look];
  const O = objPal(look);
  const P = zonePal(fl.zi, look);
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
    if (m.state === "tele") {
      const ex = Math.round(m.x),
        ey = y - 9;
      rect(k, `tl${i}a`, ex - 2, ey - 1, 4, 9, L.k);
      rect(k, `tl${i}b`, ex - 1, ey, 2, 4, O.r);
      rect(k, `tl${i}c`, ex - 1, ey + 5, 2, 2, O.r);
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
  const fx = G.castFx;
  if (fx && fx.t < 0.9) {
    const fc = skillCol(fx.skill, look);
    const u = fx.t;
    const R2 = 24 + (u / 0.6) * Math.max(width, height) * 0.9;
    if (u < 0.35) k.out.push(<View key="cfw" pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height, backgroundColor: fc, opacity: 0.22 * (1 - u / 0.35) }} />);
    if (u < 0.6)
      k.out.push(
        <View key={`cfr${fx.n}`} pointerEvents="none" style={{ position: "absolute", left: hx - R2, top: hy - 4 * S - R2, width: R2 * 2, height: R2 * 2, borderRadius: R2, borderWidth: Math.max(6, 5 * S), borderColor: fc, opacity: 0.85 * (1 - u / 0.6) }} />,
      );
    const ta = clamp(Math.min(u / 0.08, (0.9 - u) / 0.25), 0, 1);
    k.out.push(
      <Text key="cfn" pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: height * 0.4, textAlign: "center", fontFamily: F.black, fontSize: Math.min(56, width * 0.12), letterSpacing: 2, color: fc, opacity: ta, textShadowColor: isPaper(look) ? "#fffaf0" : "#000000", textShadowRadius: 8, transform: [{ scale: 1 + 0.25 * clamp(1 - u / 0.15, 0, 1) }] }}>
        {SKILL_NAME[fx.skill].toUpperCase()}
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
  if (c.heroPose().pose === "sit" && G.rest) zs.push([h.x + 5, h.y - 22, 0]);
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

function drawHero(k: Ctx, c: Crawler, look: Look) {
  const G = c.G,
    h = G.hero,
    O = objPal(look);
  const { pose, f, dir } = c.heroPose();
  const flash = h.hurtT > 0.2 && (pose === "hurt" || pose === "roll") ? 1 : 0;
  const key = `h|${dir === "l" ? "r" : dir}|${pose}|${f}|${flash}`;
  if (h.sink > 0.001) {
    spr(k, "hero", key, h.x, h.y + 1 + h.sink * 18, { a: 1 - h.sink * 0.5, clipY: h.y + 1, flip: dir === "l" });
    return;
  }
  /* WHAT SHE IS BUILDING, READ FROM THE SEAT (owner, 2026-11-29: "It's hard to tell by just
   * looking at my character what skill I'm going to be using ... the thing that I'm holding ...
   * should definitely change color ... get bigger"). Each lit pip grows the orb in her hand and its
   * glow, in the colour of the skill the pips are building; a pool of that colour spreads under
   * her feet; with all three lit the skill's own mark rides over her head, pulsing, until it goes. */
  const q = G.queue.length ? 1 : G.combo.length / T.combo;
  const sk = building(G);
  const col = skillCol(sk, look);
  const holding = q > 0.01 && c.fighting() && pose !== "sit" && pose !== "roll";
  if (holding) oval(k, "pool", h.x, h.y, 6 + q * 8, (6 + q * 8) * 0.38, col, 0.22 + q * 0.2);
  shadow(k, "heros", h.x, h.y, 5);
  spr(k, "hero", key, h.x, h.y + 1, { flip: dir === "l" });
  /* A WARD: a soft bubble round her until it takes a blow (owner, 2026-11-29: "I don't like the
   * animation for the shield ... like a track around my body"). */
  if (G.ward > 0) {
    const wc = isPaper(look) ? "#0077B6" : skillCol("ward", look),
      br = 13 + Math.sin(G.t * 3) * 0.8;
    oval(k, "wardg", h.x, h.y - 8, br + 2, br + 2, wc, 0.1);
    oval(k, "ward", h.x, h.y - 8, br, br, wc, 0.16);
    oval(k, "wardh", h.x - br * 0.4, h.y - 8 - br * 0.45, br * 0.28, br * 0.18, "#ffffff", 0.45);
  }
  if (pose === "wind") skillItem(k, "herowind", G.castFx?.skill ?? sk, h.x + (dir === "l" ? 3 : dir === "r" ? -3 : 5), h.y - 21, look, G.t, 12);
  if (holding && pose !== "wind" && pose !== "throw") {
    const hx = h.x + (dir === "l" ? -6 : dir === "r" ? 6 : 5),
      hy = h.y - (dir === "d" ? 8 : 9),
      full = q >= 0.985;
    const rad = 1.5 + q * 3.5 + (full ? Math.sin(G.t * 14) * 0.9 : 0);
    oval(k, "orbg2", hx, hy, rad + 5, rad + 5, col, full ? 0.3 : 0.18);
    oval(k, "orbg", hx, hy, rad + 2, rad + 2, O.y, full ? 0.55 : 0.35);
    oval(k, "orb", hx, hy, rad, rad, col);
    if (full) skillItem(k, "orbsk", sk, h.x, h.y - 30 + Math.sin(G.t * 6) * 1.5, look, G.t, 14);
  }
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

/* THE HUD HAS NO BOX (owner, 2026-11-29, on its side: "the UI HUD at the bottom is pretty big ...
 * get rid of the shadow that's behind the whole thing ... maybe there's enough contrast there that
 * we don't need the box"): every piece carries its own contrast (the bars and pips their outlines,
 * the words a halo of the look's backdrop). FIXED SIZES ("what happens when we have 3 rooms instead
 * of 5? ... those health bars ... get a little bigger"): the bars are a set width whatever the
 * floor's room count; the room pips sit in the middle (upright: "we should have that in the
 * center"). On its side everything is in one line at the top, and the foot of the screen is left
 * to the world (and to the demo's strip, which floats there now: RowScreen.tsx). */
function HudLayer({ c, crawled, look, width, height, cam }: { c: Crawler; crawled: Crawled; look: Look; width: number; height: number; cam: Cam }) {
  const G = c.G;
  const u = HUD[look];
  const land = width > height;
  const narrow = width < 380;
  /* ON AN IPAD THE HUD READS BIGGER (src/layout.ts hudScale; 1 on a phone):
   * every word, bar and pip a phone's times `z`. The world under it is
   * already drawn at the screen's own whole-number scale (World, S). */
  const z = hudScale(width, height);
  const tg = c.target();
  const now = Date.now() / 1000;
  const rdt = Math.min(0.1, Math.max(0, now - (cam.hudLast || now)));
  cam.hudLast = now;
  const dist = c.cfg.distance;
  const paper = isPaper(look);
  /* the halo every HUD word wears: the look's backdrop, so it reads on the floor and in the dark */
  const halo = { textShadowColor: paper ? "rgba(244,239,228,0.95)" : "rgba(0,0,0,0.9)", textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 } };
  /* the bars' width: set by the screen, never by the rooms */
  const barW = land ? clamp(width * 0.2, 140, 230 * z) : Math.floor((Math.min(width, 560 * z) - 24 - 14 - 2 * 27 * z) / 2);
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
  /* the floor's rooms, 3 to 5, and the boss last (square), in the middle */
  const fr = c.floorRooms();
  const kRoom = fr.k;
  const pulse = 1 + 0.3 * (0.5 + 0.5 * Math.sin(G.t * Math.PI * 2.5));
  const dive = (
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
  );
  /* the travel cutscene: the bars close in, the strokes' row drops away */
  const cineOn = G.mode === "travel" && !G.rest;
  cam.cine += ((cineOn ? 1 : 0) - cam.cine) * Math.min(1, rdt * 4);
  const rep = cineOn && G.stateT > 0.9 && !(G.leg && G.leg.toStairs && G.leg.m / G.leg.meters > 0.8);
  cam.rep += ((rep ? 1 : 0) - cam.rep) * Math.min(1, rdt * 3);
  /* the stroke just pulled */
  const ls = G.ls;
  const pst = ls ? (ls.bomb ? u.fire : ls.ok ? u.good : u.bad) : u.huddim;
  const ping = ls ? 1 + 0.18 * clamp(1 - (G.t - ls.t) / 0.3, 0, 1) : 1;
  /* the three pips */
  if (cam.fireSeq !== G.fireSeq) {
    cam.fireSeq = G.fireSeq;
    cam.fireT = G.t;
  }
  const red = G.t - G.failT < 0.7;
  const brk = G.t - G.failT;
  const shake = brk < 0.45 ? Math.sin((brk / 0.45) * Math.PI * 4) * 7 * (1 - brk / 0.45) : 0;
  const go = G.t - cam.fireT < 0.6 ? 1 + 0.3 * (1 - (G.t - cam.fireT) / 0.6) : 1;
  const full = G.queue.length > 0 && !G.combo.length;
  /* the slot shows the skill the pips build, and for a moment after a cast the one that went */
  const castNow = G.castFx && G.castFx.t < 0.8 && !G.combo.length && !G.queue.length ? G.castFx.skill : null;
  const slot: Skill = castNow ?? building(G);
  const lit = c.fighting() && !red && (G.combo.length > 0 || full || !!castNow);
  const cp = (land ? 26 : narrow ? 28 : 34) * z;
  const strokes = (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: land ? 10 : narrow ? 10 : 16 }}>
      <View style={{ minWidth: (land ? 70 : narrow ? 76 : 92) * z, alignItems: "center" }}>
        <Text style={{ fontFamily: F.black, fontSize: (land ? 26 : narrow ? 26 : 30) * z, color: pst, fontVariant: ["tabular-nums"], transform: [{ scale: ping }], ...halo }}>{fmtPaceW(ls ? ls.p : tg)}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: land ? 8 : narrow ? 9 : 12, alignItems: "center", transform: [{ translateX: shake }] }}>
        {[0, 1, 2].map((i) => {
          const on = !red && i < G.combo.length;
          const b = on && G.combo[i];
          const bg = red ? u.bad : on ? (b ? u.fire : u.good) : u.track;
          const bc = red ? u.bad : on ? (b ? u.fire : u.good) : u.huddim;
          return <View key={i} style={{ width: cp, height: cp, borderRadius: cp / 2, borderWidth: 3, borderColor: go > 1.01 ? "#ffffff" : bc, backgroundColor: go > 1.01 ? u.good : bg, transform: [{ scale: on ? 1.08 : go }] }} />;
        })}
      </View>
      <View style={{ width: (land ? 38 : narrow ? 36 : 44) * z, height: (land ? 38 : narrow ? 36 : 44) * z, opacity: lit ? 1 : 0.3, transform: [{ scale: lit ? 1.12 : 1 }] }}>
        <SkillIcon kind={slot} u={u} col={skillCol(slot, look)} />
      </View>
    </View>
  );
  const foot = land ? null : (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: "center",
        paddingBottom: 14,
        opacity: 1 - cam.cine,
        transform: [{ translateY: cam.cine * 34 }],
      }}
    >
      {strokes}
    </View>
  );
  /* the hallway report */
  const spd = G.rowT > 1 && G.meters > 1 ? G.meters / G.rowT : 500 / tg;
  const sh = paper ? 0 : 1;
  const stat = (big: string, small: string, right: boolean, size = 1) => (
    <View style={{ alignItems: right ? "flex-end" : "flex-start" }}>
      <Text style={{ fontFamily: F.black, fontSize: ((land ? 34 : narrow ? 26 : 30) * size) * z, color: u.title, fontVariant: ["tabular-nums"], textShadowColor: u.glow, textShadowRadius: 12 * sh, textShadowOffset: { width: 0, height: 2 * sh } }}>{big}</Text>
      <Text style={{ fontFamily: F.black, fontSize: (15) * z, letterSpacing: 2, color: u.title, opacity: 0.75, marginTop: 6, textShadowColor: u.glow, textShadowRadius: 10 * sh }}>{small.toUpperCase()}</Text>
    </View>
  );
  /* THE HALLWAY REPORT (owner, 2026-11-28): the meters to go, the projected finish, the average
   * pace, and a countdown to the next door. Just the seconds (owner, 2026-11-29: "we don't need to
   * say at 2:04 now ... just say 4 seconds to the door, and adjust it with their updated ETA"):
   * at the speed she is rowing now, eased so it counts down a second at a time and not in jumps. */
  const leg = c.legLeft();
  const nowSpd = ls && ls.p > 0 ? 500 / ls.p : spd;
  cam.eta = cam.eta ? cam.eta + (nowSpd - cam.eta) * Math.min(1, rdt * 1.5) : nowSpd;
  const arrive = leg ? Math.max(0, Math.ceil(leg.m / Math.max(0.5, cam.eta))) : 0;
  const statPos = land ? { top: height * 0.26 } : { bottom: height * 0.13 };
  const report =
    cam.rep > 0.02 ? (
      <>
        <View pointerEvents="none" style={{ position: "absolute", left: land ? width * 0.05 : 18, ...statPos, gap: 16, opacity: cam.rep, transform: [{ translateY: (1 - cam.rep) * 10 }] }}>
          {stat(`${arrive} s`, leg?.stairs ? "to the stairs" : "to the door", false)}
          {stat(fmtPaceW(500 / spd), "avg pace", false)}
        </View>
        <View pointerEvents="none" style={{ position: "absolute", right: land ? width * 0.05 : 18, ...statPos, gap: 16, opacity: cam.rep, transform: [{ translateY: (1 - cam.rep) * 10 }] }}>
          {stat(`${fmtM(dist - G.meters)} m`, "to go", true)}
          {stat(fmtClock(G.rowT + (dist - G.meters) / spd), "finish", true)}
        </View>
      </>
    ) : null;
  /* titles: the floor, the boss, a knockout, and the skills a floor teaches (each with its mark and
   * its three strokes, N at target, F at bomb pace) */
  const tt = G.ttl;
  const tOn = tt ? clamp(Math.min(tt.t / 0.6, (tt.dur - tt.t) / 0.6), 0, 1) : 0;
  const tCol = tt && (tt.cls === "boss" || tt.cls === "ko") ? u.bad : tt && tt.cls === "skill" ? u.ok : u.title;
  const title =
    tt && tOn > 0 ? (
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: height * (land ? 0.27 : 0.31), alignItems: "center", paddingHorizontal: 16, opacity: tOn, transform: [{ translateY: (1 - tOn) * 12 }] }}>
        <Text style={{ fontFamily: F.black, fontSize: (18) * z, letterSpacing: 5, color: tCol, textShadowColor: u.glow, textShadowRadius: 14 * sh }}>{tt.k}</Text>
        {tt.sk ? (
          <View style={{ flexDirection: "row", gap: land ? 40 : 26, marginTop: 12 }}>
            {tt.sk.map((s2) => (
              <View key={s2} style={{ alignItems: "center", gap: 6 }}>
                <View style={{ width: 56 * z, height: 56 * z }}>
                  <SkillIcon kind={s2} u={u} col={skillCol(s2, look)} />
                </View>
                <Text style={{ fontFamily: F.black, fontSize: (land ? 26 : 24) * z, color: u.title, ...halo }}>{SKILL_NAME[s2]}</Text>
                <Text style={{ fontFamily: F.black, fontSize: (20) * z, letterSpacing: 3, color: u.title, opacity: 0.9, ...halo }}>{PATTERN_OF[s2].split("").join(" ")}</Text>
              </View>
            ))}
          </View>
        ) : (
          <>
            {tt.n ? <Text style={{ fontFamily: F.black, fontSize: (land ? 34 : narrow ? 30 : 38) * z, color: u.title, textAlign: "center", marginTop: 8, marginBottom: 6, textShadowColor: u.glow, textShadowRadius: 14 * sh }}>{tt.n}</Text> : null}
            {tt.s ? <Text style={{ fontFamily: F.black, fontSize: (21) * z, color: u.title, opacity: 0.95, textShadowColor: u.glow, textShadowRadius: 14 * sh }}>{tt.s}</Text> : null}
          </>
        )}
        {tt.sk ? <Text style={{ fontFamily: F.bold, fontSize: (15) * z, color: u.title, opacity: 0.8, marginTop: 10, ...halo }}>N at target · F at bomb pace</Text> : null}
      </View>
    ) : null;
  /* the letterbox */
  const lb = height * 0.1;
  const bars = (
    <>
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, height: lb, backgroundColor: u.cine, transform: [{ translateY: -lb * (1 - cam.cine) }] }} />
      <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: lb, backgroundColor: u.cine, transform: [{ translateY: lb * (1 - cam.cine) }] }} />
    </>
  );
  /* the top: health, the room, the dive; on its side the strokes too, in the middle */
  const top = (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0 }}>
      {land ? (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingTop: 8 }}>
          {hpBox}
          <View style={{ alignItems: "center", gap: 6 }}>
            {dive}
            <View style={{ opacity: 1 - cam.cine }}>{strokes}</View>
          </View>
          {roomBox}
        </View>
      ) : (
        <View style={{ paddingHorizontal: 12, paddingTop: 10, gap: 10, alignItems: "center" }}>
          <View style={{ flexDirection: "row", gap: 14 }}>
            {hpBox}
            {roomBox}
          </View>
          {dive}
        </View>
      )}
    </View>
  );
  /* the end */
  const end = (G.mode === "win" || G.mode === "over") && G.stateT > 1.2;
  const fresh = G.meters < 1 && G.strokes === 0;
  /* THE LOOK: one chip, each press the next of the ten (or a look a floor) */
  const picks: LookPick[] = ["auto", ...LOOK_IDS];
  const pick = crawled.look;
  const chips = (
    <Pressable accessibilityRole="button" accessibilityLabel={`Look: ${LOOK_NAME[pick]}. Press for the next.`} onPress={() => crawled.setLook(picks[(picks.indexOf(pick) + 1) % picks.length])} hitSlop={8} style={{ paddingVertical: 8, paddingHorizontal: 14, borderWidth: 2, borderColor: u.hudk, backgroundColor: u.hud, borderRadius: 6 }}>
      <Text style={{ fontFamily: F.bold, fontSize: (14) * z, color: u.hudk }}>{`Look: ${LOOK_NAME[pick]}  ›`}</Text>
    </Pressable>
  );
  let card: ReactNode = null;
  if (end) {
    const won = G.mode === "win";
    const av = G.meters > 0 ? G.rowT / (G.meters / 500) : 0;
    const at = G.rooms[Math.min(G.idx, G.rooms.length - 1)];
    const leftM = (c.cfg.distance - G.meters) | 0;
    card = (
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: paper ? "rgba(244,239,228,0.6)" : "rgba(0,0,0,0.5)" }}>
        <View style={{ backgroundColor: u.hud, borderColor: u.line, borderWidth: 2, borderRadius: 12, paddingVertical: 20, paddingHorizontal: 26, maxWidth: "86%", alignItems: "center" }}>
          <Text style={{ fontFamily: F.black, fontSize: (34) * z, color: u.hudk, marginBottom: 10 }}>{won ? "Dive clear" : "Row over"}</Text>
          <Text style={{ fontFamily: F.bold, fontSize: (19) * z, color: u.hudk, marginVertical: 4, fontVariant: ["tabular-nums"] }}>{won ? `${fmtM(G.meters)} m · ${fmtPaceW(av)} /500` : `Floor ${at.floor + 1} · room ${Math.min(G.idx + 1, G.rooms.length)} of ${G.rooms.length}`}</Text>
          <Text style={{ fontFamily: F.bold, fontSize: (19) * z, color: u.hudk, marginVertical: 4 }}>{G.koN ? `Knocked out ${G.koN} time${G.koN > 1 ? "s" : ""}` : "Never knocked out"}</Text>
          <Text style={{ fontFamily: F.bold, fontSize: (17) * z, color: u.huddim, marginVertical: 4 }}>{(Object.entries(G.casts) as [Skill, number][]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k2, n]) => `${n} ${SKILL_NAME[k2].toLowerCase()}`).join(" · ") || "No skills cast"}</Text>
          {won && leftM >= 1000 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Dive again" onPress={crawled.again} style={{ marginTop: 14, paddingVertical: 10, paddingHorizontal: 18, borderWidth: 2, borderColor: u.hudk, borderRadius: 8 }}>
              <Text style={{ fontFamily: F.black, fontSize: (18) * z, color: u.hudk }}>Dive again · {fmtM(leftM)} m</Text>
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
      {fresh && !end ? (
        <View style={{ position: "absolute", left: 12, right: 12, bottom: lb + 12, alignItems: "center", gap: 8 }}>
          <Text style={{ fontFamily: F.bold, fontSize: (14) * z, color: u.title, textAlign: "center", textShadowColor: u.glow, textShadowRadius: 8 * sh }}>
            {`Target ${fmtPace(tg)} · bomb ${fmtPace(tg - T.bombBy)} · ${c.cfg.spmT} spm`}
          </Text>
          {chips}
        </View>
      ) : null}
      {card}
    </>
  );
}

/* For the wiki and the end of a row: the floor names, in order. */
export const floorNames = (): string[] => ZONES.slice(0, T.floors).map((z) => z.n);
