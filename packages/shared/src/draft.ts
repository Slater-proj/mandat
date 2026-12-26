/**
 * The drafting table: roads and tracks laid out point by point before anything is dug, with what they cross and climb.
 * A pure reading of the map: the browser shows it, the server builds it.
 */
import { heightOf, type Network, type Pass, type Plan, planCost, planMotorway, planStreet } from './carriage.ts';
import { HIGHWAY } from './catalog.ts';
import { CELL_M, cx, cy, inMap, WATER } from './constants.ts';
import { DECK, extend, MAX_COURSE, trace } from './course.ts';
import { lift, steepest, tooSteep } from './relief.ts';

// --- Lines through points -------------------------------------------------------------------------
export const WEAVES = {
  smooth: { name: 'Souple', desc: 'Une seule courbe naturelle passe par tous vos points.' },
  line: { name: 'Droit', desc: 'Va d’un point à l’autre au plus court.' },
  square: { name: 'Équerre', desc: 'Suit le quadrillage, avec des virages du rayon choisi.' },
  lace: { name: 'Lacets', desc: 'Monte en douceur d’un point à l’autre, comme une route de montagne.' },
} as const;
export type Weave = keyof typeof WEAVES;
export const WEAVE_KEYS = Object.keys(WEAVES) as Weave[];
/** More points than this and the plan is a scribble. */
export const MAX_NODES = 40;

type P = [number, number];
/** Between `b` and `c`, a curve that never overshoots nor loops, whatever the distance between the points. */
function bow(a: P, b: P, c: P, d: P, u: number): P {
  const gap = (p: P, q: P) => Math.max(1e-4, Math.hypot(q[0] - p[0], q[1] - p[1]) ** 0.5),
    [t1, t2] = [gap(a, b), gap(a, b) + gap(b, c)],
    t3 = t2 + gap(c, d),
    t = t1 + (t2 - t1) * u,
    mix = (p: P, q: P, s: number, e: number): P => {
      const k = (t - s) / (e - s);
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    },
    [A, B, C] = [mix(a, b, 0, t1), mix(b, c, t1, t2), mix(c, d, t2, t3)];
  return mix(mix(A, B, 0, t2), mix(B, C, t1, t3), t1, t2);
}
/**
 * Cells of the line through these points, side by side, each only once. `bend`: radius of the square corners. `lace`:
 * gentlest way between two cells, for whoever knows the relief.
 */
export function weave(
  nodes: readonly number[],
  how: Weave,
  bend = 0,
  lace?: (a: number, b: number) => number[],
): number[] {
  if (nodes.length < 2) return [...nodes];
  const l: number[] = [],
    at = nodes.map((i): P => [cx(i), cy(i)]);
  extend(l, ...at[0]);
  for (let k = 1; k < at.length; k++) {
    const [b, c] = [at[k - 1], at[k]];
    if (how === 'square') {
      const n = l.length,
        // Leaves the way it came: a corner on the point itself would be a double bend.
        wide = Math.abs(c[0] - b[0]) >= Math.abs(c[1] - b[1]),
        came = n > 1 ? (cx(l[n - 1]) !== cx(l[n - 2]) ? 'x' : 'y') : wide ? 'x' : 'y';
      for (const i of trace('corner', b[0], b[1], c[0], c[1], bend, wide !== (came === 'x'))) extend(l, cx(i), cy(i));
    } else if (how === 'lace' && lace) for (const i of lace(nodes[k - 1], nodes[k])) extend(l, cx(i), cy(i));
    else if (how === 'line' || how === 'lace' || at.length < 3) extend(l, ...c);
    else {
      // Beyond both ends the line goes on as it started.
      const a = at[k - 2] ?? [b[0] * 2 - c[0], b[1] * 2 - c[1]],
        d = at[k + 1] ?? [c[0] * 2 - b[0], c[1] * 2 - b[1]],
        n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 3);
      for (let q = 1; q < n; q++) {
        const [x, y] = bow(a, b, c, d, q / n).map(Math.round);
        if (inMap(x, y)) extend(l, x, y);
      }
      extend(l, ...c);
    }
  }
  return [...new Set(l)];
}
/** Where a new point goes in the list for a place on the line: between the two points it lies between. */
export function between(nodes: readonly number[], path: readonly number[], at: number): number {
  const k = path.indexOf(at);
  if (k < 0) return nodes.length;
  const n = nodes.findIndex((i) => path.indexOf(i) > k);
  return n < 0 ? nodes.length : n;
}

// --- What a line will cost and meet ----------------------------------------------------------------
/** Height of a bridge above the street it crosses, in metres. */
export const BRIDGE_M = 7;
export interface Study {
  plan: Plan | null;
  /** In metres. */
  length: number;
  bridge: number;
  tunnel: number;
  water: number;
  /** Steepest stretch once the road is built, in per cent. */
  slope: number;
  climb: number;
  trees: number;
  cost: number;
  why: string;
  /** Ground and road, in metres above the sea, cell after cell. */
  ground: number[];
  deck: number[];
}
/** Reads the ground under a line of road. `level` 0: a railway, whose price is worked out elsewhere. */
export function study(
  l: readonly number[],
  level: number,
  pass: Pass,
  q: Network,
  height: ArrayLike<number>,
  tree: ArrayLike<number>,
): Study {
  const plan =
      l.length > 1 && level
        ? level === HIGHWAY
          ? planMotorway([...l], pass, q)
          : planStreet([...l], level, pass, q)
        : null,
    up = new Map((plan?.up ?? []).map(([i, s]) => [i, heightOf(s)])),
    ground = l.map((i) => (lift(Math.max(height[i], WATER - 1)) - lift(WATER)) * CELL_M),
    // A bridge holds its height between its two ends, however deep the valley.
    deck = l.map((i, k) => {
      const h = up.get(i) ?? 0;
      return q.wet(i) && !h ? BRIDGE_M * 0.4 : ground[k] + (h / DECK) * BRIDGE_M;
    });
  const slope = steepest(l, height, (i) => up.has(i));
  let climb = 0;
  for (let k = 1; k < l.length; k++) climb += Math.max(0, deck[k] - deck[k - 1]);
  const M = (f: (i: number) => boolean) => l.filter(f).length * CELL_M;
  return {
    plan,
    length: Math.max(0, l.length - 1) * CELL_M,
    bridge: M((i) => (up.get(i) ?? 0) > 0),
    tunnel: M((i) => (up.get(i) ?? 0) < 0),
    water: M((i) => q.wet(i) && !up.get(i)),
    slope,
    climb: Math.round(climb),
    trees: l.filter((i) => tree[i] > 0 && (up.get(i) ?? 0) <= 0 && !q.road[i]).length,
    cost: plan && !plan.why ? planCost(plan, q) : 0,
    why:
      l.length > MAX_COURSE
        ? `Trop long : ${(MAX_COURSE * CELL_M) / 1000} km au plus d’un seul tenant`
        : plan?.why || (level ? tooSteep(slope) : ''),
    ground,
    deck,
  };
}
