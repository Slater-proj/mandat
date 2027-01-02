import { draws, sunHeight, sunshine } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { utilities } from '../src/sim/city.ts';
import { createWorld } from '../src/sim/engine.ts';
import { powerOf } from '../src/sim/plants.ts';
import type { World } from '../src/sim/world.ts';
import { run } from './helpers.ts';

/** A town that lives on panels alone, at an hour of a summer day. */
const solar = (w: World, hour: number) => {
  w.tick = Math.floor(w.tick / 144) * 144 + Math.round(hour * 6);
  utilities(w);
};
const town = (storage: boolean) => {
  const w = createWorld(42);
  run(w, 1);
  const c = w.cities.find((q) => w.of(q.id, 'wind').length)!;
  c.tech.done = storage ? ['storage'] : [];
  // The windmills give their place to panels.
  const mills = w.of(c.id, 'wind');
  for (const b of mills) b.type = 'solar';
  w.bVersion++;
  for (const t of ['hydro', 'mill', 'coal'] as const) for (const b of w.of(c.id, t)) b.shut = true;
  return { w, c, mills };
};

describe('le soleil et la ville', () => {
  it('des panneaux ne donnent rien la nuit, tout au milieu du jour', () => {
    for (const turn of [0.5, 1.5, 2.5, 3.5]) {
      expect(sunshine(1, turn)).toBe(0);
      expect(sunshine(12.5, turn)).toBeGreaterThan(0.45);
      expect(sunHeight(23, turn)).toBeLessThan(0);
    }
    expect(sunshine(12.5, 2.5)).toBe(1);
  });
  it('on consomme moins la nuit, jamais plus que prévu', () => {
    for (const t of ['res', 'com', 'off', 'ind', 'clinic'])
      for (let h = 0; h < 24; h++) {
        expect(draws(t, h)).toBeLessThanOrEqual(1);
        expect(draws(t, h)).toBeGreaterThan(0.3);
      }
    expect(draws('res', 20)).toBeGreaterThan(draws('res', 3));
    expect(draws('clinic', 3)).toBe(1);
  });
  it('une ville solaire sans batterie s’éteint le soir ; avec, elle reste éclairée', () => {
    const { w, c, mills } = town(false),
      lit = () => [...w.buildings.values()].filter((b) => b.city === c.id && b.type === 'res' && b.on).length;
    expect(mills.length).toBeGreaterThan(0);
    solar(w, 13);
    const noon = lit();
    expect(noon).toBeGreaterThan(0);
    expect(c.power[0]).toBe(0);
    solar(w, 23);
    expect(lit()).toBe(0);
    const dark = [...w.buildings.values()].find((b) => b.city === c.id && b.type === 'res')!;
    expect(dark.why).toBe('Électricité insuffisante la nuit');
    const kept = town(true);
    solar(kept.w, 23);
    expect(powerOf(kept.w, kept.mills[0])).toBeGreaterThan(0);
    expect(kept.c.power[0]).toBeGreaterThan(0);
  });
});
