import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, PanResponder, Platform, Pressable, ScrollView, Text, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { along, blocks500, computePlot, computeSpread, densityAt, fmtNum, FORCE_GRID, lastAtOrBefore, nearestByX, pieceTicks, resample, spreadWords, stepOf, thinPoints, ticks, type Block, type Pad, type Plot, type Series, type Spread, type Tick, type XY } from "../erg/reviewGeom";
import { api } from "../api";
import { analyseSession, comparableRows, fmtGap, fmtSplit, fmtWhen, type AnalysisForce, type AnalysisSplit, type AnalysisTrend, type ErgAnalysis } from "../pm5/analysis";
import { craftOf, meanOf, measureOf, sdOf, smooth, trimEnds, windowOf, type Craft, type RowMeasure } from "../pm5/craft";
import { fmtClock, fmtMeters, fmtPace, lbfToNewtons } from "../pm5/pm5";
import { fmtTenthsClock, type TelemetryDoc } from "../pm5/session";
import { IntervalsCard } from "./Intervals";
import { Chip, Ctl, Dash, Eye, mono } from "../site";
import { asSaved, loadDoc, type Row } from "../store";
import { C, F, fmtClock as clockOf, fmtInt } from "../theme";
import { Skel, sideways, useLoad } from "../ui";
import { coachOf, PLAN_GOAL, rateWords, steadyWords, type PlanNow } from "../erg/coach";
import { phoneToday, revive, type Rowed } from "../planner";
import { useSession } from "../session";
import { Ask, FIELD_PATH, fieldHas, Flip, PaceField, ratePages, smallField, spreadStand, steadyPages, workPages, type FieldAnswer, type FieldForce, type MetricId } from "./Field";
import { highlightFacts, type HistRow } from "../erg/highlights";
import { cornerOf, gradeOf } from "../erg/grades";
import { GlossScope, Glossed, Term } from "../term";
import { IdealChart, idealSay, verdictLine } from "./forceShapes";
import { spreadOf, strokeShapes } from "../pm5/shape";
import { GradeTile, HighlightTiles, NumberSheet, Quadrant, RangeChart, wholePace, type NumId, type RangeRow } from "./readCharts";
import { Pages } from "./Pages";
import { Axes, Box, BOX_PAD, Key, Lab, PAD, pathOf } from "./reviewBits";
import { readingOf, readStrokesOf, type PastRec } from "../erg/reading";
import { dragAlong } from "../erg/dragAlong";
import { heartAlong, heartZones, type HeartZones } from "../erg/heartAlong";
import { devFor } from "../arcade/gate";

import { TelemetryBox } from "../TelemetryBox";

/* THE READ (owner, 2026-11-14, of the website's saved-session screen: "this
 * needs to be a focus of the app ... make it really good"; and 2026-11-21,
 * of the same screen on the desktop: "this post session screen looks really
 * good ... I want to make sure we capture all these graphs and commentary").
 *
 * So this is the site's page (src/app/erg/s/[id]/Review.tsx), section for
 * redrawn for one phone column, and since 2026-11-21 its own shape: the
 * head (ANALYTICS) with the time big; THE READ in plain English; the
 * numbers behind the sentences; then each picture in a box of its own with
 * one sentence under it: HOW STEADY (two scores to chase that are not
 * speed), the pace along the piece, rate and length, the force curve, work
 * per stroke; the splits; what to do next; and at the foot what was
 * counted and which monitor it came off.
 *
 * PLAY IT BACK is gone from the app (owner, 2026-11-21: "we can remove the
 * playback functionality for now. I don't want to support that"). The
 * site's page still has it.
 *
 * Every figure and every sentence comes out of analyseSession, the same
 * function the website runs (src/pm5/analysis.ts is a copy of the site's),
 * fed the document this phone recorded. On the viewer's own row it lays
 * the best of the phone's other pieces at the same distance behind the
 * force curve; nobody's row is read against the viewer's pieces (owner,
 * 2026-11-28). The highlights come from the rower's own rows.
 *
 * A PIECE CAN BE THIN: a 500 m demo, no force curve, no ticks. A section
 * with nothing to show is not drawn; nothing prints a placeholder chart.
 *
 * EVERY CARD IS TWO, SIDE BY SIDE, since 2026-11-22 (owner: "for as many as
 * we're able to, let's create that second pane like we have for the force
 * curve where it compares us against other people"): a swipe brings AGAINST
 * EVERYONE, and its last line opens the card's questions through
 * `onMetric`. The second cards and the questions are Field.tsx.
 *
 * A HEART RATE, when a strap was on the monitor (2026-12-17): its line along
 * the piece, after the pace. No strap, no card. */

const num = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const PLAN_SAVED = "/api/row100k/app/plan?saved=1";

/* The analysis is the site's file, copied: its sentences use a long dash
 * and its empty figure is one. The app prints neither, so a sentence gets a
 * colon where the dash was and an empty figure is two hyphens. */
const plain = (s: string) => s.replace(/\s*—\s*/g, ": ").replace(/([Mm])etre/g, "$1eter");
const fig = (s: string) => (s === "—" ? "--" : s);
const split = (tenths: number | null | undefined) => fig(fmtSplit(tenths));

/* How the axes and the read-outs print. Named once, here, so a chart handed
 * one keeps the same function from one draw to the next. */
const paceFmt = (seconds: number) => fig(fmtPace(seconds));
const xMeters = (x: number) => fmtInt(x);
const xTime = (x: number) => fig(fmtClock(x));
const oneDp = (y: number) => y.toFixed(1);
const whole = (y: number) => String(Math.round(y));

/* `doc` is the recording when the caller already has it (the row page
 * reads it off the site); without it the phone's own copy is opened. */
