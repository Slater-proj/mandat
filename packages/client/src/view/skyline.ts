/**
 * The mythical towers, one drawing each. Heights are compressed so that a map can hold them: the tallest of the world is
 * sixteen cells high, and the others keep their order. The street is towards +z.
 */
import {
  along,
  type Bays,
  type Carver,
  flat,
  mix,
  notched,
  type P2,
  type P3,
  type Paint,
  rect,
  ring,
  turn,
} from './carve.ts';
import { plot } from './models.ts';

const PAVE = '#cfcdc4',
  LAWN = '#8dbb62',
  LIME: Paint = ['#ddd2ba', 5],
  PALE: Paint = ['#efeadd', 5],
  STEEL = '#c3ccd1',
  WATER = '#61b9d8',
  ROOF = '#8d979d',
  /** Glass of an office tower, seen from the street or from the sky. */
  glass = (w = 0.12, h = 0.2): Bays => ({ k: 6, w, h });
/** Red lamp for the pilots. */
const beacon = (c: Carver, x: number, y: number, z: number, r = 0.035) => c.ball(x, y, z, r, '#ff3a2a', 8, 1);
/** Upright ribs along a wall, from `y0` to `y1`: what makes a tower of the thirties look taller. */
function ribs(
  c: Carver,
  w: number,
  d: number,
  y0: number,
  y1: number,
  step: number,
  t: number,
  p: Paint,
  x = 0,
  z = 0,
) {
  for (let s = 0; s < 4; s++) {
    const [l, out] = s % 2 ? [d, w / 2] : [w, d / 2],
      on = flat(x, z, (s * Math.PI) / 2),
      n = Math.max(1, Math.round(l / step));
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * (l - t);
      c.plate(
        on,
        [
          [u - t / 2, y0],
          [u + t / 2, y0],
          [u + t / 2, y1],
          [u - t / 2, y1],
        ],
        0.022,
        p,
        0,
        out,
      );
    }
  }
}
/** A garden on both sides of the entrance. */
function trees(c: Carver, l: readonly P2[], s = 1.2) {
  for (const [x, z] of l) c.k.box(x, 0.02, z, 0.16, 0.035, 0.16, '#b0a999').tree(x, z, s, '#5b9a4a', 0.05);
}

function eiffel(c: Carver) {
  const { k } = c,
    IRON: Paint = ['#8a6a48', 0],
    lit = 0.5,
    out: P2[] = [
      [0, 2],
      [0.95, 1.58],
      [1.9, 1.2],
      [2.9, 0.88],
      [3.83, 0.66],
      [5.2, 0.44],
      [6.8, 0.3],
      [9.2, 0.16],
    ],
    leg: P2[] = [
      [0, 0.78],
      [1.9, 0.5],
      [3.83, 0.36],
      [4.6, 0.36],
    ];
  plot(k, 4.96, PAVE);
  // Lawns of the Champ-de-Mars, between the four feet.
  for (const [x, z, w, d] of [
    [0, 0, 1.5, 1.5],
    [0, 2.05, 1.5, 0.6],
    [0, -2.05, 1.5, 0.6],
  ])
    k.box(x, 0.012, z, w, 0.02, d, LAWN);
  k.box(0, 0.022, 0, 0.34, 0.014, 4.9, '#e4d8bd').box(0, 0.022, 0, 4.9, 0.014, 0.34, '#e4d8bd');
  /** One lattice pillar: four chords, and crosses on each of its faces. */
  const lattice = (corners: (y: number) => P2[], ys: number[], t: number) => {
    for (let i = 0; i < ys.length - 1; i++) {
      const [a, b] = [corners(ys[i]), corners(ys[i + 1])];
      for (let s = 0; s < 4; s++) {
        const e = (s + 1) % 4,
          A: P3 = [a[s][0], ys[i], a[s][1]],
          B: P3 = [a[e][0], ys[i], a[e][1]],
          C: P3 = [b[e][0], ys[i + 1], b[e][1]],
          D: P3 = [b[s][0], ys[i + 1], b[s][1]];
        c.bar(A, D, t * 1.7, IRON, lit)
          .bar(A, C, t * 0.8, IRON, lit)
          .bar(B, D, t * 0.8, IRON, lit)
          .bar(D, C, t, IRON, lit);
      }
    }
  };
  const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const at = (y: number): P2[] => {
        const o = along(out, y),
          w = along(leg, y),
          l: P2[] = [
            [o - w, o],
            [o, o],
            [o, o - w],
            [o - w, o - w],
          ];
        return l.map(([x, z]) => [x * sx, z * sz]);
      };
      lattice(at, steps(0.24, 1.86, 5), 0.034);
      lattice(at, steps(1.98, 3.78, 6), 0.026);
      // Masonry feet.
      c.rise(rect(0.96, 0.96, sx * 1.6, sz * 1.6), 0.02, 0.14, LIME, { s: 1 });
      for (const [x, z] of at(0.1)) k.box(x, 0.12, z, 0.2, 0.14, 0.2, '#e9dcc3');
    }
  // Above the second floor the four pillars have become one.
  lattice((y) => rect(along(out, y) * 2), steps(3.95, 9.2, 17), 0.022);
  // The great arches, in two rows of iron.
  for (let s = 0; s < 4; s++) {
    const p = (a: number, r: number): P3 => {
      const y = 0.42 + Math.sin(a) * r,
        on = flat(0, 0, (s * Math.PI) / 2);
      return on(Math.cos(a) * r, y, along(out, y) - 0.03);
    };
    for (let i = 0; i < 18; i++) {
      const [a, b] = [i, i + 1].map((q) => (q / 18) * Math.PI);
      c.bar(p(a, 1.18), p(b, 1.18), 0.045, IRON, lit)
        .bar(p(a, 1.34), p(b, 1.34), 0.03, IRON, lit)
        .bar(p(a, 1.18), p(b, 1.34), 0.016, IRON, lit)
        .bar(p(b, 1.18), p(b, 1.34), 0.016, IRON, lit);
    }
  }
  /** A platform: a deep belt of ironwork, a gallery and its rooms. */
  const deck = (y: number, w: number, h: number, hole: number) => {
    const slab = (yy: number, W: number, hh: number, p: Paint, g = 0) => {
      if (!hole) return void c.rise(rect(W), yy, yy + hh, p, { glow: g });
      const b = (W - hole) / 2;
      for (const s of [-1, 1]) {
        const col = typeof p === 'string' ? p : p[0];
        k.box(0, yy, s * (hole / 2 + b / 2), W, hh, b, col, g).box(s * (hole / 2 + b / 2), yy, 0, b, hh, hole, col, g);
      }
    };
    slab(y, w, 0.05, '#6f5438');
    slab(y + 0.05, w - 0.12, h, '#f0c983', 0.75);
    slab(y + 0.05 + h, w + 0.06, 0.04, '#8a6a48');
    for (let s = 0; s < 4; s++) {
      const on = flat(0, 0, (s * Math.PI) / 2),
        n = Math.round(w / 0.12),
        o = w / 2 + 0.02;
      for (let i = 0; i <= n; i++) {
        const u = (i / n - 0.5) * w;
        c.bar(on(u, y, o), on(u, y + h + 0.16, o), 0.014, IRON);
      }
      c.bar(on(-w / 2, y + h + 0.16, o), on(w / 2, y + h + 0.16, o), 0.018, IRON);
    }
  };
  deck(1.84, 2.62, 0.14, 1.1);
  deck(3.76, 1.5, 0.12, 0.44);
  deck(9.16, 0.5, 0.16, 0);
  // Cabin of the engineer, lantern and mast.
  c.spin(
    0,
    9.42,
    0,
    [
      [0.2, 0],
      [0.2, 0.14],
      [0.13, 0.3],
      [0.09, 0.34],
      [0.09, 0.5],
      [0.03, 0.6],
    ],
    IRON,
    12,
    { glow: 0.3 },
  );
  c.rod([0, 9.98, 0], [0, 11, 0], 0.028, '#8f7a63', 8, 0.01);
  beacon(c, 0, 11.02, 0, 0.04);
  k.cyl(0, 9.9, 0, 0.06, 0.06, 0.08, '#fff1c4', 10, 1);
  trees(
    c,
    [
      [-2.2, 0.5],
      [2.2, 0.5],
      [-2.2, -0.5],
      [2.2, -0.5],
      [-0.62, 2.2],
      [0.62, 2.2],
      [-0.62, -2.2],
      [0.62, -2.2],
    ],
    1.5,
  );
}

