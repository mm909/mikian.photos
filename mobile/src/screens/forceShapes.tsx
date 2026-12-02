import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Line, Path, Rect } from "react-native-svg";
import { api } from "../api";
import { letterOf, LETTERS, SCORE_CUTS, type Letter } from "../erg/grades";
import { adviceOf, bandAt, IDEAL, IDEAL_PEAK, readShape, rmsAtScore, shapeOf, verdictOf, type ShapeRead, type ShapeSpread } from "../pm5/shape";
import { Eye, mono } from "../site";
import { C, F, fmtInt } from "../theme";
import { useLoad } from "../ui";
import { Key, Lab } from "./reviewBits";

/* THE FORCE CURVE AS A SHAPE, drawn (owner, 2026-11-30: "Can we show our
 * force curve and its deviation? then maybe examples of rows that are more
 * consistent??"; "can we show a ideal force curve somewhere?"; "a section
 * on the user stat page for the force curve. Compare it to the optimal
 * show our variations?"). The figures are pm5/shape.ts's; here is only the
 * picture and the one line under it. The rower is the blue, the ideal and
 * anything older the grey. */

const pct1 = (v: number) => `± ${(v * 100).toFixed(1)}%`;

/* ONE SHAPE CHART: the average stroke as the blue line, its band (± one
 * standard deviation at each place of the drive) washed round it, the
 * ideal as a faint grey hump behind, an older stroke dashed grey, and the
 * rows' own lines as faint blue threads. Every line is a share of its own
 * peak, so the axis is the drive and the peak, no pounds. `mini` drops the
 * axis words for the small ones side by side. */
