import { FAULT_KINDS, FAULTS, firmFor, MAINS_CARE, mainsPrice, NETS, TICKS_PER_HOUR } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { callsTick } from '../src/sim/calls.ts';
import { utilities } from '../src/sim/city.ts';
import { apply } from '../src/sim/commands.ts';
import { faultsHourly, mainsDaily, snap } from '../src/sim/faults.ts';
import { crewsTick } from '../src/sim/hazards.ts';
import { deserialize, serialize, type World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** The biggest town of a month-old region: streets, plants and people at work. */
const old = (() => {
  let json = '';
  return () => {
    if (!json) {
      const { w } = withPlayer(42);
      run(w, 30);
      w.calls = [];
      w.crews = [];
      json = serialize(w);
    }
    const w = deserialize(json),
      c = w.cities.filter((q) => q.founded).sort((a, b) => b.pop - a.pop)[0];
    w.opts.fires = 0;
    return { w, c };
  };
})();
const pass = (w: World, hours: number) => {
  for (let n = 0; n < hours * TICKS_PER_HOUR; n++) {
    w.tick++;
    if (w.tick % TICKS_PER_HOUR === 0) faultsHourly(w);
    callsTick(w);
    crewsTick(w);
  }
};
const dark = (w: World, city: number, why: string) =>
  [...w.buildings.values()].filter((b) => b.city === city && b.why === why).length;

describe('pannes des réseaux', () => {
  it('chaque panne a sa régie, ses maisons et son prix', () => {
    for (const k of FAULT_KINDS) {
      expect(FAULTS[k].houses.length).toBeGreaterThan(0);
      expect(firmFor(k, 'Clairac')).toMatch(/ de Clairac$/);
      expect(firmFor(k, 'Hauteville')).toMatch(/ d’Hauteville$/);
    }
    expect(mainsPrice(7)).toBeGreaterThan(mainsPrice(NETS.water.bit));
  });
  it('un quartier est privé de courant, puis les techniciens le rétablissent', () => {
    const { w, c } = old();
    utilities(w);
    const q = snap(w, c, 'outage')!;
    expect(q).toBeTruthy();
    expect(dark(w, c.id, FAULTS.outage.why)).toBeGreaterThan(0);
    let van = false;
    for (let h = 0; h < 40 && w.calls.includes(q); h++) {
      pass(w, 1);
      van ||= w.crews.some((k) => k.k === 'van' && k.staff.length > 0);
    }
    expect(van).toBe(true);
    expect(w.calls).not.toContain(q);
    expect(dark(w, c.id, FAULTS.outage.why)).toBe(0);
    expect(w.pipes[q.i]).toBe(0);
    expect(c.mains.due).toBe(FAULTS.outage.price);
    pass(w, 10);
    expect(w.crews.filter((k) => k.k === 'van')).toHaveLength(0);
  });
  it('l’hôpital garde la lumière', () => {
    const { w, c } = old(),
      b = w.of(c.id, 'clinic').find((h) => h.road >= 0) ?? w.of(c.id, 'school').find((h) => h.road >= 0)!;
    utilities(w);
    const was = b.why;
    w.calls.push({
      id: w.id(),
      k: 'outage',
      city: c.id,
      i: b.road,
      b: 0,
      who: 0,
      by: 0,
      at: w.tick,
      until: w.tick + 99,
      done: [],
      mine: false,
    });
    utilities(w);
    expect(b.why).toBe(was);
  });
  it('sans personne pour réparer, la chaussée finit par s’effondrer', () => {
    const { w, c } = old();
    c.player = 1;
    c.duty.works = 2;
    const q = snap(w, c, 'burst')!;
    w.surf[q.i] = 0;
    pass(w, 60);
    expect(w.calls).not.toContain(q);
    expect(w.surf[q.i]).toBeGreaterThan(79);
    expect(c.mains.due).toBe(FAULTS.burst.price * 4);
  });
  it('un réseau neuf casse bien moins qu’un vieux, et l’entretien le garde jeune', () => {
    const count = (age: number) => {
      const { w, c } = old();
      let n = 0;
      for (let d = 0; d < 220; d++) {
        w.pipes.fill(age);
        w.calls = [];
        c.money = 0;
        mainsDaily(w);
        n += w.calls.length;
      }
      return n;
    };
    expect(count(95)).toBeGreaterThan(count(0) * 3);
    const { w, c } = old();
    w.pipes.fill(80);
    c.money = 1e6;
    c.mains.care = 2;
    mainsDaily(w);
    expect(c.mains.cost).toBeGreaterThan(0);
    for (let d = 0; d < 200; d++) mainsDaily(w);
    expect(c.mains.state).toBeGreaterThan(100 - MAINS_CARE[2].from - 5);
  });
  it('le maire fait changer les conduites d’une rue', () => {
    const { w, p, c } = withPlayer(42);
    c.money = 1e5;
    const i = [...w.road.keys()].find((k) => w.road[k] && w.owner[k] === c.id + 1)!;
    w.pipes.fill(60);
    const at = { x0: i % w.side, y0: Math.floor(i / w.side), x1: i % w.side, y1: Math.floor(i / w.side) };
    expect(apply(w, c, { k: 'remain', ...at }, p).ok).toBe(true);
    expect(w.pipes[i]).toBe(0);
    expect(apply(w, c, { k: 'remain', ...at }, p).ok).toBe(false);
    expect(apply(w, c, { k: 'mains', v: 2 }, p).ok).toBe(true);
    expect(c.mains.care).toBe(2);
  });
});
