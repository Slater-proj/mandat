/** What a country puts on its stamps: giants, clocks, sails of tiles, atoms and glass. The street is towards +z. */
import { cypress } from './antiquity.ts';
import { type Carver, flat, mix, type P2, type P3, type Paint, rect, ring, turn } from './carve.ts';
import { plot } from './models.ts';
import { loft } from './sculpt.ts';
import { LAWN, PAVE, trees, WATER } from './skyline.ts';

const GOLD = '#e2b84a',
  MARBLE = '#f2efe7',
  DARK = '#2f2a26';

function liberty(c: Carver) {
  const { k } = c,
    COPPER = '#93cbb6',
    SHADE = '#7ab29d',
    GRANITE: Paint = ['#cdbfa6', 5];
  plot(k, 2.96, LAWN);
  // The old fort: a star of eleven points, then the pedestal.
  const star = (r: number) => ring((_, i) => r * (i % 2 ? 0.76 : 1), 22);
  const wall: Paint = ['#c2b291', 5];
  c.skirt(star(1.42), 0.02, star(1.38), 0.42, wall)
    .skirt(star(1.38), 0.42, star(1.28), 0.42, '#d9cdb4')
    .skirt(star(1.28), 0.42, star(1.28), 0.34, wall)
    .lid(star(1.29), 0.35, '#cfcdc4');
  c.rise(rect(1.3), 0.36, 0.42, PAVE);
  const tiers = [
    [1.0, 0.42, 0.62, 0.92],
    [0.78, 0.62, 1.5, 0.84],
  ];
  for (const [w, a, b, s] of tiers) c.rise(rect(w), a, b, GRANITE, { s });
  k.box(0, 1.5, 0, 0.78, 0.05, 0.78, '#e4ddcc').box(0, 1.72, 0, 0.72, 0.04, 0.72, '#e4ddcc');
  c.rise(rect(0.62), 1.55, 1.72, GRANITE).rise(rect(0.56), 1.76, 1.86, GRANITE);
  for (let s = 0; s < 4; s++) {
    const on = flat(0, 0, (s * Math.PI) / 2);
    c.plate(
      on,
      [
        [-0.17, 0.95],
        [0.17, 0.95],
        [0.17, 1.42],
        [-0.17, 1.42],
      ],
      0.01,
      '#5a5046',
      0.35,
      0.345,
    );
    for (const u of [-0.2, -0.07, 0.07, 0.2]) {
      const [x, y, z] = on(u, 0.92, 0.375);
      c.column(x, y, z, 0.03, 0.54, GRANITE, 8, 1.3);
    }
    c.arch(on, 0, 0.42, 0.2, 0.17, DARK, { out: 0.5 });
  }
  // The robe: folds that fall from the waist, one knee forward, a cloak thrown over the left shoulder.
  const Y = 1.86;
  c.put(0, Y, 0, 0, () => {
    const n = 30,
      rows = 14,
      at = (i: number, j: number): P3 => {
        const t = j / rows,
          a = (i / n) * 6.2832,
          wide = mix(0.215, 0.13, t ** 0.8) * (1 + 0.16 * Math.sin(t * 3.1)),
          fold =
            1 +
            0.075 * (1 - t * 0.75) * Math.sin(a * 9 + t * 2.2 + Math.sin(a * 2) * 1.4) +
            0.03 * (1 - t) * Math.sin(a * 17);
        return [
          Math.sin(a) * wide * fold,
          t * 1.24,
          Math.cos(a) * wide * 0.82 * fold +
            (1 - Math.abs(t - 0.32) * 2.2 > 0
              ? 0.03 * (1 - Math.abs(t - 0.32) * 2.2) * Math.max(0, Math.cos(a - 0.4))
              : 0),
        ];
      };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++)
        c.face(
          [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
          Math.sin((i / n) * 56.5 + (j / rows) * 2.2 + Math.sin((i / n) * 12.57) * 1.4) > -0.35 ? COPPER : SHADE,
        );
    // Sash across the chest, and the cloak that hangs behind.
    for (let i = 0; i < 6; i++)
      c.bar(
        [0.14 - i * 0.045, 1.18 - i * 0.075, 0.1 + Math.sin(i) * 0.008],
        [0.1 - i * 0.045, 1.1 - i * 0.075, 0.115],
        0.05,
        i % 2 ? SHADE : COPPER,
      );
    loft(
      k,
      [
        [0, 1.2, 0, 0.13, 0.1],
        [0, 1.28, 0, 0.145, 0.085],
        [0, 1.33, 0, 0.1, 0.07],
        [0, 1.36, 0.005, 0.05, 0.05],
        [0, 1.42, 0.01, 0.042, 0.044],
      ],
      COPPER,
      14,
    );
    // Head: calm face, hair drawn back, seven rays.
    loft(
      k,
      [
        [0, 1.4, 0.015, 0.04, 0.045],
        [0, 1.44, 0.02, 0.062, 0.068],
        [0, 1.5, 0.016, 0.07, 0.078],
        [0, 1.56, 0.008, 0.066, 0.074],
        [0, 1.6, 0, 0.045, 0.05],
        [0, 1.62, 0, 0.01, 0.01],
      ],
      COPPER,
      14,
    );
    c.bar([0, 1.535, 0.09], [0, 1.49, 0.104], 0.016, COPPER);
    for (const s of [-1, 1]) k.box(s * 0.027, 1.527, 0.086, 0.024, 0.009, 0.008, '#4c7567');
    k.box(0, 1.468, 0.09, 0.03, 0.008, 0.01, '#4c7567');
    c.spin(
      0,
      1.55,
      0.005,
      [
        [0.076, 0],
        [0.084, 0.012],
        [0.084, 0.04],
        [0.07, 0.045],
      ],
      SHADE,
      18,
    );
    for (let i = 0; i < 7; i++) {
      const a = ((i - 3) / 6) * 2.75,
        p = (r: number, y: number): P3 => [Math.sin(a) * r, y, 0.005 + Math.cos(a) * r * 0.75];
      c.rod(p(0.07, 1.585), p(0.21, 1.7), 0.011, COPPER, 5, 0.002);
    }
    // Right arm raised, with the torch and its flame of gold leaf.
    const arm: P3[] = [
      [-0.13, 1.28, 0],
      [-0.2, 1.42, 0.01],
      [-0.235, 1.6, 0.015],
      [-0.245, 1.78, 0.02],
    ];
    c.rod(arm[0], arm[1], 0.055, COPPER, 10, 0.05)
      .rod(arm[1], arm[2], 0.046, COPPER, 10, 0.034)
      .rod(arm[2], arm[3], 0.032, COPPER, 10, 0.027);
    c.ball(...arm[1], 0.05, COPPER, 10).ball(...arm[3], 0.034, COPPER, 10);
    // The sleeve slid down to the shoulder.
    c.spin(
      -0.165,
      1.3,
      0.005,
      [
        [0.075, 0],
        [0.085, 0.05],
        [0.07, 0.13],
        [0.05, 0.14],
      ],
      SHADE,
      10,
    );
    c.spin(
      -0.246,
      1.76,
      0.02,
      [
        [0.012, 0],
        [0.022, 0.1],
        [0.055, 0.14],
        [0.062, 0.155],
        [0.062, 0.175],
        [0.035, 0.18],
        [0.04, 0.21],
      ],
      COPPER,
      12,
    );
    c.spin(
      -0.246,
      1.97,
      0.02,
      [
        [0.034, 0],
        [0.05, 0.03],
        [0.042, 0.075],
        [0.018, 0.13],
        [0, 0.175],
      ],
      '#f2c14a',
      10,
      { glow: 1 },
    );
    // Left arm bent around the tablet of the law.
    c.rod([0.13, 1.27, 0], [0.185, 1.09, 0.02], 0.05, COPPER, 10, 0.045)
      .rod([0.185, 1.09, 0.02], [0.13, 1.02, 0.14], 0.042, COPPER, 10, 0.03)
      .ball(0.185, 1.09, 0.02, 0.047, COPPER, 10);
    c.put(
      0.175,
      0.98,
      0.135,
      0.35,
      () =>
        k
          .box(0, 0, 0, 0.15, 0.25, 0.028, '#8cc0ad')
          .box(0, 0.15, 0.016, 0.09, 0.012, 0.004, SHADE)
          .box(0, 0.11, 0.016, 0.09, 0.012, 0.004, SHADE),
      1,
      -0.18,
    );
    c.lid(ring(0.24, 12), 0.005, SHADE);
  });
  for (const [x, z] of [
    [-1.34, 1.34],
    [1.34, 1.34],
    [-1.34, -1.34],
    [1.34, -1.34],
  ])
    k.tree(x, z, 1.1, '#5b9a4a', 0.02);
  k.box(0, 0.021, 1.36, 0.3, 0.004, 0.26, '#d9d4c6');
}

