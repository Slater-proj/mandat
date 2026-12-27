/**
 * Named places of a region: what a map maker would write on it. They are born with the world
 * and never move; only the bomb adds one.
 */
export const PLACE_KINDS = [
  'range',
  'volcano',
  'massif',
  'plateau',
  'pass',
  'lake',
  'sea',
  'river',
  'brook',
  'isle',
  'crater',
  'rock',
  'falls',
] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];
export interface PlaceDTO {
  k: PlaceKind;
  /** Empty for brooks and rocky knolls: too many, too small. */
  name: string;
  x: number;
  y: number;
  /** Radius in cells, for what has a round shape. */
  r?: number;
  /** Course of a mountain stream from its spring down to where the river begins: x, y, x, y... */
  line?: number[];
  /** Great falls: the way the water goes when it leaps, in radians. `x`, `y` is then the middle of the edge. */
  way?: number;
  /** Still water behind what blocks the stream: for each lake, the step it rises to, then its cells. */
  pools?: number[][];
}
/** Above this height, no tree grows. */
export const TREELINE = 18;

/**
 * alps: young chain folded by two plates. volcano: an old cone and its crater. massif: ancient mountains worn round.
 * rift: a plate tearing apart, with a long lake at the bottom. isles: a broken coast. delta: a great plain.
 */
export const LANDSCAPES = ['alps', 'volcano', 'massif', 'rift', 'isles', 'delta'] as const;
export type Landscape = (typeof LANDSCAPES)[number];
export const LANDSCAPE_NAMES: Record<Landscape, string> = {
  alps: 'Hautes montagnes',
  volcano: 'Volcan',
  massif: 'Vieux massif',
  rift: 'Grande faille et lac',
  isles: 'Côte et îles',
  delta: 'Delta et plaine',
};
