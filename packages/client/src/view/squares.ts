/**
 * Squares, gardens and parks, composed by the mayor: a ground, something in the middle, trees and flowers along the
 * edge, places to sit. People come in by the middle of each side and walk between the edge and the heart, see `BAND` and
 * `heart`: nothing is ever planted in their way. The same monuments stand on the islands of roundabouts.
 */
import { BAND, BEDS, cx, cy, type GreenLook, greenLook, heart, standing } from '@mandat/shared';
import * as T from 'three';
import { beast } from './beasts.ts';
import { rings } from './bends.ts';
import { type P2, type P3, rod, soft, turned } from './forge.ts';
import { RING } from './manners.ts';
import { Kit, plot } from './models.ts';
import { lay } from './outdoor.ts';
import { ball, loft, type Ring } from './sculpt.ts';

const STONE = '#e9dcc3',
  PALE = '#ece7da',
  EDGE = '#c9c4b6',
  BRONZE = '#5d7f70',
  IRON = '#39424a',
  WATER = '#61b9d8',
  SOIL = '#5b4632',
  PATH = '#d9c9a0',
  HEDGE = '#4d7a3a',
  /** Height of the ground of a plot. */
  G = 0.02;
const LEAVES = ['#5b9a4a', '#6fb04f', '#4a8a4d'],
  BLOSSOM = ['#eeb4c6', '#f3d3dc', '#e79ab2'];
const TAU = Math.PI * 2;

/** Copies a drawing in a single metal, turned and scaled. */
function melt(k: Kit, q: Kit, x: number, y: number, z: number, size: number, ry: number, c: string) {
  const [C, S] = [Math.cos(ry), Math.sin(ry)],
    t = new T.Color(c);
  for (let i = 0; i < q.p.length; i += 3) {
    const [a, b, d] = [q.p[i] * size, q.p[i + 1] * size, q.p[i + 2] * size];
    k.p.push(x + a * C + d * S, y + b, z - a * S + d * C);
    k.n.push(q.n[i] * C + q.n[i + 2] * S, q.n[i + 1], q.n[i + 2] * C - q.n[i] * S);
    // Rain washes what faces the sky, and leaves the folds dark.
    const v = 0.86 + 0.2 * Math.max(-0.6, q.n[i + 1]);
    k.c.push(t.r * v, t.g * v, t.b * v);
    k.g.push(0);
    k.w.push(...k.held);
  }
}
/** Somebody in bronze, 0.2 tall at size 1, facing +z: standing with a roll of plans, or in the saddle. */
function hero(rides: boolean): Kit {
  const q = new Kit(),
    limb = (l: P3[], r: number[]) => {
      for (let i = 1; i < l.length; i++) rod(q, l[i - 1], l[i], r[i - 1], BRONZE, r[i], 12);
      for (let i = 1; i < l.length - 1; i++) ball(q, ...l[i], r[i] * 1.04, BRONZE);
    };
  const hip = 0.094;
  for (const s of [-1, 1]) {
    if (rides) {
      limb(
        [
          [s * 0.012, hip, 0],
          [s * 0.036, 0.079, 0.036],
          [s * 0.038, 0.036, 0.018],
        ],
        [0.0135, 0.0105, 0.0085],
      );
      soft(q, s * 0.038, 0.026, 0.025, 0.013, 0.012, 0.03, BRONZE);
    } else {
      const fore = s > 0 ? 0.014 : -0.008;
      limb(
        [
          [s * 0.0125, hip, 0],
          [s * 0.0145, 0.05, fore * 0.7],
          [s * 0.0165, 0.009, fore * 0.6],
        ],
        [0.0135, 0.0102, 0.0078],
      );
      soft(q, s * 0.017, 0, fore * 0.6 + 0.006, 0.014, 0.011, 0.031, BRONZE);
    }
  }
  // Waist, chest and shoulders, then the open coat that falls behind.
  loft(
    q,
    [
      [0, 0.083, 0, 0.0235, 0.0165],
      [0, 0.098, 0, 0.0225, 0.016],
      [0, 0.113, 0.0005, 0.0215, 0.0155],
      [0, 0.134, 0.001, 0.0265, 0.0175],
      [0, 0.15, 0, 0.0285, 0.0165],
      [0, 0.159, -0.001, 0.022, 0.0125],
      [0, 0.164, -0.001, 0.0095, 0.009],
      [0, 0.17, 0, 0.0078, 0.0078],
    ] as Ring[],
    BRONZE,
    20,
  );
  loft(
    q,
    [
      [0, rides ? 0.066 : 0.034, rides ? -0.03 : -0.0125, 0.03, 0.007],
      [0, 0.07, rides ? -0.022 : -0.01, 0.0275, 0.0085],
      [0, 0.1, -0.006, 0.0245, 0.0135],
      [0, 0.12, -0.0035, 0.0245, 0.0165],
    ] as Ring[],
    BRONZE,
    18,
  );
  // Collar, neck, head with its hair, brow and nose.
  turned(
    q,
    0,
    -0.001,
    [
      [0.0145, 0.157],
      [0.0135, 0.167],
      [0.0115, 0.166],
    ],
    BRONZE,
    16,
  );
  const head = new T.SphereGeometry(0.0118, 16, 12).scale(0.88, 1.16, 1).translate(0, 0.183, 0.0015),
    hair = new T.SphereGeometry(0.0128, 16, 10, 0, TAU, 0, 1.75).scale(0.94, 1.12, 1.04).rotateX(-0.42);
  head.userData.round = hair.userData.round = true;
  q.add(head, BRONZE).add(hair.translate(0, 0.1835, 0), BRONZE);
  soft(q, 0, 0.1795, 0.0135, 0.0032, 0.0058, 0.0036, BRONZE);
  if (rides) {
    // One hand on the reins, the other shows the way.
    limb(
      [
        [-0.028, 0.149, 0],
        [-0.034, 0.122, 0.006],
        [-0.012, 0.112, 0.034],
      ],
      [0.0088, 0.0072, 0.0056],
    );
    limb(
      [
        [0.028, 0.149, 0],
        [0.044, 0.156, 0.022],
        [0.05, 0.176, 0.05],
      ],
      [0.0088, 0.0072, 0.0052],
    );
  } else {
    limb(
      [
        [0.028, 0.149, 0],
        [0.041, 0.126, 0.012],
        [0.037, 0.142, 0.045],
      ],
      [0.0088, 0.0072, 0.0052],
    );
    ball(q, 0.037, 0.1435, 0.0485, 0.0052, BRONZE);
    limb(
      [
        [-0.028, 0.149, 0],
        [-0.036, 0.121, -0.006],
        [-0.029, 0.102, 0.012],
      ],
      [0.0088, 0.0072, 0.0052],
    );
    rod(q, [-0.034, 0.1, -0.026], [-0.028, 0.103, 0.036], 0.0056, BRONZE, 0.0056, 12);
  }
  return q;
}
const made = new Map<string, Kit>();
const once = (name: string, draw: () => Kit) => {
  let k = made.get(name);
  if (!k) made.set(name, (k = draw()));
  return k;
};
const horse = () =>
  once('horse', () => {
    const q = new Kit();
    beast(q, 'horse');
    return q;
  });

