import { HAUL, haulPrice, MARVELS, type MarvelId, TICKS_PER_HOUR, takeHours } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { absorb, fall } from '../src/sim/ages.ts';
import { apply } from '../src/sim/commands.ts';
import { step } from '../src/sim/engine.ts';
import { holderOf, marvelIssue } from '../src/sim/marvels.ts';
import { lootDaily, lootHourly } from '../src/sim/plunder.ts';
import { sitesHourly } from '../src/sim/sites.ts';
import { declareWar, endWar } from '../src/sim/war.ts';
import { type City, deserialize, serialize, staked, type World } from '../src/sim/world.ts';
import { run, same, withPlayer } from './helpers.ts';

let base = '';
const ID: MarvelId = 'liberty',
  opts = { present: () => false };
/** A free square of `n` cells of this town, on flat dry ground beside a street. */
function plot(w: World, c: City, n: number) {
  const kept = staked(w, c);
  for (let r = 3; r < 26; r++)
    for (let y = c.y - r; y <= c.y + r; y++)
      for (let x = c.x - r; x <= c.x + r; x++) {
        if (x < 2 || y < 2 || x > 150 || y > 150) continue;
        const f = w.footprint(x, y, n);
        if (f.some((i) => kept.has(i) || w.at[i] || w.road[i] || w.rail[i] || w.isWater(i) || w.wall[i] || w.span[i]))
          continue;
        if (w.roadBeside(x, y, n) < 0) continue;
        for (const i of f) {
          w.owner[i] = c.id + 1;
          w.height[i] = w.height[f[0]];
        }
        return { x, y };
      }
  throw new Error('no plot');
}
/** Two neighbours, one of them with a marvel, and a war that has just been won against it. */
function scene(t: MarvelId = ID) {
  const w = deserialize(base),
    a = w.cities[0],
    b = w.cities[1],
    at = plot(w, b, MARVELS[t].size),
    m = w.addBuilding(b.id, t, at.x, at.y);
  m.ready = 0;
  for (const c of [a, b]) c.money = 400000;
  declareWar(w, a, b, 'tribute');
  endWar(w, w.wars[0], a.id, 'essai');
  a.money = b.money = 400000;
  return { w, a, b, m };
}
const hours = (w: World, n: number) => {
  for (let i = 0; i < n; i++) {
    w.tick += TICKS_PER_HOUR;
    lootHourly(w);
  }
};
/** How many towns have it, in stone or in crates. Never more than one, whatever happens. */
const count = (w: World, t: string) =>
  [...w.buildings.values()].filter((b) => b.type === t && !b.dead).length +
  w.loot.filter((l) => l.t === t && (l.phase === 'road' || l.phase === 'crates')).length;
/** Up to the crates in the shed of the winner. */
function stolen() {
  const s = scene();
  expect(apply(s.w, s.a, { k: 'loot', do: 'take', id: s.m.id }).ok).toBe(true);
  hours(s.w, 700);
  expect(s.w.loot[0].phase).toBe('crates');
  return s;
}
function rebuilt() {
  const s = stolen(),
    at = plot(s.w, s.a, MARVELS[ID].size),
    r = apply(s.w, s.a, { k: 'build', type: ID, ...at });
  expect(r.ok, r.msg).toBe(true);
  hours(s.w, 700);
  return s;
}
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 45);
  w.wars = [];
  w.units.clear();
  for (const c of w.cities) Object.assign(c, { crises: [], truce: 0, allies: [] });
  base = serialize(w);
}, 180000);

