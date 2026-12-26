/** Drawing roads and tracks: straight, bent, curved or by hand. What crosses what is settled in carriage.ts. */
import { cx, cy, idx, MAP } from './constants.ts';
import { legs } from './edit.ts';
import { EASY, lift } from './relief.ts';

export const SHAPES = {
  corner: {
    name: 'Virage',
    desc: 'Deux lignes droites et un virage, du coude serré à la grande courbe. Réglez-le avec la molette pendant le tracé.',
  },
  line: { name: 'Direct', desc: 'Au plus court, en diagonale si besoin.' },
  curve: { name: 'Courbe', desc: 'Un seul grand virage régulier entre les deux points.' },
  climb: { name: 'Lacets', desc: 'Suit la pente et monte en douceur, comme une route de montagne.' },
  free: { name: 'Libre', desc: 'Suit exactement votre geste.' },
} as const;
export type Shape = keyof typeof SHAPES;
export const SHAPE_KEYS = Object.keys(SHAPES) as Shape[];
/** Widest bend one may ask for, in cells. Beyond the length of the shorter side it changes nothing. */
export const MAX_BEND = 40;
/** Longest line drawn in one go, in cells. */
export const MAX_COURSE = 700;

/** Appends cells up to (x, y), one side at a time: a road never jumps across a corner. */
export function extend(l: number[], x: number, y: number) {
  if (!l.length) {
    l.push(idx(x, y));
    return;
  }
  let a = cx(l[l.length - 1]),
    b = cy(l[l.length - 1]);
  const dx = Math.abs(x - a),
    dy = Math.abs(y - b),
    sx = Math.sign(x - a),
    sy = Math.sign(y - b);
  for (let i = 0, j = 0; i < dx || j < dy; ) {
    if ((2 * i + 1) * dy <= (2 * j + 1) * dx && i < dx) {
      a += sx;
      i++;
    } else {
      b += sy;
      j++;
    }
    const c = idx(a, b);
    // Going back over one's own steps erases them.
    if (l[l.length - 2] === c) l.pop();
    else l.push(c);
  }
}
/**
 * Two straight stretches joined by a quarter of a circle of radius `r`. `turn`: leaves along the shorter side instead of
 * the longer one, which puts the bend on the other side of the line between both points.
 */
function rounded(x0: number, y0: number, x1: number, y1: number, r: number, turn: boolean): number[] {
  const [dx, dy] = [x1 - x0, y1 - y0],
    [w, h] = [Math.abs(dx), Math.abs(dy)],
    wide = w >= h !== turn,
    R = Math.min(r, w, h),
    [sx, sy] = [Math.sign(dx), Math.sign(dy)],
    // Corner of the square angle, and centre of the arc that rounds it.
    [qx, qy] = wide ? [x1, y0] : [x0, y1],
    [ox, oy] = wide ? [qx - sx * R, qy + sy * R] : [qx + sx * R, qy - sy * R],
    l: number[] = [];
  extend(l, x0, y0);
  if (wide) extend(l, qx - sx * R, qy);
  else extend(l, qx, qy - sy * R);
  for (let k = 1, n = Math.max(1, R * 4); R > 0 && k < n; k++) {
    const a = ((k / n) * Math.PI) / 2,
      [c, s] = [Math.cos(a), Math.sin(a)];
    if (wide) extend(l, Math.round(ox + sx * R * s), Math.round(oy - sy * R * c));
    else extend(l, Math.round(ox - sx * R * c), Math.round(oy + sy * R * s));
  }
  if (!R) extend(l, qx, qy);
  extend(l, x1, y1);
  return l;
}
/** Cells of a line drawn between two points. */
export function trace(shape: Shape, x0: number, y0: number, x1: number, y1: number, r = 0, turn = false): number[] {
  if (shape === 'corner' && (r || turn)) return rounded(x0, y0, x1, y1, r, turn);
  if (shape === 'corner' || shape === 'free' || shape === 'climb')
    return legs(x0, y0, x1, y1).map(([x, y]) => idx(x, y));
  const l: number[] = [];
  extend(l, x0, y0);
  if (shape === 'curve') {
    // Leaves along the longer side, arrives along the other one.
    const wide = Math.abs(x1 - x0) >= Math.abs(y1 - y0),
      qx = wide ? x1 : x0,
      qy = wide ? y0 : y1,
      n = Math.abs(x1 - x0) + Math.abs(y1 - y0);
    for (let k = 1; k < n; k++) {
      const t = k / n,
        u = 1 - t;
      extend(
        l,
        Math.round(u * u * x0 + 2 * u * t * qx + t * t * x1),
        Math.round(u * u * y0 + 2 * u * t * qy + t * t * y1),
      );
    }
  }
  extend(l, x1, y1);
  return l;
}
/** How far around the two points a mountain road may wander, in cells: a little, and as far as it needs to climb. */
const WANDER = 12,
  FAR = 34,
  /** Cells since the last change of level a road remembers. Beyond that it has rested long enough for any step. */
  REST = 6,
  FOUR = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ] as const;
/**
 * A mountain road: the gentlest way up from one point to another. It spreads every step over the cells before it, turns
 * back on itself rather than climb too fast, prefers bends to walls, and goes around whatever is in the way. Straight
 * legs when there is no way through. `shy`: what it costs to come here all the same, such as along a brook.
 */
