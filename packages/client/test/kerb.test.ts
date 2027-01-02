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
/** The same house, which its neighbours know of. */
const near = (id: number, x: number) => {
  S.at[idx(x, 40)] = id;
  return house(id, x);
};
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
  K.stands.close([]);
  K.stands.feast = null;
  S.at.fill(0);
  for (let x = 20; x < 60; x++) S.road[idx(x, 41)] = 1;
});
const trip = (i: number, m: number, f: number, t: number) =>
  ({ i, m, f, t, s: 0, d: 2, c: 0, p: [idx(30, 41), idx(50, 41)] }) as TripDTO;

describe('places de stationnement', () => {
  it('une voiture se range le long du trottoir, dans le sens de la circulation, jamais sur un carrefour', () => {
    const l = K.carPlaces(house(1, 30));
    expect(l).toHaveLength(2);
    for (const p of l) {
      expect(p.z).toBeCloseTo(41.5 - K.ACROSS.parked);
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
  it('personne ne reste garé le long d’une tranchée, ni ne revient sans raison', () => {
    house(1, 30, 3);
    const key = K.keyOf(1, 1),
      p = K.stands.seat(key, 1)!;
    K.stands.close([{ x: p.x, z: 41.665, a: p.a, half: 0.5 }]);
    expect(K.stands.seat(key, 1)).toEqual(p);
    K.stands.close([{ x: p.x, z: 41.335, a: p.a, half: 0.5 }]);
    const q = K.stands.seat(key, 1)!;
    expect(Math.abs(q.x - p.x)).toBeGreaterThan(0.6);
    K.stands.close([]);
    expect(K.stands.seat(key, 1)).toEqual(q);
  });
  it('deux voitures n’ont jamais la même place, et la troisième va au garage', () => {
    house(1, 30);
    const at = [1, 2, 3].map((i) => K.stands.seat(K.keyOf(i, 1), 1));
    expect(at[0]).not.toEqual(at[1]);
    expect(at[2]).toBeNull();
    K.stands.free(K.keyOf(1, 1));
    // Nothing comes out by itself: the place is for the next one who drives up.
    expect(K.stands.seat(K.keyOf(3, 1), 1)).toBeNull();
    expect(K.stands.seat(K.keyOf(4, 1), 1)).toEqual(at[0]);
  });
  it('chacun a sa bande dans la rue : garées, en marche, à vélo, à pied, les largeurs ne se recouvrent pas', () => {
    const { car, parked, walk } = K.ACROSS;
    // Half a saloon as it is drawn, in cells.
    const half = 0.077;
    expect(car - half).toBeGreaterThan(0.03);
    expect(parked - half).toBeGreaterThan(car + half);
    expect(walk).toBeGreaterThan(parked + half);
  });
  it('la place d’une voiture qui sort n’est à personne tant qu’elle n’est pas dehors', () => {
    house(1, 30);
    house(2, 50);
    const [a, b, c, d] = [1, 2, 3, 4].map((i) => K.keyOf(i, 1));
    S.rest.set(a, 2);
    const p = K.stands.seat(a, 1)!;
    K.stands.seat(b, 1);
    const j = J.journey(trip(1, 1, 1, 2));
    expect(K.stands.ends(j).from).toEqual(p);
    expect(K.stands.seat(c, 1)).toBeNull();
    K.stands.gone(a);
    expect(K.stands.seat(d, 1)).toEqual(p);
  });
  it('on monte un vélo sur le trottoir avant de l’appuyer au mur, sans traverser celui des autres', () => {
    for (const p of K.rackPlaces(house(1, 30, 3))) {
      const way = p.via!;
      expect(way.length).toBeGreaterThan(1);
      // From the strip of the bicycles, over the kerb, and along the pavement.
      expect(way[0][1]).toBeCloseTo(41.5 - K.ACROSS.bike);
      expect(way.at(-1)![1]).toBeCloseTo(41.5 - K.ACROSS.walk);
      expect(p.z).toBeLessThan(way.at(-1)![1]);
    }
  });
  it('devant une façade à cheval sur une impasse, on passe loin de la clôture du voisin', () => {
    // The street only starts in front of the third cell.
    for (let x = 20; x < 32; x++) S.road[idx(x, 41)] = 0;
    const l = K.rackPlaces(house(1, 30, 3));
    expect(l.length).toBeGreaterThan(3);
    // None along the two cells where there is no street, but somebody's yard.
    for (const p of l) expect(p.x).toBeGreaterThan(32);
    for (const p of l) for (const [x] of p.via!) expect(x).toBeGreaterThan(32.05);
  });
  it('aucun lampadaire devant une allée, même au fond d’une impasse', async () => {
    const { lampAt } = await import('../src/view/raising.ts');
    S.road.fill(0);
    // A dead end that stops at z = 41, and a house on its left whose drive opens down there.
    for (let z = 36; z < 42; z++) S.road[idx(40, z)] = 1;
    const b = { id: 1, x: 39, y: 41, n: 1, type: 'res', city: 0 } as BuildingDTO;
    S.buildings.set(1, b);
    S.at[idx(39, 41)] = 1;
    const was = lampAt(40, 41)!;
    K.yards.set(1, { bays: [], mouth: [-0.34, 0.2, 0.3] } as never);
    const [x, z] = lampAt(40, 41)!,
      [X, Z] = K.placed(b, -0.34, 0.6);
    expect(K.bars(40 + was[0], 41 + was[1])).toBe(true);
    expect(K.bars(40 + x, 41 + z)).toBe(false);
    expect(Math.hypot(40 + x - X, 41 + z - Z)).toBeGreaterThan(0.2);
    K.yards.clear();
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
  it('sur une machine lente, un trajet part quand même de sa place, et sa route aussi', () => {
    near(1, 30);
    house(2, 50);
    // Everything in front of the house is taken: the car sleeps further along the street.
    K.stands.close([{ x: 30.5, z: 41.5 - K.ACROSS.parked, a: Math.PI / 2, half: 0.5 }]);
    const key = K.keyOf(7, 1);
    S.rest.set(key, 1);
    near(3, 28);
    const home = K.stands.where(key, 1)!;
    expect(Math.floor(home.x)).not.toBe(30);
    const j = J.journey(trip(7, 1, 1, 2));
    // The clock ran for half a second before the first picture.
    [j.age, j.e] = [0.5, 0.55];
    S.rest.set(key, 2);
    expect(K.stands.ends(j).from).toEqual(home);
    expect(j.e).toBe(0);
    expect(j.p[0]).toBe(idx(Math.floor(home.x), 41));
    expect(j.afar).toEqual({ from: false, to: false });
  });
  it('qui est déjà loin ne revient pas chercher sa place', () => {
    near(1, 30);
    house(2, 50);
    near(3, 28);
    K.stands.close([{ x: 30.5, z: 41.5 - K.ACROSS.parked, a: Math.PI / 2, half: 0.5 }]);
    S.rest.set(K.keyOf(7, 1), 2);
    const j = J.journey(trip(7, 1, 1, 2), 0.02);
    K.stands.ends(j);
    expect(j.e).toBeGreaterThan(0.3);
    expect(j.afar!.from).toBe(true);
  });
  it('une rue fermée pour une fête se vide de ses voitures, et reprend ensuite', () => {
    near(1, 30);
    near(2, 34);
    const key = K.keyOf(1, 1),
      p = K.stands.seat(key, 1)!;
    K.stands.feast = (x) => x > 28 && x < 32;
    const q = K.stands.seat(key, 1)!;
    expect(q.x).toBeGreaterThan(32);
    K.stands.feast = null;
    expect(p.x).toBeLessThan(31);
  });
  it('aucun vélo ne se gare contre un lampadaire, ni n’en traverse un pour se garer', () => {
    house(1, 30, 3);
    const all = K.stands.every(1, 3).length,
      post = { x: 30.5, z: 41.1 };
    K.stands.reset();
    K.stands.posts = () => [post];
    const l = K.stands.every(1, 3);
    K.stands.posts = () => [];
    expect(l.length).toBeGreaterThan(all / 2);
    expect(l.length).toBeLessThan(all);
    for (const p of l) expect(Math.hypot(p.x - post.x, p.z - post.z)).toBeGreaterThan(0.09);
  });
  it('un camion ne fait pas demi-tour entre deux voitures : il fait le tour du pâté de maisons', () => {
    for (let x = 34; x <= 40; x++) S.road[idx(x, 45)] = 1;
    for (let y = 41; y <= 45; y++) S.road[idx(34, y)] = S.road[idx(40, y)] = 1;
    const p = [idx(38, 41), idx(24, 41)],
      q = K.roundBlock(p, Math.PI / 2);
    expect(q[0]).toBe(p[0]);
    expect(q[1]).toBe(idx(39, 41));
    expect(q).toContain(idx(40, 45));
    expect(q.at(-1)).toBe(p[1]);
    // Every cell once, each next to the one before.
    expect(new Set(q).size).toBe(q.length);
    q.slice(1).forEach((n, k) => {
      expect([1, 160]).toContain(Math.abs(n - q[k]));
    });
    // Facing the right way, or in a dead end, nothing changes.
    expect(K.roundBlock(p, -Math.PI / 2)).toBe(p);
    expect(K.roundBlock([idx(50, 41), idx(45, 41)], Math.PI / 2)).toEqual([idx(50, 41), idx(45, 41)]);
  });
  it('un échafaudage monte : le vélo qui gêne change de place, les autres ne bougent pas', () => {
    house(1, 30, 2);
    const keys = [3, 5, 7].map((i) => J.keyOf(i, 3)),
      seats = () => keys.map((k) => K.stands.where(k, 1));
    for (const k of keys) S.rest.set(k, 1);
    const was = seats();
    expect(new Set(was.map((p) => p!.x)).size).toBe(3);
    const pole = was[1]!;
    K.stands.clear = (x, z) => Math.hypot(x - pole.x, z - pole.z) > 0.05;
    // Nothing is measured again until the building is drawn anew.
    expect(seats()).toEqual(was);
    K.stands.recheck([1]);
    const now = seats();
    K.stands.clear = () => true;
    expect(now[0]).toEqual(was[0]);
    expect(now[2]).toEqual(was[2]);
    expect(now[1]?.x).not.toBe(pole.x);
    expect(new Set(now.map((p) => p && `${p.x} ${p.z}`)).size).toBe(3);
  });
  it('sur un chantier, aucun tas de pierres dans l’allée des voitures', async () => {
    const { handy } = await import('../src/view/yards.ts'),
      l = [{ x: 0, z: 0, a: 0, via: [[0, 0.8]] as [number, number][] }];
    expect(handy(0.1, 0.1, l)).toBe(false);
    expect(handy(0.05, 0.5, l)).toBe(false);
    expect(handy(0.3, 0.5, l)).toBe(true);
    expect(handy(0.1, 0.1, [])).toBe(true);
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
  it('devant un parc plein, on se gare plus loin dans la rue, jamais sur la pelouse', () => {
    house(1, 30, 1, 'park');
    house(2, 31);
    house(3, 32);
    for (let x = 0; x < 160; x++) for (let y = 30; y < 50; y++) S.at[idx(x, y)] = 0;
    for (const b of S.buildings.values()) S.at[idx(b.x, b.y)] = b.id;
    const spots = Array.from({ length: 9 }, (_, i) => K.stands.seat(J.keyOf(100 + i, 1), 1));
    const got = spots.filter((s) => s !== null);
    // More than the kerb of the park alone, each with a place of its own.
    expect(got.length).toBeGreaterThan(K.carPlaces(S.buildings.get(1)!).length);
    expect(new Set(got.map((s) => `${s.x},${s.z}`)).size).toBe(got.length);
    for (const s of got) expect(s.z).toBeGreaterThan(41);
    // Asked again, everybody is still where they were.
    expect(Array.from({ length: 9 }, (_, i) => K.stands.seat(J.keyOf(100 + i, 1), 1))).toEqual(spots);
    // The last ones wait at the kerb as well.
    expect(K.gateOf(S.buildings.get(1)!).z).toBeGreaterThan(41);
  });
  it('rue pleine : on se gare dans la rue d’à côté, et la route y mène', () => {
    // A street that turns: every place is on the other side of the corner.
    S.road[idx(46, 42)] = S.road[idx(46, 43)] = S.road[idx(46, 44)] = S.road[idx(46, 45)] = 1;
    const p = [idx(40, 41), idx(44, 41)];
    expect(K.rerouted(p, idx(46, 43)).at(-1)).toBe(idx(46, 43));
    expect(K.rerouted(p, idx(46, 43)).slice(0, 5)).toEqual([40, 41, 42, 43, 44].map((x) => idx(x, 41)));
    // The place is on the way: one stops there.
    expect(K.rerouted(p, idx(42, 41))).toEqual([40, 41, 42].map((x) => idx(x, 41)));
  });
});
