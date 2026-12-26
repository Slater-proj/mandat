/** The street against the mayor: marches, and people who move into empty buildings. Same words for the server and the map. */
import { cx, cy, TICKS_PER_HOUR } from './constants.ts';
import { DEMANDS } from './unions.ts';

/** What a mayor can answer to a march. */
export const MARCH_ANSWERS = ['none', 'hear', 'escort', 'disperse'] as const;
export type MarchAnswer = (typeof MARCH_ANSWERS)[number];
export const MARCH_CHOICES: Record<MarchAnswer, { name: string; desc: string }> = {
  none: {
    name: 'Laisser défiler',
    desc: 'Aucun uniforme. Une foule calme le reste ; une foule en colère casse sans être gênée.',
  },
  hear: {
    name: 'Recevoir une délégation',
    desc: 'La colère retombe. Mais ceux que vous avez déjà reçus pour rien ne vous croient plus.',
  },
  escort: { name: 'Encadrer', desc: 'La police suit le cortège et protège les vitrines, sans charger.' },
  disperse: {
    name: 'Disperser',
    desc: 'La police charge. Des blessés, des arrestations, et une rancune qui dure si la foule était calme.',
  },
};
/** What it can do about squatters. */
export const SQUAT_ANSWERS = ['leave', 'sign', 'house', 'evict'] as const;
export type SquatAnswer = (typeof SQUAT_ANSWERS)[number];
export const SQUAT_CHOICES: Record<SquatAnswer, { name: string; desc: string }> = {
  leave: { name: 'Fermer les yeux', desc: 'Gratuit. Les voisins se plaignent, et un feu de fortune peut mal tourner.' },
  sign: {
    name: 'Signer une convention',
    desc: 'La ville paie l’eau et la sécurité : l’immeuble ne tombe plus en ruine, le voisinage souffle.',
  },
  house: { name: 'Reloger', desc: 'Un vrai logement pour chacun, si la ville en a de libres.' },
  evict: {
    name: 'Faire évacuer',
    desc: 'La police vide l’immeuble et mure la porte. Ils dormiront ailleurs, ou dehors.',
  },
};
/** Daily cost of an agreement and price of a new start, per person. */
export const SIGNED = 7,
  REHOUSED = 380;

/**
 * Hours of gathering, of walking and of standing before the town hall, and the hour the first ones arrive. In the morning,
 * on a working day: whoever walks is not at work.
 */
export const MARCH_AT = 10,
  GATHER = 1,
  WALK = 2,
  STAND = 2;
export interface MarchDTO {
  i: number;
  c: number;
  /** Key of PROMISES: what they ask for. */
  k: string;
  /** Tick at which they gather, and at which it is over. */
  at: number;
  u: number;
  /** Street followed, cell by cell, from the meeting point to the town hall. */
  way: number[];
  v: MarchAnswer;
  /** 0 calm, 1 tense, 2 riot. */
  l: 0 | 1 | 2;
  /** Marchers present, shops broken, people arrested. */
  w: number[];
  /** Officers in the street. */
  p: number;
  b: number;
  j: number;
  /** Union that called for it (index in UNIONS), -1 when the inhabitants did it alone. */
  s: number;
  /** Once it is a riot: how far along the way the two sides face each other. */
  f?: number;
  /** Barricades: place along the way, solidity from 0 to 100, and whether it burns. */
  bars: [number, number, boolean][];
  /** Wounded among the crowd and among the police, cars burnt. */
  h: [number, number, number];
}
export interface SquatDTO {
  b: number;
  c: number;
  n: number;
  /** Those who are there now. */
  w: number[];
  /** Day they came in. */
  s: number;
  v: SquatAnswer;
}
/** How far the head of the march has come, in cells along its way. */
export function headOf(m: Pick<MarchDTO, 'at' | 'way' | 'f'>, tick: number): number {
  if (m.f !== undefined) return m.f;
  const t = (tick - m.at) / TICKS_PER_HOUR - GATHER;
  return Math.max(0, Math.min(1, t / WALK)) * (m.way.length - 1);
}
/** A point along the way, and the direction of the street there. */
export function alongWay(way: number[], s: number): { x: number; y: number; a: number } {
  const n = way.length - 1,
    k = Math.max(0, Math.min(n, s)),
    i = Math.min(Math.floor(k), Math.max(0, n - 1)),
    f = k - i,
    p = way[i],
    q = way[Math.min(n, i + 1)];
  return {
    x: cx(p) + (cx(q) - cx(p)) * f + 0.5,
    y: cy(p) + (cy(q) - cy(p)) * f + 0.5,
    a: Math.atan2(cx(q) - cx(p), cy(q) - cy(p)),
  };
}
/** What is written on the signs. */
export const SLOGANS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(DEMANDS).map(([k, d]) => [k, d.slogan])),
  lowTaxes: 'Trop d’impôts',
  healthcare: 'Des soins, maintenant',
  schooling: 'Une école pour nos enfants',
  safety: 'On a peur le soir',
  transport: 'Des bus, pas des promesses',
  greenCity: 'On veut respirer',
  employment: 'Du travail',
  housing: 'Un toit pour tous',
  culture: 'La ville est morte',
  cleanHands: 'Rendez l’argent',
  roots: 'Nos racines, nos fêtes',
  budget: 'Qui a vidé la caisse ?',
  rockets: 'Pas de fusée sur nos toits',
};
