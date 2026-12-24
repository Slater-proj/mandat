import { expect, test } from 'vitest';
import { shoeAt, TRACK } from '../src/view/arms.ts';

test('a caterpillar track is a closed loop, without a gap or a fold', () => {
  const n = 400,
    at = Array.from({ length: n + 1 }, (_, i) => shoeAt((i / n) * TRACK));
  for (let i = 1; i <= n; i++) {
    const step = Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]);
    expect(step, `shoe ${i}`).toBeGreaterThan((TRACK / n) * 0.9);
    expect(step, `shoe ${i}`).toBeLessThan((TRACK / n) * 1.02);
    const turn = Math.atan2(Math.sin(at[i][2] - at[i - 1][2]), Math.cos(at[i][2] - at[i - 1][2]));
    expect(Math.abs(turn), `shoe ${i}`).toBeLessThan(0.65);
  }
  // It lies on the ground, and goes on turning whatever the distance covered.
  expect(Math.min(...at.map((p) => p[0]))).toBeCloseTo(0.004);
  expect(shoeAt(-TRACK * 3 + 0.1)[1]).toBeCloseTo(shoeAt(0.1)[1]);
});
