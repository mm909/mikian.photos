/* DUNGEON GENERATION: one floor per zone, big rooms, long halls, and the A* the hero walks them
 * by (ported from the prototype's genFloor/astar). Pure: no drawing. The floor's picture is
 * painted from the same layout by scripts/crawler-art.ts. */
import { mulberry } from "./rng";
import { ZONES, type Foe } from "./tune";

export const TS = 16; // world pixels a tile
export const GC = 3;
export const GR = 3;
/* LONGER HALLS (owner, 2026-11-29: "the hallways should be longer and we should be kind of
 * running for more time ... think fast paced"): cells 58 by 44 tiles, not 36 by 27, and a room
 * sits near its cell's middle, so every hall between two rooms is long. */
export const CW = 58;
export const CH = 44;
export const OFF = 1; // big cells = long hallways between rooms

export type RoomSpec = { floor: number; kind: "mob" | "boss"; k: number; mobs: { type: Foe; stars: number }[] };
export type Side = "l" | "r" | "u" | "d";
export type Door = { i: number; x: number; y: number; room: number; side: Side; o: "v" | "h"; closed: number; want: number };
export type Torch = { tx: number; ty: number; lit: number; ph: number };
export type RoomKind = "ante" | "side" | "mob" | "boss";
export type Room = {
  id: number;
  kind: RoomKind;
  spec: RoomSpec | null;
  seq: number;
  cell: [number, number];
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  doors: Door[];
  torches: Torch[];
  cleared: boolean;
  seen: boolean;
  lit: number;
};
export type Deco = { x: number; y: number; kind: string; v: number };
export type Link = { from: Room; to: Room; door: Door; exit: Door };
export type Floor = {
  zi: number;
  mw: number;
  mh: number;
  /* 0 void, 1 floor, 2 wall */
  t: Uint8Array;
  room: Int16Array;
  own: Int16Array;
  rooms: Room[];
  chain: Room[];
  links: Link[];
  doors: Map<number, Door>;
  deco: Deco[];
  seen: Uint8Array;
  stairs: { x: number; y: number; open: number };
  seed: number;
  arr: { x: number; y: number };
  fire: { x: number; y: number };
};

