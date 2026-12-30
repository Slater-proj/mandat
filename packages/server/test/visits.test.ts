import { TICKS_PER_DAY } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/sim/engine.ts';
import { run } from './helpers.ts';

describe('les visites entre amis et en famille', () => {
  it('on prévient avant de passer : presque personne ne trouve porte close', () => {
    const w = createWorld(7);
    run(w, 20);
    let visits = 0,
      met = 0,
      kin = 0;
    const due: [number, number, number][] = [];
    for (let t = 0; t < TICKS_PER_DAY * 8; t++) {
      step(w, { present: () => false });
      for (const q of w.newTrips.splice(0)) {
        const a = w.agents.get(q.i),
          b = q.t ? w.buildings.get(q.t) : undefined;
        if (a?.act === 'social' && b?.type === 'res' && b.id !== a.home) due.push([w.tick + q.d + 1, a.id, b.id]);
      }
      for (const [at, id, home] of due.filter((d) => d[0] === w.tick)) {
        const a = w.agents.get(id);
        if (!a) continue;
        visits++;
        const own = [...a.parents, ...a.kids],
          there = (f: number) => w.agents.get(f)?.home === home && w.agents.get(f)?.at === home;
        // Any friend of the house will do: friends often share a roof.
        if (own.some(there) || a.friends.some(([f]) => there(f))) met++;
        if (own.some(there)) kin++;
        expect(at).toBe(w.tick);
      }
    }
    expect(visits).toBeGreaterThan(40);
    // One in three found nobody before. About 140 visits: two or three points either way are luck.
    expect(met / visits).toBeGreaterThan(0.88);
    // Grown children go back to their parents', and parents to theirs.
    expect(kin, `${kin} of ${visits}`).toBeGreaterThan(12);
  });
});
