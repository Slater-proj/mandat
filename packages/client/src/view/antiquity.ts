/** The old wonders of the world: temples, tombs, cathedrals and castles. The street is towards +z. */
import { along, type Carver, flat, mix, type P2, type P3, type Paint, rect, ring, turn, type Wall } from './carve.ts';
import { plot } from './models.ts';
import { loft } from './sculpt.ts';
import { LAWN, PAVE, trees, WATER } from './skyline.ts';

const SAND: Paint = ['#d8bd8a', 5],
  LIME: Paint = ['#ddd0b2', 5],
  MARBLE = '#f2efe7',
  GOLD = '#e2b84a',
  DARK = '#2f2a26';
/** A point of an oval wall: from the angle, the height and how far out. */
const oval =
  (a: number, b: number): Wall =>
  (w, y, out) => [Math.sin(w) * (a + out), y, Math.cos(w) * (b + out)];

function colosseum(c: Carver) {
  const { k } = c,
    TRAV: Paint = ['#d9c29a', 5],
    TUFF: Paint = ['#c4a67a', 5],
    [A, B, N] = [2.14, 1.8, 60],
    /** The south side fell in 1349: there, only the inner ring still stands. */
    whole = (i: number) => {
      const w = i / N;
      return w > 0.36 || w < 0.02;
    };
  plot(k, 4.96, '#cdbf9e');
  const level = (a: number, b: number, y: number, h: number, i: number, p: Paint, attic = false) => {
    const w = (q: number) => (q / N) * Math.PI * 2,
      on = oval(a, b),
      [l, r, m] = [w(i), w(i + 1), w(i + 0.5)],
      half = (r - l) / 2,
      // Along the wall, an opening is measured in cells.
      R = Math.hypot(Math.cos(m) * a, Math.sin(m) * b),
      face: Wall = (u, yy, o) => on(m + u / R, yy, o);
    c.face([on(l, y, 0), on(r, y, 0), on(r, y + h, 0), on(l, y + h, 0)], p);
    if (attic)
      c.plate(
        face,
        [
          [-0.03, y + 0.14],
          [0.03, y + 0.14],
          [0.03, y + 0.22],
          [-0.03, y + 0.22],
        ],
        0.004,
        DARK,
      );
    else {
      c.arch(face, 0, y + 0.03, half * R * 1.24, h * 0.72, DARK, { out: 0.005, glow: 0.12 });
      c.hood(face, 0, y + 0.03, half * R * 1.24, h * 0.72, 0.022, p, { out: 0.018 });
    }
    // Engaged column between two bays, then the belt of the storey.
    const e = on(l, 0, 0.01);
    c.spin(
      e[0],
      y,
      e[2],
      [
        [0.03, 0],
        [0.022, 0.03],
        [0.02, h - 0.05],
        [0.032, h - 0.02],
      ],
      p,
      6,
    );
    c.face(
      [on(l, y + h - 0.035, 0.035), on(r, y + h - 0.035, 0.035), on(r, y + h, 0.035), on(l, y + h, 0.035)],
      '#e6d5b0',
    )
      .face([on(l, y + h, 0.035), on(r, y + h, 0.035), on(r, y + h, -0.03), on(l, y + h, -0.03)], '#e6d5b0')
      .face(
        [on(r, y + h - 0.035, 0.035), on(l, y + h - 0.035, 0.035), on(l, y + h - 0.035, 0), on(r, y + h - 0.035, 0)],
        p,
      );
  };
  const back = (a: number, b: number, y0: number, y1: number, i: number, p: Paint) => {
    const on = oval(a, b),
      [l, r] = [(i / N) * 6.2832, ((i + 1) / N) * 6.2832];
    c.face([on(r, y0, 0), on(l, y0, 0), on(l, y1, 0), on(r, y1, 0)], p);
    c.face([on(l, y1, 0), on(l, y1, 0.14), on(r, y1, 0.14), on(r, y1, 0)].reverse(), p);
  };
  for (let i = 0; i < N; i++) {
    if (whole(i)) {
      for (let q = 0; q < 3; q++) level(A, B, 0.02 + q * 0.44, 0.44, i, TRAV);
      level(A, B, 1.34, 0.48, i, TRAV, true);
      back(A - 0.12, B - 0.12, 0.5, 1.82, i, TUFF);
    }
    for (let q = 0; q < 2; q++) level(A - 0.36, B - 0.36, 0.02 + q * 0.44, 0.44, i, TUFF);
  }
  // The wall ends in two slopes of brick, shored up two centuries ago.
  for (const [i, s] of [
    [N * 0.02, 1],
    [N * 0.36, -1],
  ] as const) {
    const w = (Math.ceil(i) / N) * Math.PI * 2,
      on = oval(A, B);
    for (const e of [0, -0.13]) {
      const v: P3[] = [on(w, 0.02, e), on(w + s * 0.34, 0.02, e), on(w, 1.8, e)];
      c.leaf(v, ['#b98a62', 3]);
    }
    c.leaf(
      [on(w + s * 0.34, 0.02, 0), on(w, 1.8, 0), on(w, 1.8, -0.13), on(w + s * 0.34, 0.02, -0.13)],
      ['#b98a62', 3],
    );
  }
  // Tiers of seats, broken here and there, down to the arena.
  const z1 = (B - 0.36) / (A - 0.36),
    tiers: P2[] = [];
  for (let i = 0; i <= 12; i++) {
    const r = mix(0.98, A - 0.4, i / 12),
      y = mix(0.24, 0.9, (i / 12) ** 1.15);
    if (i) tiers.push([r, tiers[tiers.length - 1][1]]);
    tiers.push([r, y]);
  }
  c.spin(
    0,
    0,
    0,
    // From the rim down to the arena: the steps face the inside.
    tiers.reverse(),
    (a, h) => (Math.sin(a * 60) + Math.sin(a * 23 + h * 9) > 0.9 ? '#a98f68' : h > 0.5 ? '#c9b083' : '#d8c59c'),
    48,
    { z1 },
  );
  c.spin(
    0,
    0.02,
    0,
    [
      [0.98, 0.24],
      [0.98, 0.02],
      [0, 0.02],
    ],
    '#8d7a5b',
    40,
    { z1 },
  );
  // Half of the arena floor is back; the corridors of the beasts show under the other half.
  for (let i = -4; i <= 4; i++) {
    const d = Math.sqrt(1 - (i / 5) ** 2) * 0.78;
    k.box(i * 0.17, 0.03, -d / 2 - 0.02, 0.035, 0.15, d, '#a98f68');
  }
  c.lid(
    ring((a) => 0.96 * (Math.cos(a) > -0.05 ? 1 : 0.02), 40).map(([x, z]): P2 => [x, z * z1]),
    0.21,
    '#dcc79a',
  );
  k.box(0.02, 0.18, 0, 1.86, 0.03, 0.03, '#a98f68');
  trees(
    c,
    [
      [-2.2, 2.1],
      [2.2, 2.1],
      [-2.2, -2.1],
      [2.2, -2.1],
    ],
    1.3,
  );
}

function parthenon(c: Carver) {
  const { k } = c,
    OLD: Paint = ['#e8dcc0', 5];
  plot(k, 3.96, '#c9b793');
  // The rock of the Acropolis, then three steps.
  c.rock(
    0,
    0,
    0.34,
    (t, a) => (1.78 - t * 0.1) / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) ** 0.8,
    (t) => (t > 0.7 ? '#cdbb95' : '#b8a27a'),
    30,
    4,
    0.03,
    true,
  );
  const [W, D] = [1.52, 2.95];
  for (let i = 0; i < 3; i++) k.box(0, 0.34 + i * 0.045, 0, W + 0.3 - i * 0.09, 0.045, D + 0.3 - i * 0.09, '#e4ddcc');
  const y = 0.475,
    h = 0.66,
    spots: P2[] = [];
  for (let i = 0; i < 8; i++)
    for (const s of [-1, 1]) spots.push([mix(-W / 2, W / 2, i / 7) * 0.95, s * (D / 2) * 0.97]);
  for (let i = 1; i < 16; i++)
    for (const s of [-1, 1]) spots.push([s * (W / 2) * 0.95, mix(-D / 2, D / 2, i / 16) * 0.97]);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) spots.push([mix(-0.46, 0.46, i / 5), s * 1.16]);
  for (const [x, z] of spots) {
    c.spin(
      x,
      y,
      z,
      [
        [0.062, 0],
        [0.058, h * 0.4],
        [0.047, h - 0.07],
        [0.068, h - 0.035],
      ],
      (a) => (Math.floor(a * 16) % 2 ? '#d9cba9' : OLD),
      16,
    );
    k.box(x, y + h - 0.036, z, 0.145, 0.036, 0.145, '#e4ddcc');
  }
  // Architrave, triglyphs, cornice. The middle of the long sides was blown up in 1687.
  const beam = (x: number, z: number, w: number, d: number) => {
    k.box(x, y + h, z, w, 0.075, d, '#e9dcc3')
      .box(x, y + h + 0.075, z, w * 0.985, 0.075, d * 0.985, '#e4ddcc')
      .box(x, y + h + 0.15, z, w + 0.05, 0.03, d + 0.05, '#f4ecd8');
    const [l, along] = w > d ? [w, true] : [d, false];
    for (let i = 0; i <= l / 0.1; i++)
      for (const s of [-1, 1]) {
        const u = i * 0.1 - l / 2;
        if (along) k.box(x + u, y + h + 0.08, z + (s * d) / 2, 0.036, 0.066, 0.014, '#cbb98f');
        else k.box(x + (s * w) / 2, y + h + 0.08, z + u, 0.014, 0.066, 0.036, '#cbb98f');
      }
  };
  beam(0, (D / 2) * 0.97, W + 0.1, 0.17);
  beam(0, (-D / 2) * 0.97, W + 0.1, 0.17);
  for (const s of [-1, 1]) {
    beam(s * (W / 2) * 0.95, 0.94, 0.16, 0.96);
    beam(s * (W / 2) * 0.95, -0.98, 0.16, 0.88);
  }
  beam((W / 2) * 0.95, 0, 0.16, 1.1);
  // Pediments with what is left of the gods.
  for (const s of [-1, 1]) {
    const on = flat(0, 0, s > 0 ? 0 : Math.PI),
      b = y + h + 0.18,
      o = (D / 2) * 0.97 - 0.06;
    c.plate(
      on,
      [
        [-W / 2, b],
        [W / 2, b],
        [0, b + 0.27],
      ],
      0.06,
      OLD,
      0,
      o,
    );
    for (const e of [-1, 1]) {
      const [p, q]: P3[] = [on(e * (W / 2 + 0.06), b + 0.005, o + 0.05), on(0, b + 0.3, o + 0.05)];
      c.bar(p, q, 0.13, '#f4ecd8', 0, 0.03);
    }
    for (const [u, r] of [
      [-0.42, 0.04],
      [-0.26, 0.055],
      [-0.08, 0.08],
      [0.1, 0.08],
      [0.24, 0.05],
      [0.44, 0.035],
    ]) {
      const [X, Y, Z] = on(u, b, o + 0.075);
      c.spin(
        X,
        Y,
        Z,
        [
          [r * 0.5, 0],
          [r * 0.42, r],
          [r * 0.5, r * 1.6],
          [r * 0.2, r * 2],
          [r * 0.24, r * 2.3],
          [0, r * 2.6],
        ],
        '#efe6d0',
        8,
      );
    }
  }
  // Walls of the sanctuary, half fallen, and its great door.
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++)
      k.box(
        s * 0.46,
        y,
        -0.86 + i * 0.245,
        0.07,
        0.2 + ((i * 7 + (s > 0 ? 3 : 0)) % 5) * 0.09,
        0.246,
        i % 2 ? '#e4ddcc' : '#e9dcc3',
      );
  k.box(-0.3, y, 0.98, 0.34, 0.56, 0.06, '#e9dcc3')
    .box(0.3, y, 0.98, 0.34, 0.56, 0.06, '#e9dcc3')
    .box(0, y, -0.98, 0.94, 0.46, 0.06, '#e4ddcc');
  // Drums and blocks lie where they fell. Steps cut in the rock lead up from the street.
  for (let i = 0; i < 16; i++) {
    const s = k.rnd() < 0.5 ? -1 : 1,
      [x, z, r] = [s * mix(1.12, 1.45, k.rnd()), mix(-1.5, 1.2, k.rnd()), k.rnd() * 3];
    if (i % 3) k.box(x, 0.33, z, 0.09, 0.05, 0.13, '#e4ddcc', 0, r);
    else c.rod([x, 0.38, z], [x + Math.cos(r) * 0.12, 0.38, z + Math.sin(r) * 0.12], 0.045, '#e8dcc0', 10);
  }
  for (let i = 0; i < 8; i++) k.box(0, 0.02, 1.94 - i * 0.045, 0.7, 0.042 * (i + 1), 0.05, '#d9cba9');
  for (const [x, z] of [
    [-1.74, 1.74],
    [1.74, 1.74],
    [1.74, -1.74],
  ])
    k.tree(x, z, 1.1, '#8a9a5a', 0.02);
}

