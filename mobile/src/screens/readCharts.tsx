import { useState } from "react";
import { Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { ticks } from "../erg/reviewGeom";
import { cornerIdAt, cornerSay, letterOf, LETTERS, SCORE_CUTS, type Corner, type CornerId, type Grade, type Letter } from "../erg/grades";
import type { Highlight, HiPoint, HiRule } from "../erg/highlights";
import { termOf } from "../glossary";
import { medianOf, type FieldStats } from "../pm5/craft";
import type { AnalysisHalves } from "../pm5/analysis";
import { dow, shortDate } from "../planner";
import { mono } from "../site";
import { GlossScope, Glossed } from "../term";
import { C, F, fmtInt } from "../theme";
import { noTap } from "../ui";
import { Axes, FieldDensity, Lab } from "./reviewBits";
import { Sheet } from "./Social";
import { ConsistencyBands } from "./forceShapes";
import type { ShapeSpread } from "../pm5/shape";

/* THE READ'S PICTURES THAT USED TO BE WORDS (owner, 2026-11-29: "we need to
 * not have words here ... We need busy boxes and graphs ... that still tell
 * a story"): the highlights as small charts, the rower's corner as a
 * quadrant of every rower, the steadiness as letter grades, a figure's
 * sheet (a press on a number), and the range of every recorded row. Each
 * is drawn from figures Review.tsx already holds; none fetches. */

/* A SPLIT IS A WHOLE SECOND unless the tenth matters (owner, 2026-11-29:
 * "Paces floored to whole seconds"): 1:57.8 prints 1:57. */
export const wholePace = (s: number) => (s > 0 && s < 600 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "--");

const GAP = 10;

/* ---- HIGHLIGHTS ---------------------------------------------------------- */

/* Each highlight a tile: what it is, the figure big, what it beat, and its
 * chart. Two to a row; an odd last one takes the row. The week's calendar
 * is as wide as the page, after the others. */
export function HighlightTiles({ facts, halves, w }: { facts: Highlight[]; halves: AnalysisHalves | null; w: number }) {
  if (!facts.length || w < 120) return null;
  const half = (w - GAP) / 2;
  const small = facts.filter((f) => f.kind !== "week");
  const week = facts.find((f) => f.kind === "week");
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
      {small.map((f, i) => {
        const tw = i === small.length - 1 && small.length % 2 === 1 ? w : half;
        return <Tile key={f.kind} f={f} halves={halves} w={tw} />;
      })}
      {week ? <Tile f={week} halves={halves} w={w} /> : null}
    </View>
  );
}

function Tile({ f, halves, w }: { f: Highlight; halves: AnalysisHalves | null; w: number }) {
  const cw = w - 20;
  const big = f.kind === "fastest" ? wholePace(f.me.v) : f.kind === "week" || f.kind === "longest" ? `${fmtInt(f.me.v)} m` : halves ? `${(Math.abs(halves.deltaTenths) / 10).toFixed(1)} s` : "";
  return (
    <View accessibilityLabel={f.line} style={{ width: w, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 8, borderCurve: "continuous", padding: 10 }}>
      <Text numberOfLines={1} style={mono(9, true, C.ink, 0.1)}>
        {f.tag.toUpperCase()}
      </Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.black, fontSize: 26, lineHeight: 30, color: C.accent, fontVariant: ["tabular-nums"], marginTop: 2 }}>
        {big}
      </Text>
      <Text numberOfLines={1} style={[mono(9, false, C.gray, 0.08), { marginBottom: 6 }]}>
        {f.since.toUpperCase()}
      </Text>
      {f.kind === "week" ? <WeekCalendar days={f.days} ever={!!f.rule?.yet || !f.rule} w={cw} /> : f.kind === "longest" ? <Bars pts={[...f.past, f.me]} rule={f.rule} w={cw} /> : f.kind === "fastest" ? <PaceDots pts={[...f.past, f.me]} rule={f.rule} w={cw} /> : halves ? <Halves h={halves} w={cw} /> : null}
    </View>
  );
}

const TH = 74;

/* THE LAST FOUR WEEKS AS A CALENDAR (owner, 2026-11-30: "like a calendar
 * ... where it shows the weeks and like the amount rowed each day and then
 * the total for that week and showing like, oh, look, this is your highest
 * week. We don't want to show too many weeks here though. Probably just
 * like the last 4"). A week is the seven days ending on this row's day, as
 * the highlight counts it, so the last column is the day of the row; a day
 * with nothing rowed is empty. The highest of the four totals is in the
 * blue, and marked HIGHEST EVER when no seven days before it had more
 * (`ever`, the highlight's own "most yet"). */
