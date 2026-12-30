import { STYLES } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { PAINT, still, stillOf } from '../src/view/fleet.ts';
import { MOODS, moodOf, washOf } from '../src/view/moods.ts';

const STILLS = ['sedan', 'hatch', 'suv', 'sport', 'city', 'estate', 'mpv', 'grand'] as const;
describe('couleurs des quartiers', () => {
  it('chaque style a plusieurs gammes, faites de vraies couleurs', () => {
    expect(MOODS.length).toBe(STYLES.length);
    for (const l of MOODS) {
      expect(l.length).toBeGreaterThan(3);
      for (const m of l) {
        for (const c of [...m.wall, ...m.roof, ...m.trim]) expect(c).toMatch(/^#[0-9a-f]{6}$/);
        expect(m.wall.length).toBeGreaterThan(3);
        for (const c of m.brick ?? []) expect(m.wall).toContain(c);
        // A roof and a wall of the same paint would need two materials.
        expect(m.roof.some((c) => m.wall.includes(c))).toBe(false);
      }
    }
  });
  it('les voisins se ressemblent, les quartiers non', () => {
    const at = (x: number, y: number, g = x * 31 + y * 977) => moodOf({ x, y, g, city: 0 }, 5);
    let same = 0,
      all = 0;
    for (let y = 0; y < 159; y++)
      for (let x = 0; x < 159; x++) {
        all++;
        if (at(x, y) === at(x + 1, y)) same++;
      }
    expect(same / all).toBeGreaterThan(0.75);
    const seen = [0, 0, 0, 0, 0];
    for (let y = 8; y < 160; y += 16) for (let x = 8; x < 160; x += 16) seen[at(x, y)]++;
    // A hundred districts: every mood finds its place, none takes the town over.
    expect(Math.min(...seen)).toBeGreaterThan(7);
    expect(Math.max(...seen)).toBeLessThan(40);
  });
  it('la nuance d’un bâtiment reste une nuance', () => {
    const l = Array.from({ length: 500 }, (_, g) => washOf({ g }));
    for (const c of l.flat()) {
      expect(c).toBeGreaterThan(0.87);
      expect(c).toBeLessThan(1.12);
    }
    expect(new Set(l.map(String)).size).toBeGreaterThan(490);
  });
});
describe('voitures à l’arrêt', () => {
  it('sont celles des routes : quatre roues au sol, des vitres, une peinture', () => {
    for (const k of [...STILLS, 'lorry'] as const) {
      const l = still(k),
        y = l.flatMap((t) => t.v.map((v) => v[1]));
      expect(Math.min(...y)).toBeCloseTo(0, 2);
      expect(l.some((t) => !t.c)).toBe(true);
      expect(new Set(l.map((t) => t.c)).size).toBeGreaterThan(4);
      // There may be hundreds of them in a town.
      if (k !== 'lorry') expect(l.length).toBeLessThan(1400);
    }
    expect(new Set(Array.from({ length: 100 }, (_, i) => stillOf(i / 100))).size).toBe(STILLS.length);
    expect(new Set(PAINT).size).toBeGreaterThan(12);
  });
});