/** A round basin: its wall with a moulded rim, and still water. */
function basin(k: Kit, x: number, z: number, r: number, h: number, y = G) {
  turned(
    k,
    x,
    z,
    [
      [r, y],
      [r * 0.985, y + h * 0.18],
      [r * 0.95, y + h * 0.24],
      [r * 0.95, y + h * 0.78],
      [r, y + h * 0.84],
      [r, y + h],
      [r - 0.022, y + h],
      [r - 0.026, y + h * 0.5],
    ],
    STONE,
    48,
  );
  k.cyl(x, y + h * 0.62, z, r - 0.024, r - 0.024, 0.003, WATER, 40, 0.12);
}
/** Steps, then a moulded block: everything in bronze or stone stands on one. Returns the height of its top. */
function pedestal(k: Kit, w: number, d: number, h: number, c = PALE) {
  k.box(0, G, 0, w * 1.7, 0.012, d + w * 0.7, EDGE).box(0, G + 0.012, 0, w * 1.4, 0.012, d + w * 0.4, EDGE);
  const y = G + 0.024;
  k.box(0, y, 0, w * 1.12, h * 0.12, d + w * 0.12, c)
    .box(0, y + h * 0.12, 0, w, h * 0.74, d, c)
    .box(0, y + h * 0.86, 0, w * 1.08, h * 0.06, d + w * 0.08, c)
    .box(0, y + h * 0.92, 0, w * 1.16, h * 0.08, d + w * 0.16, c);
  // A plate with a few engraved lines.
  const p = d / 2 + 0.0015;
  k.box(0, y + h * 0.34, p, w * 0.62, h * 0.32, 0.003, '#8a6f3a');
  for (let i = 0; i < 3; i++)
    k.box(0, y + h * (0.42 + i * 0.07), p + 0.0018, w * (0.46 - i * 0.08), h * 0.022, 0.001, '#d9c07a');
  return y + h;
}
/** Low flowers over a round or a long bed, no two of the same height. */
function blooms(k: Kit, at: (i: number) => P2, n: number, y: number, c: string, other = c, size = 1) {
  for (let i = 0; i < n; i++) {
    const [x, z] = at(i),
      h = (0.011 + k.rnd() * 0.009) * size,
      w = 0.0098 * size;
    k.add(
      new T.SphereGeometry(1, 5, 3).scale(w, h * 0.62, w).translate(x, y + h * 0.5, z),
      i % 3 ? '#4f8a3d' : '#5f9f4a',
    );
    for (let j = 0; j < 2; j++)
      k.add(
        new T.OctahedronGeometry(0.0047 * size).translate(
          x + (j - 0.5) * 0.009 * size,
          y + h + 0.0015,
          z + (k.rnd() - 0.5) * 0.008,
        ),
        i % 5 === 0 ? '#f7f1ea' : i % 2 ? c : other,
      );
  }
}
/** A round bed inside its kerb: rings of flowers around a dome of box. */
export function bed(k: Kit, x: number, z: number, r: number, c: string, other: string, dome = true) {
  turned(
    k,
    x,
    z,
    [
      [r, G],
      [r, G + 0.016],
      [r - 0.012, G + 0.018],
      [r - 0.014, G + 0.008],
    ],
    EDGE,
    36,
  );
  k.cyl(x, G, z, r - 0.012, r - 0.02, 0.013, SOIL, 28);
  // Large beds take larger plants.
  const size = Math.max(1, Math.min(2.1, r / 0.13)),
    n = Math.min(230, Math.round((r * r) / (0.00034 * size * size)));
  blooms(
    k,
    (i) => {
      const a = i * 2.39996,
        R = (r - 0.022) * Math.sqrt((i + 0.5) / n);
      return [x + Math.sin(a) * R, z + Math.cos(a) * R];
    },
    n,
    G + 0.012,
    c,
    other,
    size,
  );
  if (dome) bush(k, x, z, Math.min(0.09, r * 0.3));
}
/** Clipped box, round. */
const bush = (k: Kit, x: number, z: number, r: number, c = HEDGE, y = G) =>
  k.add(new T.SphereGeometry(r, 14, 10).scale(1, 0.92, 1).translate(x, y + r * 0.7, z), c);
