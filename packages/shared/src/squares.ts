/**
 * Squares, gardens and parks: open ground where people walk in from every side. What stands in the middle, what one
 * walks on, what grows and where one sits are choices of the mayor, packed in the `look` of the building.
 */
import type { BType } from './catalog.ts';

export const OPEN_AIR = ['park', 'garden', 'square', 'plaza', 'esplanade'] as const satisfies BType[];
export type Green = (typeof OPEN_AIR)[number];
export const isGreen = (t: string): t is Green => (OPEN_AIR as readonly string[]).includes(t);
/** Cells one walks across the grass from the nearest street. */
export const STROLL_IN = 6;

export const TOO_FAR = 'Trop loin d’une rue : on y vient à pied, en quelques pas';

export const CENTRES = [
  'Fontaine',
  'Bassin',
  'Statue de la fondation',
  'Cavalier de bronze',
  'Obélisque',
  'Grand arbre',
  'Kiosque à musique',
  'Horloge',
  'Sculpture moderne',
  'Massif fleuri',
  'Jeux d’enfants',
  'Espace dégagé',
] as const;
export const GROUNDS = [
  'Pelouse et allées',
  'Dalles claires',
  'Pavés gris',
  'Sable stabilisé',
  'Damier',
  'Briques',
] as const;
export const PLANTINGS = [
  'Arbres d’ombrage',
  'Arbres en fleurs',
  'Haies taillées',
  'Parterres fleuris',
  'Bacs et buissons',
  'Ifs en cône',
  'Massifs sauvages',
  'Sans plantation',
] as const;
export const SEATS = [
  'Bancs',
  'Terrasses de café',
  'Étals de marché',
  'Tables de jeu',
  'Bancs et lampadaires',
  'Rien',
] as const;
/** Colours of the flowers. */
export const BEDS = ['#d8433b', '#f2c84b', '#f7f1ea', '#b06fc4', '#e36a86', '#e58a3a', '#5a7fd0', '#c2497f'] as const;

export interface GreenLook {
  centre: number;
  ground: number;
  plants: number;
  seats: number;
  bloom: number;
}
/** Somebody has chosen: without this bit, the square follows its seed. */
const CHOSEN = 1 << 16;
export const packGreen = (l: GreenLook) =>
  CHOSEN | l.centre | (l.ground << 4) | (l.plants << 7) | (l.seats << 10) | (l.bloom << 13);
/** Ready-made parks, from the seed of the building: a town with ten of them never sees the same one twice in a row. */
const SEEDED: GreenLook[] = [
  { centre: 1, ground: 0, plants: 0, seats: 0, bloom: 0 },
  { centre: 9, ground: 0, plants: 2, seats: 0, bloom: 1 },
  { centre: 10, ground: 0, plants: 0, seats: 4, bloom: 4 },
  { centre: 5, ground: 0, plants: 6, seats: 0, bloom: 3 },
  { centre: 2, ground: 3, plants: 3, seats: 0, bloom: 2 },
  { centre: 8, ground: 0, plants: 4, seats: 3, bloom: 5 },
];
export const greenLook = (look: number, v = 0): GreenLook =>
  look & CHOSEN
    ? {
        centre: (look & 15) % CENTRES.length,
        ground: ((look >> 4) & 7) % GROUNDS.length,
        plants: (look >> 7) & 7,
        seats: ((look >> 10) & 7) % SEATS.length,
        bloom: (look >> 13) & 7,
      }
    : SEEDED[v % SEEDED.length];
/** Radius taken by what stands in the middle, in cells, for a plot of `n` cells. Nobody walks through it. */
export function heart(centre: number, n: number): number {
  const top = [0.17, 0.4, 0.62][Math.min(2, n - 1)];
  return centre === 11 ? 0 : centre === 10 ? top * 1.1 : centre === 7 || centre === 4 ? top * 0.62 : top;
}
/** Everything people walk around, as circles on the ground: the heart, and what fills the four quarters of a large one. */
export function standing(l: Pick<GreenLook, 'centre' | 'plants'>, n: number): [x: number, z: number, r: number][] {
  const r = heart(l.centre, n),
    out: [number, number, number][] = r ? [[0, 0, r]] : [];
  if (n > 1 && l.plants !== 7) {
    const [d, q] = n > 2 ? [0.84, 0.19] : [0.54, 0.105];
    for (const [a, b] of [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ])
      out.push([a * d, b * d, q]);
  }
  return out;
}
/** Width of the band along the edge given to trees and benches: people walk inside it. */
export const BAND = 0.17;
/** Price of new works, for each cell of the square. */
export const DRESS_COST = 260;
