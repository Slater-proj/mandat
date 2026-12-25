import { FLEETS, STANDS } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/sim/commands.ts';
import { crewsTick, dispatch } from '../src/sim/hazards.ts';
import { fit, hangar, landed, planesDTO, squadronDaily } from '../src/sim/squadron.ts';
import { deserialize, serialize } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

const base = () => {
  const { w, c } = withPlayer(42);
  w.divine = true;
  const b = w.addBuilding(c.id, 'rescue', c.x + 8, c.y + 8);
  w.divine = false;
  b.on = true;
  c.money = 100000;
  return { w, c, b };
};
describe('escadrille', () => {
  it('chaque avion se suit de la livraison à la retraite', () => {
    const { w, c, b } = base();
    expect(hangar(w, b)).toHaveLength(2);
    expect(apply(w, c, { k: 'plane', b: b.id, i: 0 }).ok).toBe(true);
    expect(c.money).toBe(100000 - FLEETS.rescue.price);
    const fresh = b.planes![2];
    // Ordered, not there yet: the two others fly first.
    expect(fresh.ready).toBeGreaterThan(w.day);
    expect(fit(w, b).id).not.toBe(fresh.id);
    apply(w, c, { k: 'plane', b: b.id, i: 0 });
    expect(b.planes).toHaveLength(STANDS.length);
    expect(apply(w, c, { k: 'plane', b: b.id, i: 0 }).ok).toBe(false);
    expect(new Set(b.planes!.map((t) => t.stand)).size).toBe(STANDS.length);
    expect(apply(w, c, { k: 'plane', b: b.id, i: fresh.id }).ok).toBe(true);
    expect(b.planes).toHaveLength(3);
    const till = c.money;
    squadronDaily(w, c);
    expect(c.money).toBe(till - 3 * FLEETS.rescue.keep);
    expect(deserialize(serialize(w)).buildings.get(b.id)!.planes).toEqual(b.planes);
  });
  it('décolle pour un grand feu, use ses heures, puis revient à sa place', () => {
    const { w, c, b } = base(),
      house = [...w.buildings.values()].find((q) => q.city === c.id && q.type !== 'rescue')!;
    house.fire = 6;
    dispatch(w);
    const out = w.crews.filter((k) => k.k === 'plane');
    expect(out).toHaveLength(2);
    expect(planesDTO(w).every((t) => t.o)).toBe(true);
    expect(apply(w, c, { k: 'plane', b: b.id, i: b.planes![0].id }).ok).toBe(false);
    for (let i = 0; i < 600 && w.crews.some((k) => k.k === 'plane'); i++) {
      w.tick++;
      crewsTick(w);
    }
    expect(house.fire).toBe(0);
    expect(w.crews.some((k) => k.k === 'plane')).toBe(false);
    expect(b.planes!.every((t) => t.hours > 0)).toBe(true);
    expect(b.planes!.some((t) => t.drops > 0)).toBe(true);
  });
  it('un avion usé passe plus de temps à l’atelier', () => {
    const { w, b } = base(),
      [t] = hangar(w, b);
    t.hours = FLEETS.rescue.old + 3;
    w.crews.push({ plane: t.id, base: b.id, since: w.tick - 6 * 24, drops: 4 } as never);
    landed(w, w.crews.at(-1)!);
    expect(t.ready).toBe(w.day + 4);
    expect(t.drops).toBe(4);
  });
});
