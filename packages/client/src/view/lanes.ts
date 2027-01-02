/**
 * Ways for cars inside a yard: from the gate to each marked bay, round the walls and past the cars already there. Most
 * yards are simple, down the lane and along the row; this is for the others, a port, a stadium, a marina.
 */
import { follow, into, type Manoeuvre, out } from './manoeuvre.ts';
import type { Yard } from './models.ts';
import { type Cut, within } from './walls.ts';

type P = [x: number, z: number];
/** Side of a square of the search, and half the width of a car with its mirrors, in cells. */
const STEP = 0.05,
  HALF = 0.072,
  /** Half the length and half the width of a marked bay that somebody may be parked in. */
  LONG = 0.15,
  WIDE = 0.075,
  /** What a slanted step costs, and one that brushes something. */
  SLANT = Math.SQRT2,
  BRUSH = 1.6;
/** Half the length and half the width of what drives in, and how far from its axis a lane of a street runs. */
export const CAR: Size = [0.14, 0.077],
  LORRY: Size = [0.22, 0.08];
type Size = [long: number, wide: number];
const LANE = 0.115,
  /** Length of street a manoeuvre stands for, as in traffic.ts. */
  REACH = 0.9;
/** Everybody's way in: down the lane, along the row, into the bay. */
export function plain(y: Yard, [X, Z]: readonly number[], half: number, off = 0.3): P[] {
  const m = y.mouth!,
    aisle = Z + off,
    // Some places open on the street itself: one turns straight into them.
    x = Math.abs(X - m[0]) < m[1] / 2 - 0.09 ? X : m[0];
  return [
    [x, half + 0.24],
    // The row may open on the far side, away from the street: straight down between the cars.
    ...(off > 0 ? [[x, Math.max(aisle, m[2])] as P] : []),
    [x, aisle],
    [X, aisle],
  ];
}
/** A disc, as points close enough for a lamp post not to slip through. */
const DISC: P[] = [
  [0, 0],
  ...[0.5, 1].flatMap((r) =>
    Array.from({ length: 12 * r + 4 }, (_, i): P => {
      const a = (i / (12 * r + 4)) * Math.PI * 2;
      return [Math.sin(a) * r, Math.cos(a) * r];
    }),
  ),
];
/** Is there room for a car here? `mine`: the bay it goes to. */
function room(y: Yard, q: Cut | null, x: number, z: number, mine: number, wide = HALF): boolean {
  if (q) for (const [u, v] of DISC) if (within(q, x + u * wide, z + v * wide)) return false;
  return !y.bays.some(([X, Z, a], k) => {
    if (k === mine) return false;
    const [s, c] = [Math.sin(a), Math.cos(a)],
      [dx, dz] = [x - X, z - Z];
    return Math.abs(dx * c - dz * s) < WIDE + wide * 0.6 && Math.abs(dx * s + dz * c) < LONG + wide * 0.6;
  });
}
function free(y: Yard, q: Cut | null, a: P, b: P, mine: number, wide = HALF): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04));
  for (let i = 0; i <= n; i++)
    if (!room(y, q, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, mine, wide)) return false;
  return true;
}
/** Is this way clear from the gate to the bay? */
export function open(y: Yard, q: Cut | null, way: P[], k: number, half: number): boolean {
  const l: P[] = [...way, [y.bays[k][0], y.bays[k][1]]];
  // The gate itself was cut for vehicles, and the bay was marked where one fits.
  for (let i = 1; i < l.length; i++) {
    const last = i === l.length - 1;
    if (i === 1 && l[1][1] > half - 0.1) continue;
    const from: P = i === 1 ? [l[0][0], Math.min(l[0][1], half - 0.1)] : l[i - 1];
    if (!free(y, q, from, l[i], k, last ? 0.05 : HALF)) return false;
  }
  return true;
}
const skins = new Map<number, [along: number, across: number][]>();
/** Outline of a body, as points two or three hands apart, with its middle line. */
function skin(long: number, wide: number) {
  let l = skins.get(long);
  if (l) return l;
  l = [];
  const [L, W] = [long + 0.012, wide + 0.008],
    [n, m] = [Math.ceil((L * 2) / 0.02), Math.ceil((W * 2) / 0.02)];
  for (let i = 0; i <= n; i++) for (const r of [-W, 0, W]) l.push([((i / n) * 2 - 1) * L, r]);
  for (let i = 1; i < m; i++) for (const f of [-L, L]) l.push([f, ((i / m) * 2 - 1) * W]);
  skins.set(long, l);
  return l;
}
/**
 * Does the whole body get in and out this way, from both ends of the street? A line round the walls is not enough: the
 * tail swings, and a corner cut short takes the post of the gate with it.
 */
