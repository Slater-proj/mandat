/** Bridges: the right kind for the length, always the same in the same place, solid from bank to bank. */
import type * as T from 'three';
import { expect, it } from 'vitest';
import { bridge, type Deck, fits } from '../src/view/spans.ts';

const line = (long: number, x = 10, z = 20): Deck[] =>
  Array.from({ length: Math.ceil(long / 0.5) + 1 }, (_, k) => {
    const d = Math.min(long, k * 0.5);
    return { x: x + d, z, dx: 1, dz: 0, d, half: 0.5, y: 1.4 + Math.sin((d / long) * Math.PI) * 0.3 };
  });
const build = (l: Deck[], rail = false, wide = false) => {
  const p: number[][] = [],
    kind = bridge({ quad: (a, b, c, d, _k: T.Color) => p.push(a, b, c, d) }, l, { rail, wide, sea: 0.867 });
  return { kind, p };
};
it('builds small over a brook and large over an arm of the sea', () => {
  expect(fits(1, true, false, false)).toContain('timber');
  expect(fits(14, true, false, false)).toEqual(expect.arrayContaining(['stay', 'hang']));
  expect(fits(14, true, true, false)).not.toContain('hang');
  expect(fits(12, false, false, false)).toEqual(['girder']);
});
it('is not the same everywhere, but always the same in one place, whichever way the street is read', () => {
  const kinds = new Set<string>();
  for (let z = 0; z < 40; z++) {
    const l = line(6, 10, z),
      back = [...l].reverse().map((c, i) => ({ ...c, dx: -1, d: l[l.length - 1].d - l[l.length - 1 - i].d }));
    kinds.add(build(l).kind);
    expect(build(back).kind).toBe(build(l).kind);
  }
  expect(kinds.size).toBeGreaterThan(2);
});
it('leaves room for a lorry over the road, and never leaves the banks', () => {
  for (const long of [1, 2.5, 6, 8, 12, 20])
    for (let z = 0; z < 30; z++) {
      const { p, kind } = build(line(long, 10, z)),
        road = (x: number) => 1.4 + Math.sin(((x - 10) / long) * Math.PI) * 0.3;
      expect(p.every((q) => q.every(Number.isFinite))).toBe(true);
      for (const [x, y, w] of p) {
        expect(x).toBeGreaterThan(9.7);
        expect(x).toBeLessThan(10 + long + 0.3);
        // Between both parapets, from the tarmac up to 4.5 m, nothing.
        const over = y - road(x);
        if (Math.abs(w - z) < 0.4 && over > 0.012) expect(over, `${kind} ${long}`).toBeGreaterThan(0.32);
      }
    }
});
