/* THE THREE TELEMETRY FIGURES on the app's landing page (page.tsx), drawn
 * from ONE made-up row so the figures and the words beside them agree: a
 * 5,000 m piece with a quick start, a sag in the middle and a finish. The
 * page says SAMPLE ROW wherever a number from here is printed. Nothing is
 * read from the database. Colours are classes (appCss.ts) on the theme's
 * variables, so the figures follow the look and the palette and keep to
 * one hue. Server components. */

const W = 340;
const H = 190;
const L = 38;
const R = 10;
const T = 12;
const B = 30;
const x = (t: number): number => L + t * (W - L - R);
const y = (t: number): number => T + (1 - t) * (H - T - B);
const n1 = (v: number): string => v.toFixed(1);
const path = (pts: [number, number][]): string => pts.map(([a, b], i) => `${i ? "L" : "M"}${n1(a)} ${n1(b)}`).join(" ");

/* 117.4 -> "1:57" (a pace needs no unit, mobile/DESIGN.md). */
export function fmtSplit(s: number): string {
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}
/* 1172.4 -> "19:32" */
function fmtTime(s: number): string {
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

/* The sample row: the split, in seconds, at every 100 m. */
const METERS = 5000;
const STEP = 100;
const PACE: number[] = Array.from({ length: METERS / STEP + 1 }, (_, i) => {
  const t = i / (METERS / STEP);
  const start = -4.5 * Math.exp(-t / 0.04);
  const finish = -5.5 * Math.pow(Math.max(0, (t - 0.86) / 0.14), 1.5);
  const wander = 0.5 * Math.sin(i * 1.7) + 0.3 * Math.sin(i * 0.6 + 1);
  return 117.6 + 1.6 * Math.sin(Math.PI * t) + start + finish + wander;
});
/* Each 100 m takes a fifth of its split. */
const SECONDS = PACE.slice(1).reduce((sum, p, i) => sum + (p + PACE[i]) / 2 / 5, 0);
const AVG = SECONDS / (METERS / 500);
/* The five-hundreds, to name the fastest and the slowest. */
const FIVES = Array.from({ length: METERS / 500 }, (_, k) => {
  const seg = PACE.slice(k * 5, k * 5 + 6);
  return seg.reduce((a, b) => a + b, 0) / seg.length;
});
const fastest = FIVES.indexOf(Math.min(...FIVES));
const slowest = FIVES.indexOf(Math.max(...FIVES));
const span = (k: number): string => `${(k * 500).toLocaleString("en-US")} TO ${((k + 1) * 500).toLocaleString("en-US")}`;

/* Where the two strokes peak, as a share of the drive: a stroke shaped
 * t^a (1-t)^b peaks at a / (a + b). */
const YOU = { a: 1.4, b: 2.3 };
const ALL = { a: 1.8, b: 1.9 };
const peakAt = (s: { a: number; b: number }): number => s.a / (s.a + s.b);
const stroke = (s: { a: number; b: number }, t: number): number => {
  const f = (u: number) => Math.pow(u, s.a) * Math.pow(1 - u, s.b);
  return f(t) / f(peakAt(s));
};

/* How far the strokes sit from the average split: a bell, this wide. */
const SD = 2.2;
const HALF = 0.674 * SD;

/* What the page prints beside the figures and on the live strip. */
export const SAMPLE = {
  meters: METERS,
  time: fmtTime(SECONDS),
  avg: fmtSplit(AVG),
  /* The live screen, caught at 3,200 m. */
  live: { split: fmtSplit(PACE[32]), rate: 24, meters: "3,200" },
  paceFinding: `FASTEST 500 M: ${span(fastest)} · SLOWEST: ${span(slowest)}`,
  forceFinding: `YOU PEAK AT ${Math.round(peakAt(YOU) * 100)}% OF THE DRIVE · EVERYONE AT ${Math.round(peakAt(ALL) * 100)}%`,
  steadyFinding: `HALF YOUR STROKES WITHIN ${HALF.toFixed(1)} S OF ${fmtSplit(AVG)}`,
};

function Frame({ label, xLabel, yLabel, children }: { label: string; xLabel: string; yLabel: string; children: React.ReactNode }) {
  return (
    <svg className="al-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <path className="al-ax" d={`M${L} ${T} V${H - B} H${W - R}`} />
      <text className="al-tk" x={L + (W - L - R) / 2} y={H - 4} textAnchor="middle">
        {xLabel}
      </text>
      <text className="al-tk" x={10} y={T + (H - T - B) / 2} textAnchor="middle" transform={`rotate(-90 10 ${T + (H - T - B) / 2})`}>
        {yLabel}
      </text>
      {children}
    </svg>
  );
}

/* PACE ALONG THE PIECE: the split at every 100 m, the faster the higher,
 * with the average ruled across. */
export function PaceFigure() {
  const SLOW = 122;
  const FAST = 110;
  const ty = (p: number) => (SLOW - p) / (SLOW - FAST);
  const pts = PACE.map((p, i): [number, number] => [x(i / (PACE.length - 1)), y(ty(p))]);
  return (
    <Frame label={`Sample row: the split along ${METERS.toLocaleString("en-US")} meters, average ${SAMPLE.avg}`} xLabel="METERS" yLabel="SPLIT">
      {[112, 116, 120].map((p) => (
        <g key={p}>
          <path className="al-grid" d={`M${L} ${n1(y(ty(p)))} H${W - R}`} />
          <text className="al-tk" x={L - 4} y={y(ty(p)) + 3} textAnchor="end">
            {fmtSplit(p)}
          </text>
        </g>
      ))}
      {[0, 2500, 5000].map((m) => (
        <text key={m} className="al-tk" x={x(m / METERS)} y={H - B + 11} textAnchor={m === 0 ? "start" : m === METERS ? "end" : "middle"}>
          {m.toLocaleString("en-US")}
        </text>
      ))}
      <path className="al-avg" d={`M${L} ${n1(y(ty(AVG)))} H${W - R}`} />
      {/* Over the rule, in the middle, where the sag keeps the line under it. */}
      <text className="al-lab" x={x(0.45)} y={y(ty(AVG)) - 5} textAnchor="middle">
        AVERAGE {SAMPLE.avg}
      </text>
      <path className="al-you" d={path(pts)} />
    </Frame>
  );
}

/* FORCE CURVE, AGAINST EVERYONE: the rower's average stroke over the
 * field's, each as a share of its own peak, with a tick where each peaks. */
export function ForceFigure() {
  const N = 48;
  const curve = (s: { a: number; b: number }) => Array.from({ length: N + 1 }, (_, i): [number, number] => [x(i / N), y(stroke(s, i / N))]);
  return (
    <Frame label={SAMPLE.forceFinding} xLabel="THE DRIVE" yLabel="FORCE">
      {[0, 0.5, 1].map((t) => (
        <text key={t} className="al-tk" x={x(t)} y={H - B + 11} textAnchor={t === 0 ? "start" : t === 1 ? "end" : "middle"}>
          {t === 0 ? "CATCH" : t === 1 ? "FINISH" : "HALF"}
        </text>
      ))}
      <text className="al-tk" x={L - 4} y={y(1) + 3} textAnchor="end">
        PEAK
      </text>
      <path className="al-all" d={path(curve(ALL))} />
      <path className="al-you" d={path(curve(YOU))} />
      <path className="al-pin" d={`M${n1(x(peakAt(YOU)))} ${n1(y(1))} V${H - B}`} />
      <text className="al-lab al-lab-you" x={x(peakAt(YOU))} y={y(1) - 4} textAnchor="middle">
        YOU
      </text>
      <text className="al-lab al-lab-all" x={x(0.74)} y={y(stroke(ALL, 0.74)) - 7} textAnchor="start">
        EVERYONE
      </text>
    </Frame>
  );
}

/* HOW STEADY: every stroke of the row by its split, as a hill; the middle
 * half of the strokes is the filled band. */
export function SteadyFigure() {
  const WIDE = 7;
  const N = 56;
  const bell = (d: number) => Math.exp(-(d * d) / (2 * SD * SD));
  const at = (i: number): [number, number] => {
    const d = -WIDE + (2 * WIDE * i) / N;
    return [x(i / N), y(bell(d) * 0.92)];
  };
  const hill = Array.from({ length: N + 1 }, (_, i) => at(i));
  const tx = (d: number) => x((d + WIDE) / (2 * WIDE));
  const band: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const d = -HALF + (2 * HALF * i) / 24;
    band.push([tx(d), y(bell(d) * 0.92)]);
  }
  return (
    <Frame label={SAMPLE.steadyFinding} xLabel="SPLIT, STROKE BY STROKE" yLabel="STROKES">
      {/* Faster to the right, so the page reads the way the pace figure does. */}
      {[5, 0, -5].map((d) => (
        <text key={d} className="al-tk" x={tx(-d)} y={H - B + 11} textAnchor="middle">
          {fmtSplit(AVG + d)}
        </text>
      ))}
      <path className="al-band" d={`${path(band)} L${n1(tx(HALF))} ${H - B} L${n1(tx(-HALF))} ${H - B} Z`} />
      <path className="al-you" d={path(hill)} />
      <text className="al-lab" x={tx(0)} y={y(0.92) - 5} textAnchor="middle">
        {SAMPLE.avg}
      </text>
    </Frame>
  );
}

