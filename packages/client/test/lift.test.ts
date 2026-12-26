import { MAX_H, SUMMIT } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { HS, lift } from '../../shared/src/relief.ts';
import { crags, ROUGH } from '../src/view/lift.ts';

/** Metres of a height of the picture: a cell is 14 metres wide. */
const metres = (h: number) => h * 14;
describe('hauteur des montagnes', () => {
  it('la plaine et les villes ne changent pas de hauteur, et tout reste dans l’ordre', () => {
    for (let h = 0; h <= 13; h++) expect(lift(h)).toBeCloseTo(h * HS);
    for (let h = 0; h < MAX_H; h++) expect(lift(h + 1)).toBeGreaterThan(lift(h));
  });
  it('un sommet domine les toits de plus de trois cents mètres', () => {
    expect(metres(lift(SUMMIT) - lift(4))).toBeGreaterThan(300);
  });
  it('la roche ne se brise qu’en altitude, et jamais au point de percer le ciel', () => {
    let most = 0,
      least = 0;
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 160; x++) {
        expect(crags(x, y, ROUGH)).toBe(0);
        const r = crags(x, y, SUMMIT);
        most = Math.max(most, r);
        least = Math.min(least, r);
      }
    expect(most).toBeLessThan(2.2);
    expect(least).toBeGreaterThan(-3);
    expect(most - least).toBeGreaterThan(1.5);
  });
});