/** A yew clipped to a point, on its short trunk. */
const yew = (k: Kit, x: number, z: number, s: number, y = G) => {
  k.cyl(x, y, z, 0.006 * s, 0.006 * s, 0.03 * s, '#5f4934', 8);
  turned(
    k,
    x,
    z,
    [
      [0.004 * s, y + 0.022 * s],
      [0.038 * s, y + 0.026 * s],
      [0.041 * s, y + 0.045 * s],
      [0.028 * s, y + 0.11 * s],
      [0.013 * s, y + 0.175 * s],
      [0, y + 0.2 * s],
    ],
    '#3f6b38',
    18,
  );
};
/** A tub of stone with a shrub, or with flowers. */
function tub(k: Kit, x: number, z: number, i: number, c: string) {
  turned(
    k,
    x,
    z,
    [
      [0.03, G],
      [0.03, G + 0.006],
      [0.036, G + 0.03],
      [0.041, G + 0.036],
      [0.041, G + 0.043],
      [0.034, G + 0.043],
      [0.033, G + 0.036],
    ],
    PALE,
    22,
  );
  k.cyl(x, G + 0.03, z, 0.033, 0.033, 0.007, SOIL, 18);
  if (i % 3 === 0) yew(k, x, z, 0.62, G + 0.036);
  else if (i % 3 === 1) bush(k, x, z, 0.03, HEDGE, G + 0.036);
  else
    blooms(
      k,
      (j) => [x + Math.sin(j * 2.4) * 0.024 * Math.sqrt(j / 9), z + Math.cos(j * 2.4) * 0.024 * Math.sqrt(j / 9)],
      9,
      G + 0.036,
      c,
    );
}

