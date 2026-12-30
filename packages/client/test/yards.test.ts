// Whoever parks on a plot must be able to get out of it: gates, lanes and bays of all the models.
import { type BType, BUILDINGS, CAR_PARKS } from '@mandat/shared';
import type * as T from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { type Hull, overlap } from '../src/view/contact.ts';
import { CARS } from '../src/view/gaits.ts';
import { footOf } from '../src/view/hulls.ts';
import { CAR, drives, lanes } from '../src/view/lanes.ts';
import type { Yard } from '../src/view/models.ts';

let model: typeof import('../src/view/models.ts').model;
let lots: typeof import('../src/view/lots.ts');
let walls: typeof import('../src/view/walls.ts');
let fleet: typeof import('../src/view/fleet.ts');
/** Half length and half width of the largest car people own. */
let [long, wide] = [0, 0];
beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
  ({ model } = await import('../src/view/models.ts'));
  lots = await import('../src/view/lots.ts');
  walls = await import('../src/view/walls.ts');
  fleet = await import('../src/view/fleet.ts');
  const cars = fleet.FLEET.slice(0, 7).map((k) => footOf(fleet.vehicle(k))[0]);
  long = Math.max(...cars.map((c) => c.long)) * CARS;
  wide = Math.max(...cars.map((c) => c.wide)) * CARS;
});
const car = (x: number, z: number, a: number): Hull => ({ x, z, a, long, wide, y: 0, tall: 0.12 });
const yardOf = (type: string, lv: number, v: number, n: number): Yard => model(type, lv, v, n).userData.yard;

