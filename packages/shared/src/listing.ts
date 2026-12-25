/**
 * Listed buildings: a mayor, or a petition, can decide that a building stays as it is. It then costs a daily grant and
 * holds its neighbours back; it brings visitors, attachment and value to its street. Rules live in sim/listing.ts.
 */
import type { BType } from './catalog.ts';

/** Inhabitants under which nobody talks of heritage yet, inhabitants per listed building, and the most one town keeps. */
export const LIST_FROM = 40,
  LIST_EACH = 180,
  LIST_MAX = 12;
/** How many buildings a town of this size may list. */
export const listRoom = (pop: number) => (pop < LIST_FROM ? 0 : Math.min(LIST_MAX, 1 + Math.floor(pop / LIST_EACH)));
/** Interest, out of 100, from which experts agree to list a building. */
export const WORTHY = 30;
/** Cells around a listed building where nothing rises above it, and where its charm is felt. */
export const HALO = 3,
  CHARM = 5;
/** Wear from which visitors turn away, and from which people get angry. */
export const SHABBY = 45,
  SHAME = 75;

export interface HeirloomDTO {
  id: number;
  name: string;
  t: BType;
  x: number;
  y: number;
  /** Day it was listed, and who asked for it. */
  day: number;
  by: 'mayor' | 'people';
  /** Day it was destroyed, 0 while it stands. */
  lost: number;
}
/** What the sheet of a building says about listing it. */
export interface ListingDTO {
  /** Day it was listed, 0 when it is not. */
  since: number;
  name: string;
  /** Interest out of 100, price of the study, daily grant. */
  merit: number;
  cost: number;
  grant: number;
  /** Why it cannot be listed today, or ''. */
  issue: string;
}
