import { TICKS_PER_DAY } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/sim/engine.ts';
import { runSky } from '../src/sim/nature.ts';
import { deserialize, serialize } from '../src/sim/world.ts';

const quiet = { present: () => false };
/** Ticks of the sky for one tick of the town, when a day of the town lasts 90 seconds and a day of the sky 24 hours. */
const REAL = 90 / 86400;
describe('ciel en temps réel', () => {
  it('ne change pas de temps toutes les minutes, pendant que la ville vit ses jours', () => {
    const w = createWorld(42);
    let spells = 0,
      kind = w.weather.kind;
    // Forty days of town life: one hour in front of the screen.
    for (let i = 0; i < 40 * TICKS_PER_DAY; i++) {
      runSky(w, REAL);
      step(w, quiet);
      if (w.weather.kind !== kind) spells++;
      kind = w.weather.kind;
    }
    expect(w.day).toBe(40);
    expect(spells).toBeLessThanOrEqual(2);
  }, 60000);
  it('garde l’heure de l’horloge, et ne revient jamais en arrière', () => {
    const w = createWorld(7);
    for (const hour of [9, 9.5, 14, 23, 2]) {
      const before = w.sun;
      runSky(w, REAL, hour);
      expect(w.sun).toBeGreaterThanOrEqual(before);
      expect(Math.abs(w.sky.hour - hour)).toBeLessThan(0.5);
    }
  });
  it('la saison suit le ciel, pas le calendrier municipal', () => {
    const w = createWorld(3);
    runSky(w, REAL);
    const season = w.sky.season;
    w.tick += TICKS_PER_DAY * 12;
    runSky(w, REAL);
    expect(w.sky.season).toBe(season);
  });
  it('reprend au même endroit après une sauvegarde', () => {
    const w = createWorld(3);
    for (let i = 0; i < 300; i++) {
      runSky(w, REAL);
      step(w, quiet);
    }
    const v = deserialize(serialize(w));
    expect([v.sun, v.turn, v.free, v.sky.hour]).toEqual([w.sun, w.turn, w.free, w.sky.hour]);
  });
});