const DAY1 = ["S", "M", "T", "W", "T", "F", "S"];
function WeekCalendar({ days, ever, w }: { days: HiPoint[]; ever: boolean; w: number }) {
  if (days.length !== 28 || w < 200) return null;
  const weeks = [0, 1, 2, 3].map((k) => days.slice(k * 7, k * 7 + 7));
  const totals = weeks.map((wk) => wk.reduce((n, d) => n + d.v, 0));
  const top = totals.reduce((k, v, i) => (v > totals[k] ? i : k), 0);
  const side = 44;
  const total = 56;
  const cell = (w - side - total) / 7;
  const head = mono(8, false, C.gray, 0.08);
  return (
    <View accessibilityLabel={`The last four weeks: ${totals.map((t) => `${fmtInt(t)} meters`).join(", ")}`}>
      <View style={{ flexDirection: "row", marginBottom: 2 }}>
        <View style={{ width: side }} />
        {weeks[0].map((d) => (
          <Text key={d.day} style={[head, { width: cell, textAlign: "center" }]}>
            {DAY1[dow(d.day)]}
          </Text>
        ))}
        <Text style={[head, { width: total, textAlign: "right" }]}>WEEK</Text>
      </View>
      {weeks.map((wk, k) => {
        const on = k === top && totals[k] > 0;
        return (
          <View key={wk[0].day} style={{ flexDirection: "row", alignItems: "center", height: 26, borderTopWidth: 1, borderColor: C.line, backgroundColor: on ? C.pale : "transparent" }}>
            <Text numberOfLines={1} style={[head, { width: side, paddingLeft: 2 }]}>
              {shortDate(wk[0].day).toUpperCase()}
            </Text>
            {wk.map((d) => (
              <Text key={d.day} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ width: cell, textAlign: "center", fontFamily: F.mono, fontSize: 9, color: C.ink, fontVariant: ["tabular-nums"] }}>
                {d.v > 0 ? fmtInt(d.v) : ""}
              </Text>
            ))}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ width: total, textAlign: "right", paddingRight: 2, fontFamily: F.monoBold, fontSize: 11, color: on ? C.accent : C.ink, fontVariant: ["tabular-nums"] }}>
              {fmtInt(totals[k])}
            </Text>
          </View>
        );
      })}
      <Text style={[mono(8, true, C.accent, 0.08), { marginTop: 5, textAlign: "right" }]}>{top === 3 && ever ? "HIGHEST EVER" : "HIGHEST OF THE 4"}</Text>
    </View>
  );
}

/* Bars of meters, the last (this one) in the blue, the mark it beat dashed. */
function Bars({ pts, rule, w }: { pts: HiPoint[]; rule: HiRule | null; w: number }) {
  if (pts.length < 2 || w < 60) return null;
  const top = Math.max(...pts.map((p) => p.v), rule?.v ?? 0, 1) * 1.08;
  const base = TH - 12;
  const sy = (v: number) => base - (v / top) * (base - 4);
  const slot = w / pts.length;
  const bw = Math.max(2, Math.min(14, slot * 0.7));
  return (
    <Svg width={w} height={TH}>
      {pts.map((p, i) => (
        <Rect key={i} x={i * slot + (slot - bw) / 2} y={sy(p.v)} width={bw} height={Math.max(1, base - sy(p.v))} fill={i === pts.length - 1 ? C.accent : C.line} />
      ))}
      <Line x1={0} x2={w} y1={base} y2={base} stroke={C.ink} strokeWidth={1.2} />
      {rule ? <Line x1={0} x2={w} y1={sy(rule.v)} y2={sy(rule.v)} stroke={C.ink} strokeWidth={1} strokeDasharray="3 3" /> : null}
      {rule ? (
        <Lab x={0} y={Math.max(9, sy(rule.v) - 3)} size={8} color={C.soft}>
          {`${rule.yet ? "BEST BEFORE" : shortDate(rule.day).toUpperCase()} ${fmtInt(rule.v)}`}
        </Lab>
      ) : null}
      <Lab x={0} y={TH - 1} size={8}>
        {shortDate(pts[0].day).toUpperCase()}
      </Lab>
      <Lab x={w} y={TH - 1} anchor="end" size={8} color={C.accent} bold>
        NOW
      </Lab>
    </Svg>
  );
}

