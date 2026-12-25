/**
 * What version 1.8 adds to a town, a building or a citizen, by theme: the fields, their first value in a new game, and
 * what an older save gets instead. Everything here belongs to save version 21.
 */
import type { ArticleDTO, HeirloomDTO, NeedsDTO, SpeechDTO, Tender } from '@mandat/shared';

import {
  type Album,
  type ApparitionDTO,
  CALM,
  CELLS,
  DAYS_PER_YEAR,
  type GameSwitch,
  type GreenLevel,
  type LegendId,
  type MarkDTO,
  type NatureYear,
  natureYear,
  type Replant,
  type Three,
} from '@mandat/shared';
import { Rng } from './rng.ts';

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
  legendsV21(d);
  needsV21(d);
}
