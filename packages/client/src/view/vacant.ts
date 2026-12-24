/** What grows on the empty plots of a town. Purely decorative: the server knows nothing about it. */
import type { Raw } from './build.ts';

type C = string;
const FLOWERS: C[][] = [
    ['#d9463a', '#e2683c', '#f4efe2'],
    ['#9a7fd0', '#b79be0', '#f4efe2'],
    ['#f2c84b', '#f7e08a', '#ffffff'],
    ['#e36a86', '#f3b3c3', '#ffffff'],
  ],
  GREENS: C[] = ['#5a9150', '#6b9c46', '#7cb255', '#4c8248'];
const shrub = (k: Raw, x: number, z: number, r: number, c: C) => k.bush(x, z, r, c);

/**
 * Draws one empty cell. Local ground is at 0. Only plants that came by themselves: no path, no bench, nothing that could
 * be taken for something the mayor has built.
 */
export function vacant(k: Raw, winter: boolean) {
  const what = k.r();
  if (what < 0.5) {
    // Flower meadow.
    const p = k.pick(FLOWERS);
    for (let i = 0; i < 22; i++) {
      const a = k.r() * 6.283,
        d = Math.sqrt(k.r()) * 0.46,
        h = k.rng(0.02, 0.05);
      k.box(Math.sin(a) * d, 0, Math.cos(a) * d, 0.008, h, 0.008, '#7da052', { ry: a });
      if (!winter) k.box(Math.sin(a) * d, h, Math.cos(a) * d, 0.02, 0.012, 0.02, k.pick(p), { ry: a });
    }
  } else {
    for (let i = 0; i < 3; i++) shrub(k, k.rng(-0.36, 0.36), k.rng(-0.36, 0.36), k.rng(0.03, 0.07), k.pick(GREENS));
    if (k.has(0.35)) k.tree(k.rng(-0.25, 0.25), k.rng(-0.25, 0.25), k.rng(1.1, 1.8), 0);
  }
}
