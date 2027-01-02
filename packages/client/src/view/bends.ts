/**
 * The map is a grid, the streets are not. A road is drawn, and driven, along the running average of the cells it goes
 * through: a staircase becomes a straight diagonal, a corner a bend, and open country lets the bend grow wider.
 * Whoever draws a road and whoever drives on it read the same line, so nobody leaves the tarmac.
 */
import { CELLS, cx, cy, DECK, estate, heightOf, inMap, MAP, nextNode, oneWay } from '@mandat/shared';
import { S } from '../state.ts';

/** Height of a viaduct above the ground, in cells. */
export const RISE = 0.66;
/** Longest half-window of the average, in cells, where nothing stands beside the road. */
const WIDE = 5,
  /** Half-window in town: the corner stays round, and the pavement keeps its width on both sides of it. */
  TOWN = 0.7,
  /** How much the window grows from one cell to the next. Any faster, and the edges of the road would wave. */
  EASE = 0.35,
  /** Unbuilt stretch, in cells, that a pavement crosses rather than stop and start again. */
  GAP = 7;
const D = [1, -1, MAP, -MAP];

/** Half-window of the average around each cell, on both levels, then for tracks. */
export const soft = new Float32Array(CELLS * 2).fill(TOWN);
export const softRail = new Float32Array(CELLS).fill(1);
/** Junctions: their pavement has square corners, whatever the streets do further on. */
const knots = new Uint8Array(CELLS);
/** Half-window of whoever turns at a junction: they go straight up to there. */
const CORNER = 0.62;
/** Cells crossed by a road or a track that belongs to a neighbouring cell: nothing may grow there. */
export const covered = new Uint8Array(CELLS);
/** Crossroads laid out as roundabouts, where the town has chosen them and where one fits. */
export const rings = new Uint8Array(CELLS);
/** Streets with something built beside them get a pavement. */
export const paved = new Uint8Array(CELLS);