/* Past paces at the distance as dots, faster up; this one the blue dot. */
function PaceDots({ pts, rule, w }: { pts: HiPoint[]; rule: HiRule | null; w: number }) {
  if (pts.length < 2 || w < 60) return null;
  const vs = [...pts.map((p) => p.v), ...(rule ? [rule.v] : [])];
  let lo = Math.min(...vs);
  let hi = Math.max(...vs);
  if (hi - lo < 2) {
    lo -= 1;
    hi += 1;
  }
  const t = 6;
  const b = TH - 12;
  /* Faster is up: the smaller split nearer the top. */
  const sy = (v: number) => t + ((v - lo) / (hi - lo)) * (b - t);
  const sx = (i: number) => 5 + (i / (pts.length - 1)) * (w - 10);
  const last = pts.length - 1;
  return (
    <Svg width={w} height={TH}>
      <Path d={pts.map((p, i) => `${i ? "L" : "M"}${sx(i).toFixed(1)} ${sy(p.v).toFixed(1)}`).join(" ")} stroke={C.line} strokeWidth={1.2} fill="none" />
      {rule ? <Line x1={0} x2={w} y1={sy(rule.v)} y2={sy(rule.v)} stroke={C.ink} strokeWidth={1} strokeDasharray="3 3" /> : null}
      {pts.map((p, i) => (i === last ? null : <Circle key={i} cx={sx(i)} cy={sy(p.v)} r={2.6} fill={C.gray} />))}
      <Circle cx={sx(last)} cy={sy(pts[last].v)} r={4.6} fill={C.accent} />
      {rule ? (
        <Lab x={0} y={Math.min(b - 2, sy(rule.v) + 10)} size={8} color={C.soft}>
          {`${rule.yet ? "BEST BEFORE" : shortDate(rule.day).toUpperCase()} ${wholePace(rule.v)}`}
        </Lab>
      ) : null}
      <Lab x={0} y={TH - 1} size={8}>
        {`${pts.length - 1} BEFORE · FASTER UP`}
      </Lab>
    </Svg>
  );
}

/* The two halves, first and second, faster up: the line climbs on a
 * negative split. */
function Halves({ h, w }: { h: AnalysisHalves; w: number }) {
  const a = h.firstPaceTenths / 10;
  const b = h.secondPaceTenths / 10;
  const lo = Math.min(a, b) - 0.6;
  const hi = Math.max(a, b) + 0.6;
  const t = 12;
  const base = TH - 14;
  const sy = (v: number) => t + ((v - lo) / (hi - lo)) * (base - t);
  const x0 = w * 0.22;
  const x1 = w * 0.78;
  return (
    <Svg width={w} height={TH}>
      <Line x1={x0} x2={x1} y1={sy(a)} y2={sy(b)} stroke={C.accent} strokeWidth={2} />
      <Circle cx={x0} cy={sy(a)} r={3.6} fill={C.gray} />
      <Circle cx={x1} cy={sy(b)} r={4.6} fill={C.accent} />
      <Lab x={x0} y={sy(a) - 6} anchor="middle" size={8}>
        {wholePace(a)}
      </Lab>
      <Lab x={x1} y={sy(b) - 7} anchor="middle" size={8} color={C.accent} bold>
        {wholePace(b)}
      </Lab>
      <Lab x={x0} y={TH - 1} anchor="middle" size={8}>
        1ST HALF
      </Lab>
      <Lab x={x1} y={TH - 1} anchor="middle" size={8} color={C.accent} bold>
        2ND HALF
      </Lab>
    </Svg>
  );
}

/* ---- THE ROWER'S CORNER -------------------------------------------------- */

const CORNER_AT: Record<CornerId, { x: "l" | "r"; y: "t" | "b" }> = { longLow: { x: "l", y: "t" }, longHigh: { x: "r", y: "t" }, shortHigh: { x: "r", y: "b" }, shortLow: { x: "l", y: "b" } };

/* RATE ACROSS, LENGTH UP, A DOT A ROWER: the rules cross at the field's
 * middle rate and middle length, the rower's own corner washed in the blue
 * and the rower the blue dot. The corners carry no names (owner,
 * 2026-11-29: "people are only ever in 2 quadrants. Like, do we care about
 * labeling these other 2 quadrants?"): under the chart, the share of rowers
 * who row like this one, then one line on where they sit, what it means and
 * the one thing to do (erg/grades.ts cornerSay). */