function giza(c: Carver) {
  const { k } = c;
  plot(k, 5.96, '#dcc593');
  /** Courses of blocks, one narrower than the other. `smooth`: height from which the casing is still in place. */
  const pyramid = (x: number, z: number, w: number, h: number, n: number, smooth = 2) => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n];
      if (a >= smooth) {
        c.skirt(rect(w * (1 - a) + 0.02, undefined, x, z), h * a, rect(0.001, 0.001, x, z), h, '#ede2c4');
        break;
      }
      const s = w * (1 - a);
      c.skirt(rect(s, s, x, z), 0.02 + h * a, rect(s * 0.996, s * 0.996, x, z), 0.02 + h * b, [
        i % 3 === 1 ? '#cfb07a' : i % 3 ? '#d8bd8a' : '#c9a970',
        5,
      ]);
      const [o, e] = [rect(s * 0.996, s * 0.996, x, z), rect(w * (1 - b), w * (1 - b), x, z)];
      c.skirt(o, 0.02 + h * b, e, 0.02 + h * b, SAND);
      // A few missing stones, so that no edge is a ruler line.
      for (let q = 0; q < 4; q++) {
        const on = flat(x, z, (q * Math.PI) / 2),
          u = (k.rnd() - 0.5) * s * 0.9,
          [X, Y, Z] = on(u, 0.02 + h * b, (w * (1 - b)) / 2 + 0.012);
        k.box(X, Y, Z, 0.09, h / n / 2, 0.09, '#c9a970', 0, (q * Math.PI) / 2);
      }
    }
  };
  pyramid(-0.85, -0.72, 3.9, 2.55, 34);
  pyramid(1.94, -1.9, 1.86, 1.28, 22, 0.76);
  for (let i = 0; i < 3; i++) pyramid(2.45, -0.35 + i * 0.62, 0.5, 0.34, 7);
  // Way in of the great one, on the street side.
  c.plate(
    flat(-0.85, 1.12),
    [
      [-0.1, 0.16],
      [0.1, 0.16],
      [0.1, 0.32],
      [0, 0.4],
      [-0.1, 0.32],
    ],
    0.02,
    DARK,
  );
  // The Sphinx: lion's body in weathered layers, paws, and the king's head in its striped cloth.
  c.put(1.35, 0.02, 2.02, Math.PI / 2, () => {
    const layer = (_: number, high: number) => (Math.floor(high * 4 + 9) % 2 ? '#c9a970' : '#d8bd8a');
    k.box(0, 0, -0.1, 0.66, 0.05, 1.9, '#bfa06c');
    loft(
      k,
      [
        [0, 0.16, -0.95, 0.03, 0.04],
        [0, 0.2, -0.88, 0.17, 0.16],
        [0, 0.22, -0.6, 0.21, 0.19],
        [0, 0.22, -0.2, 0.185, 0.185],
        [0, 0.26, 0.15, 0.185, 0.21],
        [0, 0.32, 0.34, 0.17, 0.22],
        [0, 0.34, 0.42, 0.09, 0.14],
      ],
      layer,
      14,
    );
    for (const s of [-1, 1]) {
      loft(
        k,
        [
          [s * 0.13, 0.1, 0.2, 0.06, 0.07],
          [s * 0.13, 0.1, 0.5, 0.055, 0.062],
          [s * 0.13, 0.09, 0.78, 0.055, 0.056],
          [s * 0.13, 0.08, 0.84, 0.03, 0.035],
        ],
        layer,
        10,
      );
      loft(
        k,
        [
          [s * 0.2, 0.12, -0.9, 0.05, 0.06],
          [s * 0.21, 0.17, -0.6, 0.08, 0.13],
          [s * 0.21, 0.1, -0.36, 0.06, 0.07],
          [s * 0.21, 0.08, -0.26, 0.03, 0.04],
        ],
        layer,
        10,
      );
      // Side cloth of the head, folded over the shoulders.
      c.bar([s * 0.12, 0.76, 0.36], [s * 0.155, 0.46, 0.4], 0.06, '#d8bd8a', 0, 0.13);
    }
    loft(
      k,
      [
        [0, 0.44, 0.36, 0.1, 0.1],
        [0, 0.56, 0.39, 0.095, 0.105],
        [0, 0.66, 0.4, 0.105, 0.115],
        [0, 0.76, 0.38, 0.11, 0.12],
        [0, 0.82, 0.36, 0.08, 0.09],
        [0, 0.845, 0.36, 0.02, 0.02],
      ],
      (h) => (Math.floor(h * 14) % 2 ? '#cfb07a' : '#dcc593'),
      14,
    );
    k.box(0, 0.62, 0.5, 0.13, 0.17, 0.03, '#d8bd8a')
      .box(0, 0.58, 0.5, 0.09, 0.03, 0.03, '#d8bd8a')
      .box(0, 0.625, 0.518, 0.06, 0.012, 0.006, '#a98a58');
    for (const s of [-1, 1]) k.box(s * 0.034, 0.715, 0.517, 0.034, 0.016, 0.006, '#7d6440');
  });
  // Temple in front of the paws, causeway, palms and boulders.
  for (const [x, z, w, d] of [
    [2.5, 2.02, 0.05, 1],
    [2.72, 2.02, 0.05, 1],
    [2.6, 1.52, 0.28, 0.05],
    [2.6, 2.52, 0.28, 0.05],
  ])
    k.box(x, 0.02, z, w, 0.16, d, '#c9a970');
  k.box(0.2, 0.012, 2.62, 0.4, 0.016, 0.7, '#cdb27c').box(-0.85, 0.012, 1.9, 0.3, 0.016, 1.6, '#cdb27c');
  for (const [x, z] of [
    [-2.5, 2.5],
    [-2.2, 2.2],
    [-2.6, 1.7],
    [0.7, 2.72],
    [2.7, 2.78],
  ])
    palm(c, x, z, 0.5 + k.rnd() * 0.2);
  for (let i = 0; i < 26; i++)
    k.box(
      (k.rnd() - 0.5) * 5.6,
      0.01,
      1.35 + k.rnd() * 1.4,
      0.05 + k.rnd() * 0.06,
      0.03,
      0.06,
      '#c9a970',
      0,
      k.rnd() * 3,
    );
}
/** A palm: a bent trunk, and leaves that hang around its head. */
export function palm(c: Carver, x: number, z: number, h: number, y = 0.02) {
  const { k } = c,
    a = k.rnd() * 6.28,
    top: P3 = [x + Math.sin(a) * h * 0.16, y + h, z + Math.cos(a) * h * 0.16];
  c.rod(
    [x, y, z],
    [x + Math.sin(a) * h * 0.05, y + h * 0.55, z + Math.cos(a) * h * 0.05],
    0.022,
    '#8a6a48',
    6,
    0.017,
  ).rod([x + Math.sin(a) * h * 0.05, y + h * 0.55, z + Math.cos(a) * h * 0.05], top, 0.017, '#8a6a48', 6, 0.013);
  for (let i = 0; i < 11; i++) {
    const w = (i / 11) * 6.283 + k.rnd() * 0.3,
      l = h * (0.34 + k.rnd() * 0.1),
      p = (t: number, s: number): P3 => [
        top[0] + Math.sin(w) * l * t + Math.cos(w) * s,
        top[1] + l * (0.75 * t - 1.2 * t * t),
        top[2] + Math.cos(w) * l * t - Math.sin(w) * s,
      ],
      e = h * 0.055;
    c.leaf([p(0, 0), p(0.45, -e), p(0.55, 0), p(0.45, e)], i % 2 ? '#6f9a4a' : '#5b8a42')
      .leaf([p(0.45, -e), p(1, 0), p(0.55, 0)], '#6f9a4a')
      .leaf([p(0.55, 0), p(1, 0), p(0.45, e)], '#5b8a42');
  }
}

function angkor(c: Carver) {
  const { k } = c,
    S: Paint = ['#a8a08c', 5],
    D: Paint = ['#8f8874', 5];
  plot(k, 4.96, LAWN);
  // The moat all round, and the causeway of the naga.
  for (let s = 0; s < 4; s++) {
    const [x, , z] = flat(0, 0, (s * Math.PI) / 2)(0, 0, 2.2),
      wide = s % 2 ? 0 : 1;
    k.box(x, 0.012, z, wide ? 4.86 : 0.44, 0.016, wide ? 0.44 : 3.98, WATER, 0.1);
  }
  k.box(0, 0.02, 1.95, 0.42, 0.05, 1, '#b0a999');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) k.box(s * 0.2, 0.07, 1.5 + i * 0.11, 0.025, 0.05, 0.025, '#8f8874');
    c.rod([s * 0.2, 0.125, 1.46], [s * 0.2, 0.125, 2.4], 0.017, S, 6);
    // Seven heads fan out at the end of the balustrade.
    c.plate(
      flat(s * 0.2, 2.42),
      [
        [-0.05, 0.1],
        [0.05, 0.1],
        [0.08, 0.24],
        [0, 0.29],
        [-0.08, 0.24],
      ],
      0.025,
      S,
    );
  }
  /** Gallery with pillars under a rounded roof, around a square. */
  const gallery = (w: number, d: number, y: number, h: number) => {
    for (let s = 0; s < 4; s++) {
      const [l, o] = s % 2 ? [d, w / 2] : [w, d / 2],
        on = flat(0, 0, (s * Math.PI) / 2),
        n = Math.round(l / 0.13);
      c.face(
        [on(-l / 2, y, o - 0.13), on(l / 2, y, o - 0.13), on(l / 2, y + h, o - 0.13), on(-l / 2, y + h, o - 0.13)],
        D,
      );
      for (let i = 0; i <= n; i++) {
        const [X, Y, Z] = on((i / n - 0.5) * (l - 0.05), y, o - 0.02);
        k.box(X, Y, Z, 0.04, h, 0.04, '#a8a08c', 0, (s * Math.PI) / 2);
      }
      const roof: P2[] = [
        [0.03, 0],
        [0.02, 0.05],
        [-0.04, 0.1],
        [-0.13, 0.13],
        [-0.22, 0.1],
        [-0.28, 0],
      ];
      for (let i = 0; i < roof.length - 1; i++) {
        const [[a, p], [b, q]] = [roof[i], roof[i + 1]],
          m = l / 2 + 0.03;
        c.face(
          [on(-m, y + h + p, o + a), on(m, y + h + p, o + a), on(m, y + h + q, o + b), on(-m, y + h + q, o + b)],
          i % 2 ? S : D,
        );
      }
      c.face(
        [
          on(-l / 2, y, o - 0.27),
          on(l / 2, y, o - 0.27),
          on(l / 2, y + h, o - 0.27),
          on(-l / 2, y + h, o - 0.27),
        ].reverse(),
        D,
      );
    }
  };
  const terrace = (w: number, y0: number, y1: number) => {
    for (let i = 0; i < 4; i++) c.rise(rect(w - i * 0.05), mix(y0, y1, i / 4), mix(y0, y1, (i + 1) / 4), i % 2 ? D : S);
  };
  terrace(3.5, 0.02, 0.22);
  gallery(3.3, 3.3, 0.22, 0.2);
  terrace(2.35, 0.22, 0.66);
  gallery(2.2, 2.2, 0.66, 0.18);
  terrace(1.55, 0.66, 1.3);
  gallery(1.42, 1.42, 1.3, 0.16);
  /** A lotus bud of stone: nine crowns, each with its row of petals. */
  const bud = (x: number, z: number, y: number, r: number, h: number) => {
    c.rise(
      ring((_, i) => r * (i % 3 ? 1 : 1.16), 12, x, z, Math.PI / 12),
      y,
      y + h * 0.26,
      S,
    );
    for (let q = 0; q < 4; q++)
      c.arch(flat(x, z, (q * Math.PI) / 2), 0, y, r * 0.8, h * 0.22, DARK, { out: r * 1.12, glow: 0.2 });
    for (let i = 0; i < 8; i++) {
      const t = i / 8,
        R = r * (1.12 - t ** 1.7 * 0.95),
        y0 = y + h * (0.26 + t * 0.62);
      c.skirt(
        ring((_, q) => R * (q % 2 ? 0.86 : 1), 16, x, z),
        y0,
        ring((_, q) => R * (q % 2 ? 0.86 : 1.06), 16, x, z),
        y0 + h * 0.055,
        i % 2 ? '#b5ad97' : S,
      );
      c.rise(
        ring((_, q) => R * (q % 2 ? 0.8 : 0.92), 16, x, z),
        y0 + h * 0.055,
        y0 + h * 0.08,
        D,
      );
    }
    c.spin(
      x,
      y + h * 0.88,
      z,
      [
        [r * 0.24, 0],
        [r * 0.16, h * 0.06],
        [0, h * 0.13],
      ],
      S,
      8,
    );
  };
  bud(0, 0, 1.3, 0.34, 1.9);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      bud(sx * 0.62, sz * 0.62, 1.3, 0.21, 1.15);
      bud(sx * 1.02, sz * 1.02, 0.66, 0.15, 0.66);
    }
  // Steep stairs on each face, doors of the first wall, two libraries.
  for (let s = 0; s < 4; s++) {
    const on = flat(0, 0, (s * Math.PI) / 2);
    for (const [o, y0, y1, n] of [
      [1.75, 0.02, 0.22, 4],
      [1.17, 0.22, 0.66, 8],
      [0.77, 0.66, 1.3, 11],
    ])
      for (let i = 0; i < n; i++) {
        const [X, , Z] = on(0, 0, o + ((n - i) / n) * 0.2 - 0.02);
        k.box(X, y0, Z, 0.26, ((y1 - y0) * (i + 1)) / n, 0.024, '#b0a999', 0, (s * Math.PI) / 2);
      }
    const [x, , z] = on(0, 0, 1.58);
    c.rise(rect(0.36, 0.36, x, z), 0.22, 0.56, S);
    c.arch(on, 0, 0.22, 0.17, 0.26, DARK, { out: 1.77, glow: 0.2 });
    c.spin(
      x,
      0.56,
      z,
      [
        [0.2, 0],
        [0.18, 0.1],
        [0.1, 0.24],
        [0.03, 0.34],
        [0, 0.38],
      ],
      D,
      10,
    );
  }
  for (const s of [-1, 1]) {
    k.box(s * 0.75, 0.02, 1.88, 0.3, 0.12, 0.2, '#a8a08c').gable(
      s * 0.75,
      0.14,
      1.88,
      0.24,
      0.1,
      0.34,
      '#8f8874',
      true,
    );
    palm(c, s * 1.3, 1.9, 0.7);
    palm(c, s * 1.7, 1.86, 0.55);
    palm(c, s * 1.88, -0.6, 0.6);
  }
}

