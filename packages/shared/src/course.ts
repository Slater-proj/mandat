/** Drawing roads and tracks: straight, bent, curved or by hand, on the ground or on a viaduct with its slip roads. */
import { cx, cy, idx, MAP } from './constants.ts';
import { legs } from './edit.ts';

export const SHAPES = {
  curve: { name: 'Courbe', desc: 'Un grand virage régulier entre les deux points.' },
  line: { name: 'Direct', desc: 'Au plus court, en diagonale si besoin.' },
  corner: { name: 'Équerre', desc: 'Deux segments et un angle droit.' },
  free: { name: 'Libre', desc: 'Suit exactement votre geste.' },
} as const;
export type Shape = keyof typeof SHAPES;
export const SHAPE_KEYS = Object.keys(SHAPES) as Shape[];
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
/** Cells of a line drawn between two points. */
export function trace(shape: Shape, x0: number, y0: number, x1: number, y1: number): number[] {
  if (shape === 'corner' || shape === 'free') return legs(x0, y0, x1, y1).map(([x, y]) => idx(x, y));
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
export interface Course {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  shape?: Shape;
  /** Line drawn by hand, cell after cell. */
  pts?: number[];
}
/** The line of a command, or null when it makes no sense. */
export function course(q: Course): number[] | null {
  if (!q.pts?.length) return trace(q.shape ?? 'corner', q.x0, q.y0, q.x1, q.y1);
  const l = q.pts;
  for (let k = 0; k < l.length; k++) {
    if (l[k] >= MAP * MAP) return null;
    if (k && Math.abs(cx(l[k]) - cx(l[k - 1])) + Math.abs(cy(l[k]) - cy(l[k - 1])) !== 1) return null;
  }
  return [...new Set(l)];
}

// --- Viaducts -------------------------------------------------------------------------------
/** Height of a cell of viaduct: 1 to 3 on a slip road, 4 on the deck. */
export const DECK = 4;
/** Two raised cells side by side carry the same traffic when a car can drive from one to the other. */
export const joined = (a: number, b: number) => a > 0 && b > 0 && Math.abs(a - b) <= 1;

type Layer = ArrayLike<number>;
export interface Viaduct {
  /** Raised cells and their height. */
  up: [number, number][];
  /** Ground motorway laid at a foot that rests on bare ground. */
  ground: number[];
  why: string;
}
/**
 * Works out the slopes of a line of viaduct. An end that rests on the deck joins it, any other end comes down to the
 * street. From the deck to a street, that makes a slip road.
 */
export function viaduct(l: number[], span: Layer, road: Layer): Viaduct {
  const n = l.length,
    from = span[l[0]] === DECK,
    to = n > 1 && span[l[n - 1]] === DECK,
    up: [number, number][] = [],
    ground: number[] = [],
    need = 2 + (from ? 0 : 3) + (to ? 0 : 3) + (from || to ? 0 : 1);
  if (n < need) return { up, ground, why: `Trop court pour la pente : ${need} cases au moins` };
  for (let k = 1; k < n - 1; k++) {
    const v = Math.min(DECK, from ? DECK : k, to ? DECK : n - 1 - k);
    up.push([l[k], Math.max(span[l[k]], v)]);
    if (span[l[k]] && span[l[k]] < DECK) return { up, ground, why: 'Une bretelle est déjà sur le tracé' };
  }
  if (!from && !road[l[0]]) ground.push(l[0]);
  if (!to && !road[l[n - 1]]) ground.push(l[n - 1]);
  return { up, ground, why: '' };
}