export function Quadrant({ me, f, corner, w, who }: { me: { rate: number; length: number }; f: FieldStats; corner: Corner; w: number; who: string }) {
  const H = 230;
  const pad = { l: 32, r: 8, t: 8, b: 26 };
  const pw = w - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  if (pw < 60) return null;
  const band = (vals: number[], least: number) => {
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    if (hi - lo < least) {
      const c = (hi + lo) / 2;
      lo = c - least / 2;
      hi = c + least / 2;
    }
    const air = (hi - lo) * 0.12;
    return { lo: lo - air, hi: hi + air };
  };
  const xb = band([...f.pairs.map((p) => p[0]), me.rate], 4);
  const yb = band([...f.pairs.map((p) => p[1]), me.length], 1);
  const sx = (v: number) => pad.l + ((v - xb.lo) / (xb.hi - xb.lo)) * pw;
  const sy = (v: number) => pad.t + (1 - (v - yb.lo) / (yb.hi - yb.lo)) * ph;
  const mx = sx(corner.mid.rate);
  const my = sy(corner.mid.length);
  const at = CORNER_AT[corner.id];
  const wash = { x: at.x === "l" ? pad.l : mx, y: at.y === "t" ? pad.t : my, w: at.x === "l" ? mx - pad.l : w - pad.r - mx, h: at.y === "t" ? my - pad.t : H - pad.b - my };
  const ix = sx(me.rate);
  const iy = sy(me.length);
  return (
    <>
      <Svg width={w} height={H} accessibilityLabel={`${who}: ${corner.name.toLowerCase()}, like ${corner.share}% of rowers`}>
        <Rect x={wash.x} y={wash.y} width={Math.max(0, wash.w)} height={Math.max(0, wash.h)} fill={C.accent} opacity={0.1} />
        <Axes W={w} H={H} pad={pad} ys={ticks(yb.lo, yb.hi, 4)} sy={sy} fmt={(v) => v.toFixed(1)} />
        <Line x1={mx} x2={mx} y1={pad.t} y2={H - pad.b} stroke={C.ink} strokeWidth={1} strokeDasharray="4 3" />
        <Line x1={pad.l} x2={w - pad.r} y1={my} y2={my} stroke={C.ink} strokeWidth={1} strokeDasharray="4 3" />
        {f.pairs.map((p, i) => {
          const mine = cornerIdAt(p[0], p[1], corner.mid) === corner.id;
          return <Circle key={i} cx={sx(p[0])} cy={sy(p[1])} r={3} fill={mine ? C.ink : C.gray} opacity={mine ? 0.55 : 0.4} />;
        })}
        <Circle cx={ix} cy={iy} r={6.5} fill={C.accent} stroke={C.card} strokeWidth={2} />
        <Lab x={ix} y={iy - 10 < pad.t + 14 ? iy + 19 : iy - 10} anchor={ix > w * 0.72 ? "end" : ix < w * 0.28 ? "start" : "middle"} color={C.accent} bold>
          {who === "You" ? "YOU" : who.toUpperCase()}
        </Lab>
        {ticks(xb.lo, xb.hi, 4).map((v) => (
          <Lab key={v} x={sx(v)} y={H - pad.b + 12} anchor="middle">
            {String(Math.round(v))}
          </Lab>
        ))}
        <Lab x={pad.l} y={H - 2} size={8}>
          ↑ METERS A STROKE
        </Lab>
        <Lab x={w - pad.r} y={H - 2} anchor="end" size={8}>
          STROKES A MINUTE →
        </Lab>
      </Svg>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12, marginTop: 10 }}>
        <Text style={{ fontFamily: F.black, fontSize: 44, lineHeight: 46, color: C.accent, fontVariant: ["tabular-nums"] }}>{corner.share}%</Text>
        <View style={{ flex: 1, paddingBottom: 4 }}>
          <Text style={mono(10, true, C.ink, 0.1)}>{`OF ${fmtInt(corner.n)} ROWERS ROW LIKE ${who === "You" ? "YOU" : who.toUpperCase()}`}</Text>
          <Text style={[mono(10, true, corner.rare === "rare" ? C.accent : C.gray, 0.1), { marginTop: 3 }]}>{corner.rare === "rare" ? "RARE" : corner.rare === "common" ? "COMMON" : "NEITHER RARE NOR COMMON"}</Text>
        </View>
      </View>
      <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 8 }}>
        <Glossed text={cornerSay(corner.id, who)} />
      </Text>
    </>
  );
}

/* ---- GRADES -------------------------------------------------------------- */

/* What the sheet of a grade needs: whether it is the pace's (its ladder
 * also says the split spread that earns each letter at this row's average
 * split, `paceMean` seconds a 500) or the stroke's. */