function stonehenge(c: Carver) {
  const { k } = c;
  plot(k, 2.96, LAWN);
  const GREYS = ['#9a9a90', '#a8a79b', '#8d8e86', '#b0aea0'];
  /** A sarsen: no edge is straight, the top leans a little. */
  const stone = (x: number, z: number, w: number, h: number, d: number, ry: number, y = 0.015, lean = 0) =>
    c.put(
      x,
      y,
      z,
      ry,
      () => {
        const p = (a: number, b: number, t: number): P2 => [
            a * (w / 2) * (1 - t * 0.12 + (k.rnd() - 0.5) * 0.14),
            b * (d / 2) * (1 - t * 0.12 + (k.rnd() - 0.5) * 0.16),
          ],
          lay = (t: number): P2[] => [
            p(-0.8, 1, t),
            p(0.8, 1, t),
            p(1, 0.5, t),
            p(1, -0.6, t),
            p(0.7, -1, t),
            p(-0.7, -1, t),
            p(-1, -0.5, t),
            p(-1, 0.6, t),
          ],
          col = GREYS[Math.floor(k.rnd() * 4)],
          l = [0, 0.35, 0.7, 1].map(lay);
        for (let i = 0; i < 3; i++) c.skirt(l[i], h * [0, 0.35, 0.7][i], l[i + 1], h * [0.35, 0.7, 1][i], col);
        c.lid(l[3], h, col);
      },
      1,
      lean,
    );
  const N = 30,
    R = 1.02,
    gone = new Set([11, 12, 14, 17, 18, 19, 22]),
    lintel = new Set([0, 1, 2, 3, 4, 26, 27, 28, 29, 8]);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 6.2832,
      [x, z] = [Math.sin(a) * R, Math.cos(a) * R];
    if (!gone.has(i)) stone(x, z, 0.15, 0.36 * (i > 9 && i < 24 ? 0.8 : 1), 0.085, a, 0.015, i === 9 ? 0.12 : 0);
    if (lintel.has(i)) {
      const b = a + Math.PI / N;
      stone(Math.sin(b) * R, Math.cos(b) * R, 0.225, 0.075, 0.09, b, 0.372);
    }
  }
  // The horseshoe of the five great trilithons, open to the summer sunrise.
  [
    [-0.5, -0.05, 1.45, 0.44],
    [-0.4, -0.46, 0.8, 0.48],
    [0, -0.64, 0, 0.55],
    [0.4, -0.46, -0.8, 0.48],
    [0.5, -0.05, -1.45, 0.44],
  ].forEach(([x, z, a, h], i) => {
    for (const s of [-1, 1])
      if (i !== 3 || s < 0) stone(x + Math.cos(a) * s * 0.13, z - Math.sin(a) * s * 0.13, 0.17, h, 0.1, a);
    if (i !== 3 && i !== 2) stone(x, z, 0.44, 0.085, 0.115, a, h + 0.012);
  });
  // Bluestones between the two rings, fallen blocks, the altar.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 6.283 + 0.1;
    if (i % 5 !== 2) stone(Math.sin(a) * 0.79, Math.cos(a) * 0.79, 0.065, 0.13 + k.rnd() * 0.07, 0.05, a);
  }
  for (const [x, z, a] of [
    [0.28, -0.3, 0.5],
    [-0.85, -0.9, 1.1],
    [0.98, -0.62, 2.1],
    [-1.1, -0.42, 0.2],
  ])
    stone(x, z, 0.42, 0.07, 0.15, a);
  stone(0, 0, 0.5, 0.05, 0.13, 0.3);
  stone(0.1, 1.38, 0.15, 0.3, 0.12, 0, 0.015, 0.16);
  // Worn grass inside, the ditch, the path of the visitors and its rope.
  c.spin(
    0,
    0.012,
    0,
    [
      [1.34, 0],
      [1.3, 0.012],
      [1.24, 0.012],
      [1.2, 0],
    ],
    '#7fa857',
    40,
  );
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * 6.283;
    if (Math.abs(a - 3.14) > 2.7) continue;
    k.box(Math.sin(a) * 1.41, 0.02, Math.cos(a) * 1.41, 0.01, 0.07, 0.01, '#6d5a44');
  }
}

function moai(c: Carver) {
  const { k } = c;
  plot(k, 2.96, LAWN);
  // The platform of black stones, its ramp of pebbles towards the plain.
  c.skirt(rect(2.76, 0.8, 0, -0.55), 0.02, rect(2.62, 0.62, 0, -0.6), 0.26, ['#6d6a62', 5]).lid(
    rect(2.62, 0.62, 0, -0.6),
    0.26,
    '#9b978b',
  );
  c.face(
    [
      [-1.3, 0.022, 0.62],
      [1.3, 0.022, 0.62],
      [1.3, 0.24, -0.26],
      [-1.3, 0.24, -0.26],
    ],
    '#8f8a7c',
  );
  for (let i = 0; i < 34; i++) {
    const t = k.rnd();
    k.box(
      (k.rnd() - 0.5) * 2.5,
      0.01 + t * 0.215,
      0.6 - t * 0.85,
      0.05 + k.rnd() * 0.05,
      0.03,
      0.05,
      ['#5f5c55', '#7a766b', '#99937f'][i % 3],
      0,
      k.rnd() * 3,
    );
  }
  const giant = (x: number, z: number, s: number, hat: boolean, tint: string, y = 0.26, lean = 0) =>
    c.put(
      x,
      y,
      z,
      (k.rnd() - 0.5) * 0.08,
      () => {
        // Body, long hands on the belly.
        loft(
          k,
          [
            [0, 0, 0, 0.13, 0.08],
            [0, 0.06, 0, 0.145, 0.095],
            [0, 0.22, 0, 0.15, 0.09],
            [0, 0.34, 0, 0.165, 0.085],
            [0, 0.4, 0, 0.12, 0.07],
            [0, 0.43, 0, 0.065, 0.055],
            [0, 0.46, 0.005, 0.05, 0.04],
          ],
          tint,
          14,
        );
        for (const q of [-1, 1]) {
          c.bar([q * 0.15, 0.35, 0.01], [q * 0.145, 0.14, 0.035], 0.045, tint);
          c.bar([q * 0.145, 0.15, 0.05], [q * 0.02, 0.09, 0.105], 0.032, tint);
        }
        // The head: as long as the rest, jaw forward, brow like an eave, a nose that takes half of it.
        loft(
          k,
          [
            [0, 0.42, 0.03, 0.055, 0.06],
            [0, 0.45, 0.035, 0.085, 0.085],
            [0, 0.53, 0.02, 0.09, 0.082],
            [0, 0.64, 0.005, 0.083, 0.075],
            [0, 0.74, -0.01, 0.088, 0.085],
            [0, 0.8, -0.015, 0.08, 0.078],
            [0, 0.82, -0.015, 0.03, 0.03],
            [0, 0.822, -0.015, 0.001, 0.001],
          ],
          tint,
          14,
        );
        c.bar([-0.085, 0.735, 0.068], [0.085, 0.735, 0.068], 0.036, tint, 0, 0.03);
        c.bar([0, 0.735, 0.07], [0, 0.585, 0.112], 0.034, tint, 0, 0.036);
        k.box(0, 0.575, 0.1, 0.056, 0.022, 0.036, tint)
          .box(0, 0.525, 0.098, 0.082, 0.014, 0.02, tint)
          .box(0, 0.5, 0.098, 0.074, 0.012, 0.02, tint)
          .box(0, 0.45, 0.095, 0.075, 0.035, 0.03, tint);
        for (const q of [-1, 1]) {
          k.box(q * 0.042, 0.685, 0.074, 0.044, 0.028, 0.008, '#4c4a44').box(
            q * 0.092,
            0.55,
            -0.005,
            0.014,
            0.18,
            0.04,
            tint,
          );
          if (hat)
            k.box(q * 0.042, 0.688, 0.079, 0.026, 0.016, 0.004, '#f3efe6').box(
              q * 0.042,
              0.691,
              0.082,
              0.01,
              0.01,
              0.003,
              '#7a2f22',
            );
        }
        if (hat)
          c.spin(
            0,
            0.81,
            -0.01,
            [
              [0.1, 0],
              [0.115, 0.02],
              [0.115, 0.1],
              [0.07, 0.115],
              [0.065, 0.15],
              [0, 0.155],
            ],
            '#8c4a35',
            14,
          );
      },
      s,
      lean,
    );
  const T = ['#9b978b', '#8f8b80', '#a5a092', '#969180'];
  [0.94, 1.02, 1.1, 1.22, 1.06, 0.98, 0.9].forEach(
    (s, i) => void giant(-1.08 + i * 0.36, -0.6, s, i === 1 || i === 3 || i === 4, T[i % 4]),
  );
  // One never left the quarry, one fell on the way.
  giant(-1.05, 0.98, 0.72, false, T[1], -0.16, 0.13);
  c.put(0.95, 0.09, 1.05, 0.9, () => c.put(0, 0, 0, 0, () => giant(0, 0, 0.7, false, T[2], 0), 1, Math.PI / 2 - 0.06));
  for (const [x, z] of [
    [-0.35, 1.2],
    [0.42, 1.3],
    [1.32, 0.6],
  ])
    palm(c, x, z, 0.5);
}

