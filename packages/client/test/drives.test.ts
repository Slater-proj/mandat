// The drive of a house, of a shop and of a workshop fourteen metres wide: a car parks there, and gets out again.
import type { BType, BuildingDTO } from '@mandat/shared';
import * as T from 'three';
import { expect, it } from 'vitest';
import { construct, dress, Raw } from '../src/view/build.ts';
import { lanes } from '../src/view/lanes.ts';
import { survey } from '../src/view/walls.ts';

const F = [2, 5, 14];
it('leaves room for a car in every drive that is drawn', () => {
  const shut = new Map<string, number>();
  let all = 0;
  for (const type of ['res', 'com', 'ind'] as BType[])
    for (const lv of [1, 2])
      for (let g = 0; g < 240; g++) {
        const b = {
            id: g,
            type,
            lv,
            s: g,
            g,
            x: 0,
            y: 0,
            f: F[lv - 1],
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
            n: 1,
          } as unknown as BuildingDTO,
          k = new Raw();
        k.at(0, 0, 0, 0, g);
        construct(k, b, { left: false, right: false, corner: 0, green: 1 });
        dress(k, b, g % 2 > 0, 0);
        if (!k.yard) continue;
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(k.p, 3));
        const q = survey({ geo, from: 0, to: k.p.length / 9, at: null }, [0.05, 0.055, 0.09, 0.1]);
        lanes(k.yard, q, 0.5).forEach((w, i) => {
          all++;
          if (!w) {
            const at = `${type} ${lv} ${k.yard!.mouth!.map((u) => u.toFixed(2))} bay ${i}`;
            shut.set(at, (shut.get(at) ?? 0) + 1);
          }
        });
      }
  expect([...shut], `${all} bays`).toEqual([]);
});
