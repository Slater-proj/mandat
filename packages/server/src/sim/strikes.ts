/**
 * A day without work. Whoever is on strike, or marches, is not at their post: everything that counts hands at work asks
 * here, so a strike is felt where it happens, in the accounts, the shelves and the counters of the town.
 */
import { STRIKE_FROM, TICKS_PER_DAY, TICKS_PER_HOUR } from '@mandat/shared';
import type { Building, City, World } from './world.ts';

/** Who stays away, for one day. */
export interface Strike {
  /** Index in UNIONS, -1 when the inhabitants did it alone. */
  u: number;
  day: number;
  who: number[];
}
/** From early that morning to the next: the accounts of a day are done in the small hours of the following one. */
export const striking = (w: World, c: City): boolean => {
  const from = c.stoppage ? c.stoppage.day * TICKS_PER_DAY + STRIKE_FROM * TICKS_PER_HOUR : 0;
  return !!c.stoppage && w.tick >= from && w.tick < from + TICKS_PER_DAY;
};
const sets = new WeakMap<Strike, Set<number>>();
/** Who is out, as a set: asked for every worker of every building. */
export function outOf(s: Strike): Set<number> {
  let l = sets.get(s);
  if (!l) {
    l = new Set(s.who);
    sets.set(s, l);
  }
  return l;
}
/** Does this person stay away from work today? */
export const away = (w: World, c: City, id: number) => striking(w, c) && outOf(c.stoppage!).has(id);
/** People really at work in a building today. */
export function hands(w: World, b: Building): number {
  const c = w.cities[b.city];
  if (!b.work.length || !striking(w, c)) return b.work.length;
  const l = outOf(c.stoppage!);
  let n = 0;
  for (const id of b.work) if (!l.has(id)) n++;
  return n;
}
