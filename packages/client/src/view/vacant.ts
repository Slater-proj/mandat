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
const shrub = (k: Raw, x: number, z: number, r: number, c: C) => k.bush(x, z, r, c);

const WOOD = '#8a6a48',
  EARTH = '#6b4c33',
  WORN = '#94835c';
/** Kitchen gardens shared by the street: beds of vegetables, a path between them, a low fence and a water butt. */
function allotment(k: Raw, winter: boolean) {
  const crops = ['#5f9a3f', '#7fb04a', '#4b8a4e', '#9bb84a', '#8a5a7a'];
  for (const x of [-0.27, 0, 0.27])
    for (const z of [-0.21, 0.21]) {
      k.box(x, 0, z, 0.2, 0.024, 0.34, EARTH);
      const crop = k.pick(crops),
        tall = k.rng(0.018, 0.05),
        rows = k.has(0.5) ? 2 : 3;
      if (winter && k.has(0.7)) continue;
      for (let r = 0; r < rows; r++)
        for (let i = 0; i < 6; i++)
          k.box(
            x + (r - (rows - 1) / 2) * 0.065,
            0.014,
            z - 0.14 + i * 0.056,
            0.03,
            tall * k.rng(0.7, 1.2),
            0.03,
            crop,
            {
              ry: i,
            },
          );
      // Beans climb on canes.
      if (k.has(0.3)) for (let i = 0; i < 4; i++) k.box(x, 0, z - 0.13 + i * 0.085, 0.006, 0.13, 0.006, WOOD);
    }
  k.cyl(0.42, 0, 0.42, 0.028, 0.028, 0.07, '#3f6f8f', 7);
  picket(k, 0.47);
}
/** Posts and two rails around a plot, open in the middle of its front. */
function picket(k: Raw, r: number) {
  for (const side of [0, 1, 2, 3]) {
    const flip = side % 2 === 1,
      at = side < 2 ? r : -r;
    for (let i = -3; i <= 3; i++) {
      const p = (i / 3) * r;
      k.box(flip ? at : p, 0, flip ? p : at, 0.012, 0.075, 0.012, WOOD);
    }
    const gate = side === 0 ? 0.1 : 0;
    for (const y of [0.03, 0.058])
      for (const h of gate ? [-1, 1] : [0]) {
        const long = gate ? r - gate : r * 2,
          mid = gate ? h * (gate + (r - gate) / 2) : 0;
        k.box(flip ? at : mid, y, flip ? mid : at, flip ? 0.006 : long, 0.01, flip ? long : 0.006, WOOD);
      }
  }
}
function bench(k: Raw, x: number, z: number, ry: number) {
  k.box(x, 0.022, z, 0.13, 0.008, 0.04, WOOD, { ry });
  k.box(x - Math.sin(ry) * 0.02, 0.03, z - Math.cos(ry) * 0.02, 0.13, 0.035, 0.006, WOOD, { ry });
  for (const s of [-1, 1])
    k.box(x + Math.cos(ry) * 0.05 * s, 0, z - Math.sin(ry) * 0.05 * s, 0.008, 0.022, 0.034, '#3b4045', { ry });
}
/** A short cut that feet have worn, with a bench in the shade and a bin. */
function shortcut(k: Raw) {
  // Trodden earth, just above the grass and edged by it, wider where people cut the corner.
  const n = 18;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    k.box(
      t * 0.92,
      0,
      Math.sin(t * 5) * 0.1,
      0.075,
      0.017 + (i % 3) * 0.0008,
      0.06 + Math.sin(i * 1.9) * 0.012,
      '#64793a',
      {
        top: WORN,
        ry: -Math.cos(t * 5) * 0.5,
      },
    );
  }
  k.tree(-0.22, -0.26, k.rng(1.4, 1.9), 0);
  if (k.has(0.6)) k.tree(0.28, 0.28, k.rng(1.2, 1.7), 0);
  bench(k, -0.08, -0.22, 0);
  k.cyl(0.06, 0, -0.22, 0.014, 0.016, 0.045, '#3f5a48', 7);
  for (let i = 0; i < 3; i++) shrub(k, k.rng(0.1, 0.42), k.rng(-0.42, -0.25), k.rng(0.03, 0.055), k.pick(GREENS));
}
/** Four fruit trees in a square, and what is needed to pick from them. */
function orchard(k: Raw) {
  for (const x of [-0.24, 0.24])
    for (const z of [-0.24, 0.24]) k.tree(x + k.rng(-0.04, 0.04), z + k.rng(-0.04, 0.04), k.rng(1.05, 1.4), 0);
  for (const s of [-1, 1]) k.box(0.09 + s * 0.02, 0, -0.2, 0.006, 0.19, 0.006, WOOD, { ry: 0.3 });
  for (let i = 1; i < 5; i++) k.box(0.09, i * 0.036, -0.2, 0.04, 0.005, 0.006, WOOD, { ry: 0.3 });
  for (const [x, z] of [
    [-0.05, 0.03],
    [0.03, 0.08],
  ])
    k.box(x, 0, z, 0.06, 0.03, 0.045, '#a9834f', { top: '#a8432f' });
}
/**
 * Draws one empty cell. Local ground is at 0. Nothing here has walls or a roof: it must never be taken for a building.
 * `lived`: people have their homes next to it. `urban`: something is built close by; elsewhere nobody wears a path.
 */
export function vacant(k: Raw, winter: boolean, lived = false, urban = true) {
  const use = k.r();
  if (lived && use < 0.2) return allotment(k, winter);
  if (urban && use < (lived ? 0.42 : 0.26)) return shortcut(k);
  if (lived && use < 0.54) return orchard(k);
  const what = k.r();
  if (what < 0.45) {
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
