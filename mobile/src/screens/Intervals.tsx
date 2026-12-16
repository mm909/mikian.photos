import { Text, View } from "react-native";
import type { IntervalNow } from "../erg/model";
import { fmtSplit } from "../pm5/analysis";
import { fmtTenthsClock, restOf, workOf, type TelemetryInterval } from "../pm5/session";
import { Eye, mono } from "../site";
import { C, F, fmtClock, fmtInt } from "../theme";

/* AN INTERVAL WORKOUT AS A LINE (owner, 2026-12-16: "I see 'interval 3 · rest', mockup '3 of 8
 * work'. We can show like a timeline, a horizontal timeline of the interval ... label it with
 * colours, work, rest ... show how close they are"; and of the row's page: "Is there a nicer
 * looking way we can present this interval?").
 *
 * One strip, the whole workout left to right: each work a tall block in the accent, each rest a low
 * block in grey, as long as they last. What is done is solid, what is to come faint; the one being
 * rowed fills as it goes and stands taller than the rest. The work and rest differ in height as
 * well as colour, so the dark look (accent white, no blue) still tells them apart.
 *
 *   IntervalBar     the live monitor's (RowScreen Main): WORK 3 / 8 and the time (or meters) left
 *                   in this one, big, the strip under it, the key under that. Read from the seat.
 *   IntervalsCard   the row's page (Review.tsx): the work, the rest and the total; the strip; then a
 *                   line an interval, its work as a bar as long as it was fast, its pace, and the
 *                   rest after it with any meters pulled in it. */

export type Seg = { kind: "work" | "rest"; n: number; weight: number; fill: number; now: boolean };

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/* The blocks of a workout under way. A block's length is its time: a work set in meters is timed at
   the pace so far. A workout of no set count has the intervals so far and an open end. */
export function segmentsOf(iv: IntervalNow, paceS: number): { segs: Seg[]; open: boolean } {
  const secPerM = (paceS > 0 && paceS < 600 ? paceS : 120) / 500;
  const workW = iv.plan.work !== null ? (iv.plan.unit === "time" ? iv.plan.work : iv.plan.work * secPerM) : mean(iv.past.map((p) => p.workS)) || 30;
  const restW = iv.plan.rest !== null ? iv.plan.rest : iv.past.length ? mean(iv.past.map((p) => p.restS)) : workW;
  const count = iv.of ?? iv.index;
  const workFrac = iv.plan.work !== null && iv.plan.work > 0 ? (iv.plan.unit === "time" ? iv.workS / iv.plan.work : iv.workM / iv.plan.work) : 0;
  const restFrac = iv.plan.rest ? iv.restS / iv.plan.rest : iv.restLeft !== undefined && iv.restS + iv.restLeft > 0 ? iv.restS / (iv.restS + iv.restLeft) : 0;
  const segs: Seg[] = [];
  for (let n = 1; n <= count; n++) {
    const before = n < iv.index || !!iv.over;
    const here = n === iv.index && !iv.over;
    segs.push({ kind: "work", n, weight: workW, fill: before ? 1 : here ? (iv.phase === "rest" ? 1 : clamp01(workFrac)) : 0, now: here && iv.phase === "work" });
    if (restW > 0) segs.push({ kind: "rest", n, weight: restW, fill: before ? 1 : here && iv.phase === "rest" ? clamp01(restFrac) : 0, now: here && iv.phase === "rest" });
  }
  return { segs, open: iv.of === null };
}

/* What is left of the interval being rowed, as the rower wants it: a time counted down, or the
   meters to go of a work set in meters; the time gone where neither is known. */
function leftOf(iv: IntervalNow): string {
  const up = (s: number) => fmtClock(Math.ceil(Math.max(0, s) - 1e-6), false);
  if (iv.over) return "0:00";
  if (iv.phase === "rest") {
    if (iv.restLeft !== undefined) return up(iv.restLeft);
    if (iv.plan.rest !== null) return up(iv.plan.rest - iv.restS);
    return fmtClock(iv.restS, false);
  }
  if (iv.plan.work === null) return fmtClock(iv.workS, false);
  if (iv.plan.unit === "distance") return `${fmtInt(Math.max(0, Math.ceil(iv.plan.work - iv.workM)))} m`;
  return up(iv.plan.work - iv.workS);
}

