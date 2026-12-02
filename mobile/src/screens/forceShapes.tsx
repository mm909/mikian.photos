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
 * from: the two scores out of 100, Steady (the split held) and Same stroke (each stroke's shape
 * against the average one), and the two spreads they come from. Four tiles, the bests' look. */
type TileKey = "steady" | "same" | "spread" | "rateSd";
type Tile = { k: TileKey; label: string; v: string; u: string; foot: string };

/* TAP A TILE, SEE ITS ROWS (owner, 2026-12-01: "I should be able to click on these 4 little
 * boxes and probably have some sort of chart show up ... if I click on same stroke ... here's
 * the force curve and here's your variation ... when I click on how steady, maybe it shows me
 * ... the variation of my paces ... with split spread or rate held ... probably what those
 * numbers usually are"). One tile open at a time, its chart under the four; a tap on it again
 * puts it away. */
function SteadySection({ s, force }: { s: RowerSteady; force: RowerForce | null }) {
  const [w, setW] = useState(0);
  const [open, setOpen] = useState<TileKey | null>(null);
  const tileW = w > 0 ? (w - 10) / 2 : 0;
  const tiles = [
    s.steady ? { k: "steady", label: "STEADY", v: String(Math.round(s.steady.v)), u: "/100", foot: "the split held" } : null,
    s.same ? { k: "same", label: "SAME STROKE", v: String(Math.round(s.same.v)), u: "/100", foot: "each stroke's shape" } : null,
    s.spread ? { k: "spread", label: "SPLIT SPREAD", v: `± ${s.spread.v.toFixed(1)}`, u: "s", foot: "a 500, row to row" } : null,
    s.rateSd ? { k: "rateSd", label: "RATE HELD", v: `± ${s.rateSd.v.toFixed(1)}`, u: "spm", foot: "strokes a minute" } : null,
  ].filter((t): t is Tile => t !== null);
  if (!tiles.length) return null;
  const shown = open ? (tiles.find((t) => t.k === open) ?? null) : null;
  return (
    <>
      <Eye left="How steady" right={`${fmtInt(s.rows)} ${s.rows === 1 ? "row" : "rows"}`} />
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        {tiles.map((t) => {
          const on = open === t.k;
          return (
            <Pressable
              key={t.k}
              accessibilityRole="button"
              accessibilityState={{ expanded: on }}
              accessibilityLabel={`${t.label}: ${t.v} ${t.u}. ${on ? "Hide" : "Show"} each row`}
              onPress={() => setOpen(on ? null : t.k)}
              style={({ pressed }) => ({ width: tileW || "48%", borderRadius: 14, borderCurve: "continuous", backgroundColor: C.tint, borderWidth: 1.5, borderColor: on ? C.accent : "transparent", padding: 12.5, opacity: pressed ? 0.6 : 1 })}
            >
              <Text numberOfLines={1} style={mono(10, true, on ? C.accent : C.gray, 0.14)}>{t.label}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.black, fontSize: 24, lineHeight: 30, color: C.ink, fontVariant: ["tabular-nums"], marginTop: 6 }}>
                {t.v}
                <Text style={{ fontFamily: F.bold, fontSize: 12 }}> {t.u}</Text>
              </Text>
              <Text numberOfLines={1} style={[mono(10, false, C.gray, 0.06), { marginTop: 6 }]}>{t.foot}</Text>
            </Pressable>
          );
        })}
      </View>
      {shown && w > 0 ? <TileDetail t={shown} s={s} force={force} w={w} /> : null}
    </>
  );
}

const SAY: Record<TileKey, string> = {
  steady: "Each row's Steady score: how well it held its split.",
  same: "Your average stroke, the band your strokes fall in, each row's own line. Under it, each row's Same stroke score.",
  spread: "How far each row's split wandered, seconds a 500. Lower is steadier.",
  rateSd: "How far each row's stroke rate wandered, strokes a minute. Lower is steadier.",
};

/* The open tile's chart: each row's figure as a bar by its day, the average dashed across;
 * Same stroke has the force curve and its band above. */
function TileDetail({ t, s, force, w }: { t: Tile; s: RowerSteady; force: RowerForce | null; w: number }) {
  const rows = (s.perRow ?? []).filter((r) => typeof r[t.k] === "number");
  const avg = s[t.k]?.v ?? null;
  const score = t.k === "steady" || t.k === "same";
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={{ fontFamily: F.sans, fontSize: 15, lineHeight: 21, color: C.soft, marginBottom: 8 }}>{SAY[t.k]}</Text>
      {t.k === "same" && force && force.mean.length >= 2 ? (
        <View style={{ marginBottom: 12 }}>
          <ShapeChart mean={force.mean} band={force.sd} threads={force.rows.length > 1 ? force.rows : null} w={w} h={150} />
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 2, marginTop: 4 }}>
            <Key color={C.accent} label="You" />
            <Text style={mono(9, false, C.gray, 0.1)}>{`Band: strokes ${pct1(force.rms)}`}</Text>
          </View>
        </View>
      ) : null}
      {rows.length ? <RowBars vals={rows.map((r) => r[t.k] as number)} days={rows.map((r) => r.day)} avg={avg} top={score ? 100 : null} unit={score ? "" : t.k === "spread" ? " s" : " spm"} fixed={score ? 0 : 1} w={w} /> : null}
    </View>
  );
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayWord = (d: string) => {
  const [, m, n] = d.split("-").map(Number);
  return m && n ? `${MON[m - 1]} ${n}` : d;
};

/* ONE BAR A ROW, oldest at the left, the newest full blue. A score's axis is 0 to 100; a
 * spread's runs to its biggest. The average is the dashed line, its figure at the right; the
 * first and last day under. */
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
