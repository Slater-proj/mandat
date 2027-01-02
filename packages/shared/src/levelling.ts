/**
 * Earthworks of a whole region. The map is made of steps; this is the ground as the diggers leave it:
 *  - a street follows a gentle slope along its length, cutting or filling as needed;
 *  - a building rests on a platform level with the street of its front;
 *  - streets and plots of a neighbourhood are levelled together, as any developer does: no house left on a pillar of rock;
 *  - around them nature comes back along a bank as wide as its height asks for, never steeper than earth holds.
 * The browser draws this ground, the server reads the earth to move in it. Pure functions, in steps of height.
 */
import type { BType } from './catalog.ts';
import { CELL_M, MAP, WATER } from './constants.ts';
import { frontOf, rowBeside, type Side } from './frontage.ts';
import { earthBill } from './ground.ts';
import { HS, PLANED, CLING as ROAD_CLING } from './relief.ts';

/** How much a bridge climbs from a cell to the next: one in twenty. */
const HUMP = 0.15;
/** How much a street gives way to the plots along it, and a plot to those behind it. */
const TOGETHER = 0.35,
  BACK = 0.5;
/** Past this many cells, nobody works on the land any more. */
const WIDE = 9;
/** What a cell is: nature, street or track on land, over water, a plot. */
export const [WILD, WAY, OVER, PLOT] = [0, 1, 2, 3] as const;

/**
 * Tallest bank of earth at a distance from a platform, in steps: one in three at its foot, then steeper and steeper, like
 * the foot of any hill. It always meets the mountain after a few cells.
 */
export const bank = (d: number) => 0.85 * d + 0.24 * d * d;

