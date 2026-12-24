/** Cabins, skis and groomers: the parts of a ski resort that move. Placed by alps.ts. */
import * as T from 'three';
import type { Kit } from './models.ts';

/** First number of the visitors from other towns: they have no file here. */
export const GUEST = 1e9;
const STEEL = '#8d999f';
/** Parts that move, drawn once. */
export function hauling(q: Kit, k: string): boolean {
  switch (k) {
    case 'telecab':
      // Hangs below the origin, which is the rope.
      q.box(0, -0.3, 0, 0.13, 0.05, 0.17, '#ffffff')
        .box(0, -0.25, 0, 0.126, 0.085, 0.166, '#2b3b48', 0.12)
        .box(0, -0.165, 0, 0.134, 0.016, 0.174, '#ffffff')
        .box(0, -0.15, 0, 0.018, 0.15, 0.018, STEEL)
        .box(0, -0.012, 0, 0.026, 0.024, 0.08, '#59636a');
      for (const s of [-1, 1])
        for (const w of [-1, 1]) q.box(s * 0.061, -0.25, w * 0.081, 0.01, 0.085, 0.01, '#ffffff');
      // Skis in their rack, outside the door.
      for (let i = 0; i < 3; i++) q.box(0.069, -0.285, -0.03 + i * 0.022, 0.006, 0.11, 0.008, '#e2683c');
      return true;
    case 'skis':
      for (const s of [-1, 1]) {
        q.box(s * 0.013, 0, 0.004, 0.0085, 0.003, 0.116, '#ffffff');
        q.box(s * 0.013, 0.002, 0.063, 0.0075, 0.003, 0.012, '#ffffff');
        // Poles, planted outwards and trailing.
        const g = new T.CylinderGeometry(0.0013, 0.0013, 0.078, 4);
        g.rotateX(-0.75);
        g.rotateZ(s * -0.25);
        g.translate(s * 0.042, 0.04, -0.012);
        q.add(g, '#39424a');
      }
      return true;
    case 'board':
      q.box(0, 0, 0, 0.021, 0.003, 0.108, '#ffffff').box(0, 0.002, 0.056, 0.018, 0.003, 0.01, '#ffffff');
      return true;
    case 'groomer':
      for (const s of [-1, 1]) {
        q.box(s * 0.105, 0, 0, 0.085, 0.05, 0.4, '#23272b').box(s * 0.105, 0.05, 0, 0.08, 0.008, 0.34, '#3a4046');
        for (let i = 0; i < 9; i++) q.box(s * 0.105, 0.001, -0.19 + i * 0.047, 0.088, 0.056, 0.01, '#4b5359');
      }
      q.box(0, 0.045, -0.02, 0.16, 0.06, 0.34, '#d8392f')
        .box(0, 0.105, 0.07, 0.17, 0.09, 0.13, '#22313d', 0.25)
        .box(0, 0.195, 0.07, 0.178, 0.014, 0.14, '#d8392f')
        .box(0, 0.209, 0.12, 0.13, 0.014, 0.014, '#fff3c4', 1)
        .box(0, 0.105, -0.12, 0.13, 0.045, 0.12, '#b52d25')
        // Blade in front, tiller and its comb behind.
        .box(0, 0.004, 0.27, 0.36, 0.075, 0.016, '#c9ced1')
        .box(0, 0.03, 0.235, 0.12, 0.02, 0.06, '#59636a')
        .box(0, 0.004, -0.27, 0.36, 0.03, 0.07, '#39424a')
        .box(0, 0.001, -0.32, 0.36, 0.008, 0.035, '#f0a02c');
      return true;
  }
  return false;
}
