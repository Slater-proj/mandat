/**
 * Ways for cars inside a yard: from the gate to each marked bay, round the walls and past the cars already there. Most
 * yards are simple, down the lane and along the row; this is for the others, a port, a stadium, a marina.
 */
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
/** Everybody's way in: down the lane, along the row, into the bay. */
export function plain(y: Yard, [X, Z]: readonly number[], half: number): P[] {
  const m = y.mouth!,
    aisle = Z + 0.3,
    // Some places open on the street itself: one turns straight into them.
    x = Math.abs(X - m[0]) < m[1] / 2 ? X : m[0];
  return [
    [x, half + 0.24],
    [x, Math.max(aisle, m[2])],
    [x, aisle],
    [X, aisle],
  ];
}
/** Is there room for a car here? `mine`: the bay it goes to. */
function room(y: Yard, q: Cut | null, x: number, z: number, mine: number, wide = HALF): boolean {
  if (q)
    for (const [u, v] of [
      [0, 0],
      [wide, 0],
      [-wide, 0],
      [0, wide],
      [0, -wide],
    ])
      if (within(q, x + u, z + v)) return false;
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
/**
 * One way for each bay, as points of the yard, from the street to the place where one turns into the bay. Null: nobody can
 * get there, and nobody parks there. `half`: half the side of the plot; `q`: what stands on it, cut at the height of a bumper.
 */
export function lanes(y: Yard, q: Cut | null, half: number): (P[] | null)[] {
  const m = y.mouth!,
    first = y.bays.map((b) => plain(y, b, half));
  let far: { cost: Float64Array; back: Int32Array } | null = null;
  const w = Math.ceil((half * 2) / STEP) + 1,
    spot = (i: number): P => [-half + (i % w) * STEP, -half + Math.floor(i / w) * STEP],
    cell = (p: P) => Math.round((p[1] + half) / STEP) * w + Math.round((p[0] + half) / STEP),
    gate: P = [m[0], half - 0.04];
  /** From the gate to everywhere, once. */
  const flood = () => {
    const cost = new Float64Array(w * w).fill(1e9),
      back = new Int32Array(w * w).fill(-1),
      can = new Uint8Array(w * w),
      from = cell(gate);
    for (let i = 0; i < w * w; i++) {
      const [x, z] = spot(i);
      // Between the posts of the gate there is always room.
      can[i] = (Math.abs(x - m[0]) < m[1] / 2 - 0.05 && z > half - 0.2) || room(y, q, x, z, -1) ? 1 : 0;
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
  return y.bays.map(([X, Z, a], k) => {
    if (open(y, q, first[k], k, half)) return first[k];
    far ??= flood();
    let best = -1,
      least = 1e8;
    // Nose first or tail first, from as far as there is room for.
    for (const s of [1, -1])
      for (const d of [0.34, 0.3, 0.26]) {
        const p: P = [X + Math.sin(a) * d * s, Z + Math.cos(a) * d * s];
        if (Math.abs(p[0]) > half || Math.abs(p[1]) > half || !free(y, q, p, [X, Z], k, 0.05)) continue;
        const i = cell(p);
        if (far.cost[i] < least) {
          least = far.cost[i];
          best = i;
        }
      }
    if (best < 0) return null;
    const l: P[] = [];
    for (let i = best; i >= 0; i = far.back[i]) l.push(spot(i));
    l.push([m[0], half + 0.24]);
    l.reverse();
    // Straight wherever one can: the squares of the search are not a way to drive.
    const out: P[] = [l[0]];
    for (let i = 0; i < l.length - 1; ) {
      let j = l.length - 1;
      while (j > i + 1 && !(i > 0 && free(y, q, l[i], l[j], k))) j--;
      out.push(l[j]);
      i = j;
    }
    return out;
  });
}
