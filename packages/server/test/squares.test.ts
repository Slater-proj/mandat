import { BUILDINGS, cx, cy, DRESS_COST, greenLook, idx, isTrack, packGreen, STROLL_IN } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { layTrack, paveEstates } from '../src/sim/lots.ts';
import { setting } from '../src/sim/settings.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

/** A flat meadow of the town, far from everything, crossed by one street along its north side. Returns its corner. */
function meadow(w: World, c: City, side = 14): [number, number] {
  for (let y = 4; y < 140; y++)
    for (let x = 4; x < 140; x++) {
      const l: number[] = [];
      for (let b = 0; b < side; b++) for (let a = 0; a < side; a++) l.push(idx(x + a, y + b));
      if (l.some((i) => w.isWater(i) || w.at[i] || w.road[i] || w.rail[i] || w.span[i] || w.wall[i])) continue;
      for (const i of l) {
        w.owner[i] = c.id + 1;
        w.height[i] = 8;
        w.zone[i] = w.tree[i] = w.rubble[i] = 0;
      }
      for (let a = 0; a < side; a++) w.setRoad(idx(x + a, y), 1);
      return [x, y];
    }
  throw new Error('no meadow');
}
const park = (x: number, y: number) => ({ k: 'build', type: 'park', x, y }) as const;

describe('places et jardins', () => {
  it('on y vient à pied : à quelques pas d’une rue, pas au milieu de nulle part', () => {
    const { w, c } = withPlayer(),
      [x, y] = meadow(w, c);
    c.money = 1e5;
    expect(apply(w, c, { k: 'build', type: 'clinic', x: x + 5, y: y + 4 }).ok).toBe(false);
    expect(apply(w, c, park(x + 5, y + 4)).ok).toBe(true);
    const b = [...w.buildings.values()].pop()!;
    expect(b.type).toBe('park');
    // People have an address to walk to.
    expect(b.road).toBeGreaterThanOrEqual(0);
    expect(cy(b.road)).toBe(y);
    expect(apply(w, c, park(x + 5, y + STROLL_IN + 5)).ok).toBe(false);
  });
  it('le joueur compose sa place, la paie une fois, et la retrouve après une sauvegarde', () => {
    const { w, c } = withPlayer(),
      [x, y] = meadow(w, c);
    c.money = 1e5;
    apply(w, c, { k: 'build', type: 'plaza', x: x + 3, y: y + 1 });
    const b = [...w.buildings.values()].pop()!,
      want = { centre: 3, ground: 4, plants: 2, seats: 1, bloom: 5 },
      had = c.money;
    expect(b.type).toBe('plaza');
    expect(apply(w, c, { k: 'compose', id: b.id, ...want }).ok).toBe(true);
    expect(had - c.money).toBe(DRESS_COST * BUILDINGS.plaza.size ** 2);
    expect(greenLook(b.look, b.v)).toMatchObject(want);
    const paid = c.money;
    apply(w, c, { k: 'compose', id: b.id, ...want });
    expect(c.money).toBe(paid);
    expect(deserialize(serialize(w)).buildings.get(b.id)!.look).toBe(packGreen(want));
    const hall = w.of(c.id, 'hall')[0];
    expect(apply(w, c, { k: 'compose', id: hall.id, ...want }).ok).toBe(false);
    b.listed = 1;
    expect(apply(w, c, { k: 'compose', id: b.id, ...want, centre: 0 }).ok).toBe(false);
  });
  it('une place vaut mieux devant un lieu de culte, un jardin parmi les maisons, rien près d’une usine', () => {
    const { w, c } = withPlayer(),
      [x, y] = meadow(w, c);
    const bare = setting(w, 'square', x + 6, y + 5, 1),
      calm = setting(w, 'park', x + 6, y + 5, 1);
    w.addBuilding(c.id, 'temple', x + 7, y + 5);
    expect(setting(w, 'square', x + 6, y + 5, 1)).toBeGreaterThan(bare + 10);
    for (const [a, b] of [
      [1, 5],
      [1, 6],
      [3, 5],
    ])
      w.addBuilding(c.id, 'res', x + a, y + b);
    expect(setting(w, 'park', x + 2, y + 5, 1)).toBeGreaterThan(calm + 2);
    w.addBuilding(c.id, 'ind', x + 2, y + 6);
    expect(setting(w, 'park', x + 2, y + 5, 1)).toBeLessThan(calm);
  });
});

describe('rues des lotissements', () => {
  it('au bourg, un chemin bordé de maisons devient une rue ; un chemin de ferme reste un chemin', () => {
    const { w, c } = withPlayer(),
      [x, y] = meadow(w, c),
      lane = [1, 2, 3, 4, 5].map((k) => idx(x + 3, y + k)),
      farm = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => idx(x + 9, y + k));
    for (const i of [...lane, ...farm]) layTrack(w, i);
    for (const k of [1, 2, 3]) w.addBuilding(c.id, 'res', x + 4, y + k);
    w.addBuilding(c.id, 'res', x + 10, y + 8);
    c.pop = 40;
    paveEstates(w, c);
    expect(lane.every((i) => isTrack(w.surf[i]))).toBe(true);
    c.pop = 90;
    for (let k = 0; k < 4; k++) paveEstates(w, c);
    expect(lane.map((i) => w.surf[i])).toEqual(lane.map(() => 0));
    expect(
      farm.every((i) => isTrack(w.surf[i])),
      `${cx(farm[0])},${cy(farm[0])}`,
    ).toBe(true);
  });
});
