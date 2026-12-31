import { evaded } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import {
  budgetOf,
  buildingPrice,
  buy,
  classOf,
  estateDaily,
  expropriation,
  fairRent,
  landPrice,
  payHome,
  strain,
  yielding,
} from '../src/sim/estate.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** One grown city shared by read-mostly tests. */
const grown = () => {
  const s = withPlayer(42);
  run(s.w, 60);
  return s;
};
describe('marché immobilier', () => {
  it('le terrain suit la valeur du quartier et l’indice de la ville', () => {
    const { w, c } = withPlayer();
    const i = 9000;
    w.value[i] = 20;
    const low = landPrice(w, i, 1);
    w.value[i] = 80;
    expect(landPrice(w, i, 1)).toBeGreaterThan(low * 2);
    expect(landPrice(w, i, 2)).toBe(landPrice(w, i, 1) * 2);
    expect(c.realty.index).toBe(1);
  });
  it('un logement vide baisse son loyer, un immeuble plein l’augmente', () => {
    const { w, c } = grown();
    const homes = w.of(0, 'res').filter((b) => b.ready <= w.tick && b.q > 0);
    const empty = homes[0],
      full = homes.find((b) => b !== empty && b.res.length >= w.cap(b))!;
    empty.res = [];
    empty.ask = fairRent(w, empty);
    full.ask = fairRent(w, full) * 0.8;
    const e = empty.ask,
      f = full.ask;
    estateDaily(w, c);
    expect(empty.ask).toBeLessThan(e);
    expect(full.ask).toBeGreaterThan(f);
  });
  it('même en pénurie, les loyers s’arrêtent à ce que les gens gagnent', () => {
    const { w, c } = grown();
    const homes = w.of(0, 'res').filter((b) => b.ready <= w.tick);
    // Every home is full: owners would like to ask for more every day.
    for (const b of homes) b.res = b.res.length >= w.cap(b) ? b.res : [...b.res, ...Array(w.cap(b)).fill(b.res[0])];
    c.realty.index = 0.6;
    for (let d = 0; d < 400; d++) estateDaily(w, c);
    const dear = c.realty.index;
    expect(dear).toBeGreaterThan(0.65);
    expect(strain(w, c)).toBeLessThan(1.4);
    // Better wages, dearer homes: the limit is what people earn, not a number.
    for (const a of w.people(c.id)) a.wage *= 2;
    for (let d = 0; d < 400; d++) estateDaily(w, c);
    expect(c.realty.index).toBeGreaterThan(dear * 1.2);
  });
  it('un grand immeuble rapporte moins par logement qu’un seul appartement, et rien ne se perd', () => {
    const { w, c } = grown(),
      h = w.of(0, 'res').find((b) => !b.owner && b.res.length > 0)!,
      [o, a] = [...w.people(c.id)].filter((q) => w.age(q) > 25 && !q.owns.length && !q.partner);
    a.money = o.money = 5000;
    c.taxes.property = 0;
    o.owns = [h.id];
    h.owner = o.id;
    const all = () => o.money + a.money + c.till.firms + c.till.away,
      was = all();
    payHome(w, c, a, h);
    expect(o.money).toBeGreaterThan(5000);
    expect(all()).toBeCloseTo(was, 3);
    const one = yielding(o, h);
    h.res = Array(60).fill(a.id);
    o.owns = [h.id, h.id, h.id];
    expect(yielding(o, h)).toBeLessThan(one * 0.6);
  });
  it('vendre transfère la propriété et l’argent, sans en créer', () => {
    const { w, c } = grown();
    const [a, b] = [...w.people(c.id)].filter((q) => w.age(q) > 25),
      h = w.of(0, 'res').find((q) => !q.owner)!;
    a.money = 50000;
    b.money = 50000;
    buy(w, a, h, 8000);
    buy(w, b, h, 9000);
    expect(h.owner).toBe(b.id);
    expect(a.owns).not.toContain(h.id);
    expect(b.owns).toContain(h.id);
    expect(a.money).toBe(51000);
    expect(b.money).toBe(41000);
  });
  it('un bon salaire ouvre de meilleurs logements et une classe plus haute', () => {
    const { w, c } = grown();
    const a = [...w.people(c.id)].find((q) => q.job && w.age(q) > 25)!;
    a.money = 0;
    a.wage = 60;
    const poor = [classOf(w, a), budgetOf(w, a)];
    a.money = 60000;
    a.wage = 300;
    expect(classOf(w, a)).toBe(4);
    expect(classOf(w, a)).toBeGreaterThan(poor[0]);
    expect(budgetOf(w, a)).toBeGreaterThan(poor[1]);
  });
  it('des écarts de fortune font monter l’indice de Gini', () => {
    const { w, c } = grown();
    for (const a of w.people(c.id)) a.money = 3000;
    estateDaily(w, c);
    const flat = c.gini;
    [...w.people(c.id)].slice(0, 4).forEach((a) => {
      a.money = 400000;
    });
    estateDaily(w, c);
    expect(c.gini).toBeGreaterThan(flat + 0.2);
    expect(c.classes.reduce((s, n) => s + n, 0)).toBeGreaterThan(20);
  });
  it('la mairie doit indemniser avant de raser un logement', () => {
    const { w, c, p } = grown();
    const h = w.of(0, 'res')[0],
      due = expropriation(w, h),
      cmd = { k: 'bulldoze', x0: h.x, y0: h.y, x1: h.x, y1: h.y } as const;
    expect(due).toBeGreaterThan(buildingPrice(w, h));
    c.money = due - 1;
    expect(apply(w, c, cmd, p).msg).toContain('Expropriation');
    expect(w.buildings.has(h.id)).toBe(true);
    c.money = due * 3;
    expect(apply(w, c, cmd, p).ok).toBe(true);
    expect(w.buildings.has(h.id)).toBe(false);
    expect(c.money).toBeLessThanOrEqual(due * 2);
  });
  it('après des années : toutes les classes, des propriétaires, et des liens intacts', () => {
    const { w } = withPlayer(7);
    run(w, 24 * 4);
    const l = [...w.agents.values()];
    expect(new Set(l.map((a) => classOf(w, a))).size).toBeGreaterThanOrEqual(4);
    expect(l.some((a) => a.owns.length)).toBe(true);
    for (const a of l) for (const id of a.owns) if (w.buildings.has(id)) expect(w.buildings.get(id)!.owner).toBe(a.id);
    for (const c of w.cities) expect(c.gini).toBeLessThan(0.8);
  });
});

describe('impôts', () => {
  it('au-delà d’un certain taux, taxer davantage rapporte moins', () => {
    const got = (rate: number) => rate * (1 - evaded(rate));
    expect(got(14)).toBeGreaterThan(got(9));
    expect(got(20)).toBeGreaterThan(got(14));
    expect(got(30)).toBeLessThan(got(20));
    expect(evaded(12)).toBe(0);
  });
  it('des impôts écrasants se paient en humeur et en départs', () => {
    const { w, c } = withPlayer(7);
    run(w, 60);
    const base = serialize(w);
    const after = (rate: number) => {
      const o = deserialize(base),
        q = o.cities[c.id],
        // Over the whole year: a feast or a storm on the last day says nothing about taxes.
        year = { mood: 0, pop: 0 };
      for (let d = 0; d < 24; d++) {
        q.taxes = { income: rate, property: rate, business: rate };
        run(o, 1);
        year.mood += q.mood / 24;
        year.pop += q.pop / 24;
      }
      return year;
    };
    const fair = after(9),
      harsh = after(28);
    expect(harsh.mood).toBeLessThan(fair.mood - 4);
    expect(harsh.pop).toBeLessThan(fair.pop);
  });
});
