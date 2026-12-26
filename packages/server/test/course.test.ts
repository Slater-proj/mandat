import {
  CELLS,
  climb,
  course,
  cx,
  cy,
  DECK,
  idx,
  MAP,
  pointAt,
  STEEPEST,
  steepest,
  trace,
  vehicleAt,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { HEADWAY, liftTracks, refreshLines, served } from '../src/sim/transport.ts';
import type { World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

const near = (a: number, b: number) => Math.abs(cx(a) - cx(b)) + Math.abs(cy(a) - cy(b)) === 1;
/** A flat meadow owned by the first town, far from anything. */
function meadow(w: World, x0: number, y0: number, x1: number, y1: number, owner = 1) {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = idx(x, y);
      if (w.at[i]) w.removeBuilding(w.buildings.get(w.at[i])!);
      w.height[i] = 9;
      w.road[i] = w.rail[i] = w.span[i] = w.tree[i] = w.wall[i] = 0;
      w.owner[i] = owner;
    }
  w.roads.bump();
}
function station(w: World, city: number, x: number, y: number) {
  const b = w.addBuilding(city, 'station', x, y);
  b.ready = 0;
  b.on = true;
  return b;
}
const start = () => {
  const s = withPlayer(42);
  s.c.money = 1e6;
  s.w.opts.progress = false as never;
  meadow(s.w, 20, 20, 60, 50);
  return s;
};

describe('tracer une voie', () => {
  it('toutes les formes avancent case par case, sans repasser au même endroit', () => {
    for (const shape of ['corner', 'line', 'curve'] as const)
      for (const [x, y] of [
        [40, 31],
        [22, 60],
        [30, 30],
        [5, 12],
        [31, 5],
      ]) {
        const l = trace(shape, 30, 30, x, y);
        expect(l[0]).toBe(idx(30, 30));
        expect(l.at(-1)).toBe(idx(x, y));
        expect(new Set(l).size).toBe(l.length);
        for (let k = 1; k < l.length; k++) expect(near(l[k], l[k - 1])).toBe(true);
      }
  });
  it('le virage a le rayon demandé, du bon côté, et reste dans ce que le tracé permet', () => {
    const square = trace('corner', 30, 30, 50, 44),
      corner = idx(50, 30),
      off = (l: number[], c: number) => Math.min(...l.map((i) => Math.hypot(cx(i) - cx(c), cy(i) - cy(c))));
    expect(square).toContain(corner);
    expect(trace('corner', 30, 30, 50, 44, 0)).toEqual(square);
    // The wider the radius, the further from the corner: (√2 - 1) times the radius for a true arc.
    let was = 0;
    for (const r of [2, 5, 9, 14, 40]) {
      const l = trace('corner', 30, 30, 50, 44, r),
        d = off(l, corner);
      expect(d).toBeGreaterThanOrEqual(was);
      expect(Math.abs(d - Math.min(r, 14) * (Math.SQRT2 - 1))).toBeLessThan(0.9);
      expect(l).toContain(idx(31, 30));
      was = d;
    }
    // Turned over, the bend is at the opposite corner.
    expect(off(trace('corner', 30, 30, 50, 44, 0, true), idx(30, 44))).toBe(0);
    for (const turn of [false, true])
      for (const r of [0, 1, 3, 7, 20])
        for (const [x, y] of [
          [50, 44],
          [12, 41],
          [33, 9],
          [30, 41],
          [18, 30],
          [31, 31],
          [30, 30],
        ]) {
          const l = trace('corner', 30, 30, x, y, r, turn);
          expect([l[0], l.at(-1)]).toEqual([idx(30, 30), idx(x, y)]);
          expect(new Set(l).size).toBe(l.length);
          expect(l.length).toBe(Math.abs(x - 30) + Math.abs(y - 30) + 1);
          for (let k = 1; k < l.length; k++) expect(near(l[k], l[k - 1])).toBe(true);
        }
  });
  it('un tracé libre doit se tenir, sinon rien n’est posé', () => {
    const { w, c, p } = start(),
      at = { x0: 25, y0: 25, x1: 27, y1: 26 },
      good = [idx(25, 25), idx(26, 25), idx(26, 26), idx(27, 26)];
    expect(apply(w, c, { k: 'road', level: 1, ...at, pts: [good[0], good[3]] }, p).ok).toBe(false);
    expect(apply(w, c, { k: 'road', level: 1, ...at, pts: [CELLS + 5] }, p).ok).toBe(false);
    expect(apply(w, c, { k: 'road', level: 1, ...at, pts: good }, p).ok).toBe(true);
    expect(good.every((i) => w.road[i] === 1)).toBe(true);
  });
});

describe('viaducs', () => {
  const cross = () => {
    const s = start(),
      { w, c, p } = s;
    // Two parallel streets, and nothing between them but a wide track.
    apply(w, c, { k: 'road', level: 1, x0: 25, y0: 22, x1: 25, y1: 46 }, p);
    apply(w, c, { k: 'road', level: 1, x0: 45, y0: 22, x1: 45, y1: 46 }, p);
    apply(w, c, { k: 'rail', x0: 35, y0: 22, x1: 35, y1: 46 }, p);
    return s;
  };
  it('enjambe une voie, redescend à chaque bout, et les voitures le prennent', () => {
    const { w, c, p } = cross();
    expect(w.roads.drive(idx(25, 30), idx(45, 30))).toBeNull();
    expect(apply(w, c, { k: 'road', level: 2, pass: 'over', x0: 25, y0: 30, x1: 45, y1: 30 }, p).ok).toBe(true);
    expect([26, 27, 28, 29, 35, 41, 42, 43, 44].map((x) => w.span[idx(x, 30)])).toEqual([1, 2, 3, 4, 4, 4, 3, 2, 1]);
    // The track underneath is still there.
    expect(w.rail[idx(35, 30)]).toBe(2);
    const way = w.roads.drive(idx(25, 30), idx(45, 30))!;
    expect(way).toHaveLength(21);
    expect(way.slice(1, -1).every((i) => i >= CELLS)).toBe(true);
    expect(w.roads.path(idx(25, 30), idx(45, 30))!.every((i) => i < CELLS)).toBe(true);
    const comp = w.roads.components();
    expect(comp[idx(25, 30)]).toBe(comp[idx(45, 30)]);
  });
  it('une rue passe dessous sans s’y brancher, une bretelle les relie', () => {
    const { w, c, p } = cross();
    apply(w, c, { k: 'road', level: 2, pass: 'over', x0: 25, y0: 30, x1: 45, y1: 30 }, p);
    expect(apply(w, c, { k: 'road', level: 1, x0: 38, y0: 28, x1: 38, y1: 36 }, p).ok).toBe(true);
    expect(w.roads.drive(idx(38, 36), idx(45, 30))).toBeNull();
    apply(w, c, { k: 'road', level: 1, x0: 38, y0: 36, x1: 33, y1: 36 }, p);
    // From the deck down to the street: five cells, both ends included.
    expect(apply(w, c, { k: 'road', level: 2, pass: 'over', x0: 33, y0: 30, x1: 33, y1: 34 }, p).ok).toBe(true);
    expect([31, 32, 33].map((y) => w.span[idx(33, y)])).toEqual([3, 2, 1]);
    apply(w, c, { k: 'road', level: 1, x0: 33, y0: 34, x1: 33, y1: 36 }, p);
    expect(w.roads.drive(idx(38, 36), idx(45, 30))).not.toBeNull();
  });
  it('refuse une pente trop courte ou posée sur une rue, et se démolit', () => {
    const { w, c, p } = cross();
    expect(apply(w, c, { k: 'road', level: 1, pass: 'over', x0: 25, y0: 30, x1: 30, y1: 30 }, p).ok).toBe(false);
    apply(w, c, { k: 'road', level: 1, x0: 27, y0: 25, x1: 27, y1: 35 }, p);
    expect(apply(w, c, { k: 'road', level: 2, pass: 'over', x0: 25, y0: 30, x1: 45, y1: 30 }, p)).toMatchObject({
      ok: false,
    });
    expect(apply(w, c, { k: 'road', level: 2, pass: 'over', x0: 28, y0: 40, x1: 45, y1: 40 }, p).ok).toBe(true);
    expect(w.span[idx(35, 40)]).toBe(DECK);
    // Nothing gets built under it by mistake.
    expect(apply(w, c, { k: 'build', type: 'park', x: 38, y: 40 }, p).ok).toBe(false);
    expect(apply(w, c, { k: 'bulldoze', only: 'road', x0: 35, y0: 40, x1: 35, y1: 40 }, p).ok).toBe(true);
    expect([w.span[idx(35, 40)], w.rail[idx(35, 40)]]).toEqual([0, 2]);
  });
});

describe('voies ferrées', () => {
  it('une gare seule sur une boucle fait tourner un train, toujours dans le même sens', () => {
    const { w, c, p } = start();
    station(w, 0, 30, 30);
    for (const [x0, y0, x1, y1] of [
      [30, 32, 40, 40],
      [30, 32, 30, 40],
      [30, 40, 40, 40],
    ])
      apply(w, c, { k: 'rail', two: false, x0, y0, x1, y1 }, p);
    refreshLines(w);
    const l = w.lines.find((q) => q.k === 'train')!;
    expect(l).toMatchObject({ a: 0, b: 0, one: true, on: true });
    expect(l.ring).toBeGreaterThan(5);
    let was = -1,
      turns = 0;
    for (let t = 0; t < l.per! * 2; t += 0.5) {
      const v = vehicleAt(l, 0, t);
      expect(v.back).toBe(false);
      if (v.d < was - 1) turns++;
      was = v.d;
    }
    expect(turns).toBeGreaterThan(0);
  });
  it('sur voie unique, deux trains ne se croisent jamais', () => {
    const { w } = start();
    meadow(w, 20, 20, 100, 50);
    station(w, 0, 24, 30);
    station(w, 0, 60, 30);
    station(w, 0, 90, 30);
    for (let x = 24; x < 92; x++) w.setRail(idx(x, 32), 1);
    refreshLines(w);
    const l = w.lines.filter((q) => q.k === 'train' && !q.full);
    expect(l.length).toBeGreaterThan(0);
    for (let t = 0; t < l[0].per!; t++) {
      const out = l.filter((q) => {
        const v = vehicleAt(q, 0, t);
        return !v.gone && v.moving;
      });
      // Trains may follow each other, never within sight of a collision.
      const at = out.map((q) => pointAt(q.p, vehicleAt(q, 0, t).d));
      for (const [n, a] of at.entries())
        for (const b of at.slice(n + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y), `à ${t}`).toBeGreaterThan(HEADWAY);
    }
  });
  it('un train attend en gare, et ne disparaît jamais entre deux gares', () => {
    const { w } = start();
    meadow(w, 20, 20, 100, 50);
    for (const x of [24, 60, 90]) station(w, 0, x, 30);
    for (let x = 24; x < 92; x++) w.setRail(idx(x, 32), 2);
    refreshLines(w);
    const l = w.lines.filter((q) => q.k === 'train' && !q.full);
    expect(l.length).toBeGreaterThan(1);
    for (const q of l) {
      let was = vehicleAt(q, 0, -1);
      for (let t = 0; t < q.per! * 2; t++) {
        const v = vehicleAt(q, 0, t);
        expect(v.gone, `${q.id} à ${t}`).toBe(false);
        expect(Math.abs(v.d - was.d), `${q.id} à ${t}`).toBeLessThan(4);
        was = v;
      }
    }
  });
  it('dit où mène la voie, et retire celles qui ne mènent à rien', () => {
    const { w, c, p } = start(),
      msg = (y: number) => apply(w, c, { k: 'rail', x0: 30, y0: y, x1: 40, y1: y }, p);
    expect(JSON.stringify(msg(45))).toMatch(/aucune gare/);
    station(w, 0, 41, 25);
    expect(served(w, idx(30, 45))).toMatch(/aucune gare/);
    msg(26);
    expect(served(w, idx(30, 26))).toMatch(/une gare/);
    // Wild land: a siding that nobody uses is lifted, what serves the station up to the border stays.
    meadow(w, 20, 20, 60, 50, 0);
    for (let x = 0; x < 41; x++) w.setRail(idx(x, 26), 2);
    for (let y = 27; y < 34; y++) w.setRail(idx(35, y), 2);
    for (let x = 30; x < 41; x++) w.setRail(idx(x, 45), 2);
    station(w, 0, 41, 25);
    for (let x = 0; x < 20; x++) w.owner[idx(x, 26)] = 0;
    liftTracks(w);
    expect(w.rail[idx(35, 45)]).toBe(0);
    expect(w.rail[idx(35, 30)]).toBe(0);
    expect(w.rail[idx(0, 26)]).toBe(2);
    expect(w.rail[idx(40, 26)]).toBe(2);
    expect(MAP).toBe(160);
  });
  it('un tracé en lacets monte moins raide que la ligne droite, et contourne les obstacles', () => {
    const h = new Float32Array(MAP * MAP);
    for (let i = 0; i < h.length; i++) h[i] = Math.max(0, Math.min(14, cx(i) - 20));
    const wall = (i: number) => cx(i) === 26 && cy(i) > 24 && cy(i) < 60,
      l = climb(h, wall, 18, 30, 36, 30),
      none = () => false;
    expect([l[0], l[l.length - 1]]).toEqual([idx(18, 30), idx(36, 30)]);
    expect(l.some(wall)).toBe(false);
    expect(course({ x0: 18, y0: 30, x1: 36, y1: 30, pts: l })).toEqual(l);
    expect(steepest(l, h, none)).toBeLessThan(steepest(trace('line', 18, 30, 36, 30), h, none) * 0.7);
  });
  it('monte une montagne en lacets, sans pente folle ni lacets qui se touchent', () => {
    // An even slope of one step per cell: straight up, a third of it would be climbing.
    const h = new Float32Array(MAP * MAP);
    for (let i = 0; i < h.length; i++) h[i] = Math.max(5, Math.min(25, cx(i) - 40));
    const none = () => false,
      l = climb(h, none, 44, 60, 66, 60),
      at = new Map(l.map((i, k) => [i, k]));
    expect(steepest(trace('line', 44, 60, 66, 60), h, none)).toBeGreaterThan(STEEPEST);
    expect(steepest(l, h, none)).toBeLessThan(22);
    for (const [i, k] of at)
      for (const d of [1, -1, MAP, -MAP]) {
        const q = at.get(i + d);
        if (q !== undefined) expect(Math.abs(q - k)).toBe(1);
      }
    expect(course({ x0: 44, y0: 60, x1: 66, y1: 60, pts: l })).toEqual(l);
  });
  it('refuse une rue droite dans la pente, accepte les lacets et le tunnel', () => {
    const { w, c, p } = start();
    for (let y = 20; y <= 50; y++)
      for (let x = 20; x <= 60; x++) w.height[idx(x, y)] = Math.max(9, Math.min(28, x - 22));
    const road = { k: 'road', level: 1, x0: 24, y0: 34, x1: 56, y1: 34 } as const,
      r = apply(w, c, road, p);
    expect(r.ok).toBe(false);
    expect(r.msg).toMatch(/Trop raide/);
    const pts = climb(w.height, (i) => cy(i) < 21 || cy(i) > 49 || cx(i) < 21 || cx(i) > 59, 24, 34, 56, 34);
    expect(apply(w, c, { ...road, pts }, p)).toMatchObject({ ok: true });
  });
});
