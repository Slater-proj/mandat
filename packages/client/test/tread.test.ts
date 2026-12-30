import { describe, expect, it } from 'vitest';
import { swing, tread } from '../src/view/gaits.ts';

describe('les pattes suivent le sol', () => {
  it('le pied posé ne glisse pas de plus de 2 %', () => {
    const reach = 0.037;
    // One stance: from the front of the step to its back, the body moving forward at any pace.
    let q = Math.PI / 2 + 0.12,
      x = 0,
      worst = 0;
    const foot = () => x + swing(q) * reach,
      from = foot(),
      step = 0.0004;
    while (q < (3 * Math.PI) / 2 - 0.12) {
      x += step;
      q += tread(step, reach);
      worst = Math.max(worst, Math.abs(foot() - from));
    }
    expect(x).toBeGreaterThan(reach * 1.7);
    expect(worst / x).toBeLessThan(0.02);
  });
  it('deux fois plus vite, deux fois plus de pas', () => {
    expect(tread(0.2, 0.03)).toBeCloseTo(2 * tread(0.1, 0.03));
    expect(tread(0.1, 0.06)).toBeCloseTo(tread(0.1, 0.03) / 2);
  });
});
