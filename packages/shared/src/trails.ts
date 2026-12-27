/**
 * Walking trails. A trailhead looks for what is worth the walk around it (a waterfall, a summit, a lake, a wood) and the
 * path goes there by one way and comes back by another, as gently as the ground allows: on a steep side it climbs in
 * bends, like any mountain path. Nothing is saved: the same land always gives the same trail, for the server that sends
 * people along it and for the map that says where a trailhead may stand.
 */
import { cx, cy, idx, inMap, WATER } from './constants.ts';
import { astride, beyond, brinks, type Fall, fallsOf } from './falls.ts';
import type { PlaceDTO } from './land.ts';

/** How far a trail goes, what makes a summit, how thick a wood has to be, and how close one stands to a waterfall. */
export const TRAIL = { reach: 24, near: 5, gain: 5, wood: 14, view: 3.2 } as const;
/** Steps of height a walker can climb between two cells without a rope. */
const STEEP = 3;
/** How close to a waterfall its belvedere has to stand, in cells. */
export const OUTLOOK = 7;
export type TrailGoal = 'falls' | 'summit' | 'lake' | 'wood';
export interface Trail {
  /** Cells from the edge of the plot and back to it. */
  path: number[];
  /** Position in the path of the cell where one stops to look. */
  half: number;
  goal: TrailGoal;
  /** What one came to see. */
  x: number;
  y: number;
  name: string;
}
export interface Land {
  height: ArrayLike<number>;
  tree: ArrayLike<number>;
  places: readonly PlaceDTO[];
  /** Buildings, streets, tracks, walls. */
  busy: (i: number) => boolean;
}
const AROUND = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
] as const;