function petra(c: Carver) {
  const { k } = c,
    ROSE: Paint = ['#d08e6c', 13],
    PINK: Paint = ['#dba382', 13];
  plot(k, 2.96, '#d3a47c');
  // The cliff: bands of rose, ochre and purple, folded by the ages. Its face was cut flat to carve the tomb.
  const bands = ['#c27a58', '#c98460', '#d2946c', '#b86d50', '#c57f5c', '#d59c74', '#b26a52', '#cb8a64'];
  const N = 30,
    M = 13,
    noise = (i: number, j: number) => {
      const q = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
      return q - Math.floor(q);
    },
    // From the left cheek of the gorge, round the back, to the right cheek: the foot of the cliff outside, then the side
    // of the court, then how high it stands. It comes down towards the street, or it would hide the tomb.
    line = (l: readonly P2[], u: number): P2 => {
      const q = u * (l.length - 1),
        e = Math.min(l.length - 2, Math.floor(q));
      return [mix(l[e][0], l[e + 1][0], q - e), mix(l[e][1], l[e + 1][1], q - e)];
    },
    OUT: P2[] = [
      [-1.36, 0.5],
      [-1.4, -0.6],
      [-1.3, -1.38],
      [0, -1.4],
      [1.3, -1.38],
      [1.4, -0.8],
      [1.36, -0.1],
    ],
    COURT: P2[] = [
      [-0.96, 0.42],
      [-0.92, -0.2],
      [-0.6, -0.24],
      [0, -0.24],
      [0.6, -0.24],
      [0.92, -0.2],
      [1.0, -0.06],
    ],
    high = (u: number) =>
      along(
        [
          [0, 1.35],
          [0.17, 2.35],
          [0.33, 2.75],
          [0.5, 2.98],
          [0.67, 2.8],
          [0.83, 2.4],
          [1, 1.5],
        ],
        u,
      ),
    /** Point of the skin: `side` 0 outside, 1 in the court. */
    skin = (side: 0 | 1, i: number, j: number): P3 => {
      const [x, z] = line(side ? COURT : OUT, i / N),
        r = (noise(i + side * 50, j) - 0.5) * (side ? 0.06 : 0.12),
        t = j / M;
      return [
        x * (1 - (side ? 0 : t * 0.1)) + (Math.abs(x) > 0.8 ? r : 0),
        t * (high(i / N) - (side ? 0 : 0.2) + noise(i + side * 9, 3) * 0.14) - (j ? 0 : 0.1),
        z * (1 - (side ? 0 : t * 0.08)) - (side ? Math.abs(r) : r),
      ];
    },
    cliff = (l: readonly [P3, P3, P3, P3], j: number) => {
      const p: Paint = [bands[j % 8], 13];
      c.face([l[0], l[1], l[2]], p).face([l[0], l[2], l[3]], p);
    };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      cliff([skin(0, i + 1, j), skin(0, i, j), skin(0, i, j + 1), skin(0, i + 1, j + 1)], j);
      cliff([skin(1, i, j), skin(1, i + 1, j), skin(1, i + 1, j + 1), skin(1, i, j + 1)], j);
    }
    cliff([skin(0, i + 1, M), skin(0, i, M), skin(1, i, M), skin(1, i + 1, M)], 2);
  }
  // Ends of both cheeks, towards the street.
  for (let j = 0; j < M; j++) {
    cliff([skin(0, 0, j), skin(1, 0, j), skin(1, 0, j + 1), skin(0, 0, j + 1)], j);
    cliff([skin(1, N, j), skin(0, N, j), skin(0, N, j + 1), skin(1, N, j + 1)], j);
  }
  const on = flat(0, -0.2);
  // The face cut flat to carve the tomb.
  c.face([on(-0.86, 0, 0), on(0.86, 0, 0), on(0.86, 2.3, 0), on(-0.86, 2.3, 0)], PINK);
  c.face([on(-0.86, 2.3, 0), on(0.86, 2.3, 0), on(0.86, 2.3, -0.12), on(-0.86, 2.3, -0.12)], ROSE);
  // Ground floor: six columns, the door to the dark, a pediment.
  c.put(0, 0.02, 0, 0, () => {
    k.box(0, 0, 0, 1.5, 0.05, 0.42, '#c67c58').box(0, 0, 0.24, 0.6, 0.03, 0.14, '#c67c58');
    c.face([on(-0.32, 0.05, 0.005), on(0.32, 0.05, 0.005), on(0.32, 0.92, 0.005), on(-0.32, 0.92, 0.005)], '#a95a45');
    c.plate(
      on,
      [
        [-0.12, 0.05],
        [0.12, 0.05],
        [0.12, 0.72],
        [-0.12, 0.72],
      ],
      0.02,
      '#1f1614',
    );
    c.hood(on, 0, 0.05, 0.24, 0.68, 0.04, ROSE, { out: 0.03 });
    for (const x of [-0.62, -0.42, -0.24, 0.24, 0.42, 0.62])
      c.column(x, 0.05, 0.02, 0.052, 0.95, x % 1 > 0 ? ROSE : PINK, 12, 1.55);
    for (const s of [-1, 1]) {
      // Riders carved between the outer columns.
      c.plate(
        on,
        [
          [s * 0.52 - 0.055, 0.3],
          [s * 0.52 + 0.055, 0.3],
          [s * 0.52 + 0.04, 0.62],
          [s * 0.52 - 0.04, 0.62],
        ],
        0.035,
        ROSE,
      );
    }
    k.box(0, 1, -0.04, 1.44, 0.09, 0.3, '#d08e6c').box(0, 1.09, -0.02, 1.52, 0.035, 0.36, '#dba382');
    c.plate(
      on,
      [
        [-0.36, 1.125],
        [0.36, 1.125],
        [0, 1.3],
      ],
      0.3,
      ROSE,
    );
    // Upper floor: a round temple between two halves of a broken pediment, an urn on top.
    k.box(0, 1.12, -0.1, 1.5, 0.12, 0.2, '#c67c58');
    for (const s of [-1, 1]) {
      for (const x of [0.34, 0.5, 0.64]) c.column(s * x, 1.24, -0.02, 0.036, 0.62, ROSE, 10, 1.5);
      k.box(s * 0.49, 1.24, -0.12, 0.4, 0.62, 0.14, '#c67c58').box(s * 0.49, 1.86, -0.07, 0.44, 0.07, 0.26, '#dba382');
      c.plate(
        on,
        s > 0
          ? [
              [0.27, 1.93],
              [0.72, 1.93],
              [0.27, 2.12],
            ]
          : [
              [-0.72, 1.93],
              [-0.27, 1.93],
              [-0.27, 2.12],
            ],
        0.26,
        ROSE,
      );
    }
    c.spin(
      0,
      1.24,
      -0.06,
      [
        [0.13, 0],
        [0.13, 0.62],
      ],
      '#c67c58',
      16,
    );
    for (let i = 0; i < 5; i++) {
      const a = ((i - 2) / 4) * 2.6;
      c.column(Math.sin(a) * 0.17, 1.24, -0.06 + Math.cos(a) * 0.17, 0.028, 0.62, ROSE, 8, 1.4);
    }
    c.spin(
      0,
      1.86,
      -0.06,
      [
        [0.21, 0],
        [0.225, 0.03],
        [0.22, 0.07],
        [0.16, 0.11],
        [0.06, 0.24],
        [0.05, 0.27],
        [0.07, 0.3],
        [0.085, 0.36],
        [0.06, 0.42],
        [0.02, 0.44],
        [0.025, 0.48],
        [0, 0.5],
      ],
      PINK,
      18,
    );
  });
  // Sand, rubble, and two camels waiting for the visitors.
  for (let i = 0; i < 24; i++)
    k.box(
      (k.rnd() - 0.5) * 1.7,
      0.01,
      0.4 + k.rnd() * 0.95,
      0.05 + k.rnd() * 0.05,
      0.03,
      0.06,
      bands[i % 8],
      0,
      k.rnd() * 3,
    );
  for (const [x, z, a] of [
    [-0.55, 0.95, 0.7],
    [0.5, 0.8, -1.2],
  ])
    c.put(x, 0.02, z, a, () => {
      const F = '#b98a5c';
      loft(
        k,
        [
          [0, 0.09, -0.09, 0.02, 0.02],
          [0, 0.1, -0.05, 0.034, 0.036],
          [0, 0.125, 0, 0.034, 0.05],
          [0, 0.1, 0.05, 0.032, 0.036],
          [0, 0.1, 0.09, 0.018, 0.02],
          [0, 0.15, 0.13, 0.014, 0.015],
          [0, 0.185, 0.135, 0.014, 0.014],
          [0, 0.185, 0.17, 0.01, 0.01],
        ],
        F,
        10,
      );
      for (const s of [-1, 1])
        for (const q of [-0.05, 0.05]) c.rod([s * 0.018, 0, q], [s * 0.018, 0.09, q], 0.007, F, 5);
      k.box(0, 0.12, 0, 0.074, 0.03, 0.05, '#b5382d');
    });
}

function pisa(c: Carver) {
  const { k } = c;
  plot(k, 1.96, LAWN);
  c.spin(
    0,
    0.01,
    0,
    [
      [0.78, 0],
      [0.76, 0.02],
      [0, 0.02],
    ],
    '#d9d4c6',
    36,
  );
  c.spin(
    0,
    0.02,
    0,
    [
      [0.6, 0.012],
      [0.52, 0.004],
      [0, 0.004],
    ],
    '#b8b2a2',
    36,
  );
  // Everything leans together, four degrees as the ground decided, a little more for the eye.
  c.put(
    -0.04,
    0.0,
    0,
    0.5,
    () => {
      const R = 0.38,
        M: Paint = [MARBLE, 0];
      c.spin(
        0,
        0,
        0,
        [
          [R + 0.05, 0],
          [R + 0.05, 0.05],
          [R, 0.06],
          [R, 0.48],
          [R + 0.045, 0.5],
          [R + 0.045, 0.53],
          [R - 0.07, 0.535],
        ],
        M,
        30,
      );
      const wall: Wall = (u, y, o) => [Math.sin(u / R) * (R + o), y, Math.cos(u / R) * (R + o)],
        step = (Math.PI * 2 * R) / 15;
      for (let i = 0; i < 15; i++) {
        c.hood(wall, i * step, 0.06, step * 0.7, 0.36, 0.018, M, { out: 0.03 });
        const [x, , z] = wall((i + 0.5) * step, 0, 0.02);
        c.spin(
          x,
          0.06,
          z,
          [
            [0.022, 0],
            [0.018, 0.03],
            [0.018, 0.3],
            [0.028, 0.34],
          ],
          M,
          7,
        );
        c.plate(
          wall,
          [
            [i * step - 0.02, 0.24],
            [i * step, 0.21],
            [i * step + 0.02, 0.24],
            [i * step, 0.27],
          ],
          0.006,
          i % 2 ? '#8ba39d' : '#c98d7a',
        );
      }
      c.arch(wall, 0, 0.06, step * 0.66, 0.32, DARK, { out: 0.012, glow: 0.3 });
      // Six galleries of thirty columns, around a drum.
      for (let f = 0; f < 6; f++) {
        const y = 0.53 + f * 0.345,
          n = 24;
        c.spin(
          0,
          y,
          0,
          [
            [R - 0.09, 0],
            [R - 0.09, 0.345],
          ],
          '#ded8ca',
          24,
        );
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.2832,
            [x, z] = [Math.sin(a) * (R + 0.012), Math.cos(a) * (R + 0.012)];
          c.spin(
            x,
            y,
            z,
            [
              [0.015, 0],
              [0.011, 0.02],
              [0.01, 0.2],
              [0.018, 0.225],
            ],
            M,
            6,
          );
          // Small arches from one column to the next.
          const w: Wall = (u, yy, o) => [
              Math.sin(a + Math.PI / n + u / R) * (R + 0.012 + o),
              yy,
              Math.cos(a + Math.PI / n + u / R) * (R + 0.012 + o),
            ],
            s = (Math.PI * R) / n;
          for (let q = 0; q < 4; q++) {
            const [g, h] = [q, q + 1].map((e) => Math.PI * (1 - e / 4)),
              p = (e: number): P2 => [Math.cos(e) * s * 0.86, y + 0.225 + Math.sin(e) * s * 0.8];
            const [A, B] = [p(g), p(h)];
            c.leaf(
              [w(A[0], A[1], 0.01), w(B[0], B[1], 0.01), w(B[0], y + 0.31, 0.01), w(A[0], y + 0.31, 0.01)],
              MARBLE,
            );
          }
        }
        c.spin(
          0,
          y + 0.3,
          0,
          [
            [R - 0.09, 0],
            [R + 0.03, 0.004],
            [R + 0.045, 0.02],
            [R + 0.045, 0.045],
            [R - 0.09, 0.05],
          ],
          M,
          30,
        );
      }
      // The belfry and its seven bells.
      const y = 2.6;
      c.spin(
        0,
        y,
        0,
        [
          [R - 0.08, 0],
          [R - 0.08, 0.4],
          [R - 0.05, 0.42],
          [R - 0.05, 0.46],
          [R - 0.12, 0.47],
          [R - 0.12, 0.44],
          [0, 0.44],
        ],
        M,
        24,
      );
      const top: Wall = (u, yy, o) => [Math.sin(u) * (R - 0.08 + o), yy, Math.cos(u) * (R - 0.08 + o)];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.2832;
        c.arch((u, yy, o) => top(a + u / (R - 0.08), yy, o), 0, y + 0.05, 0.12, 0.3, DARK, { out: 0.006, glow: 0.3 });
        c.hood((u, yy, o) => top(a + u / (R - 0.08), yy, o), 0, y + 0.05, 0.12, 0.3, 0.016, M, { out: 0.022 });
        const b = top(a, y + 0.2, 0.012);
        c.spin(
          b[0],
          b[1],
          b[2],
          [
            [0.036, -0.05],
            [0.026, 0],
            [0.012, 0.035],
          ],
          '#8a7a4a',
          8,
        );
      }
      c.rod([0, y + 0.44, 0], [0, y + 0.72, 0], 0.007, '#8b979d', 5);
      k.box(0.05, y + 0.63, 0, 0.1, 0.07, 0.006, '#c93a30');
    },
    1,
    0.085,
  );
  for (const [x, z] of [
    [-0.78, 0.78],
    [0.78, -0.78],
    [-0.78, -0.78],
  ])
    k.tree(x, z, 1.1, '#5b9a4a', 0.02);
  k.box(0.5, 0.012, 0.75, 0.2, 0.016, 0.5, '#d9d4c6').bench(0.76, 0.6, Math.PI / 2);
}

