import type { Wear } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { FLEET, hueOf, vehicle, vehicleOf } from '../src/view/fleet.ts';
import { CARS } from '../src/view/gaits.ts';
import { footOf } from '../src/view/hulls.ts';
import { moto as afoot } from '../src/view/twowheels.ts';

describe('véhicules', () => {
  it('chaque modèle tient dans sa voie, roues au sol, et reste léger', () => {
    for (const [k, close] of FLEET.flatMap((k) => [[k, false] as const, [k, true] as const])) {
      const g = vehicle(k, close),
        p = g.attributes.position;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      expect(min.y, k).toBeGreaterThan(-0.001);
      expect(min.y, k).toBeLessThan(0.004);
      expect(max.x - min.x, k).toBeLessThan(0.19);
      expect(max.z - min.z, k).toBeLessThan(0.475);
      // A car carrier has its load of cars.
      expect(p.count / 3, k).toBeLessThan((close ? 9800 : 2200) + (k === 'carrier' ? 5200 : 0));
      // Every face looks outwards: together they enclose a positive volume.
      let inside = 0;
      const a = p.array;
      for (let i = 0; i < p.count * 3; i += 9)
        inside +=
          a[i] * (a[i + 4] * a[i + 8] - a[i + 5] * a[i + 7]) -
          a[i + 1] * (a[i + 3] * a[i + 8] - a[i + 5] * a[i + 6]) +
          a[i + 2] * (a[i + 3] * a[i + 7] - a[i + 4] * a[i + 6]);
      expect(inside / 6, k).toBeGreaterThan(0.0012);
      for (let i = 0; i < p.count * 3; i++) expect(Number.isFinite(p.array[i])).toBe(true);
    }
  });
  it('entre deux camions garés à la suite, on passe avec une moto à la main', () => {
    const moto = footOf(afoot(true))[0];
    for (const k of FLEET) {
      const [f] = footOf(vehicle(k)),
        // A parking place is half a cell long, and vehicles are drawn a little larger than life.
        [front, back] = [0.25 - (f.z + f.long) * CARS, 0.25 - (f.long - f.z) * CARS];
      expect(Math.min(front, back), k).toBeGreaterThan(moto.wide + 0.006);
    }
  });
  it('chacun conduit ce qui lui ressemble', () => {
    const share = (kinds: string[], who: Partial<Wear>) => {
      let n = 0;
      for (let i = 0; i < 1000; i++)
        if (kinds.includes(vehicleOf(i / 1000, { woman: false, age: 2, garb: 'plain', means: 1, ...who }))) n++;
      return n / 10;
    };
    expect(share(['grand', 'sport'], { means: 0 })).toBe(0);
    expect(share(['grand', 'sport'], { means: 2 })).toBeGreaterThan(20);
    // A family fills its car.
    const roomy = ['mpv', 'estate', 'suv', 'camper'];
    expect(share(roomy, { brood: true })).toBeGreaterThan(65);
    expect(share(roomy, { brood: true })).toBeGreaterThan(share(roomy, {}) * 1.7);
    expect(share(['sport'], { brood: true, means: 2 })).toBe(0);
    expect(share(['pickup'], { garb: 'farmer' })).toBeGreaterThan(30);
    expect(share(['crafts'], { garb: 'worker' })).toBeCloseTo(16, 0);
    expect(share(['parcel'], { garb: 'apron' })).toBeCloseTo(18, 0);
    expect(share(['crafts', 'parcel'], { garb: 'suit' })).toBe(0);
    expect(hueOf('crafts', 0.5, { woman: false, age: 2, garb: 'worker', means: 1 })).toMatch(/^#/);
  });
  it('le parc est varié, et chacun garde le même véhicule', () => {
    const n = new Map<string, number>();
    for (let i = 0; i < 1000; i++) n.set(vehicleOf(i / 1000), (n.get(vehicleOf(i / 1000)) ?? 0) + 1);
    // Lorries belong to companies and patrol cars to the town: no citizen owns one.
    expect([...n.keys()].sort()).toEqual(
      FLEET.filter(
        (k) =>
          ![
            'lorry',
            'tipper',
            'tanker',
            'logger',
            'carrier',
            'mixer',
            'flatbed',
            'police',
            'crafts',
            'parcel',
          ].includes(k),
      ).sort(),
    );
    for (const [k, v] of n) expect(v, k).toBeLessThan(200);
  });
});