/* `specs` only matter by their kinds (room sizes); the art script passes stand-ins of the same kinds. */
export function genFloor(zi: number, specs: { kind: "mob" | "boss" }[], seed: number): Floor {
  const R = mulberry(seed);
  const mw = GC * CW + OFF * 2;
  const mh = GR * CH + OFF * 2;
  const N = mw * mh;
  const t = new Uint8Array(N);
  const room = new Int16Array(N).fill(-1);
  const own = new Int16Array(N).fill(-1);
  const chainN = 1 + specs.length;
  let cells: [number, number][] | null = null;
  let used = new Set<string>();
  for (let tries = 0; tries < 400 && !cells; tries++) {
    const st: [number, number] = [Math.floor(R() * GC), 0];
    const u = new Set([st + ""]);
    const cs: [number, number][] = [st];
    let ok = true;
    for (let i = 1; i < chainN; i++) {
      const [cx, cy] = cs[i - 1];
      const o = (
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, 1],
        ] as const
      )
        .map(([dx, dy]) => [cx + dx, cy + dy] as [number, number])
        .filter(([x, y]) => x >= 0 && x < GC && y >= 0 && y < GR && !u.has(x + "," + y));
      if (!o.length) {
        ok = false;
        break;
      }
      const n = o[Math.floor(R() * o.length)];
      u.add(n + "");
      cs.push(n);
    }
    if (ok) {
      cells = cs;
      used = u;
    }
  }
  if (!cells) throw new Error("crawler: no floor layout");
  const rooms: Room[] = [];
  const mkRoom = (cell: [number, number], kind: RoomKind, spec: RoomSpec | null, seq: number): Room => {
    let w: number, h: number;
    if (kind === "ante") {
      w = 8;
      h = 6;
    } else if (kind === "boss") {
      w = 20;
      h = 15;
    } else if (kind === "side") {
      w = 6 + Math.floor(R() * 3);
      h = 5 + Math.floor(R() * 2);
    } else {
      w = 15 + Math.floor(R() * 4);
      h = 11 + Math.floor(R() * 3);
    }
    const x0 = cell[0] * CW + OFF;
    const y0 = cell[1] * CH + OFF;
    const x = x0 + 2 + Math.round((CW - 4 - w) / 2 + (R() - 0.5) * 6);
    const y = y0 + 2 + Math.round((CH - 4 - h) / 2 + (R() - 0.5) * 6);
    const r: Room = { id: rooms.length, kind, spec, seq, cell, x, y, w, h, cx: (x + w / 2) * TS, cy: (y + h / 2) * TS, doors: [], torches: [], cleared: kind === "ante" || kind === "side", seen: false, lit: 0 };
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      t[j * mw + i] = 1;
      room[j * mw + i] = r.id;
    }
    for (let j = y - 1; j <= y + h; j++) for (let i = x - 1; i <= x + w; i++) own[j * mw + i] = r.id;
    rooms.push(r);
    return r;
  };
  const chain = cells.map((c, i) => mkRoom(c, i === 0 ? "ante" : specs[i - 1].kind, i === 0 ? null : (specs[i - 1] as RoomSpec), i));
  const sides: [Room, Room][] = [];
  const nSide = 1 + (R() < 0.6 ? 1 : 0);
  for (let k = 0; k < nSide; k++) {
    for (let tries = 0; tries < 30; tries++) {
      const a = chain[1 + Math.floor(R() * (chain.length - 1))];
      const o = (
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const
      )
        .map(([dx, dy]) => [a.cell[0] + dx, a.cell[1] + dy] as [number, number])
        .filter(([x, y]) => x >= 0 && x < GC && y >= 0 && y < GR && !used.has(x + "," + y));
      if (o.length) {
        const c = o[Math.floor(R() * o.length)];
        used.add(c + "");
        sides.push([a, mkRoom(c, "side", null, -1)]);
        break;
      }
    }
  }
  const doors = new Map<number, Door>();
  const tcx = (r: Room) => Math.floor(r.x + r.w / 2);
  const tcy = (r: Room) => Math.floor(r.y + r.h / 2);
  const carve = (A: Room, B: Room): Record<number, Door> => {
    const pts: [number, number][] = [];
    const ax = tcx(A),
      ay = tcy(A),
      bx = tcx(B),
      by = tcy(B);
    const line = (x0: number, y0: number, x1: number, y1: number) => {
      const dx = Math.sign(x1 - x0),
        dy = Math.sign(y1 - y0);
      let x = x0,
        y = y0;
      pts.push([x, y]);
      while (x !== x1 || y !== y1) {
        x += dx;
        y += dy;
        pts.push([x, y]);
      }
    };
    if (B.cell[0] !== A.cell[0]) {
      const mx = B.cell[0] > A.cell[0] ? B.cell[0] * CW + OFF : A.cell[0] * CW + OFF - 1;
      line(ax, ay, mx, ay);
      line(mx, ay, mx, by);
      line(mx, by, bx, by);
    } else {
      const my = B.cell[1] > A.cell[1] ? B.cell[1] * CH + OFF : A.cell[1] * CH + OFF - 1;
      line(ax, ay, ax, my);
      line(ax, my, bx, my);
      line(bx, my, bx, by);
    }
    const res: Record<number, Door> = {};
    for (const [x, y] of pts) {
      const i = y * mw + x;
      if (t[i] !== 1) t[i] = 1;
      for (const Rm of [A, B]) {
        const inF = x >= Rm.x && x < Rm.x + Rm.w && y >= Rm.y && y < Rm.y + Rm.h;
        const inR = x >= Rm.x - 1 && x <= Rm.x + Rm.w && y >= Rm.y - 1 && y <= Rm.y + Rm.h;
        if (inR && !inF && !doors.has(i)) {
          const side: Side = x < Rm.x ? "l" : x >= Rm.x + Rm.w ? "r" : y < Rm.y ? "u" : "d";
          const d: Door = { i, x, y, room: Rm.id, side, o: side === "l" || side === "r" ? "v" : "h", closed: 0, want: 0 };
          doors.set(i, d);
          Rm.doors.push(d);
          res[Rm.id] = d;
        }
      }
    }
    return res;
  };
  const links: Link[] = [];
  for (let i = 1; i < chain.length; i++) {
    const d = carve(chain[i - 1], chain[i]);
    links.push({ from: chain[i - 1], to: chain[i], door: d[chain[i].id], exit: d[chain[i - 1].id] });
  }
  for (const [a, s] of sides) carve(a, s);
  for (let y = 0; y < mh; y++)
    for (let x = 0; x < mw; x++) {
      const i = y * mw + x;
      if (t[i]) continue;
      for (let dy = -1; dy <= 1 && !t[i]; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx,
            Y = y + dy;
          if (X >= 0 && Y >= 0 && X < mw && Y < mh && t[Y * mw + X] === 1) {
            t[i] = 2;
            break;
          }
        }
    }
  for (const r of rooms) {
    const n = Math.max(1, Math.floor(r.w / 5));
    for (let k = 1; k <= n; k++) {
      const tx = r.x + Math.round((r.w * k) / (n + 1) - 0.5),
        ty = r.y - 1;
      const i = ty * mw + tx;
      if (t[i] === 2) r.torches.push({ tx, ty, lit: r.kind === "ante" ? 1 : 0, ph: R() * 10 });
    }
  }
  const deco: Deco[] = [];
  const kinds = [...ZONES[zi].deco, "barrel", "rubble", "growth", "skulls"];
  for (const r of rooms) {
    const n = r.kind === "ante" ? 2 : r.kind === "side" ? 3 : r.kind === "boss" ? 14 + Math.floor(R() * 5) : 9 + Math.floor(R() * 6);
    for (let k = 0; k < n; k++) {
      const edge = R() < 0.6;
      const x = r.x + (edge ? (R() < 0.5 ? 0 : r.w - 1) : 1 + Math.floor(R() * (r.w - 2)));
      const y = r.y + (edge ? 1 + Math.floor(R() * (r.h - 2)) : R() < 0.5 ? 0 : r.h - 1);
      if (doors.has(y * mw + x) || doors.has((y - 1) * mw + x) || doors.has(y * mw + x - 1) || doors.has(y * mw + x + 1) || doors.has((y + 1) * mw + x)) continue;
      if (deco.some((d) => d.x === x && d.y === y)) continue;
      deco.push({ x, y, kind: kinds[R() < 0.5 ? Math.floor(R() * 2) : Math.floor(R() * kinds.length)], v: R() });
    }
  }
  const last = chain[chain.length - 1];
  const ent = links.length ? links[links.length - 1].door : null;
  let best: [number, number] = [last.x + 2, last.y + 2];
  let bd = -1;
  for (const [x, y] of [
    [last.x + 2, last.y + 2],
    [last.x + last.w - 3, last.y + 2],
    [last.x + 2, last.y + last.h - 3],
    [last.x + last.w - 3, last.y + last.h - 3],
  ] as [number, number][]) {
    const d = ent ? Math.abs(x - ent.x) + Math.abs(y - ent.y) : 0;
    if (d > bd) {
      bd = d;
      best = [x, y];
    }
  }
  const a = chain[0];
  return {
    zi,
    mw,
    mh,
    t,
    room,
    own,
    rooms,
    chain,
    links,
    doors,
    deco,
    seen: new Uint8Array(N),
    stairs: { x: best[0], y: best[1], open: 0 },
    seed,
    arr: { x: Math.floor(a.x + a.w / 2) - 1, y: a.y },
    fire: { x: (a.x + a.w / 2 + 1.6) * TS, y: (a.y + a.h / 2 + 1.2) * TS },
  };
}

