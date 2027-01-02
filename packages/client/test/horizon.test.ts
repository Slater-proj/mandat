import { HORIZON, idx, MAP, roundTrip, type TripDTO, vehicleAt } from '@mandat/shared';
import { expect, test } from 'vitest';
import { APPROACH, advance, depart, type Journey } from '../src/view/journeys.ts';

test('un train sort de la région à pleine vitesse, et on le voit encore au loin', () => {
  const l = { k: 'train' as const, len: 60, b: -1, rest: 1 as const, per: 200 };
  let last = -1,
    far = 0,
    slowest = 9,
    hidden = 0;
  for (let t = 0; t < roundTrip(l); t += 0.25) {
    const v = vehicleAt(l, 0, t),
      d = v.d + (v.past ?? 0);
    if (v.gone && v.past === undefined) {
      hidden++;
      last = -1;
      continue;
    }
    // Nobody jumps, on the map or beyond it.
    if (last >= 0) expect(Math.abs(d - last), `${t}`).toBeLessThan(2);
    if (last >= 0 && d > 50) slowest = Math.min(slowest, Math.abs(d - last) / 0.25);
    far = Math.max(far, d);
    last = d;
  }
  expect(far).toBeGreaterThan(l.len + HORIZON - 2);
  expect(slowest).toBeGreaterThan(1.5);
  expect(hidden).toBeGreaterThan(0);
});
test('qui arrive d’ailleurs est vu sur la route avant d’entrer, l’un derrière l’autre', () => {
  const all = new Map<number, Journey>(),
    trip = (i: number): TripDTO => ({ i, m: 1, p: [idx(0, 40), idx(20, 40)], s: 0, d: 6, c: 0 });
  for (const i of [1, 2, 3]) depart(all, trip(i));
  const ages = [...all.values()].map((j) => j.age);
  expect(ages[0]).toBeLessThanOrEqual(-APPROACH + 0.1);
  expect(ages[0] - ages[1]).toBeGreaterThan(0.4);
  expect(ages[1] - ages[2]).toBeGreaterThan(0.4);
  advance(all, APPROACH + 0.2);
  expect(all.get(1)!.e).toBeGreaterThan(0);
  expect(all.get(1)!.p[0] % MAP).toBe(0);
});
