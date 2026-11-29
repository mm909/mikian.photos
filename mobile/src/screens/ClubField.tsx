import { useMemo, useRef } from "react";
import { Text, View } from "react-native";
import Svg, { Line } from "react-native-svg";
import { useLocker } from "../arcade/locker";
import { wear } from "../arcade/skins";
import { BOAT_H, BOAT_W, BoatArt, useWallClock } from "../arcade/BoatArt";
import { useClub } from "../club";
import { STALL_S, useClubField, type FieldRower } from "../erg/liveRace";
import type { Erg } from "../erg/useErg";
import { C, F, fmtClock, fmtInt, fmtPace, isDark } from "../theme";

/* ROW CLUB'S FIELD, EVERYONE THEIR OWN PIECE (owner, 2026-11-28: "let users
 * finish at their own pace ... either they're going to be on the just row
 * setting or they're going to set their own distance ... Everyone's going
 * to be doing their own thing, and that's okay. They'll just, their boat
 * will stop rowing whenever they're done").
 *
 * No finish line: a 2K, a 5K, thirty minutes and a just row share the
 * water. One lane a rower, in an order that holds (this phone's rower at
 * the top, then the rest as they came), each boat as far along as the
 * meters of their own piece. The water scrolls under them: it follows this
 * phone's boat while it is rowing, and the middle of the field otherwise,
 * and widens to take in the boats still out (up to OUT_M either side; one
 * further off sits at the edge with how far it is). A boat whose piece is
 * done (the monitor said it ended, or its meters sat still STALL_S) stops
 * where it is, marked FINISHED with its meters and time; the rest go on.
 *
 * Between the site's words (once a second) each boat is carried on at the
 * speed of its last words, never more than a few seconds, so they glide.
 * Drawn from the wall's clock thirty times a second while `active`. */

const HULLS = ["hull-stock", "hull-navy-cream", "hull-racing", "hull-black", "hull-red", "hull-yellow", "hull-green"];
export const hullFor = (key: string): string => {
  if (key === "pretend-p1") return "hull-red";
  if (key === "pretend-p2") return "hull-yellow";
  if (key === "pretend-p3") return "hull-green";
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 33 + key.charCodeAt(i)) >>> 0;
  return HULLS[h % HULLS.length];
};

/* The water shows at least this many meters across, and at most twice OUT_M. */
const MIN_SPAN_M = 160;
const OUT_M = 400;
/* A word is carried on no longer than this. */
const CARRY_S = 4;

/* What the monitor is set to, said short. */
export const pieceLabel = (m: number, s: number): string => (m > 0 ? (m % 1000 === 0 ? `${m / 1000}K` : `${fmtInt(m)} M`) : s > 0 ? fmtClock(s, false) : "JUST ROW");

type Lane = {
  key: string;
  name: string;
  numStr: string;
  me: boolean;
  pretend: boolean;
  piece: string;
  /* Meters now, as drawn. */
  m: number;
  t: number;
  /* Seconds a 500 m now; 0 when not moving. */
  pace: number;
  spm: number;
  done: boolean;
};

const frac = (v: number) => v - Math.floor(v);

/* This phone's rower as a lane: from the monitor, this second. Done when
 * the monitor says the piece ended, or its meters have sat still STALL_S. */
function useMine(erg: Erg): Lane | null {
  const k = useRef({ m: -1, at: 0, t: 0 });
  const v = erg.live;
  const on = erg.phase === "live" && v.awake && v.meters >= 1;
  if (!on) return null;
  if (v.meters < k.current.m - 5 || v.meters > k.current.m + 0.05) k.current = { m: v.meters, at: Date.now(), t: v.elapsedS };
  const stalled = !v.ended && Date.now() - k.current.at > STALL_S * 1000;
  const done = v.ended || stalled;
  return { key: "me", name: "You", numStr: "", me: true, pretend: false, piece: pieceLabel(v.targetM, v.targetS), m: v.meters, t: stalled ? k.current.t : v.elapsedS, pace: done ? 0 : v.pace, spm: done ? 0 : v.spm, done };
}

