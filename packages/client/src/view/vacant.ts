/** What grows, or is left lying, on the empty plots of a town. Purely decorative: the server knows nothing about it. */
import type { Raw } from './build.ts';

type C = string;
const FLOWERS: C[][] = [
    ['#d9463a', '#e2683c', '#f4efe2'],
    ['#9a7fd0', '#b79be0', '#f4efe2'],
    ['#f2c84b', '#f7e08a', '#ffffff'],
    ['#e36a86', '#f3b3c3', '#ffffff'],
  ],
  GREENS: C[] = ['#5a9150', '#6b9c46', '#7cb255', '#4c8248'];
const shrub = (k: Raw, x: number, z: number, r: number, c: C) =>
  k.cyl(x, 0, z, r * 0.7, r, r * 0.6, c, 6).cyl(x, r * 0.6, z, r, r * 0.45, r * 0.6, c, 6);

/** Draws one empty cell. `street`: the plot touches a road. Local ground is at 0. */
export function vacant(k: Raw, street: boolean, winter: boolean) {
  const what = k.r();
  if (what < 0.2) {
    // Allotments: a shed, a water butt and rows that follow the season.
    k.box(0, 0, 0, 0.8, 0.012, 0.8, '#8a7452');
    for (let i = 0; i < 6; i++)
      if (i !== 3)
        k.box(
          -0.05,
          0.012,
          -0.32 + i * 0.13,
          0.62,
          winter ? 0.012 : 0.03 + (i % 3) * 0.016,
          0.06,
          winter ? '#7a6546' : k.pick(GREENS),
        );
    k.box(0.32, 0, -0.3, 0.16, 0.15, 0.16, k.pick(['#a97c55', '#5f8f7e', '#b5473c']))
      .gable(0.32, 0.15, -0.3, 0.19, 0.06, 0.19, '#5f666d', '#a97c55')
      .cyl(0.36, 0, -0.12, 0.03, 0.03, 0.07, '#3b7a9e', 7);
    for (const z of [-0.42, 0.42]) k.box(0, 0.03, z, 0.84, 0.01, 0.01, '#9b7450');
    if (!winter) for (let i = 0; i < 3; i++) k.box(-0.3 + i * 0.12, 0, 0.36, 0.008, 0.14, 0.008, '#9b7450');
  } else if (what < 0.42) {
    // Flower meadow.
    const p = k.pick(FLOWERS);
    for (let i = 0; i < 22; i++) {
      const a = k.r() * 6.283,
        d = Math.sqrt(k.r()) * 0.42,
        h = k.rng(0.03, 0.065);
      k.box(Math.sin(a) * d, 0, Math.cos(a) * d, 0.012, h, 0.012, '#7da052');
      if (!winter) k.box(Math.sin(a) * d, h, Math.cos(a) * d, 0.032, 0.018, 0.032, k.pick(p), { ry: a });
    }
  } else if (what < 0.62) {
    for (let i = 0; i < 4; i++) shrub(k, k.rng(-0.36, 0.36), k.rng(-0.36, 0.36), k.rng(0.05, 0.1), k.pick(GREENS));
    if (k.has(0.6)) k.tree(k.rng(-0.25, 0.25), k.rng(-0.25, 0.25), k.rng(1.3, 2), 0);
  } else if (what < 0.72) {
    // A field to play on: goals and worn grass.
    k.box(0, 0, 0, 0.62, 0.006, 0.84, '#9ac46c').box(0, 0.006, 0, 0.6, 0.002, 0.012, '#ffffff');
    for (const s of [-1, 1]) {
      for (const q of [-0.09, 0.09]) k.box(q, 0, s * 0.4, 0.012, 0.09, 0.012, '#ffffff');
      k.box(0, 0.09, s * 0.4, 0.192, 0.012, 0.012, '#ffffff');
      k.box(s * 0.36, 0, 0, 0.06, 0.03, 0.3, '#9b7450');
    }
  } else if (what < 0.82 && street) {
    // Gravel, parked cars, a hoarding.
    k.box(0, 0, 0, 0.84, 0.008, 0.84, '#c3bba8');
    for (let i = 0; i < 4; i++) {
      if (k.has(0.4)) continue;
      const x = -0.3 + i * 0.2,
        c = k.pick(['#c23b34', '#e9ecee', '#2f4f7d', '#3a3f45', '#8fa3ad', '#d9a441']);
      k.box(x, 0.02, 0.1, 0.1, 0.03, 0.21, c).box(x, 0.05, 0.09, 0.086, 0.034, 0.13, '#27323c', { top: c });
      for (const q of [-1, 1])
        for (const e of [-1, 1]) k.box(x + q * 0.043, 0.008, 0.1 + e * 0.062, 0.018, 0.034, 0.038, '#1d2024');
    }
    for (const x of [-0.16, 0.16]) k.box(x, 0, -0.32, 0.016, 0.2, 0.016, '#7a6a55');
    k.box(0, 0.12, -0.32, 0.46, 0.2, 0.02, '#f4f4f0').box(
      0,
      0.15,
      -0.306,
      0.4,
      0.14,
      0.006,
      k.pick(['#d8433b', '#1f6f8b', '#e8a321', '#2f7d57']),
      { glow: 0.15 },
    );
  } else if (what < 0.87 && !street) {
    // Hay bales between the swathes left by the mower.
    for (let i = 0; i < 4; i++) k.box(k.rng(-0.08, 0.08), 0, -0.3 + i * 0.2, k.rng(0.45, 0.75), 0.004, 0.05, '#a9b25a');
    for (let i = 0; i < 3; i++)
      k.cyl(k.rng(-0.3, 0.3), 0, k.rng(-0.3, 0.3), 0.07, 0.07, 0.09, '#d9bd6a', 10, { top: '#c9a94e' });
  } else {
    // A bench under a big tree: the smallest park there is.
    k.tree(0, -0.05, 2.3, 0);
    k.box(0, 0.04, 0.2, 0.2, 0.012, 0.05, '#9b6b42').box(0, 0, 0.2, 0.15, 0.04, 0.03, '#50575d');
    for (let i = 0; i < 5; i++) shrub(k, k.rng(-0.4, 0.4), -0.38, 0.05, k.pick(GREENS));
  }
}
