import { beforeAll, describe, expect, it } from 'vitest';
import { deed } from '../src/sim/deeds.ts';
import { type Agent, type Building, deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

let base = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 24);
  base = serialize(w);
}, 90000);
/** A resident led by the player, and somebody else in the same place. */
const pair = () => {
  const w = deserialize(base),
    c = w.cities[0],
    p = w.players[0],
    grown = [...w.people(c.id)].filter((a) => w.age(a) > 25 && !a.jail && !a.way && w.buildings.get(a.home)),
    a = grown[0],
    o = grown.find((q) => q !== a && q.home !== a.home)!,
    b = w.buildings.get(o.home)!;
  w.trips.delete(o.id);
  o.at = b.id;
  a.friends = [];
  o.friends = [];
  o.mem = [];
  o.money = Math.max(o.money, 500);
  return { w, c, p, a, o, b, q: { k: 'deed' as const, id: a.id, x: b.x, y: b.y } };
};
/** No police, no witness: what the deed does by itself. */
const alone = (w: World, keep: Agent[]) => {
  w.cover.police.fill(0);
  for (const a of w.agents.values()) if (!keep.includes(a)) a.act = 'sleep';
};

describe('ce que fait un habitant mené par le joueur', () => {
  it('on ne mène que quelqu’un de sa ville, et on ne touche que ce qui est là', () => {
    const { w, p, o, q } = pair();
    expect(deed(w, p, { ...q, do: 'talk', who: o.id }).ok).toBe(true);
    expect(deed(w, p, { ...q, do: 'talk', who: 987654 }).ok).toBe(false);
    expect(deed(w, p, { ...q, do: 'talk', who: o.id, x: 0, y: 0 }).ok).toBe(false);
    expect(deed(w, p, { ...q, id: 987654, do: 'talk', who: o.id }).ok).toBe(false);
    w.agents.get(q.id)!.jail = w.day + 9;
    expect(deed(w, p, { ...q, do: 'talk', who: o.id }).ok).toBe(false);
  });
  it('un mot fait un ami, mais pas dix fois dans la même heure', () => {
    const { w, p, a, o, q } = pair();
    Object.assign(o.tr, { soc: 90 });
    for (let i = 0; i < 10; i++) deed(w, p, { ...q, do: 'talk', who: o.id });
    expect(a.friends.find((f) => f[0] === o.id)![1]).toBe(5);
  });
  it('ce qui est payé entre dans la caisse du magasin', () => {
    const { w, c, p, a, q } = pair(),
      shop = w.of(c.id, 'com').find((b) => b.on && b.ready <= w.tick) as Building;
    a.money = 1000;
    // Noon on a weekday.
    while (w.cal.hour < 11 || w.cal.hour > 12 || w.cal.day % 7 > 4) w.tick++;
    const till = shop.cash,
      r = deed(w, p, { ...q, do: 'buy', b: shop.id, x: shop.x, y: shop.y });
    expect(r.ok, r.msg).toBe(true);
    expect(a.money).toBeLessThan(1000);
    expect(1000 - a.money).toBeCloseTo(shop.cash - till);
  });
  it('un vol prend à l’un ce qu’il donne à l’autre, et la victime s’en souvient', () => {
    let took = 0;
    for (let k = 0; k < 6; k++) {
      const { w, c, p, a, o, q } = pair();
      alone(w, [a, o]);
      w.rng.range(0, k + 1);
      for (let i = 0; i < k; i++) w.rng.chance(0.5);
      const sum = a.money + o.money,
        had = a.money,
        crimes = c.crimes;
      const r = deed(w, p, { ...q, do: 'rob', who: o.id });
      expect(r.ok, r.msg).toBe(true);
      expect(a.money + o.money).toBeCloseTo(sum);
      took += +(a.money > had);
      expect(c.crimes).toBe(crimes + 1);
      expect(o.mem.some((m) => /Volé/.test(m.t) && m.v < 0)).toBe(true);
      expect(o.friends.find((f) => f[0] === a.id)![1]).toBeLessThan(-30);
      expect(!!r.taken).toBe(a.jail > 0);
    }
    expect(took).toBeGreaterThan(1);
  });
  it('la même maison ne se vole pas deux fois de suite', () => {
    const { w, p, a, o, b, q } = pair();
    alone(w, [a, o]);
    deed(w, p, { ...q, do: 'rob', b: b.id });
    a.jail = 0;
    expect(deed(w, p, { ...q, do: 'rob', b: b.id }).ok).toBe(false);
  });
  it('une voiture blesse selon le carré de sa vitesse, et l’accident appelle les secours', () => {
    const hurt = (v: number) => {
      const { w, p, o, q } = pair();
      o.need.health = 100;
      deed(w, p, { ...q, do: 'crash', who: o.id, v });
      return { lost: 100 - o.need.health, calls: w.calls.filter((k) => k.k === 'crash' && k.who === o.id).length };
    };
    expect(hurt(2)).toEqual({ lost: 0, calls: 0 });
    const slow = hurt(5),
      fast = hurt(10);
    expect(slow.calls).toBe(1);
    expect(fast.lost / slow.lost).toBeGreaterThan(3);
    expect(fast.lost).toBeLessThan(60);
  });
  it('la police couvre la rue : on se fait prendre bien plus souvent', () => {
    const rate = (cover: number) => {
      let n = 0;
      for (let k = 0; k < 40; k++) {
        const { w, c, p, a, o, q } = pair();
        alone(w, [a, o]);
        c.prisonCap = 99;
        w.cover.police.fill(cover);
        for (let i = 0; i < k; i++) w.rng.chance(0.5);
        if (deed(w, p, { ...q, do: 'hit', who: o.id }).taken) n++;
      }
      return n;
    };
    expect(rate(100)).toBeGreaterThan(rate(0) + 4);
  }, 60000);
  it('porter secours relève un blessé, et il ne l’oublie pas', () => {
    const { w, p, a, o, q } = pair();
    o.need.health = 20;
    expect(deed(w, p, { ...q, do: 'aid', who: o.id }).ok).toBe(true);
    expect(o.need.health).toBeGreaterThan(30);
    expect(o.friends.find((f) => f[0] === a.id)![1]).toBeGreaterThan(20);
    o.need.health = 90;
    expect(deed(w, p, { ...q, do: 'aid', who: o.id }).ok).toBe(false);
  });
});
it('un vol commis à pied reste dans la mémoire d’un témoin, et arrive dans la presse', () => {
  const { w, c, p, a, o, b } = pair(),
    shop = w.of(c.id, 'com').find((q) => q.road >= 0)!,
    crowd = [...w.people(c.id)].filter((q) => q !== a && w.age(q) > 18 && !q.jail && !q.way).slice(0, 14);
  expect(b).toBeDefined();
  w.cover.police.fill(0);
  shop.cash = 4000;
  w.calls = [];
  for (const q of [o, ...crowd]) {
    w.trips.delete(q.id);
    q.at = shop.id;
    q.act = 'shop';
    q.mem = [];
  }
  const news = w.news.length;
  const r = deed(w, p, { k: 'deed', id: a.id, x: shop.x, y: shop.y, do: 'rob', b: shop.id });
  expect(r.ok, r.msg).toBe(true);
  expect(crowd.some((q) => q.mem.some((m) => /A vu un cambrioleur/.test(m.t)))).toBe(true);
  expect(w.news.slice(news).some((n) => n.kind === 'crime' && /Vol dans un commerce/.test(n.text))).toBe(true);
});