/* The stroke's carries the row's stroke shapes (`shape`, pm5/shape.ts), so
 * its sheet draws the band in place of a ladder of scores. */
export type GradeLadder = { kind: "spread"; paceMean: number } | { kind: "score"; shape?: ShapeSpread | null };

/* One grade, big: the letter, what it grades, the score out of a hundred
 * that gives the letter (erg/grades.ts letterOf), and where the row stands
 * among the rowers when there is a field (`field`). A press opens what each
 * letter takes (GradeSheet); the press is the tile's own and does not turn
 * the card it sits on (ui.tsx noTap). */
export function GradeTile({ title, score, field, ladder }: { title: string; score: number; field: Grade | null; ladder: GradeLadder }) {
  const [open, setOpen] = useState(false);
  const letter = letterOf(score);
  return (
    <>
      <Pressable {...noTap} accessibilityRole="button" accessibilityLabel={`${title}: grade ${letter}, ${score} out of 100${field ? `, better than ${field.pct}% of rowers` : ""}`} accessibilityHint="What each grade takes" onPress={() => setOpen(true)} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.6 : 1 })}>
        {/* ONE LINE, SO THE TWO LETTERS SIT LEVEL (owner, 2026-12-01, of How steady: "The B's are
            off-centered from each other"): STROKE CONSISTENCY ›, too wide for half a phone, broke
            onto a second line and dropped its B below the other. The title shrinks to fit. */}
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={mono(10, false, C.gray)}>
          {title}
          <Text style={{ color: C.accent }}> ›</Text>
        </Text>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          <Text style={{ fontFamily: F.black, fontSize: 76, lineHeight: 80, color: letter === "A" || letter === "B" ? C.accent : C.ink }}>{letter}</Text>
          <Text style={{ fontFamily: F.black, fontSize: 22, color: C.ink, fontVariant: ["tabular-nums"] }}>
            {score}
            <Text style={{ fontFamily: F.mono, fontSize: 11, color: C.gray }}> /100</Text>
          </Text>
        </View>
        <View style={{ height: 6, backgroundColor: C.pale }}>
          <View style={{ height: 6, width: `${Math.max(2, Math.min(100, score))}%`, backgroundColor: C.accent }} />
        </View>
        {field ? <Text style={[mono(10, true, C.ink, 0.08), { marginTop: 6 }]}>{`BEATS ${field.pct}% OF ${fmtInt(field.n)}`}</Text> : null}
      </Pressable>
      {open ? <GradeSheet title={title} score={score} field={field} ladder={ladder} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/* WHAT EACH LETTER TAKES (owner, 2026-11-29: "I need like on an info page
 * ... that was what got me a C. What would got me a B or an A"), on the
 * school scale since 2026-11-30 ("if I get an A, that means I'm a 92 ...
 * If I'm a C, that means I'm in the 70s"): a line a letter with the score
 * that earns it, this row's line in the blue. The pace's ladder also says
 * the split spread that score is at this row's average split (ten points
 * for every 1% the split wanders), rounded down so a spread on the line
 * still earns the letter. */
function GradeSheet({ title, score, field, ladder, onClose }: { title: string; score: number; field: Grade | null; ladder: GradeLadder; onClose: () => void }) {
  const win = useWindowDimensions();
  const mine = letterOf(score);
  /* The widest spread that still rounds to a score of `cut`. */
  const spreadAt = (cut: number) => (ladder.kind === "spread" && ladder.paceMean > 0 ? Math.floor((ladder.paceMean * (100.5 - cut)) / 100) / 10 : null);
  const line = (L: Letter) => {
    const i = SCORE_CUTS.findIndex(([l]) => l === L);
    if (i < 0) return "Under 60";
    const cut = SCORE_CUTS[i][1];
    return i === 0 ? `${cut} or more` : `${cut} to ${SCORE_CUTS[i - 1][1] - 1}`;
  };
  const spread = (L: Letter) => {
    const cut = SCORE_CUTS.find(([l]) => l === L)?.[1] ?? 60;
    const v = spreadAt(cut);
    return v === null ? "" : L === "F" ? `over ± ${v.toFixed(1)} s` : `± ${v.toFixed(1)} s or less`;
  };
  /* THE STROKE'S SHEET IS ITS CURVE (owner, 2026-11-30: "the stroke
   * consistency doesn idk what we do there. Can we show our force curve and
   * its deviation? then maybe examples of rows that are more consistent??"):
   * with the strokes in hand, the band and the bands each letter up takes
   * (forceShapes.tsx ConsistencyBands), and no ladder of scores. */
  const shape = ladder.kind === "score" ? (ladder.shape ?? null) : null;
  const what = ladder.kind === "spread" ? "100, less ten for every 1% your split wandered from its average. How fast you rowed does not count." : shape ? "How far each stroke's shape strays from your average stroke: the band. Pulling harder does not count, only pulling differently." : "How alike your strokes were in shape, out of 100. Pulling harder does not count against it, only pulling differently.";
  return (
    <Sheet title={title} right={field ? `Beats ${field.pct}% of ${fmtInt(field.n)}` : undefined} onClose={onClose}>
      <ScrollView style={{ maxHeight: win.height * 0.72 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 14, marginTop: 10 }}>
          <Text style={{ fontFamily: F.black, fontSize: 64, lineHeight: 68, color: C.accent }}>{mine}</Text>
          <View style={{ flex: 1, paddingBottom: 8 }}>
            <Text style={mono(10, false, C.gray, 0.1)}>YOUR SCORE</Text>
            <Text style={{ fontFamily: F.black, fontSize: 24, lineHeight: 28, color: C.ink, fontVariant: ["tabular-nums"] }}>
              {score}
              <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.gray }}> /100</Text>
            </Text>
          </View>
        </View>
        <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 6 }}>{what}</Text>
        {shape ? <ConsistencyBands spread={shape} score={score} /> : null}
        {shape ? null : (
        <View style={{ marginTop: 14, borderTopWidth: 1, borderColor: C.ink }}>
          {LETTERS.map((L) => {
            const on = L === mine;
            const at = spread(L);
            return (
              <View key={L} accessibilityLabel={`${L}: ${line(L)}${at ? `, a split spread ${at}` : ""}${on ? ", this row" : ""}`} style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 9, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: C.line, backgroundColor: on ? C.pale : "transparent" }}>
                <Text style={{ width: 26, fontFamily: F.black, fontSize: 22, lineHeight: 26, color: on ? C.accent : C.ink }}>{L}</Text>
                <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, lineHeight: 22, color: on ? C.accent : C.ink, fontVariant: ["tabular-nums"] }}>{line(L)}</Text>
                {at ? <Text style={mono(10, false, on ? C.accent : C.gray, 0.06)}>{at}</Text> : null}
                {on ? <Text style={mono(10, true, C.accent, 0.1)}>YOU</Text> : null}
              </View>
            );
          })}
        </View>
        )}
      </ScrollView>
    </Sheet>
  );
}