const shutIn: string[] = [];
describe('ways out of the yards', () => {
  it('opens every marked bay on the street', () => {
    const shut: string[] = [];
    for (const [type, d] of Object.entries(BUILDINGS)) {
      const y = yardOf(type, 1, 0, d.size);
      if (y.bays.length && !y.mouth) shut.push(type);
      if (y.mouth) expect(Math.abs(y.mouth[0]) + y.mouth[1] / 2, type).toBeLessThanOrEqual(d.size / 2);
    }
    expect(shut).toEqual([]);
  });
  it('does the same on every size and drawing of a large plot', () => {
    for (const type of ['res', 'com', 'ind'])
      for (const n of [2, 3, 4, 6])
        for (let v = 0; v < 6; v++) {
          const y = yardOf(type, type === 'res' ? 2 : 1, v, n),
            at = `${type} ${n} ${v}`;
          expect(y.mouth, at).not.toBeNull();
          const [x, w, to] = y.mouth!;
          for (const [X, Z] of y.bays) {
            expect(Math.max(Math.abs(X), Math.abs(Z)), at).toBeLessThan(n / 2);
            // Nobody parks in the way in.
            expect(Z < to || Math.abs(X - x) > w / 2, at).toBe(true);
          }
        }
  });
  it('gives services with vehicles a way out', () => {
    const l: BType[] = ['fire', 'police', 'clinic', 'hospital', 'bus', 'depot', 'carpark', 'garage', 'barracks'];
    for (const t of l) expect(yardOf(t, 1, 0, BUILDINGS[t].size).mouth, t).not.toBeNull();
  });
  it('leads to each bay of a car park without driving over another', () => {
    for (const b of lots.BAYS.carpark) {
      const way = lots.wayIn('carpark', b);
      for (let i = 1; i < way.length; i++)
        for (let u = 0; u <= 1; u += 0.05) {
          const x = way[i - 1][0] + (way[i][0] - way[i - 1][0]) * u,
            z = way[i - 1][1] + (way[i][1] - way[i - 1][1]) * u,
            hit = lots.BAYS.carpark.filter((o) => Math.abs(o.x - x) < 0.1 && Math.abs(o.z - z) < 0.2);
          expect(hit, `${b.x} ${b.z}`).toEqual([]);
        }
    }
  });
  it('gives each car of a car park its own room, away from hedges, pillars and lamp posts', () => {
    expect(lots.BAYS.carpark).toHaveLength(CAR_PARKS.carpark!);
    for (const type of ['carpark', 'garage'] as const) {
      const g = model(type, 1, 0, 2, 0, 0) as T.BufferGeometry,
        built = lots.BAYS[type].map((b) => {
          const q = walls.slice({ geo: g, from: 0, to: g.attributes.position.count / 3, at: null }, [b.y + 0.045]);
          return { x: b.x, z: b.z, y: b.y, q };
        });
      for (const b of built) {
        for (const o of built)
          if (o !== b && o.y === b.y)
            expect(Math.abs(o.x - b.x) > wide * 2 || Math.abs(o.z - b.z) > long * 2, `${type} ${b.x} ${b.z}`).toBe(
              true,
            );
        for (const u of [-1, 0, 1])
          for (const v of [-1, -0.5, 0, 0.5, 1])
            expect(!!b.q && walls.within(b.q, b.x + u * wide, b.z + v * long), `${type} ${b.x} ${b.z} ${u} ${v}`).toBe(
              false,
            );
      }
    }
  });
  it('leads to every bay of every yard round the walls and the other cars', () => {
    const bad: string[] = [];
    let [bays, lost] = [0, 0];
    for (const [type, d] of Object.entries(BUILDINGS))
      for (let v = 0; v < (d.size > 1 ? 6 : 1); v++) {
        const g = model(type, 1, v, d.size) as T.BufferGeometry,
          y = g.userData.yard as Yard;
        if (!y.mouth || !y.bays.length) continue;
        const q = walls.survey(
            { geo: g, from: 0, to: g.attributes.position.count / 3, at: null },
            [0.05, 0.055, 0.09, 0.1],
          ),
          ways = lanes(y, q, d.size / 2);
        let gone = 0;
        ways.forEach((way, k) => {
          bays++;
          if (!way) gone++;
          else {
            const [X, Z] = y.bays[k],
              l = [...way, [X, Z]];
            for (let i = 1; i < l.length; i++)
              for (let u = 0; u <= 1; u += 0.04) {
                const [x, z] = [0, 1].map((n) => l[i - 1][n] + (l[i][n] - l[i - 1][n]) * u);
                if (z > d.size / 2 - 0.1) continue;
                if (q && walls.within(q, x, z)) bad.push(`${type} ${v}: wall at ${x.toFixed(2)},${z.toFixed(2)}`);
                y.bays.forEach(([U, V, a], j) => {
                  const [s, c] = [Math.sin(a), Math.cos(a)],
                    [p, r] = [x - U, z - V];
                  if (j !== k && Math.abs(p * c - r * s) < 0.09 && Math.abs(p * s + r * c) < 0.16)
                    bad.push(`${type} ${v}: car ${j} on the way to ${k}`);
                });
              }
          }
        });
        lost += gone;
        if (gone) shutIn.push(`${type} ${v}: ${gone} of ${y.bays.length}`);
      }
    expect([...new Set(bad)]).toEqual([]);
    expect(lost / bays, shutIn.join('\n')).toBeLessThan(0.04);
  });
  it('drives in and out of the yards of large plots without touching a wall, tail included', () => {
    const bad: string[] = [];
    let [bays, lost] = [0, 0];
    for (const type of ['res', 'com', 'ind'])
      for (const n of [2, 3])
        for (const lv of [1, 3])
          for (let v = 0; v < 6; v++) {
            const g = model(type, lv, v, n) as T.BufferGeometry,
              y = g.userData.yard as Yard;
            if (!y.mouth) continue;
            const q = walls.survey(
              { geo: g, from: 0, to: g.attributes.position.count / 3, at: null },
              [0.05, 0.055, 0.09, 0.1],
            );
            lanes(y, q, n / 2).forEach((way, k) => {
              bays++;
              if (!way) {
                lost++;
                shutIn.push(`${type} n${n} lv${lv} v${v}: bay ${k} ${y.bays[k].map((u) => u.toFixed(2))}`);
              } else if (!drives(q, way, y.bays[k], n / 2, CAR)) bad.push(`${type} ${n} ${lv} ${v}: bay ${k}`);
            });
          }
    expect(bad).toEqual([]);
    expect(lost / bays, shutIn.join('\n')).toBeLessThan(0.08);
  });
  it('gives each car of any other yard its own room too', () => {
    const bad: string[] = [];
    for (const [type, d] of Object.entries(BUILDINGS))
      for (let v = 0; v < (d.size > 1 ? 4 : 2); v++) {
        const g = model(type, 1, v, d.size) as T.BufferGeometry,
          { bays } = g.userData.yard as Yard,
          q = bays.length
            ? walls.slice({ geo: g, from: 0, to: g.attributes.position.count / 3, at: null }, [0.08])
            : null;
        bays.forEach(([x, z, a], i) => {
          for (const [X, Z, A] of bays.slice(i + 1))
            if (overlap(car(x, z, a), car(X, Z, A), 0.004))
              bad.push(`${type} ${v}: two cars in ${x.toFixed(2)},${z.toFixed(2)}`);
          for (const u of [-0.9, 0, 0.9])
            for (const w of [-0.9, -0.45, 0, 0.45, 0.9]) {
              const [s, c] = [Math.sin(a), Math.cos(a)];
              if (q && walls.within(q, x + u * wide * c + w * long * s, z - u * wide * s + w * long * c)) {
                bad.push(`${type} ${v}: wall at ${x.toFixed(2)},${z.toFixed(2)} (${u},${w})`);
                return;
              }
            }
        });
      }
    expect(bad).toEqual([]);
  });
});
