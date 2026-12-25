/** What version 1.9 adds to a saved world, by theme. Everything here belongs to save version 22. */
import { type Creeds, newCreeds } from './creeds.ts';
import { newPress, type Press } from './media.ts';
import type { Strike } from './strikes.ts';
import { newUnions, type Union } from './unions.ts';

/** A save read from the disk, before it becomes a world. */
// biome-ignore lint/suspicious/noExplicitAny: older shapes have no type any more
type Save = any;

/** Every field 1.9 adds to a town: its three unions, the strike announced or under way, its newsrooms and its beliefs. */
export interface CityV22 {
  unions: Union[];
  stoppage: Strike | null;
  press: Press;
  creeds: Creeds;
}
export const cityV22 = (day = 0): CityV22 => ({
  unions: newUnions(day),
  stoppage: null,
  press: newPress(),
  creeds: newCreeds(),
});

/** v21 (1.8) to v22 (1.9). */
export function migrate21(d: Save) {
  d.v = 22;
  // Nobody was marching, and nobody had forced a door yet.
  d.marches = [];
  d.squats = [];
  d.gatherings = [];
  strikesV22(d);
}
/** Unions are born with 1.9. Worlds saved while it was being written lack them, and their marches know no riot. */
export function strikesV22(d: Save) {
  for (const c of d.cities) Object.assign(c, cityV22(Math.floor(d.tick / 144)));
  for (const m of d.marches)
    Object.assign(m, { union: -1, squad: [], lent: 0, war: 0, front: 0, bars: [], fallen: 0, cars: 0 });
}
