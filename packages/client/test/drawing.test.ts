import { CELLS, idx, trace } from '@mandat/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('matchMedia', () => ({ matches: false }));
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { S } = await import('../src/state.ts');
const { smooth, snap } = await import('../src/view/routing.ts');
const { bend, survey } = await import('../src/view/bends.ts');

beforeEach(() => {
  S.road = new Uint8Array(CELLS);
  S.span.fill(0);
  S.at.fill(0);
  S.h.fill(9);
});

describe('tracer une route à la souris', () => {
  it('s’accroche à la rue voisine, et à la rue devant un bâtiment', () => {
    for (let x = 30; x < 60; x++) S.road[idx(x, 40)] = 1;
    expect(snap(idx(35, 40))).toBe(idx(35, 40));
    expect(snap(idx(35, 41))).toBe(idx(35, 40));
    // Two cells away it is another place: the hand is trusted.
    expect(snap(idx(35, 42))).toBe(idx(35, 42));
    for (let x = 40; x < 44; x++) for (let y = 41; y < 45; y++) S.at[idx(x, y)] = 9;
    expect(snap(idx(41, 43))).toBe(idx(41, 40));
    expect(snap(-1)).toBe(-1);
  });
  it('l’aperçu suit la route telle qu’elle sera posée', () => {
    for (const r of [0, 4, 9, 14]) {
      const l = trace('corner', 40, 40, 60, 56, r);
      S.road.fill(0);
      for (const i of l) S.road[i] = 1;
      survey();
      const plan = smooth(l);
      expect(plan[0][0]).toBeCloseTo(40.5, 1);
      // Away from both ends, closer than the width of a street with its pavements.
      for (let q = 12; q < plan.length - 12; q++) {
        const real = bend(l, q / 4);
        expect(Math.hypot(plan[q][0] - real.x, plan[q][1] - real.z), `rayon ${r}, point ${q}`).toBeLessThan(0.7);
      }
    }
  });
  it('un angle droit reste un angle droit, même en rase campagne', () => {
    const l = trace('corner', 40, 40, 60, 56, 0);
    for (const i of l) S.road[i] = 1;
    survey();
    const near = Math.min(
      ...Array.from({ length: 200 }, (_, k) => bend(l, 15 + k / 20)).map((q) => Math.hypot(q.x - 60.5, q.z - 40.5)),
    );
    expect(near).toBeLessThan(0.45);
  });
});
