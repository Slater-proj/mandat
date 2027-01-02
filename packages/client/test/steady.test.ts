import { describe, expect, it } from 'vitest';
import { KEEP, span } from '../src/view/cast.ts';

/** Changes of body over the last two hundred pictures, for people at these distances. */
function changes(where: (picture: number) => number[], limit: number) {
  let radius = 5,
    had = new Set<number>(),
    n = 0;
  for (let p = 0; p < 600; p++) {
    const d = where(p),
      has = new Set([...d.keys()].filter((i) => d[i] <= radius * (had.has(i) ? KEEP : 1)));
    if (p > 400) for (const i of d.keys()) if (has.has(i) !== had.has(i)) n++;
    radius = span(
      radius,
      [...has].map((i) => d[i]),
      limit,
      12,
      1 / 60,
    );
    had = has;
  }
  return { n, drawn: had.size };
}
const spread = Array.from({ length: 60 }, (_, i) => 0.4 + i * 0.11);
describe('detailed bodies in a crowd', () => {
  it('stay the same from one picture to the next when there are too many people', () => {
    for (const limit of [1, 6, 14, 28]) {
      const { n, drawn } = changes(() => spread, limit);
      expect(n).toBe(0);
      // Places are not wasted either.
      expect(drawn).toBeGreaterThanOrEqual(limit - Math.max(1, Math.ceil(limit * 0.15)));
      expect(drawn).toBeLessThanOrEqual(limit + 3);
    }
  });
  it('do not change on somebody who sways on the line', () => {
    expect(changes((p) => spread.map((d, i) => d + Math.sin(p / 3 + i) * 0.05), 14).n).toBeLessThanOrEqual(2);
  });
  it('come back when the street empties', () => {
    expect(changes((p) => (p < 300 ? spread : spread.slice(0, 8)), 14).drawn).toBe(8);
  });
});
