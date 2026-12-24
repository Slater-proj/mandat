import { BUILDINGS, HOBBY_BEST, idx, inMap, MODES, OUTINGS, ROSTERS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { die, maps } from '../src/sim/city.ts';
import { createWorld } from '../src/sim/engine.ts';
import { outside } from '../src/sim/sky.ts';
import { productionDaily } from '../src/sim/works.ts';
import type { World } from '../src/sim/world.ts';
import { run } from './helpers.ts';

/** A region where towns had a month to fill up. */
const lively = () => {
  const w = createWorld(42);
  run(w, 30);
  return w;
};
const clear = (w: World, x: number, y: number, n: number) => {
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = idx(x + i, y + j);
      if (!inMap(x + i, y + j) || w.at[k] || w.road[k] || w.rail[k] || w.isWater(k)) return false;
    }
  return true;
};
/** A staffed building of the town, ready to work. */
function plant(w: World, city: number, type: keyof typeof BUILDINGS) {
  const h = w.of(city, 'hall')[0],
    n = BUILDINGS[type].size;
  for (let r = 3; r < 40; r++)
    for (let a = 0; a < 24; a++) {
      const x = Math.round(h.x + Math.cos(a) * r),
        y = Math.round(h.y + Math.sin(a) * r);
      if (x < 1 || y < 1 || !clear(w, x, y, n)) continue;
      const b = w.addBuilding(city, type, x, y);
      b.ready = 0;
      b.on = true;
      b.work = [...w.people(city)].slice(0, BUILDINGS[type].jobs[0]).map((q) => q.id);
      return b;
    }
  throw new Error(`no room for ${type}`);
}

describe('équipements de loisirs', () => {
  it('chacun a ses métiers, et les envies mènent à des lieux qui existent', () => {
    for (const t of ['library', 'nursery', 'pool', 'museum', 'sports', 'zoo', 'fair', 'cemetery'] as const)
      expect(ROSTERS[t]?.length, t).toBeGreaterThan(0);
    for (const t of [...OUTINGS, ...Object.values(HOBBY_BEST).flat()]) expect(BUILDINGS[t!]).toBeDefined();
    expect(MODES.fair?.length).toBe(3);
  });
  it('le parc d’attractions se remplit au soleil et se vide sous l’orage', () => {
    const w = lively(),
      c = w.cities[1],
      b = plant(w, c.id, 'fair');
    w.weather.kind = 'clear';
    productionDaily(w, c);
    const fine = Number.parseInt(b.out, 10);
    w.weather.kind = 'storm';
    expect(outside(w, c, 30)).toBeLessThan(0.6);
    productionDaily(w, c);
    expect(fine).toBeGreaterThan(0);
    expect(Number.parseInt(b.out, 10)).toBeLessThan(fine);
  });
  it('la médiathèque instruit son quartier', () => {
    const w = lively(),
      c = w.cities[1],
      b = plant(w, c.id, 'library');
    maps(w);
    expect(w.cover.edu[w.cellOf(b)]).toBeGreaterThan(20);
  });
  it('un cimetière allège le deuil', () => {
    const loss = (rest: boolean) => {
      const w = lively(),
        c = w.cities[1];
      if (rest) plant(w, c.id, 'cemetery');
      const [a, p] = [...w.people(c.id)];
      a.partner = p.id;
      p.partner = a.id;
      die(w, c, a, 'maladie');
      return Math.min(...p.mem.map((m) => m.v));
    };
    expect(loss(true)).toBeGreaterThan(loss(false));
  });
});