function taj(c: Carver) {
  const { k } = c,
    M: Paint = [MARBLE, 0],
    Z = -1.05;
  plot(k, 4.96, LAWN);
  // Garden: the long pool, its paths, rows of cypresses.
  k.box(0, 0.012, 1.22, 0.86, 0.02, 2.4, '#d9c4a0')
    .box(0, 0.03, 1.22, 0.34, 0.012, 2.3, '#efeadd')
    .box(0, 0.036, 1.22, 0.27, 0.012, 2.24, WATER, 0.15);
  k.box(0, 0.012, 1.22, 4.7, 0.018, 0.34, '#d9c4a0')
    .box(0, 0.03, 1.22, 0.62, 0.03, 0.62, '#efeadd')
    .box(0, 0.052, 1.22, 0.4, 0.012, 0.4, WATER, 0.15);
  for (let i = 0; i < 8; i++)
    for (const s of [-1, 1]) {
      const z = 0.28 + i * 0.29;
      if (Math.abs(z - 1.22) < 0.2) continue;
      cypress(c, s * 0.52, z, 0.26);
      if (i % 2) k.tree(s * (1.1 + (i % 3) * 0.42), z, 1.3, '#5b9a4a', 0.02);
    }
  c.rise(rect(4.2, 2.6, 0, Z), 0.02, 0.1, ['#c98a68', 5]);
  c.rise(rect(3.1, 2.44, 0, Z), 0.1, 0.32, M);
  for (let s = 0; s < 4; s++) {
    const on = flat(0, Z, (s * Math.PI) / 2),
      [l, o] = s % 2 ? [2.44, 1.55] : [3.1, 1.22],
      n = Math.round(l / 0.2);
    for (let i = 0; i < n; i++)
      c.arch(on, ((i + 0.5) / n - 0.5) * l, 0.12, 0.13, 0.16, '#dcd8cc', { out: o + 0.004, point: 0.6 });
  }
  // The tomb: a square with its corners cut off, four great porches, eight smaller ones on two floors.
  const w = 1.5,
    e = 0.26,
    body: P2[] = [
      [-w / 2 + e, w / 2],
      [w / 2 - e, w / 2],
      [w / 2, w / 2 - e],
      [w / 2, -w / 2 + e],
      [w / 2 - e, -w / 2],
      [-w / 2 + e, -w / 2],
      [-w / 2, -w / 2 + e],
      [-w / 2, w / 2 - e],
    ].map(([x, z]): P2 => [x, z + Z]),
    y = 0.32;
  c.rise(body, y, y + 0.92, M).rise(
    turn(
      body.map(([x, z]): P2 => [x, z - Z]),
      0,
      1.02,
      0,
      Z,
    ),
    y + 0.92,
    y + 0.98,
    M,
  );
  const niche = (on: Wall, u: number, yy: number, ww: number, h: number, o: number) => {
    c.arch(on, u, yy, ww, h, '#cfc8b8', { out: o, point: 0.7 });
    c.arch(on, u, yy, ww * 0.5, h * 0.55, '#6b6358', { out: o + 0.004, point: 0.7, glow: 0.5 });
    c.hood(on, u, yy, ww, h, 0.02, M, { out: o + 0.02, point: 0.7 });
  };
  for (let s = 0; s < 4; s++) {
    const on = flat(0, Z, (s * Math.PI) / 2);
    c.plate(
      on,
      [
        [-0.3, y],
        [0.3, y],
        [0.3, y + 1.12],
        [-0.3, y + 1.12],
      ],
      0.07,
      M,
      0,
      w / 2,
    );
    niche(on, 0, y + 0.02, 0.4, 0.86, w / 2 + 0.076);
    // Verses in black marble around the great arch.
    for (const q of [-1, 1])
      k.box(...on(q * 0.255, y + 0.04, w / 2 + 0.074), s % 2 ? 0.006 : 0.02, 0.96, s % 2 ? 0.02 : 0.006, '#7a766c');
    for (const q of [-1, 1]) for (const f of [0, 1]) niche(on, q * 0.4, y + 0.04 + f * 0.44, 0.13, 0.36, w / 2 + 0.004);
    const [X, , ZZ] = flat(0, Z, (s * Math.PI) / 2 + Math.PI / 4)(0, 0, 0),
      cut = flat(X, ZZ, (s * Math.PI) / 2 + Math.PI / 4);
    for (const f of [0, 1]) niche(cut, 0, y + 0.04 + f * 0.44, 0.2, 0.36, (w - e) / Math.SQRT2 + 0.004);
    for (const q of [-1, 1]) {
      const [a, b, d] = on(q * 0.3, y, w / 2 + 0.05);
      c.rod([a, b, d], [a, b + 1.3, d], 0.018, M, 8).ball(a, b + 1.32, d, 0.026, M, 8);
    }
    // One small dome on columns at each corner of the roof.
    const [A, B] = [s % 2 ? 1 : -1, s > 1 ? 1 : -1];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      c.rod(
        [A * 0.45 + Math.sin(a) * 0.14, y + 0.98, Z + B * 0.45 + Math.cos(a) * 0.14],
        [A * 0.45 + Math.sin(a) * 0.14, y + 1.22, Z + B * 0.45 + Math.cos(a) * 0.14],
        0.013,
        M,
        6,
      );
    }
    c.spin(
      A * 0.45,
      y + 1.22,
      Z + B * 0.45,
      [
        [0.19, 0],
        [0.19, 0.02],
        [0.15, 0.035],
      ],
      M,
      16,
    ).onion(A * 0.45, y + 1.25, Z + B * 0.45, 0.165, 0.24, M, 16);
    // Four minarets stand apart: should they fall, they would fall outwards.
    const [mx, mz] = [A * 1.42, Z + B * 1.1];
    c.spin(
      mx,
      0.32,
      mz,
      [
        [0.13, 0],
        [0.13, 0.05],
        [0.1, 0.06],
        [0.075, 1.6],
      ],
      M,
      14,
    );
    for (const h of [0.55, 1.05, 1.56])
      c.spin(
        mx,
        0.32 + h,
        mz,
        [
          [0.08, 0],
          [0.13, 0.03],
          [0.13, 0.06],
          [0.08, 0.062],
        ],
        M,
        14,
      );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283;
      c.rod(
        [mx + Math.sin(a) * 0.075, 1.94, mz + Math.cos(a) * 0.075],
        [mx + Math.sin(a) * 0.075, 2.1, mz + Math.cos(a) * 0.075],
        0.01,
        M,
        5,
      );
    }
    c.spin(
      mx,
      2.1,
      mz,
      [
        [0.11, 0],
        [0.11, 0.012],
        [0.08, 0.02],
      ],
      M,
      14,
    ).onion(mx, 2.12, mz, 0.088, 0.14, M, 14);
  }
  c.spin(
    0,
    y + 0.98,
    Z,
    [
      [0.46, 0],
      [0.46, 0.36],
      [0.5, 0.38],
      [0.5, 0.42],
      [0.42, 0.43],
    ],
    M,
    32,
  );
  c.onion(0, y + 1.4, Z, 0.56, 1, M, 36);
  // Mosque and guest house, in red sandstone, on either side.
  for (const s of [-1, 1]) {
    k.box(s * 2.02, 0.1, Z, 0.5, 0.42, 1.1, '#b8694a');
    const on = flat(s * 2.02, Z, (-s * Math.PI) / 2);
    c.arch(on, 0, 0.1, 0.24, 0.36, MARBLE, { out: 0.256, point: 0.6 }).arch(on, 0, 0.1, 0.15, 0.28, DARK, {
      out: 0.26,
      point: 0.6,
    });
    for (const q of [-0.36, 0, 0.36]) c.onion(s * 2.02, 0.52, Z + q, q ? 0.13 : 0.17, q ? 0.2 : 0.27, M, 14);
  }
}
export function cypress(c: Carver, x: number, z: number, h: number, y = 0.02) {
  c.rod([x, y, z], [x, y + h * 0.2, z], 0.012, '#5f4934', 5);
  c.spin(
    x,
    y + h * 0.1,
    z,
    [
      [h * 0.08, 0],
      [h * 0.17, h * 0.18],
      [h * 0.14, h * 0.5],
      [h * 0.07, h * 0.85],
      [0, h],
    ],
    (a) => [Math.floor(a * 9) % 2 ? '#3f7a45' : '#4a8a4d', 10],
    9,
  );
}

