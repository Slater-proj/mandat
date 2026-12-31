// A skyline has a slope: no tower among the cottages, unless the mayor asks for one.
import { idx, joinEstate } from '@mandat/shared';
import { expect, it } from 'vitest';
import { towers } from '../src/sim/heights.ts';
import type { Building, City, World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

/** Nine plots around the middle of a field, `lv` each, in a town of `pop` people. */
function street(lv: number, pop: number) {
  const { w, c } = withPlayer(42);
  w.opts.progress = false;
  let at = -1;
  for (let i = 0; i < w.at.length && at < 0; i++) {
    const [x, y] = [i % 160, Math.floor(i / 160)];
    if (x > 4 && y > 4 && x < 150 && y < 150 && w.footprint(x - 3, y - 3, 7).every((j) => !w.at[j] && !w.isWater(j)))
      at = i;
  }
  const [x, y] = [at % 160, Math.floor(at / 160)];
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ]) {
    const b = w.addBuilding(c.id, 'res', x + dx, y + dy);
    b.lv = lv;
  }
  c.pop = pop;
  return { w, c, x, y };
}
const may = ({ w, c, x, y }: { w: World; c: City; x: number; y: number }) => towers(w, c, 'res', x, y);

it('une tour attend une vraie ville, et des immeubles autour d’elle', () => {
  expect(may(street(2, 1200))).toBe(true);
  expect(may(street(1, 1200))).toBe(false);
  expect(may(street(2, 600))).toBe(false);
});
it('le maire qui peint une limite d’étages a tranché', () => {
  const s = street(1, 1200);
  s.w.tall[idx(s.x, s.y)] = 12;
  expect(may(s)).toBe(true);
});
it('une même tour ne se répète pas plus de deux fois', () => {
  const { w, c } = withPlayer(42),
    l: Building[] = [];
  for (let k = 0; k < 40; k++) {
    const b = { ...w.design(c.id, 'res', 3), id: k + 1, type: 'res', lv: 3, n: 1, v: 0, city: c.id } as Building;
    Object.assign(b, { x: 40 + (k % 8), y: 40 + Math.floor(k / 8) });
    joinEstate(b, l);
    l.push(b);
  }
  const twins = new Map<number, number>();
  for (const b of l) twins.set(b.g, (twins.get(b.g) ?? 0) + 1);
  expect(Math.max(...twins.values())).toBeLessThanOrEqual(2);
});
