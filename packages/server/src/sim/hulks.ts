/**
 * Cars that will never drive again: burnt by a bomb, or carried away by a flood. Each belonged to somebody, who walks
 * from now on; the shell stays in the street until the town clears it.
 */
import { cx, cy, idx, inMap, TICKS_PER_DAY } from '@mandat/shared';
import { unpark } from './parking.ts';
import { remember } from './people.ts';
import type { Agent, Building, World } from './world.ts';

export interface Hulk {
  /** Middle of the shell, in cells, and where it points. */
  x: number;
  y: number;
  a: number;
  k: 'burnt' | 'swept';
  at: number;
  until: number;
}
/** More of them than that and the town clears the oldest first. */
const MOST = 90;
/** Building in front of which somebody's car stands, or 0. */
export function carOf(w: World, a: Agent): number {
  if (!a.car || a.way) return 0;
  if (w.onTheWay(a.id) && w.trips.get(a.id)?.m === 1) return 0;
  return w.rides.get(a.id) === 1 ? (w.parked.get(a.id) ?? (a.at || a.home)) : a.home;
}
/** Everybody whose car may be there: those who live or work in the building. */
export function loseCars(w: World, b: Building, p: number, k: Hulk['k']): number {
  if (b.road < 0 || p <= 0) return 0;
  let n = 0;
  for (const id of new Set([...b.res, ...b.work])) {
    const a = w.agents.get(id);
    if (!a || carOf(w, a) !== b.id || !w.rng.chance(p)) continue;
    n++;
    a.car = false;
    if (w.rides.get(id) === 1) {
      w.rides.delete(id);
      unpark(w, a);
    }
    remember(w, a, k === 'burnt' ? 'Ma voiture a brûlé dans l’explosion' : 'La crue a emporté ma voiture', -18);
    leave(w, b, k);
  }
  return n;
}
/** The shell, against the kerb or, after a flood, wherever the water dropped it. */
function leave(w: World, b: Building, k: Hulk['k']) {
  const i = b.road,
    [x, y] = [cx(i), cy(i)],
    on = (dx: number, dy: number) => inMap(x + dx, y + dy) && w.road[idx(x + dx, y + dy)] > 0,
    ns = on(0, 1) || on(0, -1),
    r = w.rng,
    side = r.chance(0.5) ? 1 : -1,
    along = r.range(-0.42, 0.42),
    off = k === 'burnt' ? 0.29 * side : r.range(0.3, 0.42) * side,
    turn = k === 'burnt' ? r.range(-0.12, 0.12) : r.range(-0.45, 0.45),
    round = (v: number) => Math.round(v * 100) / 100;
  w.hulks.push({
    x: round(x + 0.5 + (ns ? off : along)),
    y: round(y + 0.5 + (ns ? along : off)),
    a: round((ns ? 0 : Math.PI / 2) + turn),
    k,
    at: w.tick,
    until: w.tick + Math.round(r.range(1.5, 4) * TICKS_PER_DAY),
  });
  if (w.hulks.length > MOST) w.hulks.shift();
}
export function hulksTick(w: World) {
  if (w.hulks.length)
    w.hulks = w.hulks.filter((h) => h.until > w.tick && w.road[idx(Math.floor(h.x), Math.floor(h.y))]);
}
