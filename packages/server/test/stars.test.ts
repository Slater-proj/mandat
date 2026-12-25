import { guardsFor, MAP } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { step } from '../src/sim/engine.ts';
import { removeAgent } from '../src/sim/people.ts';
import { attempt, escort, type Star, starsDaily, starsDTO, starsHourly } from '../src/sim/stars.ts';
import { type Agent, type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

const grown = (() => {
  let json = '';
  return () => {
    if (!json) {
      const { w } = withPlayer(7);
      run(w, 30);
      json = serialize(w);
    }
    const w = deserialize(json),
      c = w.cities.filter((q) => !q.player && q.founded).sort((a, b) => b.pop - a.pop)[0];
    Object.assign(w, { gatherings: [], wars: [], stars: [], marches: [] });
    c.stoppage = null;
    w.weather.kind = 'clear';
    return { w, c };
  };
})();
/** Somebody grown up, already known, with money for guards. */
function famous(w: World, c: City, fame: number): { s: Star; a: Agent } {
  const a = [...w.people(c.id)].find((q) => w.age(q) > 20 && w.age(q) < 50 && !q.jail && !q.way && !q.gang)!;
  a.money = 9000;
  a.trust = 90;
  const s: Star = {
    id: a.id,
    art: 'song',
    name: w.name(a),
    city: c.id,
    fame: w.cities.map((q) => (q.id === c.id ? fame : fame / 2)),
    last: 'Petite Monnaie',
    due: 1e6,
    guards: [],
    escort: false,
    medal: false,
    asked: 0,
    rest: 0,
    spot: 0,
    crowd: [],
  };
  w.stars.push(s);
  return { s, a };
}
/** A shop at the end of a street, right here. */
function shopNear(w: World, c: City) {
  const b = w.of(c.id, 'com').find((q) => q.road >= 0) ?? w.of(c.id, 'hall')[0];
  return b;
}

describe('célébrités', () => {
  it('ne sort de la foule que là où il y a une scène, et sans dépasser ce que la région porte', () => {
    const { w, c } = grown();
    for (const q of w.cities)
      for (const t of ['cinema', 'stadium', 'gym', 'park', 'pitch', 'sports'] as const)
        for (const b of w.of(q.id, t)) b.on = false;
    for (let d = 0; d < 80; d++) starsDaily(w);
    expect(w.stars).toHaveLength(0);
    let x = 0;
    for (let i = 0; i < MAP * MAP && !x; i++) if (!w.at[i] && !w.road[i] && !w.isWater(i) && !w.at[i + 1]) x = i;
    const b = w.addBuilding(c.id, 'cinema', x % MAP, Math.floor(x / MAP));
    b.on = true;
    for (const a of w.people(c.id)) a.tr.cha = 90;
    for (let d = 0; d < 120 && !w.stars.length; d++) starsDaily(w);
    expect(w.stars[0]?.art).toBe('film');
    expect(w.agents.get(w.stars[0].id)?.city).toBe(c.id);
    expect(w.news.some((n) => n.who === w.stars[0].id)).toBe(true);
  });
  it('engage des gardes parmi les habitants sans emploi, les paie, et les renvoie quand la renommée passe', () => {
    const { w, c } = grown(),
      { s, a } = famous(w, c, 80);
    for (const q of [...w.people(c.id)].filter((q) => w.age(q) > 22 && w.age(q) < 50 && q !== a).slice(0, 8)) {
      q.job = 0;
      q.need.health = 90;
      Object.assign(q, { gang: 0, way: '', jail: 0 });
    }
    const before = a.money;
    for (let d = 0; d < 5; d++) starsDaily(w);
    expect(s.guards.length).toBe(guardsFor(s.fame[c.id]));
    expect(s.guards.length).toBeGreaterThan(1);
    expect(a.money).toBeLessThan(before);
    expect(new Set(s.guards).size).toBe(s.guards.length);
    for (const id of s.guards) expect(w.agents.get(id)?.title).toBe('Garde du corps');
    s.fame = s.fame.map(() => 20);
    starsDaily(w);
    expect(s.guards).toHaveLength(0);
  });
  it('arrête les passants devant une boutique, vrais habitants venus à pied, puis les laisse repartir', () => {
    const { w, c } = grown(),
      { s, a } = famous(w, c, 95),
      b = shopNear(w, c);
    for (const q of w.people(c.id))
      if (q !== a && w.age(q) > 10) Object.assign(q, { act: 'home', at: q.home, since: w.tick - 9, jail: 0 });
    Object.assign(a, { act: 'shop', at: b.id, since: w.tick, next: w.tick + 24 });
    w.trips.delete(a.id);
    starsHourly(w);
    expect(s.spot).toBe(b.id);
    expect(s.crowd.length).toBeGreaterThan(3);
    for (const id of s.crowd) {
      expect(w.agents.get(id)?.act).toBe('gather');
      expect(w.agents.get(id)?.at).toBe(b.id);
    }
    // Everybody has arrived two hours later at most, and the map knows who is there.
    for (let i = 0; i < 6; i++) step(w, { present: () => true });
    if (s.spot) expect(starsDTO(w)[0].l.length).toBeGreaterThan(0);
    Object.assign(a, { act: 'home', at: a.home });
    starsHourly(w);
    expect(s.spot).toBe(0);
    expect(s.crowd).toHaveLength(0);
  });
  it('marche avec ses gardes quand ils sont au même endroit', () => {
    const { w, c } = grown(),
      { s, a } = famous(w, c, 80),
      g = [...w.people(c.id)].find((q) => q !== a && w.age(q) > 20)!;
    Object.assign(g, { jail: 0, act: 'guard', at: a.at });
    s.guards = [g.id];
    expect(escort(w, a)).toEqual([g]);
    g.at = -1;
    expect(escort(w, a)).toHaveLength(0);
  });
  it('les gardes et la police rendent un attentat bien moins dangereux', () => {
    const tries = (guards: number, police: boolean) => {
      let stopped = 0;
      const { w, c } = grown(),
        b = shopNear(w, c),
        { s, a } = famous(w, c, 90),
        l = [...w.people(c.id)].filter((q) => q !== a && w.age(q) > 20 && !q.jail);
      s.escort = police;
      for (let i = 0; i < 40; i++) {
        const team = l.slice(0, guards),
          by = l[guards + (i % 5)];
        for (const q of [a, ...l]) {
          q.at = b.id;
          q.need.health = 100;
          q.jail = 0;
          w.trips.delete(q.id);
        }
        s.guards = team.map((q) => q.id);
        const n = w.news.length;
        attempt(
          w,
          s,
          a,
          b,
          l.slice(guards, guards + 12).filter((q) => w.agents.has(q.id)),
          by,
        );
        if (w.news.slice(n).some((q) => q.text.startsWith('Attentat déjoué'))) stopped++;
        if (!w.agents.has(a.id)) break;
      }
      return stopped;
    };
    expect(tries(4, true)).toBeGreaterThan(tries(0, false) + 5);
  });
  it('se voit remettre une médaille, soutient une mairie qu’elle estime, refuse aux autres', () => {
    const { w, c } = grown(),
      { s, a } = famous(w, c, 80);
    c.money = 5000;
    expect(apply(w, c, { k: 'star', id: a.id, v: 'medal' }).ok).toBe(true);
    expect(c.money).toBeLessThan(5000);
    expect(apply(w, c, { k: 'star', id: a.id, v: 'medal' }).ok).toBe(false);
    a.trust = 95;
    const mean = () => [...w.people(c.id)].reduce((n, q) => n + q.trust, 0) / c.pop,
      was = mean();
    expect(apply(w, c, { k: 'star', id: a.id, v: 'back' }).ok).toBe(true);
    expect(mean()).toBeGreaterThan(was);
    expect(apply(w, c, { k: 'star', id: a.id, v: 'back' }).ok).toBe(false);
    s.asked = 0;
    a.trust = 5;
    expect(apply(w, c, { k: 'star', id: a.id, v: 'back' }).ok).toBe(false);
    expect(apply(w, w.cities[(c.id + 1) % w.cities.length], { k: 'star', id: a.id, v: 'back' }).ok).toBe(false);
  });
  it('laisse une ville en deuil, et survit à une sauvegarde', () => {
    const { w, c } = grown(),
      { a, s } = famous(w, c, 80);
    expect(deserialize(serialize(w)).stars).toEqual(w.stars);
    const mood = c.boost;
    removeAgent(w, a);
    starsHourly(w);
    expect(w.stars).toHaveLength(0);
    expect(c.boost).toBeLessThan(mood);
    expect(w.news.some((n) => n.text.includes(`pleure ${s.name}`))).toBe(true);
  });
});
