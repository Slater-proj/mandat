import { idx } from '@mandat/shared';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { along, lengthOf } = await import('../src/view/convoy.ts');

describe('convoi d’une merveille', () => {
  const way = [idx(10, 10), idx(14, 10), idx(14, 13)];
  it('suit la route du départ à l’arrivée, sur sa droite', () => {
    expect(lengthOf(way)).toBe(7);
    const a = along(way, 2)!,
      b = along(way, 5)!;
    // Going east, the right-hand side is to the south; going south, it is to the west.
    expect(a.x).toBeCloseTo(12.5);
    expect(a.z).toBeGreaterThan(10.5);
    expect(b.z).toBeCloseTo(11.5);
    expect(b.x).toBeLessThan(14.5);
    expect(along(way, 99)!.z).toBeCloseTo(13.5);
    expect(along([], 1)).toBeNull();
  });
});
