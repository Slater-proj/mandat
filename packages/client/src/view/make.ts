/**
 * The drawing of a building from its name alone, and the ways cars take in its yard. Pure work, seconds of it for a large
 * region: done in the background by `maker.ts`, or on the spot when there is no background.
 */
import type * as T from 'three';
import { drives, LORRY, lanes } from './lanes.ts';
import { model } from './models.ts';
import { works } from './rise.ts';
import { size } from './snug.ts';
import { BUMPER, survey } from './walls.ts';

/** Same names as `modelOf` in raising.ts. */
export function make(k: string): T.BufferGeometry {
  const [t, lv, v, size, ext, gen, av, at, all] = k.split(':');
  return all
    ? works(t, +lv, +v, +size, +ext, +gen, +at, +all)
    : model(t, +lv, +v, +size, +ext, +gen, (+av & 1) === 1, +av > 1);
}
/** What stands in the yard of a drawing at the height of a bumper. */
export const planOf = (geo: T.BufferGeometry) => survey({ geo, from: 0, to: size(geo), at: null }, BUMPER);
/** Works out the ways to every bay of a yard, for a plot of `n` cells, so that nobody has to wait for them later. */
export function pave(geo: T.BufferGeometry, n: number) {
  const y = geo.userData.yard;
  if (!y?.mouth || y.ways) return;
  if (!y.bays.length) {
    y.ways = y.heavy = [];
    return;
  }
  const q = planOf(geo);
  y.ways = lanes(y, q, n / 2);
  y.heavy = y.ways.map((w: [number, number][] | null, k: number) => !!w && drives(q, w, y.bays[k], n / 2, LORRY));
}
