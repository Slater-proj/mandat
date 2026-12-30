import { describe, expect, it } from 'vitest';
import { Kit } from '../src/view/models.ts';
import { outfit } from '../src/view/rooftop.ts';

describe('what stands on the roofs', () => {
  it('equips a bare flat roof, and stays inside its edge', () => {
    const k = new Kit(3);
    k.box(0, 0, 0, 1.2, 0.8, 0.9, '#c9c6bd');
    const from = k.p.length;
    outfit(k, 'hospital', 2);
    expect(k.p.length).toBeGreaterThan(from + 900);
    for (let i = from; i < k.p.length; i += 3) {
      expect(Math.abs(k.p[i])).toBeLessThan(0.6);
      expect(Math.abs(k.p[i + 2])).toBeLessThan(0.45);
      expect(k.p[i + 1]).toBeGreaterThanOrEqual(0.8 - 1e-6);
    }
  });
  it('puts nothing where something already stands, nor on a monument', () => {
    const k = new Kit(3);
    k.box(0, 0, 0, 1, 0.8, 1, '#c9c6bd')
      .box(0, 0.8, 0, 0.98, 1, 0.98, '#8d979c')
      .box(0, 1.8, 0, 0.98, 0.1, 0.1, '#8d979c');
    const top = (y: number, from: number) => {
      for (let i = from; i < k.p.length; i += 3) if (Math.abs(k.p[i + 1] - y) < 1e-6) return true;
      return false;
    };
    const from = k.p.length;
    outfit(k, 'opera', 1);
    expect(k.p.length).toBe(from);
    outfit(k, 'hospital', 1);
    // The lower roof is hidden under the next floor: only the upper one is used, on both sides of its wall.
    expect(top(0.8, from)).toBe(false);
  });
  it('fits a round roof without leaving it', () => {
    const k = new Kit(5);
    k.cyl(0, 0, 0, 0.45, 0.45, 1, '#c9c6bd', 32);
    const from = k.p.length;
    outfit(k, 'univ', 1);
    expect(k.p.length).toBeGreaterThan(from);
    for (let i = from; i < k.p.length; i += 3) expect(Math.hypot(k.p[i], k.p[i + 2])).toBeLessThan(0.45);
  });
});
