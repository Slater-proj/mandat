import { TICKS_PER_DAY } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { boom } from '../src/sim/battle.ts';
import { floodHourly } from '../src/sim/hazards.ts';
import { carOf, hulksTick, loseCars } from '../src/sim/hulks.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A house whose people all have their car in front of it. */
function parked() {
  const x = withPlayer(42);
  run(x.w, 8);
  const { w, c } = x,
    b = w.of(c.id, 'res').find((q) => q.road >= 0 && q.res.length > 1)!,
    l = b.res.map((id) => w.agents.get(id)!);
  for (const a of l) {
    a.car = true;
    w.rides.delete(a.id);
    w.trips.delete(a.id);
    a.way = undefined as never;
  }
  return { ...x, b, l };
}
describe('voitures détruites', () => {
  it('une bombe brûle celles qui sont garées devant, et leur propriétaire marche', () => {
    const { w, b, l } = parked();
    expect(l.every((a) => carOf(w, a) === b.id)).toBe(true);
    for (let k = 0; k < 6 && l.some((a) => a.car); k++) {
      b.hp = 1e6;
      boom(w, b.x + b.n / 2, b.y + b.n / 2, 1.5, 120);
    }
    expect(l.every((a) => !a.car)).toBe(true);
    expect(w.hulks.length).toBeGreaterThanOrEqual(l.length);
    for (const h of w.hulks) expect(w.road[Math.floor(h.y) * w.side + Math.floor(h.x)]).toBeGreaterThan(0);
  });
  it('la carcasse survit à une sauvegarde, puis la ville la dégage', () => {
    const { w, b } = parked();
    expect(loseCars(w, b, 1, 'swept')).toBe(b.res.length);
    const v = deserialize(serialize(w));
    expect(v.hulks).toEqual(w.hulks);
    v.tick += 5 * TICKS_PER_DAY;
    hulksTick(v);
    expect(v.hulks).toHaveLength(0);
  });
  it('un déluge monte plus haut qu’une crue ordinaire', () => {
    const top = (deluge: boolean) => {
      const { w } = parked();
      if (deluge) w.wrath = { k: 'deluge' } as never;
      for (let h = 0; h < 80; h++) {
        w.wet = 100;
        w.weather.kind = 'rain';
        floodHourly(w);
      }
      return w.flood;
    };
    expect(top(false)).toBeLessThanOrEqual(2);
    expect(top(true)).toBeGreaterThan(2.5);
  });
});
