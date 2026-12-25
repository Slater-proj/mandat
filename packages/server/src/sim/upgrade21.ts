/**
 * What version 1.8 adds to a town, a building or a citizen, by theme: the fields, their first value in a new game, and
 * what an older save gets instead. Everything here belongs to save version 21.
 */

import {
  CALM,
  CELLS,
  type GameSwitch,
  type GreenLevel,
  type NatureYear,
  natureYear,
  type Replant,
  type Three,
} from '@mandat/shared';

/** A save read from the disk, before it becomes a world. */
// biome-ignore lint/suspicious/noExplicitAny: older shapes have no type any more
type Save = any;

// --- Public life ---------------------------------------------------------------------------------------------------
export type CivicCity = Record<never, never>;
export const civicCity = (): CivicCity => ({});
export function civicV21(_d: Save) {}

// --- Works, materials, needs ---------------------------------------------------------------------------------------
export type EconomyCity = Record<never, never>;
export const economyCity = (): EconomyCity => ({});
export function economyV21(_d: Save) {}

// --- Forests, animals, legends -------------------------------------------------------------------------------------
export interface NatureCity {
  /** Felling of the day still to do (cell * 4 + plan), what follows a clear cut, and the state of the land in cells. */
  woods: { queue: number[]; plant: Replant; bare: number; kept: number; grown: number };
  /**
   * Upkeep of parks and verges. `trim`: how neat they are, `pruned`: care given to street trees, `leaves`: how deep they
   * lie, `wild`: share of lawns turned into meadow, all 0 to 100. `lawns`: cells to mow, `cost`: what yesterday cost.
   */
  greens: {
    level: GreenLevel;
    trim: number;
    pruned: number;
    leaves: number;
    wild: number;
    lawns: number;
    cost: number;
  };
  /** Rules of the hunt. `left`: animals the season still allows, -1 out of season. */
  game: { quota: Three; wardens: Three; left: number; cost: number } & Record<GameSwitch, boolean>;
  nature: { now: NatureYear; last: NatureYear };
}
export const natureCity = (): NatureCity => ({
  woods: { queue: [], plant: 0, bare: 0, kept: 0, grown: 0 },
  greens: { level: 2, trim: 70, pruned: 70, leaves: 0, wild: 0, lawns: 0, cost: 0 },
  game: { quota: 1, wardens: 0, left: -1, cost: 0, comp: false, herders: false, cull: false, care: false },
  nature: { now: natureYear(), last: natureYear() },
});
export function natureV21(d: Save) {
  const blank = () => Buffer.from(new Uint8Array(CELLS)).toString('base64');
  d.layers.wood = blank();
  d.layers.lawn = blank();
  d.bared = 0;
  d.ward = [];
  for (const h of d.herds) h.f = CALM;
}

// --- Armies --------------------------------------------------------------------------------------------------------
export type ArmyCity = Record<never, never>;
export const armyCity = (): ArmyCity => ({});
export function armyV21(_d: Save) {}

/** Every field 1.8 adds to a town. */
export type CityV21 = CivicCity & EconomyCity & NatureCity & ArmyCity;
export const cityV21 = (): CityV21 => ({ ...civicCity(), ...economyCity(), ...natureCity(), ...armyCity() });
/** v20 (1.6, 1.7) to v21 (1.8). */
export function migrate20(d: Save) {
  d.v = 21;
  for (const c of d.cities) Object.assign(c, cityV21());
  civicV21(d);
  economyV21(d);
  natureV21(d);
  armyV21(d);
}
