import { AXES, POLICIES } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { ideas, officeOf, wing } from '../src/sim/office.ts';
import { run, withPlayer } from './helpers.ts';

describe('la mairie vue par un visiteur', () => {
  it('range les idées sur un bord que tout le monde reconnaît', () => {
    // Order of the axes: ecology, security, solidarity, tradition, liberty.
    expect(wing([0, 0, 0, 0, 0])).toBe(0);
    expect(wing([40, -20, 80, -40, -20])).toBeLessThan(-50);
    expect(wing([-30, 70, -40, 60, 40])).toBeGreaterThan(50);
  });
  it('juge un joueur sur ses ordonnances, un maire autonome sur ce qu’il pense', () => {
    const { w, c } = withPlayer(42);
    c.policies = [];
    expect(ideas(c)).toEqual([0, 0, 0, 0, 0]);
    c.policies = Object.keys(POLICIES)
      .filter((k) => (POLICIES[k].vec.eco ?? 0) > 30)
      .slice(0, 3);
    expect(ideas(c)[0]).toBeGreaterThan(20);
    const o = w.cities.find((k) => k.founded && !k.player);
    if (o) expect(ideas(o)).toEqual(AXES.map((a) => Math.round(o.persona[a])));
  });
  it('dit ce qui presse le plus, et jamais un secret', () => {
    const { w, c } = withPlayer(42);
    run(w, 6);
    c.money = -5000;
    c.crime = 0;
    c.secret = 7777;
    c.mafia.pact = true;
    const o = officeOf(w, c)!;
    expect(o.thought).toContain('dans la caisse');
    expect(JSON.stringify(o)).not.toMatch(/7777|pact|secret|honest/);
    c.money = 1e5;
    c.crime = 90;
    expect(officeOf(w, c)!.thought).toMatch(/rues ne sont plus sûres|tournent mal/);
  });
});
