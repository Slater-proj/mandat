import { describe, expect, it } from 'vitest';
import { petition } from '../src/sim/actions.ts';
import { apply, runCandidate } from '../src/sim/commands.ts';
import { scandal } from '../src/sim/crime.ts';
import { CRISES, openCrisis } from '../src/sim/crises.ts';
import { step } from '../src/sim/engine.ts';
import { impeach } from '../src/sim/politics.ts';
import { reflect, shift } from '../src/sim/views.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer, YEAR } from './helpers.ts';

const grown = () => {
  const g = withPlayer(42);
  run(g.w, 60);
  return g;
};
describe('vie politique', () => {
  it('un maire aimé gagne, un maire détesté perd son poste', () => {
    for (const [trust, wins] of [
      [96, true],
      [4, false],
    ] as const) {
      const { w, c, p } = grown();
      c.electionDay = w.day + 4;
      run(w, 2);
      c.electionDay = w.day + 1;
      for (const a of w.people(0)) a.trust = trust;
      run(w, 1);
      expect(c.player === p.id).toBe(wins);
      expect(p.city).toBe(wins ? 0 : -1);
      expect(c.electionDay).toBeGreaterThan(w.day + 50);
    }
  });
  it('un maire qui a promis de baisser les impôts le fait, tant que la caisse le permet', () => {
    // How many days until the rate is down, `days` at most.
    const town = serialize(grown().w);
    const wait = (promises: string[], days: number) => {
      const w = deserialize(town),
        c = w.cities.find((q) => q.founded && !q.player)!;
      c.promises = promises;
      c.electionDay = w.day + 90;
      c.taxes.income = 11;
      let d = 0;
      while (d < days && c.taxes.income > 8) {
        c.money = 20000;
        run(w, 1);
        d++;
      }
      return d;
    };
    const kept = wait(['lowTaxes'], 48);
    expect(kept).toBeLessThan(48);
    expect(wait([], kept)).toBe(kept);
  });
  it('un maire travaille à la mairie, en semaine et en journée, et rend son bureau en partant', () => {
    const { w } = grown(),
      towns = w.cities.filter((c) => c.founded && !c.player && c.mayorAgent);
    expect(towns.length).toBeGreaterThan(1);
    let there = 0,
      seen = 0,
      night = 0;
    for (let t = 0; t < 144 * 7; t++) {
      step(w, { present: () => false });
      for (const c of towns) {
        const m = w.agents.get(c.mayorAgent);
        if (!m || w.tick % 6) continue;
        const at = w.buildings.get(m.at)?.type === 'hall' && m.act === 'work';
        if (w.day % 7 < 5 && w.cal.hour > 10 && w.cal.hour < 15) {
          seen++;
          if (at) there++;
        }
        if (w.cal.hour < 5 && at) night++;
      }
    }
    expect(night).toBe(0);
    expect(there / seen).toBeGreaterThan(0.5);
    const c = towns[0],
      old = w.agents.get(c.mayorAgent)!;
    expect(old.title).toBe('Maire');
    impeach(w, c, 'test');
    expect(old.title).not.toBe('Maire');
    // A second takes over, or nobody until the vote: never two mayors, never a desk without one.
    const now = w.agents.get(c.mayorAgent);
    expect([...w.people(c.id)].filter((a) => a.title === 'Maire')).toEqual(now ? [now] : []);
    if (now) expect(w.buildings.get(now.job)?.type).toBe('hall');
  });
  it('un ancien maire peut revenir par une pétition puis une campagne', () => {
    const { w, c, p } = grown();
    impeach(w, c, 'test');
    expect(p.city).toBe(-1);
    expect(c.player).toBe(0);
    c.mandateStart = w.day - 30;
    c.electionDay = w.day + 60;
    p.reputation = 90;
    for (const a of w.people(0)) a.trust = 10;
    expect(petition(w, p, 0).msg).toContain('Inéligible');
    p.ban = 0;
    expect(petition(w, p, 0).msg).toContain('Implantation');
    p.anchor[0] = 60;
    expect(petition(w, p, 0).msg).toContain('campagne');
    run(w, 1);
    for (const a of w.people(0)) a.trust = 10;
    expect(runCandidate(w, p, 0, ['healthcare', 'employment', 'inconnu']).ok).toBe(true);
    expect(c.candidates.find((k) => k.player === p.id)?.promises).toEqual(['healthcare', 'employment']);
    for (const k of c.candidates) k.push = k.player ? 26 : -40;
    c.electionDay = w.day + 1;
    run(w, 1);
    expect(p.city).toBe(0);
    expect(c.promises).toEqual(['healthcare', 'employment']);
  });
  it('trop de corruption mène à la destitution', () => {
    const { w, c, p } = grown();
    c.dirt = 95;
    scandal(w, c);
    expect(p.city).toBe(-1);
    expect(c.dirt).toBe(0);
  });
  it('toutes les crises se résolvent, quel que soit le choix', () => {
    for (const [key, d] of Object.entries(CRISES))
      for (let i = 0; i < d.choices.length; i++) {
        const { w, c, p } = withPlayer(9);
        run(w, 3);
        c.crises = [];
        openCrisis(w, c, key);
        expect(apply(w, c, { k: 'crisis', id: c.crises[0].id, choice: i }, p).ok, `${key} ${i}`).toBe(true);
        expect(c.crises).toHaveLength(0);
        expect(Number.isFinite(c.money)).toBe(true);
      }
  });
  it('sans réponse, le bras droit tranche', () => {
    const { w, c } = grown();
    c.crises = [];
    openCrisis(w, c, 'factory');
    const id = c.crises[0].id;
    run(w, 4);
    expect(c.crises.some((k) => k.id === id)).toBe(false);
  });
});

describe('opinions', () => {
  it('restent diverses : une ville ne finit pas par penser d’une seule voix', () => {
    const { w } = withPlayer(7);
    run(w, YEAR * 2);
    for (const c of w.cities) {
      const l = [...w.people(c.id)];
      for (let i = 0; i < 5; i++) {
        const mean = l.reduce((n, a) => n + a.op[i], 0) / l.length,
          spread = Math.sqrt(l.reduce((n, a) => n + (a.op[i] - mean) ** 2, 0) / l.length);
        expect(spread, `${c.name}, axe ${i}`).toBeGreaterThan(14);
      }
    }
  });
  it('la vie change les convictions, pas les bavardages', () => {
    const { w } = withPlayer(7);
    run(w, 6);
    const a = [...w.agents.values()].find((q) => q.home)!,
      before = [...a.core];
    shift(a, 1, 20);
    expect(a.core[1]).toBeCloseTo(before[1] + 12, 5);
    a.op[0] = a.core[0] > 0 ? -90 : 90;
    const far = Math.abs(a.op[0] - a.core[0]);
    for (let d = 0; d < 30; d++) reflect(w, w.cities[a.city], a, w.age(a));
    expect(Math.abs(a.op[0] - a.core[0])).toBeLessThan(far / 2);
  });
});