/** What stands in the middle, `r` being the room it is given. Island of a roundabout or heart of a square. */
export function centrepiece(k: Kit, what: number, r: number, l: { bloom: number; v: number }) {
  const c = BEDS[l.bloom % BEDS.length],
    other = BEDS[(l.bloom + 3) % BEDS.length],
    s = r / 0.17;
  switch (what) {
    case 0: {
      // Two bowls on a turned stem over a wide basin.
      basin(k, 0, 0, r, 0.036 + 0.012 * s);
      const big = Math.min(2.6, s),
        side: P2[] = [
          [0.034, 0],
          [0.034, 0.02],
          [0.018, 0.035],
          [0.014, 0.07],
          [0.022, 0.086],
          [0.074, 0.112],
          [0.079, 0.12],
          [0.074, 0.122],
          [0.02, 0.112],
          [0.011, 0.118],
          [0.0095, 0.15],
          [0.014, 0.158],
          [0.04, 0.174],
          [0.043, 0.18],
          [0.039, 0.181],
          [0.006, 0.176],
          [0.0075, 0.196],
          [0, 0.206],
        ];
      turned(
        k,
        0,
        0,
        side.map(([a, y]) => [a * big, G + y * big]),
        STONE,
        36,
      );
      k.cyl(0, G + 0.1165 * big, 0, 0.068 * big, 0.068 * big, 0.002, WATER, 28, 0.12);
      k.cyl(0, G + 0.1768 * big, 0, 0.035 * big, 0.035 * big, 0.002, WATER, 20, 0.12);
      break;
    }
    case 1: {
      // Lilies on a still pool.
      basin(k, 0, 0, r, 0.022);
      for (let i = 0; i < 9 * s; i++) {
        const a = i * 2.4 + 0.4,
          R = (r - 0.05) * Math.sqrt((i + 0.6) / (9 * s));
        k.cyl(Math.sin(a) * R, G + 0.017, Math.cos(a) * R, 0.0125, 0.0125, 0.0014, i % 2 ? '#5f9f4a' : '#6fae55', 12);
        if (i % 3 === 0)
          k.add(
            new T.SphereGeometry(0.006, 8, 5).scale(1, 0.8, 1).translate(Math.sin(a) * R, G + 0.022, Math.cos(a) * R),
            '#f3c9d6',
          );
      }
      break;
    }
    case 2: {
      const big = Math.min(1.7, 0.9 + s * 0.22),
        top = pedestal(k, 0.075 * big, 0.075 * big, 0.12 * big);
      melt(
        k,
        once('hero', () => hero(false)),
        0,
        top,
        0,
        big * 0.94,
        0,
        BRONZE,
      );
      if (r > 0.3)
        for (let i = 0; i < 4; i++)
          bed(
            k,
            Math.sin(i * 1.571 + 0.785) * r * 0.72,
            Math.cos(i * 1.571 + 0.785) * r * 0.72,
            r * 0.2,
            c,
            other,
            false,
          );
      break;
    }
    case 3: {
      const big = Math.min(2, 0.62 + s * 0.24),
        top = pedestal(k, 0.105 * big, 0.25 * big, 0.12 * big);
      k.box(0, top, 0, 0.09 * big, 0.006, 0.235 * big, BRONZE);
      melt(k, horse(), 0, top + 0.005, 0, big * 0.92, 0, BRONZE);
      melt(
        k,
        once('rider', () => hero(true)),
        0,
        top + 0.084 * big,
        -0.006 * big,
        big * 0.8,
        0,
        BRONZE,
      );
      break;
    }
    case 4: {
      const h = 0.36 + 0.16 * s,
        w = 0.05 + 0.008 * s,
        top = pedestal(k, w * 1.35, w * 1.35, 0.07);
      const shaft = new T.CylinderGeometry(w * 0.5, w * 0.71, h, 4).rotateY(Math.PI / 4).translate(0, top + h / 2, 0),
        point = new T.CylinderGeometry(0.0001, w * 0.5, w, 4).rotateY(Math.PI / 4).translate(0, top + h + w / 2, 0);
      k.add(shaft, '#c9bba0').add(point, '#d8b45a');
      for (let i = 0; i < 9; i++)
        k.box(0, top + h * (0.12 + i * 0.09), w * (0.51 - i * 0.0135), w * 0.3, 0.006, 0.002, '#a89a80');
      break;
    }
    case 5: {
      // The old tree everybody meets under, and the bench that goes round it.
      k.cyl(0, G, 0, 0.07 * s, 0.066 * s, 0.006, SOIL, 28);
      k.tree(0, 0, 1.5 + s * 1.05, LEAVES[l.v % 3], G);
      turned(
        k,
        0,
        0,
        [
          [0.105, G + 0.034],
          [0.105, G + 0.039],
          [0.075, G + 0.039],
          [0.075, G + 0.034],
          [0.105, G + 0.034],
        ],
        '#9b6b42',
        28,
      );
      for (let i = 0; i < 8; i++)
        k.box(Math.sin(i * 0.785) * 0.09, G, Math.cos(i * 0.785) * 0.09, 0.005, 0.035, 0.024, IRON, 0, i * 0.785);
      break;
    }
    case 6: {
      // Bandstand: eight slim columns, a rail, a roof like a bell.
      const R = Math.min(r * 0.86, 0.3),
        h = 0.2;
      k.cyl(0, G, 0, R * 1.08, R * 1.08, 0.014, EDGE, 8).cyl(0, G + 0.014, 0, R, R, 0.022, PALE, 8);
      const at = (i: number, q: number): P2 => [
          Math.sin((i + 0.5) * (TAU / 8)) * q,
          Math.cos((i + 0.5) * (TAU / 8)) * q,
        ],
        y = G + 0.036;
      for (let i = 0; i < 8; i++) {
        const [x, z] = at(i, R * 0.9),
          [X, Z] = at(i + 1, R * 0.9);
        rod(k, [x, y, z], [x, y + h, z], 0.0062, '#f4f2ea', 0.005, 12);
        k.cyl(x, y + h - 0.012, z, 0.006, 0.0105, 0.012, '#f4f2ea', 12);
        // The steps come up on the side of the street.
        if (i !== 7) {
          rod(k, [x, y + 0.042, z], [X, y + 0.042, Z], 0.0026, '#3f6f5a', 0.0026, 8);
          for (let j = 1; j < 6; j++)
            rod(
              k,
              [x + ((X - x) * j) / 6, y, z + ((Z - z) * j) / 6],
              [x + ((X - x) * j) / 6, y + 0.042, z + ((Z - z) * j) / 6],
              0.0013,
              '#3f6f5a',
              0.0013,
              6,
            );
        }
        rod(k, [x, y + h, z], [X, y + h, Z], 0.0065, '#f4f2ea', 0.0065, 8);
      }
      for (let i = 0; i < 2; i++) k.box(0, G, R * 1.02 + 0.012 + i * 0.016, R * 0.6, 0.024 - i * 0.012, 0.016, EDGE);
      const roof = new T.LatheGeometry(
        [
          [R * 1.12, 0],
          [R * 1.1, 0.012],
          [R * 0.74, 0.05],
          [R * 0.4, 0.086],
          [R * 0.16, 0.13],
          [0, 0.16],
        ].map(([a, b]) => new T.Vector2(a, b)),
        8,
        TAU / 16,
      );
      roof.translate(0, y + h + 0.004, 0);
      k.add(roof, '#4f7f72');
      k.cyl(0, y + h, 0, R * 1.1, R * 1.1, 0.005, '#e9dcc3', 8);
      rod(k, [0, y + h + 0.155, 0], [0, y + h + 0.205, 0], 0.003, '#d8b45a', 0.0012, 8);
      ball(k, 0, y + h + 0.172, 0, 0.0065, '#d8b45a');
      break;
    }
    case 7: {
      // Four faces on an iron post.
      const h = 0.26 + 0.03 * s;
      k.cyl(0, G, 0, 0.05, 0.05, 0.012, EDGE, 24);
      turned(
        k,
        0,
        0,
        [
          [0.03, G + 0.012],
          [0.026, G + 0.035],
          [0.014, G + 0.05],
          [0.0105, G + h * 0.55],
          [0.0095, G + h - 0.01],
          [0.02, G + h],
        ],
        IRON,
        20,
      );
      k.box(0, G + h, 0, 0.066, 0.066, 0.066, IRON).hip(0, G + h + 0.066, 0, 0.076, 0.022, 0.076, IRON, 0.2);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2,
          face = (g: T.BufferGeometry, col: string, glow = 0) => k.add(g.rotateY(a).translate(0, 0, 0), col, glow),
          y = G + h + 0.033;
        const dial = new T.CylinderGeometry(0.0275, 0.0275, 0.002, 28).rotateX(Math.PI / 2).translate(0, y, 0.0338);
        dial.userData.round = true;
        face(dial, '#fbf6e4', 0.35);
        for (let j = 0; j < 12; j++)
          face(
            new T.BoxGeometry(0.0014, j % 3 ? 0.0032 : 0.0052, 0.0008)
              .translate(0, 0.0235, 0)
              .rotateZ((-j * Math.PI) / 6)
              .translate(0, y, 0.0352),
            '#22262a',
          );
        face(
          new T.BoxGeometry(0.0024, 0.0135, 0.0008).translate(0, 0.006, 0).rotateZ(-5.24).translate(0, y, 0.0354),
          '#22262a',
        );
        face(
          new T.BoxGeometry(0.0016, 0.02, 0.0008).translate(0, 0.009, 0).rotateZ(-0.6).translate(0, y, 0.0358),
          '#22262a',
        );
      }
      break;
    }
    case 8: {
      // A ribbon of steel tied in a knot, or stones that hold one another.
      const top = G + 0.03;
      k.cyl(0, G, 0, r * 0.62, r * 0.6, 0.03, '#b9b4a8', 40);
      if (l.v % 2) {
        const q = new T.TorusKnotGeometry(0.062 * Math.min(1.9, s), 0.0135 * Math.min(1.9, s), 160, 14, 2, 3);
        q.userData.round = true;
        k.add(q.translate(0, top + 0.105 * Math.min(1.9, s), 0), ['#c8402f', '#dfe6eb', '#e0a93a'][l.v % 3]);
      } else {
        const big = Math.min(1.8, s);
        [
          [0, 0.03, 0, 0.05, 0.03],
          [0.012, 0.078, 0.004, 0.036, 0.022],
          [-0.006, 0.117, -0.003, 0.027, 0.0185],
          [0.006, 0.152, 0.002, 0.021, 0.0175],
        ].forEach(([x, y, z, a, b], i) => {
          const g = new T.SphereGeometry(1, 24, 16)
            .scale(a * big, b * big, a * 0.9 * big)
            .rotateZ((i % 2 ? 1 : -1) * 0.1);
          g.userData.round = true;
          k.add(g.translate(x * big, top + y * big, z * big), ['#8f979b', '#a9b0b3', '#7c858a', '#b9bfc1'][i]);
        });
      }
      break;
    }
    case 9:
      bed(k, 0, 0, r, c, other);
      break;
    case 10: {
      // Soft ground inside a kerb, a slide, a swing, a sandpit.
      const R = r;
      turned(
        k,
        0,
        0,
        [
          [R, G],
          [R, G + 0.01],
          [R - 0.01, G + 0.01],
          [R - 0.011, G + 0.004],
        ],
        '#b98a5a',
        40,
      );
      k.cyl(0, G, 0, R - 0.01, R - 0.01, 0.005, '#c98f5f', 40);
      const f = R / 0.187;
      lay(k, 'slide', -0.085 * f, G + 0.005, 0.01, '#d8433b', 0.3, 0.92);
      lay(k, 'swing', 0.06 * f, G + 0.005, -0.075 * f, '#3b7a9e', 0.2, 0.86);
      if (f > 1.6) {
        lay(k, 'trampoline', 0.09 * f, G + 0.005, 0.07 * f, '#2f7d9e', 0, 0.95);
        lay(k, 'slide', -0.02 * f, G + 0.005, -0.11 * f, '#e0a93a', 2.4, 1.05);
      }
      lay(k, 'toys', 0.045 * f, G + 0.005, 0.085 * f, '#e0a93a', 1.1, 1);
      break;
    }
  }
}