export function Review({
  row,
  rows,
  doc: given,
  onMetric,
  own = false,
  history,
  stroke,
  heartMax,
  name,
  onPlan,
}: {
  row: Pick<Row, "id" | "day" | "meters">;
  /* The phone's own pieces, to rank and lay behind this one: the viewer's,
   * so only on the viewer's own row (RowPage.tsx). */
  rows: Row[];
  doc?: TelemetryDoc | null;
  /* Opens a card's questions, with this row's figures. */
  onMetric?: (id: MetricId, mine: RowMeasure) => void;
  /* The viewer's own row: the month's cue is theirs to act on. */
  own?: boolean;
  /* The rower's own rows off the site, for the HIGHLIGHTS (erg/highlights.ts). */
  history?: HistRow[] | null;
  /* The rower's usual rate and length, for the ROWER TYPE (Field.tsx rowerType). */
  stroke?: { rows: number; rate: number; length: number } | null;
  /* The heart's ceiling off the site, for the zones; without it the row's own highest beat is the ceiling. */
  heartMax?: { seen: number | null; est: number | null } | null;
  /* Somebody else's first name; none on the viewer's own row. */
  name?: string | null;
  /* Opens the Planner: a cue of the rower's own plan is pressed (owner,
   * 2026-11-30: "if I click on it, it should take me to the schedule"). */
  onPlan?: () => void;
}) {
  const { me: who } = useSession();
  const [state, setState] = useState<{ doc: TelemetryDoc; compare: { title: string; doc: TelemetryDoc } | null; usual: number[] | null } | "missing" | null>(null);
  /* The width the page gives the read, measured: every chart is drawn at
   * that many points, so a point on the glass is a point in the chart. */
  const [w, setW] = useState(0);
  /* The split pressed in the table, or none: the pictures above it then
   * show only that split's strokes. */
  const [pick, setPick] = useState<number | null>(null);
  /* Everybody's recordings, for the card behind each card: their average
   * stroke, and their figures one a rower (api/row100k/app/field). Nothing
   * is drawn of it until it has come. */
  const [all, setAll] = useState<FieldAnswer | null>(null);
  /* The figure pressed in THE NUMBERS, its sheet open (readCharts.tsx). */
  const [num0, setNum] = useState<{ id: NumId; v: number } | null>(null);
  /* EVERY RECORDED ROW on this phone, its range (readCharts.tsx RangeChart):
   * only on the viewer's own row, read after the rest has drawn. */
  const [ranges, setRanges] = useState<RangeRow[] | null>(null);
  /* The same recordings as figures, for THE READING's usual stroke (erg/reading.ts). */
  const [recs, setRecs] = useState<PastRec[] | null>(null);
  useEffect(() => {
    let live = true;
    api<FieldAnswer>(FIELD_PATH).then(
      (r) => live && setAll(r),
      () => null,
    );
    return () => {
      live = false;
    };
  }, []);

  /* THE ROWER'S SAVED PLAN, on their own row (owner, 2026-11-28: "Coaching
   * should also take into account what their plan is"): the plan kept on
   * the site, then their rows in its range by day, read once and kept like
   * the other loads. No plan, or an error, and the coaching is as before
   * (erg/coach.ts planCues). */
  const savedPath = own ? PLAN_SAVED : null;
  const { data: saved } = useLoad(() => (savedPath ? api<{ plan: unknown }>(savedPath) : Promise.resolve(null)), [savedPath], savedPath);
  const plan = useMemo(() => (saved?.plan && typeof saved.plan === "object" ? revive(JSON.stringify(saved.plan), phoneToday()) : null), [saved]);
  const daysPath = plan ? `/api/row100k/app/plan?from=${plan.from}&to=${plan.to}` : null;
  const { data: rowedIn } = useLoad(() => (daysPath ? api<{ today: string; days: Record<string, Rowed> }>(daysPath) : Promise.resolve(null)), [daysPath], daysPath);
  const planNow = useMemo<PlanNow | null>(() => (plan && rowedIn ? { plan, today: rowedIn.today, days: rowedIn.days } : null), [plan, rowedIn]);

  useEffect(() => {
    let live = true;
    (async () => {
      const doc = given ?? (await loadDoc(row.id));
      if (!live) return;
      if (!doc) return setState("missing");
      const history = rows.filter((r) => r.hasDoc).map(asSaved);
      const alike = comparableRows(doc, history, row.id);
      const best = alike[0];
      const other = best ? await loadDoc(best.id) : null;
      /* THE USUAL WORK PER STROKE at this distance: the moving average of
       * every other recording of it on this phone (eight at most), each
       * stretched onto the same sixty steps from first stroke to last,
       * and averaged step by step. */
      const lines: number[][] = [];
      for (const r of alike.slice(0, 8)) {
        try {
          const d = r.id === best?.id ? other : await loadDoc(r.id);
          if (!d) continue;
          const pts = trimEnds(
            analyseSession({ doc: d, id: r.id, history: [], compare: null })
              .series.filter((x) => x.counted && num(x.workJ))
              .map((x) => ({ x: x.n, y: x.workJ as number })),
          );
          if (pts.length >= 20) lines.push(resample(smooth(pts, windowOf(pts.length)).map((p) => p.y), 60));
        } catch {
          /* A recording that will not read is left out of the usual. */
        }
      }
      const usual = lines.length ? lines[0].map((_, i) => lines.reduce((sum, l) => sum + l[i], 0) / lines.length) : null;
      if (live) setState({ doc, compare: best && other ? { title: best.title, doc: other } : null, usual });
    })();
    return () => {
      live = false;
    };
  }, [row.id, rows, given]);

  /* THE RANGE OF EVERY RECORDED ROW (owner, 2026-11-29: "a graph that's all
   * my telemetry data ... my pace ... the highest, the lowest, intra row"):
   * the latest twenty recordings on this phone, each its moving average's
   * fastest and slowest stretch and its average split. */
  useEffect(() => {
    if (!state || state === "missing") return;
    let live = true;
    (async () => {
      const recs = rows
        .filter((r) => r.hasDoc)
        .sort((x, y) => (x.day === y.day ? y.at - x.at : x.day < y.day ? 1 : -1))
        .slice(0, 20);
      const out: RangeRow[] = [];
      const figs: PastRec[] = [];
      for (const r of recs) {
        try {
          const d = r.id === row.id ? state.doc : await loadDoc(r.id);
          if (!live) return;
          if (!d) continue;
          const an = analyseSession({ doc: d, id: r.id, history: [], compare: null });
          if (r.id !== row.id) {
            const dr0 = an.driveRecovery;
            figs.push({ id: r.id, day: r.day, s: an.tenths / 10, spm: an.avgSpm, mps: an.metresPerStroke, recS: dr0 ? dr0.recoveryS : null, sd: num(an.steady.paceSdTenths) ? an.steady.paceSdTenths / 10 : null });
          }
          const pts = trimEnds(an.series.filter((x) => x.counted && num(x.paceTenths) && (x.paceTenths as number) > 0).map((x) => ({ x: x.n, y: (x.paceTenths as number) / 10 })));
          if (pts.length < 20) continue;
          const sm = smooth(pts, windowOf(pts.length)).map((p) => p.y);
          const avg = num(an.avgPaceTenths) ? an.avgPaceTenths / 10 : meanOf(sm);
          out.push({ id: r.id, day: r.day, lo: Math.min(...sm), hi: Math.max(...sm), avg, sd: num(an.steady.paceSdTenths) ? an.steady.paceSdTenths / 10 : null });
        } catch {
          /* A recording that will not read is left off the chart. */
        }
      }
      if (live) {
        setRanges(out.reverse());
        setRecs(figs.reverse());
      }
    })();
    return () => {
      live = false;
    };
  }, [state, rows, row.id]);

  const a = useMemo<ErgAnalysis | null>(() => {
    if (!state || state === "missing") return null;
    try {
      return analyseSession({ doc: state.doc, id: row.id, history: rows.filter((r) => r.hasDoc).map(asSaved), compare: state.compare });
    } catch {
      return null;
    }
  }, [state, row.id, rows]);

  /* THE READING (owner, 2026-12-14: "let's put them in the dev app"): two sentences under the
   * head, worked out here from the recording, against the rower's last ten rows and their rows at
   * the distance (erg/reading.ts). For everyone since 2026-12-15 ("I think all these three can go
   * live on the post row screen"), in a TELEMETRY box (TelemetryBox.tsx). */
  const reading = useMemo(() => {
    if (!a || !state || state === "missing") return null;
    try {
      const hist = history ?? (rows.length ? rows.map((r) => ({ id: r.id, day: r.day, m: r.meters, s: r.seconds, at: r.at })) : null);
      return readingOf({
        id: row.id,
        day: row.day,
        meters: a.meters,
        seconds: a.tenths / 10,
        strokes: readStrokesOf(a, state.doc),
        history: hist,
        recs,
        usualStroke: stroke ?? null,
        sd: num(a.steady.paceSdTenths) ? a.steady.paceSdTenths / 10 : null,
        today: phoneToday(),
      });
    } catch {
      return null;
    }
  }, [a, state, history, rows, recs, stroke, row.id, row.day]);

  /* THE DRAG FACTOR ALONG THE ROW, in ROW Dev (erg/dragAlong.ts): read off the whole recording,
   * so a split pressed in the table narrows the picture but never takes the card away. */
  /* Everyone's (owner, 2026-12-17: "can go live"). */
  const dragLine = useMemo(() => (state && state !== "missing" ? dragAlong(state.doc.samples) : null), [state]);
  const heart = useMemo(() => (state && state !== "missing" ? heartAlong(state.doc.samples) : null), [state]);

  if (state === null)
    return (
      /* Keyed apart from the read below: in a browser a View that gains its
       * onLayout after it is mounted is never measured. */
      <View key="waiting" accessibilityLabel="Loading the analytics" style={{ marginTop: 30 }}>
        <Skel w="34%" h={12} />
        <Skel w="60%" h={52} r={6} style={{ marginTop: 14 }} />
        <Skel h={14} style={{ marginTop: 18 }} />
        <Skel w="82%" h={14} style={{ marginTop: 8 }} />
        <Skel h={190} r={8} style={{ marginTop: 22 }} />
        <Skel h={190} r={8} style={{ marginTop: 14 }} />
      </View>
    );
  /* No recording, or one too thin to analyse: the row page says what it has. */
  const doc = state === "missing" ? null : state.doc;
  if (!a || !doc || !state || state === "missing") return null;

  const dr = a.driveRecovery;
  /* A PRESS ON A NUMBER opens its sheet (owner, 2026-11-29: "I do wish that
   * I could click on [the numbers] and then be given like an FAQ page about
   * them"): what it is, everybody's with this row on it, one tip. */
  const numbers = ([
    num(a.avgPaceTenths) ? { k: "Average split", v: wholePace(a.avgPaceTenths / 10), u: "per 500 m", on: { id: "pace", v: a.avgPaceTenths / 10 } } : null,
    num(a.avgSpm) ? { k: "Rate", v: a.avgSpm.toFixed(0), u: "strokes a minute", on: { id: "rate", v: a.avgSpm } } : null,
    num(a.metresPerStroke) ? { k: "Meters a stroke", v: a.metresPerStroke.toFixed(2), u: "distance per stroke", on: { id: "length", v: a.metresPerStroke } } : null,
    num(a.avgWatts) ? { k: "Watts", v: fmtInt(a.avgWatts), u: "average power", on: { id: "watts", v: a.avgWatts } } : null,
    num(a.workPerStrokeJ) ? { k: "Work a stroke", v: fmtInt(a.workPerStrokeJ), u: "joules", on: { id: "work", v: a.workPerStrokeJ } } : null,
    dr && num(dr.ratio) ? { k: "Drive to recovery", v: `1 : ${dr.ratio.toFixed(1)}`, u: `${dr.driveS.toFixed(2)} s drive`, on: { id: "ratio", v: dr.ratio } } : null,
    num(a.dragFactor) ? { k: "Drag factor", v: fmtInt(a.dragFactor), u: "the damper", on: { id: "drag", v: a.dragFactor } } : null,
    a.strokes > 0 ? { k: "Strokes", v: fmtInt(a.strokes), u: "in the piece", on: { id: "strokes", v: a.strokes } } : null,
  ] as CellData[]).filter((c): c is Exclude<CellData, null> => c !== null);

  const st = a.steady;
  const own0 = craftOf(a, doc);
  /* Every stroke's shape, by the rule Same stroke is read by: the stroke
   * consistency sheet draws its band (pm5/shape.ts). */
  const shapes = own0.same !== null ? spreadOf(strokeShapes(doc.forceCurves ?? [])) : null;
  /* This row as the figures the field is kept in, the field itself, and
   * the last line of a card: the way to its questions. */
  const mine = measureOf(a, doc, own0);
  const field = all?.force ?? null;
  const stats = all?.stats ?? null;
  /* HOW STEADY AGAINST EVERYONE is the split spread alone, and the steady
   * card's words and the coaching follow its side (Field.tsx spreadStand). */
  const stand = spreadStand(mine, stats);
  const craft = { ...own0, lessSteady: stand?.side === 1 };
  const ask = (id: MetricId) => (onMetric ? <Ask onPress={() => onMetric(id, mine)} /> : undefined);
  const versus = (id: MetricId) => fieldHas(id, mine, stats);
  /* A CARD, THEN A FACE A FIGURE AGAINST EVERYONE (owner, 2026-11-23: "if
   * we can't show it in one chart or one page, that's okay. Just make
   * another page ... we can keep swiping. We can have multiple of those
   * dots"): the row's own face first, then each figure's curve of every
   * rower (Field.tsx, Pages.tsx). With nobody to compare against it is the
   * one face. */
  const deck = (name: string, own: (fill: boolean) => ReactNode, more: { pages: ReactNode[]; labels: string[] } | null) =>
    more && more.pages.length ? <Pages w={w} pages={[own(false), ...more.pages]} labels={[`Your ${name}`, ...more.labels]} /> : own(false);
  const steady: CellData[] = [
    num(st.paceSdTenths) ? { k: "Split spread", v: `± ${fmtGap(st.paceSdTenths)}`, u: num(st.paceMeanTenths) ? `around ${wholePace(st.paceMeanTenths / 10)}` : "" } : null,
    craft.rateSd !== null ? { k: "Rate held", v: `± ${craft.rateSd.toFixed(1)}`, u: "strokes a minute" } : null,
  ].filter((c): c is Exclude<CellData, null> => c !== null);

  /* The pictures, each with what it needs to exist. Every line is a
   * moving average of the strokes of the piece, the first and the last of
   * them left off.
   *
   * ONE SPLIT, WHEN ONE IS PRESSED IN THE TABLE (owner, 2026-11-21: "if I
   * click on a split ... let the graphs above change their x-axis or
   * change their data to only have strokes from that split"): the pace,
   * the rate and length, and the work per stroke are then drawn from the
   * strokes inside that split and nothing else. The scores, the force
   * curve and the coaching stay the whole piece's. */
  const counted = a.series.filter((s) => s.counted);
  const sel = pick !== null ? (a.splits[pick] ?? null) : null;
  const range = sel ? { from: sel.endMeters - sel.meters, to: sel.endMeters } : null;
  const shown = range ? counted.filter((s) => s.distanceM > range.from && s.distanceM <= range.to + 0.5) : counted;
  /* The whole piece loses its first strokes and its last. A split from the
   * middle has none to lose; the first split and the last lose their own. */
  const cut = (pts: XY[]): XY[] => {
    if (!range) return trimEnds(pts);
    const head = pick === 0 && pts.length > 8 ? 2 : 0;
    const tail = pick === a.splits.length - 1 && pts.length > 8 ? 2 : 0;
    return pts.slice(head, pts.length - tail);
  };
  const win = windowOf(shown.length);
  const paceRaw = cut(shown.filter((s) => num(s.paceTenths) && (s.paceTenths as number) > 0 && num(s.distanceM)).map((s) => ({ x: s.distanceM, y: (s.paceTenths as number) / 10 })));
  const pace = thinPoints(smooth(paceRaw, win * 2));
  const rate = thinPoints(smooth(cut(shown.filter((s) => num(s.spm)).map((s) => ({ x: s.n, y: s.spm as number }))), win));
  const len = thinPoints(smooth(cut(shown.filter((s) => num(s.mps)).map((s) => ({ x: s.n, y: s.mps as number }))), win));
  const workRaw = cut(shown.filter((s) => num(s.workJ)).map((s) => ({ x: s.n, y: s.workJ as number })));
  const work = thinPoints(workRaw);
  const workAvg = thinPoints(smooth(workRaw, win));
  const has = { pace: pace.length >= 3, rate: rate.length >= 3 || len.length >= 3, force: a.force !== null, work: work.length >= 3 };
  /* A chart is drawn inside its box: the box's edge and its padding off
   * each side. */
  const cw = w - 2 * BOX_PAD - 2;
  const avgS = range ? meanOf(paceRaw.map((p) => p.y)) : num(a.avgPaceTenths) ? a.avgPaceTenths / 10 : meanOf(paceRaw.map((p) => p.y));
  const only = sel && range ? `Split ${sel.n} · ${fmtInt(range.from)} to ${fmtInt(range.to)} m` : "";

  /* HOW STEADY FOLLOWS A PRESSED SPLIT (owner, 2026-11-29: "I don't think
   * the how steady changes when I click a 500 meter section"): its scores,
   * its spread and the picture of where its strokes fell come from that
   * split's strokes alone. The grades are the whole piece against
   * everyone's whole pieces, so they step aside while a split shows. */
  const inSplit = range ? new Set(shown.map((s) => s.n)) : null;
  const craftNow = inSplit ? { ...craftOf({ ...a, series: shown }, { ...doc, forceCurves: (doc.forceCurves ?? []).filter((c) => inSplit.has(c.n)) }), lessSteady: craft.lessSteady } : craft;
  const splitPaces = inSplit ? shown.filter((s) => num(s.paceTenths) && (s.paceTenths as number) > 0).map((s) => (s.paceTenths as number) / 10) : [];
  const steadyNow: CellData[] = inSplit
    ? [
        splitPaces.length >= 5 ? { k: "Split spread", v: `± ${fmtGap(Math.round(sdOf(splitPaces) * 10))}`, u: `around ${wholePace(meanOf(splitPaces))}` } : null,
        craftNow.rateSd !== null ? { k: "Rate held", v: `± ${craftNow.rateSd.toFixed(1)}`, u: "strokes a minute" } : null,
      ].filter((c): c is Exclude<CellData, null> => c !== null)
    : steady;

  /* What each picture says. With one split showing, the sentences about
   * the whole piece are left off: they would not be about the picture. */
  let paceSay: string | null = null;
  if (sel && range) {
    const d = num(sel.paceTenths) && num(a.avgPaceTenths) ? sel.paceTenths - a.avgPaceTenths : null;
    paceSay = `Split ${sel.n}, ${fmtInt(range.from)} to ${fmtInt(range.to)} m, at ${split(sel.paceTenths)}${d === null ? "" : Math.abs(d) < 3 ? ": level with the average of the piece." : `: ${fmtGap(Math.abs(d))} ${d < 0 ? "quicker" : "slower"} than the average of the piece.`}`;
  } else if (has.pace) {
    const quick = pace.reduce((m, p) => (p.y < m.y ? p : m), pace[0]);
    const slow = pace.reduce((m, p) => (p.y > m.y ? p : m), pace[0]);
    const halves = a.halves ? (a.halves.level ? "The two halves came in level." : a.halves.negative ? `The second half was ${fmtGap(Math.abs(a.halves.deltaTenths))} a 500 quicker than the first: a negative split.` : `The second half was ${fmtGap(Math.abs(a.halves.deltaTenths))} a 500 slower than the first: it went out harder than it could hold.`) : "";
    paceSay = `Quickest around ${fmtInt(Math.round(quick.x / 50) * 50)} m (${wholePace(quick.y)}), slowest around ${fmtInt(Math.round(slow.x / 50) * 50)} m (${wholePace(slow.y)}). ${halves}`.trim();
  }
  /* The words under rate and length and under how steady (erg/coach.ts). */
  const rateSay = range ? null : rateWords(a);
  const steadySay = steadyWords(craftNow);

  /* COACHING is about the whole piece, whichever split is showing. */
  const allWork = range ? smooth(trimEnds(counted.filter((s) => num(s.workJ)).map((s) => ({ x: s.n, y: s.workJ as number }))), windowOf(counted.length)) : smooth(workRaw, win);
  const highs = highlightFacts(row.id, history, name ? `${name}'s` : "Your", !!a.halves && a.halves.negative && !a.halves.level);
  /* THE ROWER'S CORNER: their usual stroke over three recordings or more,
   * and this row's when there are fewer, against every rower's. */
  const usualStroke = stroke && stroke.rows >= 3 ? stroke : null;
  const meStroke = usualStroke ?? (mine.rate !== null && mine.length !== null ? { rate: mine.rate, length: mine.length } : null);
  const corner = stats ? cornerOf(meStroke, stats.pairs) : null;
  /* THE GRADES (owner, 2026-11-29: "a grade for my pace and stroke
   * steadiness"): the split spread and the same-stroke score against
   * everyone's, A to F (erg/grades.ts). */
  /* THE LETTER IS THE SCORE'S since 2026-11-30 (owner: "if I get an A,
   * that means I'm a 92, or like a 90 or above. If I'm a C, that means I'm
   * in the 70s"): A from 90, B from 80, C from 70, D from 60 (erg/grades.ts
   * letterOf). These two are where the row stands among the rowers, the
   * "beats 74%" under the letter. */
  const paceGrade = stats ? gradeOf(stats.spread, mine.spread, "low", 0.05) : null;
  const strokeGrade = stats ? gradeOf(stats.same, mine.same, "high", 0.5) : null;
  const cues = coachOf(a, craft, allWork, new Map(counted.map((s) => [s.n, s.distanceM])), field, own && who.totals && who.month ? { meters: who.totals.monthMeters, goal: who.month.goal, key: who.month.key, label: who.month.label } : null, own ? planNow : null);

  return (
    /* Every rowing word underlined the first time it shows (term.tsx). */
    <GlossScope>
    <View key="read" onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {/* THE HEAD; the strokes, watts and drag are in THE NUMBERS (owner,
          2026-11-21). Under it the highlights, since 2026-11-28 in place
          of the read's rank and pacing sentences. */}
      <Head a={a} onSplit={num(a.avgPaceTenths) ? () => setNum({ id: "pace", v: (a.avgPaceTenths as number) / 10 }) : undefined} />
      {/* THE READING, ITS OWN SECTION (owner, 2026-12-15: "this section gets its own, becomes more of
          a section and less of just text that's flat on the page"): a TELEMETRY box. */}
      {reading ? (
        <TelemetryBox style={{ marginTop: 16 }}>
          <Text accessibilityLabel={reading.text} style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 23, color: C.ink }}>
            {reading.segs.map((g, i) => (g.b ? <Text key={i} style={{ fontFamily: F.bold }}>{g.t}</Text> : g.t))}
          </Text>
        </TelemetryBox>
      ) : null}

      {/* HIGHLIGHTS AND THE ROWER TYPE, where the rank and the pacing
          sentences were (owner, 2026-11-28: "those generic analytic
          statements that Strava would give"; "this is the type of rower
          that you are"): three true lines at most off the rower's own rows
          (erg/highlights.ts), then one line of their usual stroke against
          everyone's (Field.tsx rowerType). */}
      {/* EACH A SMALL CHART, NOT A LINE (owner, 2026-11-29: "we need to not
          have words here ... We need busy boxes and graphs ... that still
          tell a story"): the weeks' meters with this week in the blue and
          the week it beat dashed; the past paces at the distance with this
          one marked; the past lengths (readCharts.tsx). */}
      {/* ALL OF IT UNDER ANALYTICS (owner, 2026-11-30: "We can probably
          remove ... the title here of highlights and rower type. We can
          just group up these charts underneath analytics ... analytics has
          a line after distance and average splits. We can just remove that
          line ... we can still label the chart as rower type"): no
          HIGHLIGHTS and ROWER TYPE heads and no rule under the head's
          figures; the quadrant is a card named as the other charts are. */}
      {highs.length && w > 0 ? (
        <View style={{ marginTop: 18 }}>
          <HighlightTiles facts={highs} halves={a.halves} w={w} />
        </View>
      ) : null}
      {numbers.length ? (
        <>
          <Eye left="The numbers" right="Press one" />
          <Cells cells={numbers} onPick={(c) => setNum(c)} />
        </>
      ) : null}

      {/* Coaching sits above the pictures (owner, 2026-11-24: "Let's move up
          the coaching insights ... above the steady charts"). */}
      {/* COACHING (owner, 2026-11-21: "let's just add a coaching section
          and have like a specific call to action for what to do next row,
          like a cue or a reminder"). Each is the thing to do, in a line,
          and under it the numbers of this row that say so. A piece too
          thin for any of them keeps the plain sentences. */}
      {cues.length ? (
        <>
          <Eye left="Coaching" right="By what you are after" />
          {cues.map((c, i) => (
            <Pressable key={i} disabled={!(onPlan && c.goal === PLAN_GOAL)} accessibilityRole={onPlan && c.goal === PLAN_GOAL ? "button" : undefined} accessibilityHint={onPlan && c.goal === PLAN_GOAL ? "Opens your plan" : undefined} onPress={onPlan} style={({ pressed }) => ({ flexDirection: "row", gap: 12, paddingVertical: 12, borderBottomWidth: i < cues.length - 1 ? 1 : 0, borderColor: C.line, opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ width: 18, fontFamily: F.black, fontSize: 17, lineHeight: 23, color: C.accent }}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                {/* The goal first, then the thing to do: "For a faster
                    time: start 1.8 s a 500 quicker." */}
                <Text style={{ fontFamily: F.black, fontSize: 17, lineHeight: 23, color: C.ink }}>
                  <Text style={{ color: C.gray }}>{c.goal}: </Text>
                  <Glossed text={c.act} />
                </Text>
                <Text style={{ fontFamily: F.sans, fontSize: 14, lineHeight: 20, color: C.soft, marginTop: 4 }}>
                  <Glossed text={c.why} />
                </Text>
              </View>
              {onPlan && c.goal === PLAN_GOAL ? <Text style={{ alignSelf: "center", fontFamily: F.black, fontSize: 18, color: C.gray }}>›</Text> : null}
            </Pressable>
          ))}
        </>
      ) : a.next.length ? (
        <>
          <Eye left="Coaching" right="For the next row" />
          <View style={{ borderLeftWidth: 3, borderColor: C.accent, paddingLeft: 14, paddingVertical: 2 }}>
            {a.next.map((line, i) => (
              <Text key={i} style={{ fontFamily: F.sans, fontSize: 16, lineHeight: 24, color: C.soft, marginBottom: i < a.next.length - 1 ? 8 : 0 }}>
                <Glossed text={plain(line)} />
              </Text>
            ))}
          </View>
        </>
      ) : null}

      {/* ONE SPLIT IS SHOWING: said over the pictures, with the way back. */}
      {sel ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Show the whole piece again" onPress={() => setPick(null)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 22, paddingHorizontal: 12, minHeight: 44, borderCurve: "continuous", borderRadius: 8, backgroundColor: C.accent, opacity: pressed ? 0.7 : 1 })}>
          <Text style={mono(11, true, C.onAccent, 0.1)}>{only}</Text>
          <Text style={mono(10, true, C.onAccent, 0.1)}>Whole piece ✕</Text>
        </Pressable>
      ) : null}

      {/* HOW STEADY, first among the pictures: the two scores here that are
          not about speed. */}
      {w > 0 && (craft.steady !== null || steady.length)
        ? deck(
            "steadiness",
            (fill) => (
            <Box fill={fill} title="How steady" note={only || undefined} say={steadySay} foot={versus("steady") ? undefined : ask("steady")}>
              {/* GRADES, BIG, when the whole piece is showing: the letter and
                  the score out of a hundred that gives it. A press on a
                  grade says what each letter takes. */}
              {!inSplit && (craft.steady !== null || craft.same !== null) ? (
                <View style={{ flexDirection: "row", gap: 18, marginBottom: 14 }}>
                  {craft.steady !== null ? <GradeTile title="Pace steadiness" score={craft.steady} field={paceGrade} ladder={{ kind: "spread", paceMean: craft.paceMean }} /> : null}
                  {craft.same !== null ? <GradeTile title="Stroke consistency" score={craft.same} field={strokeGrade} ladder={{ kind: "score", shape: shapes }} /> : null}
                </View>
              ) : craftNow.steady !== null || craftNow.same !== null ? (
                <View style={{ flexDirection: "row", gap: 18, marginBottom: 14 }}>
                  {craftNow.steady !== null ? <Score k="Steady pace" v={craftNow.steady} word={stand && !inSplit ? stand.text : steadyWord(craftNow.steady)} /> : null}
                  {craftNow.same !== null ? <Score k="Same stroke" v={craftNow.same} word={craftNow.same >= 85 ? "One stroke, repeated" : craftNow.same >= 70 ? "Mostly the same stroke" : "The stroke kept changing"} /> : null}
                </View>
              ) : null}
              <PaceSpread c={craftNow} w={cw} />
              {steadyNow.length ? (
                <View style={{ marginTop: 10 }}>
                  <Cells cells={steadyNow} />
                </View>
              ) : null}
            </Box>
            ),
            versus("steady") && stats ? steadyPages(mine, stats, cw, ask("steady")) : null,
          )
        : null}

      {/* EVERY RECORDED ROW, ITS RANGE, on the viewer's own row, right after
          how steady (owner, 2026-11-29: "should probably come after how
          steady"); the stats page is another agent's today, so it is here. */}
      {w > 0 && ranges && ranges.length >= 3 ? (
        <Box title="Every recorded row" note="Fastest to slowest stretch · tick: average · ● narrowest">
          <RangeChart rows={ranges} me={row.id} w={cw} />
        </Box>
      ) : null}

      {/* The second card of each is the WHOLE piece against everyone,
          whichever split the first is showing. */}
      {w > 0 && has.pace ? (
        <Flip
          w={w}
          name="pace along the piece"
          own={(fill) => (
            <Box fill={fill} title="Pace along the piece" note={only || "Moving average"} say={paceSay} foot={versus("pace") ? undefined : ask("pace")}>
              <PaceAlong pts={pace} avgS={avgS} w={cw} />
            </Box>
          )}
          other={versus("pace") && stats ? <PaceField m={mine} f={stats} w={cw} foot={ask("pace")} /> : null}
        />
      ) : null}
      {w > 0 && heart ? (() => {
        const part = range ? heart.pts.filter((p) => p.x > range.from && p.x <= range.to + 0.5) : heart.pts;
        const pts = thinPoints(part);
        const zones = devFor(who) ? heartZones(state.doc.samples, Math.max(heartMax?.seen ?? 0, heartMax?.est ?? 0, heart.hi), range) : null;
        return pts.length >= 3 ? (
          <Box title="Heart rate" note={only || `${heart.avg} average · ${heart.hi} high`}>
            <Along pts={pts} avg={Math.round(part.reduce((a, p) => a + p.y, 0) / part.length)} w={cw} head="BEATS A MINUTE" unit="BPM" name="Heart rate" />
            {/* THE ZONES, in ROW Dev (owner, 2026-12-17: "Heart rate zones on every row, once the watch sends"):
                the time in each of five, of the highest of three ceilings: the rower's highest beat on
                record, their age's, this row's. A split pressed in the table narrows them as it does the line. */}
            {zones ? <Zones z={zones} w={cw} byAge={(heartMax?.est ?? 0) >= zones.max} /> : null}
          </Box>
        ) : null;
      })() : null}
      {w > 0 && has.rate
        ? deck(
            "rate and length",
            (fill) => (
            <Box
              fill={fill}
              foot={versus("rate") ? undefined : ask("rate")}
              title="Rate and length"
              note={
                /* Each line beside its name (owner, 2026-11-21: "instead of
                   saying solid and dashed, let's just show like a blue line
                   next to rate and a dashed gray line next to length"). */
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Key color={C.accent} label="Rate" />
                  <Key color={C.gray} label="Length" dashed />
                </View>
              }
              say={rateSay}
            >
              <RateLength rate={rate} len={len} w={cw} />
            </Box>
            ),
            versus("rate") && stats ? ratePages(mine, stats, cw, ask("rate")) : null,
          )
        : null}
      {w > 0 && a.force ? <ForceCards a={a} field={field} w={w} cw={cw} foot={ask("force")} /> : null}
      {/* THE IDEAL FORCE CURVE, a card of its own (owner, 2026-11-30: "can
          we show a ideal force curve somewhere? Can we recommend what that
          should look like for a user ... maybe as another card on the
          analysis?"): this row's shape over the ideal, the best before it
          dashed, better or worse than that one and the one thing to change
          (forceShapes.tsx, pm5/shape.ts). */}
      {w > 0 && a.force && a.force.points.length >= 3 ? (
        <Box title="Ideal force curve" note="Each to its own peak" say={idealSay(a.force.points, a.compare ? { title: a.compare.title, points: a.compare.force.points } : null)}>
          <IdealChart mine={a.force.points} compare={a.compare?.force.points ?? null} w={cw} />
        </Box>
      ) : null}
      {w > 0 && has.work
        ? deck(
            "work per stroke",
            (fill) => (
              <Box fill={fill} title="Work per stroke" note={only || "Joules"} say={range ? null : workWords(workAvg, state.usual)} foot={versus("work") ? undefined : ask("work")}>
                <WorkPerStroke pts={work} avg={workAvg} trend={range ? null : a.workTrend} usual={range ? null : state.usual} w={cw} />
              </Box>
            ),
            versus("work") && stats ? workPages(mine, stats, cw, ask("work")) : null,
          )
        : null}

      {/* THE DRAG FACTOR, ONLY WHEN IT MOVED (owner, 2026-12-15: "if it changes, then we should show
          a graph of that. Like it can be underneath the work per stroke, but above rower type
          probably ... We don't want to see just a solid line"). The figure itself is in THE NUMBERS. */}
      {w > 0 && dragLine && dragLine.moves ? (() => {
        const pts = thinPoints(range ? dragLine.pts.filter((p) => p.x > range.from && p.x <= range.to + 0.5) : dragLine.pts);
        return pts.length >= 3 ? (
          <Box title="Drag factor" note={only || `${fmtInt(dragLine.lo)} to ${fmtInt(dragLine.hi)}`}>
            <Along pts={pts} avg={num(a.dragFactor) ? a.dragFactor : null} w={cw} head="DRAG FACTOR" unit="DRAG" name="Drag factor" />
          </Box>
        ) : null;
      })() : null}

      {/* THE ROWER TYPE, THE LAST CHART (owner, 2026-12-14: "if it's not super interesting that
          it's 41, it's like an even split. So let's just move this rower type down below work per
          stroke. Let's have it be the last chart there"). */}
      {/* THE ROWER TYPE AS A QUADRANT (owner, 2026-11-29: "I need to be
          shown this on like a quadrant ... if I'm a long and low rower, who
          are short and high rowers? ... how rare is that? Is that good? Is
          that bad?"): every rower a dot, the four corners named, the share
          in the rower's corner and one line on what it means. */}
      {corner && meStroke && stats && w > 0 ? (
        <Box title="Rower type" note={usualStroke ? `Usual stroke, ${fmtInt(usualStroke.rows)} rows` : "This row"}>
          <Quadrant me={meStroke} f={stats} corner={corner} w={cw} who={name ?? "You"} />
        </Box>
      ) : null}

      {/* The splits as the monitor recorded them, or cut out of the tick
          stream and said so when the monitor sent none. A press on one
          draws the pictures above from that split alone; a second press,
          or the blue bar over the pictures, brings the whole piece back. */}
      {/* AN INTERVAL WORKOUT, interval by interval (owner, 2026-12-15: "label each interval work vs
          rest, with rest times"): each WORK with its meters, time and pace, and the REST after it
          with its time. The time and pace are the work's; the meters count the rest's too (12-16). The
          monitor's splits of an interval workout are its intervals, so they are not printed twice. */}
      {/* 12-16 (owner: "Is there a nicer looking way we can present this interval?"; "Total can count
          the rest meters as well"): the work, the rest and the total, the workout as a strip, and a
          line an interval with its work as a bar (screens/Intervals.tsx IntervalsCard). */}
      {w && doc.intervals?.length ? <IntervalsCard intervals={doc.intervals} w={w} /> : null}

      {w && a.splits.length && !doc.intervals?.length ? (
        <>
          {/* JUST THE SPLITS (owner, 2026-11-26: "our app can make our own
              split ... We don't have to derive the 500 meter splits. We can
              just say what the 500 splits were"): the app records every
              stroke, so a 500 is a 500, said plainly. */}
          {/* No "every 498 m from 2 m" over it, and no line on how to press
              a split (owner, 2026-11-28: "we don't need to say that"; "I
              also don't want the press a split to see only its strokes in
              the charts. Copy"). A press still does it. */}
          <Eye left="Splits" />
          <SplitsTable splits={a.splits} fastest={a.fastestSplit} w={w} on={pick ?? -1} onPick={(k) => setPick((cur) => (cur === k ? null : k))} />
        </>
      ) : null}

      {/* AT THE VERY FOOT: when it was rowed and how it was recorded, which
          monitor it was, and how much came off it (owner, 2026-11-21: "we
          can just do number of packets and number of strokes, and then the
          rower ID"; and 2026-11-23, of the line that opened the page: "it
          says November 23, the date, the rower, and then PM5 over
          Bluetooth. All that information can be thrown at the bottom, the
          very bottom of this analytics page"). */}
      <View style={{ marginTop: 40, borderTopWidth: 1, borderColor: C.line, paddingTop: 14 }}>
        {(() => {
          const when = fig(fmtWhen(a.startedAt));
          const meta = [when === "--" ? "" : when, a.recordedVia].filter(Boolean);
          return meta.length ? <Text style={[mono(10, false, C.gray, 0.1), { lineHeight: 16, marginBottom: 6 }]}>{meta.join(" · ")}</Text> : null;
        })()}
        <Text style={[mono(10, false, C.gray, 0.1), { lineHeight: 16 }]}>
          {[doc.device.simulated ? "Simulated monitor" : doc.device.name || a.device || "Monitor", doc.device.serial ? `serial ${doc.device.serial}` : "", doc.device.model ?? "", doc.device.firmware ? `firmware ${doc.device.firmware}` : ""].filter(Boolean).join(" · ")}
        </Text>
        <Text style={[mono(10, false, C.gray, 0.1), { marginTop: 6, lineHeight: 16 }]}>
          {fmtInt(a.packetsRecorded)} packets · {fmtInt(a.strokesCounted)} strokes
        </Text>
      </View>
      {num0 ? <NumberSheet id={num0.id} value={num0.v} f={stats} onClose={() => setNum(null)} /> : null}
    </View>
    </GlossScope>
  );
}

