/** The marvels of the world, one of each on a map: see shared/marvels.ts for what they cost and what they bring. */
import { ANTIQUITY } from './antiquity.ts';
import { Carver } from './carve.ts';
import { EMBLEMS } from './emblems.ts';
import type { Kit } from './models.ts';
import { SKYLINE } from './skyline.ts';

const ALL = { ...SKYLINE, ...ANTIQUITY, ...EMBLEMS };
/** Adds the marvel to the kit. Returns false for any other type. */
export function marvel(k: Kit, type: string): boolean {
  const draw = ALL[type];
  if (!draw) return false;
  draw(new Carver(k));
  return true;
}