function empire(c: Carver) {
  const { k } = c,
    STONE: Paint = ['#d9cdb4', 5],
    win = { k: 6, w: 0.105, h: 0.19 };
  plot(k, 2.96, PAVE);
  const tier = (w: number, d: number, y0: number, y1: number, e = 0) => {
    c.rise(e ? notched(w, d, e) : rect(w, d), y0, y1, STONE, { win, top: ROOF });
    ribs(c, e ? w - e * 2 : w, d, y0, y1, 0.21, 0.05, STONE);
    // The recessed corners keep their own ribs.
    k.rim(0, y1, 0, e ? w - e * 2 : w, d, '#e4ddcc', 0.05, 0.04);
  };
  tier(2.6, 2.1, 0.02, 0.98);
  tier(2.2, 1.66, 0.98, 1.9);
  tier(1.86, 1.4, 1.9, 2.8, 0.1);
  tier(1.6, 1.16, 2.8, 7.1, 0.12);
  tier(1.36, 1, 7.1, 7.8, 0.1);
  tier(1.12, 0.84, 7.8, 8.3, 0.08);
  // Entrance of three storeys on the avenue.
  const front = flat(0, 0);
  k.box(0, 0.02, 1.06, 0.62, 0.74, 0.08, '#e9dcc3');
  c.plate(
    front,
    [
      [-0.2, 0.02],
      [0.2, 0.02],
      [0.2, 0.6],
      [-0.2, 0.6],
    ],
    0.012,
    '#ffd98a',
    0.8,
    1.1,
  );
  for (const x of [-0.24, -0.08, 0.08, 0.24]) k.box(x, 0.02, 1.13, 0.04, 0.68, 0.04, '#c9c4b6');
  // The mast where airships were to moor: winged buttresses, glass drum, cone.
  c.rise(ring(0.34, 8, 0, 0, Math.PI / 8), 8.3, 8.62, STONE, { win: glass(0.1, 0.16), top: ROOF });
  for (let i = 0; i < 4; i++) {
    const on = flat(0, 0, (i * Math.PI) / 2);
    c.plate(
      (u, y, o) => on(o - 0.02, y, u),
      [
        [0.1, 8.3],
        [0.36, 8.3],
        [0.3, 8.75],
        [0.2, 9.1],
        [0.1, 9.2],
      ],
      0.04,
      STEEL,
    );
  }
  c.spin(
    0,
    8.62,
    0,
    [
      [0.2, 0],
      [0.19, 0.6],
    ],
    '#bcd3dc',
    16,
    { win: { k: 6, w: 0.07, h: 0.6 } },
  );
  c.spin(
    0,
    9.22,
    0,
    [
      [0.23, 0],
      [0.23, 0.05],
      [0.19, 0.1],
      [0.16, 0.2],
      [0.07, 0.32],
      [0.05, 0.36],
    ],
    STEEL,
    16,
    { glow: 0.35 },
  );
  c.rod([0, 9.56, 0], [0, 10.4, 0], 0.045, STEEL, 8, 0.03).rod([0, 10.4, 0], [0, 11.05, 0], 0.02, '#aab4b9', 6, 0.008);
  for (const y of [9.75, 9.95, 10.15]) k.cyl(0, y, 0, 0.065, 0.065, 0.03, '#8b979d', 8);
  beacon(c, 0, 11.06, 0);
  trees(
    c,
    [
      [-1.38, 1.3],
      [1.38, 1.3],
      [-1.38, -1.3],
      [1.38, -1.3],
    ],
    1,
  );
}