/* ---- A FIGURE'S SHEET ---------------------------------------------------- */

/* A PRESS ON A NUMBER (owner, 2026-11-29: "I do wish that I could click on
 * [the numbers] and then be given like an FAQ page about them"): what it
 * is, everybody's as a curve with this row on it, and one tip. Pace and
 * watts for everybody are worked out from each rower's rate and length
 * (speed is the two multiplied), so they are a mark and not a measurement. */
export type NumId = "pace" | "rate" | "watts" | "length" | "work" | "ratio" | "drag" | "strokes";
const NUM_TERM: Record<NumId, string> = { pace: "split", rate: "rate", watts: "watts", length: "length", work: "work", ratio: "ratio", drag: "drag", strokes: "strokes" };
/* THE REST OF THE NUMBERS, A SHEET EACH (owner, 2026-11-29, of the average
 * split's: "what we have on these ones is really good"): the work a stroke
 * has everybody's curve; the drive to recovery, the drag and the strokes
 * have no field kept, so their sheet is the figure, what it is, one tip. */
const NUM_TITLE: Record<NumId, string> = { pace: "Average split", rate: "Rate", length: "Meters a stroke", watts: "Watts", work: "Work per stroke", ratio: "Drive to recovery", drag: "Drag factor", strokes: "Strokes" };
const NUM_TIP: Partial<Record<NumId, string>> = {
  pace: "Pick the split before the first stroke and hold it. Watch the average split on the monitor, not the one under it.",
  rate: "Hold one rate the whole piece. Find length before you add rate.",
  length: "Finish the legs before the arms bend, and come up the slide slower than you went down it.",
  work: "More work a stroke at the same rate is more speed. Push harder with the legs before you add strokes.",
  ratio: "Count it: one on the way out, two on the way back up.",
  drag: "Set it once and leave it, so your rows compare. The monitor shows it under More Options, Display Drag Factor.",
  strokes: "Next time at this distance, hold the split in fewer strokes.",
};
const speedOf = (p: [number, number]) => (p[0] * p[1]) / 60;
const wattsAt = (paceS: number) => 2.8 / (paceS / 500) ** 3;

