import { type BuildingDTO, idx, type TripDTO } from '@mandat/shared';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Steps } from '../src/view/steps.ts';

type K = typeof import('../src/view/kerb.ts');
let K: K, S: typeof import('../src/state.ts')['S'], J: typeof import('../src/view/journeys.ts');
beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  K = await import('../src/view/kerb.ts');
  J = await import('../src/view/journeys.ts');
  ({ S } = await import('../src/state.ts'));
});
/** A street along y = 41, and houses above it. */
const house = (id: number, x: number, n = 1, type = 'res') => {
  const b = { id, x, y: 41 - n, n, type, city: 0 } as BuildingDTO;
  S.buildings.set(id, b);
  return b;
};
beforeEach(() => {
  S.road.fill(0);
  S.buildings.clear();
  S.rest.clear();
  S.trips.clear();
  K.stands.reset();
  for (let x = 20; x < 60; x++) S.road[idx(x, 41)] = 1;
});
const trip = (i: number, m: number, f: number, t: number) =>
  ({ i, m, f, t, s: 0, d: 2, c: 0, p: [idx(30, 41), idx(50, 41)] }) as TripDTO;

describe('places de stationnement', () => {
  it('une voiture se range le long du trottoir, dans le sens de la circulation, jamais sur un carrefour', () => {
    const l = K.carPlaces(house(1, 30));
    expect(l).toHaveLength(2);
    for (const p of l) {
      expect(p.z).toBeCloseTo(41.238);
      // House to the north: the car looks west, and has the kerb on its right.
      expect(Math.sin(p.a)).toBeCloseTo(-1);
    }
    S.road[idx(30, 42)] = 1;
    expect(K.carPlaces(house(1, 30))).toHaveLength(0);
  });
  it('les vélos laissent la porte libre', () => {
    const b = house(1, 30),
      door = K.doorOf(b);
    for (const p of K.rackPlaces(b)) expect(Math.hypot(p.x - door.x, p.z - door.z)).toBeGreaterThan(0.13);
  });
  it('deux voitures n’ont jamais la même place, et la troisième va au garage', () => {
    house(1, 30);
    const at = [1, 2, 3].map((i) => K.stands.seat(K.keyOf(i, 1), 1));
    expect(at[0]).not.toEqual(at[1]);
    expect(at[2]).toBeNull();
    K.stands.free(K.keyOf(1, 1));
    expect(K.stands.seat(K.keyOf(3, 1), 1)).toEqual(at[0]);
  });
  it('un trajet part de la place où la voiture attendait, et finit à celle où elle restera', () => {
    house(1, 30);
    house(2, 50);
    const key = K.keyOf(7, 1);
    S.rest.set(key, 1);
    const home = K.stands.where(key, 1);
    expect(home).toBeTruthy();
    const j = J.journey(trip(7, 1, 1, 2));
    S.trips.set(7, j);
    const { from, to } = K.stands.ends(j);
    expect(from).toEqual(home);
    j.e = 5;
    // On the road it stands nowhere, even when the server already counts it at the other end.
    S.rest.set(key, 2);
    expect(K.stands.where(key, 2)).toBeUndefined();
    j.rest = 1;
    expect(K.stands.where(key, 2)).toEqual(to);
    S.trips.clear();
    expect(K.stands.where(key, 2)).toEqual(to);
  });
  it('un vélo de la ville garde sa station', () => {
    house(3, 40, 2, 'hall');
    expect(K.kindOf(-97)).toBe(3);
    expect(K.ownerOf(-97)).toBe(0);
    expect(K.stands.where(-97, 3)).toBeTruthy();
  });
});
describe('à pied', () => {
  it('personne ne saute : on marche jusqu’à sa nouvelle place, puis on rentre par la porte', () => {
    const s = new Steps(),
      door = { x: 0, z: 0 };
    s.begin(0.05);
    let at = s.put(1, 1, 0, 0, 5, door);
    expect(at.x).toBeLessThan(0.05);
    for (let i = 0; i < 400; i++) {
      s.begin(0.05);
      const q = s.put(1, i < 200 ? 1 : 1.5, 0, 0, 5, door);
      expect(Math.abs(q.x - at.x)).toBeLessThan(0.05);
      at = q;
    }
    expect(at).toMatchObject({ x: 1.5, go: false });
    let seen = 0,
      last = at.x;
    for (let i = 0; i < 400; i++) {
      s.begin(0.05);
      s.end(
        () => door,
        (_, q) => {
          expect(last - q.x).toBeLessThan(0.05);
          last = q.x;
          seen++;
        },
      );
    }
    expect(seen).toBeGreaterThan(50);
    expect(last).toBeLessThan(0.05);
  });
});