function chrysler(c: Carver) {
  const { k } = c,
    BRICK: Paint = ['#e6e3da', 8],
    DARK: Paint = ['#6d7276', 0],
    win = { k: 6, w: 0.1, h: 0.18 };
  plot(k, 2.96, PAVE);
  const tier = (w: number, y0: number, y1: number, e = 0) => {
    c.rise(e ? notched(w, w, e) : rect(w), y0, y1, BRICK, { win, top: ROOF });
    ribs(c, w - e * 2, w, y0, y1, 0.2, 0.05, BRICK);
    // Bands of dark brick at every setback.
    k.rim(0, y1 - 0.06, 0, w + 0.03, w + 0.03, '#59636a', 0.05, 0.06);
  };
  tier(2.5, 0.02, 1.2);
  tier(2.05, 1.2, 2);
  tier(1.6, 2, 2.9, 0.12);
  tier(1.2, 2.9, 6.3, 0.1);
  // Hubcaps and eagles, in steel.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      c.rod([sx * 0.5, 6.2, sz * 0.5], [sx * 0.7, 6.27, sz * 0.7], 0.05, '#d5dbde', 8, 0.026);
      c.ball(sx * 0.71, 6.28, sz * 0.71, 0.034, '#d5dbde', 8);
      c.rod([sx * 0.66, 2.84, sz * 0.66], [sx * 0.84, 2.93, sz * 0.84], 0.05, '#d5dbde', 8, 0.018);
    }
  c.rise(notched(1.02, 1.02, 0.1), 6.3, 6.62, BRICK, { win, top: DARK });
  // Seven sunbursts, one above the other on each side: vaults that cross, pierced by triangles of light.
  const crown = [
    [0.5, 6.62, 0.62],
    [0.44, 6.86, 0.62],
    [0.375, 7.1, 0.62],
    [0.31, 7.34, 0.6],
    [0.245, 7.57, 0.56],
    [0.18, 7.78, 0.5],
    [0.12, 7.95, 0.44],
  ];
  crown.forEach(([w, y, h], q) => {
    const curve = (a: number): P2 => [Math.cos(a) * w, y + Math.sin(a) ** 0.8 * h],
      m = 14;
    for (let s = 0; s < 4; s++) {
      const on = flat(0, 0, (s * Math.PI) / 2),
        l: P2[] = Array.from({ length: m + 1 }, (_, i) => curve((i / m) * Math.PI));
      c.face(
        l.map(([u, v]) => on(u, v, w + 0.01)),
        '#b4bfc6',
      );
      for (let i = 0; i < m; i++) {
        const [a, b] = [l[i], l[i + 1]];
        c.face([on(...a, w + 0.01), on(...a, 0), on(...b, 0), on(...b, w + 0.01)], i % 2 ? '#9eaab2' : '#b4bfc6');
      }
      const n = 7 - (q >> 1);
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * Math.PI,
          t = 0.44 / n + 0.03,
          e = (r: number, d: number, out = 0.015): P3 => {
            const [u, v] = curve(a + d);
            return on(u * r, y + (v - y) * r, w + out);
          };
        // A dark opening, and the light behind it.
        c.face([e(0.68, t * 1.35), e(0.68, -t * 1.35), e(0.985, 0)], '#39424a');
        c.face([e(0.73, t * 0.8, 0.021), e(0.73, -t * 0.8, 0.021), e(0.92, 0, 0.021)], '#ffe9ae', { glow: 1 });
      }
    }
  });
  c.spin(
    0,
    8.3,
    0,
    [
      [0.09, 0],
      [0.05, 0.3],
      [0.022, 0.75],
      [0.004, 1.2],
    ],
    '#b4bfc6',
    8,
  );
  beacon(c, 0, 9.5, 0, 0.026);
  c.arch(flat(0, 0), 0, 0.02, 0.36, 0.66, '#ffd98a', { out: 1.29, glow: 0.7 });
  c.hood(flat(0, 1.25), 0, 0.02, 0.36, 0.66, 0.045, '#59636a', { out: 0.05 });
  trees(
    c,
    [
      [-1.36, 1.36],
      [1.36, 1.36],
    ],
    1,
  );
}

