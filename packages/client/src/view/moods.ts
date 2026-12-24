/**
 * Colours of the streets. In a real town they are no lottery: a district was built within a few years, out of the same
 * quarry, the same kiln or the same pots of paint. So each district draws one mood among those of its style, its
 * buildings share it, and each of them wears its own nuance of it: older, paler, warmer than next door.
 */
import type { BuildingDTO } from '@mandat/shared';

export interface Mood {
  wall: string[];
  roof: string[];
  trim: string[];
  /** Walls laid in bricks, whatever the style is made of. */
  brick?: string[];
  /** Roofs of tiles instead of the usual material of the style. */
  tile?: boolean;
}
/** Per style, in the order of STYLES in the catalogue. */
export const MOODS: Mood[][] = [
  // Classical: cut stone.
  [
    // Pale limestone under zinc.
    {
      wall: ['#f2e6d0', '#ece0c8', '#f6f1e7', '#e6d8bd', '#efe3d3'],
      roof: ['#7f919e', '#6d7986', '#8896a2'],
      trim: ['#ffffff', '#d9cdb4'],
    },
    // Golden stone and flat tiles.
    {
      wall: ['#e6cb98', '#dcbd87', '#ecd8ae', '#d3b381', '#e9d2a8'],
      roof: ['#9c6a4c', '#8b5b43', '#a97a58'],
      trim: ['#fbf1da', '#8d9a86'],
      tile: true,
    },
    // Grey stone and slate, as in towns of rain and wind.
    {
      wall: ['#cfcec6', '#c2c2bb', '#dbd9cf', '#b5b6b1', '#d5cfc1'],
      roof: ['#4d5963', '#59656f', '#434d57'],
      trim: ['#ffffff', '#3f5a6e', '#7a3b3b'],
    },
    // Brick with stone corners.
    {
      wall: ['#b9705a', '#c98a70', '#e9dcc0', '#ab6450', '#e2d2b4'],
      roof: ['#59656f', '#6d7986'],
      trim: ['#f3e9d4', '#efe3cc'],
      brick: ['#b9705a', '#c98a70', '#ab6450'],
    },
    // Terraces painted in soft colours.
    {
      wall: ['#e9cdbb', '#d3dfd3', '#cddae2', '#f0e2b6', '#efe9dd', '#dccfe0'],
      roof: ['#6d7986', '#7b8a80', '#8a6f63'],
      trim: ['#ffffff', '#f4f1ea'],
    },
  ],
  // Brick suburbs.
  [
    // Red.
    {
      wall: ['#a85a44', '#b8664b', '#9c5545', '#b25f4a', '#d9c3a5'],
      roof: ['#5f666d', '#4d5a58', '#6f7880'],
      trim: ['#f1e8da', '#ffffff'],
    },
    // Orange, under tiles.
    {
      wall: ['#c47c5c', '#cf8a64', '#bd7a63', '#d39a73', '#e4cdab'],
      roof: ['#8f4f3b', '#7d4637', '#9b5b43'],
      trim: ['#f1e8da', '#5a6b50'],
      tile: true,
    },
    // Yellow stock bricks blackened by time.
    {
      wall: ['#cbb184', '#c0a574', '#d6c093', '#b39a6f', '#a98a68'],
      roof: ['#4f565d', '#5f666d'],
      trim: ['#ffffff', '#23303c', '#2f4f3f'],
    },
    // Plum and brown.
    {
      wall: ['#7f4a42', '#8a4a40', '#94594b', '#6f423d', '#b98f74'],
      roof: ['#6f7880', '#58606a'],
      trim: ['#d8c9b4', '#e8dcc6'],
    },
    // Limewashed: the bricks still show.
    {
      wall: ['#e9e4d9', '#dcd6ca', '#c9cdca', '#efe9dc', '#b8664b'],
      roof: ['#5f666d', '#7a4438', '#8d7a6a'],
      trim: ['#3b4a56', '#ffffff', '#7a3b35'],
    },
  ],
  // Southern render.
  [
    // Ochres.
    {
      wall: ['#efcf9a', '#e9b98a', '#f3dcb4', '#f0c987', '#f6efe2'],
      roof: ['#c9744f', '#bd6845', '#d58a5f'],
      trim: ['#fff6e4', '#8fae9a'],
    },
    // Red earth.
    {
      wall: ['#cf7f5c', '#d98b6a', '#c26f51', '#e2a47c', '#eec3a0'],
      roof: ['#a9583c', '#b9684a'],
      trim: ['#fff2dc', '#7fa3b5'],
    },
    // White walls, blue woodwork.
    {
      wall: ['#fbfaf5', '#f4f1e8', '#ffffff', '#eef1ef', '#f7efe0'],
      roof: ['#d58a5f', '#c98a66', '#dba27c'],
      trim: ['#2f6fae', '#4f8fbf', '#3b7f8f'],
    },
    // Harbour fronts, each house its own colour so that sailors would find theirs.
    {
      wall: ['#efc36f', '#e59a86', '#a9c9a4', '#9fc3d3', '#f0d9b0', '#dc7f6a'],
      roof: ['#b98a62', '#bd6845', '#a9583c'],
      trim: ['#ffffff', '#fff6e4'],
    },
    // Faded roses and sage.
    {
      wall: ['#e8c4bd', '#dfae9a', '#efd8cf', '#cfd9cf', '#efe6da'],
      roof: ['#8f5a44', '#a56a4e', '#b98a62'],
      trim: ['#8fae9a', '#fff6e4', '#8a6f63'],
    },
  ],
  // Timber.
  [
    // Honey.
    {
      wall: ['#c89b68', '#b5875a', '#d8b183', '#a97c55', '#e6dccb'],
      roof: ['#5b6a5f', '#76695a', '#6d7b74'],
      trim: ['#f5efe2', '#7a5a3f'],
    },
    // Left to the weather: silver.
    {
      wall: ['#b3aea4', '#a29d94', '#c4bfb4', '#98948d', '#c9ac86'],
      roof: ['#59636a', '#6d7b74'],
      trim: ['#ffffff', '#c98a2c'],
    },
    // Copper red with white corners.
    {
      wall: ['#94402f', '#a24a36', '#8a3a2d', '#ad5a42', '#e9dfc9'],
      roof: ['#4f565d', '#3f474f'],
      trim: ['#ffffff', '#fbf6ea'],
    },
    // Charred black.
    {
      wall: ['#43464a', '#35383c', '#54585c', '#c89b68', '#4c4a47'],
      roof: ['#2f3338', '#59636a', '#5b6a5f'],
      trim: ['#d8b183', '#e6dccb'],
    },
    // Northern harbour paints.
    {
      wall: ['#d8a94f', '#a24a3a', '#5f7f95', '#ece4d2', '#6f8f78', '#c9764c'],
      roof: ['#4d5963', '#5f666d'],
      trim: ['#ffffff', '#fbf6ea'],
    },
  ],
  // Contemporary: concrete, glass, sheet metal.
  [
    // White on white.
    {
      wall: ['#f4f4f0', '#ffffff', '#e6e9e9', '#eceae4', '#c9d0d4'],
      roof: ['#cfd4d6', '#e8eae8'],
      trim: ['#2f3a44', '#8b9298'],
    },
    // Sand and bronze.
    {
      wall: ['#ddd0ba', '#cdbda3', '#e8dfcf', '#b7a68b', '#8f7a62'],
      roof: ['#bcb3a4', '#d8d2c6'],
      trim: ['#6b543c', '#4a3f35'],
    },
    // Charcoal and wood tones.
    {
      wall: ['#3f474f', '#59636b', '#d9d6cf', '#4b4f52', '#a98260'],
      roof: ['#8b9298', '#6d767d'],
      trim: ['#e8a35c', '#f2f2ee'],
    },
    // Terracotta panels.
    {
      wall: ['#c5846a', '#b8735a', '#e6d9cc', '#d3a48c', '#f1ece4'],
      roof: ['#aab2b7', '#cfd4d6'],
      trim: ['#5a3f35', '#f6f1e7'],
    },
    // Sage, moss and pale concrete.
    {
      wall: ['#a7b39f', '#8f9f8b', '#dfe3da', '#c4ccbd', '#6f7f70'],
      roof: ['#b9c0b6', '#cfd4d6'],
      trim: ['#3f4f45', '#f2f4ee'],
    },
    // White with one frank colour, as architects of the seventies liked it.
    {
      wall: ['#f4f4f0', '#dfe3e4', '#eceff0', '#ffffff'],
      roof: ['#cfd4d6', '#aab2b7'],
      trim: ['#e2683c', '#f2b43c', '#3f8f8a'],
    },
  ],
  // Tomorrow.
  [
    // Ice.
    {
      wall: ['#e9f3f4', '#d3e6ea', '#f6fbfa', '#bcd9df'],
      roof: ['#7fc09a', '#a9dcd2'],
      trim: ['#4fd0c4', '#7aa8ff'],
    },
    // Pearl and gold.
    {
      wall: ['#f3ece0', '#e6dac6', '#fbf7ef', '#d6c5a8'],
      roof: ['#cbb98f', '#e9e2d2'],
      trim: ['#ffb45c', '#e0c27a'],
    },
    // Rose quartz.
    {
      wall: ['#f1dfdf', '#e3c9cb', '#faf1ef', '#cfb0b6'],
      roof: ['#c9a6ad', '#efe4e2'],
      trim: ['#ff9f8a', '#c9a0ff'],
    },
    // Graphite.
    {
      wall: ['#5b666f', '#47515a', '#8a969e', '#dfe6e9'],
      roof: ['#3f4850', '#7fc09a'],
      trim: ['#7ae0ff', '#4fd0c4'],
    },
  ],
];
/** Side of a district, in cells: about two hundred metres. */
const DISTRICT = 16;
export const PLAIN = [1, 1, 1] as const;
const mix = (a: number, b: number, c: number) => {
  let h = Math.imul(a + 374761, 668265263) ^ Math.imul(b + 982451, 374761393) ^ Math.imul(c + 7919, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
type Spot = Pick<BuildingDTO, 'x' | 'y' | 'g' | 'city'>;
/** Mood of a building among `n`. Edges are not drawn with a ruler: near one, some houses belong to the other side. */
export function moodOf(b: Spot, n: number) {
  const blur = (s: number) => (mix(b.g, s, 3) - 0.5) * 5,
    x = Math.floor((b.x + blur(1)) / DISTRICT),
    y = Math.floor((b.y + blur(2)) / DISTRICT);
  return Math.floor(mix(x, y, b.city) * n) % n;
}
/** The nuance of a building: a little paler or darker, warmer or colder. Never another colour. */
export function washOf(b: Pick<BuildingDTO, 'g'>): readonly number[] {
  const light = 0.92 + mix(b.g, 11, 5) * 0.14,
    warm = (mix(b.g, 12, 5) - 0.5) * 0.07;
  return [light * (1 + warm), light, light * (1 - warm)];
}