const beside = (i: number, k: number) => {
  const x = i % MAP;
  return (k === 0 && x === MAP - 1) || (k === 1 && x === 0) || i + D[k] < 0 || i + D[k] >= CELLS ? -1 : i + D[k];
};
/** What a cell of road leads to. `CELLS + i` is the viaduct above cell `i`. */
export function ways(n: number): number[] {
  const r: number[] = [];
  for (let k = 0; k < 4; k++) {
    const j = nextNode(S, n, k);
    if (j >= 0) r.push(j);
  }
  return r;
}
/** A carriageway of a motorway, on either level. */
export const motor = (n: number) => oneWay(S, n);
/** Height above the ground of the way through a node, in cells. Below zero in a tunnel. */
export const lift = (n: number) => (n >= CELLS ? (heightOf(S.span[n - CELLS]) / DECK) * RISE : 0);
export function tracksFrom(i: number): number[] {
  const r: number[] = [];
  for (let k = 0; k < 4; k++) {
    const j = beside(i, k);
    if (j >= 0 && S.rail[j]) r.push(j);
  }
  return r;
}
/** Every stretch between two junctions, as a list of cells. A ring without any junction comes back to its start. */
export function stretches(all: number[], next: (n: number) => number[]): number[][] {
  const out: number[][] = [],
    done = new Set<number>(),
    knot = (n: number) => next(n).length !== 2,
    walk = (a: number, b: number) => {
      const l = [a, b];
      while (!knot(l[l.length - 1]) && l[l.length - 1] !== a) {
        const at = l[l.length - 1],
          from = l[l.length - 2],
          to = next(at).find((n) => n !== from);
        if (to === undefined) break;
        l.push(to);
      }
      for (const n of l) done.add(n);
      return l;
    };
  for (const n of all) {
    if (!knot(n)) continue;
    done.add(n);
    for (const m of next(n)) {
      const l = walk(n, m),
        z = l[l.length - 1];
      // Seen from both ends: kept once.
      if (n < z || (n === z && l[1] <= l[l.length - 2])) out.push(l);
    }
  }
  for (const n of all) if (!done.has(n)) out.push(walk(n, next(n)[0]));
  return out;
}
/** Distance to the closest junction or built-up cell decides how freely a road may cut its corners. */
function spread(
  out: Float32Array,
  all: number[],
  next: (n: number) => number[],
  tight: (n: number) => boolean,
  /** Smallest half-window at a cell. */
  least: (n: number) => number,
) {
  const far = new Map<number, number>(),
    q: number[] = [];
  for (const n of all)
    if (next(n).length !== 2 || tight(n)) {
      far.set(n, 0);
      q.push(n);
    }
  for (let a = 0; a < q.length; a++) {
    const d = far.get(q[a])!;
    if (d > WIDE / EASE) continue;
    for (const m of next(q[a]))
      if (!far.has(m)) {
        far.set(m, d + 1);
        q.push(m);
      }
  }
  out.fill(least(-1));
  for (const n of all) out[n] = Math.min(WIDE, least(n) + (far.get(n) ?? WIDE / EASE) * EASE);
}
/** To be called whenever roads, tracks or buildings change, before anything reads a bend. */
export function survey() {
  epoch++;
  const roads: number[] = [],
    tracks: number[] = [];
  paved.fill(0);
  covered.fill(0);
  for (let i = 0; i < CELLS; i++) {
    if (S.road[i]) roads.push(i);
    if (S.span[i]) roads.push(CELLS + i);
    if (S.rail[i]) tracks.push(i);
    if (S.at[i])
      for (let y = -1; y < 2; y++)
        for (let x = -1; x < 2; x++) if (inMap(cx(i) + x, cy(i) + y)) paved[i + y * MAP + x] = 1;
  }
  // A pavement that stops for a few empty plots and starts again further on is no pavement.
  for (const p of stretches(
    roads.filter((n) => n < CELLS),
    ways,
  )) {
    let last = -1;
    for (let k = 0; k < p.length; k++) {
      if (p[k] >= CELLS || S.h[p[k]] < 3) last = -1;
      else if (paved[p[k]]) {
        if (last >= 0 && k - last <= GAP) for (let q = last + 1; q < k; q++) paved[p[q]] = 1;
        last = k;
      }
    }
  }
  // Trams cannot go round, trains even less, and two rings side by side would touch.
  const tram = new Set<number>(),
    asked = S.cities.map((c) => c.policies.includes('roundabouts'));
  for (const l of S.lines)
    if (l.k === 'tram')
      for (let k = 1; k < l.p.length; k++) {
        const [a, b] = [l.p[k - 1], l.p[k]],
          n = Math.max(Math.abs(cx(b) - cx(a)), Math.abs(cy(b) - cy(a))),
          step = n ? (b - a) / n : 0;
        for (let q = 0; q <= n; q++) tram.add(a + step * q);
      }
  rings.fill(0);
  const streets = { road: S.road, surf: S.surf, lanes: S },
    home = (i: number) => S.buildings.get(S.at[i])?.type === 'res';
  for (const i of roads) {
    if (
      i >= CELLS ||
      !(asked[S.owner[i] - 1] || estate(streets, i, home)) ||
      S.road[i] > 2 ||
      S.rail[i] ||
      S.span[i] ||
      S.h[i] < 3 ||
      tram.has(i)
    )
      continue;
    const l = ways(i);
    if (l.length < 3 || l.some((n) => n >= CELLS || S.road[n] > 2 || S.rail[n] || rings[n] || ways(n).length > 2))
      continue;
    rings[i] = 1;
  }
  const turning = (next: (n: number) => number[]) => (n: number) => {
      const l = next(n);
      return l.length === 2 && cx(l[0] % CELLS) !== cx(l[1] % CELLS) && cy(l[0] % CELLS) !== cy(l[1] % CELLS);
    },
    turns = turning(ways),
    steer = turning(tracksFrom),
    // A regular staircase: the mean over exactly two steps is a straight line, over any other length it sways.
    regular = (t: (n: number) => boolean, next: (n: number) => number[]) => (n: number) => t(n) && next(n).every(t),
    even = regular(turns, ways),
    evenRail = regular(steer, tracksFrom),
    // A staircase of streets needs the wider window, or it would swing from side to side.
    stairs = new Set(roads.filter((n) => turns(n) && ways(n).some(turns)));
  // A lone corner between two straight stretches was asked for: it stays as short as it was drawn.
  const lone = new Set(roads.filter((n) => turns(n) && !stairs.has(n)));
  for (const n of [...stairs]) for (const m of ways(n)) stairs.add(m);
  spread(
    soft,
    roads,
    ways,
    (n) => paved[n % CELLS] > 0 || S.h[n % CELLS] < 3 || lone.has(n) || even(n),
    (n) => (stairs.has(n) ? 1 : TOWN),
  );
  spread(
    softRail,
    tracks,
    tracksFrom,
    (n) => paved[n] > 0 || S.road[n] > 0 || evenRail(n),
    () => 1,
  );
  knots.fill(0);
  for (const n of roads) if (n < CELLS && ways(n).length > 2) knots[n] = 1;
  return { roads, tracks };
}