function burj(c: Carver) {
  const { k } = c,
    SKIN: Paint = ['#c9d6dd', 0],
    win = glass(0.1, 0.2);
  plot(k, 3.96, '#d9d4c6');
  // The lake and its fountains, at the foot of the tower.
  c.spin(
    0,
    0.014,
    0,
    [
      [1.92, 0],
      [1.92, 0.02],
      [0, 0.02],
    ],
    WATER,
    40,
    { glow: 0.12 },
  );
  c.spin(
    0,
    0.02,
    0,
    [
      [1.52, 0],
      [1.5, 0.05],
      [0, 0.05],
    ],
    '#d9d4c6',
    40,
  );
  /** One wing: a corridor with a round end, `l` long and `w` wide. */
  const wing = (l: number, w: number, a: number): P2[] =>
    turn(
      [
        [-w / 2, 0.02],
        [w / 2, 0.02],
        ...Array.from({ length: 7 }, (_, i): P2 => {
          const t = ((i + 0.5) / 7) * Math.PI;
          return [Math.cos(t) * (w / 2), l + Math.sin(t) * (w / 2)];
        }),
      ].slice(0) as P2[],
      a,
    );
  // Setbacks climb in a spiral: each wing gives up a step in its turn.
  let tier = 0;
  const TIERS = 9;
  for (let i = 0; i < TIERS; i++)
    for (let q = 0; q < 3; q++) {
      const top = 1.1 + ((i * 3 + q) / (TIERS * 3)) * 11.4,
        base = i ? 1.1 + (((i - 1) * 3 + q) / (TIERS * 3)) * 11.4 : 0.05,
        l = mix(1.12, 0.06, i / (TIERS - 1)),
        w = mix(0.5, 0.3, i / (TIERS - 1)),
        a = (q * Math.PI * 2) / 3 + Math.PI / 3;
      // Seen from above, a wing goes round the other way: its corners are put back in order.
      const o = wing(l, w, a);
      const s = [o[1], ...o.slice(2), o[0]].reverse();
      c.rise(s, base, top, SKIN, { win, top: '#aab7bd' });
      // Bright fins on the nose of each wing, and dark floors for the machines.
      const nose = turn([[0, l + w / 2]], a)[0];
      c.bar([nose[0], base, nose[1]], [nose[0], top + 0.05, nose[1]], 0.035, '#eef3f5');
      if (tier % 5 === 3) c.rise(turn(s, 0, 1.03), top - 0.1, top - 0.02, '#59636a');
      tier++;
    }
  c.rise(ring(0.27, 12), 0.05, 12.7, SKIN, { win, top: '#aab7bd' });
  c.spin(
    0,
    12.7,
    0,
    [
      [0.2, 0],
      [0.19, 0.6],
      [0.13, 0.62],
      [0.12, 1.3],
      [0.075, 1.32],
      [0.06, 2.1],
      [0.03, 2.12],
      [0.012, 3.3],
    ],
    '#dfe6ea',
    12,
  );
  beacon(c, 0, 16.02, 0, 0.032);
  for (const [y, r] of [
    [13.3, 0.2],
    [14, 0.13],
    [14.8, 0.075],
  ])
    k.cyl(0, y, 0, r + 0.012, r + 0.012, 0.03, '#ff6a4a', 12, 0.9);
  // Pavilions and palms between the wings.
  for (let q = 0; q < 3; q++) {
    const [x, z] = turn([[0, 1.2]], (q * Math.PI * 2) / 3)[0];
    c.spin(
      x,
      0.07,
      z,
      [
        [0.24, 0],
        [0.24, 0.14],
        [0.28, 0.15],
        [0.14, 0.24],
        [0, 0.26],
      ],
      '#eef3f5',
      16,
    );
    for (const e of [-0.42, 0.42]) {
      const [a, b] = turn([[e, 1.2]], (q * Math.PI * 2) / 3)[0];
      k.tree(a, b, 1, '#6fa04f', 0.06);
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283;
    c.rod(
      [Math.sin(a) * 1.72, 0.03, Math.cos(a) * 1.72],
      [Math.sin(a) * 1.72, 0.2 + (i % 3) * 0.09, Math.cos(a) * 1.72],
      0.012,
      '#eafaff',
      5,
      0.004,
      0.4,
    );
  }
}

function taipei(c: Carver) {
  const { k } = c,
    JADE: Paint = ['#8fb3a4', 0],
    win = glass(0.11, 0.16);
  plot(k, 2.96, PAVE);
  // The mall at its foot, then the base that leans in like a mountain.
  c.rise(notched(2.7, 2.7, 0.16), 0.02, 0.62, LIME, { win: { k: 3, w: 0.3, h: 0.3 }, top: ROOF });
  k.rim(0, 0.62, 0, 2.38, 2.7, '#e4ddcc', 0.05);
  c.skirt(notched(1.72, 1.72, 0.12), 0.62, notched(1.24, 1.24, 0.1), 2.7, JADE, { win });
  c.rise(notched(1.34, 1.34, 0.1), 2.7, 2.78, '#5f8577');
  // Eight buds of eight floors, each opening above the one below: the number brings luck.
  for (let i = 0; i < 8; i++) {
    const y = 2.78 + i * 0.74;
    c.skirt(notched(0.98, 0.98, 0.09), y, notched(1.22, 1.22, 0.1), y + 0.66, JADE, { win });
    c.rise(notched(1.32, 1.32, 0.1), y + 0.66, y + 0.74, ['#6f9484', 0]);
    for (let s = 0; s < 4; s++) {
      const on = flat(0, 0, (s * Math.PI) / 2);
      // Coins and clouds of the four faces.
      c.plate(
        on,
        ring(0.075, 10).map(([a, b]): P2 => [a, y + 0.7 - b]),
        0.03,
        '#d9b75a',
        0.5,
        0.66,
      );
      c.bar(on(0.56, y + 0.72, 0.56), on(0.68, y + 0.82, 0.68), 0.05, '#d9e4df');
    }
  }
  const y = 8.7;
  c.rise(notched(0.84, 0.84, 0.08), y, y + 0.5, JADE, { win, top: ROOF });
  c.rise(notched(0.96, 0.96, 0.08), y + 0.5, y + 0.56, '#5f8577');
  c.rise(rect(0.5), y + 0.56, y + 1, JADE, { win, top: ROOF });
  for (let i = 0; i < 6; i++)
    c.spin(
      0,
      y + 1 + i * 0.13,
      0,
      [
        [0.13 - i * 0.012, 0],
        [0.17 - i * 0.014, 0.09],
        [0.12 - i * 0.012, 0.13],
      ],
      '#dfe6e2',
      12,
    );
  c.rod([0, y + 1.75, 0], [0, 11, 0], 0.035, '#dfe6e2', 8, 0.01);
  beacon(c, 0, 11.02, 0);
  c.arch(flat(0, 1.35), 0, 0.02, 0.4, 0.5, '#ffd98a', { out: 0.02, glow: 0.7 });
  trees(
    c,
    [
      [-1.38, 1.38],
      [1.38, 1.38],
      [-1.38, -1.38],
      [1.38, -1.38],
    ],
    1,
  );
}

function petronas(c: Carver) {
  const { k } = c,
    SKIN: Paint = ['#cfd8dc', 0],
    win = glass(0.1, 0.18),
    /** Two squares that cross, and the round bays between their points. */
    star = (r: number, x: number): P2[] => ring((_, i) => r * (i % 2 ? 0.86 : 1), 16, x, -0.2);
  plot(k, 3.96, PAVE);
  c.rise(notched(3.5, 1.9, 0.2), 0.02, 0.6, LIME, { win: { k: 3, w: 0.32, h: 0.29 }, top: ROOF });
  for (const x of [-0.92, 0.92]) {
    const parts = [
      [0.62, 0.6, 5.7],
      [0.54, 5.7, 6.9],
      [0.45, 6.9, 7.8],
      [0.35, 7.8, 8.4],
      [0.24, 8.4, 8.8],
    ];
    for (const [r, a, b] of parts) {
      c.rise(star(r, x), a, b, SKIN, { win, top: ROOF });
      // Sunshades run round every other floor.
      for (let y = a + 0.36; y < b; y += 0.36)
        c.skirt(star(r + 0.022, x), y - 0.02, star(r + 0.022, x), y + 0.02, '#eef3f5');
      c.rise(star(r + 0.03, x), b - 0.05, b, '#eef3f5');
    }
    // A smaller drum leans on the back of each tower.
    c.rise(ring(0.34, 14, x, -0.92), 0.02, 4.6, SKIN, { win, top: ROOF });
    c.spin(
      x,
      8.8,
      -0.2,
      [
        [0.17, 0],
        [0.12, 0.3],
        [0.05, 0.5],
      ],
      '#eef3f5',
      12,
    );
    for (let i = 0; i < 5; i++)
      k.cyl(x, 9.22 + i * 0.1, -0.2, 0.05 - i * 0.005, 0.05 - i * 0.005, 0.045, '#cfd8dc', 10);
    c.ball(x, 9.82, -0.2, 0.075, '#eef3f5', 12, 0.4).rod([x, 9.88, -0.2], [x, 10.5, -0.2], 0.018, '#eef3f5', 6, 0.005);
    beacon(c, x, 10.5, -0.2, 0.026);
  }
  // The bridge in the sky, and the two legs that carry it.
  c.rise(rect(0.8, 0.22, 0, -0.2), 4, 4.3, SKIN, { win: glass(0.08, 0.15), top: '#eef3f5' });
  k.box(0, 3.96, -0.2, 0.84, 0.05, 0.26, '#8b979d').box(0, 4.14, -0.2, 0.82, 0.03, 0.25, '#eef3f5');
  for (const s of [-1, 1]) c.rod([0, 3.98, -0.2], [s * 0.42, 2.7, -0.2], 0.03, '#eef3f5', 8);
  c.ball(0, 3.98, -0.2, 0.05, '#eef3f5', 8);
  // Park and basin in front.
  k.box(0, 0.02, 1.36, 2.2, 0.03, 0.7, '#b0a999').box(0, 0.045, 1.36, 2.1, 0.01, 0.6, WATER, 0.12);
  for (const x of [-0.7, 0, 0.7]) c.rod([x, 0.05, 1.36], [x, 0.3, 1.36], 0.014, '#eafaff', 5, 0.004, 0.4);
  trees(
    c,
    [
      [-1.6, 1.6],
      [1.6, 1.6],
      [-1.6, 1.1],
      [1.6, 1.1],
      [-1.75, -1.7],
      [1.75, -1.7],
    ],
    1.3,
  );
}

function shard(c: Carver) {
  const { k } = c;
  plot(k, 2.96, PAVE);
  c.rise(rect(2.5, 0.5, 0, 1.02), 0.02, 0.42, '#cfd8dc', { win: { k: 3, w: 0.26, h: 0.4 }, top: ROOF });
  // Eight leaning sheets of glass that never touch: each stops at its own height, and the sky shows between them.
  const foot: P2[] = [
      [-0.72, 1.02],
      [0.6, 1.08],
      [1.08, 0.5],
      [1.02, -0.62],
      [0.52, -1.08],
      [-0.6, -1],
      [-1.1, -0.45],
      [-1.06, 0.56],
    ],
    tops = [8.1, 7.7, 8.5, 7.9, 8.3, 7.6, 8.4, 7.8],
    TIP = 9.1;
  for (let i = 0; i < 8; i++) {
    const [a, b] = [foot[i], foot[(i + 1) % 8]],
      h = tops[i],
      at = (p: P2, y: number, gap: number): P3 => {
        const s = 1 - y / TIP;
        return [p[0] * s + gap, y, p[1] * s];
      },
      inset = (p: P2, q: P2, t: number): P2 => [mix(p[0], q[0], t), mix(p[1], q[1], t)],
      [l, r] = [inset(a, b, 0.02), inset(b, a, 0.02)],
      n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12));
    for (let q = 0; q < 6; q++) {
      const [y0, y1] = [0.02 + (h * q) / 6, (h * (q + 1)) / 6 + 0.02];
      c.face([at(l, y0, 0), at(r, y0, 0), at(r, y1, 0), at(l, y1, 0)], '#d6e2e8', {
        kind: 2,
        uv: [
          [0, Math.round(y0 / 0.2)],
          [n, Math.round(y0 / 0.2)],
          [n, Math.round(y1 / 0.2)],
          [0, Math.round(y1 / 0.2)],
        ],
      });
    }
    // The sheet has a back: it is seen at the top, where nothing stands behind it.
    c.face([at(r, 5.6, 0), at(l, 5.6, 0), at(l, h, 0), at(r, h, 0)], '#b9ccd5');
    c.bar(at(a, 0.02, 0), at(a, Math.max(h, tops[(i + 7) % 8]) - 0.1, 0), 0.02, '#eef3f5');
  }
  // Floors and frame inside the broken crown.
  c.skirt(
    foot.map(([x, z]): P2 => [x * 0.93, z * 0.93]),
    0.02,
    foot.map(([x, z]): P2 => [x * 0.28, z * 0.28]),
    6.5,
    '#8fa3ad',
    { win: glass(0.12, 0.2) },
  );
  for (let i = 0; i < 7; i++) {
    const y = 6.5 + i * 0.22;
    c.rise(turn(foot, 0, (1 - y / TIP) * 0.86), y, y + 0.02, '#dfe6ea', { glow: 0.5 });
  }
  c.rod([0, 6.4, 0], [0, 8.1, 0], 0.03, '#dfe6ea', 6);
  beacon(c, foot[2][0] * 0.06, 8.52, foot[2][1] * 0.06, 0.026);
  trees(
    c,
    [
      [-1.36, 0.6],
      [1.36, 0.6],
      [-1.36, -1.36],
      [1.36, -1.36],
    ],
    1,
  );
}

