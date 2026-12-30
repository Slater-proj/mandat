import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { force, hop, REACH, Shock, topple } from '../src/view/shock.js';

describe('front of an explosion', () => {
  it('weakens with distance and stops at its reach', () => {
    expect(force(0.5, 1)).toBe(1);
    expect(force(1.5, 1)).toBeLessThan(1);
    expect(force(2, 1)).toBeLessThan(force(1.5, 1));
    expect(force(REACH, 1)).toBe(0);
  });
  it('throws a car up about a metre, which lands and settles', () => {
    const l = Array.from({ length: 300 }, (_, i) => hop(i / 60, 1));
    const top = Math.max(...l.map((h) => h.up)) * 14;
    expect(top).toBeGreaterThan(0.6);
    expect(top).toBeLessThan(1.5);
    expect(Math.min(...l.map((h) => h.up))).toBeGreaterThanOrEqual(0);
    expect(Math.abs(l[299].roll) + Math.abs(l[299].pitch) + l[299].up).toBeLessThan(0.001);
  });
  it('lays a pole down faster and faster, and leaves it there', () => {
    const f = { a: 0.03, w: 0.6 };
    let was = 0;
    for (let i = 0; i < 40; i++) topple(f, 0.6, 1 / 60);
    was = f.w;
    for (let i = 0; i < 15; i++) topple(f, 0.6, 1 / 60);
    expect(f.w).toBeGreaterThan(was);
    for (let i = 0; i < 400; i++) topple(f, 0.6, 1 / 60);
    expect(f.a).toBeCloseTo(1.52, 5);
    expect(f.w).toBe(0);
  });
});
describe('street around an explosion', () => {
  const setup = () => {
    const inst = () => new T.InstancedMesh(new T.BoxGeometry(0.02, 0.6, 0.02).translate(0, 0.3, 0), undefined, 3),
      [posts, pools] = [inst(), inst()],
      stand = () => {
        [10.5, 11, 30].forEach((x, i) => {
          for (const m of [posts, pools]) m.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 1, 10));
        });
      },
      bare = new Map<number, number>(),
      fallen: number[][] = [],
      s = new Shock(new T.Scene(), posts, pools, bare, 100, (...a) => fallen.push(a), stand);
    stand();
    return { posts, bare, fallen, s, up: (i: number) => posts.instanceMatrix.array[i * 16 + 5] };
  };
  it('lays the near posts down, spares the far one, and the town puts them up again', () => {
    const { s, up } = setup();
    s.update(100);
    s.blast(10, 10, 1.5, 100);
    expect([up(0), up(1), up(2)]).toEqual([0, 0, 1]);
    for (let t = 100; t < 175; t += 0.05) s.update(t);
    expect([up(0), up(1), up(2)]).toEqual([1, 1, 1]);
  });
  it('fells the trees of the town away from it, whichever message comes first', () => {
    for (const first of [true, false]) {
      const { s, bare, fallen } = setup();
      s.update(100);
      if (first) bare.set(10 * 100 + 12, 100);
      s.update(100.05);
      s.blast(10.5, 10.5, 2, 100.1);
      if (!first) bare.set(10 * 100 + 12, 100.2);
      s.update(100.3);
      s.update(100.4);
      expect(fallen).toHaveLength(1);
      // East of it: the crown points east.
      expect(fallen[0][2]).toBeCloseTo(Math.PI / 2, 5);
    }
  });
  it('leaves trees that a builder removed alone', () => {
    const { s, bare, fallen } = setup();
    bare.set(50 * 100 + 50, 100);
    s.update(100.1);
    s.blast(10, 10, 2, 100.2);
    s.update(100.3);
    expect(fallen).toHaveLength(0);
  });
});