export function drives(q: Cut | null, way: P[], [X, Z, a]: readonly number[], half: number, [long, wide]: Size) {
  if (!q) return true;
  const spot = { x: X, z: Z, a, via: way },
    // A narrow plot has its drive right against the hedge: there one goes straight, with a hand to spare.
    side = Math.max(half - 0.065, Math.abs(X) + wide + 0.014),
    hits = (m: Manoeuvre) => {
      for (let d = 0; d <= m.long; d += 0.03) {
        const o = follow(m, d);
        // Out of the plot: the street is nobody's wall.
        if (o.z - long > half) continue;
        const [s, c] = [Math.sin(o.a), Math.cos(o.a)];
        // All round the body, close enough for no bollard to pass between two samples, and a hair further out.
        for (const [f, r] of skin(long, wide)) {
          const [x, z] = [o.x + r * c + f * s, o.z - r * s + f * c];
          // Nor over the neighbour's hedge: the sides of a plot are not a place to turn.
          if (within(q, x, z) || (z < half && Math.abs(x) > side)) return true;
        }
      }
      return false;
    };
  for (const on of [1, -1]) {
    // One drives on the right: the near lane goes one way, the far one the other.
    const lane = (d: number) => ({ x: way[0][0] + on * d, z: half + 0.5 + on * LANE, a: (on * Math.PI) / 2 }),
      home = (d: number) => ({ ...lane(0), x: way[0][0] - on * d });
    // At the bottom of a dead end there is less room to back.
    if (hits(out(spot, lane, REACH)) || hits(out(spot, lane, REACH, false, 0)) || hits(into(spot, home, REACH)))
      return false;
  }
  return true;
}
/**
 * One way for each bay, as points of the yard, from the street to the place where one turns into the bay. Null: nobody can
 * get there without touching a wall, and nobody parks there. `half`: half the side of the plot; `q`: what stands on it, cut at the height of a bumper.
 */
export function lanes(y: Yard, q: Cut | null, half: number): (P[] | null)[] {
  const m = y.mouth!;
  const far = new Map<number, { cost: Float64Array; back: Int32Array }>();
  const w = Math.ceil((half * 2) / STEP) + 1,
    spot = (i: number): P => [-half + (i % w) * STEP, -half + Math.floor(i / w) * STEP],
    cell = (p: P) => Math.round((p[1] + half) / STEP) * w + Math.round((p[0] + half) / STEP),
    gate: P = [m[0], half - 0.04];
  /** From the gate to everywhere, once. */
  const flood = (wide: number) => {
    const cost = new Float64Array(w * w).fill(1e9),
      back = new Int32Array(w * w).fill(-1),
      can = new Uint8Array(w * w),
      from = cell(gate);
    for (let i = 0; i < w * w; i++) {
      const [x, z] = spot(i);
      // Between the posts of the gate there is always room.
      can[i] =
        (Math.abs(x - m[0]) < m[1] / 2 - 0.05 && z > half - 0.2) || (z < half - 0.12 && room(y, q, x, z, -1, wide))
          ? 1
          : 0;
    }
    cost[from] = 0;
    let edge = [from];
    while (edge.length) {
      const next = new Set<number>();
      for (const i of edge)
        for (let v = -1; v <= 1; v++)
          for (let u = -1; u <= 1; u++) {
            const [X, Z] = [(i % w) + u, Math.floor(i / w) + v];
            if ((!u && !v) || X < 0 || Z < 0 || X >= w || Z >= w) continue;
            const j = Z * w + X;
            if (!can[j] || !can[i + u] || !can[i + v * w]) continue;
            // A little away from the walls when there is a choice.
            const tight =
                X < 1 || Z < 1 || X > w - 2 || Z > w - 2 || !can[j + 1] || !can[j - 1] || !can[j + w] || !can[j - w],
              c = cost[i] + (u && v ? SLANT : 1) * (tight ? BRUSH : 1);
            if (c >= cost[j] - 1e-6) continue;
            cost[j] = c;
            back[j] = i;
            next.add(j);
          }
      edge = [...next];
    }
    return { cost, back };
  };
  /** From the gate to this square, straight wherever one can: the squares of the search are not a way to drive. */
  const straight = (back: Int32Array, to: number, k: number, wide: number) => {
    const l: P[] = [];
    for (let i = to; i >= 0; i = back[i]) l.push(spot(i));
    l.push([m[0], half + 0.24]);
    l.reverse();
    const line: P[] = [l[0]];
    for (let i = 0; i < l.length - 1; ) {
      let j = l.length - 1;
      while (j > i + 1 && !(i > 0 && free(y, q, l[i], l[j], k, wide))) j--;
      line.push(l[j]);
      i = j;
    }
    return line;
  };
  return y.bays.map((bay, k) => {
    const [X, Z, a] = bay;
    // Further out along the row, or closer to it, when the usual way takes a corner with it.
    for (const off of [0.3, 0.34, 0.26, -0.3, -0.36, 0.4, 0.22, -0.26]) {
      const way = plain(y, bay, half, off);
      // Not so far that a wing sticks out over the pavement, unless one comes straight in from the street.
      if (Z + off > half - 0.15 && Math.abs(way[0][0] - X) > 0.01) continue;
      if (open(y, q, way, k, half) && drives(q, way, bay, half, CAR)) return way;
    }
    // Round the walls, keeping well away from them if there is room, and closer when there is not.
    for (const wide of [0.12, 0.095, HALF]) {
      if (!far.has(wide)) far.set(wide, flood(wide));
      const { cost, back } = far.get(wide)!;
      // Nose first or tail first, from as far as there is room for.
      for (const s of [1, -1])
        for (const d of [0.36, 0.3, 0.26]) {
          const p: P = [X + Math.sin(a) * d * s, Z + Math.cos(a) * d * s];
          if (Math.abs(p[0]) > half || Math.abs(p[1]) > half || !free(y, q, p, [X, Z], k, 0.05)) continue;
          const i = cell(p);
          if (cost[i] > 1e8) continue;
          const way = straight(back, i, k, wide);
          if (drives(q, way, bay, half, CAR)) return way;
        }
    }
    return null;
  });
}