const GROUND = ['#8dbb62', '#d9d4c6', '#c3bfb2', PATH, '#e4ddcc', '#a5573f'];
/** Paving, paths and borders. `n`: cells along a side. */
function floor(k: Kit, l: GreenLook, n: number, clear: number) {
  const H = n / 2,
    top = G + 0.0012;
  if (l.ground) {
    const c = l.ground === 4 ? '#d9d4c6' : l.ground === 5 ? '#b0765c' : GROUND[l.ground];
    plot(k, n - 0.01, c);
    if (l.ground === 4) {
      // Dark slabs, one in two.
      const m = n * 8,
        w = (n - 0.06) / m;
      for (let j = 0; j < m; j++)
        for (let i = (j & 1) as number; i < m; i += 2)
          flat(k, -H + 0.03 + (i + 0.5) * w, -H + 0.03 + (j + 0.5) * w, w, w, top, '#a9a498');
    }
    // A border of long stones, and a ring of the same around the heart.
    for (const s of [-1, 1]) {
      flat(k, 0, s * (H - 0.03), n - 0.03, 0.028, top + 0.0004, '#eee8da');
      flat(k, s * (H - 0.03), 0, 0.028, n - 0.087, top + 0.0004, '#eee8da');
    }
    if (clear) hoop(k, clear + 0.018, clear + 0.046, top + 0.0004, '#eee8da');
    // A star of stone on the large ones.
    if (n > 1)
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8,
          from = clear + 0.05,
          to = H - BAND - 0.03,
          m = (from + to) / 2;
        flat(k, Math.sin(a) * m, Math.cos(a) * m, 0.022, to - from, top + 0.0002, '#eee8da', a);
      }
    return;
  }
  plot(k, n - 0.01, GROUND[0]);
  // Two walks that cross, one around the heart, and one along the edge of the larger ones.
  const w = n > 1 ? 0.13 : 0.1;
  flat(k, 0, 0, w, n - 0.02, top, PATH);
  flat(k, 0, 0, n - 0.02, w, top + 0.0002, PATH);
  hoop(k, 0, clear + 0.09, top + 0.0004, PATH);
  if (n > 1) {
    const e = H - BAND - 0.07;
    for (const s of [-1, 1]) {
      flat(k, 0, s * e, e * 2 + 0.09, 0.09, top + 0.0001, PATH);
      flat(k, s * e, 0, 0.09, e * 2 + 0.09, top + 0.0003, PATH);
    }
  }
}
function flat(k: Kit, x: number, z: number, w: number, d: number, y: number, c: string, ry = 0) {
  const g = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  if (ry) g.rotateY(ry);
  k.add(g.translate(x, y, z), c);
}
const hoop = (k: Kit, a: number, b: number, y: number, c: string) =>
  k.add(new T.RingGeometry(Math.max(0.0001, a), b, 48).rotateX(-Math.PI / 2).translate(0, y, 0), c);