/* ---- coaching: erg/coach.ts --------------------------------------------- */

/* ---- the head ----------------------------------------------------------- */

/* The time is the headline, in the one colour this product has; everything
 * beside it is what makes that time mean something. */
function Head({ a, onSplit }: { a: ErgAnalysis; onSplit?: () => void }) {
  /* When it was rowed and what recorded it are at the very foot of the
   * page since 2026-11-23; the strokes, the watts and the drag are in THE
   * NUMBERS. The totals describe the whole row; when the detail below does not, that
   * is said out loud rather than letting a half-row be read as a row. */
  const flags = [
    a.simulated ? "Simulated" : "",
    a.packetsDropped > 0 ? `${fmtInt(a.packetsDropped)} packets dropped` : "",
    a.headTrimmedFromS !== null ? `Strokes and ticks start at ${fmtTenthsClock(Math.round(a.headTrimmedFromS * 10))}: the head of the piece was dropped` : "",
    a.thinned ? plain(a.thinned) : "",
  ].filter(Boolean);
  const big = { fontFamily: F.black, fontSize: 26, lineHeight: 30, color: C.ink, fontVariant: ["tabular-nums" as const] };
  return (
    <>
      <Eye left="Analytics" />
      <Text style={[mono(10, false, C.gray), { marginBottom: 4 }]}>Time</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontFamily: F.black, fontSize: 56, lineHeight: 60, letterSpacing: -1.5, color: C.accent, fontVariant: ["tabular-nums"] }}>
        {/* A long piece's time to the second (owner, 2026-11-29: "5K times
            no decimal"); 2,000 m or shorter keeps its tenth. */}
        {a.meters > 2000 ? clockOf(a.tenths / 10, false) : a.clock}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 28, rowGap: 10, marginTop: 12 }}>
        {a.meters > 0 ? (
          <View>
            <Text style={[mono(10, false, C.gray), { marginBottom: 4 }]}>Distance</Text>
            <Text style={big}>{fmtMeters(a.meters)}</Text>
          </View>
        ) : null}
        {num(a.avgPaceTenths) ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Average split, against everyone" disabled={!onSplit} onPress={onSplit} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
            <Text style={[mono(10, false, C.gray), { marginBottom: 4 }]}>
              <Term id="split">Average split</Term>
            </Text>
            <Text style={big}>{wholePace(a.avgPaceTenths / 10)}</Text>
          </Pressable>
        ) : null}
      </View>
      {flags.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {flags.map((f) => (
            <Text key={f} style={[mono(10, false, C.soft, 0.1), { borderWidth: 1, borderColor: C.line, paddingHorizontal: 6, paddingVertical: 2, lineHeight: 15 }]}>
              {f}
            </Text>
          ))}
        </View>
      ) : null}
    </>
  );
}

