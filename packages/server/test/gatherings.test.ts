import { HOURS, idx, MAP, starCost, TICKS_PER_DAY, TICKS_PER_HOUR } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { step } from '../src/sim/engine.ts';
import { attending, betroth, gatheringsDaily, invite } from '../src/sim/gatherings.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

const grown = (() => {
  let json = '';
  return () => {
    if (!json) {
      const { w } = withPlayer(42);
      run(w, 24);
      json = serialize(w);
    }
    const w = deserialize(json),
      c = w.cities.filter((q) => !q.player && q.founded).sort((a, b) => b.pop - a.pop)[0];
    w.gatherings = [];
    w.wars = [];
    c.stoppage = null;
    w.weather.kind = 'clear';
    return { w, c };
  };
})();
/** A stadium on the first piece of land that touches a street. */
function arena(w: World, c: City) {
  for (let r = 3; r < 40; r++)
    for (let x = c.x - r; x <= c.x + r; x++)
      for (let y = c.y - r; y <= c.y + r; y++) {
        if (x < 2 || y < 2 || x > MAP - 7 || y > MAP - 7) continue;
        const l = Array.from({ length: 16 }, (_, k) => idx(x + (k % 4), y + (k >> 2)));
        if (l.some((i) => w.at[i] || w.road[i] || w.rail[i] || w.isWater(i)) || !w.road[idx(x, y + 4)]) continue;
        return w.addBuilding(c.id, 'stadium', x, y);
      }
  throw new Error('no room');
}
const until = (w: World, tick: number) => {
  while (w.tick < tick) {
    step(w, { present: () => true });
    // The sky has its own tests.
    w.weather.kind = 'clear';
  }
};
/** Goes to the middle of what is planned, and says how many are there. */
function middle(w: World) {
  const g = w.gatherings[0];
  until(w, g.at + TICKS_PER_HOUR * 1.5);
  return { g, l: attending(w, g) };
}
const party = (w: World, c: City) => {
  for (let d = 0; d < 60 && !w.gatherings.some((g) => g.kind === 'street'); d++) {
    w.weather.temp = 18;
    w.gatherings = [];
    c.cool = {};
    if (Math.floor(w.tick / TICKS_PER_DAY + 1) % 7 >= 5) gatheringsDaily(w, c);
    else until(w, w.tick + TICKS_PER_DAY);
  }
  w.gatherings = w.gatherings.filter((g) => g.kind === 'street');
};

describe('les beaux jours', () => {
  it('le maire invite une vedette : le stade se remplit de vrais habitants, puis se vide', () => {
    const { w, c } = grown();
    expect(invite(w, c).ok).toBe(false);
    const b = w.of(c.id, 'stadium')[0] ?? arena(w, c);
    Object.assign(b, { on: true, ready: 0 });
    c.money = 1e5;
    expect(invite(w, c).ok).toBe(true);
    expect(c.money).toBe(1e5 - starCost(c.pop));
    const { g, l } = middle(w);
    expect(l.length).toBeGreaterThan(20);
    expect(l.every((a) => a.at === g.b && a.city === c.id && w.age(a) >= 12)).toBe(true);
    until(w, g.until + TICKS_PER_HOUR);
    expect(w.gatherings).not.toContain(g);
    expect(l.filter((a) => w.agents.has(a.id) && a.act === 'gather').length).toBeLessThan(l.length / 4);
  });
  it('les voisins ferment leur rue : personne ne roule entre les tables', () => {
    const { w, c } = grown();
    party(w, c);
    const g = w.gatherings[0];
    expect(g.way.length).toBeGreaterThan(2);
    expect(g.way.every((i) => w.road[i] === 1)).toBe(true);
    const q = middle(w);
    expect(q.l.length).toBeGreaterThan(5);
    const inside = [...w.trips.values()].filter(
      // Those who live there still park at their door.
      (t) =>
        t.m === 1 &&
        t.s > g.at &&
        g.way.some((i) => t.p.slice(1, -1).includes(i)) &&
        !g.way.includes(t.p[0]) &&
        !g.way.includes(t.p.at(-1)!),
    );
    expect(inside.length).toBe(0);
  });
  it('deux habitants se marient un samedi ou un dimanche, devant leurs proches', () => {
    const { w, c } = grown(),
      [a, o] = [...w.people(c.id)].filter((q) => q.friends.length > 2 && w.age(q) > 20 && !q.jail && !q.way);
    a.partner = o.id;
    o.partner = a.id;
    expect(betroth(w, a, o)).toBe(true);
    const g = w.gatherings[0];
    expect(Math.floor(g.at / TICKS_PER_DAY) % 7).toBeGreaterThanOrEqual(5);
    expect((g.at % TICKS_PER_DAY) / TICKS_PER_HOUR).toBe(HOURS.wedding[0]);
    const { l } = middle(w);
    expect(l).toContain(a);
    expect(l).toContain(o);
    until(w, g.until + 1);
    expect(a.story.some(([, t]) => /^Mariage/.test(t))).toBe(true);
  });
  it('se retrouvent après une sauvegarde, et personne ne danse un jour de grève', () => {
    const { w, c } = grown();
    party(w, c);
    expect(deserialize(serialize(w)).gatherings).toEqual(w.gatherings);
    w.gatherings = [];
    c.cool = {};
    c.stoppage = { u: 0, day: 0, who: [] };
    for (let i = 0; i < 20; i++) gatheringsDaily(w, c);
    expect(w.gatherings).toEqual([]);
  });
});
