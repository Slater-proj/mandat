import { CELLS, idx, MAP } from '@mandat/shared';
import { describe, expect, it } from 'vitest';
import { currents } from '../src/view/drift.ts';

/** Dry land with a river three cells wide from the west, that widens before it leaves in the east. */
function valley() {
  const h = new Uint8Array(CELLS).fill(6);
  for (let x = 0; x < MAP; x++) for (let y = -1; y <= 1 + (x > MAP - 20 ? 4 : 0); y++) h[idx(x, 60 + y)] = 1;
  return h;
}
describe('courant d’une rivière', () => {
  it('va vers l’embouchure la plus large, et sort de la carte', () => {
    const { u, w } = currents(valley());
    for (const x of [0, 10, 70, MAP - 30, MAP - 1]) expect(u[idx(x, 60)]).toBeGreaterThan(0.6);
    expect(Math.hypot(u[idx(70, 60)], w[idx(70, 60)])).toBeCloseTo(1, 5);
    expect(u[idx(70, 90)]).toBe(0);
  });
  it('un lac fermé n’a pas de courant', () => {
    const h = new Uint8Array(CELLS).fill(6);
    for (let y = 40; y < 50; y++) for (let x = 40; x < 50; x++) h[idx(x, y)] = 1;
    const { u, w } = currents(h);
    expect(u.every((v) => !v) && w.every((v) => !v)).toBe(true);
  });
});