/* THE STRIP. `h` is a work block's height; a rest's is half of it; the block being rowed stands a
   third taller. */
export function Strip({ segs, open, h, gap, faint = 0.22 }: { segs: Seg[]; open?: boolean; h: number; gap: number; faint?: number }) {
  const tall = Math.round(h * 1.34);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap, height: tall }} accessible={false}>
      {segs.map((s, i) => {
        const color = s.kind === "work" ? C.accent : C.gray;
        const height = (s.kind === "work" ? h : Math.round(h * 0.5)) * (s.now ? 1.34 : 1);
        return (
          <View key={i} style={{ flex: s.weight, height, borderRadius: 2, overflow: "hidden" }}>
            <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: color, opacity: faint }} />
            <View style={{ width: `${Math.round(s.fill * 1000) / 10}%`, height: "100%", backgroundColor: color }} />
          </View>
        );
      })}
      {open ? (
        <View style={{ flex: (segs[0]?.weight ?? 30) * 1.5, height: Math.round(h * 0.5), flexDirection: "row", gap: Math.max(2, gap) }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ flex: 1, backgroundColor: C.gray, opacity: 0.18 - i * 0.05, borderRadius: 2 }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/* The key: what the two colours mean. */
function Key({ k, size }: { k: number; size: number }) {
  const dot = (color: string, short: boolean) => <View style={{ width: 14 * k, height: (short ? 6 : 12) * k, borderRadius: 2, backgroundColor: color }} />;
  const word = (s: string) => <Text style={{ fontFamily: F.monoBold, fontSize: size * k, letterSpacing: 1.6, color: C.gray }}>{s}</Text>;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7 * k }}>
      {dot(C.accent, false)}
      {word("WORK")}
      <View style={{ width: 10 * k }} />
      {dot(C.gray, true)}
      {word("REST")}
    </View>
  );
}

/* THE LIVE MONITOR'S: over the pace, read from three to six feet (owner's rule for monitor
   screens). Upright the words are big and the strip is a thumb high; on its side it is one line
   lower down the scale, so the figures under it keep their room. */
export function IntervalBar({ iv, paceS, k = 1, wide }: { iv: IntervalNow; paceS: number; k?: number; wide: boolean }) {
  const { segs, open } = segmentsOf(iv, paceS);
  const rest = iv.phase === "rest";
  const word = rest ? "REST" : "WORK";
  const of = iv.of ? ` ${iv.index}/${iv.of}` : ` ${iv.index}`;
  const big = (wide ? 30 : 40) * k;
  const lab = (wide ? 24 : 30) * k;
  return (
    <View accessibilityLabel={`${rest ? "Rest after interval" : "Interval"} ${iv.index}${iv.of ? ` of ${iv.of}` : ""}, ${leftOf(iv)} ${iv.phase === "work" && iv.plan.work === null ? "gone" : "left"}`} style={{ marginBottom: (wide ? 6 : 18) * k }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginBottom: (wide ? 4 : 8) * k }}>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: lab, lineHeight: Math.round(lab * 1.12), color: rest ? C.gray : C.accent, letterSpacing: 0.5, fontVariant: ["tabular-nums"] }}>
          {word}
          <Text style={{ color: C.ink }}>{of}</Text>
          {rest && iv.restM >= 1 ? <Text style={{ fontFamily: F.monoBold, fontSize: 15 * k, color: C.gray }}>{`  +${fmtInt(Math.floor(iv.restM))} m`}</Text> : null}
        </Text>
        <Text numberOfLines={1} style={{ fontFamily: F.black, fontSize: big, lineHeight: Math.round(big * 1.08), color: C.ink, fontVariant: ["tabular-nums"], letterSpacing: -1 }}>
          {leftOf(iv)}
        </Text>
      </View>
      <Strip segs={segs} open={open} h={Math.round((wide ? 16 : 24) * k)} gap={Math.max(2, Math.round((segs.length > 24 ? 2 : 4) * k))} />
      {wide ? null : (
        <View style={{ marginTop: 8 * k }}>
          <Key k={k} size={11} />
        </View>
      )}
    </View>
  );
}

/* ---- THE ROW'S PAGE ------------------------------------------------------------------------- */

const cl = (h: number) => fmtTenthsClock(Math.round(h / 10));
const whole = (h: number) => fmtClock(Math.round(h / 100), false);

