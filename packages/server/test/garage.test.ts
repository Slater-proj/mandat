import { idx } from '@mandat/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { docksDaily, moved, RACK, vehicles } from '../src/sim/garage.ts';
import { go } from '../src/sim/mind.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

let saved = '';
beforeAll(() => {
  const { w } = withPlayer(42);
  run(w, 20);
  saved = serialize(w);
});
const town = () => {
  const w = deserialize(saved);
  return { w, c: w.cities[0] };
};
describe('véhicules', () => {
  it('chacun a sa place : chez son propriétaire ou là où il l’a laissé', () => {
    const { w } = town(),
      all = vehicles(w);
    expect(all.size).toBeGreaterThan(20);
    for (const [k, b] of all) {
      expect(w.buildings.has(b)).toBe(true);
      const a = w.agents.get(k >> 3)!;
      if (!w.rides.has(a.id)) expect(b).toBe(a.home);
      else if (w.rides.get(a.id) === (k & 7)) expect(b).toBe(w.parked.get(a.id) ?? a.at);
    }
  });
  it('seul ce qui a bougé est annoncé, et la liste se reconstruit à l’identique', () => {
    const { w } = town(),
      was = vehicles(w);
    run(w, 0.4);
    const now = vehicles(w),
      l = moved(was, now);
    expect(l.length).toBeGreaterThan(0);
    expect(l.length / 2).toBeLessThan(now.size);
    for (let i = 0; i < l.length; i += 2) l[i + 1] ? was.set(l[i], l[i + 1]) : was.delete(l[i]);
    expect([...was].sort()).toEqual([...now].sort());
  });
  it('un vélo de la ville va d’une station à l’autre, sans jamais se perdre', () => {
    const { w, c } = town();
    c.policies.push('bikeShare');
    c.pop = 900;
    // A rack a few steps from every shop and from most homes, whatever this young town has already built.
    for (const b of [...w.of(c.id, 'com'), ...w.of(c.id, 'res').slice(0, 8)])
      for (const [x, y] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const [X, Y] = [b.x + x * 2, b.y + y * 2],
          i = idx(X, Y);
        if (w.at[i] || w.road[i] || w.isWater(i) || w.roadBeside(X, Y, 1) < 0) continue;
        const q = w.addBuilding(c.id, 'park', X, Y);
        q.ready = 0;
        q.on = true;
        break;
      }
    docksDaily(w);
    const total = () => [...w.docks.values()].reduce((a, b) => a + b, 0),
      all = total();
    expect(all % RACK).toBe(0);
    expect(all).toBeGreaterThan(0);
    w.weather.kind = 'clear';
    w.weather.temp = 20;
    w.snowpack = 0;
    let shared = 0;
    for (let k = 0; k < 12; k++)
      for (const a of [...w.people(c.id)]) {
        const to = w.of(c.id, 'com')[(a.id + k) % w.of(c.id, 'com').length];
        if (!to || !w.buildings.has(a.at) || to.id === a.at) continue;
        w.newTrips = [];
        go(w, a, 'shop', to, 1);
        const t = w.newTrips.find((q) => q.i === a.id);
        if (!t?.r) continue;
        shared++;
        expect(t.m).toBe(3);
        expect(w.rides.has(a.id)).toBe(false);
        expect(t.f).not.toBe(t.t);
        expect(total()).toBe(all);
      }
    expect(shared).toBeGreaterThan(0);
    c.policies = [];
    docksDaily(w);
    expect(w.docks.size).toBe(0);
  });
});
