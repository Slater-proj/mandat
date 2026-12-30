import { GARBS, packWear, TRADE, wearOf } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { moved } from '../src/sim/garage.ts';
import { looks } from '../src/sim/wardrobe.ts';
import { run, withPlayer } from './helpers.ts';

describe('garde-robe', () => {
  it('tient dans un nombre, jamais nul, et en revient intacte', () => {
    for (const garb of GARBS)
      for (const woman of [true, false])
        for (const age of [0, 1, 2, 3] as const)
          for (const means of [0, 1, 2] as const)
            for (const brood of [true, false]) {
              const n = packWear({ woman, age, garb, means, brood });
              expect(n).toBeGreaterThan(0);
              expect(wearOf(n)).toEqual({ woman, age, garb, means, brood });
            }
  });
  it('dit vrai : sexe, âge et métier de chacun', () => {
    const { w } = withPlayer(42);
    run(w, 25);
    const all = looks(w),
      seen = new Set<string>();
    expect(all.size).toBe(w.agents.size);
    for (const a of w.agents.values()) {
      const q = wearOf(all.get(a.id)!),
        b = a.job ? w.buildings.get(a.job) : undefined;
      expect(q.woman).toBe(!!a.sex);
      expect(q.age === 0).toBe(w.age(a) < 14);
      if (w.age(a) >= 18 && !a.gang && b?.type === 'hall') expect(q.garb).toBe('suit');
      if (/police|fire|medic|farmer|worker/.test(q.garb)) expect(TRADE[b!.type]).toBe(q.garb);
      seen.add(q.garb);
      const home = a.kids.map((id) => w.agents.get(id)).filter((k) => k && k.home === a.home && w.age(k) < 18);
      expect(q.brood).toBe(!!a.home && home.length > 1);
    }
    expect(seen.size).toBeGreaterThan(4);
    // Nothing is sent twice.
    expect(moved(all, looks(w))).toEqual([]);
  });
});