/** Cells a stream runs over: a trail crosses them on a footbridge, where there is no way round. */
export function brookCells(places: readonly PlaceDTO[]): Set<number> {
  const out = new Set<number>();
  for (const { line } of places)
    for (let k = 0; line && k + 3 < line.length; k += 2)
      for (const t of [0, 0.5, 1]) {
        const x = Math.round(line[k] + (line[k + 2] - line[k]) * t),
          y = Math.round(line[k + 1] + (line[k + 3] - line[k + 1]) * t);
        if (inMap(x, y)) out.add(idx(x, y));
      }
  return out;
}
/** Everything worth a walk around a plot, the best first for this kind of trail (see MODES). */
export function sights(l: Land, x: number, y: number, mode = 0): Omit<Trail, 'path' | 'half'>[] {
  const out: (Omit<Trail, 'path' | 'half'> & { worth: number })[] = [],
    base = l.height[idx(x, y)],
    far = (a: number, b: number) => Math.hypot(a - x, b - y),
    fits = (d: number) => d >= TRAIL.near && d <= TRAIL.reach - 3;
  if (mode !== 1)
    for (const f of fallsOf(l.places, l.height))
      if (fits(far(f.x, f.y)))
        out.push({ goal: 'falls', x: f.x, y: f.y, name: f.name, worth: 14 + f.drop * 1.4 - far(f.x, f.y) * 0.3 });
  let top = -1,
    high = 0,
    wood = -1,
    thick = TRAIL.wood as number,
    lake = -1,
    close = 99;
  const R = TRAIL.reach - 4;
  for (let b = Math.max(1, y - R); b <= y + R; b++)
    for (let a = Math.max(1, x - R); a <= x + R; a++) {
      const d = far(a, b);
      if (!inMap(a + 1, b + 1) || !fits(d)) continue;
      const i = idx(a, b),
        gain = l.height[i] - base - d * 0.15;
      if (l.height[i] - base >= TRAIL.gain && gain > high && !l.busy(i)) [top, high] = [i, gain];
      if (l.height[i] < WATER && d < close) [lake, close] = [i, d];
      if ((a + b) % 3 === 0 && l.tree[i] > 1) {
        let n = 0;
        for (let v = -2; v <= 2; v++)
          for (let u = -2; u <= 2; u++) if (inMap(a + u, b + v) && l.tree[idx(a + u, b + v)] > 1) n++;
        const score = n - Math.abs(d - 11) * 0.5;
        if (n >= TRAIL.wood && score > thick - 4) [wood, thick] = [i, score + 4];
      }
    }
  if (top >= 0 && mode !== 2)
    out.push({
      goal: 'summit',
      x: cx(top),
      y: cy(top),
      name: named(l.places, cx(top), cy(top), ['volcano', 'range', 'massif', 'rock', 'pass']),
      worth: (mode === 1 ? 60 : 8) + high,
    });
  if (lake >= 0 && mode !== 1)
    out.push({
      goal: 'lake',
      x: cx(lake),
      y: cy(lake),
      name: named(l.places, cx(lake), cy(lake), ['lake', 'river', 'sea']),
      worth: (mode === 2 ? 30 : 9) - close * 0.2,
    });
  if (wood >= 0 && mode !== 1)
    out.push({
      goal: 'wood',
      x: cx(wood),
      y: cy(wood),
      name: '',
      worth: (mode === 2 ? 40 : 7) + thick * 0.1,
    });
  return out.sort((a, b) => b.worth - a.worth).map(({ worth: _, ...o }) => o);
}
/** Name of the closest place of these kinds, '' when none is near. */
function named(places: readonly PlaceDTO[], x: number, y: number, kinds: string[]): string {
  let best = '',
    d = 14;
  for (const p of places) {
    const q = Math.hypot(p.x - x, p.y - y);
    if (p.name && q < d && kinds.includes(p.k)) [best, d] = [p.name, q];
  }
  return best;
}
/** Where one stands to look at it: dry, on foot, and never in the way of the water. */
function viewpoints(l: Land, g: Omit<Trail, 'path' | 'half'>, brook: ReadonlySet<number>): Set<number> {
  const out = new Set<number>(),
    q = g.goal === 'falls' ? brinks(l.places).find((p) => p.x === g.x && p.y === g.y) : undefined,
    list: [number, number][] = [];
  if (g.goal === 'summit' || g.goal === 'wood') return new Set([idx(g.x, g.y)]);
  const R = q ? 8 : 4;
  for (let b = Math.floor(g.y) - R; b <= g.y + R; b++)
    for (let a = Math.floor(g.x) - R; a <= g.x + R; a++) {
      if (!inMap(a, b)) continue;
      const i = idx(a, b),
        d = Math.hypot(a - g.x, b - g.y);
      if (l.busy(i) || l.height[i] < WATER || brook.has(i) || d < 1.2) continue;
      // At a great fall, on the rock beside it: neither on the lip nor on the calm water above.
      if (q && (beyond(q, a, b) < 1.4 || Math.abs(astride(q, a, b).side) < q.r + 1.6)) continue;
      list.push([
        i,
        q ? Math.abs(beyond(q, a, b) - 2.2) + Math.abs(astride(q, a, b).out - 1) * 0.6 : Math.abs(d - 1.6),
      ]);
    }
  for (const [i] of list.sort((a, b) => a[1] - b[1]).slice(0, 14)) out.add(i);
  return out;
}
/** The easiest way on foot from some cells to others, or nothing. `trodden`: what walking there again costs. */
function wayTo(
  l: Land,
  from: Iterable<number>,
  to: (i: number) => boolean,
  mid: [number, number],
  brook: ReadonlySet<number>,
  gentle: number,
  trodden: ReadonlyMap<number, number> = new Map(),
): number[] {
  const cost = new Map<number, number>(),
    back = new Map<number, number>(),
    buckets: number[][] = [[]];
  for (const i of from) {
    cost.set(i, 0);
    buckets[0].push(i);
  }
  for (let k = 0; k < buckets.length; k++)
    for (const i of buckets[k] ?? []) {
      if (cost.get(i)! < k) continue; // a better way was found since
      if (to(i)) {
        const way: number[] = [];
        for (let j: number | undefined = i; j !== undefined; j = back.get(j)) way.push(j);
        return way.reverse();
      }
      const [a, b] = [cx(i), cy(i)];
      for (const [u, v] of AROUND) {
        const [p, q] = [a + u, b + v];
        if (!inMap(p, q) || Math.hypot(p - mid[0], q - mid[1]) > TRAIL.reach) continue;
        const j = idx(p, q);
        if (l.busy(j) || l.height[j] < WATER) continue;
        // Nor between two houses that touch by a corner.
        if (u && v && (l.busy(idx(p, b)) || l.busy(idx(a, q)))) continue;
        const rise = Math.abs(l.height[j] - l.height[i]);
        if (rise > STEEP) continue;
        const c =
          cost.get(i)! +
          (u && v ? 1.42 : 1) * (1 + rise * rise * gentle) +
          // Bends that owe nothing to a ruler, always the same on the same land.
          (2 + Math.sin(p * 1.1 + q * 0.45) + Math.cos(q * 0.95 - p * 0.4)) * 0.4 +
          (brook.has(j) ? 6 : 0) +
          (l.tree[j] > 0 ? 0 : 0.35) +
          (trodden.get(j) ?? 0);
        if (c >= (cost.get(j) ?? 1e9)) continue;
        cost.set(j, c);
        back.set(j, i);
        (buckets[Math.floor(c)] ??= []).push(j);
      }
    }
  return [];
}
/** The trail that starts from a plot of `n` cells, or null when nothing around is worth it or can be reached. */
export function trailOf(l: Land, x: number, y: number, n: number, mode = 0): Trail | null {
  const edge = new Set<number>(),
    mid: [number, number] = [x + (n - 1) / 2, y + (n - 1) / 2],
    brook = brookCells(l.places),
    gentle = mode === 2 ? 2.6 : 1.1;
  for (let b = y - 1; b <= y + n; b++)
    for (let a = x - 1; a <= x + n; a++) {
      if (!inMap(a, b) || (a >= x && a < x + n && b >= y && b < y + n)) continue;
      const i = idx(a, b);
      if (!l.busy(i) && l.height[i] >= WATER) edge.add(i);
    }
  if (!edge.size) return null;
  for (const g of sights(l, x, y, mode).slice(0, 4)) {
    const spots = viewpoints(l, g, brook),
      out = wayTo(l, edge, (i) => spots.has(i), mid, brook, gentle);
    if (out.length < TRAIL.near) continue;
    // Home by another way, unless it is much longer: nobody likes to walk the same path twice.
    const worn = new Map<number, number>();
    out.forEach((i, k) => {
      const ends = Math.min(k, out.length - 1 - k);
      if (ends < 2) return;
      for (let v = -2; v <= 2; v++)
        for (let u = -2; u <= 2; u++) {
          const [a, b] = [cx(i) + u, cy(i) + v];
          if (inMap(a, b)) worn.set(idx(a, b), Math.max(worn.get(idx(a, b)) ?? 0, u || v ? 1.4 : 3.2));
        }
    });
    const home = wayTo(l, [out[out.length - 1]], (i) => i === out[0], mid, brook, gentle, worn);
    return { path: [...out, ...home.slice(1)], half: out.length - 1, ...g };
  }
  return null;
}
/** Why a trailhead cannot stand on this plot, '' when it can. */
export const trailIssue = (l: Land, x: number, y: number, n: number, mode = 0): string =>
  trailOf(l, x, y, n, mode) ? '' : 'Rien à voir à portée de marche : il faut une chute, un sommet, un lac ou une forêt';
/** The waterfall a belvedere of `n` cells would look at. */
export function outlookOf(falls: readonly Fall[], x: number, y: number, n: number): Fall | null {
  const [a, b] = [x + (n - 1) / 2, y + (n - 1) / 2];
  return falls.find((f) => Math.hypot(f.x - a, f.y - b) <= OUTLOOK + (f.great ? 2 : 0)) ?? null;
}
export const outlookIssue = (falls: readonly Fall[], x: number, y: number, n: number): string =>
  outlookOf(falls, x, y, n) ? '' : `Il faut une chute ou une cascade à moins de ${OUTLOOK} cases`;
