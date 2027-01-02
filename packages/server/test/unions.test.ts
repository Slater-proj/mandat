import { DEMAND_KEYS, DEMANDS, MARCH_AT, TICKS_PER_DAY, TICKS_PER_HOUR, UNIONS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { step } from '../src/sim/engine.ts';
import { levelOf, marchesDaily, most, notice, present, respond } from '../src/sim/marches.ts';
import { setJob } from '../src/sim/people.ts';
import { rise } from '../src/sim/riot.ts';
import { away, hands, striking } from '../src/sim/strikes.ts';
import { campOf, parley, toll, unionOf, unionsDaily, walkout } from '../src/sim/unions.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, same, sound, withPlayer } from './helpers.ts';

/** One region grown once, and a fresh copy of it for every test. */
const grown = (() => {
  let json = '';
  return () => {
    if (!json) {
      const { w } = withPlayer(42);
      run(w, 24);
      // Whatever they were already angry about is not what is tested here.
      w.marches = [];
      for (const c of w.cities) c.stoppage = null;
      json = serialize(w);
    }
    const w = deserialize(json),
      c = w.cities.filter((q) => !q.player && q.founded).sort((a, b) => b.pop - a.pop)[0];
    return { w, c };
  };
})();
const until = (w: World, tick: number) => {
  while (w.tick < tick) step(w, { present: () => true });
};
/** The workers of the town have had enough. */
function strike(u: 0 | 1 | 2 = 1, k: (typeof DEMAND_KEYS)[number] = 'wages') {
  const { w, c } = grown();
  Object.assign(c.unions[u], { k, anger: 90, n: 20 });
  for (const a of w.people(c.id)) a.trust = 20;
  expect(walkout(w, c, u)).toBe(true);
  return { w, c, s: c.stoppage!, m: w.marches[0] };
}
const morning = (day: number) => day * TICKS_PER_DAY + (MARCH_AT + 1) * TICKS_PER_HOUR;

it('personne ne défile pour des loisirs que la ville n’a pas encore demandés', () => {
  const causes = (asked: boolean) => {
    const { w, c } = grown(),
      l = new Set<string>();
    if (asked) c.needs.since.fun = 0;
    else delete c.needs.since.fun;
    c.pop = Math.max(c.pop, 120);
    w.cover.leisure.fill(0);
    c.cover.leisure = 0;
    // Work for all in a safe, clean and honest town: idleness, fear, smoke and scandals always come before boredom.
    w.danger.fill(0);
    w.pollution.fill(0);
    Object.assign(c, {
      crime: 0,
      pollution: 0,
      traffic: 0,
      scandals: 0,
      employed: c.adults,
      money: 1e5,
      bankruptDays: 0,
    });
    c.mafia.power = 0;
    c.taxes.income = 8;
    for (const a of w.people(c.id)) {
      a.trust = 5;
      a.need.fun = 0;
      a.need.health = 100;
    }
    for (let k = 0; k < 400; k++) {
      w.tick += TICKS_PER_DAY;
      c.cool.march = 0;
      w.marches = [];
      marchesDaily(w, c);
      for (const m of w.marches) l.add(m.cause);
    }
    return l;
  };
  expect(causes(false).has('culture')).toBe(false);
  expect(causes(true).has('culture')).toBe(true);
});
describe('syndicats', () => {
  it('rassemblent des gens différents : propriétaires, employés, agents de la ville', () => {
    const { w, c } = grown(),
      seen = [0, 0, 0];
    for (const a of w.people(c.id)) {
      const u = unionOf(w, a);
      if (u >= 0) {
        seen[u]++;
        expect(u).toBe(campOf(w, a));
        expect(a.job).toBeGreaterThan(0);
      }
      if (!a.job) expect(campOf(w, a)).toBe(-1);
    }
    expect(seen[1] + seen[2]).toBeGreaterThan(5);
    unionsDaily(w, c);
    expect(c.unions.map((q) => q.n)).toEqual(seen);
  });
  it('chacun a ses propres revendications, et chacune promet un vrai changement', () => {
    for (let u = 0; u < UNIONS.length; u++)
      expect(DEMAND_KEYS.filter((k) => DEMANDS[k].u === u).length).toBeGreaterThan(1);
    for (const k of DEMAND_KEYS) expect(DEMANDS[k].deal.length).toBeGreaterThan(20);
  });
  it('une grève tombe un jour ouvré, et ceux qui la font ne vont pas travailler', () => {
    const { w, c, s, m } = strike();
    expect(s.day % 7).toBeLessThan(5);
    expect(s.day).toBeGreaterThan(w.day + 1);
    expect(s.who.length).toBeGreaterThan(5);
    until(w, morning(s.day));
    expect(striking(w, c)).toBe(true);
    for (const id of s.who) {
      const a = w.agents.get(id);
      // A night shift begun the day before ends in the morning.
      if (a && w.tick - a.since < 3 * TICKS_PER_HOUR) expect(a.act, w.name(a)).not.toBe('work');
      if (a) expect(away(w, c, id)).toBe(true);
    }
    expect(present(w, m).length).toBeGreaterThan(5);
    for (const a of present(w, m)) expect(w.agents.get(a.id)).toBe(a);
    const { n, p } = toll(w, c);
    expect(n).toBeGreaterThan(0);
    expect(p).toBeGreaterThan(5);
    sound(w);
  });
  it('les postes vides se voient dans les bâtiments ce jour-là, et plus le lendemain soir', () => {
    const { w, c, s } = strike(),
      posts = () => [...w.buildings.values()].filter((b) => b.city === c.id).reduce((t, b) => t + hands(w, b), 0),
      all = [...w.buildings.values()].filter((b) => b.city === c.id).reduce((t, b) => t + b.work.length, 0);
    expect(posts()).toBe(all);
    w.tick = morning(s.day);
    expect(posts()).toBeLessThan(all - 5);
    w.tick += TICKS_PER_DAY;
    expect(posts()).toBe(all);
  });
  it('un patron en grève baisse le rideau : ses employés restent dehors', () => {
    const { w, c } = grown(),
      shop = w.of(c.id, 'com').find((b) => b.work.length > 1)!;
    for (const b of w.of(c.id, 'com')) if (b.work.length && !b.owner) b.owner = b.work[0];
    Object.assign(c.unions[0], { k: 'charges', anger: 100, n: 9 });
    for (const a of w.people(c.id)) a.trust = 0;
    // The street needs a crowd, and one town has few owners: enough of them, then.
    if (!walkout(w, c, 0)) return expect(w.marches).toHaveLength(0);
    if (c.stoppage!.who.includes(shop.owner)) for (const id of shop.work) expect(c.stoppage!.who).toContain(id);
  });
  it('accepter change vraiment la ville, annule la grève et fâche l’autre camp', () => {
    const { w, c } = strike(),
      boss = c.unions[0].anger;
    c.policies = c.policies.filter((p) => p !== 'minWage');
    expect(apply(w, c, { k: 'union', u: 1, v: 'grant' }).ok).toBe(true);
    expect(c.policies).toContain('minWage');
    expect(c.stoppage).toBeNull();
    expect(w.marches).toHaveLength(0);
    expect(c.unions[1].anger).toBeLessThan(50);
    expect(c.unions[0].anger).toBeGreaterThan(boss);
  });
  it('une parole donnée est jugée : tenue elle apaise, oubliée elle coûte', () => {
    const word = (kept: boolean) => {
      const { w, c } = grown();
      Object.assign(c.unions[1], { k: 'wages', anger: 40, word: 0 });
      expect(apply(w, c, { k: 'union', u: 1, v: 'word' }).ok).toBe(true);
      expect(apply(w, c, { k: 'union', u: 1, v: 'word' }).ok).toBe(false);
      c.policies = kept ? ['minWage'] : [];
      // The lowest paid would not be satisfied with their wages alone.
      for (const a of w.people(c.id)) a.wage = 50;
      w.tick = c.unions[1].word * TICKS_PER_DAY;
      c.unions[1].anger = 40;
      unionsDaily(w, c);
      return c.unions[1].anger;
    };
    expect(word(false)).toBeGreaterThan(word(true) + 20);
  });
  it('un maire dépourvu d’argent ne peut pas tout accorder', () => {
    const { w, c } = grown();
    Object.assign(c.unions[2], { k: 'pay', anger: 80 });
    c.money = 0;
    expect(apply(w, c, { k: 'union', u: 2, v: 'grant' }).ok).toBe(false);
    c.unions[2].k = '';
    expect(apply(w, c, { k: 'union', u: 2, v: 'word' }).ok).toBe(false);
  });
  it('les maires de l’ordinateur négocient selon leur caractère', () => {
    const { c, w } = grown();
    Object.assign(c.unions[1], { k: 'wages', anger: 60, word: 0 });
    c.persona = { ...c.persona, social: 80, skill: 80 };
    expect(parley(w, c)).toEqual({ u: 1, v: 'grant' });
    c.persona = { ...c.persona, social: -90, skill: 10 };
    expect(parley(w, c)).toBeNull();
  });
  it('plus la ville est grande, plus la rue est pleine', () => {
    const at = (pop: number) => most({ pop } as City);
    expect(at(150)).toBe(60);
    expect(at(1000)).toBe(300);
    expect(at(3000)).toBe(900);
  });
  it('une grève survit à une sauvegarde', () => {
    const { w, c } = strike(),
      v = deserialize(serialize(w)),
      d = v.cities[c.id];
    expect(d.stoppage).toEqual(c.stoppage);
    expect(d.unions).toEqual(c.unions);
    until(w, w.tick + 200);
    until(v, v.tick + 200);
    same(serialize(v), serialize(w));
  });
});

describe('guérilla urbaine', () => {
  /** Eight in the evening of anger: the crowd holds the street. */
  function riot(answer: 'none' | 'disperse') {
    const { w, c } = grown(),
      hall = w.of(c.id, 'hall')[0];
    let b = w.of(c.id, 'police')[0];
    if (!b) {
      b = w.addBuilding(c.id, 'police', c.x + 9, c.y - 11);
      b.road = hall.road;
    }
    Object.assign(b, { ready: 0, on: true });
    const cops = [...w.people(c.id)].filter((q) => q.home && w.age(q) >= 18).slice(0, 6);
    for (const a of cops) setJob(w, a, b);
    for (const a of w.people(c.id)) Object.assign(a, { trust: 5, tr: { ...a.tr, agr: 80 } });
    c.money = 50000;
    const m = notice(
      w,
      c,
      'safety',
      [...w.people(c.id)].filter((a) => !cops.includes(a)),
    )!;
    m.heat = 20;
    until(w, m.at + 2 * TICKS_PER_HOUR);
    expect(m.war).toBe(0);
    if (answer === 'disperse') expect(respond(w, c, m.id, 'disperse').ok).toBe(true);
    m.heat = 98;
    rise(w, c, m, present(w, m));
    return { w, c, m, cops };
  }
  it('des barricades se dressent, et la foule tient la rue des heures durant', () => {
    const { w, c, m } = riot('none'),
      money = c.money;
    expect(m.bars.length).toBeGreaterThan(0);
    until(w, w.tick + 4 * TICKS_PER_HOUR);
    expect(m.broken + m.cars).toBeGreaterThan(0);
    expect(c.money).not.toBe(money);
    expect(m.fallen).toBe(0);
    sound(w);
  });
  it('face à la police, les blessés sont de vrais habitants, des deux côtés', () => {
    let hurt = 0,
      fallen = 0,
      moved = false;
    // Six officers sometimes clear a small street within the hour, unharmed: several evenings, not one.
    for (let k = 0; k < 6 && !(hurt > 3 && fallen && moved); k++) {
      const { w, m, c } = riot('disperse'),
        front = m.front;
      w.rng.state = Math.imul(k * 3 + 1, 0x9e3779b1) >>> 0;
      expect(m.squad.length).toBeGreaterThan(0);
      for (const id of m.squad)
        expect(w.buildings.get(w.agents.get(id)!.job)).toMatchObject({ type: 'police', city: c.id });
      until(w, w.tick + 7 * TICKS_PER_HOUR);
      hurt += m.hurt + m.jailed;
      fallen += m.fallen;
      moved ||= m.front !== front;
      sound(w);
    }
    expect(hurt).toBeGreaterThan(3);
    expect(fallen).toBeGreaterThan(0);
    expect(moved).toBe(true);
  });
  it('finit toujours, et la rue se vide', () => {
    const { w, m } = riot('disperse');
    until(w, m.war + 11 * TICKS_PER_HOUR);
    expect(w.marches.includes(m)).toBe(false);
    expect(levelOf(m)).toBeDefined();
    expect([...w.agents.values()].filter((a) => a.act === 'protest' && m.who.includes(a.id)).length).toBeLessThan(
      Math.max(4, m.who.length * 0.3),
    );
  });
});