/** One of the places along the edge: `ry` looks at the heart. */
interface Slot {
  x: number;
  z: number;
  ry: number;
  corner: boolean;
}
/** Places along the edge, corners first. The middle of each side stays open. */
function slots(n: number): Slot[] {
  const P = n / 2 - 0.095,
    out: Slot[] = [];
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    out.push({ x: a * P, z: b * P, ry: Math.atan2(-a, -b), corner: true });
  const step = n > 1 ? 0.27 : 0.2;
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2,
      [s, c] = [Math.sin(a), Math.cos(a)];
    for (const w of [-1, 1])
      for (let u = n > 1 ? 0.24 : 0.2; u < P - 0.13; u += step)
        out.push({ x: s * P + c * u * w, z: c * P - s * u * w, ry: a + Math.PI, corner: false });
  }
  return out;
}

export function green(k: Kit, n: number, look: number, v: number) {
  const l = greenLook(look, v),
    r = heart(l.centre, n),
    c = BEDS[l.bloom % BEDS.length],
    other = BEDS[(l.bloom + 2) % BEDS.length];
  floor(k, l, n, r);
  if (r) centrepiece(k, l.centre, r, { bloom: l.bloom, v });
  const soil = (x: number, z: number, w = 0.085) => {
    if (!l.ground) return;
    // In a paved square a tree stands in its grate.
    k.box(x, G, z, w, 0.004, w, IRON);
    flat(k, x, z, w * 0.72, w * 0.72, G + 0.0046, SOIL);
  };
  const strip = (q: Slot, long: number, draw: (x: number, z: number, i: number) => void, m: number) => {
    // A row along the edge, around the middle of the place.
    const [C, S] = [Math.cos(q.ry), Math.sin(q.ry)];
    for (let i = 0; i < m; i++) {
      const u = ((i + 0.5) / m - 0.5) * long;
      draw(q.x + u * C, q.z - u * S, i);
    }
  };
  const plant = (q: Slot, i: number) => {
    const { x, z } = q;
    switch (l.plants) {
      case 0:
        soil(x, z);
        k.tree(x, z, (q.corner ? 1.75 : 1.4) + (n > 1 ? 0.24 : 0) + k.rnd() * 0.08, LEAVES[i % 3], G);
        break;
      case 1:
        soil(x, z);
        k.tree(x, z, (q.corner ? 1.45 : 1.2) + (n > 1 ? 0.2 : 0), BLOSSOM[i % 3], G);
        break;
      case 2:
        if (q.corner) bush(k, x, z, 0.055);
        else {
          const g = new T.BoxGeometry(0.19, 0.055, 0.05).rotateY(q.ry).translate(x, G + 0.0275, z);
          k.add(g, HEDGE);
        }
        break;
      case 3: {
        if (q.corner) {
          bed(k, x, z, 0.075, c, other, false);
          break;
        }
        const soilBox = new T.BoxGeometry(0.19, 0.012, 0.075).rotateY(q.ry).translate(x, G + 0.006, z);
        k.add(soilBox, SOIL);
        for (const row of [-0.022, 0, 0.022])
          strip(
            { ...q, x: x + Math.sin(q.ry) * row, z: z + Math.cos(q.ry) * row },
            0.175,
            (X, Z, j) => blooms(k, () => [X, Z], 1, G + 0.011, j % 2 ? c : other),
            9,
          );
        break;
      }
      case 4:
        if (q.corner) tub(k, x, z, i, c);
        else strip(q, 0.17, (X, Z, j) => tub(k, X, Z, i + j, c), 2);
        break;
      case 5:
        soil(x, z, 0.075);
        yew(k, x, z, q.corner ? 1.35 : 1.1);
        break;
      case 6:
        strip(
          q,
          q.corner ? 0.09 : 0.18,
          (X, Z, j) =>
            j % 2 ? bush(k, X, Z, 0.02 + k.rnd() * 0.012, '#5f8f47') : lay(k, 'flowers', X, G, Z, undefined, j, 0.62),
          q.corner ? 2 : 4,
        );
        if (q.corner) k.tree(x, z, 1.5, LEAVES[(i + 1) % 3], G);
        break;
    }
  };
  const seat = (q: Slot, i: number) => {
    const { x, z, ry } = q;
    switch (l.seats) {
      case 1:
        lay(k, i % 2 ? 'bistro' : 'table', x, G, z, i % 4 < 2 ? '#c8433a' : '#2f7d57', i, i % 2 ? 1 : 0.86);
        break;
      case 2:
        // A stall, then a bench for whoever carries the basket.
        if (n > 1 && i % 2) k.bench(x, z, ry);
        else lay(k, 'stall', x, G, z, undefined, ry, 0.72);
        break;
      case 3: {
        // A stone table with its board, two stools.
        turned(
          k,
          x,
          z,
          [
            [0.018, G],
            [0.009, G + 0.012],
            [0.009, G + 0.044],
            [0.031, G + 0.048],
            [0.031, G + 0.054],
            [0, G + 0.054],
          ],
          '#b9b4a8',
          20,
        );
        for (let a = 0; a < 6; a++)
          for (let b = 0; b < 6; b++)
            flat(
              k,
              x + (a - 2.5) * 0.0062,
              z + (b - 2.5) * 0.0062,
              0.0062,
              0.0062,
              G + 0.0546,
              (a + b) % 2 ? '#2e3338' : '#f1ede2',
            );
        for (const s of [-1, 1])
          k.cyl(x + Math.cos(ry) * 0.056 * s, G, z - Math.sin(ry) * 0.056 * s, 0.011, 0.0135, 0.032, '#b9b4a8', 14);
        break;
      }
      case 4:
        k.bench(x, z, ry);
        k.lantern(x + Math.cos(ry) * 0.085, z - Math.sin(ry) * 0.085, 0.2, 0.017);
        break;
      case 0:
        k.bench(x, z, ry);
        // One bin for two benches.
        if (i % 2) {
          const [X, Z] = [x + Math.cos(ry) * 0.083, z - Math.sin(ry) * 0.083];
          k.cyl(X, G, Z, 0.0095, 0.0115, 0.034, '#3f5a4a', 14).cyl(
            X,
            G + 0.034,
            Z,
            0.0125,
            0.0125,
            0.003,
            '#2e4437',
            14,
          );
        }
        break;
    }
  };
  slots(n).forEach((q, i) => {
    if (q.corner || i % 2 === 1 || l.seats === 5) plant(q, i);
    else seat(q, i >> 1);
  });
  // The quarters of a large one.
  standing(l, n).forEach(([x, z, q], i) => {
    if (!x) return;
    const ring = (c2: string) =>
      turned(
        k,
        x,
        z,
        [
          [q, G],
          [q, G + 0.02],
          [q - 0.014, G + 0.022],
          [q - 0.016, G + 0.01],
        ],
        c2,
        36,
      );
    if (l.plants === 3) bed(k, x, z, q, i % 2 ? c : other, i % 2 ? other : c);
    else if (l.plants === 2) {
      // Box clipped in a ring, flowers inside.
      bed(k, x, z, q * 0.78, c, other, false);
      const hedge = new T.LatheGeometry(
        [
          [q, G],
          [q, G + 0.045],
          [q * 0.82, G + 0.045],
          [q * 0.82, G],
        ].map(([a, b]) => new T.Vector2(a, b)),
        36,
      );
      k.add(hedge.translate(x, 0, z), HEDGE);
    } else {
      ring(EDGE);
      k.cyl(x, G, z, q - 0.014, q - 0.014, 0.012, l.plants === 4 ? SOIL : '#7fae57', 30);
      if (l.plants < 2) k.tree(x, z, 1.7 + q * 4, l.plants ? BLOSSOM[i % 3] : LEAVES[i % 3], G + 0.008);
      else if (l.plants === 5) yew(k, x, z, 1.2 + q * 2.6, G + 0.01);
      else {
        for (let j = 0; j < 5; j++)
          bush(
            k,
            x + Math.sin(j * 2.5) * q * 0.55,
            z + Math.cos(j * 2.5) * q * 0.55,
            q * (0.2 + k.rnd() * 0.12),
            j % 2 ? '#5f8f47' : HEDGE,
            G + 0.008,
          );
        lay(k, 'flowers', x, G + 0.01, z, undefined, i, q * 5.2);
      }
    }
  });
  // Two lamps on a small one, eight on the largest, between the edge and the walk.
  const L = n / 2 - 0.05;
  for (let i = 0; i < (n > 1 ? 8 : 2); i++) {
    const a = (i * Math.PI) / (n > 1 ? 2 : 1),
      w = n > 1 ? (i < 4 ? -0.1 : 0.1) : 0.09;
    k.lantern(Math.sin(a) * L + Math.cos(a) * w, Math.cos(a) * L - Math.sin(a) * w, 0.24, 0.019);
  }
}

