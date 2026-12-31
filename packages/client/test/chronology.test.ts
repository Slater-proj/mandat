import { describe, expect, it } from 'vitest';
import { film, pave, risen } from '../src/ui/chronology.ts';

const lots = [
  { id: 1, born: 0, x: 5, y: 5 },
  { id: 2, born: 0, x: 9, y: 5 },
  { id: 3, born: 240, x: 5, y: 9 },
  { id: 4, born: 250, x: 1, y: 5 },
];
describe('le film de la ville', () => {
  it('suit l’ordre de construction, du centre vers les bords, et finit aujourd’hui', () => {
    const f = film(lots, [5, 5], 480),
      l = [1, 2, 3, 4].map((id) => f.at.get(id)!);
    expect(l).toEqual([...l].sort((a, b) => a - b));
    expect(l[0]).toBe(0);
    expect(l[3]).toBeLessThan(0.95);
    expect(f.dayAt(0)).toBe(0);
    expect(f.dayAt(1)).toBe(480);
    // The clock never goes back.
    let was = -1;
    for (let p = 0; p <= 1; p += 0.01) {
      expect(f.dayAt(p)).toBeGreaterThanOrEqual(was);
      was = f.dayAt(p);
    }
  });
  it('laisse passer les années calmes', () => {
    const f = film(lots, [5, 5], 480);
    // Ten years without a site take part of the film, not all of it.
    expect(f.at.get(3)! - f.at.get(2)!).toBeGreaterThan(0.2);
    expect(f.at.get(3)! - f.at.get(2)!).toBeLessThan(0.6);
  });
  it('trace la route avant la maison qu’elle dessert', () => {
    // A street of ten cells from the town hall, a house at its end, a lane that serves nobody.
    const roads = new Set([...Array(10).keys(), 105, 205]),
      at = pave(roads, [0], (c) => (c === 0 ? 0 : c === 9 ? 0.5 : c === 4 ? 0.2 : Infinity), 100);
    expect(at.size).toBe(12);
    for (let c = 1; c < 10; c++) expect(at.get(c)!).toBeGreaterThanOrEqual(at.get(c - 1)!);
    expect(at.get(2)).toBe(0.2);
    expect(at.get(7)).toBe(0.5);
    expect(at.get(105)).toBe(at.get(5));
    expect(at.get(205)).toBe(at.get(105));
  });
  it('une tour sort de terre basse, puis gagne ses étages', () => {
    expect(risen(0.1, 0.2, 12)).toBe(0);
    expect(risen(0.215, 0.2, 12)).toBeLessThan(0.3);
    expect(risen(0.4, 0.2, 12)).toBe(1);
    expect(risen(0.215, 0.2, 2)).toBe(1);
  });
  it('une ville vide ne casse rien', () => {
    const f = film([], [0, 0], 10);
    expect(f.dayAt(0.5)).toBe(10);
  });
});
