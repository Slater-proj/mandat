import { cx, cy, idx } from '@mandat/shared';
import { expect, test } from 'vitest';
import { bore } from '../src/view/tunnel.ts';

test('a metro runs through its stations without ever turning on the spot', () => {
  for (const p of [
    [idx(10, 10), idx(30, 10), idx(30, 24), idx(18, 40)],
    [idx(10, 10), idx(16, 10), idx(11, 14)],
    [idx(10, 10), idx(20, 10), idx(12, 10)],
  ]) {
    const stops = p.map(() => 0);
    for (let i = 1; i < p.length; i++)
      stops[i] = stops[i - 1] + Math.hypot(cx(p[i]) - cx(p[i - 1]), cy(p[i]) - cy(p[i - 1]));
    const len = stops[p.length - 1];
    for (let i = 0; i < p.length; i++) {
      const at = bore(p, stops[i]);
      expect(idx(Math.round(at.x), Math.round(at.y))).toBe(p[i]);
      expect(Math.hypot(at.x - Math.round(at.x), at.y - Math.round(at.y))).toBeLessThan(1e-6);
    }
    let was = bore(p, 0),
      a = Number.NaN;
    for (let d = 0.1; d <= len; d += 0.1) {
      const at = bore(p, d),
        step = Math.hypot(at.x - was.x, at.y - was.y),
        b = Math.atan2(at.y - was.y, at.x - was.x);
      expect(step).toBeGreaterThan(0.05);
      expect(step).toBeLessThan(0.17);
      // Radius of seven metres at the very least.
      if (Number.isFinite(a)) expect(Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)))).toBeLessThan(0.21);
      was = at;
      a = b;
    }
  }
});
