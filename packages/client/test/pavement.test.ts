import { describe, expect, it } from 'vitest';
import { kerbside, plan, STRIPES, sideOf, whereabouts } from '../src/view/pavement.ts';

describe('trottoirs', () => {
  it('on part du côté de sa porte et on arrive du côté de l’autre', () => {
    // Heading south (a = 0), the right-hand pavement is on the side of smaller x.
    expect(sideOf({ x: 4, z: 5 }, 5, 5, 0)).toBe(1);
    expect(sideOf({ x: 6, z: 5 }, 5, 5, 0)).toBe(-1);
    // Heading east, on the side of larger z.
    expect(sideOf({ x: 5, z: 6 }, 5, 5, Math.PI / 2)).toBe(1);
    expect(sideOf({ x: 5, z: 9 }, 5, 5, 0)).toBe(0);
    const p = plan(10, 1, -1, [4]);
    expect(whereabouts(p, 0).s).toBe(1);
    expect(whereabouts(p, 10)).toEqual({ d: 10, s: -1 });
  });
  it('même trottoir : personne ne traverse', () => {
    const p = plan(10, -1, 0, [4]);
    for (let e = 0; e <= 10; e += 0.5) expect(whereabouts(p, e)).toEqual({ d: e, s: -1 });
  });
  it('on traverse droit, sur le passage piéton, sans saut ni course', () => {
    for (const [L, j] of [
      [10, [4]],
      [3, [1, 2]],
      [2, []],
    ] as [number, number[]][]) {
      const p = plan(L, 1, -1, j);
      if (j.length) expect(p.at).toBeCloseTo(j[0] - STRIPES);
      let was = whereabouts(p, 0),
        waits = 0;
      for (let e = 0.01; e <= L; e += 0.01) {
        const q = whereabouts(p, e),
          step = Math.hypot(q.d - was.d, (q.s - was.s) * 0.39);
        expect(q.d).toBeGreaterThanOrEqual(was.d - 1e-9);
        if (Math.abs(q.s) < 0.99) expect(q.d).toBeCloseTo(p.at);
        expect(step).toBeLessThan(0.0175);
        if (kerbside(p, e)) waits++;
        was = q;
      }
      expect(waits).toBeGreaterThan(1);
    }
  });
});