function corcovado(c: Carver) {
  const { k } = c,
    SOAP = '#eeece4',
    FOLD = '#d8d5ca';
  plot(k, 2.96, LAWN);
  // The peak: bare granite on the side of the sea, forest on the other.
  c.rock(
    0,
    -0.1,
    1.72,
    (t, a) => mix(1.24, 0.34, t ** 0.62) * (1 + 0.1 * Math.sin(a * 3 + 1)),
    (t, a) =>
      Math.cos(a - 0.5) > 0.35 && t > 0.25
        ? Math.sin(a * 9 + t * 8) > 0
          ? '#8d8a80'
          : '#a09c90'
        : (['#4f7f42', '#5b8f4a', '#466f3c'][Math.floor((a * 5 + t * 13) % 3)] ?? '#4f7f42'),
    30,
    13,
    0.1,
    true,
  );
  for (let i = 0; i < 110; i++) {
    const a = 1.5 + k.rnd() * 4,
      t = k.rnd() * 0.86,
      r = mix(1.24, 0.34, t ** 0.62) * (1 + 0.1 * Math.sin(a * 3 + 1));
    c.tuft(
      Math.sin(a) * r,
      1.72 * t - 0.02,
      -0.1 + Math.cos(a) * r,
      0.07 + k.rnd() * 0.06,
      ['#5b9a4a', '#4a8a4d', '#6fae4d', '#3f7a45'][i % 4],
    );
  }
  // Terrace, steps, the black pedestal with its chapel.
  c.spin(
    0,
    1.68,
    -0.1,
    [
      [0.4, 0],
      [0.4, 0.05],
      [0, 0.05],
    ],
    '#d9d4c6',
    24,
  );
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283;
    c.rod(
      [Math.sin(a) * 0.385, 1.73, -0.1 + Math.cos(a) * 0.385],
      [Math.sin(a) * 0.385, 1.8, -0.1 + Math.cos(a) * 0.385],
      0.006,
      MARBLE,
      4,
    );
  }
  const STEPS = 54;
  for (let i = 0; i < STEPS; i++) {
    const t = i / STEPS,
      a = 1.15 - t * 1.5,
      r = mix(1.3, 0.39, t ** 0.62);
    k.box(Math.sin(a) * r, 1.73 * t - 0.3, -0.1 + Math.cos(a) * r, 0.11, 0.34, 0.09, '#cfcdc4', 0, a + 0.6);
  }
  c.rise(rect(0.24, 0.22, 0, -0.1), 1.73, 1.98, ['#4a4a4c', 5]);
  // The Christ: a straight robe, a sash, arms as wide as he is tall.
  c.put(0, 1.98, -0.1, 0, () => {
    const n = 26,
      rows = 10,
      at = (i: number, j: number): P3 => {
        const t = j / rows,
          a = (i / n) * 6.2832,
          w = mix(0.145, 0.105, t) + (j === 0 ? 0.012 : 0),
          f = 1 + 0.06 * (1 - t * 0.6) * Math.sin(a * 11 + t);
        return [Math.sin(a) * w * f, t * 1.02, Math.cos(a) * w * 0.74 * f];
      };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++)
        c.face(
          [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
          Math.sin((i / n) * 69 + j / rows) > -0.5 ? SOAP : FOLD,
        );
    c.bar([0.1, 1.02, 0.05], [-0.09, 0.62, 0.075], 0.05, FOLD).bar([0.02, 0.72, 0.08], [0.05, 0.1, 0.11], 0.045, FOLD);
    loft(
      k,
      [
        [0, 0.98, 0, 0.11, 0.08],
        [0, 1.08, 0, 0.13, 0.078],
        [0, 1.15, 0, 0.1, 0.066],
        [0, 1.18, 0, 0.045, 0.045],
        [0, 1.23, 0.005, 0.038, 0.04],
      ],
      SOAP,
      14,
    );
    loft(
      k,
      [
        [0, 1.21, 0.008, 0.036, 0.04],
        [0, 1.25, 0.014, 0.052, 0.06],
        [0, 1.31, 0.01, 0.06, 0.068],
        [0, 1.365, 0.004, 0.052, 0.06],
        [0, 1.39, 0, 0.015, 0.02],
      ],
      SOAP,
      14,
    );
    c.bar([0, 1.33, 0.07], [0, 1.295, 0.083], 0.013, SOAP);
    for (const s of [-1, 1])
      k.box(s * 0.022, 1.325, 0.07, 0.018, 0.007, 0.006, '#a5a194').box(s * 0.05, 1.24, -0.01, 0.02, 0.1, 0.05, FOLD);
    k.box(0, 1.25, 0.066, 0.05, 0.035, 0.02, FOLD);
    for (const s of [-1, 1]) {
      // Arms in three pieces, wide sleeves that hang, open hands.
      c.rod([s * 0.08, 1.1, 0], [s * 0.36, 1.09, 0.012], 0.062, SOAP, 10, 0.055).rod(
        [s * 0.36, 1.09, 0.012],
        [s * 0.6, 1.08, 0.02],
        0.055,
        SOAP,
        10,
        0.05,
      );
      c.leaf(
        [
          [s * 0.1, 1.05, 0.01],
          [s * 0.59, 1.04, 0.02],
          [s * 0.6, 0.955, 0.02],
          [s * 0.36, 0.875, 0.012],
          [s * 0.12, 0.8, 0.0],
        ],
        FOLD,
      );
      c.leaf(
        [
          [s * 0.1, 1.05, -0.03],
          [s * 0.59, 1.04, -0.012],
          [s * 0.6, 0.97, -0.012],
          [s * 0.36, 0.89, -0.02],
          [s * 0.12, 0.82, -0.03],
        ],
        SOAP,
      );
      c.rod([s * 0.565, 1.081, 0.019], [s * 0.615, 1.08, 0.021], 0.06, FOLD, 10, 0.06);
      c.face(
        Array.from(
          { length: 10 },
          (_, i): P3 => [
            s * 0.615,
            1.08 + Math.cos((i / 10) * 6.2832) * 0.06,
            0.021 - s * Math.sin((i / 10) * 6.2832) * 0.06,
          ],
        ),
        FOLD,
      );
      c.rod([s * 0.59, 1.08, 0.02], [s * 0.7, 1.085, 0.026], 0.026, SOAP, 8, 0.02);
      k.box(s * 0.735, 1.068, 0.028, 0.085, 0.02, 0.045, SOAP).box(s * 0.7, 1.09, 0.05, 0.03, 0.014, 0.03, SOAP);
    }
  });
  // Floodlights at his feet.
  for (const [x, z] of [
    [-0.3, 0.14],
    [0.3, 0.14],
    [-0.3, -0.34],
    [0.3, -0.34],
  ])
    k.box(x, 1.73, z, 0.04, 0.04, 0.04, '#fff1c4', 1);
  for (const [x, z] of [
    [-1.3, 1.25],
    [1.3, 1.2],
    [1.32, -1.3],
    [-1.32, -1.3],
  ])
    k.tree(x, z, 1.4, '#4a8a4d', 0.02);
}

