import { describe, expect, it } from 'vitest';
import { contested, landFor, outcry, raise } from '../src/sim/aftermath.ts';
import { openCrisis, resolve } from '../src/sim/crises.ts';
import { createWorld } from '../src/sim/engine.ts';
import { departures } from '../src/sim/moves.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, sound } from './helpers.ts';

const raised = (seed: number) => {
  const w = createWorld(seed);
  run(w, 50);
  return serialize(w);
};
const grown = raised(7);
const town = (from = grown): { w: World; c: City } => {
  const w = deserialize(from),
    c = [...w.cities].filter((q) => q.founded).sort((a, b) => b.pop - a.pop)[0];
  c.player = 999;
  c.crises = [];
  w.marches = [];
  c.stoppage = null;
  c.cool = {};
  return { w, c };
};
const decide = (w: World, c: City, key: string, i: number) => {
  openCrisis(w, c, key);
  return resolve(w, c, c.crises.find((k) => k.key === key)!, i);
};
describe('les décisions ont des suites', () => {
  it('une usine accueillie se construit vraiment, et embauche', () => {
    const { w, c } = town(),
      // Those under construction included: they are on no list of the town yet.
      had = new Set(w.buildings.keys());
    expect(landFor(w, c, 'ind', 2)).toBeGreaterThanOrEqual(0);
    decide(w, c, 'factory', 0);
    const b = [...w.buildings.values()].find((q) => q.type === 'ind' && q.city === c.id && !had.has(q.id))!;
    expect(b).toBeDefined();
    expect(b.n).toBeGreaterThan(1);
    expect(b.ready).toBeGreaterThan(w.tick);
    expect(w.jobsOf(b)).toBeGreaterThan(4);
    sound(w);
    c.player = 0;
    run(w, 3);
    sound(w);
  });
  it('même promise en pleine crise, une usine respecte la hauteur permise', () => {
    const { w, c } = town(),
      had = new Set(w.buildings.keys());
    c.plu.height = 1;
    decide(w, c, 'factory', 0);
    const l = [...w.buildings.values()].filter((b) => b.type === 'ind' && !had.has(b.id));
    expect(l).toHaveLength(1);
    expect(l[0].lv).toBe(1);
  });
  it('des logements d’urgence sortent de terre', () => {
    const { w, c } = town(),
      n = [...w.buildings.values()].filter((b) => b.type === 'res' && b.city === c.id).length;
    decide(w, c, 'camp', 2);
    expect([...w.buildings.values()].filter((b) => b.type === 'res' && b.city === c.id).length).toBe(n + 1);
    // Never on somebody else's land.
    expect(raise(w, c, 'res', [1], 1)?.city).toBe(c.id);
  });
  it('une décision impopulaire met du monde dans la rue, une seule fois à la fois', () => {
    const { w, c } = town();
    for (const a of w.people(c.id)) {
      a.op[0] = 80;
      a.trust = 30;
      const h = w.buildings.get(a.home);
      if (h) w.pollution[w.cellOf(h)] = 40;
    }
    decide(w, c, 'factory', 0);
    expect(w.marches).toHaveLength(1);
    expect(w.marches[0]).toMatchObject({ city: c.id, cause: 'greenCity' });
    expect(outcry(w, c, 'lowTaxes')).toBe(false);
  });
  it('une ordonnance que tout le monde rejette aussi, une ordonnance acceptée non', () => {
    const { w, c } = town();
    for (const a of w.people(c.id)) {
      a.op = a.op.map(() => 0) as typeof a.op;
      a.trust = 35;
    }
    expect(contested(w, c, 'curfew', true)).toBe(false);
    for (const a of w.people(c.id)) {
      a.op[1] = -90;
      a.op[4] = 90;
    }
    c.taxes.income = 14;
    expect(contested(w, c, 'curfew', true)).toBe(true);
  });
  it('une enveloppe gardée finit par attirer un journal', () => {
    const { w, c } = town();
    if (!c.press.l.some((q) => q.own === 'free')) return;
    let digs = 0;
    for (let k = 0; k < 60; k++) {
      c.press.dig = null;
      c.dirt = 0;
      decide(w, c, 'developer', 0);
      if (c.press.dig) digs++;
    }
    expect(digs).toBeGreaterThan(6);
    expect(digs).toBeLessThan(40);
  });
});
describe('on quitte ce qui rend la vie impossible', () => {
  // Two regions together: how many move for no reason depends a lot on the town.
  const regions = [grown, raised(42)];
  const flee = (what: (w: World, i: number) => void) => {
    const l = regions.map((g) => fleeing(g, what));
    return { near: l[0].near + l[1].near, far: l[0].far + l[1].far };
  };
  const fleeing = (from: string, what: (w: World, i: number) => void) => {
    const { w, c } = town(from),
      was = new Map([...w.people(c.id)].map((a) => [a.id, a.home]));
    // The other half of the streets stays quiet, with rooms to let: a full town has nowhere to send anybody.
    for (const b of w.of(c.id, 'res'))
      if (b.id % 2) what(w, w.cellOf(b));
      else b.ext = 5;
    for (let d = 0; d < 20; d++) departures(w, c);
    sound(w);
    let near = 0,
      far = 0;
    for (const [id, home] of was) {
      const a = w.agents.get(id);
      if (!a || a.city !== c.id) far++;
      else if (a.home !== home) near++;
    }
    return { near, far };
  };
  it('le bruit, l’air et l’insécurité font déménager, d’abord en ville', () => {
    const calm = flee(() => {});
    for (const what of [
      (w: World, i: number) => void (w.noise[i] = 60),
      (w: World, i: number) => void (w.pollution[i] = 70),
      (w: World, i: number) => void (w.danger[i] = 70),
    ]) {
      const l = flee(what);
      // Half as many again at the very least, and mostly by moving to another street of the same town.
      expect(l.near + l.far).toBeGreaterThan((calm.near + calm.far) * 1.5);
      expect(l.near).toBeGreaterThan(calm.near + 10);
    }
  });
});
