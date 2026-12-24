/** Drawing roads and tracks: straight, bent, curved or by hand. What crosses what is settled in carriage.ts. */
import { cx, cy, idx, MAP } from './constants.ts';
import { legs } from './edit.ts';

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
/** How far around the two points a mountain road may wander, in cells. */
const WANDER = 12,
  FOUR = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ] as const;
/**
 * A mountain road: the gentlest way up from one point to another. It never climbs twice in a row when it can rest in
 * between, prefers bends to walls, and goes around whatever is in the way. Straight legs when there is no way through.
 */
export function climb(
  height: ArrayLike<number>,
  busy: (i: number) => boolean,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number[] {
  const X = Math.max(0, Math.min(x0, x1) - WANDER),
    Y = Math.max(0, Math.min(y0, y1) - WANDER),
    W = Math.min(MAP - 1, Math.max(x0, x1) + WANDER) - X + 1,
    H = Math.min(MAP - 1, Math.max(y0, y1) + WANDER) - Y + 1,
    // One state per cell, direction of arrival, and whether the last step was a climb.
    cost = new Float32Array(W * H * 8).fill(1e9),
    back = new Int32Array(W * H * 8).fill(-1),
    buckets: number[][] = [],
    push = (s: number, c: number, from: number) => {
      if (c >= cost[s]) return;
      cost[s] = c;
      back[s] = from;
      const k = Math.floor(c);
      (buckets[k] ??= []).push(s);
    },
    first = ((y0 - Y) * W + x0 - X) * 8,
    goal = (y1 - Y) * W + x1 - X;
  for (let d = 0; d < 4; d++) push(first + d * 2, 0, -1);
  for (let k = 0; k < buckets.length; k++)
    for (const s of buckets[k] ?? []) {
      if (Math.floor(cost[s]) < k) continue; // reached by a better way since
      const at = s >> 3,
        dir = (s >> 1) & 3,
        x = X + (at % W),
        y = Y + Math.floor(at / W);
      if (at === goal) {
        const l: number[] = [];
        for (let q = s; q >= 0; q = back[q]) l.push(idx(X + ((q >> 3) % W), Y + Math.floor((q >> 3) / W)));
        return l.reverse();
      }
      for (let d = 0; d < 4; d++) {
        if ((d + 2) % 4 === dir && s !== first + dir * 2) continue;
        const a = x + FOUR[d][0],
          b = y + FOUR[d][1];
        if (a < X || b < Y || a >= X + W || b >= Y + H) continue;
        const to = (b - Y) * W + a - X;
        if (busy(idx(a, b)) && to !== goal) continue;
        const rise = Math.abs(height[idx(a, b)] - height[idx(x, y)]),
          steep = rise > 1 ? 14 * (rise - 1) + 5 : rise && s & 1 ? 5 : rise * 0.6;
        push(to * 8 + d * 2 + (rise ? 1 : 0), cost[s] + 1 + steep + (d === dir ? 0 : 0.35), s);
      }
    }
  return trace('corner', x0, y0, x1, y1);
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
