import type { BuildingDTO } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { construct, Raw } from '../src/view/build.ts';
import { shatter } from '../src/view/crumble.ts';

const tower = (type: string, f: number) => {
  const k = new Raw().at(0, 0, 0, 0, 0, 0.95, true),
    b = { id: 7, type, lv: 3, s: 7, g: 7, x: 0, y: 0, f, e: 2030, q: 2, hp: 100, on: 1, ext: 1, gen: 1, n: 1 };
  construct(k, b as unknown as BuildingDTO, { left: false, right: false, corner: 0, green: 1 });
  return k.build();
};
/** Longest side of any piece, in cells. */
const longest = (p: ArrayLike<number>) => {
  let far = 0;
  for (let i = 0; i < p.length; i += 9)
    for (let k = 0; k < 3; k++) {
      const a = i + k * 3,
        b = i + ((k + 1) % 3) * 3;
      far = Math.max(far, Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]));
    }
  return far;
};

describe('a building that breaks', () => {
  it('never throws a whole wall, however tall it stands', () => {
    for (const type of ['com', 'res', 'office'])
      for (const f of [6, 19, 40]) {
        const whole = tower(type, f),
          cut = shatter(whole, 3);
        // Half a cell is seven metres: two storeys of wall.
        expect(longest(cut.attributes.position.array), `${type} ${f}`).toBeLessThan(0.6);
        expect(cut.userData.cube, `${type} ${f}`).toBeLessThan(0.7);
      }
  });
  it('keeps to its budget', () => {
    const whole = tower('office', 40),
      before = (whole.index?.count ?? whole.attributes.position.count) / 3;
    expect(shatter(whole, 3).attributes.position.count / 3).toBeLessThanOrEqual(before + 7000);
  });
});
