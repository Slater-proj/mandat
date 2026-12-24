// Whoever parks on a plot must be able to get out of it: gates, lanes and bays of all the models.
import { type BType, BUILDINGS } from '@mandat/shared';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Yard } from '../src/view/models.ts';

let model: typeof import('../src/view/models.ts').model;
let lots: typeof import('../src/view/lots.ts');
beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
  ({ model } = await import('../src/view/models.ts'));
  lots = await import('../src/view/lots.ts');
});
const yardOf = (type: string, lv: number, v: number, n: number): Yard => model(type, lv, v, n).userData.yard;

describe('ways out of the yards', () => {
  it('opens every marked bay on the street', () => {
    const shut: string[] = [];
    for (const [type, d] of Object.entries(BUILDINGS)) {
      const y = yardOf(type, 1, 0, d.size);
      if (y.bays.length && !y.mouth) shut.push(type);
      if (y.mouth) expect(Math.abs(y.mouth[0]) + y.mouth[1] / 2, type).toBeLessThanOrEqual(d.size / 2);
    }
    expect(shut).toEqual([]);
  });
  it('does the same on every size and drawing of a large plot', () => {
    for (const type of ['res', 'com', 'ind'])
      for (const n of [2, 3, 4, 6])
        for (let v = 0; v < 6; v++) {
          const y = yardOf(type, type === 'res' ? 2 : 1, v, n),
            at = `${type} ${n} ${v}`;
          expect(y.mouth, at).not.toBeNull();
          const [x, w, to] = y.mouth!;
          for (const [X, Z] of y.bays) {
            expect(Math.max(Math.abs(X), Math.abs(Z)), at).toBeLessThan(n / 2);
            // Nobody parks in the way in.
            expect(Z < to || Math.abs(X - x) > w / 2, at).toBe(true);
          }
        }
  });
  it('gives services with vehicles a way out', () => {
    const l: BType[] = ['fire', 'police', 'clinic', 'hospital', 'bus', 'depot', 'carpark', 'garage', 'barracks'];
    for (const t of l) expect(yardOf(t, 1, 0, BUILDINGS[t].size).mouth, t).not.toBeNull();
  });
  it('leads to each bay of a car park without driving over another', () => {
    for (const b of lots.BAYS.carpark) {
      const way = lots.wayIn('carpark', b);
      for (let i = 1; i < way.length; i++)
        for (let u = 0; u <= 1; u += 0.05) {
          const x = way[i - 1][0] + (way[i][0] - way[i - 1][0]) * u,
            z = way[i - 1][1] + (way[i][1] - way[i - 1][1]) * u,
            hit = lots.BAYS.carpark.filter((o) => Math.abs(o.x - x) < 0.1 && Math.abs(o.z - z) < 0.2);
          expect(hit, `${b.x} ${b.z}`).toEqual([]);
        }
    }
  });
});
