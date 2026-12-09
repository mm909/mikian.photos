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
import { Sheet } from "./Social";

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
/* `peak`: where the rower's own peak is, % of the drive; with `ideal`, both peaks are named on the
 * picture (owner, 2026-12-09: "label our peak at 42% and then the ideal peak at something else ...
 * and then we just rely on them going to a FAQ ... to figure out that you should be building to a
 * peak instead of being flat"), in place of the sentence that was under it. */
export function ShapeChart({ mean, band, ideal, compare, threads, w, h, mini, peak }: { mean: number[]; band?: number[] | null; ideal?: boolean; compare?: number[] | null; threads?: number[][] | null; w: number; h: number; mini?: boolean; peak?: number | null }) {
  const named = !mini && peak != null;
  const pad = mini ? { l: 2, r: 2, t: 4, b: 4 } : { l: 8, r: 8, t: named ? 34 : 8, b: 20 };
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
      {named
        ? (() => {
            const at = (p: number) => pad.l + (p / 100) * pw;
            const anchorAt = (x: number) => (x < pad.l + 50 ? "start" : x > w - pad.r - 50 ? "end" : "middle");
            const you = at(peak as number);
            const best = at(IDEAL_PEAK);
            return (
              <>
                {ideal ? <Line x1={best} y1={21} x2={best} y2={base} stroke={C.gray} strokeWidth={1} strokeDasharray="3 3" opacity={0.7} /> : null}
                <Line x1={you} y1={9} x2={you} y2={base} stroke={C.accent} strokeWidth={1} strokeDasharray="3 3" />
                <Lab x={you} y={8} anchor={anchorAt(you)} color={C.accent} bold size={10}>{`YOUR PEAK ${peak}%`}</Lab>
                {ideal ? <Lab x={best} y={20} anchor={anchorAt(best)} size={10}>{`IDEAL ${IDEAL_PEAK}%`}</Lab> : null}
              </>
            );
          })()
        : null}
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
 * THE SPREAD FIRST, THE GRADE UNDER IT, NOTHING THAT OPENS (owner, 2026-12-02: "the primary stat
 * is the plus or minus 6.8 seconds, and then your grade is the steady, like the 74 out of 100
 * ... the grade for how steady or how consistent your stroke is can be secondary ... we can't
 * have these two buttons controlling the graph ... the screen jumps vertically"). Two cards side
 * by side: the split spread with the Steady grade under it, and the rate held with the Same
 * stroke grade under it. The grade is a figure and a bar out of 100. The force curve is its own
 * section below.
 *
 * A CARD OPENS A SHEET (owner, 2026-12-09: "I still can't click any of the split spread or rate
 * held ... if there is something, then that would be kind of cool"). Not under the cards, which
 * moved the page (12-02): a sheet up from the foot, each row's figure as a bar by its day with
 * the average dashed, the spread first and its grade under it, as on the card. */
function SteadySection({ s }: { s: RowerSteady; force: RowerForce | null }) {
  const [open, setOpen] = useState<"pace" | "stroke" | null>(null);
  const cards = [
    s.spread || s.steady ? { key: "pace" as const, label: "SPLIT SPREAD", spread: s.spread, unit: "s", foot: "a 500, stroke to stroke", grade: s.steady, gradeLabel: "STEADY" } : null,
    s.rateSd || s.same ? { key: "stroke" as const, label: "RATE HELD", spread: s.rateSd, unit: "spm", foot: "strokes a minute", grade: s.same, gradeLabel: "SAME STROKE" } : null,
  ].filter((c): c is NonNullable<typeof c> => c !== null);
  if (!cards.length) return null;
  const has = (s.perRow ?? []).length > 0;
  return (
    <>
      <Eye left="How steady" right={`${fmtInt(s.rows)} ${s.rows === 1 ? "row" : "rows"} · lower is steadier`} />
      <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
        {cards.map((c) => {
          const g = c.grade ? Math.round(c.grade.v) : null;
          return (
            <Pressable
              key={c.key}
              disabled={!has}
              onPress={() => setOpen(c.key)}
              accessibilityRole={has ? "button" : undefined}
              accessibilityLabel={`${c.label}${c.spread ? `: plus or minus ${c.spread.v.toFixed(1)} ${c.unit}` : ""}.${g !== null ? ` ${c.gradeLabel} ${g} out of 100.` : ""}${has ? " Show each row." : ""}`}
              style={({ pressed }) => ({ flex: 1, minWidth: 0, borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, padding: 13, opacity: pressed ? 0.7 : 1 })}
            >
              <Text numberOfLines={1} style={mono(9.5, true, C.gray, 0.12)}>{c.label}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 30, lineHeight: 36, color: C.accent, fontVariant: ["tabular-nums"], marginTop: 6 }}>
                {c.spread ? `± ${c.spread.v.toFixed(1)}` : "-"}
                <Text style={{ fontFamily: F.bold, fontSize: 12 }}> {c.unit}</Text>
              </Text>
              <Text numberOfLines={1} style={[mono(9.5, false, C.gray, 0.06), { marginTop: 2 }]}>{c.foot}</Text>
              {g !== null ? (
                <View style={{ marginTop: 12 }}>
                  <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
                    <Text numberOfLines={1} style={mono(9, true, C.gray, 0.1)}>{c.gradeLabel}</Text>
                    <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink, fontVariant: ["tabular-nums"] }}>
                      {g}
                      <Text style={{ fontFamily: F.sans, fontSize: 10, color: C.gray }}>/100</Text>
                    </Text>
                  </View>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: C.pale, marginTop: 5, overflow: "hidden" }}>
                    <View style={{ width: `${Math.max(2, Math.min(100, g))}%`, height: 6, borderRadius: 3, backgroundColor: C.ink }} />
                  </View>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {open ? <SteadySheet s={s} which={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/* THE CARD, ROW BY ROW: the spread each row held as a bar by its day, the average dashed; the
 * grade the same way under it. */
function SteadySheet({ s, which, onClose }: { s: RowerSteady; which: "pace" | "stroke"; onClose: () => void }) {
  const [w, setW] = useState(0);
  const rows = s.perRow ?? [];
  const pace = which === "pace";
  const parts: { k: "spread" | "rateSd" | "steady" | "same"; head: string; say: string; score: boolean }[] = pace
    ? [
        { k: "spread", head: "SPLIT SPREAD", say: "How far each row's split wandered, seconds a 500. Lower is steadier.", score: false },
        { k: "steady", head: "STEADY", say: "Each row's Steady score: how well it held its split.", score: true },
      ]
    : [
        { k: "rateSd", head: "RATE HELD", say: "How far each row's stroke rate wandered, strokes a minute. Lower is steadier.", score: false },
        { k: "same", head: "SAME STROKE", say: "Each row's Same stroke score: how alike its strokes were.", score: true },
      ];
  return (
    <Sheet title={pace ? "Split spread" : "Rate held"} right={`${fmtInt(rows.length)} ${rows.length === 1 ? "row" : "rows"}`} onClose={onClose}>
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ paddingBottom: 8 }}>
        {parts.map((p) => {
          const mine = rows.filter((r) => typeof r[p.k] === "number");
          if (!mine.length || w <= 0) return null;
          return (
            <View key={p.k} style={{ marginBottom: 18 }}>
              <Text style={mono(10, true, C.gray, 0.12)}>{p.head}</Text>
              <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: C.soft, marginTop: 4, marginBottom: 6 }}>{p.say}</Text>
              <RowBars vals={mine.map((r) => r[p.k] as number)} days={mine.map((r) => r.day)} avg={s[p.k]?.v ?? null} top={p.score ? 100 : null} unit={p.score ? "" : p.k === "spread" ? " s" : " spm"} fixed={p.score ? 0 : 1} w={w} />
            </View>
          );
        })}
      </View>
    </Sheet>
  );
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayWord = (d: string) => {
  const [, m, n] = d.split("-").map(Number);
  return m && n ? `${MON[m - 1]} ${n}` : d;
};

/* ONE BAR A ROW, oldest at the left, the newest full blue. A score's axis is 0 to 100; a
 * spread's runs to its biggest. The average is the dashed line, its figure at the right; the
 * first and last day under. (Back from 2026-12-01, in the sheet.) */
function RowBars({ vals, days, avg, top, unit, fixed, w }: { vals: number[]; days: string[]; avg: number | null; top: number | null; unit: string; fixed: number; w: number }) {
  const h = 130;
  const pad = { l: 2, r: 2, t: 16, b: 18 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;
  const max = top ?? (Math.max(...vals, avg ?? 0) * 1.15 || 1);
  const n = vals.length;
  const slot = pw / n;
  const bw = Math.min(28, Math.max(4, slot * 0.62));
  const sy = (v: number) => pad.t + (1 - Math.max(0, Math.min(v, max)) / max) * ph;
  const base = pad.t + ph;
  const fmt = (v: number) => `${v.toFixed(fixed)}${unit}`;
  return (
    <View accessible accessibilityLabel={`${n} ${n === 1 ? "row" : "rows"}: ${vals.map((v, i) => `${dayWord(days[i])} ${fmt(v)}`).join(", ")}${avg !== null ? `. Average ${fmt(avg)}` : ""}`}>
      <Svg width={w} height={h}>
        <Line x1={pad.l} x2={w - pad.r} y1={base} y2={base} stroke={C.ink} strokeWidth={1.5} />
        {vals.map((v, i) => {
          const y = sy(v);
          return <Rect key={i} x={pad.l + slot * i + (slot - bw) / 2} y={y} width={bw} height={Math.max(1, base - y)} rx={Math.min(3, bw / 3)} fill={C.accent} opacity={i === n - 1 ? 1 : 0.55} />;
        })}
        {avg !== null ? (
          <>
            <Line x1={pad.l} x2={w - pad.r} y1={sy(avg)} y2={sy(avg)} stroke={C.ink} strokeWidth={1.2} strokeDasharray="5 4" />
            <Lab x={w - pad.r} y={Math.max(10, sy(avg) - 5)} anchor="end" color={C.ink} bold>{`AVG ${fmt(avg)}`}</Lab>
          </>
        ) : null}
        <Lab x={pad.l} y={h - 4}>{dayWord(days[0]).toUpperCase()}</Lab>
        {n > 1 ? <Lab x={w - pad.r} y={h - 4} anchor="end">{dayWord(days[n - 1]).toUpperCase()}</Lab> : null}
      </Svg>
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
        {w > 0 ? <ShapeChart mean={f.mean} band={f.sd} ideal threads={rows > 1 ? f.rows : null} w={w} h={214} peak={r?.peak ?? null} /> : null}
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 2, marginTop: 4 }}>
          <Key color={C.accent} label="You" />
          <Key color={C.gray} label="Ideal" />
          <Text style={mono(9, false, C.gray, 0.1)}>{`Band: strokes ${pct1(f.rms)}`}</Text>
        </View>
        {/* No sentence under it (owner, 2026-12-09: "I just don't like it presented as this like raw
            text underneath the graph"): the peaks are named on the picture, and what to aim for is
            the FAQ's ("What should my force curve look like?"). */}
      </View>
    </>
  );
}