function flatiron(c: Carver) {
  const { k } = c,
    CLAY: Paint = ['#d8c6a2', 5];
  plot(k, 1.96, PAVE);
  // A slice of cake: a round nose on the street, a flat back.
  const slice = (o = 0): P2[] => {
    const nose = Array.from({ length: 7 }, (_, i): P2 => {
      const a = ((i / 6) * 2 - 1) * 1.18;
      return [Math.sin(a) * (0.13 + o), 0.74 + Math.cos(a) * (0.13 + o)];
    });
    return [...nose, [0.72 + o, -0.82 - o], [-0.72 - o, -0.82 - o]];
  };
  const band = (y: number, o: number, h: number, p: Paint = CLAY) => c.rise(slice(o), y, y + h, p);
  c.rise(slice(0.02), 0.02, 0.34, '#c9b48d', { win: { k: 3, w: 0.2, h: 0.32 } });
  band(0.34, 0.05, 0.03);
  c.skirt(slice(), 0.37, slice(), 0.86, CLAY, { win: { k: 1, w: 0.13, h: 0.16 } });
  band(0.86, 0.04, 0.03);
  c.skirt(slice(), 0.89, slice(), 2.82, CLAY, { win: { k: 1, w: 0.13, h: 0.16 } });
  // Shallow bays ripple along both sides.
  for (const s of [-1, 1])
    for (const t of [0.3, 0.55, 0.8]) {
      const [x, z] = [mix(0.13, 0.72, t) * s, mix(0.78, -0.82, t)];
      const a = Math.atan2(1.6, s * 0.59) - Math.PI / 2;
      c.rise(turn(rect(0.1, 0.26), a + (s > 0 ? 0 : Math.PI), 1, x, z), 0.92, 2.5, CLAY, {
        win: { k: 1, w: 0.13, h: 0.16 },
      });
    }
  band(2.82, 0.05, 0.04);
  c.skirt(slice(), 2.86, slice(), 3.24, CLAY, { win: { k: 1, w: 0.13, h: 0.38 } });
  // Windows of the nose, one above the other.
  for (let i = 0; i < 14; i++)
    for (const a of [-0.62, 0, 0.62])
      c.arch(flat(0, 0.74, a), 0, 0.42 + i * 0.165 + (i > 2 ? 0.03 : 0), 0.052, 0.1, '#44505a', {
        out: 0.133,
        glow: 0.35,
      });
  // The great cornice, on its brackets.
  c.skirt(slice(), 3.24, slice(0.13), 3.36, '#e4d5b4');
  band(3.36, 0.14, 0.05, '#efe3c6');
  c.rise(slice(0.02), 3.41, 3.54, CLAY, { top: ROOF });
  k.vent(-0.2, 3.54, -0.5).vent(0.25, 3.54, -0.3).box(0, 3.54, -0.62, 0.3, 0.16, 0.2, '#c9b48d');
  // The square at the tip: clock, benches.
  c.rod([0.62, 0.02, 0.72], [0.62, 0.3, 0.72], 0.008, '#2f3a35', 8);
  c.spin(
    0.62,
    0.3,
    0.72,
    [
      [0.01, 0],
      [0.026, 0.012],
      [0.026, 0.045],
      [0.008, 0.06],
    ],
    '#e9c65a',
    12,
    { glow: 0.5 },
  );
  trees(
    c,
    [
      [-0.78, 0.5],
      [0.78, 0.2],
    ],
    1,
  );
  k.bench(-0.55, 0.86).bench(0.36, 0.88);
}

