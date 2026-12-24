import { instalment, type LENDER_KEYS, POLICIES, rateFor, ratingOf } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { absorb } from '../src/sim/ages.ts';
import { apply } from '../src/sim/commands.ts';
import { forecast } from '../src/sim/council.ts';
import { CRISES } from '../src/sim/crises.ts';
import { early, offer, owed, scoreOf, serviceDebt } from '../src/sim/finance.ts';
import { met } from '../src/sim/quest.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 40);
  base = serialize(w);
}, 60000);
const town = () => {
  const w = deserialize(base),
    c = w.cities[1];
  c.loans = [];
  c.money = 5000;
  return { w, c };
};
describe('caisses vides', () => {
  it('toute issue de crise qui coûte annonce son prix', () => {
    for (const [id, d] of Object.entries(CRISES))
      for (const q of d.choices)
        if (/money\s*-=/.test(String(q.fx))) expect(q.cost, `${id} : ${q.label}`).toBeGreaterThan(0);
  });
  it('le conseil abroge plus volontiers une loi coûteuse quand la ville est endettée', () => {
    const { w, c } = town();
    if (!c.council.length) throw new Error('la ville doit avoir un conseil');
    const dear = Object.keys(POLICIES).filter((k) => POLICIES[k].perCap > 0.15);
    c.policies = dear.filter((k) => k !== 'oneParty');
    const votes = () => c.policies.reduce((s, k) => s + forecast(w, c)[k], 0);
    const rich = votes();
    c.money = -20000;
    expect(votes()).toBeGreaterThan(rich);
  });
});
const ask = (from: (typeof LENDER_KEYS)[number], sum: number, city = -1, days: 24 | 48 | 96 = 48) =>
  ({ k: 'loan', from, city, sum, days }) as const;

describe('les emprunts', () => {
  it('la note et le taux suivent la confiance des prêteurs', () => {
    expect(ratingOf(95)).toBe('AAA');
    expect(ratingOf(0)).toBe('D');
    expect(rateFor('bank', 20, 1)).toBeGreaterThan(rateFor('bank', 90, 1) * 2);
    expect(instalment(2400, 0, 24)).toBe(100);
  });
  it('l’argent arrive, se rembourse jour après jour, et l’emprunt s’éteint', () => {
    const { w, c } = town(),
      max = offer(w, c, 'bank').max;
    expect(max).toBeGreaterThan(500);
    expect(apply(w, c, ask('bank', max + 100)).ok).toBe(false);
    expect(apply(w, c, ask('bank', 1000, -1, 24)).ok).toBe(true);
    expect(c.money).toBe(6000);
    const l = c.loans[0],
      due = owed(c);
    expect(due).toBeGreaterThan(1000);
    let paid = 0;
    for (let d = 0; d < 24; d++) paid += serviceDebt(w, c);
    expect(paid).toBe(due);
    expect(c.loans).toEqual([]);
    expect(l.left).toBe(0);
    expect(c.credit).toBeGreaterThan(0);
  });
  it('rembourser d’avance coûte moins que d’attendre, et jamais moins que le capital', () => {
    const { w, c } = town();
    apply(w, c, ask('bank', 1000));
    const l = c.loans[0];
    expect(early(l)).toBeGreaterThanOrEqual(l.sum);
    expect(early(l)).toBeLessThan(l.daily * l.left);
    expect(apply(w, c, { k: 'repay', id: l.id }).ok).toBe(true);
    expect(c.loans).toEqual([]);
    expect(apply(w, c, { k: 'repay', id: l.id }).ok).toBe(false);
  });
  it('un emprunt citoyen sort des poches des habitants et y revient', () => {
    const { w, c } = town();
    c.trust = 70;
    const purse = () => [...w.people(c.id)].reduce((s, a) => s + a.money, 0),
      was = purse();
    expect(apply(w, c, ask('bond', 800, -1, 24)).ok).toBe(true);
    const lent = c.loans[0].sum;
    expect(was - purse()).toBeCloseTo(lent, -1);
    c.money = 50000;
    for (let d = 0; d < 24; d++) serviceDebt(w, c);
    expect(purse()).toBeGreaterThan(was);
    for (const a of w.people(c.id)) expect(a.bond).toBe(0);
    c.trust = 20;
    expect(offer(w, c, 'bond').max).toBe(0);
  });
  it('une ville amie prête son propre argent, pas une rivale', () => {
    const { w, c } = town(),
      o = w.cities[2];
    o.money = 60000;
    o.relations[c.id] = 30;
    expect(apply(w, c, ask('city', 1000, 2)).ok).toBe(false);
    o.relations[c.id] = 80;
    expect(apply(w, c, ask('city', 1000, 2)).ok).toBe(true);
    expect(o.money).toBe(59000);
    serviceDebt(w, c);
    expect(o.money).toBeGreaterThan(59000);
    expect(apply(w, c, ask('city', 1000, 1)).ok).toBe(false);
  });
  it('ne plus payer finit mal : note en baisse, interdit bancaire, impôts forcés', () => {
    const { w, c } = town();
    apply(w, c, ask('bank', 1000));
    const note = scoreOf(w, c),
      tax = c.taxes.income;
    c.money = 0;
    for (let d = 0; d < 6; d++) expect(serviceDebt(w, c)).toBe(0);
    expect(c.loans).toEqual([]);
    expect(scoreOf(w, c)).toBeLessThan(note - 15);
    expect(c.taxes.income).toBeGreaterThan(tax);
    c.money = 90000;
    c.credit = 20;
    expect(offer(w, c, 'bank').why).toContain('Interdit bancaire');
  });
  it('la mafia prête à tout le monde, contre une trace', () => {
    const { w, c } = town();
    c.mafia.power = 40;
    c.credit = -50;
    const dirt = c.dirt;
    expect(apply(w, c, ask('mafia', 600)).ok).toBe(true);
    expect(c.dirt).toBeGreaterThan(dirt);
  });
  it('emprunter ne suffit pas à gagner un défi d’argent', () => {
    const { w, p } = withPlayer(42),
      c = w.cities[0];
    c.money = 21000;
    const aim = { m: 'money', v: 20000, text: '' } as Parameters<typeof met>[2];
    expect(met(w, p, aim)).toBe(true);
    c.loans.push({ id: 1, k: 'bank', from: -1, sum: 15000, rate: 0.1, daily: 700, days: 24, left: 24, missed: 0 });
    expect(met(w, p, aim)).toBe(false);
  });
  it('une ville absorbée laisse ses créances au vainqueur, et personne ne garde de créance fantôme', () => {
    const { w, c } = town(),
      [, , lender, by] = w.cities;
    const loan = { id: 1, k: 'city' as const, sum: 1000, rate: 5, daily: 50, days: 24, left: 20, missed: 0 };
    c.loans = [{ ...loan, from: lender.id }];
    by.loans = [{ ...loan, id: 2, from: lender.id }];
    const a = [...w.people(lender.id)][0];
    a.bond = 300;
    absorb(w, by, lender);
    expect(c.loans[0].from).toBe(by.id);
    expect(by.loans).toEqual([]);
    expect(a.city).toBe(by.id);
    expect(a.bond).toBe(0);
    const cash = by.money;
    serviceDebt(w, c);
    expect(by.money - cash).toBe(50);
  });
});
