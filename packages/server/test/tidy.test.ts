import { cx, cy, idx } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { tidying, useless } from '../src/sim/tidy.ts';
import { run, sound, withPlayer } from './helpers.ts';

/** A flat field far from everything, owned by the town. */
function field() {
  const { w, c } = withPlayer(42),
    x = 60,
    y = 60;
  for (let b = -8; b <= 8; b++)
    for (let a = -8; a <= 8; a++) {
      const i = idx(x + a, y + b);
      for (const id of [w.at[i]]) if (id) w.removeBuilding(w.buildings.get(id)!);
      w.setRoad(i, 0);
      w.zone[i] = 0;
      w.span[i] = 0;
      w.rail[i] = 0;
      w.height[i] = 6;
      w.owner[i] = c.id + 1;
    }
  const lay = (l: [number, number][]) => l.map(([a, b]) => idx(x + a, y + b)).forEach((i) => void w.setRoad(i, 1));
  const here = () =>
    useless(w, c)
      .filter((i) => Math.abs(cx(i) - x) < 9 && Math.abs(cy(i) - y) < 9)
      .map((i) => [cx(i) - x, cy(i) - y]);
  return { w, c, x, y, lay, here };
}
const LOOP: [number, number][] = [];
for (let k = 0; k <= 4; k++) LOOP.push([k, 0], [k, 4], [0, k], [4, k]);

describe('rues inutiles', () => {
  it('une boucle est utile, une impasse sans porte ne l’est pas', () => {
    const { lay, here } = field();
    lay(LOOP);
    expect(here()).toEqual([]);
    lay([
      [5, 0],
      [6, 0],
    ]);
    // Only the tip: the rest follows, one visit after the other.
    expect(here()).toEqual([[6, 0]]);
  });
  it('une impasse reste si on y habite, si on va y bâtir ou si la parcelle attend', () => {
    for (const why of ['porte', 'zone', 'projet'] as const) {
      const { w, c, x, y, lay, here } = field();
      lay(LOOP);
      lay([
        [5, 0],
        [6, 0],
      ]);
      if (why === 'porte') {
        w.zone[idx(x + 7, y)] = 1;
        expect(w.addBuilding(c.id, 'res', x + 7, y).road).toBe(idx(x + 6, y));
        w.zone[idx(x + 7, y)] = 0;
      }
      if (why === 'zone') w.zone[idx(x + 7, y)] = 1;
      if (why === 'projet')
        c.projects.push({ id: w.id(), type: 'park', x: x + 7, y, n: 1, cost: 1, paid: 0, rig: false });
      expect(here(), why).toEqual([]);
    }
  });
  it('un carré de bitume perd ses coins, jamais le passage', () => {
    const { w, c, x, y, lay, here } = field();
    lay(LOOP);
    // A second street against the first one.
    lay([
      [1, 1],
      [2, 1],
      [3, 1],
    ]);
    expect(here().length).toBeGreaterThan(0);
    for (let k = 0; k < 12; k++)
      for (const i of tidying(w, c, 3))
        apply(w, c, { k: 'bulldoze', only: 'road', x0: cx(i), y0: cy(i), x1: cx(i), y1: cy(i) });
    // One can still drive all around.
    const sides = [idx(x, y + 2), idx(x + 4, y + 2), idx(x + 2, y + 4)];
    for (const p of sides) for (const q of sides) expect(w.roads.drive(p, q)).not.toBeNull();
    expect(here()).toEqual([]);
  });
  it('les villes voisines finissent sans impasse abandonnée, et personne n’est coupé du réseau', () => {
    const { w } = withPlayer(7);
    run(w, 60);
    for (const c of w.cities) if (c.founded && !c.player) expect(useless(w, c).length, c.name).toBeLessThanOrEqual(4);
    for (const b of w.buildings.values()) if (b.type === 'res' && !b.dead) expect(b.road).toBeGreaterThanOrEqual(0);
    sound(w);
  });
});
