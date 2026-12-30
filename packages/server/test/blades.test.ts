import { describe, expect, it } from 'vitest';
import { bladesDaily, flockBy } from '../src/sim/blades.ts';
import { addHerd } from '../src/sim/fauna.ts';
import { blockAt, sense } from '../src/sim/habitat.ts';
import { skyIncome, takingsOf } from '../src/sim/takings.ts';
import type { World } from '../src/sim/world.ts';
import { withPlayer } from './helpers.ts';

const dead = (w: World) => w.eco.now.stork.dead.blade ?? 0;
describe('éoliennes et animaux', () => {
  const place = () => {
    const { w, c } = withPlayer(),
      b = w.addBuilding(c.id, 'wind', c.x + 12, c.y + 12);
    b.on = true;
    b.ready = 0;
    w.herds = [];
    w.weather.wind = 0.8;
    return { w, b };
  };
  it('tuent des oiseaux qui vivent tout près, jamais ceux qui vivent plus loin, ni les bêtes à terre', () => {
    const { w, b } = place(),
      near = addHerd(w, 'stork', b.x + 1, b.y + 1, 30);
    addHerd(w, 'deer', b.x + 1, b.y + 1, 30);
    addHerd(w, 'goose', b.x + 20, b.y + 1, 30);
    expect(flockBy(w, b)).toBe(30);
    for (let d = 0; d < 300; d++) bladesDaily(w);
    expect(dead(w)).toBeGreaterThan(3);
    expect(near.m.length).toBe(30 - dead(w));
    expect(w.eco.now.deer.dead.blade ?? 0).toBe(0);
    expect(w.eco.now.goose.dead.blade ?? 0).toBe(0);
  });
  it('arrêtées, elles ne tuent personne', () => {
    const { w, b } = place();
    b.on = false;
    addHerd(w, 'stork', b.x + 1, b.y + 1, 30);
    for (let d = 0; d < 300; d++) bladesDaily(w);
    expect(dead(w)).toBe(0);
  });
  it('gênent la faune autour d’elles', () => {
    const { w, b } = place(),
      at = blockAt(b.x, b.y);
    sense(w);
    const turning = w.habitat.human[at];
    b.on = false;
    sense(w);
    expect(turning).toBeGreaterThan(w.habitat.human[at] + 0.2);
  });
});
describe('l’espace rapporte', () => {
  it('chaque satellite vend ses services, moitié moins sans centre en service', () => {
    const { w, c } = withPlayer();
    expect(skyIncome(w, c)).toBe(0);
    const pad = w.addBuilding(c.id, 'spaceport', c.x + 10, c.y + 10);
    pad.on = true;
    c.orbit.done = ['bench', 'hop', 'sputnik'];
    expect(takingsOf(w, pad).map((q) => q.name)).toEqual(['Premier satellite']);
    const one = skyIncome(w, c);
    expect(one).toBeGreaterThan(50);
    c.orbit.done.push('meteo', 'relay');
    expect(skyIncome(w, c)).toBeGreaterThan(one * 3);
    const full = skyIncome(w, c);
    pad.on = false;
    expect(skyIncome(w, c)).toBeCloseTo(full / 2, -1);
  });
});
