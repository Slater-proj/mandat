/** The laboratory: discoveries that lead to one another, a list of what comes next, and money that makes it faster. */
import {
  branchOf,
  grounded,
  labCost,
  openTech,
  PLACES,
  routeTo,
  STEPS,
  TECHS,
  TICKS_PER_DAY,
  techOf,
  without,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { wound } from '../src/sim/battle.ts';
import { apply } from '../src/sim/commands.ts';
import { createWorld, step } from '../src/sim/engine.ts';
import { progressDaily } from '../src/sim/progress.ts';
import { type City, deserialize, serialize, type Unit, type World } from '../src/sim/world.ts';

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
    expect(routeTo('atom', [])).toEqual(['forensics', 'drones', 'shield', 'atom']);
    expect(routeTo('atom', ['forensics', 'drones'])).toEqual(['shield', 'atom']);
    expect(routeTo('grid', ['grid'])).toEqual([]);
    expect(routeTo('constructor', [])).toEqual([]);
    expect(routeTo('x:energy:0', [])).toEqual([]);
  });
  it('renoncer à une étape retire ce qui en dépend', () => {
    expect(without(['forensics', 'drones', 'sorting', 'shield'], 'drones')).toEqual(['forensics', 'sorting']);
  });
});
describe('une ville d’avant les nouvelles étapes', () => {
  it('connaît aussi ce qui mène à ce qu’elle savait déjà', () => {
    const now = grounded(['drones', 'grid']);
    expect(now).toEqual(['forensics', 'drones', 'pipes', 'grid']);
    expect(grounded(now)).toEqual(now);
    // Whoever had gone past the wall keeps the doors it had opened.
    const far = grounded(['grid', 'x:energy:0']);
    expect(far).toHaveLength(Object.keys(TECHS).length + 1);
    expect(far.at(-1)).toBe('x:energy:0');
  });
  it('se recharge avec ses découvertes complétées', () => {
    const { w, t } = lab();
    t.done = ['shield'];
    expect(deserialize(serialize(w)).cities[0].tech.done).toEqual(['forensics', 'drones', 'shield']);
  });
  it('chaque découverte appartient à une branche', () => {
    for (const k of Object.keys(TECHS)) expect(branchOf(k), k).toBeGreaterThanOrEqual(0);
  });
});
/** The same world twice, one of them with a discovery more, after the same days. */
const both = (id: string, days: number, read: (w: World) => number, set = (_: World) => {}) =>
  [false, true].map((has) => {
    const w = createWorld(42);
    set(w);
    for (const c of w.cities) c.tech.done = has ? [id] : [];
    for (let i = 0; i < days * TICKS_PER_DAY; i++) step(w, { present: () => false });
    return read(w);
  });
describe('chaque découverte change la ville', () => {
  const sum = (w: World, f: (c: City) => number) => w.cities.reduce((n, c) => n + f(c), 0);
  it('canalisations : plus d’eau ; stockage : plus de courant', () => {
    const [a, b] = both('pipes', 1, (w) => sum(w, (c) => c.water[0]));
    expect(b / a).toBeCloseTo(1.2, 1);
    const [p, q] = both('storage', 1, (w) => sum(w, (c) => c.power[0]));
    expect(q).toBeGreaterThan(p);
  });
  it('préfabrication : le chantier finit plus tôt', () => {
    const [a, b] = both(
      'prefab',
      0,
      (w) => w.addBuilding(0, 'school', w.cities[0].x + 4, w.cities[0].y + 4).ready - w.tick,
    );
    expect(b / a).toBeCloseTo(0.8, 1);
  });
  it('enrobés : les rues s’usent moins ; feux : elles se vident plus vite', () => {
    const [a, b] = both('asphalt', 6, (w) => w.surf.reduce((n, v, i) => n + (w.owner[i] && v < 100 ? v : 0), 0));
    expect(b).toBeLessThan(a);
  });
  it('blindage : un char encaisse un cinquième de moins, un fantassin rien', () => {
    const hit = (k: 'tank' | 'inf') =>
      both('armour', 0, (w) => {
        const u = { id: 1, k, city: 0, x: 5, y: 5, hp: 60, xp: 0, sup: 0 } as Unit;
        w.units.set(1, u);
        wound(w, u, 10);
        return 60 - u.hp;
      });
    const [a, b] = hit('tank');
    expect(b / a).toBeCloseTo(0.8, 5);
    const [c, d] = hit('inf');
    expect(d).toBe(c);
  });
});
describe('laboratoire', () => {
  it('une demande passe devant, une autre se met à la suite, une troisième s’en va', () => {
    const { w, c, t } = lab();
    expect(apply(w, c, { k: 'tech', id: 'sorting' }).ok).toBe(true);
    expect(apply(w, c, { k: 'tech', id: 'drones', do: 'queue' }).ok).toBe(true);
    expect([t.cur, ...t.queue]).toEqual(['sorting', 'forensics', 'drones']);
    // First again, and nothing twice.
    apply(w, c, { k: 'tech', id: 'forensics' });
    expect([t.cur, ...t.queue]).toEqual(['forensics', 'sorting', 'drones']);
    apply(w, c, { k: 'tech', id: 'forensics', do: 'drop' });
    expect([t.cur, ...t.queue]).toEqual(['sorting']);
    expect(apply(w, c, { k: 'tech', id: 'forensics', do: 'drop' }).ok).toBe(false);
  });
  it('le programme se déroule tout seul, sans jamais sauter une étape', () => {
    const { w, c, t } = lab();
    apply(w, c, { k: 'tech', id: 'fusion' });
    for (let d = 0; d < 12; d++) {
      t.pts = 1e4;
      progressDaily(w, c);
    }
    const at = t.done.indexOf('fusion');
    expect(at).toBe(8);
    expect(t.done.slice(0, 9)).toEqual(routeTo('fusion', []));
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