export interface Levelled {
  /** Height of every cell once the works are over. */
  u: Float32Array;
  kind: Uint8Array;
}
/** `flat`: cells of street and track that share one level, along a station. `quays`: harbours, by their number in `at`. */
export interface Shared {
  flat?: number[][];
  quays?: ReadonlySet<number>;
  /** Streets alone, when `road` holds tracks too: nobody's front door is on a railway line. */
  street?: ArrayLike<number>;
  /** Streets and plots only: nature is left as it was. */
  bare?: boolean;
}
/** In slices: it may be put down at every `yield`. */
export function* levelling(
  h: ArrayLike<number>,
  road: ArrayLike<number>,
  at: ArrayLike<number>,
  size: number,
  water: number,
  { flat = [], quays = new Set(), street = road, bare = false }: Shared = {},
): Generator<void, Levelled, void> {
  const n = size * size,
    u = new Float32Array(n),
    kind = new Uint8Array(n),
    roads: number[] = [],
    plots = new Map<number, number[]>(),
    D = [-1, 1, -size, size];
  const near = (i: number, k: number) =>
    (k === 0 ? i % size > 0 : k === 1 ? i % size < size - 1 : k === 2 ? i >= size : i < n - size) ? i + D[k] : -1;
  for (let i = 0; i < n; i++) {
    u[i] = h[i];
    if (road[i]) {
      kind[i] = h[i] < water ? OVER : WAY;
      if (kind[i] === OVER) u[i] = water + 0.8;
      roads.push(i);
    } else if (at[i]) {
      kind[i] = PLOT;
      const l = plots.get(at[i]);
      if (l) l.push(i);
      else plots.set(at[i], [i]);
    }
  }
  // Streets that come down to a harbour are at the level of its quay.
  const pinned = new Uint8Array(n);
  for (const id of quays) {
    const l = plots.get(id);
    if (!l) continue;
    const wide = Math.round(Math.sqrt(l.length)),
      side = frontOf(street, l[0] % size, Math.floor(l[0] / size), wide, size);
    if (side < 0) continue;
    for (const i of rowBeside(l[0] % size, Math.floor(l[0] / size), wide, side as Side, size))
      if (i >= 0 && kind[i] === WAY) pinned[i] = 1;
  }
  // Who stands next to whom.
  const ids = [...plots.keys()].filter((id) => !quays.has(id)),
    order = new Map(ids.map((id, p) => [id, p])),
    ways = ids.map(() => new Set<number>()),
    beside = ids.map(() => new Set<number>()),
    mean = new Float32Array(ids.length),
    along = new Map<number, number[]>();
  ids.forEach((id, p) => {
    const l = plots.get(id)!;
    for (const i of l) {
      mean[p] += h[i] / l.length;
      for (let k = 0; k < 4; k++) {
        const j = near(i, k);
        if (j < 0 || at[j] === id) continue;
        if (kind[j] === WAY) ways[p].add(j);
        else if (kind[j] === PLOT && order.has(at[j])) beside[p].add(order.get(at[j])!);
      }
    }
    for (const j of ways[p]) along.set(j, [...(along.get(j) ?? []), p]);
  });
  yield;
  // Long profile: each cell tends to the mean of its neighbours along the street, and of the plots on both sides.
  const own = roads.map((i) => u[i]);
  for (let t = 0; t < PLANED; t++) {
    if (t % 8 === 0) yield;
    for (let p = 0; p < ids.length; p++) {
      let [s, c] = [0, 0];
      for (const j of ways[p]) {
        s += u[j];
        c++;
      }
      for (const q of beside[p]) {
        s += mean[q] * BACK;
        c += BACK;
      }
      if (c) mean[p] = s / c;
    }
    for (let q = 0; q < roads.length; q++) {
      const r = t & 1 ? roads.length - 1 - q : q,
        i = roads[r];
      let s = 0,
        c = 0;
      for (let k = 0; k < 4; k++) {
        const j = near(i, k);
        if (j >= 0 && road[j]) {
          s += u[j];
          c++;
        }
      }
      const l = along.get(i);
      if (c) {
        let m = s / c;
        if (l) {
          let v = 0;
          for (const p of l) v += mean[p] / l.length;
          m += (v - m) * TOGETHER;
        }
        u[i] = own[r] * ROAD_CLING + m * (1 - ROAD_CLING);
      }
      if (kind[i] === OVER) u[i] = Math.max(u[i], water + 0.6);
      if (pinned[i]) u[i] = water;
    }
    for (const g of flat) {
      const m = g.reduce((a, j) => a + u[j], 0) / g.length;
      for (const j of g) u[j] = m;
    }
  }
  yield;
  // A long bridge climbs a little towards its middle, and boats pass under.
  let shore = roads.filter((i) => kind[i] === WAY);
  const far = new Uint8Array(n);
  for (const i of shore) far[i] = 1;
  for (let d = 1; shore.length; d++) {
    const next: number[] = [];
    for (const i of shore)
      for (let k = 0; k < 4; k++) {
        const j = near(i, k);
        if (j < 0 || kind[j] !== OVER || far[j]) continue;
        far[j] = 1;
        if (!pinned[j]) u[j] += Math.min(d - 1, 8) * HUMP;
        next.push(j);
      }
    shore = next;
  }
  // Where somebody has worked: streets, and plots level with the street of their front, not with one that climbs beside.
  const fixed = new Uint8Array(n),
    loose: number[][] = [];
  for (const i of roads) if (kind[i] === WAY) fixed[i] = 1;
  for (const [id, l] of plots) {
    let s = 0,
      c = 0;
    const wide = Math.round(Math.sqrt(l.length)),
      side = frontOf(street, l[0] % size, Math.floor(l[0] / size), wide, size),
      only = side < 0 ? -1 : [3, 1, 2, 0][side];
    for (const i of l)
      for (let k = 0; k < 4; k++) {
        const j = near(i, k);
        if (j >= 0 && kind[j] === WAY && (only < 0 || (k === only && street[j]))) {
          s += u[j];
          c++;
        }
      }
    if (!c && !quays.has(id)) {
      loose.push(l);
      continue;
    }
    const v = quays.has(id) ? water : s / c;
    for (const i of l) {
      u[i] = v;
      fixed[i] = 1;
    }
  }
  yield;
  const land = (i: number) => h[i] >= water;
  if (!bare) banked(h, u, fixed, land, size);
  if (loose.length) {
    yield;
    // Those without a street stand on the ground as the works around have left it.
    for (const l of loose) {
      const v = l.reduce((a, i) => a + u[i], 0) / l.length;
      for (const i of l) {
        u[i] = v;
        fixed[i] = 1;
      }
    }
    if (!bare) banked(h, u, fixed, land, size);
  }
  return { u, kind };
}
/** Lays the banks: every other cell of land stays within reach of the closest works. */
function banked(h: ArrayLike<number>, u: Float32Array, fixed: Uint8Array, land: (i: number) => boolean, size: number) {
  const n = size * size,
    // For the highest and the lowest the earth may stand: level of the works that say so, and how far they are.
    from = [new Float32Array(n), new Float32Array(n)],
    away = [new Float32Array(n).fill(99), new Float32Array(n).fill(99)],
    ok = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    ok[i] = land(i) ? 1 : 0;
    if (!fixed[i]) continue;
    for (const w of [0, 1]) {
      from[w][i] = u[i];
      away[w][i] = 0;
    }
  }
  const pass = (i: number, x: number, y: number, way: number) => {
    if (!ok[i] || fixed[i]) return;
    for (let k = 0; k < 4; k++) {
      // Half of the eight neighbours at each pass: those already seen.
      const X = x + (k === 0 ? -way : (k - 2) * way),
        Y = y + (k === 0 ? 0 : -way);
      if (X < 0 || Y < 0 || X >= size || Y >= size) continue;
      const j = Y * size + X,
        step = X !== x && Y !== y ? 1.41 : 1;
      if (!ok[j]) continue;
      for (const w of [0, 1]) {
        const d = away[w][j] + step;
        if (d > WIDE) continue;
        const s = w ? 1 : -1;
        if (away[w][i] > WIDE || (from[w][j] - s * bank(d) - (from[w][i] - s * bank(away[w][i]))) * s > 0) {
          from[w][i] = from[w][j];
          away[w][i] = d;
        }
      }
    }
  };
  for (let t = 0; t < 2; t++) {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) pass(y * size + x, x, y, 1);
    for (let y = size - 1; y >= 0; y--) for (let x = size - 1; x >= 0; x--) pass(y * size + x, x, y, -1);
  }
  for (let i = 0; i < n; i++) {
    if (fixed[i] || !ok[i] || away[0][i] > WIDE) continue;
    const top = from[0][i] + bank(away[0][i]),
      low = from[1][i] - bank(away[1][i]);
    // Squeezed between two streets at different levels: halfway.
    u[i] = low > top ? (low + top) / 2 : Math.min(top, Math.max(low, h[i]));
  }
}

