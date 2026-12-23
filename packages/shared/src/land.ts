/**
 * Named places of a region: what a map maker would write on it. They are born with the world
 * and never move; only the bomb adds one.
 */
export const PLACE_KINDS = ['range', 'volcano', 'massif', 'lake', 'sea', 'river', 'isle', 'crater'] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];
export interface PlaceDTO {
  k: PlaceKind;
  name: string;
  x: number;
  y: number;
  /** Radius in cells, for what has a round shape. */
  r?: number;
  /** Course of a mountain stream from its spring down to where the river begins: x, y, x, y... */
  line?: number[];
}
/** Above this height, no tree grows. */
export const TREELINE = 18;
