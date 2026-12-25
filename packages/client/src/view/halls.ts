/** Town halls, as each mayor wants theirs: six shapes, eight stones, eight roofs, and what stands on the square. */
import { CABIN, HALL_ROOFS, HALL_WALLS, hallLook } from '@mandat/shared';
import * as T from 'three';
import type { Kit } from './models.ts';

/** Flower beds, from the heart to the rim. */
const BLOOMS = ['#f4efe2', '#f2c84b', '#d9566a'];

const TRIM = '#fbf5e6',
  GLASS = '#48607a',
  STEP = '#e4ddcc';
const dome = (k: Kit, x: number, y: number, z: number, r: number, c: string, tall = 1) => {
  const g = new T.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, tall, 1);
  g.translate(x, y, z);
  k.add(g, c);
};
const clock = (k: Kit, x: number, y: number, z: number, s: number) => {
  k.box(x, y, z, s, s, 0.012, '#fffbe8', 1)
    .box(x, y + s * 0.5, z + 0.008, s * 0.09, s * 0.36, 0.006, '#2b2f35')
    .box(x + s * 0.13, y + s * 0.46, z + 0.008, s * 0.26, s * 0.08, 0.006, '#2b2f35');
};
/** A mast with its ball, and a cloth caught in the wind: waves that grow away from the mast, the same on both faces. */
const flag = (k: Kit, x: number, y: number, z: number) => {
  k.cyl(x, y, z, 0.008, 0.005, 0.37, '#e4e6e6', 12).add(
    new T.SphereGeometry(0.011, 12, 8).translate(x, y + 0.375, z),
    '#d9a53a',
  );
  const N = 5,
    wide = 0.06,
    at = (u: number) => {
      const s = u / 0.18;
      return [x + 0.006 + u * 0.97, y + 0.345 - s * s * 0.012, z + Math.sin(u * 46) * 0.017 * Math.min(1, s * 1.6)];
    };
  ['#2747a0', '#ffffff', '#d8362f'].forEach((c, i) => {
    const p: number[] = [],
      n: number[] = [];
    for (let j = 0; j < N; j++) {
      const [a, b] = [at((i + j / N) * wide), at((i + (j + 1) / N) * wide)],
        l = Math.hypot(b[0] - a[0], b[2] - a[2]),
        side = [-(b[2] - a[2]) / l, 0, (b[0] - a[0]) / l],
        [A, B, C, D] = [a, b, [b[0], b[1] - 0.12, b[2]], [a[0], a[1] - 0.12, a[2]]];
      for (const s of [1, -1])
        for (const q of s > 0 ? [A, D, C, A, C, B] : [A, C, D, A, B, C]) {
          p.push(q[0] + side[0] * s * 0.0008, q[1], q[2] + side[2] * s * 0.0008);
          n.push(side[0] * s, 0, side[2] * s);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    g.userData.round = true;
    k.add(g, c);
  });
};
/** The founder of the town in bronze, coat to the knees, a plan rolled in one hand, the other showing where it all goes. */
const founder = (k: Kit, x: number, y: number, z: number, c: string) => {
  const limb = (a: [number, number, number], b: [number, number, number], r0: number, r1: number) => {
      const A = new T.Vector3(...a),
        d = new T.Vector3(...b).sub(A),
        g = new T.CylinderGeometry(r1, r0, d.length(), 12);
      g.translate(0, d.length() / 2, 0);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
      k.add(g.translate(x + a[0], y + a[1], z + a[2]), c);
    },
    ball = (u: number, v: number, w: number, r: number, sy = 1) =>
      k.add(new T.SphereGeometry(r, 14, 10).scale(1, sy, 1).translate(x + u, y + v, z + w), c);
  for (const s of [-1, 1]) {
    limb([s * 0.014, 0.004, s * 0.006], [s * 0.012, 0.09, 0], 0.0085, 0.012);
    k.box(x + s * 0.014, y, z + s * 0.006 + 0.006, 0.013, 0.008, 0.03, c);
  }
  // Coat, chest, shoulders, collar, head and hat.
  limb([0, 0.062, 0], [0, 0.128, 0], 0.031, 0.0215);
  limb([0, 0.124, 0], [0, 0.182, 0], 0.0215, 0.0285);
  for (const s of [-1, 1]) ball(s * 0.0245, 0.18, 0, 0.0115);
  ball(0, 0.183, 0, 0.026, 0.42);
  limb([0, 0.186, 0], [0, 0.203, 0.001], 0.0105, 0.009);
  ball(0, 0.216, 0.002, 0.0145, 1.2);
  k.cyl(x, y + 0.224, z + 0.001, 0.022, 0.0215, 0.003, c, 16).cyl(
    x,
    y + 0.226,
    z + 0.001,
    0.0145,
    0.0125,
    0.016,
    c,
    14,
  );
  limb([0.029, 0.178, 0], [0.056, 0.168, 0.026], 0.0092, 0.0078);
  limb([0.056, 0.168, 0.026], [0.074, 0.182, 0.062], 0.0076, 0.0056);
  ball(0.0755, 0.183, 0.065, 0.0068);
  limb([-0.03, 0.178, 0], [-0.038, 0.132, 0.004], 0.0092, 0.0078);
  limb([-0.038, 0.132, 0.004], [-0.026, 0.112, 0.034], 0.0076, 0.006);
  limb([-0.044, 0.108, 0.036], [-0.006, 0.116, 0.036], 0.0052, 0.0052);
};
const stairs = (k: Kit, z: number, w: number) => {
  for (let i = 0; i < 3; i++) k.box(0, 0.02 + i * 0.04, z - i * 0.05, w, 0.04, 0.1, STEP);
};
/** Row of columns along the front. */
const columns = (k: Kit, n: number, w: number, y: number, z: number, h: number, r = 0.024) => {
  for (let i = 0; i < n; i++) k.cyl(-w / 2 + (i * w) / (n - 1), y, z, r, r * 0.88, h, '#ffffff', 8);
};
export function hall(k: Kit, look: number, regime: number) {
  const { shape, wall, roof, yard } = hallLook(look),
    W = HALL_WALLS[wall],
    R = HALL_ROOFS[roof];
  k.box(0, -1.2, 0, 1.96, 1.22, 1.96, '#d9d4c6');
  switch (shape) {
    case 1: {
      // Belfry of the north: brick, stepped gables, one tall tower.
      k.box(0.12, 0.02, -0.28, 1.3, 0.1, 0.92, STEP).box(0.12, 0.12, -0.3, 1.2, 0.62, 0.72, W);
      k.windows(0.12, 0.14, -0.3, 1.2, 0.72, 2, 0.3, 8, 4, GLASS, 0.52).hip(
        0.12,
        0.74,
        -0.3,
        1.26,
        0.34,
        0.78,
        R,
        0.62,
      );
      for (const x of [-0.22, 0.2, 0.6]) {
        k.box(x, 0.74, 0.05, 0.24, 0.12, 0.06, W)
          .box(x, 0.86, 0.05, 0.16, 0.09, 0.06, W)
          .box(x, 0.95, 0.05, 0.08, 0.07, 0.06, W);
        k.box(x, 0.77, 0.084, 0.07, 0.1, 0.006, GLASS, 0.5);
      }
      k.box(-0.62, 0.02, -0.06, 0.34, 1.34, 0.34, W);
      for (const y of [0.45, 0.8]) k.box(-0.62, y, 0.112, 0.07, 0.16, 0.008, GLASS, 0.4);
      k.box(-0.62, 1.34, -0.06, 0.4, 0.05, 0.4, TRIM).box(-0.62, 1.39, -0.06, 0.28, 0.2, 0.28, W);
      clock(k, -0.62, 1.12, 0.115, 0.17);
      k.hip(-0.62, 1.59, -0.06, 0.34, 0.42, 0.34, R, 0.04);
      flag(k, -0.62, 1.98, -0.06);
      break;
    }
    case 2: {
      // Castle: round towers, slate cones, a moat bridge of stone.
      k.box(0, 0.02, -0.26, 1.2, 0.66, 0.74, W).windows(0, 0.08, -0.26, 1.2, 0.74, 2, 0.3, 7, 4, GLASS, 0.46);
      k.hip(0, 0.68, -0.26, 1.26, 0.42, 0.8, R, 0.55);
      for (const [x, z, h] of [
        [-0.66, 0.12, 0.98],
        [0.66, 0.12, 0.98],
        [-0.66, -0.64, 0.86],
        [0.66, -0.64, 0.86],
      ]) {
        k.cyl(x, 0.02, z, 0.17, 0.155, h, W, 14)
          .cyl(x, h, z, 0.18, 0.18, 0.05, TRIM, 14)
          .cyl(x, h + 0.05, z, 0.19, 0.005, 0.42, R, 14);
        for (const y of [0.3, 0.6]) k.box(x, y, z + 0.158, 0.05, 0.11, 0.012, GLASS, 0.5);
      }
      k.box(0, 0.02, 0.14, 0.34, 0.86, 0.1, W).gable(0, 0.88, 0.14, 0.38, 0.2, 0.12, R);
      clock(k, 0, 0.64, 0.192, 0.14);
      k.box(0, 0.02, 0.196, 0.14, 0.24, 0.01, '#5a3d28');
      flag(k, 0, 1.08, -0.26);
      break;
    }
    case 3: {
      // Capitol: wide portico under a dome on a drum.
      k.box(0, 0.02, -0.2, 1.62, 0.12, 1.06, STEP).box(0, 0.14, -0.26, 1.5, 0.56, 0.76, W);
      k.windows(0, 0.16, -0.26, 1.5, 0.76, 2, 0.27, 10, 5, GLASS, 0.48).box(0, 0.7, -0.26, 1.56, 0.05, 0.82, TRIM);
      k.box(0, 0.14, 0.2, 0.72, 0.03, 0.2, STEP);
      columns(k, 6, 0.62, 0.17, 0.25, 0.48);
      k.box(0, 0.65, 0.2, 0.74, 0.06, 0.22, TRIM).gable(0, 0.71, 0.2, 0.76, 0.17, 0.22, TRIM);
      k.cyl(0, 0.75, -0.26, 0.33, 0.33, 0.1, TRIM, 20).cyl(0, 0.85, -0.26, 0.28, 0.28, 0.2, W, 20);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        k.cyl(Math.sin(a) * 0.3, 0.85, -0.26 + Math.cos(a) * 0.3, 0.014, 0.014, 0.2, '#ffffff', 5);
      }
      k.cyl(0, 1.05, -0.26, 0.33, 0.33, 0.03, TRIM, 20);
      dome(k, 0, 1.08, -0.26, 0.29, R, 1.12);
      k.cyl(0, 1.39, -0.26, 0.055, 0.05, 0.1, TRIM, 8);
      dome(k, 0, 1.49, -0.26, 0.055, R);
      flag(k, 0, 1.53, -0.26);
      stairs(k, 0.46, 0.8);
      break;
    }
    case 4: {
      // Modern: glass between stone blades, a slanted canopy, a tall slim clock.
      k.box(0, 0.02, -0.24, 1.6, 0.05, 1.1, '#cfd4d6').box(-0.1, 0.07, -0.28, 1.24, 0.86, 0.72, '#7fa6bd');
      k.windows(-0.1, 0.08, -0.28, 1.25, 0.73, 3, 0.28, 11, 6, '#9cc7de', 0.86);
      for (let i = 0; i < 7; i++) k.box(-0.7 + i * 0.2, 0.07, 0.1, 0.03, 0.94, 0.12, W);
      k.box(-0.1, 0.93, -0.26, 1.36, 0.05, 0.92, R).box(-0.1, 0.98, -0.34, 0.8, 0.05, 0.42, '#5f8a4f');
      k.box(0.12, 0.34, 0.3, 0.7, 0.025, 0.36, R);
      for (const x of [-0.16, 0.4]) k.cyl(x, 0.02, 0.44, 0.012, 0.012, 0.33, '#e8ebec', 6);
      k.box(0.74, 0.02, 0.02, 0.17, 1.5, 0.17, W);
      clock(k, 0.74, 1.26, 0.108, 0.15);
      flag(k, 0.74, 1.52, 0.02);
      break;
    }
    case 5: {
      // Belle Époque: mansard roof, corner pavilions, a lantern over the clock.
      k.box(0, 0.02, -0.22, 1.66, 0.1, 1.0, STEP).box(0, 0.12, -0.26, 1.3, 0.6, 0.68, W);
      k.windows(0, 0.14, -0.26, 1.3, 0.68, 2, 0.29, 9, 4, GLASS, 0.52).box(0, 0.72, -0.26, 1.36, 0.035, 0.74, TRIM);
      k.hip(0, 0.755, -0.26, 1.34, 0.2, 0.72, R, 0.82);
      for (const x of [-0.45, -0.22, 0.22, 0.45])
        k.box(x, 0.77, 0.07, 0.09, 0.13, 0.07, TRIM).box(x, 0.79, 0.108, 0.05, 0.08, 0.006, GLASS, 0.5);
      for (const x of [-0.72, 0.72]) {
        k.box(x, 0.12, -0.2, 0.34, 0.66, 0.86, W).windows(x, 0.14, -0.2, 0.34, 0.86, 2, 0.3, 2, 5, GLASS, 0.5);
        k.box(x, 0.78, -0.2, 0.38, 0.035, 0.9, TRIM).hip(x, 0.815, -0.2, 0.37, 0.32, 0.88, R, 0.5);
      }
      k.box(0, 0.12, 0.12, 0.42, 0.76, 0.12, TRIM);
      columns(k, 4, 0.36, 0.42, 0.19, 0.3, 0.016);
      clock(k, 0, 0.76, 0.182, 0.15);
      k.cyl(0, 0.95, -0.2, 0.13, 0.12, 0.2, TRIM, 8);
      dome(k, 0, 1.15, -0.2, 0.13, R, 1.3);
      flag(k, 0, 1.3, -0.2);
      stairs(k, 0.38, 0.56);
      break;
    }
    case CABIN: {
      cabin(k, W, R);
      return;
    }
    default: {
      k.box(0, 0.02, -0.2, 1.5, 0.12, 1.0, STEP).box(0, 0.14, -0.25, 1.36, 0.66, 0.8, W);
      k.windows(0, 0.16, -0.25, 1.36, 0.8, 2, 0.32, 9, 4, GLASS, 0.5).hip(0, 0.8, -0.25, 1.42, 0.24, 0.86, R, 0.8);
      k.box(0, 0.78, -0.25, 1.42, 0.035, 0.86, TRIM);
      k.box(0, 0.14, 0.16, 0.56, 0.7, 0.14, TRIM).gable(0, 0.84, 0.16, 0.62, 0.18, 0.2, TRIM);
      columns(k, 4, 0.42, 0.14, 0.27, 0.6);
      k.box(0, 0.8, -0.25, 0.26, 0.55, 0.26, W).hip(0, 1.35, -0.25, 0.32, 0.34, 0.32, R, 0.08);
      clock(k, 0, 1.1, -0.115, 0.14);
      flag(k, 0, 1.66, -0.25);
      stairs(k, 0.42, 0.7);
    }
  }
  square(k, yard);
  if (regime === 2) {
    // A hard regime: tall banners, loudspeakers, sentry boxes.
    for (const x of [-0.56, -0.38, 0.38, 0.56])
      k.cyl(x, 0.02, 0.36, 0.008, 0.008, 0.72, '#4a5156', 5)
        .box(x + 0.055, 0.2, 0.36, 0.1, 0.5, 0.008, '#2f4a3a')
        .box(x + 0.055, 0.22, 0.366, 0.022, 0.46, 0.004, '#d9a53a');
    for (const x of [-0.92, 0.92])
      k.cyl(x, 0.02, 0.9, 0.012, 0.01, 0.62, '#4a5156', 5)
        .box(x, 0.6, 0.9, 0.09, 0.05, 0.05, '#59636a')
        .box(x * 0.84, 0.02, 0.88, 0.11, 0.22, 0.11, '#39424a')
        .hip(x * 0.84, 0.24, 0.88, 0.14, 0.06, 0.14, '#2f4a3a', 0.2);
  } else if (regime === 1)
    // An open city: garlands across the square.
    for (let i = 0; i < 14; i++) {
      const t = i / 13,
        y = 0.62 - Math.sin(t * Math.PI) * 0.16;
      k.box(
        -0.86 + t * 1.72,
        y,
        0.56,
        0.04,
        0.05,
        0.004,
        ['#d8433b', '#f2c84b', '#2f7d57', '#1f6f8b', '#c96f8c'][i % 5],
      );
      if (i === 0 || i === 13) k.cyl(-0.86 + t * 1.72, 0.02, 0.56, 0.012, 0.01, 0.64, '#c9a878', 5);
    }
}
/** Where it all begins: one room under a steep roof, a lean-to, a vegetable patch, and a flag because one has to start. */
function cabin(k: Kit, wall: string, roof: string) {
  const LOG = '#8a6242',
    DARK = '#5e4330';
  k.box(0, 0.02, 0, 1.9, 0.012, 1.9, '#8fae66').box(-0.1, 0.034, 0.52, 0.2, 0.008, 0.86, '#c2a878');
  // Dry stone under logs, plastered gables the colour the mayor chose.
  k.box(-0.1, 0.03, -0.25, 0.86, 0.07, 0.62, '#a9a294');
  for (let i = 0; i < 6; i++) k.box(-0.1, 0.1 + i * 0.05, -0.25, i % 2 ? 0.8 : 0.83, 0.046, i % 2 ? 0.59 : 0.56, LOG);
  k.gable(-0.1, 0.4, -0.25, 0.96, 0.34, 0.74, roof).box(-0.1, 0.4, 0.045, 0.3, 0.13, 0.02, wall);
  k.box(-0.1, 0.1, 0.05, 0.13, 0.24, 0.02, DARK)
    .box(-0.36, 0.2, 0.045, 0.13, 0.12, 0.014, GLASS, 1)
    .box(0.16, 0.2, 0.045, 0.13, 0.12, 0.014, GLASS, 1);
  k.box(0.22, 0.3, -0.38, 0.13, 0.52, 0.13, '#a08f7e').box(0.22, 0.82, -0.38, 0.16, 0.03, 0.16, '#84786b');
  // The porch, its two posts and its bench.
  k.box(-0.1, 0.36, 0.16, 0.5, 0.025, 0.26, roof);
  for (const x of [-0.32, 0.12]) k.cyl(x, 0.03, 0.27, 0.014, 0.014, 0.34, DARK, 5);
  k.box(-0.42, 0.1, 0.12, 0.22, 0.02, 0.07, LOG);
  // Lean-to with firewood, sawhorse, and the axe where it was left.
  k.box(-0.68, 0.28, -0.3, 0.32, 0.025, 0.46, roof);
  for (const z of [-0.5, -0.1]) k.cyl(-0.81, 0.03, z, 0.012, 0.012, 0.26, DARK, 5);
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 4; i++)
      k.box(-0.68, 0.035 + r * 0.05, -0.46 + i * 0.1, 0.2, 0.044, 0.085, r % 2 ? '#a77b52' : '#96693f');
  k.cyl(-0.7, 0.03, 0.2, 0.07, 0.075, 0.09, '#94704c', 9).box(-0.68, 0.12, 0.2, 0.014, 0.14, 0.014, '#c9a878');
  // Four rows of vegetables behind a low fence.
  k.box(0.6, 0.034, 0.36, 0.56, 0.014, 0.8, '#6b4f38');
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 6; j++)
      k.cyl(
        0.4 + i * 0.13,
        0.045,
        0.05 + j * 0.125,
        0.034,
        0.012,
        0.05 + ((i * 3 + j) % 3) * 0.012,
        i % 2 ? '#6f9a45' : '#4f8447',
        5,
      );
  for (let i = 0; i < 6; i++) k.box(0.9, 0.03, -0.05 + i * 0.16, 0.018, 0.13, 0.018, '#c9a878');
  k.box(0.9, 0.11, 0.35, 0.012, 0.018, 0.84, '#c9a878');
  // The well.
  k.cyl(-0.62, 0.03, 0.62, 0.11, 0.11, 0.1, '#a9a294', 10);
  for (const x of [-0.72, -0.52]) k.cyl(x, 0.12, 0.62, 0.01, 0.01, 0.17, DARK, 5);
  k.gable(-0.62, 0.29, 0.62, 0.28, 0.08, 0.2, roof);
  k.tree(0.68, -0.62, 1.7, '#5f9f4f');
  flag(k, 0.36, 0.03, 0.2);
}
function square(k: Kit, yard: number) {
  const trees = () => {
    for (const x of [-0.8, -0.5, 0.5, 0.8]) k.tree(x, 0.74, 1.5, '#5f9f4f');
  };
  switch (yard) {
    case 1:
      // Formal garden: lawns, box hedges, flower beds.
      for (const x of [-0.52, 0.52]) {
        k.box(x, 0.02, 0.7, 0.72, 0.012, 0.44, '#79a85a');
        for (const z of [0.5, 0.9]) k.box(x, 0.02, z, 0.74, 0.06, 0.03, '#4d7a3c');
        // Two beds of dark soil: cushions of leaves, and small round blooms on top of them.
        for (const s of [-1, 1]) {
          k.box(x + s * 0.2, 0.03, 0.7, 0.26, 0.006, 0.16, '#6b4f38');
          for (let i = 0; i < 22; i++) {
            const a = i * 2.4,
              r = Math.sqrt((i + 0.5) / 22),
              u = x + s * 0.2 + Math.sin(a) * r * 0.115,
              v = 0.7 + Math.cos(a) * r * 0.066;
            if (i % 2) k.cyl(u, 0.034, v, 0.02, 0.012, 0.014, '#5d8f45', 6);
            k.cyl(u, 0.045, v, 0.005, 0.0125, 0.009, BLOOMS[Math.floor(r * 2.99)], 6);
          }
        }
        k.cyl(x, 0.03, 0.7, 0.05, 0.005, 0.24, '#4d7a3c', 8);
      }
      break;
    case 2:
      trees();
      k.box(0, 0.02, 0.74, 0.26, 0.05, 0.26, '#cfc7b4').box(0, 0.07, 0.74, 0.15, 0.17, 0.15, '#bdb4a0');
      k.box(0, 0.24, 0.74, 0.19, 0.016, 0.19, '#cfc7b4').box(0, 0.12, 0.8155, 0.09, 0.05, 0.004, '#4f8a78');
      founder(k, 0, 0.256, 0.74, '#4f8a78');
      break;
    case 3:
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 2; j++)
          k.box(-0.75 + i * 0.3, 0.02, 0.58 + j * 0.26, 0.27, 0.006, 0.23, (i + j) % 2 ? '#c6bca6' : '#e2dac8');
      for (const x of [-0.86, -0.5, 0.5, 0.86]) k.lantern(x, 0.9, 0.3, 0.028, 0.02, '#39424a', 0.9);
      break;
    case 4: {
      // One old tree the town was built around.
      k.cyl(0, 0.02, 0.72, 0.2, 0.2, 0.04, '#cfc7b4', 14).cyl(0, 0.06, 0.72, 0.05, 0.035, 0.34, '#6b4f38', 9);
      for (const [x, y, z, r] of [
        [0, 0.55, 0.72, 0.21],
        [-0.15, 0.46, 0.66, 0.15],
        [0.15, 0.47, 0.78, 0.15],
        [0.04, 0.45, 0.58, 0.13],
      ]) {
        const g = new T.IcosahedronGeometry(r, 1);
        g.translate(x, y, z);
        k.add(g, '#5d8f48');
      }
      break;
    }
    case 5:
      k.box(0, 0.02, 0.72, 1.24, 0.04, 0.4, '#cfc7b4').box(0, 0.045, 0.72, 1.16, 0.02, 0.32, '#5cb7d6');
      for (const x of [-0.8, 0.8]) k.tree(x, 0.74, 1.5, '#5f9f4f');
      break;
    default:
      trees();
      k.cyl(0, 0.02, 0.76, 0.16, 0.16, 0.05, '#cfc7b4', 14)
        .cyl(0, 0.05, 0.76, 0.13, 0.13, 0.025, '#5cb7d6', 14)
        .cyl(0, 0.05, 0.76, 0.03, 0.02, 0.14, '#cfc7b4', 8)
        .cyl(0, 0.19, 0.76, 0.02, 0.07, 0.025, '#cfc7b4', 10);
  }
}