/* THE RACE, as the monitor's race page draws it (mobile/DESIGN.md rounds
 * 19 to 32: five lanes ruled off like a track, the rower in the middle,
 * two rivals a side, the name and pace painted ahead of each bow, the gap
 * in seconds, no dates). Made-up rivals for the sample row, caught at
 * 3,200 m; the page's caption says SAMPLE. */
const RIVALS: { name: string; pace: string; gap: number | null }[] = [
  { name: "ROWER 014", pace: "1:56.9", gap: 4.1 },
  { name: "YOUR LAST 5K", pace: "1:58.4", gap: -2.3 },
  { name: "YOU", pace: fmtSplit(PACE[32]), gap: null },
  { name: "ROWER 052", pace: "1:58.1", gap: -0.6 },
  { name: "ROWER 007", pace: "2:00.2", gap: -9.8 },
];

export function RaceFigure() {
  const RW = 340;
  const LANE = 30;
  const TOP = 6;
  const RH = TOP * 2 + LANE * RIVALS.length;
  /* The rower's bow a little left of the middle; a second ahead is eight
   * points to the right. */
  const bowAt = (gap: number | null) => 150 + (gap ?? 0) * 8;
  const boat = (bow: number, mid: number) =>
    `M${n1(bow)} ${mid} L${n1(bow - 9)} ${mid - 4} H${n1(bow - 40)} L${n1(bow - 44)} ${mid} L${n1(bow - 40)} ${mid + 4} H${n1(bow - 9)} Z`;
  return (
    <svg className="al-svg" viewBox={`0 0 ${RW} ${RH}`} role="img" aria-label="Sample race: five lanes, the rower in the middle, four rivals with their pace and the gap in seconds">
      {Array.from({ length: RIVALS.length + 1 }, (_, i) => (
        <path key={i} className="al-lane" d={`M0 ${TOP + LANE * i} H${RW}`} />
      ))}
      {RIVALS.map((r) => {
        const mid = TOP + LANE * RIVALS.indexOf(r) + LANE / 2;
        const bow = bowAt(r.gap);
        const you = r.gap === null;
        const gap = r.gap === null ? "" : ` · ${r.gap > 0 ? "+" : "−"}${Math.abs(r.gap).toFixed(1)} S`;
        return (
          <g key={r.name}>
            <path className={you ? "al-boat al-boat-you" : "al-boat"} d={boat(bow, mid)} />
            <text className={you ? "al-lab al-lab-you" : "al-lab"} x={bow + 6} y={mid - 2}>
              {r.name}
            </text>
            <text className="al-tk" x={bow + 6} y={mid + 8}>
              {`${r.pace}${gap}`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
