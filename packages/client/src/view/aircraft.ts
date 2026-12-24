/** Airliners: a round fuselage, swept wings, engines in their pods. Nose towards +z, wheels near y = -0.05. */
import type { Kit } from './models.ts';
import { flap, loft } from './sculpt.ts';

const fin = (k: Kit, Y: number, half: number, c: string) => {
  for (const x of [-half, half])
    flap(
      k,
      [
        [x, Y + 0.036, -0.32],
        [x * 0.4, Y + 0.2, -0.45],
        [x * 0.4, Y + 0.2, -0.51],
        [x, Y + 0.036, -0.485],
      ],
      c,
    );
};
export function aircraft(k: Kit, kind: string): boolean {
  const Y = 0.055,
    R = 0.052;
  // The tail fin in the colour of the company: see 'locoMark' in works.ts.
  if (kind === 'linerMark') {
    fin(k, Y, 0.0055, '#ffffff');
    return true;
  }
  if (kind !== 'liner') return false;
  loft(
    k,
    [
      [0, Y - 0.012, 0.5, 0.004, 0.004],
      [0, Y - 0.008, 0.48, 0.022, 0.02],
      [0, Y - 0.002, 0.44, 0.04, 0.04],
      [0, Y, 0.38, R, R],
      [0, Y, 0.1, R, R],
      [0, Y, -0.2, R, R],
      [0, Y + 0.012, -0.36, 0.036, 0.038],
      [0, Y + 0.026, -0.47, 0.013, 0.016],
      [0, Y + 0.03, -0.5, 0.004, 0.005],
    ],
    (t, h) => (h > -0.35 ? (t > 0.62 && h < 0.3 && h > -0.2 ? '#e9eef1' : '#ffffff') : '#c4ced4'),
    14,
  );
  // Cockpit, then a line of windows on each side.
  for (const s of [-1, 1]) {
    k.box(s * 0.016, Y + 0.016, 0.449, 0.024, 0.013, 0.02, '#1d2a34');
    for (let i = 0; i < 24; i++)
      k.box(s * (R - 0.0012), Y + 0.008, 0.35 - i * 0.026, 0.003, 0.009, 0.01, '#26445a', 0.55);
    const wing = (
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      c0: number,
      c1: number,
      y0: number,
      y1: number,
      th: number,
      c: string,
    ) => {
      const p = (x: number, y: number, z: number) => [s * x, y, z],
        a = [p(x0, y0 + th, z0), p(x1, y1 + th * 0.3, z1), p(x1, y1 + th * 0.3, z1 - c1), p(x0, y0 + th, z0 - c0)],
        b = [p(x0, y0, z0), p(x1, y1, z1), p(x1, y1, z1 - c1), p(x0, y0, z0 - c0)];
      flap(k, a, c);
      flap(k, b, '#b7c2c9');
      flap(k, [a[0], a[1], b[1], b[0]], c);
      flap(k, [a[3], a[2], b[2], b[3]], '#9fabb3');
    };
    wing(0.03, 0.5, 0.13, -0.13, 0.19, 0.055, Y - 0.028, Y + 0.012, 0.012, '#e6ebee');
    wing(0.5, 0.515, -0.13, -0.165, 0.055, 0.03, Y + 0.012, Y + 0.056, 0.003, '#d8433b');
    wing(0.008, 0.18, -0.37, -0.45, 0.085, 0.036, Y + 0.022, Y + 0.034, 0.006, '#e6ebee');
    loft(
      k,
      [
        [s * 0.18, Y - 0.042, 0.13, 0.021, 0.021],
        [s * 0.18, Y - 0.042, 0.11, 0.025, 0.025],
        [s * 0.18, Y - 0.04, 0.04, 0.022, 0.022],
        [s * 0.18, Y - 0.038, 0.0, 0.011, 0.011],
      ],
      (t) => (t < 0.1 ? '#2b3238' : '#dfe5e8'),
      10,
    );
    k.box(s * 0.18, Y - 0.026, 0.05, 0.006, 0.026, 0.07, '#cfd6da');
  }
  fin(k, Y, 0.004, '#d8433b');
  return true;
}
