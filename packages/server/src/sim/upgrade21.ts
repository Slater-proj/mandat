/**
 * What version 1.8 adds to a town, a building or a citizen, by theme: the fields, their first value in a new game, and
 * what an older save gets instead. Everything here belongs to save version 21.
 */

import type { ArticleDTO, SpeechDTO } from '@mandat/shared';

/** A save read from the disk, before it becomes a world. */
// biome-ignore lint/suspicious/noExplicitAny: older shapes have no type any more
type Save = any;

// --- Public life ---------------------------------------------------------------------------------------------------
/** The rules above ordinances, and the word given in public (see charter.ts and speech.ts). */
export interface Charter {
  articles: ArticleDTO[];
  /** Faith written in it, index in FAITHS, 0 for none. */
  creed: number;
  /** Day from which this mandate may speak and amend, -1 while the town is too small. */
  since: number;
  /** Does this mandate still have its amendment? Has its mayor spoken? */
  right: boolean;
  spoke: boolean;
  /** Days before another vote after a refusal, and before another exceptional revision. */
  wait: number;
  next: number;
  /** Votes made easier by a good speech, fading. */
  glow: number;
  speech: SpeechDTO | null;
  /** Promise of the last speech, day it is judged, and whether it was already true when it was made. */
  vow: { p: string; due: number; easy: boolean } | null;
  /** Article that part of the town still disputes, and day it goes to court. */
  suit: { id: ArticleDTO['id']; day: number } | null;
  /** Mandates used up: the mayor was not allowed to run again. */
  out: boolean;
}
export interface CivicCity {
  charter: Charter;
}
export const civicCity = (): CivicCity => ({
  charter: {
    articles: [],
    creed: 0,
    since: -1,
    right: true,
    spoke: false,
    wait: 0,
    next: 0,
    glow: 0,
    speech: null,
    vow: null,
    suit: null,
    out: false,
  },
});
/** Towns that lived before charters keep their laws and start with a blank page: the next reckoning opens it. */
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
