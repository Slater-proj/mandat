import { idx } from '@mandat/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { S } = await import('../src/state.ts');
const { breadth, piped, Streams, total } = await import('../src/view/streams.ts');
const { Ways } = await import('../src/view/ways.ts');

const run = (n: number) => Array.from({ length: n }, (_, i) => new T.Vector3(i * 0.12, 0, 0));
describe('ruisseaux', () => {
  it('un filet d’eau à la source, un lit plus large après chaque affluent', () => {
    const alone = total({ pts: run(100), fed: new Map() }),
      joined = total({ pts: run(100), fed: new Map([[40, 3]]) });
    expect(joined).toBeCloseTo(alone + 3);
    expect(breadth(1)).toBeLessThan(0.09);
    expect(breadth(joined)).toBeGreaterThan(breadth(alone) * 1.3);
    // Never wider than the cell its bed was dug in.
    expect(breadth(99)).toBeLessThanOrEqual(0.5);
  });
  it('sous un terrain remblayé il passe dans une conduite, sans creuser de gorge ni ressortir pour un pas', () => {
    const deep = [0.1, 0.2, 0.5, 0.9, 0.2, 0.2, 0.6, 0.1, 0.1, 0.1, 0.1, 0.5];
    expect(piped(deep, 0.5).map(Number).join('')).toBe('001111100001');
  });
});

describe('ruisseaux entre les murs', () => {
  it('le dessin contourne les maisons comme le lit, et l’eau ne remonte jamais', () => {
    const places = S.places,
      line = [20, 40, 21, 40, 22, 40, 23, 41, 24, 41, 25, 41, 26, 40, 27, 40, 28, 40, 29, 41, 30, 42, 31, 42, 32, 42];
    S.road.fill(0);
    S.at.fill(0);
    S.h.fill(9);
    for (const [x, y] of [
      [23, 40],
      [24, 40],
      [25, 40],
      [24, 42],
      [27, 41],
      [28, 41],
      [29, 42],
      [30, 41],
    ])
      S.at[idx(x, y)] = 7;
    S.places = [{ k: 'stream', name: '', x: 20, y: 40, line } as never];
    // Ground with bumps right across the bed.
    const bumpy = (x: number) => 3 - x * 0.03 + Math.sin(x * 2.3) * 0.12,
      w = new Ways(bumpy, bumpy, () => new T.MeshBasicMaterial()),
      s = new Streams(new T.Scene(), new T.MeshBasicMaterial());
    w.survey();
    s.build(bumpy, w);
    const { far, walls, climbs } = s.audit();
    expect(far).toBeGreaterThan(10);
    expect(walls).toEqual([]);
    expect(climbs).toEqual([]);
    S.at.fill(0);
    S.places = places;
  });
});
describe('ponts sur les ruisseaux', () => {
  const flat = () => 3,
    // A brook running east along y = 40, straight enough to count what crosses it.
    brook = { k: 'stream', name: '', x: 0, y: 0, line: Array.from({ length: 41 }, (_, k) => [20 + k, 40]).flat() },
    draw = () => {
      const w = new Ways(flat, flat, () => new T.MeshBasicMaterial()),
        s = new Streams(new T.Scene(), new T.MeshBasicMaterial());
      w.survey();
      s.build(flat, w);
      return { w, s };
    };
  it('se creusent par tranches : les anciens restent, et deux chantiers à la fois ne se mélangent pas', () => {
    const places = S.places;
    S.road.fill(0);
    S.h.fill(9);
    S.at.fill(0);
    S.places = [brook as never];
    for (let y = 34; y <= 47; y++) S.road[idx(30, y)] = 1;
    const { w, s } = draw(),
      wet = (y: number) => [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].some((q) => s.wet(25.5, y + q)),
      here = () => [s.bridges, wet(40.5), wet(20.5)],
      was = here();
    expect(was).toEqual([2, true, false]);
    const a = s.dig(flat, w),
      b = s.dig(flat, w);
    let n = 0;
    for (let k = 0; k < 6; k++) {
      a.next();
      b.next();
      n++;
      expect(here()).toEqual(was);
    }
    while (!a.next().done) n++;
    expect(here()).toEqual(was);
    while (!b.next().done);
    expect(here()).toEqual(was);
    expect(n).toBeGreaterThan(6);
    S.road.fill(0);
    S.places = places;
  });
  it('chaque rue qui traverse a ses deux parapets ; sans rue, pas de pont', () => {
    const places = S.places;
    S.road.fill(0);
    S.h.fill(9);
    S.at.fill(0);
    S.places = [brook as never];
    expect(draw().s.bridges).toBe(0);
    for (let y = 34; y <= 47; y++) S.road[idx(30, y)] = S.road[idx(45, y)] = 1;
    const { w, s } = draw();
    expect(s.bridges).toBe(4);
    // Water goes on under the tarmac, and what stands on the street is known to stand on it.
    expect([39.6, 39.9, 40.2, 40.5, 40.8, 41.1, 41.4].some((z) => s.wet(30.5, z))).toBe(true);
    expect(w.over(30.5, 40.5)?.out).toBeLessThan(0);
    expect(w.over(37.5, 40.5)).toBeNull();
    S.road.fill(0);
    S.places = places;
  });
});
