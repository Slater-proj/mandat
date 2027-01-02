import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/sim/engine.ts';
import { run, withPlayer, YEAR } from './helpers.ts';

describe('criminalité', () => {
  it('fait naître des bandes, des rixes et une mafia, sans noyer la ville', () => {
    const { w } = withPlayer(7);
    run(w, YEAR * 6);
    expect(w.cities.some((c) => c.gangs.length > 0)).toBe(true);
    expect(w.freshNews.some((n) => n.text.startsWith('Rixe'))).toBe(true);
    expect(Math.max(...w.cities.map((c) => c.mafia.power))).toBeGreaterThan(10);
    // A town may go through a bad year in the hands of its mafia (62 at worst here, 23 a year later): the region does not.
    expect(w.cities.reduce((s, c) => s + c.crime, 0) / w.cities.length).toBeLessThan(40);
    for (const c of w.cities)
      for (const g of c.gangs) for (const id of g.members) expect(w.agents.get(id)?.gang).toBe(g.id);
    const sunk = w.cities.filter((c) => c.crime >= 75);
    if (sunk.length) run(w, YEAR);
    for (const c of sunk) expect(c.crime, `${c.name}, un an après`).toBeLessThan(65);
    // Six years with three thousand people: the longest test of all on a busy machine.
  }, 400000);
  it('un maire ordinateur ne laisse pas la mafia prendre sa ville, même sans le sou', () => {
    const w = createWorld(42);
    run(w, 25);
    const c = w.cities[1];
    for (const b of w.of(c.id, 'police')) b.fund = 0;
    expect(w.of(c.id, 'police').length).toBeGreaterThan(0);
    c.persona.honest = 40;
    let raids = 0;
    for (let d = 0; d < 20; d++) {
      c.crime = Math.max(c.crime, 70);
      c.mafia.power = Math.max(c.mafia.power, 60);
      if (d > 8) c.money = Math.max(c.money, 9000);
      run(w, 1);
      if ((c.cool.raid ?? 0) > w.day) raids++;
      // Broke at first: the police gets its budget back all the same.
      if (d === 8) expect(w.of(c.id, 'police').every((b) => b.fund > 0)).toBe(true);
    }
    expect(raids).toBeGreaterThan(0);
  }, 60000);
  it('l’épargne d’un grand projet n’attend pas que la ville sombre : le commissariat passe avant', () => {
    const { w } = withPlayer(7);
    run(w, 24);
    for (const c of w.cities)
      if (c.founded) {
        for (const b of w.of(c.id, 'police')) w.removeBuilding(b);
        c.projects = [];
        c.cool = {};
        c.crime = 80;
        c.money = 40000;
      }
    run(w, 14);
    for (const c of w.cities)
      if (c.founded && c.pop > 120) expect(w.of(c.id, 'police').length, c.name).toBeGreaterThan(0);
  });
});
