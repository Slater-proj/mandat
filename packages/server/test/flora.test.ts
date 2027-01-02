import { CELLS, stumpOf } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { floraDaily } from '../src/sim/flora.ts';
import { withPlayer, YEAR } from './helpers.ts';

describe('la vie des arbres', () => {
  it('ils naissent, grandissent, vieillissent et tombent : la forêt se renouvelle sans fondre ni tout envahir', () => {
    const { w } = withPlayer(7),
      count = () => {
        let [all, grown, young] = [0, 0, 0];
        for (let i = 0; i < CELLS; i++)
          if (w.tree[i]) {
            all++;
            if (w.tree[i] === 3) grown++;
            else young++;
          }
        return { all, grown, young };
      },
      old = new Map<number, number>();
    for (let i = 0; i < CELLS; i++) if (w.tree[i] === 3) old.set(i, w.flora[i]);
    const start = count(),
      fallen = new Map<number, number>();
    let stumps = 0;
    for (let y = 0; y < 60; y++) {
      for (let d = 0; d < YEAR; d++) {
        (w.cal as { season: number }).season = Math.floor((d / YEAR) * 4);
        w.fx.length = 0;
        floraDaily(w);
        stumps += w.fx.filter((f) => f.k === 'toil').length;
      }
      for (const [i, k] of old)
        if (w.tree[i] !== 3) {
          fallen.set(k, (fallen.get(k) ?? 0) + 1);
          old.delete(i);
        }
      if (y === 9) {
        // After ten years somebody who looks at the hills has seen trees go, not a forest.
        const gone = [...fallen.values()].reduce((a, b) => a + b, 0) / start.grown;
        expect(gone).toBeGreaterThan(0.08);
        expect(gone).toBeLessThan(0.35);
      }
    }
    const end = count();
    expect(stumps).toBeGreaterThan(100);
    expect(end.all).toBeGreaterThan(start.all * 0.75);
    expect(end.all).toBeLessThan(start.all * 2.2);
    // All ages side by side.
    expect(end.young / end.all).toBeGreaterThan(0.05);
    expect([...w.wood].some((v) => stumpOf(v) > 0)).toBe(true);
  });
});