function bigben(c: Carver) {
  const { k } = c,
    S: Paint = ['#cdb482', 5],
    P: Paint = ['#bfa574', 5],
    SLATE: Paint = ['#56636d', 2];
  plot(k, 3.96, LAWN);
  k.box(0, 0.012, 1.5, 3.9, 0.012, 0.9, '#cfcdc4');
  const spike = (x: number, y: number, z: number, h: number, w = 0.05) => {
    k.box(x, y, z, w, h * 0.5, w, '#cdb482');
    c.spin(
      x,
      y + h * 0.5,
      z,
      [
        [w * 0.72, 0],
        [0, h * 0.5],
      ],
      S,
      4,
    );
  };
  /** Gothic wall: tall windows in pairs, thin buttresses, a crest of pinnacles. */
  const range = (x: number, z: number, w: number, d: number, h: number, roof = true) => {
    c.rise(rect(w, d, x, z), 0.02, h, S, { top: SLATE });
    for (let s = 0; s < 4; s++) {
      const on = flat(x, z, (s * Math.PI) / 2),
        [l, o] = s % 2 ? [d, w / 2] : [w, d / 2],
        n = Math.max(1, Math.round(l / 0.21));
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * l;
        for (const [y, hh] of [
          [0.1, h * 0.34],
          [h * 0.52, h * 0.36],
        ]) {
          for (const e of [-0.034, 0.034])
            c.arch(on, u + e, y, 0.052, hh, '#5b6f80', { out: o + 0.005, point: 0.7, glow: 0.7 });
        }
        k.box(...on(u, h * 0.47, o), s % 2 ? 0.02 : 0.17, 0.03, s % 2 ? 0.17 : 0.02, '#d9c496');
      }
      for (let i = 0; i <= n; i++) {
        const [X, , Z] = on((i / n - 0.5) * l, 0, o + 0.012);
        k.box(X, 0.02, Z, 0.034, h, 0.034, '#bfa574');
        spike(X, h, Z, 0.17, 0.034);
      }
      k.box(...on(0, h - 0.03, o + 0.006), s % 2 ? 0.03 : l, 0.045, s % 2 ? l : 0.03, '#d9c496');
    }
    if (roof) c.k.hip(x, h, z, w - 0.08, 0.2, d - 0.08, '#56636d', 0.5);
  };
  // The river front, with its two pavilions, then the hall and the lantern in the middle.
  range(-0.05, -0.55, 2.7, 0.62, 0.86);
  range(-0.05, 0.2, 2.1, 0.5, 0.78);
  for (const x of [-0.75, 0.5]) range(x, -0.56, 0.36, 0.7, 1.2);
  range(-0.12, -0.2, 0.4, 0.4, 1.12, false);
  c.rise(ring(0.17, 8, -0.12, -0.2, Math.PI / 8), 1.12, 1.6, S).skirt(
    ring(0.19, 8, -0.12, -0.2, Math.PI / 8),
    1.6,
    ring(0.012, 8, -0.12, -0.2, Math.PI / 8),
    2.5,
    S,
  );
  for (let i = 0; i < 8; i++)
    c.arch(flat(-0.12, -0.2, (i / 8) * 6.2832), 0, 1.2, 0.08, 0.32, '#5b6f80', { out: 0.162, point: 0.8, glow: 0.6 });
  // Victoria Tower, square and massive, flag on top.
  const [vx, vz] = [-1.5, -0.35];
  c.rise(rect(0.66, 0.66, vx, vz), 0.02, 2.3, S, { top: SLATE });
  for (let s = 0; s < 4; s++) {
    const on = flat(vx, vz, (s * Math.PI) / 2);
    c.arch(on, 0, 0.02, 0.32, 0.56, '#4a4034', { out: 0.335, point: 0.7 }).hood(on, 0, 0.02, 0.32, 0.56, 0.035, S, {
      out: 0.35,
      point: 0.7,
    });
    for (const [y, h] of [
      [0.76, 0.52],
      [1.46, 0.6],
    ])
      for (const u of [-0.14, 0, 0.14])
        c.arch(on, u, y, 0.09, h, '#5b6f80', { out: 0.335, point: 0.7, glow: 0.6 }).hood(on, u, y, 0.09, h, 0.014, P, {
          out: 0.345,
          point: 0.7,
        });
    for (const y of [0.66, 1.36, 2.18])
      k.box(...on(0, y, 0.335), s % 2 ? 0.03 : 0.68, 0.045, s % 2 ? 0.68 : 0.03, '#d9c496');
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      c.rise(ring(0.075, 8, vx + a * 0.33, vz + b * 0.33), 0.02, 2.46, P).spin(
        vx + a * 0.33,
        2.46,
        vz + b * 0.33,
        [
          [0.085, 0],
          [0.05, 0.12],
          [0, 0.32],
        ],
        S,
        8,
      );
  c.rod([vx, 2.3, vz], [vx, 3.05, vz], 0.012, '#d5dade', 5);
  k.box(vx + 0.13, 2.86, vz, 0.24, 0.14, 0.006, '#c93a30')
    .box(vx + 0.13, 2.92, vz, 0.24, 0.02, 0.009, '#f3efe6')
    .box(vx + 0.13, 2.86, vz, 0.03, 0.14, 0.009, '#f3efe6');
  // The clock tower.
  const [x, z] = [1.5, 0.1],
    w = 0.5;
  c.rise(rect(w + 0.08, w + 0.08, x, z), 0.02, 0.3, P);
  c.rise(rect(w, w, x, z), 0.3, 2.62, S);
  for (let s = 0; s < 4; s++) {
    const on = flat(x, z, (s * Math.PI) / 2),
      o = w / 2;
    for (let i = 0; i < 4; i++)
      for (let q = 0; q < 6; q++)
        c.arch(on, ((i + 0.5) / 4 - 0.5) * (w - 0.08), 0.4 + q * 0.37, 0.05, 0.28, '#6d5f48', {
          out: o + 0.004,
          point: 0.7,
          glow: q % 2 ? 0.3 : 0.12,
        });
    for (let i = 0; i <= 4; i++)
      c.plate(
        on,
        [
          [(i / 4 - 0.5) * (w - 0.04) - 0.014, 0.3],
          [(i / 4 - 0.5) * (w - 0.04) + 0.014, 0.3],
          [(i / 4 - 0.5) * (w - 0.04) + 0.014, 2.6],
          [(i / 4 - 0.5) * (w - 0.04) - 0.014, 2.6],
        ],
        0.02,
        P,
        0,
        o,
      );
    // Four faces of opal glass, that light up at dusk.
    const O = o + 0.065,
      cy = 2.92,
      disc = (r: number, e: number, p: Paint, g = 0, m = 28) =>
        c.face(
          Array.from({ length: m }, (_, i) =>
            on(Math.sin((i / m) * 6.2832) * -r, cy + Math.cos((i / m) * 6.2832) * r, O + e),
          ),
          p,
          { glow: g },
        );
    c.plate(
      on,
      [
        [-0.27, 2.64],
        [0.27, 2.64],
        [0.27, 3.2],
        [-0.27, 3.2],
      ],
      0.012,
      ['#d9c496', 5],
      0,
      O - 0.012,
    );
    disc(0.225, 0.004, GOLD, 0.2);
    disc(0.205, 0.007, '#f7f3e2', 1);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.2832,
        p = (r: number): P3 => on(Math.sin(a) * r, cy + Math.cos(a) * r, O + 0.01);
      c.bar(p(0.16), p(0.198), i % 3 ? 0.011 : 0.02, '#26303a', 0, 0.004);
    }
    const hand = (a: number, l: number, t: number) =>
      c.bar(
        on(-Math.sin(a) * l * 0.2, cy - Math.cos(a) * l * 0.2, O + 0.013),
        on(Math.sin(a) * l, cy + Math.cos(a) * l, O + 0.013),
        t,
        '#1f3550',
        0,
        0.006,
      );
    hand(5.24, 0.12, 0.022);
    hand(1.05, 0.18, 0.015);
    // Belfry above the clock.
    for (let i = 0; i < 6; i++)
      c.arch(on, ((i + 0.5) / 6 - 0.5) * 0.5, 3.24, 0.058, 0.2, '#3a332a', { out: O - 0.02, point: 0.5, glow: 0.5 });
  }
  c.rise(rect(w + 0.13, w + 0.13, x, z), 2.62, 3.2, S)
    .rise(rect(w + 0.18, w + 0.18, x, z), 3.2, 3.24, '#e2c878')
    .rise(rect(w + 0.08, w + 0.08, x, z), 3.24, 3.48, S)
    .rise(rect(w + 0.14, w + 0.14, x, z), 3.48, 3.52, '#e2c878');
  c.skirt(rect(w + 0.08, w + 0.08, x, z), 3.52, rect(0.3, 0.3, x, z), 3.84, SLATE)
    .rise(rect(0.3, 0.3, x, z), 3.84, 3.98, ['#c9a24a', 0], { glow: 0.45 })
    .skirt(rect(0.34, 0.34, x, z), 3.98, rect(0.012, 0.012, x, z), 4.62, SLATE);
  for (const a of [-1, 1]) for (const b of [-1, 1]) spike(x + a * 0.29, 3.2, z + b * 0.29, 0.34, 0.05);
  c.ball(x, 4.64, z, 0.03, GOLD, 8, 0.3).rod([x, 4.64, z], [x, 4.8, z], 0.007, GOLD, 5);
  trees(
    c,
    [
      [-1.7, 1.2],
      [-1.0, 1.25],
      [-0.3, 1.25],
      [0.4, 1.25],
    ],
    1.3,
  );
  for (const X of [-1.35, -0.6, 0.1]) k.bench(X, 1.36);
  // An old red telephone box: without it, the picture would not be complete.
  k.box(1.0, 0.02, 1.4, 0.085, 0.2, 0.085, '#c0392b')
    .box(1.0, 0.06, 1.4, 0.088, 0.11, 0.06, '#dfe9ee', 0.6)
    .box(1.0, 0.22, 1.4, 0.095, 0.018, 0.095, '#c0392b');
}