// --- Roundabouts --------------------------------------------------------------------------------------
/** What the gardeners put on the islands: a small monument, a tree, a bed of flowers. */
const ISLAND = [9, 5, 0, 2, 8, 9, 4] as const;
/** The islands of roundabouts, each with something of its own in the middle. */
export class Islands {
  private made = new Map<string, T.InstancedMesh>();
  constructor(
    private scene: T.Scene,
    private mat: T.Material,
  ) {}
  build(y: (x: number, z: number) => number) {
    const by = new Map<string, number[]>();
    rings.forEach((on, i) => {
      if (!on) return;
      const h = (cx(i) * 7 + cy(i) * 13) >>> 0,
        k = `${ISLAND[h % ISLAND.length]}:${h % 5}`;
      by.set(k, [...(by.get(k) ?? []), i]);
    });
    for (const [k, m] of this.made) if (!by.has(k)) m.count = 0;
    const at = new T.Matrix4();
    for (const [k, l] of by) {
      let m = this.made.get(k);
      if (!m || m.instanceMatrix.count < l.length) {
        const [what, v] = k.split(':').map(Number);
        let g = m?.geometry;
        if (!g) {
          const q = new Kit(v + 3);
          q.wraps = true;
          centrepiece(q, what, RING.island * (what === 9 ? 0.86 : 0.62), { bloom: v + what, v });
          g = q.build();
        }
        if (m) {
          this.scene.remove(m);
          m.dispose();
        }
        m = new T.InstancedMesh(g, this.mat, l.length + 8);
        m.frustumCulled = false;
        m.castShadow = m.receiveShadow = true;
        this.scene.add(m);
        this.made.set(k, m);
      }
      m.count = l.length;
      l.forEach((i, j) => {
        const [x, z] = [cx(i) + 0.5, cy(i) + 0.5];
        m.setMatrixAt(j, at.makeTranslation(x, y(x, z) + 0.004, z));
      });
      m.instanceMatrix.needsUpdate = true;
    }
  }
}

