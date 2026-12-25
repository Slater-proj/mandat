import { LOFT } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { buildingPrice } from '../src/sim/estate.ts';
import { decay, patina, rescuePrice, wearDaily } from '../src/sim/evolve.ts';
import { renewalDaily } from '../src/sim/renewal.ts';
import { abandon, restore } from '../src/sim/works.ts';
import { siteTicks } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

/** A town with one derelict house. */
function setup() {
  const { w, c } = withPlayer(42);
  run(w, 20);
  const b = w.of(c.id, 'res').find((q) => q.lv === 1)!;
  abandon(w, b);
  return { w, c, b };
}
describe('vieillissement et secondes vies', () => {
  it('une maison vide vieillit plus vite qu’une maison habitée, et une ruine plus vite encore', () => {
    const { w, c, b } = setup(),
      [full, empty] = w.of(c.id, 'res').filter((q) => q.ready <= w.tick && q.res.length);
    for (const id of [...empty.res]) w.agents.get(id)!.home = 0;
    empty.res = [];
    for (const q of [full, empty, b]) q.wear = 0;
    for (let k = 0; k < 20; k++) wearDaily(w);
    expect(empty.wear).toBeGreaterThan(full.wear * 1.5);
    expect(b.wear).toBeGreaterThan(empty.wear);
  });
  it('le client n’est prévenu que lorsque l’usure se voit', () => {
    const { w, b } = setup();
    b.wear = 19.5;
    w.dirtyBuildings.clear();
    wearDaily(w);
    expect(patina(b)).toBe(1);
    expect(w.dirtyBuildings.has(b.id)).toBe(true);
    w.dirtyBuildings.clear();
    wearDaily(w);
    expect(w.dirtyBuildings.has(b.id)).toBe(false);
  });
  it('plus la ruine attend, plus elle coûte cher et plus les travaux durent', () => {
    const { w, b } = setup();
    b.wear = 20;
    const [early, soon] = [rescuePrice(b), decay(b)];
    b.wear = b.wild = 90;
    expect(rescuePrice(b)).toBeGreaterThan(early * 1.8);
    expect(decay(b)).toBeGreaterThan(soon);
    restore(w, b);
    expect(b.site!.k).toBe('fix');
    expect(b.site!.hours).toBeGreaterThan((siteTicks(b) / 6) * 0.6);
    expect(b.ready).toBeGreaterThan(w.tick);
    expect(b.wear).toBe(0);
  });
  it('un habitant qui a des économies rachète la ruine, la paie et s’y installe', () => {
    const { w, c, b } = setup();
    for (const a of w.people(c.id)) a.money = Math.min(a.money, 100);
    const a = [...w.people(c.id)].find(
      (q) => w.age(q) > 28 && w.age(q) < 50 && !q.owns.length && !q.way && !q.jail && q.id !== c.boss,
    )!;
    a.money = 60000;
    a.tr.con = a.tr.amb = 90;
    const bill = buildingPrice(w, b) + rescuePrice(b);
    for (let k = 0; k < 500 && b.dead; k++) renewalDaily(w);
    expect(b.dead).toBe(0);
    expect(b.owner).toBe(a.id);
    expect(a.owns).toContain(b.id);
    expect(a.money).toBeCloseTo(60000 - bill, 0);
    b.ready = 0;
    b.on = true;
    renewalDaily(w);
    expect(a.home).toBe(b.id);
    sound(w);
  });
  it('un atelier abandonné peut devenir un loft', () => {
    const { w, c, b } = setup(),
      shop = w.of(c.id, 'ind').find((q) => q.lv === 1)!;
    restore(w, b);
    abandon(w, shop);
    c.demand[0] = 20;
    for (const q of w.people(c.id)) q.money = Math.min(q.money, 100);
    const a = [...w.people(c.id)].find(
      (q) => w.age(q) > 28 && w.age(q) < 50 && !q.owns.length && !q.way && !q.jail && q.id !== c.boss,
    )!;
    a.money = 1e6;
    a.tr.con = a.tr.amb = 100;
    for (let k = 0; k < 500 && shop.dead; k++) renewalDaily(w);
    expect([shop.type, shop.look, shop.owner]).toEqual(['res', LOFT, a.id]);
    expect(w.zone[w.cellOf(shop)]).toBe(1);
    expect(w.of(c.id, 'ind')).not.toContain(shop);
    sound(w);
  });
  it('personne n’achète ce qu’il ne peut pas payer', () => {
    const { w, c, b } = setup();
    for (const a of w.people(c.id)) a.money = 200;
    for (let k = 0; k < 200; k++) renewalDaily(w);
    expect(b.dead).toBeGreaterThan(0);
  });
  it('la ville peut sauver un bâtiment, contre paiement, et en fait un logement social', () => {
    const { w, c, b } = setup();
    b.owner = 0;
    c.money = 10;
    expect(apply(w, c, { k: 'improve', id: b.id, do: 'repair' }).ok).toBe(false);
    c.money = 50000;
    const cost = rescuePrice(b);
    expect(apply(w, c, { k: 'improve', id: b.id, do: 'extend' }).ok).toBe(false);
    expect(apply(w, c, { k: 'improve', id: b.id, do: 'repair' }).ok).toBe(true);
    expect(c.money).toBe(50000 - cost);
    expect([b.dead, b.q]).toEqual([0, 0]);
  });
});