function basil(c: Carver) {
  const { k } = c,
    BRICK: Paint = ['#b5472f', 3];
  plot(k, 2.96, '#a9a498');
  const stripes =
      (a: string, b: string, n: number, twist: number) =>
      (u: number, h: number): Paint =>
        Math.floor(u * n * 2 + h * twist * 2 + 40) % 2 ? a : b,
    scales =
      (a: string, b: string, n: number) =>
      (u: number, h: number): Paint =>
        (Math.floor(u * n * 2) + Math.floor(h * 11)) % 2 ? a : b;
  c.rise(ring(1.24, 8, 0, 0, Math.PI / 8), 0.02, 0.34, ['#a94634', 3], { top: '#cfcdc4' });
  for (let i = 0; i < 8; i++) {
    const on = flat(0, 0, (i / 8) * 6.2832);
    for (const u of [-0.3, 0, 0.3])
      c.arch(on, u, 0.04, 0.2, 0.24, '#4a2a22', { out: 1.24 * Math.cos(Math.PI / 8) + 0.004 }).hood(
        on,
        u,
        0.04,
        0.2,
        0.24,
        0.028,
        '#f3efe6',
        { out: 1.24 * Math.cos(Math.PI / 8) + 0.02 },
      );
  }
  /** A chapel: octagon, rows of white gables, drum with narrow windows, bulb. */
  const chapel = (x: number, z: number, r: number, h: number, dome: (u: number, h: number) => Paint, d: number) => {
    c.rise(ring(r, 8, x, z, Math.PI / 8), 0.34, 0.34 + h * 0.55, BRICK);
    for (let i = 0; i < 8; i++) {
      const on = flat(x, z, (i / 8) * 6.2832),
        o = r * Math.cos(Math.PI / 8),
        w = r * 0.6;
      c.arch(on, 0, 0.4, w * 0.5, h * 0.3, '#3a2420', { out: o + 0.004, glow: 0.6 }).hood(
        on,
        0,
        0.4,
        w * 0.5,
        h * 0.3,
        0.014,
        '#f3efe6',
        { out: o + 0.014 },
      );
      for (const [f, s] of [
        [0.55, 1],
        [0.66, 0.82],
      ] as const) {
        c.arch(on, 0, 0.34 + h * f - 0.01, w * s, w * s * 0.72, BRICK, { out: o * s + 0.002, point: 0.5 });
        c.hood(on, 0, 0.34 + h * f - 0.01, w * s, w * s * 0.72, 0.016, i % 2 ? '#f3efe6' : '#7fae8a', {
          out: o * s + 0.014,
          point: 0.5,
        });
      }
    }
    c.spin(
      x,
      0.34 + h * 0.55,
      z,
      [
        [r * 0.92, 0],
        [r * 0.62, h * 0.2],
        [r * 0.58, h * 0.22],
        [r * 0.58, h * 0.42],
        [r * 0.68, h * 0.44],
        [r * 0.68, h * 0.47],
        [r * 0.56, h * 0.475],
      ],
      (_, q) => (q > 0.9 ? '#f3efe6' : BRICK),
      16,
    );
    for (let i = 0; i < 8; i++)
      c.plate(
        flat(x, z, (i / 8) * 6.2832 + 0.2),
        [
          [-0.014, 0.34 + h * 0.8],
          [0.014, 0.34 + h * 0.8],
          [0.014, 0.34 + h * 0.94],
          [-0.014, 0.34 + h * 0.94],
        ],
        0.006,
        '#2b2320',
        0,
        r * 0.58,
      );
    c.onion(x, 0.34 + h * 1.02, z, d, d * 1.75, dome, 28, GOLD);
  };
  const domes = [
    stripes('#2f7d57', '#e9c65a', 8, 2.4),
    scales('#c0392b', '#2f7d57', 8),
    stripes('#3f6fa8', '#f3efe6', 9, 0),
    scales('#e9c65a', '#2f7d57', 9),
    stripes('#c0392b', '#f3efe6', 8, -3),
    stripes('#2f7d57', '#c0392b', 10, 0),
    stripes('#3f6fa8', '#f3efe6', 7, 3.2),
    scales('#c98a3a', '#7a2f22', 8),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.2832,
      big = i % 2 === 0;
    chapel(Math.sin(a) * 0.8, Math.cos(a) * 0.8, big ? 0.3 : 0.23, big ? 1.05 : 0.74, domes[i], big ? 0.27 : 0.21);
  }
  // The middle church, under its tent of brick, and a small gilded bulb.
  c.rise(ring(0.44, 8, 0, 0, Math.PI / 8), 0.34, 1.7, BRICK);
  c.rise(ring(0.36, 8, 0, 0, Math.PI / 8), 1.7, 2.05, BRICK);
  for (let i = 0; i < 8; i++) {
    const on = flat(0, 0, (i / 8) * 6.2832);
    c.arch(on, 0, 1.76, 0.12, 0.24, '#3a2420', { out: 0.336, glow: 0.6 }).hood(
      on,
      0,
      1.76,
      0.12,
      0.24,
      0.02,
      '#f3efe6',
      { out: 0.35 },
    );
    c.arch(on, 0, 1.62, 0.28, 0.2, BRICK, { out: 0.41, point: 0.6 }).hood(on, 0, 1.62, 0.28, 0.2, 0.02, '#f3efe6', {
      out: 0.42,
      point: 0.6,
    });
  }
  c.skirt(ring(0.38, 8, 0, 0, Math.PI / 8), 2.05, ring(0.09, 8, 0, 0, Math.PI / 8), 3, BRICK);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.2832 + Math.PI / 8;
    c.bar([Math.sin(a) * 0.38, 2.05, Math.cos(a) * 0.38], [Math.sin(a) * 0.09, 3, Math.cos(a) * 0.09], 0.02, '#f3efe6');
  }
  c.spin(
    0,
    3,
    0,
    [
      [0.1, 0],
      [0.09, 0.14],
      [0.12, 0.16],
    ],
    '#f3efe6',
    12,
  ).onion(0, 3.15, 0, 0.13, 0.24, GOLD, 18);
  // Bell tower, covered stairs.
  c.rise(ring(0.17, 8, 1.24, -1.18, Math.PI / 8), 0.02, 0.8, BRICK)
    .skirt(ring(0.18, 8, 1.24, -1.18, Math.PI / 8), 0.8, ring(0.02, 8, 1.24, -1.18, Math.PI / 8), 1.36, '#2f7d57')
    .ball(1.24, 1.4, -1.18, 0.03, GOLD, 8);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) k.box(s * 0.42, 0.02, 1.42 - i * 0.045, 0.22, 0.05 * (i + 1), 0.05, '#cfcdc4');
    k.gable(s * 0.42, 0.52, 1.2, 0.3, 0.16, 0.28, '#2f7d57');
    for (const q of [-1, 1])
      c.rod([s * 0.42 + q * 0.11, 0.3, 1.3], [s * 0.42 + q * 0.11, 0.53, 1.3], 0.022, '#f3efe6', 7);
  }
}

function sagrada(c: Carver) {
  const { k } = c,
    S: Paint = ['#d2bd92', 5],
    OLD: Paint = ['#b59d76', 5];
  plot(k, 3.96, PAVE);
  /** A tower like a tall ear of corn, pierced from top to bottom, with a glazed pinnacle. */
  const spire = (x: number, z: number, r: number, h: number, p: Paint, tip: string, y = 0) => {
    const prof: P2[] = [0, 0.15, 0.3, 0.45, 0.6, 0.72, 0.82, 0.9].map((t) => [r * (1 - t ** 2.4 * 0.86), h * t]);
    c.spin(x, y, z, prof, p, 14);
    const rows = Math.round(h * 4.2);
    for (let q = Math.round(rows * 0.34); q < rows * 0.86; q++) {
      const t = q / rows,
        R = r * (1 - t ** 2.4 * 0.86);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.2832 + q * 0.22,
          w: Wall = (u, yy, o) => [x + Math.sin(a + u / R) * (R + o), yy, z + Math.cos(a + u / R) * (R + o)];
        c.plate(
          w,
          [
            [-R * 0.13, y + h * t],
            [R * 0.13, y + h * t],
            [R * 0.13, y + h * t + 0.09],
            [-R * 0.13, y + h * t + 0.09],
          ],
          0.005,
          '#4f4334',
          0.25,
        );
      }
    }
    // Pinnacle of Venetian glass.
    const b = y + h * 0.9,
      e = r * 0.36;
    c.spin(
      x,
      b,
      z,
      [
        [e * 0.7, 0],
        [e * 1.2, h * 0.025],
        [e * 0.6, h * 0.045],
        [e, h * 0.065],
        [e * 0.4, h * 0.085],
        [e * 0.15, h * 0.1],
      ],
      (_, t) => (Math.floor(t * 5) % 2 ? tip : '#f3efe6'),
      8,
      { glow: 0.25 },
    );
    c.ball(x, b + h * 0.1, z, e * 0.55, tip, 8, 0.4);
  };
  // Nave and transept: tall windows of coloured glass between leaning columns.
  const hall = (w: number, d: number, h: number, x = 0, z = 0) => {
    c.rise(rect(w, d, x, z), 0.02, h, S, { top: '#a8a08c' });
    for (let s = 0; s < 4; s++) {
      const on = flat(x, z, (s * Math.PI) / 2),
        [l, o] = s % 2 ? [d, w / 2] : [w, d / 2],
        n = Math.max(1, Math.round(l / 0.34));
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * l,
          col = ['#c0563a', '#d99a3a', '#4f8f6a', '#3f7fa8', '#7a5a9c'][(i + s) % 5];
        c.arch(on, u, 0.2, 0.17, h * 0.42, col, { out: o + 0.006, point: 0.8, glow: 0.8 }).hood(
          on,
          u,
          0.2,
          0.17,
          h * 0.42,
          0.025,
          S,
          { out: o + 0.03, point: 0.8 },
        );
        c.arch(on, u, h * 0.62, 0.15, h * 0.26, col, { out: o + 0.006, point: 0.8, glow: 0.8 }).hood(
          on,
          u,
          h * 0.62,
          0.15,
          h * 0.26,
          0.02,
          S,
          { out: o + 0.02, point: 0.8 },
        );
        c.plate(
          on,
          [
            [u - l / n / 2, h],
            [u + l / n / 2, h],
            [u, h + 0.26],
          ],
          0.05,
          S,
          0,
          o - 0.05,
        );
        const [X, Y, Z] = on(u, h + 0.28, o - 0.02);
        c.ball(X, Y, Z, 0.045, col, 8, 0.2);
      }
    }
  };
  hall(1.5, 3.1, 1.7, 0, 0.1);
  hall(2.7, 0.8, 1.7, 0, -0.35);
  // Apse, and its crown of chapels.
  c.spin(
    0,
    0.02,
    -1.42,
    [
      [0.72, 0],
      [0.72, 1.5],
      [0.6, 1.7],
    ],
    S,
    20,
  );
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + ((i - 2) / 4) * 2.6;
    spire(Math.sin(a) * 0.72, -1.42 + Math.cos(a) * 0.34, 0.09, 2.1, OLD, '#d99a3a');
  }
  // The six in the middle: the evangelists, Mary, and Jesus above them all, with his cross.
  for (const [x, z] of [
    [-0.34, -0.02],
    [0.34, -0.02],
    [-0.34, -0.7],
    [0.34, -0.7],
  ])
    spire(x, z, 0.22, 4.1, S, '#e9c65a', 1.4);
  spire(0, -1.18, 0.26, 4.3, S, '#8fc3e0', 1.4);
  c.ball(0, 5.76, -1.18, 0.11, '#dff1ff', 10, 1);
  spire(0, -0.36, 0.34, 5.1, S, '#f3efe6', 1.4);
  const T = 6.55;
  c.bar([0, T, -0.36], [0, T + 0.62, -0.36], 0.09, '#f7f4ea', 0.6)
    .bar([-0.2, T + 0.38, -0.36], [0.2, T + 0.38, -0.36], 0.09, '#f7f4ea', 0.6)
    .bar([0, T + 0.38, -0.56], [0, T + 0.38, -0.16], 0.09, '#f7f4ea', 0.6);
  // Nativity on one side, Passion on the other, Glory on the street: four bell towers and three doors each.
  const facade = (x: number, z: number, ry: number, p: Paint, tip: string, h: number) =>
    c.put(x, 0, z, ry, () => {
      for (const [u, q] of [
        [-0.5, 0.9],
        [-0.18, 1],
        [0.18, 1],
        [0.5, 0.9],
      ])
        spire(u, 0, 0.155, h * q, p, tip);
      const on = flat(0, 0);
      for (const [u, w, t] of [
        [-0.35, 0.24, 0.95],
        [0, 0.34, 1.3],
        [0.35, 0.24, 0.95],
      ]) {
        c.plate(
          on,
          [
            [u - w * 0.62, 0.02],
            [u + w * 0.62, 0.02],
            [u + w * 0.5, t * 0.7],
            [u, t],
            [u - w * 0.5, t * 0.7],
          ],
          0.2,
          p,
        );
        c.arch(on, u, 0.03, w * 0.7, t * 0.5, '#3d3226', { out: 0.206, point: 0.8, glow: 0.4 });
        for (let i = 0; i < 3; i++)
          c.hood(on, u, 0.03, w * (0.7 + i * 0.12), t * (0.5 + i * 0.04), 0.02, i % 2 ? OLD : S, {
            out: 0.215 - i * 0.004,
            point: 0.8,
          });
        for (let i = 0; i < 6; i++)
          c.tuftStone(on(u + (k.rnd() - 0.5) * w * 0.7, t * (0.6 + k.rnd() * 0.25), 0.205), 0.028 + k.rnd() * 0.02, p);
      }
      if (tip === '#d99a3a') cypress(c, 0, 0.1, 0.62, 1.2);
    });
  facade(1.42, -0.35, Math.PI / 2, OLD, '#d99a3a', 3.5);
  facade(-1.42, -0.35, -Math.PI / 2, S, '#c0563a', 3.5);
  facade(0, 1.62, 0, S, '#4f8f6a', 3.9);
  trees(
    c,
    [
      [-1.6, 1.6],
      [1.6, 1.6],
      [-1.1, 1.7],
      [1.1, 1.7],
      [-1.7, -1.7],
      [1.7, -1.7],
    ],
    1.3,
  );
}

