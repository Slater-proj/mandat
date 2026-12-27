/**
 * Where a building looks, and the street that must run past its gate: the server lays it with the building, the browser
 * shows it beforehand and turns the front to it.
 */
import { type BType, BUILDINGS, HIGHWAY } from './catalog.ts';
import { MAP } from './constants.ts';

/** Sides of a plot, in the order that settles a draw: +y, +x, -y, -x. */
export type Side = 0 | 1 | 2 | 3;
/** Cells just outside one side of a plot, from one corner to the other. -1 off the map. */
export function rowBeside(x: number, y: number, n: number, side: Side, map = MAP): number[] {
  return Array.from({ length: n }, (_, k) => {
    const [a, b] =
      side === 0 ? [x + k, y + n] : side === 1 ? [x + n, y + k] : side === 2 ? [x + k, y - 1] : [x - 1, y + k];
    return a >= 0 && b >= 0 && a < map && b < map ? b * map + a : -1;
  });
}
const street = (road: ArrayLike<number>, i: number) => i >= 0 && road[i] > 0 && road[i] < HIGHWAY;
/** The side of the street: the one it runs along the furthest. -1 without a street. */
export function frontOf(road: ArrayLike<number>, x: number, y: number, n: number, map = MAP): Side | -1 {
  let best: Side | -1 = -1,
    most = 0;
  for (const s of [0, 1, 2, 3] as const) {
    let c = 0;
    for (const i of rowBeside(x, y, n, s, map)) if (street(road, i)) c++;
    if (c > most) {
      most = c;
      best = s;
    }
  }
  return best;
}
/** Those who come here walk, or the plot has no gate: a street that touches it is enough. */
const AFOOT = new Set<BType>(['rig', 'fair', 'ski', 'trail', 'riviera', 'zoo', 'pool', 'cemetery']);
/**
 * Cells of street to lay so that it runs all along the front, whichever side the gate is on: from where it touches the
 * plot, towards both corners, as far as the ground is free. `[from, to]` for each stretch, the first one being a street
 * already. Nothing for a plot of one cell, nor for those who are visited on foot.
 */
export function forecourt(
  type: BType,
  road: ArrayLike<number>,
  x: number,
  y: number,
  free: (i: number) => boolean,
  n = BUILDINGS[type].size,
): [number, number][] {
  const side = n < 2 || AFOOT.has(type) ? -1 : frontOf(road, x, y, n);
  if (side < 0) return [];
  const row = rowBeside(x, y, n, side as Side),
    out: [number, number][] = [];
  for (const way of [1, -1])
    for (let k = way > 0 ? 0 : n - 1; k >= 0 && k < n; k += way) {
      if (!street(road, row[k]) || !(row[k + way] >= 0) || street(road, row[k + way])) continue;
      let to = k;
      while (
        row[to + way] >= 0 &&
        !road[row[to + way]] &&
        free(row[to + way]) &&
        !out.some(([, e]) => e === row[to + way])
      )
        to += way;
      // Two ends that meet are joined once.
      if (to !== k && !out.some(([a]) => a === row[to + way])) out.push([row[k], row[to]]);
    }
  return out;
}
