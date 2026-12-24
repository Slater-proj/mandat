import { expect, test } from 'vitest';
import { model } from '../src/view/models.ts';

/** How far a building reaches in front of its plot, the banks of its lawn aside: those go down under the pavement. */
const reach = (type: string, n: number, avenue: boolean) => {
  const p = model(type, 1, 0, n, 0, 0, avenue).attributes.position.array;
  let z = 0;
  for (let i = 2; i < p.length; i += 3) if (p[i - 1] > 0) z = Math.max(z, p[i]);
  return z - n / 2;
};
test('the way in stops at the kerb of the street, and at the nearer kerb of an avenue', () => {
  // From the garden walls to the tarmac: 0.5 less the half-width of the carriageway (see ways.ts).
  for (const [type, n] of [
    ['hall', 2],
    ['carpark', 2],
  ] as const) {
    const [street, avenue] = [reach(type, n, false), reach(type, n, true)];
    expect(street, type).toBeGreaterThan(0.2);
    expect(street, type).toBeLessThanOrEqual(0.245);
    expect(avenue, type).toBeGreaterThan(0.14);
    expect(avenue, type).toBeLessThanOrEqual(0.166);
  }
});