/* ---- the figures -------------------------------------------------------- */

type CellData = { k: string; v: string; u: string; on?: { id: NumId; v: number } } | null;

/* Figures two to a row, straight on the page: the word, the number, what it
 * is counted in. */
function Cells({ cells, accent, onPick }: { cells: CellData[]; accent?: boolean; onPick?: (on: { id: NumId; v: number }) => void }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
      {cells.map((c) =>
        c ? (
          <Pressable key={c.k} accessibilityRole={c.on && onPick ? "button" : undefined} disabled={!c.on || !onPick} onPress={() => c.on && onPick?.(c.on)} style={({ pressed }) => ({ width: "50%", paddingVertical: 9, paddingRight: 10, opacity: pressed ? 0.6 : 1 })}>
            <Text style={[mono(10, false, C.gray), { marginBottom: 5 }]}>
              {c.k}
              {c.on && onPick ? <Text style={{ color: C.accent }}> ›</Text> : null}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.black, fontSize: 24, lineHeight: 27, color: accent ? C.accent : C.ink, fontVariant: ["tabular-nums"] }}>
              {c.v}
            </Text>
            {c.u ? <Text style={[mono(10, false, C.gray, 0.1), { marginTop: 4 }]}>{c.u}</Text> : null}
          </Pressable>
        ) : null,
      )}
    </View>
  );
}

