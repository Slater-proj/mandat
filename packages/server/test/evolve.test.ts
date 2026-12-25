import { BUILDINGS, eraName, genOf, hallLook, horizon, packHall, TECHS, techOf } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run } from './helpers.ts';

const setup = () => {
  const w = createWorld(42),
    c = w.cities[1];
  // Long enough for a first service with staff: which one, and when, is up to the mayor.
  run(w, 12);
  c.money = 1e6;
  const b = [...w.buildings.values()].find(
    (k) => k.city === c.id && k.type !== 'hall' && BUILDINGS[k.type].cat !== 'zone' && BUILDINGS[k.type].jobs[0] > 3,
  )!;
  b.ready = 0;
  return { w, c, b };
};
describe('évolution des bâtiments', () => {
  it('une aile de plus coûte de l’argent, ferme le temps du chantier et ajoute des postes', () => {
    const { w, c, b } = setup(),
      jobs = w.jobsOf(b),
      cash = c.money;
    expect(apply(w, c, { k: 'improve', id: b.id, do: 'extend' }).ok).toBe(true);
    expect(c.money).toBeLessThan(cash);
    expect(b.ready).toBeGreaterThan(w.tick);
    expect(apply(w, c, { k: 'improve', id: b.id, do: 'extend' }).ok).toBe(false);
    expect(w.jobsOf(b)).toBeGreaterThan(jobs);
  });
  it('trois ailes au plus, et rien à moderniser sans recherche', () => {
    const { w, c, b } = setup();
    for (let i = 0; i < 4; i++) {
      b.ready = 0;
      expect(apply(w, c, { k: 'improve', id: b.id, do: 'extend' }).ok).toBe(i < 3);
    }
    b.ready = 0;
    expect(apply(w, c, { k: 'improve', id: b.id, do: 'renew' }).ok).toBe(false);
  });
  it('l’usure vient avec le temps et la rénovation l’efface', () => {
    const { w, c, b } = setup();
    b.wear = 0;
    run(w, 5);
    expect(b.wear).toBeGreaterThan(0.5);
    b.wear = 60;
    b.ready = 0;
    c.money = 1e6;
    expect(apply(w, c, { k: 'improve', id: b.id, do: 'repair' }).ok).toBe(true);
    // It stays open behind its scaffolding, and comes out of it like new, or nearly.
    expect(b.on).toBe(true);
    run(w, 4);
    expect(b.site).toBeUndefined();
    expect(b.wear).toBeLessThan(25);
  });
  it('on ne touche ni aux logements privés ni aux bâtiments des voisins', () => {
    const { w, c } = setup(),
      house = [...w.buildings.values()].find((k) => k.city === c.id && k.type === 'res')!,
      far = [...w.buildings.values()].find((k) => k.city !== c.id && BUILDINGS[k.type].cat !== 'zone')!;
    expect(apply(w, c, { k: 'improve', id: house.id, do: 'extend' }).ok).toBe(false);
    expect(apply(w, c, { k: 'improve', id: far.id, do: 'extend' }).ok).toBe(false);
  });
  it('la mairie garde l’allure choisie, même après une sauvegarde', () => {
    const { w, c } = setup(),
      l = { shape: 3, wall: 6, roof: 2, yard: 4 };
    expect(apply(w, c, { k: 'hall', ...l }).ok).toBe(true);
    const hall = deserialize(serialize(w)).of(c.id, 'hall')[0];
    expect(hall.look).toBe(packHall(l));
    expect(hallLook(hall.look)).toEqual(l);
  });
  it('les villes ne partent pas avec la même mairie', () => {
    const { w } = setup();
    const looks = w.cities.slice(1).map((c) => w.of(c.id, 'hall')[0].look);
    expect(new Set(looks).size).toBe(looks.length);
  });
});
describe('recherche sans fin', () => {
  it('ouvre toujours trois portes, avec un nom, un prix et un effet', () => {
    const done = Object.keys(TECHS);
    expect(horizon(done.slice(1))).toEqual([]);
    const names = new Set<string>();
    let gen = genOf(done);
    for (let i = 0; i < 200; i++) {
      const l = horizon(done);
      expect(new Set(l).size).toBe(3);
      for (const k of l) {
        const t = techOf(k)!;
        expect(t.cost).toBeGreaterThan(1000);
        expect(Number.isFinite(t.cost)).toBe(true);
        expect(t.name).not.toMatch(/undefined/);
      }
      names.add(techOf(l[i % 3])!.name);
      done.push(l[i % 3]);
      expect(genOf(done)).toBeGreaterThanOrEqual(gen);
      gen = genOf(done);
      expect(eraName(gen)).not.toMatch(/undefined/);
    }
    expect(gen).toBeGreaterThan(90);
    expect(names.size).toBeGreaterThan(180);
  });
  it('refuse ce qui n’est pas encore à portée', () => {
    const { w, c } = setup();
    for (const id of ['x:energy:0', 'x:energy:9999', 'constructor', 'x:nope:1'])
      expect(apply(w, c, { k: 'tech', id }).ok).toBe(false);
  });
});
