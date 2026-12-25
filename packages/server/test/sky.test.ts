import { DAYS_PER_YEAR, defaultOptions, OPTION_KEYS, TICKS_PER_DAY } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { createWorld, step } from '../src/sim/engine.ts';
import { deserialize, serialize } from '../src/sim/world.ts';

const quiet = { present: () => false };
describe('une seule horloge', () => {
  it('donne au ciel l’heure et la saison de la ville', () => {
    const w = createWorld(42);
    let last = w.sky.turn;
    for (let d = 0; d < DAYS_PER_YEAR; d++) {
      w.tick += TICKS_PER_DAY;
      const { hour, season, turn } = w.sky;
      expect([hour, season]).toEqual([w.cal.hour, w.cal.season]);
      // A little every day: no season falls from the sky overnight.
      expect((turn - last + 4) % 4).toBeCloseTo(4 / DAYS_PER_YEAR, 5);
      last = turn;
    }
  });
  it('fait durer chaque temps plusieurs heures, et en change au fil des jours', () => {
    const w = createWorld(42);
    let spells = 0,
      kind = w.weather.kind;
    for (let i = 0; i < 10 * TICKS_PER_DAY; i++) {
      step(w, quiet);
      if (w.weather.kind !== kind) spells++;
      kind = w.weather.kind;
    }
    expect(spells).toBeGreaterThan(3);
    expect(spells).toBeLessThan(60);
  }, 60000);
  it('ramène à l’heure de la ville les parties d’avant 1.9, dont le ciel avait la sienne', () => {
    const w = createWorld(3);
    for (let i = 0; i < 300; i++) step(w, quiet);
    const old = JSON.parse(serialize(w));
    Object.assign(old, { free: true, sun: 9_000, turn: 2.4 });
    old.opts = { ...old.opts, skyDay: 1440, season: 3, tempo: 2 };
    for (const k of ['pace', 'alone', 'beat']) {
      delete old.opts[k];
      delete old[k];
    }
    old.weather.until = 90_000;
    const v = deserialize(JSON.stringify(old));
    expect(v.sky.hour).toBe(v.cal.hour);
    expect(v.weather.until).toBeLessThan(v.tick + TICKS_PER_DAY);
    expect(Object.keys(v.opts).sort()).toEqual([...OPTION_KEYS].sort());
    expect(v.opts.pace).toBe(defaultOptions().pace);
    expect(v.beat).toBe(v.tick);
    for (let i = 0; i < 50; i++) step(v, quiet);
  });
});
