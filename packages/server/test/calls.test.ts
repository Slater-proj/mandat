import { TICKS_PER_DAY, TICKS_PER_HOUR } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { call, callsHourly, callsTick, ready, sendTo } from '../src/sim/calls.ts';
import { apply } from '../src/sim/commands.ts';
import { ignite } from '../src/sim/fire.ts';
import { crash, crewsTick } from '../src/sim/hazards.ts';
import type { Building, World } from '../src/sim/world.ts';
import { run, withPlayer } from './helpers.ts';

/** A town with one house of each kind, staffed, and no emergency under way. */
function town() {
  const x = withPlayer(42);
  run(x.w, 6);
  const { w, c } = x,
    homes = w.of(c.id, 'res').filter((b) => b.road >= 0),
    staff = [...w.people(c.id)].filter((a) => w.age(a) > 20);
  const houses = (['fire', 'police', 'clinic'] as const).map((t, i) => {
    const b = w.of(c.id, t)[0] ?? homes[i];
    Object.assign(b, { type: t, on: true, lv: 1, work: staff.slice(i * 3, i * 3 + 3).map((a) => a.id) });
    return b;
  });
  w.bVersion++;
  w.calls = [];
  w.crews = [];
  c.sos = { done: 0, lost: 0, wait: 0 };
  // Somebody who does not live in one of the houses that have just changed trade.
  const who = staff.filter((a) => !houses.some((b) => b.id === a.home || b.id === a.at)).at(-1)!;
  return { ...x, houses, home: homes.at(-1)!, who };
}
/** Lets the emergency services work, and nothing else. */
function pass(w: World, hours: number) {
  for (let n = 0; n < hours * TICKS_PER_HOUR; n++) {
    w.tick++;
    callsTick(w);
    crewsTick(w);
  }
}
describe('appels et secours', () => {
  it('un accident fait venir la police, une ambulance et les pompiers, qui rentrent ensuite', () => {
    const { w, c, home, who } = town();
    crash(w, who, c, home.road);
    expect(w.calls).toHaveLength(1);
    const kinds = new Set<string>();
    for (let n = 0; n < 60 && w.calls.length; n++) {
      pass(w, 0.2);
      for (const k of w.crews) kinds.add(k.k);
    }
    expect([...kinds].sort()).toEqual(['ambulance', 'patrol', 'truck']);
    expect(c.sos.done).toBe(1);
    // The firemen have swept the lane.
    expect(w.wrecks.every((k) => k.until <= w.tick + TICKS_PER_HOUR)).toBe(true);
    pass(w, 12);
    expect(w.crews).toHaveLength(0);
  });
  it('sans caserne, l’accident est traité quand même et personne n’est blâmé', () => {
    const { w, c, home, who, houses } = town();
    for (const b of w.buildings.values()) if (b.type === 'fire') b.on = false;
    houses[0].on = false;
    crash(w, who, c, home.road);
    pass(w, 12);
    expect(w.calls).toHaveLength(0);
    expect(c.sos).toMatchObject({ done: 1, lost: 0 });
  });
  it('un carrefour saturé fait venir une patrouille, et la circulation reprend', () => {
    const { w, c, home, houses } = town(),
      i = home.road,
      before = (w.traffic[i] = 200);
    w.tick += (12 - Math.floor((w.tick % TICKS_PER_DAY) / TICKS_PER_HOUR)) * TICKS_PER_HOUR;
    // Without a patrol to send, nobody is called.
    houses[1].on = false;
    callsHourly(w);
    expect(w.calls.some((q) => q.k === 'jam' && q.city === c.id)).toBe(false);
    houses[1].on = true;
    callsHourly(w);
    expect(w.calls.filter((q) => q.k === 'jam' && q.city === c.id)).toMatchObject([{ i }]);
    w.calls = w.calls.filter((q) => q.k === 'jam');
    pass(w, 5);
    expect(w.calls).toHaveLength(0);
    expect(w.traffic[i]).toBeLessThan(before / 2);
  });
  it('sur ordre du maire seulement, personne ne sort avant', () => {
    const { w, p, c, home, houses } = town();
    c.player = p.id;
    for (const s of ['fire', 'police', 'health'] as const) expect(apply(w, c, { k: 'duty', s, v: 2 }, p).ok).toBe(true);
    const q = call(w, c, 'burglary', { b: home })!;
    pass(w, 3);
    expect(w.crews).toHaveLength(0);
    expect(apply(w, c, { k: 'dispatch', call: q.id, s: 'police', from: houses[1].id }, p).ok).toBe(true);
    expect(w.crews[0]).toMatchObject({ k: 'patrol', base: houses[1].id, call: q.id });
    // One vehicle is enough, and firemen have nothing to do there.
    expect(apply(w, c, { k: 'dispatch', call: q.id, s: 'police', from: 0 }, p).ok).toBe(false);
    expect(apply(w, c, { k: 'dispatch', call: q.id, s: 'fire', from: 0 }, p).ok).toBe(false);
  });
  it('« vous d’abord » laisse deux heures au maire', () => {
    const { w, p, c, home } = town();
    c.player = p.id;
    c.duty.police = 1;
    call(w, c, 'noise', { b: home });
    pass(w, 1.5);
    expect(w.crews).toHaveLength(0);
    // They may live next door, and be back before the hour is over.
    for (let n = 0; n < 6 && !w.crews.length; n++) pass(w, 1 / 6);
    expect(w.crews).toHaveLength(1);
  });
  it('un malade affaibli part à l’hôpital, y reste, puis rentre', () => {
    const { w, c, home, who, houses } = town();
    who.need.health = 20;
    call(w, c, 'malaise', { b: home, who });
    let rode = false;
    for (let n = 0; n < 80 && who.at !== houses[2].id; n++) {
      pass(w, 0.2);
      rode ||= w.crews.some((k) => k.rider === who.id);
    }
    expect(rode).toBe(true);
    expect(who.at).toBe(houses[2].id);
    expect(who.act).toBe('clinic');
    expect(who.next).toBeGreaterThan(w.tick + 2 * TICKS_PER_HOUR);
    const was = who.need.health;
    run(w, 1);
    expect(who.need.health).toBeGreaterThan(was);
    expect(who.at).not.toBe(0);
  });
  it('un appel oublié se paie', () => {
    const { w, c, home, who, houses } = town();
    for (const b of houses) b.work = [];
    const before = c.boost;
    who.need.health = 60;
    call(w, c, 'malaise', { b: home, who });
    pass(w, 8);
    expect(w.calls).toHaveLength(0);
    expect(c.sos.lost).toBe(1);
    expect(c.boost).toBeLessThan(before);
    expect(who.need.health).toBeLessThan(60);
  });
  it('les pompiers viennent éteindre une maison', () => {
    const { w, home } = town();
    ignite(w, home);
    callsHourly(w);
    expect(w.calls.some((q) => q.k === 'fire' && q.b === home.id)).toBe(true);
    for (let n = 0; n < 40 && home.fire; n++) pass(w, 1);
    expect(home.fire).toBe(0);
    pass(w, 1);
    expect(w.calls.some((q) => q.k === 'fire')).toBe(false);
  });
  it('sans personnel ou tous dehors, une maison n’envoie plus personne', () => {
    const { w, c, home, houses } = town();
    const [, police] = houses as Building[];
    const cars = ready(w, police);
    expect(cars).toBeGreaterThan(1);
    // Any other building will do, one for each corner of the town.
    const seen = new Set([home.road, police.road]),
      others = [...w.buildings.values()].filter((b) => {
        if (b.city !== c.id || b.road < 0 || seen.has(b.road)) return false;
        seen.add(b.road);
        return true;
      });
    for (const b of [home, ...others.slice(0, cars)]) {
      const q = call(w, c, 'noise', { b })!;
      expect(q).not.toBeNull();
      sendTo(w, q, 'police', police);
    }
    expect(w.crews.filter((k) => k.base === police.id)).toHaveLength(cars);
    expect(ready(w, police)).toBe(0);
  });
});
