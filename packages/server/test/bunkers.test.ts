import { idx } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { appetite, BUNKER, coalOf } from '../src/sim/bunkers.ts';
import { powerOf } from '../src/sim/plants.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A thermal power plant along a street of the town. */
function fired() {
  const x = withPlayer(42);
  run(x.w, 3);
  const { w, c } = x;
  c.money = 500000;
  let b = w.of(c.id, 'coal')[0];
  for (let r = 3; !b && r < 20; r++)
    for (let X = c.x - r; X <= c.x + r && !b; X++)
      for (let Y = c.y - r; Y <= c.y + r && !b; Y++) {
        let free = true;
        for (let u = 0; u < 4; u++)
          for (let v = 0; v < 4; v++) {
            const i = idx(X + u, Y + v);
            if (w.at[i] || w.road[i] || w.rail[i] || w.height[i] < 3) free = false;
          }
        const road = w.roadBeside(X, Y, 4);
        if (!free || road < 0) continue;
        b = w.addBuilding(c.id, 'coal', X, Y);
        b.road = road;
      }
  Object.assign(b, { ready: 0, on: true });
  return { ...x, b };
}
describe('charbon des centrales', () => {
  it('des camions remplissent la cour, et la ville paie ce qu’elle n’a pas extrait', () => {
    const { w, c, b } = fired();
    Object.assign(b, { fuel: 10 });
    c.stock.coal = 0;
    let seen = 0;
    for (let h = 0; h < 48; h++) {
      run(w, 1 / 24);
      seen += w.runs.filter((r) => r.coal && r.b === b.id).length;
    }
    expect(coalOf(b)).toBeGreaterThan(10);
    expect(seen).toBeGreaterThan(0);
    expect(coalOf(deserialize(serialize(w)).buildings.get(b.id)!)).toBe(coalOf(b));
  });
  it('coupée du monde et sans mine, elle s’éteint au bout de quelques jours', () => {
    const { w, c, b } = fired();
    expect(powerOf(w, b)).toBeGreaterThan(0);
    let days = 0;
    while (coalOf(b) > 0 && days < 12) {
      for (let h = 0; h < 24; h++) {
        // Besieged: nothing comes in, and nobody digs here.
        c.stock.coal = 0;
        w.threat = { city: c.id, stage: 'strikes' } as never;
        c.linked = false;
        run(w, 1 / 24);
      }
      days++;
    }
    expect(days).toBeGreaterThan(BUNKER / appetite(b) - 2);
    expect(days).toBeLessThan(9);
    expect(powerOf(w, b)).toBe(0);
  });
});
