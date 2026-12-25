/**
 * What version 1.8 adds to a town, a building or a citizen, by theme: the fields, their first value in a new game, and
 * what an older save gets instead. Everything here belongs to save version 21.
 */

import { type Album, type ApparitionDTO, DAYS_PER_YEAR, type LegendId, type MarkDTO } from '@mandat/shared';
import { Rng } from './rng.ts';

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
export type NatureCity = Record<never, never>;
export const natureCity = (): NatureCity => ({});
export function natureV21(_d: Save) {}

// --- Armies --------------------------------------------------------------------------------------------------------
export type ArmyCity = Record<never, never>;
export const armyCity = (): ArmyCity => ({});
export function armyV21(_d: Save) {}

// --- Legends --------------------------------------------------------------------------------------------------------
/** What people make of the last apparition: who saw it, whether they are believed, where the curious camp. */
export interface Affair {
  k: LegendId;
  city: number;
  who: number;
  trusted: boolean;
  day: number;
  x: number;
  y: number;
  statue: boolean;
  n: number;
}
/** Legends of the region (see legends.ts), a field of the world. `dice`: state of their own generator. */
export interface Lore {
  dice: number;
  /** Day from which the next one may come. */
  due: number;
  n: number;
  last: LegendId | '';
  /** Who comes next, and how many gave up for want of an hour or a place. */
  want: LegendId | '';
  tried: number;
  count: Partial<Record<LegendId, number>>;
  now: (ApparitionDTO & { city: number; told: boolean }) | null;
  affair: Affair | null;
  marks: MarkDTO[];
}
export function newLore(seed: number, day = 0): Lore {
  const r = new Rng((seed ^ 0x1e6e2d) | 0),
    due = day + r.int(Math.round(DAYS_PER_YEAR * 2.5), DAYS_PER_YEAR * 5);
  return { dice: r.state, due, n: 0, last: '', want: '', tried: 0, count: {}, now: null, affair: null, marks: [] };
}
/** What each player adds to their album. */
export const legendsPlayer = () => ({ album: {} as Album });
export function legendsV21(d: Save) {
  d.lore = newLore(d.seed, Math.floor(d.tick / 144));
  for (const p of d.players) Object.assign(p, legendsPlayer());
}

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
  legendsV21(d);
}
