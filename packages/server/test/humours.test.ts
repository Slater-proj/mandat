import { HUMOUR_IDS, type HumourId, humourDef, humourOf } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/sim/engine.ts';
import { humoursDaily, nature } from '../src/sim/humours.ts';
import { makeAgent } from '../src/sim/people.ts';
import { austerity } from '../src/sim/steward.ts';
import { speech } from '../src/sim/voice.ts';
import { run, withPlayer } from './helpers.ts';

describe('caractères', () => {
  it('une ville contient tous les caractères, aucun n’écrase les autres', () => {
    const w = createWorld(42),
      n: Partial<Record<HumourId, number>> = {};
    for (let i = 0; i < 1500; i++) {
      const k = nature(makeAgent(w, 1, 35));
      n[k] = (n[k] ?? 0) + 1;
    }
    for (const k of HUMOUR_IDS) {
      expect(n[k] ?? 0, k).toBeGreaterThan(15);
      expect(n[k]!, k).toBeLessThan(1500 * 0.36);
    }
  });
  it('le caractère vient des traits, et ne change pas d’un jour à l’autre', () => {
    const usual = { amb: 48, soc: 52, hon: 62, agr: 34, con: 55, cha: 50 },
      id = 5;
    expect(humourOf(id, usual)).toBe('plain');
    expect(humourOf(id, { ...usual, con: 95 })).toBe('pro');
    expect(humourOf(id, { ...usual, agr: 80, hon: 15 })).toBe('wicked');
    expect(humourOf(id, { ...usual, con: 10, amb: 35 })).toBe('idler');
  });
  it('les généreux laissent de bons souvenirs, les malveillants de mauvais', () => {
    const memories = (k: 'kind' | 'wicked') => {
      const w = createWorld(7);
      w.opts.wars = 0;
      run(w, 8);
      const c = w.cities[1];
      for (const a of w.people(c.id)) {
        a.mem = [];
        a.tr = {
          ...a.tr,
          soc: 60,
          con: 50,
          amb: 48,
          cha: 50,
          ...(k === 'kind' ? { agr: 5, hon: 95 } : { agr: 90, hon: 10 }),
        };
      }
      for (let i = 0; i < 60; i++) humoursDaily(w, c);
      let s = 0;
      for (const a of w.people(c.id)) for (const m of a.mem) s += m.v;
      return s;
    };
    expect(memories('kind')).toBeGreaterThan(20);
    expect(memories('wicked')).toBeLessThan(-20);
  });
  it('chacun parle avec son caractère', () => {
    const { w, c, p } = withPlayer(),
      a = makeAgent(w, c.id, 40);
    a.tr = { ...a.tr, con: 98, hon: 70, agr: 30, amb: 50, soc: 50, cha: 50 };
    while (nature(a) === 'mad') a.id++;
    expect(nature(a)).toBe('pro');
    const said = Array.from({ length: 60 }, (_, i) => speech(w, a, p, 'travail', `question ${i}`)).join('|');
    expect(humourDef('pro').says.some((s) => said.includes(s.trim()))).toBe(true);
  });
});

describe('austérité', () => {
  it('une ville endettée arrête ses chantiers, puis ses dépenses, puis relève l’impôt', () => {
    const w = createWorld(42);
    w.opts.wars = 0;
    run(w, 6);
    const c = w.cities[1];
    c.money = -9000;
    c.income = { a: 1000 };
    c.expense = { b: 3000 };
    c.policies = ['freeBus'];
    c.council = [];
    c.projects = [{ id: 1, type: 'univ', x: 1, y: 1, n: 2, cost: 20000, paid: 4000, rig: false }];
    austerity(w, c);
    expect(c.projects).toHaveLength(0);
    expect(c.money).toBe(-5000);
    const tax = c.taxes.income;
    for (let i = 0; i < 4; i++) austerity(w, c);
    expect(c.policies).toHaveLength(0);
    expect(c.taxes.income).toBeGreaterThan(tax);
  });
});