describe('emporter une merveille', () => {
  it('seul le vainqueur peut, une seule fois, contre argent, et pas n’importe laquelle', () => {
    const { w, a, b, m } = scene(),
      ask = (c: City) => apply(w, c, { k: 'loot', do: 'take', id: m.id });
    expect(ask(w.cities[2]).ok).toBe(false);
    a.money = 100;
    expect(ask(a).ok).toBe(false);
    a.money = 400000;
    expect(ask(a).ok).toBe(true);
    expect(400000 - a.money).toBe(haulPrice(MARVELS[ID], false));
    expect(haulPrice(MARVELS[ID], true)).toBeLessThan(MARVELS[ID].cost * HAUL.cost + 100);
    expect(ask(a).ok).toBe(false);
    // It stays with its owner under the scaffolding, who may not spoil it.
    expect(holderOf(w, ID)!.id).toBe(b.id);
    expect(apply(w, b, { k: 'bulldoze', only: 'building', x0: m.x, y0: m.y, x1: m.x, y1: m.y }).ok).toBe(false);
    const q = scene('giza');
    expect(apply(q.w, q.a, { k: 'loot', do: 'take', id: q.m.id }).ok).toBe(false);
  });
  it('passé six jours, le vainqueur a laissé filer sa chance', () => {
    const { w, a, m } = scene();
    w.tick += 144 * 7;
    lootDaily(w);
    expect(apply(w, a, { k: 'loot', do: 'take', id: m.id }).ok).toBe(false);
  });
  it('démontage, convoi, caisses, remontage gratuit : il n’y en a jamais deux', () => {
    const { w, a, b, m } = scene();
    apply(w, a, { k: 'loot', do: 'take', id: m.id });
    const seen = new Set<string>();
    for (let i = 0; i < 700; i++) {
      hours(w, 1);
      seen.add(w.loot[0].phase);
      expect(count(w, ID)).toBe(1);
      expect(marvelIssue(w, w.cities[2], ID)).not.toBe('');
      if (w.loot[0].phase === 'road') expect(w.tick).toBeGreaterThan(takeHours(MARVELS[ID]) * TICKS_PER_HOUR);
    }
    expect([...seen]).toEqual(['taking', 'road', 'crates']);
    expect(w.of(b.id, ID)).toHaveLength(0);
    expect(w.loot[0].hp).toBeGreaterThanOrEqual(40);
    const at = plot(w, a, MARVELS[ID].size),
      had = a.money;
    expect(apply(w, a, { k: 'build', type: ID, ...at }).ok).toBe(true);
    expect(had - a.money).toBeLessThan(MARVELS[ID].cost * 0.1);
    expect(count(w, ID)).toBe(1);
    expect(apply(w, a, { k: 'build', type: ID, ...plot(w, a, MARVELS[ID].size) }).ok).toBe(false);
  });
  it('démontage et remontage ont leur équipe : aucun chantier ordinaire ne s’ouvre dessus', () => {
    const s = scene();
    expect(apply(s.w, s.a, { k: 'loot', do: 'take', id: s.m.id }).ok).toBe(true);
    sitesHourly(s.w);
    expect(s.m.site).toBeUndefined();
    const t = stolen(),
      at = plot(t.w, t.a, MARVELS[ID].size);
    expect(apply(t.w, t.a, { k: 'build', type: ID, ...at }).ok).toBe(true);
    sitesHourly(t.w);
    expect(t.w.buildings.get(t.w.loot[0].b)?.site).toBeUndefined();
  });
  it('la ville volée garde une rancune qui porte ce nom', () => {
    const { w, a, b } = rebuilt();
    expect(b.feuds.find((f) => f.city === a.id)?.cause).toBe('loot');
    expect(b.rancor[a.id]).toBeGreaterThan(60);
    b.rancor[a.id] = 0;
    for (let i = 0; i < 40; i++) {
      w.tick += 144;
      lootDaily(w);
    }
    expect(b.rancor[a.id]).toBeGreaterThan(10);
  });
  it('rendue de bon cœur, elle apaise ; elle rentre et se remonte chez elle', () => {
    const { w, a, b } = rebuilt(),
      anger = b.rancor[a.id],
      id = w.loot[0].id;
    expect(apply(w, a, { k: 'loot', do: 'back', id }).ok).toBe(true);
    expect(b.rancor[a.id]).toBeLessThan(anger - 30);
    hours(w, 900);
    expect(w.loot[0]).toMatchObject({ phase: 'crates', to: b.id, home: true });
    expect(count(w, ID)).toBe(1);
    const r = apply(w, b, { k: 'build', type: ID, ...plot(w, b, MARVELS[ID].size) });
    expect(r.ok, r.msg).toBe(true);
    hours(w, 700);
    expect(w.loot).toHaveLength(0);
    expect(holderOf(w, ID)!.id).toBe(b.id);
    expect(count(w, ID)).toBe(1);
  });
  it('la première ville peut la racheter, ou la reprendre en gagnant à son tour', () => {
    const s = rebuilt(),
      id = s.w.loot[0].id;
    // A player decides alone: the offer waits, then it is paid.
    expect(apply(s.w, s.b, { k: 'loot', do: 'plea', id }).ok).toBe(true);
    const had = s.a.money;
    expect(apply(s.w, s.a, { k: 'loot', do: 'back', id }).ok).toBe(true);
    expect(s.a.money).toBeGreaterThan(had);
    const q = rebuilt();
    q.a.truce = q.b.truce = 0;
    q.w.wars = [];
    declareWar(q.w, q.b, q.a, 'tribute');
    endWar(q.w, q.w.wars[0], q.b.id, 'revanche');
    expect(q.w.loot[0]).toMatchObject({ to: q.b.id, home: true, phase: 'taking' });
    hours(q.w, 900);
    expect(q.w.loot[0].phase).toBe('crates');
  });
  it('à chaque étape, la partie rechargée continue exactement pareil', () => {
    const s = scene();
    apply(s.w, s.a, { k: 'loot', do: 'take', id: s.m.id });
    // The scene was set by hand: only what was loaded has clean caches.
    const w = deserialize(serialize(s.w)),
      seen = new Set<string>();
    for (let n = 0; n < 5; n++) {
      const v = deserialize(serialize(w));
      same(serialize(v), serialize(w));
      for (const q of [w, v]) for (let i = 0; i < 160; i++) step(q, opts);
      same(serialize(v), serialize(w));
      seen.add(w.loot[0].phase);
      // Shorter works, for a shorter test.
      if (w.loot[0].phase === 'taking') w.loot[0].until = w.buildings.get(w.loot[0].b)!.ready = w.tick + 12;
      else if (w.loot[0].phase === 'road' && n > 1) w.loot[0].until = w.tick + 12;
    }
    expect([...seen]).toEqual(['taking', 'road', 'crates']);
  });
  it('la chute d’une des deux villes ne perd ni ne double rien', () => {
    for (const when of [10, 250, 700]) {
      for (const how of ['thief', 'victim', 'absorbed', 'heir'] as const) {
        const { w, a, b, m } = scene();
        apply(w, a, { k: 'loot', do: 'take', id: m.id });
        hours(w, when);
        if (how === 'thief') fall(w, a, 'emptied');
        else if (how === 'victim') fall(w, b, 'emptied');
        else if (how === 'absorbed') absorb(w, a, b);
        else absorb(w, w.cities[2], a);
        hours(w, 900);
        const label = `${how} ${when}`;
        expect(count(w, ID), label).toBeLessThanOrEqual(1);
        // Either somebody has it, or everybody may build it again.
        expect(!!holderOf(w, ID), label).toBe(count(w, ID) === 1);
        for (const l of w.loot) expect(w.cities[l.to].founded, label).toBe(true);
        if (how !== 'victim' || when > 10) expect(count(w, ID), label).toBe(1);
      }
    }
  });
  it('détruite chez le voleur, le droit de la bâtir revient à tous', () => {
    const { w } = rebuilt(),
      b = w.buildings.get(w.loot[0].b)!;
    w.wreck(b);
    hours(w, 1);
    expect(w.loot).toHaveLength(0);
    expect(holderOf(w, ID)).toBeUndefined();
  });
  it('un maire conquérant se sert, un pacifique non, et jamais chez un joueur qui n’a rien demandé', () => {
    const tries = (mind: City['mind'], player: boolean, asked = false) => {
      const { w, a, b } = scene();
      if (player) b.player = a.player;
      a.player = null as never;
      a.mind = mind;
      w.spoils[0].asked = asked;
      let n = 0;
      for (let i = 0; i < 30 && !n; i++) {
        w.spoils[0] && (w.spoils[0].until = w.day + 5);
        lootDaily(w);
        n = w.loot.length;
      }
      return n;
    };
    expect(tries('conqueror', false)).toBe(1);
    expect(tries('conqueror', true)).toBe(0);
    expect(tries('conqueror', true, true)).toBe(1);
    expect(tries('shepherd', false)).toBe(0);
  });
});