/* ---- what every chart is made of ---------------------------------------- */

/* The name of a chart on the left, the quiet word on the right. */
function PanelHead({ title, unit, note }: { title: string; unit?: string; note?: string }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: 10, rowGap: 2, marginBottom: 6 }}>
      <Text style={mono(10, true, C.ink, 0.14)}>
        {title}
        {unit ? <Text style={{ fontFamily: F.mono, color: C.gray }}> {unit}</Text> : null}
      </Text>
      {note ? <Text style={mono(10, false, C.gray, 0.1)}>{note}</Text> : null}
    </View>
  );
}

/* A FINGER ACROSS A CHART. The read sits in a page that scrolls, so a
 * finger has to prove it is going across before it counts: more sideways
 * than down, and more than three points of it. Until then the page scrolls
 * as it always does, and nine stacked charts are not nine scroll traps.
 * Once it counts, the page is held still until the finger lifts. A tap
 * places the hairline too. In a browser a mouse cannot scroll by dragging,
 * so a press is taken at once.
 *
 * It answers in points from the left edge of the layer it is laid on; the
 * chart turns that into a stroke or a meter. */
function useDrag(onX: (px: number) => void) {
  const cb = useRef(onX);
  cb.current = onX;
  const base = useRef(0);
  const tap = useRef<{ x: number; px: number; py: number } | null>(null);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => Platform.OS === "web",
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 3 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: (e) => {
        tap.current = null;
        base.current = e.nativeEvent.locationX;
        cb.current(base.current);
      },
      /* Where it was taken plus how far it has gone: the travel is measured
       * on the page, so it stays right when the finger leaves the chart. */
      onPanResponderMove: (_e, g) => cb.current(base.current + g.dx),
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;
  const touch =
    Platform.OS === "web"
      ? {}
      : {
          onTouchStart: (e: GestureResponderEvent) => {
            const n = e.nativeEvent;
            tap.current = { x: n.locationX, px: n.pageX, py: n.pageY };
          },
          onTouchEnd: (e: GestureResponderEvent) => {
            const s = tap.current;
            tap.current = null;
            const n = e.nativeEvent;
            if (s && Math.abs(n.pageX - s.px) < 8 && Math.abs(n.pageY - s.py) < 8) cb.current(s.x);
          },
        };
  return { ...pan.panHandlers, ...touch };
}

/* In a browser: an up-and-down swipe still scrolls the page, a sideways one
 * is ours, and a mouse drag selects nothing. */
const WEB_DRAG = (Platform.OS === "web" ? { touchAction: "pan-y", cursor: "crosshair", userSelect: "none" } : {}) as object;

/* The layer the finger lands on: clear, over the whole chart, so where it
 * landed is counted from the chart's own left edge on every kind of phone. */
function Hit({ drag, label }: { drag: ReturnType<typeof useDrag>; label: string }) {
  return <View accessibilityLabel={label} {...drag} style={[{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }, WEB_DRAG]} />;
}

/* The line a chart prints its reading on, over the plot: the one thing a
 * thumb is certain to cover is whatever is under it, so the numbers go
 * where the finger is not. Two lines high always, so nothing jumps. */
function Reading({ text, hint }: { text: string | null; hint: string }) {
  return <Text style={[mono(10, text !== null, text !== null ? C.ink : C.gray, 0.08), { lineHeight: 15, minHeight: 30, marginBottom: 2, fontVariant: ["tabular-nums"] }]}>{text ?? hint}</Text>;
}

/* ---- tables ------------------------------------------------------------- */

type Col = { label: string; width: number; black?: boolean };

/* A table in the board's manner: grey mono words over it, mono figures on
 * the warm tint, a dashed rule between rows. The first column takes what
 * room is left; when the columns want more than the page has, the table
 * scrolls sideways and nothing is squeezed. `on` is a row to mark. */
function Table({ cols, rows, w, on = -1, accent = -1, onRow }: { cols: Col[]; rows: string[][]; w: number; on?: number; accent?: number; onRow?: (k: number) => void }) {
  const need = cols.reduce((s, c) => s + c.width, 0) + 12;
  const cell = (c: Col, i: number) => ({ width: i === 0 ? undefined : c.width, flex: i === 0 ? 1 : undefined, textAlign: i === 0 ? ("left" as const) : ("right" as const) });
  const body = (
    <View style={{ width: Math.max(w, need) }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 6, paddingVertical: 8, backgroundColor: C.tint, borderBottomWidth: 1, borderColor: C.ink }}>
        {cols.map((c, i) => (
          <Text key={c.label} style={[mono(9, false, C.gray, 0.06), cell(c, i)]}>
            {c.label}
          </Text>
        ))}
      </View>
      {rows.map((r, k) => (
        <Pressable key={k} accessibilityRole={onRow ? "button" : undefined} accessibilityState={onRow ? { selected: k === on } : undefined} disabled={!onRow} onPress={() => onRow?.(k)} style={{ backgroundColor: k === on ? C.pale : C.tint, borderLeftWidth: onRow ? 3 : 0, borderLeftColor: k === on ? C.accent : "transparent" }}>
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 6, paddingVertical: onRow ? 12 : 9 }}>
            {r.map((v, i) => (
              <Text key={i} numberOfLines={1} style={[{ fontFamily: cols[i].black ? F.black : F.mono, fontSize: cols[i].black ? 13 : 11.5, color: i === 0 ? C.gray : cols[i].black && k === accent ? C.accent : C.ink, fontVariant: ["tabular-nums"] }, cell(cols[i], i)]}>
                {v}
              </Text>
            ))}
          </View>
          <Dash />
        </Pressable>
      ))}
    </View>
  );
  return need > w ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} {...sideways}>
      {body}
    </ScrollView>
  ) : (
    body
  );
}


/* The splits. A column the monitor sent nothing for (a derived split has no
 * rate, watts or drag) is left off, so the table does not carry three
 * columns of nothing. The fastest split's figure is in the blue. */