function opera(c: Carver) {
  const { k } = c,
    TILE = '#f8f6ef',
    ROSE: Paint = ['#c9a795', 5];
  plot(k, 4.96, ROSE[0]);
  // The podium of pink granite, and its stairs as wide as a square.
  c.rise(
    [
      [-2.2, 0.95],
      [2.2, 0.95],
      [2.2, -1.7],
      [1.6, -2.3],
      [-1.6, -2.3],
      [-2.2, -1.7],
    ],
    0.02,
    0.4,
    ROSE,
    { top: '#d3b5a4' },
  );
  for (let i = 0; i < 9; i++)
    k.box(0, 0.02, 1.42 - i * 0.055, 3.5, 0.042 * (i + 1), 0.06, i % 2 ? '#d3b5a4' : '#c9a795');
  for (let i = 0; i < 24; i++)
    k.box(-2.2, 0.14, 0.8 - i * 0.1, 0.02, 0.14, 0.06, '#4f6b78', 0.6).box(
      2.2,
      0.14,
      0.8 - i * 0.1,
      0.02,
      0.14,
      0.06,
      '#4f6b78',
      0.6,
    );
  /**
   * One sail: two triangles of the same sphere, that meet on a ridge. It opens towards +z, its foot is at the back; the
   * glass wall hangs a little inside the mouth.
   */
  const sail = (w: number, h: number, l: number, back = false) => {
    const n = 12,
      m = 7,
      at = (t: number, v: number, s: number, thin = 0): P3 => {
        const W = w * Math.sqrt(t) * (1 - thin),
          H = h * t ** 0.85 * (1 - thin * 0.7);
        return [s * W * (1 - v ** 1.75), H * Math.sin((v * Math.PI) / 2) ** 0.85, l * (t - 1) + v * v * l * 0.34 * t];
      };
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          const [a, b, d, e] = [
              at(i / n, j / m, s),
              at((i + 1) / n, j / m, s),
              at((i + 1) / n, (j + 1) / m, s),
              at(i / n, (j + 1) / m, s),
            ],
            // Chevrons of glossy and matt tiles.
            p: Paint = (i + j) % 3 === 0 ? '#ece7da' : TILE,
            v = s > 0 ? [b, a, e, d] : [a, b, d, e];
          c.face(v, p).face([...v].reverse(), '#cfc6b4');
        }
    // Edge of the shell, thick enough to throw a shadow.
    for (const s of [-1, 1])
      for (let j = 0; j < m; j++) c.bar(at(1, j / m, s), at(1, (j + 1) / m, s), 0.035, '#e9e4d6');
    // Glass between ribs of bronze.
    for (let j = 0; j < m; j++) {
      const [a, b, d, e] = [
        at(0.86, j / m, -1, 0.06),
        at(0.86, j / m, 1, 0.06),
        at(0.86, (j + 1) / m, 1, 0.06),
        at(0.86, (j + 1) / m, -1, 0.06),
      ];
      c.leaf([a, b, d, e], '#7a6a4a', back ? 0.45 : 0.8);
      c.bar(a, b, 0.012, '#5a4a34');
    }
    for (const u of [-0.6, -0.3, 0, 0.3, 0.6])
      c.bar(
        [w * 0.88 * u, 0, -l * 0.13],
        [w * 0.5 * u, h * 0.6 * (1 - Math.abs(u) * 0.55), -l * 0.02],
        0.012,
        '#5a4a34',
      );
  };
  // Two halls side by side, each a row of sails; the small pair is the restaurant.
  for (const [x, s] of [
    [0.86, 1],
    [-0.86, 0.84],
  ] as const) {
    c.put(x, 0.4, 0, x > 0 ? 0.07 : -0.07, () => {
      c.put(0, 0, -1.72, Math.PI, () => sail(0.62, 1.35, 1.05), s);
      c.put(0, 0, -1.2, Math.PI, () => sail(0.7, 1.95, 1.15), s);
      c.put(0, 0, -0.76, Math.PI, () => sail(0.62, 1.4, 0.95), s);
      c.put(0, 0, 0.42, 0, () => sail(0.66, 1.25, 0.95), s);
    });
  }
  c.put(-1.72, 0.4, 0.62, -0.35, () => {
    c.put(0, 0, 0.1, 0, () => sail(0.3, 0.52, 0.5));
    c.put(0, 0, -0.12, Math.PI, () => sail(0.3, 0.6, 0.55));
  });
  // The quay: bollards, lamps, people have room.
  for (let i = 0; i < 9; i++) {
    const x = -2.1 + i * 0.525;
    c.rod([x, 0.02, 1.85], [x, 0.26, 1.85], 0.009, '#59636a', 5).ball(x, 0.275, 1.85, 0.026, '#fff1c4', 8, 1);
  }
  trees(
    c,
    [
      [-2.25, 2.25],
      [2.25, 2.25],
      [-1.2, 2.25],
      [1.2, 2.25],
    ],
    1.3,
  );
}