function notredame(c: Carver) {
  const { k } = c,
    S: Paint = ['#d9cfb8', 5],
    G: Paint = ['#c4b99f', 5],
    LEAD = '#5d7180';
  plot(k, 3.96, PAVE);
  const front = 1.2,
    on = flat(0, front);
  // Towers of the west front, open belfries under a balustrade.
  for (const s of [-1, 1]) {
    c.rise(rect(0.52, 0.5, s * 0.5, front - 0.25), 0.02, 2.5, S, { top: '#8d979d' });
    for (let q = 0; q < 4; q++) {
      const w = flat(s * 0.5, front - 0.25, (q * Math.PI) / 2),
        o = q % 2 ? 0.26 : 0.25;
      for (const u of [-0.1, 0.1])
        c.arch(w, u, 1.62, 0.13, 0.7, '#3d3a36', { out: o + 0.004, point: 0.8, glow: 0.25 }).hood(
          w,
          u,
          1.62,
          0.13,
          0.7,
          0.022,
          S,
          { out: o + 0.02, point: 0.8 },
        );
    }
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        c.rise(rect(0.09, 0.09, s * 0.5 + a * 0.24, front - 0.25 + b * 0.23), 0.02, 2.56, S).spin(
          s * 0.5 + a * 0.24,
          2.56,
          front - 0.25 + b * 0.23,
          [
            [0.05, 0],
            [0, 0.12],
          ],
          S,
          6,
        );
    k.rim(s * 0.5, 2.5, front - 0.25, 0.56, 0.54, '#e4ddcc', 0.07, 0.03);
  }
  c.rise(rect(0.5, 0.42, 0, front - 0.24), 0.02, 1.52, S, { top: '#8d979d' });
  // Three portals, the gallery of the kings, the rose, the arcade.
  const o = 0.03;
  for (const [u, w, h] of [
    [-0.5, 0.3, 0.52],
    [0, 0.34, 0.6],
    [0.5, 0.3, 0.52],
  ]) {
    for (let i = 3; i >= 0; i--)
      c.arch(on, u, 0.02, w * (0.62 + i * 0.13), h * (0.76 + i * 0.09), i % 2 ? G : S, {
        out: o + 0.03 - i * 0.006,
        point: 0.8,
      });
    c.arch(on, u, 0.02, w * 0.54, h * 0.42, '#6b4a30', { out: o + 0.034 });
    c.hood(on, u, 0.02, w * 1.02, h * 1.03, 0.025, S, { out: o + 0.05, point: 0.8 });
  }
  k.box(0, 0.68, front + 0.02, 1.54, 0.03, 0.09, '#e4ddcc')
    .box(0, 0.87, front + 0.02, 1.54, 0.03, 0.09, '#e4ddcc')
    .box(0, 1.46, front + 0.02, 1.54, 0.03, 0.09, '#e4ddcc');
  for (let i = 0; i < 28; i++) {
    const [x, y, z] = on(((i + 0.5) / 28 - 0.5) * 1.48, 0.71, 0.03);
    c.spin(
      x,
      y,
      z,
      [
        [0.016, 0],
        [0.014, 0.09],
        [0.018, 0.1],
        [0.008, 0.115],
        [0.011, 0.13],
        [0, 0.145],
      ],
      S,
      6,
    );
  }
  rose(c, on, 0, 1.17, 0.21, 0.035);
  for (const u of [-0.5, 0.5]) {
    for (const e of [-0.085, 0.085])
      c.arch(on, u + e, 0.95, 0.12, 0.36, '#38507a', { out: o, point: 0.8, glow: 0.7 }).hood(
        on,
        u + e,
        0.95,
        0.12,
        0.36,
        0.02,
        S,
        { out: o + 0.016, point: 0.8 },
      );
  }
  for (let i = 0; i < 16; i++) {
    const [x, y, z] = on(((i + 0.5) / 16 - 0.5) * 0.5, 1.49, 0);
    c.rod([x, y, z], [x, y + 0.2, z], 0.009, S, 5);
  }
  k.box(0, 1.69, front - 0.01, 0.52, 0.03, 0.05, '#e4ddcc');
  // Nave: aisles, clerestory, steep roof of lead. The transept crosses it under the spire.
  c.rise(rect(1.56, 2.2, 0, -0.35), 0.02, 0.62, S, { top: LEAD });
  c.rise(rect(0.72, 2.3, 0, -0.35), 0.62, 1.34, S);
  k.gable(0, 1.34, -0.35, 0.78, 0.52, 2.3, LEAD);
  c.rise(rect(1.8, 0.56, 0, -0.3), 0.02, 1.34, S);
  k.gable(0, 1.34, -0.3, 0.62, 0.5, 1.8, LEAD, true);
  for (const s of [-1, 1]) {
    const w = flat(0, -0.3, (s * Math.PI) / 2);
    c.plate(
      w,
      [
        [-0.31, 1.34],
        [0.31, 1.34],
        [0, 1.88],
      ],
      0.04,
      S,
      0,
      0.88,
    );
    rose(c, w, 0, 0.98, 0.21, 0.905);
    c.arch(w, 0, 0.02, 0.2, 0.4, '#6b4a30', { out: 0.905, point: 0.8 }).hood(w, 0, 0.02, 0.2, 0.4, 0.04, S, {
      out: 0.93,
      point: 0.8,
    });
    // Flying buttresses: a pier with its pinnacle, an arc that carries the thrust of the vault.
    for (const z of [0.72, 0.4, 0.12, -0.72, -1.02, -1.32]) {
      c.rise(rect(0.1, 0.075, s * 0.94, z), 0.02, 0.96, S).spin(
        s * 0.94,
        0.96,
        z,
        [
          [0.045, 0],
          [0.05, 0.03],
          [0, 0.2],
        ],
        S,
        5,
      );
      for (let i = 0; i < 6; i++) {
        const p = (t: number): P3 => [s * mix(0.92, 0.36, t), 0.78 + Math.sin(t * 1.45) * 0.36, z];
        c.bar(p(i / 6), p((i + 1) / 6), 0.045, S, 0, 0.05);
      }
      const L = flat(0, z + 0.15, (s * Math.PI) / 2);
      c.arch(L, 0, 0.8, 0.15, 0.44, '#38507a', { out: 0.366, point: 0.8, glow: 0.7 }).hood(
        L,
        0,
        0.8,
        0.15,
        0.44,
        0.018,
        S,
        { out: 0.38, point: 0.8 },
      );
      c.arch(L, 0, 0.18, 0.15, 0.34, '#38507a', { out: 0.786, point: 0.8, glow: 0.7 });
    }
  }
  // Round apse, with its own ring of arcs.
  c.spin(
    0,
    0.02,
    -1.44,
    [
      [0.78, 0],
      [0.78, 0.56],
      [0.74, 0.6],
      [0.36, 0.7],
    ],
    S,
    24,
    { z1: 0.62 },
  );
  c.spin(
    0,
    0.6,
    -1.48,
    [
      [0.36, 0],
      [0.36, 0.74],
      [0.39, 0.75],
      [0, 1.24],
    ],
    (_, h) => (h > 0.6 ? LEAD : S),
    20,
  );
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + ((i - 3) / 6) * 2.9,
      q = (r: number, y: number): P3 => [Math.sin(a) * r, y, -1.46 + Math.cos(a) * r * (r > 0.5 ? 0.6 : 1)];
    c.rod(q(0.8, 0.02), q(0.8, 0.9), 0.036, S, 6)
      .rod(q(0.8, 0.9), q(0.8, 1.06), 0.036, S, 6, 0.002)
      .bar(q(0.8, 0.8), q(0.37, 1.16), 0.04, S);
  }
  // The spire, raised again after the fire, with its cockerel.
  c.spin(
    0,
    1.72,
    -0.3,
    [
      [0.13, 0],
      [0.12, 0.26],
      [0.15, 0.28],
      [0.08, 0.4],
      [0.055, 0.9],
      [0.004, 2.1],
    ],
    ['#4f5f68', 2],
    8,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    c.spin(
      Math.sin(a) * 0.14,
      1.98,
      -0.3 + Math.cos(a) * 0.14,
      [
        [0.02, 0],
        [0, 0.2],
      ],
      ['#4f5f68', 2],
      5,
    );
  }
  c.ball(0, 3.86, -0.3, 0.028, GOLD, 8, 0.3);
  // The forecourt.
  k.box(0, 0.021, 1.72, 1.6, 0.003, 0.42, '#c3bfb2');
  trees(
    c,
    [
      [-1.62, 1.62],
      [1.62, 1.62],
      [-1.62, 0.9],
      [1.62, 0.9],
      [-1.62, -0.2],
      [1.62, -0.2],
      [-1.62, -1.5],
      [1.62, -1.5],
    ],
    1.4,
  );
  for (const s of [-1, 1]) k.bench(s * 1.2, 1.6, Math.PI / 2);
}
/** A rose window: petals of coloured glass between rays of stone. */
function rose(c: Carver, on: Wall, u: number, y: number, r: number, out: number) {
  const tint = ['#38507a', '#7a3a5a', '#3f7fa8', '#a8553a'],
    p = (a: number, R: number, o = 0): P3 => on(u + Math.cos(a) * R, y + Math.sin(a) * R, out + o);
  for (let i = 0; i < 16; i++) {
    const [a, b] = [(i / 16) * 6.2832, ((i + 1) / 16) * 6.2832];
    c.face([p(a, r * 0.2), p(a, r * 0.94), p((a + b) / 2, r), p(b, r * 0.94), p(b, r * 0.2)], tint[i % 4], {
      glow: 0.85,
    });
    c.bar(p(a, r * 0.16, 0.006), p(a, r, 0.006), 0.012, '#d9cfb8');
    c.face([p(a, r * 0.97, 0.018), p(a, r * 1.14, 0.018), p(b, r * 1.14, 0.018), p(b, r * 0.97, 0.018)], '#e4ddcc');
    c.face([p(a, r * 1.14, 0.018), p(a, r * 1.14, -0.03), p(b, r * 1.14, -0.03), p(b, r * 1.14, 0.018)], '#d9cfb8');
  }
  c.face(
    Array.from({ length: 12 }, (_, i) => p((i / 12) * 6.2832, r * 0.22, 0.004)),
    '#e9c65a',
    { glow: 0.8 },
  );
}

function heaven(c: Carver) {
  const { k } = c,
    M: Paint = [MARBLE, 0],
    TILE: Paint = ['#2f5aa0', 1],
    n = 40;
  plot(k, 3.96, '#c3bfb2');
  // Three round terraces of white marble, each behind its balustrade.
  [
    [1.84, 0.02],
    [1.52, 0.18],
    [1.22, 0.34],
  ].forEach(([r, y], q) => {
    c.spin(
      0,
      y,
      0,
      [
        [r, 0],
        [r, 0.03],
        [r - 0.03, 0.05],
        [r - 0.03, 0.13],
        [r + 0.01, 0.145],
        [r + 0.01, 0.16],
        [0, 0.16],
      ],
      M,
      n,
    );
    const m = Math.round(r * 26);
    for (let i = 0; i < m; i++) {
      const a = (i / m) * 6.2832,
        b = ((i + 1) / m) * 6.2832;
      if (Math.min(...[0, 1, 2, 3, 4].map((e) => Math.abs(a - (e * Math.PI) / 2))) < 0.24 / r) continue;
      const p = (w: number, h: number): P3 => [Math.sin(w) * (r - 0.03), y + h, Math.cos(w) * (r - 0.03)];
      c.rod(p(a, 0.16), p(a, 0.27), 0.012, M, 5).bar(p(a, 0.235), p(b, 0.235), 0.014, MARBLE);
      if (i % 3 === 0) c.ball(...p(a, 0.28), 0.015, M, 6);
    }
    for (let s = 0; s < 4; s++) {
      const on = flat(0, 0, (s * Math.PI) / 2);
      for (let i = 0; i < 6; i++) {
        const [X, , Z] = on(0, 0, r + 0.12 - i * 0.026);
        k.box(X, y, Z, 0.36, (0.16 * (i + 1)) / 6, 0.028, q % 2 ? '#e9e4d8' : MARBLE, 0, (s * Math.PI) / 2);
      }
      // The dragon slab in the middle of the flight.
      c.face(
        [
          on(-0.06, y + 0.012, r + 0.14),
          on(0.06, y + 0.012, r + 0.14),
          on(0.06, y + 0.175, r - 0.02),
          on(-0.06, y + 0.175, r - 0.02),
        ],
        '#d6d0c2',
      );
    }
  });
  // The hall: red doors and gilded lattices between twelve pillars, three roofs of blue tiles.
  const y = 0.5;
  c.spin(
    0,
    y,
    0,
    [
      [0.78, 0],
      [0.78, 0.05],
      [0.74, 0.055],
      [0.74, 0.52],
    ],
    '#a83226',
    36,
  );
  const wall: Wall = (u, yy, o) => [Math.sin(u) * (0.74 + o), yy, Math.cos(u) * (0.74 + o)];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832,
      b = a + Math.PI / 12;
    const [x, , z] = wall(b, 0, 0.012);
    c.rod([x, y, z], [x, y + 0.52, z], 0.034, '#b8372a', 10);
    for (const e of [-0.1, 0, 0.1])
      c.plate(
        (u, yy, o) => wall(a + u, yy, o),
        [
          [e - 0.04, y + 0.08],
          [e + 0.04, y + 0.08],
          [e + 0.04, y + 0.38],
          [e - 0.04, y + 0.38],
        ],
        0.008,
        e ? '#c98a3a' : '#e0a94a',
        0.5,
      );
  }
  const bands = (yy: number, r: number) => {
    c.spin(
      0,
      yy,
      0,
      [
        [r, 0],
        [r + 0.02, 0.03],
        [r + 0.02, 0.06],
        [r + 0.07, 0.1],
      ],
      (u, h) => (h > 0.5 ? (Math.floor(u * 72) % 2 ? '#2f7d6a' : '#e0b04a') : '#2f5aa0'),
      36,
    );
  };
  const roof = (yy: number, r: number, h: number, inner: number) => {
    const prof = (t: number): P2 => [mix(r, inner, t), h * (1 - (1 - t) ** 1.0) * (0.55 + 0.45 * t)];
    c.spin(
      0,
      yy,
      0,
      [[r, -0.02], ...[0, 0.2, 0.4, 0.6, 0.8, 1].map(prof)],
      (u) => (Math.floor(u * 72) % 2 ? TILE : ['#27508f', 1]),
      72,
    );
    c.spin(
      0,
      yy - 0.02,
      0,
      [
        [r, 0],
        [r - 0.16, 0],
      ],
      '#7a2f22',
      36,
    );
    c.spin(
      0,
      yy,
      0,
      [
        [r + 0.012, -0.024],
        [r + 0.012, 0],
      ],
      GOLD,
      36,
    );
  };
  bands(y + 0.5, 0.74);
  roof(y + 0.6, 1.06, 0.3, 0.6);
  c.spin(
    0,
    y + 0.86,
    0,
    [
      [0.6, 0],
      [0.6, 0.16],
    ],
    '#a83226',
    30,
  );
  bands(y + 0.96, 0.6);
  roof(y + 1.06, 0.88, 0.28, 0.45);
  c.spin(
    0,
    y + 1.3,
    0,
    [
      [0.45, 0],
      [0.45, 0.16],
    ],
    '#a83226',
    30,
  );
  bands(y + 1.4, 0.45);
  const cone: P2[] = [
    [0.7, -0.02],
    [0.7, 0],
    [0.56, 0.08],
    [0.42, 0.19],
    [0.28, 0.34],
    [0.15, 0.5],
    [0.07, 0.6],
  ];
  c.spin(0, y + 1.5, 0, cone, (u) => (Math.floor(u * 72) % 2 ? TILE : ['#27508f', 1]), 72);
  c.spin(
    0,
    y + 1.48,
    0,
    [
      [0.7, 0],
      [0.54, 0],
    ],
    '#7a2f22',
    30,
  ).spin(
    0,
    y + 1.5,
    0,
    [
      [0.712, -0.024],
      [0.712, 0],
    ],
    GOLD,
    36,
  );
  c.spin(
    0,
    y + 2.08,
    0,
    [
      [0.1, 0],
      [0.11, 0.03],
      [0.07, 0.05],
      [0.06, 0.08],
      [0.11, 0.13],
      [0.12, 0.18],
      [0.08, 0.24],
      [0, 0.27],
    ],
    GOLD,
    16,
    { glow: 0.25 },
  );
  c.arch((u, yy, o) => wall(u / 0.74, yy, o), 0, y + 0.05, 0.16, 0.36, '#3a1d18', { out: 0.02, glow: 0.5 });
  for (const s of [-1, 1])
    for (const e of [-1, 1]) {
      cypress(c, s * 1.72, e * 1.72, 0.5);
      cypress(c, s * 1.5, e * 1.8, 0.4);
      cypress(c, s * 1.8, e * 1.5, 0.42);
    }
  for (const s of [-1, 1])
    c.spin(
      s * 0.42,
      0.02,
      1.86,
      [
        [0.03, 0],
        [0.05, 0.05],
        [0.055, 0.1],
        [0.03, 0.12],
        [0.045, 0.15],
      ],
      '#6d6a4a',
      10,
    );
}