/** What it takes to settle a building somewhere. */
export interface Groundwork {
  /** Earth to dig out and to bring, in steps of height on one cell. */
  down: number;
  up: number;
  /** Tallest retaining wall, and length of all of them times their height, in steps. */
  wall: number;
  walls: number;
  /** Deepest cut or highest fill under the building itself, in steps. */
  depth: number;
  /** Level of its floor, in steps. */
  level: number;
}
/** Around a plot, as far as its works can be felt. */
const ROUND = 13;
/** Free corner for a building that does not exist yet, in the numbers of `at`. */
const NEWCOMER = 2 ** 31 - 1;
interface Lie {
  height: ArrayLike<number>;
  road: ArrayLike<number>;
  rail?: ArrayLike<number>;
  at: ArrayLike<number>;
}
/**
 * Is a plot too steep to build on? The same answer as `unfit`, for those who try hundreds of them: nothing is counted, and
 * where the land hardly moves there is nothing to work out.
 */
export function steepAt(m: Lie, x: number, y: number, n: number): boolean {
  let [lo, hi] = [99, 0];
  for (let b = Math.max(0, y - AROUND); b < Math.min(MAP, y + n + AROUND); b++)
    for (let a = Math.max(0, x - AROUND); a < Math.min(MAP, x + n + AROUND); a++) {
      const h = Math.max(WATER, m.height[b * MAP + a]);
      if (h < lo) lo = h;
      if (h > hi) hi = h;
    }
  return hi - lo > MAX_WALL && !!unfit(groundwork(m, x, y, n, true), n);
}
/** How far from a plot the land may still tilt its streets, in cells. */
const AROUND = 6;
/**
 * Ground works for a plot of `n` cells a side: the region around it is levelled without it, then with it. `quick`: how
 * steep it is, without the earth to move.
 */
