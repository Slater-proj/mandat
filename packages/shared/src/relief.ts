/**
 * From the steps of the map to real heights, and what a road makes of them. The server refuses what no lorry would climb,
 * the browser shows the same slope beforehand and draws the same ground.
 */
import { CELL_M, WATER } from './constants.ts';

/** Height of one step in the plain, in cells. */
export const HS = 0.34;
/** Step from which mountains grow faster, and how fast. */
const [FOOT, SWELL] = [13, 0.027];
/**
 * Plains, towns and valleys rise by the same step; past the last villages every step counts for more, so that a summit
 * stands far above the roofs without any street getting steeper. In cells.
 */
export const lift = (step: number) => HS * (step > FOOT ? step + SWELL * (step - FOOT) ** 2 : step);
/** In metres. */
export const aboveSea = (h: number) => Math.round((lift(h) - lift(WATER)) * CELL_M);

/** Steepest slope a street may have, in per cent, and the one a mountain road looks for. */
export const STEEPEST = 30,
  EASY = 11;
/** How much a road holds to the ground it was drawn on, and how many times its bumps are planed off. */
export const CLING = 0.03,
  PLANED = 48;
/**
 * Long profile of a road in steps of height: diggers cut the bumps and fill the hollows, so each cell tends to the mean
 * of its neighbours. `fixed`: cells whose height is settled elsewhere, such as a bridge.
 */
export function planed(own: readonly number[], fixed: (k: number) => boolean = () => false): number[] {
  const u = [...own],
    n = u.length;
  for (let t = 0; t < PLANED; t++)
    for (let q = 0; q < n; q++) {
      const k = t & 1 ? n - 1 - q : q;
      if (n < 2 || fixed(k)) continue;
      const mean = !k ? u[1] : k === n - 1 ? u[k - 1] : (u[k - 1] + u[k + 1]) / 2;
      u[k] = own[k] * CLING + mean * (1 - CLING);
    }
  return u;
}
/** Steepest slope of a road once built, in per cent. `skip`: is this cell in the air, or underground? */
export function steepest(l: readonly number[], height: ArrayLike<number>, skip: (i: number) => boolean): number {
  const own = l.map((i) => Math.max(height[i], WATER)),
    u = planed(own, (k) => skip(l[k]));
  let most = 0;
  for (let k = 1; k < l.length; k++)
    if (!skip(l[k]) && !skip(l[k - 1])) most = Math.max(most, Math.abs(lift(u[k]) - lift(u[k - 1])));
  return Math.round(most * 100);
}
/** Why a road cannot be built on such a slope, or ''. */
export const tooSteep = (slope: number) =>
  slope > STEEPEST ? `Trop raide (${slope} %) : choisissez « Lacets », contournez, ou passez en tunnel` : '';