export function walkable(fl: Floor, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < fl.mw && y < fl.mh && fl.t[y * fl.mw + x] === 1;
}

/* Four-way A* over the floor's tiles; a binary heap keeps it quick on a phone. */
export function astar(fl: Floor, sx: number, sy: number, gx: number, gy: number): [number, number][] {
  const Wm = fl.mw,
    N = Wm * fl.mh;
  const g = new Float32Array(N).fill(1e9);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const s = sy * Wm + sx,
    goal = gy * Wm + gx;
  const h = (i: number) => Math.abs((i % Wm) - gx) + Math.abs(((i / Wm) | 0) - gy);
  const heap: [number, number][] = [];
  const push = (e: [number, number]) => {
    heap.push(e);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = (): [number, number] => {
    const top = heap[0];
    const end = heap.pop() as [number, number];
    if (heap.length) {
      heap[0] = end;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1,
          r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  g[s] = 0;
  push([h(s), s]);
  while (heap.length) {
    const cur = pop()[1];
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % Wm,
      cy = (cur / Wm) | 0;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const X = cx + dx,
        Y = cy + dy;
      if (!walkable(fl, X, Y)) continue;
      const n = Y * Wm + X,
        ng = g[cur] + 1;
      if (ng < g[n]) {
        g[n] = ng;
        came[n] = cur;
        push([ng + h(n), n]);
      }
    }
  }
  const out: [number, number][] = [];
  let c = goal;
  if (came[c] < 0 && c !== s)
    return [
      [sx, sy],
      [gx, gy],
    ];
  while (c >= 0) {
    out.push([c % Wm, (c / Wm) | 0]);
    if (c === s) break;
    c = came[c];
  }
  return out.reverse();
}
