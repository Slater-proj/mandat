import { type BType, BUILDINGS, forecourt, frontOf, idx, MAP } from '@mandat/shared';
import { expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { withPlayer } from './helpers.ts';

const roads = (l: [number, number][]) => {
  const r = new Uint8Array(MAP * MAP);
  for (const [x, y] of l) r[idx(x, y)] = 1;
  return r;
};
it('la façade regarde la rue qui la longe, pas celle qui touche un coin', () => {
  // A single cell to the south, a whole street to the west.
  const r = roads([[10, 13], ...[10, 11, 12].map((y): [number, number] => [9, y])]);
  expect(frontOf(r, 10, 10, 3)).toBe(3);
  expect(frontOf(roads([]), 10, 10, 3)).toBe(-1);
});
it('une rue qui ne touche qu’un coin est prolongée devant toute la façade', () => {
  const r = roads([[10, 13]]);
  expect(forecourt('coal', r, 10, 10, () => true, 3)).toEqual([[idx(10, 13), idx(12, 13)]]);
  // From the middle, both ways; and it stops where something stands.
  expect(forecourt('coal', roads([[11, 13]]), 10, 10, () => true, 3)).toEqual([
    [idx(11, 13), idx(12, 13)],
    [idx(11, 13), idx(10, 13)],
  ]);
  expect(forecourt('coal', r, 10, 10, (i) => i !== idx(12, 13), 3)).toEqual([[idx(10, 13), idx(11, 13)]]);
  expect(forecourt('coal', r, 10, 10, (i) => i !== idx(11, 13), 3)).toEqual([]);
  // Two ends of street with a gap: joined once.
  expect(
    forecourt(
      'coal',
      roads([
        [10, 14],
        [13, 14],
      ]),
      10,
      10,
      () => true,
      4,
    ),
  ).toHaveLength(1);
  // Whoever comes on foot needs no gate.
  expect(forecourt('zoo', r, 10, 10, () => true, 3)).toEqual([]);
});
it('la rue est posée avec le bâtiment, et payée', () => {
  const { w, c } = withPlayer(),
    type: BType = 'school',
    n = BUILDINGS[type].size;
  c.money = 1e7;
  // A flat clearing of ours with a single cell of street at one corner.
  const [x, y] = [70, 70];
  for (let b = -3; b < n + 3; b++)
    for (let a = -3; a < n + 3; a++) {
      const i = idx(x + a, y + b),
        o = w.buildings.get(w.at[i]);
      if (o) w.removeBuilding(o);
      w.setRoad(i, 0);
      w.setRail(i, 0);
      w.span[i] = w.wall[i] = w.tree[i] = 0;
      w.height[i] = 6;
      w.owner[i] = c.id + 1;
    }
  w.setRoad(idx(x, y + n), 1);
  const before = c.money,
    r = apply(w, c, { k: 'build', type, x, y });
  expect(r.msg).toMatch(/chantier/);
  for (let k = 0; k < n; k++) expect(w.road[idx(x + k, y + n)]).toBe(1);
  expect(before - c.money).toBe(r.cost);
});