function atomium(c: Carver) {
  const { k } = c,
    STEEL = '#dfe6eb',
    R = 0.45,
    A = 1.42;
  plot(k, 2.96, LAWN);
  c.spin(
    0,
    0.012,
    0,
    [
      [1.36, 0],
      [1.34, 0.014],
      [0, 0.014],
    ],
    '#cfcdc4',
    40,
  );
  // A cube of iron, enlarged 165 billion times and stood on one of its corners.
  const up = 0.5,
    cube: P3[] = [[0, up, 0]];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.2832 + 0.4;
    cube.push([Math.sin(a) * A * 0.8165, up + A * 0.577, Math.cos(a) * A * 0.8165]);
  }
  for (let i = 0; i < 3; i++) {
    const a = ((i + 0.5) / 3) * 6.2832 + 0.4;
    cube.push([Math.sin(a) * A * 0.8165, up + A * 1.1547, Math.cos(a) * A * 0.8165]);
  }
  cube.push([0, up + A * 1.732, 0], [0, up + A * 0.866, 0]);
  const tube = (a: number, b: number, r: number) => c.rod(cube[a], cube[b], r, '#ccd5da', 12);
  for (let i = 1; i <= 3; i++) {
    tube(0, i, 0.085);
    tube(i, 3 + i, 0.085);
    tube(i, 3 + ((i + 1) % 3) + 1, 0.085);
    tube(3 + i, 7, 0.085);
  }
  for (let i = 0; i < 8; i++) tube(i, 8, 0.095);
  for (const [x, y, z] of cube) {
    c.ball(x, y, z, R * 0.86, STEEL, 26);
    // Triangular plates meet on thin seams; a belt of portholes glows at night.
    for (let q = 0; q < 3; q++) {
      const l: P3[] = Array.from({ length: 25 }, (_, i) => {
        const a = (i / 24) * 6.2832,
          [s, o] = [Math.sin(a) * R * 0.866, Math.cos(a) * R * 0.866],
          w = (q / 3) * Math.PI;
        return [x + Math.cos(w) * s, y + o, z + Math.sin(w) * s];
      });
      for (let i = 0; i < 24; i++) c.bar(l[i], l[i + 1], 0.01, '#9aa6ac');
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.2832;
      c.ball(x + Math.sin(a) * R * 0.835, y + 0.06, z + Math.cos(a) * R * 0.845, 0.014, '#ffe9ae', 6, 1);
    }
  }
  // Pavilion under the lowest sphere, and the three legs with their stairs.
  c.spin(
    0,
    0.026,
    0,
    [
      [0.62, 0],
      [0.62, 0.14],
    ],
    '#e6eaea',
    32,
    { win: { k: 3, w: 0.16, h: 0.14 } },
  );
  c.spin(
    0,
    0.166,
    0,
    [
      [0.62, 0],
      [0.68, 0.01],
      [0.68, 0.05],
      [0.3, 0.1],
    ],
    '#eef1f4',
    32,
  );
  for (let i = 1; i <= 3; i++) {
    const [x, y, z] = cube[i];
    c.rod([x * 1.02, 0.02, z * 1.02], [x, y - R * 0.8, z], 0.05, '#c3ccd1', 10).spin(
      x * 1.02,
      0.026,
      z * 1.02,
      [
        [0.17, 0],
        [0.17, 0.1],
        [0.05, 0.13],
      ],
      '#e6eaea',
      16,
    );
    c.bar([x * 1.12, 0.04, z * 1.12], [x * 1.06, y - R * 0.7, z * 1.06], 0.05, '#aab4b9');
  }
  for (const [x, z] of [
    [-1.33, 1.33],
    [1.33, 1.33],
    [1.33, -1.33],
    [-1.33, -1.33],
  ])
    cypress(c, x, z, 0.6);
  for (let i = 0; i < 7; i++)
    c.rod([-0.6 + i * 0.2, 0.02, 1.4], [-0.6 + i * 0.2, 0.42, 1.4], 0.006, '#d5dade', 4).leaf(
      [
        [-0.6 + i * 0.2, 0.32, 1.4],
        [-0.5 + i * 0.2, 0.32, 1.41],
        [-0.5 + i * 0.2, 0.42, 1.41],
        [-0.6 + i * 0.2, 0.42, 1.4],
      ],
      ['#c93a30', '#2f5aa0', '#e2b84a', '#2f7d57', '#f3efe6', '#7a4a9c', '#e8a321'][i],
    );
}