function cntower(c: Carver) {
  const { k } = c,
    GREY: Paint = ['#cdcbc4', 8];
  plot(k, 2.96, PAVE);
  // Three concrete fins around a hexagon: they melt into the shaft on the way up.
  const legs = (r: number, w: number): P2[] =>
      [0, 1, 2].flatMap((q) => {
        const a = (q * Math.PI * 2) / 3;
        return [
          ...turn(
            [
              [-w, r],
              [w, r],
            ],
            a,
          ),
          ...turn([[w * 1.5, w * 1.1]], a),
        ];
      }),
    out: P2[] = [
      [0, 1.05],
      [0.8, 0.72],
      [2, 0.5],
      [4, 0.36],
      [7.7, 0.25],
    ];
  for (let i = 0; i < 16; i++) {
    const [y0, y1] = [(i / 16) * 7.7, ((i + 1) / 16) * 7.7],
      w = (y: number) => mix(0.15, 0.1, y / 7.7);
    c.skirt(legs(along(out, y0), w(y0)), y0 + 0.02, legs(along(out, y1), w(y1)), y1 + 0.02, GREY);
  }
  // Glass lifts climb between the fins.
  for (let q = 0; q < 3; q++) {
    const a = (q * Math.PI * 2) / 3 + Math.PI / 3,
      [x, z] = [Math.sin(a), Math.cos(a)];
    c.bar([x * 0.24, 0.1, z * 0.24], [x * 0.17, 7.6, z * 0.17], 0.05, '#6fa7bd', 0.3);
    k.box(x * 0.24, 2 + q * 1.7, z * 0.24, 0.1, 0.16, 0.1, '#ffe08a', 0.8);
  }
  // The pod: white tyre, three decks of glass, the ring where people walk outside.
  c.spin(
    0,
    7.5,
    0,
    [
      [0.24, 0],
      [0.42, 0.1],
      [0.6, 0.2],
      [0.63, 0.32],
      [0.56, 0.42],
    ],
    '#f4f6f6',
    32,
  );
  c.spin(
    0,
    7.92,
    0,
    [
      [0.6, 0],
      [0.62, 0.3],
    ],
    '#d6e2e8',
    32,
    { win: { k: 6, w: 0.12, h: 0.15 } },
  );
  c.spin(
    0,
    8.22,
    0,
    [
      [0.66, 0],
      [0.66, 0.05],
      [0.5, 0.08],
      [0.5, 0.22],
      [0.42, 0.26],
      [0.2, 0.34],
    ],
    '#d9dde0',
    32,
  );
  c.spin(
    0,
    7.9,
    0,
    [
      [0.665, 0],
      [0.665, 0.03],
    ],
    '#d8433b',
    32,
    { glow: 0.9 },
  );
  c.spin(
    0,
    8.5,
    0,
    [
      [0.17, 0],
      [0.12, 1.5],
    ],
    GREY,
    12,
  );
  c.spin(
    0,
    10,
    0,
    [
      [0.12, 0],
      [0.24, 0.08],
      [0.25, 0.2],
      [0.2, 0.27],
      [0.09, 0.32],
    ],
    '#f4f6f6',
    24,
  );
  c.spin(
    0,
    10.09,
    0,
    [
      [0.252, 0],
      [0.252, 0.08],
    ],
    '#ffe08a',
    24,
    { glow: 0.9 },
  );
  for (let i = 0; i < 6; i++)
    c.rod(
      [0, 10.3 + i * 0.36, 0],
      [0, 10.66 + i * 0.36, 0],
      0.062 - i * 0.009,
      i % 2 ? '#d8433b' : '#f4f6f6',
      8,
      0.056 - i * 0.009,
    );
  beacon(c, 0, 12.5, 0);
  // Entrance hall and basin.
  c.spin(
    0,
    0.02,
    0,
    [
      [1.3, 0],
      [1.3, 0.2],
    ],
    '#dfe3e2',
    40,
    { win: { k: 3, w: 0.24, h: 0.2 } },
  );
  c.spin(
    0,
    0.22,
    0,
    [
      [1.3, 0],
      [1.35, 0.01],
      [1.35, 0.05],
      [0.8, 0.12],
    ],
    '#eef1f4',
    40,
  );
  trees(
    c,
    [
      [-1.32, 1.32],
      [1.32, 1.32],
      [-1.32, -1.32],
      [1.32, -1.32],
    ],
    1.2,
  );
}

