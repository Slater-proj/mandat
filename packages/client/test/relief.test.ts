import type { BuildingDTO } from '@mandat/shared';
import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { construct, LOOK, Raw } from '../src/view/build.ts';
import { Kit } from '../src/view/models.ts';
import { ablaze, burning, clutter, type Face, facesOf, kindOf, spotOf } from '../src/view/openings.ts';
import { kneel, march } from '../src/view/poses.ts';
import { orderOf } from '../src/view/ranks.ts';
import { carve } from '../src/view/relief.ts';
import { container } from '../src/view/sheds.ts';
import { annex } from '../src/view/upgrades.ts';

const face = (o: Partial<Face> = {}): Face => ({
  a: 0,
  off: 0.4,
  s0: -0.4,
  s1: 0.4,
  y0: 0,
  y1: 0.6,
  w: 0.2,
  h: 0.2,
  u0: -0.4,
  v0: 0,
  bay: 0,
  floor: 0,
  way: 1,
  house: 5,
  kind: 1,
  tint: [0.7, 0.65, 0.55],
  ...o,
});
const house = (lv: number, s: number, g: number) =>
  ({
    id: g,
    type: 'res',
    lv,
    s,
    g,
    x: 0,
    y: 0,
    f: [2, 5, 14][lv - 1],
    e: 2030,
    q: 2,
    hp: 100,
    st: 0,
    on: 1,
    w: 0,
    age: 0,
    v: 0,
    ext: g % 3,
    gen: g % 9,
    look: 0,
    till: 0,
    long: 0,
  }) as unknown as BuildingDTO;
/** A wall of four bays and three floors, seen from outside. */
function wall(turn = 0) {
  const g = new T.PlaneGeometry(0.8, 0.6).toNonIndexed(),
    uv = g.getAttribute('uv'),
    win: number[] = [];
  for (let i = 0; i < uv.count; i++) win.push(uv.getX(i) * 4, uv.getY(i) * 3, 1.3);
  g.setAttribute('win', new T.Float32BufferAttribute(win, 3));
  g.translate(0, 0.3, 0.4);
  g.rotateY(turn);
  return { geo: g, from: 0, to: 2, at: null };
}

describe('relief of the walls', () => {
  it('reads each painted wall once, whatever way it looks', () => {
    for (const a of [0, Math.PI / 2, -Math.PI / 2]) {
      const l = facesOf(wall(a));
      expect(l).toHaveLength(1);
      expect(l[0].a).toBeCloseTo(a);
      expect(l[0].off).toBeCloseTo(0.4);
      expect(l[0].s1 - l[0].s0).toBeCloseTo(0.8);
      expect([l[0].w, l[0].h, l[0].kind]).toEqual([expect.closeTo(0.2), expect.closeTo(0.2), 1]);
    }
  });
  it('tells the kind of a wall without power, or of flats let as offices', () => {
    expect([1.4, 11.4, 6.2, 16.2, 3.9].map(kindOf)).toEqual([1, 1, 2, 2, 3]);
  });
  it('stands out from the wall, never far, and always faces outwards', () => {
    for (const a of [0, Math.PI / 2, Math.PI]) {
      const j = carve([face({ a })], 7),
        [sx, sz] = [Math.sin(a), Math.cos(a)];
      expect(j.pos.length).toBeGreaterThan(900);
      expect(j.nor.length).toBe(j.pos.length);
      expect(j.col.length).toBe(j.pos.length);
      const v = [0, 1, 2].map(() => new T.Vector3()),
        n = new T.Vector3();
      for (let i = 0; i < j.pos.length; i += 9) {
        for (const [k, q] of v.entries()) q.fromArray(j.pos, i + k * 3);
        for (const q of v) {
          const d = q.x * sx + q.z * sz - 0.4;
          expect(d).toBeGreaterThan(-1e-6);
          expect(d).toBeLessThan(0.08);
        }
        // The winding agrees with the normal: no face is seen from behind.
        n.crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0]));
        expect(n.dot(new T.Vector3().fromArray(j.nor, i))).toBeGreaterThan(0);
      }
    }
  });
  it('leaves alone the windows that already have a balcony', () => {
    const all = new Set([0, 1, 2, 3].flatMap((b) => [0, 1, 2].map((k) => spotOf(0, b, k))));
    let most = 0;
    for (let house = 0; house < 40; house++)
      most = Math.max(most, carve([face({ house })], 1).pos.length - carve([face({ house })], 1, all).pos.length);
    expect(most).toBeGreaterThan(500);
    // A slab in front of the second bay, first floor.
    const { geo } = wall(),
      slab = new T.BoxGeometry(0.16, 0.02, 0.08).toNonIndexed().translate(-0.1, 0.23, 0.45),
      g = new T.BufferGeometry(),
      cat = (n: string, extra: ArrayLike<number>) =>
        g.setAttribute(n, new T.Float32BufferAttribute([...geo.getAttribute(n).array, ...Array.from(extra)], 3));
    cat('position', slab.getAttribute('position').array);
    cat('win', new Float32Array(slab.getAttribute('position').count * 3));
    const q = { geo: g, from: 0, to: g.getAttribute('position').count / 3, at: null };
    expect([...clutter(q, facesOf(q))]).toEqual([spotOf(0, 1, 1)]);
  });
  it('keeps a tower affordable', () => {
    const tower = [0, 1, 2, 3].map((k) => face({ a: (k * Math.PI) / 2, s0: -1, s1: 1, u0: -1, y1: 6, off: 1 }));
    expect(carve(tower, 3).pos.length / 9).toBeLessThan(50_000);
  });
  it('finds walls on the houses of the game, and carves them', () => {
    let carved = 0;
    for (let i = 0; i < 24; i++) {
      const k = new Raw().at(0, 0, 0, 0, 7 + i * 7919);
      construct(k, house(1 + (i % 3), i % LOOK.length, i), { left: false, right: false, corner: 0, green: 1 });
      const geo = new T.BufferGeometry()
        .setAttribute('position', new T.Float32BufferAttribute(k.p, 3))
        .setAttribute('win', new T.Float32BufferAttribute(k.w, 3))
        .setAttribute('color', new T.Float32BufferAttribute(k.c, 3));
      const l = facesOf({ geo, from: 0, to: k.p.length / 9, at: null });
      if (!l.length) continue;
      carved++;
      const j = carve(l, i);
      expect(j.pos.every(Number.isFinite)).toBe(true);
      expect(j.pos.length / 9).toBeLessThan(60_000);
    }
    expect(carved).toBeGreaterThan(18);
  });
});
describe('attitudes of a soldier', () => {
  it('follows the pose and the pace', () => {
    expect(orderOf(march(0, 0, 0), 0, true)).toBe('ready');
    expect(orderOf(march(0, 1, 0), 100, true)).toBe('walk');
    expect(orderOf(march(0, 1, 0, 1), 100, true, true)).toBe('limp');
    expect(orderOf(march(0, 1, 0), 300, true)).toBe('run');
    expect(orderOf(march(0, 0, 1), 0, true)).toBe('aim');
    expect(orderOf(kneel(1, 0), 0, true)).toBe('kneel');
  });
});

