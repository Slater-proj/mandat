import type { FeastKey } from './feasts.ts';

/** What brings people together for pleasure: concerts, street parties, weddings. Same words for the server and the map. */

export const GATHERINGS = {
  concert: { name: 'Concert', desc: 'Une scène sur la pelouse du stade, et une ville qui chante faux.' },
  street: { name: 'Fête de quartier', desc: 'La rue est fermée, chacun descend sa table et son plat.' },
  wedding: { name: 'Mariage', desc: 'Les proches attendent devant la porte, les poches pleines de pétales.' },
  meet: {
    name: 'Rencontre',
    desc: 'Un tapis rouge, des photographes, et des admirateurs qui attendent une signature.',
  },
  feast: { name: 'Fête', desc: 'Toute la ville devant la mairie, sous les guirlandes.' },
} as const;
export type GatheringKind = keyof typeof GATHERINGS;
/** Hour each one begins, and how many hours it lasts. */
export const HOURS: Record<GatheringKind, readonly [number, number]> = {
  concert: [20, 3],
  street: [12, 5],
  wedding: [15, 2],
  meet: [18, 2],
  // Each feast has hours of its own, see feasts.ts.
  feast: [15, 6],
};
/** Hours after the beginning of a wedding when the doors open and the couple comes out. */
export const DOORS = 0.8;
/** What a seat costs, and what a mayor pays to bring a star in person: a fee, and so much for each inhabitant. */
export const ENTRY = 8,
  STAR = [2600, 5] as const;
export const starCost = (pop: number) => STAR[0] + Math.round(pop * STAR[1]);

export interface GatheringDTO {
  i: number;
  c: number;
  k: GatheringKind;
  /** The stadium, a house of the street, or the place where they marry. */
  b: number;
  /** Tick at which it begins, and at which it is over. */
  at: number;
  u: number;
  /** Name of the band, of the street, or of the couple. */
  s: string;
  /** Those who are there now; children below zero. */
  w: number[];
  /** The two who marry. */
  pair?: [number, number];
  /** The star who meets their public. */
  o?: number;
  /** Closed stretch of street, cell by cell. */
  way?: number[];
  /** Which feast, and how it turns: 1 whistles, 2 stalls overturned. */
  f?: FeastKey;
  z?: 1 | 2;
}
