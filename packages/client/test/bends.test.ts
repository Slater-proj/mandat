import { CELLS, idx, trace } from '@mandat/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('matchMedia', () => ({ matches: false }));
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { S } = await import('../src/state.ts');
const { bend, covered, length, stretches, survey, ways } = await import('../src/view/bends.ts');

const lay = (l: number[], level = 1) => {
  for (const i of l) S.road[i] = level;
  survey();
};
beforeEach(() => {
  S.road.fill(0);
  S.span.fill(0);
  S.at.fill(0);
  S.h.fill(9);
});

describe('le dessin des routes', () => {
  it('une diagonale en escalier devient une ligne droite', () => {
    const l = trace('line', 40, 40, 60, 60);
    lay(l);
    for (let d = 6; d < l.length - 7; d += 0.5) {
      const q = bend(l, d);
      expect(Math.abs(q.x - q.z)).toBeLessThan(0.6);
      expect(q.dx).toBeCloseTo(Math.SQRT1_2, 1);
    }
  });
  it('passe droit au milieu des cases et tourne sans jamais quitter la sienne en ville', () => {
    const l = trace('corner', 40, 40, 50, 48);
    lay(l);
    S.at[idx(49, 41)] = 7;
    survey();
    expect(bend(l, 3)).toMatchObject({ x: 43.5, z: 40.5, dx: 1, dz: 0 });
    const q = bend(l, 10);
    expect(Math.hypot(q.x - 50.5, q.z - 40.5)).toBeLessThan(0.45);
    // The road is continuous: no jump, no sudden turn.
    let was = bend(l, 0);
    for (let d = 0.1; d < length(l); d += 0.1) {
      const now = bend(l, d);
      expect(Math.hypot(now.x - was.x, now.z - was.z)).toBeLessThan(0.2);
      expect(now.dx * was.dx + now.dz * was.dz).toBeGreaterThan(0.9);
      was = now;
    }
  });
  it('découpe le réseau entre ses carrefours, une seule fois, boucles comprises', () => {
    lay([...trace('line', 30, 30, 40, 30), ...trace('line', 35, 25, 35, 35)]);
    const all: number[] = [];
    for (let i = 0; i < CELLS; i++) if (S.road[i]) all.push(i);
    expect(stretches(all, ways)).toHaveLength(4);
    S.road.fill(0);
    lay([...trace('corner', 30, 30, 36, 36), ...trace('corner', 36, 36, 30, 30)]);
    const ring = all.filter((i) => S.road[i]);
    for (let i = 0; i < CELLS; i++) if (S.road[i] && !ring.includes(i)) ring.push(i);
    const l = stretches(ring, ways);
    expect(l).toHaveLength(1);
    expect(l[0][0]).toBe(l[0].at(-1));
  });
  it('monte sur un viaduc et en redescend sans marche', () => {
    lay([idx(30, 30), idx(42, 30)]);
    [1, 2, 3, 4, 4, 4, 4, 4, 3, 2, 1].forEach((v, k) => {
      S.span[idx(31 + k, 30)] = v;
    });
    survey();
    const p = [idx(30, 30), CELLS + idx(31, 30), CELLS + idx(41, 30), idx(42, 30)];
    expect(length(p)).toBe(12);
    expect(bend(p, 0).up).toBeLessThan(0.05);
    expect(bend(p, 6).up).toBeGreaterThan(0.6);
    for (let d = 0.1; d < 12; d += 0.1) expect(Math.abs(bend(p, d).up - bend(p, d - 0.1).up)).toBeLessThan(0.03);
    expect(covered.some((v) => v > 0)).toBe(false);
  });
});