function SplitsTable({ splits, fastest, w, on, onPick }: { splits: AnalysisSplit[]; fastest: AnalysisSplit | null; w: number; on: number; onPick: (k: number) => void }) {
  const extra = [
    { label: "Rate", width: 40, pick: (s: AnalysisSplit) => s.spm },
    { label: "Watts", width: 46, pick: (s: AnalysisSplit) => s.watts },
    { label: "Drag", width: 40, pick: (s: AnalysisSplit) => s.drag },
  ].filter((c) => splits.some((s) => num(c.pick(s))));
  return (
    <Table
      w={w}
      on={on}
      onRow={onPick}
      accent={fastest ? splits.indexOf(fastest) : -1}
      cols={[{ label: "Split", width: 104 }, { label: "Meters", width: 50 }, { label: "Time", width: 60 }, { label: "Per 500 m", width: 60, black: true }, ...extra]}
      rows={splits.map((s) => [`${s.n} · to ${fmtInt(s.endMeters)} m`, fmtInt(s.meters), fmtTenthsClock(Math.round(s.seconds * 10)), split(s.paceTenths), ...extra.map((c) => (num(c.pick(s)) ? fmtInt(c.pick(s) as number) : "--"))])}
    />
  );
}

/* ---- THE PICTURES, EACH IN ITS OWN BOX ---------------------------------- */

/* THE PACE ALONG THE PIECE, as one line (owner, 2026-11-21: "instead of
 * showing split pace in that bar chart with one bar per 500 ... let's show
 * it as a moving average line chart for the whole 5,000 meters"). Faster
 * is up. The dashed rule is the average of the piece. Taller since
 * 2026-11-30 (owner: "we can make this line chart a little bigger, like a
 * little taller"): 236, it was 190. */
