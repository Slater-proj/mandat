import { idx } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { remember } from '../src/sim/people.ts';
import { dread, haunted, startle } from '../src/sim/witness.ts';
import { type Agent, type Building, deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A street with somebody in it: a shop and the people who are inside. */
let base = '';
const scene = () => {
  if (!base) {
    const { w } = withPlayer(42);
    run(w, 24);
    base = serialize(w);
  }
  const w = deserialize(base),
    c = w.cities.find((q) => q.player)!;
  const shop = w.of(c.id, 'com').find((b) => b.road >= 0) as Building,
    crowd = [...w.people(c.id)].filter(
      (a) => w.age(a) >= 18 && !a.jail && !a.way && !a.job && a.home && a.home !== shop.id,
    );
  const put = (a: Agent) => {
    a.at = shop.id;
    a.act = 'leisure';
    w.trips.delete(a.id);
    w.wake(a, w.tick + 60);
  };
  return { w, c, shop, crowd, put };
};
describe('les témoins', () => {
  it('une rixe à côté d’eux : les uns fuient, d’autres portent secours, tous s’en souviennent', () => {
    const { w, c, shop, crowd, put } = scene(),
      l = crowd.slice(0, 24),
      [victim, bully, ...others] = l;
    for (const a of l) {
      put(a);
      a.mem = [];
    }
    others.forEach((a, n) => {
      Object.assign(a.tr, n % 2 ? { agr: 5, con: 10, hon: 20, soc: 20 } : { agr: 60, con: 90, hon: 95, soc: 95 });
    });
    victim.need.health = 40;
    startle(w, c, 'brawl', shop.road, { who: victim, by: bully });
    const timid = others.filter((_, n) => n % 2);
    expect(timid.every((a) => a.act === 'home' && a.at === a.home)).toBe(true);
    expect(victim.mem.some((m) => m.t.startsWith('Secouru·e par'))).toBe(true);
    expect(victim.need.health).toBeGreaterThan(40);
    expect(others.every((a) => haunted(a))).toBe(true);
    // Those who were in the fight do not watch themselves.
    expect(bully.mem.some((m) => m.t.startsWith('Témoin'))).toBe(false);
  });
  it('loin de là, ou endormi, on ne voit rien', () => {
    const { w, c, shop, crowd, put } = scene(),
      a = crowd[0];
    put(a);
    a.act = 'sleep';
    expect(startle(w, c, 'brawl', shop.road).includes(a)).toBe(false);
    a.act = 'leisure';
    const far = idx(shop.x > 80 ? 3 : 150, shop.y);
    expect(startle(w, c, 'shooting', far).includes(a)).toBe(false);
    expect(startle(w, c, 'brawl', shop.road).includes(a)).toBe(true);
  });
  it('un voleur reconnu par toute une rue finit souvent en prison', () => {
    let caught = 0;
    for (let n = 0; n < 12; n++) {
      const { w, c, shop, crowd, put } = scene(),
        [thief, ...others] = crowd.slice(0, 20);
      for (let k = 0; k < n; k++) w.rng.next();
      for (const a of others) {
        put(a);
        Object.assign(a.tr, { hon: 95, soc: 90 });
        a.friends = [];
      }
      c.prisonCap = 50;
      startle(w, c, 'heist', shop.road, { by: thief });
      if (thief.jail) caught++;
    }
    expect(caught).toBeGreaterThan(0);
    expect(caught).toBeLessThan(12);
  });
  it('un mauvais souvenir éloigne d’un lieu, un bon y ramène, et le temps efface les deux', () => {
    const { w, shop, crowd } = scene(),
      [a, b] = crowd;
    a.mem = [];
    b.mem = [];
    remember(w, a, 'Témoin d’une agression', -20, shop.road);
    remember(w, b, 'Un moment inoubliable', 9, shop.road);
    const now = dread(w, a, shop);
    expect(now).toBeLessThan(-15);
    expect(dread(w, b, shop)).toBeGreaterThan(5);
    w.tick += 40 * 144;
    expect(dread(w, a, shop)).toBeGreaterThan(now * 0.3);
    expect(dread(w, a, shop)).toBeLessThan(0);
    const away = { ...shop, x: shop.x > 80 ? 5 : 150 } as Building;
    expect(dread(w, a, away)).toBe(0);
  });
});
