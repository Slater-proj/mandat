// The places a town counts are those one sees: marked on the ground, or under a building that shows its ramp.
import { type BType, BUILDINGS, BURIED, MARKED, MARKED_ZONE } from '@mandat/shared';
import type * as T from 'three';
import { beforeAll, expect, it, vi } from 'vitest';
import { CAR, drives, lanes } from '../src/view/lanes.ts';
import type { Yard } from '../src/view/models.ts';
import { survey } from '../src/view/walls.ts';

let model: typeof import('../src/view/models.ts').model;
beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
  ({ model } = await import('../src/view/models.ts'));
});
/** Places of a yard that a car really reaches. */
const marked = (g: T.BufferGeometry, n: number) => {
  const y = g.userData.yard as Yard;
  if (!y.mouth || !y.bays.length) return 0;
  const q = survey({ geo: g, from: 0, to: g.attributes.position.count / 3, at: null }, [0.05, 0.055, 0.09, 0.1]);
  return lanes(y, q, n / 2).filter(Boolean).length;
};
it('marks as many places as the town counts', () => {
  const bad: string[] = [];
  for (const [t, d] of Object.entries(BUILDINGS)) {
    if (d.cat === 'zone' || t === 'proto') continue;
    const l = Array.from({ length: d.size > 1 ? 4 : 1 }, (_, v) => marked(model(t, 1, v, d.size), d.size)),
      few = Math.min(...l);
    if (few !== (MARKED[t as BType] ?? 0)) bad.push(`${t}: ${few}`);
  }
  for (const [t, l] of Object.entries(MARKED_ZONE))
    for (const n of [2, 3, 4, 6, 8]) {
      const m = (model(t, t === 'res' ? 2 : 1, 0, n).userData.yard as Yard).bays.length;
      if (m !== l[n]) bad.push(`${t} ${n}: ${m}`);
    }
  expect(bad.join('\n')).toBe('');
});
it('shows the ramp of every car park under a building, and lets a car reach it', () => {
  const bad: string[] = [];
  for (const t of Object.keys(BURIED) as BType[]) {
    const n = BUILDINGS[t].size;
    for (let v = 0; v < 6; v++) {
      const g = model(t, 1, v, n),
        y = g.userData.yard as Yard;
      if (!y.under) {
        bad.push(`${t} ${v}: no ramp`);
        continue;
      }
      const q = survey({ geo: g, from: 0, to: g.attributes.position.count / 3, at: null }, [0.05, 0.055, 0.09, 0.1]),
        [x, z] = y.under,
        // A car whose bonnet reaches the shelter.
        spot: [number, number, number] = [x, z + 0.18, Math.PI];
      if (!drives(q, [[x, n / 2 + 0.24]], spot, n / 2, CAR)) bad.push(`${t} ${v}: walled in`);
    }
  }
  expect(bad.join('\n')).toBe('');
});
