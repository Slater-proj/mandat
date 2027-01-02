/** Buildings that troops can hold: how many squads fit, what the walls are worth, how far one sees from the top. */

import type { UnitKind } from './army.ts';
import type { BType } from './catalog.ts';

/** What stands between a squad and a bullet: boards and sheet metal, masonry, concrete. */
export type Stuff = 0 | 1 | 2;
/** Damage that still goes through, before anybody has piled up sandbags. */
export const STUFF: { name: string; cover: number }[] = [
  { name: 'Parois légères', cover: 0.52 },
  { name: 'Maçonnerie', cover: 0.38 },
  { name: 'Béton', cover: 0.28 },
];
/** Public buildings worth holding: squads they house, material, floors. Homes, shops and factories follow their size. */
const PUBLIC: Partial<Record<BType, [rooms: number, stuff: Stuff, floors: number]>> = {
  hall: [4, 1, 3],
  police: [2, 2, 2],
  fire: [2, 1, 2],
  prison: [5, 2, 2],
  clinic: [2, 1, 2],
  school: [3, 1, 2],
  univ: [5, 1, 3],
  garage: [3, 2, 4],
  culture: [2, 1, 2],
  temple: [2, 1, 3],
  barracks: [5, 2, 2],
  arms: [4, 0, 2],
  station: [3, 1, 2],
  hospital: [5, 2, 4],
  courthouse: [4, 1, 2],
  rescue: [3, 1, 2],
  exchange: [4, 1, 2],
  depot: [2, 0, 1],
  market: [2, 0, 1],
  library: [2, 1, 2],
  nursery: [1, 0, 1],
  museum: [4, 1, 2],
  chipworks: [3, 0, 2],
  lighthouse: [1, 1, 7],
};
export const MAX_SQUADS = 6;
export interface Bastion {
  /** Squads it can hold, 0 when it cannot be held at all. */
  rooms: number;
  stuff: Stuff;
  /** Cells added to the range of small arms by the height. */
  reach: number;
}
const NONE: Bastion = { rooms: 0, stuff: 0, reach: 0 };
const see = (floors: number) => Math.min(1.2, Math.round(Math.max(0, floors - 1) * 15) / 100);
/** What a building offers to troops. `f`: floors, as drawn. */
export function bastionOf(b: { type: BType; n: number; lv: number; f: number }): Bastion {
  if (b.type === 'res' || b.type === 'com' || b.type === 'off' || b.type === 'ind') {
    const wide = b.n > 1 ? 1 : 0;
    return b.type === 'ind'
      ? { rooms: Math.min(MAX_SQUADS, 2 + b.n), stuff: 0, reach: see(2) }
      : {
          rooms: Math.min(MAX_SQUADS, b.lv + wide * 2),
          stuff: b.lv > 2 ? 2 : b.lv > 1 ? 1 : b.n > 1 ? 1 : 0,
          reach: see(b.f),
        };
  }
  const p = PUBLIC[b.type];
  return p ? { rooms: p[0], stuff: p[1], reach: see(p[2]) } : NONE;
}
/** Those who can go in: whoever walks. */
export const FOOT: UnitKind[] = ['inf', 'rocket', 'eng'];

/** What sandbags add once they are all in place, and the time that takes, in ticks. */
export const BAGS = { cover: 0.7, ticks: 12 };
/** Share of the damage that reaches the troops inside. `dug`: sandbags in place, 0 to 1. */
export const coverIn = (stuff: Stuff, dug: number) => STUFF[stuff].cover * (1 - (1 - BAGS.cover) * dug);
/** Paid by the town to each resident whose home its own army takes over. */
export const INDEMNITY = 60;