function louvre(c: Carver) {
  const { k } = c,
    S: Paint = ['#dccfae', 5],
    T: Paint = ['#cbbd9a', 5],
    ZINC = '#5d7180';
  plot(k, 3.96, '#d6cfbc');
  /** A wing: arcade, tall windows, attic, steep roof with its dormers and chimneys. */
  const wing = (x: number, z: number, w: number, d: number, h: number, roof: number, turnIt = false) => {
    c.rise(rect(w, d, x, z), 0.02, h, S);
    for (let s = 0; s < 4; s++) {
      const on = flat(x, z, (s * Math.PI) / 2),
        [l, o] = s % 2 ? [d, w / 2] : [w, d / 2],
        n = Math.max(1, Math.round(l / 0.17));
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * l,
          at = (yy: number, hh: number, ww: number) => {
            c.arch(on, u, yy, ww, hh, '#54656f', { out: o + 0.005, glow: 0.6 }).hood(on, u, yy, ww, hh, 0.012, T, {
              out: o + 0.016,
            });
          };
        at(0.06, h * 0.32, 0.085);
        at(h * 0.48, h * 0.34, 0.065);
        if (i)
          c.plate(
            on,
            [
              [u - l / n / 2 - 0.012, 0.02],
              [u - l / n / 2 + 0.012, 0.02],
              [u - l / n / 2 + 0.012, h],
              [u - l / n / 2 - 0.012, h],
            ],
            0.018,
            T,
            0,
            o,
          );
        // Statues of great men on the balustrade.
        if (i % 2) c.tuftStone(on(u, h + 0.075, o - 0.02), 0.032, S);
      }
      for (const [y, t] of [
        [h * 0.42, 0.024],
        [h - 0.02, 0.045],
      ])
        k.box(...on(0, y, o), s % 2 ? 0.05 : l + 0.04, t, s % 2 ? l + 0.04 : 0.05, '#e9dcc3');
    }
    c.k.hip(x, h + 0.025, z, w - 0.05, roof, d - 0.05, ZINC, turnIt ? 0.4 : 0.42);
    // Chimneys stand on the long roofs, a gilded crest on the pavilions.
    const long = w > d * 1.5 || d > w * 1.5,
      L = Math.max(w, d);
    if (long)
      for (let i = 0; i < 5; i++) {
        const u = ((i + 0.5) / 5 - 0.5) * L * 0.62,
          [X, Z] = w > d ? [x + u, z] : [x, z + u];
        k.box(X, h, Z, w > d ? 0.06 : 0.13, roof + 0.12, w > d ? 0.13 : 0.06, '#c9b48d');
      }
    else
      c.skirt(rect(w * 0.42, d * 0.42, x, z), h + 0.025 + roof, rect(w * 0.42, d * 0.42, x, z), h + 0.06 + roof, GOLD);
  };
  wing(-1.55, 0.15, 0.62, 3, 0.72, 0.26, true);
  wing(1.55, 0.15, 0.62, 3, 0.72, 0.26, true);
  wing(0, -1.55, 3.1, 0.6, 0.76, 0.28);
  // Pavilions: higher, with square domes.
  for (const [x, z, w, h, r] of [
    [-1.55, -1.5, 0.74, 1.0, 0.42],
    [1.55, -1.5, 0.74, 1.0, 0.42],
    [0, -1.52, 0.78, 1.1, 0.5],
    [-1.55, 0.2, 0.72, 0.94, 0.38],
    [1.55, 0.2, 0.72, 0.94, 0.38],
    [-1.55, 1.55, 0.72, 0.94, 0.38],
    [1.55, 1.55, 0.72, 0.94, 0.38],
  ])
    wing(x, z, w, w, h, r);
  c.arch(flat(0, -1.52), 0, 0.02, 0.24, 0.42, DARK, { out: 0.4, glow: 0.3 });
  // The pyramid of glass, its three daughters, its triangles of water.
  const pyramid = (x: number, z: number, w: number, h: number, n: number) => {
    for (let s = 0; s < 4; s++) {
      const on = flat(x, z, (s * Math.PI) / 2),
        p = (i: number, j: number): P3 => {
          // Diamonds: `i` along one edge, `j` along the other.
          const t = (i + j) / n;
          return on(((j - i) / n) * (w / 2), 0.03 + h * (1 - t), (w / 2) * t);
        };
      c.face([p(n, 0), p(0, n), p(0, 0)], '#9cc6d8', { glow: 0.55 });
      const lift = (q: P3): P3 => [x + (q[0] - x) * 1.008, q[1] * 1.006, z + (q[2] - z) * 1.008];
      for (let i = 0; i <= n; i++) {
        c.bar(lift(p(i, 0)), lift(p(i, n - i)), i ? 0.008 : 0.016, '#e6edf0');
        c.bar(lift(p(0, i)), lift(p(n - i, i)), i ? 0.008 : 0.016, '#e6edf0');
      }
      c.bar(lift(p(n, 0)), lift(p(0, n)), 0.014, '#e6edf0');
    }
  };
  pyramid(0, 0.05, 1.24, 0.76, 14);
  for (const [x, z] of [
    [-0.86, 0.05],
    [0.86, 0.05],
    [0, -0.86],
  ])
    pyramid(x, z, 0.26, 0.17, 4);
  for (const s of [-1, 1])
    for (const e of [-1, 1]) {
      const l: P2[] = [
        [s * 0.12, e * 0.88],
        [s * 0.84, e * 0.88],
        [s * 0.84, e * 0.2],
      ];
      const v = s * e > 0 ? l : [...l].reverse();
      c.rise(
        v.map(([x, z]): P2 => [x, z + 0.05]),
        0.018,
        0.045,
        '#8b8f8e',
      ).lid(turn(v, 0, 0.94, s * 0.036, e * 0.036 + 0.05), 0.048, WATER, 0.18);
    }
  // Lamps of the Second Empire, benches, clipped trees towards the street.
  for (const x of [-1.05, -0.5, 0.5, 1.05])
    c.rod([x, 0.02, 1.4], [x, 0.32, 1.4], 0.01, '#2f3a35', 6).ball(x, 0.34, 1.4, 0.032, '#fff1c4', 8, 1);
  trees(
    c,
    [
      [-0.95, 1.75],
      [-0.55, 1.75],
      [0.55, 1.75],
      [0.95, 1.75],
    ],
    1,
  );
}

export const EMBLEMS: Record<string, (c: Carver) => void> = { liberty, corcovado, bigben, opera, atomium, louvre };
