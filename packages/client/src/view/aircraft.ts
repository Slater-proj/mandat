/** Airliners: a round fuselage, swept wings, engines in their pods. Nose towards +z, wheels near y = -0.05. */
import * as T from 'three';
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
/** One wheel or a pair on its leg, touching the ground at `y`. */
const leg = (k: Kit, x: number, y: number, z: number, h: number, r = 0.011) => {
  k.box(x, y + r, z, 0.005, h, 0.005, '#aab4b9');
  for (const s of [-1, 1])
    k.add(new T.CylinderGeometry(r, r, 0.007, 14).rotateZ(Math.PI / 2).translate(x + s * 0.006, y + r, z), '#1b1d21');
};
/** Amphibious water bomber: the hull of a boat, a high straight wing, two propellers, floats at the tips. Origin under the keel. */
function pelican(k: Kit) {
  const YELLOW = '#f2c12e',
    RED = '#d63427',
    Y = 0.075;
  loft(
    k,
    [
      [0, Y + 0.012, 0.385, 0.006, 0.006],
      [0, Y + 0.01, 0.365, 0.028, 0.026],
      [0, Y + 0.008, 0.31, 0.046, 0.044],
      [0, Y + 0.01, 0.22, 0.054, 0.056],
      [0, Y + 0.012, 0.05, 0.056, 0.06],
      [0, Y + 0.016, -0.08, 0.053, 0.055],
      [0, Y + 0.034, -0.24, 0.034, 0.038],
      [0, Y + 0.05, -0.37, 0.016, 0.022],
      [0, Y + 0.056, -0.4, 0.004, 0.006],
    ],
    // Red belly and cheat line on yellow, as seen from any forest.
    (_, h) => (h < -0.55 ? RED : h > 0.05 && h < 0.42 ? RED : YELLOW),
    16,
  );
  // Keel and step of the hull, cockpit, nose hatch, side door.
  k.box(0, 0.012, 0.16, 0.014, 0.02, 0.3, RED).box(0, 0.018, -0.02, 0.05, 0.012, 0.06, RED);
  for (const s of [-1, 1]) {
    k.box(s * 0.017, Y + 0.042, 0.305, 0.03, 0.018, 0.034, '#1d2a34').box(
      s * 0.041,
      Y + 0.036,
      0.28,
      0.008,
      0.016,
      0.036,
      '#1d2a34',
    );
    k.box(s * 0.0545, Y + 0.016, -0.03, 0.003, 0.044, 0.03, '#c9a01f');
    // Mouths that scoop, either side of the keel.
    k.box(s * 0.028, 0.026, 0.03, 0.012, 0.006, 0.03, '#33373b');
  }
  // Wing on its pylon, red tips and flaps, floats on their struts.
  const y = Y + 0.092;
  k.box(0, Y + 0.05, 0.07, 0.05, 0.045, 0.16, YELLOW);
  const slab = (x0: number, x1: number, c: string) => {
    const g = new T.CylinderGeometry(1, 1, 1, 18, 1).rotateZ(Math.PI / 2).scale(x1 - x0, 0.0105, 0.078);
    k.add(g.translate((x0 + x1) / 2, y, 0.07), c);
  };
  slab(-0.45, 0.45, YELLOW);
  for (const s of [-1, 1]) {
    slab(Math.min(s * 0.45, s * 0.56), Math.max(s * 0.45, s * 0.56), RED);
    k.box(s * 0.32, y - 0.003, -0.012, 0.26, 0.003, 0.014, '#c9a01f');
    loft(
      k,
      [
        [s * 0.5, 0.075, 0.13, 0.004, 0.004],
        [s * 0.5, 0.072, 0.1, 0.013, 0.013],
        [s * 0.5, 0.072, 0.04, 0.014, 0.014],
        [s * 0.5, 0.076, -0.03, 0.003, 0.004],
      ],
      YELLOW,
      10,
    );
    for (const z of [0.045, 0.095]) k.box(s * 0.5, 0.08, z, 0.004, y - 0.085, 0.006, '#aab4b9');
    // Engine, its spinner, and the disc of its propeller.
    loft(
      k,
      [
        [s * 0.17, y + 0.006, 0.225, 0.014, 0.014],
        [s * 0.17, y + 0.004, 0.2, 0.026, 0.027],
        [s * 0.17, y + 0.004, 0.08, 0.026, 0.028],
        [s * 0.17, y + 0.006, -0.03, 0.008, 0.01],
      ],
      (t) => (t < 0.1 ? '#59636a' : YELLOW),
      12,
    );
    k.add(new T.ConeGeometry(0.012, 0.024, 12).rotateX(Math.PI / 2).translate(s * 0.17, y + 0.006, 0.24), '#d5dadd');
    for (let i = 0; i < 4; i++) {
      const g = new T.BoxGeometry(0.011, 0.074, 0.003);
      g.rotateY(0.5);
      g.translate(0, 0.043, 0);
      g.rotateZ((i * Math.PI) / 2 + 0.4);
      k.add(g.translate(s * 0.17, y + 0.006, 0.236), i % 2 ? '#33373b' : '#3b4046');
    }
    k.box(s * 0.196, y - 0.006, 0.17, 0.006, 0.009, 0.03, '#33373b');
  }
  // Tall fin, tailplane half way up.
  flap(
    k,
    [
      [0, Y + 0.075, -0.24],
      [0, Y + 0.225, -0.345],
      [0, Y + 0.225, -0.415],
      [0, Y + 0.05, -0.415],
    ],
    RED,
  );
  k.box(0, Y + 0.06, -0.33, 0.009, 0.16, 0.055, RED);
  for (const s of [-1, 1])
    flap(
      k,
      [
        [0, Y + 0.142, -0.3],
        [s * 0.185, Y + 0.142, -0.325],
        [s * 0.185, Y + 0.142, -0.385],
        [0, Y + 0.142, -0.4],
      ],
      YELLOW,
    );
}
export function aircraft(k: Kit, kind: string, mark = '#d8433b'): boolean {
  const Y = 0.055,
    R = 0.052;
  if (kind === 'plane') {
    pelican(k);
    return true;
  }
  // On the ground: legs down, blocks behind the wheels.
  if (kind === 'planeDown') {
    k.add(new T.BoxGeometry(0.0001, 0.0001, 0.0001), '#ffffff');
    for (const s of [-1, 1]) {
      leg(k, s * 0.062, -0.03, 0.02, 0.05, 0.017);
      k.box(s * 0.062, -0.03, 0.048, 0.02, 0.008, 0.012, '#d9a53a');
    }
    leg(k, 0, -0.03, 0.29, 0.06, 0.012);
    return true;
  }
  // Its wheels, down on the ground and on the approach.
  if (kind === 'linerLegs' || kind === 'linerDown') {
    if (kind === 'linerDown') {
      aircraft(k, 'liner');
      fin(k, 0.055, 0.0055, mark);
    }
    leg(k, 0, -0.045, 0.36, 0.06, 0.012);
    for (const s of [-1, 1]) leg(k, s * 0.05, -0.045, -0.02, 0.06, 0.015);
    return true;
  }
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
