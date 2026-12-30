/** Windmills seen by the animals: blades that kill birds on windy days, and a noise the others keep away from. */
import { ANIMALS, type Animal } from '@mandat/shared';
import { fell } from './fauna.ts';
import { gust } from './plants.ts';
import type { Building, World } from './world.ts';

/** Those that fly at the height of the blades. */
export const FLYERS: ReadonlySet<Animal> = new Set<Animal>(['goose', 'stork', 'duck']);
/** How far from the mast a flock is in danger, in cells. */
export const SWEEP = 5;
/** Odds that a mill takes one bird of a flock right under it, on a day of steady wind. */
const RISK = 0.05;
const middle = (b: Building) => [b.x + b.n / 2, b.y + b.n / 2] as const;

/** Birds that live within reach of a mill, right now. */
export function flockBy(w: World, b: Building): number {
  const [x, y] = middle(b);
  return w.herds.reduce((n, h) => n + (FLYERS.has(h.k) && Math.hypot(h.x - x, h.y - y) < SWEEP ? h.m.length : 0), 0);
}
/** Once a day: the closer the flock and the stronger the wind, the more likely it is that one of them is hit. */
export function bladesDaily(w: World) {
  const flocks = w.herds.filter((h) => FLYERS.has(h.k));
  if (!flocks.length) return;
  for (const b of w.buildings.values()) {
    if (b.type !== 'wind' || !b.on) continue;
    const [x, y] = middle(b);
    for (const h of flocks) {
      const d = Math.hypot(h.x - x, h.y - y);
      if (d >= SWEEP || !h.m.length || !w.rng.chance(RISK * gust(w) * (1 - d / SWEEP))) continue;
      fell(w, h, 'blade');
      // Told once in a while: a mast in the wrong place kills all year round.
      if (w.rng.chance(0.25))
        w.say(b.city, 'life', `Oiseau tué par les pales d’une éolienne : ${ANIMALS[h.k].one.toLowerCase()}`, {
          x: b.x,
          y: b.y,
        });
    }
  }
  if (w.herds.some((h) => !h.m.length)) w.herds = w.herds.filter((h) => h.m.length);
}