export function ShapeChart({ mean, band, ideal, compare, threads, w, h, mini }: { mean: number[]; band?: number[] | null; ideal?: boolean; compare?: number[] | null; threads?: number[][] | null; w: number; h: number; mini?: boolean }) {
  const pad = mini ? { l: 2, r: 2, t: 4, b: 4 } : { l: 8, r: 8, t: 8, b: 20 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;
  if (pw < 30 || mean.length < 2) return null;
  const top = Math.max(1.08, ...mean.map((v, i) => v + (band?.[i] ?? 0))) * 1.03;
  const sx = (i: number, n: number) => pad.l + (i / (n - 1)) * pw;
  const sy = (v: number) => pad.t + (1 - Math.max(0, v) / top) * ph;
  const line = (pts: number[]) => pts.map((v, i) => `${i ? "L" : "M"}${sx(i, pts.length).toFixed(1)} ${sy(v).toFixed(1)}`).join(" ");
  const base = sy(0);
  const hill = (pts: number[]) => `${line(pts)} L${sx(pts.length - 1, pts.length).toFixed(1)} ${base.toFixed(1)} L${pad.l.toFixed(1)} ${base.toFixed(1)} Z`;
  const wash = band && band.length === mean.length ? `${line(mean.map((v, i) => v + band[i]))} ${[...mean]
    .map((v, i) => ({ v: Math.max(0, v - band[i]), i }))
    .reverse()
    .map(({ v, i }) => `L${sx(i, mean.length).toFixed(1)} ${sy(v).toFixed(1)}`)
    .join(" ")} Z` : null;
  return (
    <Svg width={w} height={h}>
      <Path d={`M${pad.l} ${base} L${w - pad.r} ${base}`} stroke={C.ink} strokeWidth={mini ? 1 : 1.5} />
      {ideal ? (
        <>
          <Path d={hill(IDEAL)} fill={C.ink} opacity={0.06} />
          <Path d={line(IDEAL)} stroke={C.gray} strokeWidth={mini ? 1.4 : 2.2} fill="none" opacity={0.7} strokeLinejoin="round" />
        </>
      ) : null}
      {(threads ?? []).map((t, k) => (t.length >= 2 ? <Path key={k} d={line(t)} stroke={C.accent} strokeWidth={1} fill="none" opacity={0.22} strokeLinejoin="round" /> : null))}
      {wash ? <Path d={wash} fill={C.accent} opacity={0.2} /> : null}
      {compare && compare.length >= 2 ? <Path d={line(compare)} stroke={C.gray} strokeWidth={1.4} strokeDasharray="5 4" fill="none" strokeLinejoin="round" /> : null}
      <Path d={line(mean)} stroke={C.accent} strokeWidth={mini ? 1.6 : 2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {mini
        ? null
        : [0, 50, 100].map((p) => (
            <Lab key={p} x={pad.l + (p / 100) * pw} y={h - 6} anchor={p === 0 ? "start" : p === 100 ? "end" : "middle"}>
              {p === 100 ? "100% OF THE DRIVE" : `${p}%`}
            </Lab>
          ))}
    </Svg>
  );
}

/* ---- the stroke consistency sheet ---------------------------------------- */

/* THE BAND, AND THE BANDS THAT EARN MORE (owner, 2026-11-30: "the pace
 * steadiness shows me the numbers I need to be under but the stroke
 * consistency doesn idk what we do there"): this row's average stroke with
 * its stroke-to-stroke band, then the same stroke at the score each letter
 * up takes (pm5/shape.ts bandAt: the score's own formula, so "an A takes a
 * band this wide" is the measurement, not a picture of one). Each says the
 * figure to be under, as the pace's ladder says its split spread. */
export function ConsistencyBands({ spread, score }: { spread: ShapeSpread; score: number }) {
  const [w, setW] = useState(0);
  const mine = letterOf(score);
  /* The letters above this one, nearest first; three at most, A always. */
  const above = LETTERS.slice(0, LETTERS.indexOf(mine)).reverse();
  const ups: Letter[] = above.length > 3 ? [above[0], above[1], above[above.length - 1]] : above;
  const cutOf = (L: Letter) => SCORE_CUTS.find(([l]) => l === L)?.[1] ?? 60;
  const gap = 10;
  const mw = ups.length ? Math.floor((w - gap * (ups.length - 1)) / ups.length) : 0;
  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ marginTop: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Text style={mono(10, true, C.accent, 0.1)}>{`YOU · ${mine}`}</Text>
        <Text style={mono(10, false, C.gray, 0.06)}>{`strokes ${pct1(spread.rms)} of peak`}</Text>
      </View>
      {w > 0 ? <ShapeChart mean={spread.mean} band={spread.sd} w={w} h={150} /> : null}
      {ups.length && w > 0 ? (
        <>
          <Text style={[mono(10, false, C.gray, 0.1), { marginTop: 14, marginBottom: 6 }]}>MORE CONSISTENT</Text>
          <View style={{ flexDirection: "row", gap }}>
            {ups.map((L) => (
              <View key={L} accessible accessibilityLabel={`${L} takes ${cutOf(L)} or more: strokes within ${pct1(rmsAtScore(cutOf(L)))} of peak`} style={{ width: mw }}>
                <ShapeChart mean={spread.mean} band={bandAt(spread, cutOf(L))} w={mw} h={70} mini />
                <Text style={{ fontFamily: F.black, fontSize: 18, lineHeight: 22, color: C.ink, marginTop: 4 }}>
                  {L}
                  <Text style={{ fontFamily: F.mono, fontSize: 10, color: C.gray }}>{`  ${cutOf(L)}+`}</Text>
                </Text>
                <Text style={mono(10, false, C.soft, 0.04)}>{pct1(rmsAtScore(cutOf(L)))}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

/* ---- against the ideal ---------------------------------------------------- */

/* The one line under a shape on its own: where its peak sits against the
 * ideal's, a dip if there is one, and the one thing to change. */
export function idealLine(r: ShapeRead): string {
  const d = r.peak - IDEAL_PEAK;
  const where = Math.abs(d) <= 5 ? `Peak at ${r.peak}%, where the ideal's is.` : `Peak at ${r.peak}%, ${d > 0 ? "later" : "earlier"} than the ideal's ${IDEAL_PEAK}%.`;
  const dip = r.dip !== null ? ` A dip at ${r.dip}%.` : "";
  return `${where}${dip} ${adviceOf(r)}`;
}

const WORD = { better: "Better than", worse: "Worse than", same: "About the same as" } as const;

/* THE FORCE CURVE AGAINST THE IDEAL, a card's words (owner, 2026-11-30:
 * "it is comparing my row against a old one, tell me if its better or
 * worse? or right direction/not"): with an older stroke, whether this one
 * moved toward the ideal or away and why; then the one thing to change. */
export function idealSay(mine: number[], compare: { title: string; points: number[] } | null): string | null {
  const r = readShape(mine);
  if (!r) return null;
  const before = compare ? readShape(compare.points) : null;
  if (!before || !compare) return idealLine(r);
  const v = verdictOf(r, before);
  return `${WORD[v.word]} ${compare.title}: ${v.why}. ${adviceOf(r)}`;
}

/* The verdict alone, for the force curve card's last line. */
export function verdictLine(mine: number[], compare: number[]): string | null {
  const r = readShape(mine);
  const b = readShape(compare);
  if (!r || !b) return null;
  const v = verdictOf(r, b);
  return v.word === "same" ? `About the same shape as that one, against the ideal.` : `${v.word === "better" ? "Closer to" : "Further from"} the ideal than that one: ${v.why}.`;
}

/* The card's picture: this row's shape over the ideal, an older one dashed. */
export function IdealChart({ mine, compare, w }: { mine: number[]; compare: number[] | null; w: number }) {
  const m = shapeOf(mine);
  const c = compare ? shapeOf(compare) : null;
  if (!m) return null;
  return (
    <>
      <ShapeChart mean={m} ideal compare={c} w={w} h={180} />
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 2, marginTop: 4 }}>
        <Key color={C.accent} label="This row" />
        <Key color={C.gray} label="Ideal" />
        {c ? <Key color={C.gray} label="Best before" dashed /> : null}
      </View>
    </>
  );
}

/* ---- the FAQ's answer ----------------------------------------------------- */

/* WHAT SHOULD MY FORCE CURVE LOOK LIKE? (owner, 2026-11-30: "Can we
 * recommend what that should look like for a user, that can sit in the FAQ
 * for now"): the ideal drawn, and four short lines. */
export const IDEAL_LINES = [
  "One smooth hump. No dip, no flat top.",
  `The peak about ${IDEAL_PEAK}% into the drive: legs push first.`,
  "The back swings in as the legs finish, the arms carry it home: a smooth fall-off.",
  "Every recorded row shows yours against it.",
];
export function IdealAnswer() {
  const [w, setW] = useState(0);
  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ marginTop: 18 }}>
      {w > 0 ? <ShapeChart mean={IDEAL} w={w} h={190} /> : null}
      <View style={{ marginTop: 14, gap: 8 }}>
        {IDEAL_LINES.map((l) => (
          <Text key={l} style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.soft }}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

/* ---- the profile's section ------------------------------------------------ */

type RowerForce = { mean: number[]; sd: number[]; rms: number; strokes: number; rows: number[][] };
type Avg = { v: number; n: number } | null;
/* Each measured row's own four figures, oldest first; absent from a site before 2026-12-01. */
type PerRow = { day: string; steady: number | null; same: number | null; spread: number | null; rateSd: number | null };
type RowerSteady = { steady: Avg; same: Avg; spread: Avg; rateSd: Avg; rows: number; perRow?: PerRow[] };
type ForceAnswer = { force?: RowerForce | null; steady?: RowerSteady | null };
const cache = new Map<string, Promise<ForceAnswer>>();
const readForce = (path: string) => {
  const had = cache.get(path);
  if (had) return had;
  const p = api<ForceAnswer>(path).finally(() => cache.delete(path));
  cache.set(path, p);
  return p;
};

/* THE ROWER'S FORCE CURVE on the stats tab (api/row100k/app/force): the
 * average stroke over their latest recorded rows, its band, each row's own
 * average as a faint thread, against the ideal; one line on how they
 * differ. Absent until the site has the route, and for a rower with no
 * recorded strokes. */
export function ForceSection({ num, period }: { num: number; period?: string }) {
  const path = `/api/row100k/app/force?num=${num}${period ? `&p=${encodeURIComponent(period)}` : ""}`;
  const { data } = useLoad(() => readForce(path), [path], path);
  const st = data?.steady ?? null;
  return (
    <>
      {st && st.rows > 0 ? <SteadySection s={st} force={data?.force ?? null} /> : null}
      <ForceCurve f={data?.force ?? null} />
    </>
  );
}

/* HOW STEADY, OVER THE LATEST ROWS (owner, 2026-12-01: "we don't have anything about overall
 * steadiness ... we should probably include the steadiness and consistency"). The row page's
 * HOW STEADY (screens/Review.tsx), averaged over the same recorded rows the force curve is read
 * from.
 *
 * TWO SECTIONS, TWO FIGURES EACH (owner, 2026-12-02: "maybe we can combine steady and split
 * spread ... stroke rates and rate held could be combined ... two sections, one for steady and
 * split spread and the other for stroke"). Steady is the split spread made a score against
 * the rower's own pace, so the two sit together under HOLDING THE PACE; Same stroke and the
 * rate held are the stroke, under THE STROKE. A section is one card, its score big at the left
 * and its spread at the right; a tap opens what they mean, and the stroke's force curve. */
type Pair = { key: "pace" | "stroke"; title: string; score: Avg; scoreLabel: string; spread: Avg; spreadLabel: string; unit: string };
function SteadySection({ s, force }: { s: RowerSteady; force: RowerForce | null }) {
  const [w, setW] = useState(0);
  const [open, setOpen] = useState<Pair["key"] | null>(null);
  const pairs: Pair[] = [
    { key: "pace" as const, title: "Holding the pace", score: s.steady, scoreLabel: "STEADY", spread: s.spread, spreadLabel: "SPLIT SPREAD", unit: "s" },
    { key: "stroke" as const, title: "The stroke", score: s.same, scoreLabel: "SAME STROKE", spread: s.rateSd, spreadLabel: "RATE HELD", unit: "spm" },
  ].filter((p) => p.score || p.spread);
  if (!pairs.length) return null;
  const rows = `${fmtInt(s.rows)} ${s.rows === 1 ? "row" : "rows"}`;
  return (
    <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {pairs.map((p) => {
        const on = open === p.key;
        const fig = (label: string, v: string, u: string, foot: string, right?: boolean) => (
          <View style={{ flex: 1, minWidth: 0, alignItems: right ? "flex-end" : "flex-start" }}>
            <Text numberOfLines={1} style={mono(10, true, on ? C.accent : C.gray, 0.14)}>{label}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: right ? 22 : 30, lineHeight: 36, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 4 }}>
              {v}
              <Text style={{ fontFamily: F.bold, fontSize: 12 }}> {u}</Text>
            </Text>
            <Text numberOfLines={1} style={[mono(10, false, C.gray, 0.06), { marginTop: 4 }]}>{foot}</Text>
          </View>
        );
        return (
          <View key={p.key}>
            <Eye left={p.title} right={rows} />
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: on }}
              accessibilityLabel={`${p.title}. ${p.score ? `${p.scoreLabel} ${Math.round(p.score.v)} out of 100.` : ""} ${p.spread ? `${p.spreadLabel} plus or minus ${p.spread.v.toFixed(1)} ${p.unit}.` : ""} ${on ? "Hide" : "Show"} what it means`}
              onPress={() => setOpen(on ? null : p.key)}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "flex-end", gap: 14, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, borderWidth: 1.5, borderColor: on ? C.accent : "transparent", padding: 14, marginBottom: 14, opacity: pressed ? 0.6 : 1 })}
            >
              {p.score ? fig(p.scoreLabel, String(Math.round(p.score.v)), "/100", p.key === "pace" ? "the split held" : "each stroke's shape") : null}
              {p.spread ? fig(p.spreadLabel, `± ${p.spread.v.toFixed(1)}`, p.unit, p.key === "pace" ? "a 500, stroke to stroke" : "strokes a minute", true) : null}
            </Pressable>
            {on && w > 0 ? <PairDetail k={p.key} force={force} w={w} /> : null}
          </View>
        );
      })}
    </View>
  );
}

