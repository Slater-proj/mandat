import { describe, expect, it } from 'vitest';
import { another, type Streets } from '../src/view/detours.ts';

/** A grid of streets of 40 cells a side, a street every fourth cell. */
const W = 40,
  at = (x: number, y: number) => y * W + x,
  D = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ],
  town = (stuck: Record<number, number> = {}, gone: number[] = []): Streets => ({
    next(n, k) {
      const x = (n % W) + D[k][0],
        y = Math.floor(n / W) + D[k][1];
      return x < 0 || y < 0 || x >= W || y >= W || (x % 4 && y % 4) || gone.includes(at(x, y)) ? -1 : at(x, y);
    },
    cost: () => 4,
    stuck: (n, k) => (k === 0 ? (stuck[n] ?? 0) : 0),
  }),
  /** Straight east along the street `y`. */
  east = (x0: number, x1: number, y = 8) => Array.from({ length: x1 - x0 + 1 }, (_, i) => at(x0 + i, y));

describe('another way round a queue', () => {
  const jam = Object.fromEntries(east(9, 15).map((n) => [n, 3]));
  it('keeps its way while the street moves', () => {
    expect(another(east(4, 28), 4, town())).toBeNull();
    // Two cars at a light are no reason to leave.
    expect(another(east(4, 28), 4, town({ [at(11, 8)]: 2 }))).toBeNull();
  });
  it('turns at the junction, and arrives at the same place by the same side', () => {
    const way = east(4, 28),
      r = another(way, 4, town(jam))!;
    expect(r).not.toBeNull();
    expect(r.slice(0, 5)).toEqual(way.slice(0, 5));
    expect(r.slice(-3)).toEqual(way.slice(-3));
    expect(r.some((n) => jam[n])).toBe(false);
    for (let i = 1; i < r.length; i++)
      expect(Math.abs((r[i] % W) - (r[i - 1] % W)) + Math.abs(Math.floor(r[i] / W) - Math.floor(r[i - 1] / W))).toBe(1);
    expect(new Set(r).size).toBe(r.length);
  });
  it('never turns round on the spot', () => {
    // The only other way starts behind: one waits.
    const only = (n: number) => Math.floor(n / W) !== 8 && n % W !== 4,
      s = town(jam),
      cut: Streets = { ...s, next: (n, k) => (only(s.next(n, k)) ? -1 : s.next(n, k)) };
    expect(another(east(4, 28), 4, cut)).toBeNull();
  });
  it('leaves a street that is closed, or gone', () => {
    const shut = town({ [at(13, 8)]: Number.POSITIVE_INFINITY });
    expect(another(east(4, 28), 4, shut)!.includes(at(13, 8))).toBe(false);
    expect(another(east(4, 28), 4, town({}, [at(13, 8)]))!.includes(at(13, 8))).toBe(false);
  });
  it('does not bother so close to the end', () => {
    expect(another(east(4, 10), 4, town(jam))).toBeNull();
  });
});