/** Four cells of street in a square are one open space, not four crossroads. */
export const plaza = (i: number) =>
  !motor(i) &&
  [-1, 1].some((dx) =>
    [-1, 1].some((dz) =>
      [
        [dx, 0],
        [0, dz],
        [dx, dz],
      ].every(([a, b]) => inMap(cx(i) + a, cy(i) + b) && S.road[i + a + b * MAP] > 0 && !motor(i + a + b * MAP)),
    ),
  );
/** Length of a route given by its corners. */
export function length(p: number[]) {
  let L = 0;
  const long = measure(p).span;
  for (let k = 1; k < p.length; k++) L += long[k];
  return L;
}
const X = (n: number) => cx(n % CELLS),
  Y = (n: number) => cy(n % CELLS),
  span = (p: number[], k: number) => Math.hypot(X(p[k]) - X(p[k - 1]), Y(p[k]) - Y(p[k - 1]));

export interface Spot {
  /** Centre of the road, in world units. */
  x: number;
  z: number;
  /** Unit vector along the way. */
  dx: number;
  dz: number;
  /** Height above the ground. */
  up: number;
}
/** A route once measured: this is asked for hundreds of times per picture for each vehicle. */
interface Measured {
  /** Corners it had, and the last of them: a route that has changed since is measured again. */
  n: number;
  end: number;
  /** Length of each stretch, `span[k]` leading to corner `k`. */
  span: Float64Array;
  /** Every cell it goes through, one per whole distance. */
  cells: Int32Array;
  /** The last points asked for, and in which state of the map: a car at rest asks for the same ones at every picture. */
  spots: { d: number; how: number; spot: Spot }[];
  next: number;
  at: number;
}
/** Goes up each time the streets change. */
let epoch = 0;
const KEPT = 12;
const measured = new WeakMap<number[], Measured>();
function measure(p: number[]): Measured {
  const old = measured.get(p);
  if (old && old.n === p.length && old.end === p[p.length - 1]) return old;
  const long = new Float64Array(p.length),
    cells = [p[0]];
  for (let k = 1; k < p.length; k++) {
    long[k] = span(p, k);
    const n = Math.round(long[k]);
    for (let q = 1; q <= n; q++) {
      const f = q / n,
        i =
          Math.round(Y(p[k - 1]) + (Y(p[k]) - Y(p[k - 1])) * f) * MAP +
          Math.round(X(p[k - 1]) + (X(p[k]) - X(p[k - 1])) * f),
        high = f === 1 ? p[k] >= CELLS : p[k] >= CELLS && p[k - 1] >= CELLS;
      cells.push(high ? CELLS + i : i);
    }
  }
  const m = {
    n: p.length,
    end: p[p.length - 1],
    span: long,
    cells: Int32Array.from(cells),
    spots: [],
    next: 0,
    at: epoch,
  };
  measured.set(p, m);
  return m;
}
/** Every cell of a route, one after the other. */
export const cellsOf = (p: number[]): ArrayLike<number> => measure(p).cells;
/** Cell of a route at a whole distance from its start. */
export function cellAt(p: number[], d: number): number {
  const { cells } = measure(p);
  return cells[Math.max(0, Math.min(cells.length - 1, Math.round(d)))];
}
/** `wheels`: for vehicles. Where a route really passes at distance `d`: the mean of the cells before and after. `open` for a flight or a ship. */
export function bend(p: number[], d: number, rail = false, wheels = false): Readonly<Spot> {
  const m = measure(p),
    how = (rail ? 1 : 0) + (wheels ? 2 : 0);
  if (m.at !== epoch) {
    m.at = epoch;
    m.spots.length = m.next = 0;
  }
  for (const q of m.spots) if (q.d === d && q.how === how) return q.spot;
  const spot = curve(p, d, rail, wheels);
  m.spots[m.next] = { d, how, spot };
  m.next = (m.next + 1) % KEPT;
  return spot;
}
function curve(p: number[], d: number, rail: boolean, wheels: boolean): Spot {
  if (p.length < 2) return { x: X(p[0]) + 0.5, z: Y(p[0]) + 0.5, dx: 0, dz: 1, up: lift(p[0]) };
  // Looked up once: this runs thousands of times per picture.
  const { cells, span: long } = measure(p),
    last = cells.length - 1,
    cell = (k: number) => cells[Math.max(0, Math.min(last, k))],
    f0 = Math.floor(d),
    t = d - f0,
    A = cell(f0),
    B = cell(f0 + 1),
    // Nobody cuts the corner of a roundabout: vehicles reach it straight, see `ringAt`.
    tight = (n: number) => (wheels && n < CELLS && rings[n] ? 0.02 : soft[n]),
    ring = wheels && ((A < CELLS && rings[A]) || (B < CELLS && rings[B])),
    from = (n: number) => (rail ? softRail[n % CELLS] : soft[n]),
    // Turning from one street into another keeps off the corner of the pavement.
    turns = (k: number, n: number) => {
      if (!wheels || rail || n >= CELLS || !knots[n]) return 9;
      const [q, o] = [cell(k - 1), cell(k + 1)];
      return X(q) !== X(o) && Y(q) !== Y(o) ? Math.max(CORNER, Math.abs(d - k)) : 9;
    },
    // The window changes without a jerk (cubic B-spline): a jerk here is a kink in the road.
    w = ring
      ? tight(A) * (1 - t) + tight(B) * t
      : Math.min(
          turns(f0, A),
          turns(f0 + 1, B),
          (from(cell(f0 - 1)) * (1 - t) ** 3 +
            from(A) * (3 * t ** 3 - 6 * t * t + 4) +
            from(B) * (3 * (1 - t) ** 3 - 6 * (1 - t) ** 2 + 4) +
            from(cell(f0 + 2)) * t ** 3) /
            6,
        ),
    a = d - w,
    b = d + w;
  let s = 0,
    sx = 0,
    sz = 0,
    ax = 0,
    az = 0,
    bx = 0,
    bz = 0;
  for (let k = 1; k < p.length; k++) {
    // Far behind: nothing of it is in the window.
    if (k < p.length - 1 && s + (long[k] || 1) < a) {
      s += long[k] || 1;
      continue;
    }
    const x = X(p[k - 1]),
      z = Y(p[k - 1]),
      n = long[k] || 1,
      ux = (X(p[k]) - x) / n,
      uz = (Y(p[k]) - z) / n,
      // Beyond its ends a route goes straight on.
      lo = k === 1 ? -1e6 : s,
      hi = k === p.length - 1 ? 1e6 : s + n,
      since = Math.max(a, lo),
      till = Math.min(b, hi);
    if (a >= lo && a <= hi) {
      ax = x + ux * (a - s);
      az = z + uz * (a - s);
    }
    if (b >= lo && b <= hi) {
      bx = x + ux * (b - s);
      bz = z + uz * (b - s);
    }
    if (till > since) {
      const m = (since + till) / 2 - s;
      sx += (x + ux * m) * (till - since);
      sz += (z + uz * m) * (till - since);
    }
    s += n;
    if (s > b) break;
  }
  const L = Math.hypot(bx - ax, bz - az) || 1;
  let up = 0;
  if (A >= CELLS || B >= CELLS) {
    const Z = cell(f0 - 1),
      C = cell(f0 + 2),
      g = (q: number) =>
        q < 0
          ? lift(Z) * -q + lift(A) * (1 + q)
          : q < 1
            ? lift(A) * (1 - q) + lift(B) * q
            : lift(B) * (2 - q) + lift(C) * (q - 1);
    up = (g(t - 0.5) + 2 * g(t) + g(t + 0.5)) / 4;
    // Digging starts at the edge of its cell, not before: the ground is still whole up to there.
    if (up < 0) up = Math.min(0, (up + RISE * 0.13) / 0.87);
  }
  return { x: sx / (2 * w) + 0.5, z: sz / (2 * w) + 0.5, dx: (bx - ax) / L, dz: (bz - az) / L, up };
}