export function NumberSheet({ id, value, f, onClose }: { id: NumId; value: number; f: FieldStats | null; onClose: () => void }) {
  const win = useWindowDimensions();
  const w = Math.min(520, win.width) - 40;
  const t = termOf(NUM_TERM[id]);
  const pairs = f?.pairs ?? [];
  const vals =
    id === "rate"
      ? (f?.rate ?? [])
      : id === "length"
        ? (f?.length ?? [])
        : id === "work"
          ? (f?.work ?? [])
          : id === "pace"
            ? pairs.map((p) => 500 / speedOf(p)).filter((v) => v > 60 && v < 400)
            : id === "watts"
              ? pairs.map((p) => wattsAt(500 / speedOf(p))).filter((v) => v > 10 && v < 2000)
              : [];
  const sorted = [...vals].sort((a, b) => a - b);
  const fmt =
    id === "pace"
      ? wholePace
      : id === "rate"
        ? (v: number) => v.toFixed(0)
        : id === "length"
          ? (v: number) => `${v.toFixed(1)} m`
          : id === "work"
            ? (v: number) => `${fmtInt(v)} J`
            : id === "ratio"
              ? (v: number) => `1 : ${v.toFixed(1)}`
              : id === "watts"
                ? (v: number) => `${fmtInt(v)} W`
                : (v: number) => fmtInt(v);
  const title = NUM_TITLE[id];
  const word = id === "pace" ? "Lower is faster" : id === "rate" ? "Neither way is better" : id === "length" ? "Longer goes further" : id === "work" ? "Higher is a harder stroke" : "Higher is more power";
  const lowBetter = id === "pace";
  const above = sorted.filter((v) => v < value).length;
  const below = sorted.filter((v) => v > value).length;
  const n = sorted.length;
  const share = (c: number) => `${Math.max(1, Math.min(99, Math.round((100 * c) / Math.max(1, n))))}% of rowers`;
  const more = id === "length" ? ["Longer", "Shorter"] : id === "work" ? ["More work a stroke", "Less work a stroke"] : ["More power", "Less power"];
  const stand =
    n === 0
      ? ""
      : id === "rate"
        ? above >= below
          ? `More strokes a minute than ${share(above)}`
          : `Fewer strokes a minute than ${share(below)}`
        : lowBetter
          ? below >= above
            ? `Faster than ${share(below)}`
            : `Slower than ${share(above)}`
          : above >= below
            ? `${more[0]} than ${share(above)}`
            : `${more[1]} than ${share(below)}`;
  const tip = id === "watts" ? `Watts go with the cube of speed: a second off a ${wholePace(500 * (2.8 / value) ** (1 / 3))} split is about ${Math.round(((1 / (1 - 1 / (500 * (2.8 / value) ** (1 / 3)))) ** 3 - 1) * 100)}% more watts.` : (NUM_TIP[id] ?? "");
  const big = fmt(value);
  return (
    <Sheet title={title} right={n ? `${fmtInt(n)} rowers` : undefined} onClose={onClose}>
      <GlossScope>
        <ScrollView style={{ maxHeight: win.height * 0.72 }}>
          <Text style={{ fontFamily: F.black, fontSize: 56, lineHeight: 60, color: C.accent, fontVariant: ["tabular-nums"], marginTop: 10 }}>{big}</Text>
          {t ? <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 6 }}>{t.say}</Text> : null}
          {n ? (
            <View style={{ marginTop: 16 }}>
              <FieldDensity name="Against everyone" word={word} vals={sorted} mine={value} fmt={fmt} beats={id === "rate" || id === "work" ? null : lowBetter ? "low" : "high"} stand={stand} w={w} height={130} />
              {id === "pace" || id === "watts" ? <Text style={[mono(9, false, C.gray, 0.08), { marginTop: 4 }]}>Each rower's from their rate and length</Text> : null}
            </View>
          ) : null}
          {tip ? (
            <View style={{ borderLeftWidth: 3, borderColor: C.accent, paddingLeft: 10, marginTop: 16, marginBottom: 6 }}>
              <Text style={mono(9, true, C.ink, 0.1)}>ONE TIP</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.ink, marginTop: 3 }}>
                <Glossed text={tip} />
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </GlossScope>
    </Sheet>
  );
}

/* ---- EVERY RECORDED ROW, ITS RANGE --------------------------------------- */

/* One recorded row: its slowest and fastest stretch (the moving average's
 * ends, the first and last strokes left off) and its average, in seconds a
 * 500. */
