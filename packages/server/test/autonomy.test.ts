import { describe, expect, it } from 'vitest';
import { run, withPlayer, YEAR } from './helpers.ts';

describe('autonomie', () => {
  it('sans joueur, les villes voisines et le bras droit bâtissent, votent et restent vivables', () => {
    const { w, c } = withPlayer(11);
    // How a town runs itself, not how it is conquered: war.test.ts looks after that.
    w.opts.wars = 0;
    // A university is worth its price to a town of some size: it takes four years to become one.
    run(w, YEAR * 4);
    expect(c.linked).toBe(true);
    expect(c.pop).toBeGreaterThan(80);
    for (const o of w.cities) {
      expect(o.pop, o.name).toBeGreaterThan(100);
      expect(o.money, o.name).toBeGreaterThan(-42000);
      expect(o.mood, o.name).toBeGreaterThan(35);
      expect(o.homeless / o.pop, o.name).toBeLessThan(0.2);
      expect(o.electionDay, o.name).toBeGreaterThan(w.day);
    }
    // A mayor who saves gets real facilities, not a forest of windmills.
    for (const o of w.cities) expect(w.of(o.id, 'wind').length, o.name).toBeLessThan(14);
    expect(w.cities.reduce((n, o) => n + w.of(o.id, 'univ').length, 0)).toBeGreaterThan(0);
    expect(w.cities.reduce((n, o) => n + o.tech.done.length, 0)).toBeGreaterThan(1);
    expect(w.news.some((n) => /réélu·e à|remporte la mairie/.test(n.text))).toBe(true);
  });
  it('la population mondiale respecte le plafond', () => {
    const { w } = withPlayer(2);
    w.opts.people = 1200;
    run(w, YEAR * 4);
    expect(w.agents.size).toBeLessThan(w.opts.people * 1.1);
    expect(w.agents.size).toBeGreaterThan(700);
  });
});
