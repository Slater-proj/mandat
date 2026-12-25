/** The laboratory: discoveries that lead to one another, a list of what comes next, and money that makes it faster. */
import { labCost, openTech, PLACES, routeTo, STEPS, TECHS, techOf, without } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { createWorld } from '../src/sim/engine.ts';
import { progressDaily } from '../src/sim/progress.ts';
import { deserialize, serialize } from '../src/sim/world.ts';

const lab = () => {
  const w = createWorld(42),
    c = w.cities[0];
  c.tech.done = [];
  c.tech.cur = '';
  c.tech.queue = [];
  return { w, c, t: c.tech };
};
describe('arbre des recherches', () => {
  it('chaque étape coûte moins que celle qu’elle ouvre, et a sa place au mur', () => {
    expect(Object.keys(PLACES).sort()).toEqual(Object.keys(TECHS).sort());
    expect(new Set(Object.values(PLACES).map(String)).size).toBe(Object.keys(TECHS).length);
    for (const [k, l] of Object.entries(STEPS))
      for (const n of l) {
        expect(TECHS[n].cost, `${n} avant ${k}`).toBeLessThan(TECHS[k].cost);
        expect(PLACES[n][0], `${n} à gauche de ${k}`).toBeLessThan(PLACES[k][0]);
      }
  });
  it('viser loin programme les étapes qui y mènent, dans l’ordre', () => {
    expect(routeTo('atom', [])).toEqual(['grid', 'mobility', 'drones', 'shield', 'atom']);
    expect(routeTo('atom', ['grid', 'mobility'])).toEqual(['drones', 'shield', 'atom']);
    expect(routeTo('grid', ['grid'])).toEqual([]);
    expect(routeTo('constructor', [])).toEqual([]);
    expect(routeTo('x:energy:0', [])).toEqual([]);
  });
  it('renoncer à une étape retire ce qui en dépend', () => {
    expect(without(['grid', 'mobility', 'sorting', 'drones'], 'mobility')).toEqual(['grid', 'sorting']);
  });
});
describe('laboratoire', () => {
  it('une demande passe devant, une autre se met à la suite, une troisième s’en va', () => {
    const { w, c, t } = lab();
    expect(apply(w, c, { k: 'tech', id: 'sorting' }).ok).toBe(true);
    expect(apply(w, c, { k: 'tech', id: 'drones', do: 'queue' }).ok).toBe(true);
    expect([t.cur, ...t.queue]).toEqual(['sorting', 'grid', 'mobility', 'drones']);
    // First again, and nothing twice.
    apply(w, c, { k: 'tech', id: 'mobility' });
    expect([t.cur, ...t.queue]).toEqual(['grid', 'mobility', 'sorting', 'drones']);
    apply(w, c, { k: 'tech', id: 'mobility', do: 'drop' });
    expect([t.cur, ...t.queue]).toEqual(['grid', 'sorting']);
    apply(w, c, { k: 'tech', id: 'grid', do: 'drop' });
    expect([t.cur, ...t.queue]).toEqual(['sorting']);
    expect(apply(w, c, { k: 'tech', id: 'grid', do: 'drop' }).ok).toBe(false);
  });
  it('le programme se déroule tout seul, sans jamais sauter une étape', () => {
    const { w, c, t } = lab();
    apply(w, c, { k: 'tech', id: 'fusion' });
    for (let d = 0; d < 12; d++) {
      t.pts = 1e4;
      progressDaily(w, c);
    }
    const at = t.done.indexOf('fusion');
    expect(at).toBe(3);
    expect(t.done.slice(0, 4)).toEqual(['grid', 'sorting', 'materials', 'fusion']);
    t.done.forEach((k, i) => {
      expect(openTech(k, t.done.slice(0, i)), k).toBe(true);
    });
  });
  it('sans programme, le moins cher à portée', () => {
    const { w, c, t } = lab();
    progressDaily(w, c);
    expect(techOf(t.cur)!.cost).toBe(Math.min(...Object.values(TECHS).map((k) => k.cost)));
  });
  it('l’argent accélère la recherche, se paie chaque jour, et s’arrête quand la caisse est vide', () => {
    const { w, c, t } = lab();
    c.money = 1e5;
    c.founded = true;
    c.pop = 300;
    progressDaily(w, c);
    const base = t.rate;
    expect(apply(w, c, { k: 'lab', fund: 3 }).ok).toBe(true);
    progressDaily(w, c);
    expect(t.rate / base).toBeCloseTo(2.2, 1);
    expect(t.cost).toBe(labCost(base, 3));
    c.money = -500;
    progressDaily(w, c);
    expect(t.rate).toBe(base);
    expect(t.cost).toBe(0);
  });
  it('tout survit à une sauvegarde', () => {
    const { w, c } = lab();
    apply(w, c, { k: 'tech', id: 'atom' });
    apply(w, c, { k: 'lab', fund: 2 });
    expect(deserialize(serialize(w)).cities[0].tech).toEqual(c.tech);
  });
});
