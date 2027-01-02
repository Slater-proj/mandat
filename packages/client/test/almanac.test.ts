import { sunHeight, sunHours } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { along, awake, lean, mostly, phase, turning } from '../src/view/almanac.ts';

describe('le passage du temps', () => {
  it('une saison glisse vers la suivante sans aucun saut', () => {
    const ground = [10, 80, 60, 30];
    let was = along(ground, 0);
    for (let t = 0; t < 4; t += 0.005) {
      const v = along(ground, t);
      expect(Math.abs(v - was)).toBeLessThan(1.5);
      was = v;
    }
    expect(lean(1.2)).toBe(0);
    expect(lean(1.999)).toBeGreaterThan(0.99);
  });
  it('les arbres changent un à un, et tous ont fini à la fin', () => {
    const at = (turn: number) =>
      Array.from({ length: 100 }, (_, i) => turning(turn, i / 100).k).filter((k) => k > 0.5).length;
    expect(at(2.3)).toBe(0);
    expect(at(2.7)).toBeGreaterThan(20);
    expect(at(2.7)).toBeLessThan(80);
    expect(at(2.9999)).toBe(100);
    expect(mostly(3.1)).toBe(3);
    expect(mostly(3.8)).toBe(0);
  });
  it('les plantes ne sont redessinées que pendant qu’elles changent', () => {
    expect(phase(1.01)).toBe(phase(1.4));
    const seen = new Set(Array.from({ length: 1000 }, (_, i) => phase(1 + i / 1000)));
    expect(seen.size).toBeLessThan(24);
    expect(seen.size).toBeGreaterThan(12);
  });
  it('les jours raccourcissent en hiver et s’allongent en été', () => {
    const long = (t: number) => sunHours(t).set - sunHours(t).rise;
    expect(long(0.5)).toBeLessThan(9.5);
    expect(long(2.5)).toBeGreaterThan(16);
    for (const t of [0, 1, 2, 3.5]) {
      expect(sunHeight(12.8, t)).toBeGreaterThan(0.95);
      expect(sunHeight(0.8, t)).toBeLessThan(-0.95);
      let was = sunHeight(0, t);
      for (let h = 0; h <= 24; h += 0.05) {
        const v = sunHeight(h % 24, t);
        expect(Math.abs(v - was)).toBeLessThan(0.05);
        was = v;
      }
    }
  });
  it('la ville s’allume peu à peu le soir et s’endort peu à peu', () => {
    let was = awake(12);
    for (let h = 12; h < 36; h += 0.05) {
      const v = awake(h % 24);
      expect(Math.abs(v - was)).toBeLessThan(0.04);
      was = v;
    }
    // One room in two is lit at the height of the evening, hardly any in the small hours.
    expect(awake(20.8)).toBeGreaterThan(0.42);
    expect(awake(20.8)).toBeLessThan(0.6);
    expect(awake(1.5)).toBeLessThan(0.05);
    expect(awake(3)).toBeLessThan(0.05);
    expect(awake(7)).toBeGreaterThan(0.2);
    expect(awake(13)).toBeLessThan(0.1);
  });
});
