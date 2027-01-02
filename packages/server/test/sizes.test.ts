import { LANDSCAPES, MAP, resize, SIZES } from '@mandat/shared';
import { afterAll, describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/sim/engine.ts';
import { deserialize, serialize } from '../src/sim/world.ts';

afterAll(() => resize(160));
describe('taille de la carte', () => {
  it('place des villes viables sur chaque taille et chaque paysage', () => {
    for (const s of SIZES)
      for (const [n, kind] of LANDSCAPES.entries()) {
        const w = createWorld(700 + n, s.side, kind);
        expect(w.height.length).toBe(s.side ** 2);
        expect(w.sites.length).toBe(s.towns);
        for (const [i, a] of w.sites.entries()) {
          expect(a.x).toBeGreaterThan(20);
          expect(a.x).toBeLessThan(s.side - 20);
          for (const b of w.sites.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(40);
        }
        expect(new Set(w.cities.map((c) => c.name)).size).toBe(s.towns);
        // Twelve towns do not need forty steps to show that they live.
        for (let t = 0; t < (s.side > 256 ? 8 : 40); t++) step(w, { present: () => false });
      }
  }, 240000);
  it('relit une partie d’une autre taille que celle en cours', () => {
    const big = createWorld(5, 208);
    for (let t = 0; t < 300; t++) step(big, { present: () => false });
    const json = serialize(big);
    createWorld(6, 120);
    expect(MAP).toBe(120);
    const back = deserialize(json);
    expect(MAP).toBe(208);
    for (let t = 0; t < 300; t++) step(back, { present: () => false });
    expect(back.agents.size).toBeGreaterThan(10);
    expect(serialize(back).length).toBeGreaterThan(1000);
  }, 60000);
});
