import { CELLS, cx, cy, idx, inMap, MAP, WATER } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/sim/engine.ts';
import { course } from '../src/sim/geography.ts';
import { rills } from '../src/sim/rills.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';

const cells = (l: number[]) =>
  Array.from({ length: l.length >> 1 }, (_, k) => idx(Math.round(l[k * 2]), Math.round(l[k * 2 + 1])));
/** A stream of some length, and a cell in the middle of its course. */
function pick(w: World) {
  rills(w);
  const r = w.rills.filter((o) => !o.was).sort((a, b) => b.bed.length - a.bed.length)[0];
  return { r, p: w.places[r.n], mid: cells(r.line)[r.bed.length >> 1] };
}
/** Heaps earth around a cell. */
function heap(w: World, at: number, up: number, r = 1) {
  const was = new Map<number, number>();
  for (let b = -r; b <= r; b++)
    for (let a = -r; a <= r; a++)
      if (inMap(cx(at) + a, cy(at) + b)) {
        const i = idx(cx(at) + a, cy(at) + b);
        was.set(i, w.height[i]);
        w.height[i] += up;
      }
  w.landVersion++;
  return was;
}
describe('ruisseaux', () => {
  it('l’eau trouve son chemin sans repasser mille fois au même endroit', () => {
    // Level ground: any order of straight and slanted steps is as good, but for the last decimal.
    const flat = new Float32Array(CELLS).fill(20);
    let looked = 0;
    const path = course(
      new Float32Array(CELLS),
      flat,
      idx(80, 80),
      (i) => {
        // A few visits per cell at most. The search used to double at every step and never came back.
        if (++looked > CELLS * 6) throw new Error('la recherche tourne en rond');
        return cx(i) === 0;
      },
      () => 0,
    );
    expect(path.length).toBeGreaterThan(70);
    expect(looked).toBeLessThan(CELLS * 3);
  });
  it('une carte neuve garde ses lits tels que la nature les a creusés', () => {
    for (const kind of ['alps', 'massif', 'volcano'] as const) {
      const w = createWorld(7, 160, kind),
        was = w.places.map((p) => `${p.line}`);
      expect(w.rills.length).toBeGreaterThan(8);
      rills(w);
      expect(w.places.map((p) => `${p.line}`)).toEqual(was);
      expect(w.places.some((p) => p.pools)).toBe(false);
    }
  });
  it('la vallée descend toujours, de la source à l’embouchure', () => {
    for (const kind of ['alps', 'isles', 'volcano'] as const) {
      const w = createWorld(7, 160, kind);
      for (const r of w.rills) {
        let low = 99;
        for (const i of cells(r.line)) {
          if (w.height[i] < WATER) low = 99;
          else {
            expect(w.height[i]).toBeLessThanOrEqual(low);
            low = w.height[i];
          }
        }
      }
    }
  });
  it('des maisons partout sur les berges : aucun lit ne passe dessous ni entre deux murs qui se touchent', () => {
    const w = createWorld(7, 160, 'alps');
    let made = 0;
    for (let q = 0; q < 200; q++) {
      const l = w.rills[q % w.rills.length].line,
        k = 2 * w.rng.int(0, (l.length >> 1) - 3),
        [x, y] = [Math.round(l[k]) + w.rng.int(-2, 2), Math.round(l[k + 1]) + w.rng.int(-2, 2)];
      if (!inMap(x - 2, y - 2) || !inMap(x + 2, y + 2) || w.at[idx(x, y)] || w.height[idx(x, y)] < WATER) continue;
      w.addBuilding(1, 'park', x, y, 1);
      w.bVersion++;
      rills(w);
      made++;
    }
    expect(made).toBeGreaterThan(60);
    const under = w.places.flatMap((p) => (p.line ? cells(p.line).filter((i) => w.at[i]) : []));
    expect(under).toEqual([]);
  });
  it('un lit bouché : l’eau contourne l’obstacle et rejoint une rivière, un lac ou la mer', () => {
    for (const kind of ['alps', 'massif', 'volcano'] as const) {
      const w = createWorld(11, 160, kind),
        { r, p, mid } = pick(w),
        was = p.line;
      heap(w, mid, 9);
      rills(w);
      expect(p.line).not.toEqual(was);
      const l = cells(p.line!),
        end = l[l.length - 1];
      expect(l[0]).toBe(cells(r.line)[0]);
      expect(l).not.toContain(mid);
      // No jump on the way.
      for (let k = 2; k < p.line!.length; k += 2)
        expect(Math.hypot(p.line![k] - p.line![k - 2], p.line![k + 1] - p.line![k - 1])).toBeLessThan(2.6);
      const joins = w.places.some((o) => o !== p && o.line && cells(o.line).includes(end));
      expect(joins || w.height[end] <= WATER + 1).toBe(true);
    }
  });
  it('un barrage en travers de la vallée fait un lac, et l’eau passe par-dessus son bord', () => {
    const w = createWorld(11, 160, 'alps'),
      { p, mid } = pick(w);
    heap(w, mid, 5, 5);
    rills(w);
    for (const q of p.pools ?? []) for (const i of q.slice(1)) expect(w.height[i]).toBeLessThan(q[0]);
    const lakes = w.places.flatMap((o) => o.pools ?? []);
    expect(lakes.length).toBeGreaterThan(0);
  });
  it('un lac ne monte jamais au-dessus d’une rue : elle a ses égouts', () => {
    const w = createWorld(11, 160, 'alps'),
      { mid } = pick(w);
    heap(w, mid, 5, 5);
    rills(w);
    const [brim, ...lake] = w.places.flatMap((o) => o.pools ?? []).sort((a, b) => b.length - a.length)[0],
      // A street along the lowest ground of the lake, and another nearer to its edge.
      low = lake.reduce((a, b) => (w.height[b] < w.height[a] ? b : a)),
      high = lake.find((i) => w.height[i] === brim - 1)!;
    w.road[high] = 1;
    w.roads.version++;
    rills(w);
    const wet = () => w.places.flatMap((o) => (o.pools ?? []).flatMap(([l, ...c]) => c.map((i) => [l, i])));
    for (const [l, i] of wet()) {
      expect(w.road[i]).toBe(0);
      for (const d of [1, -1, MAP, -MAP]) if (w.road[i + d]) expect(w.height[i + d]).toBeGreaterThanOrEqual(l);
    }
    expect(wet().some(([, i]) => i === low)).toBe(brim - 1 > w.height[low]);
    w.road[low] = 1;
    w.roads.version++;
    rills(w);
    expect(wet().some(([, i]) => i === low)).toBe(false);
  });
  it('déblayé, le ruisseau retrouve son premier lit', () => {
    const w = createWorld(11, 160, 'alps'),
      { r, p, mid } = pick(w),
      was = p.line,
      dug = heap(w, mid, 9);
    rills(w);
    expect(p.line).not.toEqual(was);
    for (const [i, h] of dug) w.height[i] = h;
    w.landVersion++;
    rills(w);
    expect(p.line).toEqual(was);
    expect(r.was).toBeUndefined();
  });
  it('une route qui le traverse ne l’arrête pas, une route posée dans son lit le déplace', () => {
    const w = createWorld(11, 160, 'alps'),
      { r, p } = pick(w),
      was = p.line,
      l = [...new Set(cells(r.line))],
      m = l.length >> 1;
    w.setRoad(l[m], 1);
    rills(w);
    expect(p.line).toEqual(was);
    for (let k = -4; k <= 4; k++) w.setRoad(l[m + k], 1);
    rills(w);
    expect(p.line).not.toEqual(was);
  });
  it('la même terre donne la même eau, même après une sauvegarde', () => {
    const w = createWorld(11, 160, 'alps');
    heap(w, pick(w).mid, 4);
    step(w, { present: () => false });
    const v = deserialize(serialize(w));
    rills(v);
    expect(v.places).toEqual(w.places);
    expect(serialize(v)).toBe(serialize(w));
  });
});
