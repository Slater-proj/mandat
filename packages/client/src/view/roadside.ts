/**
 * The other face of a few shops, the one that does not follow the street: a filling station under its canopy, a diner in
 * its steel coach, a garden centre behind glass, a round kiosk on a square, a covered arcade.
 */
import type { Look, Raw } from './build.ts';
import { blind, wicket, write } from './millwork.ts';

type C = string;
export type OddShop = 'fuel' | 'diner' | 'plants' | 'kiosk' | 'arcade';
const SIGN: C[] = ['#c8433a', '#2f6f9e', '#2f7d57', '#d98a2b', '#6b4f8f', '#2b7f86'],
  STEEL: C = '#b9c3c9',
  DARK: C = '#3a4148',
  PALE: C = '#eef0ee',
  /** Clear glass of a greenhouse, seen from the street and from the sky. */
  PANE: C = '#bfdde0';

/** A pane and its other side: glass is seen from both. */
function pane(k: Raw, v: number[][], c: C, glow = 0.12) {
  k.face(v, c, glow).face([...v].reverse(), c, glow);
}
/** Round glass roof from `z0` to `z1` over a passage `w` wide, on steel hoops. `y`: where it springs. */
function barrel(k: Raw, x: number, y: number, z0: number, z1: number, w: number, h: number) {
  const N = 10,
    m = Math.max(2, Math.round((z1 - z0) / 0.1)),
    P = (i: number, z: number, o = 0) => {
      const a = (i / N) * Math.PI;
      return [x + Math.cos(a) * (w / 2 + o), y + Math.sin(a) * (h + o), z];
    };
  for (let i = 0; i < N; i++) k.face([P(i, z1), P(i, z0), P(i + 1, z0), P(i + 1, z1)], PANE, 0.16);
  // Hoops across, purlins along.
  for (let j = 0; j <= m; j++) {
    const z = z0 + ((z1 - z0) * j) / m;
    for (let i = 0; i < N; i++)
      k.face(
        [P(i, z + 0.004, 0.003), P(i, z - 0.004, 0.003), P(i + 1, z - 0.004, 0.003), P(i + 1, z + 0.004, 0.003)],
        DARK,
      );
  }
  for (const i of [2, 5, 8]) {
    const [X, Y] = P(i, 0, 0.002);
    k.box(X, Y - 0.002, (z0 + z1) / 2, 0.006, 0.006, z1 - z0, DARK);
  }
  // The fan of glass over each end.
  for (const [z, s] of [
    [z1, 1],
    [z0, -1],
  ])
    for (let i = 0; i < N; i++) {
      const t = [[x, y, z], P(i, z), P(i + 1, z)];
      k.face(s > 0 ? t : t.reverse(), PANE, 0.2);
      if (i % 2 === 0 && i) {
        const [X, Y] = P(i, z);
        k.face(
          s > 0
            ? [
                [x - 0.003, y, z + 0.001],
                [x + 0.003, y, z + 0.001],
                [X + 0.003, Y, z + 0.001],
                [X - 0.003, Y, z + 0.001],
              ]
            : [
                [x + 0.003, y, z - 0.001],
                [x - 0.003, y, z - 0.001],
                [X - 0.003, Y, z - 0.001],
                [X + 0.003, Y, z - 0.001],
              ],
          DARK,
        );
      }
    }
}
/** A pump: its foot, its two faces with their screens, the hose that hangs. */
function pump(k: Raw, x: number, z: number, c: C) {
  k.box(x, 0.034, z, 0.05, 0.1, 0.032, PALE).box(x, 0.034, z, 0.052, 0.03, 0.034, c);
  k.box(x, 0.134, z, 0.056, 0.014, 0.036, c, { glow: 0.3 });
  for (const s of [-1, 1]) {
    k.box(x, 0.098, z + s * 0.017, 0.034, 0.022, 0.003, '#1f2a33').box(
      x,
      0.103,
      z + s * 0.019,
      0.026,
      0.009,
      0.001,
      '#a9e2c4',
      {
        glow: 0.6,
      },
    );
    k.box(x + s * 0.029, 0.066, z, 0.008, 0.052, 0.012, DARK).box(
      x + s * 0.033,
      0.045,
      z + 0.01,
      0.004,
      0.05,
      0.004,
      DARK,
    );
  }
}
function fuel(k: Raw, s: C) {
  // The shop at the back, glazed over its whole front, with its door and its cool box.
  k.box(0, 0.02, -0.31, 0.72, 0.18, 0.24, PALE, { top: '#c9c6bd' });
  k.box(-0.05, 0.03, -0.187, 0.56, 0.12, 0.008, '#7fa6b5', { glow: 0.55 });
  for (let i = 0; i <= 6; i++) k.box(-0.33 + i * 0.0933, 0.028, -0.182, 0.007, 0.124, 0.006, STEEL);
  k.box(-0.05, 0.15, -0.182, 0.575, 0.007, 0.006, STEEL).box(0, 0.163, -0.186, 0.73, 0.036, 0.012, s);
  write(k, 'SHOP', [0, 0.17, -0.18], 0.022, '#ffffff');
  wicket(k, 0.3, -0.19, s);
  k.rim(0, 0.2, -0.31, 0.74, 0.26, STEEL, 0.02, 0.014).vent(-0.18, 0.205, -0.33, 0.8);
  k.box(-0.41, 0.02, -0.25, 0.06, 0.07, 0.1, '#8fb0bd').box(-0.41, 0.09, -0.25, 0.064, 0.008, 0.104, PALE);
  // The canopy: two posts, a thin roof, a band of colour that shines all around, lamps underneath.
  for (const x of [-0.22, 0.22]) {
    k.box(x, 0.02, 0.13, 0.12, 0.014, 0.34, '#d5d2c8').box(x, 0.034, 0.13, 0.03, 0.25, 0.03, STEEL);
    pump(k, x, 0.05, s);
    pump(k, x, 0.21, s);
    // Bollards at both ends: somebody always comes in too fast.
    for (const z of [-0.025, 0.285]) k.cyl(x, 0.034, z, 0.007, 0.007, 0.04, '#f2c84b', 8);
  }
  k.box(0, 0.284, 0.13, 0.76, 0.036, 0.42, PALE).box(0, 0.32, 0.13, 0.7, 0.004, 0.36, '#c9ced0');
  for (const e of [-1, 1]) {
    k.box(0, 0.288, 0.13 + e * 0.2115, 0.764, 0.024, 0.004, s, { glow: 0.55 });
    k.box(e * 0.3815, 0.288, 0.13, 0.004, 0.024, 0.424, s, { glow: 0.55 });
    for (const x of [-0.24, 0, 0.24]) k.box(x, 0.2815, 0.13 + e * 0.1, 0.07, 0.003, 0.03, '#fff6dc', { glow: 1 });
  }
  // Prices on a tall sign by the road.
  k.box(-0.44, 0.02, 0.43, 0.05, 0.02, 0.05, '#c9c6bd').box(-0.44, 0.04, 0.43, 0.09, 0.33, 0.022, DARK);
  k.box(-0.44, 0.3, 0.43, 0.094, 0.062, 0.026, s, { glow: 0.6 });
  for (let i = 0; i < 3; i++)
    k.box(-0.44, 0.24 - i * 0.055, 0.4425, 0.07, 0.034, 0.002, '#10171c').box(
      -0.43,
      0.247 - i * 0.055,
      0.444,
      0.042,
      0.019,
      0.001,
      ['#ffd76a', '#a9e2c4', '#ffd76a'][i],
      { glow: 0.8 },
    );
}
function diner(k: Raw, s: C) {
  // A railway coach that never left: ribbed steel, round ends, a ribbon of windows.
  const [w, d, h] = [0.72, 0.3, 0.17];
  k.box(0, 0.02, -0.04, w + 0.06, 0.02, d + 0.06, '#a9a89e');
  k.box(0, 0.04, -0.04, w, h, d, '#d9e0e3');
  for (const e of [-1, 1]) k.cyl(e * (w / 2), 0.04, -0.04, d / 2, d / 2, h, '#d9e0e3', 26);
  for (const y of [0.052, 0.064, 0.076]) k.box(0, y, -0.04, w, 0.004, d + 0.006, '#aeb8bd');
  k.box(0, 0.088, -0.04, w, 0.008, d + 0.01, s).box(0, 0.186, -0.04, w, 0.008, d + 0.01, s);
  for (const e of [-1, 1])
    for (const y of [0.088, 0.186]) k.cyl(e * (w / 2), y, -0.04, d / 2 + 0.005, d / 2 + 0.005, 0.008, s, 26);
  for (let i = 0; i < 7; i++) {
    const x = -0.3 + i * 0.1;
    for (const e of [-1, 1])
      if (e < 0 || i !== 5)
        k.box(x, 0.103, -0.04 + e * (d / 2), 0.082, 0.074, 0.006, '#86a9b6', { glow: 0.65 }).box(
          x,
          0.103,
          -0.04 + e * (d / 2 + 0.001),
          0.082,
          0.01,
          0.008,
          '#e8dcc2',
        );
  }
  wicket(k, 0.2, -0.04 + d / 2, s);
  k.box(0.2, 0.021, 0.16, 0.12, 0.012, 0.06, '#c9c6bd');
  // Two shells for a roof, a vent for the grill, and the name standing on top.
  k.box(0, 0.21, -0.04, w, 0.016, d - 0.02, '#c3ccd0').box(0, 0.226, -0.04, w - 0.04, 0.012, d - 0.1, '#d9e0e3');
  for (const e of [-1, 1])
    k.cyl(e * (w / 2), 0.21, -0.04, d / 2 - 0.01, d / 2 - 0.01, 0.016, '#c3ccd0', 26).cyl(
      e * (w / 2 - 0.02),
      0.226,
      -0.04,
      d / 2 - 0.05,
      d / 2 - 0.05,
      0.012,
      '#d9e0e3',
      26,
    );
  k.vent(0.26, 0.238, -0.08, 0.8);
  for (const x of [-0.28, -0.02]) k.box(x, 0.236, 0.05, 0.007, 0.05, 0.007, DARK);
  k.box(-0.15, 0.268, 0.05, 0.32, 0.075, 0.014, s);
  for (const y of [0.264, 0.343]) k.box(-0.15, y, 0.05, 0.33, 0.005, 0.02, '#f2c84b', { glow: 0.5 });
  write(k, 'DINER', [-0.15, 0.281, 0.0575], 0.05, '#fff3d0', { glow: 1 });
  for (let i = 0; i < 3; i++) k.thing('table', -0.28 + i * 0.28, 0.35, i % 2 ? '#e8a321' : s, i, 0.02, 0.92);
}
/** A glasshouse with its ridge towards the street: brick foot, panes between their bars, plants one sees inside. */
function glasshouse(k: Raw, x: number, z: number, w: number, d: number, wall: C) {
  const [h, up, foot] = [0.2, 0.1, 0.045],
    [a, b] = [w / 2, d / 2],
    n = Math.round(d / 0.085),
    m = Math.round(w / 0.085);
  // What grows inside goes in first: benches full of colours, taller leaves in the middle.
  k.box(x, 0.02, z, w - 0.02, 0.006, d - 0.02, '#c9b99a');
  for (const e of [-1, 1]) {
    k.box(x + e * (a - 0.075), 0.026, z, 0.09, 0.04, d - 0.08, '#8a6a48');
    for (let i = 0; i < n - 1; i++)
      k.box(
        x + e * (a - 0.075),
        0.066,
        z - b + 0.085 + i * 0.085,
        0.07,
        0.024,
        0.05,
        ['#d8433b', '#5f9a4a', '#f2c84b', '#e36a86', '#6fa94f', '#b06fc4'][(i + (e > 0 ? 2 : 0)) % 6],
      );
  }
  for (let i = 0; i < 3; i++) k.shrub(x, 0.03, z - b + d * (0.2 + i * 0.27), 0.05);
  // Foot of bricks, open where the door is.
  k.box(x, 0.02, z - b, w, foot, 0.014, wall);
  for (const e of [-1, 1])
    k.box(x + e * a, 0.02, z, 0.014, foot, d, wall).box(
      x + e * (a / 2 + 0.03),
      0.02,
      z + b,
      a - 0.05,
      foot,
      0.014,
      wall,
    );
  // Only bars, and glass on one slope and the back: from the street one looks in.
  const bar = (X: number, Y: number, Z: number, l: number, t: number, q: number) => k.box(X, Y, Z, l, t, q, PALE);
  for (let i = 0; i <= n; i++)
    for (const e of [-1, 1]) {
      const Z = z - b + (d * i) / n;
      bar(x + e * a, 0.02 + foot, Z, 0.007, h - foot, 0.007);
      k.face(
        e > 0
          ? [
              [x + a, 0.02 + h, Z + 0.0035],
              [x + a, 0.02 + h, Z - 0.0035],
              [x, 0.02 + h + up, Z - 0.0035],
              [x, 0.02 + h + up, Z + 0.0035],
            ]
          : [
              [x - a, 0.02 + h, Z - 0.0035],
              [x - a, 0.02 + h, Z + 0.0035],
              [x, 0.02 + h + up, Z + 0.0035],
              [x, 0.02 + h + up, Z - 0.0035],
            ],
        PALE,
      );
    }
  for (const e of [-1, 1]) {
    bar(x + e * a, 0.02 + h - 0.004, z, 0.01, 0.01, d + 0.01);
    for (let i = 0; i <= m; i++) {
      const u = -a + (w * i) / m;
      bar(x + u, 0.02 + foot, z + e * b, 0.007, h - foot + up * (1 - Math.abs(u) / a), 0.007);
    }
    bar(x, 0.02 + h - 0.004, z + e * b, w, 0.01, 0.01);
    pane(
      k,
      [
        [x + e * a, 0.02 + foot, z - b],
        [x + e * a, 0.02 + foot, z - b + d * 0.34],
        [x + e * a, 0.02 + h, z - b + d * 0.34],
        [x + e * a, 0.02 + h, z - b],
      ],
      PANE,
    );
    // Every other light of the roof is whitewashed against the sun.
    for (let i = 0; i < n; i += 2) {
      const [Z, q] = [z - b + (d * (i + 0.04)) / n, z - b + (d * (i + 0.96)) / n];
      pane(
        k,
        [
          [x + e * a, 0.0215 + h, Z],
          [x + e * a, 0.0215 + h, q],
          [x, 0.0215 + h + up, q],
          [x, 0.0215 + h + up, Z],
        ],
        i % 4 ? '#dcebea' : PANE,
      );
    }
  }
  bar(x, 0.02 + h + up - 0.003, z, 0.012, 0.012, d + 0.014);
  k.box(x, 0.02, z + b + 0.03, 0.1, 0.008, 0.05, '#c4beb0');
}
function plants(k: Raw, s: C) {
  glasshouse(k, -0.2, -0.13, 0.42, 0.52, '#a5583f');
  k.box(-0.2, 0.2, 0.139, 0.3, 0.05, 0.012, s).box(-0.2, 0.252, 0.139, 0.31, 0.004, 0.016, PALE);
  write(k, 'FLORA', [-0.2, 0.207, 0.146], 0.036, '#ffffff');
  // Rows of trays on their trestles, a till under a parasol, saplings along the pavement.
  for (let c = 0; c < 3; c++) {
    k.box(0.14 + c * 0.135, 0.02, -0.12, 0.1, 0.036, 0.52, '#a07a52');
    for (let r = 0; r < 6; r++) {
      const z = -0.34 + r * 0.086,
        q = ['#d8433b', '#e36a86', '#f2c84b', '#f4f1ea', '#b06fc4'][(r * 3 + c) % 5];
      // A tray is a mat of leaves with its flowers scattered on it.
      k.box(0.14 + c * 0.135, 0.056, z, 0.088, 0.014, 0.07, (r + c) % 2 ? '#5f9a4a' : '#6fa94f');
      for (let i = 0; i < 6; i++)
        k.box(0.115 + c * 0.135 + (i % 3) * 0.025, 0.07, z - 0.016 + ((i / 3) | 0) * 0.032, 0.014, 0.008, 0.014, q);
    }
  }
  k.thing('table', 0.12, 0.34, s, 0.4, 0.02, 0.9);
  for (let i = 0; i < 4; i++) {
    const x = -0.42 + i * 0.11;
    k.cyl(x, 0.02, 0.4, 0.018, 0.024, 0.034, '#a5583f', 12).shrub(x, 0.046, 0.4, i % 2 ? 0.03 : 0.036);
  }
  k.tree(0.42, 0.4, 0.8).tree(0.29, 0.42, 0.6);
}
function kiosk(k: Raw, s: C) {
  const [x, z, r] = [0, -0.05, 0.13],
    GREEN = '#2f5a48',
    at = (a: number, q: number) => [x + Math.sin(a) * q, z + Math.cos(a) * q];
  // Eight sides of painted iron, with papers in the windows, under a roof that keeps those who read dry.
  k.cyl(x, 0.02, z, r + 0.03, r + 0.03, 0.014, '#b9b6ac', 8).cyl(x, 0.034, z, r, r, 0.17, GREEN, 8);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2,
      [X, Z] = at(a, r * 0.925),
      [P, Q] = at((i / 8) * Math.PI * 2, r);
    k.cyl(P, 0.034, Q, 0.008, 0.008, 0.18, '#21443a', 8);
    // The counter is open towards the street.
    if (i === 0 || i === 7) continue;
    for (const [q, c] of [
      [0, '#f4f1ea'],
      [1, ['#c8433a', '#e8a321', '#2f6f9e', '#e36a86'][i % 4]],
    ] as const)
      k.box(X + Math.sin(a) * 0.002, 0.086 + q * 0.05, Z + Math.cos(a) * 0.002, 0.03, 0.036, 0.03, c);
  }
  k.box(x, 0.095, z + r * 0.93, 0.15, 0.012, 0.05, '#c9a26a').box(x, 0.107, z + r * 0.9, 0.13, 0.07, 0.03, '#ffe9b8', {
    glow: 0.7,
  });
  for (let i = 0; i < 4; i++)
    k.box(
      x - 0.05 + i * 0.033,
      0.107,
      z + r * 1.02,
      0.026,
      0.008,
      0.02,
      ['#f4f1ea', '#c8433a', '#f2c84b', '#2f6f9e'][i],
    );
  k.cyl(x, 0.2, z, r + 0.075, r + 0.07, 0.012, '#21443a', 8).cyl(x, 0.212, z, r + 0.07, r * 0.42, 0.07, s, 8);
  k.cyl(x, 0.282, z, r * 0.42, r * 0.36, 0.022, GREEN, 8).cyl(x, 0.304, z, r * 0.44, 0.012, 0.046, s, 8);
  k.cyl(x, 0.35, z, 0.006, 0.002, 0.045, '#e9d9a0', 8).cyl(x, 0.362, z, 0.011, 0.011, 0.012, '#e9d9a0', 10);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4,
      [X, Z] = [Math.sin(a) * 0.37, Math.cos(a) * 0.37 - 0.01];
    k.thing('table', X, Z, i % 2 ? '#e8a321' : s, a, 0.02, 0.9);
  }
  for (const X of [-0.42, 0.42]) k.tree(X, -0.42, 1).tree(X, 0.42, 0.8);
}
function arcade(k: Raw, L: Look, s: C) {
  const wall = k.pick(L.wall),
    [z0, z1] = [-0.42, 0.38];
  for (const q of [-1, 1]) {
    k.box(q * 0.3, 0.02, -0.02, 0.25, 0.25, 0.8, wall);
    k.box(q * 0.3, 0.02, -0.02, 0.256, 0.02, 0.806, '#8f8a80').rim(
      q * 0.3,
      0.27,
      -0.02,
      0.26,
      0.81,
      '#d8d2c4',
      0.022,
      0.016,
    );
    // Shops look at the street, others at the passage.
    k.box(q * 0.3, 0.04, z1 + 0.003, 0.2, 0.115, 0.006, '#7fa6b5', { glow: 0.55 });
    for (const u of [-0.1, -0.033, 0.033, 0.1]) k.box(q * 0.3 + u, 0.04, z1 + 0.006, 0.006, 0.118, 0.006, DARK);
    blind(k, q * 0.3, 0.185, z1 + 0.002, 0.21, s, '#f4efe2');
    for (const u of [-0.06, 0.06])
      k.box(q * 0.3 + u, 0.2, z1 + 0.003, 0.05, 0.052, 0.006, '#6f93a3', { glow: 0.35 }).box(
        q * 0.3 + u,
        0.194,
        z1 + 0.006,
        0.06,
        0.006,
        0.014,
        '#d8d2c4',
      );
    for (let i = 0; i < 5; i++)
      k.box(q * 0.1735, 0.04, z0 + 0.09 + i * 0.155, 0.006, 0.12, 0.12, '#7fa6b5', { glow: 0.6 });
    // Pillars of the porch.
    k.box(q * 0.158, 0.02, z1 + 0.012, 0.034, 0.25, 0.03, '#d8d2c4').box(
      q * 0.158,
      0.27,
      z1 + 0.012,
      0.044,
      0.014,
      0.04,
      '#c6bfae',
    );
  }
  k.box(0, 0.021, (z0 + z1) / 2 + 0.02, 0.33, 0.004, z1 - z0 + 0.1, '#e6dcc4');
  for (let i = 0; i < 5; i++) k.box(0, 0.0245, z0 + 0.09 + i * 0.16, 0.12, 0.0012, 0.1, i % 2 ? '#a5583f' : '#59636a');
  barrel(k, 0, 0.275, z0, z1, 0.35, 0.15);
  k.box(0, 0.222, z1 + 0.016, 0.3, 0.046, 0.012, s).box(0, 0.268, z1 + 0.016, 0.31, 0.005, 0.018, '#e9d9a0');
  write(k, 'PASSAGE', [0, 0.229, z1 + 0.023], 0.032, '#fff3d0');
}
/** Draws a trade under its other face. */
export function oddShop(k: Raw, L: Look, form: OddShop) {
  const s = k.pick(SIGN);
  if (form === 'fuel') fuel(k, s);
  else if (form === 'diner') diner(k, s);
  else if (form === 'plants') plants(k, s);
  else if (form === 'kiosk') kiosk(k, s);
  else arcade(k, L, s);
}
