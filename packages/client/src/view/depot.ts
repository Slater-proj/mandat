import type { Raw } from './build.ts';

const WOOD = '#c99f5f',
  RUST = '#a4532f';
/** Colour of the firm that works from each yard, by building. Kept up to date with the list of firms. */
export const PAINTS = new Map<number, string>();
/** Shed in the colours of the firm, gantry, containers, steel, sand and bricks: everything a morning needs. */
export function depot(k: Raw, paint: string): number[][] {
  k.box(-0.2, 0.02, -0.24, 0.5, 0.26, 0.4, '#dfe3e1', { top: '#9aa6a8' });
  k.box(-0.2, 0.24, -0.24, 0.515, 0.05, 0.415, paint);
  for (const x of [-0.33, -0.09]) k.box(x, 0.02, -0.036, 0.17, 0.17, 0.012, '#4a545b', { top: '#4a545b' });
  k.box(-0.2, 0.29, -0.24, 0.52, 0.012, 0.42, '#7e8b8f');
  // The office, in a cabin on top of another one.
  k.box(0.24, 0.02, -0.33, 0.26, 0.12, 0.14, '#f1f3f1', { win: { k: 1, u: 2, v: 1 } });
  k.box(0.24, 0.145, -0.33, 0.26, 0.12, 0.14, paint, { win: { k: 1, u: 2, v: 1 }, top: '#e4e8e6' });
  // Gantry over the steel.
  for (const x of [-0.42, 0.02]) for (const z of [0.14, 0.42]) k.box(x, 0.02, z, 0.016, 0.3, 0.016, '#e8b23a');
  for (const z of [0.14, 0.42]) k.box(-0.2, 0.31, z, 0.46, 0.018, 0.018, '#e8b23a');
  k.box(-0.12, 0.325, 0.28, 0.022, 0.022, 0.3, '#e8b23a').box(-0.12, 0.2, 0.28, 0.006, 0.13, 0.006, '#33373b');
  for (let i = 0; i < 5; i++) k.box(-0.3 + i * 0.05, 0.02, 0.28, 0.026, 0.022, 0.24, i % 2 ? RUST : '#b9623a');
  for (let i = 0; i < 4; i++) k.box(-0.27 + i * 0.05, 0.043, 0.28, 0.026, 0.02, 0.22, i % 2 ? '#b9623a' : RUST);
  // Sand and gravel between their walls, bricks and planks beside.
  for (const [z, c] of [
    [-0.1, '#d3bd8a'],
    [0.06, '#8f8b84'],
  ] as const) {
    k.box(0.42, 0.02, z - 0.08, 0.13, 0.09, 0.014, '#a9a59b');
    k.cyl(0.41, 0.02, z, 0.062, 0.008, 0.075, c, 9);
  }
  k.box(0.42, 0.02, 0.14, 0.13, 0.09, 0.014, '#a9a59b');
  for (let i = 0; i < 3; i++) k.box(0.43, 0.02 + i * 0.03, 0.3 + (i % 2) * 0.006, 0.09, 0.027, 0.1, '#b5563f');
  for (let i = 0; i < 4; i++) k.box(0.43, 0.02 + i * 0.014, 0.42, 0.1, 0.012, 0.09, i % 2 ? WOOD : '#d8b27a');
  // The excavator, washed, waits near the gate.
  k.box(0.2, 0.02, 0.28, 0.05, 0.03, 0.17, '#2b2f34').box(0.28, 0.02, 0.28, 0.05, 0.03, 0.17, '#2b2f34');
  k.box(0.24, 0.05, 0.27, 0.12, 0.05, 0.14, '#e8a321').box(0.215, 0.1, 0.3, 0.055, 0.055, 0.06, '#26323d');
  k.box(0.27, 0.09, 0.37, 0.018, 0.022, 0.1, '#e8a321').box(0.27, 0.03, 0.42, 0.018, 0.075, 0.018, '#e8a321');
  k.box(0.27, 0.02, 0.41, 0.045, 0.03, 0.035, '#3a3f45');
  return [];
}