function marina(c: Carver) {
  const { k } = c,
    WHITE: Paint = ['#e6eaea', 8],
    win = { k: 6, w: 0.14, h: 0.17 };
  plot(k, 4.96, PAVE);
  // Three hotels, each made of two sheets that lean on one another like cards.
  for (const x of [-1.42, 0, 1.42]) {
    const w = 0.96;
    c.rise(rect(w, 0.32, x, -0.3), 0.02, 4.3, WHITE, { win, top: ROOF });
    const back: P2[] = [
      [0.02, -1.42],
      [1, -1.02],
      [2.1, -0.72],
      [3, -0.62],
      [4.3, -0.6],
    ];
    for (let i = 1; i < back.length; i++)
      c.skirt(rect(w, 0.32, x, back[i - 1][1]), back[i - 1][0], rect(w, 0.32, x, back[i][1]), back[i][0], WHITE, {
        win,
      });
    // Glass between the two sheets, over the lobby.
    for (const s of [-1, 1])
      c.leaf(
        [
          [x + s * w * 0.42, 0.02, -0.44],
          [x + s * w * 0.42, 0.02, -1.3],
          [x + s * w * 0.42, 2, -0.62],
          [x + s * w * 0.42, 2, -0.44],
        ],
        '#8fb7c6',
        0.35,
      );
    // Balconies full of green on the garden side.
    for (let i = 0; i < 12; i++) k.box(x, 0.5 + i * 0.32, -0.13, w, 0.02, 0.05, '#f4f6f6');
  }
  // The park in the sky: a ship laid across the three roofs, longer than all of them.
  const hull = (o: number): P2[] => {
    const l: P2[] = [],
      n = 14,
      line = (s: number) => {
        for (let i = 0; i <= n; i++) {
          const t = s > 0 ? i / n : 1 - i / n,
            x = mix(-2.38, 2.42, t),
            w = (0.4 + o) * Math.min(1, Math.sin(Math.min(1, t * 1.02 + 0.03) * Math.PI) ** 0.42);
          l.push([x, -0.42 - 0.16 * Math.cos((t - 0.5) * 2.6) + 0.14 + s * w]);
        }
      };
    line(1);
    line(-1);
    return l;
  };
  c.skirt(hull(-0.16), 4.3, hull(0.02), 4.46, '#c3ccd1').rise(hull(0.02), 4.46, 4.54, '#f4f6f6', { top: '#e4d8bd' });
  k.box(-0.3, 4.545, -0.14, 2.4, 0.02, 0.17, '#59c3e0', 0.35);
  for (let i = 0; i < 11; i++)
    k.tree(-1.7 + i * 0.36, -0.62 + (i % 2) * 0.08, 0.72, i % 2 ? '#5b9a4a' : '#6fa04f', 4.54);
  k.box(1.5, 4.54, -0.4, 0.44, 0.14, 0.3, '#d6e2e8', 0.4).box(-1.9, 4.54, -0.42, 0.3, 0.1, 0.24, '#d6e2e8', 0.4);
  // Podium on the bay, and the museum shaped like a lotus.
  c.rise(rect(4.3, 0.7, 0, 0.62), 0.02, 0.36, '#dfe3e2', { win: { k: 3, w: 0.3, h: 0.34 }, top: ROOF });
  for (let i = 0; i < 9; i++)
    c.spin(
      -1.7 + i * 0.42,
      0.36,
      0.62,
      [
        [0.2, 0],
        [0.16, 0.08],
        [0, 0.12],
      ],
      '#eef3f5',
      10,
      { z1: 1.5 },
    );
  k.box(0, 0.02, 1.72, 4.6, 0.02, 1.2, '#b0a999').box(0, 0.036, 1.72, 4.5, 0.01, 1.1, WATER, 0.12);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2,
      h = 0.34 + 0.18 * Math.sin(a * 1 + 0.6),
      p = (r: number, e: number, y: number): P3 => [1.25 + Math.sin(a + e) * r, y, 1.68 + Math.cos(a + e) * r];
    c.face([p(0.1, -0.3, 0.06), p(0.1, 0.3, 0.06), p(0.36, 0.26, h * 0.62), p(0.36, -0.26, h * 0.62)], '#f7f8f7')
      .face([p(0.36, -0.26, h * 0.62), p(0.36, 0.26, h * 0.62), p(0.44, 0.13, h), p(0.44, -0.13, h)], '#f7f8f7')
      .face([p(0.44, -0.13, h), p(0.44, 0.13, h), p(0.16, 0.2, 0.22), p(0.16, -0.2, 0.22)], '#dfe6ea');
  }
  trees(
    c,
    [
      [-2.25, 1.02],
      [2.25, 1.02],
      [-2.2, -1.9],
      [-1.1, -2.1],
      [0, -2.1],
      [1.1, -2.1],
      [2.2, -1.9],
    ],
    1.4,
  );
}

