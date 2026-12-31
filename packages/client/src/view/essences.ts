/** The kinds of trees and herbs of the map: shape, size and colours of each one, season after season. */

import { MAP } from '@mandat/shared';
import * as T from 'three';

/** The map is planted by squares: this many each way, this many cells wide. */
export const SECTORS = 8,
  SECTOR = Math.ceil(MAP / SECTORS);
export interface Wood {
  shape: number;
  /** Loses its leaves in winter. */
  fall: boolean;
  size: number;
  wide: number;
  tall: number;
  /** Colours for winter, spring, summer and autumn. */
  leaf: string[][];
}
export const TRUNK = ['#7c6a58', '#6d5c4b', '#87776a'];
export const wood = (
  shape: number,
  fall: boolean,
  size: number,
  wide: number,
  tall: number,
  ...leaf: string[][]
): Wood => ({
  shape,
  fall,
  size,
  wide,
  tall,
  leaf,
});
/** Look of each species, in the order of SPECIES. */
export const BARE = 5;
export const FROSTED = new T.Color(0.9, 1, 1.12);
export const WOODS: Wood[] = [
  wood(1, true, 1, 1, 1, TRUNK, ['#8cb35a', '#7ba850'], ['#5b8a40', '#6b9a46'], ['#b8762f', '#bd9438']),
  wood(
    6,
    true,
    1.2,
    1.12,
    1,
    TRUNK,
    ['#86ac52', '#79a04a'],
    ['#4f7d38', '#5b8a40', '#46743a'],
    ['#a8682c', '#8f5a2a', '#b98336'],
  ),
  wood(
    1,
    true,
    1.18,
    0.95,
    1.18,
    ['#8b8780', '#9a968e'],
    ['#9cc463', '#8fb959'],
    ['#5f9244', '#6a9c49'],
    ['#c98a35', '#b56a2c', '#d39a40'],
  ),
  wood(
    2,
    true,
    1.05,
    1,
    1.05,
    ['#aaa398', '#b9b2a6'],
    ['#a5c968', '#98bf60'],
    ['#82ab52', '#90b55c'],
    ['#e3bb45', '#d9a838'],
  ),
  wood(
    3,
    false,
    1.25,
    1,
    1.05,
    ['#4c6b4c', '#577653'],
    ['#517a4c', '#5d8453'],
    ['#4a7347', '#567e4c'],
    ['#4c7046', '#587a4c'],
  ),
  wood(
    0,
    false,
    1.12,
    1,
    1.12,
    ['#35553f', '#3d5f47'],
    ['#41704a', '#4a7a50'],
    ['#35603f', '#3d6b45', '#467549'],
    ['#38613f', '#416a46'],
  ),
  wood(7, true, 1.05, 1.15, 1, TRUNK, ['#a9c878', '#b6cf82'], ['#86a862', '#93b36c'], ['#c4b455', '#b3a94e']),
  wood(
    1,
    true,
    0.8,
    1,
    1,
    ['#6b4a42', '#7a574c'],
    ['#f3c9d6', '#f7dde4', '#edb7c8'],
    ['#5f8f48', '#6a9a50'],
    ['#c4502e', '#d06a35', '#a83f2c'],
  ),
  wood(
    4,
    true,
    1.15,
    1,
    1,
    ['#80756a', '#8f8475'],
    ['#cdd9a6', '#a6c274', '#dbe2bd'],
    ['#6c8f4c', '#7a9c55'],
    ['#94793c', '#a5683a'],
  ),
  wood(
    8,
    true,
    1.35,
    1,
    1.12,
    ['#cfc9bc', '#bdb6a8'],
    ['#93bb58', '#86ae50'],
    ['#5e8f45', '#699a4b'],
    ['#e0b93f', '#cfa738'],
  ),
  // Maple: the fire of autumn.
  wood(
    1,
    true,
    1.05,
    1.05,
    1,
    TRUNK,
    ['#a3b84f', '#b5b257'],
    ['#5f9340', '#6c9c48'],
    ['#c8442a', '#d9622b', '#b5342b', '#e08a34'],
  ),
  // Larch: the only conifer that turns to gold and stands bare in winter.
  wood(
    0,
    true,
    1.1,
    0.85,
    1.1,
    ['#8a7661', '#7a6754'],
    ['#a9cc70', '#9ac263'],
    ['#6f9f55', '#7dab5e'],
    ['#dba63a', '#cf9330', '#e3b54e'],
  ),
  // Chestnut: wide, dark, and white with candles in spring.
  wood(
    6,
    true,
    1.3,
    1.2,
    0.95,
    TRUNK,
    ['#a8c477', '#b9ca90', '#8fb45c'],
    ['#41702f', '#4c7c37'],
    ['#a5742f', '#8c5f2a'],
  ),
  // Ash: tall and airy, the last to wake up in spring, yellow for a week in autumn.
  wood(
    1,
    true,
    1.2,
    0.95,
    1.15,
    ['#9b958a', '#8a857b'],
    ['#a8bd7c', '#97b06b'],
    ['#6f9d55', '#7ba75f'],
    ['#d8c65a', '#c9b44e'],
  ),
  // Alder: dark, by the water, and green until its leaves fall.
  wood(
    2,
    true,
    0.95,
    1.25,
    0.92,
    ['#5f4d42', '#6d584a'],
    ['#7d9c52', '#6f8f48'],
    ['#40693a', '#4a7340'],
    ['#5c7440', '#6b7a45'],
  ),
  // Rowan: small, red with berries before it is red with leaves.
  wood(
    1,
    true,
    0.72,
    0.95,
    1.05,
    TRUNK,
    ['#a9c878', '#d6dcb4'],
    ['#6f9a4c', '#7f9a4a', '#b0713c'],
    ['#d2452c', '#e0672f', '#c23a34'],
  ),
  // Linden: a full dome, pale with flowers in early summer.
  wood(
    1,
    true,
    1.3,
    1.08,
    1.1,
    TRUNK,
    ['#a6cb68', '#98bf5c'],
    ['#7fae52', '#8fb75c', '#a3bf66'],
    ['#e0c345', '#d2ae3a'],
  ),
  // Cypress: a dark flame, the same all year round.
  wood(
    8,
    false,
    0.95,
    0.8,
    1,
    ['#2f4b38', '#36543f'],
    ['#3a5e42', '#42684a'],
    ['#335540', '#3b5f46'],
    ['#345440', '#3c5c45'],
  ),
  // Crab apple: low and crooked, all white and pink for ten days.
  wood(
    6,
    true,
    0.68,
    1.1,
    1.05,
    TRUNK,
    ['#fbeef0', '#f6d5de', '#ffffff'],
    ['#6d9950', '#7ba45a'],
    ['#c9a03e', '#b9803a', '#c4583a'],
  ),
];
/** Trees that turn up alone among the others: neither cypress nor willow, which have a place of their own. */
export const STRAYS = [1, 2, 3, 4, 5, 10, 13, 16];
/** Zoned plots have their own materials; the empty ones are drawn plain. */
export const PLAIN = new Map<string, number>();
export const MEADOW = [
  ['#d9463a', '#e2553f', '#a9b85f'],
  ['#9a7fd0', '#8a72c4', '#b79be0'],
  ['#f2c84b', '#e6d14f', '#c2b96a'],
  ['#f4efe2', '#f3b3c3', '#a9c46f'],
];
export const WHITE = new T.Color('#ffffff');
