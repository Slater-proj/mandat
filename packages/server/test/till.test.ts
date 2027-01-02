import { ADULT } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { population } from '../src/sim/city.ts';
import { BENEFIT, comfortOf, FLOOR, LOCAL, PENSION, profit, spend } from '../src/sim/till.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 24);
  base = serialize(w);
}, 60000);
const load = () => {
  const w = deserialize(base),
    c = w.cities.filter((q) => q.founded).sort((a, b) => b.pop - a.pop)[0];
  return { w, c };
};
/** Everything the town holds: pockets, firms, pensions. */
const all = (w: World, c: City) => [...w.people(c.id)].reduce((s, a) => s + a.money, 0) + c.till.firms + c.till.social;

describe('le circuit de l’argent', () => {
  it('rien ne se crée ni ne se perd : seuls comptent la vente au dehors, l’État et la commune', () => {
    const { w, c } = load();
    c.taxes.income = c.taxes.property = 0;
    c.policies = [];
    population(w, c);
    for (let i = 0; i < 20; i++) {
      // Owners who live elsewhere take their rent home with them.
      for (const b of w.of(c.id, 'res')) if (w.agents.get(b.owner)?.city !== c.id) b.owner = 0;
      const was = all(w, c);
      w.tick += 144;
      for (const a of w.people(c.id)) if (a.job) a.workDay = w.day;
      population(w, c);
      const t = c.till;
      expect(all(w, c) - was).toBeCloseTo(t.sold + t.state + t.public - t.away, 1);
    }
  });
  it('les salaires suivent les affaires, sans jamais s’effondrer ni s’envoler', () => {
    const { w, c } = load();
    population(w, c);
    const day = () => {
      w.tick += 144;
      for (const a of w.people(c.id)) if (a.job) a.workDay = w.day;
      population(w, c);
    };
    for (let i = 0; i < 40; i++) {
      c.till.firms = 0;
      day();
    }
    expect(c.till.pay).toBeCloseTo(0.75, 1);
    for (let i = 0; i < 40; i++) {
      c.till.firms = 1e7;
      day();
    }
    expect(c.till.pay).toBeCloseTo(1.2, 1);
  });
  it('un gros bénéfice se partage avec les employés, un petit reste au patron', () => {
    const { w, c } = load(),
      [boss, ...staff] = [...w.people(c.id)].filter((a) => w.age(a) >= ADULT).slice(0, 5),
      ids = [boss, ...staff].map((a) => a.id),
      gain = (sum: number) => {
        const was = [boss, ...staff].map((a) => a.money);
        profit(w, boss, ids, sum);
        return [boss, ...staff].map((a, i) => a.money - was[i]);
      };
    expect(gain(150)[0]).toBeCloseTo(150);
    const big = gain(1000);
    expect(big.reduce((s, v) => s + v, 0)).toBeCloseTo(1000);
    expect(big[0]).toBeGreaterThan(big[1]);
    expect(big[1]).toBeGreaterThan(100);
  });
  it('personne ne dépense ce qu’il n’a pas, et l’épargne finit par servir', () => {
    const { w, c } = load(),
      a = [...w.people(c.id)].find((q) => w.age(q) > ADULT + 5)!;
    a.money = FLOOR + 3;
    const firms = c.till.firms;
    expect(spend(w, a, 50)).toBe(3);
    expect(a.money).toBe(FLOOR);
    expect(c.till.firms - firms).toBeCloseTo(3 * LOCAL);
    a.money = 1000;
    expect(comfortOf(a)).toBe(0);
    a.money = 40000;
    a.tr.con = 10;
    const free = comfortOf(a);
    a.tr.con = 90;
    expect(comfortOf(a)).toBeLessThan(free * 0.6);
    expect(PENSION).toBeGreaterThan(BENEFIT);
  });
});
