/**
 * Who does what. A trade follows schooling and standing: an heiress does not drive a tractor and a graduate only sorts
 * waste when there is truly nothing else.
 */
import { type BType, BUILDINGS, type Post } from '@mandat/shared';
import { classOf } from './estate.ts';
import type { Agent, World } from './world.ts';

/** Places where most of the work is done by hand, in the mud, the dust or the noise. */
const MANUAL = new Set<BType>([
  'farm',
  'mine',
  'quarry',
  'dump',
  'recycler',
  'lumber',
  'sewer',
  'well',
  'rig',
  'ind',
  'steelworks',
  'depot',
  'biogas',
  'coal',
]);
/** Would this person ever take a post there? The well-off want an office, or nothing. */
export function suits(w: World, a: Agent, t: BType): boolean {
  if (!MANUAL.has(t) || BUILDINGS[t].edu >= 2) return true;
  const k = classOf(w, a);
  return k < 3 || (k === 3 && a.edu < 2);
}
/** Same question for a precise post: a farm also needs an agronomist. */
export function fits(w: World, a: Agent, t: BType, p: Post | undefined): boolean {
  return !!p && (p.edu >= 2 || suits(w, a, t));
}