export type RangeRow = { id: string; day: string; lo: number; hi: number; avg: number; sd?: number | null };

/* EVERY RECORDED ROW (owner, 2026-11-29: "a graph that's all my telemetry
 * data ... my pace ... the highest, the lowest, intra row"): a band a row
 * from its fastest stretch to its slowest, the average a tick across it,
 * faster up, oldest at the left; this row in the blue.
 *
 * THE STEADIEST ROW a dot under its band (owner, 2026-11-29: "you could
 * label ... my best steadiness score ... I don't want to over label the
 * chart"). IT IS THE NARROWEST BAND, what the chart draws (owner,
 * 2026-11-30, of a ring on Nov 21 when Nov 29's band was the shortest:
 * "That's my steadiest? But my spread is so much smaller on this last
 * one"): until then it was the smallest split spread, the deviation of
 * every stroke's split, which a row with one slow stretch and little
 * wobble wins while its band is tall. The dot is filled and the legend
 * shows it as it is drawn. */
export function RangeChart({ rows, me, w }: { rows: RangeRow[]; me: string; w: number }) {
  const H = 200;
  const pad = { l: 40, r: 8, t: 14, b: 26 };
  const pw = w - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  if (rows.length < 2 || pw < 60) return null;
  let lo = Math.min(...rows.map((r) => r.lo));
  let hi = Math.max(...rows.map((r) => r.hi));
  const air = Math.max(1, (hi - lo) * 0.08);
  lo -= air;
  hi += air;
  const sy = (v: number) => pad.t + ((v - lo) / (hi - lo)) * ph;
  const slot = pw / rows.length;
  const bw = Math.max(3, Math.min(14, slot * 0.6));
  const cx = (i: number) => pad.l + slot * (i + 0.5);
  const at = rows.findIndex((r) => r.id === me);
  const mid = medianOf(rows.map((r) => r.avg).sort((a, b) => a - b));
  const steadiest = rows.reduce((k, r, i) => (k < 0 || r.hi - r.lo < rows[k].hi - rows[k].lo ? i : k), -1);
  return (
    <Svg width={w} height={H}>
      <Axes W={w} H={H} pad={pad} ys={ticks(lo, hi, 4)} sy={sy} fmt={wholePace} />
      <Line x1={pad.l} x2={w - pad.r} y1={sy(mid)} y2={sy(mid)} stroke={C.gray} strokeWidth={1} strokeDasharray="4 3" />
      {rows.map((r, i) => {
        const on = i === at;
        return (
          <Rect key={r.id} x={cx(i) - bw / 2} y={sy(r.lo)} width={bw} height={Math.max(2, sy(r.hi) - sy(r.lo))} rx={Math.min(3, bw / 2)} fill={on ? C.accent : C.ink} opacity={on ? 0.9 : 0.18} />
        );
      })}
      {rows.map((r, i) => (
        <Line key={`a${r.id}`} x1={cx(i) - bw / 2 - 2} x2={cx(i) + bw / 2 + 2} y1={sy(r.avg)} y2={sy(r.avg)} stroke={i === at ? C.ink : C.soft} strokeWidth={2} />
      ))}
      {steadiest >= 0 ? <Circle cx={cx(steadiest)} cy={sy(rows[steadiest].hi) + 8} r={3.5} fill={steadiest === at ? C.accent : C.ink} /> : null}
      {at >= 0 ? (
        <Lab x={cx(at)} y={Math.max(9, sy(rows[at].lo) - 4)} anchor={cx(at) > w * 0.75 ? "end" : cx(at) < w * 0.25 ? "start" : "middle"} color={C.accent} bold>
          {`THIS ROW ${wholePace(rows[at].lo)}–${wholePace(rows[at].hi)}`}
        </Lab>
      ) : null}
      <Lab x={pad.l} y={H - pad.b + 12}>
        {shortDate(rows[0].day).toUpperCase()}
      </Lab>
      <Lab x={w - pad.r} y={H - pad.b + 12} anchor="end">
        {shortDate(rows[rows.length - 1].day).toUpperCase()}
      </Lab>
      <Lab x={pad.l} y={H - 2} size={8}>
        {`${rows.length} RECORDED ROWS · FASTER UP`}
      </Lab>
      <Lab x={w - pad.r} y={H - 2} anchor="end" size={8}>
        {steadiest >= 0 ? "● STEADIEST · DASHED: YOUR MIDDLE" : "DASHED: YOUR MIDDLE"}
      </Lab>
    </Svg>
  );
}