function laneOf(r: FieldRower, now: number): Lane {
  const carry = r.done ? 0 : Math.min(CARRY_S, Math.max(0, (now - r.at) / 1000));
  return {
    key: r.id,
    name: r.name,
    numStr: r.numStr,
    me: false,
    pretend: r.pretend,
    piece: pieceLabel(r.pieceM, r.pieceS),
    /* A set distance is not rowed past. */
    m: r.pieceM > 0 ? Math.min(r.pieceM, r.m + r.speed * carry) : r.m + r.speed * carry,
    t: r.done ? r.t : r.t + carry,
    pace: r.speed > 0.5 ? 500 / r.speed : 0,
    spm: r.spm,
    done: r.done,
  };
}

export function ClubField({ erg, width, height, active = true }: { erg: Erg; width: number; height: number; active?: boolean }) {
  const t = useWallClock(active);
  const now = t * 1000;
  const c = useClub();
  const field = useClubField();
  const mine = useMine(erg);
  const locker = useLocker();
  const myPaint = useMemo(() => wear(locker.equipped), [locker.equipped]);

  /* The order the lanes hold: this phone's rower first, then each as first seen. */
  const order = useRef<string[]>([]);
  const lanes: Lane[] = [...(mine ? [mine] : []), ...field.map((r) => laneOf(r, now))];
  for (const l of lanes) if (!order.current.includes(l.key)) order.current.push(l.key);
  lanes.sort((a, b) => order.current.indexOf(a.key) - order.current.indexOf(b.key));

  /* WHERE THE WATER LOOKS: this phone's boat while it rows, the middle of
   * the boats still out otherwise, and wide enough for them. Eased frame to
   * frame so it never jumps. */
  const out = lanes.filter((l) => !l.done);
  const pool = out.length ? out : lanes;
  const ms = pool.map((l) => l.m).sort((a, b) => a - b);
  const focus = mine && !mine.done ? mine.m : ms.length ? (ms[0] + ms[ms.length - 1]) / 2 : 0;
  const reach = pool.reduce((v, l) => Math.max(v, Math.abs(l.m - focus)), 0);
  const wantSpan = Math.min(OUT_M * 2, Math.max(MIN_SPAN_M, reach * 2 + 60));
  const cam = useRef({ focus, span: wantSpan, t });
  const dt = Math.max(0, Math.min(0.2, t - cam.current.t));
  cam.current.t = t;
  if (Math.abs(cam.current.focus - focus) > 600) cam.current.focus = focus;
  else cam.current.focus += (focus - cam.current.focus) * Math.min(1, dt * 3);
  cam.current.span += (wantSpan - cam.current.span) * Math.min(1, dt * 1.5);
  const span = cam.current.span;
  const left = Math.max(-span * 0.15, cam.current.focus - span / 2);

  /* The stroke of each boat, kept from frame to frame. */
  const phases = useRef(new Map<string, number>());

  const head = 34;
  const foot = 22;
  const n = Math.max(1, lanes.length);
  const laneH = Math.max(40, Math.min(96, (height - head - foot) / n));
  const bw = Math.min(width * 0.26, ((laneH * BOAT_W) / BOAT_H) * 0.95);
  const bh = (bw * BOAT_H) / BOAT_W;
  const pad = 8;
  const track = width - bw - pad * 2;
  const xOf = (m: number) => pad + ((m - left) / span) * track;

  const dark = isDark();
  const water = dark ? "#141414" : "#DDEBF2";
  const crest = dark ? "#D0D0D0" : "#0077B6";

  /* The meters along the bottom: every 50, 100, 250 or 500 as the water widens. */
  const step = span <= 220 ? 50 : span <= 450 ? 100 : span <= 900 ? 250 : 500;
  const ticks: number[] = [];
  for (let m = Math.ceil(Math.max(0, left) / step) * step; m <= left + span; m += step) ticks.push(m);

  const since = c.startAt === null ? 0 : Math.max(0, (now - c.startAt) / 1000);
  const doneN = lanes.filter((l) => l.done).length;
  const mono = { fontFamily: F.monoBold, letterSpacing: 1.2 } as const;

  return (
    <View style={{ width, height, backgroundColor: water, overflow: "hidden" }}>
      <View style={{ height: head, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12 }}>
        <Text style={[mono, { fontSize: 12, color: C.good }]}>ROW CLUB · LIVE {fmtClock(since, false)}</Text>
        <Text style={[mono, { fontSize: 12, color: C.gray }]}>
          {lanes.length - doneN} ROWING{doneN ? ` · ${doneN} FINISHED` : ""}
        </Text>
      </View>
      <Svg width={width} height={height - head} style={{ position: "absolute", left: 0, top: head }}>
        {ticks.map((m) => (
          <Line key={`t${m}`} x1={xOf(m) + bw * 0.9} x2={xOf(m) + bw * 0.9} y1={0} y2={n * laneH} stroke={crest} strokeOpacity={m % 500 === 0 ? 0.3 : 0.14} strokeWidth={m % 500 === 0 ? 1.6 : 1} strokeDasharray={m % 500 === 0 ? undefined : "4 5"} />
        ))}
        {Array.from({ length: n + 1 }, (_, i) => (
          <Line key={`l${i}`} x1={0} x2={width} y1={i * laneH} y2={i * laneH} stroke={C.ink} strokeOpacity={0.16} strokeWidth={1} strokeDasharray="6 5" />
        ))}
      </Svg>
      {ticks.map((m) => (
        <Text key={`n${m}`} style={{ position: "absolute", top: head + n * laneH + 3, left: xOf(m) + bw * 0.9 - 30, width: 60, textAlign: "center", fontFamily: F.mono, fontSize: 10, color: C.gray }}>
          {m >= 1000 ? `${parseFloat((m / 1000).toFixed(2))}K` : `${m}`}
        </Text>
      ))}

      {lanes.map((l, i) => {
        const was = phases.current.get(l.key) ?? 0.5;
        const rate = l.done ? 0 : Math.max(14, l.spm || 22);
        const phase = rate > 0 ? was + (dt * rate) / 60 : Math.abs(frac(was) - 0.5) > 0.03 ? was + dt * 0.9 : was;
        phases.current.set(l.key, phase);
        const raw = xOf(l.m);
        const x = Math.max(pad - bw * 0.25, Math.min(width - bw * 0.75 - pad, raw));
        const off = raw < pad - bw * 0.25 ? l.m - left : raw > width - bw * 0.75 - pad ? l.m - (left + span) : 0;
        const y = head + i * laneH;
        const paint = l.me ? myPaint : wear({ hull: hullFor(l.key) });
        const color = l.me ? C.accent : C.ink;
        return (
          <View key={l.key} pointerEvents="none" style={{ position: "absolute", left: 0, top: y, width, height: laneH }}>
            <View style={{ position: "absolute", left: x, top: (laneH - bh) / 2 - laneH * 0.08, opacity: l.done ? 0.7 : 1 }}>
              <BoatArt paint={paint} width={bw} phase={phase} t={t} uid={`field${l.key.replace(/[^a-zA-Z0-9]/g, "")}`} />
            </View>
            {/* Who, their piece, and where they are; at the far side from the boat. */}
            <View style={{ position: "absolute", top: 3, left: raw > width / 2 ? 10 : undefined, right: raw > width / 2 ? undefined : 10, alignItems: raw > width / 2 ? "flex-start" : "flex-end", maxWidth: width * 0.58 }}>
              <Text numberOfLines={1} style={[mono, { fontSize: 11, color }]}>
                {l.numStr ? `#${l.numStr} ` : ""}
                {l.name.toUpperCase()}
                {l.pretend ? " · PRETEND" : ""} · {l.piece}
              </Text>
              {l.done ? (
                <Text numberOfLines={1} style={[mono, { fontSize: 12, color: C.good }]}>
                  FINISHED · {fmtInt(l.m)} M · {fmtClock(l.t, false)}
                </Text>
              ) : (
                <Text numberOfLines={1} style={{ fontFamily: F.mono, fontSize: 12, color: C.ink }}>
                  {fmtInt(l.m)} M · {fmtClock(l.t, false)} · {l.pace > 0 ? `${fmtPace(l.pace).replace(/\.\d$/, "")} /500` : "--"}
                </Text>
              )}
              {off ? <Text style={{ fontFamily: F.mono, fontSize: 10, color: C.gray }}>{off > 0 ? `${fmtInt(off)} M AHEAD OF THE VIEW` : `${fmtInt(-off)} M BEHIND THE VIEW`}</Text> : null}
            </View>
          </View>
        );
      })}
      {!lanes.length ? (
        <View style={{ position: "absolute", left: 0, right: 0, top: head, bottom: 0, alignItems: "center", justifyContent: "center", padding: 24 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.gray, textAlign: "center" }}>Nobody on the water yet. A boat comes out as its rower takes the first strokes.</Text>
        </View>
      ) : null}
    </View>
  );
}
