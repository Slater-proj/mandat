import { BLAST_AT, TICKS_PER_DAY, TICKS_PER_HOUR } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { call } from '../src/sim/calls.ts';
import { apply } from '../src/sim/commands.ts';
import { step } from '../src/sim/engine.ts';
import { present } from '../src/sim/onlookers.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, sound, withPlayer } from './helpers.ts';

let kept = '';
/** A town of a few hundred people with a tower in it, at this hour of a working day. */
const town = (hour = 15, seed = 42) => {
  if (!kept) {
    const { w } = withPlayer(seed);
    run(w, 40);
    kept = serialize(w);
  }
  const w = deserialize(kept),
    c = w.cities.find((q) => q.player)!,
    p = w.players[0];
  while (w.tick % TICKS_PER_DAY !== hour * TICKS_PER_HOUR) step(w, { present: () => false });
  w.weather.kind = 'clear';
  w.sights = [];
  c.money = 90000;
  const big = w.cities.filter((q) => q.founded).sort((a, b) => b.pop - a.pop)[0];
  big.player = p.id;
  c.player = big === c ? p.id : 0;
  p.city = big.id;
  big.money = 90000;
  const b = w.of(big.id, 'res').filter((q) => q.res.length > 1 && q.road >= 0)[0];
  b.lv = 3;
  b.f = 12;
  return { w, c: big, p, b };
};
const until = (w: World, tick: number) => {
  while (w.tick < tick) {
    step(w, { present: () => false });
    if (w.weather.kind === 'storm' || w.weather.kind === 'hail') w.weather.kind = 'clear';
  }
};
describe('démolition à l’explosif', () => {
  it('s’annonce la veille, vide l’immeuble, attire la foule, puis tout tombe à dix heures', () => {
    const { w, c, b } = town(),
      lived = [...b.res],
      money = c.money,
      r = apply(w, c, { k: 'blast', id: b.id, on: true });
    expect(r.ok, r.ok ? '' : r.msg).toBe(true);
    expect(c.money).toBeLessThan(money);
    const s = w.sights.find((q) => q.k === 'charges')!;
    expect((s.at % TICKS_PER_DAY) / TICKS_PER_HOUR).toBe(BLAST_AT);
    until(w, s.at - TICKS_PER_HOUR);
    expect(w.buildings.has(b.id)).toBe(true);
    expect(b.res).toEqual([]);
    for (const id of lived) expect(w.agents.get(id)?.home).not.toBe(b.id);
    until(w, s.at - 1);
    const came = present(w, s).length;
    expect(came).toBeGreaterThan(5);
    until(w, s.at + 1);
    // Once in a while the charges stay silent, and it is for the day after.
    if (w.buildings.has(b.id)) until(w, s.at + 1);
    expect(w.buildings.has(b.id)).toBe(false);
    expect(w.ruins.some((q) => q.i === b.id && q.cart)).toBe(true);
    until(w, s.until + TICKS_PER_HOUR);
    expect(w.sights.includes(s)).toBe(false);
    sound(w);
  });
  it('se décommande tant que les charges ne sont pas posées, pas après', () => {
    const { w, c, b } = town(),
      money = c.money;
    apply(w, c, { k: 'blast', id: b.id, on: true });
    const cost = money - c.money;
    expect(cost).toBeGreaterThan(0);
    expect(apply(w, c, { k: 'blast', id: b.id, on: true }).ok).toBe(false);
    expect(apply(w, c, { k: 'blast', id: b.id, on: false }).ok).toBe(true);
    expect(w.sights).toHaveLength(0);
    // Most of it comes back, not all: the preparations have begun.
    expect(money - c.money).toBeCloseTo(cost * 0.2, -1);
    apply(w, c, { k: 'blast', id: b.id, on: true });
    until(w, w.sights[0].at - TICKS_PER_HOUR);
    expect(apply(w, c, { k: 'blast', id: b.id, on: false }).ok).toBe(false);
  });
  it('ne se fait ni sur la mairie, ni sur une maison, ni sur un bâtiment classé, ni chez le voisin', () => {
    const { w, c, b } = town(),
      hut = w.of(c.id, 'res').find((q) => q !== b && q.lv === 1 && q.f < 6)!,
      other = w.cities.find((q) => q.founded && q !== c)!;
    for (const id of [w.of(c.id, 'hall')[0].id, hut.id, w.of(other.id, 'hall')[0].id, -5])
      expect(apply(w, c, { k: 'blast', id, on: true }).ok).toBe(false);
    b.listed = 1;
    expect(apply(w, c, { k: 'blast', id: b.id, on: true }).ok).toBe(false);
    expect(w.sights).toHaveLength(0);
  });
});
describe('curieux', () => {
  it('viennent voir un incendie tout proche, et rentrent chez eux', () => {
    const { w, c, b } = town(17);
    call(w, c, 'fire', { b });
    const s = w.sights[0];
    expect(s.k).toBe('fire');
    until(w, w.tick + 8);
    const n = present(w, s).length;
    expect(n).toBeGreaterThan(2);
    until(w, s.until + TICKS_PER_HOUR * 3);
    expect(w.sights.includes(s)).toBe(false);
    for (const id of s.who) expect(w.agents.get(id)?.act === 'gather' && !w.gatherings.length).toBe(false);
  });
  it('restent chez eux la nuit', () => {
    const { w, c, b } = town(2);
    call(w, c, 'fire', { b });
    expect(w.sights).toHaveLength(0);
  });
  it('survivent à une sauvegarde', () => {
    const { w, c, b } = town();
    apply(w, c, { k: 'blast', id: b.id, on: true });
    expect(deserialize(serialize(w)).sights).toEqual(w.sights);
  });
});