const SAY: Record<Pair["key"], string> = {
  pace: "Split spread is how far your split wandered from its average, seconds a 500: about two strokes in three fall inside it. Steady is the same spread as a score against your own pace, 100 less ten for every 1%. A 2:00 held within 1.2 s scores 90.",
  stroke: "Same stroke is how alike your strokes are in shape: your average stroke, the band your strokes fall in, each row its own line. Rate held is how far your stroke rate wandered, strokes a minute. Lower is steadier.",
};

/* The open section: what its two figures mean, and for the stroke the force curve and its band. */
function PairDetail({ k, force, w }: { k: Pair["key"]; force: RowerForce | null; w: number }) {
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginBottom: 8 }}>{SAY[k]}</Text>
      {k === "stroke" && force && force.mean.length >= 2 ? (
        <View style={{ marginBottom: 12 }}>
          <ShapeChart mean={force.mean} band={force.sd} threads={force.rows.length > 1 ? force.rows : null} w={w} h={150} />
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 2, marginTop: 4 }}>
            <Key color={C.accent} label="You" />
            <Text style={mono(9, false, C.gray, 0.1)}>{`Band: strokes ${pct1(force.rms)}`}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}


function ForceCurve({ f }: { f: RowerForce | null }) {
  const [w, setW] = useState(0);
  if (!f || f.mean.length < 2) return null;
  const r = readShape(f.mean);
  const rows = f.rows.length;
  return (
    <>
      <Eye left="Force curve" right={`${fmtInt(rows)} ${rows === 1 ? "row" : "rows"} · ${fmtInt(f.strokes)} strokes`} />
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
        {w > 0 ? <ShapeChart mean={f.mean} band={f.sd} ideal threads={rows > 1 ? f.rows : null} w={w} h={190} /> : null}
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 2, marginTop: 4 }}>
          <Key color={C.accent} label="You" />
          <Key color={C.gray} label="Ideal" />
          <Text style={mono(9, false, C.gray, 0.1)}>{`Band: strokes ${pct1(f.rms)}`}</Text>
        </View>
        {r ? <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginTop: 8 }}>{idealLine(r)}</Text> : null}
      </View>
    </>
  );
}
