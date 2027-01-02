import { crowdFor, OPTIONS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { paperwork, supplied, utilities } from '../src/sim/city.ts';
import { apply } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { projectsDaily, unsafe } from '../src/sim/files.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

describe('des villes qui grandissent', () => {
  it('une région porte autant de monde que sa carte le permet', () => {
    expect(crowdFor(160)).toBe(OPTIONS.people.base);
    expect(crowdFor(120)).toBeLessThan(crowdFor(160));
    expect(crowdFor(208)).toBeGreaterThan(crowdFor(160));
    expect(crowdFor(256)).toBeLessThanOrEqual(OPTIONS.people.max);
    expect(crowdFor(256)).toBeGreaterThan(crowdFor(208));
    expect(createWorld(3, 120).opts.people).toBe(crowdFor(120));
    // The size of the map is shared by the whole process.
    expect(createWorld(3).opts.people).toBe(crowdFor(160));
  });
  it('une ancienne partie quitte le vieux plafond, un choix du joueur reste', () => {
    const w = createWorld(3);
    const old = (people: number) => {
      const d = JSON.parse(serialize(w));
      d.v = 22;
      d.opts.people = people;
      return deserialize(JSON.stringify(d)).opts.people;
    };
    expect(old(3000)).toBe(crowdFor(160));
    expect(old(1200)).toBe(1200);
    const later = (people: number) => {
      const d = JSON.parse(serialize(w));
      d.v = 24;
      d.opts.people = people;
      return deserialize(JSON.stringify(d)).opts.people;
    };
    expect(later(5000)).toBe(crowdFor(160));
    expect(later(3000)).toBe(3000);
    // Once is enough: 3 000 chosen since then is a choice.
    w.opts.people = 3000;
    expect(deserialize(serialize(w)).opts.people).toBe(3000);
  });
  it('l’administration ne condamne plus les grandes villes', () => {
    // Small towns pay what they always paid.
    expect(paperwork(500)).toBeCloseTo(500 * 3.5 + 500 * 500 * 0.0045);
    const each = (n: number) => paperwork(n) / n;
    expect(each(2000)).toBeGreaterThan(each(900));
    // Never more per head than what people bring in, about 24 a day.
    expect(each(5000)).toBeLessThan(12);
    // No step where the rule changes.
    expect(paperwork(901) - paperwork(900)).toBeCloseTo(paperwork(900) - paperwork(899), 1);
  });
  it('à court d’eau, un maire pauvre paie la pompe avant la bibliothèque', () => {
    const { w } = withPlayer(7);
    run(w, 30);
    const c = w.cities.find((q) => q.founded && !q.player)!;
    c.projects = [];
    c.money = 100000;
    const at = (type: 'water' | 'library') => {
      for (let y = 2; y < 150; y++)
        for (let x = 2; x < 150; x++) if (apply(w, c, { k: 'build', type, x, y, plan: true }).ok) return;
    };
    at('library');
    at('water');
    expect(c.projects.map((p) => p.type).sort()).toEqual(['library', 'water']);
    for (const p of c.projects) p.paid = 0;
    c.money = 1000;
    c.water = [50, 100];
    projectsDaily(w, c);
    const paid = (t: string) => c.projects.find((p) => p.type === t)!.paid;
    expect(paid('water')).toBeGreaterThan(0);
    expect(paid('library')).toBe(0);
  });
  it('le courant qui manque ralentit les chantiers, sans tout figer pour un kilowatt', () => {
    const { w, c } = withPlayer(7);
    run(w, 20);
    utilities(w);
    c.power = [95, 100];
    c.water = [100, 100];
    for (const b of w.of(c.id, 'wind')) b.on = false;
    expect(supplied(w, c)).toBeCloseTo(0.95);
    c.water = [40, 100];
    expect(supplied(w, c)).toBeCloseTo(0.4);
  });
  it('la première prison ne passe pas après le port', () => {
    const { w } = withPlayer(7);
    run(w, 30);
    const c = w.cities.find((q) => q.founded && !q.player)!;
    for (const b of w.of(c.id, 'prison')) w.buildings.delete(b.id);
    c.pop = 400;
    c.crime = 70;
    expect(unsafe(w, c, 'prison')).toBe(true);
    expect(unsafe(w, c, 'library')).toBe(false);
    const job = (type: 'port' | 'prison') => ({ id: w.id(), type, x: 1, y: 1, n: 3, cost: 13000, paid: 0 });
    c.projects = [job('port'), job('prison')] as typeof c.projects;
    c.money = 2000;
    c.water = [200, 100];
    c.power = [200, 100];
    projectsDaily(w, c);
    expect(c.projects.find((p) => p.type === 'prison')!.paid).toBeGreaterThan(0);
    expect(c.projects.find((p) => p.type === 'port')!.paid).toBe(0);
    c.crime = 10;
    expect(unsafe(w, c, 'prison')).toBe(false);
  });
});
