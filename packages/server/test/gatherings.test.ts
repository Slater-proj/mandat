import {
  FEASTS,
  type FeastKey,
  feastOn,
  HOURS,
  idx,
  MAP,
  starCost,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  townDay,
} from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { step } from '../src/sim/engine.ts';
import { attending, betroth, gatheringsDaily, invite, sourness } from '../src/sim/gatherings.ts';
import { feastToday } from '../src/sim/sky.ts';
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
/** The evening before the feast `k` of this town, with nothing else planned. */
const eve = (w: World, c: City, k: FeastKey) => {
  let d = Math.floor(w.tick / TICKS_PER_DAY) + 1;
  while (feastToday(w, c, d) !== k) d++;
  w.tick = (d - 1) * TICKS_PER_DAY;
  w.gatherings = [];
  c.money = 90_000;
  gatheringsDaily(w, c);
  return w.gatherings.find((g) => g.kind === 'feast')!;
};
describe('fêtes du calendrier', () => {
  it('donne à chaque ville un jour à elle, et le même calendrier à toutes', () => {
    const own = [0, 1, 2, 3].map((c) => townDay(c, 42));
    expect(new Set(own).size).toBe(4);
    for (const d of own) expect(feastOn(d, d)).toBe('town');
    // Every feast has its day in the year of every town: none of them hides behind another.
    for (const o of own) {
      const l = Array.from({ length: 24 }, (_, d) => feastOn(d, o)).filter(Boolean);
      expect(new Set(l).size).toBe(Object.keys(FEASTS).length);
      expect(l.length).toBe(Object.keys(FEASTS).length);
      // Under a real sky: two for the season, and that of the town.
      for (const s of [0, 1, 2, 3])
        expect(Array.from({ length: 24 }, (_, d) => feastOn(d, o, s)).filter(Boolean).length).toBe(3);
    }
  });
  it('annonce la fête la veille et réunit de vrais habitants devant la mairie', () => {
    const { w, c } = grown();
    c.mood = 70;
    c.trust = 60;
    const g = eve(w, c, 'town');
    expect(g.sour).toBe(0);
    expect(g.way.length).toBeGreaterThan(1);
    for (const i of g.way) expect(w.road[i]).toBe(1);
    expect(w.news.some((n) => n.text.includes('Demain') && n.text.includes(g.name))).toBe(true);
    until(w, g.at + 2 * TICKS_PER_HOUR);
    expect(c.fete).toBe(FEASTS.town.name);
    const l = attending(w, g);
    expect(l.length).toBeGreaterThan(g.who.length * 0.35);
    // A day off: workshops and schools are closed, nobody is missing from the hospital.
    const busy = [...w.people(c.id)].filter((a) => a.act === 'work' && w.buildings.get(a.job)?.type === 'ind');
    expect(busy.filter((a) => a.shift !== 'night').length).toBe(0);
    const before = c.boost;
    until(w, g.until + 1);
    expect(c.boost).toBeGreaterThan(before);
  });
  it('se passe mal dans une ville qui va mal, moins si la police veille', () => {
    const { w, c } = grown();
    c.mood = 22;
    c.trust = 12;
    expect(sourness(c)).toBe(2);
    const g = eve(w, c, 'summer');
    expect(g.sour).toBe(2);
    until(w, g.at + 2 * TICKS_PER_HOUR + 1);
    expect(w.news.some((n) => n.text.includes('dégénère') || n.text.includes('Sifflets'))).toBe(true);
    c.mood = 34;
    c.trust = 32;
    c.feasts.guard = false;
    const alone = sourness(c);
    c.feasts.guard = true;
    expect(sourness(c)).toBeLessThanOrEqual(alone);
  });
  it('s’annule sans argent, et coûte selon le faste choisi', () => {
    const { w, c } = grown();
    eve(w, c, 'noel');
    expect(apply(w, c, { k: 'feasts', v: 'grand', guard: true }).ok).toBe(true);
    const grand = eve(w, c, 'noel').who.length;
    apply(w, c, { k: 'feasts', v: 'sober', guard: false });
    expect(eve(w, c, 'noel').who.length).toBeLessThan(grand);
    c.money = 0;
    w.gatherings = [];
    gatheringsDaily(w, c);
    expect(w.gatherings.some((g) => g.kind === 'feast')).toBe(false);
  });
});
