"use client";

import { useEffect, useRef } from "react";
import { BEAT_MS, IN_AT, IN_MS, OUT_MS, STEP_MS, STRING, glyph, knotAt, layout, written, type Glyph } from "@/lib/stringDigits";

/* THE STRING COUNTER, on the site (lib/stringDigits.ts has the figures and the why; the app's twin is
 * mobile/src/screens/StringCounter.tsx). An SVG kept by hand and moved by one frame loop: React draws
 * the empty <svg> once and never again, so a read that changes nothing costs nothing and a figure
 * mid-pull is never redrawn under itself. Sized by its box: it is as tall as `height` says and as wide
 * as its figures need. */

const NS = "http://www.w3.org/2000/svg";
const el = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[K] => {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent?.appendChild(e);
  return e;
};
const easeIn = (t: number) => t * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

type Hung = { g: Glyph; grp: SVGGElement; path: SVGPathElement; knot: SVGCircleElement | null };
type Cell = { grp: SVGGElement; tie: SVGCircleElement | null; cur: Hung | null };
type Move = { h: Hung; kind: "out" | "in"; t0: number };

class Strings {
  private cells = new Map<number, Cell>();
  private moves: Move[] = [];
  private text = "";
  private raf = 0;
  private line: SVGPathElement;
  private last = 0;
  private waiting: ReturnType<typeof setTimeout> | null = null;
  private next: number | null = null;
  constructor(private svg: SVGSVGElement, private color: string) {
    this.line = el("path", { fill: "none", stroke: color, "stroke-width": STRING.weight * 0.5, "stroke-linecap": "round" }, svg);
  }
  private hang(cell: Cell, g: Glyph): Hung {
    const grp = el("g", {}, cell.grp);
    const path = el("path", { d: g.d, fill: "none", stroke: this.color, "stroke-width": STRING.weight, "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-dasharray": `${g.len} ${g.len}` }, grp);
    const knot = g.knot ? el("circle", { r: STRING.weight * 0.86, fill: this.color }, grp) : null;
    return { g, grp, path, knot };
  }
  private place(h: Hung, u: number) {
    if (!h.knot) return;
    const [x, y] = knotAt(h.g, u);
    h.knot.setAttribute("cx", String(x));
    h.knot.setAttribute("cy", String(y));
  }
  /* A new number, no sooner than a beat after the last one moved (the first is hung at once). */
  set(n: number, now = performance.now()) {
    this.next = n;
    if (this.waiting) return;
    const wait = this.text ? this.last + BEAT_MS - now : 0;
    if (wait <= 0) this.show(now);
    else
      this.waiting = setTimeout(() => {
        this.waiting = null;
        this.show(performance.now());
      }, wait);
  }
  private show(now: number) {
    if (this.next === null) return;
    const text = written(this.next);
    this.next = null;
    if (text === this.text) return;
    const first = !this.text;
    const { w, cells } = layout(text);
    this.svg.setAttribute("viewBox", `0 ${STRING.top} ${w} ${STRING.height}`);
    this.svg.style.aspectRatio = `${w} / ${STRING.height}`;
    this.line.setAttribute("d", `M2 0L${w - 2} 0`);
    const seen = new Set<number>();
    let moved = 0;
    for (let i = cells.length - 1; i >= 0; i--) {
      const { ch, x, place } = cells[i];
      const g = glyph(ch);
      if (!g) continue;
      seen.add(place);
      let c = this.cells.get(place);
      if (!c) this.cells.set(place, (c = { grp: el("g", {}, this.svg), tie: null, cur: null }));
      c.grp.setAttribute("transform", `translate(${x} 0)`);
      if (c.cur && c.cur.g.ch === ch) continue;
      const delay = first ? 0 : moved++ * STEP_MS;
      const had = !!c.cur;
      if (c.cur) this.moves.push({ h: c.cur, kind: "out", t0: now + delay });
      const h = this.hang(c, g);
      c.cur = h;
      if (g.knot) {
        if (!c.tie) c.tie = el("circle", { cy: 0, r: STRING.weight * 0.62, fill: this.color }, c.grp);
        c.tie.setAttribute("cx", String(g.hang));
      } else if (c.tie) {
        c.tie.remove();
        c.tie = null;
      }
      h.path.setAttribute("stroke-dashoffset", String(g.len));
      h.grp.setAttribute("opacity", "0");
      this.place(h, 0);
      this.moves.push({ h, kind: "in", t0: now + delay + (had ? IN_AT : place * 40) });
    }
    for (const [place, c] of this.cells)
      if (!seen.has(place)) {
        c.grp.remove();
        this.cells.delete(place);
      }
    this.text = text;
    this.last = now;
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.tick(t));
  }
  private tick(now: number) {
    this.raf = 0;
    const keep: Move[] = [];
    for (const m of this.moves) {
      const { h } = m;
      const dt = now - m.t0;
      if (m.kind === "out") {
        const u = Math.max(0, Math.min(1, dt / OUT_MS));
        const e = easeIn(u);
        /* The string runs out through the knot from the line end down, as the whole of it drops. */
        h.path.setAttribute("stroke-dashoffset", String(2 * h.g.len - e * h.g.len));
        h.grp.setAttribute("transform", `translate(0 ${e * 18})`);
        h.grp.setAttribute("opacity", String(1 - e * e));
        if (u >= 1) {
          h.grp.remove();
          continue;
        }
      } else if (dt >= 0) {
        const u = Math.min(1, dt / IN_MS);
        const e = easeOut(u);
        h.grp.setAttribute("opacity", "1");
        h.path.setAttribute("stroke-dashoffset", String(h.g.len * (1 - e)));
        this.place(h, e);
        const tug = u > 0.78 ? Math.sin(((u - 0.78) / 0.22) * Math.PI) * 2.4 : 0;
        h.grp.setAttribute("transform", `translate(0 ${tug})`);
        if (u >= 1) {
          h.grp.removeAttribute("transform");
          continue;
        }
      }
      keep.push(m);
    }
    this.moves = keep;
    if (keep.length) this.raf = requestAnimationFrame((t) => this.tick(t));
  }
  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.waiting) clearTimeout(this.waiting);
    this.svg.replaceChildren();
  }
}

export function StringCounter({ value, color = "#fff", height }: { value: number; color?: string; height: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const strings = useRef<Strings | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const s = new Strings(ref.current, color);
    strings.current = s;
    return () => {
      strings.current = null;
      s.stop();
    };
  }, [color]);
  useEffect(() => {
    strings.current?.set(value);
  }, [value, color]);
  return <svg ref={ref} role="img" aria-label={written(value)} style={{ display: "block", height, maxWidth: "100%", overflow: "visible" }} />;
}