function himeji(c: Carver) {
  const { k } = c,
    WALL: Paint = ['#f4f2ea', 8],
    TILE: Paint = ['#74818a', 1],
    STONE = ['#aca593', '#b1aa98', '#a59e8c', '#aea795'];
  plot(k, 3.96, '#c8c2ac');
  /** Dry stone base whose wall curves up like a fan. */
  const base = (x: number, z: number, w: number, d: number, h: number, y = 0.02) => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const s = (t: number) => 0.3 * h * (1 - t) ** 1.8 * 2;
      const [a, b] = [i / n, (i + 1) / n],
        [A, B] = [rect(w + s(a), d + s(a), x, z), rect(w + s(b), d + s(b), x, z)];
      for (let q = 0; q < 4; q++) {
        const e = (q + 1) % 4,
          m = Math.round(Math.hypot(A[e][0] - A[q][0], A[e][1] - A[q][1]) / 0.14);
        for (let j = 0; j < m; j++) {
          const p = (l: P2[], t: number, yy: number): P3 => [
              mix(l[q][0], l[e][0], t),
              y + h * yy,
              mix(l[q][1], l[e][1], t),
            ],
            off = (i % 2) * 0.35,
            [u, v] = [Math.max(0, (j - off) / m), j === m - 1 ? 1 : (j + 1 - off) / m];
          c.face([p(A, u, a), p(A, v, a), p(B, v, b), p(B, u, b)], [STONE[(i * 5 + j * 3 + q) % 4], 13]);
        }
      }
    }
    c.lid(rect(w, d, x, z), y + h, '#b3ac9a');
  };
  const slits = (x: number, z: number, w: number, d: number, y: number, h: number) => {
    for (let s = 0; s < 4; s++) {
      const on = flat(x, z, (s * Math.PI) / 2),
        [l, o] = s % 2 ? [d, w / 2] : [w, d / 2],
        n = Math.max(1, Math.round(l / 0.24));
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * l;
        for (const e of [-0.03, 0, 0.03])
          c.plate(
            on,
            [
              [u + e - 0.009, y + h * 0.35],
              [u + e + 0.009, y + h * 0.35],
              [u + e + 0.009, y + h * 0.78],
              [u + e - 0.009, y + h * 0.78],
            ],
            0.005,
            '#4a4640',
            0.7,
            o,
          );
      }
    }
  };
  /** A gable that breaks the line of a roof: white plaster under two sweeps of tiles. */
  const dormer = (on: Wall, u: number, y: number, w: number, h: number, out: number, deep: number) => {
    const p = (t: number, o: number): P3 => on(u + t * w * 0.5, y + h * (1 - Math.abs(t) ** 0.8), o);
    c.face(
      [
        on(u - w * 0.38, y + h * 0.1, out - 0.03),
        on(u + w * 0.38, y + h * 0.1, out - 0.03),
        on(u, y + h * 0.9, out - 0.03),
      ],
      WALL,
    );
    for (let i = 0; i < 8; i++) {
      const [a, b] = [i / 4 - 1, (i + 1) / 4 - 1];
      c.leaf([p(a, out), p(b, out), p(b, out - deep), p(a, out - deep)], TILE);
      c.bar(p(a, out), p(b, out), 0.03, '#e8e4d8');
    }
    c.bar(p(0, out + 0.01), p(0, out - deep), 0.03, '#5f6b73');
    c.ball(...on(u, y + h * 0.62, out - 0.02), 0.022, '#5f6b73', 8);
  };
  base(0, -0.4, 1.9, 1.6, 0.95);
  const floors = [
    [1.66, 1.36, 0.42],
    [1.5, 1.2, 0.36],
    [1.2, 0.94, 0.34],
    [0.96, 0.74, 0.32],
    [0.74, 0.54, 0.36],
  ];
  let y = 0.97;
  floors.forEach(([w, d, h], i) => {
    c.rise(rect(w, d, 0, -0.4), y, y + h, WALL);
    slits(0, -0.4, w, d, y, h);
    y += h;
    const next = floors[i + 1],
      top = 0.02 + h * 0.4;
    if (next) {
      const drop = (w - next[0]) / 2;
      c.eaves(0, y - 0.1, -0.4, next[0], next[1], top + 0.06, 0.17 + drop, TILE, 0.07);
      y += top - 0.1;
      const [front, side] = [flat(0, -0.4), flat(0, -0.4, Math.PI / 2)],
        back = flat(0, -0.4, Math.PI),
        west = flat(0, -0.4, -Math.PI / 2);
      if (i === 0) for (const f of [side, west]) dormer(f, 0, y - 0.1, 1, 0.52, w / 2 + 0.08, 0.36);
      if (i === 1)
        for (const f of [front, back])
          for (const u of [-0.32, 0.32]) dormer(f, u, y - 0.12, 0.52, 0.32, d / 2 + 0.1, 0.3);
      if (i === 2) for (const f of [front, back]) dormer(f, 0, y - 0.1, 0.66, 0.36, d / 2 + 0.08, 0.28);
    } else {
      // Last roof, with its two dolphins against fire.
      c.eaves(0, y - 0.08, -0.4, 0.56, 0.12, 0.22, 0.27, TILE, 0.09);
      const r = y + 0.12;
      c.plate(
        flat(0, -0.4, Math.PI / 2),
        [
          [-0.2, r],
          [0.2, r],
          [0, r + 0.24],
        ],
        0.02,
        WALL,
        0,
        0.3,
      ).plate(
        flat(0, -0.4, -Math.PI / 2),
        [
          [-0.2, r],
          [0.2, r],
          [0, r + 0.24],
        ],
        0.02,
        WALL,
        0,
        0.3,
      );
      for (const s of [-1, 1])
        c.leaf(
          [
            [-0.38, r - 0.02, -0.4 + s * 0.26],
            [0.38, r - 0.02, -0.4 + s * 0.26],
            [0.38, r + 0.27, -0.4],
            [-0.38, r + 0.27, -0.4],
          ],
          TILE,
        );
      c.bar([-0.4, r + 0.28, -0.4], [0.4, r + 0.28, -0.4], 0.045, '#5f6b73');
      for (const s of [-1, 1])
        c.bar([s * 0.36, r + 0.29, -0.4], [s * 0.41, r + 0.43, -0.4], 0.04, '#5f6b73').bar(
          [s * 0.41, r + 0.42, -0.4],
          [s * 0.35, r + 0.48, -0.4],
          0.028,
          '#5f6b73',
        );
    }
  });
  // Lesser keeps, linked to the great one by galleries.
  for (const [x, z, s] of [
    [-1.35, -1.2, 1],
    [-1.4, 0.35, 0.86],
    [1.42, -1.25, 0.82],
  ]) {
    base(x, z, 0.62 * s, 0.62 * s, 0.55);
    let q = 0.57;
    for (const [w, h] of [
      [0.56, 0.32],
      [0.38, 0.28],
    ]) {
      c.rise(rect(w * s, w * s, x, z), q, q + h, WALL);
      slits(x, z, w * s, w * s, q, h);
      q += h;
      c.eaves(
        x,
        q - 0.06,
        z,
        w > 0.5 ? 0.38 * s : 0.2,
        w > 0.5 ? 0.38 * s : 0.04,
        0.16,
        w > 0.5 ? 0.2 : 0.2,
        TILE,
        0.045,
      );
      q += 0.06;
    }
    c.bar([x - 0.12, q + 0.06, z], [x + 0.12, q + 0.06, z], 0.035, '#5f6b73');
  }
  // White walls with loopholes along the front, and the gate.
  for (const [x, w] of [
    [-1.12, 1.5],
    [1.12, 1.5],
  ]) {
    k.box(x, 0.02, 1.5, w, 0.16, 0.14, '#a39c8b');
    c.rise(rect(w, 0.07, x, 1.5), 0.18, 0.42, WALL);
    k.gable(x, 0.42, 1.5, 0.17, 0.07, w + 0.02, '#74818a', true);
    for (let i = 0; i < 7; i++)
      c.plate(
        flat(x, 1.5),
        [
          [-w / 2 + 0.14 + i * 0.2, 0.26],
          [-w / 2 + 0.19 + i * 0.2, 0.26],
          [-w / 2 + 0.165 + i * 0.2, 0.32],
        ],
        0.004,
        '#4a4640',
        0,
        0.036,
      );
  }
  c.rise(rect(0.66, 0.2, 0, 1.5), 0.36, 0.62, WALL);
  for (const s of [-1, 1]) k.box(s * 0.28, 0.02, 1.5, 0.07, 0.36, 0.12, '#5a4030');
  c.arch(flat(0, 1.5), 0, 0.02, 0.44, 0.34, '#3a2a20', { out: 0.03 });
  c.eaves(0, 0.6, 1.5, 0.5, 0.04, 0.14, 0.15, TILE, 0.04);
  k.box(0, 0.021, 1.78, 0.4, 0.003, 0.4, '#d9d4c6').box(0, 0.021, 0.9, 0.4, 0.003, 1.1, '#d9d4c6');
  // Cherry trees in flower most of the year: this is a game.
  for (const [x, z, s] of [
    [-0.75, 1.08, 1.4],
    [0.8, 1.12, 1.5],
    [1.6, 0.7, 1.3],
    [1.5, -0.1, 1.2],
    [-1.75, 1.1, 1.1],
    [0.1, -1.72, 1.2],
  ])
    k.tree(x, z, s, '#f0b8c6', 0.02);
}

export const ANTIQUITY: Record<string, (c: Carver) => void> = {
  colosseum,
  parthenon,
  giza,
  angkor,
  stonehenge,
  moai,
  petra,
  pisa,
  taj,
  basil,
  sagrada,
  notredame,
  heaven,
  himeji,
};
export { LIME, rose };
