import { idx } from '@mandat/shared';
import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { S } = await import('../src/state.ts');
const { breadth, Streams, total } = await import('../src/view/streams.ts');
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
});

describe('ponts sur les ruisseaux', () => {
  const flat = () => 3,
    // A brook running east along y = 40, straight enough to count what crosses it.
    brook = { k: 'stream', name: '', x: 0, y: 0, line: Array.from({ length: 41 }, (_, k) => [20 + k, 40]).flat() },
    draw = () => {
      const w = new Ways(flat, flat, () => new T.MeshBasicMaterial()),
        s = new Streams(new T.Scene());
      w.survey();
      s.build(flat, w);
      return { w, s };
    };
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
