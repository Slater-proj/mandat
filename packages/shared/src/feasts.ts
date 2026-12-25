/** The calendar of a year: feasts everybody keeps, and the day each town was founded, its own. Same words on both sides. */
import { DAYS_PER_YEAR, TICKS_PER_DAY } from './constants.ts';

export interface Feast {
  name: string;
  /** What people do there, as announced the day before. */
  plan: string;
  joy: number;
  /** Hour it begins, and how many hours it lasts. */
  from: number;
  hours: number;
  /** Fireworks. */
  sky?: boolean;
  /** Nobody works, except those one cannot do without. */
  off?: boolean;
  /** Colours of the garlands. */
  hues: readonly [string, string, string];
}
export const FEASTS = {
  year: {
    name: 'Réveillon du nouvel an',
    plan: 'on attend minuit ensemble, feu d’artifice au douzième coup',
    joy: 2.2,
    from: 20,
    hours: 5,
    sky: true,
    hues: ['#e9c46a', '#f4f1e8', '#8fb4d9'],
  },
  carnival: {
    name: 'Carnaval',
    plan: 'déguisements, fanfare et confettis dans la rue',
    joy: 2.4,
    from: 14,
    hours: 5,
    hues: ['#e2557a', '#f0b429', '#4aa3a2'],
  },
  flowers: {
    name: 'Fête des fleurs',
    plan: 'les étals des jardiniers, une fleur pour chacun',
    joy: 1.8,
    from: 13,
    hours: 5,
    hues: ['#ef9db0', '#f7e08a', '#9cc77f'],
  },
  music: {
    name: 'Fête de la musique',
    plan: 'les musiciens du coin jouent dehors jusqu’à la nuit',
    joy: 2.6,
    from: 17,
    hours: 6,
    hues: ['#6f8ff0', '#f05a7e', '#f2c14e'],
  },
  summer: {
    name: 'Grand feu d’été',
    plan: 'bal sur la place, puis feu d’artifice',
    joy: 2.4,
    from: 18,
    hours: 5.5,
    sky: true,
    hues: ['#f2c14e', '#e4572e', '#f4f1e8'],
  },
  harvest: {
    name: 'Fête des récoltes',
    plan: 'producteurs, grandes tablées et pesée de la plus grosse courge',
    joy: 2,
    from: 12,
    hours: 6,
    hues: ['#d98e32', '#a65a2a', '#7a9a4a'],
  },
  halloween: {
    name: 'Halloween',
    plan: 'citrouilles aux portes, enfants déguisés en quête de bonbons',
    joy: 2.2,
    from: 17,
    hours: 5,
    hues: ['#f08a24', '#5b3a86', '#2b2733'],
  },
  noel: {
    name: 'Marché de Noël',
    plan: 'chalets, vin chaud et grand sapin illuminé',
    joy: 2.6,
    from: 14,
    hours: 7,
    off: true,
    hues: ['#c8322f', '#2f7d4f', '#f4e3b0'],
  },
  town: {
    name: 'Fête de la ville',
    plan: 'jour chômé : défilé, bal et feu d’artifice pour l’anniversaire de la ville',
    joy: 3,
    from: 15,
    hours: 8,
    sky: true,
    off: true,
    hues: ['#3f6fa8', '#e2b13c', '#f4f1e8'],
  },
} as const satisfies Record<string, Feast>;
export type FeastKey = keyof typeof FEASTS;
export const feastOf = (k: FeastKey): Feast => FEASTS[k];
/** By day of the year: 24 days, two a month. */
const DATES: Record<number, FeastKey> = {
  3: 'carnival',
  8: 'flowers',
  11: 'music',
  13: 'summer',
  17: 'harvest',
  19: 'halloween',
  22: 'noel',
  23: 'year',
};
/** With the seasons of a real sky, two for each of them: no Christmas market under a summer sun. */
const SEASONAL: FeastKey[][] = [
  ['noel', 'year'],
  ['carnival', 'flowers'],
  ['music', 'summer'],
  ['harvest', 'halloween'],
];
/** Days nobody else has taken: each town was founded on one of them, never the same as its neighbours. */
const OWN = [1, 5, 10, 15, 6, 14, 20, 9];
export const townDay = (city: number, seed: number) => OWN[(city + seed) % OWN.length];
/** Feast on this day in a town founded on day `own`. `season`: that of the sky, when it follows a clock of its own. */
export function feastOn(day: number, own: number, season = -1): FeastKey | null {
  const d = day % DAYS_PER_YEAR;
  if (season < 0) return d === own ? 'town' : (DATES[d] ?? null);
  if (d === (own === 5 ? 6 : own)) return 'town';
  return d === 5 ? SEASONAL[season][0] : d === 17 ? SEASONAL[season][1] : null;
}
/** The next feasts, from tomorrow on, as far as the season is known. */
export function agenda(tick: number, own: number, season: number, n = 3) {
  const today = Math.floor(tick / TICKS_PER_DAY),
    out: [FeastKey, number][] = [];
  for (let d = today; d < today + DAYS_PER_YEAR && out.length < n; d++) {
    const k = feastOn(d, own, season);
    if (k) out.push([k, d]);
  }
  return out;
}

/** How a town celebrates, for good until the mayor changes their mind: price for each inhabitant, crowd and joy. */
export const FEAST_STYLES = {
  sober: { name: 'Simple', desc: 'Quelques guirlandes. Pas cher, vite rentré.', cost: 0.5, crowd: 0.6, joy: 0.6 },
  plain: { name: 'Comme il faut', desc: 'Étals, musique et lumières.', cost: 1.2, crowd: 1, joy: 1 },
  grand: { name: 'Grandiose', desc: 'Toute la région en parle, le trésorier aussi.', cost: 3, crowd: 1.45, joy: 1.6 },
} as const;
export type FeastStyle = keyof typeof FEAST_STYLES;
export const FEAST_WAYS = Object.keys(FEAST_STYLES) as [FeastStyle, ...FeastStyle[]];
/** Police around the feast, for each inhabitant. */
export const FEAST_GUARD = 0.6;
/** What a bad feast looks like: 1 people stay at home and whistle, 2 they upset the stalls. */
export type Sour = 0 | 1 | 2;
export interface FeastDTO {
  style: FeastStyle;
  guard: boolean;
  /** The next ones, today's included: which, and on what day. */
  next: [FeastKey, number][];
  /** How the next one looks from here: 0 fine, 1 whistles, 2 trouble. */
  sour: Sour;
}
