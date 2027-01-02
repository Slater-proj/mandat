/** Things people stop to look at, and the one a town hall plans: a tall building brought down with charges. */
import type { BType } from './catalog.ts';
import { isGreen } from './squares.ts';

export type SightKind = 'charges' | 'fire' | 'crash' | 'trapped';
export interface SightDTO {
  i: number;
  c: number;
  k: SightKind;
  /** Middle of what is looked at, and half its width in cells. */
  x: number;
  y: number;
  r: number;
  /** Building with charges in it. */
  b?: number;
  /** Tick it happens, and tick everybody goes home. */
  at: number;
  u: number;
  /** Those who are there. */
  w: number[];
}
/** Hour of the blast, and hours before it when the building and its street are emptied. */
export const BLAST_AT = 10,
  SWEEP_FOR = 2,
  /** Cells kept empty around the walls, and how far the dust goes. */
  KEEP_OFF = 1.2;
/** A house is taken down by a digger. Charges are for what is too tall or too wide for its arm. */
export const chargeable = (t: BType, lv: number, n: number, floors: number) =>
  !isGreen(t) && (floors >= 6 || lv >= 3 || n > 2);
/** Drilling, charges, bailiffs and guards, in euros. */
export const chargesCost = (n: number, floors: number) =>
  Math.round((300 + 45 * n * n * Math.max(2, floors)) / 10) * 10;
