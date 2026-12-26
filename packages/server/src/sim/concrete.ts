/**
 * What a city does to the land it covers. Every road and every roof seals the ground: water runs off, stone keeps the
 * heat, and nothing grows. Biodiversity is what is left: trees, clean water, breathable air, and room for animals.
 */
import { CELLS, cx, cy, idx, inMap, MAP } from '@mandat/shared';
import { clamp } from './rng.ts';
import type { City, World } from './world.ts';

/** Buildings that keep their ground alive. */
const GREEN = new Set(['park', 'garden', 'reserve', 'farm', 'glasshouse', 'cabin']);
export const sealedCell = (w: World, i: number) => {
  if (w.road[i]) return true;
  const b = w.at[i] ? w.buildings.get(w.at[i]) : undefined;
  return !!b && !GREEN.has(b.type) && b.wild < 60;
};
export function landDaily(w: World) {
  const n = w.cities.map(() => ({ all: 0, stone: 0, tree: 0, live: 0 }));
  for (let i = 0; i < CELLS; i++) {
    const o = w.owner[i] - 1;
    if (o < 0) continue;
    const q = n[o];
    q.all++;
    if (sealedCell(w, i)) q.stone++;
    else if (w.tree[i]) q.tree++;
    else if (!w.zone[i]) q.live++;
    // Trees choke in thick smoke.
    if (w.tree[i] && w.pollution[i] > 58 && w.rng.chance(0.012)) {
      w.tree[i] = 0;
      w.touch(i);
    }
  }
  for (const c of w.cities) {
    const q = n[c.id];
    if (!c.founded || !q.all) continue;
    c.sealed = Math.round((100 * q.stone) / q.all);
    const aim = target(w, c, q.tree / q.all, q.live / q.all);
    // Species leave slowly, and come back more slowly still.
    c.bio = Math.round(clamp(c.bio + clamp(aim - c.bio, -0.9, 0.45)) * 100) / 100;
    if (c.pop > 150) c.boost += clamp((c.bio - 38) / 38, -1, 0.6) * 0.09;
  }
}
const target = (w: World, c: City, wood: number, open: number) =>
  clamp(
    22 +
      wood * 95 +
      open * 42 +
      (c.river - 50) * 0.16 -
      c.sealed * 0.3 -
      Math.max(0, c.pollution - 10) * 0.7 +
      c.greens.wild * 0.06 -
      (c.greens.level === 3 ? 1.5 : 0) +
      Math.min(12, w.of(c.id, 'reserve').length * 6) +
      Math.min(9, (w.of(c.id, 'park').length + w.of(c.id, 'garden').length * 3) * 0.7),
  );
/** Sealed cells around a place, out of 24: seeds find no earth between two walls. */
export function hemmed(w: World, i: number): number {
  let n = 0;
  const x = cx(i),
    y = cy(i);
  for (let b = -2; b <= 2; b++)
    for (let a = -2; a <= 2; a++) if ((a || b) && inMap(x + a, y + b) && sealedCell(w, idx(x + a, y + b))) n++;
  return n;
}
/** Share of the map a city holds, 0 to 100. */
export const shareOf = (c: City) => (100 * c.land) / (MAP * MAP);