/* A done workout's strip: every block solid, each as long as it took. */
function doneSegs(intervals: TelemetryInterval[]): Seg[] {
  const out: Seg[] = [];
  for (const v of intervals) {
    out.push({ kind: "work", n: v.n, weight: Math.max(1, v.workHundredths), fill: 1, now: false });
    if (v.restHundredths > 0) out.push({ kind: "rest", n: v.n, weight: v.restHundredths, fill: 1, now: false });
  }
  return out;
}

export function IntervalsCard({ intervals, w }: { intervals: TelemetryInterval[]; w: number }) {
  const work = workOf(intervals);
  const rest = restOf(intervals);
  const total = work.meters + rest.meters;
  const pace = work.meters > 0 ? Math.round((work.tenths / work.meters) * 500) : null;
  /* Speed of each work, for its bar: the slowest half the width, the fastest all of it. */
  const speeds = intervals.map((v) => (v.workHundredths > 0 ? v.workTenths / v.workHundredths : 0));
  const top = Math.max(...speeds);
  const low = Math.min(...speeds.filter((s) => s > 0), top);
  const fastest = speeds.indexOf(top);
  const barOf = (s: number) => (s <= 0 ? 0 : top > low ? 0.5 + 0.5 * ((s - low) / (top - low)) : 1);
  const numW = 30;
  const paceW = 74;
  const barW = Math.max(60, w - numW - paceW - 16);
  const figure = (label: string, big: string, small: string, color: string = C.ink) => (
    <View style={{ flex: label === "WORK" ? 1.35 : 1 }}>
      <Text style={mono(10, true, label === "WORK" ? C.accent : C.gray)}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: F.black, fontSize: 24, lineHeight: 30, color, fontVariant: ["tabular-nums"], marginTop: 2 }}>
        {big}
      </Text>
      <Text style={[mono(10, false, C.gray), { marginTop: 1 }]}>{small}</Text>
    </View>
  );
  return (
    <View>
      <Eye left={`Intervals · ${intervals.length}`} />
      <View style={{ flexDirection: "row", gap: 12 }}>
        {figure("WORK", `${fmtInt(work.meters)} m`, `${whole(work.tenths * 10)} · ${fmtSplit(pace)}`)}
        {figure("REST", whole(rest.tenths * 10), rest.meters > 0 ? `${fmtInt(rest.meters)} m` : " ")}
        {figure("TOTAL", `${fmtInt(total)} m`, " ")}
      </View>
      <View style={{ marginTop: 18 }}>
        <Strip segs={doneSegs(intervals)} h={18} gap={intervals.length > 24 ? 1 : 3} faint={1} />
        <View style={{ marginTop: 8 }}>
          <Key k={1} size={10} />
        </View>
      </View>
      <View style={{ marginTop: 18, borderTopWidth: 1, borderColor: C.line }}>
        {intervals.map((v, i) => {
          const fast = i === fastest && intervals.length > 1;
          return (
            <View key={v.n} style={{ borderBottomWidth: 1, borderColor: C.line, paddingVertical: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ width: numW, fontFamily: F.black, fontSize: 18, color: C.ink, fontVariant: ["tabular-nums"] }}>{v.n}</Text>
                <View style={{ width: barW, height: 14 }}>
                  <View style={{ width: Math.round(barW * barOf(speeds[i])), height: 14, borderRadius: 2, backgroundColor: C.accent, opacity: fast ? 1 : 0.72 }} />
                </View>
                <Text numberOfLines={1} style={{ width: paceW, textAlign: "right", fontFamily: F.black, fontSize: 18, color: fast ? C.accent : C.ink, fontVariant: ["tabular-nums"] }}>
                  {fmtSplit(v.paceTenths)}
                </Text>
              </View>
              <View style={{ flexDirection: "row", marginTop: 4, paddingLeft: numW + 8 }}>
                <Text style={[mono(10, false, C.soft), { flex: 1 }]}>
                  {fmtInt(Math.floor(v.workTenths / 10))} m · {cl(v.workHundredths)}
                  {fast ? "  · FASTEST" : ""}
                </Text>
                {v.restHundredths > 0 ? (
                  <Text style={mono(10, false, C.gray)}>
                    REST {whole(v.restHundredths)}
                    {v.restTenths >= 10 ? ` · ${fmtInt(Math.floor(v.restTenths / 10))} m` : ""}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