// --- People -------------------------------------------------------------------------------------------
type Place = { id: number; type: string; n: number; look: number; v: number };
/** Whoever would cross a basin or a flower bed goes round it. */
export function aside(b: Place, x: number, z: number): [number, number] {
  for (const [a, c, r] of standing(greenLook(b.look, b.v), b.n)) {
    const [dx, dz] = [x - a, z - c],
      far = Math.hypot(dx, dz) || 0.001,
      room = r + 0.055;
    if (far < room) [x, z] = [a + (dx / far) * room, c + (dz / far) * room];
  }
  return [x, z];
}
/** Those who came to sit down: each keeps their end of a bench as long as they stay. */
export class Rests {
  private taken = new Map<number, { id: number; t: number }>();
  at(b: Place, id: number, now: number) {
    const l = greenLook(b.look, b.v);
    // Two in five came for the bench.
    if ((l.seats !== 0 && l.seats !== 4) || (id * 7) % 5 > 1) return undefined;
    const places = slots(b.n).filter((q, i) => !q.corner && i % 2 === 0),
      n = places.length * 2,
      k = (id * 13) % n,
      key = b.id * 64 + k,
      was = this.taken.get(key);
    if (was && was.id !== id && now - was.t < 2) return undefined;
    this.taken.set(key, { id, t: now });
    const q = places[k >> 1],
      u = k % 2 ? 0.031 : -0.031;
    return {
      x: q.x + Math.cos(q.ry) * u + Math.sin(q.ry) * 0.004,
      z: q.z - Math.sin(q.ry) * u + Math.cos(q.ry) * 0.004,
      y: G + 0.004,
      a: q.ry,
      act: 'sit' as const,
    };
  }
}
