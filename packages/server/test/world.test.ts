import { idx, MAP } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/sim/engine.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, YEAR } from './helpers.ts';

describe('monde', () => {
  it('est déterministe : même graine, même histoire', () => {
    const a = createWorld(5),
      b = createWorld(5);
    run(a, 20);
    run(b, 20);
    expect(serialize(a)).toBe(serialize(b));
  });
  it('ne pose pas deux rues côte à côte en fondant les villes', () => {
    for (const seed of [3, 7, 42, 101]) {
      const w = createWorld(seed);
      run(w, 12);
      let slabs = 0;
      for (let y = 0; y < MAP - 1; y++)
        for (let x = 0; x < MAP - 1; x++)
          if ([idx(x, y), idx(x + 1, y), idx(x, y + 1), idx(x + 1, y + 1)].every((i) => w.road[i])) slabs++;
      expect(slabs, `graine ${seed}`).toBe(0);
    }
  });
  it('survit à une sauvegarde : la suite est identique', () => {
    const a = createWorld(8);
    run(a, 15);
    const b = deserialize(serialize(a));
    run(a, 10);
    run(b, 10);
    expect(serialize(b)).toBe(serialize(a));
  });
  it('garde des liens cohérents entre habitants, logements et emplois', () => {
    const w = createWorld(3);
    run(w, YEAR * 2);
    for (const a of w.agents.values()) {
      if (a.home) expect(w.buildings.get(a.home)?.res).toContain(a.id);
      if (a.job) expect(w.buildings.get(a.job)?.work).toContain(a.id);
      if (a.partner) expect(w.agents.get(a.partner)?.partner).toBe(a.id);
      for (const v of [a.mood, a.trust, ...Object.values(a.need)]) {
        expect(Number.isFinite(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      }
    }
    for (const b of w.buildings.values()) {
      expect(b.res.length).toBeLessThanOrEqual(w.cap(b) + 3); /* a baby can be born in a full home */
      expect(b.work.length).toBeLessThanOrEqual(w.jobsOf(b));
    }
    for (const c of w.cities) expect(Number.isFinite(c.money)).toBe(true);
  });
  it('les habitants ont une vie : sommeil, travail, relations, souvenirs', () => {
    const w = createWorld(3);
    run(w, 40);
    const acts = new Set<string>();
    for (let i = 0; i < 24; i++) {
      run(w, 1 / 24);
      for (const a of w.agents.values()) acts.add(a.act);
    }
    for (const k of ['sleep', 'work', 'eat', 'leisure', 'social']) expect(acts, k).toContain(k);
    const l = [...w.agents.values()];
    expect(l.filter((a) => a.friends.length).length / l.length).toBeGreaterThan(0.6);
    expect(l.every((a) => a.why.length > 0 || w.age(a) < 1 || a.act === 'arrive')).toBe(true);
  });
});
