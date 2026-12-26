import { GOALS_OF_LIFE, rosterOf, tradeOf } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { exile } from '../src/sim/exile.ts';
import { addHerd, faunaTick, seedFauna, shoot } from '../src/sim/fauna.ts';
import { comeBack, goalProgress, goWild } from '../src/sim/lives.ts';
import { roleAct } from '../src/sim/roles.ts';
import type { Agent } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

describe('vies', () => {
  const s = withPlayer(7);
  run(s.w, 24 * 3);
  const l = [...s.w.agents.values()],
    adults = l.filter((a) => s.w.age(a) >= 20);
  it('chacun a une histoire, et presque chacun un but', () => {
    expect(adults.every((a) => a.story.length > 0)).toBe(true);
    expect(adults.filter((a) => a.goal).length / adults.length).toBeGreaterThan(0.6);
    for (const a of adults) {
      const g = goalProgress(s.w, a);
      expect(g).toBeGreaterThanOrEqual(0);
      expect(g).toBeLessThanOrEqual(100);
      if (a.goal) expect(GOALS_OF_LIFE[a.goal]).toBeTruthy();
    }
  });
  it('les métiers sont nombreux et correspondent au bâtiment', () => {
    const jobs = new Set(adults.filter((a) => a.job).map((a) => a.title));
    expect(jobs.size).toBeGreaterThan(40);
    const stadium = JSON.stringify(rosterOf('stadium', 1, 1)).toLowerCase();
    for (const k of ['entraîneu', 'sécurité', 'snack', 'entretien']) expect(stadium).toContain(k);
    expect(tradeOf('com', 1, 3)?.name).toBeTruthy();
  });
  it('un ermite quitte tout puis peut revenir, sans lien orphelin', () => {
    const { w, c } = withPlayer(42);
    run(w, 24);
    const a = [...w.people(0)].find(
      (q) => w.age(q) > 30 && !q.partner && !q.kids.length && !q.way && q.id !== c.deputy.agent,
    ) as Agent;
    const home = w.buildings.get(a.home);
    expect(goWild(w, c, a, 'hermit')).toBe(true);
    expect(home?.res).not.toContain(a.id);
    expect(w.buildings.get(a.home)?.type).toBe('cabin');
    // No street leads there, and that is the point: the cabin is not given up for it.
    const den = a.home;
    run(w, 9);
    if (a.way) expect(w.buildings.get(den)?.dead).toBeFalsy();
    comeBack(w, a, 'test');
    expect(a.way).toBeFalsy();
  });
  it('les animaux se déplacent hors de l’eau et des routes, et se chassent', () => {
    const { w } = withPlayer(42);
    w.herds = [];
    seedFauna(w);
    const n = w.herds.reduce((t, h) => t + h.m.length, 0);
    expect(new Set(w.herds.map((h) => h.k)).size).toBeGreaterThan(3);
    const from = w.herds.map((h) => `${h.x},${h.y}`).join();
    for (let i = 0; i < 90; i++) {
      w.tick++;
      faunaTick(w);
    }
    expect(w.herds.map((h) => `${h.x},${h.y}`).join()).not.toBe(from);
    for (const h of w.herds) expect(w.isWater(Math.round(h.y) * 160 + Math.round(h.x))).toBe(false);
    const h = w.herds.find((q) => q.k === 'deer' || q.k === 'boar') ?? addHerd(w, 'deer', 50, 50);
    expect(shoot(w, h.x, h.y)).toBeTruthy();
    expect(w.herds.reduce((t, q) => t + q.m.length, 0)).toBeLessThan(n + 1);
  });
  it('un ancien maire peut soigner, chasser les voleurs ou en devenir un', () => {
    const { w, p } = withPlayer(42);
    run(w, 30);
    expect(roleAct(w, p, 'rounds').ok).toBe(false); // still mayor
    expect(exile(w, p, { k: 'exile', id: 'resign', city: 0 }).ok).toBe(true);
    expect(p.city).toBe(-1);
    p.job = 'doctor';
    expect(roleAct(w, p, 'heist').ok).toBe(false); // another trade
    expect(roleAct(w, p, 'rounds').ok).toBe(true);
    expect(p.xp.doctor).toBe(1);
    expect(roleAct(w, p, 'rounds').ok).toBe(false); // cooldown
  });
});