export function groundwork(m: Lie, x: number, y: number, n: number, quick = false): Groundwork {
  const side = n + ROUND * 2,
    [x0, y0] = [x - ROUND, y - ROUND],
    N = side * side,
    h = new Float32Array(N),
    way = new Uint8Array(N),
    street = new Uint8Array(N),
    at = new Float64Array(N);
  for (let b = 0; b < side; b++)
    for (let a = 0; a < side; a++) {
      const k = b * side + a,
        // The land goes on beyond the edge, as on its last cell.
        [X, Y] = [Math.min(MAP - 1, Math.max(0, x0 + a)), Math.min(MAP - 1, Math.max(0, y0 + b))],
        i = Y * MAP + X;
      h[k] = m.height[i];
      if (X !== x0 + a || Y !== y0 + b) continue;
      street[k] = m.road[i];
      way[k] = m.road[i] || m.rail?.[i] ? 1 : 0;
      at[k] = m.at[i];
    }
  const run = () => {
    const g = levelling(h, way, at, side, WATER, { street, bare: quick });
    for (;;) {
      const r = g.next();
      if (r.done) return r.value.u;
    }
  };
  const before = quick ? null : run(),
    mine: number[] = [];
  for (let b = 0; b < n; b++)
    for (let a = 0; a < n; a++) {
      const k = (ROUND + b) * side + ROUND + a;
      mine.push(k);
      at[k] = NEWCOMER;
    }
  const after = run(),
    level = after[mine[0]],
    out: Groundwork = { down: 0, up: 0, wall: 0, walls: 0, depth: 0, level };
  for (let k = 0; before && k < N; k++) {
    const d = after[k] - before[k];
    // Less than half a metre is a day of rake.
    if (Math.abs(d) < 0.1 || h[k] < WATER) continue;
    if (d > 0) out.up += d;
    else out.down -= d;
  }
  for (const k of mine) {
    out.depth = Math.max(out.depth, Math.abs(level - h[k]));
    for (const d of [-1, 1, -side, side]) {
      const j = k + d;
      if (at[j] === NEWCOMER || h[j] < WATER || (quick && !way[j] && !at[j])) continue;
      // A bank takes half of a cell of nature; a street or a neighbour gives nothing away.
      const gap = Math.abs(after[j] - level) - (way[j] || at[j] ? 0.15 : 1.1);
      if (gap <= 0.05) continue;
      out.wall = Math.max(out.wall, gap);
      out.walls += gap;
    }
  }
  return out;
}
/** Tallest retaining wall anybody builds under a house, in steps: eight metres. */
export const MAX_WALL = 1.7;
/** Deepest cut or highest fill under a building of `n` cells a side: the bigger the works, the bigger the machines. */
export const maxDepth = (n: number) => (n > 4 ? 7 : n > 2 ? 5 : 3.5);
/** Price of a retaining wall one cell long and one step high. */
const MASONRY = 60;
/** What the earthworks of a building add to its price, and what is left on the spoil heap of the town. */
export function groundBill(g: Groundwork, heap: number) {
  const { cost, soil } = earthBill(heap, Math.round(g.up), Math.round(g.down));
  return { cost: Math.round(cost + g.walls * MASONRY), soil };
}
/** One step of height, in metres. */
export const STEP_M = HS * CELL_M;
/** Those who come for the slope itself, and dig their own way into it. */
const CLIMBERS = new Set<BType>(['ski', 'trail', 'lookout', 'mine', 'quarry']);
/** Why nobody would build there, or ''. */
export function unfit(g: Groundwork, n: number, t?: BType): string {
  if (t && CLIMBERS.has(t)) return '';
  if (g.wall > MAX_WALL)
    return `Trop raide : il faudrait un mur de soutènement de ${Math.round(g.wall * STEP_M)} m. Aplanissez d’abord`;
  if (g.depth > maxDepth(n))
    return `Trop raide : il faudrait ${g.up > g.down ? 'remblayer' : 'creuser'} sur ${Math.round(g.depth * STEP_M)} m. Aplanissez d’abord`;
  return '';
}