function PaceAlong({ pts, avgS, w }: { pts: XY[]; avgS: number; w: number }) {
  const H = 236;
  const pw = w - PAD.l - PAD.r;
  const ph = H - PAD.t - PAD.b;
  if (pw < 40 || pts.length < 3) return null;
  const x0 = pts[0].x;
  const x1 = Math.max(pts[pts.length - 1].x, x0 + 1);
  const ys = pts.map((p) => p.y);
  let lo = Math.min(...ys, avgS);
  let hi = Math.max(...ys, avgS);
  const air = Math.max(1, (hi - lo) * 0.18);
  lo -= air;
  hi += air;
  const sx = (x: number) => PAD.l + ((x - x0) / (x1 - x0)) * pw;
  /* Faster is up: the smaller split is nearer the top. */
  const sy = (v: number) => PAD.t + ((v - lo) / (hi - lo)) * ph;
  return (
    <Svg width={w} height={H}>
      {(() => {
        /* Whole seconds on the axis, unless the ticks are closer than a second apart. */
        const ys = ticks(lo, hi, 4);
        const fine = ys.length > 1 && Math.abs(ys[1] - ys[0]) < 1;
        return <Axes W={w} H={H} pad={PAD} ys={ys} sy={sy} fmt={fine ? paceFmt : wholePace} />;
      })()}
      <Line x1={PAD.l} x2={w - PAD.r} y1={sy(avgS)} y2={sy(avgS)} stroke={C.gray} strokeWidth={1.2} strokeDasharray="5 4" />
      <Lab x={w - PAD.r} y={sy(avgS) - 4} anchor="end" size={8} color={C.soft}>{`AVERAGE ${wholePace(avgS)}`}</Lab>
      <Path d={pathOf(pts, sx, sy)} stroke={C.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {ticks(x0, x1, 3).map((v) => (
        <Lab key={v} x={sx(v)} y={H - PAD.b + 12} anchor="middle">
          {fmtInt(v)}
        </Lab>
      ))}
      <Lab x={PAD.l} y={PAD.t - 5} size={8}>
        SPLIT PER 500 M · FASTER IS UP
      </Lab>
      <Lab x={w - PAD.r} y={H - 2} anchor="end" size={8}>
        METERS
      </Lab>
    </Svg>
  );
}

/* RATE AND LENGTH. Two things on one picture because they are one thing:
 * rate solid on the left axis, meters a stroke dashed on the right, each a
 * moving average. A piece that holds its speed by shortening and rating up
 * shows here as the lines moving away from each other. */
function RateLength({ rate, len, w }: { rate: XY[]; len: XY[]; w: number }) {
  const H = 190;
  const pad: Pad = { l: 30, r: 30, t: 16, b: 28 };
  const pw = w - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const all = [...rate, ...len];
  if (pw < 40 || all.length < 2) return null;
  const x0 = Math.min(...all.map((p) => p.x));
  const x1 = Math.max(...all.map((p) => p.x), x0 + 1);
  const sx = (x: number) => pad.l + ((x - x0) / (x1 - x0)) * pw;
  const band = (vals: number[]) => {
    if (!vals.length) return { lo: 0, hi: 1 };
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    if (hi === lo) {
      lo -= 1;
      hi += 1;
    }
    const air = (hi - lo) * 0.2;
    return { lo: lo - air, hi: hi + air };
  };
  const rb = band(rate.map((p) => p.y));
  const lb = band(len.map((p) => p.y));
  const syR = (v: number) => pad.t + (1 - (v - rb.lo) / (rb.hi - rb.lo)) * ph;
  const syL = (v: number) => pad.t + (1 - (v - lb.lo) / (lb.hi - lb.lo)) * ph;
  return (
    <Svg width={w} height={H}>
      <Axes W={w} H={H} pad={pad} ys={rate.length > 1 ? ticks(rb.lo, rb.hi, 4) : []} sy={syR} fmt={oneDp} />
      {len.length > 1
        ? ticks(lb.lo, lb.hi, 4).map((v) => (
            <Lab key={v} x={w - pad.r + 4} y={syL(v) + 3}>
              {v.toFixed(1)}
            </Lab>
          ))
        : null}
      {len.length > 1 ? <Path d={pathOf(len, sx, syL)} stroke={C.gray} strokeWidth={1.6} strokeDasharray="5 4" fill="none" strokeLinejoin="round" /> : null}
      {rate.length > 1 ? <Path d={pathOf(rate, sx, syR)} stroke={C.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
      {ticks(x0, x1, 3).map((v) => (
        <Lab key={v} x={sx(v)} y={H - pad.b + 12} anchor="middle">
          {whole(v)}
        </Lab>
      ))}
      {rate.length > 1 ? (
        <Lab x={pad.l} y={pad.t - 5} size={8}>
          STROKES A MINUTE
        </Lab>
      ) : null}
      {len.length > 1 ? (
        <Lab x={w - pad.r} y={pad.t - 5} anchor="end" size={8}>
          METERS A STROKE
        </Lab>
      ) : null}
      <Lab x={w - pad.r} y={H - 2} anchor="end" size={8}>
        STROKE
      </Lab>
    </Svg>
  );
}

/* THE FORCE CURVE: the average stroke of the piece, filled, with the peak
 * marked. Where the peak sits along the drive is the number that moves when
 * the legs come in earlier. The dashed curve behind it, when there is one,
 * is the best piece already recorded at this distance, on the same axis
 * because both are stretched onto their own drive. */
function ForceCurve({ force, compare, w }: { force: AnalysisForce; compare: { title: string; force: AnalysisForce } | null; w: number }) {
  const H = 190;
  const pw = w - PAD.l - PAD.r;
  const ph = H - PAD.t - PAD.b;
  const n = force.points.length;
  if (pw < 40 || n < 2 || !num(force.peakLbf)) return null;
  const hi = Math.max(force.peakLbf, compare?.force.peakLbf ?? 0, 1) * 1.12;
  const sy = (v: number) => PAD.t + (1 - Math.max(0, v) / hi) * ph;
  const line = (pts: number[]) => pts.map((v, i) => `${i ? "L" : "M"}${(PAD.l + (i / (pts.length - 1)) * pw).toFixed(1)} ${sy(v).toFixed(1)}`).join(" ");
  const mine = line(force.points);
  const px = PAD.l + (force.peakIndex / (n - 1)) * pw;
  const right = px > w * 0.55;
  return (
    <Svg width={w} height={H}>
      <Axes W={w} H={H} pad={PAD} ys={ticks(0, hi, 4)} sy={sy} fmt={whole} />
      {compare && compare.force.points.length >= 2 ? <Path d={line(compare.force.points)} stroke={C.gray} strokeWidth={1.4} strokeDasharray="5 4" fill="none" strokeLinejoin="round" /> : null}
      <Path d={`${mine} L${(PAD.l + pw).toFixed(1)} ${sy(0).toFixed(1)} L${PAD.l.toFixed(1)} ${sy(0).toFixed(1)} Z`} fill={C.accent} opacity={0.14} />
      <Path d={mine} stroke={C.accent} strokeWidth={1.8} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={px} cy={sy(force.peakLbf)} r={3.4} fill={C.accent} />
      <Lab x={px + (right ? -7 : 7)} y={sy(force.peakLbf) - 6} anchor={right ? "end" : "start"} color={C.ink}>{`PEAK ${force.peakLbf.toFixed(0)} LBF`}</Lab>
      {[0, 25, 50, 75, 100].map((p) => (
        <Lab key={p} x={PAD.l + (p / 100) * pw} y={H - PAD.b + 12} anchor={p === 100 ? "end" : "middle"}>
          {String(p)}
        </Lab>
      ))}
      <Lab x={PAD.l} y={PAD.t - 5} size={8}>
        POUNDS OF FORCE
      </Lab>
      <Lab x={w - PAD.r} y={H - 2} anchor="end" size={8}>
        PERCENT OF THE DRIVE
      </Lab>
    </Svg>
  );
}

/* THE FORCE CURVE IS TWO CARDS, SIDE BY SIDE (owner, 2026-11-21: "if I
 * swipe the card of force curve ... it would show us the averages across
 * everyone ... it says that the peak comes late at 52% of the drive. What
 * should it be at? Like how far away am I?"). The first is the rower's own
 * average stroke; a swipe to the left brings the second, the same stroke
 * laid over the average stroke of everybody's recordings. The two are the
 * same height, whichever has more to say. With no field to show (it has
 * not come, or nobody has recorded), there is the one card and no swipe. */
function ForceCards({ a, field, w, cw, foot }: { a: ErgAnalysis; field: FieldForce | null; w: number; cw: number; foot?: ReactNode }) {
  const f = a.force;
  if (!f) return null;
  const two = !!field && field.points.length >= 2 && num(f.peakLbf) && f.peakLbf > 0;
  return (
    <Flip
      w={w}
      name="force curve"
      own={(fill) => (
        <Box fill={fill} title="Force curve" note={`${fmtInt(f.curves)} strokes averaged`} say={forceWords(f, a.compare)} foot={two ? undefined : foot}>
          <ForceCurve force={f} compare={a.compare} w={cw} />
        </Box>
      )}
      other={
        two && field ? (
          <Box fill title="Against everyone" note={`${fmtInt(field.rows)} ${field.rows === 1 ? "row" : "rows"} · ${fmtInt(field.rowers)} ${field.rowers === 1 ? "rower" : "rowers"}`} say={fieldWords(f, field)} foot={foot}>
            <ForceField mine={f} field={field} w={cw} />
          </Box>
        ) : null
      }
    />
  );
}

/* THE SHAPE OF THE ROWER'S STROKE OVER THE FIELD'S. Each is scaled to its
 * own peak, so this is where along the drive the push comes, not how hard
 * it is: a light rower and a strong one with the same timing draw the same
 * line. The field's is the grey hill; the rower's is the blue line; a rule
 * drops from each peak to the foot, which is the distance between them. */
function ForceField({ mine, field, w }: { mine: AnalysisForce; field: FieldForce; w: number }) {
  const H = 190;
  const pw = w - PAD.l - PAD.r;
  const ph = H - PAD.t - PAD.b;
  if (pw < 40 || mine.points.length < 2) return null;
  const sy = (v: number) => PAD.t + (1 - Math.max(0, v) / 1.12) * ph;
  const line = (pts: number[], top: number) => pts.map((v, i) => `${i ? "L" : "M"}${(PAD.l + (i / (pts.length - 1)) * pw).toFixed(1)} ${sy(v / top).toFixed(1)}`).join(" ");
  const all = line(field.points, Math.max(...field.points) || 1);
  const me = line(mine.points, mine.peakLbf || 1);
  const mx = PAD.l + (mine.peakPct / 100) * pw;
  const fx = PAD.l + (field.peakPct / 100) * pw;
  const base = H - PAD.b;
  /* The two names sit away from each other: the earlier peak's to its
   * left, the later one's to its right. */
  const meLater = mine.peakPct >= field.peakPct;
  return (
    <>
      <Svg width={w} height={H}>
        <Axes W={w} H={H} pad={PAD} ys={[0, 0.25, 0.5, 0.75, 1]} sy={sy} fmt={(v) => String(Math.round(v * 100))} />
        <Path d={`${all} L${(PAD.l + pw).toFixed(1)} ${sy(0).toFixed(1)} L${PAD.l.toFixed(1)} ${sy(0).toFixed(1)} Z`} fill={C.ink} opacity={0.09} />
        <Path d={all} stroke={C.gray} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
        <Line x1={fx} x2={fx} y1={sy(1)} y2={base} stroke={C.gray} strokeWidth={1.2} strokeDasharray="3 3" />
        <Line x1={mx} x2={mx} y1={sy(1)} y2={base} stroke={C.accent} strokeWidth={1.2} strokeDasharray="3 3" />
        <Path d={me} stroke={C.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={fx} cy={sy(1)} r={3} fill={C.gray} />
        <Circle cx={mx} cy={sy(1)} r={3.4} fill={C.accent} />
        <Lab x={mx + (meLater ? 6 : -6)} y={sy(1) - 5} anchor={meLater ? "start" : "end"} color={C.accent} bold>{`YOU ${mine.peakPct.toFixed(0)}%`}</Lab>
        <Lab x={fx + (meLater ? -6 : 6)} y={sy(1) - 5} anchor={meLater ? "end" : "start"} color={C.soft}>{`EVERYONE ${field.peakPct}%`}</Lab>
        {[0, 25, 50, 75, 100].map((p) => (
          <Lab key={p} x={PAD.l + (p / 100) * pw} y={H - PAD.b + 12} anchor={p === 100 ? "end" : "middle"}>
            {String(p)}
          </Lab>
        ))}
        <Lab x={w - PAD.r} y={H - 2} anchor="end" size={8}>
          PERCENT OF THE DRIVE
        </Lab>
      </Svg>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 2, marginTop: 4 }}>
        <Key color={C.accent} label="You" />
        <Key color={C.gray} label="Everyone" />
        <Text style={mono(9, false, C.gray, 0.1)}>Each as a percent of its own peak</Text>
      </View>
    </>
  );
}

/* How far the rower's peak is from the field's, and which way to move it. */
function fieldWords(f: AnalysisForce, field: FieldForce): string {
  const d = Math.round(f.peakPct - field.peakPct);
  const mine = f.peakPct.toFixed(0);
  const small = smallField(field);
  if (Math.abs(d) < 4) return `Your peak sits where everybody's does: ${mine}% of the drive against ${field.peakPct}%.${small}`;
  if (d > 0) return `Your peak comes at ${mine}% of the drive; the average stroke peaks at ${field.peakPct}%, ${d} points earlier. Loading the legs sooner off the catch moves yours forward.${small}`;
  return `Your peak comes at ${mine}% of the drive, ${-d} points earlier than the average stroke (${field.peakPct}%): a harder hit off the catch than most. Holding the pressure on through the back fills the rest of the curve.${small}`;
}

/* What the shape of the average stroke says. Two things can be read off it
 * without guessing: where the peak sits, and whether the push is one hump
 * or two. Nothing is said about legs, back and arms beyond what those two
 * carry. */
function forceWords(f: AnalysisForce, compare: { title: string; force: AnalysisForce } | null): string {
  const pts = f.points;
  const peak = f.peakLbf;
  /* A dip: a low between two highs, each at least a twelfth of the peak
   * above it, somewhere in the middle of the drive. */
  let dipAt = -1;
  for (let i = Math.round(pts.length * 0.15); i < Math.round(pts.length * 0.85); i++) {
    const before = Math.max(...pts.slice(0, i));
    const after = Math.max(...pts.slice(i + 1));
    if (before - pts[i] > peak / 12 && after - pts[i] > peak / 12 && (dipAt < 0 || pts[i] < pts[dipAt])) dipAt = i;
  }
  const at = f.peakPct.toFixed(0);
  const where =
    f.peakPct < 33
      ? `The peak comes early, at ${at}% of the drive: the legs hit hard off the catch. Holding that pressure on longer, through the back, is what fills the rest of the curve.`
      : f.peakPct <= 50
        ? `The peak sits at ${at}% of the drive, which is where a connected stroke puts it: legs first, and the back joining before the pressure falls.`
        : `The peak comes late, at ${at}% of the drive: the handle is still building as the legs finish. Loading the legs sooner off the catch moves it forward.`;
  const dip = dipAt >= 0 ? ` There is a dip at ${Math.round((dipAt / (pts.length - 1)) * 100)}%: the pressure dropped where the legs hand over to the back. One unbroken push takes it out.` : " It is one smooth hump, with no dip where the legs hand over to the back.";
  /* BETTER OR WORSE THAN THE DASHED ONE (owner, 2026-11-30: "it is
   * comparing my row against a old one, tell me if its better or worse? or
   * right direction/not"): read against the ideal (pm5/shape.ts). */
  const toward = compare ? verdictLine(pts, compare.force.points) : null;
  return `${where}${dip}${compare ? ` Dashed: ${compare.title}.${toward ? ` ${toward}` : ""}` : ""}`;
}

/* WORK PER STROKE: one dot a stroke, THE MOVING AVERAGE through them (owner,
 * 2026-11-21: "I really want to see like a moving average line drawn
 * through here"), the straight trend as a quiet dashed rule, and, when this
 * phone holds other recordings of the same distance, their moving average
 * laid behind in the blue ("the line that I want to see on this chart is
 * the average, moving average of the work per stroke" over "all my rows
 * that are 5Ks"). */
function WorkPerStroke({ pts: all, avg, trend, usual, w }: { pts: XY[]; avg: XY[]; trend: AnalysisTrend | null; usual: number[] | null; w: number }) {
  /* NO STRAY DOTS (owner, 2026-12-14, of one dot far above the rest: "There's an outlier on this chart
     that we should prob hide"): a stroke more than three quartile-spreads outside the middle half is
     not drawn and does not stretch the scale. The average and the words are unchanged. */
  const ys = all.map((p) => p.y).sort((a, b) => a - b);
  const q = (f: number) => ys[Math.min(ys.length - 1, Math.max(0, Math.round(f * (ys.length - 1))))] ?? 0;
  const spread = q(0.75) - q(0.25);
  const pts = ys.length >= 8 && spread > 0 ? all.filter((p) => p.y >= q(0.25) - 3 * spread && p.y <= q(0.75) + 3 * spread) : all;
  const H = 200;
  const pw = w - PAD.l - PAD.r;
  const ph = H - PAD.t - PAD.b;
  if (pw < 40 || pts.length < 3) return null;
  const x0 = pts[0].x;
  const x1 = Math.max(pts[pts.length - 1].x, x0 + 1);
  let lo = Math.min(...pts.map((p) => p.y), ...(usual ?? []));
  let hi = Math.max(...pts.map((p) => p.y), ...(usual ?? []));
  if (hi === lo) {
    lo -= 1;
    hi += 1;
  }
  const air = (hi - lo) * 0.14;
  lo -= air;
  hi += air;
  const sx = (x: number) => PAD.l + ((x - x0) / (x1 - x0)) * pw;
  const sy = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * ph;
  const dot = Math.max(1.1, Math.min(2.4, 200 / pts.length));
  const line = trend && num(trend.first) && num(trend.last) ? trend : null;
  return (
    <>
      <Svg width={w} height={H}>
        <Axes W={w} H={H} pad={PAD} ys={ticks(lo, hi, 4)} sy={sy} fmt={whole} />
        {/* Every dot in one path: a stroke of no length with a round cap. */}
        <Path d={pts.map((p) => `M${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}h0.01`).join("")} stroke={C.line} strokeWidth={dot * 2} strokeLinecap="round" fill="none" />
        {line ? <Path d={`M${sx(x0).toFixed(1)} ${sy(line.first).toFixed(1)} L${sx(x1).toFixed(1)} ${sy(line.last).toFixed(1)}`} stroke={C.gray} strokeWidth={1.2} strokeDasharray="6 4" fill="none" /> : null}
        {usual && usual.length > 1 ? <Path d={usual.map((v, i) => `${i ? "L" : "M"}${(PAD.l + (i / (usual.length - 1)) * pw).toFixed(1)} ${sy(v).toFixed(1)}`).join(" ")} stroke={C.accent} strokeWidth={1.6} strokeDasharray="2 4" strokeLinecap="round" fill="none" /> : null}
        {avg.length > 1 ? <Path d={pathOf(avg, sx, sy)} stroke={C.ink} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {ticks(x0, x1, 3).map((v) => (
          <Lab key={v} x={sx(v)} y={H - PAD.b + 12} anchor="middle">
            {whole(v)}
          </Lab>
        ))}
        <Lab x={PAD.l} y={PAD.t - 5} size={8}>
          JOULES A STROKE
        </Lab>
        <Lab x={w - PAD.r} y={H - 2} anchor="end" size={8}>
          STROKE
        </Lab>
      </Svg>
      {/* Each line beside its name, as it is drawn (owner, 2026-11-30, of
          one grey sentence that named the three: he could not read which
          line was which). The dotted blue is the rower's own other rows at
          this distance, not other rowers'. */}
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 4, marginTop: 6 }}>
        <Key color={C.ink} label="Your moving average" />
        {line ? <Key color={C.gray} label="Trend" dashed /> : null}
        {usual && usual.length > 1 ? <Key color={C.accent} label="Your other rows at this distance" dotted /> : null}
      </View>
    </>
  );
}

/* THE DRAG FACTOR ALONG THE ROW (erg/dragAlong.ts): the monitor's own figure, smoothed, by the
 * meter; the dashed rule is the row's average. A finger across it reads the drag at that meter. */
/* TIME IN EACH HEART RATE ZONE: the hardest first, one hue, heavier as the zone climbs (erg/heartAlong.ts). */
function Zones({ z, w, byAge }: { z: HeartZones; w: number; /* The ceiling is their age's, not a beat they have rowed. */ byAge: boolean }) {
  const top = Math.max(...z.zones.map((x) => x.seconds), 1);
  const lab = { fontFamily: F.mono, fontSize: 10, letterSpacing: 1.2, color: C.gray } as const;
  return (
    <View style={{ width: w, marginTop: 14 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
        <Text style={lab}>TIME IN ZONE</Text>
        <Text style={lab}>{`MAX ${z.max} · ${byAge ? "BY AGE" : "YOUR HIGHEST"}`}</Text>
      </View>
      {[...z.zones].reverse().map((x, i, all) => {
        const next = i > 0 ? all[i - 1].from - 1 : null;
        return (
          <View key={x.n} accessible accessibilityLabel={`Zone ${x.n}, ${clockOf(x.seconds, false)}`} style={{ flexDirection: "row", alignItems: "center", height: 26 }}>
            <Text style={{ width: 20, fontFamily: F.black, fontSize: 14, color: C.ink }}>{x.n}</Text>
            <Text style={[lab, { width: 76 }]}>{next === null ? `${x.from}+` : x.n === 1 ? `UNDER ${next + 1}` : `${x.from}–${next}`}</Text>
            <View style={{ flex: 1, height: 12, borderRadius: 3, backgroundColor: C.line, overflow: "hidden" }}>
              <View style={{ width: `${(x.seconds / top) * 100}%`, height: 12, borderRadius: 3, backgroundColor: C.accent, opacity: 0.28 + 0.18 * (x.n - 1) }} />
            </View>
            <Text style={{ width: 62, textAlign: "right", fontFamily: F.bold, fontSize: 14, color: x.seconds >= 1 ? C.ink : C.gray, fontVariant: ["tabular-nums"] }}>{x.seconds >= 1 ? clockOf(x.seconds, false) : "–"}</Text>
          </View>
        );
      })}
    </View>
  );
}

function Along({ pts, avg, w, head, unit, name }: { pts: XY[]; avg: number | null; w: number; head: string; unit: string; name: string }) {
  const [at, setAt] = useState<number | null>(null);
  const H = 190;
  const pw = w - PAD.l - PAD.r;
  const ph = H - PAD.t - PAD.b;
  const x0 = pts.length ? pts[0].x : 0;
  const x1 = pts.length ? Math.max(pts[pts.length - 1].x, x0 + 1) : 1;
  const drag = useDrag((px) => setAt(x0 + Math.max(0, Math.min(1, (px - PAD.l) / Math.max(1, pw))) * (x1 - x0)));
  if (pw < 40 || pts.length < 3) return null;
  const ys = pts.map((p) => p.y);
  let lo = Math.min(...ys, ...(avg !== null ? [avg] : []));
  let hi = Math.max(...ys, ...(avg !== null ? [avg] : []));
  /* Never less than ten tall: a three-point move is not drawn as a cliff. */
  if (hi - lo < 10) {
    const mid = (hi + lo) / 2;
    lo = mid - 5;
    hi = mid + 5;
  }
  const air = (hi - lo) * 0.14;
  lo -= air;
  hi += air;
  const sx = (x: number) => PAD.l + ((x - x0) / (x1 - x0)) * pw;
  const sy = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * ph;
  const held = at !== null ? nearestByX(pts, at) : null;
  return (
    <View>
      <Svg width={w} height={H}>
        <Axes W={w} H={H} pad={PAD} ys={ticks(lo, hi, 4)} sy={sy} fmt={whole} />
        {avg !== null ? <Line x1={PAD.l} x2={w - PAD.r} y1={sy(avg)} y2={sy(avg)} stroke={C.gray} strokeWidth={1.2} strokeDasharray="5 4" /> : null}
        {avg !== null && !held ? <Lab x={w - PAD.r} y={sy(avg) - 4} anchor="end" size={8} color={C.soft}>{`AVERAGE ${Math.round(avg)}`}</Lab> : null}
        <Path d={pathOf(pts, sx, sy)} stroke={C.ink} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        {held ? (
          <>
            <Line x1={sx(held.x)} x2={sx(held.x)} y1={PAD.t} y2={H - PAD.b} stroke={C.gray} strokeWidth={1} />
            <Circle cx={sx(held.x)} cy={sy(held.y)} r={4} fill={C.accent} />
          </>
        ) : null}
        {ticks(x0, x1, 3).map((v) => (
          <Lab key={v} x={sx(v)} y={H - PAD.b + 12} anchor={sx(v) > w - PAD.r - 12 ? "end" : "middle"}>
            {fmtInt(v)}
          </Lab>
        ))}
        <Lab x={PAD.l} y={PAD.t - 5} size={8} color={held ? C.ink : undefined} bold={!!held}>
          {held ? `${fmtInt(Math.round(held.x))} M · ${unit} ${Math.round(held.y)}` : head}
        </Lab>
        <Lab x={w - PAD.r} y={H - 2} anchor="end" size={8}>
          METERS
        </Lab>
      </Svg>
      <Hit drag={drag} label={`${name} along the row. Drag across the chart to read it.`} />
    </View>
  );
}

/* The three thirds of the moving average, said. */
function workWords(avg: XY[], usual: number[] | null): string | null {
  if (avg.length < 9) return null;
  const third = Math.floor(avg.length / 3);
  const a = meanOf(avg.slice(0, third).map((p) => p.y));
  const b = meanOf(avg.slice(third, 2 * third).map((p) => p.y));
  const c = meanOf(avg.slice(2 * third).map((p) => p.y));
  const all = meanOf(avg.map((p) => p.y));
  const pct = (x: number, y: number) => Math.round((Math.abs(x - y) / y) * 100);
  const f = (v: number) => v.toFixed(0);
  const flat = Math.max(a, b, c) - Math.min(a, b, c) < all * 0.03;
  let said: string;
  if (flat) said = `Every third of the piece took the same push, about ${f(all)} joules a stroke: nothing built and nothing faded.`;
  else if (b > a && b > c) said = `It built through the first third (${f(a)} to ${f(b)} joules) and then gave ${pct(c, b)}% of it back by the end (${f(c)}). The middle was the strongest part of the row.`;
  else if (c < a) said = `Each stroke did less as the piece went on: ${f(a)} joules in the first third, ${f(c)} in the last, ${pct(c, a)}% down. If the split held, the rate rose to cover it.`;
  else said = `Each stroke did more as the piece went on: ${f(a)} joules in the first third, ${f(c)} in the last. There was more there at the start.`;
  if (usual && usual.length) {
    const u = meanOf(usual);
    /* SAID PLAINLY (owner, 2026-11-30, of "it ran 8% lower": "What does
     * that mean? ... Is that good? Is that bad?"): what a lighter or a
     * heavier stroke is, and that lighter is not worse. */
    if (u > 0 && Math.abs(all - u) / u >= 0.02) said += all > u ? ` Your strokes were ${pct(all, u)}% heavier than in your other rows at this distance: more speed from each one.` : ` Your strokes were ${pct(all, u)}% lighter than in your other rows at this distance. Not worse: a higher rate carried the split.`;
  }
  return said;
}

/* ---- HOW STEADY --------------------------------------------------------- */

const steadyWord = (n: number) => (n >= 92 ? "Metronome" : n >= 85 ? "Steady" : n >= 75 ? "Mostly steady" : n >= 60 ? "Wandering" : "All over the place");

/* WHERE EVERY STROKE'S SPLIT FELL: columns of how many strokes were rowed
 * at each split, the average marked, and the band one deviation either
 * side of it shaded. A tall, narrow stack is a steady piece. Faster is at
 * the left. */
function PaceSpread({ c, w }: { c: Craft; w: number }) {
  const H = 150;
  const pad: Pad = { l: 8, r: 8, t: 14, b: 26 };
  const pw = w - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  if (pw < 40 || c.paces.length < 10) return null;
  const span = Math.max(c.paceSd * 3.2, 2);
  const lo = c.paceMean - span;
  const hi = c.paceMean + span;
  const BINS = 25;
  const counts = Array.from({ length: BINS }, () => 0);
  for (const p of c.paces) counts[Math.max(0, Math.min(BINS - 1, Math.floor(((p - lo) / (hi - lo)) * BINS)))]++;
  const top = Math.max(1, ...counts);
  const sx = (v: number) => pad.l + ((v - lo) / (hi - lo)) * pw;
  const bw = pw / BINS;
  const base = H - pad.b;
  return (
    <Svg width={w} height={H}>
      <Rect x={sx(c.paceMean - c.paceSd)} y={pad.t} width={Math.max(0, sx(c.paceMean + c.paceSd) - sx(c.paceMean - c.paceSd))} height={ph} fill={C.accent} opacity={0.12} />
      {counts.map((n, i) => (n ? <Rect key={i} x={pad.l + i * bw + 1} y={base - (n / top) * ph} width={Math.max(1, bw - 2)} height={(n / top) * ph} fill={C.ink} /> : null))}
      <Line x1={sx(c.paceMean)} x2={sx(c.paceMean)} y1={pad.t - 4} y2={base} stroke={C.accent} strokeWidth={2} />
      <Line x1={pad.l} x2={w - pad.r} y1={base} y2={base} stroke={C.ink} strokeWidth={1.5} />
      {[lo + span * 0.2, c.paceMean, hi - span * 0.2].map((v, i) => (
        <Lab key={i} x={sx(v)} y={base + 12} anchor="middle" bold={i === 1} color={i === 1 ? C.accent : undefined}>
          {paceFmt(v)}
        </Lab>
      ))}
      <Lab x={pad.l} y={H - 2} size={8}>
        ← FASTER
      </Lab>
      <Lab x={w - pad.r} y={H - 2} anchor="end" size={8}>
        SLOWER →
      </Lab>
    </Svg>
  );
}

/* One score: its name, the figure out of a hundred, and its bar. */
function Score({ k, v, word }: { k: string; v: number; word: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={mono(10, false, C.gray)}>{k}</Text>
      <Text style={{ fontFamily: F.black, fontSize: 44, lineHeight: 48, color: C.accent, fontVariant: ["tabular-nums"], marginTop: 2 }}>
        {v}
        <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.gray }}> /100</Text>
      </Text>
      <View style={{ height: 6, backgroundColor: C.pale, marginTop: 4 }}>
        <View style={{ height: 6, width: `${v}%`, backgroundColor: C.accent }} />
      </View>
      <Text style={[mono(10, true, C.ink, 0.1), { marginTop: 6 }]}>{word}</Text>
    </View>
  );
}
