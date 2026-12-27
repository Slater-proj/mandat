import { headOf, MARCH_AT, PROMISES, SIGNED, TICKS_PER_DAY, TICKS_PER_HOUR } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { step } from '../src/sim/engine.ts';
import { levelOf, marchesDaily, marchesHourly, notice, present, temper } from '../src/sim/marches.ts';
import { setHome, setJob } from '../src/sim/people.ts';
import { lookAround, patrol, suspect } from '../src/sim/rounds.ts';
import { deal, refuge, squatsDaily } from '../src/sim/squats.ts';
import { abandon } from '../src/sim/works.ts';
import { type City, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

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
const go = (w: World, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(w, { present: () => true });
};
/** Everybody is angry about crime, and there are police to send. */
function angry(cops = true) {
  const { w, c } = grown();
  for (const a of w.people(c.id)) a.trust = 12;
  // Streets that frighten, whatever the town grown for this test is like.
  c.crime = Math.max(c.crime, 60);
  if (cops) staff(w, c);
  const m = notice(w, c, 'safety');
  expect(m).not.toBeNull();
  return { w, c, m: m! };
}
function staff(w: World, c: City) {
  let b = w.of(c.id, 'police')[0];
  if (!b) {
    const hall = w.of(c.id, 'hall')[0];
    b = w.addBuilding(c.id, 'police', c.x + 9, c.y - 11);
    b.road = hall.road;
  }
  b.ready = 0;
  b.on = true;
  for (const a of [...w.people(c.id)].filter((q) => q.home && w.age(q) >= 18).slice(0, 4)) setJob(w, a, b);
  return b;
}
const noon = (w: World, at: number) => go(w, at - w.tick);

describe('manifestations', () => {
  it('se préparent la veille, marchent jusqu’à la mairie, puis rentrent', () => {
    const { w, c, m } = angry(false);
    expect(m.at % TICKS_PER_DAY).toBe(MARCH_AT * TICKS_PER_HOUR);
    expect(m.way[m.way.length - 1]).toBe(w.of(c.id, 'hall')[0].road);
    m.heat = 10;
    expect(headOf(m, m.at)).toBe(0);
    noon(w, m.at + 2 * TICKS_PER_HOUR);
    expect(present(w, m).length).toBeGreaterThan(5);
    expect(headOf(m, w.tick)).toBeGreaterThan(0);
    go(w, 4 * TICKS_PER_HOUR);
    expect(w.marches).toHaveLength(0);
    expect(m.broken).toBe(0);
    expect(w.news.some((n) => n.text.includes('ont défilé'))).toBe(true);
    sound(w);
  });
  it('une foule calme ne casse rien, une foule en colère casse', () => {
    const { w, m, c } = angry(false);
    m.heat = 95;
    // The street of the shops: the busiest place in town.
    const shop = w.of(c.id, 'com').find((b) => b.road >= 0)!;
    m.way = m.way.map(() => shop.road);
    const cash = c.money;
    noon(w, m.at + 5 * TICKS_PER_HOUR - 1);
    expect(levelOf(m)).toBe(2);
    expect(m.broken).toBeGreaterThan(0);
    expect(c.money).not.toBe(cash);
  });
  it('charger une foule calme blesse, arrête, et laisse une rancune', () => {
    const { w, m, c } = angry();
    m.heat = 20;
    noon(w, m.at);
    expect(apply(w, c, { k: 'march', id: m.id, v: 'disperse' }).ok).toBe(true);
    const l = m.who.map((id) => w.agents.get(id)).filter((a) => !!a);
    for (const a of l) a.trust = 40;
    noon(w, m.at + 5 * TICKS_PER_HOUR);
    expect(m.hurt + m.jailed).toBeGreaterThan(0);
    expect(l.reduce((s, a) => s + a.trust, 0) / l.length).toBeLessThan(40);
    sound(w);
  });
  it('une délégation calme la rue une fois, pas deux', () => {
    const { w, m, c } = angry(false);
    apply(w, c, { k: 'march', id: m.id, v: 'hear' });
    m.heat = 50;
    noon(w, m.at + 6 * TICKS_PER_HOUR);
    expect(c.cool['heard:safety']).toBeGreaterThan(w.day);
    for (const a of w.people(c.id)) a.trust = 12;
    const heat = () => {
      const l = Array.from({ length: 12 }, () => notice(w, c, 'safety')!.heat);
      return l.reduce((s, v) => s + v, 0) / l.length;
    };
    const lied = heat();
    delete c.cool['heard:safety'];
    expect(lied).toBeGreaterThan(heat() + 5);
  });
  it('n’envoie pas de police qui n’existe pas, et ne connaît pas les cortèges des autres', () => {
    const { w, m, c } = angry(false);
    for (const b of w.of(c.id, 'police')) b.work = [];
    expect(apply(w, c, { k: 'march', id: m.id, v: 'escort' }).ok).toBe(false);
    expect(apply(w, w.cities[0], { k: 'march', id: m.id, v: 'hear' }).ok).toBe(false);
  });
  it('restent rares dans une ville contente, et ne se cumulent pas', () => {
    const { w, c } = grown();
    for (const a of w.people(c.id)) a.trust = 80;
    for (let i = 0; i < 60; i++) marchesDaily(w, c);
    expect(w.marches).toHaveLength(0);
    for (const a of w.people(c.id)) a.trust = 15;
    for (let i = 0; i < 200; i++) marchesDaily(w, c);
    expect(w.marches.length).toBeLessThan(2);
  });
  it('chaque maire répond selon son caractère', () => {
    const { w, m, c } = angry();
    c.persona = { ...c.persona, security: 90, social: -60, skill: 50 };
    expect(temper(w, c, m)).toBe('disperse');
    c.persona = { ...c.persona, security: 0, social: 50, skill: 80 };
    expect(temper(w, c, m)).toBe('hear');
  });
  it('survivent à une sauvegarde', () => {
    const { w } = angry();
    const v = deserialize(serialize(w));
    expect(v.marches).toEqual(w.marches);
    marchesHourly(v);
    expect(PROMISES[v.marches[0].cause]).toBeDefined();
  });
});

describe('rondes de police', () => {
  /** A car at the end of its round, and somebody dealing next door. */
  function round() {
    const { w, c } = grown(),
      b = staff(w, c),
      k = patrol(w, c, b);
    expect(k).not.toBeNull();
    const shop = [...w.of(c.id, 'res')].find((q) => q.road >= 0 && q.res.length)!,
      a = w.agents.get(shop.res[0])!;
    Object.assign(k!, { x: shop.x, y: shop.y, target: shop.road });
    for (const q of w.people(c.id)) Object.assign(q, { deeds: 0, act: 'home' });
    return { w, c, k: k!, a, shop };
  }
  it('sortent, rassurent les rues traversées, et rentrent', () => {
    const { w, c } = grown(),
      b = staff(w, c),
      k = patrol(w, c, b)!;
    for (const i of k.way) w.danger[i] = 50;
    const way = [...k.way];
    go(w, 60);
    expect(way.reduce((s, i) => s + w.danger[i], 0) / way.length).toBeLessThan(48);
    expect(w.crews.some((q) => q.id === k.id)).toBe(false);
  });
  it('arrêtent qui est pris sur le fait, jamais un passant honnête', () => {
    const { w, k, a, shop } = round();
    a.at = shop.id;
    expect(suspect(w, k)).toBeUndefined();
    a.act = 'deal';
    a.at = shop.id;
    if (w.age(a) >= 14) expect(suspect(w, k)).toBe(a);
    const was = a.record;
    for (let i = 0; i < 40 && a.record === was; i++) lookAround(w, k);
    expect(a.record).toBe(was + 1);
  });
  it('un voisin connu de la police n’est pas arrêté chez lui', () => {
    const { w, k, a, shop } = round();
    a.at = a.home = shop.id;
    a.deeds = 30;
    expect(suspect(w, k)).toBeUndefined();
  });
});

/** An empty building, and people with nowhere to go. */
function squatted(n = 4) {
  const { w, c } = grown();
  const b = w.of(c.id, 'res').find((q) => q.road >= 0 && q.ready <= w.tick && q.res.length)!;
  abandon(w, b);
  b.hp = 80;
  const l = [...w.people(c.id)].filter((a) => w.age(a) >= 18 && !a.jail).slice(0, n);
  for (const a of l) setHome(w, a, null);
  c.homeless = n;
  for (let i = 0; i < 200 && !w.squats.length; i++) squatsDaily(w, c);
  expect(w.squats).toHaveLength(1);
  return { w, c, s: w.squats[0], b: w.buildings.get(w.squats[0].b)! };
}
describe('squats', () => {
  it('des sans-abri s’installent dans un immeuble abandonné, et y dorment', () => {
    const { w, s, b } = squatted();
    expect(b.dead).toBeGreaterThan(0);
    expect(refuge(w, w.agents.get(s.who[0])!)).toBe(b);
    const slept = new Set<number>();
    for (let h = 0; h < 24; h++) {
      go(w, TICKS_PER_HOUR);
      for (const id of s.who) if (w.agents.get(id)?.at === b.id) slept.add(id);
    }
    expect(slept.size).toBeGreaterThan(0);
    sound(w);
  });
  it('une convention coûte chaque jour et arrête la ruine', () => {
    const { w, c, s, b } = squatted();
    expect(apply(w, c, { k: 'squat', b: b.id, v: 'sign' }).ok).toBe(true);
    c.money = 5000;
    b.wild = 40;
    c.homeless = 0;
    const n = s.who.length;
    squatsDaily(w, c);
    expect(c.money).toBe(5000 - SIGNED * n);
    expect(b.wild).toBeLessThan(40);
  });
  it('reloger vide le squat s’il y a des logements', () => {
    const { w, c, s, b } = squatted(2);
    c.money = 9000;
    const l = [...s.who];
    const r = apply(w, c, { k: 'squat', b: b.id, v: 'house' });
    expect(r.ok, r.msg).toBe(true);
    expect(w.agents.get(l[0])!.home).toBeGreaterThan(0);
    sound(w);
  });
  it('la police évacue, mure la porte, et personne ne revient aussitôt', () => {
    const { w, c, b } = squatted();
    staff(w, c);
    expect(apply(w, c, { k: 'squat', b: b.id, v: 'evict' }).ok).toBe(true);
    // The order is given; it is done when the patrol gets there.
    expect(w.squats).toHaveLength(1);
    go(w, 20 * TICKS_PER_HOUR);
    expect(w.squats.some((q) => q.b === b.id)).toBe(false);
    c.homeless = 5;
    for (let i = 0; i < 100; i++) squatsDaily(w, c);
    expect(w.squats.some((q) => q.b === b.id)).toBe(false);
    sound(w);
  });
  it('un maire social signe, un maire dur évacue', () => {
    const { w, c, s } = squatted();
    staff(w, c);
    s.since = w.day - 9;
    c.money = 0;
    c.persona = { ...c.persona, social: -40, security: 80 };
    for (let i = 0; i < 40; i++) deal(w, c);
    expect(s.answer).toBe('evict');
  });
});
