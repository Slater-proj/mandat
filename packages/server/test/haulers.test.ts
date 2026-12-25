import { HAUL_KINDS, HAULERS, isLorry, lorryOf, runCost } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { freight } from '../src/sim/economy.ts';
import { bases, haul, haulersDaily, haulersOf } from '../src/sim/haulers.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer, YEAR } from './helpers.ts';

/** A region old enough to have shops, workshops and roads that lead somewhere. */
const grown = (seed: number) => {
  const { w } = withPlayer(seed);
  run(w, 12);
  // The yard of a company stands beside a warehouse or a factory: wait for the first one.
  for (let i = 0; i < 30 && !bases(w, w.cities[0], 'road').length; i++) run(w, 1);
  return w;
};

describe('compagnies de transport', () => {
  it('la mairie ouvre une régie, l’agrandit, lui donne un ordre et la ferme', () => {
    const w = grown(42),
      c = w.cities[0];
    c.money = 50_000;
    expect(haul(w, c, { do: 'open', kind: 'sea' }).ok).toBe(false); // no harbour
    const before = freight(w, c);
    expect(haul(w, c, { do: 'open', kind: 'road' }).ok).toBe(true);
    expect(haul(w, c, { do: 'open', kind: 'road' }).ok).toBe(false);
    const h = haulersOf(w, c).find((q) => q.own)!;
    expect(c.money).toBe(50_000 - HAULERS.road.price);
    expect(freight(w, c)).toBe(before + HAULERS.road.room);
    expect(haul(w, c, { do: 'fleet', id: h.id, n: 4 }).ok).toBe(true);
    expect(h.n).toBe(4);
    expect(haul(w, w.cities[1], { do: 'fleet', id: h.id, n: 8 }).ok).toBe(false);
    expect(haul(w, c, { do: 'order', id: h.id, order: { k: 'wood', to: 0 } }).ok).toBe(false);
    expect(haul(w, c, { do: 'order', id: h.id, order: { k: 'wood', to: 1 } }).ok).toBe(true);
    expect(haul(w, c, { do: 'close', id: h.id }).ok).toBe(true);
    expect(w.haulers.includes(h)).toBe(false);
  });
  it('ce qui manque à une ville vient de celle qui en a trop : rien ne se crée en route', () => {
    const w = grown(42),
      [c, o] = w.cities;
    c.money = o.money = 50_000;
    haul(w, c, { do: 'open', kind: 'road' });
    const h = haulersOf(w, c).find((q) => q.own)!;
    haul(w, c, { do: 'order', id: h.id, order: { k: 'wood', to: o.id } });
    w.wars = [];
    w.treaties = [];
    c.linked = o.linked = true;
    c.stock.wood = 500;
    o.stock.wood = 0;
    haulersDaily(w);
    expect(o.stock.wood).toBeGreaterThan(5);
    expect(c.stock.wood + o.stock.wood).toBeCloseTo(500, 5);
    expect(c.trade.exports).toBeGreaterThan(0);
    expect(h.moved).toBeGreaterThan(5);
    expect(h.moved).toBeLessThanOrEqual(HAULERS.road.room);
  });
  it('des camions qui existent : les mêmes chaque jour, chacun un seul trajet à la fois', () => {
    const w = grown(42),
      c = w.cities[0];
    c.money = 50_000;
    haul(w, c, { do: 'open', kind: 'road' });
    const h = haulersOf(w, c).find((q) => q.own)!;
    haul(w, c, { do: 'fleet', id: h.id, n: 3 });
    const seen = new Set<number>();
    for (let d = 0; d < 24 * 3; d++) {
      run(w, 1 / 24);
      for (const [i, t] of w.trips)
        if (isLorry(i)) {
          expect(t.m).toBe(5);
          seen.add(i);
        }
    }
    for (let n = 0; n < 3; n++) expect(seen.has(lorryOf(h.id, n)), `camion ${n}`).toBe(true);
  });
  it('un véhicule qui attend coûte moins cher qu’un véhicule qui roule', () => {
    for (const k of HAUL_KINDS) {
      const d = HAULERS[k];
      expect(runCost(k, 2, 1)).toBeCloseTo(d.run * 2);
      expect(runCost(k, 2, 0)).toBeLessThan(d.run);
      // At full load every trade leaves a profit.
      expect(d.room * d.rate).toBeGreaterThan(runCost(k, 1, 1) * 1.3);
    }
  });
  it('des entreprises naissent toutes seules, et survivent à une sauvegarde', () => {
    const w = grown(42);
    run(w, YEAR * 3);
    expect(w.haulers.filter((h) => !h.own).length).toBeGreaterThan(0);
    expect(new Set(w.haulers.map((h) => h.id)).size).toBe(w.haulers.length);
    for (const h of w.haulers) {
      expect(h.n).toBeGreaterThan(0);
      expect(h.n).toBeLessThanOrEqual(HAULERS[h.k].most);
      expect(Number.isFinite(h.fund)).toBe(true);
    }
    expect(deserialize(serialize(w)).haulers).toEqual(w.haulers);
  });
});
