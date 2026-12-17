import Svg, { Line, Path, Rect } from "react-native-svg";

/* A RACE'S OWN PICTURE (owner, 2026-12-17, of the race tiles in search: "We should have some sort of graphic
 * ... so it's not just a blue square. If we could create some graphic that's slightly different for every
 * one of them"). Drawn from the race's id, so a race always wears the same one and no two look alike: one of
 * four kinds (lanes with their boats, the swell, force curves, a race's splits), its numbers off the same id.
 * Faint, behind the words, in the tile's own ink. */

/* A small steady random off a string: the same id, the same numbers. */
function seeded(id: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  let s = h >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10_000) / 10_000;
  };
}

export function RaceArt({ id, w, h, ink, opacity = 0.2 }: { id: string; w: number; h: number; ink: string; opacity?: number }) {
  const r = seeded(id);
  const kind = Math.floor(r() * 4);
  const parts: React.ReactNode[] = [];
  if (kind === 0) {
    /* LANES: four to seven, a boat in each, strung out as a race is. */
    const n = 4 + Math.floor(r() * 4);
    const lead = 0.45 + r() * 0.4;
    for (let i = 0; i < n; i++) {
      const y = ((i + 0.5) / n) * h;
      const x = Math.max(0.08, lead - r() * 0.35) * w;
      const len = Math.max(16, w * 0.09);
      parts.push(<Line key={`l${i}`} x1={0} y1={y} x2={w} y2={y} stroke={ink} strokeWidth={1} strokeDasharray="2 6" />);
      parts.push(<Rect key={`b${i}`} x={x - len} y={y - 3} width={len} height={6} rx={3} fill={ink} />);
    }
  } else if (kind === 1) {
    /* THE SWELL: lines of water, each its own length of wave. */
    const n = 5 + Math.floor(r() * 4);
    const amp = 3 + r() * 6;
    const len = w / (1.5 + r() * 2.5);
    for (let i = 0; i < n; i++) {
      const y0 = ((i + 0.6) / n) * h;
      const sh = r() * len;
      let d = "";
      for (let x = -len; x <= w + len; x += 6) d += `${d ? "L" : "M"}${x.toFixed(1)} ${(y0 + Math.sin(((x + sh) / len) * Math.PI * 2) * amp).toFixed(1)}`;
      parts.push(<Path key={i} d={d} stroke={ink} strokeWidth={1.6} fill="none" />);
    }
  } else if (kind === 2) {
    /* FORCE CURVES: strokes side by side, each a little different, as a row of them is. */
    const n = 3 + Math.floor(r() * 4);
    const bw = w / n;
    const peak = 0.3 + r() * 0.25;
    for (let i = 0; i < n; i++) {
      const x0 = i * bw + bw * 0.08;
      const ww = bw * 0.84;
      const top = h * (0.25 + r() * 0.2);
      const p = peak + (r() - 0.5) * 0.12;
      const d = `M${x0.toFixed(1)} ${(h * 0.9).toFixed(1)} C${(x0 + ww * p * 0.5).toFixed(1)} ${(h * 0.9).toFixed(1)} ${(x0 + ww * p * 0.6).toFixed(1)} ${top.toFixed(1)} ${(x0 + ww * p).toFixed(1)} ${top.toFixed(1)} C${(x0 + ww * (p + 0.3)).toFixed(1)} ${top.toFixed(1)} ${(x0 + ww * 0.8).toFixed(1)} ${(h * 0.9).toFixed(1)} ${(x0 + ww).toFixed(1)} ${(h * 0.9).toFixed(1)}`;
      parts.push(<Path key={i} d={d} stroke={ink} strokeWidth={2} fill="none" strokeLinecap="round" />);
    }
  } else {
    /* SPLITS: a bar a split, the race's pace going up and down. */
    const n = 6 + Math.floor(r() * 8);
    const bw = w / n;
    let v = 0.4 + r() * 0.3;
    for (let i = 0; i < n; i++) {
      v = Math.max(0.15, Math.min(0.85, v + (r() - 0.5) * 0.25));
      const bh = v * h * 0.8;
      parts.push(<Rect key={i} x={i * bw + bw * 0.18} y={h - bh} width={bw * 0.64} height={bh} rx={2} fill={ink} />);
    }
  }
  return (
    <Svg pointerEvents="none" width={w} height={h} style={{ position: "absolute", left: 0, top: 0, opacity }}>
      {parts}
    </Svg>
  );
}
