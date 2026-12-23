/**
 * Good and bad addresses. The standing of a street is that of the people who live there; it draws their like, moves
 * land prices, and in time changes the houses: some streets gentrify, others are left to rot, and trouble settles where
 * poverty, idleness and an absent police meet. Nobody draws these districts: they form, and can be won back.
 */
import { ADULT, CELLS, RETIRE } from '@mandat/shared';
import { paint } from './air.ts';
import { classOf } from './estate.ts';
import { remember } from './people.ts';
import type { World } from './world.ts';

const REACH = 5;
/** Names of the kinds of district, from the standing of a cell (0 to 4). */
export function kindOf(w: World, i: number): string {
  const s = w.standing[i];
  if (!s) return '';
  if (s < 0.98) return w.danger[i] > 28 ? 'Quartier malfamé' : 'Quartier pauvre';
  return s < 1.35 ? 'Quartier populaire' : s < 1.95 ? 'Quartier de classe moyenne' : 'Beaux quartiers';
}
/** Who lives where, and what it does to each street. Once a day, after the maps. */
export function districtsDaily(w: World) {
  const sum = new Float32Array(CELLS),
    n = new Float32Array(CELLS),
    r = w.rng,
    homes: [number, number][] = [];
  for (const b of w.buildings.values()) {
    if (b.type !== 'res' || b.dead || !b.res.length) continue;
    let k = 0,
      idle = 0,
      grown = 0;
    for (const id of b.res) {
      const a = w.agents.get(id);
      if (!a) continue;
      const age = w.age(a);
      if (age < ADULT) continue;
      grown++;
      k += classOf(w, a);
      if (!a.job && age < RETIRE) idle++;
    }
    if (!grown) continue;
    const m = k / grown;
    paint(b.x, b.y, REACH, (i, f) => {
      sum[i] += m * f * grown;
      n[i] += f * grown;
    });
    // Poverty alone is no crime: it takes idle days and streets nobody watches.
    const i = w.cellOf(b);
    homes.push([b.id, i]);
    if (m < 1.1 && idle && w.cover.police[i] < 45) w.danger[i] = Math.min(100, w.danger[i] + 0.5 * idle);
  }
  // Never quite zero where people live: zero means nobody does.
  for (let i = 0; i < CELLS; i++) w.standing[i] = n[i] > 0.8 ? Math.max(0.05, sum[i] / n[i]) : 0;
  for (const [id, i] of homes) {
    const b = w.buildings.get(id)!,
      s = w.standing[i];
    if (w.day - b.born < 12 || b.ready > w.tick) continue;
    let to = b.q;
    if (s > 1.9 && w.value[i] > 56 && b.q < 3 && r.chance(0.012)) to++;
    else if (s < 0.9 && w.value[i] < 34 && b.q > 0 && r.chance(0.01)) to--;
    if (to === b.q) continue;
    const up = to > b.q;
    b.q = to;
    w.dirtyBuildings.add(b.id);
    for (const q of b.res) {
      const a = w.agents.get(q);
      if (a)
        remember(w, a, up ? 'La rue s’embellit, les loyers aussi' : 'L’immeuble n’est plus entretenu', up ? 6 : -9);
    }
  }
}
