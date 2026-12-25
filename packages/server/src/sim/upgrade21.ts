/**
 * What version 1.8 adds to a town, a building or a citizen, by theme: the fields, their first value in a new game, and
 * what an older save gets instead. Everything here belongs to save version 21.
 */
import type { HeirloomDTO, NeedsDTO, Tender } from '@mandat/shared';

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
export function armyV21(d: Save) {
  // Nobody held a building before.
  for (const u of d.units) Object.assign(u, { fort: 0, dug: 0, cut: 0 });
  // Nor carried a marvel home.
  Object.assign(d, { loot: [], spoils: [] });
}

// --- Needs by class, listed buildings ------------------------------------------------------------------------------
export interface NeedsCity {
  /** What each class expects, and how far it has it (see needs.ts). `best`: highest class ever won over. */
  needs: NeedsDTO & { best: number };
  /** Listed buildings, and the last ones it lost (see listing.ts). */
  heirlooms: HeirloomDTO[];
}
export const needsCity = (): NeedsCity => ({
  needs: {
    since: {},
    met: {},
    at: {},
    ease: [75, 75, 75, 75, 75],
    open: 1,
    best: 1,
    shop: { want: 0, sold: 0, room: 0, local: 0 },
  },
  heirlooms: [],
});
/** What a home knows of its people's patience, and the day a building was listed (0: never). */
export const needsBuilding = () => ({ ease: 75, listed: 0 });
export function needsV21(d: Save) {
  for (const b of d.buildings) if (b.ease === undefined) Object.assign(b, needsBuilding());
  // A town that stood before keeps the classes it had already won: new needs are voiced one at a time from there.
  for (const c of d.cities) {
    c.needs ??= needsCity().needs;
    c.heirlooms ??= [];
    c.needs.open = c.needs.best = c.pop >= 520 ? 4 : c.pop >= 240 ? 3 : c.pop >= 80 ? 2 : 1;
  }
}

/** Every field 1.8 adds to a town. */
export type CityV21 = CivicCity & EconomyCity & NatureCity & ArmyCity & NeedsCity;
export const cityV21 = (): CityV21 => ({
  ...civicCity(),
  ...economyCity(),
  ...natureCity(),
  ...armyCity(),
  ...needsCity(),
});
/** v20 (1.6, 1.7) to v21 (1.8). */
export function migrate20(d: Save) {
  d.v = 21;
  for (const c of d.cities) Object.assign(c, cityV21());
  civicV21(d);
  economyV21(d);
  natureV21(d);
  armyV21(d);
  needsV21(d);
}
