/**
 * What version 1.8 adds to a town, a building or a citizen, by theme: the fields, their first value in a new game, and
 * what an older save gets instead. Everything here belongs to save version 21.
 */
import type { Tender } from '@mandat/shared';

/** A save read from the disk, before it becomes a world. */
// biome-ignore lint/suspicious/noExplicitAny: older shapes have no type any more
type Save = any;

// --- Public life ---------------------------------------------------------------------------------------------------
export type CivicCity = Record<never, never>;
export const civicCity = (): CivicCity => ({});
export function civicV21(_d: Save) {}

// --- Works, materials, needs ---------------------------------------------------------------------------------------
export interface EconomyCity {
  /** How the town hall chooses the builders of its own works (see builders.ts). */
  tender: Tender;
}
export const economyCity = (): EconomyCity => ({ tender: 'sure' });
export function economyV21(d: Save) {
  // Works under way find a crew and their lorries at the first hour.
  d.builders = [];
  d.runs = [];
}

// --- Forests, animals, legends -------------------------------------------------------------------------------------
export type NatureCity = Record<never, never>;
export const natureCity = (): NatureCity => ({});
export function natureV21(_d: Save) {}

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
