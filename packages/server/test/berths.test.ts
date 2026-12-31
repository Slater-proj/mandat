import { describe, expect, it } from 'vitest';
import { goHome } from '../src/sim/battle.ts';
import { enlist } from '../src/sim/war.ts';
import { withPlayer } from './helpers.ts';

describe('chacun sa place à la base', () => {
  it('jamais deux unités au même endroit, même quand les numéros se ressemblent', () => {
    const { w, c } = withPlayer(42),
      b = w.addBuilding(c.id, 'barracks', c.x + 6, c.y + 6);
    b.on = true;
    b.ready = 0;
    const l = Array.from({ length: 10 }, () => {
      // Eight numbers apart: that is how several of them ended up in the same boots.
      for (let k = 0; k < 7; k++) w.id();
      return enlist(w, c, 'inf', b)!;
    });
    for (const u of l) goHome(w, u);
    for (const [i, u] of l.entries())
      for (const o of l.slice(i + 1)) expect(Math.hypot(u.x - o.x, u.y - o.y)).toBeGreaterThan(0.3);
    // One of them is lost: the others close ranks, still one place each.
    w.units.delete(l[2].id);
    const left = l.filter((u) => u !== l[2]);
    for (const u of left) goHome(w, u);
    expect(new Set(left.map((u) => `${u.x.toFixed(2)},${u.y.toFixed(2)}`)).size).toBe(9);
  });
});
