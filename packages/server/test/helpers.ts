import { DAYS_PER_YEAR, TICKS_PER_DAY } from '@mandat/shared';
import { expect } from 'vitest';
import { createWorld, found, step } from '../src/sim/engine.ts';
import { type Player, playerV2, playerV3, type World } from '../src/sim/world.ts';
export const run = (w: World, days: number, here = false) => {
  for (let i = 0; i < days * TICKS_PER_DAY; i++) {
    step(w, { present: () => here });
    // Nobody is connected to be told of the journeys: a million of them after a few years.
    if (w.newTrips.length > 20000) w.newTrips = [];
  }
};
export const YEAR = DAYS_PER_YEAR;
export function withPlayer(seed = 42) {
  const w = createWorld(seed),
    c = w.cities[0];
  // Long terms: most tests want years of peace.
  w.opts.term = 4;
  const p: Player = {
    id: w.id(),
    name: 'Camille',
    salt: '',
    hash: '',
    city: 0,
    reputation: 50,
    terms: 1,
    lastSeen: 0,
    lastReal: 0,
    snap: null,
    ...playerV2(w.cities.length),
    ...playerV3(),
    home: 0,
  };
  p.anchor[0] = 100;
  w.players.push(p);
  c.player = p.id;
  c.mayorName = p.name;
  found(w, c, 'Belle-Rive', p.id);
  return { w, c, p };
}
/** Links that must hold whatever happens to a city. */
export function sound(w: World) {
  for (const a of w.agents.values()) {
    expect(w.cities[a.city].founded, w.name(a)).toBe(true);
    if (a.home) {
      const b = w.buildings.get(a.home)!;
      expect(b.res).toContain(a.id);
      expect(b.city).toBe(a.city);
    }
    if (a.job) {
      const b = w.buildings.get(a.job)!;
      expect(b.work).toContain(a.id);
      expect(b.city).toBe(a.city);
    }
  }
  for (const c of w.cities) if (c.founded) expect(w.of(c.id, 'hall'), c.name).toHaveLength(1);
  for (const u of w.units.values()) expect(w.cities[u.city].founded).toBe(true);
}
/** First places where two saved worlds differ, as paths. */
function gaps(a: unknown, b: unknown, path = '', out: string[] = []): string[] {
  if (out.length > 5 || Object.is(a, b)) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const [p, q] = [a as Record<string, unknown>, b as Record<string, unknown>];
    for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) gaps(p[k], q[k], `${path}.${k}`, out);
  } else out.push(`${path} : ${String(JSON.stringify(a)).slice(0, 60)} / ${String(JSON.stringify(b)).slice(0, 60)}`);
  return out;
}
/**
 * Are two saves the same, to the last byte? Handing two strings of several megabytes to `toBe` would keep the runner
 * busy for minutes on the one day they differ: this names the first differences instead.
 */
export function same(a: string, b: string) {
  if (a === b) return;
  const l = gaps(JSON.parse(a), JSON.parse(b));
  expect.fail(`Deux sauvegardes différentes :\n${l.join('\n') || 'même contenu, dans un autre ordre'}`);
}
