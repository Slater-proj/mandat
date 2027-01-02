import { BUILDINGS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { Errands } from '../src/view/errands.ts';
import { make, pave } from '../src/view/make.ts';
import { pack, unpack } from '../src/view/parcelled.ts';
import { roofs } from '../src/view/upgrades.ts';
import { type Hand, Workshop } from '../src/view/workshop.ts';

/** A hand that answers when told to. */
function hand(log: string[], fail = false) {
  const jobs: string[] = [],
    w: Hand = {
      onmessage: null,
      onerror: null,
      postMessage: (k) => void jobs.push(k),
      terminate: () => void log.push('end'),
    };
  return {
    w,
    jobs,
    work() {
      const k = jobs.shift()!;
      log.push(k);
      const [o] = pack(make(k));
      w.onmessage!({ data: fail ? { k, e: 'no' } : { k, o: structuredClone(o) } } as MessageEvent);
    },
  };
}
describe('drawings made on the other cores', () => {
  const keys = [
    'police:1:0:1:0:0:0',
    'fire:1:0:1:0:0:0',
    'wind:1:0:1:0:0:0',
    'water:1:0:1:0:0:0',
    'clinic:1:0:1:0:0:0',
  ];
  it('shares the work, and gives every drawing once', () => {
    const log: string[] = [],
      l = [hand(log), hand(log)];
    let n = 0;
    const w = new Workshop(
      () => l[n++].w,
      () => 2,
    );
    w.order(keys);
    expect(w.collect(keys[0])).toBeUndefined();
    for (let i = 0; i < 9; i++) for (const h of l) if (h.jobs.length) h.work();
    expect(log.filter((k) => k !== 'end').sort()).toEqual([...keys].sort());
    for (const k of keys) expect(w.collect(k)?.attributes.position.count).toBe(make(k).attributes.position.count);
    // The town stands: only one hand is kept.
    expect(log.filter((k) => k === 'end')).toHaveLength(1);
  });
  it('leaves to the picture what cannot be made there', () => {
    const h = hand([], true),
      w = new Workshop(
        () => h.w,
        () => 1,
      );
    w.order(keys.slice(0, 1));
    h.work();
    expect(w.collect(keys[0])).toBeNull();
    const none = new Workshop(() => {
      throw new Error('no thread');
    });
    none.order(keys);
    expect(none.collect(keys[1])).toBeNull();
  });
  it('sends every kind of building, with its yard and its trees', () => {
    for (const [t, d] of Object.entries(BUILDINGS)) {
      if (t === 'res' || t === 'com' || t === 'ind') continue;
      const g = make(`${t}:1:0:${d.size ?? 1}:1:3:0`),
        about = structuredClone(g.userData),
        back = unpack(structuredClone(pack(g)[0]));
      expect(back.userData, t).toEqual(about);
      expect(back.attributes.position.count, t).toBeGreaterThan(0);
      expect(back.boundingBox!.max.y, t).toBeGreaterThan(0);
    }
  }, 60000);
  it('knows the ways of a yard before anybody asks', () => {
    let open = 0;
    for (const [t, d] of Object.entries(BUILDINGS)) {
      if (d.size !== 3 || open > 3) continue;
      const n = d.size;
      const g = make(`${t}:1:0:${n}:0:0:0`),
        y = g.userData.yard;
      pave(g, n);
      if (!y?.mouth) continue;
      expect(y.ways, t).toHaveLength(y.bays.length);
      expect(y.heavy, t).toHaveLength(y.bays.length);
      open += y.ways.filter(Boolean).length;
    }
    expect(open).toBeGreaterThan(3);
  });
});
describe('long jobs', () => {
  it('do not hold the others back when they only wait', () => {
    const e = new Errands(() => 0),
      done: string[] = [];
    let ready = false;
    e.start(
      'slow',
      (function* () {
        while (!ready) yield 'wait' as const;
        done.push('slow');
      })(),
    );
    e.start(
      'next',
      (function* () {
        yield;
        done.push('next');
      })(),
    );
    e.step(5);
    expect(done).toEqual(['next']);
    ready = true;
    e.step(5);
    expect(e.busy()).toBe(false);
  });
});
describe('roof of a building', () => {
  it('finds the highest slab over a point, and nothing beside', () => {
    const p: number[] = [],
      n: number[] = [],
      slab = (x: number, z: number, w: number, y: number, up = 1) => {
        for (const [a, b] of [
          [0, 0],
          [0, 1],
          [1, 1],
          [0, 0],
          [1, 1],
          [1, 0],
        ]) {
          p.push(x + a * w, y, z + b * w);
          n.push(0, up, 0);
        }
      };
    slab(-1, -1, 2, 0.4);
    slab(-0.2, -0.2, 0.3, 0.7);
    slab(-1, -1, 2, 0.9, -1);
    const at = roofs({ p, n });
    expect(at(-0.6, 0.6)).toBeCloseTo(0.4);
    expect(at(0, 0)).toBeCloseTo(0.7);
    expect(at(1.4, 0)).toBe(0);
  });
});