function shanghai(c: Carver) {
  const { k } = c,
    SKIN: Paint = ['#cfdde3', 0];
  plot(k, 2.96, PAVE);
  c.rise(
    ring((a) => 1.28 + 0.06 * Math.cos(a * 3), 30),
    0.02,
    0.44,
    '#dfe3e2',
    { win: { k: 3, w: 0.26, h: 0.42 }, top: ROOF },
  );
  // A rounded triangle with a notch, which turns by a third of a circle and slims down on the way to the clouds.
  const N = 36,
    shape = (t: number): P2[] => {
      const s = 0.94 * (1 - t * 0.47),
        a = t * 2.1;
      return ring(
        (w, i) => {
          const r = 0.86 + 0.14 * Math.cos((w - a) * 3);
          return s * (i === 0 ? r * 0.88 : r);
        },
        N,
        0,
        0,
        a,
      );
    },
    FLOORS = 45;
  for (let i = 0; i < FLOORS; i++) {
    const [a, b] = [i / FLOORS, (i + 1) / FLOORS],
      y = (t: number) => 0.44 + t * 12.7;
    c.skirt(shape(a), y(a), shape(b), y(b), SKIN, { win: glass(0.13, 0.28) });
    // Nine districts one above the other, a garden between each.
    if (i % 5 === 4 && i < FLOORS - 1)
      c.skirt(turn(shape(b), 0, 1.02), y(b) - 0.03, turn(shape(b), 0, 1.02), y(b) + 0.03, '#eef3f5', { glow: 0.45 });
  }
  // The crown is cut on a slant: a sheet that rises around the void.
  const T = shape(1),
    lift = (i: number) => 13.14 + 0.72 * (0.5 - 0.5 * Math.cos((i / N) * Math.PI * 2 + 0.5));
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N,
      v: P3[] = [
        [T[i][0], 13.14, T[i][1]],
        [T[j][0], 13.14, T[j][1]],
        [T[j][0], lift(j), T[j][1]],
        [T[i][0], lift(i), T[i][1]],
      ];
    c.leaf(v, '#d6e2e8', 0.3);
  }
  c.lid(T, 13.1, ROOF);
  for (let i = 0; i < 4; i++)
    c.rod(
      [0.15 * (i % 2 ? 1 : -1), 13.1, i > 1 ? 0.12 : -0.12],
      [0.15 * (i % 2 ? 1 : -1), 13.42, i > 1 ? 0.12 : -0.12],
      0.035,
      '#f4f6f6',
      6,
    );
  beacon(c, 0, 13.6, 0.1).rod([0, 13.1, 0.1], [0, 13.6, 0.1], 0.012, STEEL, 5);
  trees(
    c,
    [
      [-1.35, 1.35],
      [1.35, 1.35],
      [-1.35, -1.35],
      [1.35, -1.35],
    ],
    1.1,
  );
}

function bosco(c: Carver) {
  const { k } = c,
    GREY: Paint = ['#5a6065', 4],
    greens = ['#5b9a4a', '#6fae4d', '#4a8a4d', '#7cb255', '#8fbf5a', '#a7a04a'];
  plot(k, 2.96, PAVE);
  k.box(0, 0.012, 0, 2.7, 0.02, 2.7, LAWN).box(0, 0.02, 0.9, 0.5, 0.016, 1.1, '#d9d4c6');
  const tower = (x: number, z: number, w: number, d: number, floors: number) => {
    const fh = 0.215,
      h = floors * fh;
    c.rise(rect(w, d, x, z), 0.02, 0.02 + h, GREY, { win: { k: 6, w: 0.17, h: fh }, top: ROOF });
    k.rim(x, 0.02 + h, z, w, d, '#eef1f2', 0.08);
    k.vent(x, 0.02 + h, z).vent(x + 0.2, 0.02 + h, z - 0.1);
    for (let f = 1; f < floors; f++)
      for (let s = 0; s < 4; s++) {
        const [l, out] = s % 2 ? [d, w / 2] : [w, d / 2],
          on = flat(x, z, (s * Math.PI) / 2),
          y = 0.02 + f * fh,
          // Balconies are never above one another: the trees need height.
          a = -l / 2 + ((f * 3 + s) % 4) * l * 0.13,
          b = a + l * (0.5 + ((f + s) % 3) * 0.09),
          e = 0.15;
        c.plate(
          on,
          [
            [a, y - 0.028],
            [b, y - 0.028],
            [b, y + 0.03],
            [a, y + 0.03],
          ],
          e,
          '#eceeed',
          0,
          out,
        );
        const n = Math.round((b - a) / 0.1);
        for (let i = 0; i < n; i++) {
          const u = mix(a, b, (i + 0.5) / n),
            tall = k.rnd() < 0.4,
            col = greens[Math.floor(k.rnd() * greens.length)],
            [X, Y, Z] = on(u, y + 0.03, out + e - 0.04);
          if (tall) {
            c.rod([X, Y, Z], [X, Y + 0.12, Z], 0.006, '#5f4934', 4);
            c.tuft(X, Y + 0.15, Z, 0.07, col).tuft(X, Y + 0.21, Z, 0.05, col);
          } else c.tuft(X, Y + 0.025, Z, 0.045 + k.rnd() * 0.02, col);
        }
      }
    // A wood on the roof as well.
    for (let i = 0; i < 9; i++)
      c.tuft(x + (k.rnd() - 0.5) * w * 0.8, 0.08 + h, z + (k.rnd() - 0.5) * d * 0.8, 0.09, greens[i % 5]);
  };
  tower(-0.68, -0.25, 0.92, 0.8, 20);
  tower(0.74, -0.45, 0.82, 0.74, 14);
  for (const [x, z, s] of [
    [-1.2, 1.1, 1.7],
    [-0.6, 1.2, 1.3],
    [0.7, 1.1, 1.6],
    [1.2, 0.8, 1.2],
    [1.25, -1.2, 1.5],
    [0, -1.25, 1.4],
    [-1.25, -1.2, 1.3],
    [0.05, 0.3, 1.1],
  ])
    k.tree(x, z, s, greens[Math.floor(s * 10) % 5], 0.02);
  k.bench(-0.32, 0.8, Math.PI / 2).bench(0.32, 0.8, Math.PI / 2);
}

export const SKYLINE: Record<string, (c: Carver) => void> = {
  eiffel,
  empire,
  chrysler,
  burj,
  taipei,
  petronas,
  shard,
  flatiron,
  cntower,
  marina,
  shanghai,
  bosco,
};
export { LAWN, LIME, PALE, PAVE, ROOF, STEEL, trees, WATER };
