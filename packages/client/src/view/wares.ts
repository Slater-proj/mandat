/**
 * What shops and workshops put outside: crates of fruit, flower buckets, blackboards, trolleys, signs one recognises
 * from afar, logs, planks, kegs, rolls, pallets. Same conventions as outdoor.ts: at the origin, ground at y = 0.
 */
import * as T from 'three';
import { type P2, type P3, rod, skin, turned } from './forge.ts';
import type { Kit } from './models.ts';

const WOOD = '#b08a5e',
  DARK = '#7a5a40',
  IRON = '#4a5258',
  STEEL = '#b9c3c9',
  LEAF = ['#5b8f3f', '#6b9c46', '#7dab52'],
  FRUIT = ['#d8433b', '#e8a321', '#6b9c46', '#f2c84b', '#c96a2b', '#8a3f6a'];
const jitter = (n: number) => {
  const x = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return x - Math.floor(x);
};
const ball = (k: Kit, x: number, y: number, z: number, r: number, c: string, sx = 1, sy = 1, sz = 1, n = 7) => {
  // The size of a fruit: five sides are round enough.
  const m = r * Math.max(sx, sz) < 0.009 ? Math.min(n, 5) : n;
  return k.add(new T.SphereGeometry(r, m, Math.max(3, m - 2)).scale(sx, sy, sz).translate(x, y, z), c);
};
/** A log or a roll lying along x or z, with its cut ends. */
const roll = (
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  l: number,
  side: string,
  end: string,
  alongX = false,
  seg = 12,
) => {
  const lay = (g: T.BufferGeometry) => (alongX ? g.rotateZ(Math.PI / 2) : g.rotateX(Math.PI / 2)).translate(x, y, z);
  k.add(lay(new T.CylinderGeometry(r, r, l, seg)), side);
  for (const s of [-1, 1]) {
    const g = new T.CircleGeometry(r * 0.88, seg);
    if (alongX) g.rotateY((s * Math.PI) / 2).translate(x + (s * l) / 2 + s * 0.0005, y, z);
    else {
      if (s < 0) g.rotateY(Math.PI);
      g.translate(x, y, z + (s * l) / 2 + s * 0.0005);
    }
    k.add(g, end);
  }
};
const dog = (k: Kit, x: number, z: number, a: number, c: string) => {
  const [s, q] = [Math.sin(a), Math.cos(a)],
    at = (u: number, y: number, v: number): P3 => [x + u * q + v * s, y, z - u * s + v * q];
  rod(k, at(0, 0.03, -0.018), at(0, 0.033, 0.017), 0.0085, c, 0.0095, 9);
  rod(k, at(0, 0.034, 0.018), at(0, 0.046, 0.028), 0.0062, c, 0.0055, 8);
  const h = at(0, 0.049, 0.031);
  ball(k, h[0], h[1], h[2], 0.0078, c);
  rod(k, at(0, 0.047, 0.034), at(0, 0.045, 0.043), 0.0042, c, 0.0032, 7);
  for (const u of [-1, 1]) {
    rod(k, at(u * 0.006, 0.055, 0.029), at(u * 0.0085, 0.047, 0.027), 0.0028, DARK, 0.0016, 5);
    rod(k, at(u * 0.0052, 0.028, 0.015), at(u * 0.0052, 0, 0.016), 0.0028, c, 0.0022, 6);
    rod(k, at(u * 0.0052, 0.028, -0.016), at(u * 0.0052, 0, -0.019), 0.0032, c, 0.0022, 6);
  }
  rod(k, at(0, 0.036, -0.021), at(0, 0.049, -0.034), 0.0024, c, 0.0012, 6);
};
const plant = (k: Kit, x: number, y: number, z: number, h: number, c: string, i: number) => {
  ball(k, x, y + h * 0.4, z, 1, LEAF[i % 3], 0.0125, h * 0.5, 0.0125, 6);
  for (let j = 0; j < 4; j++) {
    const a = j * 1.57 + i;
    ball(k, x + Math.sin(a) * 0.0075, y + h * (0.9 + 0.12 * (j % 2)), z + Math.cos(a) * 0.0075, 0.0052, c, 1, 1, 1, 5);
  }
};
export const WARES = {
  /** Crates of fruit on a sloping trestle, a third of a cell wide or so. */
  stall(k: Kit) {
    for (const x of [-0.128, 0, 0.128])
      for (const [z, h] of [
        [0.042, 0.034],
        [-0.042, 0.056],
      ])
        k.box(x, 0, z, 0.006, h, 0.006, DARK);
    for (let i = 0; i < 4; i++)
      for (const r of [0, 1]) {
        const [x, y, z] = [-0.102 + i * 0.068, r ? 0.056 : 0.036, r ? -0.026 : 0.026],
          c = FRUIT[(i * 2 + r) % 6];
        k.box(x, y, z, 0.063, 0.004, 0.05, WOOD);
        for (const s of [-1, 1])
          k.box(x + s * 0.0305, y, z, 0.002, 0.014, 0.05, WOOD).box(
            x,
            y,
            z + s * 0.024,
            0.063,
            0.014,
            0.002,
            '#c39a6b',
          );
        for (let j = 0; j < 12; j++)
          ball(
            k,
            x - 0.0225 + (j % 4) * 0.015,
            y + 0.0125 + jitter(i * 20 + j) * 0.003,
            z - 0.0145 + ((j / 4) | 0) * 0.0145,
            0.0082,
            c,
            1,
            1,
            1,
            5,
          );
      }
  },
  /** Books in their boxes, spines up. */
  books(k: Kit) {
    for (const x of [-0.1, 0.1]) for (const z of [-0.03, 0.03]) k.box(x, 0, z, 0.006, 0.05, 0.006, DARK);
    for (const s of [-1, 1])
      k.box(0, 0.048, s * 0.036, 0.22, 0.018, 0.003, WOOD).box(s * 0.11, 0.048, 0, 0.003, 0.018, 0.074, WOOD);
    k.box(0, 0.046, 0, 0.22, 0.004, 0.072, WOOD);
    for (let i = 0; i < 26; i++)
      for (const z of [-0.0165, 0.0165])
        k.box(
          -0.1 + i * 0.008,
          0.05,
          z,
          0.0066,
          0.016 + jitter(i + z * 99) * 0.008,
          0.027,
          ['#8a2f3a', '#2f4f7d', '#e6dfcc', '#3f6f5a', '#d9a441', '#3a3f45'][Math.floor(jitter(i * 3 + z * 50) * 6)],
        );
  },
  /** Zinc buckets full of cut flowers, on two steps. */
  buckets(k: Kit) {
    const blooms = ['#e36a86', '#f2c84b', '#b06fc4', '#f4f1ea', '#e2683c'];
    k.box(0, 0, -0.03, 0.34, 0.03, 0.05, WOOD);
    for (let i = 0; i < 12; i++) {
      const [x, back] = [-0.142 + (i % 6) * 0.057, i > 5],
        [y, z] = back ? [0.03, -0.03] : [0, 0.03];
      k.cyl(x, y, z, 0.013, 0.0175, 0.032, '#9aa6ac', 10);
      plant(k, x, y + 0.03, z, 0.03, blooms[(i * 3) % 5], i);
    }
  },
  /** The menu of the day on its two hinged boards. */
  board(k: Kit) {
    for (const s of [1, -1]) {
      const at = (x: number, u: number, out = 0): P3 => [x, 0.004 + u * 0.082, s * (0.024 - u * 0.021 + out)];
      const q = (x0: number, x1: number, u0: number, u1: number, out: number, c: string) =>
        skin(
          k,
          s > 0
            ? [
                [at(x0, u0, out), at(x0, u1, out)],
                [at(x1, u0, out), at(x1, u1, out)],
              ]
            : [
                [at(x1, u0, out), at(x1, u1, out)],
                [at(x0, u0, out), at(x0, u1, out)],
              ],
          () => c,
        );
      q(-0.026, 0.026, 0, 1, 0, DARK);
      q(-0.022, 0.022, 0.08, 0.93, 0.0008, '#2b3a32');
      for (let i = 0; i < 5; i++)
        q(-0.017, -0.004 + jitter(i) * 0.02, 0.8 - i * 0.14, 0.83 - i * 0.14, 0.0014, '#e9ecee');
      for (const x of [-0.025, 0.025]) rod(k, at(x, -0.04), at(x, 1.02), 0.0022, WOOD, 0.0022, 6);
    }
  },
  /** Sign of the baker: a golden loaf with its cuts. */
  loaf(k: Kit) {
    k.add(new T.SphereGeometry(1, 20, 12).scale(0.125, 0.028, 0.026).translate(0, 0.028, 0), '#d9973f');
    for (let i = 0; i < 5; i++) {
      const x = -0.076 + i * 0.038;
      rod(
        k,
        [x - 0.011, 0.04 + (2 - Math.abs(i - 2)) * 0.002, 0.021],
        [x + 0.011, 0.052 + (2 - Math.abs(i - 2)) * 0.0015, 0.008],
        0.0032,
        '#f3d79a',
        0.0026,
        7,
      );
    }
    for (const x of [-0.05, 0.05]) rod(k, [x, 0.028, 0], [x, 0.028, -0.035], 0.003, IRON, 0.003, 6);
  },
  /** Bread in its basket on a barrow. */
  bread(k: Kit) {
    k.box(0, 0.045, 0, 0.12, 0.006, 0.06, DARK);
    for (const s of [-1, 1])
      k.box(0, 0.045, s * 0.031, 0.12, 0.022, 0.003, WOOD).box(s * 0.06, 0.045, 0, 0.003, 0.022, 0.062, WOOD);
    for (const x of [-0.05, 0.05]) for (const z of [-0.025, 0.025]) k.box(x, 0, z, 0.005, 0.045, 0.005, DARK);
    for (let i = 0; i < 9; i++)
      ball(
        k,
        -0.047 + i * 0.0118,
        0.063 + (i % 2) * 0.003,
        0,
        1,
        i % 3 ? '#d9973f' : '#c4803a',
        0.0065,
        0.0065,
        0.026,
        7,
      );
  },
  cup(k: Kit) {
    const side: P2[] = [
      [0.014, 0.004],
      [0.026, 0.01],
      [0.034, 0.026],
      [0.037, 0.048],
      [0.034, 0.048],
      [0.031, 0.04],
      [0, 0.04],
    ];
    turned(k, 0, 0.0, side, (y) => (y > 0.0395 && y < 0.0405 ? '#5a3a26' : '#f7f4ee'), 22);
    turned(
      k,
      0,
      0,
      [
        [0, 0],
        [0.032, 0.001],
        [0.05, 0.007],
        [0.047, 0.009],
        [0.02, 0.0045],
        [0, 0.0045],
      ],
      '#f7f4ee',
      24,
    );
    k.add(new T.TorusGeometry(0.013, 0.0034, 7, 14).translate(0.042, 0.029, 0), '#f7f4ee');
    for (const x of [-0.02, 0.02]) rod(k, [x, 0.004, 0], [x, 0.004, -0.05], 0.0026, IRON, 0.0026, 6);
  },
  /** Turning pole of the hairdresser. */
  pole(k: Kit) {
    const c = ['#d8433b', '#f7f4ee', '#2f5fa8', '#f7f4ee'];
    skin(
      k,
      Array.from({ length: 21 }, (_, i) => {
        const a = (i / 20) * Math.PI * 2;
        return Array.from(
          { length: 13 },
          (_, j): P3 => [Math.sin(a) * 0.0175, 0.022 + j * 0.0125, Math.cos(a) * 0.0175],
        );
      }),
      (i, j) => c[Math.floor(((i / 20 + j / 6) % 1) * 4)],
    );
    turned(
      k,
      0,
      0,
      [
        [0, 0.004],
        [0.012, 0.006],
        [0.022, 0.014],
        [0.022, 0.022],
        [0.0175, 0.024],
      ],
      '#dfe4e6',
      18,
    );
    turned(
      k,
      0,
      0,
      [
        [0.0175, 0.17],
        [0.022, 0.172],
        [0.022, 0.18],
        [0.012, 0.192],
        [0, 0.196],
      ],
      '#dfe4e6',
      18,
    );
    for (const y of [0.018, 0.176]) rod(k, [0, y, -0.015], [0, y, -0.05], 0.004, STEEL, 0.004, 8);
  },
  /** Slatted bench on iron legs, back at -z. */
  seat(k: Kit) {
    for (let i = 0; i < 4; i++) k.box(0, 0.031, -0.014 + i * 0.0105, 0.15, 0.003, 0.0085, WOOD);
    for (let i = 0; i < 3; i++) k.box(0, 0.041 + i * 0.0105, -0.0195 - i * 0.0018, 0.15, 0.0085, 0.003, WOOD);
    for (const x of [-0.058, 0.058]) {
      rod(k, [x, 0, 0.018], [x, 0.031, 0.015], 0.0025, IRON, 0.0025, 7);
      rod(k, [x, 0, -0.022], [x, 0.03, -0.016], 0.0025, IRON, 0.0025, 7);
      rod(k, [x, 0.028, -0.018], [x, 0.071, -0.0255], 0.0025, IRON, 0.0025, 7);
      rod(k, [x, 0.0295, -0.018], [x, 0.0295, 0.018], 0.0022, IRON, 0.0022, 6);
      rod(k, [x, 0.05, -0.02], [x, 0.05, 0.014], 0.0022, IRON, 0.0022, 6);
      rod(k, [x, 0.05, 0.014], [x, 0.031, 0.016], 0.0022, IRON, 0.0022, 6);
    }
  },
  /** Sign of the butcher: a gilt bull's head. */
  bull(k: Kit) {
    const g = '#dba63f';
    ball(k, 0, 0.05, 0.006, 1, g, 0.028, 0.03, 0.026, 12);
    ball(k, 0, 0.026, 0.021, 1, g, 0.019, 0.02, 0.021, 12);
    ball(k, 0, 0.018, 0.034, 1, '#c48f33', 0.016, 0.0115, 0.011, 10);
    for (const s of [-1, 1]) {
      ball(k, s * 0.007, 0.02, 0.043, 0.0026, '#5a3f1c', 1, 1, 1, 5);
      ball(k, s * 0.019, 0.05, 0.024, 0.0034, '#3a2a18', 1, 1, 1, 6);
      ball(k, s * 0.04, 0.056, 0, 1, g, 0.016, 0.0065, 0.004, 8);
      const horn: P3[] = [
        [s * 0.016, 0.073, 0],
        [s * 0.038, 0.08, 0.003],
        [s * 0.052, 0.094, 0.008],
        [s * 0.05, 0.112, 0.013],
      ];
      for (let i = 0; i < 3; i++) rod(k, horn[i], horn[i + 1], 0.0068 - i * 0.0018, '#f4ead2', 0.005 - i * 0.0019, 9);
    }
    rod(k, [0, 0.05, 0], [0, 0.05, -0.03], 0.016, DARK, 0.022, 12);
  },
  /** A white paw on its blue disc, facing +z. */
  paw(k: Kit) {
    const face = (g: T.BufferGeometry, c: string, y: number, z: number, x = 0) =>
      k.add(g.translate(x, 0.055 + y, z), c);
    face(new T.CylinderGeometry(0.055, 0.055, 0.012, 28).rotateX(Math.PI / 2), '#2f8f9d', 0, 0);
    face(new T.CircleGeometry(1, 18).scale(0.02, 0.016, 1), '#ffffff', -0.013, 0.0068);
    for (const [x, y, r] of [
      [-0.026, 0.006, 0.0085],
      [-0.0095, 0.021, 0.0095],
      [0.0095, 0.021, 0.0095],
      [0.026, 0.006, 0.0085],
    ])
      face(new T.CircleGeometry(1, 14).scale(r * 0.8, r, 1), '#ffffff', y, 0.0068, x);
  },
  dogs(k: Kit) {
    dog(k, -0.045, -0.02, 1.1, '#b98a5c');
    dog(k, 0.055, 0.035, -2.2, '#3d4147');
    dog(k, 0.015, -0.045, 2.6, '#e6dccb');
  },
  /** Canvas drying on its easel. */
  easel(k: Kit, c: string) {
    for (const s of [-1, 1]) rod(k, [s * 0.034, 0, 0.022], [s * 0.004, 0.155, 0], 0.0028, WOOD, 0.0024, 6);
    rod(k, [0, 0, -0.04], [0, 0.15, 0], 0.0028, WOOD, 0.0024, 6);
    k.box(0, 0.046, 0.017, 0.085, 0.005, 0.012, WOOD);
    k.box(0, 0.051, 0.012, 0.096, 0.074, 0.004, '#f1ece0').box(0, 0.055, 0.0145, 0.088, 0.066, 0.001, c);
    // Broad strokes: sun, hills, whatever the painter had in mind.
    k.add(new T.CircleGeometry(0.013, 14).translate(0.02, 0.1, 0.0157), '#f6e3a1');
    k.add(new T.CircleGeometry(0.034, 16, 0, Math.PI).translate(-0.01, 0.0555, 0.0155), '#33505f');
    k.add(new T.CircleGeometry(0.021, 14, 0, Math.PI).translate(0.022, 0.0555, 0.0158), '#7c9a62');
  },
  /** Something in the garden that nobody dares to ask about. */
  muse(k: Kit) {
    turned(
      k,
      0,
      0,
      [
        [0.05, 0],
        [0.05, 0.03],
        [0.044, 0.035],
        [0, 0.035],
      ],
      '#a9a294',
      26,
    );
    turned(
      k,
      0,
      0,
      [
        [0.012, 0.035],
        [0.022, 0.075],
        [0.034, 0.11],
        [0.024, 0.15],
        [0.009, 0.172],
      ],
      '#c9603f',
      24,
    );
    turned(
      k,
      0,
      0,
      [
        [0.009, 0.172],
        [0.03, 0.19],
        [0.043, 0.215],
        [0.03, 0.245],
        [0.008, 0.262],
      ],
      '#3b7a9e',
      24,
    );
    k.add(new T.TorusGeometry(0.028, 0.0095, 10, 26).translate(0, 0.297, 0), '#e8a321');
  },
  /** Trolleys pushed into one another under their shelter. */
  trolleys(k: Kit) {
    for (let i = 0; i < 4; i++) {
      const z = i * 0.028,
        wire = (a: P3, b: P3) => rod(k, [a[0], a[1], a[2] + z], [b[0], b[1], b[2] + z], 0.0011, STEEL, 0.0011, 4);
      for (const s of [-1, 1]) {
        for (const y of [0.032, 0.046, 0.06]) wire([s * 0.02, y, -0.03], [s * 0.022, y + 0.004, 0.03]);
        wire([s * 0.02, 0.008, -0.026], [s * 0.022, 0.082, 0.036]);
        wire([s * 0.02, 0.01, -0.026], [s * 0.02, 0.01, 0.03]);
        for (const v of [-0.026, 0.03])
          k.add(
            new T.CylinderGeometry(0.005, 0.005, 0.004, 8).rotateZ(Math.PI / 2).translate(s * 0.02, 0.005, v + z),
            '#2f353a',
          );
      }
      for (const y of [0.032, 0.046, 0.06]) wire([-0.02, y, -0.03], [0.02, y, -0.03]);
      for (const x of [-0.01, 0, 0.01]) wire([x, 0.032, -0.03], [x, 0.036, 0.03]);
      wire([-0.023, 0.082, 0.036], [0.023, 0.082, 0.036]);
      rod(k, [-0.018, 0.082, 0.036 + z], [0.018, 0.082, 0.036 + z], 0.0026, '#c8433a', 0.0026, 7);
    }
    for (const x of [-0.042, 0.042])
      for (const z of [-0.045, 0.13]) rod(k, [x, 0, z], [x, 0.13, z], 0.0026, IRON, 0.0026, 7);
    skin(
      k,
      [-0.05, -0.025, 0, 0.025, 0.05].map((x) =>
        [-0.055, 0.14].map((z): P3 => [x, 0.13 + 0.016 * Math.cos(x * 31), z]),
      ),
      () => ['#cfe6ea', 0.05],
    );
    skin(
      k,
      [0.05, 0.025, 0, -0.025, -0.05].map((x) =>
        [-0.055, 0.14].map((z): P3 => [x, 0.129 + 0.016 * Math.cos(x * 31), z]),
      ),
      () => ['#a9c6cc', 0.05],
    );
  },
  tyres(k: Kit) {
    for (let i = 0; i < 4; i++)
      turned(
        k,
        jitter(i) * 0.006,
        jitter(i + 9) * 0.006,
        [
          [0.02, 0.002],
          [0.036, 0.001],
          [0.041, 0.006],
          [0.041, 0.015],
          [0.036, 0.02],
          [0.02, 0.019],
          [0.02, 0.002],
        ].map(([r, y]): P2 => [r, y + i * 0.021]),
        '#26292d',
        18,
      );
  },
  /** Steel drums with their hoops. */
  drum(k: Kit, c: string) {
    turned(
      k,
      0,
      0,
      [
        [0.026, 0],
        [0.026, 0.022],
        [0.0272, 0.024],
        [0.026, 0.026],
        [0.026, 0.044],
        [0.0272, 0.046],
        [0.026, 0.048],
        [0.0255, 0.071],
        [0.0238, 0.0685],
        [0, 0.0685],
      ],
      c,
      18,
    );
    k.cyl(0.012, 0.0685, 0.006, 0.0035, 0.0035, 0.002, IRON, 8);
  },
  keg(k: Kit) {
    turned(
      k,
      0,
      0,
      [
        [0.029, 0],
        [0.034, 0.018],
        [0.036, 0.04],
        [0.034, 0.062],
        [0.029, 0.08],
        [0.026, 0.08],
        [0.026, 0.075],
        [0, 0.075],
      ],
      (y, a) => (Math.floor(a * 2.6) % 2 ? '#9b7450' : y > 0.074 ? '#b98f63' : '#8a6644'),
      18,
    );
    for (const [y, r] of [
      [0.012, 0.0333],
      [0.03, 0.0361],
      [0.05, 0.0361],
      [0.068, 0.0333],
    ])
      turned(
        k,
        0,
        0,
        [
          [r, y - 0.003],
          [r + 0.0007, y],
          [r, y + 0.003],
        ],
        IRON,
        18,
      );
  },
  /** Copper vat with its hatch and its pipe. */
  vat(k: Kit) {
    turned(
      k,
      0,
      0,
      [
        [0.07, 0],
        [0.079, 0.02],
        [0.08, 0.05],
        [0.08, 0.26],
        [0.076, 0.3],
        [0.058, 0.335],
        [0.03, 0.355],
        [0.016, 0.36],
        [0.016, 0.395],
        [0.022, 0.398],
        [0.022, 0.404],
        [0, 0.406],
      ],
      '#c9804a',
      28,
    );
    for (const y of [0.09, 0.2])
      turned(
        k,
        0,
        0,
        [
          [0.08, y - 0.005],
          [0.0822, y],
          [0.08, y + 0.005],
        ],
        '#a8643a',
        28,
      );
    k.add(new T.CylinderGeometry(0.016, 0.016, 0.006, 16).rotateX(Math.PI / 2).translate(0, 0.14, 0.081), '#e0a878');
  },
  /** White storage tank on its legs' ring, ladder on the side. */
  cistern(k: Kit) {
    turned(
      k,
      0,
      0,
      [
        [0.046, 0],
        [0.046, 0.15],
        [0.043, 0.166],
        [0.03, 0.178],
        [0, 0.183],
      ],
      '#dfe4e4',
      24,
    );
    turned(
      k,
      0,
      0,
      [
        [0.046, 0.07],
        [0.0472, 0.073],
        [0.046, 0.076],
      ],
      '#9aa6ac',
      24,
    );
    for (const x of [-0.008, 0.008]) rod(k, [x, 0, 0.051], [x, 0.18, 0.051], 0.0014, IRON, 0.0014, 5);
    for (let i = 0; i < 9; i++)
      rod(k, [-0.008, 0.012 + i * 0.018, 0.051], [0.008, 0.012 + i * 0.018, 0.051], 0.0012, IRON, 0.0012, 4);
  },
  /** Trunks waiting for the saw. */
  logs(k: Kit) {
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 4 - r; i++) {
        const q = 0.0245 + jitter(r * 5 + i) * 0.003;
        roll(
          k,
          jitter(i + r * 9) * 0.012 - 0.006,
          0.026 + r * 0.045,
          -0.08 + r * 0.0265 + i * 0.053,
          q,
          0.2,
          i % 2 ? '#7a5a3f' : '#6b4f38',
          '#d8b183',
          true,
          11,
        );
      }
  },
  /** Planks drying, a batten between two layers. */
  planks(k: Kit) {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 4; j++)
        k.box(
          jitter(i * 4 + j) * 0.008 - 0.004,
          0.006 + i * 0.0165,
          -0.045 + j * 0.03,
          0.24,
          0.01,
          0.027,
          ['#d8b183', '#c89b68', '#cfa677'][(i + j) % 3],
        );
      for (const x of [-0.09, 0.09]) k.box(x, i * 0.0165, 0, 0.012, 0.0065, 0.118, DARK);
    }
  },
  /** Big reels of paper, on end. */
  reel(k: Kit) {
    turned(
      k,
      0,
      0,
      [
        [0.041, 0],
        [0.042, 0.002],
        [0.042, 0.078],
        [0.041, 0.08],
        [0.011, 0.08],
        [0.011, 0.07],
        [0, 0.07],
      ],
      (y) => (y < 0.0705 && y > 0.0695 ? '#4a4038' : y < 0.0705 && y > 0.03 ? '#ece7db' : '#f4f1ea'),
      24,
    );
  },
  /** Goods wrapped on their pallet. */
  pallet(k: Kit, c: string) {
    for (const z of [-0.035, 0, 0.035]) k.box(0, 0, z, 0.1, 0.008, 0.012, DARK);
    for (let i = 0; i < 5; i++) k.box(-0.042 + i * 0.021, 0.008, 0, 0.016, 0.0035, 0.084, WOOD);
    for (let y = 0; y < 3; y++)
      for (let i = 0; i < 4; i++)
        k.box(
          i % 2 ? 0.0235 : -0.0235,
          0.0118 + y * 0.0262,
          i > 1 ? 0.0195 : -0.0195,
          0.0455,
          0.0255,
          0.0375,
          y === 2 && i === 3 ? '#d8c09a' : (y + i) % 3 ? '#c9a878' : c,
        );
  },
  /** Skip full of rubble and offcuts. */
  skip(k: Kit, c: string) {
    const side: P2[] = [
      [-0.075, 0.062],
      [-0.045, 0.002],
      [0.045, 0.002],
      [0.075, 0.062],
    ];
    skin(
      k,
      [0.043, -0.043].map((z) => side.map(([x, y]): P3 => [x, y, z])),
      () => c,
    );
    skin(
      k,
      [-0.041, 0.041].map((z) => side.map(([x, y]): P3 => [x * 0.97, y + 0.002, z])),
      () => '#5a4a42',
    );
    for (const s of [-1, 1]) {
      const g = new T.ShapeGeometry(new T.Shape(side.map(([x, y]) => new T.Vector2(x, y))));
      if (s < 0) g.rotateY(Math.PI);
      k.add(g.translate(0, 0, s * 0.043), c);
      for (const x of [-0.028, 0.028]) rod(k, [x, 0.008, s * 0.045], [x, 0.058, s * 0.045], 0.0025, c, 0.0025, 5);
      rod(k, [-0.076, 0.062, s * 0.043], [0.076, 0.062, s * 0.043], 0.003, c, 0.003, 6);
      rod(k, [s * 0.076, 0.062, -0.043], [s * 0.076, 0.062, 0.043], 0.003, c, 0.003, 6);
    }
    for (let i = 0; i < 14; i++)
      ball(
        k,
        -0.052 + jitter(i) * 0.104,
        0.047 + jitter(i + 30) * 0.012,
        -0.027 + jitter(i + 60) * 0.054,
        0.0145,
        ['#a9a294', '#8f8a80', '#b46a4c'][i % 3],
        1,
        0.8,
        1,
        5,
      );
    rod(k, [-0.05, 0.045, -0.02], [0.03, 0.088, 0.02], 0.004, WOOD, 0.004, 4);
  },
  /** Ladders leaning on a rack. */
  ladders(k: Kit) {
    for (let j = 0; j < 3; j++) {
      const z = j * 0.024;
      for (const x of [-0.018, 0.018])
        rod(k, [x, 0, z + 0.05], [x, 0.26 - j * 0.03, z], 0.0026, j % 2 ? STEEL : '#d9a53a', 0.0026, 6);
      for (let i = 1; i < 9; i++) {
        const u = i / 9.4;
        rod(
          k,
          [-0.018, (0.26 - j * 0.03) * u, z + 0.05 * (1 - u)],
          [0.018, (0.26 - j * 0.03) * u, z + 0.05 * (1 - u)],
          0.0018,
          j % 2 ? STEEL : '#d9a53a',
          0.0018,
          5,
        );
      }
    }
    for (const x of [-0.034, 0.034]) rod(k, [x, 0, -0.008], [x, 0.17, -0.008], 0.0035, IRON, 0.0035, 6);
    rod(k, [-0.034, 0.17, -0.008], [0.034, 0.17, -0.008], 0.0035, IRON, 0.0035, 6);
  },
  /** A welding arm on its pedestal, reaching to -x. */
  robot(k: Kit) {
    const c = '#e8a321';
    turned(
      k,
      0,
      0,
      [
        [0.055, 0],
        [0.055, 0.012],
        [0.038, 0.018],
        [0.036, 0.05],
        [0.03, 0.056],
        [0, 0.056],
      ],
      IRON,
      24,
    );
    const joint = (x: number, y: number, r: number) =>
      k.add(new T.CylinderGeometry(r, r, r * 2.3, 18).rotateX(Math.PI / 2).translate(x, y, 0), IRON);
    joint(0, 0.075, 0.021);
    rod(k, [0, 0.075, 0], [0.028, 0.215, 0], 0.019, c, 0.0145, 14);
    joint(0.028, 0.22, 0.0175);
    rod(k, [0.028, 0.22, 0], [-0.105, 0.265, 0], 0.015, c, 0.0095, 14);
    joint(-0.11, 0.266, 0.0115);
    rod(k, [-0.11, 0.266, 0], [-0.13, 0.215, 0], 0.0085, c, 0.0065, 10);
    for (const z of [-0.008, 0.008]) rod(k, [-0.132, 0.212, z], [-0.137, 0.185, z * 0.5], 0.003, STEEL, 0.002, 6);
    // Its cables follow the arm.
    rod(k, [0.022, 0.08, 0.012], [0.05, 0.205, 0.012], 0.003, '#23272b', 0.003, 6);
    rod(k, [0.05, 0.205, 0.012], [-0.03, 0.262, 0.012], 0.003, '#23272b', 0.003, 6);
  },
  /** A saxophone made of light. */
  sax(k: Kit) {
    const line: P3[] = [
        [-0.036, 0.158, 0],
        [-0.024, 0.166, 0],
        [-0.014, 0.158, 0],
        [-0.004, 0.1, 0],
        [0.004, 0.036, 0],
        [0.012, 0.016, 0],
        [0.028, 0.009, 0],
        [0.042, 0.018, 0],
        [0.05, 0.044, 0],
        [0.058, 0.078, 0],
      ],
      r = [0.0022, 0.0026, 0.003, 0.0042, 0.0062, 0.0075, 0.0082, 0.009, 0.0115, 0.0185];
    for (let i = 0; i < line.length - 1; i++) rod(k, line[i], line[i + 1], r[i], '#ffc94a', r[i + 1], 10, 1);
    for (let i = 0; i < 6; i++) ball(k, -0.004 + i * 0.0014, 0.125 - i * 0.015, 0.0062, 0.0032, '#fff0c0', 1, 1, 1, 5);
  },
  /** Bicycles locked to their hoops: shop.ts and the street have the same ones. */
  hoops(k: Kit) {
    for (let i = 0; i < 4; i++) {
      const x = -0.09 + i * 0.06;
      k.add(new T.TorusGeometry(0.026, 0.002, 6, 14, Math.PI).rotateY(Math.PI / 2).translate(x, 0.034, 0), STEEL);
      for (const z of [-0.026, 0.026]) rod(k, [x, 0, z], [x, 0.034, z], 0.002, STEEL, 0.002, 6);
    }
  },
} satisfies Record<string, (k: Kit, c: string) => void>;
/** Half the room each one takes. */
export const WARES_ROOM: Record<keyof typeof WARES, readonly [number, number]> = {
  stall: [0.14, 0.055],
  books: [0.115, 0.042],
  buckets: [0.175, 0.06],
  board: [0.03, 0.03],
  loaf: [0.125, 0.03],
  bread: [0.065, 0.035],
  cup: [0.055, 0.05],
  pole: [0.025, 0.05],
  seat: [0.08, 0.03],
  bull: [0.06, 0.05],
  paw: [0.06, 0.02],
  dogs: [0.09, 0.08],
  easel: [0.05, 0.045],
  muse: [0.052, 0.052],
  trolleys: [0.055, 0.14],
  tyres: [0.048, 0.048],
  drum: [0.028, 0.028],
  keg: [0.038, 0.038],
  vat: [0.083, 0.083],
  cistern: [0.05, 0.055],
  logs: [0.11, 0.11],
  planks: [0.125, 0.062],
  reel: [0.043, 0.043],
  pallet: [0.052, 0.045],
  skip: [0.08, 0.05],
  ladders: [0.04, 0.1],
  robot: [0.14, 0.058],
  sax: [0.08, 0.02],
  hoops: [0.1, 0.03],
};