describe('a blaze', () => {
  it('comes out of the windows, from one to the next', () => {
    const l = [face(), face({ a: Math.PI / 2, kind: 0 })],
      few = burning(l, 3, 0.4),
      more = burning(l, 9, 0.4);
    expect(few).toHaveLength(3);
    expect(more.slice(0, 3)).toEqual(few);
    for (const [x, y, z] of more) {
      expect(Math.abs(x)).toBeLessThan(0.4);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(0.6);
      // In front of the wall, never inside.
      expect(z).toBeGreaterThan(0.4);
    }
    expect(burning([], 5, 0.1)).toEqual([]);
  });
  it('stands against the walls and on the roof of any building', () => {
    // A block of 0.6 by 0.4, half a cell high, on ground at 1.
    const top = (x: number, z: number) => (Math.abs(x - 5) < 0.3 && Math.abs(z - 7) < 0.2 ? 1.5 : 1),
      seed = (i: number) => (i * 0.618) % 1,
      { walls, roof } = ablaze(top, 5, 7, 1, 1, 8, 4, seed);
    expect(walls).toHaveLength(8);
    for (const [x, y, z] of walls) {
      expect(top(x, z)).toBe(1);
      expect(Math.abs(x - 5)).toBeLessThan(0.36);
      expect(Math.abs(z - 7)).toBeLessThan(0.26);
      expect(y).toBeGreaterThan(1.05);
      expect(y).toBeLessThan(1.5);
    }
    expect(roof.length).toBeGreaterThan(1);
    for (const [x, y, z] of roof) expect([top(x, z), y]).toEqual([1.5, 1.48]);
  });
});
describe('containers', () => {
  it('carry neither panels nor another floor', () => {
    const k = new Kit(3);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++)
        for (let y = 0; y < 3; y++) container(k, -0.5 + i * 0.4, y * 0.14, -0.3 + j * 0.16, '#b8503c');
    const before = k.p.length;
    annex(k, 0, 6, 2);
    expect(k.p.length).toBe(before);
    // The same place under a roof would have them.
    const shed = new Kit(3);
    shed.box(0, 0, 0, 1.4, 0.45, 0.9, '#8d979c');
    const bare = shed.p.length;
    annex(shed, 0, 6, 2);
    expect(shed.p.length).toBeGreaterThan(bare);
  });
});
