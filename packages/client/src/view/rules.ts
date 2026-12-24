/** The highway code on this map: the rule each driver meets at each junction, read once each time the streets change. */
import { CELLS, PRIORITIES, type Rule, rulesAt, stageOf } from '@mandat/shared';
import { S } from '../state.ts';
import { rings } from './bends.ts';

const kept = new Uint8Array(CELLS * 4);
/** Inhabitants of the town around a cell. Without a town, a junction in the open country has its signs. */
const pop = (i: number) => (S.owner[i] ? (S.cities[S.owner[i] - 1]?.pop ?? 0) : 100);
export function readRules() {
  const n = { road: S.road, surf: S.surf, ring: (i: number) => !!rings[i], pop, lanes: S };
  for (let i = 0; i < CELLS; i++) {
    if (!S.road[i]) continue;
    const r = rulesAt(n, i);
    for (let w = 0; w < 4; w++) kept[i * 4 + w] = PRIORITIES.indexOf(r[w]);
  }
}
export const ruleOf = (i: number, way: number): Rule => (S.road[i] ? PRIORITIES[kept[i * 4 + way]] : 'free');
/** Traffic lights on this junction? */
export const lights = (i: number) => ruleOf(i, 0) === 'light';
/** Potholes: everybody slows down. */
export const bumpy = (i: number) => stageOf(S.surf[i]) === 3;
