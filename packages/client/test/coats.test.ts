import { expect, it } from 'vitest';
import { tint } from '../src/view/beasts.ts';

it('no animal is ever green, purple or bright red: coats go from light to dark, never round the rainbow', () => {
  const seen = new Set<number>();
  for (let n = 1; n < 500; n++)
    for (const k of [0.05, 0.16]) {
      const t = tint(n, k),
        l = [(t >> 16) & 255, (t >> 8) & 255, t & 255];
      seen.add(t);
      expect(Math.max(...l) / Math.min(...l)).toBeLessThan(1.07);
      expect(Math.min(...l)).toBeGreaterThan(190);
    }
  // The shader reads the tint as the number of the animal: two neighbours must not move in step.
  expect(seen.size).toBeGreaterThan(600);
});