export function climb(
  height: ArrayLike<number>,
  busy: (i: number) => boolean,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  shy: (i: number) => number = () => 0,
): number[] {
  // Two legs side by side would melt into one steep street: the later one is pushed away until none touch.
  const shut = new Map<number, number>();
  let best = trace('corner', x0, y0, x1, y1),
    least = Number.POSITIVE_INFINITY;
  for (let t = 0; t < 12 && least; t++) {
    const l = ascent(height, busy, x0, y0, x1, y1, (i) => shy(i) + (shut.get(i) ?? 0));
    if (!l) break;
    const at = new Map(l.map((i, k) => [i, k]));
    let touch = 0;
    l.forEach((i, k) => {
      for (const [a, b] of FOUR) {
        const q = at.get(idx(cx(i) + a, cy(i) + b));
        if (q === undefined || q < k + 2) continue;
        touch++;
        for (const j of [i, l[q]]) shut.set(j, (shut.get(j) ?? 0) + (j === i ? 1 : 4));
      }
    });
    if (touch < least) [best, least] = [l, touch];
  }
  return least ? straightened(best) : best;
}
/** Small kinks whose two ends touch are cut through: the cells in between would only make a blot of tarmac. */
function straightened(l: number[]): number[] {
  const o: number[] = [];
  for (let k = 0; k < l.length; k++) {
    o.push(l[k]);
    for (let q = Math.min(l.length - 1, k + 7); q > k + 1; q--)
      if (Math.abs(cx(l[q]) - cx(l[k])) + Math.abs(cy(l[q]) - cy(l[k])) === 1) {
        k = q - 1;
        break;
      }
  }
  // Cutting one kink may bring two others together.
  return o.length < l.length ? straightened(o) : o;
}
function ascent(
  height: ArrayLike<number>,
  busy: (i: number) => boolean,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  shy: (i: number) => number,
): number[] | null {
  const up = Math.abs(lift(height[idx(x1, y1)]) - lift(height[idx(x0, y0)])),
    // Cells it lacks to go up gently, spent on both sides.
    lack = (up * 100) / EASY - Math.abs(x1 - x0) - Math.abs(y1 - y0),
    M = Math.round(Math.min(FAR, WANDER + Math.max(0, lack) / 4)),
    X = Math.max(0, Math.min(x0, x1) - M),
    Y = Math.max(0, Math.min(y0, y1) - M),
    W = Math.min(MAP - 1, Math.max(x0, x1) + M) - X + 1,
    H = Math.min(MAP - 1, Math.max(y0, y1) + M) - Y + 1,
    // One state per cell, direction of arrival, and cells since the last change of level.
    each = 4 * REST,
    cost = new Float32Array(W * H * each).fill(1e9),
    back = new Int32Array(W * H * each).fill(-1),
    buckets: number[][] = [],
    push = (s: number, c: number, from: number) => {
      if (c >= cost[s]) return;
      cost[s] = c;
      back[s] = from;
      (buckets[Math.floor(c)] ??= []).push(s);
    },
    first = ((y0 - Y) * W + x0 - X) * each,
    goal = (y1 - Y) * W + x1 - X;
  for (let d = 0; d < 4; d++) push(first + d * REST, 0, -1);
  for (let k = 0; k < buckets.length; k++)
    for (const s of buckets[k] ?? []) {
      if (Math.floor(cost[s]) < k) continue; // reached by a better way since
      const at = Math.floor(s / each),
        rest = s % REST,
        dir = Math.floor((s % each) / REST),
        x = X + (at % W),
        y = Y + Math.floor(at / W);
      if (at === goal) {
        const l: number[] = [];
        for (let q = s; q >= 0; q = back[q]) {
          const c = Math.floor(q / each);
          l.push(idx(X + (c % W), Y + Math.floor(c / W)));
        }
        return l.reverse();
      }
      for (let d = 0; d < 4; d++) {
        if ((d + 2) % 4 === dir && at !== Math.floor(first / each)) continue;
        const a = x + FOUR[d][0],
          b = y + FOUR[d][1];
        if (a < X || b < Y || a >= X + W || b >= Y + H) continue;
        const to = (b - Y) * W + a - X,
          j = idx(a, b);
        if (busy(j) && to !== goal) continue;
        const rise = Math.abs(lift(height[j]) - lift(height[idx(x, y)])) * 100,
          over = rise / (rest + 1) - EASY;
        push(
          to * each + d * REST + (rise ? 0 : Math.min(REST - 1, rest + 1)),
          cost[s] + 1 + shy(j) + (over > 0 ? over * 1.3 + 0.4 : 0) + (d === dir ? 0 : 0.5),
          s,
        );
      }
    }
  return null;
}
export interface Course {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  shape?: Shape;
  /** Radius of the bend, and side it is on: see `trace`. */
  bend?: number;
  turn?: boolean;
  /** Line drawn by hand, cell after cell. */
  pts?: number[];
}
/** The line of a command, or null when it makes no sense. */
export function course(q: Course): number[] | null {
  if (!q.pts?.length) return trace(q.shape ?? 'corner', q.x0, q.y0, q.x1, q.y1, q.bend, q.turn);
  const l = q.pts;
  for (let k = 0; k < l.length; k++) {
    if (l[k] >= MAP * MAP) return null;
    if (k && Math.abs(cx(l[k]) - cx(l[k - 1])) + Math.abs(cy(l[k]) - cy(l[k - 1])) !== 1) return null;
  }
  return [...new Set(l)];
}

/** Height of a bridge, or depth of a tunnel, once past the slope: 1 to 3 on the way there. */
export const DECK = 4;
